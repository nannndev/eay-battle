# eay-battle

**Local Multi-Model & Multi-Agent AI Battle Arena** powered by [`eay-gateway`](https://github.com/nannndev/eay-gateway).

Pit AI models across different providers, compare variants from the same provider, run automated multi-agent debates & roast rings, render side-by-side live vibe-code previews, and build your own **Personal ELO Leaderboard** — all locally against your own `eay-gateway` daemon.

---

## Why `eay-battle`?

Public LLM leaderboards measure generic benchmarks, not *your* prompts, *your* stack, or *your* coding style. Because `eay-gateway` already unifies all your connected providers, OAuth subscriptions, API keys, custom agents (`agent/<name>`), skills (`x-eay-skills`), and telemetry (latency, tokens, cost), `eay-battle` turns your local gateway into an interactive proving ground.

## Arena Modes

| Mode | What It Does | Best For |
| :--- | :--- | :--- |
| **1. Blind 1v1 / 4-Way Arena** | Fire one prompt simultaneously to 2–4 fighters with identities hidden (`Fighter A` vs `Fighter B`). Vote to reveal models and update your local ELO rating. | Unbiased model & provider comparison |
| **2. Multi-Agent Debate & Roast Ring** | Turn-based ring (3–5 rounds) where saved `agent/<name>` profiles argue, rebut, or roast a topic/codebase, scored by an AI Judge + your vote. | Exploring trade-offs, stress-testing ideas, pure fun |
| **3. Vibe-Code Live Preview Battle** | Pit 2–4 models on UI, animation, or mini-game prompts and render their HTML/CSS/JS outputs side-by-side in live sandboxed iframes. | Comparing frontend taste, speed & visual polish |
| **4. Red vs Blue & AI Mafia** | Team-based battles using `eay-gateway` rosters: *Red Team* hunts bugs while *Blue Team* patches, or *AI Mafia* where 5 models try to spot the hidden impostor. | Security audits, multi-agent orchestration demos |
| **5. Speedrun & Cost Gauntlet** | Run a custom prompt suite across all connected providers and generate a scorecard of TTFT, tokens/sec, pass rate, and cost efficiency. | Picking the best models for `eay-gateway` combos |

See [docs/arena-modes.md](docs/arena-modes.md) for detailed mechanics and scoring rules.

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────┐
│                       eay-battle UI                      │
│  Blind Arena · Debate Ring · Live Preview · Leaderboard  │
└───────────────────────────┬──────────────────────────────┘
                            │ HTTP + Parallel SSE Streams
                            ▼
┌──────────────────────────────────────────────────────────┐
│                       eay-gateway                        │
│  /v1/chat/completions · /gateway/models · /gateway/agents│
│  /gateway/providers   · /gateway/combos · /gateway/events│
└───────────────────────────┬──────────────────────────────┘
                            │ Unified Routing & Failover
          ┌─────────────────┼─────────────────┐
          ▼                 ▼                 ▼
    Anthropic / OpenAI   Gemini / NVIDIA   Ollama / Local
```

- **Zero provider SDK lock-in**: Every fighter is just a `model` ID (`claude-sonnet`, `gpt-4o`, `gemini-2.5-pro`, `agent/builder`, `auto/coding`, etc.) routed through `eay-gateway`.
- **Real-time telemetry**: Tracks **TTFT (Time-to-First-Token)**, **tokens/sec**, total duration, and token usage per fighter while streaming.
- **1-Click Promote Winner**: Turn your top-ranked ELO fighters directly into an `eay-gateway` routing combo.

See [docs/architecture.md](docs/architecture.md) for the full technical design.

---

## Prerequisites

- A running local `eay-core` daemon (default `http://127.0.0.1:20129`) with at least 2 connected models or agents.
- Node.js 20+ (for the React + Vite frontend).

```bash
# Local browser origins, including http://127.0.0.1:5174, are already allowed.
eay-gateway --port 20129
npm run dev   # http://127.0.0.1:5174
```

Live rounds call `/v1/chat/completions` with `x-eay-source: battle` and `x-eay-no-failover: true`, then store the vote in `/gateway/battles` and `/gateway/elo`.

---

## Documentation

- [Architecture & Gateway Integration](docs/architecture.md)
- [Arena Modes & Scoring Spec](docs/arena-modes.md)
- [Benchmarking & Evaluation Suite](docs/benchmarking.md)
- [Implementation Roadmap](docs/roadmap.md)

## Part of the `eay` Ecosystem

- **`eay-gateway`** — High-performance Rust multi-provider AI gateway, router, MCP host, and agent runtime.
- **`eay-workspace`** — Agentic IDE & chat workspace with Canvas, project file tools, skills marketplace, and live Agent Tree.
- **`eay-battle`** — Interactive multi-model & multi-agent battle arena and personal ELO benchmark suite.
