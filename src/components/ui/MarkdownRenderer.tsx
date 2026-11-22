import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

interface ParsedBlock {
  type: 'code' | 'text';
  lang?: string;
  body: string;
}

function splitCodeFences(markdown: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const fenceRe = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRe.exec(markdown)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: 'text', body: markdown.slice(lastIndex, match.index) });
    }
    blocks.push({ type: 'code', lang: match[1] || 'text', body: match[2].trimEnd() });
    lastIndex = fenceRe.lastIndex;
  }

  if (lastIndex < markdown.length) {
    blocks.push({ type: 'text', body: markdown.slice(lastIndex) });
  }
  return blocks;
}

function renderInline(line: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = tokenRe.exec(line)) !== null) {
    if (m.index > last) {
      parts.push(line.slice(last, m.index));
    }
    const token = m[0];
    if (token.startsWith('**')) {
      parts.push(
        <strong key={idx++} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`')) {
      parts.push(
        <code
          key={idx++}
          className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] font-mono text-[12px] text-[var(--text-primary)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    last = tokenRe.lastIndex;
  }

  if (last < line.length) {
    parts.push(line.slice(last));
  }
  return parts;
}

function CodeBlock({ lang, body }: { lang: string; body: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(body);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="my-3 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
        <span>{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code block"
          title="Copy code"
          className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs leading-relaxed font-mono text-[var(--text-secondary)]">
        <code>{body}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const blocks = splitCodeFences(content);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)] break-words">
      {blocks.map((block, bIdx) => {
        if (block.type === 'code') {
          return <CodeBlock key={bIdx} lang={block.lang ?? 'text'} body={block.body} />;
        }

        const lines = block.body.split('\n');
        const elements: ReactNode[] = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i];
          const trimmed = line.trim();

          if (!trimmed) {
            i += 1;
            continue;
          }

          if (trimmed.startsWith('### ')) {
            elements.push(
              <h4 key={i} className="text-sm font-semibold text-[var(--text-primary)] pt-1">
                {renderInline(trimmed.slice(4))}
              </h4>
            );
            i += 1;
            continue;
          }

          if (trimmed.startsWith('## ')) {
            elements.push(
              <h3 key={i} className="text-base font-semibold text-[var(--text-primary)] pt-1">
                {renderInline(trimmed.slice(3))}
              </h3>
            );
            i += 1;
            continue;
          }

          // Markdown table detection
          if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
            const tableRows: string[][] = [];
            while (i < lines.length && lines[i].trim().startsWith('|')) {
              const cells = lines[i]
                .trim()
                .replace(/^\|/, '')
                .replace(/\|$/, '')
                .split('|')
                .map((c) => c.trim());
              tableRows.push(cells);
              i += 1;
            }
            const [head, , ...bodyRows] = tableRows;
            if (head) {
              elements.push(
                <div key={`tbl-${i}`} className="overflow-x-auto my-2">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)]">
                        {head.map((h, hi) => (
                          <th
                            key={hi}
                            className="py-1.5 px-2 text-left font-semibold text-[var(--text-primary)]"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {bodyRows.map((row, ri) => (
                        <tr key={ri} className="border-b border-[var(--border-subtle)]/60">
                          {row.map((cell, ci) => (
                            <td key={ci} className="py-1.5 px-2 text-[var(--text-secondary)]">
                              {renderInline(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            continue;
          }

          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            const items: string[] = [];
            while (
              i < lines.length &&
              (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))
            ) {
              items.push(lines[i].trim().slice(2));
              i += 1;
            }
            elements.push(
              <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1">
                {items.map((item, li) => (
                  <li key={li}>{renderInline(item)}</li>
                ))}
              </ul>
            );
            continue;
          }

          if (/^\d+\.\s/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^\d+\.\s/, ''));
              i += 1;
            }
            elements.push(
              <ol key={`ol-${i}`} className="list-decimal pl-5 space-y-1">
                {items.map((item, li) => (
                  <li key={li}>{renderInline(item)}</li>
                ))}
              </ol>
            );
            continue;
          }

          elements.push(<p key={i}>{renderInline(trimmed)}</p>);
          i += 1;
        }

        return <div key={bIdx} className="space-y-2">{elements}</div>;
      })}
    </div>
  );
}
