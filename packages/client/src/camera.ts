import type { Point } from '@game/shared';

export interface Size {
  width: number;
  height: number;
}

/** Whole-number zoom: larger screens get bigger pixels, a phone gets 1x. */
export function chooseZoom(view: Size, tileSize: number): number {
  const zoom = Math.floor(Math.min(view.width / (12 * tileSize), view.height / (10 * tileSize)));
  return Math.max(1, Math.min(4, zoom));
}

function axis(view: number, map: number, center: number): number {
  if (map <= view) return Math.round((view - map) / 2); // map smaller than screen: center it
  return Math.round(Math.min(0, Math.max(view - map, view / 2 - center))); // follow, stay inside map
}

/** Screen offset of the world container so `focus` (world pixels) is centered, kept inside the map. */
export function cameraOffset(view: Size, mapPixels: Size, focus: Point, zoom: number): Point {
  return {
    x: axis(view.width, mapPixels.width * zoom, focus.x * zoom),
    y: axis(view.height, mapPixels.height * zoom, focus.y * zoom),
  };
}
