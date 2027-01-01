import {
  findPath,
  findSpawn,
  nextDestination,
  tickMovement,
  type ClientMessage,
  type CollisionGrid,
  type Direction,
  type MovementState,
  type Point,
  type ServerMessage,
} from '@game/shared';

/** Taps waiting for a tick. More than this in one tick is button mashing and is dropped. */
export const MAX_QUEUED_STEPS = 3;

export interface Player {
  id: string;
  state: MovementState;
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
  send: (msg: ServerMessage) => void;
}

/**
 * All players in one zone. Knows nothing about sockets: a connection hands in `send`.
 * shortcut: one zone, one grid. Zones and instances arrive in Task 8.
 */
export class World {
  private readonly players = new Map<string, Player>();
  private tickCount = 0;

  constructor(
    readonly grid: CollisionGrid,
    readonly tickRate: number,
    readonly holdDelayMs: number,
  ) {}

  get size(): number {
    return this.players.size;
  }

  add(id: string, send: (msg: ServerMessage) => void): Player {
    const spawn = findSpawn(this.grid);
    const player: Player = {
      id,
      state: { ...spawn, facing: 'down', path: [] },
      dest: null,
      held: null,
      steps: [],
      target: null,
      wasMoving: false,
      send,
    };
    this.players.set(id, player);
    send({
      type: 'welcome',
      playerId: id,
      tickRate: this.tickRate,
      holdDelayMs: this.holdDelayMs,
      x: spawn.x,
      y: spawn.y,
      facing: 'down',
    });
    return player;
  }

  remove(id: string): void {
    this.players.delete(id);
  }

  /** Record a validated intent. Nothing moves until the next tick. */
  handle(player: Player, msg: ClientMessage): void {
    if (msg.type === 'hold') player.held = msg.dir;
    else if (msg.type === 'step') {
      if (player.steps.length < MAX_QUEUED_STEPS) player.steps.push(msg.dir);
    } else player.target = { x: msg.x, y: msg.y };
  }

  /** Advance every player one step and tell each client the result. */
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
  }
}
