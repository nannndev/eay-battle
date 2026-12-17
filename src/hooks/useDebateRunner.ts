import { useCallback, useRef, useState } from 'react';
import type { DebateTurn, JudgeVerdict } from '../types/battle';
import { streamChatCompletion } from '../lib/gatewayClient';
import { gatewayErrorMessage, isTransientGatewayError } from '../lib/gateway/http';
import { buildDebateJudgePrompt, parseJudgeVerdict } from '../lib/battle/judgePrompt';
import { buildDebateTurnMessages } from '../lib/battle/debatePrompt';
import { useGateway } from './useGatewayConnection';

export interface DebateParticipant {
  name: string;
  model: string;
  roleLabel: string;
  stance: string;
  skills?: string[];
}

export function useDebateRunner() {
  const { config } = useGateway();
  const [turns, setTurnsState] = useState<DebateTurn[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isJudging, setIsJudging] = useState(false);
  const [verdict, setVerdict] = useState<JudgeVerdict | null>(null);
  const [nextStepIndex, setNextStepIndex] = useState(0);

  const pauseRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  // The ref is updated synchronously: the next speaker starts before React re-renders, and must
  // still see the previous speaker's full reply to rebut it.
  const turnsRef = useRef<DebateTurn[]>([]);
  const setTurns = useCallback((next: DebateTurn[] | ((prev: DebateTurn[]) => DebateTurn[])) => {
    turnsRef.current = typeof next === 'function' ? next(turnsRef.current) : next;
    setTurnsState(turnsRef.current);
  }, []);

  const stop = useCallback(() => {
    pauseRef.current = true;
    setIsPaused(true);
    setIsRunning(false);
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const reset = useCallback(() => {
    stop();
    setTurns([]);
    setVerdict(null);
    setNextStepIndex(0);
    setIsPaused(false);
    pauseRef.current = false;
  }, [stop]);

  const executeSingleTurn = useCallback(
    async (
      topic: string,
      participants: readonly DebateParticipant[],
      stepIndex: number,
      totalRounds: number,
      webSearch: boolean,
    ): Promise<boolean> => {
      if (participants.length === 0) return false;
      const fighterIndex = stepIndex % participants.length;
      const round = Math.floor(stepIndex / participants.length) + 1;
      const participant = participants[fighterIndex];

      const turnId = `turn-${Date.now()}-${stepIndex}`;
      const startedAt = performance.now();
      let firstTokenAt: number | null = null;
      let acc = '';

      const placeholder: DebateTurn = {
        id: turnId,
        round,
        fighterIndex,
        fighterName: participant.name,
        model: participant.model,
        roleLabel: participant.roleLabel,
        content: '',
        status: 'streaming',
        ttftMs: null,
        durationMs: null,
        createdAt: Date.now(),
      };

      setTurns((prev) => [...prev, placeholder]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        // eslint-disable-next-line no-constant-condition
        for (let attempt = 0; ; attempt++) {
          try {
            await streamChatCompletion(config, {
              source: 'debate',
              model: participant.model,
              skills: participant.skills,
              webSearch,
              temperature: 0.75,
              signal: controller.signal,
              messages: buildDebateTurnMessages({
                topic,
                speaker: participant,
                opponents: participants.filter((_, i) => i !== fighterIndex),
                round,
                totalRounds,
                history: turnsRef.current,
                webSearch,
              }),
              onToken: (delta) => {
                if (firstTokenAt === null) firstTokenAt = performance.now();
                acc += delta;
                setTurns((prev) =>
                  prev.map((t) =>
                    t.id === turnId
                      ? {
                          ...t,
                          content: acc,
                          ttftMs: firstTokenAt !== null ? firstTokenAt - startedAt : null,
                        }
                      : t,
                  ),
                );
              },
            });
            break;
          } catch (err) {
            // Overloaded upstream (no failover in debates): retry only if nothing was streamed yet.
            if (attempt >= 2 || acc || !isTransientGatewayError(err)) throw err;
            await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
          }
        }

        const totalMs = performance.now() - startedAt;
        setTurns((prev) =>
          prev.map((t) =>
            t.id === turnId
              ? {
                  ...t,
                  content: acc,
                  status: 'done',
                  ttftMs: firstTokenAt !== null ? firstTokenAt - startedAt : totalMs,
                  durationMs: totalMs,
                }
              : t,
          ),
        );
        setNextStepIndex(stepIndex + 1);
        return true;
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        setTurns((prev) =>
          prev.map((t) =>
            t.id === turnId
              ? {
                  ...t,
                  status: 'error',
                  content:
                    acc ||
                    (isAbort
                      ? '(Turn paused)'
                      : `Failed to generate turn: ${gatewayErrorMessage(err)}`),
                  durationMs: performance.now() - startedAt,
                }
              : t,
          ),
        );
        return false;
      } finally {
        abortRef.current = null;
      }
    },
    [config],
  );

  const playDebate = useCallback(
    async (
      topic: string,
      participants: readonly DebateParticipant[],
      totalRounds: number,
      webSearch = false,
    ) => {
      const totalSteps = participants.length * totalRounds;
      pauseRef.current = false;
      setIsPaused(false);
      setIsRunning(true);

      let cursor = nextStepIndex;
      while (cursor < totalSteps && !pauseRef.current) {
        const ok = await executeSingleTurn(topic, participants, cursor, totalRounds, webSearch);
        if (!ok) break;
        cursor += 1;
      }
      setIsRunning(false);
    },
    [executeSingleTurn, nextStepIndex],
  );

  const stepOnce = useCallback(
    async (
      topic: string,
      participants: readonly DebateParticipant[],
      totalRounds: number,
      webSearch = false,
    ) => {
      const totalSteps = participants.length * totalRounds;
      if (nextStepIndex >= totalSteps || isRunning) return;
      setIsRunning(true);
      await executeSingleTurn(topic, participants, nextStepIndex, totalRounds, webSearch);
      setIsRunning(false);
    },
    [executeSingleTurn, isRunning, nextStepIndex],
  );

  const interject = useCallback((message: string) => {
    if (!message.trim()) return;
    const lastRound = turnsRef.current[turnsRef.current.length - 1]?.round ?? 1;
    const item: DebateTurn = {
      id: `interject-${Date.now()}`,
      round: lastRound,
      fighterIndex: -1,
      fighterName: 'Moderator',
      model: 'human',
      roleLabel: 'Interjection',
      content: message.trim(),
      status: 'interjection',
      ttftMs: null,
      durationMs: null,
      createdAt: Date.now(),
    };
    setTurns((prev) => [...prev, item]);
  }, []);

  const runJudge = useCallback(
    async (topic: string, judgeModel: string) => {
      if (turnsRef.current.length === 0) return null;
      setIsJudging(true);
      let raw = '';
      try {
        const prompt = buildDebateJudgePrompt(topic, turnsRef.current);
        await streamChatCompletion(config, {
          model: judgeModel,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2,
          onToken: (d) => {
            raw += d;
          },
        });
        const parsed = parseJudgeVerdict(raw, judgeModel);
        setVerdict(parsed);
        return parsed;
      } finally {
        setIsJudging(false);
      }
    },
    [config],
  );

  return {
    turns,
    isRunning,
    isPaused,
    isJudging,
    verdict,
    nextStepIndex,
    playDebate,
    stepOnce,
    stop,
    reset,
    interject,
    runJudge,
  };
}
