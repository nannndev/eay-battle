import { Link, NavLink } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useGateway } from '../../hooks/useGatewayConnection';

const NAV_ITEMS = [
  { to: '/arena', label: 'Arena' },
  { to: '/debate', label: 'Debate' },
  { to: '/benchmark', label: 'Benchmark' },
  { to: '/skills', label: 'Skills' },
  { to: '/leaderboard', label: 'Rankings' },
  { to: '/history', label: 'History' },
] as const;

export function TopNav() {
  const { config, isConnected, toggleTheme } = useGateway();

  const status =
    config.mode === 'sandbox' ? 'Sandbox' : isConnected ? 'eay-core' : 'Offline';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:h-14 sm:flex-nowrap sm:px-6 sm:py-0">
        <Link
          to="/arena"
          className="shrink-0 text-[15px] font-semibold tracking-tight text-[var(--text-primary)]"
        >
          eay battle
        </Link>

        <nav aria-label="Primary navigation" className="order-3 flex w-full items-center gap-1 overflow-x-auto sm:order-none sm:w-auto">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-lg px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={config.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={config.theme === 'dark' ? 'Light' : 'Dark'}
            className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            {config.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <Link
            to="/settings"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                config.mode === 'live' && isConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span>{status}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
