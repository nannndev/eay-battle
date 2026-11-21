# Benchmarking & Evaluation Suite

Beyond interactive head-to-head arenas, `eay-battle` acts as a **local, reproducible LLM & provider benchmark runner** powered by `eay-gateway`. Instead of trusting generic public leaderboards, you can benchmark your actual connected providers, OAuth subscriptions, local Ollama models, and custom `agent/<name>` profiles on the exact tasks you care about.

---

## 1. Benchmark Suite Format

A benchmark suite is a portable JSON/YAML pack of tasks that can be created in the UI, imported, or shared.

```json
{
  "id": "fullstack-dev-v1",
  "name": "Full-Stack Developer Eval",
  "version": "1.0",
  "judgeModel": "auto/reasoning",
  "tasks": [
    {
      "id": "strict-json-extract",
      "category": "instruction",
      "prompt": "Extract {name, role, skills[]} as valid JSON only. No markdown fences.",
      "evaluator": { "type": "json_schema", "requiredKeys": ["name", "role", "skills"] }
    },
    {
      "id": "ts-bugfix",
      "category": "coding",
      "prompt": "Fix the race condition in this React useEffect hook and explain in 2 lines.",
      "evaluator": { "type": "llm_judge", "rubric": "Correctness, cleanup function, conciseness" }
    },
    {
      "id": "tool-call-strict",
      "category": "tool_calling",
      "prompt": "Find all .tsx files mentioning ProviderIcon.",
      "tools": ["eay_project/find_files", "eay_project/grep"],
      "evaluator": { "type": "tool_assertion", "expectedTool": "grep" }
    }
  ]
}
```

### Built-In Starter Suites

| Suite | Focus | Evaluation Method |
| :--- | :--- | :--- |
| **Coding & Refactor** | Bug fixes, TypeScript/Rust snippets, algorithm edge cases | Regex/AST assertions + LLM Judge |
| **Tool-Calling Accuracy** | Function-calling schema adherence & zero hallucinated args | Tool-call JSON schema validator |
| **Instruction & Format** | Strict JSON, word limits, `SKILL.md` compliance, Bahasa Indonesia | Exact match, JSON parser, regex |
| **Reasoning & Logic** | Multi-step deduction, math traps, architecture trade-offs | Exact answer check + LLM Judge |
| **Long-Context Needle** | Retrieving buried facts across 16K–64K token contexts | Substring/exact match |

---

## 2. Evaluators (Hybrid Objective + AI Judge)

Every task supports one or more evaluators:

1. **Deterministic Assertions** (instant, 0 extra tokens):
   - `exact_match` / `contains` / `regex`
   - `valid_json` + required keys check
   - `tool_assertion` (verifies the model emitted the expected tool call & valid argument types)
2. **LLM-as-a-Judge** (for open-ended quality):
   - Sends the task prompt, candidate answer, and rubric to a designated `judgeModel` (e.g., `auto/reasoning`).
   - Returns structured JSON: `{ "score": 0..10, "pass": boolean, "reason": "..." }`.
3. **Human Override**:
   - Click any cell in the Benchmark Matrix to inspect the full output and override a pass/fail verdict manually.

---

## 3. Skill Loadout Benchmarking (Skill Impact Eval)

Because `eay-gateway` injects reusable prompt rules via `x-eay-skills` (including community skills from `skills.sh`), any benchmark run can attach a **Skill Set** per candidate slot:

- **Baseline vs Skilled Run**: Run the same model twice in one benchmark matrix — `model (baseline)` vs `model + [+skill-a, +skill-b]` — and measure the exact delta:
  - **Accuracy Lift (`+Δ%` pass rate)**
  - **Quality Lift (`+Δ` rubric score)**
  - **Token Overhead (`+N` input tokens / prompt)**
- **Skill Leaderboard**: Identify which `SKILL.md` packs actually boost real-world pass rates and which ones just burn context tokens.

---

## 4. Metrics & Scorecard

For every `(model, suite)` run, `eay-battle` computes:

| Metric | Description |
| :--- | :--- |
| **Pass Rate (%)** | Percentage of tasks passed across the suite |
| **Avg Quality Score** | Mean 0–10 rubric score across all tasks |
| **Avg TTFT (ms)** | Mean Time-to-First-Token (responsiveness) |
| **Avg Throughput (`tok/s`)** | Mean generation speed |
| **Reliability (%)** | Completion rate without 429s, timeouts, or gateway errors |
| **Cost Efficiency** | Estimated cost per 100 passed tasks (`$/pass`) |

---

## 5. Matrix View, Snapshots & Gateway Sync

- **Models × Tasks Matrix**: Color-coded heatmap (green = pass, amber = partial, red = fail/error). Clicking any cell opens the side-by-side response & judge reasoning inspector.
- **Historical Snapshots & Regression Diffs**: Save named benchmark runs (e.g., `2026-11-baseline`) and diff them when new models launch or when you tweak agent prompts/skills.
- **Export**: Download full benchmark results as **JSON**, **CSV**, or a **Markdown Summary Table** (ready to paste into GitHub READMEs or PRs).
- **1-Click Apply to `eay-gateway`**:
  - Promote the top-ranked models into a gateway combo (`PUT /gateway/combos/bench-coding`, `bench-fast`, `bench-value`).
  - Reorder `provider_priority` in `/gateway/settings` based on live reliability & speed.
