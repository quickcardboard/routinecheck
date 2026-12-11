import { DRYING_ALCOHOLS } from './hair';
import type { ActiveGroup, ConflictSeverity, Product } from './types';

/**
 * How two ingredients (or kinds of product) get along. One table serves both
 * the routine checks and, later, "Can I mix these?".
 *
 * Verdicts, from worst to best:
 *  - avoid     Don't use them in the same routine: one ruins the other, or they stain.
 *  - separate  Fine in your week, not in the same routine: morning and night, or alternate nights.
 *  - go_slow   Fine together, but the pair can irritate: start slowly, watch your skin.
 *  - tip       Fine together, used a certain way.
 *  - fine      A common worry that doesn't hold up (a myth).
 *  - good      They help each other.
 *
 * Evidence:
 *  - strong    Clinical or lab studies on skin products, or official drug labels.
 *  - moderate  Some studies, or long clinical practice.
 *  - limited   Chemistry in a test tube, or expert opinion without skin studies.
 *
 * Wording stays careful ("can", "may"): this is guidance, not medical advice.
 */
export type Verdict = 'avoid' | 'separate' | 'go_slow' | 'tip' | 'fine' | 'good';
export type Evidence = 'strong' | 'moderate' | 'limited';

/** Ingredient tags: the active groups, plus ingredients that only matter in pairs. */
export type Tag =
  | ActiveGroup
  | 'hydroquinone'
  | 'dapsone'
  | 'sulfur'
  | 'minoxidil'
  | 'scrub'
  | 'enzyme'
  | 'drying_alcohol'
  | 'peptide'
  | 'vitamin_e'
  | 'ferulic'
  | 'tranexamic'
  | 'brightener'
  | 'hyaluronic'
  | 'ceramide'
  | 'bakuchiol'
  | 'sunscreen';

export interface Interaction {
  id: string;
  a: Tag[];
  b: Tag[];
  verdict: Verdict;
  evidence: Evidence;
  /** Short badge on the routine card. */
  badge: string;
  title: string;
  /** Why, in plain words. */
  why: string;
  /** What to do. */
  fix: string;
  sources: string[];
}

export const TAG_LABEL: Record<Tag, string> = {
  retinoid: 'Retinoid (retinol, retinal, tretinoin)',
  adapalene: 'Adapalene',
  aha: 'AHA (glycolic, lactic, mandelic)',
  bha: 'BHA (salicylic acid)',
  pha: 'PHA (gluconolactone)',
  vitamin_c_laa: 'Vitamin C (L-ascorbic acid)',
  vitamin_c_derivative: 'Vitamin C derivative',
  benzoyl_peroxide: 'Benzoyl peroxide',
  copper_peptide: 'Copper peptides',
  niacinamide_high: 'Niacinamide',
  azelaic_acid: 'Azelaic acid',
  mineral_uv_filter: 'Zinc oxide / titanium dioxide',
  hydroquinone: 'Hydroquinone',
  dapsone: 'Dapsone',
  sulfur: 'Sulfur',
  minoxidil: 'Minoxidil',
  scrub: 'Physical scrub',
  enzyme: 'Enzyme exfoliant',
  drying_alcohol: 'Drying alcohol',
  peptide: 'Peptides',
  vitamin_e: 'Vitamin E',
  ferulic: 'Ferulic acid',
  tranexamic: 'Tranexamic acid',
  brightener: 'Kojic acid / arbutin',
  hyaluronic: 'Hyaluronic acid',
  ceramide: 'Ceramides',
  bakuchiol: 'Bakuchiol',
  sunscreen: 'Sunscreen',
};

const RETINOIDS: Tag[] = ['retinoid', 'adapalene'];
const ACIDS: Tag[] = ['aha', 'bha'];

const SRC = {
  martin1998: 'https://pubmed.ncbi.nlm.nih.gov/9990414/',
  microsphere: 'https://pubmed.ncbi.nlm.nih.gov/12469785/',
  dapsoneLabel: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cbf9e81e-00ef-4218-975e-6a1610b7f1dd',
  dermnetHq: 'https://dermnetnz.org/topics/hydroquinone',
  lin2005: 'https://pubmed.ncbi.nlm.nih.gov/16185284/',
  kligman: 'https://pubmed.ncbi.nlm.nih.gov/15552597/',
  minoxidil: 'https://pubmed.ncbi.nlm.nih.gov/2328551/',
  spfLayer: 'https://health.clevelandclinic.org/is-the-sunscreen-in-your-makeup-enough',
  bpFabric: 'https://www.consumerreports.org/bed-bath/towels-that-resist-bleaching-from-benzoyl-peroxide/',
  hqStatpearls: 'https://www.ncbi.nlm.nih.gov/books/NBK539693/',
  fragrancePrevalence: 'https://pubmed.ncbi.nlm.nih.gov/26370659/',
  euAllergens: 'https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-products-specific-topics/fragrance-allergens-labelling_en',
} as const;

export const INTERACTIONS: Interaction[] = [
  // ---- avoid ----
  {
    id: 'bp-retinoid',
    a: ['benzoyl_peroxide'],
    b: ['retinoid'],
    verdict: 'avoid',
    evidence: 'strong',
    badge: 'OXIDIZES',
    title: 'Retinoid + benzoyl peroxide',
    why: 'Benzoyl peroxide breaks down tretinoin and retinol on contact, especially in light: in one study half the tretinoin was gone in 2 hours. Adapalene is the exception and stays stable with it.',
    fix: 'Use benzoyl peroxide in the morning and your retinoid at night, or switch to adapalene, which you can use with it.',
    sources: [SRC.martin1998, SRC.microsphere],
  },
  {
    id: 'bp-hydroquinone',
    a: ['benzoyl_peroxide'],
    b: ['hydroquinone'],
    verdict: 'avoid',
    evidence: 'strong',
    badge: 'STAINS',
    title: 'Hydroquinone + benzoyl peroxide',
    why: 'Peroxides react with hydroquinone and can leave temporary dark stains on the skin, and the pair is irritating.',
    fix: 'Don’t use them on the same day. If you need both, ask your dermatologist how to space them.',
    sources: [SRC.dermnetHq, SRC.hqStatpearls],
  },
  {
    id: 'bp-dapsone',
    a: ['benzoyl_peroxide'],
    b: ['dapsone'],
    verdict: 'avoid',
    evidence: 'strong',
    badge: 'STAINS',
    title: 'Dapsone + benzoyl peroxide',
    why: 'Used together they can turn skin and facial hair yellow or orange. It fades, but can take weeks.',
    fix: 'Use them at different times of day, for example benzoyl peroxide in the morning and dapsone at night.',
    sources: [SRC.dapsoneLabel],
  },

  // ---- separate ----
  {
    id: 'retinoid-acid',
    a: RETINOIDS,
    b: ACIDS,
    verdict: 'separate',
    evidence: 'moderate',
    badge: 'BARRIER RISK',
    title: 'Retinoid + exfoliating acid',
    why: 'Both speed up cell turnover. Together in one routine they often cause peeling, stinging and a damaged skin barrier, especially while you’re still getting used to the retinoid.',
    fix: 'Alternate nights: acid one night, retinoid the next, with a rest night when your skin feels tight.',
    sources: [],
  },
  {
    id: 'two-retinoids',
    a: RETINOIDS,
    b: RETINOIDS,
    verdict: 'separate',
    evidence: 'moderate',
    badge: 'DOUBLED UP',
    title: 'Two retinoids in one routine',
    why: 'Two retinoids don’t work twice as well, but they do irritate twice as much: redness, peeling and flaking are the usual result.',
    fix: 'Keep the one you tolerate best and drop the other, or use them on different nights.',
    sources: [],
  },
  {
    id: 'aha-bha',
    a: ['aha'],
    b: ['bha'],
    verdict: 'separate',
    evidence: 'moderate',
    badge: 'OVER-EXFOLIATION',
    title: 'AHA + BHA from separate products',
    why: 'Stacking acids from different products can over-exfoliate. Products made with both are balanced for it; two separate ones usually aren’t.',
    fix: 'Use one acid per routine, or alternate days.',
    sources: [],
  },
  {
    id: 'exfoliant-scrub',
    a: [...RETINOIDS, ...ACIDS],
    b: ['scrub', 'enzyme'],
    verdict: 'separate',
    evidence: 'moderate',
    badge: 'OVER-EXFOLIATION',
    title: 'Scrub or enzyme peel with a strong active',
    why: 'Retinoids and acids already thin out the outer skin layer. A scrub or enzyme peel on top of them removes too much, leaving skin raw and sensitive.',
    fix: 'Use the scrub or peel on a night without your retinoid or acid, at most once or twice a week.',
    sources: [],
  },
  {
    id: 'vitc-copper',
    a: ['vitamin_c_laa'],
    b: ['copper_peptide'],
    verdict: 'separate',
    evidence: 'limited',
    badge: 'INACTIVATES',
    title: 'Vitamin C + copper peptides',
    why: 'Copper speeds up the breakdown of pure vitamin C (L-ascorbic acid), and the low pH vitamin C needs can loosen the peptide’s hold on its copper. Shown in the lab; not yet tested on skin.',
    fix: 'Vitamin C in the morning, copper peptides at night.',
    sources: [],
  },
  {
    id: 'vitc-bp',
    a: ['vitamin_c_laa'],
    b: ['benzoyl_peroxide'],
    verdict: 'separate',
    evidence: 'limited',
    badge: 'INACTIVATES',
    title: 'Vitamin C + benzoyl peroxide',
    why: 'Benzoyl peroxide is a strong oxidizer and pure vitamin C is used up by oxidation, so layering them wastes the vitamin C. Based on chemistry, not skin studies.',
    fix: 'Vitamin C in the morning, benzoyl peroxide at night (or the other way round).',
    sources: [],
  },
  {
    id: 'vitc-retinoid',
    a: ['vitamin_c_laa'],
    b: RETINOIDS,
    verdict: 'separate',
    evidence: 'limited',
    badge: 'IRRITATION RISK',
    title: 'Vitamin C + retinoid',
    why: 'They don’t cancel each other out, but both can sting, and pure vitamin C works best at a low pH. Vitamin C is also more useful by day, under sunscreen.',
    fix: 'Vitamin C in the morning, retinoid at night: you get the most from both.',
    sources: [],
  },

  // ---- go slow ----
  {
    id: 'bp-acid',
    a: ['benzoyl_peroxide'],
    b: ACIDS,
    verdict: 'go_slow',
    evidence: 'moderate',
    badge: 'DRYING',
    title: 'Benzoyl peroxide + exfoliating acid',
    why: 'A common acne pairing that works, but it’s drying. Flaking and tightness are the usual signs of too much.',
    fix: 'Start with one of them every other day, and keep a plain moisturizer on top.',
    sources: [],
  },
  {
    id: 'sulfur-strong',
    a: ['sulfur'],
    b: ['benzoyl_peroxide', ...RETINOIDS, ...ACIDS],
    verdict: 'go_slow',
    evidence: 'moderate',
    badge: 'DRYING',
    title: 'Sulfur with another acne active',
    why: 'Sulfur dries out spots, and so does the other active. Together they can over-dry skin.',
    fix: 'Use sulfur as a spot treatment only, or on nights without the other active.',
    sources: [],
  },
  {
    id: 'vitc-acid',
    a: ['vitamin_c_laa'],
    b: ACIDS,
    verdict: 'go_slow',
    evidence: 'limited',
    badge: 'MAY STING',
    title: 'Vitamin C + exfoliating acid',
    why: 'They don’t cancel each other out (a common myth), but both are acidic, so layering them can sting sensitive skin.',
    fix: 'If it stings, use the acid at night and vitamin C in the morning.',
    sources: [],
  },
  {
    id: 'retinoid-pha',
    a: RETINOIDS,
    b: ['pha'],
    verdict: 'go_slow',
    evidence: 'limited',
    badge: 'GO SLOW',
    title: 'Retinoid + PHA',
    why: 'PHAs are the gentlest acids, so this pair is usually fine, but it still adds exfoliation on top of the retinoid.',
    fix: 'Add the PHA once your skin is used to the retinoid, and back off if it stings.',
    sources: [],
  },
  {
    id: 'strong-alcohol',
    a: [...RETINOIDS, ...ACIDS, 'benzoyl_peroxide'],
    b: ['drying_alcohol'],
    verdict: 'go_slow',
    evidence: 'limited',
    badge: 'DRYING',
    title: 'Alcohol-heavy product with a strong active',
    why: 'A product with drying alcohol near the top of its list strips moisture that skin on retinoids, acids or benzoyl peroxide needs.',
    fix: 'Swap the alcohol-heavy toner or serum for an alcohol-free one.',
    sources: [],
  },
  {
    id: 'copper-acid',
    a: ['copper_peptide'],
    b: ACIDS,
    verdict: 'tip',
    evidence: 'limited',
    badge: 'TIP',
    title: 'Copper peptides + exfoliating acid',
    why: 'Strong acids may loosen the copper from the peptide, so the peptide may work less well. Lab chemistry only.',
    fix: 'Use them on different nights to be safe.',
    sources: [],
  },
  {
    id: 'minoxidil-retinoid',
    a: ['minoxidil'],
    b: ['retinoid'],
    verdict: 'tip',
    evidence: 'strong',
    badge: 'TIP',
    title: 'Minoxidil + tretinoin',
    why: 'Tretinoin can raise how much minoxidil the scalp absorbs (about three times in one study). That can help, but it can also bring more side effects and irritation.',
    fix: 'Only combine them on the scalp if your doctor has suggested it.',
    sources: [SRC.minoxidil],
  },

  // ---- fine (myths) ----
  {
    id: 'niacinamide-vitc',
    a: ['niacinamide_high'],
    b: ['vitamin_c_laa', 'vitamin_c_derivative'],
    verdict: 'fine',
    evidence: 'moderate',
    badge: 'MYTH',
    title: 'Niacinamide + vitamin C',
    why: 'The worry comes from old tests that heated the two together for a long time. At skin temperature they don’t turn into anything irritating, and many products contain both.',
    fix: 'Use them together. If very strong vitamin C stings, let it dry before the niacinamide.',
    sources: [],
  },
  {
    id: 'niacinamide-acid',
    a: ['niacinamide_high'],
    b: ACIDS,
    verdict: 'fine',
    evidence: 'limited',
    badge: 'MYTH',
    title: 'Niacinamide + exfoliating acid',
    why: 'The fear is that acid turns niacinamide into a flushing form. That needs heat and time, not a few minutes on skin.',
    fix: 'Use them together. If you flush, give the acid a few minutes before the niacinamide.',
    sources: [],
  },
  {
    id: 'copper-retinoid',
    a: ['copper_peptide'],
    b: RETINOIDS,
    verdict: 'fine',
    evidence: 'limited',
    badge: 'MYTH',
    title: 'Copper peptides + retinoid',
    why: 'There’s no known chemical problem between them. The only caution is irritation if your skin is new to the retinoid.',
    fix: 'Use them together, or on alternate nights while your skin adjusts.',
    sources: [],
  },
  {
    id: 'peptide-acid',
    a: ['peptide'],
    b: [...ACIDS, 'vitamin_c_laa'],
    verdict: 'fine',
    evidence: 'limited',
    badge: 'MYTH',
    title: 'Peptides + acids or vitamin C',
    why: 'Signal peptides (like matrixyl or argireline) are not known to be harmed by a few minutes next to an acid on skin.',
    fix: 'Use them together; apply the thinnest product first.',
    sources: [],
  },
  {
    id: 'spf-layering',
    a: ['sunscreen'],
    b: ['sunscreen'],
    verdict: 'tip',
    evidence: 'moderate',
    badge: 'TIP',
    title: 'Sunscreen + SPF makeup',
    why: 'SPF numbers don’t add up: SPF 30 sunscreen plus SPF 15 foundation isn’t SPF 45. Makeup is rarely applied thickly enough to reach its own SPF.',
    fix: 'Rely on a full layer of your sunscreen. Treat SPF in makeup as a small bonus.',
    sources: [SRC.spfLayer],
  },

  // ---- good ----
  {
    id: 'adapalene-bp',
    a: ['adapalene'],
    b: ['benzoyl_peroxide'],
    verdict: 'good',
    evidence: 'strong',
    badge: 'GOOD PAIR',
    title: 'Adapalene + benzoyl peroxide',
    why: 'Adapalene stays stable next to benzoyl peroxide, and the pair is a standard acne treatment, sold together in one gel.',
    fix: 'Use them together at night. Start every other night, because the pair can be drying.',
    sources: [SRC.martin1998],
  },
  {
    id: 'vitc-e-ferulic',
    a: ['vitamin_c_laa'],
    b: ['vitamin_e', 'ferulic'],
    verdict: 'good',
    evidence: 'strong',
    badge: 'GOOD PAIR',
    title: 'Vitamin C + vitamin E and ferulic acid',
    why: 'Ferulic acid keeps vitamins C and E stable, and together they doubled the sun protection they gave skin in the lab.',
    fix: 'Use them in the morning, under sunscreen.',
    sources: [SRC.lin2005],
  },
  {
    id: 'vitc-spf',
    a: ['vitamin_c_laa', 'vitamin_c_derivative'],
    b: ['sunscreen'],
    verdict: 'good',
    evidence: 'moderate',
    badge: 'GOOD PAIR',
    title: 'Vitamin C + sunscreen',
    why: 'Sunscreen blocks most UV; vitamin C mops up some of the damage from what gets through.',
    fix: 'Vitamin C first, sunscreen last, in the morning.',
    sources: [],
  },
  {
    id: 'niacinamide-retinoid',
    a: ['niacinamide_high'],
    b: RETINOIDS,
    verdict: 'good',
    evidence: 'moderate',
    badge: 'GOOD PAIR',
    title: 'Niacinamide + retinoid',
    why: 'Niacinamide supports the skin barrier, which can make a retinoid easier to tolerate.',
    fix: 'Use them together at night.',
    sources: [],
  },
  {
    id: 'retinoid-barrier',
    a: RETINOIDS,
    b: ['ceramide', 'hyaluronic'],
    verdict: 'good',
    evidence: 'moderate',
    badge: 'GOOD PAIR',
    title: 'Retinoid + ceramides or hyaluronic acid',
    why: 'Hydrating, barrier-repairing ingredients cushion the dryness retinoids cause.',
    fix: 'Retinoid first, then a moisturizer with ceramides or hyaluronic acid.',
    sources: [],
  },
  {
    id: 'hq-retinoid',
    a: ['hydroquinone'],
    b: ['retinoid'],
    verdict: 'good',
    evidence: 'strong',
    badge: 'GOOD PAIR',
    title: 'Hydroquinone + tretinoin',
    why: 'A classic pairing for dark patches (melasma): tretinoin helps hydroquinone work better, and prescription creams combine them. It can be irritating.',
    fix: 'Use as your dermatologist directs, at night, with daily sunscreen.',
    sources: [SRC.kligman],
  },
  {
    id: 'azelaic-combos',
    a: ['azelaic_acid'],
    b: [...RETINOIDS, 'niacinamide_high', 'benzoyl_peroxide'],
    verdict: 'good',
    evidence: 'moderate',
    badge: 'GOOD PAIR',
    title: 'Azelaic acid with retinoids, niacinamide or benzoyl peroxide',
    why: 'Azelaic acid is gentle and is commonly combined with these for acne, redness and dark marks.',
    fix: 'Use them together; start slowly if your skin is sensitive.',
    sources: [],
  },
  {
    id: 'brighteners',
    a: ['tranexamic', 'brightener'],
    b: ['vitamin_c_laa', 'vitamin_c_derivative', 'niacinamide_high', 'aha'],
    verdict: 'good',
    evidence: 'limited',
    badge: 'GOOD PAIR',
    title: 'Brightening ingredients together',
    why: 'Tranexamic acid, kojic acid and arbutin work on dark spots in different ways from vitamin C, niacinamide and AHAs, so they’re often combined.',
    fix: 'Use them together, with daily sunscreen.',
    sources: [],
  },
  {
    id: 'bakuchiol-retinoid',
    a: ['bakuchiol'],
    b: ['retinoid'],
    verdict: 'fine',
    evidence: 'limited',
    badge: 'FINE',
    title: 'Bakuchiol + retinol',
    why: 'Bakuchiol isn’t a retinoid and doesn’t clash with one; some products contain both.',
    fix: 'Use them together.',
    sources: [],
  },
];

/** Single-product guidance shown when a product is in a routine. */
export interface ProductTip {
  id: string;
  tag: Tag;
  /** Only for leave-on products (a rinse-off cleanser doesn't stay on long enough). */
  leaveOnOnly?: boolean;
  badge: string;
  title: string;
  why: string;
  fix: string;
  sources: string[];
}

export const PRODUCT_TIPS: ProductTip[] = [
  {
    id: 'bp-bleach',
    tag: 'benzoyl_peroxide',
    leaveOnOnly: true,
    badge: 'BLEACHES',
    title: 'Benzoyl peroxide bleaches fabric',
    why: 'Benzoyl peroxide bleaches towels, pillowcases and clothes, and can lighten eyebrows and hair at the hairline.',
    fix: 'Use white towels and pillowcases, let it dry fully, and keep it away from brows and hairline.',
    sources: [SRC.bpFabric],
  },
  {
    id: 'hq-cycles',
    tag: 'hydroquinone',
    badge: 'TIP',
    title: 'Hydroquinone works in courses',
    why: 'Hydroquinone is meant for a few months at a time. Long, unbroken use can rarely darken skin instead (ochronosis), and sun undoes its effect.',
    fix: 'Use it in courses as your dermatologist directs, with sunscreen every day.',
    sources: [SRC.hqStatpearls, SRC.dermnetHq],
  },
];

// ---------------------------------------------------------------------------
// Tagging a product
// ---------------------------------------------------------------------------

const EXACT: Record<string, Tag> = {
  hydroquinone: 'hydroquinone',
  dapsone: 'dapsone',
  sulfur: 'sulfur',
  sulphur: 'sulfur',
  minoxidil: 'minoxidil',
  papain: 'enzyme',
  bromelain: 'enzyme',
  subtilisin: 'enzyme',
  tocopherol: 'vitamin_e',
  'tocopheryl acetate': 'vitamin_e',
  'ferulic acid': 'ferulic',
  'tranexamic acid': 'tranexamic',
  'kojic acid': 'brightener',
  'alpha-arbutin': 'brightener',
  arbutin: 'brightener',
  'sodium hyaluronate': 'hyaluronic',
  'hydrolyzed hyaluronic acid': 'hyaluronic',
  bakuchiol: 'bakuchiol',
  pumice: 'scrub',
  perlite: 'scrub',
  'jojoba esters': 'scrub',
};
/** Ground shells, pits and seeds: the grit in a scrub. */
const SCRUB = /(shell|seed|kernel|pit|stone|husk) powder$/;
const PEPTIDE = /^(palmitoyl|acetyl|myristoyl|hexanoyl) .*peptide|^(acetyl hexapeptide|palmitoyl tripeptide|palmitoyl pentapeptide|palmitoyl tetrapeptide|tripeptide|hexapeptide|oligopeptide)-\d+/;

/** A product's tags: its active groups plus the ingredients that matter in pairs. */
export function tagsOf(p: Product): Set<Tag> {
  const tags = new Set<Tag>(p.activeGroups);
  const scrubbable = p.category === 'cleanser' || /scrub|polish|exfoliat/i.test(p.name);
  p.rawIngredients.forEach((i, idx) => {
    const t = EXACT[i] === 'scrub' ? undefined : EXACT[i];
    // Vitamin E is in many lists as a preservative helper; it only counts with vitamin C up top.
    if (t && !(t === 'vitamin_e' && idx > 12)) tags.add(t);
    // Grit only scrubs in something you rub and rinse: in a sunscreen or cream it's texture.
    if ((SCRUB.test(i) || EXACT[i] === 'scrub') && scrubbable) tags.add('scrub');
    if (PEPTIDE.test(i) && !i.includes('copper')) tags.add('peptide');
    if (/^ceramide /.test(i)) tags.add('ceramide');
    if (idx < 3 && DRYING_ALCOHOLS.has(i) && (p.category === 'toner_essence' || p.category === 'serum_water')) tags.add('drying_alcohol');
  });
  if (p.category === 'sunscreen' || /\bspf ?\d/i.test(p.name)) tags.add('sunscreen');
  return tags;
}

/** Rinse-off products touch skin briefly, so pair worries mostly don't apply. */
export const isRinseOff = (p: Product) =>
  p.category === 'cleanser' || p.category === 'shampoo' || p.category === 'conditioner' || p.category === 'hair_mask';

/**
 * Fragrance ingredients that cause allergic rashes most often or most
 * strongly. Ordinary fragrance is handled by the quiz ranking; these get a
 * note on leave-on products for people with sensitive skin.
 */
export const STRONG_FRAGRANCE_ALLERGENS: Record<string, string> = {
  isoeugenol: 'isoeugenol',
  hydroxycitronellal: 'hydroxycitronellal',
  'butylphenyl methylpropional': 'lilial (butylphenyl methylpropional)',
  'hydroxyisohexyl 3-cyclohexene carboxaldehyde': 'lyral (HICC)',
  cinnamal: 'cinnamal',
  'cinnamyl alcohol': 'cinnamyl alcohol',
  'evernia prunastri extract': 'oakmoss',
  'evernia furfuracea extract': 'treemoss',
};
export const FRAGRANCE_SOURCES = [SRC.fragrancePrevalence, SRC.euAllergens];

/** The routine severity for a verdict, or none for pairs that are fine. */
export function severityOf(v: Verdict, rinseOff = false): ConflictSeverity | undefined {
  const s: Partial<Record<Verdict, ConflictSeverity>> = rinseOff
    ? { avoid: 'caution', separate: 'tip' }
    : { avoid: 'danger', separate: 'caution', go_slow: 'tip', tip: 'tip' };
  return s[v];
}

/** Which tags of `p` match one side of the rule. */
export const matching = (tags: Set<Tag>, side: Tag[]) => side.filter((t) => tags.has(t));
