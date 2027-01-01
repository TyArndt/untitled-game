import { describe, expect, it } from 'vitest';
import { hairTint } from './hair.js';

describe('hairTint', () => {
  it('scales each channel by 255/200 and caps at 255', () => {
    expect(hairTint(0x640000)).toBe(0x800000);
    expect(hairTint(0xd9a441)).toBe(0xffd153);
  });
});
