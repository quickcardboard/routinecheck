/** What someone usually spends on a product (asked at the end of both quizzes). */
export type Budget = 'value' | 'mid' | 'splurge';

/** Price level: $ drugstore, $$ mid-range, $$$ prestige (typical shelf price for the brand). */
export type Tier = 1 | 2 | 3;

export const BUDGET_TIER: Record<Budget, Tier> = { value: 1, mid: 2, splurge: 3 };
export const TIER_LABEL: Record<Tier, string> = { 1: '$', 2: '$$', 3: '$$$' };

export const BUDGET_QUESTION = {
  q: 'What do you usually spend on a product?',
  options: [
    { value: 'value', label: 'Best value' },
    { value: 'mid', label: 'Mid-range' },
    { value: 'splurge', label: 'Treat myself' },
  ],
} as const;
