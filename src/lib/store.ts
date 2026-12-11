import { useCallback, useEffect, useMemo, useState } from 'react';
import { SEED_PRODUCTS } from '../data/seedProducts';
import type { Product, Slot } from './engine/types';
import { autoSortRoutine } from './engine/conflictEngine';

export interface RoutineEntry {
  key: string;
  productId: string;
}

interface State {
  custom: Product[];
  am: RoutineEntry[];
  pm: RoutineEntry[];
}

const STORAGE_KEY = 'routinecheck:v1';
let n = 0;
const newKey = () => `e${Date.now().toString(36)}${(n++).toString(36)}`;
const entries = (ids: string[]) => ids.map((productId) => ({ key: newKey(), productId }));

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return { custom: [], am: [], pm: [] };
}

export function useRoutineStore() {
  const [state, setState] = useState<State>(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const allProducts = useMemo(() => [...state.custom, ...SEED_PRODUCTS], [state.custom]);
  const byId = useMemo(() => new Map(allProducts.map((p) => [p.id, p])), [allProducts]);

  const resolve = useCallback(
    (slot: Slot) =>
      state[slot]
        .map((e) => ({ entry: e, product: byId.get(e.productId) }))
        .filter((x): x is { entry: RoutineEntry; product: Product } => !!x.product),
    [state, byId],
  );

  const update = (slot: Slot, fn: (list: RoutineEntry[]) => RoutineEntry[]) =>
    setState((s) => ({ ...s, [slot]: fn(s[slot]) }));

  return {
    allProducts,
    customProducts: state.custom,
    resolve,
    addProduct(slot: Slot, product: Product) {
      setState((s) => ({
        ...s,
        custom: byId.has(product.id) ? s.custom : [product, ...s.custom],
        [slot]: [...s[slot], { key: newKey(), productId: product.id }],
      }));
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
    setRoutine: (slot: Slot, ids: string[]) => update(slot, () => entries(ids)),
    clear: (slot: Slot) => update(slot, () => []),
  };
}

export type RoutineStore = ReturnType<typeof useRoutineStore>;
