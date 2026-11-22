import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Pencil,
  Play,
  Scale,
  Shuffle,
  Sliders,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import type { BattleFighter, SlotId } from '../../types/battle';
import type { FighterCharacter } from '../../types/character';
import { ARENA_STARTER_PROMPTS, VIBE_CODE_PROMPTS } from '../../lib/gatewayClient';
import { SLOT_IDS } from '../../lib/battle/shuffle';
import { getSlotTheme } from '../../lib/battle/slotPalette';
import {
  DEFAULT_CHARACTERS,
  loadCustomCharacters,
  saveCustomCharacters,
} from '../../lib/characters/characterCatalog';
import { playRevealPop, playStartChime, playVictoryChime } from '../../lib/audio/cozySfx';
import { useModels, useSkills } from '../../hooks/gatewayQueries';
import { useBattleRunner } from '../../hooks/useBattleRunner';
import { useGateway } from '../../hooks/useGatewayConnection';
import { CustomSelect } from '../ui/CustomSelect';
import { BattleStagePanel } from '../stage/BattleStagePanel';
import { CharacterAvatar } from '../stage/CharacterAvatar';
import { CharacterForgeModal } from '../stage/CharacterForgeModal';
import type {
  ArenaBattleEventEnvelope,
  StageFighterState,
} from '../stage/WhipArenaCanvas';
import { FighterSlotCard } from './FighterSlotCard';
import { SkillLoadoutPicker } from './SkillLoadoutPicker';

export function ArenaView() {
  const { config, voteAndRecordMatch } = useGateway();
  const { data: models = [] } = useModels();
  const { data: skills = [] } = useSkills();

  const [arenaMode, setArenaMode] = useState<'blind' | 'vibe_code'>('blind');
  const [fighterCount, setFighterCount] = useState<2 | 3 | 4>(2);
  const [blindMode, setBlindMode] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [setupOpen, setSetupOpen] = useState(false);
  const [prompt, setPrompt] = useState(ARENA_STARTER_PROMPTS[0]);
  const [fighters, setFighters] = useState<BattleFighter[]>([
    { slotId: 'A', model: 'anthropic/claude-sonnet-4', temperature: 0.7, skills: [] },
    { slotId: 'B', model: 'google/gemini-2.5-pro', temperature: 0.7, skills: [] },
    { slotId: 'C', model: 'openai/gpt-4.1', temperature: 0.7, skills: [] },
    { slotId: 'D', model: 'ollama/qwen3-coder-32b', temperature: 0.7, skills: [] },
  ]);

  const [customCharacters, setCustomCharacters] = useState<FighterCharacter[]>(() =>
    loadCustomCharacters()
  );
  const [slotCharacters, setSlotCharacters] = useState<Record<SlotId, FighterCharacter>>({
    A: DEFAULT_CHARACTERS[0],
    B: DEFAULT_CHARACTERS[1],
    C: DEFAULT_CHARACTERS[2],
    D: DEFAULT_CHARACTERS[3],
  });
  const [forgeSlot, setForgeSlot] = useState<SlotId | null>(null);
  const [battleEvent, setBattleEvent] = useState<ArenaBattleEventEnvelope | null>(null);
  const [sparHp, setSparHp] = useState<Record<SlotId, number>>({
    A: 100,
    B: 100,
    C: 100,
    D: 100,
  });

  const allCharacters = useMemo(
    () => [...customCharacters, ...DEFAULT_CHARACTERS],
    [customCharacters]
  );

  useEffect(() => {
    if (models.length < 2) return;
    setFighters((prev) => {
      const validIds = new Set(models.map((m) => m.id));
      const allValid = prev.slice(0, fighterCount).every((f) => validIds.has(f.model));
      if (allValid) return prev;
      return prev.map((f, idx) => ({
        ...f,
        model: validIds.has(f.model) ? f.model : models[idx % models.length].id,
      }));
    });
  }, [models, fighterCount]);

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

  const modelOptions = useMemo(
    () =>
      models.map((m) => ({
        value: m.id,
        label: m.name,
        sublabel: m.id,
      })),
    [models]
  );

  const activeSlots = fighters.slice(0, fighterCount);

  const stageFighters = useMemo<StageFighterState[]>(() => {
    const sourceSlots = activeMatch ? activeMatch.fighters : activeSlots;
    return sourceSlots.map((f) => {
      const res = activeMatch?.results.find((r) => r.slotId === f.slotId);
      const isWinner = activeMatch?.winnerSlotId === f.slotId;
      const isDefeated =
        Boolean(activeMatch?.winnerSlotId) &&
        activeMatch?.winnerSlotId !== 'tie' &&
        !isWinner;

      const baseHp = sparHp[f.slotId] ?? 100;
      const computedHp = isWinner
        ? 100
        : isDefeated
          ? 18
          : res?.status === 'error'
            ? 30
            : baseHp;

      return {
        slotId: f.slotId,
        character: slotCharacters[f.slotId],
        label:
          activeMatch && !activeMatch.revealed
            ? `Mystery · Slot ${f.slotId}`
            : f.model.split('/').pop() ?? f.model,
        hp: computedHp,
        energy: Math.min(100, Math.round((res?.completionTokens ?? 0) / 3)),
        tokens: res?.completionTokens ?? 0,
        isAttacking: res?.status === 'streaming',
        isWinner,
        isDefeated,
      };
    });
  }, [activeMatch, activeSlots, slotCharacters, sparHp]);

  const handleUpdateFighter = (index: number, patch: Partial<BattleFighter>) => {
    setFighters((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };

  const handleHitTarget = (_attackerSlot: SlotId, victimSlot: SlotId) => {
    setSparHp((prev) => {
      const dmg = 9 + Math.floor(Math.random() * 10);
      const updated = (prev[victimSlot] ?? 100) - dmg;
      return {
        ...prev,
        [victimSlot]: updated < 18 ? 100 : updated,
      };
    });
  };

  const handleSaveAndEquipCharacter = (
    slotId: SlotId,
    character: FighterCharacter,
    isNew: boolean
  ) => {
    if (isNew) {
      setCustomCharacters((prev) => {
        const next = [character, ...prev];
        saveCustomCharacters(next);
        return next;
      });
    }
    setSlotCharacters((prev) => ({ ...prev, [slotId]: character }));
  };

  const handleRandomMatchup = () => {
    if (models.length < 2) return;
    const pool = [...models].sort(() => Math.random() - 0.5);
    setFighters((prev) =>
      prev.map((f, i) => ({
        ...f,
        model: pool[i % pool.length].id,
        skills: [],
      }))
    );
  };

  const handleSkillImpactPreset = () => {
    const baseModel = fighters[0]?.model || models[0]?.id || 'anthropic/claude-sonnet-4';
    const topSkills = skills.slice(0, 2).map((s) => s.id);
    setFighterCount(2);
    setBlindMode(true);
    setFighters((prev) =>
      prev.map((f, i) => {
        if (i === 0) return { ...f, model: baseModel, skills: [] };
        if (i === 1) return { ...f, model: baseModel, skills: topSkills };
        return f;
      })
    );
  };

  const handleSwitchArenaMode = (nextMode: 'blind' | 'vibe_code') => {
    setArenaMode(nextMode);
    if (nextMode === 'vibe_code') {
      setPrompt(VIBE_CODE_PROMPTS[0]);
    } else if (VIBE_CODE_PROMPTS.includes(prompt)) {
      setPrompt(ARENA_STARTER_PROMPTS[0]);
    }
  };

  const handleRun = () => {
    if (!prompt.trim() || isStreaming) return;
    setSparHp({ A: 100, B: 100, C: 100, D: 100 });
    setBattleEvent({ id: Date.now(), event: { type: 'battle_start' } });
    if (soundEnabled) playStartChime();
    void startBattle({
      prompt: prompt.trim(),
      fighters: activeSlots,
      blindMode,
      mode: arenaMode,
    });
  };

  const handleVote = (winnerSlotId: SlotId | 'tie' | 'both_bad') => {
    if (!activeMatch || activeMatch.winnerSlotId) return;
    if (soundEnabled) playVictoryChime();
    setBattleEvent({ id: Date.now(), event: { type: 'victory', winnerSlotId } });
    const { deltas } = voteAndRecordMatch(activeMatch, winnerSlotId);
    markMatchVoted(winnerSlotId, deltas);
  };

  const handleRevealOnly = () => {
    if (soundEnabled) playRevealPop();
    revealMatch();
  };

  const handleJudge = () => {
    const judgeModel =
      models.find((m) => m.id === 'auto/reasoning')?.id ??
      models[0]?.id ??
      'auto/reasoning';
    void runAiJudge(judgeModel);
  };

  const starters = arenaMode === 'vibe_code' ? VIBE_CODE_PROMPTS : ARENA_STARTER_PROMPTS;

  return (
    <div className="space-y-4">
      {/* 1. HERO STAGE — Immediate Playable Round-Robot Whip Arena */}
      <BattleStagePanel
        fighters={stageFighters}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        theme={config.theme}
        battleEvent={battleEvent}
        isBattleStreaming={isStreaming}
        onOpenForge={(slotId) => setForgeSlot(slotId)}
        onHitTarget={handleHitTarget}
      />

      {/* 2. COMPACT FIGHTER STRIP + MATCH SETUP DRAWER TOGGLE */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2">
          {activeSlots.map((fighter, idx) => {
            const slotId = SLOT_IDS[idx];
            const character = slotCharacters[slotId];
            return (
              <button
                key={slotId}
                type="button"
                onClick={() => setForgeSlot(slotId)}
                className="group inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-all"
              >
                <CharacterAvatar character={character} size="sm" className="!w-8 !h-8 !rounded-xl" />
                <div className="text-left leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="font-display text-xs font-extrabold"
                      style={{ color: character.primaryColor }}
                    >
                      {character.name}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      {slotId}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] truncate max-w-[130px]">
                    {blindMode && activeMatch && !activeMatch.revealed
                      ? 'Mystery Model'
                      : fighter.model.split('/').pop()}
                  </div>
                </div>
                <Pencil
                  size={11}
                  className="text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition-opacity"
                />
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick 2P / 3P / 4P pill */}
          <div className="flex items-center p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            {([2, 3, 4] as const).map((count) => (
              <button
                key={count}
                type="button"
                disabled={isStreaming}
                onClick={() => setFighterCount(count)}
                className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition-colors ${
                  fighterCount === count
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {count}P
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSetupOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
              setupOpen
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal size={13} className="text-[var(--accent)]" />
            <span>Atur Model &amp; Mode</span>
            {setupOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* Expandable Match Setup Drawer (hidden by default so UI stays clean & game-like) */}
      {setupOpen && (
        <div className="cozy-card p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => handleSwitchArenaMode('blind')}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    arenaMode === 'blind'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Blind Arena
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchArenaMode('vibe_code')}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    arenaMode === 'vibe_code'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Vibe-Code Preview
                </button>
              </div>

              <button
                type="button"
                disabled={isStreaming}
                onClick={() => setBlindMode((b) => !b)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                  blindMode
                    ? 'border-[var(--slot-d)]/60 bg-[var(--slot-d-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {blindMode ? <EyeOff size={13} /> : <Eye size={13} />}
                <span>{blindMode ? 'Blind On' : 'Blind Off'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isStreaming}
                onClick={handleRandomMatchup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Shuffle size={12} />
                <span>Acak Model</span>
              </button>
              <button
                type="button"
                disabled={isStreaming}
                onClick={handleSkillImpactPreset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Sliders size={12} />
                <span>Skill Impact A/B</span>
              </button>
            </div>
          </div>

          <div
            className={`grid gap-3 ${
              fighterCount === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : fighterCount === 3
                  ? 'grid-cols-1 md:grid-cols-3'
                  : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
            }`}
          >
            {activeSlots.map((fighter, idx) => {
              const slotId = SLOT_IDS[idx];
              const character = slotCharacters[slotId];
              return (
                <div
                  key={slotId}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display font-bold" style={{ color: character.primaryColor }}>
                      {character.name} ({slotId})
                    </span>
                    <button
                      type="button"
                      onClick={() => setForgeSlot(slotId)}
                      className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                    >
                      Ubah Robot
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <CustomSelect
                      ariaLabel={`Select model for Slot ${slotId}`}
                      value={fighter.model}
                      options={modelOptions}
                      searchable
                      disabled={isStreaming}
                      onChange={(val) => handleUpdateFighter(idx, { model: val })}
                      className="flex-1 min-w-0"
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
            })}
          </div>
        </div>
      )}

      {/* 3. COZY UNIFIED PROMPT CONSOLE */}
      <div className="cozy-card p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label htmlFor="arena-prompt" className="sr-only">
              Battle Prompt
            </label>
            <textarea
              id="arena-prompt"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleRun();
                }
              }}
              placeholder="Tulis tantangan duel untuk para robot AI... (Ctrl/Cmd + Enter untuk mulai)"
              className="w-full resize-none bg-transparent px-1 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none leading-relaxed"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isStreaming ? (
              <button
                type="button"
                onClick={stopAll}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors whitespace-nowrap"
              >
                <Square size={13} />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRun}
                disabled={!prompt.trim()}
                className="cozy-cta inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] whitespace-nowrap disabled:opacity-50"
              >
                <Play size={13} />
                <span>Start Battle</span>
              </button>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--border-subtle)]/75 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
          <span className="font-semibold text-[var(--text-secondary)]">Ide cepat:</span>
          {starters.map((sample, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPrompt(sample)}
              className="hover:text-[var(--accent)] underline-offset-4 hover:underline transition-colors text-left"
            >
              {sample.slice(0, 36)}…
            </button>
          ))}
        </div>
      </div>

      {/* 4. LIVE BATTLE RESPONSES & VOTING (appears organically once battle starts) */}
      {activeMatch && (
        <div className="space-y-4">
          <div
            className={`grid gap-4 ${
              activeMatch.fighters.length === 2
                ? 'grid-cols-1 lg:grid-cols-2'
                : activeMatch.fighters.length === 3
                  ? 'grid-cols-1 lg:grid-cols-3'
                  : 'grid-cols-1 lg:grid-cols-2'
            }`}
          >
            {activeMatch.fighters.map((fighter) => {
              const result = activeMatch.results.find((r) => r.slotId === fighter.slotId)!;
              return (
                <FighterSlotCard
                  key={fighter.slotId}
                  fighter={fighter}
                  character={slotCharacters[fighter.slotId]}
                  result={result}
                  revealed={activeMatch.revealed}
                  isWinner={activeMatch.winnerSlotId === fighter.slotId}
                  eloDelta={activeMatch.eloDeltas?.[fighter.slotId]}
                  defaultPreviewMode={activeMatch.mode === 'vibe_code'}
                  onAbort={() => abortFighter(fighter.slotId)}
                />
              );
            })}
          </div>

          {isAllFinished && (
            <div className="cozy-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="text-sm text-[var(--text-secondary)]">
                {activeMatch.winnerSlotId ? (
                  <span>
                    Ronde selesai:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {activeMatch.winnerSlotId === 'tie'
                        ? 'Seri (Tie)'
                        : activeMatch.winnerSlotId === 'both_bad'
                          ? 'Keduanya Kurang'
                          : `${slotCharacters[activeMatch.winnerSlotId].name} (${activeMatch.winnerSlotId}) Juara!`}
                    </strong>
                  </span>
                ) : (
                  <span>Pilih pemenang untuk membuka identitas model &amp; rayakan kemenangan di panggung.</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!activeMatch.winnerSlotId && (
                  <>
                    {activeMatch.fighters.map((f) => {
                      const t = getSlotTheme(f.slotId);
                      const char = slotCharacters[f.slotId];
                      return (
                        <button
                          key={f.slotId}
                          type="button"
                          onClick={() => handleVote(f.slotId)}
                          className="px-3.5 py-2 text-xs font-bold rounded-xl border transition-transform active:translate-y-[1px] whitespace-nowrap"
                          style={{
                            backgroundColor: t.soft,
                            borderColor: char.primaryColor,
                            color: char.primaryColor,
                          }}
                        >
                          {char.name} Menang
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => handleVote('tie')}
                      className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Seri
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVote('both_bad')}
                      className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Kurang Semua
                    </button>
                  </>
                )}

                {!activeMatch.revealed && (
                  <button
                    type="button"
                    onClick={handleRevealOnly}
                    className="px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Reveal
                  </button>
                )}

                <button
                  type="button"
                  disabled={isJudging}
                  onClick={handleJudge}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--slot-d)]/50 bg-[var(--slot-d-soft)] text-[var(--text-primary)] hover:opacity-90 disabled:opacity-50"
                >
                  <Scale size={13} />
                  <span>{isJudging ? 'Menilai...' : 'AI Judge'}</span>
                </button>
              </div>
            </div>
          )}

          {activeMatch.judgeVerdict && (
            <div className="cozy-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Putusan AI Judge · Pilihan: Fighter {activeMatch.judgeVerdict.winner}
                </h2>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  {activeMatch.judgeVerdict.judgeModel}
                </span>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                {activeMatch.judgeVerdict.summary}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 pr-3 text-left font-medium">Kandidat</th>
                      <th className="py-2 px-3 text-right font-medium">Logic</th>
                      <th className="py-2 px-3 text-right font-medium">Evidence</th>
                      <th className="py-2 px-3 text-right font-medium">Persuasion</th>
                      <th className="py-2 px-3 text-right font-medium">Style</th>
                      <th className="py-2 px-3 text-right font-medium">Total</th>
                      <th className="py-2 pl-3 text-left font-medium">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]/60">
                    {activeMatch.judgeVerdict.scores.map((s) => (
                      <tr key={s.slotId}>
                        <td className="py-2 pr-3 font-semibold text-[var(--text-primary)]">
                          {s.label}
                        </td>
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
            </div>
          )}
        </div>
      )}

      {forgeSlot && (
        <CharacterForgeModal
          initialSlot={forgeSlot}
          roster={allCharacters}
          onClose={() => setForgeSlot(null)}
          onSaveAndEquip={handleSaveAndEquipCharacter}
        />
      )}
    </div>
  );
}
