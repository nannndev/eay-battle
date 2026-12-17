export const CSS_BATTLE_TARGETS = [
  'a trash bin seen from the front, with a lid and a small mark on the body',
  'a coffee cup with a sleeve and one wisp of steam',
  'a house with a door, two windows, and a chimney',
] as const;

/** The HTML streamed so far inside the reply's ```html fence, cut at the last complete tag. */
export function partialCssBattleHtml(content: string): string | null {
  const open = content.match(/```html?[^\n]*\n/i);
  if (!open || open.index === undefined) return null;
  const body = content.slice(open.index + open[0].length).split('```')[0];
  const end = body.lastIndexOf('>');
  return end < 0 ? null : body.slice(0, end + 1);
}

export function buildCssBattlePrompt(target: string): string {
  return [
    'CSS battle. Draw the target as one HTML document.',
    'The viewport is exactly 400 by 300. Style the body as that full canvas.',
    'Use only HTML and CSS. No JavaScript, no external images, fonts, or network requests.',
    'Draw with elements, borders, gradients, shadows, and clip-path.',
    'Reply with only one ```html fence and no other text.',
    `Target: ${target.trim()}`,
  ].join('\n');
}
