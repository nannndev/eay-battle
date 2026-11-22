import type { BattleFighter, DebateTurn, FighterResult, JudgeVerdict } from '../../types/battle';

export function buildArenaJudgePrompt(
  prompt: string,
  fighters: readonly BattleFighter[],
  results: readonly FighterResult[]
): string {
  const sections = fighters.map((f) => {
    const res = results.find((r) => r.slotId === f.slotId);
    return `### Fighter ${f.slotId}\n${res?.content || '(No response)'}`;
  });

  return [
    'You are an impartial AI benchmark judge. Evaluate each candidate response strictly on quality, accuracy, completeness, and style.',
    `User Prompt:\n${prompt}`,
    sections.join('\n\n'),
    'Return ONLY valid JSON with this exact schema:',
    '{"winner":"A","summary":"concise 2-sentence explanation","scores":[{"slotId":"A","label":"Fighter A","logic":9,"evidence":8,"persuasion":8,"style":9,"total":8.5,"note":"short critique"}]}',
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
  ].join('\n\n');
}

export function parseJudgeVerdict(rawText: string, judgeModel: string): JudgeVerdict | null {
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
      const computedTotal = Number(((logic + evidence + persuasion + style) / 4).toFixed(1));
      return {
        slotId: String(s.slotId ?? idx),
        label: String(s.label ?? `Fighter ${idx + 1}`),
        logic,
        evidence,
        persuasion,
        style,
        total: typeof s.total === 'number' ? Number(s.total.toFixed(1)) : computedTotal,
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
