/**
 * On-device OCR (Tesseract.js, WebAssembly). No AI, no server: the engine and
 * the English/Korean/Japanese models are served from our own /ocr folder (see
 * scripts/copy-ocr-assets.mjs) and the worker is kept warm between frames.
 */
import type { Worker } from 'tesseract.js';
import { mergeIngredientLists, scoreIngredientList } from '../engine/parser';
import { paddleRead } from './paddle';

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
  binarize = false,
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
  if (binarize) adaptiveThreshold(d, canvas.width, canvas.height);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Black/white by comparing each pixel with its neighbourhood average. Handles
 * glare, gradients and colored packaging (e.g. dark text on a shiny blue tube)
 * far better than one global contrast stretch.
 */
function adaptiveThreshold(d: Uint8ClampedArray, w: number, h: number) {
  const r = Math.max(8, Math.round(w / 40));
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += d[(y * w + x) * 4];
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + row;
    }
  }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const sum = integral[y1 * (w + 1) + x1] - integral[y0 * (w + 1) + x1] - integral[y1 * (w + 1) + x0] + integral[y0 * (w + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      const i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = d[i] < mean - 10 ? 0 : 255;
    }
  }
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

/**
 * A still photo for thorough reading. Uses the camera's full-resolution photo
 * mode where the browser supports it (much sharper than a video frame).
 */
export async function capturePhoto(video: HTMLVideoElement, track?: MediaStreamTrack): Promise<ImageBitmap> {
  const IC = (window as unknown as { ImageCapture?: new (t: MediaStreamTrack) => { takePhoto(): Promise<Blob> } }).ImageCapture;
  if (IC && track) {
    try {
      const blob = await Promise.race([
        new IC(track).takePhoto(),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500)),
      ]);
      return await createImageBitmap(blob);
    } catch {
      /* fall back to the video frames */
    }
  }
  // No photo mode (e.g. iPhone Safari): keep the sharpest of a few video frames.
  let best: ImageBitmap | null = null;
  let bestScore = -1;
  for (let i = 0; i < 5; i++) {
    if (i) await new Promise((r) => setTimeout(r, 110));
    const frame = await createImageBitmap(video);
    const score = sharpness(frame, frame.width, frame.height);
    if (score > bestScore) {
      best?.close();
      best = frame;
      bestScore = score;
    } else frame.close();
  }
  return best!;
}

/**
 * How sharp an image is (variance of the Laplacian on a small grayscale copy of
 * the centre). Higher = crisper text; a blurry or moving frame scores low.
 */
export function sharpness(source: CanvasImageSource, srcW: number, srcH: number): number {
  const w = 320;
  const h = Math.max(1, Math.round((w * srcH * 0.6) / (srcW * 0.8)));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, srcW * 0.1, srcH * 0.2, srcW * 0.8, srcH * 0.6, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  let sum = 0;
  let sq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
      sum += lap;
      sq += lap * lap;
      n++;
    }
  }
  return n ? sq / n - (sum / n) ** 2 : 0;
}

export interface PhotoResult {
  list: string[];
  lang: OcrLang;
}

/**
 * Read one still photo thoroughly: several clean-up variants × two layout
 * modes, merged. Stops early once the list is solid, and always within the
 * time budget, so the user is never left waiting.
 */
export async function analyzePhoto(
  source: CanvasImageSource & { width: number; height: number },
  opts: {
    langs: OcrLang[];
    crop?: { x: number; y: number; w: number; h: number };
    budgetMs?: number;
    parse: (text: string, lang: OcrLang) => string[];
    onProgress?: (list: string[], step: number, steps: number) => void;
    isCancelled?: () => boolean;
  },
): Promise<PhotoResult> {
  const start = Date.now();
  const budget = opts.budgetMs ?? 25000;
  const passes: { binarize: boolean; mode: OcrMode; width: number }[] = [
    { binarize: true, mode: 'sparse', width: 2200 },
    { binarize: false, mode: 'block', width: 2000 },
    { binarize: true, mode: 'block', width: 2200 },
    { binarize: false, mode: 'sparse', width: 2000 },
  ];
  // PaddleOCR first: reads English and Japanese in one pass and handles glossy,
  // curved packaging well. Tesseract passes follow only if it falls short
  // (and for Korean, which this PaddleOCR model doesn't read).
  const usePaddle = opts.langs.some((l) => l !== 'kor');
  const steps = passes.length * opts.langs.length + (usePaddle ? 1 : 0);
  let best: PhotoResult = { list: [], lang: opts.langs[0] };
  let step = 0;
  if (usePaddle) {
    try {
      const text = await paddleRead(source, opts.crop, opts.isCancelled);
      const lang: OcrLang = /[\u3040-\u30ff]/.test(text) ? 'jpn' : 'eng';
      best = { list: opts.parse(text, lang), lang };
      step++;
      opts.onProgress?.(best.list, step, steps);
      // A long, clean read is final; a short one may have missed small print, so
      // Tesseract passes run too and their finds are merged in.
      if (scoreIngredientList(best.list).known >= 10 || opts.isCancelled?.()) return best;
    } catch {
      /* engine couldn't load (old browser, offline): Tesseract only */
    }
  }
  for (const lang of opts.langs) {
    let merged: string[] = lang === best.lang ? best.list : [];
    let quiet = 0;
    for (const [n, p] of passes.entries()) {
      if (opts.isCancelled?.() || Date.now() - start > budget) return best;
      const canvas = preprocess(source, source.width, source.height, opts.crop, p.width, p.binarize);
      const list = opts.parse(await recognizeCanvas(canvas, p.mode, lang), lang);
      const before = merged.length;
      merged = merged.length ? mergeIngredientLists(merged, list) : list;
      quiet = merged.length > before ? 0 : quiet + 1;
      step++;
      if (scoreIngredientList(merged).known > scoreIngredientList(best.list).known) best = { list: merged, lang };
      opts.onProgress?.(best.list, step, steps);
      const { known, good } = scoreIngredientList(merged);
      if (good && quiet >= 1 && n >= 1) return best; // solid and nothing new
      if (n === 1 && known < 2 && opts.langs.length > 1) break; // wrong language: try the next one
    }
    if (scoreIngredientList(best.list).good) return best;
  }
  return best;
}
