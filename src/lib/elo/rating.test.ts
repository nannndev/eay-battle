import { describe, expect, it } from 'vitest';
import { applyMatchToElo, getAdaptiveKFactor, INITIAL_ELO } from './rating';
import type { BattleMatch } from '../../types/battle';

describe('ELO rating engine', () => {
  it('uses adaptive K-factors based on match count', () => {
    expect(getAdaptiveKFactor(0)).toBe(32);
    expect(getAdaptiveKFactor(15)).toBe(24);
    expect(getAdaptiveKFactor(40)).toBe(16);
  });

  it('awards +16 / -16 for equal-rated 1v1 fighters', () => {
    const match: BattleMatch = {
      id: 'm1',
      mode: 'blind',
      prompt: 'Test prompt',
      fighters: [
        { slotId: 'A', model: 'anthropic/claude-sonnet-4' },
        { slotId: 'B', model: 'google/gemini-2.5-pro' },
      ],
      results: [
        { slotId: 'A', status: 'done', content: 'ok', ttftMs: 120, durationMs: 800, tokensPerSec: 80 },
        { slotId: 'B', status: 'done', content: 'ok', ttftMs: 140, durationMs: 900, tokensPerSec: 70 },
      ],
      winnerSlotId: 'A',
      revealed: true,
      createdAt: 1000,
    };

    const { entries, deltas } = applyMatchToElo([], match);
    expect(deltas.A).toBe(16);
    expect(deltas.B).toBe(-16);
    expect(entries[0].modelId).toBe('anthropic/claude-sonnet-4');
    expect(entries[0].rating).toBe(INITIAL_ELO + 16);
    expect(entries[1].rating).toBe(INITIAL_ELO - 16);
  });
});
