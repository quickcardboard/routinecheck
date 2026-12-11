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
  | 'setting_spray'
  // hair
  | 'shampoo'
  | 'conditioner'
  | 'hair_mask'
  | 'scalp_treatment'
  | 'leave_in'
  | 'heat_protectant'
  | 'hair_styler'
  | 'hair_oil_serum'
  | 'hairspray'
  | 'dry_shampoo';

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

/** Skin: morning / night. Hair: wash day / between washes. */
export type Slot = 'am' | 'pm' | 'wash' | 'refresh';
export type Area = 'skin' | 'hair';
export const SKIN_SLOTS: Slot[] = ['am', 'pm'];
export const HAIR_SLOTS: Slot[] = ['wash', 'refresh'];
export const areaOfSlot = (s: Slot): Area => (s === 'wash' || s === 'refresh' ? 'hair' : 'skin');
export const SLOT_LABEL: Record<Slot, string> = { am: 'Morning', pm: 'Night', wash: 'Wash day', refresh: 'In-between' };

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
  source?: 'sample' | 'catalog' | 'barcode' | 'ocr' | 'paste';
  /** Catalog products: where to buy and where the ingredient list came from. */
  shopUrl?: string;
  sourceUrl?: string;
  barcode?: string;
  imageUrl?: string;
  affiliateUrl?: string;
}

/** `tip`: a missing step that only matters for some people (light penalty). */
export type ConflictSeverity = 'danger' | 'caution' | 'pilling_warning' | 'order_error' | 'tip';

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
  /** For a missing step: the kind of product to add (the sheet offers samples). */
  addCategory?: ProductCategory;
  /** Advice, not a problem: shown, but costs no score. */
  info?: true;
  /** Ingredient tags a swap for the second product must not have. */
  avoidTags?: string[];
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
  // Hair, wash day: cleanse → rinse-out care → leave-on care → protect → style → finish.
  // Equal numbers may go in either order (conditioner/mask; styler/oil).
  shampoo: 101,
  conditioner: 102,
  hair_mask: 102,
  scalp_treatment: 103,
  leave_in: 103,
  heat_protectant: 104,
  hair_styler: 105,
  hair_oil_serum: 105,
  hairspray: 106,
  dry_shampoo: 107,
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
  shampoo: 'Shampoo',
  conditioner: 'Conditioner',
  hair_mask: 'Hair Mask / Treatment',
  scalp_treatment: 'Scalp Treatment',
  leave_in: 'Leave-In',
  heat_protectant: 'Heat Protectant',
  hair_styler: 'Styler (cream, gel, mousse)',
  hair_oil_serum: 'Hair Oil / Serum',
  hairspray: 'Hairspray',
  dry_shampoo: 'Dry Shampoo',
};

export const HAIR_CATEGORIES: ProductCategory[] = [
  'shampoo', 'conditioner', 'hair_mask', 'scalp_treatment', 'leave_in',
  'heat_protectant', 'hair_styler', 'hair_oil_serum', 'hairspray', 'dry_shampoo',
];
export const isHair = (c: ProductCategory) => HAIR_CATEGORIES.includes(c);
export const areaOfCategory = (c: ProductCategory): Area => (isHair(c) ? 'hair' : 'skin');
/** Washed out in the shower. */
export const RINSE_OFF: ProductCategory[] = ['shampoo', 'conditioner', 'hair_mask'];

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
