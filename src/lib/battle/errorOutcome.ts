import type { FighterResult, SlotId } from '../../types/battle';

export function outcomeForErrors(
  results: readonly FighterResult[]
): SlotId | 'both_bad' | null {
  if (results.length === 0 || results.some((result) => result.status === 'streaming' || result.status === 'idle')) {
    return null;
  }

  const failed = results.filter((result) => result.status === 'error');
  if (failed.length === 0) return null;

  const succeeded = results.filter((result) => result.status === 'done');
  if (succeeded.length === 1 && failed.length === results.length - 1) {
    return succeeded[0].slotId;
  }
  if (succeeded.length === 0 && failed.length === results.length) {
    return 'both_bad';
  }
  return null;
}
