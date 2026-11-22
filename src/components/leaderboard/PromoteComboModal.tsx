import { useState } from 'react';
import { X } from 'lucide-react';
import type { GatewayCombo } from '../../types/gateway';
import { usePromoteCombo } from '../../hooks/gatewayQueries';

interface PromoteComboModalProps {
  topModels: string[];
  onClose: () => void;
}

export function PromoteComboModal({ topModels, onClose }: PromoteComboModalProps) {
  const [name, setName] = useState('battle-top');
  const [strategy, setStrategy] = useState<GatewayCombo['strategy']>('fallback');
  const promote = usePromoteCombo();

  const handleSave = async () => {
    if (!name.trim() || topModels.length === 0) return;
    await promote.mutateAsync({
      name: name.trim(),
      models: topModels,
      strategy,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Promote top models to gateway combo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Promote Winners to Gateway Combo
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            title="Close"
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="combo-name" className="text-xs font-medium text-[var(--text-muted)]">
              Combo Name (`PUT /gateway/combos/:name`)
            </label>
            <input
              id="combo-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">Routing Strategy</div>
            <div className="grid grid-cols-3 gap-2">
              {(['fallback', 'lowest_latency', 'round_robin'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStrategy(s)}
                  className={`py-2 px-2 text-xs font-medium rounded-[var(--radius-sm)] border transition-colors ${
                    strategy === s
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {s.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Priority Order ({topModels.length} models)
            </div>
            <ol className="space-y-1.5 text-xs font-mono text-[var(--text-secondary)]">
              {topModels.map((m, i) => (
                <li
                  key={m}
                  className="px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-between"
                >
                  <span>
                    {i + 1}. {m}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {i === 0 ? 'Primary' : `Fallback ${i}`}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium rounded-[var(--radius-sm)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={promote.isPending || !name.trim()}
            onClick={() => void handleSave()}
            className="px-3.5 py-2 text-xs font-semibold rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] disabled:opacity-50"
          >
            {promote.isPending ? 'Saving...' : 'Save Combo'}
          </button>
        </div>
      </div>
    </div>
  );
}
