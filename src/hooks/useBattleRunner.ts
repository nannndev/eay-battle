import { useCallback, useRef, useState } from 'react';
import type {
  BattleFighter,
  BattleMatch,
  FighterResult,
  JudgeVerdict,
  SlotId,
} from '../types/battle';
import type { GatewayModel } from '../types/gateway';
import { streamChatCompletion } from '../lib/gatewayClient';
import { assignShuffledSlots } from '../lib/battle/shuffle';
import {
  computeTokensPerSec,
  estimateCostUsd,
  estimateTokenCount,
} from '../lib/battle/metrics';
import { buildArenaJudgePrompt, parseJudgeVerdict } from '../lib/battle/judgePrompt';
import { buildCssBattlePrompt } from '../lib/battle/cssBattle';
import { useGateway } from './useGatewayConnection';

function createIdleResult(slotId: SlotId): FighterResult {
  return {
    slotId,
    status: 'idle',
    content: '',
    ttftMs: null,
    durationMs: null,
    tokensPerSec: null,
  };
}

export function useBattleRunner(modelsCatalog: readonly GatewayModel[]) {
  const { config } = useGateway();
  const [activeMatch, setActiveMatch] = useState<BattleMatch | null>(null);
  const [isJudging, setIsJudging] = useState(false);
  const controllersRef = useRef<Map<SlotId, AbortController>>(new Map());

  const stopAll = useCallback(() => {
    for (const ctrl of controllersRef.current.values()) {
      ctrl.abort();
    }
    controllersRef.current.clear();
  }, []);

  const abortFighter = useCallback((slotId: SlotId) => {
    const ctrl = controllersRef.current.get(slotId);
    if (ctrl) {
      ctrl.abort();
      controllersRef.current.delete(slotId);
    }
  }, []);

  const startBattle = useCallback(
    async (params: {
      prompt: string;
      fighters: BattleFighter[];
      blindMode: boolean;
      mode: 'blind' | 'vibe_code' | 'css_battle';
    }) => {
      stopAll();
      const slottedFighters = assignShuffledSlots(params.fighters, params.blindMode);
      const matchId = `battle-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const initialMatch: BattleMatch = {
        id: matchId,
        mode: params.mode,
        prompt: params.prompt,
        fighters: slottedFighters,
        results: slottedFighters.map((f) => ({
          ...createIdleResult(f.slotId),
          status: 'streaming',
        })),
        revealed: !params.blindMode,
        createdAt: Date.now(),
      };

      setActiveMatch(initialMatch);

      const tasks = slottedFighters.map(async (fighter) => {
        const controller = new AbortController();
        controllersRef.current.set(fighter.slotId, controller);

        const startedAt = performance.now();
        let firstTokenAt: number | null = null;
        let accumulated = '';
        let reasoningAcc = '';
        let promptTokens: number | undefined;
        let completionTokens: number | undefined;

        const modelMeta = modelsCatalog.find((m) => m.id === fighter.model);
        const messages = [
          ...(fighter.systemPrompt
            ? [{ role: 'system' as const, content: fighter.systemPrompt }]
            : []),
          {
            role: 'user' as const,
            content: params.mode === 'css_battle' ? buildCssBattlePrompt(params.prompt) : params.prompt,
          },
        ];

        try {
          await streamChatCompletion(config, {
            model: fighter.model,
            messages,
            temperature: fighter.temperature,
            skills: fighter.skills,
            signal: controller.signal,
            onToken: (delta, reasoningDelta) => {
              const now = performance.now();
              if (firstTokenAt === null) {
                firstTokenAt = now;
              }
              accumulated += delta;
              if (reasoningDelta) reasoningAcc += reasoningDelta;

              const elapsed = now - startedAt;
              const estTokens = completionTokens ?? estimateTokenCount(accumulated);
              const tps = computeTokensPerSec(estTokens, elapsed);

              setActiveMatch((prev) => {
                if (!prev || prev.id !== matchId) return prev;
                return {
                  ...prev,
                  results: prev.results.map((r) =>
                    r.slotId === fighter.slotId
                      ? {
                          ...r,
                          status: 'streaming',
                          content: accumulated,
                          reasoning: reasoningAcc || undefined,
                          ttftMs: firstTokenAt !== null ? firstTokenAt - startedAt : null,
                          durationMs: elapsed,
                          tokensPerSec: tps,
                          completionTokens: estTokens,
                        }
                      : r
                  ),
                };
              });
            },
            onUsage: (usage) => {
              promptTokens = usage.prompt_tokens;
              completionTokens = usage.completion_tokens;
            },
          });

          const finishedAt = performance.now();
          const totalDuration = finishedAt - startedAt;
          const finalCompletionTokens = completionTokens ?? estimateTokenCount(accumulated);
          const finalPromptTokens = promptTokens ?? estimateTokenCount(params.prompt);
          const finalTps = computeTokensPerSec(finalCompletionTokens, totalDuration);
          const cost = estimateCostUsd(
            finalPromptTokens,
            finalCompletionTokens,
            modelMeta?.inputCostPer1M,
            modelMeta?.outputCostPer1M
          );

          setActiveMatch((prev) => {
            if (!prev || prev.id !== matchId) return prev;
            return {
              ...prev,
              results: prev.results.map((r) =>
                r.slotId === fighter.slotId
                  ? {
                      ...r,
                      status: 'done',
                      content: accumulated,
                      reasoning: reasoningAcc || undefined,
                      ttftMs: firstTokenAt !== null ? firstTokenAt - startedAt : totalDuration,
                      durationMs: totalDuration,
                      tokensPerSec: finalTps,
                      promptTokens: finalPromptTokens,
                      completionTokens: finalCompletionTokens,
                      estimatedCostUsd: cost,
                    }
                  : r
              ),
            };
          });
        } catch (err) {
          const isAbort = err instanceof DOMException && err.name === 'AbortError';
          const elapsed = performance.now() - startedAt;
          setActiveMatch((prev) => {
            if (!prev || prev.id !== matchId) return prev;
            return {
              ...prev,
              results: prev.results.map((r) =>
                r.slotId === fighter.slotId
                  ? {
                      ...r,
                      status: isAbort ? 'aborted' : 'error',
                      durationMs: elapsed,
                      error: isAbort
                        ? 'Stopped by user'
                        : err instanceof Error
                          ? err.message
                          : 'Request failed',
                    }
                  : r
              ),
            };
          });
        } finally {
          controllersRef.current.delete(fighter.slotId);
        }
      });

      await Promise.allSettled(tasks);
    },
    [config, modelsCatalog, stopAll]
  );

  const revealMatch = useCallback(() => {
    setActiveMatch((prev) => (prev ? { ...prev, revealed: true } : prev));
  }, []);

  const markMatchVoted = useCallback(
    (winnerSlotId: SlotId | 'tie' | 'both_bad', deltas: Record<string, number>) => {
      setActiveMatch((prev) =>
        prev
          ? {
              ...prev,
              winnerSlotId,
              revealed: true,
              eloDeltas: deltas,
            }
          : prev
      );
    },
    []
  );

  const runAiJudge = useCallback(
    async (judgeModel: string): Promise<JudgeVerdict | null> => {
      if (!activeMatch) return null;
      setIsJudging(true);
      let raw = '';
      try {
        const prompt = buildArenaJudgePrompt(
          activeMatch.prompt,
          activeMatch.fighters,
          activeMatch.results
        );
        await streamChatCompletion(config, {
          model: judgeModel,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2,
          onToken: (delta) => {
            raw += delta;
          },
        });
        const verdict = parseJudgeVerdict(raw, judgeModel, 'arena');
        if (verdict) {
          setActiveMatch((prev) => (prev ? { ...prev, judgeVerdict: verdict } : prev));
        }
        return verdict;
      } finally {
        setIsJudging(false);
      }
    },
    [activeMatch, config]
  );

  const isStreaming = Boolean(activeMatch?.results.some((r) => r.status === 'streaming'));
  const isAllFinished =
    Boolean(activeMatch) &&
    !isStreaming &&
    Boolean(activeMatch?.results.some((r) => r.status === 'done' || r.status === 'error'));

  return {
    activeMatch,
    setActiveMatch,
    isStreaming,
    isAllFinished,
    isJudging,
    startBattle,
    abortFighter,
    stopAll,
    revealMatch,
    markMatchVoted,
    runAiJudge,
  };
}
