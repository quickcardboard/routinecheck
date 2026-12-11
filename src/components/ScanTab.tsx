import { useEffect, useRef, useState } from 'react';
import { isKnownIngredient, mergeIngredientLists, parseIngredientList, scoreIngredientList } from '../lib/engine/parser';
import { hasCjk } from '../lib/engine/cjkInci';
import { FlashlightIcon, ImageIcon } from './icons';
import type { Product } from '../lib/engine/types';
import { lookupBarcode } from '../lib/scan/barcode';
import {
  OCR_LANG_LABEL,
  languageHintFromBarcode,
  prewarmOcr,
  preprocess,
  recognizeCanvas,
  recognizeFile,
  type OcrLang,
  type OcrMode,
} from '../lib/scan/ocr';

export interface ScanDraft {
  name: string;
  brand: string;
  ingredientsText: string;
  source: Product['source'];
  barcode?: string;
  imageUrl?: string;
  /** Set when the label was read in Korean/Japanese and translated to English INCI. */
  translatedFrom?: 'Korean' | 'Japanese';
}

type Phase = 'starting' | 'live' | 'error';
type LangChoice = 'auto' | OcrLang;

const LANGS: OcrLang[] = ['eng', 'kor', 'jpn'];
/**
 * On Korean/Japanese labels the Latin text the OCR returns is mostly misreads
 * (e.g. "ol z2"). Keep only names we could translate, plus untranslated CJK
 * names so the review screen can flag them.
 */
const forLang = (list: string[], lang: OcrLang) => (lang === 'eng' ? list : list.filter((i) => isKnownIngredient(i) || hasCjk(i)));
const TRANSLATED: Record<OcrLang, ScanDraft['translatedFrom']> = { eng: undefined, kor: 'Korean', jpn: 'Japanese' };
const CHOICE_KEY = 'routinecheck:ocrLang';
const LAST_KEY = 'routinecheck:lastLang';
const readChoice = (): LangChoice => (localStorage.getItem(CHOICE_KEY) as LangChoice) || 'auto';
const lastLang = (): OcrLang => (localStorage.getItem(LAST_KEY) as OcrLang) || 'eng';
type BarcodeState = { code: string; status: 'looking' | 'missing' } | null;

/** The part of the frame we read: a centered box (matches the on-screen guide). */
const CROP = { x: 0.05, y: 0.12, w: 0.9, h: 0.76 };

/**
 * One camera view that does both jobs automatically:
 *  - a barcode is decoded continuously → product database lookup
 *  - the ingredient list is OCR'd continuously → auto-accepts when it looks real
 * A barcode that isn't in the database is remembered with the scanned list.
 */
export function ScanTab({
  findSaved,
  onDraft,
  onSavedProduct,
}: {
  findSaved: (barcode: string) => Product | undefined;
  onDraft: (d: ScanDraft) => void;
  onSavedProduct: (p: Product) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const doneRef = useRef(false);
  const barcodeRef = useRef<string | undefined>(undefined);
  const bestRef = useRef<{ text: string; list: string[]; known: number } | null>(null);
  // Language: 'auto' cycles EN → 한국어 → 日本語 until one reads real ingredients, then locks.
  const [choice, setChoice] = useState<LangChoice>(readChoice);
  const choiceRef = useRef<LangChoice>(choice);
  const langRef = useRef<OcrLang>(choice === 'auto' ? lastLang() : choice);
  const lockedRef = useRef(choice !== 'auto');
  const resetRef = useRef(false);
  const [lang, setLang] = useState<OcrLang>(langRef.current);

  const [phase, setPhase] = useState<Phase>('starting');
  const [barcode, setBarcode] = useState<BarcodeState>(null);
  const [found, setFound] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [slowHint, setSlowHint] = useState(false);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [uploading, setUploading] = useState(false);

  const finish = (d: ScanDraft) => {
    if (doneRef.current) return;
    doneRef.current = true;
    navigator.vibrate?.(60);
    onDraft(d);
  };

  useEffect(() => {
    let cancelled = false;
    prewarmOcr(); // load the OCR engine while the camera starts
    let stopBarcode: (() => void) | undefined;

    const handleBarcode = async (code: string) => {
      if (barcodeRef.current || doneRef.current) return;
      barcodeRef.current = code;
      navigator.vibrate?.(30);
      const saved = findSaved(code);
      if (saved) {
        doneRef.current = true;
        onSavedProduct(saved);
        return;
      }
      const hint = languageHintFromBarcode(code);
      if (hint && choiceRef.current === 'auto' && !lockedRef.current && hint !== langRef.current) {
        langRef.current = hint;
        setLang(hint);
        resetRef.current = true;
      }
      setBarcode({ code, status: 'looking' });
      try {
        const hit = await lookupBarcode(code);
        if (hit?.ingredientsText && !cancelled) {
          const list = parseIngredientList(hit.ingredientsText);
          if (list.length >= 3) {
            finish({ name: hit.name, brand: hit.brand, ingredientsText: hit.ingredientsText, source: 'barcode', barcode: code, imageUrl: hit.imageUrl });
            return;
          }
        }
      } catch {
        /* offline or blocked — fall through to label reading */
      }
      if (!cancelled) setBarcode({ code, status: 'missing' });
    };

    const ocrLoop = async () => {
      const video = videoRef.current!;
      const frames: { list: string[]; mode: OcrMode }[] = [];
      let n = 0;
      let lastSize = 0;
      while (!cancelled && !doneRef.current) {
        if (video.readyState < 2 || !video.videoWidth) {
          await new Promise((r) => setTimeout(r, 200));
          continue;
        }
        setReading(true);
        const canvas = preprocess(video, video.videoWidth, video.videoHeight, CROP);
        let text = '';
        if (resetRef.current) {
          // Language changed: frames read in another language don't count.
          resetRef.current = false;
          frames.length = 0;
          lastSize = 0;
          n = 0;
        }
        const frameLang = langRef.current;
        const mode: OcrMode = n++ % 2 === 0 ? 'block' : 'sparse';
        try {
          text = await recognizeCanvas(canvas, mode, frameLang);
        } catch {
          setPhase('error');
          return;
        }
        if (cancelled || doneRef.current) return;
        const list = forLang(parseIngredientList(text, { fuzzy: true }), frameLang);
        if (frameLang !== langRef.current) continue; // switched mid-frame
        const known = scoreIngredientList(list).known;
        if (known === 0) {
          frames.length = 0; // pointed away from the label (or wrong language): start over
          lastSize = 0;
          n = 0;
          if (choiceRef.current === 'auto' && !lockedRef.current) {
            const next = LANGS[(LANGS.indexOf(frameLang) + 1) % LANGS.length];
            langRef.current = next;
            setLang(next);
          }
          continue;
        }
        if (known >= 2 && !lockedRef.current) {
          lockedRef.current = true;
          localStorage.setItem(LAST_KEY, frameLang);
        }
        frames.push({ list, mode });
        // Base = the clearest block-mode frame (keeps label order); then add any
        // recognized ingredients the other frames/modes caught.
        const pool = frames.some((f) => f.mode === 'block') ? frames.filter((f) => f.mode === 'block') : frames;
        const base = pool.reduce((a, b) => (scoreIngredientList(b.list).known > scoreIngredientList(a.list).known ? b : a));
        const merged = frames.reduce((acc, f) => (f === base ? acc : mergeIngredientLists(acc, f.list)), base.list);
        bestRef.current = { text: merged.join(', '), list: merged, known: scoreIngredientList(merged).known };
        setFound(merged);
        const grew = merged.length > lastSize;
        lastSize = merged.length;
        const { good } = scoreIngredientList(merged);
        // Accept once the list looks real and the last frame added nothing new.
        // Needs at least one frame of each mode.
        if (good && ((!grew && frames.length >= 2) || frames.length >= 6)) {
          finish({ name: '', brand: '', ingredientsText: merged.join(', '), source: 'ocr', barcode: barcodeRef.current, translatedFrom: TRANSLATED[frameLang] });
          return;
        }
      }
    };

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        const track = stream.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean; focusMode?: string[] };
        if (caps.focusMode?.includes('continuous')) {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {});
        }
        if (caps.torch) setTorch(false);
        setPhase('live');

        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const { BarcodeFormat, DecodeHintType } = await import('@zxing/library');
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128,
        ]);
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 250 });
        if (!cancelled) {
          const controls = await reader.decodeFromVideoElement(video, (result) => {
            if (result) handleBarcode(result.getText());
          });
          stopBarcode = () => controls.stop();
        }
        ocrLoop();
      } catch {
        if (!cancelled) setPhase('error');
      }
    })();

    const hintTimer = setTimeout(() => setSlowHint(true), 15000);
    return () => {
      cancelled = true;
      clearTimeout(hintTimer);
      stopBarcode?.();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleTorch = () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torch;
    track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] }).then(() => setTorch(next)).catch(() => {});
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      // Try the current language first; in Auto, fall back to the others.
      const order = choiceRef.current === 'auto' ? [langRef.current, ...LANGS.filter((l) => l !== langRef.current)] : [langRef.current];
      let best: string[] = [];
      let bestLang: OcrLang = order[0];
      let fallbackText = '';
      for (const l of order) {
        const { block, sparse } = await recognizeFile(file, l);
        const merged = forLang(mergeIngredientLists(parseIngredientList(block, { fuzzy: true }), parseIngredientList(sparse, { fuzzy: true })), l);
        if (scoreIngredientList(merged).known > scoreIngredientList(best).known) {
          best = merged;
          bestLang = l;
        }
        fallbackText ||= block;
        if (scoreIngredientList(merged).good) break;
      }
      finish({ name: '', brand: '', ingredientsText: best.length >= 2 ? best.join(', ') : fallbackText, source: 'ocr', barcode: barcodeRef.current, translatedFrom: TRANSLATED[bestLang] });
    } catch {
      setUploading(false);
    }
  };

  const pickLanguage = (c: LangChoice) => {
    setChoice(c);
    choiceRef.current = c;
    localStorage.setItem(CHOICE_KEY, c);
    lockedRef.current = c !== 'auto';
    const next = c === 'auto' ? langRef.current : c;
    if (next !== langRef.current) resetRef.current = true;
    langRef.current = next;
    setLang(next);
    setFound([]);
  };

  const status = (() => {
    if (barcode?.status === 'looking') return `Barcode ${barcode.code} found — looking it up…`;
    if (found.length >= 3) return `Reading… ${found.length} ingredients so far — hold steady`;
    if (barcode?.status === 'missing') return 'Not in the database yet — turn to the ingredient list';
    if (choice === 'auto' && !found.length) return `Point at the barcode or ingredient list · trying ${OCR_LANG_LABEL[lang]}`;
    return 'Point at the barcode or the ingredient list';
  })();

  return (
    <div className="scan">
      <div className="lang-chips" role="radiogroup" aria-label="Label language">
        {(['auto', ...LANGS] as LangChoice[]).map((c) => (
          <button key={c} role="radio" aria-checked={choice === c} className={choice === c ? 'on' : ''} onClick={() => pickLanguage(c)}>
            {c === 'auto' ? `Auto${choice === 'auto' && lockedRef.current ? ` · ${OCR_LANG_LABEL[lang]}` : ''}` : OCR_LANG_LABEL[c]}
          </button>
        ))}
      </div>
      {phase !== 'error' && (
        <div className="viewfinder tall">
          <video ref={videoRef} playsInline muted />
          <div className="guide">
            <span className="corner tl" />
            <span className="corner tr" />
            <span className="corner bl" />
            <span className="corner br" />
            {reading && <div className="scan-line" />}
          </div>
          {torch !== null && (
            <button className={`torch ${torch ? 'on' : ''}`} onClick={toggleTorch} aria-label="Flashlight"><FlashlightIcon size={20} /></button>
          )}
          <div className="viewfinder-status">{phase === 'starting' ? 'Opening camera…' : status}</div>
        </div>
      )}

      {phase === 'error' && (
        <p className="muted pad center">Camera unavailable. Allow camera access in your browser settings, or upload a photo below.</p>
      )}

      {barcode?.status === 'missing' && (
        <p className="scan-note">We’ll remember this barcode once you scan its ingredients, so next time it’s instant.</p>
      )}

      {found.length > 0 && (
        <div className="found-chips" aria-live="polite">
          {found.slice(0, 14).map((i) => (
            <span key={i} className="chip">{i}</span>
          ))}
          {found.length > 14 && <span className="chip">+{found.length - 14}</span>}
        </div>
      )}

      {slowHint && !found.length && (
        <p className="tiny muted center">Tip: fill the box with just the ingredient list, move a little closer, and tilt to avoid glare.</p>
      )}

      <div className="row">
        <label className="btn btn-ghost grow center">
          <input type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          {uploading ? 'Reading photo…' : <><ImageIcon /> Upload a photo</>}
        </label>
        {found.length >= 2 && (
          <button
            className="btn btn-primary grow"
            onClick={() => {
              const b = bestRef.current;
              if (b) finish({ name: '', brand: '', ingredientsText: b.text, source: 'ocr', barcode: barcodeRef.current, translatedFrom: lockedRef.current ? TRANSLATED[langRef.current] : undefined });
            }}
          >
            Use this list
          </button>
        )}
      </div>
      <p className="tiny muted center">Everything is read on your phone. Nothing is uploaded.</p>
    </div>
  );
}
