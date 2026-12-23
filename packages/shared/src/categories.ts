/**
 * The fixed category list. The LLM is only allowed to answer with one of these ids
 * (it's an enum in the JSON schema), so a wrong guess is always a *valid* category
 * the user can fix with one tap — never free text we can't chart.
 */
export const CATEGORY_IDS = [
  "food",
  "groceries",
  "transport",
  "shopping",
  "bills",
  "rent",
  "entertainment",
  "health",
  "education",
  "travel",
  "personal",
  "gifts",
  "investments",
  "income",
  "other",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  emoji: string;
  /** Hex colour used in charts; chosen to stay distinguishable in a donut. */
  color: string;
}

export const DEFAULT_CATEGORIES: readonly CategoryMeta[] = [
  { id: "food", name: "Food & Dining", emoji: "🍔", color: "#F97316" },
  { id: "groceries", name: "Groceries", emoji: "🛒", color: "#84CC16" },
  { id: "transport", name: "Transport", emoji: "🚕", color: "#EAB308" },
  { id: "shopping", name: "Shopping", emoji: "🛍️", color: "#EC4899" },
  { id: "bills", name: "Bills & Utilities", emoji: "💡", color: "#06B6D4" },
  { id: "rent", name: "Rent", emoji: "🏠", color: "#8B5CF6" },
  { id: "entertainment", name: "Entertainment", emoji: "🎬", color: "#F43F5E" },
  { id: "health", name: "Health", emoji: "💊", color: "#10B981" },
  { id: "education", name: "Education", emoji: "📚", color: "#3B82F6" },
  { id: "travel", name: "Travel", emoji: "✈️", color: "#14B8A6" },
  { id: "personal", name: "Personal Care", emoji: "💇", color: "#D946EF" },
  { id: "gifts", name: "Gifts", emoji: "🎁", color: "#FB7185" },
  { id: "investments", name: "Investments", emoji: "📈", color: "#22C55E" },
  { id: "income", name: "Income", emoji: "💰", color: "#4ADE80" },
  { id: "other", name: "Other", emoji: "📦", color: "#94A3B8" },
];
