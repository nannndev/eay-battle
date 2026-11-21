# Architecture & Gateway Integration

`eay-battle` is designed as a lightweight, fast client application (React + TypeScript + Tailwind + Motion) that delegates all model routing, provider auth, agent profiles, and tool execution to **`eay-gateway`**.

---

## 1. Core Principles

1. **Gateway-First**: `eay-battle` never stores provider API keys or talks to LLM vendors directly. Every fighter request goes through `eay-gateway`'s OpenAI-compatible `/v1/chat/completions` endpoint.
2. **Any Fighter is Valid**: A fighter slot can be:
   - A specific provider model (`nvidia/llama-3.3-70b`, `anthropic/claude-3-7-sonnet`, `openai/gpt-4o`, `ollama/qwen2.5-coder`)
   - A same-provider variant with different parameters (`temperature: 0.1` vs `temperature: 0.9`, or different `x-eay-skills`)
   - A saved `eay-gateway` agent profile (`agent/builder`, `agent/reviewer`, `agent/researcher`)
   - A gateway routing combo (`auto`, `auto/coding`, `auto/reasoning`)
3. **Parallel Streaming with Independent Abort**: Each fighter runs its own `AbortController` and SSE reader so a slow or failing provider never blocks the rest of the arena.

---

## 2. `eay-gateway` Endpoints Used

| Endpoint | Purpose in `eay-battle` |
| :--- | :--- |
| `GET /health` | Daemon connection status & version check |
| `GET /gateway/providers` | Discover connected providers & brand metadata |
| `GET /gateway/models` | Populate fighter pickers with live enabled models |
| `GET /gateway/agents` | Load saved `agent/<name>` profiles for Debate & Team modes |
| `GET /gateway/skills` | Attach optional skill modifiers (`x-eay-skills`) per fighter |
| `GET /gateway/combos` & `PUT /gateway/combos/:name` | Promote top-performing ELO fighters into reusable gateway combos |
| `POST /v1/chat/completions` (`stream: true`) | Parallel fighter execution, multi-round debate turns, and AI Judge scoring |
| `GET /gateway/events` | Optional live tool/subagent telemetry when fighters use MCP or project tools |

---

## 3. Parallel Battle Runner

When a match starts:

1. **Slot Shuffling (Blind Mode)**: Fighter configs are mapped to anonymous slot IDs (`A`, `B`, `C`, `D`) via Fisher-Yates shuffle. Real model IDs stay hidden in state until the user votes or clicks **Reveal**.
2. **Concurrent SSE Fan-Out**: All fighters fire `POST /v1/chat/completions` simultaneously.
3. **Live Metrics Capture**:
   - `startedAt`: Request dispatch timestamp
   - `firstTokenAt`: Timestamp of first non-empty content/reasoning delta → computes **TTFT (ms)**
   - `finishedAt`: Stream completion timestamp → computes **total duration** and **tokens/sec**
   - `usage`: Parsed from final SSE chunk (`prompt_tokens`, `completion_tokens`)
4. **Artifact Auto-Detection**: If a fighter's response contains fenced `html`, `svg`, or standalone UI code, `eay-battle` enables a 1-click **Live Preview** toggle rendered inside a sandboxed `<iframe>` (`sandbox="allow-scripts"`).

---

## 4. Personal ELO Rating Engine

`eay-battle` maintains a local ELO leaderboard (persisted in `localStorage` for MVP, with optional SQLite sync to `eay-gateway` later):

- Initial rating: **`1200`** per fighter (`model` or `agent/<name>`).
- Standard K-factor: **`K = 32`** (adaptive `K = 40` for `< 10` matches, `K = 24` for `>= 30` matches).
- Supported outcomes:
  - **Fighter A Wins**: `S_A = 1.0`, `S_B = 0.0`
  - **Fighter B Wins**: `S_A = 0.0`, `S_B = 1.0`
  - **Tie**: `S_A = 0.5`, `S_B = 0.5`
  - **Both Bad**: No ELO gain (recorded as double loss in win-rate stats)
- Category tags (e.g. `coding`, `ui`, `reasoning`, `indonesian`, `creative`) allow filtering the leaderboard by domain.

---

## 5. Planned Data Models

```ts
export interface BattleFighter {
  slotId: string;           // "A" | "B" | "C" | "D"
  model: string;            // e.g. "anthropic/claude-sonnet" or "agent/builder"
  temperature?: number;
  skills?: string[];
  systemPrompt?: string;
}

export interface FighterResult {
  slotId: string;
  content: string;
  reasoning?: string;
  ttftMs: number | null;
  durationMs: number | null;
  tokensPerSec: number | null;
  promptTokens?: number;
  completionTokens?: number;
  error?: string;
}

export interface BattleMatch {
  id: string;
  mode: 'blind' | 'debate' | 'vibe_code' | 'mafia' | 'gauntlet';
  category?: string;
  prompt: string;
  fighters: BattleFighter[];
  results: FighterResult[];
  winnerSlotId?: string | 'tie' | 'both_bad';
  judgeVerdict?: JudgeVerdict;
  createdAt: number;
}
```
