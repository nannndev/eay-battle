import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Expand,
  FileText,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Scale,
  Send,
  SlidersHorizontal,
  StepForward,
} from 'lucide-react';
import type { DebateTurn } from '../../types/battle';
import type { CharacterHeadgear } from '../../types/character';
import { DEBATE_PRESETS } from '../../lib/gatewayClient';
import { formatMs } from '../../lib/battle/metrics';
import { getSlotThemeByIndex } from '../../lib/battle/slotPalette';
import { useAgents, useModels } from '../../hooks/gatewayQueries';
import { useDebateRunner, type DebateParticipant } from '../../hooks/useDebateRunner';
import { CustomSelect } from '../ui/CustomSelect';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';
import { getProviderFromModelId, ProviderIcon } from '../ui/ProviderIcon';
import { RoundRobotSvg } from '../stage/CharacterAvatar';
import { DebateTurnDetailModal } from './DebateRoomStage';

const TRANSCRIPT_BOT_PALETTE: {
  primary: string;
  accent: string;
  headgear: CharacterHeadgear;
}[] = [
  { primary: '#fb7185', accent: '#fde047', headgear: 'hood' },
  { primary: '#2dd4bf', accent: '#38bdf8', headgear: 'visor_helm' },
  { primary: '#fbbf24', accent: '#fb7185', headgear: 'fox_mask' },
  { primary: '#818cf8', accent: '#f472b6', headgear: 'goggles' },
];

export function DebateView() {
  const { data: models = [] } = useModels();
  const { data: agents = [] } = useAgents();

  const [presetId, setPresetId] = useState(DEBATE_PRESETS[0].id);
  const [topic, setTopic] = useState(DEBATE_PRESETS[0].topic);
  const [rounds, setRounds] = useState(DEBATE_PRESETS[0].rounds);
  const [webSearch, setWebSearch] = useState(false);
  const [interjection, setInterjection] = useState('');
  const [setupOpen, setSetupOpen] = useState(true);
  const [selectedTurnId, setSelectedTurnId] = useState<string | null>(null);
  const [roundFilter, setRoundFilter] = useState<number | 'all'>('all');
  const [copiedTranscript, setCopiedTranscript] = useState(false);

  const [participants, setParticipants] = useState<DebateParticipant[]>([
    {
      name: 'Bibo-Architect',
      model: 'anthropic/claude-sonnet-4',
      roleLabel: DEBATE_PRESETS[0].roles[0].label,
      stance: DEBATE_PRESETS[0].roles[0].stance,
    },
    {
      name: 'Mint-Hawk',
      model: 'google/gemini-2.5-pro',
      roleLabel: DEBATE_PRESETS[0].roles[1].label,
      stance: DEBATE_PRESETS[0].roles[1].stance,
    },
  ]);

  const {
    turns,
    isRunning,
    isJudging,
    verdict,
    nextStepIndex,
    playDebate,
    stepOnce,
    stop,
    reset,
    interject,
    runJudge,
  } = useDebateRunner();

  const totalSteps = participants.length * rounds;
  const isComplete = nextStepIndex >= totalSteps && totalSteps > 0;

  const selectedTurn = useMemo(
    () => (selectedTurnId ? (turns.find((t) => t.id === selectedTurnId) ?? null) : null),
    [selectedTurnId, turns]
  );

  const availableRounds = useMemo(() => Array.from(new Set(turns.map((t) => t.round))).sort((a, b) => a - b), [turns]);

  const filteredTurns = useMemo(
    () => (roundFilter === 'all' ? turns : turns.filter((t) => t.round === roundFilter)),
    [turns, roundFilter]
  );

  const modelOptions = useMemo(() => {
    const agentOpts = agents.map((a) => ({
      value: `agent/${a.name}`,
      label: `agent/${a.name}`,
      sublabel: 'Agents',
    }));
    const modelOpts = models.map((m) => ({
      value: m.id,
      label: m.id,
      sublabel: m.provider || m.name,
    }));
    return [...modelOpts, ...agentOpts];
  }, [models, agents]);

  useEffect(() => {
    // Wait for real models: agents often load first, and an agent makes a poor default debater.
    if (models.length === 0) return;
    const valid = new Set(modelOptions.map((option) => option.value));
    setParticipants((prev) =>
      prev.map((participant, index) =>
        valid.has(participant.model) ? participant : { ...participant, model: models[index % models.length].id }
      )
    );
  }, [modelOptions, models]);

  const presetOptions = useMemo(
    () =>
      DEBATE_PRESETS.map((p) => ({
        value: p.id,
        // "Code Roast: Async useEffect Pattern" -> "Code Roast"; the full subject lands in the topic box.
        label: p.name.split(':')[0],
        sublabel: `${p.roles.length} speakers · ${p.rounds}R`,
      })),
    []
  );

  const handlePresetChange = (id: string) => {
    const preset = DEBATE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    reset();
    setSelectedTurnId(null);
    setRoundFilter('all');
    setPresetId(id);
    setTopic(preset.topic);
    setRounds(preset.rounds);

    const fallbackModels = [
      models[0]?.id ?? 'anthropic/claude-sonnet-4',
      models[1]?.id ?? 'google/gemini-2.5-pro',
      models[2]?.id ?? 'openai/gpt-4.1',
    ];
    const botNames = ['Bibo-01', 'Mint-04', 'Mochi-7', 'Zuzu-9'];
    setParticipants(
      preset.roles.map((r, i) => ({
        name: agents[i]?.name ?? botNames[i % botNames.length],
        model: agents[i]?.model ?? fallbackModels[i % fallbackModels.length],
        roleLabel: r.label,
        stance: r.stance,
        skills: agents[i]?.skills,
      }))
    );
  };

  const handleUpdateParticipant = (idx: number, patch: Partial<DebateParticipant>) => {
    setParticipants((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const startDebate = () => {
    setSetupOpen(false);
    void playDebate(topic, participants, rounds, webSearch);
  };

  // Follow the debate as it grows, unless the reader scrolled up to reread.
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const lastTurn = turns[turns.length - 1];
  useEffect(() => {
    const end = transcriptEndRef.current;
    if (!end || !isRunning) return;
    const nearBottom = end.getBoundingClientRect().top - window.innerHeight < 240;
    if (nearBottom) end.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [turns.length, lastTurn?.content.length, isRunning]);

  const handleInterject = () => {
    if (!interjection.trim()) return;
    interject(interjection);
    setInterjection('');
  };

  const handleJudge = () => {
    const judgeModel = models.find((m) => m.id === 'auto/reasoning')?.id ?? models[0]?.id ?? 'auto/reasoning';
    void runJudge(topic, judgeModel);
  };

  const handleCopyTranscript = async () => {
    if (turns.length === 0) return;
    const text = [
      `# Debate transcript`,
      `Topic: ${topic}`,
      '',
      ...turns.map((t) => `## [Round ${t.round}] ${t.fighterName} (${t.roleLabel} · ${t.model})\n${t.content}`),
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTranscript(true);
      window.setTimeout(() => setCopiedTranscript(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleSelectTurn = (turn: DebateTurn) => {
    setSelectedTurnId(turn.id);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Debate</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{topic || 'Set a topic, then step through the turns.'}</p>
      </div>

      {/* 2. STUDIO SHOW CONTROL DOCK */}
      <div className="cozy-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {isRunning ? (
            <button
              type="button"
              onClick={stop}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors whitespace-nowrap"
            >
              <Pause size={13} />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isComplete || !topic.trim()}
              onClick={startDebate}
              className="cozy-cta inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] whitespace-nowrap disabled:opacity-50"
            >
              <Play size={13} />
              <span>{nextStepIndex > 0 ? 'Continue debate' : 'Start debate'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isRunning || isComplete || !topic.trim()}
            onClick={() => void stepOnce(topic, participants, rounds, webSearch)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-elevated)]/65 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <StepForward size={13} />
            <span>One turn</span>
          </button>

          <button
            type="button"
            disabled={isJudging || turns.length === 0}
            onClick={handleJudge}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--slot-d)]/50 bg-[var(--slot-d-soft)] text-[var(--text-primary)] transition-opacity hover:opacity-90 whitespace-nowrap disabled:opacity-40"
          >
            <Scale size={13} />
            <span>{isJudging ? 'Judging…' : 'AI Judge'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              reset();
              setSelectedTurnId(null);
              setRoundFilter('all');
            }}
            aria-label="Reset debate"
            title="Reset debate"
            className="p-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <RotateCcw size={13} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            Turn {Math.min(nextStepIndex, totalSteps)}/{totalSteps}
          </span>

          <button
            type="button"
            onClick={() => setSetupOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
              setupOpen
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal size={13} className="text-[var(--accent)]" />
            <span>Topic and speakers</span>
            {setupOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* Expandable Topic & Participants Studio Drawer */}
      {setupOpen && (
        <div className="cozy-card p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="debate-topic" className="text-xs font-semibold text-[var(--text-muted)]">
              What should they debate?
            </label>
            <textarea
              id="debate-topic"
              rows={3}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && topic.trim() && !isRunning && !isComplete)
                  startDebate();
              }}
              value={topic}
              placeholder="Type any topic or motion, e.g. Small startups should stay fully remote"
              disabled={isRunning}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-base leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-[var(--text-muted)]" title="Open topic: For vs Against on whatever you type. The others are ready-made scenarios that fill in the topic, roles and rounds.">
              Format
            </span>
            <CustomSelect
              ariaLabel="Choose debate preset"
              value={presetId}
              options={presetOptions}
              disabled={isRunning}
              onChange={handlePresetChange}
              className="w-64"
            />

            <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              {[2, 3, 4, 5].map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setRounds(r)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-lg transition-colors ${
                    rounds === r
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {r}R
                </button>
              ))}
            </div>

            <label
              className="flex items-center gap-2 text-xs text-[var(--text-muted)]"
              title="Off: speakers argue from model knowledge only, live streaming. On: every speaker may search the web, and each turn appears at once when done."
            >
              <input
                type="checkbox"
                checked={webSearch}
                disabled={isRunning}
                onChange={(e) => setWebSearch(e.target.checked)}
              />
              Web research
            </label>
          </div>

          <div
            className={`grid gap-3 ${
              participants.length === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-3'
            }`}
          >
            {participants.map((p, idx) => {
              const theme = getSlotThemeByIndex(idx);
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/65 overflow-hidden"
                >
                  <div className="h-1 w-full" style={{ backgroundColor: theme.color }} aria-hidden="true" />
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold" style={{ color: theme.color }}>
                        {p.roleLabel}
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">{p.name}</span>
                    </div>
                    <CustomSelect
                      ariaLabel={`Select model for ${p.roleLabel}`}
                      value={p.model}
                      options={modelOptions}
                      searchable
                      disabled={isRunning}
                      onChange={(val) => handleUpdateParticipant(idx, { model: val })}
                    />
                    {p.model.startsWith('agent/') && (
                      <p className="text-[11px] leading-snug text-amber-400">
                        Agents bring their own persona, skills and tools, which blur the debate. Pick a plain model for
                        a clean one.
                      </p>
                    )}
                    <textarea
                      aria-label={`Stance for ${p.roleLabel}`}
                      rows={2}
                      value={p.stance}
                      disabled={isRunning}
                      onChange={(e) => handleUpdateParticipant(idx, { stance: e.target.value })}
                      className="w-full resize-none rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs leading-snug text-[var(--text-muted)] hover:border-[var(--border-subtle)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. TRANSKRIP DEBAT (appears once debate begins) */}
      {turns.length > 0 && (
        <section className="cozy-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileText size={15} className="text-[var(--accent)]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Debate transcript ({turns.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {availableRounds.length > 0 && (
                <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setRoundFilter('all')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                      roundFilter === 'all'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    All
                  </button>
                  {availableRounds.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoundFilter(r)}
                      className={`px-2.5 py-1 text-[11px] font-mono font-semibold rounded-lg transition-colors ${
                        roundFilter === r
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      R{r}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleCopyTranscript()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                {copiedTranscript ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                <span>{copiedTranscript ? 'Copied' : 'Copy transcript'}</span>
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3">
            {filteredTurns.map((turn, i) => {
              const newRound = i === 0 || filteredTurns[i - 1].round !== turn.round;
              // Two speakers face each other; three or more read top to bottom.
              const side =
                turn.fighterIndex < 0
                  ? 'center'
                  : participants.length === 2 && turn.fighterIndex === 1
                    ? 'right'
                    : 'left';
              const theme =
                turn.status === 'interjection'
                  ? { color: 'var(--accent)', soft: 'var(--accent-soft)' }
                  : getSlotThemeByIndex(Math.max(0, turn.fighterIndex));
              const botVisual =
                turn.fighterIndex >= 0
                  ? TRANSCRIPT_BOT_PALETTE[turn.fighterIndex % TRANSCRIPT_BOT_PALETTE.length]
                  : { primary: '#f97316', accent: '#fde047', headgear: 'crown' as CharacterHeadgear };

              return (
                <div key={turn.id} className="space-y-3">
                  {newRound && (
                    <div className="flex items-center gap-3 pt-2 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                      Round {turn.round} of {rounds}
                      {turn.round === 1 ? ' · Opening' : turn.round === rounds ? ' · Closing' : ' · Rebuttal'}
                      <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                    </div>
                  )}
                  <article
                    className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 overflow-hidden ${
                      side === 'center'
                        ? 'mx-auto max-w-2xl'
                        : participants.length === 2
                          ? `md:max-w-[82%] ${side === 'right' ? 'md:ml-auto' : ''}`
                          : ''
                    }`}
                    style={{
                      borderColor:
                        turn.status === 'interjection'
                          ? 'var(--accent)'
                          : turn.status === 'streaming'
                            ? theme.color
                            : undefined,
                    }}
                  >
                    <div className="h-1 w-full" style={{ backgroundColor: theme.color }} aria-hidden="true" />
                    <div className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 shrink-0">
                            <RoundRobotSvg
                              primaryColor={botVisual.primary}
                              accentColor={botVisual.accent}
                              headgear={botVisual.headgear}
                              expression={turn.status === 'streaming' ? 'talking' : 'normal'}
                              label={turn.fighterName}
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            {turn.status !== 'interjection' && (
                              <ProviderIcon provider={getProviderFromModelId(turn.model)} size={13} />
                            )}
                            <span className="font-bold text-[var(--text-primary)]">{turn.fighterName}</span>
                            <span className="text-[var(--text-muted)]" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-semibold" style={{ color: theme.color }}>
                              {turn.roleLabel}
                            </span>
                            {turn.status === 'streaming' && (
                              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                                <span
                                  className="h-1.5 w-1.5 animate-pulse rounded-full"
                                  style={{ backgroundColor: theme.color }}
                                />
                                {/* A token arrived but no text yet: the model is reasoning first. */}
                                {turn.content ? 'speaking' : turn.ttftMs !== null ? 'thinking' : 'waiting'}
                              </span>
                            )}
                            {turn.status !== 'interjection' && (
                              <>
                                <span className="text-[var(--text-muted)]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-mono text-[var(--text-muted)] truncate">{turn.model}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono tabular-nums text-[var(--text-muted)]">
                            Round {turn.round}
                            {turn.ttftMs !== null && ` · TTFT ${formatMs(turn.ttftMs)}`}
                            {turn.durationMs !== null && ` · ${formatMs(turn.durationMs)}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSelectTurn(turn)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline"
                          >
                            <Expand size={11} />
                            <span>Detail</span>
                          </button>
                        </div>
                      </div>

                      {turn.status === 'streaming' && !turn.content ? (
                        <div className="space-y-2 py-1">
                          <div className="h-3 w-2/3 rounded-md eay-shimmer" />
                          <div className="h-3 w-5/6 rounded-md eay-shimmer" />
                        </div>
                      ) : (
                        <div className={turn.status === 'error' ? 'text-sm text-rose-400' : 'max-w-[72ch]'}>
                          <MarkdownRenderer content={turn.content} />
                        </div>
                      )}
                    </div>
                  </article>
                </div>
              );
            })}
            <div ref={transcriptEndRef} />
          </div>
        </section>
      )}

      {/* 3. MODERATOR INTERJECTION CONSOLE */}
      <div className="cozy-card sticky bottom-4 z-10 p-3 flex items-center gap-2 shadow-lg">
        <label htmlFor="debate-interject" className="sr-only">
          Moderator interjection
        </label>
        <input
          id="debate-interject"
          type="text"
          value={interjection}
          onChange={(e) => setInterjection(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleInterject();
          }}
          placeholder={
            turns.length
              ? 'Ask the speakers something; the next speaker answers it first…'
              : 'Optional: a moderator question before the first turn…'
          }
          className="flex-1 bg-transparent px-2.5 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <span
          title="Live microphone voice interjection coming soon"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] select-none whitespace-nowrap"
        >
          <Mic size={12} className="text-[var(--accent)]" />
          <span>Voice Mic</span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent)] font-bold">Soon</span>
        </span>
        <button
          type="button"
          disabled={!interjection.trim()}
          onClick={handleInterject}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors whitespace-nowrap disabled:opacity-40"
        >
          <Send size={12} />
          <span>Interject</span>
        </button>
      </div>

      {/* AI Judge Verdict */}
      {verdict && (
        <section className="cozy-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              AI Judge Scorecard · Winner: {verdict.winner}
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">{verdict.judgeModel}</span>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">{verdict.summary}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 pr-3 text-left font-medium">Participant</th>
                  <th className="py-2 px-3 text-right font-medium">Logic</th>
                  <th className="py-2 px-3 text-right font-medium">Evidence</th>
                  <th className="py-2 px-3 text-right font-medium">Persuasion</th>
                  <th className="py-2 px-3 text-right font-medium">Style</th>
                  <th className="py-2 px-3 text-right font-medium">Avg</th>
                  <th className="py-2 pl-3 text-left font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/60">
                {verdict.scores.map((s) => (
                  <tr key={s.slotId}>
                    <td className="py-2 pr-3 font-semibold text-[var(--text-primary)]">{s.label}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{s.logic}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{s.evidence}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{s.persuasion}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{s.style}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-[var(--slot-c)]">
                      {s.total}
                    </td>
                    <td className="py-2 pl-3 text-[var(--text-muted)]">{s.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selectedTurn && (
        <DebateTurnDetailModal
          turn={selectedTurn}
          turns={turns}
          onSelectTurn={handleSelectTurn}
          onClose={() => setSelectedTurnId(null)}
        />
      )}
    </div>
  );
}
