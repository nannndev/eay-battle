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
import type { BattleMatch, EloEntry, SlotId } from '../types/battle';
import { fetchHealth } from '../lib/gatewayClient';
import {
  loadEloEntries,
  loadGatewayConfig,
  loadMatches,
  saveEloEntries,
  saveGatewayConfig,
  saveMatches,
} from '../lib/storage';
import { applyMatchToElo } from '../lib/elo/rating';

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
  clearBattleData: () => void;
}

const GatewayContext = createContext<GatewayContextValue | null>(null);

export function GatewayProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [config, setConfig] = useState<GatewayConfig>(() => loadGatewayConfig());
  const [matches, setMatches] = useState<BattleMatch[]>(() => loadMatches());
  const [eloEntries, setEloEntries] = useState<EloEntry[]>(() => loadEloEntries());

  useEffect(() => {
    const root = document.documentElement;
    if (config.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [config.theme]);

  const healthQuery = useQuery({
    queryKey: ['gw-health', config.mode, config.baseUrl, config.adminToken, config.virtualKey],
    queryFn: () => fetchHealth(config),
    refetchInterval: config.mode === 'live' ? 30_000 : false,
    retry: false,
  });

  const isConnected = Boolean(healthQuery.data?.ok);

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
  }, [queryClient]);

  const saveBattleMatch = useCallback((match: BattleMatch) => {
    setMatches((prev) => {
      const filtered = prev.filter((m) => m.id !== match.id);
      const next = [match, ...filtered].slice(0, 100);
      saveMatches(next);
      return next;
    });
  }, []);

  const voteAndRecordMatch = useCallback(
    (match: BattleMatch, winnerSlotId: SlotId | 'tie' | 'both_bad') => {
      const votedMatch: BattleMatch = {
        ...match,
        winnerSlotId,
        revealed: true,
      };
      const { entries, deltas } = applyMatchToElo(eloEntries, votedMatch);
      const finalMatch: BattleMatch = {
        ...votedMatch,
        eloDeltas: deltas,
      };

      setEloEntries(entries);
      saveEloEntries(entries);

      setMatches((prev) => {
        const filtered = prev.filter((m) => m.id !== finalMatch.id);
        const next = [finalMatch, ...filtered].slice(0, 100);
        saveMatches(next);
        return next;
      });

      return { updatedMatch: finalMatch, deltas };
    },
    [eloEntries]
  );

  const clearBattleData = useCallback(() => {
    setMatches([]);
    setEloEntries([]);
    saveMatches([]);
    saveEloEntries([]);
  }, []);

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
      clearBattleData,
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
      clearBattleData,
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
