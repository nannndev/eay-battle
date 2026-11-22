export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.trim().length / 4));
}

export function computeTokensPerSec(tokens: number, durationMs: number | null): number | null {
  if (!durationMs || durationMs <= 0 || tokens <= 0) return null;
  return Number(((tokens / durationMs) * 1000).toFixed(1));
}

export function estimateCostUsd(
  promptTokens: number | undefined,
  completionTokens: number | undefined,
  inputCostPer1M = 1.5,
  outputCostPer1M = 6.0
): number | null {
  if (!promptTokens && !completionTokens) return null;
  const inputCost = ((promptTokens ?? 0) / 1_000_000) * inputCostPer1M;
  const outputCost = ((completionTokens ?? 0) / 1_000_000) * outputCostPer1M;
  return Number((inputCost + outputCost).toFixed(5));
}

export function formatMs(ms: number | null): string {
  if (ms === null || Number.isNaN(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function formatTokPerSec(tps: number | null): string {
  if (tps === null || Number.isNaN(tps)) return '—';
  return `${tps.toFixed(1)} tok/s`;
}

export function formatCost(cost: number | null | undefined): string {
  if (cost === null || cost === undefined) return '—';
  if (cost === 0) return '$0.00';
  if (cost < 0.001) return `$${cost.toFixed(5)}`;
  return `$${cost.toFixed(4)}`;
}
