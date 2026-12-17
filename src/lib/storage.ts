import type { GatewayConfig } from '../types/gateway';
import type { BattleMatch, BenchmarkRunSnapshot, BenchmarkSuite, EloEntry } from '../types/battle';

export const STORAGE_KEYS = {
  CONFIG: 'eay_battle_config_v1',
  MATCHES: 'eay_battle_matches_v1',
  ELO: 'eay_battle_elo_v1',
  SUITES: 'eay_battle_suites_v1',
  SNAPSHOTS: 'eay_battle_snapshots_v1',
} as const;

export const DEFAULT_GATEWAY_CONFIG: GatewayConfig = {
  mode: 'sandbox',
  baseUrl: import.meta.env.VITE_EAY_GATEWAY_URL || 'http://127.0.0.1:20129',
  adminToken: '',
  virtualKey: '',
  theme: 'dark',
};

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function hasStoredGatewayConfig(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.CONFIG) !== null;
  } catch {
    return false;
  }
}

export function loadGatewayConfig(): GatewayConfig {
  const stored = readStorage<Partial<GatewayConfig>>(STORAGE_KEYS.CONFIG, {});
  return {
    ...DEFAULT_GATEWAY_CONFIG,
    ...stored,
  };
}

export function saveGatewayConfig(config: GatewayConfig): void {
  writeStorage(STORAGE_KEYS.CONFIG, config);
}

export function loadMatches(): BattleMatch[] {
  return readStorage<BattleMatch[]>(STORAGE_KEYS.MATCHES, []);
}

export function saveMatches(matches: BattleMatch[]): void {
  writeStorage(STORAGE_KEYS.MATCHES, matches.slice(0, 100));
}

export function loadEloEntries(): EloEntry[] {
  return readStorage<EloEntry[]>(STORAGE_KEYS.ELO, []);
}

export function saveEloEntries(entries: EloEntry[]): void {
  writeStorage(STORAGE_KEYS.ELO, entries);
}

export function loadCustomSuites(): BenchmarkSuite[] {
  return readStorage<BenchmarkSuite[]>(STORAGE_KEYS.SUITES, []);
}

export function saveCustomSuites(suites: BenchmarkSuite[]): void {
  writeStorage(STORAGE_KEYS.SUITES, suites);
}

export function loadSnapshots(): BenchmarkRunSnapshot[] {
  return readStorage<BenchmarkRunSnapshot[]>(STORAGE_KEYS.SNAPSHOTS, []);
}

export function saveSnapshots(snapshots: BenchmarkRunSnapshot[]): void {
  writeStorage(STORAGE_KEYS.SNAPSHOTS, snapshots.slice(0, 30));
}
