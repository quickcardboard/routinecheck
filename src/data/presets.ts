import type { Slot } from '../lib/engine/types';

export interface Preset {
  id: string;
  label: string;
  slot: Slot;
  productIds: string[];
}

/** Example routines, opened as a preview that never replaces the user's own routine. */
export const PRESETS: Preset[] = [
  {
    id: 'pilling-trap',
    label: 'Pilling mistakes',
    slot: 'am',
    productIds: ['gel-cleanser', 'ha-serum', 'silicone-moist', 'mineral-spf', 'water-primer', 'water-foundation'],
  },
  {
    id: 'barrier-wreck',
    label: 'Too many actives',
    slot: 'pm',
    productIds: ['gel-cleanser', 'glycolic-toner', 'bha-liquid', 'vitc-serum', 'retinol-serum', 'copper-serum', 'barrier-cream'],
  },
  {
    id: 'wrong-order',
    label: 'Wrong order',
    slot: 'am',
    productIds: ['gel-cream', 'gel-cleanser', 'chemical-spf', 'niacinamide-serum', 'squalane-oil'],
  },
  {
    id: 'makeup-mixup',
    label: 'Makeup mix-up',
    slot: 'am',
    productIds: ['gel-cleanser', 'hydrating-toner', 'gel-cream', 'silicone-spf', 'silicone-primer', 'loose-powder', 'water-foundation', 'setting-spray', 'powder-blush', 'mascara', 'lipstick'],
  },
  {
    id: 'skin-cycling',
    label: 'Gentle retinol night',
    slot: 'pm',
    productIds: ['cream-cleanser', 'retinol-serum', 'barrier-cream'],
  },
  // ---- Hair ----
  {
    id: 'hair-wrong-order',
    label: 'Shower mix-up',
    slot: 'wash',
    productIds: ['light-conditioner', 'sf-shampoo', 'volume-mousse', 'heat-protectant', 'hairspray', 'argan-oil'],
  },
  {
    id: 'hair-buildup',
    label: 'Silicone build-up',
    slot: 'wash',
    productIds: ['sf-shampoo', 'silicone-conditioner', 'keratin-leave-in', 'silicone-serum'],
  },
  {
    id: 'hair-protein',
    label: 'Protein overload',
    slot: 'wash',
    productIds: ['volume-shampoo', 'protein-mask', 'keratin-leave-in', 'heat-protectant'],
  },
  {
    id: 'hair-curly',
    label: 'Curly wash day',
    slot: 'wash',
    productIds: ['sf-shampoo', 'rich-conditioner', 'leave-in-cream', 'curl-gel', 'argan-oil'],
  },
];
