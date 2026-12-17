import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Moon, Plug, RefreshCw, Search, Sun, Trash2, X } from 'lucide-react';
import { connectProvider, disconnectProvider } from '../../lib/gatewayClient';
import { useProviders } from '../../hooks/gatewayQueries';
import { useGateway } from '../../hooks/useGatewayConnection';
import { ProviderIcon } from '../ui/ProviderIcon';

const BASE_URL_PROVIDERS = new Set(['ollama', 'azure-openai', 'bedrock', 'custom', 'searxng']);
const OPTIONAL_KEY_PROVIDERS = new Set(['ollama']);

function formatUptime(seconds?: number): string {
  if (seconds == null) return '—';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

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
  const providerRows = [...providers].sort(
    (a, b) => Number(a.status === 'offline') - Number(b.status === 'offline') || a.name.localeCompare(b.name)
  );

  const [baseUrl, setBaseUrl] = useState(config.baseUrl);
  const [adminToken, setAdminToken] = useState(config.adminToken);
  const [virtualKey, setVirtualKey] = useState(config.virtualKey);
  const [savedNotice, setSavedNotice] = useState(false);
  const [connectId, setConnectId] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [providerBaseUrl, setProviderBaseUrl] = useState('');
  const [providerError, setProviderError] = useState<string | null>(null);
  const [providerBusy, setProviderBusy] = useState(false);
  const [providerQuery, setProviderQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<'all' | 'connected' | 'available'>('all');
  const [copiedCors, setCopiedCors] = useState(false);
  const corsCmd = `eay-gateway --console-origin ${window.location.origin}`;
  const visibleProviders = providerRows.filter((provider) => {
    const needle = providerQuery.trim().toLowerCase();
    if (needle && !`${provider.name} ${provider.id}`.toLowerCase().includes(needle)) return false;
    if (providerFilter === 'connected') return provider.status !== 'offline';
    if (providerFilter === 'available') return provider.status === 'offline';
    return true;
  });
  const connectedCount = providers.filter((provider) => provider.status !== 'offline').length;
  const connecting = providers.find((provider) => provider.id === connectId) ?? null;
  const queryClient = useQueryClient();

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

  const refreshProviders = async () => {
    await queryClient.invalidateQueries({ queryKey: ['gw'] });
    await refreshHealth();
  };

  const handleConnect = async (providerId: string) => {
    const key = apiKey.trim();
    if (!key && !OPTIONAL_KEY_PROVIDERS.has(providerId)) {
      setProviderError('Paste the provider API key.');
      return;
    }
    setProviderBusy(true);
    setProviderError(null);
    try {
      await connectProvider(config, providerId, {
        api_key: key,
        ...(providerBaseUrl.trim() ? { base_url: providerBaseUrl.trim() } : {}),
      });
      setConnectId(null);
      setApiKey('');
      setProviderBaseUrl('');
      await refreshProviders();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not connect that provider.';
      setProviderError(message.slice(0, 240));
    } finally {
      setProviderBusy(false);
    }
  };

  const handleDisconnect = async (providerId: string, name: string) => {
    if (!window.confirm(`Disconnect ${name}? eay-core will forget its key.`)) return;
    setProviderBusy(true);
    setProviderError(null);
    try {
      await disconnectProvider(config, providerId);
      await refreshProviders();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not disconnect that provider.';
      setProviderError(message.slice(0, 240));
    } finally {
      setProviderBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Connect to local eay-core, or stay in the sandbox simulator.
        </p>
      </div>

      {/* Mode Selection */}
      <form
        className="space-y-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        onSubmit={(event) => {
          event.preventDefault();
          handleSaveLive();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Plug className="h-4 w-4 text-[var(--text-secondary)]" />
            <span>Daemon Connection</span>
          </div>
          <span className={`font-mono text-xs tabular-nums ${isConnected ? 'text-[var(--text-muted)]' : 'text-amber-400'}`}>
            {config.mode === 'sandbox'
              ? 'Sandbox'
              : isConnected
                ? `Online · v${health?.version || '—'} · ${health?.latencyMs ?? '—'}ms`
                : 'Offline'}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--text-muted)]">
            {config.mode === 'sandbox'
              ? 'Sandbox keeps replies on this device.'
              : isConnected
                ? `Uptime ${formatUptime(health?.uptimeSec)}`
                : health?.error || 'eay-core is not reachable from this page.'}
          </p>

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
                Live eay-core
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="gw-url" className="mb-1 block text-xs text-[var(--text-secondary)]">
              Gateway Base URL
            </label>
            <input
              id="gw-url"
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="http://127.0.0.1:20129"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <label htmlFor="gw-admin" className="mb-1 block text-xs text-[var(--text-secondary)]">
              Admin Token (optional — only for remote/VPS or --admin-token)
            </label>
            <input
              id="gw-admin"
              type="password"
              value={adminToken}
              onChange={(e) => setAdminToken(e.target.value)}
              placeholder="EAY_GATEWAY_ADMIN_TOKEN"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <label htmlFor="gw-vkey" className="mb-1 block text-xs text-[var(--text-secondary)]">
              Virtual Key (optional — scopes sessions &amp; budgets to gw-sk-...)
            </label>
            <input
              id="gw-vkey"
              type="password"
              value={virtualKey}
              onChange={(e) => setVirtualKey(e.target.value)}
              placeholder="gw-sk-..."
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2">
            <div className="text-xs text-[var(--text-muted)]">
              Start eay-gateway with this origin allowed so the browser can read providers:
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[11px] text-[var(--text-secondary)]">
              <span className="truncate">{corsCmd}</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(corsCmd);
                  setCopiedCors(true);
                  window.setTimeout(() => setCopiedCors(false), 1600);
                }}
                className="shrink-0 text-[var(--text-primary)]"
                aria-label="Copy console origin command"
              >
                {copiedCors ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <span className="mr-auto text-xs text-emerald-400">{savedNotice ? 'Gateway settings saved and probed.' : ''}</span>
            <button
              type="submit"
              disabled={isCheckingHealth}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-foreground)] disabled:opacity-50"
            >
              <RefreshCw size={14} className={isCheckingHealth ? 'animate-spin' : ''} />
              Save &amp; Probe /health
            </button>
          </div>
      </form>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              API-Key Providers ({connectedCount} connected / {providers.length} reported)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Keys stay in eay-core. Battle only sends the key when you connect a provider.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={providerQuery}
                onChange={(event) => setProviderQuery(event.target.value)}
                placeholder="Filter providers..."
                aria-label="Filter providers"
                className="w-48 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--border-strong)]"
              />
            </div>
            <div className="flex items-center gap-0.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              {(['all', 'connected', 'available'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setProviderFilter(filter)}
                  className={`rounded-md px-2 py-1 text-xs capitalize ${
                    providerFilter === filter ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>
        </div>
        {visibleProviders.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            {config.mode === 'live' && isConnected ? 'No providers match that filter.' : 'Connect to live eay-core to see and save provider keys.'}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {visibleProviders.map((provider) => (
              <article key={provider.id} className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <ProviderIcon provider={provider.id} size={16} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">{provider.name}</div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">{provider.id}</div>
                    </div>
                  </div>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] ${provider.status === 'offline' ? 'bg-[var(--bg-elevated)] text-[var(--text-muted)]' : 'bg-emerald-500/15 text-emerald-400'}`}>
                    {provider.status === 'offline' ? 'Available' : provider.status === 'degraded' ? 'Cooling' : 'Connected'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <span className="font-mono">{provider.modelCount} models{provider.keyHint ? ` · ${provider.keyHint}` : ''}</span>
                  {provider.status === 'offline' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConnectId(provider.id);
                        setApiKey('');
                        setProviderBaseUrl('');
                        setProviderError(null);
                      }}
                      className="rounded-[var(--radius-sm)] border border-[var(--border-strong)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
                    >
                      Connect
                    </button>
                  ) : provider.oauth ? (
                    <span title="Signed in with OAuth. Manage accounts in EAY Workspace.">OAuth</span>
                  ) : (
                    <button
                      type="button"
                      disabled={providerBusy || config.mode !== 'live'}
                      onClick={() => void handleDisconnect(provider.id, provider.name)}
                      className="text-xs text-[var(--text-muted)] hover:text-rose-400 disabled:opacity-40"
                    >
                      Disconnect
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {connecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setConnectId(null)}>
          <form
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              void handleConnect(connecting.id);
            }}
            className="w-full max-w-md overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div className="text-sm font-semibold">Connect {connecting.name}</div>
              <button type="button" onClick={() => setConnectId(null)} className="text-[var(--text-muted)]" aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-4 p-5">
              {!isConnected && (
                <p className="rounded-[var(--radius-sm)] border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  Start eay-core locally before submitting so it can verify and store this key.
                </p>
              )}
              <div>
                <label className="mb-1 block text-xs text-[var(--text-secondary)]" htmlFor="provider-key">
                  API Key {OPTIONAL_KEY_PROVIDERS.has(connecting.id) ? '(optional for local server)' : ''}
                </label>
                <input
                  id="provider-key"
                  type="password"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  placeholder={OPTIONAL_KEY_PROVIDERS.has(connecting.id) ? 'Optional' : 'sk-...'}
                  autoComplete="off"
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs outline-none focus:border-[var(--accent)]"
                />
              </div>
              {BASE_URL_PROVIDERS.has(connecting.id) && (
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-secondary)]" htmlFor="provider-base">
                    Base URL
                  </label>
                  <input
                    id="provider-base"
                    type="text"
                    value={providerBaseUrl}
                    onChange={(event) => setProviderBaseUrl(event.target.value)}
                    placeholder="http://127.0.0.1:11434/v1"
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs outline-none focus:border-[var(--accent)]"
                  />
                </div>
              )}
              {providerError && <p className="text-xs text-rose-400">{providerError}</p>}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3.5">
              <button type="button" onClick={() => setConnectId(null)} className="px-3 py-1.5 text-xs text-[var(--text-secondary)]">
                Cancel
              </button>
              <button
                type="submit"
                disabled={providerBusy || !isConnected || (!OPTIONAL_KEY_PROVIDERS.has(connecting.id) && !apiKey.trim())}
                className="rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-foreground)] disabled:opacity-40"
              >
                {providerBusy ? 'Verifying...' : 'Verify & Connect'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Appearance & Local Storage */}
      <section className="cozy-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
            Appearance &amp; Local Storage
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Theme, and a reset of rankings, history, and saved benchmarks.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
          >
            {config.theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            <span>{config.theme === 'dark' ? 'Light' : 'Dark'}</span>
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
