/**
 * Korean (대한화장품협회 표준화명) and Japanese (JCIA 表示名称) label names → INCI.
 * Keys are matched after `cjkKey()` normalization (NFKC, lowercase, no spaces,
 * Korean 칠→틸 / 디→다이 spelling variants unified). Values are INCI names as
 * used elsewhere in the engine.
 */

const KO: Record<string, string> = {
  // hair care
  '베헨트리모늄클로라이드': 'behentrimonium chloride', '베헨트리모늄메토설페이트': 'behentrimonium methosulfate', '세트리모늄클로라이드': 'cetrimonium chloride',
  '스테아트리모늄클로라이드': 'steartrimonium chloride', '구아하이드록시프로필트라이모늄클로라이드': 'guar hydroxypropyltrimonium chloride',
  '폴리쿼터늄-10': 'polyquaternium-10', '폴리쿼터늄-7': 'polyquaternium-7', '아모다이메티콘': 'amodimethicone', '징크피리치온': 'zinc pyrithione',
  '피록톤올아민': 'piroctone olamine', '암모늄라우릴설페이트': 'ammonium lauryl sulfate', '암모늄라우레스설페이트': 'ammonium laureth sulfate',
  '코카마이드엠이에이': 'cocamide mea', '스테아라미도프로필다이메틸아민': 'stearamidopropyl dimethylamine', '하이드롤라이즈드케라틴': 'hydrolyzed keratin',
  '하이드롤라이즈드실크': 'hydrolyzed silk', '하이드롤라이즈드밀단백질': 'hydrolyzed wheat protein', '글라이콜다이스테아레이트': 'glycol distearate',
  '멘톨': 'menthol', '아이소프로필알코올': 'isopropyl alcohol', '비오틴': 'biotin',
  // solvents / humectants
  '정제수': 'water', '물': 'water', '글리세린': 'glycerin', '부틸렌글라이콜': 'butylene glycol', '프로판다이올': 'propanediol',
  '펜틸렌글라이콜': 'pentylene glycol', '1,2-헥산다이올': '1,2-hexanediol', '다이프로필렌글라이콜': 'dipropylene glycol',
  '프로필렌글라이콜': 'propylene glycol', '메틸프로판다이올': 'methylpropanediol', '카프릴릴글라이콜': 'caprylyl glycol',
  '에틸헥실글리세린': 'ethylhexylglycerin', '헥실렌글라이콜': 'hexylene glycol', '다이글리세린': 'diglycerin', '소르비톨': 'sorbitol',
  '베타인': 'betaine', '트레할로스': 'trehalose', '판테놀': 'panthenol', '알란토인': 'allantoin', '우레아': 'urea',
  '소듐피씨에이': 'sodium pca', '에탄올': 'alcohol', '변성알코올': 'alcohol denat', '에톡시다이글라이콜': 'ethoxydiglycol',
  '다이메틸아이소소바이드': 'dimethyl isosorbide', '아이소펜틸다이올': 'isopentyldiol', '에리스리톨': 'erythritol',
  // hyaluronic acid family / film formers / thickeners
  '소듐하이알루로네이트': 'sodium hyaluronate', '하이알루로닉애씨드': 'sodium hyaluronate',
  '가수분해하이알루로닉애씨드': 'hydrolyzed hyaluronic acid', '소듐아세틸레이티드하이알루로네이트': 'sodium acetylated hyaluronate',
  '하이드록시프로필트라이모늄하이알루로네이트': 'hydroxypropyltrimonium hyaluronate', '소듐하이알루로네이트크로스폴리머': 'sodium hyaluronate crosspolymer',
  '카보머': 'carbomer', '잔탄검': 'xanthan gum', '스클레로티움검': 'sclerotium gum', '셀룰로오스검': 'cellulose gum',
  '하이드록시에틸셀룰로오스': 'hydroxyethylcellulose', '소듐폴리아크릴레이트': 'sodium polyacrylate', '폴리아크릴레이트-13': 'polyacrylate-13',
  '아크릴레이트/c10-30알킬아크릴레이트크로스폴리머': 'acrylates/c10-30 alkyl acrylate crosspolymer',
  '암모늄아크릴로일다이메틸타우레이트/브이피코폴리머': 'ammonium acryloyldimethyltaurate/vp copolymer',
  '하이드록시에틸아크릴레이트/소듐아크릴로일다이메틸타우레이트코폴리머': 'hydroxyethyl acrylate/sodium acryloyldimethyl taurate copolymer',
  '폴리바이닐알코올': 'polyvinyl alcohol', '브이피/브이에이코폴리머': 'vp/va copolymer', '한천': 'agar', '풀루란': 'pullulan',
  '실리카': 'silica', '탤크': 'talc', '마이카': 'mica', '카올린': 'kaolin', '벤토나이트': 'bentonite', '나일론-12': 'nylon-12',
  '보론나이트라이드': 'boron nitride', '징크스테아레이트': 'zinc stearate', '폴리메틸실세스퀴옥세인': 'polymethylsilsesquioxane',
  // pH / chelators / preservatives
  '아르지닌': 'arginine', '트로메타민': 'tromethamine', '소듐하이드록사이드': 'sodium hydroxide', '포타슘하이드록사이드': 'potassium hydroxide',
  '트라이에탄올아민': 'triethanolamine', '시트릭애씨드': 'citric acid', '소듐시트레이트': 'sodium citrate', '다이소듐이디티에이': 'disodium edta',
  '테트라소듐이디티에이': 'tetrasodium edta', '소듐피테이트': 'sodium phytate', '페녹시에탄올': 'phenoxyethanol', '클로페네신': 'chlorphenesin',
  '소듐벤조에이트': 'sodium benzoate', '포타슘소르베이트': 'potassium sorbate', '벤질알코올': 'benzyl alcohol', '메틸파라벤': 'methylparaben',
  '프로필파라벤': 'propylparaben', '에틸파라벤': 'ethylparaben', '소듐클로라이드': 'sodium chloride', '마그네슘설페이트': 'magnesium sulfate',
  '다이하이드로아세틱애씨드': 'dehydroacetic acid',
  // silicones
  '다이메티콘': 'dimethicone', '다이메치콘': 'dimethicone', '사이클로펜타실록세인': 'cyclopentasiloxane', '사이클로펜타실록산': 'cyclopentasiloxane',
  '사이클로헥사실록세인': 'cyclohexasiloxane', '사이클로헥사실록산': 'cyclohexasiloxane', '다이메티콘올': 'dimethiconol',
  '페닐트라이메티콘': 'phenyl trimethicone', '트라이실록세인': 'trisiloxane', '다이메티콘크로스폴리머': 'dimethicone crosspolymer',
  '피이지-10다이메티콘': 'peg-10 dimethicone', '세틸피이지/피피지-10/1다이메티콘': 'cetyl peg/ppg-10/1 dimethicone',
  '카프릴릴메티콘': 'caprylyl methicone', '폴리실리콘-11': 'polysilicone-11', '트라이메틸실록시실리케이트': 'trimethylsiloxysilicate',
  '다이메티콘/바이닐다이메티콘크로스폴리머': 'dimethicone/vinyl dimethicone crosspolymer', '메틸트라이메티콘': 'methyl trimethicone',
  '라우릴피이지-9폴리다이메틸실록시에틸다이메티콘': 'lauryl peg-9 polydimethylsiloxyethyl dimethicone',
  // emollients / oils
  '카프릴릭/카프릭트라이글리세라이드': 'caprylic/capric triglyceride', '스쿠알란': 'squalane', '미네랄오일': 'mineral oil',
  '페트롤라툼': 'petrolatum', '파라핀': 'paraffin', '세테아릴알코올': 'cetearyl alcohol', '세틸알코올': 'cetyl alcohol',
  '스테아릴알코올': 'stearyl alcohol', '베헤닐알코올': 'behenyl alcohol', '아라키딜알코올': 'arachidyl alcohol',
  '글리세릴스테아레이트': 'glyceryl stearate', '글리세릴스테아레이트에스이': 'glyceryl stearate se', '피이지-100스테아레이트': 'peg-100 stearate',
  '세틸에틸헥사노에이트': 'cetyl ethylhexanoate', '아이소프로필미리스테이트': 'isopropyl myristate', '아이소프로필팔미테이트': 'isopropyl palmitate',
  '아이소노닐아이소노나노에이트': 'isononyl isononanoate', '에틸헥실팔미테이트': 'ethylhexyl palmitate', 'c12-15알킬벤조에이트': 'c12-15 alkyl benzoate',
  '코코-카프릴레이트/카프레이트': 'coco-caprylate/caprate', '다이카프릴릴카보네이트': 'dicaprylyl carbonate', '다이아이소프로필아디페이트': 'diisopropyl adipate',
  '부틸옥틸살리실레이트': 'butyloctyl salicylate', '아이소도데케인': 'isododecane', '아이소헥사데케인': 'isohexadecane',
  '하이드로제네이티드폴리아이소부텐': 'hydrogenated polyisobutene', '비즈왁스': 'beeswax', '칸데릴라왁스': 'candelilla cera',
  '카나우바왁스': 'copernicia cerifera cera', '시어버터': 'shea butter', '부티로스퍼뭄파키이버터': 'butyrospermum parkii butter',
  '호호바씨오일': 'simmondsia chinensis seed oil', '해바라기씨오일': 'helianthus annuus seed oil', '스위트아몬드오일': 'prunus amygdalus dulcis oil',
  '아르간커넬오일': 'argania spinosa kernel oil', '올리브열매오일': 'olea europaea fruit oil', '로즈힙열매오일': 'rosa canina fruit oil',
  '마카다미아씨오일': 'macadamia ternifolia seed oil', '아보카도오일': 'persea gratissima oil', '코코넛오일': 'cocos nucifera oil',
  '피마자씨오일': 'ricinus communis seed oil', '하이드로제네이티드레시틴': 'hydrogenated lecithin', '레시틴': 'lecithin', '콜레스테롤': 'cholesterol',
  '세라마이드엔피': 'ceramide np', '세라마이드에이피': 'ceramide ap', '세라마이드이오피': 'ceramide eop', '세라마이드엔에스': 'ceramide ns',
  '피토스핑고신': 'phytosphingosine', '토코페롤': 'tocopherol', '토코페릴아세테이트': 'tocopheryl acetate', '스테아릭애씨드': 'stearic acid',
  '팔미틱애씨드': 'palmitic acid', '미리스틱애씨드': 'myristic acid', '라우릭애씨드': 'lauric acid', '옥틸도데칸올': 'octyldodecanol',
  '피이지-40하이드로제네이티드캐스터오일': 'peg-40 hydrogenated castor oil', '피이지-60하이드로제네이티드캐스터오일': 'peg-60 hydrogenated castor oil',
  // emulsifiers / surfactants
  '폴리소르베이트20': 'polysorbate 20', '폴리소르베이트60': 'polysorbate 60', '폴리소르베이트80': 'polysorbate 80',
  '폴리솔베이트20': 'polysorbate 20', '폴리솔베이트60': 'polysorbate 60', '폴리솔베이트80': 'polysorbate 80',
  '소르비탄스테아레이트': 'sorbitan stearate', '소르비탄올리베이트': 'sorbitan olivate', '세테아릴올리베이트': 'cetearyl olivate',
  '세테아릴글루코사이드': 'cetearyl glucoside', '세테아레스-20': 'ceteareth-20', '아라키딜글루코사이드': 'arachidyl glucoside',
  '폴리글리세릴-3메틸글루코오스다이스테아레이트': 'polyglyceryl-3 methylglucose distearate', '포타슘세틸포스페이트': 'potassium cetyl phosphate',
  '소듐라우레스설페이트': 'sodium laureth sulfate', '소듐라우릴설페이트': 'sodium lauryl sulfate', '코카미도프로필베타인': 'cocamidopropyl betaine',
  '소듐코코일이세티오네이트': 'sodium cocoyl isethionate', '데실글루코사이드': 'decyl glucoside', '코코-글루코사이드': 'coco-glucoside',
  '라우릴글루코사이드': 'lauryl glucoside', '소듐라우로일사코시네이트': 'sodium lauroyl sarcosinate', '소듐코코일글리시네이트': 'sodium cocoyl glycinate',
  '포타슘코코일글리시네이트': 'potassium cocoyl glycinate', '소듐메틸코코일타우레이트': 'sodium methyl cocoyl taurate',
  '피이지-20글리세릴트라이아이소스테아레이트': 'peg-20 glyceryl triisostearate', '소르베스-30테트라올리에이트': 'sorbeth-30 tetraoleate',
  // botanicals & K-beauty favorites
  '병풀추출물': 'centella asiatica extract', '병풀잎추출물': 'centella asiatica leaf extract', '마데카소사이드': 'madecassoside',
  '아시아티코사이드': 'asiaticoside', '마데카식애씨드': 'madecassic acid', '아시아틱애씨드': 'asiatic acid', '달팽이점액여과물': 'snail secretion filtrate',
  '프로폴리스추출물': 'propolis extract', '녹차추출물': 'camellia sinensis leaf extract', '차나무잎추출물': 'camellia sinensis leaf extract',
  '어성초추출물': 'houttuynia cordata extract', '약모밀추출물': 'houttuynia cordata extract', '쑥추출물': 'mugwort extract',
  '감초추출물': 'glycyrrhiza glabra root extract', '유럽감초뿌리추출물': 'glycyrrhiza glabra root extract', '다이포타슘글리시리제이트': 'dipotassium glycyrrhizate',
  '알로에베라잎추출물': 'aloe barbadensis leaf extract', '알로에베라잎즙': 'aloe barbadensis leaf juice', '캐모마일꽃추출물': 'chamomilla recutita flower extract',
  '갈락토미세스발효여과물': 'galactomyces ferment filtrate', '비피다발효용해물': 'bifida ferment lysate', '사카로마이세스발효여과물': 'saccharomyces ferment filtrate',
  '락토바실러스발효물': 'lactobacillus ferment', '쌀추출물': 'rice extract', '인삼뿌리추출물': 'panax ginseng root extract', '인삼추출물': 'panax ginseng root extract',
  '쇠비름추출물': 'portulaca oleracea extract', '티트리잎오일': 'melaleuca alternifolia leaf oil', '베타-글루칸': 'beta-glucan',
  '아데노신': 'adenosine', '엑토인': 'ectoin', '비사보롤': 'bisabolol', '스쿠알렌': 'squalene', '카페인': 'caffeine', '징크피씨에이': 'zinc pca',
  '페룰릭애씨드': 'ferulic acid', '레스베라트롤': 'resveratrol', '유비퀴논': 'ubiquinone', '글루타치온': 'glutathione',
  '폴리글루타믹애씨드': 'polyglutamic acid', '아세틸글루코사민': 'acetyl glucosamine', '아세틸헥사펩타이드-8': 'acetyl hexapeptide-8',
  '팔미토일트라이펩타이드-1': 'palmitoyl tripeptide-1', '팔미토일테트라펩타이드-7': 'palmitoyl tetrapeptide-7',
  '팔미토일펜타펩타이드-4': 'palmitoyl pentapeptide-4', '에스에이치-올리고펩타이드-1': 'sh-oligopeptide-1',
  // actives
  '나이아신아마이드': 'niacinamide', '레티놀': 'retinol', '레티날': 'retinal', '하이드록시피나코론레티노에이트': 'hydroxypinacolone retinoate',
  '레티닐레티노에이트': 'retinyl retinoate', '레티닐팔미테이트': 'retinyl palmitate', '아다팔렌': 'adapalene', '글라이콜릭애씨드': 'glycolic acid',
  '락틱애씨드': 'lactic acid', '만델릭애씨드': 'mandelic acid', '말릭애씨드': 'malic acid', '타타릭애씨드': 'tartaric acid',
  '살리실릭애씨드': 'salicylic acid', '베타인살리실레이트': 'betaine salicylate', '글루코노락톤': 'gluconolactone', '락토바이오닉애씨드': 'lactobionic acid',
  '아스코빅애씨드': 'ascorbic acid', '소듐아스코빌포스페이트': 'sodium ascorbyl phosphate', '마그네슘아스코빌포스페이트': 'magnesium ascorbyl phosphate',
  '아스코빌글루코사이드': 'ascorbyl glucoside', '아스코빌테트라아이소팔미테이트': 'ascorbyl tetraisopalmitate', '3-o-에틸아스코빅애씨드': '3-o-ethyl ascorbic acid',
  '에틸아스코빌에터': '3-o-ethyl ascorbic acid', '테트라헥실데실아스코베이트': 'tetrahexyldecyl ascorbate', '벤조일퍼옥사이드': 'benzoyl peroxide',
  '코퍼트라이펩타이드-1': 'copper tripeptide-1', '아젤라익애씨드': 'azelaic acid', '포타슘아젤로일다이글리시네이트': 'potassium azeloyl diglycinate',
  '트라넥사믹애씨드': 'tranexamic acid', '알부틴': 'arbutin', '알파-알부틴': 'alpha-arbutin',
  // UV filters
  '징크옥사이드': 'zinc oxide', '티타늄다이옥사이드': 'titanium dioxide', '티타늄디옥사이드': 'titanium dioxide',
  '에틸헥실메톡시신나메이트': 'octinoxate', '호모살레이트': 'homosalate', '에틸헥실살리실레이트': 'ethylhexyl salicylate',
  '부틸메톡시다이벤조일메탄': 'avobenzone', '옥토크릴렌': 'octocrylene', '벤조페논-3': 'oxybenzone',
  '비스-에틸헥실옥시페놀메톡시페닐트라이아진': 'bis-ethylhexyloxyphenol methoxyphenyl triazine', '에틸헥실트라이아존': 'ethylhexyl triazone',
  '다이에틸아미노하이드록시벤조일헥실벤조에이트': 'diethylamino hydroxybenzoyl hexyl benzoate',
  '메틸렌비스-벤조트라이아졸릴테트라메틸부틸페놀': 'methylene bis-benzotriazolyl tetramethylbutylphenol',
  '폴리실리콘-15': 'polysilicone-15', '드로메트리졸트라이실록세인': 'drometrizole trisiloxane', '트리스-바이페닐트라이아진': 'tris-biphenyl triazine',
  '테레프탈릴리덴다이캠퍼설포닉애씨드': 'terephthalylidene dicamphor sulfonic acid',
  // pigments, fragrance
  '산화철': 'iron oxides', '황색산화철': 'iron oxides', '적색산화철': 'iron oxides', '흑색산화철': 'iron oxides',
  '향료': 'fragrance', '리날룰': 'linalool', '리모넨': 'limonene', '시트로넬올': 'citronellol', '제라니올': 'geraniol', '시트랄': 'citral',
  '유제놀': 'eugenol', '쿠마린': 'coumarin', '헥실신나말': 'hexyl cinnamal',
  // more emulsifiers, film formers and texture agents (e.g. Japanese sunscreens)
  '덱스트린팔미테이트': 'dextrin palmitate', '자일리톨': 'xylitol', '글리세릴베헤네이트': 'glyceryl behenate', '스테아로일글루타믹애씨드': 'stearoyl glutamic acid', '소르비탄다이스테아레이트': 'sorbitan distearate', '폴리실리콘-9': 'polysilicone-9', '피이지-12': 'peg-12', '비에이치티': 'bht', '트라이에틸헥사노인': 'triethylhexanoin', '다이아이소프로필세바케이트': 'diisopropyl sebacate', '아이소스테아릭애씨드': 'isostearic acid', '알루미늄하이드록사이드': 'aluminum hydroxide', '하이드로젠다이메티콘': 'hydrogen dimethicone', '트라이에톡시카프릴릴실레인': 'triethoxycaprylylsilane', '소르비탄세스퀴아이소스테아레이트': 'sorbitan sesquiisostearate', '소듐스테아로일글루타메이트': 'sodium stearoyl glutamate',
};

const JA: Record<string, string> = {
  // hair care
  'ベヘントリモニウムクロリド': 'behentrimonium chloride', 'ベヘントリモニウムメトサルフェート': 'behentrimonium methosulfate', 'セトリモニウムクロリド': 'cetrimonium chloride',
  'ステアルトリモニウムクロリド': 'steartrimonium chloride', 'グアーヒドロキシプロピルトリモニウムクロリド': 'guar hydroxypropyltrimonium chloride',
  'ポリクオタニウム-10': 'polyquaternium-10', 'ポリクオタニウム-7': 'polyquaternium-7', 'アモジメチコン': 'amodimethicone', 'ジンクピリチオン': 'zinc pyrithione',
  'ピロクトンオラミン': 'piroctone olamine', 'ラウレス硫酸アンモニウム': 'ammonium laureth sulfate', 'ラウリル硫酸アンモニウム': 'ammonium lauryl sulfate',
  'コカミドMEA': 'cocamide mea', 'ステアラミドプロピルジメチルアミン': 'stearamidopropyl dimethylamine', '加水分解ケラチン': 'hydrolyzed keratin',
  '加水分解シルク': 'hydrolyzed silk', '加水分解コムギタンパク': 'hydrolyzed wheat protein', 'ジステアリン酸グリコール': 'glycol distearate',
  'メントール': 'menthol', 'イソプロパノール': 'isopropyl alcohol', 'ビオチン': 'biotin',
  // solvents / humectants
  '水': 'water', '精製水': 'water', 'グリセリン': 'glycerin', '濃グリセリン': 'glycerin', 'bg': 'butylene glycol', '1,3-ブチレングリコール': 'butylene glycol',
  'dpg': 'dipropylene glycol', 'pg': 'propylene glycol', 'プロパンジオール': 'propanediol', 'ペンチレングリコール': 'pentylene glycol',
  '1,2-ヘキサンジオール': '1,2-hexanediol', 'メチルプロパンジオール': 'methylpropanediol', 'カプリリルグリコール': 'caprylyl glycol',
  'エチルヘキシルグリセリン': 'ethylhexylglycerin', 'ヘキシレングリコール': 'hexylene glycol', 'ジグリセリン': 'diglycerin', 'ソルビトール': 'sorbitol',
  'ベタイン': 'betaine', 'トレハロース': 'trehalose', 'パンテノール': 'panthenol', 'アラントイン': 'allantoin', '尿素': 'urea', 'pca-na': 'sodium pca',
  'エタノール': 'alcohol', '変性アルコール': 'alcohol denat', 'エトキシジグリコール': 'ethoxydiglycol', 'ジメチルイソソルビド': 'dimethyl isosorbide',
  'イソペンチルジオール': 'isopentyldiol', 'エリスリトール': 'erythritol',
  // hyaluronic acid family / film formers / thickeners
  'ヒアルロン酸na': 'sodium hyaluronate', 'ヒアルロン酸ナトリウム': 'sodium hyaluronate', '加水分解ヒアルロン酸': 'hydrolyzed hyaluronic acid',
  'アセチルヒアルロン酸na': 'sodium acetylated hyaluronate', 'ヒアルロン酸ヒドロキシプロピルトリモニウム': 'hydroxypropyltrimonium hyaluronate',
  'ヒアルロン酸クロスポリマーna': 'sodium hyaluronate crosspolymer', 'カルボマー': 'carbomer', 'カルボキシビニルポリマー': 'carbomer',
  'キサンタンガム': 'xanthan gum', 'スクレロチウムガム': 'sclerotium gum', 'セルロースガム': 'cellulose gum', 'ヒドロキシエチルセルロース': 'hydroxyethylcellulose',
  'ポリアクリル酸na': 'sodium polyacrylate', 'ポリアクリレート-13': 'polyacrylate-13',
  '(アクリレーツ/アクリル酸アルキル(c10-30))クロスポリマー': 'acrylates/c10-30 alkyl acrylate crosspolymer',
  '(アクリロイルジメチルタウリンアンモニウム/vp)コポリマー': 'ammonium acryloyldimethyltaurate/vp copolymer',
  '(アクリル酸ヒドロキシエチル/アクリロイルジメチルタウリンna)コポリマー': 'hydroxyethyl acrylate/sodium acryloyldimethyl taurate copolymer',
  'ポリビニルアルコール': 'polyvinyl alcohol', '(vp/va)コポリマー': 'vp/va copolymer', '寒天': 'agar', 'プルラン': 'pullulan',
  'シリカ': 'silica', '無水ケイ酸': 'silica', 'タルク': 'talc', 'マイカ': 'mica', '合成金雲母': 'mica', 'カオリン': 'kaolin', 'ベントナイト': 'bentonite',
  'ナイロン-12': 'nylon-12', '窒化ホウ素': 'boron nitride', 'ステアリン酸亜鉛': 'zinc stearate', 'ポリメチルシルセスキオキサン': 'polymethylsilsesquioxane',
  // pH / chelators / preservatives
  'アルギニン': 'arginine', 'トロメタミン': 'tromethamine', '水酸化na': 'sodium hydroxide', '水酸化k': 'potassium hydroxide', 'トリエタノールアミン': 'triethanolamine',
  'クエン酸': 'citric acid', 'クエン酸na': 'sodium citrate', 'edta-2na': 'disodium edta', 'edta-4na': 'tetrasodium edta', 'フィチン酸na': 'sodium phytate',
  'エデト酸塩': 'disodium edta', 'フェノキシエタノール': 'phenoxyethanol', 'クロルフェネシン': 'chlorphenesin', '安息香酸na': 'sodium benzoate',
  'ソルビン酸k': 'potassium sorbate', 'ベンジルアルコール': 'benzyl alcohol', 'メチルパラベン': 'methylparaben', 'プロピルパラベン': 'propylparaben',
  'エチルパラベン': 'ethylparaben', 'パラベン': 'methylparaben', '塩化na': 'sodium chloride', '硫酸mg': 'magnesium sulfate', 'デヒドロ酢酸na': 'sodium dehydroacetate',
  // silicones
  'ジメチコン': 'dimethicone', 'メチルポリシロキサン': 'dimethicone', 'シクロペンタシロキサン': 'cyclopentasiloxane', 'シクロヘキサシロキサン': 'cyclohexasiloxane',
  'ジメチコノール': 'dimethiconol', 'フェニルトリメチコン': 'phenyl trimethicone', 'トリシロキサン': 'trisiloxane', 'ジメチコンクロスポリマー': 'dimethicone crosspolymer',
  '(ジメチコン/ビニルジメチコン)クロスポリマー': 'dimethicone/vinyl dimethicone crosspolymer', 'peg-10ジメチコン': 'peg-10 dimethicone',
  'セチルpeg/ppg-10/1ジメチコン': 'cetyl peg/ppg-10/1 dimethicone', 'カプリリルメチコン': 'caprylyl methicone', 'ポリシリコーン-11': 'polysilicone-11',
  'トリメチルシロキシケイ酸': 'trimethylsiloxysilicate', 'メチルトリメチコン': 'methyl trimethicone',
  'ラウリルpeg-9ポリジメチルシロキシエチルジメチコン': 'lauryl peg-9 polydimethylsiloxyethyl dimethicone',
  '(ビニルジメチコン/メチコンシルセスキオキサン)クロスポリマー': 'vinyl dimethicone/methicone silsesquioxane crosspolymer',
  // emollients / oils
  'トリ(カプリル酸/カプリン酸)グリセリル': 'caprylic/capric triglyceride', 'スクワラン': 'squalane', 'ミネラルオイル': 'mineral oil', '流動パラフィン': 'mineral oil',
  'ワセリン': 'petrolatum', 'パラフィン': 'paraffin', 'セテアリルアルコール': 'cetearyl alcohol', 'セタノール': 'cetyl alcohol', 'ステアリルアルコール': 'stearyl alcohol',
  'ベヘニルアルコール': 'behenyl alcohol', 'アラキルアルコール': 'arachidyl alcohol', 'ステアリン酸グリセリル': 'glyceryl stearate',
  'ステアリン酸グリセリル(se)': 'glyceryl stearate se', 'ステアリン酸peg-100': 'peg-100 stearate', 'エチルヘキサン酸セチル': 'cetyl ethylhexanoate',
  'ミリスチン酸イソプロピル': 'isopropyl myristate', 'パルミチン酸イソプロピル': 'isopropyl palmitate', 'イソノナン酸イソノニル': 'isononyl isononanoate',
  'パルミチン酸エチルヘキシル': 'ethylhexyl palmitate', '安息香酸アルキル(c12-15)': 'c12-15 alkyl benzoate', '炭酸ジカプリリル': 'dicaprylyl carbonate',
  'アジピン酸ジイソプロピル': 'diisopropyl adipate', 'イソドデカン': 'isododecane', 'イソヘキサデカン': 'isohexadecane', '水添ポリイソブテン': 'hydrogenated polyisobutene',
  'ミツロウ': 'beeswax', 'キャンデリラロウ': 'candelilla cera', 'カルナウバロウ': 'copernicia cerifera cera', 'シア脂': 'shea butter',
  'ホホバ種子油': 'simmondsia chinensis seed oil', 'ホホバ油': 'simmondsia chinensis seed oil', 'ヒマワリ種子油': 'helianthus annuus seed oil',
  'アーモンド油': 'prunus amygdalus dulcis oil', 'アルガニアスピノサ核油': 'argania spinosa kernel oil', 'オリーブ果実油': 'olea europaea fruit oil',
  'カニナバラ果実油': 'rosa canina fruit oil', 'マカデミア種子油': 'macadamia ternifolia seed oil', 'アボカド油': 'persea gratissima oil', 'ヤシ油': 'cocos nucifera oil',
  'ヒマシ油': 'ricinus communis seed oil', '水添レシチン': 'hydrogenated lecithin', 'レシチン': 'lecithin', 'コレステロール': 'cholesterol',
  'セラミドnp': 'ceramide np', 'セラミドap': 'ceramide ap', 'セラミドeop': 'ceramide eop', 'セラミドns': 'ceramide ns',
  'セラミド3': 'ceramide np', 'セラミド6ii': 'ceramide ap', 'セラミド1': 'ceramide eop', 'セラミド2': 'ceramide ns',
  'フィトスフィンゴシン': 'phytosphingosine', 'トコフェロール': 'tocopherol', '酢酸トコフェロール': 'tocopheryl acetate', 'ステアリン酸': 'stearic acid',
  'パルミチン酸': 'palmitic acid', 'ミリスチン酸': 'myristic acid', 'ラウリン酸': 'lauric acid', 'オクチルドデカノール': 'octyldodecanol',
  'peg-40水添ヒマシ油': 'peg-40 hydrogenated castor oil', 'peg-60水添ヒマシ油': 'peg-60 hydrogenated castor oil',
  // emulsifiers / surfactants
  'ポリソルベート20': 'polysorbate 20', 'ポリソルベート60': 'polysorbate 60', 'ポリソルベート80': 'polysorbate 80', 'ステアリン酸ソルビタン': 'sorbitan stearate',
  'オリーブ油脂肪酸ソルビタン': 'sorbitan olivate', 'オリーブ油脂肪酸セテアリル': 'cetearyl olivate', 'セテアリルグルコシド': 'cetearyl glucoside',
  'セテアレス-20': 'ceteareth-20', 'アラキルグルコシド': 'arachidyl glucoside', 'セチルリン酸k': 'potassium cetyl phosphate',
  'ラウレス硫酸na': 'sodium laureth sulfate', 'ラウリル硫酸na': 'sodium lauryl sulfate', 'コカミドプロピルベタイン': 'cocamidopropyl betaine',
  'ココイルイセチオン酸na': 'sodium cocoyl isethionate', 'デシルグルコシド': 'decyl glucoside', 'ココグルコシド': 'coco-glucoside', 'ラウリルグルコシド': 'lauryl glucoside',
  'ラウロイルサルコシンna': 'sodium lauroyl sarcosinate', 'ココイルグリシンna': 'sodium cocoyl glycinate', 'ココイルグリシンk': 'potassium cocoyl glycinate',
  'ココイルメチルタウリンna': 'sodium methyl cocoyl taurate', 'トリイソステアリン酸peg-20グリセリル': 'peg-20 glyceryl triisostearate',
  // botanicals & favorites
  'ツボクサエキス': 'centella asiatica extract', 'ツボクサ葉エキス': 'centella asiatica leaf extract', 'マデカッソシド': 'madecassoside',
  'アシアチコシド': 'asiaticoside', 'マデカシン酸': 'madecassic acid', 'アシアチン酸': 'asiatic acid', 'カタツムリ分泌物濾過物': 'snail secretion filtrate',
  'カタツムリ分泌物': 'snail secretion filtrate', 'プロポリスエキス': 'propolis extract', 'チャ葉エキス': 'camellia sinensis leaf extract',
  'ドクダミエキス': 'houttuynia cordata extract', 'ヨモギエキス': 'mugwort extract', 'グリチルリチン酸2k': 'dipotassium glycyrrhizate',
  'グリチルリチン酸ジカリウム': 'dipotassium glycyrrhizate', 'カンゾウ根エキス': 'glycyrrhiza glabra root extract',
  'アロエベラ葉エキス': 'aloe barbadensis leaf extract', 'アロエベラ葉汁': 'aloe barbadensis leaf juice', 'カミツレ花エキス': 'chamomilla recutita flower extract',
  'ガラクトミセス培養液': 'galactomyces ferment filtrate', 'ビフィズス菌培養溶解質': 'bifida ferment lysate', 'サッカロミセス培養物': 'saccharomyces ferment filtrate',
  '乳酸桿菌発酵液': 'lactobacillus ferment', 'コメエキス': 'rice extract', 'オタネニンジン根エキス': 'panax ginseng root extract',
  'スベリヒユエキス': 'portulaca oleracea extract', 'ティーツリー葉油': 'melaleuca alternifolia leaf oil', 'ベータグルカン': 'beta-glucan',
  'アデノシン': 'adenosine', 'エクトイン': 'ectoin', 'ビサボロール': 'bisabolol', 'スクワレン': 'squalene', 'カフェイン': 'caffeine', 'pca亜鉛': 'zinc pca',
  'フェルラ酸': 'ferulic acid', 'レスベラトロール': 'resveratrol', 'ユビキノン': 'ubiquinone', 'グルタチオン': 'glutathione', 'ポリグルタミン酸': 'polyglutamic acid',
  'アセチルグルコサミン': 'acetyl glucosamine', 'アセチルヘキサペプチド-8': 'acetyl hexapeptide-8', 'パルミトイルトリペプチド-1': 'palmitoyl tripeptide-1',
  'パルミトイルテトラペプチド-7': 'palmitoyl tetrapeptide-7', 'パルミトイルペンタペプチド-4': 'palmitoyl pentapeptide-4', 'sh-オリゴペプチド-1': 'sh-oligopeptide-1',
  // actives (cosmetic and quasi-drug names)
  'ナイアシンアミド': 'niacinamide', 'ニコチン酸アミド': 'niacinamide', 'レチノール': 'retinol', 'レチナール': 'retinal',
  'ヒドロキシピナコロンレチノアート': 'hydroxypinacolone retinoate', 'パルミチン酸レチノール': 'retinyl palmitate', 'アダパレン': 'adapalene',
  'グリコール酸': 'glycolic acid', '乳酸': 'lactic acid', 'マンデル酸': 'mandelic acid', 'リンゴ酸': 'malic acid', '酒石酸': 'tartaric acid',
  'サリチル酸': 'salicylic acid', 'ベタインサリチル酸': 'betaine salicylate', 'グルコノラクトン': 'gluconolactone', 'ラクトビオン酸': 'lactobionic acid',
  'アスコルビン酸': 'ascorbic acid', 'l-アスコルビン酸': 'ascorbic acid', 'リン酸アスコルビルna': 'sodium ascorbyl phosphate',
  'リン酸アスコルビルmg': 'magnesium ascorbyl phosphate', 'アスコルビルグルコシド': 'ascorbyl glucoside', 'l-アスコルビン酸2-グルコシド': 'ascorbyl glucoside',
  'テトラヘキシルデカン酸アスコルビル': 'tetrahexyldecyl ascorbate', '3-o-エチルアスコルビン酸': '3-o-ethyl ascorbic acid',
  '過酸化ベンゾイル': 'benzoyl peroxide', '銅トリペプチド-1': 'copper tripeptide-1', 'アゼライン酸': 'azelaic acid',
  'アゼロイルジグリシンk': 'potassium azeloyl diglycinate', 'トラネキサム酸': 'tranexamic acid', 'アルブチン': 'arbutin', 'α-アルブチン': 'alpha-arbutin',
  // UV filters
  '酸化亜鉛': 'zinc oxide', '酸化チタン': 'titanium dioxide', 'メトキシケイヒ酸エチルヘキシル': 'octinoxate', 'ホモサレート': 'homosalate',
  'サリチル酸エチルヘキシル': 'ethylhexyl salicylate', 't-ブチルメトキシジベンゾイルメタン': 'avobenzone', 'オクトクリレン': 'octocrylene',
  'オキシベンゾン': 'oxybenzone', 'オキシベンゾン-3': 'oxybenzone', 'ビスエチルヘキシルオキシフェノールメトキシフェニルトリアジン': 'bis-ethylhexyloxyphenol methoxyphenyl triazine',
  'エチルヘキシルトリアゾン': 'ethylhexyl triazone', 'ジエチルアミノヒドロキシベンゾイル安息香酸ヘキシル': 'diethylamino hydroxybenzoyl hexyl benzoate',
  'メチレンビスベンゾトリアゾリルテトラメチルブチルフェノール': 'methylene bis-benzotriazolyl tetramethylbutylphenol', 'ポリシリコーン-15': 'polysilicone-15',
  'ドロメトリゾールトリシロキサン': 'drometrizole trisiloxane', 'トリスビフェニルトリアジン': 'tris-biphenyl triazine',
  'テレフタリリデンジカンフルスルホン酸': 'terephthalylidene dicamphor sulfonic acid',
  // pigments, fragrance
  '酸化鉄': 'iron oxides', '香料': 'fragrance', 'リナロール': 'linalool', 'リモネン': 'limonene', 'シトロネロール': 'citronellol', 'ゲラニオール': 'geraniol',
  'シトラール': 'citral', 'オイゲノール': 'eugenol', 'クマリン': 'coumarin', 'ヘキシルシンナマル': 'hexyl cinnamal',
  // more emulsifiers, film formers and texture agents (e.g. Japanese sunscreens)
  'パルミチン酸デキストリン': 'dextrin palmitate', 'キシリトール': 'xylitol', 'ベヘン酸グリセリル': 'glyceryl behenate', 'ステアロイルグルタミン酸': 'stearoyl glutamic acid', 'ジステアリン酸ソルビタン': 'sorbitan distearate', 'ポリシリコーン-9': 'polysilicone-9', 'peg-12': 'peg-12', 'bht': 'bht', 'トリエチルヘキサノイン': 'triethylhexanoin', 'セバシン酸ジイソプロピル': 'diisopropyl sebacate', 'イソステアリン酸': 'isostearic acid', '水酸化al': 'aluminum hydroxide', 'ハイドロゲンジメチコン': 'hydrogen dimethicone', 'トリエトキシカプリリルシラン': 'triethoxycaprylylsilane', 'セスキイソステアリン酸ソルビタン': 'sorbitan sesquiisostearate', 'ステアロイルグルタミン酸na': 'sodium stearoyl glutamate', 'dtpa-5na': 'pentasodium pentetate',
  // added from real-label testing (Kao, Shiseido, Rohto, Kosé lists)
  'イソノナン酸イソトリデシル': 'isotridecyl isononanoate',
  'ジカプリン酸ネオペンチルグリコール': 'neopentyl glycol dicaprate',
  'ジエチルヘキサン酸ネオペンチルグリコール': 'neopentyl glycol diethylhexanoate',
  'ステアロイルメチルタウリンna': 'sodium methyl stearoyl taurate',
  'トリポリヒドロキシステアリン酸ジペンタエリスリチル': 'dipentaerythrityl tri-polyhydroxystearate',
  'ジイソステアリン酸ポリグリセリル-2': 'polyglyceryl-2 diisostearate',
  '(アクリル酸na/アクリロイルジメチルタウリンna)コポリマー': 'sodium acrylate/sodium acryloyldimethyl taurate copolymer',
  'ポリヒドロキシステアリン酸': 'polyhydroxystearic acid',
  'フェニルベンズイミダゾールスルホン酸': 'phenylbenzimidazole sulfonic acid',
  'peg-9ポリジメチルシロキシエチルジメチコン': 'peg-9 polydimethylsiloxyethyl dimethicone',
  'ジステアルジモニウムヘクトライト': 'disteardimonium hectorite',
  'イソステアリン酸ポリグリセリル-2': 'polyglyceryl-2 isostearate',
  'トリイソステアリン酸ポリグリセリル-2': 'polyglyceryl-2 triisostearate',
  'ステアリン酸peg-5グリセリル': 'peg-5 glyceryl stearate',
  'イソステアリン酸ソルビタン': 'sorbitan isostearate',
  'セスキオレイン酸ソルビタン': 'sorbitan sesquioleate',
  'ジプロピレングリコール': 'dipropylene glycol',
  '加水分解コラーゲン': 'hydrolyzed collagen',
  '含水シリカ': 'hydrated silica',
  'ステアリン酸al': 'aluminum stearate',
  'エチドロン酸': 'etidronic acid',
  'エデト酸2na': 'disodium edta',
  'アクリレーツコポリマー': 'acrylates copolymer',
  'ブチルパラベン': 'butylparaben',
};

const CJK_RE = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u;
export const hasCjk = (s: string) => CJK_RE.test(s);

/** Normalization for CJK lookups: width, case, spacing and Korean spelling variants. */
export function cjkKey(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[・·]/g, '')
    .replace(/칠/g, '틸') // 에칠헥실 → 에틸헥실 (older regulatory spelling)
    .replace(/(^|[^이])디(?=[메에])/g, '$1다이') // 디메치콘 → 다이메치콘
    .replace(/ⅱ/g, 'ii')
    // OCR reads katakana as look-alike kanji next to other katakana (エ→工, ー→一, カ→力 …)
    .replace(/[工一力口卜二夕八才千]/g, (c, i: number, str: string) =>
      KATAKANA.test(str[i - 1] ?? '') || KATAKANA.test(str[i + 1] ?? '') ? LOOKALIKE[c] : c,
    )
    .replace(/ー(?=\d)/g, '-'); // "ポリシリコーンー9" → "ポリシリコーン-9"
}

const KATAKANA = /[ァ-ヶー]/;
const LOOKALIKE: Record<string, string> = { 工: 'エ', 一: 'ー', 力: 'カ', 口: 'ロ', 卜: 'ト', 二: 'ニ', 夕: 'タ', 八: 'ハ', 才: 'オ', 千: 'チ' };

export const CJK_INCI: Record<string, string> = Object.fromEntries(
  [...Object.entries(KO), ...Object.entries(JA)].map(([k, v]) => [cjkKey(k), v]),
);
export const CJK_KEYS = Object.keys(CJK_INCI);
