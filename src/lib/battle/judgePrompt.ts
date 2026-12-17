import type { BattleFighter, DebateTurn, FighterResult, JudgeVerdict } from '../../types/battle';
import { DEBATE_JUDGE_LANGUAGE_RULE } from './debatePrompt';

export const ARENA_SCORE_RULES = [
  { key: 'logic', label: 'Task fit', weight: 0.4 },
  { key: 'evidence', label: 'Correctness', weight: 0.3 },
  { key: 'persuasion', label: 'Completeness', weight: 0.2 },
  { key: 'style', label: 'Clarity', weight: 0.1 },
] as const;

export function weightedArenaTotal(score: {
  logic: number;
  evidence: number;
  persuasion: number;
  style: number;
}): number {
  const total = ARENA_SCORE_RULES.reduce((sum, rule) => sum + score[rule.key] * rule.weight, 0);
  return Number(total.toFixed(1));
}

export function buildArenaJudgePrompt(
  prompt: string,
  fighters: readonly BattleFighter[],
  results: readonly FighterResult[]
): string {
  const sections = fighters.map((f) => {
    const res = results.find((r) => r.slotId === f.slotId);
    const body = res?.status === 'error' ? `(Request failed: ${res.error || 'no reply'})` : res?.content || '(No response)';
    return `### Fighter ${f.slotId}\n${body}`;
  });

  return [
    'You are an impartial arena judge. Score only the reply, never the model name.',
    'Use this rubric. Each axis is 1 to 10:',
    '- logic: task fit, 40% of the total. Did the reply do the thing that was asked?',
    '- evidence: correctness, 30%. Are the claims, code, and interface behavior right?',
    '- persuasion: completeness, 20%. Are the requested parts present, with nothing important skipped?',
    '- style: clarity, 10%. Is it readable, and does a requested interface look usable?',
    'A failed, empty, or off-task reply scores 1 on every axis and cannot win.',
    'If the prompt asks for a working page or component, judge the result a person would see, not the prose around it.',
    'The winner is the highest weighted total. If the top two totals are within 0.3, set winner to "tie".',
    `User Prompt:\n${prompt}`,
    sections.join('\n\n'),
    'Return ONLY valid JSON with this exact schema:',
    '{"winner":"A","summary":"two sentences naming the deciding difference","scores":[{"slotId":"A","label":"Fighter A","logic":9,"evidence":8,"persuasion":8,"style":9,"total":8.5,"note":"one sentence"}]}',
  ].join('\n\n');
}

export function buildDebateJudgePrompt(topic: string, turns: readonly DebateTurn[]): string {
  const transcript = turns
    .map((t) => `[Round ${t.round} · ${t.fighterName} (${t.roleLabel})]: ${t.content}`)
    .join('\n\n');

  return [
    'You are an impartial debate adjudicator. Score every participant from 1 to 10 across Logic, Evidence, Persuasion, and Style.',
    `Debate Topic: ${topic}`,
    `Transcript:\n${transcript}`,
    'Return ONLY valid JSON with this exact schema:',
    '{"winner":"Participant Name","summary":"concise verdict","scores":[{"slotId":"0","label":"Participant Name","logic":9,"evidence":8,"persuasion":9,"style":8,"total":8.5,"note":"short reasoning"}]}',
    'Penalize a debater who drifts to agreeing with the other side, ignores the opponent\'s strongest point, or argues without specifics.',
    DEBATE_JUDGE_LANGUAGE_RULE,
  ].join('\n\n');
}

export function parseJudgeVerdict(
  rawText: string,
  judgeModel: string,
  rubric: 'arena' | 'even' = 'even'
): JudgeVerdict | null {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  try {
    const parsed = JSON.parse(jsonMatch[0]) as Partial<JudgeVerdict>;
    if (!parsed.winner || !Array.isArray(parsed.scores)) return null;

    const scores = parsed.scores.map((s, idx) => {
      const logic = clampScore(s.logic);
      const evidence = clampScore(s.evidence);
      const persuasion = clampScore(s.persuasion);
      const style = clampScore(s.style);
      return {
        slotId: String(s.slotId ?? idx),
        label: String(s.label ?? `Fighter ${idx + 1}`),
        logic,
        evidence,
        persuasion,
        style,
        total:
          rubric === 'arena'
            ? weightedArenaTotal({ logic, evidence, persuasion, style })
            : Number(((logic + evidence + persuasion + style) / 4).toFixed(1)),
        note: String(s.note ?? ''),
      };
    });

    return {
      judgeModel,
      winner: String(parsed.winner),
      summary: String(parsed.summary ?? 'Verdict recorded.'),
      scores,
    };
  } catch {
    return null;
  }
}

function clampScore(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(n)) return 5;
  return Math.max(1, Math.min(10, Math.round(n * 10) / 10));
}
