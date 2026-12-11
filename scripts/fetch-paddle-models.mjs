// Downloads PaddleOCR PP-OCRv5 mobile text detection + recognition models (Apache-2.0,
// official PaddlePaddle builds), verifies them against pinned checksums and puts them in
// public/paddle so the app serves them itself. Also copies the ONNX Runtime WebAssembly
// engine into public/ort.
//
// The models are kept in the repository, so a build doesn't depend on the download
// server: this only checks the saved files against their checksums, and downloads
// them again only when one is missing or damaged.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

import os from 'node:os';
import path from 'node:path';

const BASE = 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/';
const MODELS = [
  { name: 'PP-OCRv5_mobile_det', out: 'det.onnx', sha256: '781056046c9ed77a15c94681605db6a0f62317c2e9cce6931c71da2478d4bc30' },
  { name: 'PP-OCRv5_mobile_rec', out: 'rec.onnx', sha256: 'f7e792bc836f36e7ef895ad47c426d75b0b75b1650caa6d63fe9418441ffba8c', dict: 'rec_dict.json' },
];
// Checksums of the files saved in public/paddle (the download's are above).
const SAVED = {
  'det.onnx': 'a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d',
  'rec.onnx': 'da72dc72ca4dc220df0dfde68c1dedc31c58d3e76a25871122e5056227d50092',
  'rec_dict.json': '02c0a0121c577dfa211f11de21084e3abd23478a77ea4fbdf71ee7a3e990a717',
};
const intact = (f) => {
  const file = path.join(out, f);
  return existsSync(file) && createHash('sha256').update(readFileSync(file)).digest('hex') === SAVED[f];
};

const out = path.resolve('public/paddle');
mkdirSync(out, { recursive: true });

for (const m of MODELS) {
  if (intact(m.out) && (!m.dict || intact(m.dict))) continue;
  console.log(`public/paddle/${m.out} is missing or damaged: downloading ${m.name}`);
  const res = await fetch(`${BASE}${m.name}_onnx_infer.tar`);
  if (!res.ok) throw new Error(`Download failed for ${m.name}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const sha = createHash('sha256').update(buf).digest('hex');
  if (sha !== m.sha256) throw new Error(`Checksum mismatch for ${m.name}: ${sha}`);
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'paddle-'));
  writeFileSync(path.join(tmp, 'm.tar'), buf);
  execFileSync('tar', ['-xf', 'm.tar'], { cwd: tmp });
  const dir = path.join(tmp, `${m.name}_onnx_infer`);
  copyFileSync(path.join(dir, 'inference.onnx'), path.join(out, m.out));
  if (m.dict) {
    // The character list lives in the model's YAML config ("character_dict:" then "- x" lines).
    const yml = readFileSync(path.join(dir, 'inference.yml'), 'utf8');
    const lines = yml.slice(yml.indexOf('character_dict:')).split('\n').slice(1);
    const chars = [];
    for (const line of lines) {
      const mm = line.match(/^\s*- (.*)$/);
      if (!mm) break;
      let c = mm[1];
      if (/^'.*'$/.test(c)) c = c.slice(1, -1).replace(/''/g, "'");
      else if (/^".*"$/.test(c)) c = JSON.parse(c);
      chars.push(c);
    }
    writeFileSync(path.join(out, m.dict), JSON.stringify(chars));
  }
  rmSync(tmp, { recursive: true, force: true });
  console.log(`PaddleOCR model ${m.name} → public/paddle/${m.out}`);
}

// ONNX Runtime (WebAssembly build) for running the models in the browser.

const ortDist = path.resolve('node_modules/onnxruntime-web/dist');
const ortOut = path.resolve('public/ort');
mkdirSync(ortOut, { recursive: true });
for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) copyFileSync(path.join(ortDist, f), path.join(ortOut, f));
console.log('ONNX Runtime copied to public/ort/');
