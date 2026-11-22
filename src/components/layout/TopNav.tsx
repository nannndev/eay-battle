import { Link, NavLink } from 'react-router-dom';
import { Moon, SlidersHorizontal, Sun } from 'lucide-react';
import { useGateway } from '../../hooks/useGatewayConnection';

const NAV_ITEMS = [
  { to: '/arena', label: 'Arena', accent: 'var(--slot-a)' },
  { to: '/debate', label: 'Debate', accent: 'var(--slot-c)' },
  { to: '/benchmark', label: 'Benchmark', accent: 'var(--slot-b)' },
  { to: '/leaderboard', label: 'Rankings', accent: 'var(--slot-d)' },
  { to: '/history', label: 'History', accent: 'var(--accent)' },
] as const;

export function TopNav() {
  const { config, isConnected, toggleTheme } = useGateway();

  const gatewayLabel =
    config.mode === 'sandbox'
      ? 'Sandbox'
      : isConnected
        ? 'Gateway'
        : 'Connect';

  return (
    <div className="sticky top-0 z-30 pt-3 px-4 sm:px-6 pointer-events-none">
      <header className="pointer-events-auto max-w-[1320px] mx-auto px-3.5 sm:px-5 h-14 rounded-2xl studio-dock flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/arena"
          className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 flex items-center gap-2"
        >
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]"
          />
          <span>eay-battle</span>
        </Link>

        {/* Zone 2: Soft Studio Tab Navigation */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 transition-all ${
                  isActive
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/50'
                }`
              }
            >
              {({ isActive }) => (
                <span className="inline-flex items-center gap-1.5">
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: item.accent }}
                    />
                  )}
                  <span>{item.label}</span>
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Theme Toggle + Settings */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={config.theme === 'dark' ? 'Switch to light mode' : 'Switch to cozy deep dark mode'}
            title={config.theme === 'dark' ? 'Light Mode' : 'Cozy Deep Dark'}
            className="p-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            {config.theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors"
          >
            <SlidersHorizontal size={12} className="text-[var(--accent)]" aria-hidden="true" />
            <span>{gatewayLabel}</span>
          </Link>
        </div>
      </header>
    </div>
  );
}
