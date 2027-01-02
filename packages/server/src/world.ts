import {
  DEFAULT_CHUNK_SIZE,
  MAX_VISIBLE_PLAYERS,
  findPath,
  findSpawn,
  nextDestination,
  tickMovement,
  type ClientMessage,
  type CollisionGrid,
  type Direction,
  type MovementState,
  type Point,
  type PlayerMove,
  type PlayerSpawn,
  type ServerMessage,
} from '@game/shared';
import { cleanChatText, DEFAULT_CHAT, type ChatOptions } from './chat.js';
import { InterestGrid } from './interest.js';
import { RateLimiter } from './rate-limit.js';

/** Taps waiting for a tick. More than this in one tick is button mashing and is dropped. */
export const MAX_QUEUED_STEPS = 3;

/** How a player looks to others. Comes from the saved character (see auth.ts). */
export interface Profile {
  name: string;
  hair: number;
  clothing: number;
}

export interface InterestOptions {
  /** Tiles per chunk side. A player hears about players in its own and the 8 neighbouring chunks. */
  chunkSize: number;
  /** Most other players one client is told about. The nearest ones win. */
  maxVisible: number;
}

export const DEFAULT_INTEREST: InterestOptions = {
  chunkSize: DEFAULT_CHUNK_SIZE,
  maxVisible: 100,
};

export interface Player {
  id: string;
  /** Short number other clients know this player by. Never reused while the server runs. */
  eid: number;
  profile: Profile;
  state: MovementState;
  /** Tile, for the interest grid. */
  readonly x: number;
  readonly y: number;
  /** Tile or facing changed this tick, so everyone who sees this player needs a move. */
  publicChanged: boolean;
  /** Other players this client has been told about (by eid). */
  known: Set<number>;
  /** Click-to-move destination, for the client's marker. */
  dest: Point | null;
  /** Direction held. Stays until the client sends another `hold`. */
  held: Direction | null;
  /** Presses waiting for a tick. Each one is exactly one step. */
  steps: Direction[];
  /** Latest click target, taken on the next tick. */
  target: Point | null;
  /** Moved on the previous tick. Used to send one last update when the player stops. */
  wasMoving: boolean;
  /** Chat has its own, much lower limit than movement intents. */
  chatLimiter: RateLimiter;
  send: (msg: ServerMessage) => void;
}

/**
 * All players in one zone. Knows nothing about sockets: a connection hands in `send`.
 * shortcut: one zone, one grid. Zones and instances arrive in Task 8.
 */
export class World {
  private readonly players = new Map<string, Player>();
  private tickCount = 0;
  private nextEid = 1;
  private readonly interest: InterestGrid<Player>;
  private readonly maxVisible: number;

  constructor(
    readonly grid: CollisionGrid,
    readonly tickRate: number,
    readonly holdDelayMs: number,
    options: InterestOptions = DEFAULT_INTEREST,
    private readonly chat: ChatOptions = DEFAULT_CHAT,
    private readonly now: () => number = Date.now,
  ) {
    this.interest = new InterestGrid(options.chunkSize);
    this.maxVisible = Math.min(options.maxVisible, MAX_VISIBLE_PLAYERS);
  }

  get size(): number {
    return this.players.size;
  }

  /**
   * start is the saved position. It is used only when still inside the map and not blocked:
   * a map change must never leave a player inside a wall.
   */
  add(
    id: string,
    profile: Profile,
    send: (msg: ServerMessage) => void,
    start?: { x: number; y: number; facing: Direction },
  ): Player {
    const fallback = findSpawn(this.grid);
    const ok = start && !this.grid.isBlocked(start.x, start.y);
    const spawn = ok ? { x: start.x, y: start.y } : fallback;
    const facing: Direction = ok ? start.facing : 'down';
    const player: Player = {
      id,
      eid: this.nextEid++,
      profile,
      get x() {
        return this.state.x;
      },
      get y() {
        return this.state.y;
      },
      publicChanged: false,
      known: new Set(),
      state: { ...spawn, facing, path: [] },
      dest: null,
      held: null,
      steps: [],
      target: null,
      wasMoving: false,
      chatLimiter: new RateLimiter(this.chat.ratePerSec, this.chat.burst, this.now),
      send,
    };
    this.players.set(id, player);
    this.interest.add(player);
    send({
      type: 'welcome',
      playerId: id,
      tickRate: this.tickRate,
      holdDelayMs: this.holdDelayMs,
      name: profile.name,
      hair: profile.hair,
      clothing: profile.clothing,
      x: spawn.x,
      y: spawn.y,
      facing,
    });
    return player;
  }

  /** Where every player is now, for saving. */
  positions(): Array<{ id: string; x: number; y: number; facing: Direction }> {
    return [...this.players.values()].map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      facing: p.state.facing,
    }));
  }

  /** The next tick tells everyone who could see this player that it is gone. */
  remove(id: string): void {
    const player = this.players.get(id);
    if (player) this.interest.remove(player);
    this.players.delete(id);
  }

  /** Record a validated intent. Nothing moves until the next tick. Chat is delivered at once. */
  handle(player: Player, msg: ClientMessage): void {
    switch (msg.type) {
      case 'auth':
        break; // handled by the connection before the player exists
      case 'hold':
        player.held = msg.dir;
        break;
      case 'step':
        if (player.steps.length < MAX_QUEUED_STEPS) player.steps.push(msg.dir);
        break;
      case 'moveTo':
        player.target = { x: msg.x, y: msg.y };
        break;
      case 'chat':
      case 'whisper':
        this.handleChat(player, msg);
        break;
    }
  }

  /**
   * Check a chat message and deliver it. The server picks the listeners: nearby players for
   * local, everyone for zone, one named player for a whisper. The sender always gets its own
   * line back, so the client shows only what the server accepted.
   * shortcut: local chat scans every player in the zone. Fine for hundreds; use the interest
   * grid if zones grow. Friends chat, mute and block arrive with Task 12.
   */
  private handleChat(
    player: Player,
    msg: Extract<ClientMessage, { type: 'chat' | 'whisper' }>,
  ): void {
    if (!player.chatLimiter.take())
      return player.send({ type: 'chatError', reason: 'rate_limited' });
    const text = cleanChatText(msg.text);
    if (!text) return player.send({ type: 'chatError', reason: 'empty' });
    const from = player.profile.name;

    if (msg.type === 'whisper') {
      const wanted = msg.to.toLowerCase();
      const targets = [...this.players.values()].filter(
        (q) => q.profile.name.toLowerCase() === wanted,
      );
      if (targets.length === 0) return player.send({ type: 'chatError', reason: 'no_such_player' });
      if (targets.length > 1) return player.send({ type: 'chatError', reason: 'ambiguous_name' });
      const [target] = targets as [Player];
      const line: ServerMessage = {
        type: 'chat',
        channel: 'whisper',
        from,
        to: target.profile.name,
        text,
      };
      target.send(line);
      if (target !== player) player.send(line);
      return;
    }

    const line: ServerMessage = { type: 'chat', channel: msg.channel, from, text };
    const r = this.chat.localRadius;
    for (const q of this.players.values()) {
      if (
        msg.channel === 'zone' ||
        Math.max(Math.abs(q.x - player.x), Math.abs(q.y - player.y)) <= r
      ) {
        q.send(line);
      }
    }
  }

  /**
   * Advance every player one step and tell each client the result. Two passes, so that every
   * client sees the same finished tick: first everyone moves, then each client gets its news.
   */
  tick(): void {
    this.tickCount++;
    for (const p of this.players.values()) {
      const target = p.target;
      p.target = null;
      // The server plans the route. A target that is out of bounds, blocked or unreachable
      // gives no path, and the player keeps whatever it was doing.
      // One move per tick. A queued press goes first, then the held key. Either beats a click.
      const dir = p.steps.shift() ?? p.held;
      const newPath = target && !dir ? findPath(this.grid, p.state, target) : null;

      const result = tickMovement(p.state, { held: dir, newPath }, this.grid);
      const before = p.state;
      const beforeDest = p.dest;
      p.state = result.state;
      p.dest = nextDestination(p.dest, {
        held: dir !== null,
        newPath,
        pathLeft: p.state.path.length,
        moved: result.moved,
      });
      // An idle player costs no bandwidth. Anything that changed, or just stopped, is sent.
      const changed =
        result.moved ||
        p.wasMoving ||
        p.state.facing !== before.facing ||
        p.state.path.length > 0 ||
        p.dest?.x !== beforeDest?.x ||
        p.dest?.y !== beforeDest?.y;
      p.wasMoving = result.moved;
      p.publicChanged =
        p.state.x !== before.x || p.state.y !== before.y || p.state.facing !== before.facing;
      if (p.publicChanged) this.interest.update(p);
      if (!changed) continue;
      p.send({
        type: 'state',
        tick: this.tickCount,
        x: p.state.x,
        y: p.state.y,
        facing: p.state.facing,
        moved: result.moved,
        path: p.state.path,
        dest: p.dest,
      });
    }

    for (const p of this.players.values()) this.sendDelta(p);
    for (const p of this.players.values()) p.publicChanged = false;
  }

  /**
   * Tell one client what changed among the players it can see: who came into view, who changed
   * tile or facing, who left. Compares what the client knows with who is in range now.
   * shortcut: rebuilds each client's visible set every tick, which costs players x neighbours.
   * Fine for hundreds of players in one zone. Upgrade to chunk enter and leave events if it shows.
   */
  private sendDelta(p: Player): void {
    let visible = this.interest.near(p).filter((q) => q !== p);
    if (visible.length > this.maxVisible) {
      const dist = (q: Player): number => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y));
      visible = visible.sort((a, b) => dist(a) - dist(b)).slice(0, this.maxVisible);
    }
    const spawn: PlayerSpawn[] = [];
    const move: PlayerMove[] = [];
    const despawn: number[] = [];
    const inRange = new Set<number>();
    for (const q of visible) {
      inRange.add(q.eid);
      if (!p.known.has(q.eid)) {
        spawn.push({
          id: q.eid,
          name: q.profile.name,
          hair: q.profile.hair,
          clothing: q.profile.clothing,
          x: q.x,
          y: q.y,
          facing: q.state.facing,
        });
      } else if (q.publicChanged) {
        move.push({ id: q.eid, x: q.x, y: q.y, facing: q.state.facing });
      }
    }
    for (const id of p.known) if (!inRange.has(id)) despawn.push(id);
    if (spawn.length + move.length + despawn.length === 0) return;
    for (const s of spawn) p.known.add(s.id);
    for (const id of despawn) p.known.delete(id);
    p.send({ type: 'delta', tick: this.tickCount, spawn, move, despawn });
  }
}
