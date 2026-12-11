import { buildProduct } from '../lib/engine/parser';
import type { Product, ProductCategory } from '../lib/engine/types';

/**
 * Generic SAMPLE formulas (not real branded products). They are realistic
 * enough to drive presets, search and the questionnaire. Real products enter
 * the app via barcode lookup, label OCR or paste.
 */
const S = (id: string, name: string, category: ProductCategory, inci: string, tags: string[] = []) => ({
  product: buildProduct({ id, brand: 'Sample formula', name, category, ingredients: inci, source: 'sample' }),
  tags,
});

const RAW = [
  // Cleansers
  S('gel-cleanser', 'Gentle Gel Cleanser', 'cleanser',
    'Water, Glycerin, Cocamidopropyl Betaine, Sodium Cocoyl Glycinate, Sodium Chloride, Panthenol, Citric Acid, Phenoxyethanol',
    ['oily', 'combination', 'normal']),
  S('cream-cleanser', 'Hydrating Cream Cleanser', 'cleanser',
    'Water, Glycerin, Cetearyl Alcohol, Caprylic/Capric Triglyceride, Decyl Glucoside, Ceramide NP, Sodium Hyaluronate, Phenoxyethanol',
    ['dry', 'sensitive', 'normal']),
  S('bha-cleanser', 'Salicylic Acid 2% Cleanser', 'cleanser',
    'Water, Cocamidopropyl Betaine, Sodium Lauroyl Sarcosinate, Salicylic Acid, Glycerin, Niacinamide, Phenoxyethanol',
    ['acne', 'oily']),
  S('cleansing-oil', 'Cleansing Oil', 'cleanser',
    'Caprylic/Capric Triglyceride, Helianthus Annuus Seed Oil, PEG-20 Glyceryl Triisostearate, Simmondsia Chinensis Seed Oil, Tocopherol',
    ['dry', 'normal', 'makeup']),

  // Toners / essences
  S('glycolic-toner', 'Glycolic Acid 7% Toner', 'toner_essence',
    'Water, Glycolic Acid, Rosa Damascena Flower Water, Glycerin, Aloe Barbadensis Leaf Water, Sodium Hydroxide, Panthenol, Phenoxyethanol',
    ['texture', 'dullness']),
  S('hydrating-toner', 'Hydrating Essence', 'toner_essence',
    'Water, Butylene Glycol, Glycerin, Panthenol, Allantoin, Sodium Hyaluronate, Betaine, Phenoxyethanol',
    ['dry', 'sensitive', 'normal', 'combination']),

  // Water serums
  S('ha-serum', 'Hyaluronic Acid 2% + B5 Serum', 'serum_water',
    'Water, Sodium Hyaluronate, Hydrolyzed Hyaluronic Acid, Panthenol, Carbomer, Xanthan Gum, Phenoxyethanol',
    ['dry', 'dehydrated']),
  S('niacinamide-serum', 'Niacinamide 10% + Zinc Serum', 'serum_water',
    'Water, Niacinamide, Pentylene Glycol, Zinc PCA, Tamarindus Indica Seed Gum, Xanthan Gum, Phenoxyethanol',
    ['oily', 'acne', 'pores', 'combination']),
  S('vitc-serum', 'Vitamin C 15% (L-AA) Serum', 'serum_water',
    'Water, Ascorbic Acid, Ethoxydiglycol, Propylene Glycol, Glycerin, Laureth-23, Tocopherol, Ferulic Acid, Phenoxyethanol',
    ['dullness', 'dark_spots', 'aging']),
  S('vitc-gentle', 'Gentle Vitamin C (SAP) Serum', 'serum_water',
    'Water, Sodium Ascorbyl Phosphate, Glycerin, Panthenol, Allantoin, Xanthan Gum, Phenoxyethanol',
    ['dark_spots', 'sensitive', 'dullness']),
  S('copper-serum', 'Copper Peptide Serum', 'serum_water',
    'Water, Glycerin, Copper Tripeptide-1, Sodium Hyaluronate, Acetyl Glucosamine, Phenoxyethanol',
    ['aging']),
  S('bha-liquid', 'BHA 2% Liquid Exfoliant', 'serum_water',
    'Water, Methylpropanediol, Butylene Glycol, Salicylic Acid, Polysorbate 20, Camellia Oleifera Leaf Extract, Sodium Hydroxide',
    ['acne', 'pores', 'oily']),
  S('retinol-serum', 'Retinol 0.3% Serum', 'serum_water',
    'Water, Glycerin, Squalane, Retinol, Niacinamide, Ceramide NP, Panthenol, Xanthan Gum, Phenoxyethanol',
    ['aging', 'texture', 'acne']),
  S('azelaic-cream', 'Azelaic Acid 10% Suspension', 'serum_water',
    'Water, Isodecyl Neopentanoate, Dimethicone, Azelaic Acid, Dimethyl Isosorbide, Glycerin, Phenoxyethanol',
    ['redness', 'dark_spots', 'acne', 'sensitive']),
  S('bp-gel', 'Benzoyl Peroxide 2.5% Gel', 'serum_water',
    'Water, Benzoyl Peroxide, Carbomer, Glycerin, Sodium Hydroxide, Docusate Sodium',
    ['acne']),

  // Oils
  S('squalane-oil', '100% Squalane Oil', 'serum_oil_anhydrous',
    'Squalane', ['dry']),
  S('rosehip-oil', 'Rosehip Face Oil', 'serum_oil_anhydrous',
    'Rosa Canina Fruit Oil, Caprylic/Capric Triglyceride, Tocopherol', ['dry', 'dullness']),

  // Moisturizers
  S('gel-cream', 'Oil-Free Gel Cream', 'moisturizer',
    'Water, Glycerin, Dimethicone, Niacinamide, Sodium Hyaluronate, Carbomer, Phenoxyethanol',
    ['oily', 'combination', 'acne']),
  S('barrier-cream', 'Ceramide Barrier Cream', 'moisturizer',
    'Water, Glycerin, Caprylic/Capric Triglyceride, Cetearyl Alcohol, Ceramide NP, Ceramide AP, Cholesterol, Phytosphingosine, Phenoxyethanol',
    ['dry', 'sensitive', 'normal', 'redness']),
  S('silicone-moist', 'Silky Silicone Moisturizer', 'moisturizer',
    'Water, Dimethicone, Cyclopentasiloxane, Glycerin, Dimethicone Crosspolymer, Phenoxyethanol',
    ['normal', 'combination']),

  // Sunscreens
  S('mineral-spf', 'Mineral SPF 50 (Zinc)', 'sunscreen',
    'Zinc Oxide, Water, Cyclopentasiloxane, Caprylic/Capric Triglyceride, Dimethicone, PEG-10 Dimethicone, Glycerin',
    ['sensitive', 'redness', 'dry', 'normal']),
  S('chemical-spf', 'Lightweight Chemical SPF 50', 'sunscreen',
    'Water, Homosalate, Ethylhexyl Salicylate, Butylene Glycol, Avobenzone, Octocrylene, Glycerin, Carbomer, Phenoxyethanol',
    ['oily', 'combination', 'acne', 'normal']),
  S('silicone-spf', 'Matte Silicone SPF 40', 'sunscreen',
    'Cyclopentasiloxane, Dimethicone, Homosalate, Octisalate, Avobenzone, Dimethicone Crosspolymer, Silica',
    ['oily', 'makeup']),

  // Makeup
  S('water-primer', 'Hydrating Grip Primer', 'primer',
    'Water, Glycerin, Propanediol, Sodium Hyaluronate, Xanthan Gum, Polyvinyl Alcohol, Phenoxyethanol',
    ['dry', 'makeup']),
  S('silicone-primer', 'Blurring Silicone Primer', 'primer',
    'Dimethicone, Dimethicone Crosspolymer, Silica, Polysilicone-11, Phenoxyethanol',
    ['oily', 'pores', 'makeup']),
  S('water-foundation', 'Skin Tint (Water-Based)', 'foundation_concealer',
    'Water, Glycerin, Butylene Glycol, Titanium Dioxide, Iron Oxides, Xanthan Gum, Phenoxyethanol',
    ['dry', 'normal', 'makeup']),
  S('silicone-foundation', 'Long-Wear Foundation (Silicone)', 'foundation_concealer',
    'Cyclopentasiloxane, Water, Dimethicone, Titanium Dioxide, PEG-10 Dimethicone, Iron Oxides, Trimethylsiloxysilicate',
    ['oily', 'combination', 'makeup']),
  S('loose-powder', 'Translucent Setting Powder', 'powder',
    'Talc, Silica, Mica, Zinc Stearate, Dimethicone, Caprylyl Glycol, Ethylhexylglycerin',
    ['oily', 'combination', 'makeup']),
  S('powder-blush', 'Powder Blush', 'blush_bronzer',
    'Talc, Mica, Zinc Stearate, Dimethicone, Octyldodecanol, Caprylyl Glycol, Iron Oxides, CI 15850',
    ['oily', 'combination', 'makeup']),
  S('cream-blush', 'Cream Blush Stick', 'blush_bronzer',
    'Dimethicone, Isododecane, Polyethylene, Caprylic/Capric Triglyceride, Silica, Iron Oxides, CI 15850',
    ['dry', 'normal', 'makeup']),
  S('eyeshadow', 'Neutral Eyeshadow Palette', 'eye_makeup',
    'Talc, Mica, Magnesium Stearate, Dimethicone, Ethylhexyl Palmitate, Iron Oxides, Titanium Dioxide',
    ['makeup']),
  S('mascara', 'Lengthening Mascara', 'eye_makeup',
    'Water, Beeswax, Copernicia Cerifera Cera, Stearic Acid, Glyceryl Stearate, Acacia Senegal Gum, Iron Oxides, Phenoxyethanol',
    ['makeup']),
  S('lipstick', 'Satin Lipstick', 'lip_makeup',
    'Ricinus Communis Seed Oil, Octyldodecanol, Euphorbia Cerifera Cera, Copernicia Cerifera Cera, Ozokerite, Tocopherol, Iron Oxides, CI 15850',
    ['makeup']),
  S('lip-tint', 'Water Lip Tint', 'lip_makeup',
    'Water, Glycerin, Butylene Glycol, Propanediol, Xanthan Gum, CI 15985, Phenoxyethanol',
    ['makeup']),
  S('setting-spray', 'Long-Wear Setting Spray', 'setting_spray',
    'Water, Alcohol Denat., Glycerin, PVP, Acrylates Copolymer, Panthenol, Phenoxyethanol',
    ['oily', 'combination', 'makeup']),
];

export const SEED_PRODUCTS: Product[] = RAW.map((r) => r.product);
export const SEED_TAGS: Record<string, string[]> = Object.fromEntries(RAW.map((r) => [r.product.id, r.tags]));
export const seedById = (id: string) => SEED_PRODUCTS.find((p) => p.id === id);
