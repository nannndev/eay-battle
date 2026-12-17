import type { GatewayConfig, GatewaySkill } from '../../types/gateway';
import { SANDBOX_SKILLS } from './sandboxData';
import { gwFetch } from './http';

export interface MarketplaceSkillItem {
  id: string;
  source: string;
  skillId: string;
  name: string;
  installs?: number;
  isOfficial?: boolean;
}

export interface MarketplaceSkillDetail {
  name: string;
  description: string;
  prompt: string;
  source: string;
}

let sandboxSkills: GatewaySkill[] = [...SANDBOX_SKILLS];

const SANDBOX_MARKETPLACE: MarketplaceSkillItem[] = [
  { id: 'vercel-labs/agent-skills/react-best-practices', source: 'vercel-labs/agent-skills', skillId: 'react-best-practices', name: 'react-best-practices', installs: 12840, isOfficial: true },
  { id: 'anthropics/skills/frontend-design', source: 'anthropics/skills', skillId: 'frontend-design', name: 'frontend-design', installs: 9021, isOfficial: true },
  { id: 'anthropics/skills/skill-creator', source: 'anthropics/skills', skillId: 'skill-creator', name: 'skill-creator', installs: 4410, isOfficial: true },
  { id: 'vercel-labs/agent-skills/web-design-guidelines', source: 'vercel-labs/agent-skills', skillId: 'web-design-guidelines', name: 'web-design-guidelines', installs: 3880 },
];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

export function mapMarketplaceSkills(payload: unknown): {
  skills: MarketplaceSkillItem[];
  total: number;
  hasMore: boolean;
} {
  const root = asRecord(payload);
  const raw = Array.isArray(root?.skills) ? root.skills : [];
  const skills: MarketplaceSkillItem[] = [];
  for (const item of raw) {
    const row = asRecord(item);
    if (!row) continue;
    const source = typeof row.source === 'string' ? row.source : '';
    const skillId = typeof row.skillId === 'string' ? row.skillId : typeof row.name === 'string' ? row.name : '';
    const name = typeof row.name === 'string' && row.name ? row.name : skillId;
    if (!source || !skillId || !name) continue;
    skills.push({
      id: typeof row.id === 'string' && row.id ? row.id : `${source}/${skillId}`,
      source,
      skillId,
      name,
      installs: typeof row.installs === 'number' ? row.installs : undefined,
      isOfficial: row.isOfficial === true,
    });
  }
  return {
    skills,
    total: typeof root?.total === 'number' ? root.total : skills.length,
    hasMore: root?.has_more === true,
  };
}

export function listSandboxSkills(): GatewaySkill[] {
  return sandboxSkills;
}

export async function searchSkillLibrary(
  config: GatewayConfig,
  query: string
): Promise<{ skills: MarketplaceSkillItem[]; total: number; hasMore: boolean }> {
  if (config.mode === 'sandbox') {
    const needle = query.trim().toLowerCase();
    const skills = SANDBOX_MARKETPLACE.filter(
      (item) => !needle || item.name.includes(needle) || item.source.includes(needle)
    );
    return { skills, total: skills.length, hasMore: false };
  }
  const params = new URLSearchParams({ limit: '24', offset: '0' });
  if (query.trim()) params.set('q', query.trim());
  return mapMarketplaceSkills(await gwFetch<unknown>(config, `/gateway/skills/marketplace?${params.toString()}`));
}

export async function installLibrarySkill(
  config: GatewayConfig,
  item: MarketplaceSkillItem
): Promise<GatewaySkill> {
  if (config.mode === 'sandbox') {
    const skill: GatewaySkill = {
      id: item.name,
      name: item.name,
      description: `Installed from ${item.source} in sandbox mode.`,
      source: item.source,
      tokenEstimate: 240,
    };
    sandboxSkills = [skill, ...sandboxSkills.filter((entry) => entry.id !== skill.id)];
    return skill;
  }

  const detail = await gwFetch<MarketplaceSkillDetail>(config, '/gateway/skills/marketplace/fetch', {
    method: 'POST',
    body: JSON.stringify({ source: item.source, skillId: item.skillId }),
  });
  await gwFetch(config, `/gateway/skills/${encodeURIComponent(detail.name)}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: detail.name,
      description: detail.description,
      prompt: detail.prompt,
      source: item.source,
    }),
  });
  return {
    id: detail.name,
    name: detail.name,
    description: detail.description,
    source: item.source,
    tokenEstimate: Math.max(1, Math.round(detail.prompt.length / 4)),
  };
}
