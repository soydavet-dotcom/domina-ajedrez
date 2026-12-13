import { describe, expect, it } from 'vitest';
import {
  applyProfile,
  defaults,
  preferenceLimit,
  sanitizePreferences,
  spinRange,
} from '../features/engine/preferences';
const budget = { cores: 8, hashMax: 512, mobile: false };
describe('Preferencias Stockfish', () => {
  it('elige Full, NORMAL y recursos moderados por dispositivo', () => {
    expect(defaults(budget)).toMatchObject({
      variant: 'full',
      profile: 'normal',
      threads: 4,
      hashMb: 128,
      multiPv: 1,
      timeMs: 5000,
    });
    expect(defaults({ cores: 1, hashMax: 64, mobile: true })).toMatchObject({
      threads: 1,
      hashMb: 32,
    });
  });
  it('aplica los cuatro perfiles conservando el presupuesto elegido', () => {
    const prefs = { ...defaults(budget), threads: 3, hashMb: 256, multiPv: 5 };
    for (const [profile, milliseconds] of [
      ['quick', 1000],
      ['normal', 5000],
      ['deep', 30000],
    ] as const)
      expect(preferenceLimit(applyProfile(prefs, profile))).toEqual({
        type: 'movetime',
        milliseconds,
      });
    expect(applyProfile(prefs, 'maximum')).toMatchObject({
      mode: 'infinite',
      threads: 3,
      hashMb: 256,
      multiPv: 1,
    });
  });
  it('valida preferencias persistidas corruptas o de otro dispositivo', () => {
    expect(sanitizePreferences(null, budget)).toEqual(defaults(budget));
    expect(
      sanitizePreferences(
        {
          threads: 999,
          hashMb: 9999,
          multiPv: 200,
          depth: -1,
          timeMs: Infinity,
          variant: 'fake',
        },
        budget,
      ),
    ).toMatchObject({
      threads: 8,
      hashMb: 512,
      multiPv: 1,
      depth: 1,
      timeMs: 5000,
      variant: 'full',
    });
    expect(
      spinRange(
        [{ name: 'Hash', type: 'spin', min: 16, max: 64, vars: [] }],
        'Hash',
        1,
        512,
      ),
    ).toEqual({ min: 16, max: 64 });
  });
});
