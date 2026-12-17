import { useEffect, useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useSkills } from '../../hooks/gatewayQueries';
import { useGateway } from '../../hooks/useGatewayConnection';
import { installLibrarySkill, searchSkillLibrary, type MarketplaceSkillItem } from '../../lib/gateway/skills';

export function SkillsLibraryView() {
  const { config, isConnected } = useGateway();
  const { data: installed = [], isLoading } = useSkills();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'installed' | 'library'>('library');
  const [query, setQuery] = useState('');
  const [library, setLibrary] = useState<MarketplaceSkillItem[]>([]);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const installedIds = useMemo(() => new Set(installed.map((skill) => skill.id)), [installed]);

  useEffect(() => {
    if (tab !== 'library') return;
    if (config.mode === 'live' && !isConnected) {
      setLibrary([]);
      setLibraryError('eay-core is offline, so the skills library cannot be reached.');
      return;
    }
    let cancelled = false;
    const handle = window.setTimeout(() => {
      setLibraryLoading(true);
      setLibraryError(null);
      void searchSkillLibrary(config, query)
        .then((result) => {
          if (!cancelled) setLibrary(result.skills);
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setLibrary([]);
            setLibraryError(error instanceof Error ? error.message : 'Could not load the skills library.');
          }
        })
        .finally(() => {
          if (!cancelled) setLibraryLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [config, isConnected, query, tab]);

  const install = async (item: MarketplaceSkillItem) => {
    setInstallingId(item.id);
    setNotice(null);
    try {
      const skill = await installLibrarySkill(config, item);
      await queryClient.invalidateQueries({ queryKey: ['gw'] });
      setNotice(`Installed +${skill.name}. It is now available in the arena skills picker.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `Could not install ${item.name}.`);
    } finally {
      setInstallingId(null);
    }
  };

  const visibleInstalled = installed.filter((skill) => {
    const needle = query.trim().toLowerCase();
    return !needle || skill.name.toLowerCase().includes(needle) || skill.description.toLowerCase().includes(needle);
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Skills</h1>
        <p className="mt-1 max-w-xl text-sm text-[var(--text-muted)]">
          Install skills into eay-core, then equip them on a fighter. Equipped skills are sent as x-eay-skills.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border border-[var(--border-subtle)] p-0.5">
          {(['library', 'installed'] as const).map((next) => (
            <button
              key={next}
              type="button"
              onClick={() => setTab(next)}
              className={`rounded-md px-2.5 py-1 text-xs ${
                tab === next ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {next === 'library' ? 'Library' : `Installed (${installed.length})`}
            </button>
          ))}
        </div>
        <label className="flex min-w-[16rem] flex-1 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
          <Search size={14} className="text-[var(--text-muted)]" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tab === 'library' ? 'Search skills.sh...' : 'Search installed skills...'}
            aria-label={tab === 'library' ? 'Search skills library' : 'Search installed skills'}
            className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
          />
        </label>
      </div>

      {notice && <p className="text-xs text-[var(--text-secondary)]">{notice}</p>}
      {libraryError && tab === 'library' && <p className="text-xs text-amber-300">{libraryError}</p>}

      <section className="cozy-card divide-y divide-[var(--border-subtle)]">
        {tab === 'installed' ? (
          isLoading ? (
            <p className="p-4 text-sm text-[var(--text-muted)]">Loading installed skills…</p>
          ) : visibleInstalled.length === 0 ? (
            <p className="p-4 text-sm text-[var(--text-muted)]">No installed skills match.</p>
          ) : (
            visibleInstalled.map((skill) => (
              <article key={skill.id} className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h2 className="font-mono text-sm text-[var(--text-primary)]">+{skill.name}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">{skill.description}</p>
                  {skill.source && <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">{skill.source}</p>}
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">~{skill.tokenEstimate}t</span>
              </article>
            ))
          )
        ) : libraryLoading ? (
          <p className="p-4 text-sm text-[var(--text-muted)]">Loading skills library…</p>
        ) : library.length === 0 ? (
          <p className="p-4 text-sm text-[var(--text-muted)]">No library skills match.</p>
        ) : (
          library.map((item) => {
            const already = installedIds.has(item.name) || installedIds.has(item.skillId);
            return (
              <article key={item.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h2 className="truncate font-mono text-sm text-[var(--text-primary)]">{item.name}</h2>
                  <p className="mt-1 truncate font-mono text-[11px] text-[var(--text-muted)]">
                    {item.source}
                    {typeof item.installs === 'number' ? ` · ${item.installs.toLocaleString()} installs` : ''}
                    {item.isOfficial ? ' · official' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={already || installingId === item.id}
                  onClick={() => void install(item)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                >
                  <Download size={13} />
                  {already ? 'Installed' : installingId === item.id ? 'Installing…' : 'Install'}
                </button>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
