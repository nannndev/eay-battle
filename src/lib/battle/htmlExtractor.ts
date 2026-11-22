export interface ExtractedPreview {
  html: string;
  sourceKind: 'html' | 'svg' | 'composed';
}

const FENCE_RE = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;

function wrapDocument(bodyContent: string, css = '', js = ''): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; min-height: 100%; font-family: system-ui, -apple-system, sans-serif; }
  ${css}
</style>
</head>
<body>
${bodyContent}
${js ? `<script>\n${js}\n</script>` : ''}
</body>
</html>`;
}

export function extractRunnableHtml(markdown: string): ExtractedPreview | null {
  if (!markdown || !markdown.trim()) return null;

  const blocks: { lang: string; code: string }[] = [];
  let match: RegExpExecArray | null;
  const re = new RegExp(FENCE_RE.source, 'g');

  while ((match = re.exec(markdown)) !== null) {
    blocks.push({
      lang: (match[1] || '').toLowerCase(),
      code: match[2].trim(),
    });
  }

  const htmlBlock = blocks.find((b) => b.lang === 'html' || b.lang === 'htm');
  const cssBlock = blocks.find((b) => b.lang === 'css');
  const jsBlock = blocks.find((b) => b.lang === 'js' || b.lang === 'javascript');
  const svgBlock = blocks.find((b) => b.lang === 'svg');

  if (htmlBlock) {
    const looksFullDoc = /<!doctype|<html[\s>]/i.test(htmlBlock.code);
    if (looksFullDoc && !cssBlock && !jsBlock) {
      return { html: htmlBlock.code, sourceKind: 'html' };
    }
    return {
      html: wrapDocument(htmlBlock.code, cssBlock?.code ?? '', jsBlock?.code ?? ''),
      sourceKind: cssBlock || jsBlock ? 'composed' : 'html',
    };
  }

  if (svgBlock) {
    return {
      html: wrapDocument(
        `<div style="display:grid;place-items:center;min-height:100vh;background:#0b0f17;padding:16px;">${svgBlock.code}</div>`
      ),
      sourceKind: 'svg',
    };
  }

  const rawDocMatch = markdown.match(/<!doctype html[\s\S]*<\/html>/i);
  if (rawDocMatch) {
    return { html: rawDocMatch[0], sourceKind: 'html' };
  }

  const rawSvgMatch = markdown.match(/<svg[\s\S]*<\/svg>/i);
  if (rawSvgMatch) {
    return {
      html: wrapDocument(
        `<div style="display:grid;place-items:center;min-height:100vh;background:#0b0f17;padding:16px;">${rawSvgMatch[0]}</div>`
      ),
      sourceKind: 'svg',
    };
  }

  return null;
}
