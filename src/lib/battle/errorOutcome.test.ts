import { describe, expect, it } from 'vitest';
import { outcomeForErrors } from './errorOutcome';
import type { FighterResult } from '../../types/battle';

function result(slotId: FighterResult['slotId'], status: FighterResult['status']): FighterResult {
  return {
    slotId,
    status,
    content: status === 'done' ? 'ok' : '',
    ttftMs: null,
    durationMs: null,
    tokensPerSec: null,
  };
}

describe('outcomeForErrors', () => {
  it('gives the win to the only fighter that finished', () => {
    expect(outcomeForErrors([result('A', 'done'), result('B', 'error')])).toBe('A');
  });

  it('marks the round both weak when every fighter errors', () => {
    expect(outcomeForErrors([result('A', 'error'), result('B', 'error')])).toBe('both_bad');
  });

  it('waits while a fighter is still writing, and leaves a vote when two succeed', () => {
    expect(outcomeForErrors([result('A', 'error'), result('B', 'streaming')])).toBeNull();
    expect(outcomeForErrors([result('A', 'done'), result('B', 'done'), result('C', 'error')])).toBeNull();
  });
});
