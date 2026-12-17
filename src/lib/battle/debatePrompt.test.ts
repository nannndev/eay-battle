import { describe, expect, it } from 'vitest';
import { buildDebateTurnMessages } from './debatePrompt';
import type { DebateTurn } from '../../types/battle';

const pro = { name: 'Ayu', roleLabel: 'Pro', stance: 'Monolith first.' };
const con = { name: 'Bima', roleLabel: 'Con', stance: 'Microservices.' };
const turn = (over: Partial<DebateTurn>): DebateTurn => ({
  id: 'x', round: 1, fighterIndex: 0, fighterName: 'Ayu', model: 'm', roleLabel: 'Pro',
  content: 'hi', status: 'done', ttftMs: null, durationMs: null, createdAt: 0, ...over,
});

describe('buildDebateTurnMessages', () => {
  it('pins stance, opponents, language and the round brief', () => {
    const [system, user] = buildDebateTurnMessages({ topic: 'Monolith atau microservices?', speaker: pro, opponents: [con], round: 1, totalRounds: 3, history: [] });
    expect(system.content).toContain('Your stance: Monolith first.');
    expect(system.content).toContain('Bima (Con: Microservices.)');
    expect(system.content).toContain('same language as the topic');
    expect(user.content).toContain('Round 1 of 3. Opening statement: state your position');
  });

  it('makes the second opener hit the first speaker', () => {
    const [, user] = buildDebateTurnMessages({ topic: 't', speaker: con, opponents: [pro], round: 1, totalRounds: 3, history: [turn({})] });
    expect(user.content).toContain('start by hitting the weakest claim');
  });

  it('marks own turns, the moderator, skips failed turns and closes on the last round', () => {
    const history = [
      turn({}),
      turn({ fighterIndex: 1, fighterName: 'Bima', content: 'no' }),
      turn({ fighterIndex: -1, fighterName: 'Moderator', content: 'Kenapa?', status: 'interjection' }),
      turn({ fighterIndex: 1, fighterName: 'Bima', content: 'boom', status: 'error' }),
    ];
    const [, user] = buildDebateTurnMessages({ topic: 't', speaker: pro, opponents: [con], round: 3, totalRounds: 3, history });
    expect(user.content).toContain('YOU (Ayu): hi');
    expect(user.content).toContain('Bima: no');
    expect(user.content).toContain('MODERATOR: Kenapa?');
    expect(user.content).not.toContain('boom');
    expect(user.content).toContain('Closing statement');
  });
});
