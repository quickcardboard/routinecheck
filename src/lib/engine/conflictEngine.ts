import type { SkinAnswers } from '../recommend/skinQuiz';
import { analyzeHairRoutine, type HairContext } from './hair';
import { INTERACTIONS, PRODUCT_TIPS, STRONG_FRAGRANCE_ALLERGENS, isRinseOff, matching, severityOf, tagsOf } from './interactions';

export interface AnalysisContext extends HairContext {
  /** Answers from the skin quiz, if taken. */
  skin?: SkinAnswers;
  /** The morning routine (the night check needs to know if sunscreen went on). */
  am?: Product[];
}
import {
  areaOfSlot,
  CATEGORY_LABEL,
  FACE_BASE_MAKEUP,
  isHair,
  isMakeup,
  type ActiveGroup,
  type ConflictResult,
  type ConflictSeverity,
  type Product,
  type ProductCategory,
  type RoutineAnalysis,
  type Slot,
} from './types';

// ---------------------------------------------------------------------------
// Rule Set 2 — ingredient pairs (same routine). The table lives in
// interactions.ts: each pair has a verdict (avoid / separate / go slow / tip /
// fine / good) and an evidence level. Only the first four show in a routine.
// ---------------------------------------------------------------------------

/**
 * Sensitive skin (from the skin quiz) + a leave-on product with one of the
 * strongest fragrance allergens: a usage note, not an issue.
 */
function fragranceNotes(routine: Product[], keys: string[], ctx: AnalysisContext): ConflictResult[] {
  if (!ctx.skin?.sensitive) return [];
  const out: ConflictResult[] = [];
  routine.forEach((p, i) => {
    if (isRinseOff(p)) return;
    const found = [...new Set(p.rawIngredients.map((n) => STRONG_FRAGRANCE_ALLERGENS[n]).filter(Boolean))];
    if (!found.length) return;
    const hair = isHair(p.category);
    const list = found.length === 1 ? found[0] : `${found.slice(0, -1).join(', ')} and ${found[found.length - 1]}`;
    out.push({
      id: `FRAGRANCE:${keys[i]}:`,
      productAId: keys[i],
      severity: 'tip',
      info: true,
      shortBadge: 'FRAGRANCE ALLERGEN',
      title: `Strong fragrance allergen in your ${CATEGORY_LABEL[p.category].toLowerCase()}`,
      explanation:
        `You said your skin is sensitive. This contains ${list}, ${found.length === 1 ? 'one' : 'among'} of the fragrance ingredients most likely to cause an itchy allergic rash, and it stays on your ${hair ? 'hair, so it reaches your hairline, neck and ears' : 'skin'}.`,
      actionableFix: hair
        ? 'Try it for a few days and watch your hairline and neck. If you get an itchy rash, stop and pick a fragrance-free version.'
        : 'Patch-test it on your jawline or inner arm for a few days first. If you get an itchy rash, stop and pick a fragrance-free version.',
    });
  });
  return out;
}

const has = (p: Product, groups: ActiveGroup[]) => p.activeGroups.some((g) => groups.includes(g));

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

const PENALTY: Record<ConflictSeverity, number> = {
  danger: 25,
  pilling_warning: 12,
  caution: 10,
  order_error: 8,
  tip: 3,
};

export function scoreConflicts(conflicts: ConflictResult[]): number {
  // A step your skin or hair really needs, left out, costs a bit more than a caution:
  // a routine that's missing it shouldn't read as "Glowing".
  // Usage tips (info) are advice, not problems: they cost nothing.
  const total = conflicts.reduce((s, c) => s + (c.info ? 0 : PENALTY[c.severity]) + (c.shortBadge === 'MISSING STEP' && c.severity === 'caution' ? 5 : 0), 0);
  return Math.max(0, 100 - total);
}

export const SEVERITY_RANK: Record<ConflictSeverity, number> = {
  danger: 4,
  pilling_warning: 3,
  caution: 2,
  order_error: 1,
  tip: 0,
};

// ---------------------------------------------------------------------------
// Auto-sort (Rule: Cleanser → Toner → Water Serum → Oil → Moisturizer → SPF → Primer → Foundation)
// Stable: products in the same step keep their relative order.
// ---------------------------------------------------------------------------

export function autoSortRoutine<T extends Product>(products: T[]): T[] {
  return products
    .map((p, i) => ({ p, i }))
    .sort((x, y) => x.p.defaultStepOrder - y.p.defaultStepOrder || x.i - y.i)
    .map((x) => x.p);
}

// ---------------------------------------------------------------------------
// Main analysis
// `routine` is the user's current ORDER (index 0 is applied first).
// `keys` lets the UI give a unique key per routine entry (same product twice).
// ---------------------------------------------------------------------------

/** Makeup steps whose order among themselves is a matter of taste. */
const FREE_MAKEUP: ProductCategory[] = ['eye_makeup', 'lip_makeup'];
/** primer → foundation → (blush/bronzer, powder in either order) → setting spray */
const MAKEUP_RANK: Partial<Record<ProductCategory, number>> = {
  primer: 1,
  foundation_concealer: 2,
  blush_bronzer: 3,
  powder: 3,
  setting_spray: 4,
};

/** Powder textures (the first ingredient is a powder, or the name says so). */
const POWDER_FIRST = /^(talc|mica|silica|kaolin|synthetic fluorphlogopite|zea mays starch|oryza sativa starch|tapioca starch|boron nitride|nylon-12|hdi\/trimethylol hexyllactone crosspolymer|polymethylsilsesquioxane)/;
/** A cream, liquid or gel blush or bronzer: it goes on before powder, or it streaks. */
export const isCreamBlush = (p: Product) =>
  p.category === 'blush_bronzer' && !POWDER_FIRST.test(p.rawIngredients[0] ?? '') && !/powder|baked/i.test(p.name);
const rankOf = (p: Product) => (isCreamBlush(p) ? 2.5 : MAKEUP_RANK[p.category] ?? 0);

/** Should `later` have been applied before `earlier`? */
function outOfOrder(earlier: Product, later: Product): boolean {
  if (isMakeup(earlier.category) && isMakeup(later.category)) {
    if (FREE_MAKEUP.includes(earlier.category) || FREE_MAKEUP.includes(later.category)) return false;
    return rankOf(earlier) > rankOf(later);
  }
  return earlier.defaultStepOrder > later.defaultStepOrder;
}

export function analyzeRoutine(
  routine: Product[],
  slot: Slot,
  keys: string[] = routine.map((p) => p.id),
  ctx: AnalysisContext = {},
): RoutineAnalysis {
  if (areaOfSlot(slot) === 'hair') {
    const conflicts = [...analyzeHairRoutine(routine, slot, keys, ctx), ...fragranceNotes(routine, keys, ctx)].sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
    return { conflicts, compatibilityScore: scoreConflicts(conflicts) };
  }
  const conflicts: ConflictResult[] = [];
  const add = (
    a: number,
    b: number | undefined,
    severity: ConflictSeverity,
    shortBadge: string,
    title: string,
    explanation: string,
    actionableFix: string,
  ) =>
    conflicts.push({
      id: `${shortBadge}:${keys[a]}:${b === undefined ? '' : keys[b]}`,
      productAId: keys[a],
      productBId: b === undefined ? undefined : keys[b],
      severity,
      shortBadge,
      title,
      explanation,
      actionableFix,
    });

  // ---- Rule Set 2: ingredient pairs between every two products ----
  const tags = routine.map(tagsOf);
  for (let i = 0; i < routine.length; i++) {
    for (let j = i + 1; j < routine.length; j++) {
      for (const r of INTERACTIONS) {
        const forward = matching(tags[i], r.a).length > 0 && matching(tags[j], r.b).length > 0;
        const back = matching(tags[i], r.b).length > 0 && matching(tags[j], r.a).length > 0;
        if (!forward && !back) continue;
        const rinse = isRinseOff(routine[i]) || isRinseOff(routine[j]);
        const severity = severityOf(r.verdict, rinse);
        if (!severity) continue;
        const washer = isRinseOff(routine[i]) ? routine[i] : routine[j];
        add(i, j, severity, r.badge, r.title,
          rinse ? `${r.why} Your ${CATEGORY_LABEL[washer.category].toLowerCase()} rinses off, so the risk is smaller.` : r.why,
          r.fix);
        const c = conflicts[conflicts.length - 1];
        // A swap for the second product must not bring the same ingredient back.
        c.avoidTags = forward ? matching(tags[j], r.b) : matching(tags[j], r.a);
        if (r.verdict === 'tip') c.info = true;
      }
    }
  }
  // ---- Single-product guidance (benzoyl peroxide bleaches fabric, hydroquinone in courses) ----
  conflicts.push(...fragranceNotes(routine, keys, ctx));
  routine.forEach((p, i) => {
    for (const t of PRODUCT_TIPS) {
      if (!tags[i].has(t.tag) || (t.leaveOnOnly && isRinseOff(p))) continue;
      add(i, undefined, 'tip', t.badge, t.title, t.why, t.fix);
      conflicts[conflicts.length - 1].info = true;
    }
  });

  // ---- Rule Set 3a: base mismatch between the layers under/inside face makeup ----
  // Checks (last skincare layer → first primer/foundation) and (primer → foundation).
  const isBase = (p: Product) => FACE_BASE_MAKEUP.includes(p.category);
  const firstBase = routine.findIndex(isBase);
  if (firstBase !== -1) {
    let lastSkin = -1;
    for (let i = 0; i < firstBase; i++) {
      if (!isMakeup(routine[i].category) && routine[i].category !== 'cleanser') lastSkin = i;
    }
    const pairs: [number, number][] = [];
    if (lastSkin !== -1) pairs.push([lastSkin, firstBase]);
    routine.forEach((p, i) => {
      if (p.category !== 'primer') return;
      const f = routine.findIndex((q, j) => j > i && q.category === 'foundation_concealer');
      if (f !== -1) pairs.push([i, f]);
    });
    for (const [u, o] of pairs) checkBasePair(u, o);
  }

  function checkBasePair(u: number, o: number) {
    const under = routine[u];
    const over = routine[o];
    const uLabel = CATEGORY_LABEL[under.category].toLowerCase();
    const oLabel = CATEGORY_LABEL[over.category].toLowerCase();
    const oily = (b: Product['baseType']) => b === 'oil' || b === 'anhydrous';
    if (under.baseType === 'silicone' && over.baseType === 'water') {
      add(u, o, 'pilling_warning', 'PILLING RISK',
        under.category === 'primer' ? 'Silicone primer under water-based foundation' : 'Base Mismatch: Silicone under Water',
        `A water-based ${oLabel} can bead up and roll off the silicone film your ${uLabel} leaves behind.`,
        under.category === 'primer'
          ? 'Match the bases: use a silicone foundation with this primer, or a water-based (gripping) primer with this foundation.'
          : 'Swap to a silicone-based primer/foundation, or let skincare set 3–5 minutes and press (don’t rub) makeup in.');
    } else if (under.baseType === 'water' && over.baseType === 'silicone') {
      add(u, o, 'caution', 'MILD PILLING', 'Moderate Pilling Risk',
        `Silicone ${oLabel} over a ${uLabel} that is still wet can slide or separate.`,
        `Wait about 2 minutes for the ${uLabel} to absorb before applying the ${oLabel}.`);
    } else if (oily(under.baseType) && !oily(over.baseType)) {
      add(u, o, 'caution', 'MAKEUP SLIDE', 'Oil under makeup',
        `Oils and balms stay slippery, so ${oLabel} on top can slide, separate or wear off by midday.`,
        'Save the oil for night, use a lighter moisturizer in the morning, or blot with a tissue before makeup.');
    }
  }

  // ---- Rule Set 3b: film-former serum before mineral sunscreen ----
  routine.forEach((s, si) => {
    if (s.category !== 'sunscreen' || !s.activeGroups.includes('mineral_uv_filter')) return;
    for (let i = 0; i < si; i++) {
      const p = routine[i];
      if ((p.category === 'serum_water' || p.category === 'toner_essence') && p.pillingRiskScore >= 2) {
        add(i, si, 'pilling_warning', 'PILLING RISK', 'Polymer + Mineral Pilling',
          'Gel-forming ingredients (hyaluronic acid, gums, carbomers) can clump with zinc/titanium sunscreen when rubbed.',
          'Use less serum, wait for it to dry, and pat sunscreen in instead of rubbing in circles.');
      }
    }
  });

  // ---- Rule Set 3c: layering ORDER analyzer ----
  // For each product, find the "worst" earlier product that should have come after it.
  for (let j = 1; j < routine.length; j++) {
    const B = routine[j];
    let worst = -1;
    for (let i = 0; i < j; i++) {
      if (outOfOrder(routine[i], B) &&
          (worst === -1 || routine[i].defaultStepOrder > routine[worst].defaultStepOrder)) {
        worst = i;
      }
    }
    if (worst === -1) continue;
    const A = routine[worst];
    const aLabel = CATEGORY_LABEL[A.category];
    const bLabel = CATEGORY_LABEL[B.category];

    if (A.category === 'sunscreen' && !isMakeup(B.category)) {
      add(worst, j, 'danger', 'SPF DILUTION', 'Skincare on top of sunscreen',
        `Rubbing a ${bLabel.toLowerCase()} over sunscreen thins and breaks up the SPF film, lowering your protection.`,
        `Apply the ${bLabel.toLowerCase()} before sunscreen — sunscreen is the last skincare step.`);
    } else if (isMakeup(A.category) && !isMakeup(B.category)) {
      add(worst, j, 'order_error', 'WRONG ORDER', 'Skincare applied over makeup',
        `${bLabel} is skincare — it needs direct contact with skin and will disturb the ${aLabel.toLowerCase()} on top.`,
        'Finish all skincare (ending with sunscreen in the AM) before any makeup.');
    } else if (B.category === 'cleanser') {
      add(worst, j, 'order_error', 'WRONG ORDER', 'Cleanser should be first',
        `Cleansing after the ${aLabel.toLowerCase()} washes it straight off.`,
        'Always cleanse first.');
    } else if (
      (A.category === 'serum_oil_anhydrous' || A.category === 'moisturizer') &&
      (B.category === 'serum_water' || B.category === 'toner_essence')
    ) {
      add(worst, j, 'order_error', 'BLOCKED ABSORPTION', 'Blocked Absorption',
        `The ${aLabel.toLowerCase()} forms a barrier that keeps the ${bLabel.toLowerCase()} from reaching your skin.`,
        'Go thinnest to thickest: water-based layers before oils and creams.');
    } else if (A.category === 'setting_spray') {
      add(worst, j, 'order_error', 'WRONG ORDER', `${bLabel} after setting spray`,
        `Setting spray locks in what’s under it. ${bLabel} applied on top of it goes on patchy and isn’t set.`,
        'Make setting spray your final step.');
    } else if ((A.category === 'powder' || (A.category === 'blush_bronzer' && !isCreamBlush(A))) && isCreamBlush(B)) {
      add(worst, j, 'order_error', 'WRONG ORDER', 'Cream blush or bronzer over powder',
        'Cream and liquid blush or bronzer drags on powder and goes on streaky and patchy.',
        'Apply the cream blush or bronzer first, then set with powder.');
    } else if ((A.category === 'powder' || A.category === 'blush_bronzer') && FACE_BASE_MAKEUP.includes(B.category)) {
      add(worst, j, 'order_error', 'WRONG ORDER', `${bLabel} over ${aLabel.toLowerCase()}`,
        `${bLabel} applied over ${aLabel.toLowerCase()} turns cakey and patchy, and smears the color underneath.`,
        `Apply the ${bLabel.toLowerCase()} first, then ${aLabel.toLowerCase()}.`);
    } else if (A.category === 'foundation_concealer' && B.category === 'primer') {
      add(worst, j, 'order_error', 'WRONG ORDER', 'Primer after foundation',
        'Primer only works when it goes under foundation.',
        'Apply primer first, then foundation.');
    } else {
      add(worst, j, 'order_error', 'WRONG ORDER', `${bLabel} after ${aLabel}`,
        `${bLabel} normally goes before ${aLabel.toLowerCase()} (thinnest to thickest).`,
        'Tap “Auto-Fix Order” to sort your steps.');
    }
  }

  // ---- Slot checks (single product) ----
  routine.forEach((p, i) => {
    if (slot === 'am' && p.activeGroups.includes('retinoid')) {
      add(i, undefined, 'caution', 'USE AT NIGHT', 'Retinoid in the morning',
        'Retinoids break down in sunlight and make skin more sun-sensitive.',
        'Move your retinoid to the PM routine.');
    }
    if (slot === 'pm' && p.category === 'sunscreen') {
      add(i, undefined, 'order_error', 'NOT NEEDED', 'Sunscreen at night',
        'Sunscreen isn’t needed at night and can feel heavy over night treatments.',
        'Remove sunscreen from your PM routine.');
    }
  });

  const exfoliating = routine.some((p) => has(p, ['aha', 'bha', 'retinoid']));
  const hasSpf = routine.some((p) => p.category === 'sunscreen');
  if (slot === 'am' && routine.length > 0 && !hasSpf) {
    const idx = routine.findIndex((p) => has(p, ['aha', 'bha', 'retinoid']));
    // SPF in makeup alone isn't enough: it's never applied thickly enough to reach its number.
    const makeupSpf = tags.some((t, k) => t.has('sunscreen') && isMakeup(routine[k].category));
    add(Math.max(0, idx), undefined, exfoliating ? 'danger' : 'caution', 'NO SPF', 'No sunscreen in your AM routine',
      (exfoliating
        ? 'Acids and retinoids make skin more sensitive to the sun — skipping SPF undoes their benefits.'
        : 'Daily sunscreen is the single most important step against sun damage and dark spots.') +
        (makeupSpf ? ' The SPF in your makeup doesn’t cover it: you’d need several times your usual amount to get the number on the label.' : ''),
      'Add a broad-spectrum SPF 30+ as your last skincare step.');
    conflicts[conflicts.length - 1].addCategory = 'sunscreen';
  }

  // ---- Missing steps ----
  const skin = ctx.skin;
  const hasCat = (c: ProductCategory) => routine.some((p) => p.category === c);
  const strong = routine.findIndex((p) => has(p, ['retinoid', 'aha', 'bha']));
  if (slot === 'pm' && routine.length > 0 && !hasCat('cleanser')) {
    const buildUp = !!skin?.wearsMakeup || !!ctx.am?.some((p) => p.category === 'sunscreen' || isMakeup(p.category));
    add(0, undefined, buildUp ? 'caution' : 'tip', 'MISSING STEP', 'No cleanser at night',
      buildUp
        ? 'Sunscreen and makeup are made to stay put, so water alone won’t lift them. Left on overnight they can clog pores, and your night products can’t reach your skin through them.'
        : 'Cleansing at night removes the day’s oil, sweat and grime so your night products work on clean skin.',
      buildUp
        ? 'Start your night routine with a cleanser. If you wear makeup or water-resistant SPF, an oil or balm first, then your regular cleanser.'
        : 'Start your night routine with a gentle cleanser.');
    conflicts[conflicts.length - 1].addCategory = 'cleanser';
  }
  if (routine.length > 0 && !hasCat('moisturizer')) {
    const dryish = !!skin && (skin.skinType === 'dry' || skin.sensitive || skin.concerns.includes('dehydrated'));
    if (strong !== -1 && slot === 'pm') {
      add(strong, undefined, 'caution', 'MISSING STEP', 'Strong active with no moisturizer',
        'Retinoids and exfoliating acids are drying. Without a moisturizer on top, peeling, tightness and stinging are much more likely.',
        'Finish with a moisturizer (ceramides, glycerin) on the same night.');
      conflicts[conflicts.length - 1].addCategory = 'moisturizer';
    } else if (dryish && hasCat('cleanser')) {
      add(routine.findIndex((p) => p.category === 'cleanser'), undefined, 'caution', 'MISSING STEP', 'No moisturizer for your skin',
        'You told us your skin runs dry or sensitive. After cleansing, it loses water fast without a moisturizer to hold it in.',
        'Add a barrier-friendly moisturizer after your serums (before sunscreen in the morning).');
      conflicts[conflicts.length - 1].addCategory = 'moisturizer';
    }
  }

  // ---- Personal checks (need the skin quiz) ----
  if (skin?.pregnant) {
    routine.forEach((p, i) => {
      if (!p.activeGroups.includes('retinoid') && !p.activeGroups.includes('adapalene')) return;
      add(i, undefined, 'danger', 'PREGNANCY', 'Retinoid while pregnant or breastfeeding',
        'Doctors advise against retinoids (retinol, retinal, tretinoin, adapalene) during pregnancy and breastfeeding, as a precaution.',
        'Pause it and check with your doctor or midwife. Azelaic acid is the usual pregnancy-friendly swap.');
    });
  }

  conflicts.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
  return { conflicts, compatibilityScore: scoreConflicts(conflicts) };
}
