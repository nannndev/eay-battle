import type {
  GatewayAgent,
  GatewayCombo,
  GatewayConfig,
  GatewayHealth,
  GatewayModel,
  GatewayProvider,
  GatewaySkill,
} from '../../types/gateway';
import { gwFetch } from './http';
import {
  INITIAL_SANDBOX_COMBOS,
  SANDBOX_AGENTS,
  SANDBOX_MODELS,
  SANDBOX_PROVIDERS,
  SANDBOX_SKILLS,
} from './sandboxData';

let sandboxCombos: GatewayCombo[] = [...INITIAL_SANDBOX_COMBOS];

export async function fetchHealth(config: GatewayConfig): Promise<GatewayHealth> {
  if (config.mode === 'sandbox') {
    return {
      ok: true,
      version: 'sandbox-local',
      uptimeSec: 3600,
      mode: 'sandbox',
    };
  }

  try {
    const data = await gwFetch<{ status?: string; version?: string; uptime_sec?: number }>(
      config,
      '/health',
      { method: 'GET' }
    );
    return {
      ok: true,
      version: data.version ?? 'eay-gateway',
      uptimeSec: data.uptime_sec,
      mode: 'live',
    };
  } catch (err) {
    return {
      ok: false,
      version: 'unreachable',
      mode: 'live',
      error: err instanceof Error ? err.message : 'Unable to reach eay-gateway',
    };
  }
}

export async function fetchProviders(config: GatewayConfig): Promise<GatewayProvider[]> {
  if (config.mode === 'sandbox') return SANDBOX_PROVIDERS;
  const res = await gwFetch<{ providers?: GatewayProvider[] } | GatewayProvider[]>(
    config,
    '/gateway/providers'
  );
  return Array.isArray(res) ? res : (res.providers ?? []);
}

export async function fetchModels(config: GatewayConfig): Promise<GatewayModel[]> {
  if (config.mode === 'sandbox') return SANDBOX_MODELS;
  const res = await gwFetch<{ models?: GatewayModel[]; data?: { id: string }[] } | GatewayModel[]>(
    config,
    '/gateway/models'
  );
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.models)) return res.models;
  if (Array.isArray(res.data)) {
    return res.data.map((m) => ({
      id: m.id,
      name: m.id.split('/').pop() ?? m.id,
      provider: m.id.includes('/') ? m.id.split('/')[0] : 'gateway',
    }));
  }
  return [];
}

export async function fetchAgents(config: GatewayConfig): Promise<GatewayAgent[]> {
  if (config.mode === 'sandbox') return SANDBOX_AGENTS;
  const res = await gwFetch<{ agents?: GatewayAgent[] } | GatewayAgent[]>(config, '/gateway/agents');
  return Array.isArray(res) ? res : (res.agents ?? []);
}

export async function fetchSkills(config: GatewayConfig): Promise<GatewaySkill[]> {
  if (config.mode === 'sandbox') return SANDBOX_SKILLS;
  const res = await gwFetch<{ skills?: GatewaySkill[] } | GatewaySkill[]>(config, '/gateway/skills');
  return Array.isArray(res) ? res : (res.skills ?? []);
}

export async function fetchCombos(config: GatewayConfig): Promise<GatewayCombo[]> {
  if (config.mode === 'sandbox') return [...sandboxCombos];
  const res = await gwFetch<{ combos?: GatewayCombo[] } | GatewayCombo[]>(config, '/gateway/combos');
  return Array.isArray(res) ? res : (res.combos ?? []);
}

export async function upsertCombo(
  config: GatewayConfig,
  combo: Omit<GatewayCombo, 'updatedAt'>
): Promise<GatewayCombo> {
  const payload: GatewayCombo = {
    ...combo,
    updatedAt: Date.now(),
  };

  if (config.mode === 'sandbox') {
    sandboxCombos = [payload, ...sandboxCombos.filter((c) => c.name !== payload.name)];
    return payload;
  }

  await gwFetch<unknown>(config, `/gateway/combos/${encodeURIComponent(combo.name)}`, {
    method: 'PUT',
    body: JSON.stringify({
      models: combo.models,
      strategy: combo.strategy,
    }),
  });
  return payload;
}
