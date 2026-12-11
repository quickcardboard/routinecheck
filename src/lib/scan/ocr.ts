/**
 * On-device OCR (Tesseract.js, WebAssembly). No AI, no server: the engine and
 * the English/Korean/Japanese models are served from our own /ocr folder (see
 * scripts/copy-ocr-assets.mjs) and the worker is kept warm between frames.
 */
import type { Worker } from 'tesseract.js';

export type OcrLang = 'eng' | 'kor' | 'jpn';
export const OCR_LANG_LABEL: Record<OcrLang, string> = { eng: 'EN', kor: '한국어', jpn: '日本語' };
/** Korean/Japanese labels mix in Latin (EDTA, PEG-10, BG), so load English too. */
const MODELS: Record<OcrLang, string[]> = { eng: ['eng'], kor: ['kor', 'eng'], jpn: ['jpn', 'eng'] };

let workerPromise: Promise<Worker> | null = null;
let currentLang: OcrLang = 'eng';
let currentMode: OcrMode = 'block';

const assetBase = () => new URL('ocr/', document.baseURI).href;

export function getOcrWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, PSM } = await import('tesseract.js');
      const base = assetBase();
      const worker = await createWorker(MODELS[currentLang].join('+'), 1, {
        workerPath: `${base}worker.min.js`,
        corePath: base,
        langPath: base.replace(/\/$/, ''),
      });
      await worker.setParameters({
        tessedit_pageseg_mode: currentMode === 'block' ? PSM.SINGLE_BLOCK : PSM.SPARSE_TEXT,
        preserve_interword_spaces: '1',
      });
      return worker;
    })().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

/** Start downloading/initializing the engine before the user needs it. */
export const prewarmOcr = () => void getOcrWorker().catch(() => {});

async function useLanguage(lang: OcrLang) {
  const worker = await getOcrWorker();
  if (lang !== currentLang) {
    await worker.reinitialize(MODELS[lang].join('+'), 1);
    currentLang = lang;
    const { PSM } = await import('tesseract.js');
    await worker.setParameters({
      tessedit_pageseg_mode: currentMode === 'block' ? PSM.SINGLE_BLOCK : PSM.SPARSE_TEXT,
      preserve_interword_spaces: '1',
    });
  }
  return worker;
}

/**
 * Barcode prefix → likely label language (GS1 country prefixes):
 * 880 = South Korea, 45/49 = Japan.
 */
export function languageHintFromBarcode(code: string): OcrLang | null {
  if (/^880/.test(code)) return 'kor';
  if (/^4[59]/.test(code)) return 'jpn';
  return null;
}

/**
 * Grayscale + auto-contrast + resize so small print is ~30px tall for
 * Tesseract. Optionally crops to a centered region (fractions of w/h).
 */
export function preprocess(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  crop = { x: 0, y: 0, w: 1, h: 1 },
  targetWidth = 1600,
): HTMLCanvasElement {
  const sx = Math.round(srcW * crop.x);
  const sy = Math.round(srcH * crop.y);
  const sw = Math.round(srcW * crop.w);
  const sh = Math.round(srcH * crop.h);
  const scale = Math.min(2.5, targetWidth / sw);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // Grayscale + contrast stretch between the 2nd and 98th percentile.
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    d[i] = g;
    hist[g | 0]++;
  }
  const total = d.length / 4;
  let lo = 0;
  let hi = 255;
  for (let acc = 0; lo < 255 && (acc += hist[lo]) < total * 0.02; lo++);
  for (let acc = 0; hi > 0 && (acc += hist[hi]) < total * 0.02; hi--);
  const range = Math.max(1, hi - lo);
  // Light text on a dark package: invert so text is always dark on light.
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i];
  const invert = sum / total < 110;
  for (let i = 0; i < d.length; i += 4) {
    let v = ((d[i] - lo) * 255) / range;
    v = v < 0 ? 0 : v > 255 ? 255 : v;
    if (invert) v = 255 - v;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export type OcrMode = 'block' | 'sparse';

/**
 * 'block' (PSM 6) keeps long comma lists in order; 'sparse' (PSM 11) is better
 * at tabular panels like US Drug Facts ("Avobenzone 3% ...... Sunscreen").
 * The live scanner alternates and merges the two.
 */
let queue: Promise<unknown> = Promise.resolve();
export function recognizeCanvas(canvas: HTMLCanvasElement, mode: OcrMode = 'block', lang: OcrLang = 'eng'): Promise<string> {
  // One worker: serialize jobs so language/mode switches never interleave.
  const job = queue.then(async () => {
    const worker = await useLanguage(lang);
    if (mode !== currentMode) {
      const { PSM } = await import('tesseract.js');
      await worker.setParameters({ tessedit_pageseg_mode: mode === 'block' ? PSM.SINGLE_BLOCK : PSM.SPARSE_TEXT });
      currentMode = mode;
    }
    const { data } = await worker.recognize(canvas);
    return data.text;
  });
  queue = job.catch(() => {});
  return job;
}

/** For uploaded photos (fallback path): read in both modes, return both texts. */
export async function recognizeFile(file: File, lang: OcrLang = 'eng'): Promise<{ block: string; sparse: string }> {
  const bitmap = await createImageBitmap(file);
  const canvas = preprocess(bitmap, bitmap.width, bitmap.height, undefined, 2000);
  const block = await recognizeCanvas(canvas, 'block', lang);
  const sparse = await recognizeCanvas(canvas, 'sparse', lang);
  return { block, sparse };
}
