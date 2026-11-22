import type { SlotId } from '../../types/battle';

export interface SlotTheme {
  color: string;
  soft: string;
  label: string;
}

const PALETTE: Record<SlotId, SlotTheme> = {
  A: { color: 'var(--slot-a)', soft: 'var(--slot-a-soft)', label: 'Coral Corner' },
  B: { color: 'var(--slot-b)', soft: 'var(--slot-b-soft)', label: 'Mint Corner' },
  C: { color: 'var(--slot-c)', soft: 'var(--slot-c-soft)', label: 'Amber Corner' },
  D: { color: 'var(--slot-d)', soft: 'var(--slot-d-soft)', label: 'Violet Corner' },
};

const ORDER: readonly SlotId[] = ['A', 'B', 'C', 'D'];

export function getSlotTheme(slotId: SlotId): SlotTheme {
  return PALETTE[slotId] ?? PALETTE.A;
}

export function getSlotThemeByIndex(index: number): SlotTheme {
  return PALETTE[ORDER[index % ORDER.length]];
}
