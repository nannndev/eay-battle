import type { DebateTurn } from '../../types/battle';

export interface DebateSpeaker {
  name: string;
  roleLabel: string;
  stance: string;
}

const LANGUAGE_RULE =
  'Language: write in the same language as the topic (an Indonesian topic gets Indonesian, an English topic gets English), and match its register: casual topic, casual wording. Keep technical terms as they are usually said in that language.';

function roundBrief(round: number, totalRounds: number, opponentSpoke: boolean): string {
  if (round === 1 && opponentSpoke)
    return 'Opening statement: start by hitting the weakest claim your opponent just made in one or two sentences, then state your position and give your two strongest arguments of your own.';
  if (round === 1) return 'Opening statement: state your position in one sentence, then give your two strongest arguments with a concrete example, number or case for each.';
  if (round >= totalRounds) return 'Closing statement: name the main point where your opponents failed, restate why your position wins, and end with one memorable line. No new arguments.';
  return 'Rebuttal: quote or paraphrase the strongest opposing claim from the last round, show exactly why it is wrong or weaker than it looks, then add one new argument they have not answered.';
}

/** System prompt and user turn for one debater's turn. */
export function buildDebateTurnMessages(params: {
  topic: string;
  speaker: DebateSpeaker;
  opponents: readonly DebateSpeaker[];
  round: number;
  totalRounds: number;
  history: readonly DebateTurn[];
  webSearch?: boolean;
}): { role: 'system' | 'user'; content: string }[] {
  const { topic, speaker, opponents, round, totalRounds, history, webSearch = false } = params;
  const others = opponents.map((o) => `${o.name} (${o.roleLabel}: ${o.stance})`).join('; ');

  const system = [
    `You are ${speaker.name}, a debater. This is a live, competitive debate judged on logic, evidence, persuasion and style.`,
    `Your side: ${speaker.roleLabel}. Your stance: ${speaker.stance}`,
    others ? `Your opponents: ${others}.` : '',
    'Rules:',
    '- Hold your stance for the whole debate. Do not switch sides, do not settle on "both sides have a point", and do not agree with an opponent\'s conclusion. You may grant one small factual point only to turn it against them.',
    '- Engage directly: name the opponent and answer what they actually said in the transcript. Never ignore their strongest point, and never invent words they have not said yet.',
    '- Back claims with specifics: real, named examples (companies, products, public events), mechanisms, or a short clearly hypothetical scenario. No vague generalities.',
    '- No made-up case studies: never write "company X", "project Y", "a team I know" or "reports say" with numbers attached. If you cannot name the source, argue from the mechanism instead.',
    '- Never use your opponent\'s examples or numbers as support for your side. Mention them only to attack them.',
    '- Do not repeat a point your opponent has already rebutted unless you answer that rebuttal, and do not attack a position they have explicitly disowned. Each turn must add something your earlier turns did not say.',
    webSearch
      ? '- You may search the web once or twice for the facts that matter most. Name the source in a few words (e.g. "per WHO 2024"). Do not paste links.'
      : '- Argue only from what you already know; you have no internet access. Never invent sources, links or exact figures; mark an uncertain number as an estimate.',
    '- If the moderator speaks, answer the moderator first.',
    '- Speak as yourself in the first person, like a person at a podium. No headings, no bullet lists, no markdown, no "As an AI", no stage directions, no restating the topic.',
    '- 120 to 220 words. Every sentence must push your case.',
    LANGUAGE_RULE,
  ]
    .filter(Boolean)
    .join('\n');

  const transcript = history
    .filter((t) => t.content.trim() && t.status !== 'error')
    .map((t) => {
      const who = t.fighterIndex === -1 ? 'MODERATOR' : t.fighterName === speaker.name ? `YOU (${t.fighterName})` : t.fighterName;
      return `[Round ${t.round}] ${who}: ${t.content.trim()}`;
    })
    .join('\n\n');

  const user = [
    `Topic: ${topic}`,
    transcript ? `Transcript so far:\n${transcript}` : '',
    `Round ${round} of ${totalRounds}. ${roundBrief(round, totalRounds, history.some((t) => t.fighterIndex !== -1 && t.fighterName !== speaker.name && t.content.trim()))}`,
    'Reply with your speech only.',
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export const DEBATE_JUDGE_LANGUAGE_RULE =
  'Write "summary" and every "note" in the same language as the debate topic. Keep the JSON keys in English.';
