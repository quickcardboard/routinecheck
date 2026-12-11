// Copies the OCR engine (Tesseract WASM + English model) into public/ocr so the
// app serves it itself: no third-party CDN, faster repeat scans, works offline.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const out = path.resolve('public/ocr');
mkdirSync(out, { recursive: true });

const tess = path.dirname(require.resolve('tesseract.js/package.json'));
const core = path.dirname(require.resolve('tesseract.js-core/package.json'));
const eng = path.dirname(require.resolve('@tesseract.js-data/eng/package.json'));

const files = [
  [path.join(tess, 'dist/worker.min.js'), 'worker.min.js'],
  [path.join(core, 'tesseract-core-lstm.wasm.js'), 'tesseract-core-lstm.wasm.js'],
  [path.join(core, 'tesseract-core-simd-lstm.wasm.js'), 'tesseract-core-simd-lstm.wasm.js'],
  [path.join(core, 'tesseract-core-relaxedsimd-lstm.wasm.js'), 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  [path.join(eng, '4.0.0_best_int/eng.traineddata.gz'), 'eng.traineddata.gz'],
];
for (const [from, to] of files) copyFileSync(from, path.join(out, to));
console.log(`OCR assets copied to ${path.relative(process.cwd(), out)}/`);
