import { useCallback, useEffect, useMemo, useState } from 'react';
import { CATALOG } from '../data/catalog';
import { areaOfCategory, areaOfSlot, CATEGORY_ORDER, isHair, type Product, type Slot } from './engine/types';
import { autoSortRoutine } from './engine/conflictEngine';
import { guessHairCategory, guessHairCategoryFromName, type HairProfile } from './engine/hair';
import type { SkinAnswers } from './recommend/skinQuiz';

export interface RoutineEntry {
  key: string;
  productId: string;
  /** From the quiz: a type of product, shown with options, until the user picks or adds their own. */
  suggested?: true;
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
}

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
const entries = (ids: string[], suggested = false): RoutineEntry[] =>
  ids.map((productId) => (suggested ? { key: newKey(), productId, suggested: true } : { key: newKey(), productId }));

/**
 * The quiz suggestion a newly added product takes the place of: same kind of
 * product, and the same base when there are two (an oil and a gel cleanser).
 */
function suggestionFor(list: RoutineEntry[], product: Product, byId: Map<string, Product>): RoutineEntry | undefined {
  const same = list.filter((e) => e.suggested && byId.get(e.productId)?.category === product.category);
  return same.find((e) => byId.get(e.productId)?.baseType === product.baseType) ?? same[0];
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
    addProduct(current: Slot, product: Product): Slot {
      const slot = slotFor(product, current);
      setState((s) => {
        const custom = byId.has(product.id) ? s.custom : [product, ...s.custom];
        // Your own product takes the place of the quiz's suggestion for that step
        // (in the other skin routine too, when the same suggestion is there).
        const hit = suggestionFor(s[slot], product, byId);
        if (hit) {
          const swap = (l: RoutineEntry[]) =>
            l.map((e) => (e.suggested && e.productId === hit.productId ? { key: e.key, productId: product.id } : e));
          const other: Slot | undefined = slot === 'am' ? 'pm' : slot === 'pm' ? 'am' : undefined;
          return { ...s, demo: undefined, custom, [slot]: swap(s[slot]), ...(other ? { [other]: swap(s[other]) } : {}) };
        }
        return {
          ...s,
          demo: undefined,
          custom,
          [slot]: insertInOrder(s[slot], { key: newKey(), productId: product.id }, product.defaultStepOrder, (id) => byId.get(id)?.defaultStepOrder ?? 0),
        };
      });
      return slot;
    },
    /** Replace the user's own routine (the quiz does this after asking). */
    setRoutine: (slot: Slot, ids: string[], suggested = false) =>
      setState((s) => ({ ...s, demo: undefined, [slot]: entries(ids, suggested) })),
    /** Pick one of a step's options: it becomes the user's product for that step. */
    choose: (slot: Slot, key: string, productId: string) =>
      update(slot, (l) => l.map((e) => (e.key === key ? { key: e.key, productId } : e))),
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
