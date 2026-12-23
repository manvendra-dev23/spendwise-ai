import { CATEGORY_IDS } from '@spendwise/shared';

const nullableString = { type: ['string', 'null'] };

/**
 * The JSON Schema we hand to the model (structured output). Hand-written rather
 * than generated from Zod: providers support only a subset of JSON Schema, and
 * an explicit literal is easy to review. A test keeps it in sync with the Zod
 * `ParsedExpense` shape, which remains the real source of truth (we always
 * re-validate the output with Zod).
 */
export const PARSE_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    isExpense: {
      type: 'boolean',
      description: 'false when the text is not about spending or receiving money',
    },
    expenses: {
      type: 'array',
      maxItems: 10,
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['expense', 'income'] },
          amount: { type: 'number', minimum: 0, description: 'major units, e.g. 450.5' },
          currency: { type: 'string', description: 'ISO 4217 code, e.g. INR' },
          category: { type: 'string', enum: [...CATEGORY_IDS] },
          merchant: nullableString,
          note: nullableString,
          date: { type: 'string', format: 'date', description: 'local date, YYYY-MM-DD' },
          paymentMethod: {
            anyOf: [{ type: 'string', enum: ['upi', 'cash', 'card', 'other'] }, { type: 'null' }],
          },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
        },
        required: [
          'type',
          'amount',
          'currency',
          'category',
          'merchant',
          'note',
          'date',
          'paymentMethod',
          'confidence',
        ],
        additionalProperties: false,
      },
    },
  },
  required: ['isExpense', 'expenses'],
  additionalProperties: false,
} as const satisfies Record<string, unknown>;
