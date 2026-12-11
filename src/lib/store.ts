import { useCallback, useEffect, useMemo, useState } from 'react';
import { CATALOG } from '../data/catalog';
import { realById, stepLabel } from '../data/realProducts';

const stepLabelOf = (p: Product) => (stepLabel(p.id) ?? p.name).toLowerCase();
import { areaOfCategory, areaOfSlot, CATEGORY_ORDER, isHair, type Product, type Slot } from './engine/types';
import { autoSortRoutine } from './engine/conflictEngine';
import { guessHairCategory, guessHairCategoryFromName, type HairProfile } from './engine/hair';
import type { SkinAnswers } from './recommend/skinQuiz';

export interface RoutineEntry {
  key: string;
  productId: string;
  /** From the quiz: a type of product, shown with options, until the user picks one or adds their own. */
  suggested?: true;
  /** From the quiz (suggested, or one of its options the user picked): their own product replaces it. */
  fromQuiz?: true;
}

/** What adding a product did, for the message under the routine. */
export interface AddResult {
  slot: Slot;
  key: string;
  /** It took the place of this quiz step (product name). */
  replaced?: string;
  /** The routine already had this kind of product: the entry it doubles up with. */
  duplicateOf?: RoutineEntry;
}

/** An example routine being previewed. It never touches the user's own routine. */
export interface DemoState {
  presetId: string;
  slot: Slot;
  entries: RoutineEntry[];
}

interface State {
  custom: Product[];
  am: RoutineEntry[];
  pm: RoutineEntry[];
  wash: RoutineEntry[];
  refresh: RoutineEntry[];
  hairProfile?: HairProfile;
  skinProfile?: SkinAnswers;
  /** Set once hair products saved before the Hair tab existed were moved there. */
  hairMoved?: boolean;
  demo?: DemoState;
  /** Options the user chose for a quiz step (step → product), in the quiz or in a routine. */
  picks?: Record<string, string>;
}

/** Remember a chosen option for its quiz step. */
const withPick = (s: State, productId: string): State => {
  const step = realById(productId)?.replaces;
  return step ? { ...s, picks: { ...s.picks, [step]: productId } } : s;
};

/**
 * Where a product goes when added: hair products to the hair routine (dry
 * shampoo between washes), everything else to skin. The routine on screen
 * wins when it's the right kind.
 */
export function slotFor(product: Product, current: Slot): Slot {
  if (isHair(product.category)) {
    if (product.category === 'dry_shampoo') return 'refresh';
    return areaOfSlot(current) === 'hair' ? current : 'wash';
  }
  return areaOfSlot(current) === 'skin' ? current : 'am';
}

/** New products go where they belong (before the first later step), not at the bottom. */
function insertInOrder(list: RoutineEntry[], entry: RoutineEntry, order: number, orderOf: (id: string) => number): RoutineEntry[] {
  const at = list.findIndex((e) => orderOf(e.productId) > order);
  return at === -1 ? [...list, entry] : [...list.slice(0, at), entry, ...list.slice(at)];
}

/** Hair products added before the Hair tab existed (e.g. a shampoo saved as "Cleanser") move there once. */
function moveHairProducts(s: State): State {
  if (s.hairMoved) return s;
  const moved = new Set<string>();
  const custom = s.custom.map((p) => {
    if (areaOfCategory(p.category) === 'hair') return p;
    const cat = guessHairCategory(p.rawIngredients) ?? guessHairCategoryFromName(`${p.brand} ${p.name}`);
    if (!cat) return p;
    moved.add(p.id);
    return { ...p, category: cat, defaultStepOrder: CATEGORY_ORDER[cat] };
  });
  const stay = (l: RoutineEntry[]) => l.filter((e) => !moved.has(e.productId));
  const go = [...s.am, ...s.pm].filter((e) => moved.has(e.productId));
  const unique = go.filter((e, i) => go.findIndex((x) => x.productId === e.productId) === i);
  return { ...s, custom, am: stay(s.am), pm: stay(s.pm), wash: [...s.wash, ...unique], hairMoved: true };
}

const STORAGE_KEY = 'routinecheck:v1';
let n = 0;
const newKey = () => `e${Date.now().toString(36)}${(n++).toString(36)}`;
/** From the quiz, a step stays a suggestion unless the user already chose its product. */
const entries = (ids: string[], suggested = false, picked: (id: string) => boolean = () => false): RoutineEntry[] =>
  ids.map((productId) =>
    !suggested
      ? { key: newKey(), productId }
      : picked(productId)
        ? { key: newKey(), productId, fromQuiz: true }
        : { key: newKey(), productId, suggested: true, fromQuiz: true },
  );

const isConcealer = (p?: Product) => p?.category === 'foundation_concealer' && /conceal/i.test(`${p.name}`);
/** The kind of product, for matching steps: concealer and foundation share a category but not a step. */
const kindOf = (p?: Product) => (p ? `${p.category}${isConcealer(p) ? ':concealer' : ''}` : '');
/**
 * Kinds where two in one routine is normal and worth no question: several
 * serums or treatments, toner plus essence, blush plus bronzer, a few stylers.
 */
const LAYERED_KINDS = new Set<string>([
  'serum_water', 'serum_oil_anhydrous', 'toner_essence', 'blush_bronzer', 'eye_makeup', 'lip_makeup',
  'hair_styler', 'leave_in', 'hair_oil_serum', 'scalp_treatment',
]);
/** Same kind, but not an oil cleanser next to a water one: that's a double cleanse. */
function doublesUp(a: Product, b: Product): boolean {
  if (kindOf(a) !== kindOf(b) || LAYERED_KINDS.has(kindOf(a))) return false;
  const oily = (p: Product) => p.baseType === 'oil' || p.baseType === 'anhydrous';
  return !(a.category === 'cleanser' && oily(a) !== oily(b));
}

/**
 * The quiz step a newly added product takes the place of: same kind of product
 * (a concealer replaces the concealer, not the foundation), still a suggestion
 * before a step whose option was picked, and the same base when there are two
 * (an oil and a gel cleanser). Never a product the user added themselves.
 */
function quizStepFor(list: RoutineEntry[], product: Product, byId: Map<string, Product>): RoutineEntry | undefined {
  const same = list.filter((e) => (e.fromQuiz || e.suggested) && kindOf(byId.get(e.productId)) === kindOf(product));
  const base = (e: RoutineEntry) => byId.get(e.productId)?.baseType === product.baseType;
  return same.find((e) => e.suggested && base(e)) ?? same.find((e) => e.suggested) ?? same.find(base) ?? same[0];
}

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return moveHairProducts({ wash: [], refresh: [], ...JSON.parse(raw) });
  } catch {
    /* ignore */
  }
  return { custom: [], am: [], pm: [], wash: [], refresh: [], hairMoved: true };
}

export function useRoutineStore() {
  const [state, setState] = useState<State>(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const allProducts = useMemo(() => [...state.custom, ...CATALOG], [state.custom]);
  const byId = useMemo(() => new Map(allProducts.map((p) => [p.id, p])), [allProducts]);

  const listFor = (s: State, slot: Slot) => (s.demo && s.demo.slot === slot ? s.demo.entries : s[slot]);

  const resolve = useCallback(
    (slot: Slot) =>
      listFor(state, slot)
        .map((e) => ({ entry: e, product: byId.get(e.productId) }))
        .filter((x): x is { entry: RoutineEntry; product: Product } => !!x.product),
    [state, byId],
  );

  // Edits go to the example while one is open on that slot, else to the user's routine.
  const update = (slot: Slot, fn: (list: RoutineEntry[]) => RoutineEntry[]) =>
    setState((s) =>
      s.demo && s.demo.slot === slot ? { ...s, demo: { ...s.demo, entries: fn(s.demo.entries) } } : { ...s, [slot]: fn(s[slot]) },
    );

  return {
    allProducts,
    customProducts: state.custom,
    resolve,
    demo: state.demo,
    hasOwnRoutine: state.am.length + state.pm.length > 0,
    hasOwnHairRoutine: state.wash.length + state.refresh.length > 0,
    hairProfile: state.hairProfile,
    setHairProfile: (hairProfile: HairProfile) => setState((s) => ({ ...s, hairProfile })),
    skinProfile: state.skinProfile,
    setSkinProfile: (skinProfile: SkinAnswers) => setState((s) => ({ ...s, skinProfile })),
    /** Open an example routine without touching the user's own. */
    startDemo: (presetId: string, slot: Slot, ids: string[]) =>
      setState((s) => ({ ...s, demo: { presetId, slot, entries: entries(ids) } })),
    exitDemo: () => setState((s) => ({ ...s, demo: undefined })),
    /**
     * Adding a real product always goes to the user's routine (and closes any
     * example). Hair products go to the hair routine wherever they were added
     * from; returns the routine it went to.
     */
    addProduct(current: Slot, product: Product): AddResult {
      const slot = slotFor(product, current);
      // Worked out from the routine as it is now, so the screen can say what happened.
      const hit = quizStepFor(state[slot], product, byId);
      const key = hit?.key ?? newKey();
      const duplicateOf = hit ? undefined : state[slot].find((e) => { const p = byId.get(e.productId); return !!p && doublesUp(p, product); });
      setState((s) => {
        const custom = byId.has(product.id) ? s.custom : [product, ...s.custom];
        if (hit) {
          // Your own product takes the place of the quiz's step (in the other
          // skin routine too, when the same quiz product is there).
          const swap = (l: RoutineEntry[]) =>
            l.map((e) => ((e.fromQuiz || e.suggested) && e.productId === hit.productId ? { key: e.key, productId: product.id } : e));
          const other: Slot | undefined = slot === 'am' ? 'pm' : slot === 'pm' ? 'am' : undefined;
          return { ...s, demo: undefined, custom, [slot]: swap(s[slot]), ...(other ? { [other]: swap(s[other]) } : {}) };
        }
        return {
          ...s,
          demo: undefined,
          custom,
          [slot]: insertInOrder(s[slot], { key, productId: product.id }, product.defaultStepOrder, (id) => byId.get(id)?.defaultStepOrder ?? 0),
        };
      });
      const old = hit && byId.get(hit.productId);
      return { slot, key, duplicateOf, replaced: old ? (hit!.suggested ? stepLabelOf(old) : `${old.brand} ${old.name}`) : undefined };
    },
    /** Replace the user's own routine (the quiz does this after asking). */
    setRoutine: (slot: Slot, ids: string[], suggested = false) =>
      setState((s) => {
        const chosen = new Set(Object.values(s.picks ?? {}));
        return { ...s, demo: undefined, [slot]: entries(ids, suggested, (id) => chosen.has(id)) };
      }),
    /** Options the user chose for quiz steps (step → product). */
    picks: state.picks ?? {},
    /** Choose an option on the quiz results: used whenever the quiz routine is loaded. */
    pick: (productId: string) => setState((s) => withPick(s, productId)),
    /** Pick one of a step's options: it becomes the user's product for that step, and the quiz remembers it. */
    choose: (slot: Slot, key: string, productId: string) => {
      update(slot, (l) => l.map((e) => (e.key === key ? { key: e.key, productId, fromQuiz: true } : e)));
      if (!state.demo || state.demo.slot !== slot) setState((s) => withPick(s, productId));
    },
    remove: (slot: Slot, key: string) => update(slot, (l) => l.filter((e) => e.key !== key)),
    move: (slot: Slot, key: string, dir: -1 | 1) =>
      update(slot, (l) => {
        const i = l.findIndex((e) => e.key === key);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= l.length) return l;
        const copy = [...l];
        [copy[i], copy[j]] = [copy[j], copy[i]];
        return copy;
      }),
    autoFix: (slot: Slot) =>
      update(slot, (l) => {
        const withP = l.map((e) => ({ ...byId.get(e.productId)!, __e: e }));
        return autoSortRoutine(withP).map((x) => x.__e);
      }),
    replace: (slot: Slot, key: string, productId: string) =>
      update(slot, (l) => l.map((e) => (e.key === key ? { ...e, productId } : e))),
    clear: (slot: Slot) => update(slot, () => []),
  };
}

export type RoutineStore = ReturnType<typeof useRoutineStore>;
