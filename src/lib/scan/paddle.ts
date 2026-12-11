/**
 * On-device PaddleOCR (PP-OCRv5 mobile, Apache-2.0) running in ONNX Runtime
 * WebAssembly. Reads English and Japanese (plus Chinese) in one pass and copes
 * with glossy, curved or low-contrast packaging far better than Tesseract.
 * Models are served from our own /paddle folder (scripts/fetch-paddle-models.mjs).
 *
 * Pipeline: text detection (DB) → one box per text line (rotation-aware) →
 * line recognition (CTC) → lines in reading order.
 */
import type { InferenceSession, Tensor } from 'onnxruntime-web';

type Ort = typeof import('onnxruntime-web/wasm');
interface Engine {
  ort: Ort;
  det: InferenceSession;
  rec: InferenceSession;
  chars: string[];
}

let loading: Promise<Engine> | null = null;
let ready = false;

/** Load the engine and models (about 20 MB, cached by the browser after the first time). */
export function loadPaddle(): Promise<Engine> {
  loading ??= (async () => {
    const ort = await import('onnxruntime-web/wasm');
    const base = new URL('./', document.baseURI).href;
    ort.env.wasm.wasmPaths = `${base}ort/`;
    ort.env.logLevel = 'error';
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
    // No memory arena/patterns: phones refuse big WebAssembly allocations.
    const opts: InferenceSession.SessionOptions = {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
      logSeverityLevel: 3,
      enableCpuMemArena: false,
      enableMemPattern: false,
    };
    const [det, rec, dict] = await Promise.all([
      ort.InferenceSession.create(`${base}paddle/det.onnx`, opts),
      ort.InferenceSession.create(`${base}paddle/rec.onnx`, opts),
      fetch(`${base}paddle/rec_dict.json`).then((r) => {
        if (!r.ok) throw new Error('dictionary missing');
        return r.json() as Promise<string[]>;
      }),
    ]);
    ready = true;
    return { ort, det, rec, chars: ['', ...dict, ' '] };
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

export const paddleReady = () => ready;
/** Timings of the last read, for benchmarking. */
export const paddleStats = { detMs: 0, recMs: 0, boxes: 0, kept: 0, direction: 0, lineH: 0 };
export const prewarmPaddle = () => void loadPaddle().catch(() => {});

type Crop = { x: number; y: number; w: number; h: number };
type Source = CanvasImageSource & { width: number; height: number };

// Detail the detector sees: the photo's longest side is scaled to this.
// Close-ups read best at 1280 (finer detail breaks big text apart); small
// print, as on a whole bottle, needs 1920-2560. The reader does both and
// merges them: on 40 real label photos that found 52.8% of the ingredients
// (1280 alone 38.6%, 2560 alone 48.3%) and 93% on close-ups. Detector memory
// grows with the pixel count (~380 MB at 1600×1200, more than many phone
// browsers allow), so a tall photo is split into overlapping bands of at
// most DET_AREA pixels. On one thread there's only time for the fine read
// (1920): 59.5% overall, still faster than the old single 1280 read.
const MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const THREADS = typeof self !== 'undefined' && self.crossOriginIsolated && (navigator.hardwareConcurrency || 1) > 1;
const DET_LONG = THREADS ? [2560, 1920, 1280] : [1920, 1280, 960];
const COARSE = [1280, 960];
/** Several threads: fast enough to read every photo twice (coarse and fine). */
export const paddleThreads = () => THREADS;
const DET_AREA = MOBILE ? 1280 * 960 : 1600 * 1200;
const SRC_LIMIT = THREADS ? 4096 : 2400; // longest side kept for reading the lines

function toCanvas(source: Source, crop: Crop = { x: 0, y: 0, w: 1, h: 1 }, limit: number): HTMLCanvasElement {
  const sx = Math.round(source.width * crop.x);
  const sy = Math.round(source.height * crop.y);
  const sw = Math.round(source.width * crop.w);
  const sh = Math.round(source.height * crop.h);
  const scale = Math.min(1, limit / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale));
  c.height = Math.max(1, Math.round(sh * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

/** Pixels → float tensor in BGR channel order (as the Paddle models were trained). */
function tensorFrom(ort: Ort, img: ImageData, mean: number[], std: number[]): Tensor {
  const { width: w, height: h, data } = img;
  const n = w * h;
  const f = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;
    f[i] = (b - mean[0]) / std[0];
    f[n + i] = (g - mean[1]) / std[1];
    f[2 * n + i] = (r - mean[2]) / std[2];
  }
  return new ort.Tensor('float32', f, [1, 3, h, w]);
}

interface Box {
  cx: number;
  cy: number;
  w: number; // along the text direction
  h: number;
  angle: number; // radians
  /**
   * A line printed on a bottle bends. Its centre, across the box from its
   * middle: v = a·u² + b·u + c (u along the text, v across, source pixels).
   */
  curve?: { a: number; b: number; c: number };
}

/** Least-squares fit v = a·u² + b·u + c. */
function fitQuadratic(us: number[], vs: number[]): { a: number; b: number; c: number } | null {
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
  for (let i = 0; i < us.length; i++) {
    const u = us[i];
    const v = vs[i];
    const u2 = u * u;
    s0++; s1 += u; s2 += u2; s3 += u2 * u; s4 += u2 * u2;
    t0 += v; t1 += u * v; t2 += u2 * v;
  }
  // Solve [s4 s3 s2; s3 s2 s1; s2 s1 s0]·[a b c] = [t2 t1 t0] (Cramer's rule).
  const det = s4 * (s2 * s0 - s1 * s1) - s3 * (s3 * s0 - s1 * s2) + s2 * (s3 * s1 - s2 * s2);
  if (Math.abs(det) < 1e-9) return null;
  const a = (t2 * (s2 * s0 - s1 * s1) - s3 * (t1 * s0 - s1 * t0) + s2 * (t1 * s1 - s2 * t0)) / det;
  const b = (s4 * (t1 * s0 - t0 * s1) - t2 * (s3 * s0 - s1 * s2) + s2 * (s3 * t0 - t1 * s2)) / det;
  const c = (s4 * (s2 * t0 - s1 * t1) - s3 * (s3 * t0 - s1 * t2) + t2 * (s3 * s1 - s2 * s2)) / det;
  return { a, b, c };
}

/** Text detection: probability map → one rotated box per text line. */
async function detect(e: Engine, src: HTMLCanvasElement, limit: number): Promise<Box[]> {
  const scale = Math.min(2.5, limit / Math.max(src.width, src.height));
  const W = Math.max(32, Math.round((src.width * scale) / 32) * 32);
  const H = Math.max(32, Math.round((src.height * scale) / 32) * 32);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, W, H);
  const input = tensorFrom(e.ort, ctx.getImageData(0, 0, W, H), [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]);
  const out = await e.det.run({ [e.det.inputNames[0]]: input });
  const prob = out[e.det.outputNames[0]].data as Float32Array;

  const seen = new Uint8Array(W * H);
  const stack: number[] = [];
  const boxes: Box[] = [];
  const kx = src.width / W;
  const ky = src.height / H;
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || prob[start] <= 0.3) continue;
    // Flood-fill one component, collecting moments for its orientation.
    const pix: number[] = [];
    let sumP = 0;
    let sx = 0;
    let sy = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop()!;
      pix.push(p);
      sumP += prob[p];
      const x = p % W;
      const y = (p - x) / W;
      sx += x;
      sy += y;
      const nb = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1];
      for (const q of nb) {
        if (q >= 0 && !seen[q] && prob[q] > 0.3) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    if (pix.length < 10 || sumP / pix.length < 0.6) continue;
    const mx = sx / pix.length;
    const my = sy / pix.length;
    let cxx = 0;
    let cyy = 0;
    let cxy = 0;
    for (const p of pix) {
      const dx = (p % W) - mx;
      const dy = Math.floor(p / W) - my;
      cxx += dx * dx;
      cyy += dy * dy;
      cxy += dx * dy;
    }
    // No snapping to level: on a long line even 1-2° of tilt adds enough
    // height to swallow the neighbouring lines.
    const angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let u0 = Infinity;
    let u1 = -Infinity;
    let v0 = Infinity;
    let v1 = -Infinity;
    for (const p of pix) {
      const dx = (p % W) - mx;
      const dy = Math.floor(p / W) - my;
      const u = dx * cos + dy * sin;
      const v = -dx * sin + dy * cos;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
    let bw = u1 - u0 + 1;
    let bh = v1 - v0 + 1;
    if (Math.min(bw, bh) < 3) continue;
    // Centre line: mean v per slice of u, then a quadratic through the slices.
    let curve: Box['curve'];
    const t0Thick = Math.min(bh, pix.length / bw);
    if (bw > 6 * t0Thick && bh > 1.4 * t0Thick) {
      const slices = Math.max(4, Math.min(40, Math.round(bw / t0Thick)));
      const sumV = new Float64Array(slices);
      const cnt = new Float64Array(slices);
      for (const p of pix) {
        const dx = (p % W) - mx;
        const dy = Math.floor(p / W) - my;
        const u = dx * cos + dy * sin;
        const v = -dx * sin + dy * cos;
        const k = Math.min(slices - 1, Math.floor(((u - u0) / bw) * slices));
        sumV[k] += v;
        cnt[k]++;
      }
      const us: number[] = [];
      const vs: number[] = [];
      const uc = (u0 + u1) / 2;
      const vc = (v0 + v1) / 2;
      for (let k = 0; k < slices; k++) {
        if (!cnt[k]) continue;
        us.push(u0 + ((k + 0.5) / slices) * bw - uc);
        vs.push(sumV[k] / cnt[k] - vc);
      }
      const f = us.length >= 4 ? fitQuadratic(us, vs) : null;
      // Worth following only if the line really bends within its box.
      if (f && Math.abs(f.a) * (bw / 2) ** 2 > 0.35 * t0Thick) curve = { a: f.a / kx, b: f.b, c: f.c * kx };
    }
    // "Unclip": the detector marks a shrunken core of each line; grow it back.
    // The growth comes from the core's true thickness (pixels / length), so a
    // slightly curved line doesn't inflate it; the bend is added once on top.
    // Use the true stroke thickness (pixels / length) when the box is much
    // taller than that: a tilted or curved long line, whose box would otherwise
    // swallow the neighbouring lines. Plain boxes read Japanese text best.
    const t0 = t0Thick;
    // A curved line's box is tall only because of the bend: use the stroke.
    const thick = curve || bh > 1.7 * t0 ? 1.25 * t0 : bh;
    const d = (bw * thick * 1.6) / (2 * (bw + thick));
    if (curve) bh = thick; // the curve carries the bend; the box is one line high
    bw += 2 * d;
    bh += 2 * d;
    const ucx = mx + ((u0 + u1) / 2) * cos - ((v0 + v1) / 2) * sin;
    const ucy = my + ((u0 + u1) / 2) * sin + ((v0 + v1) / 2) * cos;
    boxes.push({ cx: ucx * kx, cy: ucy * ky, w: bw * kx, h: bh * ky, angle, curve });
  }
  return boxes;
}

/**
 * Detect at `long` px on the longest side, in horizontal bands when the whole
 * image would exceed DET_AREA. Bands overlap by more than a text line, and
 * each keeps only the lines whose centre falls in its own part, so a line on
 * a seam is read once, whole.
 */
async function detectBanded(e: Engine, src: HTMLCanvasElement, long: number): Promise<Box[]> {
  const scale = Math.min(2.5, long / Math.max(src.width, src.height));
  const area = src.width * src.height * scale * scale;
  if (area <= DET_AREA) return detect(e, src, long);
  const n = Math.ceil(area / (DET_AREA * 0.85));
  const overlap = Math.round(96 / scale); // in source px: taller than any text line at this scale
  const step = Math.ceil(src.height / n);
  const out: Box[] = [];
  for (let k = 0; k < n; k++) {
    const y0 = Math.max(0, k * step - overlap);
    const y1 = Math.min(src.height, (k + 1) * step + overlap);
    const band = document.createElement('canvas');
    band.width = src.width;
    band.height = y1 - y0;
    band.getContext('2d')!.drawImage(src, 0, y0, src.width, y1 - y0, 0, 0, src.width, y1 - y0);
    const boxes = await detect(e, band, scale * Math.max(band.width, band.height));
    for (const b of boxes) {
      const cy = b.cy + y0;
      if (cy >= k * step && cy < (k + 1) * step) out.push({ ...b, cy });
    }
  }
  return out;
}

const BLANK_SURE = 0.8;
const CHAR_MIN = 0.1;
/** Kanji the model picks for a katakana look-alike: fixed when beside katakana. */
const KANA_LOOKALIKE: Record<string, string> = {
  口: 'ロ', 三: 'ミ', 儿: 'ル', 千: 'チ', 卜: 'ト', 夕: 'タ', 二: 'ニ', 工: 'エ', 力: 'カ', 八: 'ハ', 才: 'オ', 一: 'ー', 于: 'チ',
};
export function fixKanaLookalikes(t: string): string {
  const kata = (c: string | undefined) => !!c && /[\u30a1-\u30fa\u30fc]/.test(c);
  const a = [...t];
  for (let i = 0; i < a.length; i++) {
    const k = KANA_LOOKALIKE[a[i]];
    if (k && (kata(a[i - 1]) || kata(a[i + 1]))) a[i] = k;
  }
  return a.join('');
}

/** Recognize one line: rotate it level, scale to 48 px high, greedy CTC decode. */
async function recognize(e: Engine, src: HTMLCanvasElement, b: Box): Promise<{ text: string; conf: number }> {
  let { w, h, angle } = b;
  if (h > w * 1.5) {
    // vertical box: read it turned sideways
    [w, h] = [h, w];
    angle += Math.PI / 2;
  }
  const H = 48;
  const W = Math.min(3200, Math.max(16, Math.round((H * w) / h)));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  if (b.curve && angle === b.angle) {
    // Follow the bend: each thin strip of the output is cut from the photo
    // along the line's centre, turned to the line's local slope.
    const { a, b: lin, c } = b.curve;
    const strip = 12;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let x0 = 0; x0 < W; x0 += strip) {
      const x1 = Math.min(W, x0 + strip);
      const u = ((x0 + x1) / 2 / W - 0.5) * w; // along the box, from its middle
      const v = a * u * u + lin * u + c;
      const slope = Math.atan(2 * a * u + lin);
      const px = b.cx + u * cos - v * sin;
      const py = b.cy + u * sin + v * cos;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, x1 - x0 + 0.5, H);
      ctx.clip();
      ctx.translate((x0 + x1) / 2, H / 2);
      ctx.scale(W / w, H / h);
      ctx.rotate(-(angle + slope));
      const r = (x1 - x0) * (w / W) + h * 2; // enough source around the strip
      ctx.drawImage(src, px - r, py - r, 2 * r, 2 * r, -r, -r, 2 * r, 2 * r);
      ctx.restore();
    }
  } else {
    ctx.scale(W / w, H / h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-angle);
    ctx.drawImage(src, -b.cx, -b.cy);
  }
  const input = tensorFrom(e.ort, ctx.getImageData(0, 0, W, H), [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]);
  const out = await e.rec.run({ [e.rec.inputNames[0]]: input });
  const t = out[e.rec.outputNames[0]];
  const [, steps, classes] = t.dims as number[];
  const data = t.data as Float32Array;
  let text = '';
  let prev = 0;
  let confSum = 0;
  let confN = 0;
  for (let s = 0; s < steps; s++) {
    let best = 0;
    let bestP = -Infinity;
    let char = 0; // best non-blank class
    let charP = -Infinity;
    for (let k = 0; k < classes; k++) {
      const v = data[s * classes + k];
      if (v > bestP) {
        bestP = v;
        best = k;
      }
      if (k && v > charP) {
        charP = v;
        char = k;
      }
    }
    // Katakana share their shape with kanji (ロ/口, ミ/三, ル/儿), so the
    // model splits a character's probability between them and "blank" can
    // win with barely half. Keep the character unless blank is sure.
    if (best === 0 && bestP < BLANK_SURE && charP >= CHAR_MIN) {
      best = char;
      bestP = charP;
    }
    if (best !== 0 && best !== prev) {
      text += e.chars[best] ?? '';
      confSum += bestP;
      confN++;
    }
    prev = best;
  }
  return { text: fixKanaLookalikes(text), conf: confN ? confSum / confN : 0 };
}

/** The angle a+kπ closest to `base`: a line's reading direction, given the page's. */
function towards(a: number, base: number): number {
  while (a - base > Math.PI / 2) a -= Math.PI;
  while (a - base <= -Math.PI / 2) a += Math.PI;
  return a;
}

/** The box read along `base`. Turning it half round flips its curve too. */
function oriented(b: Box, base: number): Box {
  const angle = towards(b.angle, base);
  const turns = Math.round((angle - b.angle) / Math.PI);
  const curve = b.curve && turns % 2 ? { a: -b.curve.a, b: b.curve.b, c: -b.curve.c } : b.curve;
  return { ...b, angle, curve };
}

/**
 * Which way the text runs: 0 (normal), π (upside down), or ±π/2 (a list
 * printed along a tall bottle, photographed upright). A line's angle alone
 * can't tell a line from the same line turned 180°, so read the longest few
 * lines both ways and keep the more confident direction.
 */
async function readingDirection(e: Engine, src: HTMLCanvasElement, boxes: Box[]): Promise<number> {
  if (!boxes.length) return 0;
  let vert = 0;
  let total = 0;
  for (const b of boxes) {
    const a = b.w * b.h;
    total += a;
    if (Math.abs(Math.sin(b.angle)) > Math.SQRT1_2) vert += a;
  }
  const sideways = vert > total * 0.5;
  const sample = [...boxes]
    .filter((b) => (Math.abs(Math.sin(b.angle)) > Math.SQRT1_2) === sideways && b.w > 2 * b.h)
    .sort((a, z) => z.w - a.w)
    .slice(0, 4);
  const first = sideways ? Math.PI / 2 : 0;
  if (!sample.length) return first;
  const score = async (base: number) => {
    let sc = 0;
    let conf = 0;
    for (const b of sample) {
      const r = await recognize(e, src, oriented(b, base));
      sc += r.conf * Math.min(r.text.length, 40);
      conf += r.conf / sample.length;
    }
    return { sc, conf };
  };
  const a = await score(first);
  // Upright pages are the norm: only test upside down when the reading is shaky.
  if (!sideways && a.conf > 0.85) return 0;
  const b = await score(first - Math.PI);
  return b.sc > a.sc ? first - Math.PI : first;
}

/**
 * Read all text in an image (or a fractional crop of it). Lines come back in
 * reading order, one per line, so the ingredient parser can treat it like any
 * other OCR text.
 */
export async function paddleRead(source: Source, crop?: Crop, isCancelled?: () => boolean, fine = false): Promise<string> {
  const e = await loadPaddle();
  const src = toCanvas(source, crop, SRC_LIMIT);
  let boxes: Box[] = [];
  const t0 = performance.now();
  const limits = fine ? DET_LONG : COARSE;
  for (const [i, long] of limits.entries()) {
    try {
      boxes = await detectBanded(e, src, long);
      break;
    } catch (err) {
      if (i === limits.length - 1) throw err;
    }
  }
  const lines: { cy: number; h: number; parts: { x: number; text: string }[] }[] = [];
  const read: { b: Box; text: string }[] = [];
  const t1 = performance.now();
  const base = await readingDirection(e, src, boxes);
  paddleStats.direction = Math.round((base * 180) / Math.PI);
  for (let i = 0; i < boxes.length; i++) boxes[i] = oriented(boxes[i], base);
  for (const b of boxes) {
    if (isCancelled?.()) break;
    const { text, conf } = await recognize(e, src, b);
      if (text.trim() && conf > 0.5) read.push({ b, text });
  }
  // Median text-line height in the photo's own pixels (tiny text can't be read well).
  const hs = read.map((r) => r.b.h).sort((a, z) => a - z);
  const photoScale = src.width / (source.width * (crop?.w ?? 1));
  const lineH = hs.length ? hs[hs.length >> 1] / photoScale : 0;
  Object.assign(paddleStats, { detMs: t1 - t0, recMs: performance.now() - t1, boxes: boxes.length, kept: read.length, lineH });
  // Order lines in the text's own frame, so sideways labels read top to bottom.
  const cos = Math.cos(base);
  const sin = Math.sin(base);
  const frame = read.map(({ b, text }) => ({ u: b.cx * cos + b.cy * sin, v: -b.cx * sin + b.cy * cos, h: b.h, text }));
  frame.sort((a, z) => a.v - z.v);
  for (const { u, v, h, text } of frame) {
    const line = lines.find((l) => Math.abs(l.cy - v) < Math.min(l.h, h) * 0.5);
    if (line) line.parts.push({ x: u, text });
    else lines.push({ cy: v, h, parts: [{ x: u, text }] });
  }
  return lines
    .sort((a, z) => a.cy - z.cy)
    .map((l) =>
      l.parts
        .sort((a, z) => a.x - z.x)
        .map((p) => p.text)
        .join(' '),
    )
    .join('\n');
}
