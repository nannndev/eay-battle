import type { BenchmarkEvaluator, BenchmarkSuite } from '../../types/battle';

export interface EvaluationOutcome {
  status: 'pass' | 'partial' | 'fail';
  score: number;
  pass: boolean;
  reason: string;
}

export function evaluateDeterministic(
  output: string,
  evaluator: BenchmarkEvaluator
): EvaluationOutcome | null {
  const trimmed = output.trim();

  switch (evaluator.type) {
    case 'exact_match': {
      const target = (evaluator.expected ?? '').trim();
      const pass = trimmed.toLowerCase() === target.toLowerCase();
      return {
        status: pass ? 'pass' : 'fail',
        score: pass ? 10 : 0,
        pass,
        reason: pass ? 'Exact match satisfied.' : `Expected "${target}", got "${trimmed.slice(0, 60)}".`,
      };
    }

    case 'contains': {
      const target = (evaluator.expected ?? '').trim();
      const pass = trimmed.toLowerCase().includes(target.toLowerCase());
      return {
        status: pass ? 'pass' : 'fail',
        score: pass ? 10 : 2,
        pass,
        reason: pass ? `Output contains "${target}".` : `Missing expected substring "${target}".`,
      };
    }

    case 'regex': {
      const pattern = evaluator.pattern ?? '';
      try {
        const re = new RegExp(pattern, 'i');
        const pass = re.test(trimmed);
        return {
          status: pass ? 'pass' : 'fail',
          score: pass ? 10 : 0,
          pass,
          reason: pass ? `Matched regex /${pattern}/i.` : `Did not match regex /${pattern}/i.`,
        };
      } catch {
        return {
          status: 'fail',
          score: 0,
          pass: false,
          reason: `Invalid regex pattern: ${pattern}`,
        };
      }
    }

    case 'json_schema': {
      const hasFences = /```/.test(trimmed);
      const cleaned = trimmed
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();

      try {
        const parsed = JSON.parse(cleaned) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return { status: 'fail', score: 2, pass: false, reason: 'JSON root must be an object.' };
        }
        const required = evaluator.requiredKeys ?? [];
        const missing = required.filter((k) => !(k in parsed));
        if (missing.length > 0) {
          return {
            status: 'partial',
            score: Math.max(2, Math.round(((required.length - missing.length) / Math.max(1, required.length)) * 8)),
            pass: false,
            reason: `Missing required keys: ${missing.join(', ')}.`,
          };
        }
        if (hasFences) {
          return {
            status: 'partial',
            score: 8,
            pass: true,
            reason: 'Valid JSON keys, but wrapped in markdown code fences.',
          };
        }
        return {
          status: 'pass',
          score: 10,
          pass: true,
          reason: `Valid raw JSON with all ${required.length} required keys.`,
        };
      } catch {
        return {
          status: 'fail',
          score: 0,
          pass: false,
          reason: 'Output is not valid JSON.',
        };
      }
    }

    case 'tool_assertion': {
      const expectedTool = (evaluator.expectedTool ?? '').toLowerCase();
      const lower = trimmed.toLowerCase();
      const mentionsTool = expectedTool.length > 0 && lower.includes(expectedTool);
      const hasJsonArgs = /\{[\s\S]*"[\w]+"[\s\S]*\}/.test(trimmed);
      if (mentionsTool && hasJsonArgs) {
        return {
          status: 'pass',
          score: 10,
          pass: true,
          reason: `Emitted tool call "${evaluator.expectedTool}" with structured arguments.`,
        };
      }
      if (mentionsTool) {
        return {
          status: 'partial',
          score: 6,
          pass: false,
          reason: `Referenced "${evaluator.expectedTool}" without structured JSON arguments.`,
        };
      }
      return {
        status: 'fail',
        score: 0,
        pass: false,
        reason: `Expected tool "${evaluator.expectedTool}" was not invoked.`,
      };
    }

    case 'llm_judge':
      return null;
  }
}

export function parseBenchmarkJudgeResponse(raw: string): EvaluationOutcome {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as { score?: number; pass?: boolean; reason?: string };
      const score = Math.max(0, Math.min(10, Number(parsed.score ?? 5)));
      const pass = typeof parsed.pass === 'boolean' ? parsed.pass : score >= 7;
      return {
        status: pass ? 'pass' : score >= 5 ? 'partial' : 'fail',
        score: Number(score.toFixed(1)),
        pass,
        reason: String(parsed.reason ?? 'Scored by AI judge.'),
      };
    } catch {
      // fall through
    }
  }
  return {
    status: 'partial',
    score: 6,
    pass: false,
    reason: 'Judge response could not be parsed cleanly.',
  };
}

export const BUILTIN_BENCHMARK_SUITES: BenchmarkSuite[] = [
  {
    id: 'fullstack-dev-v1',
    name: 'Full-Stack Developer Eval',
    version: '1.0',
    description: 'Strict JSON extraction, React race-condition bugfix, tool-call schema adherence, and concise deduction.',
    judgeModel: 'auto/reasoning',
    tasks: [
      {
        id: 'strict-json-extract',
        title: 'Strict JSON Extraction',
        category: 'instruction',
        prompt:
          'Extract {"name", "role", "skills": []} from: "Rina is a Staff Rust Engineer working with Tokio, SQLite, and WebAssembly." Return valid JSON only with no markdown fences.',
        evaluator: { type: 'json_schema', requiredKeys: ['name', 'role', 'skills'] },
      },
      {
        id: 'react-effect-race',
        title: 'React useEffect Race Fix',
        category: 'coding',
        prompt:
          'Fix the async race condition in a React useEffect that fetches `/api/user/${id}` using AbortController and explain in 2 sentences.',
        evaluator: {
          type: 'llm_judge',
          rubric: 'Correct AbortController cleanup, signal passed to fetch, concise explanation.',
        },
      },
      {
        id: 'tool-call-grep',
        title: 'Tool-Call Schema Adherence',
        category: 'tool_calling',
        prompt:
          'You have tools `eay_project/find_files` and `eay_project/grep`. Emit a single JSON tool call to search for all `.tsx` files mentioning `ProviderIcon`.',
        evaluator: { type: 'tool_assertion', expectedTool: 'grep' },
      },
      {
        id: 'rate-limit-math',
        title: 'Token Bucket Deduction',
        category: 'reasoning',
        prompt:
          'A token bucket starts full with 60 tokens, refills at 10 tokens/sec, and receives a burst of 25 requests/sec. After how many full seconds is the bucket first empty? Reply with the exact number and unit (e.g., "4 seconds").',
        evaluator: { type: 'contains', expected: '4 seconds' },
      },
    ],
  },
  {
    id: 'instruction-precision-v1',
    name: 'Instruction & Format Precision',
    version: '1.0',
    description: 'Evaluates strict adherence to formatting rules, regex constraints, and Bahasa Indonesia fluency.',
    judgeModel: 'auto/reasoning',
    tasks: [
      {
        id: 'semver-regex',
        title: 'Strict SemVer Output',
        category: 'instruction',
        prompt: 'Bump version 2.4.9 by one minor release and output ONLY the semantic version string.',
        evaluator: { type: 'regex', pattern: '^2\\.5\\.0$' },
      },
      {
        id: 'id-summary-json',
        title: 'Bahasa Indonesia JSON',
        category: 'instruction',
        prompt:
          'Ringkas kalimat ini ke JSON mentah tanpa markdown dengan key "judul" dan "ringkasan": "eay-gateway menyatukan banyak model AI dalam satu endpoint lokal yang cepat."',
        evaluator: { type: 'json_schema', requiredKeys: ['judul', 'ringkasan'] },
      },
      {
        id: 'needle-recall',
        title: 'Context Needle Retrieval',
        category: 'long_context',
        prompt:
          'Log excerpt: [09:01] init ok [09:02] route=us-west [09:03] failover_code=KESTREL-419 [09:04] retry ok. What is the exact failover_code?',
        evaluator: { type: 'contains', expected: 'KESTREL-419' },
      },
    ],
  },
];
