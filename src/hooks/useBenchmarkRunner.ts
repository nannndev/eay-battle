import { useCallback, useRef, useState } from 'react';
import type {
  BenchmarkCandidateSummary,
  BenchmarkCellResult,
  BenchmarkRunSnapshot,
  BenchmarkSuite,
} from '../types/battle';
import { streamChatCompletion } from '../lib/gatewayClient';
import { computeTokensPerSec, estimateTokenCount } from '../lib/battle/metrics';
import {
  evaluateDeterministic,
  parseBenchmarkJudgeResponse,
} from '../lib/benchmark/evaluators';
import { loadSnapshots, saveSnapshots } from '../lib/storage';
import { useGateway } from './useGatewayConnection';

export interface BenchmarkCandidateSpec {
  candidateKey: string;
  label: string;
  model: string;
  skills: string[];
}

export function summarizeCandidates(
  candidates: readonly BenchmarkCandidateSpec[],
  cells: readonly BenchmarkCellResult[]
): BenchmarkCandidateSummary[] {
  return candidates.map((cand) => {
    const mine = cells.filter((c) => c.candidateKey === cand.candidateKey);
    const completed = mine.filter((c) => c.status !== 'idle' && c.status !== 'running');
    const nonError = completed.filter((c) => c.status !== 'error');
    const passed = completed.filter((c) => c.pass);

    const ttftValues = nonError.map((c) => c.ttftMs).filter((v): v is number => v !== null);
    const tpsValues = nonError.map((c) => c.tokensPerSec).filter((v): v is number => v !== null);

    return {
      candidateKey: cand.candidateKey,
      label: cand.label,
      model: cand.model,
      skills: cand.skills,
      passRate: completed.length > 0 ? Math.round((passed.length / completed.length) * 100) : 0,
      avgScore:
        completed.length > 0
          ? Number((completed.reduce((s, c) => s + c.score, 0) / completed.length).toFixed(1))
          : 0,
      avgTtftMs:
        ttftValues.length > 0
          ? Math.round(ttftValues.reduce((s, v) => s + v, 0) / ttftValues.length)
          : null,
      avgTokPerSec:
        tpsValues.length > 0
          ? Number((tpsValues.reduce((s, v) => s + v, 0) / tpsValues.length).toFixed(1))
          : null,
      reliability:
        completed.length > 0 ? Math.round((nonError.length / completed.length) * 100) : 100,
      totalTokens: completed.reduce(
        (sum, c) => sum + (c.promptTokens ?? 0) + (c.completionTokens ?? 0),
        0
      ),
    };
  });
}

export function useBenchmarkRunner() {
  const { config } = useGateway();
  const [cells, setCells] = useState<BenchmarkCellResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [snapshots, setSnapshots] = useState<BenchmarkRunSnapshot[]>(() => loadSnapshots());
  const abortRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
  }, []);

  const runSuite = useCallback(
    async (suite: BenchmarkSuite, candidates: readonly BenchmarkCandidateSpec[]) => {
      stop();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsRunning(true);

      const initialCells: BenchmarkCellResult[] = [];
      for (const cand of candidates) {
        for (const task of suite.tasks) {
          initialCells.push({
            taskId: task.id,
            candidateKey: cand.candidateKey,
            model: cand.model,
            skills: cand.skills,
            status: 'idle',
            score: 0,
            pass: false,
            reason: 'Pending',
            output: '',
            ttftMs: null,
            durationMs: null,
            tokensPerSec: null,
          });
        }
      }
      setCells(initialCells);

      const updateCell = (
        taskId: string,
        candidateKey: string,
        patch: Partial<BenchmarkCellResult>
      ) => {
        setCells((prev) =>
          prev.map((c) =>
            c.taskId === taskId && c.candidateKey === candidateKey ? { ...c, ...patch } : c
          )
        );
      };

      for (const task of suite.tasks) {
        if (controller.signal.aborted) break;

        await Promise.allSettled(
          candidates.map(async (cand) => {
            if (controller.signal.aborted) return;
            updateCell(task.id, cand.candidateKey, { status: 'running', reason: 'Streaming...' });

            const startedAt = performance.now();
            let firstTokenAt: number | null = null;
            let output = '';
            let promptTokens: number | undefined;
            let completionTokens: number | undefined;

            try {
              await streamChatCompletion(config, {
                source: 'benchmark',
                model: cand.model,
                skills: cand.skills,
                temperature: 0.2,
                signal: controller.signal,
                messages: [{ role: 'user', content: task.prompt }],
                onToken: (d) => {
                  if (firstTokenAt === null) firstTokenAt = performance.now();
                  output += d;
                },
                onUsage: (u) => {
                  promptTokens = u.prompt_tokens;
                  completionTokens = u.completion_tokens;
                },
              });

              const durationMs = performance.now() - startedAt;
              const finalComp = completionTokens ?? estimateTokenCount(output);
              const finalPrompt = promptTokens ?? estimateTokenCount(task.prompt);
              const tps = computeTokensPerSec(finalComp, durationMs);
              const ttft = firstTokenAt !== null ? firstTokenAt - startedAt : durationMs;

              let outcome = evaluateDeterministic(output, task.evaluator);
              if (!outcome) {
                let judgeRaw = '';
                await streamChatCompletion(config, {
                  model: suite.judgeModel,
                  temperature: 0.1,
                  signal: controller.signal,
                  messages: [
                    {
                      role: 'user',
                      content: `Evaluate this benchmark response.\nPrompt: ${task.prompt}\nRubric: ${task.evaluator.rubric ?? 'Accuracy and clarity'}\nCandidate Response:\n${output}\n\nReturn ONLY JSON: {"score":0..10,"pass":boolean,"reason":"short reason"}`,
                    },
                  ],
                  onToken: (d) => {
                    judgeRaw += d;
                  },
                });
                outcome = parseBenchmarkJudgeResponse(judgeRaw);
              }

              updateCell(task.id, cand.candidateKey, {
                status: outcome.status,
                score: outcome.score,
                pass: outcome.pass,
                reason: outcome.reason,
                output,
                ttftMs: ttft,
                durationMs,
                tokensPerSec: tps,
                promptTokens: finalPrompt,
                completionTokens: finalComp,
              });
            } catch (err) {
              updateCell(task.id, cand.candidateKey, {
                status: 'error',
                score: 0,
                pass: false,
                reason: err instanceof Error ? err.message : 'Execution failed',
                output,
                durationMs: performance.now() - startedAt,
              });
            }
          })
        );
      }

      setIsRunning(false);
      abortRef.current = null;
    },
    [config, stop]
  );

  const overrideCell = useCallback(
    (taskId: string, candidateKey: string, pass: boolean, score: number, reason: string) => {
      setCells((prev) =>
        prev.map((c) =>
          c.taskId === taskId && c.candidateKey === candidateKey
            ? {
                ...c,
                pass,
                score,
                status: pass ? 'pass' : score >= 5 ? 'partial' : 'fail',
                reason,
                overriddenByHuman: true,
              }
            : c
        )
      );
    },
    []
  );

  const saveSnapshot = useCallback(
    (name: string, suite: BenchmarkSuite, candidates: readonly BenchmarkCandidateSpec[]) => {
      const snap: BenchmarkRunSnapshot = {
        id: `snap-${Date.now()}`,
        name: name.trim() || `${suite.id}-${new Date().toISOString().slice(0, 10)}`,
        suiteId: suite.id,
        suiteName: suite.name,
        createdAt: Date.now(),
        candidates: summarizeCandidates(candidates, cells),
        cells: [...cells],
      };
      setSnapshots((prev) => {
        const next = [snap, ...prev].slice(0, 30);
        saveSnapshots(next);
        return next;
      });
      return snap;
    },
    [cells]
  );

  return {
    cells,
    isRunning,
    snapshots,
    runSuite,
    stop,
    overrideCell,
    saveSnapshot,
  };
}
