import type { Slot } from '../lib/engine/types';

export interface Preset {
  id: string;
  label: string;
  slot: Slot;
  productIds: string[];
}

/** One-click "broken routine" demos (great for screen recordings). */
export const PRESETS: Preset[] = [
  {
    id: 'pilling-trap',
    label: 'Viral Haul Pilling Trap',
    slot: 'am',
    productIds: ['gel-cleanser', 'ha-serum', 'silicone-moist', 'mineral-spf', 'water-primer', 'water-foundation'],
  },
  {
    id: 'barrier-wreck',
    label: 'Glass Skin Barrier Wreck',
    slot: 'pm',
    productIds: ['gel-cleanser', 'glycolic-toner', 'bha-liquid', 'vitc-serum', 'retinol-serum', 'copper-serum', 'barrier-cream'],
  },
  {
    id: 'wrong-order',
    label: 'Wrong-Order Morning',
    slot: 'am',
    productIds: ['gel-cream', 'gel-cleanser', 'chemical-spf', 'niacinamide-serum', 'squalane-oil'],
  },
  {
    id: 'makeup-mixup',
    label: 'Full-Face Makeup Mix-Up',
    slot: 'am',
    productIds: ['gel-cleanser', 'hydrating-toner', 'gel-cream', 'silicone-spf', 'silicone-primer', 'loose-powder', 'water-foundation', 'setting-spray', 'powder-blush', 'mascara', 'lipstick'],
  },
  {
    id: 'skin-cycling',
    label: 'Safe Skin Cycling PM',
    slot: 'pm',
    productIds: ['cream-cleanser', 'retinol-serum', 'barrier-cream'],
  },
];
