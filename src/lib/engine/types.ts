export type ProductCategory =
  | 'cleanser'
  | 'toner_essence'
  | 'serum_water'
  | 'serum_oil_anhydrous'
  | 'moisturizer'
  | 'sunscreen'
  | 'primer'
  | 'foundation_concealer'
  | 'powder'
  | 'blush_bronzer'
  | 'eye_makeup'
  | 'lip_makeup'
  | 'setting_spray';

export type BaseType = 'water' | 'silicone' | 'oil' | 'anhydrous' | 'unknown';

export type ActiveGroup =
  | 'retinoid'
  | 'adapalene'
  | 'aha'
  | 'bha'
  | 'pha'
  | 'vitamin_c_laa'
  | 'vitamin_c_derivative'
  | 'benzoyl_peroxide'
  | 'copper_peptide'
  | 'niacinamide_high'
  | 'azelaic_acid'
  | 'mineral_uv_filter';

export type Slot = 'am' | 'pm';

export interface Product {
  id: string;
  brand: string;
  name: string;
  category: ProductCategory;
  defaultStepOrder: number;
  baseType: BaseType;
  pillingRiskScore: 0 | 1 | 2 | 3;
  activeGroups: ActiveGroup[];
  rawIngredients: string[];
  source?: 'sample' | 'barcode' | 'ocr' | 'paste';
  barcode?: string;
  imageUrl?: string;
  affiliateUrl?: string;
}

export type ConflictSeverity = 'danger' | 'caution' | 'pilling_warning' | 'order_error';

export interface ConflictResult {
  id: string;
  productAId: string;
  /** Absent for single-product warnings (e.g. "retinoid in the morning"). */
  productBId?: string;
  severity: ConflictSeverity;
  title: string;
  shortBadge: string;
  explanation: string;
  actionableFix: string;
}

export interface RoutineAnalysis {
  conflicts: ConflictResult[];
  /** 0–100 */
  compatibilityScore: number;
}

export const CATEGORY_ORDER: Record<ProductCategory, number> = {
  cleanser: 1,
  toner_essence: 2,
  serum_water: 3,
  serum_oil_anhydrous: 4,
  moisturizer: 5,
  sunscreen: 6,
  primer: 7,
  foundation_concealer: 8,
  blush_bronzer: 9,
  powder: 10,
  eye_makeup: 11,
  lip_makeup: 12,
  setting_spray: 13,
};

export const CATEGORY_LABEL: Record<ProductCategory, string> = {
  cleanser: 'Cleanser',
  toner_essence: 'Toner / Essence',
  serum_water: 'Water Serum',
  serum_oil_anhydrous: 'Oil / Balm',
  moisturizer: 'Moisturizer',
  sunscreen: 'Sunscreen',
  primer: 'Primer',
  foundation_concealer: 'Foundation / Concealer',
  powder: 'Setting Powder',
  blush_bronzer: 'Blush / Bronzer',
  eye_makeup: 'Eye Makeup',
  lip_makeup: 'Lip',
  setting_spray: 'Setting Spray',
};

export const MAKEUP_CATEGORIES: ProductCategory[] = [
  'primer',
  'foundation_concealer',
  'powder',
  'blush_bronzer',
  'eye_makeup',
  'lip_makeup',
  'setting_spray',
];

/** Makeup worn on the face's base layer (where pilling and sliding happen). */
export const FACE_BASE_MAKEUP: ProductCategory[] = ['primer', 'foundation_concealer'];

export const isMakeup = (c: ProductCategory) => MAKEUP_CATEGORIES.includes(c);
