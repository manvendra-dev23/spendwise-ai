import { ParseResponse, type ParseRequest, type ParsedExpense } from '@spendwise/shared';
import { ApiError, describeZodError } from '../errors';
import { ProviderError, type ChatMessage, type LLMProvider } from '../llm/provider';
import { isValidTimeZone, localDateIn } from './dates';
import { PARSE_RESPONSE_JSON_SCHEMA } from './jsonSchema';
import { buildUserMessage, SYSTEM_PROMPT } from './prompt';

const MAX_ATTEMPTS = 2;

export interface ParseOutcome {
  response: ParseResponse;
  attempts: number;
  /** Fixes we applied after validation (logged, useful in evals). */
  adjustments: string[];
}

type Validation = { ok: true; value: ParseResponse } | { ok: false; reason: string };

export function validateModelOutput(raw: string): Validation {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'output was not valid JSON' };
  }
  const result = ParseResponse.safeParse(json);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, reason: describeZodError(result.error) };
}

/**
 * Business rules the schema can't express. Applied after Zod, so inputs are
 * well-typed; every change is recorded.
 */
export function postProcess(
  response: ParseResponse,
  today: string,
): { response: ParseResponse; adjustments: string[] } {
  const adjustments: string[] = [];
  if (!response.isExpense || response.expenses.length === 0) {
    return { response: { isExpense: false, expenses: [] }, adjustments };
  }

  const expenses = response.expenses.map((expense, index): ParsedExpense => {
    const fixed = { ...expense };
    if (fixed.date > today) {
      // ISO dates compare correctly as strings.
      adjustments.push(`#${index}: future date ${fixed.date} -> ${today}`);
      fixed.date = today;
      fixed.confidence = Math.min(fixed.confidence, 0.5);
    }
    // Keep type and category consistent (the app derives one from the other too).
    if (fixed.category === 'income' && fixed.type !== 'income') {
      adjustments.push(`#${index}: income category -> income type`);
      fixed.type = 'income';
    } else if (fixed.type === 'income' && fixed.category !== 'income') {
      adjustments.push(`#${index}: income type -> income category`);
      fixed.category = 'income';
    }
    fixed.amount = Math.round(fixed.amount * 100) / 100;
    fixed.currency = fixed.currency.toUpperCase();
    fixed.merchant = fixed.merchant?.trim() || null;
    fixed.note = fixed.note?.trim() || null;
    return fixed;
  });

  return { response: { isExpense: true, expenses }, adjustments };
}

/**
 * Transcript -> validated transactions. The model is untrusted: its output is
 * parsed and Zod-validated; on failure we retry ONCE, telling the model what was
 * wrong (cheap, fixes most glitches), then give up with a retryable 502 so the
 * app can fall back to manual entry instead of saving garbage.
 */
export async function parseExpense(
  provider: LLMProvider,
  request: ParseRequest,
): Promise<ParseOutcome> {
  if (!isValidTimeZone(request.tz)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'tz: unknown time zone');
  }
  const today = localDateIn(request.tz, new Date(request.now));
  const messages: ChatMessage[] = [
    {
      role: 'user',
      text: buildUserMessage({
        transcript: request.transcript,
        today,
        currency: request.currency,
        locale: request.locale,
      }),
    },
  ];

  let lastReason = '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let raw: string;
    try {
      raw = await provider.complete({
        system: SYSTEM_PROMPT,
        messages,
        jsonSchema: PARSE_RESPONSE_JSON_SCHEMA,
      });
    } catch (error) {
      // An empty answer is a model glitch like invalid JSON: worth the one retry.
      if (error instanceof ProviderError && error.kind === 'empty' && attempt < MAX_ATTEMPTS) {
        lastReason = 'empty output';
        continue;
      }
      throw error;
    }

    const validation = validateModelOutput(raw);
    if (validation.ok) {
      const { response, adjustments } = postProcess(validation.value, today);
      return { response, attempts: attempt, adjustments };
    }
    lastReason = validation.reason;
    messages.push(
      { role: 'model', text: raw.slice(0, 4000) },
      {
        role: 'user',
        text: `That output was invalid (${validation.reason}). Reply again with only JSON that matches the schema.`,
      },
    );
  }

  console.warn(`parse failed after ${MAX_ATTEMPTS} attempts: ${lastReason}`);
  throw new ApiError(
    502,
    'AI_INVALID_OUTPUT',
    "Couldn't understand that one. Try again or add it manually.",
    true,
  );
}
