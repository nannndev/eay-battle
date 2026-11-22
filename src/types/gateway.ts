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
  mode: GatewayMode;
  error?: string;
}

export interface GatewayProvider {
  id: string;
  name: string;
  status: 'connected' | 'degraded' | 'offline';
  modelCount: number;
  latencyMs?: number;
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
  onToken: (delta: string, reasoningDelta?: string) => void;
  onUsage?: (usage: StreamUsage) => void;
}
