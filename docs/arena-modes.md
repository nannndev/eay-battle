# Arena Modes & Scoring Specification

`eay-battle` supports five distinct battle modes, ranging from serious model evaluation to chaotic multi-agent entertainment.

---

## 1. Blind Arena (1v1 / 4-Way Showdown)

Compare models objectively without brand bias.

- **Setup**:
  - Choose **2, 3, or 4** fighters (or click **Random Matchup** to auto-pick from connected `eay-gateway` models).
  - Toggle **Blind Mode** (default ON) to mask fighter names as `Fighter A`, `Fighter B`, etc.
  - **Skill Loadout & Skill Impact A/B Testing**: Equip any saved `eay-gateway` skill (`x-eay-skills`, including skills imported from `skills.sh`) per fighter!
    - Example 1 (*Skill Impact Test*): Pit the **exact same model** against itself — `Fighter A: claude-sonnet (No Skills)` vs `Fighter B: claude-sonnet + +frontend-design + +vercel-react-best-practices` — to verify if a `SKILL.md` genuinely improves output quality and is worth the extra prompt tokens.
    - Example 2 (*Skill vs Skill*): Compare two competing community skills from `skills.sh` on the same model and prompt.
- **Execution**:
  - All fighters stream simultaneously in a responsive side-by-side grid.
  - Live telemetry bar per card: **TTFT**, **tok/s**, **elapsed time**, and **token count**.
- **Resolution**:
  - Cast your vote (**A Wins**, **B Wins**, **Tie**, **Both Bad**), or summon an **AI Judge** to score and break ties.
  - Dramatic card-flip reveal shows the real provider brand icons, model IDs, and ELO delta (`+16` / `-16`).

---

## 2. Multi-Agent Debate & Roast Ring

Turn-based arena where 2–4 agents argue, critique, or roast each other across multiple rounds.

- **Presets**:
  - **Tech Debate**: Pro vs Con (e.g., *Monolith vs Microservices*, *Rust vs Go*, *Tailwind vs Vanilla CSS*).
  - **Code Roast**: Paste a snippet or pick a file — agents take turns roasting and defending it.
  - **Architecture Council**: 3 specialists (*Security*, *Performance*, *DX*) debate the best solution before converging.
- **Turn Loop**:
  - Configurable rounds (`2` to `6`, default `3`: *Opening → Rebuttal → Closing*).
  - Each turn injects the full transcript so far as conversation context, instructing the active fighter to directly address previous arguments.
  - Supports **Play / Pause / Step** controls and **Interject** (user can throw a curveball mid-debate!).
- **Judging**:
  - Optional **AI Judge** (any chosen model, e.g., `auto/reasoning`) outputs a structured JSON scorecard across 4 axes (1–10): **Logic**, **Evidence**, **Persuasion**, and **Style**, plus a concise verdict.

---

## 3. Vibe-Code Live Preview Battle

Visual showdown for frontend, UI, SVG, and mini-game prompts.

- **Setup**:
  - Pick 2–4 models + a visual prompt (e.g., *"Build a neon synthwave Pomodoro timer in a single HTML file"* or *"Create a playable Snake game"*).
- **Execution**:
  - Streams code side-by-side, then automatically extracts the HTML/CSS/JS bundle and mounts each fighter's output into an isolated sandboxed `<iframe>`.
  - Toggle seamlessly between **Live Preview**, **Code**, and **Split View** on every fighter card.
- **Metrics**:
  - Visual polish (user vote) + generation speed (**tok/s**) + code compactness (lines/tokens).

---

## 4. Red vs Blue & AI Mafia (Social / Team Arena)

Multi-agent games & adversarial workflows powered by `eay-gateway` rosters.

- **Red Team vs Blue Team**:
  - *Red Agent* audits a prompt/codebase to find edge cases, prompt-injection flaws, or security holes.
  - *Blue Agent* proposes hardened patches and defends against Red's follow-up attack.
- **AI Mafia / Undercover (Entertainment Mode)**:
  - 4–6 models from different providers enter one room.
  - 1 fighter is secretly assigned the **Impostor** role via system prompt; others are **Crewmates** given a shared secret word or goal.
  - Rounds alternate between **Discussion** (public transcript) and **Voting** (structured elimination vote) until the Impostor is caught or survives!

---

## 5. Speedrun & Cost Gauntlet (Auto-Benchmark)

Batch-test your connected `eay-gateway` providers on a repeatable prompt deck.

- **Prompt Decks**:
  - Built-in decks (*Coding*, *Reasoning*, *JSON Strictness*, *Bahasa Indonesia*, *Creative*) + custom user decks.
- **Output Scorecard**:
  - Ranked table of every tested model with **Avg TTFT**, **Avg tok/s**, **Total Latency**, **Error Rate**, and **AI Judge Quality Score**.
  - **1-Click Promote**: Save the top 3 models directly as a fallback combo in `eay-gateway` (`PUT /gateway/combos/battle-top`).
