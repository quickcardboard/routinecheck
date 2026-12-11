import { BUDGET_QUESTION, type Budget } from './budget';
import { realFor } from '../../data/realProducts';
/**
 * Hair questionnaire → routine of product TYPES and ingredients to look for.
 * Deterministic and deliberately mainstream: no product database for hair yet.
 */

export type CurlPattern = 'straight' | 'wavy' | 'curly' | 'coily';
export type Thickness = 'fine' | 'medium' | 'thick';
export type HairLength = 'short' | 'medium' | 'long';
export type Scalp = 'oily' | 'normal' | 'dry' | 'flaky';
export type HairConcern = 'frizz' | 'damage' | 'color' | 'volume' | 'thinning' | 'heat';

export interface HairAnswers {
  pattern: CurlPattern;
  /** Optional only for profiles saved before this question existed. */
  length?: HairLength;
  thickness: Thickness;
  scalp: Scalp;
  concerns: HairConcern[];
  /** What they usually spend: ranks the product options. */
  budget?: Budget;
}

export interface HairStep {
  step: string;
  /** Sample product that fits this step (loaded into the Hair tab). */
  productId: string;
  /** Part of every wash day (weekly/alternate steps aren't loaded). */
  everyWash: boolean;
  lookFor: string;
  avoid?: string;
  frequency: string;
}

export interface HairRecommendation {
  washFrequency: string;
  steps: HairStep[];
  notes: string[];
}

export const HAIR_QUESTIONS = {
  pattern: {
    q: 'When your hair air-dries, it’s…',
    options: [
      { value: 'straight', label: 'Straight' },
      { value: 'wavy', label: 'Wavy (S-shapes)' },
      { value: 'curly', label: 'Curly (loops/ringlets)' },
      { value: 'coily', label: 'Coily (tight coils/zig-zags)' },
    ],
  },
  length: {
    q: 'How long is your hair?',
    options: [
      { value: 'short', label: 'Short (above the chin)' },
      { value: 'medium', label: 'Medium (chin to shoulders)' },
      { value: 'long', label: 'Long (past the shoulders)' },
    ],
  },
  thickness: {
    q: 'A single strand between your fingers feels…',
    options: [
      { value: 'fine', label: 'Barely there (fine)' },
      { value: 'medium', label: 'Like thread (medium)' },
      { value: 'thick', label: 'Coarse and strong (thick)' },
    ],
  },
  scalp: {
    q: 'A day after washing, your scalp is…',
    options: [
      { value: 'oily', label: 'Greasy at the roots' },
      { value: 'normal', label: 'Comfortable, not greasy' },
      { value: 'dry', label: 'Tight or itchy' },
      { value: 'flaky', label: 'Flaky / dandruff' },
    ],
  },
  concerns: {
    q: 'Anything else going on? (pick any)',
    options: [
      { value: 'frizz', label: 'Frizz' },
      { value: 'damage', label: 'Breakage / split ends' },
      { value: 'color', label: 'Color-treated / bleached' },
      { value: 'volume', label: 'Want more volume' },
      { value: 'heat', label: 'I heat-style often' },
      { value: 'thinning', label: 'Thinning / shedding' },
    ],
  },
  budget: BUDGET_QUESTION,
} as const;

export function recommendHairRoutine(a: HairAnswers): HairRecommendation {
  const has = (c: HairConcern) => a.concerns.includes(c);
  const textured = a.pattern === 'curly' || a.pattern === 'coily';
  const steps: HairStep[] = [];
  const notes: string[] = [];
  const shortFine = a.length === 'short' && a.thickness === 'fine' && !textured;

  // ---------- Wash frequency ----------
  const washFrequency =
    a.scalp === 'oily' && !textured
      ? 'Every 1–2 days'
      : a.pattern === 'coily'
        ? 'Once a week (up to every 10 days)'
        : textured || a.scalp === 'dry'
          ? '2–3 times a week'
          : 'Every 2–3 days';

  // ---------- Shampoo ----------
  if (a.scalp === 'flaky') {
    steps.push({
      step: 'Anti-dandruff shampoo',
      productId: 'ad-shampoo',
      everyWash: true,
      lookFor: 'Zinc pyrithione, ketoconazole or selenium sulfide. Leave on the scalp 3–5 minutes before rinsing.',
      frequency: '2–3× a week, alternating with your regular shampoo',
    });
  }
  steps.push({
    step: a.scalp === 'flaky' ? 'Regular shampoo (other wash days)' : 'Shampoo',
    productId: textured || has('color') || a.scalp === 'dry' || !(a.scalp === 'oily' || has('volume')) ? 'sf-shampoo' : 'volume-shampoo',
    everyWash: a.scalp !== 'flaky',
    lookFor:
      textured || has('color') || a.scalp === 'dry'
        ? 'Sulfate-free, gentle cleansers (e.g. cocamidopropyl betaine, sodium cocoyl isethionate). Focus on the scalp, not the lengths.'
        : a.scalp === 'oily' || a.thickness === 'fine'
          ? 'Lightweight or “volumizing” shampoo; a gentle sulfate shampoo is fine for oily roots.'
          : 'A gentle, everyday shampoo. Massage into the scalp; let suds rinse through the ends.',
    avoid: textured || has('color') ? 'Sulfates (SLS/SLES) that strip moisture and fade color.' : undefined,
    frequency: washFrequency,
  });

  if (a.scalp === 'oily' || has('volume')) {
    steps.push({
      step: 'Clarifying shampoo',
      productId: 'clarifying-shampoo',
      everyWash: false,
      lookFor: 'A clarifying shampoo to remove product and oil build-up.',
      avoid: has('color') ? 'Using it more than every 2 weeks on colored hair.' : undefined,
      frequency: 'Once every 1–2 weeks',
    });
  }

  // ---------- Conditioner ----------
  steps.push({
    step: shortFine ? 'Light conditioner (optional)' : 'Conditioner',
    productId: a.thickness === 'fine' && !textured ? 'light-conditioner' : 'rich-conditioner',
    everyWash: true,
    lookFor:
      shortFine
        ? 'Short, fine hair can skip it, but a little lightweight conditioner on the ends keeps them soft and tangle-free.'
        : a.thickness === 'fine' && !textured
        ? 'Lightweight conditioner on mid-lengths to ends only.'
        : textured || a.thickness === 'thick'
          ? 'Rich, slippy conditioner (fatty alcohols like cetearyl alcohol, shea butter). Detangle with fingers or a wide-tooth comb while it’s in.'
          : 'Conditioner on mid-lengths to ends; rinse with cool water.',
    avoid: a.thickness === 'fine' ? 'Heavy butters and oils at the roots.' : undefined,
    frequency: 'Every wash',
  });

  // ---------- Treatments ----------
  if (has('damage') || has('color') || has('heat')) {
    steps.push({
      step: 'Repair mask / bond treatment',
      productId: 'protein-mask',
      everyWash: false,
      lookFor: 'Bond-building treatment or a mask with proteins (hydrolyzed keratin, wheat protein) to strengthen damaged strands.',
      avoid: 'Overdoing protein — if hair turns stiff or straw-like, switch to a moisture mask.',
      frequency: 'Once a week',
    });
  } else if (textured || a.scalp === 'dry') {
    steps.push({
      step: 'Deep-conditioning mask',
      productId: 'moisture-mask',
      everyWash: false,
      lookFor: 'Moisturizing mask (glycerin, aloe, shea, oils). Leave 10–20 min, ideally with gentle heat.',
      frequency: 'Once a week',
    });
  }

  // ---------- Leave-in & styling ----------
  if (textured || has('frizz')) {
    steps.push({
      step: 'Leave-in conditioner',
      productId: textured ? 'leave-in-cream' : 'leave-in-spray',
      everyWash: true,
      lookFor: 'Leave-in on soaking-wet hair to lock in moisture and reduce frizz.',
      frequency: 'Every wash day',
    });
  }
  if (textured) {
    steps.push({
      step: a.pattern === 'coily' ? 'Cream + oil (LOC method)' : 'Curl cream or gel',
      productId: a.pattern === 'coily' ? 'curl-cream' : 'curl-gel',
      everyWash: true,
      lookFor:
        a.pattern === 'coily'
          ? 'Layer Leave-in → Oil → Cream to seal moisture. Define with a styling cream.'
          : 'Curl cream for softness or gel for hold. Scrunch in on wet hair, then air-dry or diffuse.',
      avoid: 'Brushing curls dry; drying alcohols (alcohol denat.) high on the ingredient list.',
      frequency: 'Every wash day',
    });
  } else if (has('volume')) {
    steps.push({
      step: 'Root-lift spray or mousse',
      productId: 'volume-mousse',
      everyWash: true,
      lookFor: 'Lightweight volumizing mousse at the roots before blow-drying.',
      frequency: 'When styling',
    });
  }
  if (has('heat')) {
    steps.push({
      step: 'Heat protectant',
      productId: 'heat-protectant',
      everyWash: true,
      lookFor: 'Heat protectant spray before any blow-dryer, straightener or curling iron. Keep tools under ~185°C / 365°F.',
      frequency: 'Every time you heat-style',
    });
  }
  if ((a.thickness !== 'fine' || has('damage') || a.length === 'long') && !(a.scalp === 'oily' && a.thickness === 'fine') && !shortFine) {
    steps.push({
      step: 'Hair oil / serum (ends)',
      productId: 'argan-oil',
      everyWash: true,
      lookFor: 'A few drops of a light oil or silicone serum on the ends to smooth and protect.',
      avoid: a.thickness === 'fine' ? 'Applying near the roots — it will weigh fine hair down.' : undefined,
      frequency: 'After styling, as needed',
    });
  }

  // ---------- Notes ----------
  if (has('thinning')) {
    notes.push('Noticeable thinning or shedding can have medical causes (hormones, iron, thyroid, stress). Please see a dermatologist — products alone can’t fix it.');
  }
  if (a.length === 'long') notes.push('The ends of long hair are years old. Detangle from the bottom up, and trim every 3–4 months to stop splits travelling up.');
  if (textured) notes.push('Sleep on a satin/silk pillowcase or bonnet to reduce frizz and breakage.');
  if (has('color')) notes.push('Wash with lukewarm or cool water — hot water fades color faster.');
  if (a.scalp === 'flaky') notes.push('If flaking doesn’t improve after 4 weeks of anti-dandruff shampoo, check with a dermatologist.');

  // Recommend the real product that stands in for each sample formula.
  return { washFrequency, steps: steps.map((s) => ({ ...s, productId: realFor(s.productId) })), notes };
}

/** The every-wash steps as a wash-day routine (sample product ids, in order). */
export function hairRecommendationToRoutine(rec: HairRecommendation, order: (id: string) => number): string[] {
  return rec.steps
    .filter((s) => s.everyWash)
    .map((s) => s.productId)
    .sort((a, b) => order(a) - order(b));
}
