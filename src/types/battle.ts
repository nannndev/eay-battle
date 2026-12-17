export type SlotId = 'A' | 'B' | 'C' | 'D';

export type BattleMode = 'blind' | 'debate' | 'vibe_code' | 'css_battle' | 'mafia' | 'benchmark';

export interface BattleFighter {
  slotId: SlotId;
  model: string;
  temperature?: number;
  skills?: string[];
  systemPrompt?: string;
}

export interface FighterResult {
  slotId: SlotId;
  status: 'idle' | 'streaming' | 'done' | 'error' | 'aborted';
  content: string;
  reasoning?: string;
  ttftMs: number | null;
  durationMs: number | null;
  tokensPerSec: number | null;
  promptTokens?: number;
  completionTokens?: number;
  estimatedCostUsd?: number | null;
  error?: string;
}

export interface BattleMatch {
  id: string;
  mode: BattleMode;
  category?: string;
  prompt: string;
  fighters: BattleFighter[];
  results: FighterResult[];
  winnerSlotId?: SlotId | 'tie' | 'both_bad';
  revealed: boolean;
  eloDeltas?: Record<string, number>;
  judgeVerdict?: JudgeVerdict;
  createdAt: number;
}

export interface EloEntry {
  modelId: string;
  rating: number;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  avgTtftMs: number | null;
  avgTokPerSec: number | null;
  lastDelta: number;
  updatedAt: number;
}

export interface SkillImpactEntry {
  skillId: string;
  matches: number;
  wins: number;
  winRate: number;
  avgEloDelta: number;
}

export interface DebatePreset {
  id: string;
  name: string;
  style: 'tech_debate' | 'code_roast' | 'architecture_council' | 'red_vs_blue' | 'ai_mafia';
  topic: string;
  rounds: number;
  roles: { label: string; stance: string }[];
}

export interface DebateTurn {
  id: string;
  round: number;
  fighterIndex: number;
  fighterName: string;
  model: string;
  roleLabel: string;
  content: string;
  status: 'streaming' | 'done' | 'error' | 'interjection';
  ttftMs: number | null;
  durationMs: number | null;
  createdAt: number;
}

export interface JudgeFighterScore {
  slotId: string;
  label: string;
  logic: number;
  evidence: number;
  persuasion: number;
  style: number;
  total: number;
  note: string;
}

export interface JudgeVerdict {
  judgeModel: string;
  winner: string;
  summary: string;
  scores: JudgeFighterScore[];
}

export type EvaluatorType = 'exact_match' | 'contains' | 'regex' | 'json_schema' | 'tool_assertion' | 'llm_judge';

export interface BenchmarkEvaluator {
  type: EvaluatorType;
  expected?: string;
  pattern?: string;
  requiredKeys?: string[];
  expectedTool?: string;
  rubric?: string;
}

export interface BenchmarkTask {
  id: string;
  title: string;
  category: 'coding' | 'tool_calling' | 'instruction' | 'reasoning' | 'long_context';
  prompt: string;
  evaluator: BenchmarkEvaluator;
}

export interface BenchmarkSuite {
  id: string;
  name: string;
  version: string;
  description: string;
  judgeModel: string;
  tasks: BenchmarkTask[];
}

export interface BenchmarkCellResult {
  taskId: string;
  candidateKey: string;
  model: string;
  skills: string[];
  status: 'idle' | 'running' | 'pass' | 'partial' | 'fail' | 'error';
  score: number; // 0..10
  pass: boolean;
  reason: string;
  output: string;
  ttftMs: number | null;
  durationMs: number | null;
  tokensPerSec: number | null;
  promptTokens?: number;
  completionTokens?: number;
  overriddenByHuman?: boolean;
}

export interface BenchmarkCandidateSummary {
  candidateKey: string;
  label: string;
  model: string;
  skills: string[];
  passRate: number;
  avgScore: number;
  avgTtftMs: number | null;
  avgTokPerSec: number | null;
  reliability: number;
  totalTokens: number;
}

export interface BenchmarkRunSnapshot {
  id: string;
  name: string;
  suiteId: string;
  suiteName: string;
  createdAt: number;
  candidates: BenchmarkCandidateSummary[];
  cells: BenchmarkCellResult[];
}
