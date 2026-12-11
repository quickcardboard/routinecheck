import type { HairProfile } from '../engine/hair';
import { ANTI_DANDRUFF, hasBuildupSilicone, hasProtein, hasSulfate, highDryingAlcohol } from '../engine/hair';
import type { Product } from '../engine/types';
import { isCreamBlush } from '../engine/conflictEngine';
import type { SkinAnswers } from './skinQuiz';

/**
 * One line on why a product suits this person, built only from its ingredient
 * list and their quiz answers, so it never claims what the formula can't back
 * up. Undefined when nothing specific applies (show the product's tag instead).
 */
const has = (p: Product, re: RegExp) => p.rawIngredients.some((i) => re.test(i));
/** Fragrance, its common allergens, and fragrant essential oils (not plain seed oils like sunflower). */
const FRAGRANCE = /^(fragrance|parfum|aroma|flavor)$|^(linalool|limonene|citronellol|geraniol|citral|eugenol|coumarin|hexyl cinnamal|benzyl salicylate|benzyl alcohol)$|(peel|leaf|flower|herb|bark|zest) oil$|lavandula|citrus (aurantium|limon|sinensis|grandis|paradisi|bergamia)|mentha|eucalyptus|melaleuca|cananga|pelargonium|cymbopogon|rosmarinus|menthol/;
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

export function whyForSkin(p: Product, a: SkinAnswers): string | undefined {
  const g = new Set(p.activeGroups);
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
  if (c.has('redness')) {
    const soother = g.has('azelaic_acid') ? 'Azelaic acid' : soothingName(p);
    if (soother) lines.push(`${soother} ${soother.endsWith("s") ? "help" : "helps"} calm your redness`);
  }
  if (p.category === 'sunscreen' && a.wearsMakeup && p.baseType === 'silicone') lines.push('Smooth, primer-like base under your makeup');
  // Face makeup: texture and finish for this skin.
  const dry = a.skinType === 'dry' || c.has('dehydrated');
  const oily = a.skinType === 'oily' || a.skinType === 'combination';
  if (p.category === 'foundation_concealer' && /conceal/i.test(p.name))
    lines.push(p.baseType === 'silicone' ? 'Silicone base, the same as most sunscreens it sits on' : 'Water-based, so it won’t pill over a water-based sunscreen');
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
  // A warning beats a compliment: say it first.
  if (a.sensitive && !fragranceFree) return 'Has fragrance: patch-test first, since your skin is sensitive';
  return lines[0];
}

export function whyForHair(p: Product, h: HairProfile): string | undefined {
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
  if (curly && highDryingAlcohol(p)) return 'Has drying alcohol high up: fine for some curls, watch for dryness';
  return lines[0];
}
