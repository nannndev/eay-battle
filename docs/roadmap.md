# Implementation Roadmap

## Phase 1 — Core Arena MVP
- [ ] Scaffold Vite + React + TypeScript + Tailwind v4 + Motion project (`eay-battle` on port `3001`).
- [ ] Connect to `eay-gateway` (`baseUrl`, optional `adminToken` / `virtualKey`, live `/health` indicator).
- [ ] Reuse provider brand icons & searchable model/agent combobox.
- [ ] **Blind 1v1 / 4-Way Streaming Arena**:
  - Parallel SSE runner with per-fighter `AbortController`.
  - Per-fighter **Skill Loadout picker** (`x-eay-skills` from `/gateway/skills`) for Skill Impact A/B battles.
  - Live speedometer (`TTFT`, `tok/s`, elapsed timer, token count).
  - Blind reveal animation + voting (`Winner`, `Tie`, `Both Bad`).
- [ ] **Vibe-Code Live Preview**: Auto-detect HTML/SVG blocks and render side-by-side sandboxed iframes.
- [ ] **Personal ELO Leaderboard** + Match History persisted in `localStorage`.

## Phase 2 — Multi-Agent Debate & AI Judge
- [ ] **Debate / Roast Ring**: Turn-based orchestrator with Play/Pause/Step and user interjection.
- [ ] **AI Judge Engine**: Structured rubric scoring (Logic, Evidence, Persuasion, Style) with visual radar/bar breakdown.
- [ ] Same-provider A/B testing presets (compare temperatures, system prompts, or `x-eay-skills`).
- [ ] **1-Click Promote to Gateway Combo**: Export top ELO models into `eay-gateway` combos.

## Phase 3 — Benchmark Suite, Mafia & Gateway Persistence
- [ ] **Benchmark & Evaluation Suite** ([docs/benchmarking.md](benchmarking.md)):
  - Custom & built-in prompt suites (Coding, Tool-Calling, Instruction/JSON, Reasoning, Long-Context).
  - Hybrid evaluators (deterministic JSON/regex/tool assertions + LLM-as-a-Judge).
  - Interactive **Models × Tasks** matrix heatmap, historical regression diffs, and CSV/JSON/Markdown export.
- [ ] **AI Mafia / Undercover** & **Red vs Blue** interactive multi-agent room.
- [x] Optional `eay-core` SQLite persistence (`/gateway/battles`, `/gateway/elo`, `/gateway/benchmarks`) so leaderboards and snapshots follow the daemon.
- [ ] Shareable battle replay cards (export match summary as PNG/Markdown).
