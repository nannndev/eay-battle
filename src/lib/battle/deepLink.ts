export interface BattleDeepLink {
  prompt?: string;
  model?: string;
  agent?: string;
  mode?: string;
  skills?: string[];
  temperature?: number;
  gateway?: string;
  system?: string;
}

export function readBattleDeepLink(search: string): BattleDeepLink {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const skills = params.get('skills');
  const temperature = params.get('temperature');
  const link: BattleDeepLink = {};
  const prompt = params.get('prompt')?.trim();
  const model = params.get('model')?.trim();
  const agent = params.get('agent')?.trim();
  const mode = params.get('mode')?.trim();
  const gateway = params.get('gateway')?.trim();
  const system = params.get('system')?.trim();
  if (prompt) link.prompt = prompt;
  if (model) link.model = model;
  if (agent) link.agent = agent;
  if (mode) link.mode = mode;
  if (gateway) link.gateway = gateway;
  if (system) link.system = system;
  if (skills) {
    link.skills = skills.split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (temperature && Number.isFinite(Number(temperature))) {
    link.temperature = Number(temperature);
  }
  return link;
}
