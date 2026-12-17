import type { BattleMatch, BenchmarkRunSnapshot, EloEntry } from '../../types/battle';
import type { GatewayConfig } from '../../types/gateway';
import { applyMatchToElo } from '../elo/rating';
import { gwFetch } from './http';
import { secondsToMs } from './map';

export interface BattleRecord {
  id: string;
  mode: string;
  category?: string | null;
  data: unknown;
  created_at: number;
}

export interface EloRatingRecord {
  fighter: string;
  rating: number;
  wins: number;
  losses: number;
  ties: number;
  matches: number;
  updated_at: number;
}

export interface BenchmarkRecord {
  id: string;
  suite_id: string;
  name: string;
  data: unknown;
  created_at: number;
}

function isBattleMatch(value: unknown): value is BattleMatch {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<BattleMatch>;
  return typeof row.prompt === 'string' && Array.isArray(row.fighters) && Array.isArray(row.results);
}

export function mapBattleRecord(record: BattleRecord): BattleMatch | null {
  if (!isBattleMatch(record.data)) return null;
  return {
    ...record.data,
    id: record.id,
    mode: (record.mode as BattleMatch['mode']) || record.data.mode,
    category: record.category ?? record.data.category,
    createdAt: record.data.createdAt || secondsToMs(record.created_at),
  };
}

export function mapEloRecord(record: EloRatingRecord, previous?: EloEntry): EloEntry {
  return {
    modelId: record.fighter,
    rating: Math.round(record.rating),
    matches: record.matches,
    wins: record.wins,
    losses: record.losses,
    ties: record.ties,
    avgTtftMs: previous?.avgTtftMs ?? null,
    avgTokPerSec: previous?.avgTokPerSec ?? null,
    lastDelta: previous ? Math.round(record.rating) - previous.rating : 0,
    updatedAt: secondsToMs(record.updated_at),
  };
}

export function pairwiseEloJobs(match: BattleMatch): Array<{
  fighter_a: string;
  fighter_b: string;
  outcome: 'a' | 'b' | 'tie' | 'both_bad';
}> {
  const winner = match.winnerSlotId;
  if (!winner) return [];
  const jobs: Array<{
    fighter_a: string;
    fighter_b: string;
    outcome: 'a' | 'b' | 'tie' | 'both_bad';
  }> = [];

  for (let i = 0; i < match.fighters.length; i += 1) {
    for (let j = i + 1; j < match.fighters.length; j += 1) {
      const a = match.fighters[i];
      const b = match.fighters[j];
      if (a.model === b.model) continue;
      if (winner === 'tie' || winner === 'both_bad') {
        jobs.push({ fighter_a: a.model, fighter_b: b.model, outcome: winner });
        continue;
      }
      if (a.slotId === winner) {
        jobs.push({ fighter_a: a.model, fighter_b: b.model, outcome: 'a' });
      } else if (b.slotId === winner) {
        jobs.push({ fighter_a: a.model, fighter_b: b.model, outcome: 'b' });
      }
    }
  }
  return jobs;
}

export async function listBattles(config: GatewayConfig, limit = 50): Promise<BattleMatch[]> {
  const res = await gwFetch<{ battles?: BattleRecord[] }>(config, `/gateway/battles?limit=${limit}`);
  return (res.battles ?? []).map(mapBattleRecord).filter((m): m is BattleMatch => m !== null);
}

export async function saveBattle(config: GatewayConfig, match: BattleMatch): Promise<void> {
  await gwFetch(config, '/gateway/battles', {
    method: 'POST',
    body: JSON.stringify({
      id: match.id,
      mode: match.mode,
      category: match.category,
      data: match,
    }),
  });
}

export async function deleteBattle(config: GatewayConfig, id: string): Promise<void> {
  await gwFetch(config, `/gateway/battles/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function listElo(config: GatewayConfig): Promise<EloRatingRecord[]> {
  const res = await gwFetch<{ ratings?: EloRatingRecord[] }>(config, '/gateway/elo');
  return res.ratings ?? [];
}

export async function recordEloMatch(
  config: GatewayConfig,
  job: { fighter_a: string; fighter_b: string; outcome: string }
): Promise<void> {
  await gwFetch(config, '/gateway/elo/match', {
    method: 'POST',
    body: JSON.stringify(job),
  });
}

export async function resetElo(config: GatewayConfig): Promise<void> {
  await gwFetch(config, '/gateway/elo', { method: 'DELETE' });
}

export async function listBenchmarks(config: GatewayConfig, limit = 50): Promise<BenchmarkRecord[]> {
  const res = await gwFetch<{ benchmarks?: BenchmarkRecord[] }>(
    config,
    `/gateway/benchmarks?limit=${limit}`
  );
  return res.benchmarks ?? [];
}

export async function saveBenchmark(config: GatewayConfig, snapshot: BenchmarkRunSnapshot): Promise<void> {
  await gwFetch(config, '/gateway/benchmarks', {
    method: 'POST',
    body: JSON.stringify({
      id: snapshot.id,
      suite_id: snapshot.suiteId,
      name: snapshot.name,
      data: snapshot,
    }),
  });
}

export async function deleteBenchmark(config: GatewayConfig, id: string): Promise<void> {
  await gwFetch(config, `/gateway/benchmarks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function mergeEloWithLocalMetrics(server: EloEntry[], local: readonly EloEntry[]): EloEntry[] {
  const localById = new Map(local.map((entry) => [entry.modelId, entry]));
  return server
    .map((entry) => {
      const prev = localById.get(entry.modelId);
      return {
        ...entry,
        avgTtftMs: prev?.avgTtftMs ?? entry.avgTtftMs,
        avgTokPerSec: prev?.avgTokPerSec ?? entry.avgTokPerSec,
        lastDelta: prev?.lastDelta ?? entry.lastDelta,
      };
    })
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins);
}

export function localDeltasForMatch(entries: readonly EloEntry[], match: BattleMatch): Record<string, number> {
  return applyMatchToElo(entries, match).deltas;
}
