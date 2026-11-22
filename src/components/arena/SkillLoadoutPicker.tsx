import { useEffect, useRef, useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import type { GatewaySkill } from '../../types/gateway';

interface SkillLoadoutPickerProps {
  selectedSkills: string[];
  availableSkills: readonly GatewaySkill[];
  onChange: (skills: string[]) => void;
  disabled?: boolean;
}

export function SkillLoadoutPicker({
  selectedSkills,
  availableSkills,
  onChange,
  disabled = false,
}: SkillLoadoutPickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleSkill = (id: string) => {
    if (selectedSkills.includes(id)) {
      onChange(selectedSkills.filter((s) => s !== id));
    } else {
      onChange([...selectedSkills, id]);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-label="Configure fighter skills"
        title="Equip x-eay-skills"
        className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-[var(--radius-sm)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
      >
        <SlidersHorizontal size={13} aria-hidden="true" />
        <span>
          {selectedSkills.length > 0 ? `${selectedSkills.length} Skills` : 'Skills'}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-1.5 w-72 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-subtle)]">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Skill Loadout (x-eay-skills)
            </span>
            {selectedSkills.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[11px] text-[var(--accent)] hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-subtle)]/60">
            {availableSkills.map((skill) => {
              const active = selectedSkills.includes(skill.id);
              return (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => toggleSkill(skill.id)}
                  className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                      active
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                        : 'border-[var(--border-strong)]'
                    }`}
                  >
                    {active && <Check size={11} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-medium text-[var(--text-primary)] truncate">
                        +{skill.name}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                        ~{skill.tokenEstimate}t
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">
                      {skill.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
