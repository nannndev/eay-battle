import { describe, expect, it } from 'vitest';
import { mapAgents, mapCombos, mapModels, mapOAuthProviders, mapProviders, mapSkills } from './map';
import { mapMarketplaceSkills } from './skills';
import { mapBattleRecord, pairwiseEloJobs } from './battles';
import { readBattleDeepLink } from '../battle/deepLink';
import type { BattleMatch } from '../../types/battle';

describe('gateway payload mapping', () => {
  it('keeps usable v1 models and drops disabled admin rows', () => {
    const models = mapModels({
      data: [
        { id: 'auto', owned_by: 'eay-gateway' },
        { id: 'an/claude', model: 'claude', owned_by: 'anthropic', enabled: false },
        { id: 'nv/llama', model: 'llama', owned_by: 'nvidia', enabled: true },
      ],
    });
    expect(models.map((m) => m.id)).toEqual(['auto', 'nv/llama']);
  });

  it('marks a provider connected when the core has a key', () => {
    const providers = mapProviders({
      providers: [{ id: 'openai', name: 'OpenAI', connected: true, synced_count: 4, primary_key_hint: 'sk-ab' }],
    });
    expect(providers[0]).toMatchObject({ id: 'openai', status: 'connected', modelCount: 4, keyHint: 'sk-ab' });
  });

  it('lists OAuth providers that have an enabled account', () => {
    const providers = mapOAuthProviders(
      {
        accounts: [
          { provider: 'claude', enabled: true, email: 'a@x.dev', cooling_until: null },
          { provider: 'codex', enabled: false },
          { provider: 'kiro', enabled: true, cooling_until: 123 },
        ],
        providers: [
          { id: 'claude', name: 'Claude' },
          { id: 'codex', name: 'Codex' },
          { id: 'kiro', name: 'Kiro' },
        ],
      },
      [{ id: 'cc/claude-sonnet-5-5', name: 'claude-sonnet-5-5', provider: 'claude' }]
    );
    expect(providers).toEqual([
      { id: 'claude', name: 'Claude', status: 'connected', modelCount: 1, keyHint: 'a@x.dev', oauth: true },
      { id: 'kiro', name: 'Kiro', status: 'degraded', modelCount: 0, keyHint: undefined, oauth: true },
    ]);
    expect(mapOAuthProviders(null, [])).toEqual([]);
  });

  it('uses skill names as loadout ids', () => {
    const skills = mapSkills({ skills: [{ name: 'rust', description: 'Idiomatic Rust', prompt: 'abcd', enabled: true }] });
    expect(skills[0]?.id).toBe('rust');
  });

  it('keeps marketplace rows that have a source and skill id', () => {
    const page = mapMarketplaceSkills({
      skills: [
        { id: 'vercel-labs/skills/find-skills', source: 'vercel-labs/skills', skillId: 'find-skills', name: 'find-skills', installs: 12 },
        { name: 'missing-source' },
      ],
      total: 2,
      has_more: true,
    });
    expect(page.skills).toEqual([
      {
        id: 'vercel-labs/skills/find-skills',
        source: 'vercel-labs/skills',
        skillId: 'find-skills',
        name: 'find-skills',
        installs: 12,
        isOfficial: false,
      },
    ]);
    expect(page.hasMore).toBe(true);
  });

  it('maps saved agents onto the battle agent shape', () => {
    const agents = mapAgents({
      agents: [{ name: 'builder', model: 'auto', description: 'Implements', personality: 'Be brief', enabled: true }],
    });
    expect(agents[0]).toMatchObject({ id: 'builder', systemPrompt: 'Be brief', role: 'Implements' });
  });

  it('reads combos stored as a name-to-targets map', () => {
    const combos = mapCombos({ combos: { coding: ['auto', 'an/claude'] } });
    expect(combos).toEqual([{ name: 'coding', models: ['auto', 'an/claude'], strategy: 'fallback', updatedAt: 0 }]);
  });
});

describe('battle persistence helpers', () => {
  const match: BattleMatch = {
    id: 'btl_1',
    mode: 'blind',
    prompt: 'hello',
    fighters: [
      { slotId: 'A', model: 'a' },
      { slotId: 'B', model: 'b' },
      { slotId: 'C', model: 'c' },
    ],
    results: [],
    revealed: true,
    winnerSlotId: 'A',
    createdAt: 1,
  };

  it('records only pairs that include the winner', () => {
    expect(pairwiseEloJobs(match)).toEqual([
      { fighter_a: 'a', fighter_b: 'b', outcome: 'a' },
      { fighter_a: 'a', fighter_b: 'c', outcome: 'a' },
    ]);
  });

  it('restores a stored match from the eay-core battle record', () => {
    const restored = mapBattleRecord({
      id: 'btl_1',
      mode: 'blind',
      category: null,
      data: match,
      created_at: 1_700_000_000,
    });
    expect(restored?.id).toBe('btl_1');
    expect(restored?.prompt).toBe('hello');
  });
});

describe('workspace deep links', () => {
  it('reads the query string workspace already builds', () => {
    const link = readBattleDeepLink('?prompt=Compare+WAL&model=auto&skills=rust,tdd&gateway=http://127.0.0.1:20129');
    expect(link.prompt).toBe('Compare WAL');
    expect(link.model).toBe('auto');
    expect(link.skills).toEqual(['rust', 'tdd']);
    expect(link.gateway).toBe('http://127.0.0.1:20129');
  });
});
