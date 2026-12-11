import { REAL_PRODUCTS, realById } from './realProducts';
import { SEED_PRODUCTS, seedById } from './seedProducts';

/** Every built-in product: real ones first, then the generic sample formulas. */
export const CATALOG = [...REAL_PRODUCTS, ...SEED_PRODUCTS];
export const catalogById = (id: string) => realById(id) ?? seedById(id);
