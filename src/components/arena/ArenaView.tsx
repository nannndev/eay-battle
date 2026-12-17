import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Pencil, Play, Scale, Shuffle, Square } from 'lucide-react';
import type { BattleFighter, SlotId } from '../../types/battle';
import type { FighterCharacter } from '../../types/character';
import { ARENA_STARTER_PROMPTS, VIBE_CODE_PROMPTS } from '../../lib/gatewayClient';
import { SLOT_IDS } from '../../lib/battle/shuffle';
import { getSlotTheme } from '../../lib/battle/slotPalette';
import { readBattleDeepLink } from '../../lib/battle/deepLink';
import { outcomeForErrors } from '../../lib/battle/errorOutcome';
import { extractRunnableHtml } from '../../lib/battle/htmlExtractor';
import { ARENA_SCORE_RULES } from '../../lib/battle/judgePrompt';
import { CSS_BATTLE_TARGETS, partialCssBattleHtml } from '../../lib/battle/cssBattle';
import {
  DEFAULT_CHARACTERS,
  loadCustomCharacters,
  saveCustomCharacters,
} from '../../lib/characters/characterCatalog';
import { useAgents, useModels, useSkills } from '../../hooks/gatewayQueries';
import { useBattleRunner } from '../../hooks/useBattleRunner';
import { useGateway } from '../../hooks/useGatewayConnection';
import { CustomSelect } from '../ui/CustomSelect';
import { CharacterAvatar } from '../stage/CharacterAvatar';
import { CharacterForgeModal } from '../stage/CharacterForgeModal';
import { BattleStagePanel } from '../stage/BattleStagePanel';
import type { ArenaBattleEventEnvelope, StageFighterState } from '../stage/WhipArenaCanvas';
import { FighterSlotCard } from './FighterSlotCard';
import { PreviewCompare } from './PreviewCompare';
import { CssBattleBoard } from './CssBattleBoard';
import { SkillLoadoutPicker } from './SkillLoadoutPicker';

export function ArenaView() {
  const { config, isConnected, voteAndRecordMatch, persistenceError } = useGateway();
  const { data: models = [] } = useModels();
  const { data: agents = [] } = useAgents();
  const { data: skills = [] } = useSkills();
  const deepLink = useMemo(() => readBattleDeepLink(window.location.search), []);

  const [arenaMode, setArenaMode] = useState<'blind' | 'vibe_code' | 'css_battle'>(
    deepLink.mode === 'vibe_code' ? 'vibe_code' : deepLink.mode === 'css_battle' ? 'css_battle' : 'blind'
  );
  const [fighterCount, setFighterCount] = useState<2 | 3 | 4>(2);
  const [blindMode, setBlindMode] = useState(true);
  const [prompt, setPrompt] = useState(
    deepLink.prompt ||
      (deepLink.mode === 'vibe_code'
        ? VIBE_CODE_PROMPTS[0]
        : deepLink.mode === 'css_battle'
          ? CSS_BATTLE_TARGETS[0]
          : ARENA_STARTER_PROMPTS[0])
  );
  const [fighters, setFighters] = useState<BattleFighter[]>([
    {
      slotId: 'A',
      model: deepLink.agent || deepLink.model || 'anthropic/claude-sonnet-4',
      temperature: deepLink.temperature ?? 0.7,
      skills: deepLink.skills ?? [],
      systemPrompt: deepLink.system,
    },
    { slotId: 'B', model: 'google/gemini-2.5-pro', temperature: 0.7, skills: [] },
    { slotId: 'C', model: 'openai/gpt-4.1', temperature: 0.7, skills: [] },
    { slotId: 'D', model: 'ollama/qwen3-coder-32b', temperature: 0.7, skills: [] },
  ]);
  const [customCharacters, setCustomCharacters] = useState<FighterCharacter[]>(() => loadCustomCharacters());
  const [slotCharacters, setSlotCharacters] = useState<Record<SlotId, FighterCharacter>>({
    A: DEFAULT_CHARACTERS[0],
    B: DEFAULT_CHARACTERS[1],
    C: DEFAULT_CHARACTERS[2],
    D: DEFAULT_CHARACTERS[3],
  });
  const [forgeSlot, setForgeSlot] = useState<SlotId | null>(null);
  const autoResolvedMatchId = useRef<string | null>(null);
  const [arenaOpen, setArenaOpen] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [battleEvent, setBattleEvent] = useState<ArenaBattleEventEnvelope | null>(null);
  const [stageHits, setStageHits] = useState<Record<string, number>>({});
  const roster = useMemo(() => [...customCharacters, ...DEFAULT_CHARACTERS], [customCharacters]);

  useEffect(() => {
    if (models.length < 2) return;
    setFighters((prev) => {
      const validIds = new Set(models.map((m) => m.id));
      for (const agent of agents) validIds.add(`agent/${agent.name}`);
      return prev.map((fighter, idx) => {
        if (validIds.has(fighter.model)) return fighter;
        if (idx === 0 && deepLink.model && validIds.has(deepLink.model)) {
          return { ...fighter, model: deepLink.model };
        }
        return { ...fighter, model: models[idx % models.length].id };
      });
    });
  }, [agents, deepLink.model, models]);

  const {
    activeMatch,
    isStreaming,
    isAllFinished,
    isJudging,
    startBattle,
    abortFighter,
    stopAll,
    revealMatch,
    markMatchVoted,
    runAiJudge,
  } = useBattleRunner(models);

  const modelOptions = useMemo(() => {
    const agentOpts = agents
      .filter((agent) => agent.name)
      .map((agent) => ({
        value: `agent/${agent.name}`,
        label: `agent/${agent.name}`,
        sublabel: 'Agents',
      }));
    const modelOpts = models.map((m) => ({
      value: m.id,
      label: m.id,
      sublabel: m.provider || m.name,
    }));
    return [...agentOpts, ...modelOpts];
  }, [agents, models]);

  const activeSlots = fighters.slice(0, fighterCount);
  const starters =
    arenaMode === 'vibe_code'
      ? VIBE_CODE_PROMPTS
      : arenaMode === 'css_battle'
        ? CSS_BATTLE_TARGETS
        : ARENA_STARTER_PROMPTS;

  const handleUpdateFighter = (index: number, patch: Partial<BattleFighter>) => {
    setFighters((prev) => prev.map((fighter, i) => (i === index ? { ...fighter, ...patch } : fighter)));
  };

  const handleRandomMatchup = () => {
    if (models.length < 2) return;
    const pool = [...models].sort(() => Math.random() - 0.5);
    setFighters((prev) =>
      prev.map((fighter, i) => ({
        ...fighter,
        model: pool[i % pool.length].id,
        skills: [],
      }))
    );
  };

  const handleSkillImpactPreset = () => {
    const baseModel = fighters[0]?.model || models[0]?.id || 'auto';
    const topSkills = skills.slice(0, 2).map((skill) => skill.id);
    setFighterCount(2);
    setBlindMode(true);
    setFighters((prev) =>
      prev.map((fighter, i) => {
        if (i === 0) return { ...fighter, model: baseModel, skills: [] };
        if (i === 1) return { ...fighter, model: baseModel, skills: topSkills };
        return fighter;
      })
    );
  };

  const handleRun = () => {
    if (!prompt.trim() || isStreaming) return;
    void startBattle({
      prompt: prompt.trim(),
      fighters: activeSlots,
      blindMode,
      mode: arenaMode,
    });
  };

  const handleVote = (winnerSlotId: SlotId | 'tie' | 'both_bad') => {
    if (!activeMatch || activeMatch.winnerSlotId) return;
    const { deltas } = voteAndRecordMatch(activeMatch, winnerSlotId);
    markMatchVoted(winnerSlotId, deltas);
  };

  useEffect(() => {
    if (!activeMatch || activeMatch.winnerSlotId || isStreaming) return;
    const outcome = outcomeForErrors(activeMatch.results);
    if (!outcome || autoResolvedMatchId.current === activeMatch.id) return;
    autoResolvedMatchId.current = activeMatch.id;
    const { deltas } = voteAndRecordMatch(activeMatch, outcome);
    markMatchVoted(outcome, deltas);
  }, [activeMatch, isStreaming, markMatchVoted, voteAndRecordMatch]);

  const handleJudge = () => {
    const judgeModel = models.find((m) => m.id === 'auto')?.id ?? models[0]?.id ?? 'auto';
    void runAiJudge(judgeModel);
  };

  useEffect(() => {
    if (!activeMatch) {
      setBattleEvent({ id: Date.now(), event: { type: 'reset' } });
      setStageHits({});
      return;
    }
    setStageHits({});
    setBattleEvent({ id: Date.now(), event: { type: 'battle_start' } });
  }, [activeMatch?.id]);

  useEffect(() => {
    if (!activeMatch?.winnerSlotId) return;
    setBattleEvent({
      id: Date.now(),
      event: { type: 'victory', winnerSlotId: activeMatch.winnerSlotId },
    });
  }, [activeMatch?.winnerSlotId]);

  const stageFighters: StageFighterState[] = (activeMatch?.fighters ?? activeSlots).map((fighter) => {
    const result = activeMatch?.results.find((item) => item.slotId === fighter.slotId);
    const winner = activeMatch?.winnerSlotId;
    const defeated =
      winner === 'both_bad' ||
      (Boolean(winner) && winner !== 'tie' && winner !== fighter.slotId) ||
      result?.status === 'error' ||
      result?.status === 'aborted';
    return {
      slotId: fighter.slotId,
      character: slotCharacters[fighter.slotId],
      label: slotCharacters[fighter.slotId].name,
      hp: Math.max(0, 100 - (stageHits[fighter.slotId] ?? 0) * 12),
      energy: 100,
      tokens: result?.content.length ?? 0,
      isAttacking: result?.status === 'streaming',
      isWinner: winner === fighter.slotId,
      isDefeated: Boolean(defeated),
    };
  });

  const stageStatus = !activeMatch
    ? 'Stickmen wait here. They start trading whips when a round is running.'
    : isStreaming
      ? 'Writing. Token bursts make the stickmen whip.'
      : activeMatch.winnerSlotId
        ? 'Round settled.'
        : 'Replies are in. Vote to settle the duel.';

  const comparePanes = (activeMatch?.results ?? []).flatMap((result) => {
    if (result.status !== 'done') return [];
    const preview = extractRunnableHtml(result.content);
    const character = slotCharacters[result.slotId];
    if (!preview || !character) return [];
    return [{ id: result.slotId, name: character.name, color: character.primaryColor, html: preview.html }];
  });

  const handleSaveAndEquipCharacter = (slotId: SlotId, character: FighterCharacter, isNew: boolean) => {
    if (isNew) {
      setCustomCharacters((prev) => {
        const next = [character, ...prev.filter((item) => item.id !== character.id)];
        saveCustomCharacters(next);
        return next;
      });
    }
    setSlotCharacters((prev) => ({ ...prev, [slotId]: character }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Arena</h1>
          <p className="mt-1 max-w-xl text-sm text-[var(--text-muted)]">
            One prompt, several models, identities hidden until you vote.
            {config.mode === 'live'
              ? isConnected
                ? ' Results and ELO are stored in eay-core.'
                : ' eay-core is offline, so this round stays on this device.'
              : ' Sandbox mode simulates replies locally.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-[var(--border-subtle)] p-0.5">
            {(['blind', 'vibe_code', 'css_battle'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setArenaMode(mode);
                  const known = [...ARENA_STARTER_PROMPTS, ...VIBE_CODE_PROMPTS, ...CSS_BATTLE_TARGETS];
                  const next =
                    mode === 'vibe_code'
                      ? VIBE_CODE_PROMPTS
                      : mode === 'css_battle'
                        ? CSS_BATTLE_TARGETS
                        : ARENA_STARTER_PROMPTS;
                  if (!prompt.trim() || (known as readonly string[]).includes(prompt)) setPrompt(next[0]);
                }}
                className={`rounded-md px-2.5 py-1 text-xs ${
                  arenaMode === mode
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {mode === 'blind' ? 'Blind' : mode === 'vibe_code' ? 'Preview' : 'CSS'}
              </button>
            ))}
          </div>
          <div className="flex items-center rounded-lg border border-[var(--border-subtle)] p-0.5">
            {([2, 3, 4] as const).map((count) => (
              <button
                key={count}
                type="button"
                disabled={isStreaming}
                onClick={() => setFighterCount(count)}
                className={`rounded-md px-2.5 py-1 text-xs tabular-nums ${
                  fighterCount === count
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {count}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setBlindMode((value) => !value)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
          >
            {blindMode ? <EyeOff size={13} /> : <Eye size={13} />}
            {blindMode ? 'Blind' : 'Open'}
          </button>
        </div>
      </div>

      {persistenceError && (
        <p className="text-xs text-amber-300">{persistenceError}</p>
      )}

      <section className="cozy-card p-4">
        <div
          className={`grid items-start gap-4 ${
            fighterCount === 2
              ? 'md:grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)]'
              : fighterCount === 3
                ? 'md:grid-cols-3'
                : 'md:grid-cols-2 xl:grid-cols-4'
          }`}
        >
          {activeSlots.map((fighter, idx) => {
            const slotId = SLOT_IDS[idx];
            const character = slotCharacters[slotId];
            const masked = Boolean(blindMode && activeMatch && !activeMatch.revealed);
            const plate = (
              <div key={slotId} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setForgeSlot(slotId)}
                  className="flex w-full min-w-0 items-center gap-2.5 border-t-2 pt-2 text-left"
                  style={{ borderColor: character.primaryColor }}
                  aria-label={`Change character for slot ${slotId}`}
                >
                  <CharacterAvatar character={character} size="sm" className="!h-9 !w-9 !rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium" style={{ color: character.primaryColor }}>
                      {character.name}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--text-muted)]">
                      Slot {slotId} · {character.title}
                    </span>
                  </span>
                  <Pencil size={12} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                </button>
                <div className="mt-3 flex items-start gap-2">
                  <CustomSelect
                    ariaLabel={`Model for slot ${slotId}`}
                    value={masked ? '' : fighter.model}
                    options={masked ? [{ value: '', label: 'Hidden until you vote' }] : modelOptions}
                    searchable={!masked}
                    disabled={isStreaming || masked}
                    onChange={(value) => handleUpdateFighter(idx, { model: value })}
                    className="min-w-0 flex-1"
                  />
                  <SkillLoadoutPicker
                    selectedSkills={fighter.skills ?? []}
                    availableSkills={skills}
                    disabled={isStreaming}
                    onChange={(nextSkills) => handleUpdateFighter(idx, { skills: nextSkills })}
                  />
                </div>
              </div>
            );
            if (fighterCount === 2 && idx === 0) {
              return (
                <div key={`${slotId}-pair`} className="contents">
                  {plate}
                  <div key="versus" className="hidden self-center text-center md:block" aria-hidden="true">
                    <span className="text-[11px] font-semibold tracking-[0.14em] text-[var(--text-muted)]">VS</span>
                  </div>
                </div>
              );
            }
            return plate;
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <button
            type="button"
            disabled={isStreaming}
            onClick={handleRandomMatchup}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <Shuffle size={12} />
            Shuffle models
          </button>
          <button
            type="button"
            disabled={isStreaming}
            onClick={handleSkillImpactPreset}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Same model, skills on vs off
          </button>
        </div>

        <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
          <label htmlFor="arena-prompt" className="sr-only">
            Prompt
          </label>
          <textarea
            id="arena-prompt"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleRun();
              }
            }}
            placeholder={
              arenaMode === 'css_battle'
                ? 'Name the target, such as a trash bin. The round draws it in pure CSS at 400×300.'
                : 'Write the prompt. Cmd/Ctrl + Enter starts the round.'
            }
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1">
              {starters.slice(0, 3).map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="max-w-full truncate text-left text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  title={sample}
                >
                  {sample.slice(0, 42)}…
                </button>
              ))}
            </div>
            {isStreaming ? (
              <button
                type="button"
                onClick={stopAll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white"
              >
                <Square size={12} />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRun}
                disabled={!prompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-[var(--accent-foreground)] disabled:opacity-40"
              >
                <Play size={12} />
                Run
              </button>
            )}
          </div>
        </div>
      </section>

      <BattleStagePanel
        fighters={stageFighters}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((value) => !value)}
        theme={config.theme}
        battleEvent={battleEvent}
        isBattleStreaming={isStreaming}
        statusLabel={stageStatus}
        collapsed={!arenaOpen}
        onToggleCollapsed={() => setArenaOpen((open) => !open)}
        onHitTarget={(_attacker, victim) => {
          setStageHits((prev) => ({ ...prev, [victim]: (prev[victim] ?? 0) + 1 }));
        }}
      />

      {activeMatch && (
        <div className="space-y-4">
          {activeMatch.mode === 'css_battle' ? (
            <CssBattleBoard
              frames={activeMatch.fighters.map((fighter) => {
                const result = activeMatch.results.find((item) => item.slotId === fighter.slotId);
                const preview = result && result.status === 'done' ? extractRunnableHtml(result.content) : null;
                const character = slotCharacters[fighter.slotId];
                return {
                  id: fighter.slotId,
                  name: character.name,
                  color: character.primaryColor,
                  html: preview?.html ?? null,
                  live: result?.status === 'streaming' ? partialCssBattleHtml(result.content) : null,
                };
              })}
            />
          ) : (
            comparePanes.length >= 2 && <PreviewCompare panes={comparePanes} />
          )}
          <div
            className={`grid gap-3 ${
              activeMatch.fighters.length === 2 ? 'lg:grid-cols-2' : activeMatch.fighters.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
            }`}
          >
            {activeMatch.fighters.map((fighter) => {
              const result = activeMatch.results.find((r) => r.slotId === fighter.slotId);
              if (!result) return null;
              return (
                <FighterSlotCard
                  key={fighter.slotId}
                  fighter={fighter}
                  character={slotCharacters[fighter.slotId]}
                  result={result}
                  revealed={activeMatch.revealed}
                  isWinner={activeMatch.winnerSlotId === fighter.slotId}
                  eloDelta={activeMatch.eloDeltas?.[fighter.slotId]}
                  defaultPreviewMode={activeMatch.mode === 'vibe_code' || activeMatch.mode === 'css_battle'}
                  canvas={activeMatch.mode === 'css_battle'}
                  tall={!arenaOpen}
                  onAbort={() => abortFighter(fighter.slotId)}
                />
              );
            })}
          </div>

          {isAllFinished && (
            <div className="cozy-card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="text-sm text-[var(--text-secondary)]">
                  {activeMatch.winnerSlotId
                    ? activeMatch.winnerSlotId === 'tie'
                      ? 'Tie. Identities are open and the ranking is updated.'
                      : activeMatch.winnerSlotId === 'both_bad'
                        ? activeMatch.results.every((result) => result.status === 'error')
                          ? 'Every reply failed. Ranking is updated.'
                          : 'Marked as both weak. Ranking is updated.'
                        : activeMatch.results.every(
                              (result) =>
                                result.slotId === activeMatch.winnerSlotId || result.status === 'error'
                            )
                          ? `${slotCharacters[activeMatch.winnerSlotId].name} wins because the other reply failed.`
                          : `${slotCharacters[activeMatch.winnerSlotId].name} wins.`
                    : 'Vote to reveal the models and update the ranking.'}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {ARENA_SCORE_RULES.map((rule) => `${rule.label} ${Math.round(rule.weight * 100)}`).join(' · ')}. A failed reply cannot win.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!activeMatch.winnerSlotId &&
                  activeMatch.fighters
                    .filter(
                      (fighter) =>
                        activeMatch.results.find((result) => result.slotId === fighter.slotId)?.status !== 'error'
                    )
                    .map((fighter) => {
                      const theme = getSlotTheme(fighter.slotId);
                      return (
                        <button
                          key={fighter.slotId}
                          type="button"
                          onClick={() => handleVote(fighter.slotId)}
                          className="rounded-lg border px-3 py-1.5 text-xs font-medium"
                          style={{ borderColor: theme.color, color: theme.color, background: theme.soft }}
                        >
                          {slotCharacters[fighter.slotId].name} wins
                        </button>
                      );
                    })}
                {!activeMatch.winnerSlotId && (
                  <>
                    {!activeMatch.results.some((result) => result.status === 'error') && (
                      <button
                        type="button"
                        onClick={() => handleVote('tie')}
                        className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                      >
                        Tie
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleVote('both_bad')}
                      className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                    >
                      Both weak
                    </button>
                  </>
                )}
                {!activeMatch.revealed && (
                  <button
                    type="button"
                    onClick={revealMatch}
                    className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                  >
                    Reveal
                  </button>
                )}
                <button
                  type="button"
                  disabled={isJudging}
                  onClick={handleJudge}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] disabled:opacity-50"
                >
                  <Scale size={13} />
                  {isJudging ? 'Judging…' : 'Judge'}
                </button>
              </div>
            </div>
          )}

          {activeMatch.judgeVerdict && (
            <div className="cozy-card space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium">Judge picked {activeMatch.judgeVerdict.winner}</h2>
                <span className="font-mono text-xs text-[var(--text-muted)]">{activeMatch.judgeVerdict.judgeModel}</span>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">{activeMatch.judgeVerdict.summary}</p>
              <ul className="space-y-2">
                {activeMatch.judgeVerdict.scores.map((score) => (
                  <li key={score.slotId}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{score.label}</span>
                      <span className="font-mono text-xs tabular-nums">{score.total.toFixed(1)}</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Task {score.logic} · Correct {score.evidence} · Complete {score.persuasion} · Clear {score.style}
                    </p>
                    {score.note ? <p className="text-xs text-[var(--text-secondary)]">{score.note}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {forgeSlot && (
        <CharacterForgeModal
          initialSlot={forgeSlot}
          roster={roster}
          onClose={() => setForgeSlot(null)}
          onSaveAndEquip={handleSaveAndEquipCharacter}
        />
      )}
    </div>
  );
}
