export type GatewayMode = 'sandbox' | 'live';

export interface GatewayConfig {
  mode: GatewayMode;
  baseUrl: string;
  adminToken: string;
  virtualKey: string;
  theme: 'dark' | 'light';
}

export interface GatewayHealth {
  ok: boolean;
  version: string;
  uptimeSec?: number;
  latencyMs?: number;
  mode: GatewayMode;
  error?: string;
}

export interface GatewayProvider {
  id: string;
  name: string;
  status: 'connected' | 'degraded' | 'offline';
  modelCount: number;
  latencyMs?: number;
  keyHint?: string;
  /** Signed in through an OAuth account (`/gateway/accounts`), not an API key. */
  oauth?: boolean;
}

export interface GatewayModel {
  id: string;
  name: string;
  provider: string;
  contextWindow?: number;
  inputCostPer1M?: number;
  outputCostPer1M?: number;
  tags?: string[];
}

export interface GatewayAgent {
  id: string;
  name: string;
  model: string;
  role: string;
  systemPrompt: string;
  skills?: string[];
}

export interface GatewaySkill {
  id: string;
  name: string;
  description: string;
  source?: string;
  tokenEstimate: number;
}

export interface GatewayCombo {
  name: string;
  models: string[];
  strategy: 'fallback' | 'round_robin' | 'lowest_latency';
  updatedAt: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface StreamUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface StreamChatOptions {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  skills?: string[];
  signal?: AbortSignal;
  source?: 'battle' | 'benchmark' | 'debate';
  /** Let the gateway offer web search. Replies then arrive in one piece (tool loop, no live stream). */
  webSearch?: boolean;
  onToken: (delta: string, reasoningDelta?: string) => void;
  onUsage?: (usage: StreamUsage) => void;
}
