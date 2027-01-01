import { describe, expect, it } from 'vitest';
import { greeting } from './greeting.js';

describe('client', () => {
  it('has a placeholder greeting', () => {
    expect(greeting).toBe('Untitled Game client');
  });
});
