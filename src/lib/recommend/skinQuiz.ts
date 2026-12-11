import { BUDGET_QUESTION, type Budget } from './budget';
import { catalogById } from '../../data/catalog';
import { realFor } from '../../data/realProducts';
import { CATEGORY_LABEL, type Product, type ProductCategory } from '../engine/types';

export type SkinType = 'oily' | 'dry' | 'combination' | 'normal';
export type SkinConcern =
  | 'acne'
  | 'dark_spots'
  | 'aging'
  | 'redness'
  | 'texture'
  | 'pores'
  | 'dullness'
  | 'dehydrated';
export type Experience = 'beginner' | 'some' | 'experienced';

export type MakeupItem = 'base' | 'concealer' | 'powder' | 'blush' | 'setting';

export interface SkinAnswers {
  skinType: SkinType;
  sensitive: boolean;
  concerns: SkinConcern[];
  experience: Experience;
  /** Wears any face makeup most days. */
  wearsMakeup: boolean;
  /** Which face makeup. Optional only for answers saved before this question (then foundation if wearsMakeup). */
  makeup?: MakeupItem[];
  minimal: boolean;
  /** Pregnant, trying or breastfeeding. Optional only for answers saved before this question. */
  pregnant?: boolean;
  /** What they usually spend: ranks the product options. */
  budget?: Budget;
}

export interface RecommendedStep {
  category: ProductCategory;
  label: string;
  lookFor: string;
  avoid?: string;
  frequency?: string;
  productId: string;
}

export interface SkinRecommendation {
  am: RecommendedStep[];
  pm: RecommendedStep[];
  notes: string[];
}

export const SKIN_QUESTIONS = {
  skinType: {
    q: 'By midday, your skin usually feels…',
    options: [
      { value: 'oily', label: 'Shiny all over' },
      { value: 'combination', label: 'Shiny T-zone, normal/dry cheeks' },
      { value: 'dry', label: 'Tight, flaky or rough' },
      { value: 'normal', label: 'Comfortable, not shiny' },
    ],
  },
  sensitive: {
    q: 'Does your skin often sting, burn or turn red from new products?',
    options: [
      { value: true, label: 'Yes, it’s sensitive' },
      { value: false, label: 'Rarely' },
    ],
  },
  concerns: {
    q: 'What do you want to work on? (pick up to 3)',
    options: [
      { value: 'acne', label: 'Breakouts' },
      { value: 'dark_spots', label: 'Dark spots / marks' },
      { value: 'aging', label: 'Fine lines' },
      { value: 'redness', label: 'Redness' },
      { value: 'texture', label: 'Bumpy texture' },
      { value: 'pores', label: 'Large pores' },
      { value: 'dullness', label: 'Dullness' },
      { value: 'dehydrated', label: 'Dehydration' },
    ],
  },
  experience: {
    q: 'How familiar are you with actives (retinol, acids)?',
    options: [
      { value: 'beginner', label: 'New to them' },
      { value: 'some', label: 'Tried a few' },
      { value: 'experienced', label: 'Use them regularly' },
    ],
  },
  makeup: {
    q: 'Which face makeup do you wear most days? Pick all that apply, or skip if none.',
    options: [
      { value: 'base', label: 'Foundation or skin tint' },
      { value: 'concealer', label: 'Concealer' },
      { value: 'powder', label: 'Powder' },
      { value: 'blush', label: 'Blush or bronzer' },
      { value: 'setting', label: 'Setting spray' },
    ],
  },
  minimal: {
    q: 'How many steps do you want?',
    options: [
      { value: true, label: 'Keep it minimal' },
      { value: false, label: 'Full routine' },
    ],
  },
  pregnant: {
    q: 'Are you pregnant, trying to conceive or breastfeeding?',
    options: [
      { value: true, label: 'Yes' },
      { value: false, label: 'No' },
    ],
  },
  budget: BUDGET_QUESTION,
} as const;

const step = (
  productId: string,
  lookFor: string,
  extra: Partial<Pick<RecommendedStep, 'avoid' | 'frequency' | 'label'>> = {},
): RecommendedStep => {
  // Recommend the real product that stands in for this sample formula.
  const id = realFor(productId);
  const p = catalogById(id) as Product;
  const label = extra.label ?? (p.category === 'serum_water' ? 'Serum' : CATEGORY_LABEL[p.category]);
  return { category: p.category, lookFor, productId: id, ...extra, label };
};

/**
 * Deterministic routine builder. Design principle: at most ONE strong active
 * per routine, retinoids/acids only at night, SPF every morning, sunscreen
 * base matched to makeup base to avoid pilling.
 */
/** Which face makeup someone wears (answers saved before the makeup question: foundation if they wore makeup). */
export const makeupOf = (a: SkinAnswers): MakeupItem[] => a.makeup ?? (a.wearsMakeup ? ['base'] : []);

export function recommendSkinRoutine(a: SkinAnswers): SkinRecommendation {
  const has = (c: SkinConcern) => a.concerns.includes(c);
  const dryish = a.skinType === 'dry' || has('dehydrated');
  const oilyish = a.skinType === 'oily' || a.skinType === 'combination';
  const notes: string[] = [];
  const am: RecommendedStep[] = [];
  const pm: RecommendedStep[] = [];

  // ---------- Cleanser ----------
  const cleanser =
    a.sensitive || a.skinType === 'dry'
      ? step('cream-cleanser', 'Creamy, fragrance-free, non-foaming. Ceramides or glycerin.', {
          avoid: 'Sulfates (SLS), strong fragrance, scrubs.',
        })
      : has('acne') && oilyish
        ? step('bha-cleanser', 'Salicylic acid (BHA) cleanser to keep pores clear.', {
            avoid: 'Harsh scrubs and alcohol-heavy toners.',
          })
        : step('gel-cleanser', 'Gentle gel cleanser, pH-balanced, low fragrance.', {
            avoid: 'Sulfates (SLS) that leave skin squeaky-tight.',
          });

  // ---------- Moisturizer & sunscreen ----------
  const moisturizer =
    dryish || a.sensitive || has('redness')
      ? step('barrier-cream', 'Ceramides, cholesterol, glycerin — barrier-repairing cream.')
      : step('gel-cream', 'Lightweight, oil-free gel cream. Niacinamide is a bonus.');

  const sunscreen =
    a.sensitive || has('redness')
      ? step('mineral-spf', 'Broad-spectrum SPF 30+ with zinc oxide (gentlest on reactive skin).')
      : a.wearsMakeup && oilyish
        ? step('silicone-spf', 'Broad-spectrum SPF 30+ with a matte, silicone finish that grips makeup.')
        : step('chemical-spf', 'Broad-spectrum SPF 30+, lightweight fluid — something you’ll wear daily.');

  // ---------- AM treatment (antioxidant / soothing) ----------
  let amSerum: RecommendedStep | null = null;
  if (has('dark_spots') || has('dullness') || has('aging')) {
    amSerum =
      a.sensitive || a.experience === 'beginner'
        ? step('vitc-gentle', 'Gentle vitamin C derivative (sodium ascorbyl phosphate) for brightening.')
        : step('vitc-serum', 'L-Ascorbic Acid 10–20% with vitamin E + ferulic acid.', {
            avoid: 'Using it in the same routine as copper peptides.',
          });
  } else if (has('acne') || has('pores') || oilyish) {
    amSerum = step('niacinamide-serum', 'Niacinamide 5–10% for oil control and pores.');
  } else if (dryish) {
    // A hydrating essence rather than a gel-heavy HA serum: fewer film-formers
    // means less pilling under sunscreen and makeup.
    amSerum = step('hydrating-toner', 'Hydrating essence on damp skin (glycerin, panthenol, a little HA).');
  }

  am.push(cleanser);
  if (amSerum && !a.minimal) am.push(amSerum);
  am.push(moisturizer);
  am.push(sunscreen);

  // ---------- Makeup: match base to sunscreen ----------
  const mk = makeupOf(a);
  const spfBase = catalogById(sunscreen.productId)!.baseType;
  if (mk.includes('base')) {
    if (spfBase === 'silicone') {
      if (!a.minimal) am.push(step('silicone-primer', 'Silicone primer — matches your silicone sunscreen.', { label: 'Primer (optional)' }));
      am.push(step('silicone-foundation', 'Silicone-based foundation (dimethicone / cyclopentasiloxane near the top) to avoid pilling over your SPF.', { label: 'Foundation' }));
      notes.push('Your sunscreen is silicone-based, so we matched silicone makeup on top — water-based makeup is the #1 cause of pilling over silicone SPF.');
    } else {
      am.push(step('water-foundation', 'Water-based skin tint (water first, no silicones in the top 5). Let SPF set 2 minutes first.', { label: 'Skin tint' }));
    }
  }
  if (mk.includes('concealer')) {
    // Matched to what's under it, like foundation: most liquid concealers are silicone-based.
    am.push(
      spfBase === 'silicone'
        ? step('silicone-concealer', 'Silicone-based concealer, to match your silicone sunscreen. Dab it on where you need it.', { label: 'Concealer' })
        : step('water-concealer', 'Water-based concealer (no silicones near the top), to match your sunscreen. Pat, don’t rub.', { label: 'Concealer' }),
    );
  }
  // Cream blush before powder, powder blush after it.
  const powderBlush = oilyish || a.skinType === 'normal' && mk.includes('powder');
  if (mk.includes('blush') && !powderBlush)
    am.push(step('cream-blush', 'Cream or liquid blush: blends into skin and doesn’t cling to dry patches. Before any powder.', { label: 'Blush' }));
  if (mk.includes('powder'))
    am.push(step('loose-powder', dryish
      ? 'A light dusting of fine, translucent powder, only where you get shiny.'
      : 'Fine, translucent setting powder to control shine and set your base.', { label: 'Powder' }));
  if (mk.includes('blush') && powderBlush)
    am.push(step('powder-blush', 'Powder blush, applied over your powder so it blends instead of grabbing.', { label: 'Blush' }));
  if (mk.includes('setting'))
    am.push(oilyish
      ? step('setting-spray', 'Long-wear setting spray: holds makeup through oil and heat. Last step.', { label: 'Setting spray' })
      : step('hydrating-mist', 'Hydrating setting mist with no drying alcohol near the top. Last step.', { label: 'Setting spray' }));
  if (mk.length && !mk.includes('base') && (mk.includes('concealer') || mk.includes('blush')))
    notes.push('Let your sunscreen set for 2 minutes before makeup, so it doesn’t move or pill.');

  // ---------- PM: one primary active ----------
  let primary: RecommendedStep | null = null;
  let alternate: RecommendedStep | null = null;
  const beginnerFreq = '2–3 nights a week to start; increase slowly.';

  if (a.pregnant && (has('aging') || has('acne') || has('pores') || has('redness') || has('dark_spots') || has('texture'))) {
    // No retinoids or leave-on salicylic acid while pregnant or breastfeeding.
    primary = step('azelaic-cream', 'Azelaic acid 10% — pregnancy-friendly for breakouts, redness, marks and texture.', {
      frequency: a.sensitive ? 'Every other night to start.' : 'Nightly.',
    });
  } else if (has('redness') || (a.sensitive && (has('acne') || has('dark_spots')))) {
    primary = step('azelaic-cream', 'Azelaic acid 10% — calms redness, fades marks, gentle on breakouts.', {
      frequency: a.sensitive ? 'Every other night to start.' : 'Nightly.',
    });
  } else if (has('aging') || (has('acne') && a.experience !== 'beginner') || (has('texture') && a.experience === 'experienced')) {
    primary = step('retinol-serum', 'Retinol 0.2–0.5% (or retinal) — the gold standard for lines, texture and clogged pores.', {
      frequency: a.experience === 'experienced' ? 'Most nights, as tolerated.' : beginnerFreq,
      avoid: 'Using acids or benzoyl peroxide on the same night.',
    });
    if ((has('texture') || has('pores') || has('acne')) && a.experience !== 'beginner' && !a.sensitive) {
      alternate = step(has('acne') || has('pores') ? 'bha-liquid' : 'glycolic-toner',
        has('acne') || has('pores') ? 'BHA (salicylic acid) 2% — clears inside pores.' : 'Glycolic acid toner for smoother texture.',
        { frequency: 'On non-retinol nights only (1–2× a week).', label: 'Exfoliant (alternate nights)' });
    }
  } else if (has('acne') || has('pores')) {
    primary = step('bha-liquid', 'BHA (salicylic acid) 2% — unclogs pores and calms breakouts.', {
      frequency: a.experience === 'beginner' ? beginnerFreq : 'Every other night.',
    });
  } else if (has('texture') || has('dullness')) {
    primary = a.sensitive
      ? step('vitc-gentle', 'Gentle vitamin C derivative for glow without exfoliating.')
      : step('glycolic-toner', 'Glycolic or lactic acid toner for smoother, brighter skin.', {
          frequency: a.experience === 'beginner' ? '2 nights a week.' : '2–3 nights a week.',
        });
  } else if (has('dark_spots')) {
    primary = step('azelaic-cream', 'Azelaic acid 10% to fade dark marks.');
  }

  // A BHA cleanser is fine in the AM but would stack with a PM retinoid.
  const pmCleanser =
    primary?.productId === realFor('retinol-serum') && cleanser.productId === realFor('bha-cleanser')
      ? step('gel-cleanser', 'Gentle gel cleanser at night (no acids on retinol nights).')
      : cleanser;
  const pmClean = a.wearsMakeup
    ? [
        step('cleansing-oil', 'Cleansing oil or balm to melt sunscreen and makeup.', { label: 'First cleanse' }),
        { ...pmCleanser, label: 'Second cleanse' },
      ]
    : [pmCleanser];
  pm.push(...pmClean);
  if (dryish && !a.minimal) pm.push(step('hydrating-toner', 'Hydrating essence on damp skin (panthenol, glycerin).'));
  if (primary) pm.push(primary);
  if (alternate && !a.minimal) pm.push(alternate);
  if (dryish && !a.minimal && !primary) pm.push(step('ha-serum', 'Hyaluronic acid serum on damp skin.'));
  if (a.skinType === 'dry' && !a.minimal) pm.push(step('squalane-oil', 'A few drops of squalane, pressed in before your cream.', { label: 'Face oil (optional)' }));
  pm.push(dryish || a.sensitive ? step('barrier-cream', 'Richer barrier cream at night.') : moisturizer);

  if (alternate) notes.push('Your PM includes two exfoliating actives: use them on DIFFERENT nights (skin cycling), never together.');
  if (a.experience === 'beginner' && primary) notes.push('Start one new product at a time, 2 weeks apart, so you know what your skin reacts to.');
  if (a.pregnant) notes.push('While pregnant or breastfeeding we leave out retinoids and leave-on salicylic acid. Check any new product with your doctor or midwife.');
  if (a.sensitive) notes.push('Patch-test new products on your jawline for 3 days before using them on your whole face.');
  notes.push('Sunscreen every morning — even when it’s cloudy — is what makes every other step pay off.');

  return { am, pm, notes };
}

/** Builds the concrete routine arrays used by the canvas (one active per night). */
export function recommendationToRoutine(rec: SkinRecommendation): { am: string[]; pm: string[] } {
  const isAlternate = (s: RecommendedStep) => s.label.includes('alternate');
  return {
    am: rec.am.map((s) => s.productId),
    pm: rec.pm.filter((s) => !isAlternate(s)).map((s) => s.productId),
  };
}
