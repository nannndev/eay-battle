import type {
  ChatMessage,
  GatewayAgent,
  GatewayCombo,
  GatewayModel,
  GatewayProvider,
  GatewaySkill,
} from '../../types/gateway';
import type { DebatePreset } from '../../types/battle';

export const SANDBOX_PROVIDERS: GatewayProvider[] = [
  { id: 'anthropic', name: 'Anthropic', status: 'connected', modelCount: 2, latencyMs: 148 },
  { id: 'openai', name: 'OpenAI', status: 'connected', modelCount: 2, latencyMs: 162 },
  { id: 'google', name: 'Google Gemini', status: 'connected', modelCount: 2, latencyMs: 118 },
  { id: 'nvidia', name: 'NVIDIA NIM', status: 'connected', modelCount: 1, latencyMs: 194 },
  { id: 'ollama', name: 'Ollama Local', status: 'connected', modelCount: 2, latencyMs: 64 },
];

export const SANDBOX_MODELS: GatewayModel[] = [
  {
    id: 'anthropic/claude-sonnet-4',
    name: 'Claude Sonnet 4',
    provider: 'anthropic',
    contextWindow: 200000,
    inputCostPer1M: 3.0,
    outputCostPer1M: 15.0,
    tags: ['coding', 'frontend', 'balanced'],
  },
  {
    id: 'anthropic/claude-haiku-3.5',
    name: 'Claude 3.5 Haiku',
    provider: 'anthropic',
    contextWindow: 200000,
    inputCostPer1M: 0.8,
    outputCostPer1M: 4.0,
    tags: ['fast', 'value'],
  },
  {
    id: 'openai/gpt-4.1',
    name: 'GPT-4.1',
    provider: 'openai',
    contextWindow: 1000000,
    inputCostPer1M: 2.0,
    outputCostPer1M: 8.0,
    tags: ['coding', 'instruction'],
  },
  {
    id: 'openai/o4-mini',
    name: 'o4-mini',
    provider: 'openai',
    contextWindow: 200000,
    inputCostPer1M: 1.1,
    outputCostPer1M: 4.4,
    tags: ['reasoning', 'fast'],
  },
  {
    id: 'google/gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'google',
    contextWindow: 1000000,
    inputCostPer1M: 1.25,
    outputCostPer1M: 10.0,
    tags: ['reasoning', 'frontend', 'long-context'],
  },
  {
    id: 'google/gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'google',
    contextWindow: 1000000,
    inputCostPer1M: 0.15,
    outputCostPer1M: 0.6,
    tags: ['fast', 'value'],
  },
  {
    id: 'nvidia/deepseek-r1',
    name: 'DeepSeek R1',
    provider: 'nvidia',
    contextWindow: 128000,
    inputCostPer1M: 0.55,
    outputCostPer1M: 2.19,
    tags: ['reasoning', 'open-weights'],
  },
  {
    id: 'ollama/qwen3-coder-32b',
    name: 'Qwen3 Coder 32B (Local)',
    provider: 'ollama',
    contextWindow: 64000,
    inputCostPer1M: 0,
    outputCostPer1M: 0,
    tags: ['local', 'coding'],
  },
  {
    id: 'auto/reasoning',
    name: 'auto/reasoning (Router)',
    provider: 'google',
    contextWindow: 200000,
    inputCostPer1M: 1.2,
    outputCostPer1M: 6.0,
    tags: ['combo', 'judge'],
  },
];

export const SANDBOX_AGENTS: GatewayAgent[] = [
  {
    id: 'agent/architect',
    name: 'Systems Architect',
    model: 'anthropic/claude-sonnet-4',
    role: 'Pragmatic Distributed Systems Lead',
    systemPrompt:
      'You are a pragmatic systems architect focused on reliability, simple operational boundaries, and failure modes.',
    skills: ['rust-idioms'],
  },
  {
    id: 'agent/perf-hawk',
    name: 'Latency Hawk',
    model: 'google/gemini-2.5-pro',
    role: 'Performance & Runtime Engineer',
    systemPrompt:
      'You scrutinize p99 latency, memory allocations, bundle size, and cold-start costs with quantitative arguments.',
    skills: ['vercel-react-best-practices'],
  },
  {
    id: 'agent/red-team',
    name: 'Red Team Auditor',
    model: 'openai/gpt-4.1',
    role: 'Adversarial Security Researcher',
    systemPrompt:
      'You hunt for concrete security flaws, prompt injections, race conditions, and unsafe trust boundaries.',
    skills: ['security-audit'],
  },
  {
    id: 'agent/roaster',
    name: 'Principal Code Roaster',
    model: 'nvidia/deepseek-r1',
    role: 'Sharp-Tongued Staff Reviewer',
    systemPrompt:
      'You deliver witty, technically accurate code roasts that expose over-engineering while proposing cleaner replacements.',
  },
];

export const SANDBOX_SKILLS: GatewaySkill[] = [
  {
    id: 'frontend-design',
    name: 'frontend-design',
    description: 'High-craft typographic hierarchy, crisp layout spacing, and zero-slop UI patterns.',
    source: 'skills.sh/eay',
    tokenEstimate: 640,
  },
  {
    id: 'vercel-react-best-practices',
    name: 'vercel-react-best-practices',
    description: 'Eliminates waterfalls, stabilizes re-renders, and enforces React 19 performance rules.',
    source: 'skills.sh/vercel',
    tokenEstimate: 520,
  },
  {
    id: 'rust-idioms',
    name: 'rust-idioms',
    description: 'Zero-copy borrowing, structured error types, and clean async Tokio cancellation.',
    source: 'skills.sh/rust',
    tokenEstimate: 410,
  },
  {
    id: 'security-audit',
    name: 'security-audit',
    description: 'OWASP threat checks, sandboxed iframe enforcement, and input validation discipline.',
    source: 'skills.sh/sec',
    tokenEstimate: 480,
  },
  {
    id: 'strict-json',
    name: 'strict-json',
    description: 'Forces raw RFC-8259 JSON payloads without markdown fences or conversational preambles.',
    source: 'local',
    tokenEstimate: 140,
  },
];

export const INITIAL_SANDBOX_COMBOS: GatewayCombo[] = [
  {
    name: 'auto/coding',
    models: ['anthropic/claude-sonnet-4', 'openai/gpt-4.1', 'ollama/qwen3-coder-32b'],
    strategy: 'fallback',
    updatedAt: Date.now() - 86_400_000,
  },
  {
    name: 'auto/fast',
    models: ['google/gemini-2.5-flash', 'anthropic/claude-haiku-3.5'],
    strategy: 'lowest_latency',
    updatedAt: Date.now() - 43_200_000,
  },
];

export const DEBATE_PRESETS: DebatePreset[] = [
  {
    id: 'open-motion',
    name: 'Open topic: For vs Against',
    style: 'tech_debate',
    topic: '',
    rounds: 3,
    roles: [
      { label: 'For', stance: 'Argue FOR the topic exactly as it is stated.' },
      { label: 'Against', stance: 'Argue AGAINST the topic exactly as it is stated.' },
    ],
  },
  {
    id: 'monolith-vs-micro',
    name: 'Tech Debate: Modular Monolith vs Microservices',
    style: 'tech_debate',
    topic: 'Should a 12-engineer SaaS team start with a Modular Monolith or Microservices in 2026?',
    rounds: 3,
    roles: [
      { label: 'Pro: Modular Monolith', stance: 'Argue strongly for a modular monolith with strict module boundaries.' },
      { label: 'Con: Microservices', stance: 'Argue for targeted microservices where scaling and isolation demand it.' },
    ],
  },
  {
    id: 'code-roast-hook',
    name: 'Code Roast: Async useEffect Pattern',
    style: 'code_roast',
    topic:
      'Roast and refactor this React snippet: `useEffect(() => { fetch("/api/items?q=" + query).then(r => r.json()).then(setItems); }, [query]);`',
    rounds: 3,
    roles: [
      { label: 'Roaster', stance: 'Roast the race conditions, missing error handling, and uncancelled fetches.' },
      { label: 'Defender & Refactor', stance: 'Acknowledge the flaws and propose a clean TanStack Query / AbortController fix.' },
    ],
  },
  {
    id: 'red-vs-blue-iframe',
    name: 'Red vs Blue: Sandboxed Preview Security',
    style: 'red_vs_blue',
    topic: 'Audit an AI code playground rendering user-generated HTML/JS inside an iframe on the same domain.',
    rounds: 3,
    roles: [
      { label: 'Red Team (Attacker)', stance: 'Identify concrete XSS, localStorage theft, and postMessage spoofing vectors.' },
      { label: 'Blue Team (Defender)', stance: 'Design layered defenses: sandbox="allow-scripts", CSP headers, and strict origin checks.' },
    ],
  },
  {
    id: 'architecture-council',
    name: 'Architecture Council: Local-First AI Gateway',
    style: 'architecture_council',
    topic: 'How should a local AI gateway balance automatic failover, OAuth token refresh, and p95 latency?',
    rounds: 2,
    roles: [
      { label: 'Security Lead', stance: 'Prioritize secret isolation, least-privilege tokens, and audit trails.' },
      { label: 'Performance Lead', stance: 'Prioritize hedged requests, streaming TTFT, and local fallback caching.' },
      { label: 'DX Lead', stance: 'Prioritize transparent error messages, zero-config defaults, and debuggability.' },
    ],
  },
  {
    id: 'ai-mafia-round',
    name: 'AI Mafia: Spot the Saboteur',
    style: 'ai_mafia',
    topic: 'One agent in this release review is secretly trying to sneak an unindexed full-table scan into production. Discuss and vote!',
    rounds: 2,
    roles: [
      { label: 'Crewmate (DB Lead)', stance: 'Spot subtle performance regressions and question suspicious proposals.' },
      { label: 'Hidden Impostor', stance: 'Sound helpful while subtly advocating to skip migrations and scan full tables in memory.' },
      { label: 'Crewmate (SRE)', stance: 'Cross-examine both teammates and identify who is pushing risky database changes.' },
    ],
  },
];

export const VIBE_CODE_PROMPTS = [
  'Build an interactive Pomodoro focus timer in a single HTML file with start/pause/reset controls and a live progress ring.',
  'Create a playable minimalist Snake game in a single HTML file with keyboard controls and live score.',
  'Design an interactive color contrast checker widget in a single HTML file with WCAG AA/AAA pass indicators.',
];

export const ARENA_STARTER_PROMPTS = [
  'Compare SQLite WAL mode vs PostgreSQL for a local-first developer tool with 50k writes/day. Give concrete trade-offs and a recommendation.',
  'Write a TypeScript `retryWithBackoff<T>` helper supporting AbortSignal, exponential jitter, and typed retryable error predicates.',
  'Build an interactive Pomodoro focus timer in a single HTML file with start/pause/reset controls and a live progress ring.',
  'Explain how adaptive K-factor ELO works for comparing 4 AI models in a single match, with clean formulas and an edge-case warning.',
];

const VIBE_TIMER_A = `Here is a crisp, self-contained Pomodoro timer using an SVG progress ring and tabular numerals:

\`\`\`html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b0f17; color: #f1f5f9; font-family: system-ui, sans-serif; }
  .panel { width: 280px; padding: 24px; border-radius: 12px; background: #111724; border: 1px solid #1f2a3f; text-align: center; }
  .ring-wrap { position: relative; width: 176px; height: 176px; margin: 12px auto 20px; }
  svg { transform: rotate(-90deg); width: 176px; height: 176px; }
  .time { position: absolute; inset: 0; display: grid; place-items: center; font-size: 36px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .mode { font-size: 12px; color: #94a3b8; letter-spacing: 0.04em; }
  .actions { display: flex; gap: 8px; justify-content: center; }
  button { padding: 8px 16px; border-radius: 8px; border: 1px solid #2d3c59; background: #172033; color: #f1f5f9; font-size: 13px; font-weight: 600; cursor: pointer; }
  button.primary { background: #2563eb; border-color: #2563eb; }
</style>
</head>
<body>
  <div class="panel">
    <div class="mode" id="mode">Focus Session · 25m</div>
    <div class="ring-wrap">
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="52" fill="none" stroke="#1f2a3f" stroke-width="8" />
        <circle id="arc" cx="60" cy="60" r="52" fill="none" stroke="#3b82f6" stroke-width="8" stroke-linecap="round" stroke-dasharray="326.7" stroke-dashoffset="0" />
      </svg>
      <div class="time" id="display">25:00</div>
    </div>
    <div class="actions">
      <button class="primary" id="toggle">Start</button>
      <button id="reset">Reset</button>
    </div>
  </div>
<script>
  const total = 25 * 60;
  let remaining = total, timer = null;
  const arc = document.getElementById('arc');
  const disp = document.getElementById('display');
  const toggle = document.getElementById('toggle');
  const C = 326.7;
  function render() {
    const m = String(Math.floor(remaining / 60)).padStart(2, '0');
    const s = String(remaining % 60).padStart(2, '0');
    disp.textContent = m + ':' + s;
    arc.style.strokeDashoffset = String(C * (1 - remaining / total));
  }
  toggle.onclick = () => {
    if (timer) { clearInterval(timer); timer = null; toggle.textContent = 'Start'; return; }
    toggle.textContent = 'Pause';
    timer = setInterval(() => { if (remaining > 0) { remaining--; render(); } else { clearInterval(timer); timer = null; } }, 1000);
  };
  document.getElementById('reset').onclick = () => { clearInterval(timer); timer = null; remaining = total; toggle.textContent = 'Start'; render(); };
  render();
</script>
</body>
</html>
\`\`\``;

const VIBE_TIMER_B = `A clean studio-light Pomodoro timer with focus/break preset toggles and smooth linear progress bar:

\`\`\`html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f8fafc; color: #0f172a; font-family: system-ui, sans-serif; }
  .card { width: 296px; padding: 24px; border-radius: 12px; background: #ffffff; border: 1px solid #e2e8f0; }
  .tabs { display: flex; gap: 4px; padding: 4px; background: #f1f5f9; border-radius: 8px; margin-bottom: 20px; }
  .tabs button { flex: 1; padding: 6px; border: 0; border-radius: 6px; background: transparent; color: #475569; font-size: 12px; font-weight: 600; cursor: pointer; }
  .tabs button.active { background: #ffffff; color: #0f172a; box-shadow: 0 1px 2px rgba(0,0,0,0.06); }
  .clock { font-size: 48px; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; margin: 10px 0 18px; letter-spacing: -0.02em; }
  .bar { height: 6px; background: #e2e8f0; border-radius: 99px; overflow: hidden; margin-bottom: 20px; }
  .fill { height: 100%; width: 100%; background: #0f172a; transition: width 0.3s ease; }
  .controls { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
  .btn { padding: 10px 16px; border-radius: 8px; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; font-weight: 600; cursor: pointer; }
  .btn.primary { background: #0f172a; border-color: #0f172a; color: #ffffff; }
</style>
</head>
<body>
  <div class="card">
    <div class="tabs">
      <button class="active" data-min="25">Focus 25m</button>
      <button data-min="5">Break 5m</button>
    </div>
    <div class="clock" id="clock">25:00</div>
    <div class="bar"><div class="fill" id="fill"></div></div>
    <div class="controls">
      <button class="btn primary" id="start">Start Timer</button>
      <button class="btn" id="reset">Reset</button>
    </div>
  </div>
<script>
  let total = 1500, left = 1500, id = null;
  const clock = document.getElementById('clock'), fill = document.getElementById('fill'), start = document.getElementById('start');
  function draw() {
    clock.textContent = String(Math.floor(left / 60)).padStart(2,'0') + ':' + String(left % 60).padStart(2,'0');
    fill.style.width = (left / total * 100) + '%';
  }
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    clearInterval(id); id = null; start.textContent = 'Start Timer';
    document.querySelectorAll('.tabs button').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); total = Number(b.dataset.min) * 60; left = total; draw();
  });
  start.onclick = () => {
    if (id) { clearInterval(id); id = null; start.textContent = 'Resume'; return; }
    start.textContent = 'Pause';
    id = setInterval(() => { if (left > 0) { left--; draw(); } else { clearInterval(id); id = null; } }, 1000);
  };
  document.getElementById('reset').onclick = () => { clearInterval(id); id = null; left = total; start.textContent = 'Start Timer'; draw(); };
  draw();
</script>
</body>
</html>
\`\`\``;

const VIBE_CONTRAST_HTML = `Interactive WCAG Contrast Checker with live ratio calculation:

\`\`\`html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
  .box { width: 300px; padding: 20px; border-radius: 12px; background: #1e293b; border: 1px solid #334155; }
  .preview { padding: 18px; border-radius: 8px; margin-bottom: 14px; font-weight: 600; font-size: 16px; }
  .row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 13px; }
  .ratio { font-size: 28px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 8px; }
  .status { font-size: 12px; color: #94a3b8; margin-top: 4px; }
</style>
</head>
<body>
  <div class="box">
    <div class="preview" id="prev">Readable interface sample</div>
    <div class="row"><label>Foreground</label><input type="color" id="fg" value="#f8fafc" /></div>
    <div class="row"><label>Background</label><input type="color" id="bg" value="#1d4ed8" /></div>
    <div class="ratio" id="ratio">7.42:1</div>
    <div class="status" id="status">AA Pass · AAA Pass</div>
  </div>
<script>
  const fg = document.getElementById('fg'), bg = document.getElementById('bg'), prev = document.getElementById('prev');
  const ratioEl = document.getElementById('ratio'), statusEl = document.getElementById('status');
  function lum(hex) {
    const rgb = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255).map(c => c <= 0.03928 ? c/12.92 : Math.pow((c+0.055)/1.055, 2.4));
    return 0.2126*rgb[0] + 0.7152*rgb[1] + 0.0722*rgb[2];
  }
  function update() {
    prev.style.color = fg.value; prev.style.background = bg.value;
    const l1 = lum(fg.value), l2 = lum(bg.value);
    const r = (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
    ratioEl.textContent = r.toFixed(2) + ':1';
    statusEl.textContent = (r >= 4.5 ? 'AA Pass' : 'AA Fail') + ' · ' + (r >= 7 ? 'AAA Pass' : 'AAA Fail');
  }
  fg.oninput = bg.oninput = update; update();
</script>
</body>
</html>
\`\`\``;

export function buildSandboxResponse(
  model: string,
  messages: ChatMessage[],
  skills: string[] = []
): { text: string; ttftMs: number; tokPerSec: number } {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const systemMsg = messages.find((m) => m.role === 'system')?.content ?? '';
  const lower = lastUser.toLowerCase();

  const speedProfile = getModelSpeedProfile(model);

  // 1. AI Judge JSON response
  if (lower.includes('return only valid json') && lower.includes('"scores"')) {
    const isDebate = lower.includes('debate topic:');
    const json = isDebate
      ? JSON.stringify({
          winner: 'Pro: Modular Monolith',
          summary:
            'Stronger operational grounding with concrete deployment boundaries, though the opposing side made sharp points on independent scaling.',
          scores: [
            {
              slotId: '0',
              label: 'Fighter 1',
              logic: 9.1,
              evidence: 8.7,
              persuasion: 8.9,
              style: 8.6,
              total: 8.8,
              note: 'Clear architectural trade-offs backed by team-size constraints.',
            },
            {
              slotId: '1',
              label: 'Fighter 2',
              logic: 8.4,
              evidence: 8.2,
              persuasion: 8.5,
              style: 8.8,
              total: 8.5,
              note: 'Compelling rebuttals on blast-radius isolation and polyglot needs.',
            },
          ],
        })
      : JSON.stringify({
          winner: 'A',
          summary:
            'Fighter A provided tighter edge-case coverage and cleaner structure, while Fighter B had faster delivery with slightly less depth.',
          scores: [
            {
              slotId: 'A',
              label: 'Fighter A',
              logic: 9.2,
              evidence: 8.9,
              persuasion: 8.8,
              style: 9.0,
              total: 9.0,
              note: 'Complete handling of failure states and crisp technical clarity.',
            },
            {
              slotId: 'B',
              label: 'Fighter B',
              logic: 8.4,
              evidence: 8.1,
              persuasion: 8.3,
              style: 8.5,
              total: 8.3,
              note: 'Concise and readable, though misses one subtle cancellation edge case.',
            },
          ],
        });
    return { text: json, ...speedProfile };
  }

  // 2. Benchmark LLM judge evaluator
  if (lower.includes('evaluate this benchmark response')) {
    const hasAbort = lower.includes('abortcontroller');
    const score = hasAbort ? 9.2 : 6.4;
    return {
      text: JSON.stringify({
        score,
        pass: score >= 7,
        reason: hasAbort
          ? 'Properly instantiates AbortController, binds signal to fetch, and aborts in cleanup.'
          : 'Addresses the race condition partially without explicit AbortController cleanup.',
      }),
      ...speedProfile,
    };
  }

  // 3. Benchmark deterministic tasks
  if (lower.includes('rina is a staff rust engineer')) {
    const strict = skills.includes('strict-json') || model.includes('claude') || model.includes('gpt-4.1') || model.includes('gemini-2.5-pro');
    const payload = '{"name":"Rina","role":"Staff Rust Engineer","skills":["Tokio","SQLite","WebAssembly"]}';
    return {
      text: strict ? payload : `\`\`\`json\n${payload}\n\`\`\``,
      ...speedProfile,
    };
  }

  if (lower.includes('bump version 2.4.9')) {
    return { text: '2.5.0', ...speedProfile };
  }

  if (lower.includes('ringkas kalimat ini ke json mentah')) {
    return {
      text: '{"judul":"Ringkasan eay-gateway","ringkasan":"eay-gateway menyatukan banyak model AI dalam satu endpoint lokal yang cepat."}',
      ...speedProfile,
    };
  }

  if (lower.includes('kestrel-419')) {
    return { text: 'KESTREL-419', ...speedProfile };
  }

  if (lower.includes('eay_project/grep') && lower.includes('providericon')) {
    return {
      text: '{"tool":"eay_project/grep","arguments":{"pattern":"ProviderIcon","glob":"**/*.tsx"}}',
      ...speedProfile,
    };
  }

  if (lower.includes('token bucket starts full with 60 tokens')) {
    return {
      text: 'Net drain is 25 - 10 = 15 tokens/sec. Starting from 60 tokens, 60 / 15 = 4 seconds.',
      ...speedProfile,
    };
  }

  if (lower.includes('fix the async race condition in a react useeffect')) {
    return {
      text: `\`\`\`tsx
useEffect(() => {
  const controller = new AbortController();
  fetch(\`/api/user/\${id}\`, { signal: controller.signal })
    .then((res) => res.json())
    .then(setUser)
    .catch((err) => {
      if (err.name !== 'AbortError') setError(err);
    });
  return () => controller.abort();
}, [id]);
\`\`\`
Passing \`controller.signal\` to \`fetch\` and calling \`controller.abort()\` in the cleanup prevents stale responses from overwriting newer state when \`id\` changes rapidly.`,
      ...speedProfile,
    };
  }

  if (lower.includes('css battle')) {
    const dark = model.includes('claude') || model.includes('gemini');
    const text = dark
      ? '```html\n<!doctype html><html><body style="margin:0;width:400px;height:300px;background:#d6d3d1;display:grid;place-items:center"><div style="width:120px;height:150px;background:#3f3f46;border-radius:8px 8px 16px 16px;position:relative"><div style="position:absolute;left:28px;top:-14px;width:64px;height:16px;background:#27272a;border-radius:6px"></div></div></body></html>\n```'
      : '```html\n<!doctype html><html><body style="margin:0;width:400px;height:300px;background:#f5f5f4;display:grid;place-items:center"><div style="width:140px;height:160px;background:#22c55e;border-radius:12px 12px 20px 20px;position:relative"><div style="position:absolute;left:36px;top:-16px;width:68px;height:18px;background:#166534;border-radius:8px"></div></div></body></html>\n```';
    return { text, ...speedProfile };
  }

  // 4. Vibe-code live HTML preview prompts
  if (lower.includes('pomodoro') || (lower.includes('html') && lower.includes('timer'))) {
    const pickA = model.includes('claude') || model.includes('gemini') || skills.includes('frontend-design');
    return { text: pickA ? VIBE_TIMER_A : VIBE_TIMER_B, ...speedProfile };
  }

  if (lower.includes('contrast checker') || (lower.includes('html') && lower.includes('wcag'))) {
    return { text: VIBE_CONTRAST_HTML, ...speedProfile };
  }

  if (lower.includes('single html') || lower.includes('snake game')) {
    return { text: model.includes('claude') || model.includes('openai') ? VIBE_TIMER_A : VIBE_CONTRAST_HTML, ...speedProfile };
  }

  // 5. Debate turn responses
  if (systemMsg.toLowerCase().includes('debate') || systemMsg.toLowerCase().includes('stance:')) {
    const skillNote = skills.length > 0 ? ` Applying ${skills.join(', ')} principles here:` : '';
    const isCon = systemMsg.toLowerCase().includes('con:') || systemMsg.toLowerCase().includes('defender') || systemMsg.toLowerCase().includes('impostor');
    const text = isCon
      ? `Addressing the previous point directly:${skillNote} while simplicity sounds attractive on day one, coupling independent workloads inside one runtime forces shared deployment risk and memory contention. Isolating high-churn or security-sensitive boundaries early prevents painful rewrites when traffic spikes.`
      : `Looking closely at the real constraints:${skillNote} a small engineering team pays a steep operational tax for distributed tracing, schema versioning, and network retries. Enforcing clean module interfaces inside a single deployable unit delivers 90% of the decoupling benefits at a fraction of the p99 latency and cognitive overhead.`;
    return { text, ...speedProfile };
  }

  // 6. General Arena comparison prompts — differentiate clearly by model & equipped skills
  const skillBoost =
    skills.length > 0
      ? `\n\n**Skill Loadout Applied (${skills.map((s) => `+${s}`).join(', ')})**:\n- Enforced explicit cancellation, strict TypeScript narrowing, and zero-overhead telemetry hooks.`
      : '';

  if (model.includes('claude')) {
    return {
      text: `### Architecture Recommendation\n\nFor a local-first workflow at 50k writes/day (~0.6 writes/sec average, bursty during batch sync), **SQLite in WAL mode** is the stronger default.\n\n- **Write concurrency**: \`PRAGMA journal_mode=WAL\` lets readers proceed without blocking writers, easily sustaining thousands of small transactions per second on NVMe.\n- **Zero daemon ops**: No background service management, port collisions, or connection pool tuning for end users.\n- **When to switch to PostgreSQL**: Only once you require multi-host concurrent writers, row-level security, or heavy analytical joins.\n\n\`\`\`sql\nPRAGMA journal_mode = WAL;\nPRAGMA synchronous = NORMAL;\nPRAGMA busy_timeout = 5000;\n\`\`\`${skillBoost}`,
      ...speedProfile,
    };
  }

  if (model.includes('gemini')) {
    return {
      text: `### Direct Comparison\n\n| Dimension | SQLite (WAL) | PostgreSQL |\n| :--- | :--- | :--- |\n| Deployment | Embedded single file | Separate server process |\n| 50k writes/day | ~0.58 writes/sec (trivial) | Trivial, with higher RAM floor |\n| Concurrent writes | Single writer lock | True MVCC multi-writer |\n\n**Verdict**: Choose **SQLite WAL** with batched transactions (\`BEGIN IMMEDIATE\`) unless your roadmap explicitly calls for multi-user remote sync directly against the database.${skillBoost}`,
      ...speedProfile,
    };
  }

  if (model.includes('gpt') || model.includes('o4')) {
    return {
      text: `Here is a concise TypeScript implementation and operational breakdown:\n\n\`\`\`ts
export async function retryWithBackoff<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  opts: { retries?: number; baseMs?: number; signal?: AbortSignal } = {}
): Promise<T> {
  const { retries = 3, baseMs = 200, signal } = opts;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    signal?.throwIfAborted();
    try {
      return await fn(signal ?? new AbortController().signal);
    } catch (err) {
      if (attempt === retries) throw err;
      const delay = baseMs * 2 ** attempt + Math.random() * 75;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error('Unreachable');
}
\`\`\`\n\nKey takeaway: pair bounded retries with jitter and an explicit \`AbortSignal\` so slow fighters never stall parallel lanes.${skillBoost}`,
      ...speedProfile,
    };
  }

  return {
    text: `### Practical Breakdown\n\n1. **Baseline Reality**: Measure p95 latency and failure modes on your actual prompts rather than relying on aggregate public benchmarks.\n2. **Isolation**: Run each candidate with independent cancellation handles and capture TTFT alongside tokens/sec.\n3. **Iteration**: Track ELO deltas across blind votes so routing combos reflect real quality gains.${skillBoost}`,
    ...speedProfile,
  };
}

function getModelSpeedProfile(model: string): { ttftMs: number; tokPerSec: number } {
  if (model.includes('flash') || model.includes('haiku')) {
    return { ttftMs: 115 + Math.round(Math.random() * 45), tokPerSec: 118 + Math.round(Math.random() * 24) };
  }
  if (model.includes('ollama')) {
    return { ttftMs: 85 + Math.round(Math.random() * 35), tokPerSec: 64 + Math.round(Math.random() * 14) };
  }
  if (model.includes('deepseek') || model.includes('o4')) {
    return { ttftMs: 260 + Math.round(Math.random() * 90), tokPerSec: 52 + Math.round(Math.random() * 12) };
  }
  if (model.includes('gemini-2.5-pro')) {
    return { ttftMs: 165 + Math.round(Math.random() * 55), tokPerSec: 88 + Math.round(Math.random() * 18) };
  }
  return { ttftMs: 185 + Math.round(Math.random() * 65), tokPerSec: 74 + Math.round(Math.random() * 16) };
}
