import type { BattleMatch, EloEntry, SkillImpactEntry, SlotId } from '../../types/battle';

export const INITIAL_ELO = 1500;

export function getAdaptiveKFactor(matchCount: number): number {
  if (matchCount < 10) return 32;
  if (matchCount < 30) return 24;
  return 16;
}

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function createInitialEloEntry(modelId: string, now = Date.now()): EloEntry {
  return {
    modelId,
    rating: INITIAL_ELO,
    matches: 0,
    wins: 0,
    losses: 0,
    ties: 0,
    avgTtftMs: null,
    avgTokPerSec: null,
    lastDelta: 0,
    updatedAt: now,
  };
}

export function applyMatchToElo(
  currentEntries: readonly EloEntry[],
  match: BattleMatch
): { entries: EloEntry[]; deltas: Record<string, number> } {
  const map = new Map<string, EloEntry>();
  for (const entry of currentEntries) {
    map.set(entry.modelId, { ...entry });
  }

  for (const fighter of match.fighters) {
    if (!map.has(fighter.model)) {
      map.set(fighter.model, createInitialEloEntry(fighter.model, match.createdAt));
    }
  }

  const deltas: Record<string, number> = {};
  const winner = match.winnerSlotId;
  if (!winner) {
    return { entries: Array.from(map.values()), deltas };
  }

  // Pairwise ELO calculation across all fighter pairs
  const rawDeltas = new Map<string, number>();
  const fighters = match.fighters;

  for (let i = 0; i < fighters.length; i += 1) {
    for (let j = i + 1; j < fighters.length; j += 1) {
      const fA = fighters[i];
      const fB = fighters[j];
      if (fA.model === fB.model) continue;

      const entryA = map.get(fA.model)!;
      const entryB = map.get(fB.model)!;

      let scoreA = 0.5;
      let scoreB = 0.5;

      if (winner === 'tie') {
        scoreA = 0.5;
        scoreB = 0.5;
      } else if (winner === 'both_bad') {
        scoreA = 0.25;
        scoreB = 0.25;
      } else {
        const winSlot = winner as SlotId;
        if (fA.slotId === winSlot) {
          scoreA = 1;
          scoreB = 0;
        } else if (fB.slotId === winSlot) {
          scoreA = 0;
          scoreB = 1;
        } else {
          // Neither won in a 3- or 4-way match
          continue;
        }
      }

      const expA = expectedScore(entryA.rating, entryB.rating);
      const expB = expectedScore(entryB.rating, entryA.rating);
      const scale = fighters.length > 2 ? 1 / (fighters.length - 1) : 1;

      const dA = getAdaptiveKFactor(entryA.matches) * (scoreA - expA) * scale;
      const dB = getAdaptiveKFactor(entryB.matches) * (scoreB - expB) * scale;

      rawDeltas.set(fA.model, (rawDeltas.get(fA.model) ?? 0) + dA);
      rawDeltas.set(fB.model, (rawDeltas.get(fB.model) ?? 0) + dB);
    }
  }

  for (const fighter of fighters) {
    const entry = map.get(fighter.model)!;
    const roundedDelta = Math.round(rawDeltas.get(fighter.model) ?? 0);
    entry.rating = Math.max(800, entry.rating + roundedDelta);
    entry.matches += 1;
    entry.lastDelta = roundedDelta;
    entry.updatedAt = match.createdAt;
    deltas[fighter.slotId] = roundedDelta;

    if (winner === 'tie') {
      entry.ties += 1;
    } else if (winner === 'both_bad') {
      entry.losses += 1;
    } else if (winner === fighter.slotId) {
      entry.wins += 1;
    } else {
      entry.losses += 1;
    }

    const res = match.results.find((r) => r.slotId === fighter.slotId);
    if (res?.ttftMs !== null && res?.ttftMs !== undefined) {
      entry.avgTtftMs =
        entry.avgTtftMs === null
          ? Math.round(res.ttftMs)
          : Math.round((entry.avgTtftMs * (entry.matches - 1) + res.ttftMs) / entry.matches);
    }
    if (res?.tokensPerSec !== null && res?.tokensPerSec !== undefined) {
      entry.avgTokPerSec =
        entry.avgTokPerSec === null
          ? Number(res.tokensPerSec.toFixed(1))
          : Number(
              ((entry.avgTokPerSec * (entry.matches - 1) + res.tokensPerSec) / entry.matches).toFixed(1)
            );
    }
  }

  const sorted = Array.from(map.values()).sort((a, b) => b.rating - a.rating);
  return { entries: sorted, deltas };
}

export function aggregateSkillImpact(matches: readonly BattleMatch[]): SkillImpactEntry[] {
  const stats = new Map<string, { matches: number; wins: number; deltaSum: number }>();

  for (const match of matches) {
    if (!match.winnerSlotId) continue;
    for (const fighter of match.fighters) {
      const skills = fighter.skills ?? [];
      const won = match.winnerSlotId === fighter.slotId;
      const delta = match.eloDeltas?.[fighter.slotId] ?? 0;

      for (const skillId of skills) {
        const prev = stats.get(skillId) ?? { matches: 0, wins: 0, deltaSum: 0 };
        prev.matches += 1;
        if (won) prev.wins += 1;
        prev.deltaSum += delta;
        stats.set(skillId, prev);
      }
    }
  }

  return Array.from(stats.entries())
    .map(([skillId, s]) => ({
      skillId,
      matches: s.matches,
      wins: s.wins,
      winRate: s.matches > 0 ? Math.round((s.wins / s.matches) * 100) : 0,
      avgEloDelta: s.matches > 0 ? Number((s.deltaSum / s.matches).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.winRate - a.winRate || b.matches - a.matches);
}
