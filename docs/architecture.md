# Architecture, Stack & Coding Conventions

`eay-battle` is a static, local-first React SPA that delegates all LLM routing, provider auth, agent profiles, skills, and tool execution to **`eay-gateway`**.

---

## 1. Tech Stack

- **UI & Build**: React 19 · TypeScript (`strict: true`, `noUnusedLocals: true`) · Vite
- **Styling & Motion**: Tailwind CSS v4 (CSS theme tokens) · `motion/react` · `lucide-react`
- **Routing & Server State**: React Router (`HashRouter`) · TanStack Query
- **Testing & Verification**: Vitest · Testing Library (`jsdom`) · `tsc --noEmit`

> Aligning the stack with `eay-workspace` lets both apps share UI patterns, gateway client conventions, provider brand icons, and theme tokens effortlessly.

---

## 2. Folder Layout

```text
src/
├── main.tsx                        Providers: QueryClient → GatewayProvider → HashRouter → App
├── App.tsx                         App shell, top navigation, route switcher, global modals
├── hooks/
│   ├── useGatewayConnection.tsx    Gateway config, health heartbeat, refresh()
│   ├── gatewayQueries.ts           One TanStack Query hook per gateway resource (useModels, useAgents, useSkills, useProviders, useCombos)
│   ├── useBattleRunner.ts          Parallel SSE fan-out, per-fighter AbortController, live TTFT & tok/s
│   ├── useDebateRunner.ts          Multi-round turn orchestrator (Play/Pause/Step/Interject)
│   └── useBenchmarkRunner.ts       Batch suite runner + evaluator pipeline
├── components/
│   ├── layout/                     AppShell, TopNav, ConnectionBadge
│   ├── arena/                      FighterSlotCard, BlindRevealBar, LivePreviewFrame, SkillLoadoutPicker
│   ├── debate/                     DebateRingView, TranscriptFeed, JudgeVerdictCard
│   ├── benchmark/                  SuiteEditor, BenchmarkMatrix, CellInspectorModal, SnapshotDiffView
│   ├── leaderboard/                EloLeaderboardTable, MatchHistoryList, PromoteComboModal
│   └── ui/                         CustomSelect, ProviderIcon, Shimmer, MarkdownRenderer
├── lib/                            Framework-free pure TypeScript (100% unit-testable)
│   ├── gatewayClient.ts            Barrel re-exporting lib/gateway/* (ONLY import from here)
│   ├── gateway/                    ONLY code allowed to call fetch(): http.ts, chat.ts (SSE), models.ts, agents.ts, skills.ts, combos.ts
│   ├── battle/
│   │   ├── shuffle.ts              Fisher-Yates blind slot shuffling
│   │   ├── metrics.ts              TTFT, tokens/sec, cost calculation
│   │   ├── htmlExtractor.ts        Extract runnable HTML/SVG/CSS/JS bundles for Live Preview
│   │   └── judgePrompt.ts          Structured AI Judge prompt builder & JSON parser
│   ├── elo/
│   │   └── rating.ts               Adaptive K-factor ELO math & leaderboard aggregation
│   ├── benchmark/
│   │   ├── evaluators.ts           Deterministic (exact, regex, json_schema, tool_assertion) + LLM judge
│   │   └── exporters.ts            JSON, CSV & Markdown table exporters
│   ├── storage.ts                  Versioned localStorage helpers (`eay_battle_*_v1`)
│   └── *.test.ts                   Vitest unit tests colocated next to pure modules
├── test/
│   └── render.tsx                  Test wrapper (QueryClient + mocked gateway responses)
└── types/
    ├── gateway.ts                  Shared eay-gateway HTTP & SSE payload types
    └── battle.ts                   BattleFighter, FighterResult, BattleMatch, EloEntry, BenchmarkSuite
```

---

## 3. Routes (`HashRouter`)

| Route | View |
| :--- | :--- |
| `#/arena` | Blind 1v1 / 4-Way Arena & Vibe-Code Live Preview (default) |
| `#/debate` | Multi-Agent Debate & Roast Ring + AI Judge |
| `#/benchmark` | Benchmark Suite runner, Models × Tasks matrix & regression snapshots |
| `#/leaderboard` | Personal ELO Leaderboard, Skill Impact rankings & 1-click Promote to Combo |
| `#/history` | Saved battle replays & match logs |
| `#/settings` | Gateway URL, admin token / virtual key & theme preferences |

`HashRouter` is used so `dist/` deploys cleanly as a static bundle with zero server rewrite rules.

---

## 4. Data Flow & `eay-gateway` Endpoints

```text
                       ┌── useGateway() ── config, health, refresh()
gatewayClient.ts ◀─────┤
   (fetch / SSE)       └── gatewayQueries.ts ── useModels(), useAgents(), useSkills(), …
                                   ▲
                       components call hooks directly; no deep prop drilling
```

| Endpoint | Purpose |
| :--- | :--- |
| `GET /health` | Daemon connection status & version heartbeat |
| `GET /gateway/providers` | Connected providers & brand icon mapping |
| `GET /gateway/models` | Live enabled models for fighter pickers |
| `GET /gateway/agents` | Saved `agent/<name>` profiles for Debate & Team battles |
| `GET /gateway/skills` | Saved skills for per-fighter Skill Loadout (`x-eay-skills`) |
| `GET /gateway/combos` & `PUT /gateway/combos/:name` | Promote top ELO / benchmark winners into reusable gateway combos |
| `POST /v1/chat/completions` (`stream: true`) | Parallel fighter streams, debate turns, benchmark tasks & AI Judge |
| `GET /gateway/events` | Optional live tool/subagent telemetry when fighters use MCP or `eay_project` tools |

### Parallel Battle Execution Rules
1. **Independent Streams**: Every fighter slot owns its own `AbortController` and SSE parser. A timeout or 429 on Fighter A must never cancel or block Fighter B.
2. **Blind Mode Integrity**: Real model IDs and skill loadouts remain masked behind slot IDs (`A`, `B`, `C`, `D`) until the user votes or explicitly clicks **Reveal**.
3. **Live Metrics**: Capture `startedAt`, `firstTokenAt` (TTFT), `finishedAt` (duration & `tok/s`), and final SSE `usage` (`prompt_tokens`, `completion_tokens`).
4. **Sandboxed Preview**: Extracted HTML/JS artifacts render strictly inside `<iframe sandbox="allow-scripts" />` (never `allow-same-origin`) so generated code cannot read `localStorage` or gateway tokens.

---

## 5. Strict Coding Conventions

1. **Single Network Boundary**: All `fetch()` calls live strictly in `src/lib/gateway/*.ts` (using shared `gwFetch` from `http.ts`) and are imported only via `src/lib/gatewayClient.ts`. Never call `fetch()` inside a React component or hook directly.
2. **Pure Logic Separation**: Keep ELO math, blind shuffling, HTML extraction, metric math, and benchmark evaluators in framework-free `src/lib/*` modules with colocated `*.test.ts` unit tests. No React imports in `src/lib/`.
3. **Server State vs UI State**:
   - Gateway data (`models`, `agents`, `skills`, `providers`, `combos`) goes through TanStack Query hooks keyed by `['gw', baseUrl, adminToken, virtualKey, resource]` with `enabled: isConnected`.
   - Transient UI state (active prompt draft, open drawers, selected filters) stays local to the component.
4. **Component Modularity**: Keep components focused and under **~400 lines**. Split large views into feature subfolders (`components/arena/`, `components/benchmark/`, etc.).
5. **Theme Tokens Only**: Style exclusively with semantic CSS variables (`var(--bg-canvas)`, `var(--bg-surface)`, `var(--bg-elevated)`, `var(--border-subtle)`, `var(--text-primary)`, `var(--accent)`, `var(--radius-sm)`). Avoid hard-coded hex colors outside status indicators (`emerald`, `amber`, `red`, `sky`).
6. **TypeScript Discipline**: `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`. Avoid `any` — define explicit interfaces in `src/types/battle.ts` and `src/types/gateway.ts`.
7. **Motion & Accessibility**:
   - All `motion` transitions and CSS animations (including loading shimmers) must respect `prefers-reduced-motion`.
   - Every icon-only button must include an explicit `aria-label` and `title`.
   - Prefer accessible custom dropdowns (`CustomSelect`) over native `<select>` for consistent cross-OS styling.
8. **Versioned Persistence**: All `localStorage` keys must be namespaced and versioned (`eay_battle_config_v1`, `eay_battle_matches_v1`, `eay_battle_elo_v1`, `eay_battle_suites_v1`) with safe JSON parse fallbacks.

---

## 6. Core TypeScript Interfaces (`src/types/battle.ts`)

```ts
export interface BattleFighter {
  slotId: 'A' | 'B' | 'C' | 'D';
  model: string;              // e.g. "anthropic/claude-sonnet" or "agent/builder"
  temperature?: number;
  skills?: string[];          // injected via x-eay-skills
  systemPrompt?: string;
}

export interface FighterResult {
  slotId: BattleFighter['slotId'];
  status: 'idle' | 'streaming' | 'done' | 'error' | 'aborted';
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
  mode: 'blind' | 'debate' | 'vibe_code' | 'mafia' | 'benchmark';
  category?: string;
  prompt: string;
  fighters: BattleFighter[];
  results: FighterResult[];
  winnerSlotId?: BattleFighter['slotId'] | 'tie' | 'both_bad';
  revealed: boolean;
  createdAt: number;
}
```

---

## 7. Verification Checks

Every PR or feature commit must pass all three checks cleanly:

```sh
npm run lint    # tsc --noEmit (0 errors)
npm test        # vitest run (all pure & component tests pass)
npm run build   # vite build (clean production bundle)
```
