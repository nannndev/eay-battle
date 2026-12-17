import { describe, expect, it } from 'vitest';
import { buildCssBattlePrompt, partialCssBattleHtml } from './cssBattle';

describe('buildCssBattlePrompt', () => {
  it('locks the drawing to a 400 by 300 pure CSS document', () => {
    const prompt = buildCssBattlePrompt('a trash bin');
    expect(prompt).toContain('Target: a trash bin');
    expect(prompt).toContain('400 by 300');
    expect(prompt).toContain('No JavaScript');
  });
});

describe('partialCssBattleHtml', () => {
  it('returns streamed HTML up to the last complete tag', () => {
    expect(partialCssBattleHtml('```html\n<style>body{}</style><div cla')).toBe('<style>body{}</style>');
    expect(partialCssBattleHtml('ok\n```html\n<p>a</p>\n```\ntrailing')).toBe('<p>a</p>');
  });

  it('returns null before the fence or the first tag', () => {
    expect(partialCssBattleHtml('Thinking...')).toBeNull();
    expect(partialCssBattleHtml('```html\n<sty')).toBeNull();
  });
});
