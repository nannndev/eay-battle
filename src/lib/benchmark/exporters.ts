import type { BenchmarkRunSnapshot } from '../../types/battle';

export function exportSnapshotAsJson(snapshot: BenchmarkRunSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}

export function exportSnapshotAsCsv(snapshot: BenchmarkRunSnapshot): string {
  const header = [
    'Candidate',
    'Model',
    'Skills',
    'Pass Rate (%)',
    'Avg Score (/10)',
    'Avg TTFT (ms)',
    'Avg Tok/s',
    'Reliability (%)',
    'Total Tokens',
  ];

  const rows = snapshot.candidates.map((c) => [
    escapeCsv(c.label),
    escapeCsv(c.model),
    escapeCsv(c.skills.join(';')),
    String(c.passRate),
    c.avgScore.toFixed(1),
    c.avgTtftMs !== null ? String(Math.round(c.avgTtftMs)) : '',
    c.avgTokPerSec !== null ? c.avgTokPerSec.toFixed(1) : '',
    String(c.reliability),
    String(c.totalTokens),
  ]);

  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function exportSnapshotAsMarkdown(snapshot: BenchmarkRunSnapshot): string {
  const lines = [
    `## Benchmark Scorecard: ${snapshot.suiteName} (${snapshot.name})`,
    '',
    '| Candidate | Pass Rate | Avg Score | Avg TTFT | Avg Speed | Reliability |',
    '| :--- | ---: | ---: | ---: | ---: | ---: |',
  ];

  for (const c of snapshot.candidates) {
    const ttft = c.avgTtftMs !== null ? `${Math.round(c.avgTtftMs)}ms` : '—';
    const tps = c.avgTokPerSec !== null ? `${c.avgTokPerSec.toFixed(1)} tok/s` : '—';
    lines.push(
      `| ${c.label} | ${c.passRate}% | ${c.avgScore.toFixed(1)}/10 | ${ttft} | ${tps} | ${c.reliability}% |`
    );
  }

  return lines.join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeCsv(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
