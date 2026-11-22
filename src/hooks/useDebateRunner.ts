import { useCallback, useRef, useState } from 'react';
import type { DebateTurn, JudgeVerdict } from '../types/battle';
import { streamChatCompletion } from '../lib/gatewayClient';
import { buildDebateJudgePrompt, parseJudgeVerdict } from '../lib/battle/judgePrompt';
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
  const [turns, setTurns] = useState<DebateTurn[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isJudging, setIsJudging] = useState(false);
  const [verdict, setVerdict] = useState<JudgeVerdict | null>(null);
  const [nextStepIndex, setNextStepIndex] = useState(0);

  const pauseRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const turnsRef = useRef<DebateTurn[]>([]);
  turnsRef.current = turns;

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
      stepIndex: number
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

      const historyText = turnsRef.current
        .map((t) => `[Round ${t.round} · ${t.fighterName} (${t.roleLabel})]: ${t.content}`)
        .join('\n\n');

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamChatCompletion(config, {
          model: participant.model,
          skills: participant.skills,
          temperature: 0.75,
          signal: controller.signal,
          messages: [
            {
              role: 'system',
              content: `You are ${participant.name} in a structured multi-agent debate. Role: ${participant.roleLabel}. Stance: ${participant.stance} Keep each turn concise (2-4 crisp paragraphs) and directly address prior arguments.`,
            },
            {
              role: 'user',
              content: historyText
                ? `Topic: ${topic}\n\nTranscript so far:\n${historyText}\n\nDeliver your Round ${round} response now.`
                : `Topic: ${topic}\n\nDeliver your opening Round 1 statement now.`,
            },
          ],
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
                  : t
              )
            );
          },
        });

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
              : t
          )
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
                  content: acc || (isAbort ? '(Turn paused)' : 'Failed to generate turn.'),
                  durationMs: performance.now() - startedAt,
                }
              : t
          )
        );
        return false;
      } finally {
        abortRef.current = null;
      }
    },
    [config]
  );

  const playDebate = useCallback(
    async (topic: string, participants: readonly DebateParticipant[], totalRounds: number) => {
      const totalSteps = participants.length * totalRounds;
      pauseRef.current = false;
      setIsPaused(false);
      setIsRunning(true);

      let cursor = nextStepIndex;
      while (cursor < totalSteps && !pauseRef.current) {
        const ok = await executeSingleTurn(topic, participants, cursor);
        if (!ok) break;
        cursor += 1;
      }
      setIsRunning(false);
    },
    [executeSingleTurn, nextStepIndex]
  );

  const stepOnce = useCallback(
    async (topic: string, participants: readonly DebateParticipant[], totalRounds: number) => {
      const totalSteps = participants.length * totalRounds;
      if (nextStepIndex >= totalSteps || isRunning) return;
      setIsRunning(true);
      await executeSingleTurn(topic, participants, nextStepIndex);
      setIsRunning(false);
    },
    [executeSingleTurn, isRunning, nextStepIndex]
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
    [config]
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
