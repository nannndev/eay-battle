import { describe, expect, it } from 'vitest';
import { extractRunnableHtml } from './htmlExtractor';

describe('extractRunnableHtml', () => {
  it('extracts standalone HTML fenced blocks', () => {
    const md = 'Here it is:\n```html\n<!doctype html><html><body><h1>Hi</h1></body></html>\n```';
    const result = extractRunnableHtml(md);
    expect(result?.sourceKind).toBe('html');
    expect(result?.html).toContain('<h1>Hi</h1>');
  });

  it('composes separate HTML, CSS, and JS fenced blocks', () => {
    const md = '```html\n<div id="a"></div>\n```\n```css\nbody{color:red}\n```\n```js\nconsole.log(1)\n```';
    const result = extractRunnableHtml(md);
    expect(result?.sourceKind).toBe('composed');
    expect(result?.html).toContain('body{color:red}');
    expect(result?.html).toContain('console.log(1)');
  });

  it('returns null when no renderable HTML or SVG exists', () => {
    expect(extractRunnableHtml('Just plain markdown prose.')).toBeNull();
  });
});
