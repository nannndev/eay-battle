import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchAgents,
  fetchCombos,
  fetchModels,
  fetchProviders,
  fetchSkills,
  upsertCombo,
} from '../lib/gatewayClient';
import type { GatewayCombo } from '../types/gateway';
import { useGateway } from './useGatewayConnection';

function useGatewayKey(resource: string) {
  const { config } = useGateway();
  return ['gw', config.mode, config.baseUrl, config.adminToken, config.virtualKey, resource] as const;
}

export function useProviders() {
  const { config, isConnected } = useGateway();
  return useQuery({
    queryKey: useGatewayKey('providers'),
    queryFn: () => fetchProviders(config),
    enabled: isConnected,
    staleTime: 60_000,
  });
}

export function useModels() {
  const { config, isConnected } = useGateway();
  return useQuery({
    queryKey: useGatewayKey('models'),
    queryFn: () => fetchModels(config),
    enabled: isConnected,
    staleTime: 60_000,
  });
}

export function useAgents() {
  const { config, isConnected } = useGateway();
  return useQuery({
    queryKey: useGatewayKey('agents'),
    queryFn: () => fetchAgents(config),
    enabled: isConnected,
    staleTime: 60_000,
  });
}

export function useSkills() {
  const { config, isConnected } = useGateway();
  return useQuery({
    queryKey: useGatewayKey('skills'),
    queryFn: () => fetchSkills(config),
    enabled: isConnected,
    staleTime: 60_000,
  });
}

export function useCombos() {
  const { config, isConnected } = useGateway();
  return useQuery({
    queryKey: useGatewayKey('combos'),
    queryFn: () => fetchCombos(config),
    enabled: isConnected,
    staleTime: 30_000,
  });
}

export function usePromoteCombo() {
  const { config } = useGateway();
  const queryClient = useQueryClient();
  const combosKey = useGatewayKey('combos');

  return useMutation({
    mutationFn: (combo: Omit<GatewayCombo, 'updatedAt'>) => upsertCombo(config, combo),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: combosKey });
    },
  });
}
