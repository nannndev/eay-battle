import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { getProviderFromModelId, ProviderIcon } from './ProviderIcon';
import { anchoredMenu } from '../../lib/ui/anchoredMenu';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface CustomSelectProps {
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
}

export function CustomSelect({
  value,
  options,
  onChange,
  placeholder = 'Select option',
  searchable = false,
  disabled = false,
  ariaLabel,
  className = '',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const [listMaxHeight, setListMaxHeight] = useState(256);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = options.find((option) => option.value === value);

  const placeMenu = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, searchable ? 320 : rect.width), window.innerWidth - 16);
    const placed = anchoredMenu(rect, width, 'start');
    setMenuStyle(placed.style);
    setListMaxHeight(placed.listMaxHeight);
  };

  useLayoutEffect(() => {
    if (!open) return;
    placeMenu();
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    const onViewport = () => placeMenu();
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', onViewport);
    window.addEventListener('scroll', onViewport, true);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onViewport);
      window.removeEventListener('scroll', onViewport, true);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? options.filter(
        (option) =>
          option.label.toLowerCase().includes(needle) ||
          option.value.toLowerCase().includes(needle) ||
          (option.sublabel ?? '').toLowerCase().includes(needle)
      )
    : options;

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
    setQuery('');
  };

  const menu = open && menuStyle.position ? (
    <div
      ref={menuRef}
      id={listboxId}
      role="listbox"
      style={menuStyle}
      className="flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg"
    >
      {searchable && (
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-2.5 py-2">
          <Search size={14} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                const custom = query.trim();
                if (filtered[0]) choose(filtered[0].value);
                else if (custom) choose(custom);
              }
            }}
            placeholder="Filter or type model id..."
            aria-label="Search models"
            autoFocus
            className="w-full bg-transparent font-mono text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />
        </div>
      )}
      <div key={needle || 'all'} className="min-h-0 flex-1 overflow-y-auto p-1.5" style={{ maxHeight: listMaxHeight }}>
        {searchable && needle && !filtered.some((option) => option.value === query.trim()) && (
          <button
            type="button"
            onClick={() => choose(query.trim())}
            className="w-full rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left font-mono text-xs text-[var(--accent)] hover:bg-[var(--bg-elevated)]"
          >
            Use custom id: {query.trim()}
          </button>
        )}
        {filtered.length === 0 ? (
          <div className="px-2.5 py-2 text-xs text-[var(--text-muted)]">No matching models</div>
        ) : (
          filtered.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value || option.label}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => choose(option.value)}
                className={`flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-[var(--accent-soft)] font-medium text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  {searchable && option.value ? (
                    <ProviderIcon provider={getProviderFromModelId(option.value)} size={13} />
                  ) : null}
                  <span className={`truncate ${searchable ? 'font-mono' : ''}`}>{option.label}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5">
                  {option.sublabel && (
                    <span className="max-w-[9rem] truncate text-[10px] text-[var(--text-muted)]">{option.sublabel}</span>
                  )}
                  {isSelected && <Check size={14} className="text-[var(--accent)]" aria-hidden="true" />}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  ) : null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => {
          if (disabled) return;
          if (!open) placeMenu();
          setOpen((current) => !current);
          setQuery('');
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border bg-[var(--bg-surface)] px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50 ${
          open
            ? 'border-[var(--accent)]/60 text-[var(--text-primary)]'
            : 'border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          {searchable && value ? <ProviderIcon provider={getProviderFromModelId(value)} size={13} /> : null}
          <span className={`truncate ${searchable && value ? 'font-mono' : ''}`}>
            {selected ? selected.label : value || placeholder}
          </span>
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-[var(--text-muted)] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {menu && typeof document !== 'undefined' ? createPortal(menu, document.body) : menu}
    </div>
  );
}
