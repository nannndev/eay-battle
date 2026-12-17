import { describe, expect, it } from 'vitest';
import { parseJudgeVerdict } from './judgePrompt';

describe('parseJudgeVerdict', () => {
  it('replaces the model total with the weighted rubric', () => {
    const verdict = parseJudgeVerdict(
      JSON.stringify({
        winner: 'A',
        summary: 'A follows the task.',
        scores: [
          { slotId: 'A', label: 'A', logic: 10, evidence: 8, persuasion: 6, style: 4, total: 99, note: 'fits' },
        ],
      }),
      'judge',
      'arena'
    );

    expect(verdict?.scores[0].total).toBe(8);
  });
});
