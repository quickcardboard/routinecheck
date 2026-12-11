import { buildProduct } from '../lib/engine/parser';
import type { Product, ProductCategory } from '../lib/engine/types';
import { ALTERNATIVE_ROWS } from './realAlternatives';
import { seedById } from './seedProducts';
import type { Tier } from '../lib/recommend/budget';

/**
 * Real products the quizzes recommend: one for each sample step.
 *
 * Ingredient lists are copied from INCIDecoder (the `sourceUrl` of each), which
 * lists them as printed on the pack. Formulas change and differ by country, so
 * re-check a product against its pack or the brand's site before relying on it.
 *
 * `shopUrl` is a store search for the product. Affiliate tags get added there later.
 */
export type Store = 'amazon' | 'sephora' | 'yesstyle';

export interface RealProduct extends Product {
  /** The sample formula this product stands in for in quiz recommendations. */
  replaces: string;
  /** Where this product is easiest to find (YesStyle for K- and J-beauty). */
  store: Store;
  shopUrl: string;
  sourceUrl: string;
  /** Our note on why it's on the list (for us; the app shows facts from the ingredient list instead). */
  why: string;
  /** Price level of the brand: $ drugstore, $$ mid-range, $$$ prestige. */
  tier: Tier;
}

/**
 * One store per product: where it's really sold. Sephora for the brands it
 * carries in Canada (not resellers), Amazon.ca for drugstore brands.
 */
const SEPHORA_BRANDS = new Set([
  'Benefit', 'Estée Lauder', 'NARS', 'Laura Mercier', 'Supergoop!', 'Clinique', 'Ouai', 'Briogeo', 'Living Proof',
  'Bumble and bumble', 'ILIA', 'Ilia', 'Smashbox', 'Olaplex', 'Moroccanoil', 'First Aid Beauty', 'The Ordinary',
  'The Inkey List', 'Laneige', 'Tarte', 'Kosas', 'Rare Beauty', 'Fenty Beauty', 'Make Up For Ever', 'Hourglass',
  'Urban Decay', 'Charlotte Tilbury', 'Milk Makeup', 'Glossier', 'Huda Beauty',
]);
/** Korean and Japanese brands: YesStyle stocks the real thing; Amazon.ca often only has resellers. */
const YESSTYLE_BRANDS = new Set(['DHC', 'Hada Labo', 'Klairs', 'Beauty of Joseon', 'belif', 'Banila Co', 'COSRX', 'Pyunkang Yul', 'Bioré']);
const storeFor = (brand: string, fallback: Store): Store =>
  SEPHORA_BRANDS.has(brand) ? 'sephora' : YESSTYLE_BRANDS.has(brand) ? 'yesstyle' : fallback;
/** What the Shop button says. */
export const STORE_LABEL: Record<Store, string> = { amazon: 'Amazon', sephora: 'Sephora', yesstyle: 'YesStyle' };
const STORE_SEARCH: Record<Store, (q: string) => string> = {
  amazon: (q) => `https://www.amazon.ca/s?k=${q}`,
  sephora: (q) => `https://www.sephora.com/ca/en/search?keyword=${q}`,
  yesstyle: (q) => `https://www.yesstyle.com/en/list.html?q=${q}`,
};
const shopUrl = (brand: string, name: string, store: Store) => STORE_SEARCH[store](encodeURIComponent(`${brand} ${name}`));

/**
 * Typical shelf price of each brand in Canada: $ drugstore (most under $25),
 * $$ mid-range ($25–50), $$$ prestige (most over $50). A brand-level guide,
 * not a price: a test checks every brand we recommend has one.
 */
export const BRAND_TIER: Record<string, Tier> = {
  // $
  'CeraVe': 1, 'Cetaphil': 1, 'Vanicream': 1, 'Aveeno': 1, 'Neutrogena': 1, 'Simple': 1, 'Olay': 1, 'The Ordinary': 1,
  'The Inkey List': 1, 'Good Molecules': 1, 'Naturium': 1, 'Timeless Skin Care': 1, 'Hada Labo': 1, 'COSRX': 1,
  'Beauty of Joseon': 1, 'Klairs': 1, 'Pyunkang Yul': 1, 'Bioré': 1, 'Blue Lizard': 1, 'Australian Gold': 1,
  'e.l.f.': 1, 'Maybelline': 1, 'L’Oréal': 1, 'Revlon': 1, 'NYX': 1, 'Milani': 1, 'Coty': 1, 'Morphe': 1,
  'SheaMoisture': 1, 'Pantene': 1, 'Head & Shoulders': 1, 'Acure': 1, 'Cantu': 1, 'ApHogee': 1, 'Mielle': 1,
  'John Frieda': 1, 'TRESemmé': 1, 'Odele': 1, 'Not Your Mother’s': 1, 'OGX': 1, 'Nizoral': 1, 'Dove': 1,
  'Aussie': 1, 'Eco Style': 1, 'Aunt Jackie’s': 1, 'Garnier Fructis': 1, 'Giovanni': 1, 'Kristin Ess': 1,
  'Now Solutions': 1, 'Pura D’or': 1, 'Banila Co': 1,
  // $$
  'La Roche-Posay': 2, 'Vichy': 2, 'Paula’s Choice': 2, 'First Aid Beauty': 2, 'Pixi': 2, 'EltaMD': 2, 'Supergoop!': 2,
  'Laneige': 2, 'Clinique': 2, 'Benefit': 2, 'Smashbox': 2, 'Tarte': 2, 'Rare Beauty': 2, 'Fenty Beauty': 2, 'Kosas': 2,
  'ILIA': 2, 'Urban Decay': 2, 'MAC': 2, 'Make Up For Ever': 2, 'Glossier': 2, 'bareMinerals': 2, 'belif': 2, 'DHC': 2,
  'Mad Hippie': 2, 'Indie Lee': 2, 'Briogeo': 2, 'Ouai': 2, 'Joico': 2, 'Paul Mitchell': 2, 'Ouidad': 2, 'Josie Maran': 2,
  'Camille Rose': 2, 'Kinky-Curly': 2, 'It’s a 10': 2, 'CHI': 2, 'Kenra': 2,
  // $$$
  'Estée Lauder': 3, 'NARS': 3, 'Laura Mercier': 3, 'SkinCeuticals': 3, 'Hourglass': 3, 'Charlotte Tilbury': 3,
  'Living Proof': 3, 'Moroccanoil': 3, 'Bumble and bumble': 3, 'Aveda': 3, 'Olaplex': 3,
};
/** One spelling per brand. */
const BRAND_NAME: Record<string, string> = { "L'Oréal": 'L’Oréal', Ilia: 'ILIA' };

const R = (id: string, replaces: string, rawBrand: string, name: string, category: ProductCategory, store: Store, sourceUrl: string, inci: string, why = PICK_WHY[replaces] ?? 'Our pick'): RealProduct => {
  const brand = BRAND_NAME[rawBrand] ?? rawBrand;
  return {
  ...buildProduct({ id, brand, name, category, ingredients: inci, source: 'catalog' }),
  tier: BRAND_TIER[brand] ?? 2,
  replaces,
  store: storeFor(brand, store),
  shopUrl: shopUrl(brand, name, storeFor(brand, store)),
  sourceUrl,
  why,
  };
};

/** Why our pick is first for its step. */
const PICK_WHY: Record<string, string> = {
  'gel-cleanser': 'Ceramides, fragrance-free',
  'cream-cleanser': 'Ceramides, non-foaming',
  'bha-cleanser': 'Gentle salicylic acid',
  'cleansing-oil': 'Rinses clean, classic',
  'hydrating-toner': 'Simple hydration, fragrance-free',
  'glycolic-toner': 'Budget, well-tested',
  'ha-serum': 'Budget, fragrance-free',
  'niacinamide-serum': 'Budget, for oily skin',
  'vitc-serum': 'Gentle pure vitamin C',
  'vitc-gentle': 'Stable, gentle form',
  'retinol-serum': 'Gentle, with ceramides',
  'bha-liquid': 'The classic BHA',
  'azelaic-cream': 'Budget, pregnancy-safe',
  'squalane-oil': 'Pure squalane, budget',
  'gel-cream': 'Light, oil-free',
  'barrier-cream': 'Ceramides, fragrance-free',
  'mineral-spf': 'Zinc, for sensitive skin',
  'chemical-spf': 'Light, no white cast',
  'silicone-spf': 'Invisible, primer-like',
  'silicone-primer': 'Blurs pores',
  'silicone-foundation': 'Long wear',
  'water-foundation': 'Light, with SPF',
  'sf-shampoo': 'Sulfate-free, for curls',
  'volume-shampoo': 'Light, drugstore',
  'clarifying-shampoo': 'Removes build-up',
  'ad-shampoo': 'Zinc pyrithione, drugstore',
  'light-conditioner': 'Light, won’t weigh down',
  'rich-conditioner': 'Rich, budget',
  'protein-mask': 'Strong protein repair',
  'moisture-mask': 'Deep moisture',
  'leave-in-spray': 'Light, detangles',
  'leave-in-cream': 'Slippy, detangles',
  'curl-cream': 'Soft definition',
  'curl-gel': 'Strong definition',
  'volume-mousse': 'Light volume',
  'heat-protectant': 'Drugstore',
  'argan-oil': 'Pure argan, budget',
};

const PICKS: RealProduct[] = [
  R('r-gel-cleanser', 'gel-cleanser', 'CeraVe', 'Foaming Facial Cleanser', 'cleanser', 'amazon',
    'https://incidecoder.com/products/cerave-foaming-cleanser-4',
    'Aqua/Water, Cocamidopropyl Hydroxysultaine, Sodium Lauroyl Sarcosinate, Propanediol, PEG-150 Pentaerythrityl Tetrastearate, PEG-6 Caprylic/Capric Glycerides, Glycerin, Ceramide NP, Ceramide AP, Ceramide EOP, Carbomer, Niacinamide, Sodium Methyl Cocoyl Taurate, Sodium Benzoate, Sodium Chloride, Sodium Lauroyl Lactylate, Sodium Hyaluronate, Cholesterol, Phenoxyethanol, Disodium EDTA, Citric Acid, Phytosphingosine, Xanthan Gum, Ethylhexylglycerin'),
  R('r-cream-cleanser', 'cream-cleanser', 'CeraVe', 'Hydrating Facial Cleanser', 'cleanser', 'amazon',
    'https://incidecoder.com/products/cerave-hydrating-cleanser',
    'Aqua/Water, Glycerin, Cetearyl Alcohol, PEG-40 Stearate, Stearyl Alcohol, Potassium Phosphate, Ceramide NP, Ceramide AP, Ceramide EOP, Carbomer, Glyceryl Stearate, Behentrimonium Methosulfate, Sodium Lauroyl Lactylate, Sodium Hyaluronate, Cholesterol, Phenoxyethanol, Disodium EDTA, Dipotassium Phosphate, Tocopherol, Phytosphingosine, Xanthan Gum, Cetyl Alcohol, Polysorbate 20, Ethylhexylglycerin'),
  R('r-bha-cleanser', 'bha-cleanser', 'CeraVe', 'Renewing SA Cleanser', 'cleanser', 'amazon',
    'https://incidecoder.com/products/cerave-renewing-sa-cleanser',
    'Aqua/Water/Eau, Cocamidopropyl Hydroxysultaine, Glycerin, Sodium Lauroyl Sarcosinate, Niacinamide, Gluconolactone, PEG-150 Pentaerythrityl Tetrastearate, Sodium Methyl Cocoyl Taurate, Zea Mays Oil/Corn Oil, Ceramide NP, Ceramide AP, Ceramide EOP, Carbomer, Calcium Gluconate, Sodium Chloride, Salicylic Acid, Sodium Benzoate, Sodium Lauroyl Lactylate, Cholecalciferol, Cholesterol, Phenoxyethanol, Disodium EDTA, Tetrasodium EDTA, Hydrolyzed Hyaluronic Acid, Phytosphingosine, Xanthan Gum, Ethylhexylglycerin'),
  R('r-cleansing-oil', 'cleansing-oil', 'DHC', 'Deep Cleansing Oil', 'cleanser', 'yesstyle',
    'https://incidecoder.com/products/dhc-deep-cleansing-oil',
    'Olea Europaea (Olive) Fruit Oil, Caprylic/Capric Triglyceride, Sorbeth-30 Tetraoleate, Pentylene Glycol, Phenoxyethanol, Tocopherol, Stearyl Glycyrrhetinate, Rosmarinus Officinalis (Rosemary) Leaf Oil'),
  R('r-hydrating-toner', 'hydrating-toner', 'Hada Labo', 'Gokujyun Hyaluronic Acid Lotion', 'toner_essence', 'yesstyle',
    'https://incidecoder.com/products/hada-labo-gokujyun-lotion',
    'Purified Water, Butylene Glycol, Glycerin, 1,2-Hexanediol, Diglycerin, PPG-10 Methyl Glucose Ether, Disodium Succinate, Propanediol, Sodium Hyaluronate, Disodium EDTA, Hydroxyethylcellulose, Succinic Acid, Caprylhydroxamic Acid, Hydrolyzed Hyaluronic Acid, Sodium Acetylated Hyaluronate, Lactococcus/Hyaluronic Acid Ferment Filtrate'),
  R('r-glycolic-toner', 'glycolic-toner', 'The Ordinary', 'Glycolic Acid 7% Exfoliating Toner', 'toner_essence', 'amazon',
    'https://incidecoder.com/products/the-ordinary-glycolic-acid-7-toning-solution',
    'Aqua (Water), Glycolic Acid, Rosa Damascena Flower Water, Centaurea Cyanus Flower Water, Aloe Barbadensis Leaf Water, Propanediol, Glycerin, Triethanolamine, Aminomethyl Propanol, Panax Ginseng Root Extract, Tasmannia Lanceolata Fruit/Leaf Extract, Aspartic Acid, Alanine, Glycine, Serine, Valine, Isoleucine, Proline, Threonine, Histidine, Phenylalanine, Glutamic Acid, Arginine, Pca, Sodium Pca, Sodium Lactate, Fructose, Glucose, Sucrose, Urea, Hexyl Nicotinate, Dextrin, Citric Acid, Polysorbate 20, Gellan Gum, Trisodium Ethylenediamine Disuccinate, Sodium Chloride, Hexylene Glycol, Potassium Sorbate, Sodium Benzoate, 1,2-Hexanediol, Caprylyl Glycol'),
  R('r-ha-serum', 'ha-serum', 'The Ordinary', 'Hyaluronic Acid 2% + B5', 'serum_water', 'amazon',
    'https://incidecoder.com/products/the-ordinary-hyaluronic-acid-2-b5-hydrating-serum-2024-reformulation',
    'Aqua (Water), Sodium Hyaluronate, Propanediol, Pentylene Glycol, Hydrolyzed Hyaluronic Acid, Sodium Hyaluronate Crosspolymer, Phospholipids, Sphingolipids, Panthenol, Ahnfeltiopsis Concinna Extract, Glycerin, Polysorbate 20, Citric Acid, Sodium Citrate, P-Anisic Acid, Tocopherol, Trisodium Ethylenediamine Disuccinate, Caprylyl Glycol, Ethoxydiglycol, Ethylhexylglycerin, Hexylene Glycol, Phenoxyethanol, Chlorphenesin'),
  R('r-niacinamide-serum', 'niacinamide-serum', 'The Ordinary', 'Niacinamide 10% + Zinc 1%', 'serum_water', 'amazon',
    'https://incidecoder.com/products/the-ordinary-niacinamide-10-zinc-1-serum1',
    'Aqua (Water), Niacinamide 10.0%, Pentylene Glycol, Zinc Pca 1.0%, Dimethyl Isosorbide, Tamarindus Indica Seed Gum, Xanthan Gum, Isoceteth-20, Ethoxydiglycol, Phenoxyethanol, Chlorphenesin'),
  R('r-vitc-serum', 'vitc-serum', 'Klairs', 'Freshly Juiced Vitamin Drop', 'serum_water', 'yesstyle',
    'https://incidecoder.com/products/klairs-freshly-juiced-vitamin-drop',
    'Water, Propylene Glycol, Ascorbic Acid 5.0%, Hydroxyethylcellulose, Centella Asiatica Extract, Citrus Junos Fruit Extract, Illicium Verum (Anise) Fruit Extract, Citrus Paradisi (Grapefruit) Fruit Extract, Nelumbium Speciosum Flower Extract, Paeonia Suffruticosa Root Extract, Scutellaria Baicalensis Root Extract, Polysorbate 60, Brassica Oleracea Italica (Broccoli) Extract, Chaenomeles Sinensis Fruit Extract, Orange Oil (Brazil), Sodium Acrylate/Sodium Acryloyldimethyl Taurate Copolymer, Disodium EDTA, Lavandula Angustifolia (Lavender) Oil, Camellia Sinensis Callus Culture Extract, Larix Europaea Wood Extract, Chrysanthellum Indicum Extract, Rheum Palmatum Root Extract, Asarum Sieboldi Root Extract, Quercus Mongolia Leaf Extract, Persicaria Hydropiper Extract, Corydalis Turtschaninovii Root Extract, Coptis Chinensis Root Extract, Magnolia Obovata Bark Extract, Lysine Hcl, Proline, Sodium Ascorbyl Phosphate, Acetyl Methionine, Theanine, Lecithin, Acetyl Glutamine, Sh-Oligopeptide-1, Sh-Oligopeptide-2, Sh-Polypeptide-1, Sh-Polypeptide-9, Sh-Polypeptide-11, Bacillus/Soybean/Folic Acid Ferment Extract, Sodium Hyaluronate, Caprylyl Glycol, Butylene Glycol, 1,2-Hexanediol'),
  R('r-vitc-gentle', 'vitc-gentle', 'Mad Hippie', 'Vitamin C Serum', 'serum_water', 'amazon',
    'https://incidecoder.com/products/mad-hippie-vitamin-c-serum',
    'Water, Sodium Ascorbyl Phosphate, Alkyl Benzoate, Glycerin, Water, Glycerin, Sodium Levulinate, Sodium Anisate, Clary Sage (Salvia Sclarea), Grapefruit (Citrus Grandis), Hyaluronic Acid, Amorphophallus Konjac Root Powder, Aloe Barbadensis Leaf, Tocotrienol, Ferulic Acid, Chamomile Flower Extract (Recutita Matricaria), Sodium Phytate, Xanthan Gum, Hydroxyethylcellulose'),
  R('r-retinol-serum', 'retinol-serum', 'CeraVe', 'Resurfacing Retinol Serum', 'serum_water', 'amazon',
    'https://incidecoder.com/products/cerave-resurfacing-retinol-serum',
    'Aqua/Water/Eau, Propanediol, Dimethicone, Cetearyl Ethylhexanoate, Niacinamide, Ammonium Polyacryloyldimethyl Taurate, Dipotassium Glycyrrhizate, Hydrogenated Lecithin, Potassium Phosphate, Ceramide NP, Ceramide AP, Ceramide EOP, Carbomer, Cetearyl Alcohol, Behentrimonium Methosulfate, Dimethiconol, Lecithin, Sodium Citrate, Retinol, Sodium Hyaluronate, Sodium Lauroyl Lactylate, Cholesterol, Phenoxyethanol, Alcohol, Isopropyl Myristate, Caprylyl Glycol, Citric Acid, Trisodium Ethylenediamine Disuccinate, Pentylene Glycol, Phytosphingosine, Xanthan Gum, Polysorbate 20, Ethylhexylglycerin'),
  R('r-bha-liquid', 'bha-liquid', 'Paula’s Choice', 'Skin Perfecting 2% BHA Liquid Exfoliant', 'toner_essence', 'amazon',
    'https://incidecoder.com/products/paulas-choice-skin-perfecting-2-bha-liquid-exfoliant',
    'Water (Aqua), Methylpropanediol, Butylene Glycol, Salicylic Acid, Polysorbate 20, Camellia Oleifera (Green Tea) Leaf Extract, Sodium Hydroxide, Tetrasodium EDTA'),
  R('r-azelaic-cream', 'azelaic-cream', 'The Ordinary', 'Azelaic Acid Suspension 10%', 'serum_water', 'amazon',
    'https://incidecoder.com/products/the-ordinary-azelaic-acid-suspension-10',
    'Aqua (Water), Isodecyl Neopentanoate, Dimethicone, Azelaic Acid 10.0%, Dimethicone/Bis-Isobutyl PPG-20 Crosspolymer, Dimethyl Isosorbide, Hydroxyethyl Acrylate/Sodium Acryloyldimethyl Taurate Copolymer, Polysilicone-11, Isohexadecane, Tocopherol, Trisodium Ethylenediamine Disuccinate, Isoceteth-20, Polysorbate 60, Triethanolamine, Ethoxydiglycol, Phenoxyethanol, Chlorphenesin'),
  R('r-squalane-oil', 'squalane-oil', 'The Ordinary', '100% Plant-Derived Squalane', 'serum_oil_anhydrous', 'amazon',
    'https://incidecoder.com/products/the-ordinary-100-plant-derived-squalane',
    'Squalane'),
  R('r-gel-cream', 'gel-cream', 'belif', 'The True Cream Aqua Bomb', 'moisturizer', 'yesstyle',
    'https://incidecoder.com/products/belif-aqua-bomb',
    'Water, Dipropylene Glycol, Glycerin, Methyl Trimethicone, Alcohol Denat, Dimethicone, Cyclopentasiloxane, 1,2-Hexanediol, Malachite Extract, Caprylic/Capric Triglyceride, Pentaerythrityl Tetraethylhexanoate, Peg/Ppg/Polybutylene Glycol-8/5/3 Glycerin, Alchemilla Vulgaris Leaf Extract, Equisetum Arvense Leaf Extract, Stellaria Media (Chickweed) Extract, Urtica Dioica (Nettle) Leaf Extract, Plantago Lanceolata Leaf Extract, Avena Sativa (Oat) Kernel Extract, Calendula Officinalis Flower Extract, Nepeta Cataria Extract, Rubus Idaeus (Raspberry) Leaf Extract, Baptisia Tinctoria Root Extract, Dimethiconol, Polymethylsilsesquioxane, Sodium Acrylate/Acryloyldimethyltaurate/Dimethylacrylamide Crosspolymer, Isohexadecane, Polysorbate 60, Ceramide 3, Cholesterol, Butyrospermum Parkii (Shea) Butter, Phenyl Trimethicone, Pentaerythrityl Tetraisostearate, Panthenol, Squalane, Triethylhexanoin, Macadamia Ternifolia Seed Oil, Peg-150, Peg-40 Hydrogenated Castor Oil, Acrylates/C10-30 Alkyl Acrylate Crosspolymer, C14-22 Alcohols, Arachidyl Glucoside, Hydrogenated Lecithin, Peg-100 Stearate, Stearic Acid, Glyceryl Stearate, Carbomer, Tromethamine, Trisodium Edta, Fragrance, Citronellol, Limonene, Citral, Geraniol, Linalool'),
  R('r-barrier-cream', 'barrier-cream', 'CeraVe', 'Moisturizing Cream', 'moisturizer', 'amazon',
    'https://incidecoder.com/products/cerave-moisturizing-cream',
    'Aqua, Glycerin, Cetearyl Alcohol, Caprylic/Capric Triglyceride, Cetyl Alcohol, Ceteareth-20, Petrolatum, Potassium Phosphate, Ceramide NP, Ceramide AP, Ceramide EOP, Carbomer, Dimethicone, Behentrimonium Methosulfate, Sodium Lauroyl Lactylate, Sodium Hyaluronate, Cholesterol, Phenoxyethanol, Disodium EDTA, Dipotassium Phosphate, Tocopherol, Phytosphingosine, Xanthan Gum, Ethylhexylglycerin'),
  R('r-mineral-spf', 'mineral-spf', 'EltaMD', 'UV Physical SPF 41', 'sunscreen', 'amazon',
    'https://incidecoder.com/products/eltamd-uv-physical-spf-41',
    'Zinc Oxide (9%), Titanium Dioxide (7%), Purified Water, Isopropyl Palmitate, Octyl Stearate, Octyldodecyl Neopentanoate, Perfluorononyl Dimethicone, Alumina, Polyacrylate 13, Butylene Glycol, Polyisobutene, Polysorbate 20, Hydrogen Dimethicone, Lecithin, Linoleic Acid, Thioctic Acid (Alpha Lipoic Acid), Quercetin, Phenoxyethanol, Oleth-3 Phosphate, Iron Oxide, Citric Acid, Sodium Hydroxide, Iodopropynyl Butylcarbamate, Triethoxycaprylylsilane'),
  R('r-chemical-spf', 'chemical-spf', 'Beauty of Joseon', 'Relief Sun: Rice + Probiotics SPF50+', 'sunscreen', 'yesstyle',
    'https://incidecoder.com/products/beauty-of-joseon-relief-sun-rice-probiotics-spf50-pa-2025',
    'Aqua, Dibutyl Adipate, Propanediol, Diethylamino Hydroxybenzoyl Hexyl Benzoate, Polymethylsilsesquioxane, Ethylhexyl Triazone, Methylene Bis-Benzotriazolyl Tetramethylbutylphenol (Nano), Niacinamide, Coco-Caprylate/Caprate, Caprylyl Methicone, Diethylhexyl Butamido Triazone, Glycerin, 1,2-Hexanediol, Butylene Glycol, Pentylene Glycol, Behenyl Alcohol, Poly C10-30 Alkyl Acrylate, Polyglyceryl-3 Methylglucose Distearate, Decyl Glucoside, Oryza Sativa Extract, Tromethamine, Carbomer, Acrylates/C10-30 Alkyl Acrylate Crosspolymer, Sodium Stearoyl Glutamate, Polyacrylate Crosspolymer-6, Ethylhexylglycerin, Adenosine, Xanthan Gum, T-Butyl Alcohol, Tocopherol, Oryza Sativa Germ Extract, Camellia Sinensis Leaf Extract, Aspergillus Ferment, Bacillus/Soybean Ferment Extract, Cocos Nucifera Fruit Extract, Lactobacillus/Pumpkin Ferment Extract, Lactobacillus/Rice Ferment, Macrocystis Pyrifera Extract, Monascus/Rice Ferment Filtrate, Panax Ginseng Root Extract, Saccharomyces/Rice Ferment Filtrate, Saccharum Officinarum Extract'),
  R('r-silicone-spf', 'silicone-spf', 'Supergoop!', 'Unseen Sunscreen SPF 40', 'sunscreen', 'amazon',
    'https://incidecoder.com/products/supergoop-unseen-sunscreen-spf-40',
    'Avobenzone (3%), Homosalate (8%), Octisalate (5%), Octocrylene (4%), Isododecane, Dimethicone Crosspolymer, Dimethicone/Bis-Isobutyl PPG-20 Crosspolymer, Polymethylsilsesquioxane, Isohexadecane, Dicaprylyl Carbonate, Meadowfoam Estolide, Caprylic/Capric Triglyceride, Polyester-7, Neopentyl Glycol Diheptanoate, Lithothamnion Calcareum Extract, Caprylyl Glycol, Butyrospermum Parkii (Shea) Butter, Jojoba Esters, Mannitol, Boswellia Serrata Resin Extract, Lecithin, Microcrystalline Cellulose, Diatomaceous Earth, Zinc Sulfate, Silica, Tocopherol'),
  R('r-silicone-primer', 'silicone-primer', 'Benefit', 'The POREfessional Face Primer', 'primer', 'amazon',
    'https://incidecoder.com/products/benefit-porefessional-face-primer',
    'Cyclopentasiloxane, Dimethicone, Dimethicone/Vinyl Dimethicone Crosspolymer, Isononyl Isononanoate, Silica, Dimethicone Crosspolymer, Isododecane, Phenoxyethanol, Polymethyl Methacrylate, Titanium Dioxide (Ci 77891), Cyclohexasiloxane, Tocopheryl Acetate, Fragrance (Parfum), Mica, Iron Oxides (Ci 77492), Limonene, Iron Oxides (Ci 77491), Iron Oxides (Ci 77499), Triethoxycaprylylsilane, Bht'),
  R('r-silicone-foundation', 'silicone-foundation', 'Estée Lauder', 'Double Wear Stay-in-Place Foundation', 'foundation_concealer', 'amazon',
    'https://incidecoder.com/products/estee-lauder-double-wear-stay-in-place-makeup',
    'Water/Aqua/Eau, Cyclopentasiloxane, Trimethylsiloxysilicate, PEG/PPG-18/18 Dimethicone, Butylene Glycol, Tribehenin, Polyglyceryl-3 Diisostearate, Magnesium Sulfate, Tocopheryl Acetate, Polymethylsilsesquioxane, Methicone, Laureth-7, Xanthan Gum, Alumina, Sodium Dehydroacetate, Disteardimonium Hectorite, Cellulose Gum, Propylene Carbonate, Pentaerythrityl Tetra-Di-T-Butyl Hydroxyhydrocinnamate, Phenoxyethanol, Iron Oxides (Ci 77491, Ci 77492, Ci 77499), Mica, Titanium Dioxide (Ci 77891)'),
  R('r-water-foundation', 'water-foundation', 'bareMinerals', 'Complexion Rescue Tinted Hydrating Gel Cream SPF 30', 'foundation_concealer', 'amazon',
    'https://incidecoder.com/products/bareminerals-complexion-rescue',
    'Titanium Dioxide (6.2%), Water, Coconut Alkanes, Propanediol, Squalane, Trehalose, Isostearic Acid, Glycerin, Silica, Agar, Caprylic/Capric Triglyceride, Globularia Cordifolia Callus Culture Extract, Salicornia Herbacea Extract, Melilotus Officinalis Extract, Coco-Caprylate/Caprate, Butylene Glycol, Lauroyl Lysine, Sodium Hyaluronate, Succinoglycan, Polysorbate 60, Cellulose Gum, Polyglyceryl-4 Laurate/Succinate, Sorbitan Sesquiisostearate, Magnesium Stearate, Magnesium Hydroxide, Magnesium Chloride, Potassium Chloride, Calcium Chloride, Potassium Sorbate, Phenoxyethanol, Ci 77891, Iron Oxides'),
  R('r-sf-shampoo', 'sf-shampoo', 'SheaMoisture', 'Coconut & Hibiscus Curl & Shine Shampoo', 'shampoo', 'amazon',
    'https://incidecoder.com/products/sheamoisture-coconut-hibiscus-curl-shine-hair-shampoo',
    'Water, Decyl Glucoside, Sodium Lauroyl Lactylate, Glycol Stearate, Fragrance, Butyrospermum Parkii (Shea) Butter, Panthenol, Guar Hydroxypropyltrimonium Chloride, Sodium Lauroyl Hydrolyzed Silk, Citric Acid, Stearamide Amp, Melia Azadirachta (Neem) Seed Oil, Brassica Campestris (Rapeseed) Seed Oil, Sodium Phytate, Cocos Nucifera (Coconut) Oil, Rosmarinus Officinalis (Rosemary) Leaf Oil, Tocopherol, Hibiscus Rosa-Sinensis Flower Extract, Aloe Barbadensis Leaf Juice, Glycerin (Vegetable), Glycine Soja (Soybean) Oil, Sodium Benzoate, Caprylyl Glycol, Triethyl Citrate, Benzoic Acid'),
  R('r-volume-shampoo', 'volume-shampoo', 'Pantene', 'Sheer Volume Shampoo', 'shampoo', 'amazon',
    'https://incidecoder.com/products/pantene-sheer-volume-shampoo',
    'Water, Sodium Lauryl Sulfate, Sodium Laureth Sulfate, Cocamidopropyl Betaine, Sodium Citrate, Sodium Xylenesulfonate, Fragrance, Sodium Chloride, Citric Acid, Sodium Benzoate, Hydroxypropyl Methylcellulose, Tetrasodium EDTA, Trisodium Ethylenediamine Disuccinate, Panthenol, Panthenyl Ethyl Ether, Methylchloroisothiazolinone, Methylisothiazolinone'),
  R('r-clarifying-shampoo', 'clarifying-shampoo', 'Neutrogena', 'Anti-Residue Clarifying Shampoo', 'shampoo', 'amazon',
    'https://incidecoder.com/products/neutrogena-anti-residue-shampoo',
    'Water, Sodium Laureth Sulfate, Sodium Chloride, Cocamidopropyl Betaine, Glycerin, Fragrance, Peg-40 Hydrogenated Castor Oil, Dmdm Hydantoin, Citric Acid, Sodium Hydroxide, Propylene Glycol'),
  R('r-ad-shampoo', 'ad-shampoo', 'Head & Shoulders', 'Classic Clean Anti-Dandruff Shampoo', 'shampoo', 'amazon',
    'https://incidecoder.com/products/head-shoulders-classic-clean-shampoo',
    'Pyrithione Zinc (1%), Water, Sodium Lauryl Sulfate, Sodium Laureth Sulfate, Glycol Distearate, Zinc Carbonate, Sodium Chloride, Sodium Xylenesulfonate, Cocamidopropyl Betaine, Fragrance, Dimethicone, Sodium Benzoate, Guar Hydroxypropyltrimonium Chloride, Magnesium Carbonate Hydroxide, Methylchloroisothiazolinone, Methylisothiazolinone, Blue 1, Red 33'),
  R('r-light-conditioner', 'light-conditioner', 'Acure', 'Curiously Clarifying Conditioner', 'conditioner', 'amazon',
    'https://incidecoder.com/products/acure-curiously-clarifying-conditioner',
    'Water (Eau), Cetearyl Alcohol, Glycerin, Behentrimonium Chloride, Glyceryl Stearate, Stearalkonium Chloride, Sorbitan Olivate, Cetearyl Glucoside, Panthenol, Tocopheryl Acetate, Cymbopogon Schoenanthus Extract, Cymbopogon Flexuosus Leaf Oil, Argania Spinosa Kernel Oil, Rubus Fruticosus (Blackberry) Fruit Extract, Chamomilla Recutita (Matricaria) Flower Extract, Euterpe Oleracea Fruit Extract, Rosa Canina Fruit Extract, Calendula Officinalis Flower Extract, Aspalathus Linearis Leaf Extract, Punica Granatum Extract, Theobroma Cacao (Cocoa) Seed Butter, Rosmarinus Officinalis (Rosemary) Leaf Oil, Persea Gratissima (Avocado) Oil, Hippophae Rhamnoides Fruit Oil, Juniperus Virginiana Oil, Lavandula Hybrida Oil, Arginine, Lactic Acid, Ubiquinone, Sodium Levulinate, Guar Hydroxypropyltrimonium Chloride, Cetyl Alcohol, Potassium Sorbate, Sodium Hydroxide'),
  R('r-rich-conditioner', 'rich-conditioner', 'Cantu', 'Shea Butter Hydrating Cream Conditioner', 'conditioner', 'amazon',
    'https://incidecoder.com/products/cantu-shea-butter-sulfate-free-hydrating-cream-conditioner',
    'Water (Aqua), Stearyl Alcohol, Cetyl Alcohol, Butyrospermum Parkii (Shea) Butter, Stearamidopropyl Dimethylamine, Glyceryl Stearate, Thiamine (Vitamin B1), Riboflavin (Vitamin B2), Niacin (Vitamin B3), Pantothenic Acid (Vitamin B5), Pyridoxine Hcl (Vitamin B6), Biotin (Vitamin B7), Folic Acid (Vitamin B9), Cyanocobalamin (Vitamin B12), Leuconostoc/Radish Root Ferment Filtrate, Polyquaternium-7, Sodium Benzoate, Neopentyl Glycol Diheptanoate, Fragrance (Parfum), Isododecane, Panthenol, Polyester-11, Lactic Acid, Disodium EDTA, Phenoxyethanol, Ethylhexylglycerin, Benzyl Benzoate'),
  R('r-protein-mask', 'protein-mask', 'ApHogee', 'Keratin 2 Minute Reconstructor', 'hair_mask', 'amazon',
    'https://incidecoder.com/products/aphogee-keratin-2-minute-reconstructor',
    'Water (Aqua, Eau), Glycerin, Cetyl Alcohol, Stearalkonium Chloride, Mineral Oil (Paraffinum Liquidum, Huile Minerale), Cetearyl Alcohol, Panthenol, Tocopheryl Acetate, Persea Gratissima (Avocado) Oil, Hydrolyzed Vegetable Protein Pg-Propyl Silanetriol, Mauritia Flexuosa Fruit Oil, Triticum Vulgare (Wheat) Germ Oil, Hydrolyzed Keratin, Phytantriol, Petrolatum, Polysorbate 60, Amodimethicone, Stearyl Alcohol, Polyquaternium-10, Hydroxyethylcellulose, Trideceth-12, Cetrimonium Chloride, Collagen Amino Acids, Squalane, Hydrolyzed Glycosaminoglycans, Linoleic Acid, Linoleamidopropyl Pg-Dimonium Chloride Phosphate, Trimethylsiloxyamodimethicone, C11-15 Pareth-7, C12-16 Pareth-9, Linolenic Acid, Citric Acid, DMDM Hydantoin, Disodium EDTA, Fragrance (Parfum), Benzyl Alcohol, Benzyl Benzoate'),
  R('r-moisture-mask', 'moisture-mask', 'Camille Rose', 'Algae Renew Deep Conditioner', 'hair_mask', 'amazon',
    'https://incidecoder.com/products/camille-rose-algae-renew-deep-conditioner-3',
    'Deionized Water, Aloe Vera Juice, Butyrospermum Parkii(Shea) Butter, Cocos Nucifera (Coconut Oil), Behentrimonium Methosulfate (Btms), Cetyl Alcohol, Theobroma Cacao (Cocoa) Butter, Mangifera Indica Seed Butter, Cannabis Sativa (Hemp) Seed Oil, Di Panthenol, Mel (Manuka) Honey, Glycerin, Camellia Sinensis) Green Tea) Extract, Simmondsia Chinensis (Jojoba) Seed Oil, Rosa Canina (Rose Hip) Fruit Oil, Vitis Vinifera (Grape) Seed Oil, Oenothera Biennis (Evening Primrose) Oil, Phenoxyethanol, Caprylyl Glycol (Optiphen), Blue Green Algae, Dimethyl Sulfone (Msm), Biotin, Tocopheryl Acetate (Vitamin E), Mentha Piperita (Peppermint) Oil'),
  R('r-leave-in-spray', 'leave-in-spray', 'Briogeo', 'Farewell Frizz Rosarco Milk Leave-In Conditioning Spray', 'leave_in', 'amazon',
    'https://incidecoder.com/products/briogeo-farewell-frizz-rosarco-milk-leave-in-conditioning-spray',
    'Water/Aqua/Eau, Cocos Nucifera (Coconut) Oil, Argania Spinosa Kernel Oil, Rosa Canina Fruit Oil, Tocopheryl Acetate, Butyrospermum Parkii (Shea) Butter, Hibiscus Sabdariffa Flower Extract, C20-22 Alcohols, C20-22 Alkyl Phosphate, Cetrimonium Chloride, Citrus Aurantium Dulcis (Orange) Peel Oil, Citrus Paradisi (Grapefruit) Peel Oil, Citrus Limon (Lemon) Peel Oil, Citrus Tangerina (Tangerine) Peel Oil, Abies Sibirica Oil, Glycerin, Hydroxyethyl Acrylate/Sodium Acryloyldimethyl Taurate Copolymer, Isohexadecane, Polysorbate 60, Polysorbate 80, Fragrance (Parfum), Aminomethyl Propanol, Benzyl Alcohol, Dehydroacetic Acid'),
  R('r-leave-in-cream', 'leave-in-cream', 'Kinky-Curly', 'Knot Today Leave-In Conditioner', 'leave_in', 'amazon',
    'https://incidecoder.com/products/kinky-curly-knot-today-natural-leave-in-detangler',
    'Water/Aqua, Mangifera Indica/Organic Mango Extract, Ulmus Fulva/Organic Slippery Elm, Althaea Officinalis/Organic Marshmallow Root, Cymbopogon Flexuosus/Organic Lemongrass, Cetyl Alcohol, Behentrimonium Methosulfate, Citric Acid, Phenoxyethanol, Fragrance'),
  R('r-curl-cream', 'curl-cream', 'Mielle', 'Pomegranate & Honey Curl Smoothie', 'hair_styler', 'amazon',
    'https://incidecoder.com/products/mielle-organics-pomegranate-honey-curl-smoothie',
    'Water (Aqua, Eau), Glycerin, Pectin, Hydrolyzed Corn Starch, Polysorbate 20, Xanthan Gum, Hydroxyethylcellulose, Carrageenan, Fragrance (Parfum), Orbignya Oleifera (Babassu) Oil, Mauritia Flexuosa (Buriti) Fruit Oil, Copaifera Officinalis (Balsam Copaiba) Resin, Astrocaryum Murumuru Seed Butter, Cocos Nucifera (Coconut) Oil, Punica Granatum (Pomegranate) Extract, Prunus Amygdalus Dulcis (Sweet Almond) Oil, Honey (Mel, Miel), Persea Gratissima (Avocado) Oil, Phenoxyethanol, Benzoic Acid, Ethylhexylglycerin, Glycereth-2 Cocoate'),
  R('r-curl-gel', 'curl-gel', 'Kinky-Curly', 'Curling Custard', 'hair_styler', 'amazon',
    'https://incidecoder.com/products/kinky-curly-original-curling-custard-natural-hair-styling-gel',
    'Water/Aqua, Equisetum Arvense/Horsetail, Chamomile, Urtica Dioica/Nettle, Althea Officinalis, Marshmallow, Organic Aloe Vera Juice, Agave Tequilana, Agave Nectar Extract, Tocopheryl Acetate / Vitamin E, Pectin, Citric Acid, Potassium Sorbate, Fragrance'),
  R('r-volume-mousse', 'volume-mousse', 'John Frieda', 'Volume Lift Air Whipped Foam', 'hair_styler', 'amazon',
    'https://incidecoder.com/products/john-frieda-volume-lift-air-whipped-foam',
    'Water, Isobutane, Polyquaternium-16, Hydrofluorocarbon 152A, Propane, PVP, Cocamidopropyl Pg-Dimonium Chloride Phosphate, Disodium EDTA, Cocamidopropyl Betaine, Fragrance, Laureth-12, Sodium Citrate, Ethylhexylglycerin, Caffeine, Phenoxyethanol'),
  R('r-heat-protectant', 'heat-protectant', 'TRESemmé', 'Thermal Creations Heat Tamer Spray', 'heat_protectant', 'amazon',
    'https://incidecoder.com/products/tresemme-thermal-creations-heat-tamer-leave-in-spray',
    'Water, Glycerin, Amodimethicone, Hydrolyzed Silk, Ascorbic Acid, Panthenol, Tocopheryl Acetate, Biotin, Niacinamide, Sodium Benzoate, PEG-12 Dimethicone, Propylene Glycol, PVP, Fragrance, Polysorbate 20, Cetrimonium Chloride, Lactic Acid, Benzophenone-4, Disodium EDTA, Cyclopentasiloxane, Triethanolamine'),
  R('r-argan-oil', 'argan-oil', 'The Ordinary', '100% Organic Cold-Pressed Moroccan Argan Oil', 'hair_oil_serum', 'amazon',
    'https://incidecoder.com/products/the-ordinary-100-organic-cold-pressed-moroccan-argan-oil',
    'Argania Spinosa Kernel Oil'),
];

const FROM_ROWS: RealProduct[] = ALTERNATIVE_ROWS.map(([replaces, id, brand, name, category, why, sourceUrl, inci]) =>
  R(id, replaces, brand, name, category, 'amazon', sourceUrl, inci, why),
);
/** Face makeup steps keep their pick with their options: its id is r-<step>. */
const isPick = (p: RealProduct) => p.id === `r-${p.replaces}`;
const ALL_PICKS = [...PICKS, ...FROM_ROWS.filter(isPick)];

/** Our picks first, then the other options. */
export const REAL_PRODUCTS: RealProduct[] = [...ALL_PICKS, ...FROM_ROWS.filter((p) => !isPick(p))];

const byId = new Map(REAL_PRODUCTS.map((p) => [p.id, p]));
const byReplaces = new Map(ALL_PICKS.map((p) => [p.replaces, p]));
export const realById = (id: string) => byId.get(id);
/** The real product recommended in place of a sample formula (or the sample's own id). */
export const realFor = (sampleId: string) => byReplaces.get(sampleId)?.id ?? sampleId;

/** Every option for a recommended step, ranked: our pick, then the others in order. */
export function optionsFor(productId: string): RealProduct[] {
  const step = byId.get(productId)?.replaces;
  return step ? REAL_PRODUCTS.filter((p) => p.replaces === step) : [];
}

/** What kind of product a recommended step is ("Gentle Gel Cleanser"). */
export function stepLabel(productId: string): string | undefined {
  const step = byId.get(productId)?.replaces;
  return step ? seedById(step)?.name : undefined;
}
