import { tx } from '@/i18n';
import { OfferPriceInline, OfferRibbon } from './OfferPrice';
import { Link } from '@/lib/router';
import { isFeatured } from '../../utils/featured';
import { Container, Fuel, Gauge, GitCompareArrows, Heart, MapPin, Settings2, Star, Zap } from 'lucide-react';
import { CarImage } from './CarArt';
import { VerificationBadge } from '../ui';
import { useStore } from '../../store/AppStore';
import { useToast } from '../ui/Toast';
import { cn, km, tzs } from '../../utils/format';
import { useTilt } from '../interactive/Interactive';
import { categoryOf, compareMessage, keySpecs, typeOf, usageText, vehiclePath } from '../../data/vehicleTypes';
import { formatSpec } from '../../data/specFields';
import { SellerTypeTag } from './SellerTypeTag';
import { BusinessLogo } from '../ui/Logo';

export function vehicleTitle(v) {
  // Drafts may not have every detail yet.
  return [v?.year, v?.make, v?.model].filter(Boolean).join(' ') || 'Untitled draft';
}

export { SellerTypeTag };

export function VehicleCard({ vehicle: v, layout = 'grid', onRemove, actions }) {
  const { state, toggleSaved, toggleCompare } = useStore();
  const toast = useToast();
  const tilt = useTilt(layout === 'row' ? 3 : 6);
  const saved = state.saved.includes(v.id);
  const comparing = state.compare.includes(v.id);
  // Dealers' and agents' business logo, shown next to the seller label.
  const sellerLogo = v.sellerRole === 'dealer' || v.sellerRole === 'agent' ? state.users.find((u) => u.id === v.sellerId && u.logo) : null;
  const category = categoryOf(v);
  const T = typeOf(v);
  const onCompare = (e) => {
    e.preventDefault();
    const m = compareMessage(toggleCompare(v.id), v);
    toast(m.text, { tone: m.tone });
  };
  const onSave = (e) => {
    e.preventDefault();
    toggleSaved(v.id);
    toast(saved ? 'Removed from your shortlist' : 'Saved to your shortlist', { tone: saved ? 'info' : 'success' });
  };
  return (
    <article {...tilt} className={cn('card tilt group relative flex min-w-0 overflow-hidden hover:shadow-lift', layout === 'row' ? 'flex-col sm:flex-row' : 'flex-col')}>
      <Link to={`${vehiclePath(v)}`} className={cn('relative block shrink-0 overflow-hidden', layout === 'row' ? 'sm:w-64' : '')} aria-label={tx("View {vehicleTitle}", {
        vehicleTitle: vehicleTitle(v)
      })}>
        <CarImage vehicle={v} className={cn('w-full transition-transform duration-500 ease-out group-hover:scale-[1.06]', layout === 'row' ? 'aspect-[16/10] sm:h-full' : 'aspect-[16/10]')} view="side" />
        <div className="absolute left-2.5 top-2.5 flex gap-1.5">
          {isFeatured(v) && (
            <span className="inline-flex items-center gap-1 rounded-md bg-ink-900/90 px-1.5 py-0.5 text-[11px] font-bold text-white">
              <Star className="h-3 w-3 fill-amber-300 text-amber-300" />{tx(" Featured")}</span>
          )}
          {v.condition !== 'Used' && <span className="rounded-md bg-white/95 px-1.5 py-0.5 text-[11px] font-bold text-ink-900 shadow-card">{v.condition === 'New' ? tx("New") : tx("Certified")}</span>}
          <OfferRibbon v={v} className="rounded-md" />
        </div>
        {category !== 'car' && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-ink-900/85 px-1.5 py-0.5 text-[11px] font-bold text-white backdrop-blur">
            <T.icon className="h-3.5 w-3.5" /> {tx(T.label)}
          </span>
        )}
      </Link>
      <div className="absolute right-2.5 top-2.5 flex gap-1.5">
        <button type="button" onClick={onCompare} aria-pressed={comparing} aria-label={tx("Compare")} title={tx("Compare")} className={cn('flex h-8 w-8 items-center justify-center rounded-full shadow-card backdrop-blur', comparing ? 'bg-accent-600 text-white' : 'bg-white/90 text-ink-800 hover:bg-white')}>
          <GitCompareArrows className="h-4 w-4" />
        </button>
        <button type="button" onClick={onSave} aria-pressed={saved} aria-label={saved ? tx("Remove from saved") : tx("Save {noun}", {
          noun: T.noun
        })} title={tx("Save")} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-card backdrop-blur hover:bg-white">
          <Heart className={cn('h-4 w-4', saved ? 'fill-bad-600 text-bad-600' : 'text-ink-800')} />
        </button>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-4">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            {sellerLogo && <BusinessLogo src={sellerLogo.logo} name={sellerLogo.business || sellerLogo.agency || sellerLogo.name} size={24} rounded="rounded-md" className="-my-0.5" />}
            <SellerTypeTag role={v.sellerRole} />
            <span className="flex min-w-0 items-center gap-0.5 truncate text-[12px] text-mist-500">
              <MapPin className="h-3 w-3 shrink-0" />
              {tx(v.city)}
            </span>
          </div>
          <Link to={`${vehiclePath(v)}`} className="block">
            <h3 className="truncate text-[15.5px] font-bold leading-snug group-hover:text-accent-700" style={{ fontStretch: '104%' }}>
              {tx(vehicleTitle(v))}
            </h3>
          </Link>
          <p className="truncate text-[13px] text-mist-500">{tx(v.variant)}</p>
        </div>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-mist-600">
          <li className="flex items-center gap-1 num">
            <Gauge className="h-3.5 w-3.5 text-mist-400" />
            {tx(usageText(v))}
          </li>
          {/* The category's first two specifications (Admin → Categories), or fuel and gearbox */}
          {tx((() => {
            const facts = keySpecs(typeOf(v))
              .map((k) => [k, formatSpec(k, v.specs?.[k], v)])
              .filter(([, x]) => x);
            const list = facts.length ? facts : [['fuel', v.fuel], ['transmission', v.transmission]];
            return list.slice(0, 2).map(([k, text]) => (
              <li key={k} className="flex items-center gap-1 num">
                {k === 'fuel' || k === 'engineCc' ? v.fuel === 'Electric' ? <Zap className="h-3.5 w-3.5 text-mist-400" /> : <Fuel className="h-3.5 w-3.5 text-mist-400" /> : k === 'payloadT' || k === 'operatingWeightT' ? <Container className="h-3.5 w-3.5 text-mist-400" /> : <Settings2 className="h-3.5 w-3.5 text-mist-400" />}
                {k === 'payloadT' ? tx("{payloadT} t payload", {
                  payloadT: v.specs.payloadT
                }) : tx(text)}
              </li>
            ));
          })())}
        </ul>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1.5 pt-1">
          <p className="font-display text-sm font-bold text-ink-900 num" style={{ fontStretch: '110%' }}>
            <OfferPriceInline v={v} className="whitespace-nowrap" />
          </p>
          <VerificationBadge status={v.verification} size="sm" />
        </div>
        {(actions || onRemove) && <div className="flex gap-2 border-t border-mist-100 pt-3">{tx(actions)}{onRemove && <button type="button" onClick={onRemove} className="btn btn-sm btn-ghost text-bad-600">{tx("Remove")}</button>}</div>}
      </div>
    </article>
  );
}
