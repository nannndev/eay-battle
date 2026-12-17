import type {
  GatewayAgent,
  GatewayCombo,
  GatewayConfig,
  GatewayHealth,
  GatewayModel,
  GatewayProvider,
  GatewaySkill,
} from '../../types/gateway';
import { gwFetch, GatewayHttpError, normalizeBaseUrl } from './http';
import { mapAgents, mapCombos, mapModels, mapOAuthProviders, mapProviders, mapSkills } from './map';
import {
  INITIAL_SANDBOX_COMBOS,
  SANDBOX_AGENTS,
  SANDBOX_MODELS,
  SANDBOX_PROVIDERS,
} from './sandboxData';
import { listSandboxSkills } from './skills';

let sandboxCombos: GatewayCombo[] = [...INITIAL_SANDBOX_COMBOS];

async function probeHealth(config: GatewayConfig, path: string): Promise<GatewayHealth | null> {
  try {
    const data = await gwFetch<{ status?: string; version?: string; uptime_sec?: number }>(
      config,
      path,
      { method: 'GET' }
    );
    const ok = data.status === 'ok' || data.status === undefined;
    return {
      ok,
      version: data.version ?? '',
      uptimeSec: data.uptime_sec,
      mode: 'live',
      error: ok ? undefined : `Gateway status: ${data.status ?? 'unknown'}`,
    };
  } catch (err) {
    if (err instanceof GatewayHttpError && err.status === 404) return null;
    throw err;
  }
}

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
    const started = performance.now();
    const current = await probeHealth(config, '/gateway/health');
    let versionSource: GatewayHealth | null = null;
    if (!current?.version) {
      for (const path of ['/', '/health']) {
        try {
          versionSource = await probeHealth(config, path);
        } catch {
          versionSource = null;
        }
        if (versionSource?.version) break;
      }
    }
    const latencyMs = Math.round(performance.now() - started);
    if (current) {
      return {
        ...current,
        version: current.version || versionSource?.version || '',
        uptimeSec: current.uptimeSec ?? versionSource?.uptimeSec,
        latencyMs,
      };
    }
    if (versionSource?.ok) return { ...versionSource, latencyMs };
    return {
      ok: false,
      version: 'unreachable',
      mode: 'live',
      error: 'Health endpoint was not found',
    };
  } catch (err) {
    return {
      ok: false,
      version: 'unreachable',
      mode: 'live',
      error: err instanceof Error ? err.message : 'Unable to reach eay-core',
    };
  }
}

export async function connectProvider(
  config: GatewayConfig,
  providerId: string,
  payload: { api_key: string; base_url?: string }
): Promise<void> {
  await gwFetch(config, `/gateway/providers/${encodeURIComponent(providerId)}/connect`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function disconnectProvider(config: GatewayConfig, providerId: string): Promise<void> {
  await gwFetch(config, `/gateway/providers/${encodeURIComponent(providerId)}/disconnect`, {
    method: 'POST',
    body: '{}',
  });
}

export async function fetchProviders(config: GatewayConfig): Promise<GatewayProvider[]> {
  if (config.mode === 'sandbox') return SANDBOX_PROVIDERS;
  // OAuth sign-ins live in /gateway/accounts, not /gateway/providers; an older core may lack it.
  const [keyed, accounts, models] = await Promise.all([
    gwFetch<unknown>(config, '/gateway/providers'),
    gwFetch<unknown>(config, '/gateway/accounts').catch(() => null),
    fetchModels(config).catch(() => [] as GatewayModel[]),
  ]);
  const oauth = mapOAuthProviders(accounts, models);
  const oauthIds = new Set(oauth.map((p) => p.id));
  return [...mapProviders(keyed).filter((p) => !(oauthIds.has(p.id) && p.status === 'offline')), ...oauth];
}

export async function fetchModels(config: GatewayConfig): Promise<GatewayModel[]> {
  if (config.mode === 'sandbox') return SANDBOX_MODELS;
  const live = mapModels(await gwFetch<unknown>(config, '/v1/models'));
  if (live.length > 0) return live;
  return mapModels(await gwFetch<unknown>(config, '/gateway/models'));
}

export async function fetchAgents(config: GatewayConfig): Promise<GatewayAgent[]> {
  if (config.mode === 'sandbox') return SANDBOX_AGENTS;
  return mapAgents(await gwFetch<unknown>(config, '/gateway/agents'));
}

export async function fetchSkills(config: GatewayConfig): Promise<GatewaySkill[]> {
  if (config.mode === 'sandbox') return listSandboxSkills();
  return mapSkills(await gwFetch<unknown>(config, '/gateway/skills'));
}

export async function fetchCombos(config: GatewayConfig): Promise<GatewayCombo[]> {
  if (config.mode === 'sandbox') return [...sandboxCombos];
  return mapCombos(await gwFetch<unknown>(config, '/gateway/combos'));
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
    body: JSON.stringify({ targets: combo.models }),
  });
  return payload;
}

export function gatewayOrigin(config: GatewayConfig): string {
  return normalizeBaseUrl(config.baseUrl);
}
