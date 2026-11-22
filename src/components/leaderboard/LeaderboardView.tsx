import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Trophy } from 'lucide-react';
import { aggregateSkillImpact } from '../../lib/elo/rating';
import { formatMs, formatTokPerSec } from '../../lib/battle/metrics';
import { useCombos } from '../../hooks/gatewayQueries';
import { useGateway } from '../../hooks/useGatewayConnection';
import { getProviderFromModelId, ProviderIcon } from '../ui/ProviderIcon';
import { PromoteComboModal } from './PromoteComboModal';

function getRankStyle(index: number): { bg: string; color: string } {
  if (index === 0) return { bg: 'rgba(251, 191, 36, 0.18)', color: '#fbbf24' };
  if (index === 1) return { bg: 'rgba(203, 213, 225, 0.16)', color: '#cbd5e1' };
  if (index === 2) return { bg: 'rgba(251, 146, 60, 0.18)', color: '#fb923c' };
  return { bg: 'var(--bg-elevated)', color: 'var(--text-muted)' };
}

export function LeaderboardView() {
  const { eloEntries, matches } = useGateway();
  const { data: combos = [] } = useCombos();
  const [promoteOpen, setPromoteOpen] = useState(false);

  const skillImpact = useMemo(() => aggregateSkillImpact(matches), [matches]);
  const top3Models = useMemo(() => eloEntries.slice(0, 3).map((e) => e.modelId), [eloEntries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Personal ELO Ladder
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Your cozy local standings computed from blind votes with adaptive K-factor ELO.
          </p>
        </div>

        <button
          type="button"
          disabled={top3Models.length === 0}
          onClick={() => setPromoteOpen(true)}
          className="cozy-cta inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] whitespace-nowrap disabled:opacity-40"
        >
          <ArrowUpRight size={14} />
          <span>Promote Top 3 to Combo</span>
        </button>
      </div>

      {/* ELO Standings */}
      <section className="cozy-card overflow-hidden">
        {eloEntries.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--slot-c-soft)] text-[var(--slot-c)] flex items-center justify-center">
              <Trophy size={22} aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              The Podium Awaits
            </h2>
            <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
              Run a Blind Arena duel and cast your first vote to crown your top-ranked local fighter.
            </p>
            <div className="pt-1">
              <Link
                to="/arena"
                className="cozy-cta inline-flex items-center px-5 py-2.5 text-xs font-bold rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]"
              >
                Enter the Arena
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                  <th className="py-3.5 px-5 text-left font-medium w-16">Rank</th>
                  <th className="py-3.5 px-4 text-left font-medium">Challenger</th>
                  <th className="py-3.5 px-4 text-right font-medium">ELO</th>
                  <th className="py-3.5 px-4 text-right font-medium">Delta</th>
                  <th className="py-3.5 px-4 text-right font-medium">W / L / T</th>
                  <th className="py-3.5 px-4 text-right font-medium">Win Rate</th>
                  <th className="py-3.5 px-4 text-right font-medium">Avg TTFT</th>
                  <th className="py-3.5 px-5 text-right font-medium">Avg Speed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/70">
                {eloEntries.map((entry, idx) => {
                  const winRate =
                    entry.matches > 0 ? Math.round((entry.wins / entry.matches) * 100) : 0;
                  const rankStyle = getRankStyle(idx);
                  return (
                    <tr key={entry.modelId} className="hover:bg-[var(--bg-elevated)]/35">
                      <td className="py-3.5 px-5">
                        <span
                          className="inline-flex w-7 h-7 items-center justify-center rounded-lg font-display font-extrabold text-xs tabular-nums"
                          style={{ backgroundColor: rankStyle.bg, color: rankStyle.color }}
                        >
                          {idx + 1}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <ProviderIcon provider={getProviderFromModelId(entry.modelId)} size={15} />
                          <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                            {entry.modelId}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[var(--text-primary)]">
                        {entry.rating}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums text-xs font-semibold ${
                          entry.lastDelta > 0
                            ? 'text-emerald-400'
                            : entry.lastDelta < 0
                              ? 'text-rose-400'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {entry.lastDelta > 0 ? `+${entry.lastDelta}` : entry.lastDelta}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[var(--text-secondary)]">
                        {entry.wins}/{entry.losses}/{entry.ties}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[var(--text-secondary)]">
                        {winRate}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[var(--text-muted)]">
                        {formatMs(entry.avgTtftMs)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-xs text-[var(--text-muted)]">
                        {formatTokPerSec(entry.avgTokPerSec)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Skill Impact & Active Gateway Combos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="cozy-card overflow-hidden">
          <div className="h-1 w-full bg-[var(--slot-d)]" aria-hidden="true" />
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
            <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
              Skill Impact Rankings (`x-eay-skills`)
            </h2>
          </div>
          {skillImpact.length === 0 ? (
            <p className="p-5 text-xs text-[var(--text-muted)]">
              Equip skills in Blind Arena matches (try Skill Impact A/B) to discover which skills genuinely boost win rates.
            </p>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-5 text-left font-medium">Skill</th>
                  <th className="py-2.5 px-4 text-right font-medium">Matches</th>
                  <th className="py-2.5 px-4 text-right font-medium">Win Rate</th>
                  <th className="py-2.5 px-5 text-right font-medium">Avg ELO Lift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/70">
                {skillImpact.map((s) => (
                  <tr key={s.skillId}>
                    <td className="py-2.5 px-5 font-mono font-medium text-[var(--slot-d)]">
                      +{s.skillId}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--text-muted)]">
                      {s.matches}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">
                      {s.winRate}%
                    </td>
                    <td
                      className={`py-2.5 px-5 text-right font-mono tabular-nums font-semibold ${
                        s.avgEloDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {s.avgEloDelta >= 0 ? `+${s.avgEloDelta}` : s.avgEloDelta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="cozy-card overflow-hidden">
          <div className="h-1 w-full bg-[var(--slot-b)]" aria-hidden="true" />
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
            <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
              Gateway Routing Combos
            </h2>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]/70">
            {combos.map((combo) => (
              <div key={combo.name} className="px-5 py-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[var(--slot-b)]">
                    {combo.name}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {combo.strategy.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs font-mono text-[var(--text-muted)] truncate">
                  {combo.models.join(' → ')}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {promoteOpen && (
        <PromoteComboModal
          topModels={top3Models}
          onClose={() => setPromoteOpen(false)}
        />
      )}
    </div>
  );
}
