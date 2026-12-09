import { tx } from '@/i18n';
// Business logos (dealers, agents, partner lenders): display with an initials fallback, and an uploader
// that resizes the image in the browser before sending it (PNG keeps transparency; others become WebP).
import { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { cn, initials } from '../../utils/format';
import { Button } from './Button';
import { useToast } from './Toast';

/** A logo (object-fit: contain on white, so any shape fits) or the name's initials. */
export function BusinessLogo({ src, name, size = 40, rounded = 'rounded-xl', className, fallbackIcon: FallbackIcon }) {
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size };
  if (src && !failed) {
    return (
      <span className={cn('keep-light inline-flex shrink-0 items-center justify-center overflow-hidden border border-mist-200 bg-white', rounded, className)} style={box}>
        <img src={src} alt={tx("{v0} logo", {
          v0: name || tx("Business")
        })} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-contain p-[8%]" />
      </span>
    );
  }
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center bg-ink-800 font-bold text-white', rounded, className)} style={{ ...box, fontSize: size * 0.36 }} aria-hidden={!name}>
      {FallbackIcon ? <FallbackIcon style={{ width: size * 0.5, height: size * 0.5 }} /> : initials(name || '?')}
    </span>
  );
}

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp'];

/** Reads an image file and returns a data URL no larger than `max` px on its longest side. */
export async function resizeImage(file, max = 512) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("That image couldn't be read. Try a PNG or JPG."));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    const type = file.type === 'image/png' ? 'image/png' : 'image/webp';
    const out = canvas.toDataURL(type, 0.9);
    // Very old browsers can't write WebP and fall back to PNG; either is accepted.
    return out.startsWith('data:image/') ? out : canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Upload, replace or remove a logo. onSave(dataUrl) and onRemove() return promises (the API calls).
 * Shows the current logo, its rules, and a toast when done.
 */
export function LogoUploader({ logo, name, onSave, onRemove, disabled, hint = 'PNG, JPG or WebP, up to 2 MB. A square logo on a white or transparent background looks best.', idPrefix = 'logo' }) {
  const toast = useToast();
  const input = useRef(null);
  const [busy, setBusy] = useState(null); // 'save' | 'remove'
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return toast('Choose a PNG, JPG or WebP image.', { tone: 'error' });
    if (file.size > 10 * 1024 * 1024) return toast('That image is over 10 MB. Choose a smaller one.', { tone: 'error' });
    setBusy('save');
    try {
      await onSave(await resizeImage(file));
      toast(logo ? 'Logo replaced.' : 'Logo added.', { tone: 'success' });
    } catch (x) {
      toast(x.message, { tone: 'error', title: tx("The logo wasn't saved") });
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    setBusy('remove');
    try {
      await onRemove();
      toast('Logo removed.', { tone: 'info' });
    } catch (x) {
      toast(x.message, { tone: 'error' });
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <BusinessLogo src={logo} name={name} size={88} rounded="rounded-2xl" fallbackIcon={logo ? undefined : ImagePlus} className={logo ? '' : 'bg-mist-100 text-mist-400'} />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-[13px] text-mist-600">{tx(hint)}</p>
        <div className="flex flex-wrap gap-2">
          <input ref={input} id={`${idPrefix}-file`} type="file" accept={ACCEPT.join(',')} className="sr-only" onChange={pick} disabled={disabled || !!busy} aria-label={logo ? tx("Replace logo") : tx("Upload logo")} />
          <Button size="sm" icon={Upload} loading={busy === 'save'} disabled={disabled || !!busy} onClick={() => input.current?.click()}>
            {logo ? tx("Replace logo") : tx("Upload logo")}
          </Button>
          {logo && (
            <Button size="sm" variant="ghost" icon={Trash2} loading={busy === 'remove'} disabled={disabled || !!busy} onClick={remove} className="text-bad-600">{tx("Remove")}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
