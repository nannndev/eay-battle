import type { BattleFighter, SlotId } from '../../types/battle';

export const SLOT_IDS: readonly SlotId[] = ['A', 'B', 'C', 'D'];

export function fisherYatesShuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function assignShuffledSlots(
  fighters: readonly BattleFighter[],
  blindMode: boolean,
  rng: () => number = Math.random
): BattleFighter[] {
  const ordered = blindMode ? fisherYatesShuffle(fighters, rng) : [...fighters];
  return ordered.map((fighter, index) => ({
    ...fighter,
    slotId: SLOT_IDS[index] ?? 'A',
  }));
}
