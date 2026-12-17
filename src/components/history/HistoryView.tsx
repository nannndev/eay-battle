import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, History, Search } from 'lucide-react';
import { useGateway } from '../../hooks/useGatewayConnection';
import { formatMs, formatTokPerSec } from '../../lib/battle/metrics';
import { getSlotTheme } from '../../lib/battle/slotPalette';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';

export function HistoryView() {
  const { matches } = useGateway();
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(matches[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(
      (m) =>
        m.prompt.toLowerCase().includes(q) ||
        m.fighters.some((f) => f.model.toLowerCase().includes(q))
    );
  }, [matches, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            History
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Past rounds, speed, and the answers you voted on.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by prompt or model..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="cozy-card px-6 py-14 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <History size={22} aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            {matches.length === 0 ? 'No saved replays yet' : 'No matching battles found'}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            {matches.length === 0
              ? 'Finish an Arena match and cast a vote to archive your replay here.'
              : 'Try clearing your search filter.'}
          </p>
          {matches.length === 0 && (
            <div className="pt-1">
              <Link
                to="/arena"
                className="cozy-cta inline-flex items-center px-5 py-2.5 text-xs font-bold rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]"
              >
                Start First Battle
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((match) => {
            const isOpen = expandedId === match.id;
            const winnerFighter = match.fighters.find((f) => f.slotId === match.winnerSlotId);
            const verdictLabel =
              match.winnerSlotId === 'tie'
                ? 'Tie'
                : match.winnerSlotId === 'both_bad'
                  ? 'Both Bad'
                  : winnerFighter
                    ? `Winner: ${winnerFighter.model}`
                    : 'Unvoted';

            return (
              <article key={match.id} className="cozy-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : match.id)}
                  className="w-full px-5 py-4 text-left flex items-start justify-between gap-4 hover:bg-[var(--bg-elevated)]/30 transition-colors"
                >
                  <div className="min-w-0 flex items-start gap-2.5">
                    <span className="mt-0.5 text-[var(--text-muted)]">
                      {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-semibold text-[var(--text-primary)] line-clamp-1">
                        {match.prompt}
                      </div>
                      <div className="text-xs font-mono text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                        <span>{new Date(match.createdAt).toLocaleString()}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {match.mode === 'vibe_code'
                            ? 'Vibe-Code'
                            : match.mode === 'css_battle'
                              ? 'CSS battle'
                              : 'Blind Arena'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--slot-c)]">{verdictLabel}</span>
                      </div>
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {match.fighters.map((f) => {
                      const res = match.results.find((r) => r.slotId === f.slotId);
                      const delta = match.eloDeltas?.[f.slotId];
                      const theme = getSlotTheme(f.slotId);
                      return (
                        <div
                          key={f.slotId}
                          className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 overflow-hidden"
                        >
                          <div className="h-1 w-full" style={{ backgroundColor: theme.color }} aria-hidden="true" />
                          <div className="p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono font-bold" style={{ color: theme.color }}>
                                {f.slotId} · {f.model}
                              </span>
                              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                TTFT {formatMs(res?.ttftMs ?? null)} ·{' '}
                                {formatTokPerSec(res?.tokensPerSec ?? null)}
                                {delta !== undefined && delta !== 0
                                  ? ` · ${delta > 0 ? `+${delta}` : delta} ELO`
                                  : ''}
                              </span>
                            </div>
                            <div className="max-h-72 overflow-y-auto">
                              <MarkdownRenderer content={res?.content ?? '(No output)'} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
