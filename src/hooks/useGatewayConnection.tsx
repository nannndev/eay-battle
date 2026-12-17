import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { GatewayConfig, GatewayHealth } from '../types/gateway';
import type { BattleMatch, BenchmarkRunSnapshot, EloEntry, SlotId } from '../types/battle';
import { fetchHealth } from '../lib/gatewayClient';
import {
  deleteBattle,
  listBattles,
  listBenchmarks,
  listElo,
  mapEloRecord,
  mergeEloWithLocalMetrics,
  recordEloMatch,
  resetElo,
  saveBattle,
  saveBenchmark,
  deleteBenchmark,
  pairwiseEloJobs,
} from '../lib/gateway/battles';
import {
  hasStoredGatewayConfig,
  loadEloEntries,
  loadGatewayConfig,
  loadMatches,
  loadSnapshots,
  saveEloEntries,
  saveGatewayConfig,
  saveMatches,
  saveSnapshots,
} from '../lib/storage';
import { applyMatchToElo } from '../lib/elo/rating';
import { readBattleDeepLink } from '../lib/battle/deepLink';

interface GatewayContextValue {
  config: GatewayConfig;
  health: GatewayHealth | undefined;
  isConnected: boolean;
  isCheckingHealth: boolean;
  updateConfig: (patch: Partial<GatewayConfig>) => void;
  toggleTheme: () => void;
  refreshHealth: () => Promise<void>;
  matches: BattleMatch[];
  eloEntries: EloEntry[];
  saveBattleMatch: (match: BattleMatch) => void;
  voteAndRecordMatch: (
    match: BattleMatch,
    winnerSlotId: SlotId | 'tie' | 'both_bad'
  ) => { updatedMatch: BattleMatch; deltas: Record<string, number> };
  persistBenchmarkSnapshot: (snapshot: BenchmarkRunSnapshot) => void;
  clearBattleData: () => void;
  persistenceError: string | null;
}

const GatewayContext = createContext<GatewayContextValue | null>(null);

function initialConfig(): GatewayConfig {
  const stored = loadGatewayConfig();
  const link = typeof window === 'undefined' ? {} : readBattleDeepLink(window.location.search);
  if (!link.gateway) return stored;
  return { ...stored, mode: 'live', baseUrl: link.gateway };
}

export function GatewayProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [config, setConfig] = useState<GatewayConfig>(initialConfig);
  const [localMatches, setLocalMatches] = useState<BattleMatch[]>(() => loadMatches());
  const [localElo, setLocalElo] = useState<EloEntry[]>(() => loadEloEntries());
  const [persistenceError, setPersistenceError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (config.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [config.theme]);

  const healthQuery = useQuery({
    queryKey: ['gw-health', config.mode, config.baseUrl, config.adminToken, config.virtualKey],
    queryFn: () => fetchHealth(config),
    refetchInterval: config.mode === 'live' ? 30_000 : false,
    retry: false,
  });

  const isConnected = Boolean(healthQuery.data?.ok);
  const liveReady = config.mode === 'live' && isConnected;

  const battlesQuery = useQuery({
    queryKey: ['battle', config.baseUrl, config.adminToken, config.virtualKey, 'list'],
    queryFn: () => listBattles(config, 50),
    enabled: liveReady,
    staleTime: 15_000,
  });

  const eloQuery = useQuery({
    queryKey: ['elo', config.baseUrl, config.adminToken, config.virtualKey, 'list'],
    queryFn: () => listElo(config),
    enabled: liveReady,
    staleTime: 15_000,
  });

  useEffect(() => {
    if (hasStoredGatewayConfig() || config.mode === 'live') return;
    let cancelled = false;
    void fetchHealth({ ...config, mode: 'live' }).then((health) => {
      if (cancelled || !health.ok) return;
      setConfig((prev) => {
        if (prev.mode === 'live') return prev;
        const next = { ...prev, mode: 'live' as const };
        saveGatewayConfig(next);
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [config]);

  const updateConfig = useCallback((patch: Partial<GatewayConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveGatewayConfig(next);
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setConfig((prev) => {
      const next: GatewayConfig = {
        ...prev,
        theme: prev.theme === 'dark' ? 'light' : 'dark',
      };
      saveGatewayConfig(next);
      return next;
    });
  }, []);

  const refreshHealth = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['gw-health'] });
    await queryClient.invalidateQueries({ queryKey: ['gw'] });
    await queryClient.invalidateQueries({ queryKey: ['battle'] });
    await queryClient.invalidateQueries({ queryKey: ['elo'] });
  }, [queryClient]);

  const rememberLocal = useCallback((match: BattleMatch, elo?: EloEntry[]) => {
    setLocalMatches((prev) => {
      const next = [match, ...prev.filter((m) => m.id !== match.id)].slice(0, 100);
      saveMatches(next);
      return next;
    });
    if (elo) {
      setLocalElo(elo);
      saveEloEntries(elo);
    }
  }, []);

  const persistLiveMatch = useCallback(
    async (match: BattleMatch) => {
      if (!liveReady) return;
      try {
        await saveBattle(config, match);
        for (const job of pairwiseEloJobs(match)) {
          await recordEloMatch(config, job);
        }
        setPersistenceError(null);
        await queryClient.invalidateQueries({ queryKey: ['battle'] });
        await queryClient.invalidateQueries({ queryKey: ['elo'] });
      } catch (err) {
        setPersistenceError(err instanceof Error ? err.message : 'Could not save this match to eay-core');
      }
    },
    [config, liveReady, queryClient]
  );

  const saveBattleMatch = useCallback(
    (match: BattleMatch) => {
      rememberLocal(match);
      void persistLiveMatch(match);
    },
    [persistLiveMatch, rememberLocal]
  );

  const voteAndRecordMatch = useCallback(
    (match: BattleMatch, winnerSlotId: SlotId | 'tie' | 'both_bad') => {
      const votedMatch: BattleMatch = { ...match, winnerSlotId, revealed: true };
      const { entries, deltas } = applyMatchToElo(localElo, votedMatch);
      const finalMatch: BattleMatch = { ...votedMatch, eloDeltas: deltas };
      rememberLocal(finalMatch, entries);
      void persistLiveMatch(finalMatch);
      return { updatedMatch: finalMatch, deltas };
    },
    [localElo, persistLiveMatch, rememberLocal]
  );

  const persistBenchmarkSnapshot = useCallback(
    (snapshot: BenchmarkRunSnapshot) => {
      const local = [snapshot, ...loadSnapshots().filter((s) => s.id !== snapshot.id)].slice(0, 30);
      saveSnapshots(local);
      if (!liveReady) return;
      void saveBenchmark(config, snapshot)
        .then(() => {
          setPersistenceError(null);
          return queryClient.invalidateQueries({ queryKey: ['benchmarks'] });
        })
        .catch((err: unknown) => {
          setPersistenceError(err instanceof Error ? err.message : 'Could not save benchmark to eay-core');
        });
    },
    [config, liveReady, queryClient]
  );

  const clearBattleData = useCallback(() => {
    setLocalMatches([]);
    setLocalElo([]);
    saveMatches([]);
    saveEloEntries([]);
    saveSnapshots([]);
    if (!liveReady) return;
    void (async () => {
      try {
        const existing = await listBattles(config, 200);
        await Promise.all(existing.map((match) => deleteBattle(config, match.id)));
        await resetElo(config);
        const benches = await listBenchmarks(config, 100);
        await Promise.all(benches.map((row) => deleteBenchmark(config, row.id)));
        setPersistenceError(null);
        await queryClient.invalidateQueries({ queryKey: ['battle'] });
        await queryClient.invalidateQueries({ queryKey: ['elo'] });
        await queryClient.invalidateQueries({ queryKey: ['benchmarks'] });
      } catch (err) {
        setPersistenceError(err instanceof Error ? err.message : 'Could not clear eay-core battle data');
      }
    })();
  }, [config, liveReady, queryClient]);

  const matches = useMemo(() => {
    if (!liveReady || !battlesQuery.data) return localMatches;
    const serverIds = new Set(battlesQuery.data.map((m) => m.id));
    const pending = localMatches.filter((m) => !serverIds.has(m.id));
    return [...pending, ...battlesQuery.data];
  }, [battlesQuery.data, liveReady, localMatches]);

  const eloEntries = useMemo(() => {
    if (!liveReady || !eloQuery.data) return localElo;
    const mapped = eloQuery.data.map((row) => mapEloRecord(row, localElo.find((e) => e.modelId === row.fighter)));
    return mergeEloWithLocalMetrics(mapped, localElo);
  }, [eloQuery.data, liveReady, localElo]);

  const value = useMemo<GatewayContextValue>(
    () => ({
      config,
      health: healthQuery.data,
      isConnected,
      isCheckingHealth: healthQuery.isFetching,
      updateConfig,
      toggleTheme,
      refreshHealth,
      matches,
      eloEntries,
      saveBattleMatch,
      voteAndRecordMatch,
      persistBenchmarkSnapshot,
      clearBattleData,
      persistenceError,
    }),
    [
      config,
      healthQuery.data,
      isConnected,
      healthQuery.isFetching,
      updateConfig,
      toggleTheme,
      refreshHealth,
      matches,
      eloEntries,
      saveBattleMatch,
      voteAndRecordMatch,
      persistBenchmarkSnapshot,
      clearBattleData,
      persistenceError,
    ]
  );

  return <GatewayContext.Provider value={value}>{children}</GatewayContext.Provider>;
}

export function useGateway(): GatewayContextValue {
  const ctx = useContext(GatewayContext);
  if (!ctx) {
    throw new Error('useGateway must be used inside GatewayProvider');
  }
  return ctx;
}
