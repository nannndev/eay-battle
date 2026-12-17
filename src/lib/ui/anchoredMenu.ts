import type { CSSProperties } from 'react';

export function anchoredMenu(
  rect: DOMRect,
  width: number,
  align: 'start' | 'end'
): { style: CSSProperties; listMaxHeight: number } {
  const margin = 8;
  const spaceBelow = window.innerHeight - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const openUp = spaceAbove >= 200;
  const room = Math.max(160, Math.min(420, openUp ? spaceAbove : spaceBelow));
  const listMaxHeight = Math.max(96, room - 148);
  let left = align === 'end' ? rect.right - width : rect.left;
  if (left + width > window.innerWidth - margin) left = Math.max(margin, window.innerWidth - margin - width);
  if (left < margin) left = margin;

  const style: CSSProperties = openUp
    ? { position: 'fixed', left, width, maxHeight: room, bottom: window.innerHeight - rect.top + 6, zIndex: 80 }
    : { position: 'fixed', left, width, maxHeight: room, top: rect.bottom + 6, zIndex: 80 };
  return { style, listMaxHeight };
}
