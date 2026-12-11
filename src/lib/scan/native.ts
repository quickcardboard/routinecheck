/**
 * In the Android app, labels are read by the phone's own on-device text
 * recognizer (Google ML Kit, bundled with the app): faster and more accurate
 * than the in-browser readers, and the photo still never leaves the phone.
 * On the website this is never used.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { OcrLang } from './ocr';

type Script = 'latin' | 'korean' | 'japanese';
interface LabelReaderPlugin {
  read(o: { image: string; script: Script }): Promise<{ text: string }>;
}
const LabelReader = registerPlugin<LabelReaderPlugin>('LabelReader');

export const hasNativeReader = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LabelReader');

const SCRIPT: Record<OcrLang, Script> = { eng: 'latin', kor: 'korean', jpn: 'japanese' };
/** Big enough for small print, small enough to pass to the app quickly. */
const MAX_SIDE = 3200;

function toJpeg(source: CanvasImageSource & { width: number; height: number }, crop = { x: 0, y: 0, w: 1, h: 1 }) {
  const sw = Math.round(source.width * crop.w);
  const sh = Math.round(source.height * crop.h);
  const k = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * k);
  c.height = Math.round(sh * k);
  c.getContext('2d')!.drawImage(source, Math.round(source.width * crop.x), Math.round(source.height * crop.y), sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.92).replace(/^data:image\/jpeg;base64,/, '');
}

/** One read per language asked for (each model also reads Latin letters). */
export async function nativeRead(
  source: CanvasImageSource & { width: number; height: number },
  crop: { x: number; y: number; w: number; h: number } | undefined,
  langs: OcrLang[],
): Promise<{ lang: OcrLang; text: string }[]> {
  const image = toJpeg(source, crop);
  const reads = await Promise.all(
    [...new Set(langs)].map((lang) =>
      LabelReader.read({ image, script: SCRIPT[lang] }).then(
        (r) => ({ lang, text: r.text }),
        () => null,
      ),
    ),
  );
  return reads.filter((r): r is { lang: OcrLang; text: string } => !!r);
}
