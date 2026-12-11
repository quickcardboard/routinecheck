import { useEffect, useRef, useState } from 'react';
import { guessCategoryFromLabelText, isKnownIngredient, parseIngredientList, scoreIngredientList, trimTrailingJunk } from '../lib/engine/parser';
import { hasCjk } from '../lib/engine/cjkInci';
import { FlashlightIcon, ImageIcon } from './icons';
import type { Product, ProductCategory } from '../lib/engine/types';
import { lookupBarcode } from '../lib/scan/barcode';
import { prewarmPaddle } from '../lib/scan/paddle';
import { hasNativeReader, nativeRead } from '../lib/scan/native';
import {
  OCR_LANG_LABEL,
  analyzePhoto,
  capturePhoto,
  FrameKeeper,
  languageHintFromBarcode,
  prewarmOcr,
  preprocess,
  recognizeCanvas,
  sharpness,
  scriptLang,
  type OcrLang,
} from '../lib/scan/ocr';

export interface ScanDraft {
  name: string;
  brand: string;
  ingredientsText: string;
  source: Product['source'];
  barcode?: string;
  imageUrl?: string;
  /** The label photo that was read, shown on the review screen (never saved). */
  photoUrl?: string;
  /** Set when the label was read in Korean/Japanese and translated to English INCI. */
  translatedFrom?: 'Korean' | 'Japanese';
  /** Shown above the form (e.g. "no ingredient list on Open Beauty Facts"). */
  note?: string;
  /** Product type the rest of the label suggests ("démaquillant", "scrunch into hair"). */
  labelHint?: ProductCategory;
}

type Phase = 'starting' | 'live' | 'analyzing' | 'failed' | 'error';
type LangChoice = 'auto' | OcrLang;

const LANGS: OcrLang[] = ['eng', 'kor', 'jpn'];
/**
 * On Korean/Japanese labels the Latin text the OCR returns is mostly misreads
 * (e.g. "ol z2"). Keep only names we could translate, plus untranslated CJK
 * names so the review screen can flag them.
 */
/** Warning/direction sentences that slip past the stop markers ("…상담할것", "…ください"). */
const SENTENCE_RE = /[。:：!?！？]|할\s*것|경우|하십시오|하세요|ください|です|ます|しない|して/;
const forLang = (list: string[], lang: OcrLang) =>
  lang === 'eng' ? list : list.filter((i) => isKnownIngredient(i) || (hasCjk(i) && i.length <= 40 && !SENTENCE_RE.test(i)));
/** On a poor read, untranslated Korean/Japanese pieces are mostly OCR noise: drop them. */
const dropNoise = (list: string[]) => {
  const known = list.filter(isKnownIngredient).length;
  const unknownCjk = list.filter((i) => !isKnownIngredient(i) && hasCjk(i)).length;
  const kept = unknownCjk > known / 3 ? list.filter((i) => isKnownIngredient(i) || !hasCjk(i)) : list;
  // Merged reads can each run on past the list: trim what follows the last real name.
  return trimTrailingJunk(kept);
};
/** The Android app reads labels with the phone's own reader. Offered on Android browsers only. */
const APK_URL = 'https://github.com/quickcardboard/routinecheck/releases/download/android/RoutineCheck.apk';
const OFFER_APP = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent) && !hasNativeReader();
const parseFor = (text: string, lang: OcrLang) => forLang(parseIngredientList(text, { fuzzy: true }), lang);
const TRANSLATED: Record<OcrLang, ScanDraft['translatedFrom']> = { eng: undefined, kor: 'Korean', jpn: 'Japanese' };
const CHOICE_KEY = 'routinecheck:ocrLang';
const LAST_KEY = 'routinecheck:lastLang';
const readChoice = (): LangChoice => (localStorage.getItem(CHOICE_KEY) as LangChoice) || 'auto';
const lastLang = (): OcrLang => (localStorage.getItem(LAST_KEY) as OcrLang) || 'eng';
type BarcodeState = { code: string; status: 'looking' | 'missing' } | null;

/** The part of the frame we read: a centered box (matches the on-screen guide). */
const CROP = { x: 0.05, y: 0.12, w: 0.9, h: 0.76 };
/** An ingredient-list header in English, Korean or Japanese. */
const HEADER_RE = /成分|성분|ingredi|\binci\b|composition/i;
/** Take the photo anyway after this long if the camera sees a lot of text. */
const AUTO_SHOT_MS = 9000;

/**
 * One camera view that does both jobs automatically:
 *  - a barcode is decoded continuously → product database lookup
 *  - when an ingredient list comes into view, one photo is taken and read
 *    thoroughly (several clean-up passes), so nobody has to hold still for long.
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
  const shootingRef = useRef(false);
  const keeperRef = useRef<FrameKeeper | null>(null);
  /** Bumped on every new photo/retake: results of an older photo are ignored. */
  const genRef = useRef(0);
  /** Auto-capture is on until the user takes or retakes a photo themselves. */
  const autoRef = useRef(true);
  const [manual, setManual] = useState(false);
  const [failNote, setFailNote] = useState('');
  const cancelledRef = useRef(false);
  const barcodeRef = useRef<string | undefined>(undefined);
  // Language: 'auto' cycles EN → 한국어 → 日本語 until one reads the label, then locks.
  const [choice, setChoice] = useState<LangChoice>(readChoice);
  const choiceRef = useRef<LangChoice>(choice);
  const langRef = useRef<OcrLang>(choice === 'auto' ? lastLang() : choice);
  const lockedRef = useRef(choice !== 'auto');
  const [lang, setLang] = useState<OcrLang>(langRef.current);

  const [phase, setPhase] = useState<Phase>('starting');
  const phaseRef = useRef<Phase>('starting');
  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const [barcode, setBarcode] = useState<BarcodeState>(null);
  const [found, setFound] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ step: number; steps: number } | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [uploading, setUploading] = useState(false);
  /** The shot is being taken: the phone must stay still a moment longer. */
  const [holding, setHolding] = useState(false);
  /** The photo being read, drawn over the camera the moment it's taken (no wait for the JPEG). */
  const stillRef = useRef<HTMLCanvasElement>(null);
  const [frozen, setFrozen] = useState(false);
  const [loopRun, setLoopRun] = useState(0);

  const finish = (d: ScanDraft) => {
    if (doneRef.current) return;
    doneRef.current = true;
    navigator.vibrate?.(60);
    onDraft(d);
  };

  /** Languages to try on a photo: the locked/chosen one, else current first. */
  const langOrder = (): OcrLang[] =>
    choiceRef.current !== 'auto' || lockedRef.current ? [langRef.current] : [langRef.current, ...LANGS.filter((l) => l !== langRef.current)];

  /** Read one still image thoroughly, then go to review (or offer a retake). */
  const readPhoto = async (bitmap: ImageBitmap, crop: typeof CROP | undefined) => {
    const my = ++genRef.current;
    const stale = () => cancelledRef.current || genRef.current !== my;
    shootingRef.current = true;
    // Show the photo right away, over the live camera, so it's clear the phone can move.
    const still = stillRef.current;
    if (still) {
      still.width = bitmap.width;
      still.height = bitmap.height;
      still.getContext('2d')!.drawImage(bitmap, 0, 0);
    }
    setFrozen(true);
    setHolding(false);
    setPhaseBoth('analyzing');
    setFound([]);
    setProgress(null);
    const shown = document.createElement('canvas');
    shown.width = bitmap.width;
    shown.height = bitmap.height;
    shown.getContext('2d')!.drawImage(bitmap, 0, 0);
    const url = await new Promise<string>((res) => shown.toBlob((b) => res(b ? URL.createObjectURL(b) : ''), 'image/jpeg', 0.85));
    if (stale()) {
      URL.revokeObjectURL(url);
      return;
    }
    setPhotoUrl(url);
    try {
      const { list, lang: readLang, note, text: labelText } = await analyzePhoto(bitmap, {
        langs: langOrder(),
        crop,
        parse: parseFor,
        isCancelled: stale,
        onProgress: (l, step, steps) => {
          if (stale()) return;
          setFound(l);
          setProgress({ step, steps });
        },
      });
      if (stale()) return; // retaken or closed meanwhile: this photo no longer counts
      const clean = dropNoise(list);
      if (scoreIngredientList(clean).known >= 2) {
        if (choiceRef.current === 'auto') localStorage.setItem(LAST_KEY, readLang);
        finish({ name: '', brand: '', ingredientsText: clean.join(', '), source: 'ocr', barcode: barcodeRef.current, photoUrl: url, translatedFrom: TRANSLATED[readLang], labelHint: labelText ? guessCategoryFromLabelText(labelText) : undefined });
      } else {
        setFailNote(`${note ? `${note} · ` : ''}read ${list.length} items, ${scoreIngredientList(clean).known} recognised · photo ${bitmap.width}×${bitmap.height}`);
        setPhaseBoth('failed');
      }
    } catch (err) {
      if (!stale()) {
        setFailNote(`Error: ${err instanceof Error ? err.message : String(err)}`.slice(0, 160));
        setPhaseBoth('failed');
      }
    }
  };

  const shoot = async (byUser = false) => {
    const video = videoRef.current;
    if (byUser) {
      autoRef.current = false;
      setManual(true);
    }
    if (!video || shootingRef.current || doneRef.current || !video.videoWidth) return;
    shootingRef.current = true;
    setHolding(true);
    // No vibration before the shot: it shakes the phone. Frames from just
    // before the tap are used, so the tap itself can't blur the photo.
    const bitmap = await capturePhoto(video, streamRef.current?.getVideoTracks()[0], keeperRef.current ?? undefined);
    navigator.vibrate?.(40); // the shot is done: you can move
    await readPhoto(bitmap, CROP);
  };

  const retake = () => {
    genRef.current++; // drop the photo being read, if any
    autoRef.current = false; // the user is choosing the moment now
    setManual(true);
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    setPhotoUrl(null);
    setFrozen(false);
    setHolding(false);
    setFound([]);
    setProgress(null);
    shootingRef.current = false;
    setPhaseBoth('live');
    setLoopRun((n) => n + 1);
  };

  useEffect(() => {
    cancelledRef.current = false;
    // Load the OCR engines while the camera starts (the Android app has its own).
    if (!hasNativeReader()) {
      prewarmOcr();
      prewarmPaddle();
    }
    let stopBarcode: (() => void) | undefined;

    const handleBarcode = async (code: string) => {
      if (barcodeRef.current || doneRef.current || shootingRef.current) return;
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
      }
      setBarcode({ code, status: 'looking' });
      try {
        const hit = await lookupBarcode(code);
        if (hit?.ingredientsText && !cancelledRef.current && !shootingRef.current) {
          const list = parseIngredientList(hit.ingredientsText);
          if (list.length >= 3) {
            finish({ name: hit.name, brand: hit.brand, ingredientsText: hit.ingredientsText, source: 'barcode', barcode: code, imageUrl: hit.imageUrl });
            return;
          }
        }
      } catch {
        /* offline or blocked — fall through to label reading */
      }
      if (!cancelledRef.current) setBarcode({ code, status: 'missing' });
    };

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelledRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        keeperRef.current?.stop();
        keeperRef.current = new FrameKeeper(video);
        const track = stream.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean; focusMode?: string[] };
        if (caps.focusMode?.includes('continuous')) {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {});
        }
        if (caps.torch) setTorch(false);
        setPhaseBoth('live');

        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const { BarcodeFormat, DecodeHintType } = await import('@zxing/library');
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128,
        ]);
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 250 });
        if (!cancelledRef.current) {
          const controls = await reader.decodeFromVideoElement(video, (result) => {
            if (result) handleBarcode(result.getText());
          });
          stopBarcode = () => controls.stop();
        }
      } catch {
        if (!cancelledRef.current) setPhaseBoth('error');
      }
    })();

    return () => {
      cancelledRef.current = true;
      stopBarcode?.();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While the camera is live, keep the sharpest frames of the last moment.
  useEffect(() => {
    const keeper = keeperRef.current;
    if (phase !== 'live' || !keeper) return;
    keeper.start();
    return () => keeper.stop();
  }, [phase, loopRun]);

  // Live watch: quick reads only to notice an ingredient list, then take a photo.
  useEffect(() => {
    if (phase !== 'live' || !autoRef.current) return;
    let stop = false;
    (async () => {
      const video = videoRef.current!;
      const started = Date.now();
      let textSeen = false;
      let hits = 0; // consecutive frames that look like an ingredient list
      let peak = 0; // sharpest frame seen so far
      while (!stop && !cancelledRef.current && !doneRef.current && !shootingRef.current) {
        if (video.readyState < 2 || !video.videoWidth) {
          await new Promise((r) => setTimeout(r, 200));
          continue;
        }
        const frameLang = langRef.current;
        let text = '';
        const sharp = sharpness(video, video.videoWidth, video.videoHeight);
        peak = Math.max(peak, sharp);
        try {
          const frame = preprocess(video, video.videoWidth, video.videoHeight, CROP, 1400);
          text = hasNativeReader() ? (await nativeRead(frame, undefined, [frameLang]))[0]?.text ?? '' : await recognizeCanvas(frame, 'sparse', frameLang);
        } catch {
          setPhaseBoth('error');
          return;
        }
        if (stop || shootingRef.current || doneRef.current || !autoRef.current) return;
        const list = parseFor(text, frameLang);
        const known = scoreIngredientList(list).known;
        if (known > 0) setFound(list);
        const separators = (text.match(/[、,，]/g) ?? []).length;
        const looksLikeList = HEADER_RE.test(text) || known >= 2 || separators >= 6;
        if (known >= 2 && !lockedRef.current && choiceRef.current === 'auto') {
          // Lock to the label's actual script, not the reader that happened to
          // be active (the Korean reader also reads English text).
          const real = scriptLang(text);
          lockedRef.current = true;
          langRef.current = real;
          setLang(real);
          localStorage.setItem(LAST_KEY, real);
        }
        textSeen ||= text.replace(/\s/g, '').length > 60;
        hits = looksLikeList ? hits + 1 : 0;
        // Only shoot when the list was seen twice in a row (camera is steady)
        // and the view is about as sharp as the best moment so far.
        const steadyAndSharp = sharp >= peak * 0.7;
        if (steadyAndSharp && (hits >= 2 || (textSeen && Date.now() - started > AUTO_SHOT_MS))) {
          await shoot();
          return;
        }
        if (known === 0 && choiceRef.current === 'auto' && !lockedRef.current) {
          const next = LANGS[(LANGS.indexOf(frameLang) + 1) % LANGS.length];
          langRef.current = next;
          setLang(next);
        }
      }
    })();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, loopRun]);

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
      await readPhoto(await createImageBitmap(file), undefined);
    } finally {
      setUploading(false);
    }
  };

  const pickLanguage = (c: LangChoice) => {
    setChoice(c);
    choiceRef.current = c;
    localStorage.setItem(CHOICE_KEY, c);
    lockedRef.current = c !== 'auto';
    const next = c === 'auto' ? langRef.current : c;
    langRef.current = next;
    setLang(next);
    setFound([]);
  };

  const status = (() => {
    if (holding) return 'Hold still…';
    if (phase === 'analyzing') {
      const n = found.length ? ` · ${found.length} ingredient${found.length > 1 ? 's' : ''} so far` : '';
      return `Photo taken. You can move your phone. Reading the label…${n}`;
    }
    if (barcode?.status === 'looking') return `Barcode ${barcode.code} found — looking it up…`;
    if (barcode?.status === 'missing') return 'Not in the database yet — turn to the ingredient list';
    if (choice === 'auto' && !lockedRef.current) return `Point at the barcode or ingredient list · trying ${OCR_LANG_LABEL[lang]}`;
    return 'Point at the barcode or the ingredient list';
  })();

  return (
    <div className="scan">
      <div className="lang-chips" role="radiogroup" aria-label="Label language">
        {(['auto', ...LANGS] as LangChoice[]).map((c) => (
          <button key={c} role="radio" aria-checked={choice === c} className={choice === c ? 'on' : ''} onClick={() => pickLanguage(c)} disabled={phase === 'analyzing'}>
            {c === 'auto' ? `Auto${choice === 'auto' && lockedRef.current ? ` · ${OCR_LANG_LABEL[lang]}` : ''}` : OCR_LANG_LABEL[c]}
          </button>
        ))}
      </div>
      {phase !== 'error' && (
        <div className="viewfinder tall">
          <video ref={videoRef} playsInline muted />
          <canvas ref={stillRef} className={`still ${frozen ? 'shown' : ''}`} role="img" aria-label="The photo being read" aria-hidden={!frozen} />
          <div className="guide">
            <span className="corner tl" />
            <span className="corner tr" />
            <span className="corner bl" />
            <span className="corner br" />
            {phase === 'analyzing' && <div className="scan-line" />}
          </div>
          {torch !== null && phase === 'live' && (
            <button className={`torch ${torch ? 'on' : ''}`} onClick={toggleTorch} aria-label="Flashlight"><FlashlightIcon size={20} /></button>
          )}
          {phase === 'live' && (
            <button className="shutter" onClick={() => shoot(true)} aria-label="Take photo of the ingredient list" />
          )}
          {phase !== 'failed' && <div className="viewfinder-status">{phase === 'starting' ? 'Opening camera…' : status}</div>}
        </div>
      )}

      {phase === 'error' && (
        <p className="muted pad center">Camera unavailable. Allow camera access in your browser settings, or upload a photo below.</p>
      )}

      {phase === 'failed' && (
        <div className="scan-failed">
          <strong>Couldn’t read this label</strong>
          <span>Fill the frame with just the ingredient list, avoid glare (tilt the product slightly), then try again. You can also pick the label language above, or paste the list instead.</span>
          <button className="btn btn-primary block" onClick={retake}>Try again</button>
          {OFFER_APP && (
            <span>
              On Android? <a href={APK_URL}>The app</a> reads labels faster and more accurately.
            </span>
          )}
          {failNote && <small className="fail-note">Details for support: {failNote}</small>}
        </div>
      )}

      {phase === 'live' && barcode?.status === 'missing' && (
        <p className="scan-note">We’ll remember this barcode once you scan its ingredients, so next time it’s instant.</p>
      )}

      {found.length > 0 && phase !== 'failed' && (
        <div className="found-chips" aria-live="polite">
          {found.slice(0, 14).map((i) => (
            <span key={i} className="chip">{i}</span>
          ))}
          {found.length > 14 && <span className="chip">+{found.length - 14}</span>}
        </div>
      )}

      {phase === 'live' && (
        <p className="tiny muted center">
          {manual
            ? 'Hold the list flat in the frame, wait for it to look sharp, then tap the white button.'
            : 'The photo is taken automatically when a sharp ingredient list is in the frame, or tap the white button.'}
        </p>
      )}

      <div className="row">
        {phase === 'analyzing' ? (
          <button className="btn btn-ghost grow" onClick={retake}>Retake photo</button>
        ) : (
          <label className="btn btn-ghost grow center">
            <input type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            {uploading ? 'Reading photo…' : <><ImageIcon /> Upload a photo</>}
          </label>
        )}
      </div>
      <p className="tiny muted center">Everything is read on your phone. Nothing is uploaded.</p>
      {OFFER_APP && (
        <p className="tiny center app-offer">
          <a href={APK_URL}>Get the Android app</a> for faster, more accurate label scans.
        </p>
      )}
    </div>
  );
}
