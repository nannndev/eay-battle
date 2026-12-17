import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { GatewaySkill } from '../../types/gateway';
import { anchoredMenu } from '../../lib/ui/anchoredMenu';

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
  const [query, setQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const [listMaxHeight, setListMaxHeight] = useState(256);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const placeMenu = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 16);
    const placed = anchoredMenu(rect, width, 'end');
    setMenuStyle(placed.style);
    setListMaxHeight(placed.listMaxHeight);
  };

  useLayoutEffect(() => {
    if (open) placeMenu();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onViewport = () => placeMenu();
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', onViewport);
    window.addEventListener('scroll', onViewport, true);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onViewport);
      window.removeEventListener('scroll', onViewport, true);
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const needle = query.trim().toLowerCase();
  const visible = availableSkills.filter(
    (skill) =>
      !needle ||
      skill.name.toLowerCase().includes(needle) ||
      skill.description.toLowerCase().includes(needle)
  );
  const selectedTokens = availableSkills
    .filter((skill) => selectedSkills.includes(skill.id))
    .reduce((sum, skill) => sum + skill.tokenEstimate, 0);

  const toggleSkill = (id: string) => {
    onChange(selectedSkills.includes(id) ? selectedSkills.filter((skill) => skill !== id) : [...selectedSkills, id]);
  };

  const menu = open && menuStyle.position ? (
    <div
      ref={menuRef}
      style={menuStyle}
      className="flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-2">
        <div>
          <div className="text-xs font-medium text-[var(--text-primary)]">Skills</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {selectedSkills.length} selected · ~{selectedTokens} tokens
          </div>
        </div>
        {selectedSkills.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            Clear
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-2.5 py-2">
        <Search size={14} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search installed skills..."
          aria-label="Search installed skills"
          autoFocus
          className="w-full bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5" style={{ maxHeight: listMaxHeight }}>
        {availableSkills.length === 0 ? (
          <p className="px-2.5 py-3 text-xs text-[var(--text-muted)]">No skills installed yet.</p>
        ) : visible.length === 0 ? (
          <p className="px-2.5 py-3 text-xs text-[var(--text-muted)]">No skills match that search.</p>
        ) : (
          visible.map((skill) => {
            const active = selectedSkills.includes(skill.id);
            return (
              <button
                key={skill.id}
                type="button"
                onClick={() => toggleSkill(skill.id)}
                className="flex w-full items-start gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left hover:bg-[var(--bg-elevated)]"
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    active ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]' : 'border-[var(--border-strong)]'
                  }`}
                >
                  {active && <Check size={11} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-xs text-[var(--text-primary)]">+{skill.name}</span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">~{skill.tokenEstimate}t</span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-[var(--text-muted)]">{skill.description}</span>
                </span>
              </button>
            );
          })
        )}
      </div>
      <div className="border-t border-[var(--border-subtle)] px-3 py-2">
        <Link to="/skills" className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]" onClick={() => setOpen(false)}>
          Open skills library
        </Link>
      </div>
    </div>
  ) : null;

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!open) placeMenu();
          setOpen((current) => !current);
        }}
        aria-label="Configure fighter skills"
        aria-expanded={open}
        className="inline-flex min-w-[6.25rem] items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-50"
      >
        <SlidersHorizontal size={13} aria-hidden="true" />
        <span>{selectedSkills.length > 0 ? `${selectedSkills.length} skills` : 'Skills'}</span>
      </button>
      {selectedSkills.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {selectedSkills.map((id) => (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => toggleSkill(id)}
              className="rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
              title={`Remove ${id}`}
            >
              +{id}
            </button>
          ))}
        </div>
      )}
      {menu && typeof document !== 'undefined' ? createPortal(menu, document.body) : menu}
    </div>
  );
}
