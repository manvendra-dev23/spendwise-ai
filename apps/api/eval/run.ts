/**
 * Live eval against the real model: `pnpm eval` (reads GEMINI_API_KEY from apps/api/.dev.vars)
 * Optional: GEMINI_MODEL, EVAL_DELAY_MS (default 4500, to stay inside free-tier RPM),
 * EVAL_ONLY=id1,id2. Prints per-field accuracy, latency, and every failure.
 * Run it after every prompt or model change and record the numbers in the build log.
 */
import fixtures from './fixtures.json';
import { createGeminiProvider } from '../src/llm/gemini';
import { parseExpense } from '../src/parse/parseExpense';
import { PROMPT_VERSION } from '../src/parse/prompt';
import { scoreCase, summarise, type CaseResult, type EvalCase } from './score';

declare const process: { env: Record<string, string | undefined>; exitCode?: number };

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error('Put GEMINI_API_KEY in apps/api/.dev.vars (gitignored; never commit it).');
const model = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
const delayMs = Number(process.env.EVAL_DELAY_MS ?? 4500);
const only = process.env.EVAL_ONLY?.split(',');

const provider = createGeminiProvider({ apiKey, model, timeoutMs: 20_000 });
const cases = (fixtures.cases as EvalCase[]).filter((c) => !only || only.includes(c.id));
const results: CaseResult[] = [];
const latencies: number[] = [];
let errors = 0;

for (const [index, testCase] of cases.entries()) {
  if (index > 0) await new Promise((r) => setTimeout(r, delayMs));
  const started = Date.now();
  try {
    const outcome = await parseExpense(provider, {
      transcript: testCase.transcript,
      now: `${fixtures.today}T13:00:00+05:30`,
      tz: fixtures.tz,
      currency: 'INR',
      locale: 'en-IN',
    });
    latencies.push(Date.now() - started);
    const result = scoreCase(testCase, outcome.response);
    results.push(result);
    const retry = outcome.attempts > 1 ? ' (retried)' : '';
    console.log(`${result.pass ? 'PASS' : 'FAIL'} ${testCase.id}${retry}`);
    for (const problem of result.problems) console.log(`     ${problem}`);
  } catch (error) {
    errors++;
    console.log(`ERR  ${testCase.id}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const sorted = [...latencies].sort((a, b) => a - b);
const pct = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
console.log(
  JSON.stringify(
    {
      model,
      promptVersion: PROMPT_VERSION,
      ...summarise(results),
      errors,
      p50Ms: pct(0.5),
      p95Ms: pct(0.95),
    },
    null,
    2,
  ),
);
if (errors > 0) process.exitCode = 1;
