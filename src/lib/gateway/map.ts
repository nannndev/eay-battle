import type {
  GatewayAgent,
  GatewayCombo,
  GatewayModel,
  GatewayProvider,
  GatewaySkill,
} from '../../types/gateway';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function mapModels(payload: unknown): GatewayModel[] {
  const root = asRecord(payload);
  const raw = Array.isArray(payload)
    ? payload
    : Array.isArray(root?.data)
      ? root.data
      : Array.isArray(root?.models)
        ? root.models
        : [];

  const models: GatewayModel[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      models.push({
        id: item,
        name: item.split('/').pop() ?? item,
        provider: item.includes('/') ? item.split('/')[0] : 'gateway',
      });
      continue;
    }
    const row = asRecord(item);
    if (!row) continue;
    if (row.enabled === false) continue;
    const id = asString(row.id);
    if (!id) continue;
    const model = asString(row.model);
    models.push({
      id,
      name: model || id.split('/').pop() || id,
      provider: asString(row.owned_by) || asString(row.provider) || (id.includes('/') ? id.split('/')[0] : 'gateway'),
      contextWindow: asNumber(row.context_window) ?? asNumber(row.contextWindow),
    });
  }
  return models;
}

export function mapProviders(payload: unknown): GatewayProvider[] {
  const root = asRecord(payload);
  const raw = Array.isArray(payload) ? payload : Array.isArray(root?.providers) ? root.providers : [];
  const providers: GatewayProvider[] = [];
  for (const item of raw) {
    const row = asRecord(item);
    if (!row) continue;
    const id = asString(row.id);
    if (!id) continue;
    const models = Array.isArray(row.models) ? row.models : [];
    const connected = row.connected === true || row.status === 'connected';
    const cooling = row.cooling === true || row.status === 'degraded';
    providers.push({
      id,
      name: asString(row.name) || asString(row.alias) || id,
      status: connected ? (cooling ? 'degraded' : 'connected') : 'offline',
      modelCount: asNumber(row.modelCount) ?? asNumber(row.synced_count) ?? models.length,
      latencyMs: asNumber(row.latency_ms) ?? asNumber(row.latencyMs),
      keyHint: asString(row.primary_key_hint) || undefined,
    });
  }
  return providers;
}

/** OAuth providers with at least one enabled account in `/gateway/accounts`. */
export function mapOAuthProviders(payload: unknown, models: GatewayModel[]): GatewayProvider[] {
  const root = asRecord(payload);
  const accounts = (Array.isArray(root?.accounts) ? root.accounts : []).map(asRecord).filter((a) => a && a.enabled !== false);
  const catalog = Array.isArray(root?.providers) ? root.providers : [];
  const providers: GatewayProvider[] = [];
  for (const item of catalog) {
    const row = asRecord(item);
    const id = asString(row?.id);
    const mine = accounts.filter((a) => a?.provider === id);
    if (!row || !id || mine.length === 0) continue;
    const allCooling = mine.every((a) => a?.cooling_until != null);
    providers.push({
      id,
      name: asString(row.name) || id,
      status: allCooling ? 'degraded' : 'connected',
      modelCount: models.filter((m) => m.provider === id).length,
      keyHint: asString(mine[0]?.email) || asString(mine[0]?.label) || undefined,
      oauth: true,
    });
  }
  return providers;
}

export function mapSkills(payload: unknown): GatewaySkill[] {
  const root = asRecord(payload);
  const raw = Array.isArray(payload) ? payload : Array.isArray(root?.skills) ? root.skills : [];
  const skills: GatewaySkill[] = [];
  for (const item of raw) {
    const row = asRecord(item);
    if (!row || row.enabled === false) continue;
    const name = asString(row.name) || asString(row.id);
    if (!name) continue;
    const prompt = asString(row.prompt);
    skills.push({
      id: name,
      name,
      description: asString(row.description),
      source: asString(row.source) || undefined,
      tokenEstimate: asNumber(row.tokenEstimate) ?? Math.max(1, Math.round(prompt.length / 4)),
    });
  }
  return skills;
}

export function mapAgents(payload: unknown): GatewayAgent[] {
  const root = asRecord(payload);
  const raw = Array.isArray(payload) ? payload : Array.isArray(root?.agents) ? root.agents : [];
  const agents: GatewayAgent[] = [];
  for (const item of raw) {
    const row = asRecord(item);
    if (!row || row.enabled === false) continue;
    const name = asString(row.name) || asString(row.id);
    if (!name) continue;
    agents.push({
      id: name,
      name,
      model: asString(row.model) || 'auto',
      role: asString(row.role) || asString(row.description),
      systemPrompt: asString(row.systemPrompt) || asString(row.personality),
      skills: Array.isArray(row.skills) ? row.skills.filter((s): s is string => typeof s === 'string') : undefined,
    });
  }
  return agents;
}

export function mapCombos(payload: unknown): GatewayCombo[] {
  const root = asRecord(payload);
  const combos = root?.combos ?? payload;
  if (Array.isArray(combos)) {
    return combos.flatMap((item) => {
      const row = asRecord(item);
      if (!row) return [];
      const name = asString(row.name);
      const models = Array.isArray(row.models)
        ? row.models.filter((m): m is string => typeof m === 'string')
        : Array.isArray(row.targets)
          ? row.targets.filter((m): m is string => typeof m === 'string')
          : [];
      if (!name) return [];
      return [{
        name,
        models,
        strategy: 'fallback' as const,
        updatedAt: asNumber(row.updatedAt) ?? 0,
      }];
    });
  }
  const map = asRecord(combos);
  if (!map) return [];
  return Object.entries(map).flatMap(([name, targets]) => {
    if (!Array.isArray(targets)) return [];
    return [{
      name,
      models: targets.filter((m): m is string => typeof m === 'string'),
      strategy: 'fallback' as const,
      updatedAt: 0,
    }];
  });
}

export function secondsToMs(value: number): number {
  return value < 1e12 ? Math.round(value * 1000) : Math.round(value);
}
