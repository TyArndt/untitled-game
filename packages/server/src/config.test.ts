import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('has defaults', () => {
    const c = loadConfig({});
    expect(c.port).toBe(3000);
    expect(c.tickRate).toBe(5);
    expect(c.allowedOrigins).toEqual(['http://localhost:5173', 'http://127.0.0.1:5173']);
  });

  it('reads and trims a list of origins', () => {
    const c = loadConfig({ ALLOWED_ORIGINS: ' https://a.example , https://b.example,' });
    expect(c.allowedOrigins).toEqual(['https://a.example', 'https://b.example']);
  });

  it('refuses a bad tick rate', () => {
    expect(() => loadConfig({ TICK_RATE: '0' })).toThrow(/TICK_RATE/);
    expect(() => loadConfig({ TICK_RATE: 'fast' })).toThrow(/TICK_RATE/);
  });
});
