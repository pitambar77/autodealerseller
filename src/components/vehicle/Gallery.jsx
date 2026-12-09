import { tx } from '@/i18n';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, Images, Rotate3d } from 'lucide-react';
import { ColorSwatches, Turntable } from '../interactive/Interactive';
import { COLORS } from '../../data/catalog';
import { CarImage, GALLERY_VIEWS } from './CarArt';
import { Modal } from '../ui';
import { cn } from '../../utils/format';
import { vehicleNoun } from '../../data/vehicleTypes';

export function Gallery({ vehicle }) {
  const photos = vehicle.photos?.length || 0;
  const count = photos || GALLERY_VIEWS.length;
  const [i, setI] = useState(0);
  const [full, setFull] = useState(false);
  const [mode, setMode] = useState('photos');
  const [tint, setTint] = useState(vehicle.colorHex);
  const label = (k) => (photos ? `Photo ${k + 1}` : GALLERY_VIEWS[k].label);
  const go = (d) => setI((x) => (x + d + count) % count);
  const Main = ({ tall }) => (
    <div className="relative overflow-hidden rounded-xl bg-mist-100">
      <CarImage vehicle={vehicle} index={i} className={cn('w-full', tall ? 'aspect-[16/9]' : 'aspect-[16/10] md:aspect-[16/9]')} />
      <button type="button" onClick={() => go(-1)} className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-card hover:bg-white" aria-label={tx("Previous photo")}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button type="button" onClick={() => go(1)} className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-card hover:bg-white" aria-label={tx("Next photo")}>
        <ChevronRight className="h-5 w-5" />
      </button>
      <div className="absolute bottom-3 left-3 rounded-md bg-ink-950/70 px-2 py-1 text-xs font-medium text-white num">
        {i + 1} / {tx(count)} · {tx(label(i))}
      </div>
      {!tall && (
        <button type="button" onClick={() => setFull(true)} className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-md bg-white/90 px-2 py-1 text-xs font-semibold text-ink-900 hover:bg-white">
          <Expand className="h-3.5 w-3.5" />{tx(" Full screen")}</button>
      )}
    </div>
  );
  const Thumbs = () => (
    <div className="mt-2.5 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
      {tx(Array.from({ length: count }, (_, k) => (
        <button
          key={k}
          type="button"
          onClick={() => setI(k)}
          className={cn('overflow-hidden rounded-lg ring-2 ring-offset-1 transition', k === i ? 'ring-accent-500' : 'ring-transparent opacity-80 hover:opacity-100')}
          aria-label={tx("Show {label}", {
            label: label(k)
          })}
        >
          <CarImage vehicle={vehicle} index={k} className="aspect-[4/3] w-full" />
        </button>
      )))}
    </div>
  );
  const tintName = COLORS.find((c) => c.hex === tint)?.name || vehicle.color;
  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-mist-100 p-0.5" role="tablist" aria-label={tx("Gallery mode")}>
          {[
            ['photos', 'Photos', Images],
            ['turn', '360° turn', Rotate3d],
          ].map(([k, l, I]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors', mode === k ? 'bg-white text-ink-900 shadow-card' : 'text-mist-600 hover:text-ink-900')}>
              <I className="h-3.5 w-3.5" /> {tx(l)}
            </button>
          ))}
        </div>
        {mode === 'turn' && <ColorSwatches value={tint} onChange={setTint} size="sm" />}
      </div>
      {mode === 'turn' ? (
        <div>
          <Turntable vehicle={{ ...vehicle, colorHex: tint }} className="aspect-[16/10] w-full rounded-xl md:aspect-[16/9]" />
          <p className="mt-2 text-xs text-mist-500">
            {tint === vehicle.colorHex ? tx("Shown in {color}, the colour of this {vehicleNoun}.", {
              color: vehicle.color,
              vehicleNoun: vehicleNoun(vehicle)
            }) : tx(
              "Previewing {tintName}. This {vehicleNoun} is {color}; the preview is only a guide.",
              {
                tintName,
                vehicleNoun: vehicleNoun(vehicle),
                color: vehicle.color
              }
            )}
          </p>
        </div>
      ) : (
        <>
          <Main />
          <Thumbs />
        </>
      )}
      {!photos && mode === 'photos' && <p className="mt-2 text-xs text-mist-500">{tx(
        "Illustrated preview. The seller's own photos replace these once uploaded."
      )}</p>}
      <Modal open={full} onClose={() => setFull(false)} title={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} size="xl">
        <Main tall />
        <Thumbs />
      </Modal>
    </div>
  );
}
