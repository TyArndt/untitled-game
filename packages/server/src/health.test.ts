import { describe, expect, it } from 'vitest';
import { handleHealth } from './health.js';

describe('health', () => {
  it('reports ok', () => {
    expect(handleHealth()).toEqual({ status: 'ok' });
  });
});
