import { useEffect, useRef, useState } from 'react';
import { mergeIngredientLists, parseIngredientList, scoreIngredientList } from '../lib/engine/parser';
import type { Product } from '../lib/engine/types';
import { lookupBarcode } from '../lib/scan/barcode';
import { prewarmOcr, preprocess, recognizeCanvas, recognizeFile, type OcrMode } from '../lib/scan/ocr';

export interface ScanDraft {
  name: string;
  brand: string;
  ingredientsText: string;
  source: Product['source'];
  barcode?: string;
  imageUrl?: string;
}

type Phase = 'starting' | 'live' | 'error';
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
        const mode: OcrMode = n++ % 2 === 0 ? 'block' : 'sparse';
        try {
          text = await recognizeCanvas(canvas, mode);
        } catch {
          setPhase('error');
          return;
        }
        if (cancelled || doneRef.current) return;
        const list = parseIngredientList(text, { fuzzy: true });
        if (scoreIngredientList(list).known === 0) {
          frames.length = 0; // pointed away from the label: start over
          lastSize = 0;
          continue;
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
          finish({ name: '', brand: '', ingredientsText: merged.join(', '), source: 'ocr', barcode: barcodeRef.current });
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
      const { block, sparse } = await recognizeFile(file);
      const merged = mergeIngredientLists(parseIngredientList(block, { fuzzy: true }), parseIngredientList(sparse, { fuzzy: true }));
      finish({ name: '', brand: '', ingredientsText: merged.length >= 2 ? merged.join(', ') : block, source: 'ocr', barcode: barcodeRef.current });
    } catch {
      setUploading(false);
    }
  };

  const status = (() => {
    if (barcode?.status === 'looking') return `Barcode ${barcode.code} found — looking it up…`;
    if (found.length >= 3) return `Reading… ${found.length} ingredients so far — hold steady`;
    if (barcode?.status === 'missing') return 'Not in the database yet — turn to the ingredient list';
    return 'Point at the barcode or the ingredient list';
  })();

  return (
    <div className="scan">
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
            <button className={`torch ${torch ? 'on' : ''}`} onClick={toggleTorch} aria-label="Flashlight">🔦</button>
          )}
          <div className="viewfinder-status">{phase === 'starting' ? 'Opening camera…' : status}</div>
        </div>
      )}

      {phase === 'error' && (
        <p className="muted pad center">Camera unavailable. Allow camera access in your browser settings, or upload a photo below.</p>
      )}

      {barcode?.status === 'missing' && (
        <p className="scan-note">💡 We’ll remember this barcode once you scan its ingredients, so next time it’s instant.</p>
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
          {uploading ? 'Reading photo…' : '🖼️ Upload a photo'}
        </label>
        {found.length >= 2 && (
          <button
            className="btn btn-primary grow"
            onClick={() => {
              const b = bestRef.current;
              if (b) finish({ name: '', brand: '', ingredientsText: b.text, source: 'ocr', barcode: barcodeRef.current });
            }}
          >
            Use this ✓
          </button>
        )}
      </div>
      <p className="tiny muted center">Everything is read on your phone. Nothing is uploaded.</p>
    </div>
  );
}
