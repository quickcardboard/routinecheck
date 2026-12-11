import type { HairProfile } from '../engine/hair';
import { ANTI_DANDRUFF, hasBuildupSilicone, hasProtein, hasSulfate, highDryingAlcohol } from '../engine/hair';
import { areaOfCategory, isMakeup, type Product } from '../engine/types';
import { BUDGET_TIER, type Budget, type Tier } from './budget';
import { isCreamBlush } from '../engine/conflictEngine';
import type { SkinAnswers } from './skinQuiz';

/**
 * Why a product suits this person, built only from its ingredient list and
 * their quiz answers, so it never claims what the formula can't back up.
 * `good`: each way it fits them. `warn`: something to watch for them.
 * The same reasons rank the options (see scoreFor), so the ranking and the
 * line under each product always agree.
 */
export interface Reasons { good: string[]; warn?: string }

const has = (p: Product, re: RegExp) => p.rawIngredients.some((i) => re.test(i));
/**
 * Fragrance, the EU's labelled fragrance allergens, and fragrant essential
 * oils (not plain seed oils like sunflower). Benzyl alcohol is left out: in
 * most lists it is a preservative, not a scent.
 */
const FRAGRANCE = /^((natural |masking )?fragrance|parfum|perfume|aroma|flavor)$|^(linalool|d-limonene|limonene|citronellol|geraniol|citral|eugenol|isoeugenol|coumarin|(hexyl|amyl) cinnamal|amylcinnamyl alcohol|cinnamal|cinnamyl alcohol|benzyl (salicylate|benzoate|cinnamate)|hydroxycitronellal|butylphenyl methylpropional|hydroxyisohexyl 3-cyclohexene carboxaldehyde|alpha-isomethyl ionone|farnesol|anise alcohol|methyl 2-octynoate)$|^evernia (prunastri|furfuracea)|(peel|leaf|flower|herb|bark|zest|wood) oil$|lavandula|citrus (aurantium|limon|sinensis|grandis|paradisi|bergamia)|mentha|eucalyptus|melaleuca|cananga|pelargonium|cymbopogon|rosmarinus|pogostemon|santalum|jasminum|menthol/;
export const hasFragrance = (p: Product) => p.rawIngredients.some((i) => FRAGRANCE.test(i));
const CERAMIDE = /^ceramide|phytosphingosine|^cholesterol$/;
/** The first soothing ingredient on the list, by its everyday name. */
const SOOTHERS: [RegExp, string][] = [
  [/centella|madecassoside|asiaticoside/, 'Centella'], [/avena sativa|colloidal oatmeal/, 'Oat'], [/allantoin/, 'Allantoin'],
  [/panthenol/, 'Panthenol (B5)'], [/bisabolol/, 'Bisabolol'], [/beta-glucan/, 'Beta-glucan'], [/ectoin/, 'Ectoin'],
  [/^ceramide/, 'Ceramides'], [/^niacinamide$/, 'Niacinamide'], [/thermal spring water|thermal water/, 'Thermal water'],
];
function soothingName(p: Product): string | undefined {
  for (const i of p.rawIngredients) for (const [re, name] of SOOTHERS) if (re.test(i)) return name;
  return undefined;
}
const HEAVY_OIL = /butter|(seed|kernel|nut|fruit) oil$|lanolin|petrolatum|mineral oil/;
const ACTIVE_NAME: Record<string, string> = {
  retinoid: 'Retinol', adapalene: 'Adapalene', aha: 'Glycolic acid', bha: 'Salicylic acid', pha: 'Gluconolactone',
  vitamin_c_laa: 'Vitamin C', vitamin_c_derivative: 'A gentle vitamin C', niacinamide_high: 'Niacinamide',
  azelaic_acid: 'Azelaic acid', benzoyl_peroxide: 'Benzoyl peroxide',
};

export function reasonsForSkin(p: Product, a: SkinAnswers): Reasons {
  // Actives only count in skincare: the little vitamin C in a concealer won't fade spots.
  const g = new Set(isMakeup(p.category) ? [] : p.activeGroups);
  const has2 = (...k: string[]) => k.find((x) => g.has(x as never));
  const c = new Set(a.concerns);
  const fragranceFree = !hasFragrance(p);
  const lines: string[] = [];

  if (a.pregnant && g.has('azelaic_acid')) lines.push('Azelaic acid is a common pregnancy-friendly choice');
  if (c.has('acne')) { const k = has2('bha', 'azelaic_acid', 'benzoyl_peroxide', 'niacinamide_high', 'retinoid'); if (k) lines.push(`${ACTIVE_NAME[k]} targets your breakouts`); }
  if (c.has('dark_spots')) { const k = has2('vitamin_c_laa', 'vitamin_c_derivative', 'azelaic_acid', 'niacinamide_high'); if (k) lines.push(`${ACTIVE_NAME[k]} helps fade your dark spots`); }
  if (c.has('aging')) { const k = has2('retinoid', 'vitamin_c_laa', 'vitamin_c_derivative'); if (k) lines.push(`${ACTIVE_NAME[k]} for your fine lines`); }
  if (c.has('texture') || c.has('pores')) { const k = has2('aha', 'bha', 'pha'); if (k) lines.push(`${ACTIVE_NAME[k]} smooths your ${c.has('texture') ? 'texture' : 'pores'}`); }
  if (c.has('dullness')) { const k = has2('vitamin_c_laa', 'vitamin_c_derivative', 'aha'); if (k) lines.push(`${ACTIVE_NAME[k]} brightens dull skin`); }
  if (c.has('redness') && !isMakeup(p.category)) {
    const soother = g.has('azelaic_acid') ? 'Azelaic acid' : soothingName(p);
    if (soother) lines.push(`${soother} ${soother.endsWith("s") ? "help" : "helps"} calm your redness`);
  }
  if (p.category === 'sunscreen' && a.wearsMakeup && p.baseType === 'silicone') lines.push('Smooth, primer-like base under your makeup');
  // Face makeup: texture and finish for this skin.
  const dry = a.skinType === 'dry' || c.has('dehydrated');
  const oily = a.skinType === 'oily' || a.skinType === 'combination';
  if (p.category === 'foundation_concealer' && /conceal/i.test(p.name))
    lines.push(
      p.baseType === 'silicone'
        ? 'Silicone base, the same as most sunscreens it sits on'
        : p.baseType === 'water'
          ? 'Water-based, so it won’t pill over a water-based sunscreen'
          : 'Not silicone-based, so it won’t pill over a water-based sunscreen',
    );
  if (p.category === 'blush_bronzer' && isCreamBlush(p) && dry) lines.push('Cream texture won’t cling to your dry patches');
  if (p.category === 'blush_bronzer' && !isCreamBlush(p) && oily) lines.push('Powder blush lasts longer on your oily skin');
  if (p.category === 'powder' && oily) lines.push('Sets your base and controls shine on oily skin');
  if (p.category === 'powder' && dry) lines.push('Fine enough to dust on just where you shine');
  if (p.category === 'setting_spray' && dry && !highDryingAlcohol(p)) lines.push('No drying alcohol up top, kinder to your dry skin');
  if (p.category === 'setting_spray' && oily && highDryingAlcohol(p)) lines.push('Holds your makeup through oil and heat');
  if (p.category === 'sunscreen' && a.sensitive && g.has('mineral_uv_filter')) lines.push('Mineral filters, often easier on sensitive skin');
  if ((a.skinType === 'dry' || c.has('dehydrated')) && has(p, CERAMIDE)) lines.push('Ceramides to support your dry skin’s barrier');
  if ((a.skinType === 'dry' || c.has('dehydrated')) && has(p, /hyaluron/)) lines.push('Hyaluronic acid for your dehydrated skin');
  if (a.skinType === 'oily' && p.baseType === 'water' && !has(p, HEAVY_OIL) && ['moisturizer', 'sunscreen', 'serum_water', 'toner_essence'].includes(p.category))
    lines.push('Light, oil-free feel for your oily skin');
  if (a.sensitive && fragranceFree) lines.push('Fragrance-free, gentler on your sensitive skin');
  return { good: lines, warn: a.sensitive && !fragranceFree ? 'Has fragrance: patch-test first, since your skin is sensitive' : undefined };
}

export function reasonsForHair(p: Product, h: HairProfile): Reasons {
  const curly = h.pattern === 'curly' || h.pattern === 'coily';
  const c = new Set(h.concerns);
  const lines: string[] = [];
  if (p.category === 'shampoo' && h.scalp === 'flaky') {
    const a = p.rawIngredients.find((i) => ANTI_DANDRUFF.has(i) && i !== 'salicylic acid');
    if (a) lines.push(`${a[0].toUpperCase()}${a.slice(1)} treats your flakes`);
  }
  if (p.category === 'heat_protectant' && c.has('heat')) lines.push('Protects your hair from your heat styling');
  if (c.has('damage') && hasProtein(p) && ['hair_mask', 'leave_in', 'conditioner'].includes(p.category)) lines.push('Protein to strengthen your damaged hair');
  if (p.category === 'shampoo' && c.has('color') && !hasSulfate(p)) lines.push('Sulfate-free, gentler on your color');
  if (p.category === 'shampoo' && h.scalp === 'oily' && hasSulfate(p)) lines.push('Cleans deeper for your oily scalp');
  if (curly && !hasBuildupSilicone(p) && p.category !== 'shampoo') lines.push(`Silicone-free, so no build-up on your ${h.pattern === 'coily' ? 'coils' : 'curls'}`);
  if (h.thickness === 'fine' && !has(p, HEAVY_OIL) && p.category !== 'shampoo') lines.push('Light, won’t weigh down your fine hair');
  if ((h.thickness === 'thick' || h.pattern === 'coily') && has(p, HEAVY_OIL) && p.category !== 'shampoo') lines.push('Rich oils and butters for your thick, thirsty hair');
  if (c.has('frizz') && (hasBuildupSilicone(p) || has(p, HEAVY_OIL)) && !curly) lines.push('Smooths your frizz');
  return { good: lines, warn: curly && highDryingAlcohol(p) ? 'Has drying alcohol high up: fine for some curls, watch for dryness' : undefined };
}

/** The line under a product: a warning first, else the best fit. */
export const lineFrom = (r: Reasons) => r.warn ?? r.good[0];
export const whyForSkin = (p: Product, a: SkinAnswers) => lineFrom(reasonsForSkin(p, a));
export const whyForHair = (p: Product, h: HairProfile) => lineFrom(reasonsForHair(p, h));

/** Facts about a product from its ingredient list, for its tags (at most two). */
export function factsFor(p: Product): string[] {
  const f: string[] = [];
  const hair = areaOfCategory(p.category) === 'hair';
  if (p.category === 'shampoo' && !hasSulfate(p)) f.push('Sulfate-free');
  if (hair && p.category !== 'shampoo' && !hasBuildupSilicone(p)) f.push('Silicone-free');
  if (!hasFragrance(p)) f.push('Fragrance-free');
  if (p.category === 'sunscreen' && p.activeGroups.includes('mineral_uv_filter')) f.push('Mineral filters');
  if (!hair && has(p, CERAMIDE)) f.push('Ceramides');
  if (p.activeGroups.includes('niacinamide_high') || (!hair && has(p, /^niacinamide$/))) f.push('Niacinamide');
  if (p.category === 'setting_spray' && !highDryingAlcohol(p)) f.push('No drying alcohol');
  if (hair && hasProtein(p) && p.category !== 'shampoo') f.push('Protein');
  return f.slice(0, 2);
}

/**
 * How well an option suits someone: +2 for each way it fits their answers,
 * -4 for a warning, -1.5 for each price level away from their budget.
 * Ties keep our own order.
 */
export function scoreFor(r: Reasons, tier: Tier, budget?: Budget): number {
  return 2 * r.good.length - (r.warn ? 4 : 0) - (budget ? 1.5 * Math.abs(tier - BUDGET_TIER[budget]) : 0);
}
