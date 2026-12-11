import {
  CATEGORY_LABEL,
  isMakeup,
  type ActiveGroup,
  type ConflictResult,
  type ConflictSeverity,
  type Product,
  type RoutineAnalysis,
  type Slot,
} from './types';

// ---------------------------------------------------------------------------
// Rule Set 2 — active clashes (same slot)
// Wording is deliberately cautious ("may", "risk"): this is guidance, not
// medical advice. Rules have been softened vs. the original spec where the
// evidence is weak (e.g. Vitamin C + Niacinamide was dropped).
// ---------------------------------------------------------------------------

interface ActiveRule {
  a: ActiveGroup[];
  b: ActiveGroup[];
  severity: ConflictSeverity;
  badge: string;
  title: string;
  explanation: string;
  fix: string;
}

export const ACTIVE_RULES: ActiveRule[] = [
  {
    a: ['vitamin_c_laa'],
    b: ['copper_peptide'],
    severity: 'danger',
    badge: 'INACTIVATES',
    title: 'Vitamin C + Copper Peptides',
    explanation:
      'Copper can oxidize pure L-Ascorbic Acid, which may make both products less effective.',
    fix: 'Use Vitamin C in the AM and copper peptides in the PM.',
  },
  {
    a: ['retinoid'],
    b: ['benzoyl_peroxide'],
    severity: 'danger',
    badge: 'OXIDIZES',
    title: 'Retinoid + Benzoyl Peroxide',
    explanation:
      'Benzoyl peroxide can break down retinol and tretinoin on contact. (Adapalene is the exception — it is stable with BP.)',
    fix: 'Use benzoyl peroxide in the AM and your retinoid in the PM.',
  },
  {
    a: ['retinoid'],
    b: ['aha', 'bha'],
    severity: 'danger',
    badge: 'BARRIER RISK',
    title: 'Retinoid + Exfoliating Acid',
    explanation:
      'Layering a retinoid with AHA/BHA in one routine raises the risk of irritation, peeling and a damaged skin barrier — especially for beginners.',
    fix: 'Alternate nights (acid one night, retinoid the next, then recovery nights).',
  },
  {
    a: ['aha'],
    b: ['bha'],
    severity: 'caution',
    badge: 'OVER-EXFOLIATION',
    title: 'AHA + BHA from separate products',
    explanation:
      'Stacking alpha and beta hydroxy acids from different products can over-exfoliate. Products formulated with both are usually balanced for it.',
    fix: 'Pick one acid per routine, or alternate days.',
  },
  {
    a: ['retinoid'],
    b: ['vitamin_c_laa'],
    severity: 'caution',
    badge: 'IRRITATION RISK',
    title: 'Retinoid + L-Ascorbic Acid',
    explanation:
      'Both can be irritating, and they work best at different pH levels.',
    fix: 'Keep Vitamin C in the AM and your retinoid in the PM.',
  },
];

const has = (p: Product, groups: ActiveGroup[]) => p.activeGroups.some((g) => groups.includes(g));

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

const PENALTY: Record<ConflictSeverity, number> = {
  danger: 25,
  pilling_warning: 12,
  caution: 10,
  order_error: 8,
};

export function scoreConflicts(conflicts: ConflictResult[]): number {
  const total = conflicts.reduce((s, c) => s + PENALTY[c.severity], 0);
  return Math.max(0, 100 - total);
}

export const SEVERITY_RANK: Record<ConflictSeverity, number> = {
  danger: 4,
  pilling_warning: 3,
  caution: 2,
  order_error: 1,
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

export function analyzeRoutine(
  routine: Product[],
  slot: Slot,
  keys: string[] = routine.map((p) => p.id),
): RoutineAnalysis {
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

  // ---- Rule Set 2: active clashes between every unique pair ----
  for (let i = 0; i < routine.length; i++) {
    for (let j = i + 1; j < routine.length; j++) {
      const A = routine[i];
      const B = routine[j];
      for (const r of ACTIVE_RULES) {
        if ((has(A, r.a) && has(B, r.b)) || (has(A, r.b) && has(B, r.a))) {
          add(i, j, r.severity, r.badge, r.title, r.explanation, r.fix);
        }
      }
    }
  }

  // ---- Rule Set 3a: base mismatch (last prep vs first makeup) ----
  let lastPrep = -1;
  let firstMakeup = -1;
  routine.forEach((p, i) => {
    if (p.category === 'moisturizer' || p.category === 'sunscreen') lastPrep = i;
    if (firstMakeup === -1 && isMakeup(p.category)) firstMakeup = i;
  });
  if (lastPrep !== -1 && firstMakeup !== -1 && lastPrep < firstMakeup) {
    const prep = routine[lastPrep];
    const mk = routine[firstMakeup];
    if (prep.baseType === 'silicone' && mk.baseType === 'water') {
      add(lastPrep, firstMakeup, 'pilling_warning', 'PILLING RISK', 'Base Mismatch: Silicone under Water',
        'A water-based makeup layer can bead up and roll off a silicone film underneath.',
        'Swap to a silicone-based primer/foundation, or let skincare set 3–5 minutes and press (don’t rub) makeup in.');
    } else if (prep.baseType === 'water' && mk.baseType === 'silicone') {
      add(lastPrep, firstMakeup, 'caution', 'MILD PILLING', 'Moderate Pilling Risk',
        'Silicone makeup over skincare that is still wet can slide or separate.',
        'Wait about 2 minutes for water-based layers to absorb before applying silicone makeup.');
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
      if (routine[i].defaultStepOrder > B.defaultStepOrder &&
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
    add(Math.max(0, idx), undefined, exfoliating ? 'danger' : 'caution', 'NO SPF', 'No sunscreen in your AM routine',
      exfoliating
        ? 'Acids and retinoids make skin more sensitive to the sun — skipping SPF undoes their benefits.'
        : 'Daily sunscreen is the single most important step against sun damage and dark spots.',
      'Add a broad-spectrum SPF 30+ as your last skincare step.');
  }

  conflicts.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
  return { conflicts, compatibilityScore: scoreConflicts(conflicts) };
}
