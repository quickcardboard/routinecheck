/**
 * Frequently used INCI names (non-active "supporting" ingredients).
 * Used to (a) snap OCR typos to real names and (b) judge whether a camera
 * frame contains a real ingredient list during auto-scan.
 */
export const COMMON_INCI: string[] = [
  // shampoo & conditioner (hair-care labels)
  'behentrimonium methosulfate', 'steartrimonium chloride', 'menthol', 'cetrimonium bromide', 'behenamidopropyl dimethylamine', 'dicetyldimonium chloride', 'distearyldimonium chloride', 'quaternium-91', 'polyquaternium-4', 'polyquaternium-11', 'polyquaternium-6', 'polyquaternium-28', 'polyquaternium-67',
  'hydrolyzed wheat protein', 'hydrolyzed silk', 'hydrolyzed rice protein', 'hydrolyzed soy protein', 'hydrolyzed collagen', 'keratin', 'silk amino acids', 'ketoconazole', 'selenium sulfide', 'climbazole', 'trimethylsilylamodimethicone', 'bis-aminopropyl dimethicone', 'peg-12 dimethicone',
  'isobutane', 'propane', 'butane', 'hydrofluorocarbon 152a', 'dimethyl ether', 'aminomethyl propanol', 'octylacrylamide/acrylates/butylaminoethyl methacrylate copolymer', 'vp/va copolymer', 'pvp', 'acrylates copolymer', 'oryza sativa starch', 'aluminum starch octenylsuccinate',
  'argania spinosa kernel oil', 'butyrospermum parkii butter', 'cocos nucifera oil', 'simmondsia chinensis seed oil', 'aloe barbadensis leaf juice', 'linum usitatissimum seed extract', 'rosmarinus officinalis leaf extract', 'rosmarinus officinalis leaf oil', 'caffeine', 'biotin',
  'cocamide mea', 'cocamide dea', 'guar hydroxypropyltrimonium chloride', 'hydroxypropyl guar hydroxypropyltrimonium chloride', 'polyquaternium-10', 'polyquaternium-7', 'amodimethicone', 'behentrimonium chloride', 'cetrimonium chloride', 'cocamidopropyl hydroxysultaine', 'glycol distearate', 'zinc pyrithione', 'piroctone olamine', 'sodium xylenesulfonate', 'methylchloroisothiazolinone', 'ammonium lauryl sulfate', 'ammonium laureth sulfate', 'sodium c14-16 olefin sulfonate', 'stearamidopropyl dimethylamine', 'hydrolyzed keratin', 'peg-55 propylene glycol oleate', 'laureth-4', 'trideceth-6',
  // added for Japanese/Korean sunscreen labels
  'aluminum hydroxide', 'bht', 'dextrin palmitate', 'diisopropyl sebacate', 'glyceryl behenate', 'hydrogen dimethicone', 'isostearic acid', 'peg-12', 'pentasodium pentetate', 'polysilicone-9', 'sodium stearoyl glutamate', 'sorbitan distearate', 'sorbitan sesquiisostearate', 'stearoyl glutamic acid', 'triethoxycaprylylsilane', 'triethylhexanoin', 'xylitol',
  // solvents / humectants
  'water', 'glycerin', 'butylene glycol', 'propanediol', 'pentylene glycol', '1,2-hexanediol', 'dipropylene glycol',
  'propylene glycol', 'methylpropanediol', 'caprylyl glycol', 'ethylhexylglycerin', 'hexylene glycol', 'diglycerin',
  'sorbitol', 'betaine', 'trehalose', 'sodium pca', 'urea', 'panthenol', 'allantoin', 'alcohol', 'alcohol denat',
  'ethoxydiglycol', 'dimethyl isosorbide', 'isopentyldiol', 'glycereth-26', 'polyglycerin-3', 'erythritol',
  // emollients / oils / waxes
  'squalane', 'caprylic/capric triglyceride', 'cetearyl alcohol', 'cetyl alcohol', 'stearyl alcohol', 'behenyl alcohol',
  'glyceryl stearate', 'glyceryl stearate se', 'cetyl ethylhexanoate', 'isopropyl myristate', 'isopropyl palmitate',
  'isononyl isononanoate', 'ethylhexyl palmitate', 'c12-15 alkyl benzoate', 'coco-caprylate/caprate', 'dicaprylyl carbonate',
  'diisopropyl adipate', 'butyloctyl salicylate', 'isododecane', 'isohexadecane', 'hydrogenated polyisobutene',
  'mineral oil', 'petrolatum', 'paraffin', 'cera alba', 'beeswax', 'candelilla cera', 'copernicia cerifera cera',
  'shea butter', 'butyrospermum parkii butter', 'theobroma cacao seed butter', 'simmondsia chinensis seed oil',
  'helianthus annuus seed oil', 'prunus amygdalus dulcis oil', 'argania spinosa kernel oil', 'olea europaea fruit oil',
  'rosa canina fruit oil', 'macadamia ternifolia seed oil', 'persea gratissima oil', 'cocos nucifera oil',
  'ricinus communis seed oil', 'hydrogenated vegetable oil', 'hydrogenated lecithin', 'lecithin', 'cholesterol',
  'ceramide np', 'ceramide ap', 'ceramide eop', 'ceramide ns', 'phytosphingosine', 'sphingolipids', 'tocopherol',
  'tocopheryl acetate', 'stearic acid', 'palmitic acid', 'myristic acid', 'lauric acid', 'linoleic acid', 'oleic acid',
  'ethylhexyl stearate', 'octyldodecanol', 'cetyl esters', 'jojoba esters', 'hydrogenated castor oil',
  // silicones
  'dimethicone', 'cyclopentasiloxane', 'cyclohexasiloxane', 'dimethiconol', 'phenyl trimethicone', 'trisiloxane',
  'dimethicone crosspolymer', 'peg-10 dimethicone', 'cetyl peg/ppg-10/1 dimethicone', 'caprylyl methicone',
  'polysilicone-11', 'trimethylsiloxysilicate', 'dimethicone/vinyl dimethicone crosspolymer', 'methyl trimethicone',
  'lauryl peg-9 polydimethylsiloxyethyl dimethicone', 'vinyl dimethicone/methicone silsesquioxane crosspolymer',
  // emulsifiers / surfactants
  'polysorbate 20', 'polysorbate 60', 'polysorbate 80', 'sorbitan stearate', 'sorbitan olivate', 'cetearyl olivate',
  'cetearyl glucoside', 'ceteareth-20', 'steareth-2', 'steareth-21', 'peg-100 stearate', 'peg-40 hydrogenated castor oil',
  'peg-60 hydrogenated castor oil', 'polyglyceryl-3 methylglucose distearate', 'arachidyl alcohol', 'arachidyl glucoside',
  'potassium cetyl phosphate', 'glyceryl caprylate', 'laureth-23', 'isoceteth-20', 'polyglyceryl-10 laurate',
  'sodium laureth sulfate', 'sodium lauryl sulfate', 'cocamidopropyl betaine', 'sodium cocoyl isethionate',
  'decyl glucoside', 'coco-glucoside', 'lauryl glucoside', 'sodium lauroyl sarcosinate', 'sodium cocoyl glycinate',
  'potassium cocoyl glycinate', 'sodium methyl cocoyl taurate', 'disodium laureth sulfosuccinate', 'sodium cocoamphoacetate',
  'peg-20 glyceryl triisostearate', 'sorbeth-30 tetraoleate',
  // thickeners / film formers
  'carbomer', 'xanthan gum', 'sclerotium gum', 'cellulose gum', 'hydroxyethylcellulose', 'acrylates/c10-30 alkyl acrylate crosspolymer',
  'ammonium acryloyldimethyltaurate/vp copolymer', 'sodium polyacrylate', 'polyacrylate crosspolymer-6', 'polyacrylate-13',
  'hydroxyethyl acrylate/sodium acryloyldimethyl taurate copolymer', 'sodium acrylates copolymer', 'polyvinyl alcohol',
  'vp/va copolymer', 'tamarindus indica seed gum', 'agar', 'pullulan', 'silica', 'talc', 'mica', 'kaolin', 'bentonite',
  'nylon-12', 'boron nitride', 'zinc stearate', 'magnesium aluminum silicate', 'polymethylsilsesquioxane',
  'methyl methacrylate crosspolymer', 'trimethylsiloxysilicate',
  // hyaluronic acid family
  'sodium hyaluronate', 'hydrolyzed hyaluronic acid', 'sodium acetylated hyaluronate', 'sodium hyaluronate crosspolymer',
  'hydroxypropyltrimonium hyaluronate',
  // pH / chelators / preservatives
  'citric acid', 'sodium citrate', 'sodium hydroxide', 'potassium hydroxide', 'triethanolamine', 'tromethamine', 'arginine',
  'aminomethyl propanol', 'disodium edta', 'tetrasodium edta', 'trisodium ethylenediamine disuccinate', 'sodium phytate',
  'phenoxyethanol', 'chlorphenesin', 'sodium benzoate', 'potassium sorbate', 'benzyl alcohol', 'dehydroacetic acid',
  'sodium dehydroacetate', 'methylparaben', 'propylparaben', 'ethylparaben', 'methylisothiazolinone', 'benzoic acid',
  'sorbic acid', 'sodium chloride', 'magnesium sulfate',
  // botanicals & soothing (very common in K-beauty)
  'centella asiatica extract', 'centella asiatica leaf extract', 'madecassoside', 'asiaticoside', 'madecassic acid',
  'asiatic acid', 'snail secretion filtrate', 'propolis extract', 'camellia sinensis leaf extract', 'glycyrrhiza glabra root extract',
  'dipotassium glycyrrhizate', 'aloe barbadensis leaf juice', 'aloe barbadensis leaf extract', 'chamomilla recutita flower extract',
  'houttuynia cordata extract', 'artemisia vulgaris extract', 'artemisia capillaris extract', 'galactomyces ferment filtrate',
  'bifida ferment lysate', 'saccharomyces ferment filtrate', 'lactobacillus ferment', 'rice extract', 'oryza sativa extract',
  'panax ginseng root extract', 'portulaca oleracea extract', 'melaleuca alternifolia leaf oil', 'beta-glucan',
  'ceramide np', 'adenosine', 'ectoin', 'bisabolol', 'squalene', 'ascorbyl glucoside', 'tranexamic acid', 'arbutin',
  'alpha-arbutin', 'acetyl glucosamine', 'acetyl hexapeptide-8', 'palmitoyl tripeptide-1', 'palmitoyl tetrapeptide-7',
  'palmitoyl pentapeptide-4', 'sh-oligopeptide-1', 'caffeine', 'colloidal oatmeal', 'avena sativa kernel flour', 'zinc pca',
  'ferulic acid', 'retinyl palmitate', 'resveratrol', 'ubiquinone', 'glutathione', 'polyglutamic acid', 'mugwort extract',
  // fragrance & allergens
  'fragrance', 'parfum', 'linalool', 'limonene', 'citronellol', 'geraniol', 'citral', 'eugenol', 'coumarin', 'hexyl cinnamal',
  'isoeugenol', 'amyl cinnamal', 'amylcinnamyl alcohol', 'cinnamal', 'cinnamyl alcohol', 'benzyl benzoate', 'benzyl salicylate',
  'benzyl cinnamate', 'hydroxycitronellal', 'butylphenyl methylpropional', 'hydroxyisohexyl 3-cyclohexene carboxaldehyde',
  'alpha-isomethyl ionone', 'farnesol', 'anise alcohol', 'methyl 2-octynoate', 'evernia prunastri extract', 'evernia furfuracea extract',
  // makeup pigments
  'iron oxides', 'ci 77491', 'ci 77492', 'ci 77499', 'ci 77891', 'ci 77947', 'ci 77007', 'ci 77288',
  // Common dyes in toners, gels and shampoos
  'ci 19140', 'ci 42090', 'ci 15985', 'ci 17200', 'ci 14700', 'ci 16035', 'ci 47005', 'ci 60730', 'ci 61570', 'ci 42051', 'ci 45410', 'ci 15510',
  'polyquaternium-46', 'polyquaternium-16', 'polyquaternium-55', 'pvp/dmapa acrylates copolymer', 'vp/dmapa acrylates copolymer', 'quaternium-80', 'phenylpropanol', 'oleth-10', 'oleth-20', 'keratin amino acids', 'acyl coenzyme a desaturase', 'lactobacillus/tomato fruit ferment extract', 'leuconostoc/radish root ferment filtrate', 'laurtrimonium chloride', 'polyaminopropyl biguanide', 'benzophenone-4', 'ci 61565', 'isohexadecane', 'cyclomethicone',
  'glyceryl glucoside', 'potassium cocoyl glycinate', 'sodium cocoyl glycinate', 'aroma', 'saccharin', 'sodium saccharin',
  'hydrolyzed elastin', 'hydrolyzed oat protein', 'hydrolyzed jojoba esters', 'serine', 'arginine', 'glycine', 'alanine', 'proline', 'peg-7 glyceryl cocoate', 'oleyl erucate', 'aloe barbadensis', 'tromethamine',
];
