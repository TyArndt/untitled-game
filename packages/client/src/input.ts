import type { Direction } from '@game/shared';
import { DirectionStack } from './direction-stack.js';

const KEYS: Record<string, Direction> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

/** Keyboard, arrow pad and pointer input. The game samples it once per tick. */
export class Input {
  private readonly stack = new DirectionStack();
  private presses: Direction[] = [];
  private click: { clientX: number; clientY: number } | null = null;

  constructor(canvas: HTMLElement, pad: HTMLElement | null) {
    window.addEventListener('keydown', (e) => {
      const dir = KEYS[e.code];
      if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) {
        this.stack.press(e.code, dir);
        this.presses.push(dir);
      }
    });
    window.addEventListener('keyup', (e) => this.stack.release(e.code));
    window.addEventListener('blur', () => this.stack.clear());

    // Mouse click and touch tap both arrive as a primary pointerdown on the canvas.
    canvas.addEventListener('pointerdown', (e) => {
      if (e.isPrimary && e.button === 0) this.click = { clientX: e.clientX, clientY: e.clientY };
    });

    pad?.querySelectorAll<HTMLElement>('[data-dir]').forEach((button) => {
      const dir = button.dataset.dir as Direction;
      const id = `pad:${dir}`;
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        this.stack.press(id, dir);
        this.presses.push(dir);
      });
      const up = (): void => this.stack.release(id);
      button.addEventListener('pointerup', up);
      button.addEventListener('pointercancel', up);
      button.addEventListener('lostpointercapture', up);
      button.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  held(): Direction | null {
    return this.stack.current();
  }

  /** Every key or pad press since the previous call, oldest first. A tap is never lost. */
  takePresses(): Direction[] {
    const p = this.presses;
    this.presses = [];
    return p;
  }

  /** The last click or tap since the previous call, in screen coordinates. */
  takeClick(): { clientX: number; clientY: number } | null {
    const c = this.click;
    this.click = null;
    return c;
  }
}
