/**
 * Hair care: ingredient groups, hair product detection and the wash-day checks.
 *
 * The rules are deliberately mainstream and cautious. Hair needs differ a lot
 * by texture and treatment, so rules that depend on the person (sulfates on
 * colored hair, drying alcohol on curls, heat protection) only run once the
 * hair quiz has been taken.
 */
import type { HairAnswers } from '../recommend/hairQuiz';
import {
  CATEGORY_LABEL,
  RINSE_OFF,
  type ConflictResult,
  type ConflictSeverity,
  type Product,
  type ProductCategory,
  type Slot,
} from './types';

export type HairProfile = HairAnswers;

// ---------------------------------------------------------------------------
// Ingredient groups
// ---------------------------------------------------------------------------

/** Strong cleansers: great for clarifying, drying/fading as an everyday wash for some hair. */
export const SULFATES = new Set([
  'sodium lauryl sulfate', 'sodium laureth sulfate', 'ammonium lauryl sulfate', 'ammonium laureth sulfate',
  'sodium myreth sulfate', 'tea-lauryl sulfate', 'sodium c14-16 olefin sulfonate', 'sodium coco-sulfate',
]);

/**
 * Silicones that aren't water-soluble and build up unless a stronger shampoo
 * removes them. Volatile ones (cyclopentasiloxane) evaporate, PEG/PPG ones
 * rinse out, and amodimethicone deposits in a self-limiting way, so they're left out.
 */
export const BUILDUP_SILICONES = new Set([
  'dimethicone', 'dimethiconol', 'phenyl trimethicone', 'trimethylsilylamodimethicone', 'bis-aminopropyl dimethicone',
  'stearyl dimethicone', 'cetyl dimethicone', 'dimethicone crosspolymer',
]);

export const isProtein = (i: string) =>
  /^hydrolyzed .*(keratin|protein|silk|collagen|elastin|conchiolin)|^keratin$|silk amino acids|^(wheat|soy|rice|pea|oat|quinoa) (amino acids|protein)/.test(i);

export const DRYING_ALCOHOLS = new Set(['alcohol denat', 'alcohol denat.', 'alcohol', 'sd alcohol 40', 'sd alcohol', 'isopropyl alcohol', 'ethanol']);

export const ANTI_DANDRUFF = new Set(['zinc pyrithione', 'pyrithione zinc', 'piroctone olamine', 'ketoconazole', 'selenium sulfide', 'climbazole', 'coal tar', 'salicylic acid', 'sulfur']);

/** Conditioning agents made for hair (rare in face care). */
const HAIR_QUATS = new Set([
  'behentrimonium chloride', 'behentrimonium methosulfate', 'cetrimonium chloride', 'cetrimonium bromide',
  'stearamidopropyl dimethylamine', 'behenamidopropyl dimethylamine', 'brassicamidopropyl dimethylamine',
  'dicetyldimonium chloride', 'steartrimonium chloride', 'quaternium-91', 'quaternium-80', 'stearalkonium chloride',
]);
const CATIONIC_POLYMERS = new Set([
  'guar hydroxypropyltrimonium chloride', 'hydroxypropyl guar hydroxypropyltrimonium chloride',
  'polyquaternium-10', 'polyquaternium-7', 'polyquaternium-6', 'polyquaternium-67', 'polyquaternium-11',
]);
/** Ingredients that mark a cleanser as a shampoo rather than a face wash. */
const SHAMPOO_HINTS = new Set([
  ...CATIONIC_POLYMERS, ...[...ANTI_DANDRUFF].filter((i) => i !== 'salicylic acid' && i !== 'sulfur'), 'cocamide mea', 'cocamide dea', 'glycol distearate', 'dimethiconol',
  'amodimethicone', 'sodium xylenesulfonate', 'hydrolyzed keratin', 'peg-55 propylene glycol oleate', 'trideceth-6',
]);
const PROPELLANTS = new Set(['butane', 'isobutane', 'propane', 'hydrofluorocarbon 152a', 'dimethyl ether']);
const HOLD_POLYMERS = new Set([
  'octylacrylamide/acrylates/butylaminoethyl methacrylate copolymer', 'vp/va copolymer', 'pvp', 'aminomethyl propanol',
  'polyquaternium-4', 'polyquaternium-11', 'polyquaternium-28', 'polyquaternium-69', 'vinyl caprolactam/vp/dimethylaminoethyl methacrylate copolymer',
  'polyquaternium-46', 'polyquaternium-16', 'polyquaternium-55', 'pvp/dmapa acrylates copolymer', 'vp/dmapa acrylates copolymer', 'vp/methacrylamide/vinyl imidazole copolymer',
  'acrylates/hydroxyesters acrylates copolymer', 'vp/vinyl caprolactam/dmapa acrylates copolymer',
]);
const STARCHES = new Set(['oryza sativa starch', 'aluminum starch octenylsuccinate', 'zea mays starch', 'tapioca starch', 'kaolin']);

// ---------------------------------------------------------------------------
// Detection
// ---------------------------------------------------------------------------

/** Hair product type from the ingredient list alone (scans usually have no name). */
export function guessHairCategory(ings: string[]): ProductCategory | undefined {
  const top = (n: number) => ings.slice(0, n);
  const any = (set: Set<string>, list = ings) => list.some((i) => set.has(i));
  if (any(PROPELLANTS) && any(STARCHES)) return 'dry_shampoo';
  if (ings[0] && DRYING_ALCOHOLS.has(ings[0]) && (any(PROPELLANTS) || ings.includes('aminomethyl propanol') || ings.includes('octylacrylamide/acrylates/butylaminoethyl methacrylate copolymer'))) return 'hairspray';
  // Mousse: a propellant with a hold polymer or a hair conditioning agent.
  if (any(PROPELLANTS) && (any(HOLD_POLYMERS) || any(HAIR_QUATS))) return 'hair_styler';
  const surfactantTop = top(4).some((i) => SULFATES.has(i) || i === 'cocamidopropyl betaine' || i === 'sodium cocoyl isethionate' || i.endsWith('glucoside') || i.endsWith('sulfosuccinate') || i.endsWith('sarcosinate') || i.endsWith('olefin sulfonate'));
  if (surfactantTop && any(SHAMPOO_HINTS)) return 'shampoo';
  // Gels and styling creams: a hold polymer high up, thickened or with a hair
  // conditioning polymer. (Makeup setting sprays use the same film formers,
  // but thin and with alcohol near the top.)
  const thickened = ings.some((i) => /^(carbomer|hydroxyethylcellulose|hydroxypropyl ?cellulose|cellulose gum|xanthan gum|sclerotium gum|acrylates\/c10-30 alkyl acrylate crosspolymer)$/.test(i) || /^(poly)?quaternium-\d+$/.test(i));
  if (any(HOLD_POLYMERS, top(5)) && thickened && !top(3).some((i) => DRYING_ALCOHOLS.has(i)) && !any(HAIR_QUATS, top(3))) return 'hair_styler';
  if (any(HAIR_QUATS, top(8))) return 'conditioner';
  return undefined;
}

/** Hair product type from its name (English, French, Korean, Japanese). */
const HAIR_NAME_RULES: [ProductCategory, RegExp][] = [
  ['dry_shampoo', /dry shampoo|shampooing sec|드라이 ?샴푸|ドライシャンプー/i],
  ['heat_protectant', /heat|thermal|thermo|blow ?dry|열 ?보호|히트|ヒート/i],
  ['hairspray', /hair ?spray|hairspray|laque|헤어 ?스프레이|ヘアスプレー|ケープ/i],
  // A "scalp shampoo" is a shampoo.
  ['shampoo', /shampoo|shampooing|champú|샴푸|シャンプー/i],
  ['scalp_treatment', /scalp|두피|スカルプ|頭皮|育毛|hair ?tonic|헤어 ?토닉/i],
  ['leave_in', /leave[- ]?in|without rinse|sans rinçage|ヘアミルク|헤어 ?밀크|노워시|洗い流さない/i],
  // A deep conditioner is a mask; a detangling conditioner is still a conditioner.
  ['hair_mask', /hair ?(mask|masque|treatment|pack)|\bmasque\b|deep condition|reconstructor|bond (repair|build|perfect)|perfector|트리트먼트|헤어 ?(팩|마스크)|トリートメント|ヘア ?(マスク|パック)/i],
  ['conditioner', /conditioner|après[- ]shampooing|\bcrème rinse\b|컨디셔너|린스|コンディショナー|リンス/i],
  ['leave_in', /detangl|démêlant/i],
  ['hair_oil_serum', /hair ?(oil|serum|essence|elixir)|anti[- ]?frizz|헤어 ?(오일|세럼|에센스)|ヘア ?(オイル|セラム|エッセンス)/i],
  ['hair_styler', /mousse|pomade|\bwax\b|curl|styling|texturi[sz]ing|sea salt|hair ?gel|edge control|custard|컬|왁스|스타일링|ムース|ワックス|スタイリング|カール/i],
];

export function guessHairCategoryFromName(name: string): ProductCategory | undefined {
  // "Cleansing mousse" and "gel cream" are skin care; only claim a name for
  // hair if it says so or uses a hair-only word.
  if (/cleans|face|facial|visage|洗顔|클렌징/i.test(name) && !/hair|shampoo|scalp|헤어|ヘア/i.test(name)) return undefined;
  return HAIR_NAME_RULES.find(([, re]) => re.test(name))?.[0];
}

// ---------------------------------------------------------------------------
// Product traits used by the checks
// ---------------------------------------------------------------------------

export const hasSulfate = (p: Product) => p.rawIngredients.some((i) => SULFATES.has(i));
export const hasBuildupSilicone = (p: Product) => p.rawIngredients.some((i) => BUILDUP_SILICONES.has(i));
export const hasProtein = (p: Product) => p.rawIngredients.some(isProtein);
export const isClarifying = (p: Product) => p.category === 'shampoo' && (hasSulfate(p) || /clarif|detox|purif|deep clean/i.test(p.name));
export const hasAntiDandruff = (p: Product) => p.category === 'shampoo' && p.rawIngredients.some((i) => ANTI_DANDRUFF.has(i) && i !== 'salicylic acid');
/** Drying alcohol near the top of the list (the first 4 ingredients). */
export const highDryingAlcohol = (p: Product) => p.rawIngredients.slice(0, 4).some((i) => DRYING_ALCOHOLS.has(i));
/** Shampoo with conditioner built in: says so, or pairs a silicone with a conditioning polymer. */
export const isTwoInOne = (p: Product) =>
  p.category === 'shampoo' &&
  (/2[- ]?(in|en)[- ]?1|two[- ]in[- ]one|컨디셔닝 ?샴푸|リンスイン|コンディショニング ?シャンプー/i.test(`${p.brand} ${p.name}`) ||
    (hasBuildupSilicone(p) && p.rawIngredients.some((i) => CATIONIC_POLYMERS.has(i))));

/**
 * How much this person needs conditioner after shampoo. Short, fine or oily,
 * straight hair can do without; dry, long, textured or treated hair can't.
 */
export function conditionerNeed(p?: HairProfile): 'needed' | 'optional' | 'unknown' {
  if (!p) return 'unknown';
  const textured = p.pattern === 'curly' || p.pattern === 'coily';
  const treated = p.concerns.some((c) => c === 'damage' || c === 'color' || c === 'heat' || c === 'frizz');
  return textured || treated || p.thickness === 'thick' || p.length === 'long' || p.scalp === 'dry' ? 'needed' : 'optional';
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

/** Rinse-off before leave-on; heat protectant before stylers; hairspray last. */
const outOfOrder = (earlier: Product, later: Product) => {
  if (earlier.category === 'scalp_treatment' || later.category === 'scalp_treatment') {
    // Scalp care goes on after rinsing, at any point before styling.
    return RINSE_OFF.includes(later.category) && !RINSE_OFF.includes(earlier.category);
  }
  return earlier.defaultStepOrder > later.defaultStepOrder;
};

export interface HairContext {
  /** Answers from the hair quiz, if taken. */
  profile?: HairProfile;
  /** All products in both hair routines (for build-up across the week). */
  allHair?: Product[];
}

export function analyzeHairRoutine(
  routine: Product[],
  slot: Slot,
  keys: string[],
  ctx: HairContext = {},
): ConflictResult[] {
  const out: ConflictResult[] = [];
  const add = (a: number, b: number | undefined, severity: ConflictSeverity, shortBadge: string, title: string, explanation: string, actionableFix: string) =>
    out.push({
      id: `${shortBadge}:${keys[a]}:${b === undefined ? '' : keys[b]}`,
      productAId: keys[a],
      productBId: b === undefined ? undefined : keys[b],
      severity, shortBadge, title, explanation, actionableFix,
    });
  const p = ctx.profile;
  const textured = p?.pattern === 'curly' || p?.pattern === 'coily';
  const colored = !!p?.concerns.includes('color');
  const label = (x: Product) => CATEGORY_LABEL[x.category].toLowerCase();

  if (slot === 'refresh') {
    routine.forEach((x, i) => {
      if (RINSE_OFF.includes(x.category)) {
        add(i, undefined, 'order_error', 'WASH DAY', `${CATEGORY_LABEL[x.category]} on an in-between day`,
          `${CATEGORY_LABEL[x.category]} is rinsed out in the shower, so it belongs to your wash-day routine.`,
          'Move it to Wash day. On in-between days, stick to dry shampoo, leave-ins, scalp care and styling.');
      }
    });
    return out;
  }

  // ---- Order ----
  for (let j = 1; j < routine.length; j++) {
    const B = routine[j];
    let worst = -1;
    for (let i = 0; i < j; i++) {
      if (outOfOrder(routine[i], B) && (worst === -1 || routine[i].defaultStepOrder > routine[worst].defaultStepOrder)) worst = i;
    }
    if (worst === -1) continue;
    const A = routine[worst];
    if (B.category === 'shampoo') {
      add(worst, j, 'order_error', 'WRONG ORDER', 'Shampoo should come first',
        `Shampooing after the ${label(A)} washes it straight out.`,
        'Shampoo first, then conditioner or mask, then leave-on products.');
    } else if (RINSE_OFF.includes(B.category)) {
      add(worst, j, 'order_error', 'WRONG ORDER', `${CATEGORY_LABEL[B.category]} after ${label(A)}`,
        `Rinsing out the ${label(B)} also rinses away the ${label(A)} you just put on.`,
        'Finish everything you rinse out in the shower first, then apply leave-on products.');
    } else if (B.category === 'heat_protectant') {
      add(worst, j, 'order_error', 'PROTECT FIRST', 'Heat protectant goes on before styling products',
        'Heat protectant works best on damp, freshly conditioned hair, under your stylers, so it coats every strand before the heat hits.',
        'Apply heat protectant right after your leave-in, then stylers.');
    } else if (A.category === 'hairspray') {
      add(worst, j, 'order_error', 'WRONG ORDER', `${CATEGORY_LABEL[B.category]} after hairspray`,
        'Hairspray locks the style in place. Anything worked in after it breaks the hold and turns sticky.',
        'Make hairspray the final step.');
    } else {
      add(worst, j, 'order_error', 'WRONG ORDER', `${CATEGORY_LABEL[B.category]} after ${CATEGORY_LABEL[A.category]}`,
        `${CATEGORY_LABEL[B.category]} normally goes before ${label(A)}.`,
        'Tap “Auto-fix order” to sort your steps.');
    }
  }

  // ---- Missing step: shampoo with nothing to condition after it ----
  const shampooAt = routine.findIndex((x) => x.category === 'shampoo');
  const conditions = routine.some((x) => x.category === 'conditioner' || x.category === 'hair_mask' || x.category === 'leave_in');
  if (shampooAt !== -1 && !conditions && !routine.some(isTwoInOne)) {
    const need = conditionerNeed(p);
    add(shampooAt, undefined, need === 'needed' ? 'caution' : 'tip', 'MISSING STEP', 'Shampoo with no conditioner',
      need === 'needed'
        ? 'Shampoo lifts oil and dirt, and it also roughs up the outer layer of each strand. For your hair, skipping conditioner means more tangles, frizz and breakage over time.'
        : need === 'optional'
          ? 'Short, fine or oily hair can be fine without conditioner. If your ends feel dry or tangle, a light conditioner on the ends only will help without weighing hair down.'
          : 'Shampoo roughs up the outer layer of each strand, and conditioner smooths it back down. Most hair tangles and breaks more without it. Take the hair quiz to see if yours needs it.',
      need === 'optional'
        ? 'Optional: a lightweight conditioner on the ends, rinsed with cool water.'
        : 'Add a conditioner after shampoo, on mid-lengths to ends. Rinse after 1–3 minutes.');
    out[out.length - 1].addCategory = 'conditioner';
  }

  // ---- Dry shampoo on wash day ----
  routine.forEach((x, i) => {
    if (x.category === 'dry_shampoo') {
      add(i, undefined, 'order_error', 'IN-BETWEEN', 'Dry shampoo on wash day',
        'Dry shampoo soaks up oil on unwashed hair. Freshly washed hair doesn’t need it.',
        'Move it to your In-between routine (or use a texture spray for grip on clean hair).');
    }
  });

  // ---- Silicone build-up without a clarifying wash ----
  const all = ctx.allHair ?? routine;
  const leaveOnSilicone = routine.findIndex((x) => !['shampoo'].includes(x.category) && hasBuildupSilicone(x));
  if (leaveOnSilicone !== -1 && !all.some(isClarifying)) {
    add(leaveOnSilicone, undefined, 'caution', 'BUILDUP', 'Silicones with no clarifying wash',
      'Silicones like dimethicone make hair smooth and shiny, but they don’t rinse out with gentle sulfate-free shampoo. Over a few weeks they can build up and leave hair limp, greasy-looking or dull.',
      'Use a clarifying (sulfate) shampoo every 1–2 weeks, or pick products with water-soluble silicones (PEG-/PPG-) or none.');
  }

  // ---- Protein overload ----
  const protein = routine.map((x, i) => (hasProtein(x) ? i : -1)).filter((i) => i >= 0);
  if (protein.length >= 3) {
    add(protein[0], protein[protein.length - 1], 'caution', 'PROTEIN OVERLOAD', 'Protein in most of your products',
      `${protein.length} of your products contain proteins (keratin, wheat, silk…). Protein strengthens damaged hair, but too much every wash can leave it stiff, dry and prone to snapping.`,
      'Keep protein to one product (a weekly mask is ideal) and use moisturizing products for the rest. If hair feels straw-like, take a protein break.');
  }

  // ---- Personal checks (need the hair quiz) ----
  if (p) {
    routine.forEach((x, i) => {
      // Medicated (anti-dandruff) shampoos are needed as they are.
      if (x.category !== 'shampoo' || !hasSulfate(x) || hasAntiDandruff(x) || !(colored || textured || p.scalp === 'dry')) return;
      const why = colored ? 'fade color faster' : textured ? 'strip the moisture curls need' : 'dry out a tight, itchy scalp';
      add(i, undefined, 'caution', colored ? 'COLOR FADE' : 'DRYING', 'Sulfate shampoo for your hair type',
        `Sulfates (like ${x.rawIngredients.find((n) => SULFATES.has(n))}) clean strongly and can ${why} when used every wash.`,
        'Use a sulfate-free shampoo for regular washes and keep this one as a clarifying wash every 1–2 weeks.');
    });
    if (textured || colored) {
      routine.forEach((x, i) => {
        if (!['leave_in', 'hair_styler', 'heat_protectant', 'hair_oil_serum'].includes(x.category) || !highDryingAlcohol(x)) return;
        add(i, undefined, 'caution', 'DRYING', 'Drying alcohol high on the list',
          `This ${label(x)} lists drying alcohol among its first ingredients, which can make ${textured ? 'curls frizzy and brittle' : 'colored hair drier'}.`,
          'Choose a leave-on product without alcohol denat. near the top (fatty alcohols like cetearyl alcohol are fine).');
      });
    }
    if (p.concerns.includes('heat') && routine.length > 0 && !routine.some((x) => x.category === 'heat_protectant' || /heat|thermal/i.test(x.name))) {
      add(0, undefined, 'caution', 'NO HEAT PROTECTANT', 'You heat-style without protection',
        'Blow-dryers, straighteners and curling irons can reach over 200°C / 400°F. Without a protectant, that heat cracks the hair’s outer layer and leads to split ends.',
        'Add a heat protectant after your leave-in, before you style with heat.');
      out[out.length - 1].addCategory = 'heat_protectant';
    }
    if (p.scalp === 'flaky' && routine.some((x) => x.category === 'shampoo') && !all.some(hasAntiDandruff)) {
      add(routine.findIndex((x) => x.category === 'shampoo'), undefined, 'caution', 'FLAKES', 'No anti-dandruff shampoo',
        'Flaky scalp is usually caused by a yeast that regular shampoo doesn’t treat.',
        'Add a shampoo with zinc pyrithione, piroctone olamine or ketoconazole 2–3 times a week, left on the scalp for 3–5 minutes.');
    }
  }
  return out;
}
