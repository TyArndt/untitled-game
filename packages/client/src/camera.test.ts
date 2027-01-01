import { describe, expect, it } from 'vitest';
import { cameraOffset, chooseZoom } from './camera.js';

describe('camera', () => {
  const map = { width: 640, height: 480 };

  it('centers a map smaller than the screen', () => {
    expect(cameraOffset({ width: 1000, height: 800 }, map, { x: 0, y: 0 }, 1)).toEqual({
      x: 180,
      y: 160,
    });
  });

  it('follows the player and stops at the map edges', () => {
    const view = { width: 320, height: 240 };
    expect(cameraOffset(view, map, { x: 320, y: 240 }, 1)).toEqual({ x: -160, y: -120 });
    expect(cameraOffset(view, map, { x: 0, y: 0 }, 1)).toEqual({ x: 0, y: 0 });
    expect(cameraOffset(view, map, { x: 640, y: 480 }, 1)).toEqual({ x: -320, y: -240 });
  });

  it('scales the focus by the zoom', () => {
    const view = { width: 320, height: 240 };
    expect(cameraOffset(view, map, { x: 320, y: 240 }, 2)).toEqual({ x: -480, y: -360 });
  });

  it('picks whole zooms from 1 to 4', () => {
    expect(chooseZoom({ width: 390, height: 844 }, 32)).toBe(1);
    expect(chooseZoom({ width: 1280, height: 720 }, 32)).toBe(2);
    expect(chooseZoom({ width: 3840, height: 2160 }, 32)).toBe(4);
    expect(chooseZoom({ width: 100, height: 100 }, 32)).toBe(1);
  });
});
