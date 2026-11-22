import { useState } from 'react';
import { X } from 'lucide-react';
import type { BenchmarkCellResult, BenchmarkTask } from '../../types/battle';
import { formatMs, formatTokPerSec } from '../../lib/battle/metrics';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';

interface CellInspectorModalProps {
  task: BenchmarkTask;
  cell: BenchmarkCellResult;
  onClose: () => void;
  onOverride: (pass: boolean, score: number, reason: string) => void;
}

export function CellInspectorModal({
  task,
  cell,
  onClose,
  onOverride,
}: CellInspectorModalProps) {
  const [score, setScore] = useState(cell.score);
  const [pass, setPass] = useState(cell.pass);
  const [reason, setReason] = useState(cell.reason);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect ${cell.model} on ${task.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {task.title} · {cell.model}
            </h2>
            <p className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
              Score {cell.score.toFixed(1)}/10 · TTFT {formatMs(cell.ttftMs)} ·{' '}
              {formatTokPerSec(cell.tokensPerSec)}
              {cell.skills.length > 0 ? ` · ${cell.skills.map((s) => `+${s}`).join(' ')}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cell inspector"
            title="Close"
            className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)] mb-1">Task Prompt</div>
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
              {task.prompt}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-[var(--text-muted)] mb-1">
              Candidate Output
            </div>
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <MarkdownRenderer content={cell.output || '(Empty output)'} />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              Human Verdict Override
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPass(true);
                    if (score < 7) setScore(9);
                  }}
                  className={`flex-1 py-2 text-xs font-medium rounded-[var(--radius-sm)] border ${
                    pass
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  Mark Pass
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPass(false);
                    if (score >= 7) setScore(4);
                  }}
                  className={`flex-1 py-2 text-xs font-medium rounded-[var(--radius-sm)] border ${
                    !pass
                      ? 'border-red-500 bg-red-500/15 text-red-400'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  Mark Fail
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="override-score" className="text-xs text-[var(--text-muted)]">
                  Score (0–10)
                </label>
                <input
                  id="override-score"
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={score}
                  onChange={(e) => setScore(Number(e.target.value))}
                  className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
            </div>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Evaluation note..."
              className="w-full px-3 py-2 text-xs rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium rounded-[var(--radius-sm)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onOverride(pass, score, reason);
              onClose();
            }}
            className="px-3.5 py-2 text-xs font-semibold rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]"
          >
            Save Override
          </button>
        </div>
      </div>
    </div>
  );
}
