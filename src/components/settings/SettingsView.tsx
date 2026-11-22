import { useState } from 'react';
import { Moon, RefreshCw, Sun, Trash2 } from 'lucide-react';
import { useProviders } from '../../hooks/gatewayQueries';
import { useGateway } from '../../hooks/useGatewayConnection';
import { ProviderIcon } from '../ui/ProviderIcon';

export function SettingsView() {
  const {
    config,
    health,
    isConnected,
    isCheckingHealth,
    updateConfig,
    toggleTheme,
    refreshHealth,
    clearBattleData,
  } = useGateway();
  const { data: providers = [] } = useProviders();

  const [baseUrl, setBaseUrl] = useState(config.baseUrl);
  const [adminToken, setAdminToken] = useState(config.adminToken);
  const [virtualKey, setVirtualKey] = useState(config.virtualKey);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveLive = () => {
    updateConfig({
      mode: 'live',
      baseUrl: baseUrl.trim() || 'http://127.0.0.1:20129',
      adminToken: adminToken.trim(),
      virtualKey: virtualKey.trim(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
    void refreshHealth();
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Gateway &amp; Lounge Settings
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Switch between the built-in local Sandbox engine and your live <code className="font-mono">eay-gateway</code> daemon.
        </p>
      </div>

      {/* Mode Selection */}
      <section className="cozy-card overflow-hidden">
        <div className="h-1 w-full bg-[var(--accent)]" aria-hidden="true" />
        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Connection Mode
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Status:{' '}
                <span
                  className={
                    isConnected ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'
                  }
                >
                  {config.mode === 'sandbox'
                    ? 'Sandbox Active (Local Simulator)'
                    : isConnected
                      ? `Connected (${health?.version ?? 'eay-gateway'})`
                      : `Unreachable (${health?.error ?? 'Check daemon & CORS origin'})`}
                </span>
              </p>
            </div>

            <div className="flex items-center p-1 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => updateConfig({ mode: 'sandbox' })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  config.mode === 'sandbox'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Demo Sandbox
              </button>
              <button
                type="button"
                onClick={() => updateConfig({ mode: 'live' })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  config.mode === 'live'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Live eay-gateway
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-3 border-t border-[var(--border-subtle)]">
            <div className="space-y-1">
              <label htmlFor="gw-url" className="text-xs font-medium text-[var(--text-muted)]">
                Gateway Base URL
              </label>
              <input
                id="gw-url"
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="http://127.0.0.1:20129"
                className="w-full px-3.5 py-2 text-sm font-mono rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="gw-vkey" className="text-xs font-medium text-[var(--text-muted)]">
                  Virtual Key (Optional Bearer Token)
                </label>
                <input
                  id="gw-vkey"
                  type="password"
                  value={virtualKey}
                  onChange={(e) => setVirtualKey(e.target.value)}
                  placeholder="eay_vk_..."
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="gw-admin" className="text-xs font-medium text-[var(--text-muted)]">
                  Admin Token (Optional `x-eay-admin-token`)
                </label>
                <input
                  id="gw-admin"
                  type="password"
                  value={adminToken}
                  onChange={(e) => setAdminToken(e.target.value)}
                  placeholder="admin_..."
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-[var(--text-muted)]">
              {savedNotice
                ? 'Configuration saved.'
                : 'Tip: start your daemon with --console-origin matching this origin.'}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isCheckingHealth}
                onClick={() => void refreshHealth()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <RefreshCw size={13} className={isCheckingHealth ? 'animate-spin' : ''} />
                <span>Test Health</span>
              </button>
              <button
                type="button"
                onClick={handleSaveLive}
                className="cozy-cta px-4 py-2 text-xs font-bold rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)]"
              >
                Save &amp; Connect Live
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Connected Providers */}
      <section className="cozy-card overflow-hidden">
        <div className="h-1 w-full bg-[var(--slot-b)]" aria-hidden="true" />
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
          <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
            Available Providers ({providers.length})
          </h2>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]/70">
          {providers.map((p) => (
            <div key={p.id} className="px-5 py-3 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <ProviderIcon provider={p.id} size={15} />
                <span className="font-semibold text-[var(--text-primary)]">{p.name}</span>
                <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                <span className="font-mono text-[var(--text-muted)]">{p.modelCount} models</span>
              </div>
              <div className="font-mono tabular-nums text-[var(--text-muted)]">
                <span className="text-emerald-400">{p.status}</span>
                {p.latencyMs ? ` · ${p.latencyMs}ms` : ''}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Appearance & Local Storage */}
      <section className="cozy-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
            Appearance &amp; Local Storage
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Switch between Midnight Lounge (dark) and Warm Parchment (light), or reset local ELO data.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
          >
            {config.theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            <span>{config.theme === 'dark' ? 'Warm Parchment' : 'Midnight Lounge'}</span>
          </button>
          <button
            type="button"
            onClick={clearBattleData}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[var(--radius-sm)] border border-rose-500/40 text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 size={13} />
            <span>Reset Local Data</span>
          </button>
        </div>
      </section>
    </div>
  );
}
