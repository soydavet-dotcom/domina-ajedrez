import type { EngineOption, SearchLimit } from './types';
export type EngineFamily = 'full' | 'lite';
export type Profile = 'quick' | 'normal' | 'deep' | 'maximum' | 'custom';
export const PREFERENCES_KEY = 'domina.stockfish.preferences.v1';
export interface EnginePreferences {
  autoAnalysis: boolean;
  threads: number;
  hashMb: number;
  multiPv: number;
  depth: number;
  timeMs: number;
  mode: SearchLimit['type'];
  variant: EngineFamily;
  profile: Profile;
}
export interface DeviceBudget {
  cores: number;
  hashMax: number;
  mobile: boolean;
}
export function deviceBudget(): DeviceBudget {
  const cores = Math.max(1, navigator.hardwareConcurrency || 2);
  const memory = (navigator as Navigator & { deviceMemory?: number })
    .deviceMemory;
  const mobile = matchMedia('(pointer: coarse)').matches && innerWidth < 1024;
  return {
    cores,
    mobile,
    hashMax: Math.max(
      16,
      Math.min(
        mobile ? 256 : 1024,
        memory ? Math.floor((memory * 1024) / 8) : mobile ? 128 : 512,
      ),
    ),
  };
}
export function defaults(budget: DeviceBudget): EnginePreferences {
  return {
    autoAnalysis: true,
    threads: Math.max(1, Math.min(4, Math.floor(budget.cores / 2))),
    hashMb: Math.min(budget.mobile ? 32 : 128, budget.hashMax),
    multiPv: 1,
    depth: 18,
    timeMs: 5000,
    mode: 'movetime',
    variant: 'full',
    profile: 'normal',
  };
}
export function spinRange(
  options: EngineOption[],
  name: string,
  min: number,
  max: number,
) {
  const option = options.find(
    (option) => option.name === name && option.type === 'spin',
  );
  return {
    min: Math.max(min, option?.min ?? min),
    max: Math.min(max, option?.max ?? max),
  };
}
export function sanitizePreferences(
  value: unknown,
  budget: DeviceBudget,
): EnginePreferences {
  const base = defaults(budget);
  if (!value || typeof value !== 'object') return base;
  const input = value as Record<string, unknown>;
  const integer = (key: keyof EnginePreferences, min: number, max: number) =>
    typeof input[key] === 'number' && Number.isSafeInteger(input[key])
      ? Math.max(min, Math.min(max, input[key] as number))
      : (base[key] as number);
  return {
    autoAnalysis:
      typeof input.autoAnalysis === 'boolean' ? input.autoAnalysis : true,
    threads: integer('threads', 1, budget.cores),
    hashMb: integer('hashMb', 1, budget.hashMax),
    multiPv: [1, 2, 3, 5].includes(input.multiPv as number)
      ? (input.multiPv as number)
      : 1,
    depth: integer('depth', 1, 128),
    timeMs: integer('timeMs', 1, 86_400_000),
    mode: ['depth', 'movetime', 'infinite'].includes(input.mode as string)
      ? (input.mode as EnginePreferences['mode'])
      : base.mode,
    variant: input.variant === 'lite' ? 'lite' : 'full',
    profile: ['quick', 'normal', 'deep', 'maximum', 'custom'].includes(
      input.profile as string,
    )
      ? (input.profile as Profile)
      : 'custom',
  };
}
export function applyProfile(
  prefs: EnginePreferences,
  profile: Exclude<Profile, 'custom'>,
): EnginePreferences {
  return {
    ...prefs,
    profile,
    multiPv: 1,
    mode: profile === 'maximum' ? 'infinite' : 'movetime',
    timeMs:
      profile === 'quick'
        ? 1000
        : profile === 'normal'
          ? 5000
          : profile === 'deep'
            ? 30000
            : prefs.timeMs,
  };
}
export function preferenceLimit(prefs: EnginePreferences): SearchLimit {
  return prefs.mode === 'infinite'
    ? { type: 'infinite' }
    : prefs.mode === 'depth'
      ? { type: 'depth', depth: prefs.depth }
      : { type: 'movetime', milliseconds: prefs.timeMs };
}
