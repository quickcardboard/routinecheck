import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildProduct, parseIngredientList } from '../parser';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('Korean labels → English INCI', () => {
  it('translates a clean Korean list', () => {
    expect(parseIngredientList('[전성분] 정제수, 글리세린, 나이아신아마이드, 병풀추출물, 다이메티콘')).toEqual([
      'water', 'glycerin', 'niacinamide', 'centella asiatica extract', 'dimethicone',
    ]);
  });

  it('handles real OCR output with typos and stops at the caution text', () => {
    // Tesseract misread 헥산→핵산, 소듐→소등, 포타슘→포타슴 and wrapped 병풀추출|물
    const list = parseIngredientList(fixture('ocr-ko-toner.txt'), { fuzzy: true });
    expect(list).toEqual([
      'water', 'butylene glycol', 'glycerin', 'niacinamide', '1,2-hexanediol', 'centella asiatica extract', 'panthenol',
      'sodium hyaluronate', 'allantoin', 'madecassoside', 'betaine', 'carbomer', 'arginine', 'ethylhexylglycerin',
      'dipotassium glycyrrhizate', 'disodium edta',
    ]);
  });

  it('understands older spellings (에칠헥실, 디메치콘) and classifies a sunscreen', () => {
    const p = buildProduct({ brand: 'x', name: 'y', ingredients: '전성분: 정제수, 사이클로펜타실록세인, 에칠헥실메톡시신나메이트, 징크옥사이드, 디메치콘, 향료' });
    expect(p.rawIngredients).toEqual(['water', 'cyclopentasiloxane', 'octinoxate', 'zinc oxide', 'dimethicone', 'fragrance']);
    expect(p.category).toBe('sunscreen');
    expect(p.baseType).toBe('silicone');
    expect(p.activeGroups).toContain('mineral_uv_filter');
  });

  it('detects Korean actives', () => {
    const p = buildProduct({ brand: 'x', name: 'y', category: 'serum_water', ingredients: '정제수, 레티놀, 글라이콜릭애씨드, 아스코빅애씨드' });
    expect(p.activeGroups.sort()).toEqual(['aha', 'retinoid', 'vitamin_c_laa']);
  });

  it('splits Korean names when OCR dropped the comma', () => {
    expect(parseIngredientList('정제수글리세린부틸렌글라이콜, 판테놀', { fuzzy: true })).toEqual(['water', 'glycerin', 'butylene glycol', 'panthenol']);
  });
});

describe('Japanese labels → English INCI', () => {
  it('translates a clean JCIA list with 、 separators and abbreviations', () => {
    expect(parseIngredientList('【全成分】水、BG、グリセリン、ヒアルロン酸Na、EDTA-2Na、トリ(カプリル酸/カプリン酸)グリセリル')).toEqual([
      'water', 'butylene glycol', 'glycerin', 'sodium hyaluronate', 'disodium edta', 'caprylic/capric triglyceride',
    ]);
  });

  it('handles full-width characters', () => {
    expect(parseIngredientList('全成分：水，ＢＧ，ジメチコン')).toEqual(['water', 'butylene glycol', 'dimethicone']);
  });

  it('handles real OCR of a silicone sunscreen', () => {
    const list = parseIngredientList(fixture('ocr-ja-spf.txt'), { fuzzy: true });
    for (const i of ['cyclopentasiloxane', 'water', 'dimethicone', 'octinoxate', 'zinc oxide', 'caprylic/capric triglyceride', 'silica', 'phenoxyethanol']) {
      expect(list).toContain(i);
    }
    expect(list.some((x) => /内容量|59g/.test(x))).toBe(false);
  });

  it('handles sparse-mode OCR that puts spaces between characters', () => {
    const list = parseIngredientList(fixture('ocr-ja-essence-sparse.txt'), { fuzzy: true });
    expect(list.slice(0, 4)).toEqual(['water', 'butylene glycol', 'glycerin', 'niacinamide']);
  });

  it('reads quasi-drug labels (有効成分 + その他の成分)', () => {
    expect(parseIngredientList(fixture('ocr-ja-quasi.txt'), { fuzzy: true })).toEqual([
      'tranexamic acid', 'dipotassium glycyrrhizate', 'water', 'glycerin', 'butylene glycol', 'sodium hyaluronate', 'disodium edta', 'phenoxyethanol',
    ]);
  });
});

describe('Japanese sunscreen label with a plain "成分:" header', () => {
  it('reads every ingredient after the warnings, up to the maker’s name', () => {
    const list = parseIngredientList(fixture('ja-sunscreen-label.txt'), { fuzzy: true });
    expect(list).toHaveLength(33);
    expect(list.slice(0, 4)).toEqual(['water', 'octinoxate', 'alcohol', 'silica']);
    expect(list).toContain('bis-ethylhexyloxyphenol methoxyphenyl triazine');
    expect(list).toContain('sorbitan distearate');
    expect(list).toContain('polysilicone-9');
    expect(list.at(-1)).toBe('fragrance'); // "香料" + "山田株式会社" on the next line
  });
});
