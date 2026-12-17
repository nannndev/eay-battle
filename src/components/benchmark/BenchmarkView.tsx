import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Download,
  Play,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import type { BenchmarkCellResult, BenchmarkTask } from '../../types/battle';
import { BUILTIN_BENCHMARK_SUITES } from '../../lib/benchmark/evaluators';
import {
  exportSnapshotAsCsv,
  exportSnapshotAsJson,
  exportSnapshotAsMarkdown,
  triggerFileDownload,
} from '../../lib/benchmark/exporters';
import { formatMs, formatTokPerSec } from '../../lib/battle/metrics';
import { getSlotThemeByIndex } from '../../lib/battle/slotPalette';
import { useGateway } from '../../hooks/useGatewayConnection';
import { useModels, useSkills } from '../../hooks/gatewayQueries';
import {
  summarizeCandidates,
  useBenchmarkRunner,
  type BenchmarkCandidateSpec,
} from '../../hooks/useBenchmarkRunner';
import { CustomSelect } from '../ui/CustomSelect';
import { SkillLoadoutPicker } from '../arena/SkillLoadoutPicker';
import { CellInspectorModal } from './CellInspectorModal';

export function BenchmarkView() {
  const { data: models = [] } = useModels();
  const { data: skills = [] } = useSkills();

  const [suiteId, setSuiteId] = useState(BUILTIN_BENCHMARK_SUITES[0].id);
  const [candidates, setCandidates] = useState<BenchmarkCandidateSpec[]>([
    {
      candidateKey: 'cand-1',
      label: 'Claude Sonnet 4',
      model: 'anthropic/claude-sonnet-4',
      skills: [],
    },
    {
      candidateKey: 'cand-2',
      label: 'Gemini 2.5 Pro',
      model: 'google/gemini-2.5-pro',
      skills: [],
    },
    {
      candidateKey: 'cand-3',
      label: 'GPT-4.1 (+strict-json)',
      model: 'openai/gpt-4.1',
      skills: ['strict-json'],
    },
  ]);

  const [snapshotName, setSnapshotName] = useState('');
  const [baselineSnapId, setBaselineSnapId] = useState('');
  const [inspected, setInspected] = useState<{
    task: BenchmarkTask;
    cell: BenchmarkCellResult;
  } | null>(null);

  const { persistBenchmarkSnapshot } = useGateway();
  const { cells, isRunning, snapshots, runSuite, stop, overrideCell, saveSnapshot } =
    useBenchmarkRunner();

  const suite =
    BUILTIN_BENCHMARK_SUITES.find((s) => s.id === suiteId) ?? BUILTIN_BENCHMARK_SUITES[0];

  const summaries = useMemo(
    () => summarizeCandidates(candidates, cells),
    [candidates, cells]
  );

  const modelOptions = useMemo(
    () => models.map((m) => ({ value: m.id, label: m.id, sublabel: m.provider || m.name })),
    [models]
  );

  useEffect(() => {
    if (models.length === 0) return;
    const valid = new Set(models.map((model) => model.id));
    setCandidates((prev) =>
      prev.map((candidate, index) =>
        valid.has(candidate.model)
          ? candidate
          : {
              ...candidate,
              model: models[index % models.length].id,
              label: models[index % models.length].name,
            }
      )
    );
  }, [models]);

  const suiteOptions = useMemo(
    () =>
      BUILTIN_BENCHMARK_SUITES.map((s) => ({
        value: s.id,
        label: s.name,
        sublabel: `${s.tasks.length} tasks · v${s.version}`,
      })),
    []
  );

  const baselineSnapshot = snapshots.find((s) => s.id === baselineSnapId);

  const handleAddCandidate = () => {
    const nextModel = models[candidates.length % Math.max(1, models.length)];
    const id = nextModel?.id ?? 'ollama/qwen3-coder-32b';
    setCandidates((prev) => [
      ...prev,
      {
        candidateKey: `cand-${Date.now()}`,
        label: nextModel?.name ?? id,
        model: id,
        skills: [],
      },
    ]);
  };

  const handleUpdateCandidate = (
    key: string,
    patch: Partial<BenchmarkCandidateSpec>
  ) => {
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.candidateKey !== key) return c;
        const nextModel = patch.model ?? c.model;
        const nextSkills = patch.skills ?? c.skills;
        const modelName = models.find((m) => m.id === nextModel)?.name ?? nextModel;
        const skillSuffix =
          nextSkills.length > 0 ? ` (${nextSkills.map((s) => `+${s}`).join(' ')})` : '';
        return {
          ...c,
          ...patch,
          label: `${modelName}${skillSuffix}`,
        };
      })
    );
  };

  const handleExport = (format: 'json' | 'csv' | 'md') => {
    const currentSnapshot = {
      id: `export-${Date.now()}`,
      name: snapshotName.trim() || 'live-run',
      suiteId: suite.id,
      suiteName: suite.name,
      createdAt: Date.now(),
      candidates: summaries,
      cells,
    };

    if (format === 'json') {
      triggerFileDownload(
        `${suite.id}-benchmark.json`,
        exportSnapshotAsJson(currentSnapshot),
        'application/json'
      );
    } else if (format === 'csv') {
      triggerFileDownload(
        `${suite.id}-benchmark.csv`,
        exportSnapshotAsCsv(currentSnapshot),
        'text/csv'
      );
    } else {
      triggerFileDownload(
        `${suite.id}-benchmark.md`,
        exportSnapshotAsMarkdown(currentSnapshot),
        'text/markdown'
      );
    }
  };

  const hasResults = cells.some((c) => c.status !== 'idle');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Benchmark
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Repeatable prompt suites, with snapshots saved to eay-core when connected.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            ariaLabel="Select benchmark suite"
            value={suiteId}
            options={suiteOptions}
            disabled={isRunning}
            onChange={setSuiteId}
            className="w-72"
          />

          {isRunning ? (
            <button
              type="button"
              onClick={stop}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-[var(--radius-sm)] bg-rose-600 hover:bg-rose-700 text-white whitespace-nowrap"
            >
              <Square size={13} />
              <span>Stop Suite</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={candidates.length === 0}
              onClick={() => void runSuite(suite, candidates)}
              className="cozy-cta inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] whitespace-nowrap disabled:opacity-50"
            >
              <Play size={13} />
              <span>Run Gauntlet</span>
            </button>
          )}
        </div>
      </div>

      {/* Candidate Roster */}
      <section className="cozy-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            Challengers ({candidates.length}) · {suite.tasks.length} Tasks
          </div>
          <button
            type="button"
            disabled={isRunning || candidates.length >= 6}
            onClick={handleAddCandidate}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--slot-b)] hover:underline disabled:opacity-40"
          >
            <Plus size={13} />
            <span>Add Challenger</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {candidates.map((cand, idx) => {
            const theme = getSlotThemeByIndex(idx);
            return (
              <div
                key={cand.candidateKey}
                className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 overflow-hidden"
              >
                <div className="h-1 w-full" style={{ backgroundColor: theme.color }} aria-hidden="true" />
                <div className="flex items-center gap-2 p-2.5">
                  <CustomSelect
                    ariaLabel={`Select model for ${cand.label}`}
                    value={cand.model}
                    options={modelOptions}
                    searchable
                    disabled={isRunning}
                    onChange={(val) => handleUpdateCandidate(cand.candidateKey, { model: val })}
                    className="flex-1 min-w-0"
                  />
                  <SkillLoadoutPicker
                    selectedSkills={cand.skills}
                    availableSkills={skills}
                    disabled={isRunning}
                    onChange={(nextSkills) =>
                      handleUpdateCandidate(cand.candidateKey, { skills: nextSkills })
                    }
                  />
                  {candidates.length > 1 && (
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() =>
                        setCandidates((prev) =>
                          prev.filter((c) => c.candidateKey !== cand.candidateKey)
                        )
                      }
                      aria-label={`Remove ${cand.label}`}
                      title="Remove candidate"
                      className="p-2 text-[var(--text-muted)] hover:text-rose-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Models x Tasks Matrix Heatmap */}
      <section className="cozy-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
            Models × Tasks Matrix
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            Click any completed tile to inspect output or override verdict
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-3 px-5 text-left font-medium min-w-[215px]">Challenger</th>
                {suite.tasks.map((task) => (
                  <th key={task.id} className="py-3 px-3 text-left font-medium min-w-[148px]">
                    <div className="text-[var(--text-primary)] font-semibold">{task.title}</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      {task.evaluator.type}
                    </div>
                  </th>
                ))}
                <th className="py-3 px-4 text-right font-medium">Pass Rate</th>
                <th className="py-3 px-5 text-right font-medium">Avg Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/70">
              {candidates.map((cand, idx) => {
                const summary = summaries.find((s) => s.candidateKey === cand.candidateKey);
                const baselineMatch = baselineSnapshot?.candidates.find(
                  (b) => b.model === cand.model
                );
                const diffPass =
                  baselineMatch && summary ? summary.passRate - baselineMatch.passRate : null;
                const theme = getSlotThemeByIndex(idx);

                return (
                  <tr key={cand.candidateKey} className="hover:bg-[var(--bg-elevated)]/30">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: theme.color }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-[var(--text-primary)]">{cand.label}</span>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5 pl-4">
                        {summary?.avgTtftMs !== null && summary?.avgTtftMs !== undefined
                          ? `TTFT ${formatMs(summary.avgTtftMs)} · ${formatTokPerSec(summary.avgTokPerSec)}`
                          : cand.model}
                      </div>
                    </td>

                    {suite.tasks.map((task) => {
                      const cell = cells.find(
                        (c) => c.taskId === task.id && c.candidateKey === cand.candidateKey
                      );

                      if (!cell || cell.status === 'idle') {
                        return (
                          <td key={task.id} className="py-3 px-3 font-mono text-[var(--text-muted)]">
                            —
                          </td>
                        );
                      }

                      if (cell.status === 'running') {
                        return (
                          <td key={task.id} className="py-3 px-3">
                            <div className="h-7 w-24 rounded-lg eay-shimmer" />
                          </td>
                        );
                      }

                      const tone =
                        cell.status === 'pass'
                          ? 'bg-emerald-500/16 border-emerald-400/45 text-emerald-400'
                          : cell.status === 'partial'
                            ? 'bg-amber-500/16 border-amber-400/45 text-amber-400'
                            : 'bg-rose-500/16 border-rose-400/45 text-rose-400';

                      const label =
                        cell.status === 'pass'
                          ? 'PASS'
                          : cell.status === 'partial'
                            ? 'PARTIAL'
                            : cell.status === 'error'
                              ? 'ERR'
                              : 'FAIL';

                      return (
                        <td key={task.id} className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => setInspected({ task, cell })}
                            className={`w-full px-3 py-1.5 rounded-lg border text-left font-mono tabular-nums transition-transform active:scale-[0.98] hover:brightness-110 ${tone}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold">{label}</span>
                              <span>{cell.score.toFixed(1)}</span>
                            </div>
                          </button>
                        </td>
                      );
                    })}

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[var(--text-primary)]">
                      {hasResults ? `${summary?.passRate ?? 0}%` : '—'}
                      {diffPass !== null && diffPass !== 0 && (
                        <span
                          className={`ml-1.5 text-[11px] ${
                            diffPass > 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          ({diffPass > 0 ? `+${diffPass}%` : `${diffPass}%`})
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                      {hasResults ? `${(summary?.avgScore ?? 0).toFixed(1)}/10` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Snapshots & Exports */}
      {hasResults && (
        <section className="cozy-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              placeholder="Snapshot label (e.g. 2026-11-baseline)"
              className="px-3 py-2 text-xs rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] w-64"
            />
            <button
              type="button"
              onClick={() => {
                persistBenchmarkSnapshot(saveSnapshot(snapshotName, suite, candidates));
                setSnapshotName('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] whitespace-nowrap"
            >
              <Camera size={13} />
              <span>Save Snapshot</span>
            </button>

            {snapshots.length > 0 && (
              <CustomSelect
                ariaLabel="Compare against baseline snapshot"
                value={baselineSnapId}
                options={[
                  { value: '', label: 'No regression baseline' },
                  ...snapshots.map((s) => ({
                    value: s.id,
                    label: `Diff vs ${s.name}`,
                    sublabel: new Date(s.createdAt).toLocaleDateString(),
                  })),
                ]}
                onChange={setBaselineSnapId}
                className="w-56"
              />
            )}
          </div>

          <div className="flex items-center gap-2">
            {(['json', 'csv', 'md'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => handleExport(fmt)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)] uppercase whitespace-nowrap"
              >
                <Download size={12} />
                <span>{fmt}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {inspected && (
        <CellInspectorModal
          task={inspected.task}
          cell={inspected.cell}
          onClose={() => setInspected(null)}
          onOverride={(pass, score, reason) =>
            overrideCell(inspected.task.id, inspected.cell.candidateKey, pass, score, reason)
          }
        />
      )}
    </div>
  );
}
