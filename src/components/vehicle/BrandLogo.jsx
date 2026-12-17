import { tx } from '@/i18n';
// Brand logo tile for a vehicle make. Where the logo comes from, in order:
//   1. a logo uploaded in Admin → Website content → Brand logos (state.config.brandLogos);
//   2. a built-in file in /public/brands (from the open-source car-logos-dataset);
//   3. the brand's initials, so new brands never break the layout.
// (The logos themselves are trademarks of their owners.)
import { useState } from 'react';
import { useStore } from '../../store/AppStore';
import { cn } from '../../utils/format';

const LOGOS = {
  'Maruti Suzuki': 'maruti-suzuki',
  Suzuki: 'maruti-suzuki',
  Hyundai: 'hyundai',
  Tata: 'tata',
  Mahindra: 'mahindra',
  Honda: 'honda',
  Toyota: 'toyota',
  Kia: 'kia',
  MG: 'mg',
  Skoda: 'skoda',
  Volkswagen: 'volkswagen',
  BMW: 'bmw',
  'Mercedes-Benz': 'mercedes-benz',
  KTM: 'ktm',
  Eicher: 'eicher',
  BharatBenz: 'bharatbenz',
  Isuzu: 'isuzu',
  'Mitsubishi Fuso': 'mitsubishi-fuso',
  Sinotruk: 'sinotruk',
  Scania: 'scania',
};

/** The built-in logo file for a make (null when there is none). */
export const builtInBrandLogo = (make) => (LOGOS[make] ? `/brands/${LOGOS[make]}.png` : null);
/** The logo to show: the admin's upload, else the built-in file. */
export const brandLogoSrc = (make, uploaded = {}) => uploaded?.[make] || builtInBrandLogo(make);

const initials = (make = '') =>
  make
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** White tile (also in dark mode, so every logo stays legible). size: 'sm' | 'md' | 'lg'. */
export function BrandLogo({ make, size = 'md', className }) {
  const { state } = useStore();
  const src = brandLogoSrc(make, state.config.brandLogos);
  const [failedSrc, setFailedSrc] = useState(null);
  const failed = failedSrc === src;
  const box = { sm: 'h-9 w-12', md: 'h-12 w-16', lg: 'h-16 w-24' }[size];
  return (
    <span className={cn('keep-light flex shrink-0 items-center justify-center rounded-lg bg-[#fff] p-1.5', box, className)}>
      {src && !failed ? (
        <img key={src} src={src} alt={tx("{make} logo", {
          make
        })} loading="lazy" onError={() => setFailedSrc(src)} className="max-h-full max-w-full object-contain" />
      ) : (
        <span className="font-display text-[15px] font-extrabold text-[#13282D]" aria-hidden="true">
          {initials(make)}
        </span>
      )}
    </span>
  );
}
