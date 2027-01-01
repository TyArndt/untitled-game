/** Tint that shows `color` as the main hair colour. The hair art's main grey is 200/255. */
const HAIR_MAIN = 200;

export function hairTint(color: number): number {
  const channel = (shift: number): number =>
    Math.min(255, Math.round((((color >> shift) & 0xff) * 255) / HAIR_MAIN));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}
