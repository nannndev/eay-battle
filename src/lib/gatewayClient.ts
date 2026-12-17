export { GatewayHttpError, normalizeBaseUrl } from './gateway/http';
export {
  fetchHealth,
  fetchProviders,
  connectProvider,
  disconnectProvider,
  fetchModels,
  fetchAgents,
  fetchSkills,
  fetchCombos,
  upsertCombo,
} from './gateway/models';
export { streamChatCompletion } from './gateway/chat';
export {
  listBattles,
  saveBattle,
  deleteBattle,
  listElo,
  recordEloMatch,
  resetElo,
  listBenchmarks,
  saveBenchmark,
  deleteBenchmark,
} from './gateway/battles';
export { searchSkillLibrary, installLibrarySkill } from './gateway/skills';
export {
  DEBATE_PRESETS,
  ARENA_STARTER_PROMPTS,
  VIBE_CODE_PROMPTS,
} from './gateway/sandboxData';
