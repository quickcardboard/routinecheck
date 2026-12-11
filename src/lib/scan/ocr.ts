/**
 * On-device OCR (Tesseract.js, WebAssembly). No AI, no server: the engine and
 * the English/Korean/Japanese models are served from our own /ocr folder (see
 * scripts/copy-ocr-assets.mjs) and the worker is kept warm between frames.
 */
import type { Worker } from 'tesseract.js';
import { mergeIngredientLists, scoreIngredientList } from '../engine/parser';
import { paddleRead, paddleThreads } from './paddle';
import { hasNativeReader, nativeRead } from './native';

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

type Shot = { bitmap: ImageBitmap; score: number; at: number };

/**
 * Watches the live camera and keeps the sharpest recent frames, so a photo can
 * come from the moment *before* the tap (tapping and vibrating shake the phone,
 * and some cameras refocus when asked for a photo).
 */
export class FrameKeeper {
  private shots: Shot[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;
  constructor(private video: HTMLVideoElement, private keepMs = 1500, private everyMs = 180) {}

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), this.everyMs);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.clear();
  }

  clear() {
    this.shots.forEach((s) => s.bitmap.close());
    this.shots = [];
  }

  private async tick() {
    const v = this.video;
    if (this.busy || v.readyState < 2 || !v.videoWidth) return;
    this.busy = true;
    try {
      const now = performance.now();
      this.shots = this.shots.filter((s) => {
        if (now - s.at <= this.keepMs) return true;
        s.bitmap.close();
        return false;
      });
      const score = sharpness(v, v.videoWidth, v.videoHeight);
      // Only grab a full frame if it beats one of the (at most 2) kept frames.
      const worst = this.shots.reduce((m, s) => (s.score < m.score ? s : m), this.shots[0]);
      if (this.shots.length < 2 || score > worst.score) {
        const bitmap = await createImageBitmap(v);
        if (this.shots.length >= 2) {
          worst.bitmap.close();
          this.shots = this.shots.filter((s) => s !== worst);
        }
        this.shots.push({ bitmap, score, at: now });
      }
    } catch {
      /* frame not ready */
    } finally {
      this.busy = false;
    }
  }

  /** Hands over the sharpest recent frame (the caller owns and closes it). */
  takeBest(): Shot | null {
    if (!this.shots.length) return null;
    const best = this.shots.reduce((m, s) => (s.score > m.score ? s : m));
    this.shots = this.shots.filter((s) => s !== best);
    return best;
  }
}

/**
 * A still photo for thorough reading: the sharpest of the frames from just
 * before the tap and a few just after. The camera's full-resolution photo mode
 * is only used when it came out at least as sharp (it can refocus and blur).
 */
export async function capturePhoto(video: HTMLVideoElement, track?: MediaStreamTrack, keeper?: FrameKeeper): Promise<ImageBitmap> {
  const shots: { bitmap: ImageBitmap; score: number }[] = [];
  const before = keeper?.takeBest();
  if (before) shots.push(before);
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 120));
    try {
      const bitmap = await createImageBitmap(video);
      shots.push({ bitmap, score: sharpness(bitmap, bitmap.width, bitmap.height) });
    } catch {
      /* skip */
    }
  }
  shots.sort((a, b) => b.score - a.score);
  shots.slice(1).forEach((s) => s.bitmap.close());
  let best = shots[0];

  const IC = (window as unknown as { ImageCapture?: new (t: MediaStreamTrack) => { takePhoto(): Promise<Blob> } }).ImageCapture;
  if (IC && track && track.readyState === 'live') {
    try {
      const blob = await Promise.race([
        new IC(track).takePhoto(),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500)),
      ]);
      const photo = await createImageBitmap(blob);
      const score = sharpness(photo, photo.width, photo.height);
      if (!best || score >= best.score) {
        best?.bitmap.close();
        best = { bitmap: photo, score };
      } else photo.close();
    } catch {
      /* no photo mode: the video frames will do */
    }
  }
  if (!best) return createImageBitmap(video);
  return best.bitmap;
}

/**
 * How sharp an image is (variance of the Laplacian on a small grayscale copy of
 * the centre). Higher = crisper text; a blurry or moving frame scores low.
 */
export function sharpness(source: CanvasImageSource, srcW: number, srcH: number): number {
  const w = 480;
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

/** Which language a label is in, judged by its script: Hangul → Korean, kana or kanji → Japanese, else English. */
export function scriptLang(text: string): OcrLang {
  const hangul = (text.match(/[\uac00-\ud7a3]/g) ?? []).length;
  const japanese = (text.match(/[\u3040-\u30ff\u4e00-\u9fff]/g) ?? []).length;
  // Korean/Japanese passes print a few letters even on a European label.
  const latin = (text.match(/[a-z]/gi) ?? []).length;
  if (hangul >= 4 && hangul >= japanese && hangul >= latin * 0.1) return 'kor';
  if (japanese >= 4 && japanese >= latin * 0.1) return 'jpn';
  return 'eng';
}

/** Timings of the last analyzePhoto, for benchmarking. */
export const scanStats = { paddleMs: 0, tessMs: 0, tessPasses: 0, paddleList: [] as string[], passLists: [] as { ms: number; list: string[] }[] };

export interface PhotoResult {
  list: string[];
  lang: OcrLang;
  /** Why the main reader was skipped, if it was (shown on the failure screen). */
  note?: string;
  /** Everything the main reader saw on the label (for the product-type hint). */
  text?: string;
}

/**
 * Read one still photo thoroughly: several clean-up variants × two layout
 * modes, merged. Stops early once the list is solid, and always within the
 * time budget, so the user is never left waiting.
 */
type AnalyzeOptions = {
  langs: OcrLang[];
  crop?: { x: number; y: number; w: number; h: number };
  budgetMs?: number;
  parse: (text: string, lang: OcrLang) => string[];
  onProgress?: (list: string[], step: number, steps: number) => void;
  isCancelled?: () => boolean;
};

export async function analyzePhoto(source: CanvasImageSource & { width: number; height: number }, opts: AnalyzeOptions): Promise<PhotoResult> {
  if (!hasNativeReader()) return analyzePhotoWeb(source, opts);
  // Android app: the phone's own reader first. It is usually enough; a short
  // read falls back to the in-browser readers and the two are merged.
  let native: PhotoResult | undefined;
  try {
    for (const r of await nativeRead(source, opts.crop, opts.langs)) {
      const list = opts.parse(r.text, r.lang);
      const lang: OcrLang = r.lang === 'eng' ? 'eng' : scriptLang(r.text) === r.lang ? r.lang : 'eng';
      if (!native || scoreIngredientList(list).known > scoreIngredientList(native.list).known) native = { list, lang, text: r.text };
    }
  } catch {
    // Reader unavailable: the in-browser readers below still work.
  }
  if (native) opts.onProgress?.(native.list, 1, 2);
  if (opts.isCancelled?.() || (native && scoreIngredientList(native.list).good)) return native ?? { list: [], lang: opts.langs[0] };
  const web = await analyzePhotoWeb(source, opts);
  if (!native?.list.length) return web;
  const [a, b] = [native, web].sort((x, y) => scoreIngredientList(y.list).known - scoreIngredientList(x.list).known);
  return { ...a, list: mergeIngredientLists(a.list, b.list), text: native.text };
}

async function analyzePhotoWeb(source: CanvasImageSource & { width: number; height: number }, opts: AnalyzeOptions): Promise<PhotoResult> {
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
  const steps = opts.langs.reduce((n, l) => n + (l === 'kor' ? passes.length : 2), 0) + (usePaddle ? 1 : 0);
  let best: PhotoResult = { list: [], lang: opts.langs[0] };
  let langs = opts.langs;
  let step = 0;
  Object.assign(scanStats, { paddleMs: 0, tessMs: 0, tessPasses: 0, paddleList: [], passLists: [] });
  if (usePaddle) {
    try {
      const tp = performance.now();
      // Coarse read for big print, fine read for small print, merged.
      const coarse = paddleThreads() ? await paddleRead(source, opts.crop, opts.isCancelled) : '';
      const fineText = opts.isCancelled?.() ? '' : await paddleRead(source, opts.crop, opts.isCancelled, true);
      const text = `${coarse}\n${fineText}`;
      scanStats.paddleMs = performance.now() - tp;
      // The main reader prints Asian characters (even garbled ones) on Korean
      // and Japanese labels. None at all: Korean/Japanese passes would only
      // spend seconds on an English label it couldn't read.
      // A stray misread character or two on a European label is not enough.
      const asian = (text.match(/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? []).length;
      const latin = (text.match(/[a-z]/gi) ?? []).length;
      if (opts.langs.length > 1 && (asian < 6 || asian < latin * 0.08)) langs = langs.filter((l) => l === 'eng');
      const lang: OcrLang = scriptLang(text) === 'jpn' ? 'jpn' : 'eng';
      // Start from whichever read found more real names; the other fills gaps.
      const [a, b] = [opts.parse(coarse, lang), opts.parse(fineText, lang)].sort((x, y) => scoreIngredientList(y).known - scoreIngredientList(x).known);
      best = { list: mergeIngredientLists(a, b), lang, text };
      scanStats.paddleList = best.list;
      step++;
      opts.onProgress?.(best.list, step, steps);
      // A long, clean read is final; a short one may have missed small print, so
      // Tesseract passes run too and their finds are merged in.
      if (scoreIngredientList(best.list).known >= 10 || opts.isCancelled?.()) return best;
    } catch (err) {
      // Engine couldn't load or ran out of memory: Tesseract only. Keep the
      // reason so the "couldn't read" screen can show it.
      best.note = `Main reader unavailable: ${err instanceof Error ? err.message : String(err)}`.slice(0, 160);
    }
  }
  const note = best.note;
  for (const lang of langs) {
    let merged: string[] = lang === best.lang ? best.list : [];
    let quiet = 0;
    // Measured on 40 real label photos: after the main reader, two Latin
    // passes catch nearly everything the four do (55.3% vs 55.5% of
    // ingredients) in under half the time. Korean has no main-reader pass, so
    // it keeps all four.
    const maxPasses = lang === 'kor' ? passes.length : 2;
    for (const [n, p] of passes.slice(0, maxPasses).entries()) {
      if (opts.isCancelled?.() || Date.now() - start > budget) return best;
      const tt = performance.now();
      const canvas = preprocess(source, source.width, source.height, opts.crop, p.width, p.binarize);
      const text = await recognizeCanvas(canvas, p.mode, lang);
      scanStats.tessMs += performance.now() - tt;
      scanStats.tessPasses++;
      // The Korean/Japanese models read Latin letters too: an English label
      // read with them is still English (no "translated from Korean").
      const label = lang === 'eng' ? 'eng' : scriptLang(text) === lang ? lang : 'eng';
      const list = opts.parse(text, lang);
      const before = merged.length;
      merged = merged.length ? mergeIngredientLists(merged, list) : list;
      quiet = merged.length > before ? 0 : quiet + 1;
      step++;
      if (scoreIngredientList(merged).known > scoreIngredientList(best.list).known) best = { list: merged, lang: label, note, text: best.text };
      opts.onProgress?.(best.list, step, steps);
      scanStats.passLists.push({ ms: Date.now() - start, list: best.list.slice() });
      const { known, good } = scoreIngredientList(merged);
      if (good && quiet >= 1 && n >= 1) return best; // solid and nothing new
      if (n === 1 && known < 2 && langs.length > 1) break; // wrong language: try the next one
    }
    if (scoreIngredientList(best.list).good) return best;
  }
  return best;
}
