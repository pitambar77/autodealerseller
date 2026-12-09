import { tx } from '@/i18n';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from '@/lib/router';
import { ArrowRight, CalendarDays, Car, Check, Container, ExternalLink, LayoutGrid, Fuel, Gauge, GitCompareArrows, Heart, MapPin, MessageSquare, Palette, Phone, Settings2, ShieldCheck, Users } from 'lucide-react';
import { useStore, isPublic } from '../../store/AppStore';
import { Alert, Breadcrumbs, Button, CopyText, EmptyState, Plate, Section, StatusBadge, VerificationBadge, useToast, BusinessLogo } from '../../components/ui';
import { Gallery } from '../../components/vehicle/Gallery';
import { ShareButton } from '../../components/vehicle/ShareButton';
import { OfferPanel, OfferPriceInline } from '../../components/vehicle/OfferPrice';
import { EmiWidget } from '../../components/vehicle/EmiWidget';
import { EnquiryForm } from '../../components/vehicle/EnquiryForm';
import { VehicleCard, vehicleTitle } from '../../components/vehicle/VehicleCard';
import { SimilarComparison } from '../../components/vehicle/SimilarComparison';
import { SELLER_TYPE, sellerName, sellerPath, useSellerListings } from './SellerListings';
import { cn, date, km, tzs, num } from '../../utils/format';
import { bodyTitle, categoryFromPath, categoryOf, compareMessage, keySpecs, typeOf, usageShort, usageText, vehicleNoun, vehiclePath } from '../../data/vehicleTypes';
import { SPEC_FIELDS, formatSpec } from '../../data/specFields';
import { SellerTypeTag } from '../../components/vehicle/SellerTypeTag';



export function SellerCard({ vehicle: v, seller, compact }) {
  const [reveal, setReveal] = useState(false);
  const listings = useSellerListings(v.sellerId);
  const others = listings.filter((x) => x.id !== v.id).length;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <BusinessLogo src={seller?.logo} name={seller?.business || seller?.agency || seller?.name} size={48} rounded="rounded-xl" />
        <div className="min-w-0">
          <Link to={`${sellerPath(v.sellerRole, v.sellerId)}?from=${v.id}`} className="block truncate font-bold text-ink-900 hover:text-accent-700">
            {tx(seller?.business) || tx(seller?.agency) || tx(seller?.name)}
          </Link>
          <p className="mt-0.5">
            <SellerTypeTag role={v.sellerRole} size="md" long />
          </p>
        </div>
      </div>
      {!compact && (
        <ul className="space-y-1.5 text-[13px] text-mist-600">
          <li className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-mist-400" />{tx("Seller documents: ")}<StatusBadge status={seller?.docStatus === 'verified' ? 'verified' : seller?.docStatus === 'not_submitted' ? 'not_submitted' : 'pending'} />
          </li>
          <li className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-mist-400" />{tx(" On AutoDealer since ")}{tx(date(seller?.registeredAt, { month: 'short', year: 'numeric' }))}
          </li>
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="dark" icon={Phone} onClick={() => setReveal(true)}>
          {reveal ? tx("Number shown") : tx("Call seller")}
        </Button>
        <Button variant="secondary" icon={MessageSquare} to={`${vehiclePath(v)}/contact`}>{tx("Message")}</Button>
      </div>
      {reveal && (
        <div className="flex items-center justify-between rounded-lg bg-mist-50 px-3 py-2.5">
          <a href={`tel:${seller?.phone?.replace(/\s/g, '')}`} className="font-mono text-[15px] font-semibold text-ink-900 num">
            {tx(seller?.phone)}
          </a>
          <CopyText text={tx(seller?.phone) || ''} />
        </div>
      )}
      {!compact &&
        (others > 0 ? (
          <Button variant="secondary" icon={LayoutGrid} iconRight={ArrowRight} to={`${sellerPath(v.sellerRole, v.sellerId)}?from=${v.id}`} className="w-full">{tx(others === 1 ? "See 1 more vehicle from this {seller}" : "See {n} more vehicles from this {seller}", { n: others, seller: tx(SELLER_TYPE[v.sellerRole]?.label.toLowerCase() || 'seller') })}
          </Button>
        ) : (
          <Link to={`${sellerPath(v.sellerRole, v.sellerId)}?from=${v.id}`} className="block text-center text-[13px] font-semibold text-mist-600 hover:text-accent-700">{tx("View seller profile · nothing else listed")}</Link>
        ))}
      {reveal && <p className="text-[12px] text-mist-500">{tx("Tell the seller you found the ")}{tx(typeOf(v).noun)}{tx(" on AutoDealer. Never pay a token amount before seeing the ")}{tx(typeOf(v).noun)}{tx(" and its RC.")}</p>}
    </div>
  );
}

export default function VehicleDetails() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const { state, me, role, vehicle, user, pushRecent, bumpViews, toggleSaved, toggleCompare, fetchVehicle } = useStore();
  const toast = useToast();
  const v = vehicle(id);
  const seller = v ? user(v.sellerId) : null;
  // Sold or expired listings aren't in the marketplace data: ask the API for them.
  const [looking, setLooking] = useState(!v);
  useEffect(() => {
    if (vehicle(id)) return setLooking(false);
    let live = true;
    setLooking(true);
    fetchVehicle(id)
      .catch(() => {})
      .finally(() => live && setLooking(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (v && isPublic(v)) {
      pushRecent(v.id);
      // One view per visitor per browser session; the seller and admins looking don't count.
      let seen = [];
      try {
        seen = JSON.parse(sessionStorage.getItem('autodealer-viewed') || '[]');
      } catch {
        /* ignore */
      }
      if (v.sellerId !== me?.id && role !== 'admin' && !seen.includes(v.id)) {
        bumpViews(v.id);
        try {
          sessionStorage.setItem('autodealer-viewed', JSON.stringify([...seen, v.id].slice(-200)));
        } catch {
          /* ignore */
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const similar = useMemo(() => {
    if (!v) return [];
    return state.vehicles
      .filter((x) => isPublic(x) && x.id !== v.id && categoryOf(x) === categoryOf(v) && (x.bodyType === v.bodyType || x.make === v.make))
      .sort((a, b) => Math.abs(a.price - v.price) - Math.abs(b.price - v.price))
      .slice(0, 4);
  }, [state.vehicles, v]);

  if (!v && looking) {
    return (
      <div className="container-page flex justify-center py-24">
        <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-mist-200 border-t-accent-600" role="status" aria-label={tx("Loading")} />
      </div>
    );
  }
  if (!v) {
    return (
      <div className="container-page py-16">
        <EmptyState icon={Car} title={tx("We couldn't find that vehicle")} message={tx("The link may be wrong or the listing was removed.")} action={<Button to={typeOf({ category: categoryFromPath(pathname) }).path}>{tx("Browse all ")}{tx(typeOf({ category: categoryFromPath(pathname) }).nounPlural)}</Button>} />
      </div>
    );
  }

  // One URL per listing: /cars/…, /motorcycles/… or /lorries/…
  if (categoryFromPath(pathname) !== categoryOf(v)) return <Navigate to={vehiclePath(v)} replace />;
  const T = typeOf(v);
  const category = categoryOf(v);
  const isOwner = me?.id === v.sellerId;
  if (!isPublic(v) && !isOwner && role !== 'admin') {
    return (
      <div className="container-page py-16">
        <EmptyState icon={T.icon} title={tx("This listing isn't available")} message={tx("The {vehicleTitle} is {v1}. Here are similar {nounPlural}.", {
          vehicleTitle: vehicleTitle(v),
          v1: v.status === 'sold' ? tx("sold") : tx("no longer listed"),
          nounPlural: T.nounPlural
        })} action={<Button to={`${T.path}?body=${encodeURIComponent(v.bodyType)}`}>{tx("See similar ")}{tx(bodyTitle(v.bodyType).toLowerCase())}</Button>} />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {similar.map((s) => (
            <VehicleCard key={s.id} vehicle={s} />
          ))}
        </div>
      </div>
    );
  }

  const saved = state.saved.includes(v.id);
  const comparing = state.compare.includes(v.id);
  // Key facts and the full specification table come from the category's settings (Admin → Categories).
  const [firstSpec] = keySpecs(T);
  const specs = [
    [CalendarDays, 'Model year', v.year],
    [Gauge, usageShort(T), usageText(v)],
    [Fuel, 'Fuel', v.fuel],
    firstSpec && formatSpec(firstSpec, v.specs?.[firstSpec], v) ? [Container, SPEC_FIELDS[firstSpec].label, formatSpec(firstSpec, v.specs?.[firstSpec], v)] : [Settings2, 'Transmission', v.transmission],
    [Users, 'Ownership', v.owners],
    [Palette, 'Colour', v.color],
    [MapPin, 'Location', v.city],
    [T.icon, T.bodyLabel, v.bodyType],
  ];
  const electric = v.fuel === 'Electric' && (v.specs?.rangeKm || v.specs?.batteryKwh) ? [[v.specs?.rangeKm ? 'Range' : 'Battery', v.specs?.rangeKm ? `${v.specs.rangeKm} km per charge` : `${v.specs.batteryKwh} kWh`]] : [];
  const tech = [
    ...T.specFields.map(({ key }) => [SPEC_FIELDS[key].label, formatSpec(key, v.specs?.[key], v) || '—']),
    ...electric,
    ['Transmission', v.transmission],
    ['Insurance valid until', date(v.insuranceUntil)],
    ['Condition', v.condition],
    ['Variant', v.variant],
  ];

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs items={[{ label: T.plural, to: T.path }, { label: v.make, to: `${T.path}?make=${encodeURIComponent(v.make)}` }, { label: `${v.model} ${v.year}` }]} className="mb-4" />
      {!isPublic(v) && (
        <Alert tone="warn" className="mb-4" title={tx("Preview — this listing is {v0}", {
          v0: v.status.replace(/_/g, ' ')
        })}>{tx("Only you")}{role === 'admin' ? tx(" (admin)") : ''}{tx(" can see this page. Buyers see it once the listing is live.")}</Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:gap-8">
        <div className="min-w-0 space-y-6">
          <Gallery vehicle={v} />

          {/* Mobile title block */}
          <div className="lg:hidden">
            <TitleBlock v={v} />
          </div>

          <Section title={tx("Overview")}>
            <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
              {specs.map(([Icon, k, val]) => (
                <div key={k} className="flex min-w-0 items-start gap-2.5">
                  <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-mist-400" />
                  <div className="min-w-0">
                    <p className="text-[12px] text-mist-500">{tx(k)}</p>
                    <p className="truncate text-sm font-semibold text-ink-900 num">{tx(val)}</p>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title={tx("Description")}>
            <p className="whitespace-pre-line text-[15px] leading-relaxed text-mist-700">{tx(v.description)}</p>
            {v.modifications && (
              <p className="mt-3 rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">
                <span className="font-semibold">{tx("Modifications declared: ")}</span>
                {tx(v.modifications)}
              </p>
            )}
          </Section>

          <Section title={tx("Specifications & features")}>
            <dl className="grid gap-x-8 sm:grid-cols-2">
              {tech.map(([k, val]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-mist-100 py-2.5 text-sm">
                  <dt className="text-mist-600">{tx(k)}</dt>
                  <dd className="text-right font-semibold text-ink-900 num">{tx(val)}</dd>
                </div>
              ))}
            </dl>
            {v.specs?.features?.length > 0 && (
              <ul className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {v.specs.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-mist-700">
                    <Check className="h-4 w-4 text-ok-600" /> {tx(f)}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title={tx("Registration & verification")} description={tx(
            "Check these against the RC and on the official portal before you pay anything."
          )}>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <div>
                <p className="mb-1 text-[12px] text-mist-500">{tx("Registration number")}</p>
                <Plate value={v.regNumber} />
              </div>
              <div>
                <p className="mb-1 text-[12px] text-mist-500">{tx("VIN / chassis (last 5)")}</p>
                <p className="font-mono text-sm font-semibold">•••••••••••••{v.vin.slice(-5)}</p>
              </div>
              <div>
                <p className="mb-1 text-[12px] text-mist-500">{tx("Listing")}</p>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge status={v.status} />
                  <VerificationBadge status={v.verification} />
                </div>
              </div>
            </div>
            <p className="mt-4 text-[13px] text-mist-600">{tx(
              "\"Live\" means the seller paid and the listing passed automatic checks. \"Documents verified\" means our team has reviewed the seller's papers. Neither replaces your own check of the RC."
            )}</p>
            <Button to={`/verify-vehicle?reg=${v.regNumber}`} variant="secondary" size="sm" iconRight={ExternalLink} className="mt-4">{tx("How to verify this ")}{tx(T.noun)}
            </Button>
          </Section>

          <Section title={tx("Loan estimate")} className="lg:hidden">
            <EmiWidget price={v.price} rate={state.config.defaultInterestRate} vehicleId={v.id} noun={vehicleNoun(v)} />
          </Section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <div className="card hidden p-5 lg:block">
            <TitleBlock v={v} />
          </div>
          <div className="card p-5">
            <div className="mb-4 flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={Heart}
                onClick={() => {
                  toggleSaved(v.id);
                  toast(saved ? 'Removed from your shortlist' : 'Saved to your shortlist', { tone: saved ? 'info' : 'success' });
                }}
                className={cn('flex-1', saved && 'border-bad-100 bg-bad-50 text-bad-700')}
              >
                {saved ? tx("Saved") : tx("Save")}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={GitCompareArrows}
                onClick={() => {
                  const m = compareMessage(toggleCompare(v.id), v);
                  toast(m.text, { tone: m.tone });
                }}
                className={cn('flex-1', comparing && 'border-accent-200 bg-accent-50 text-accent-700')}
              >
                {comparing ? tx("In compare") : tx("Compare")}
              </Button>
              <ShareButton className="flex-1" title={`${vehicleTitle(v)} · ${tzs(v.price)}`} text={tx(
                "Have a look at this {vehicleNoun} on AutoDealer: {vehicleTitle}, {tzs}{v3}",
                {
                  vehicleNoun: vehicleNoun(v),
                  vehicleTitle: vehicleTitle(v),
                  tzs: tzs(v.price),
                  v3: v.city ? `, ${v.city}` : ''
                }
              )} path={pathname} />
            </div>
            <SellerCard vehicle={v} seller={seller} />
          </div>
          <div className="card p-5">
            <h2 className="mb-3 text-[15px] font-bold">{tx("Send an enquiry")}</h2>
            <EnquiryForm vehicle={v} compact />
          </div>
          <div className="card hidden p-5 lg:block">
            <h2 className="mb-3 text-[15px] font-bold">{tx("Loan estimate")}</h2>
            <EmiWidget price={v.price} rate={state.config.defaultInterestRate} vehicleId={v.id} noun={vehicleNoun(v)} />
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-xl font-bold">{tx("Similar ")}{tx(T.nounPlural)}</h2>
            <Link to={`${T.path}?body=${encodeURIComponent(v.bodyType)}`} className="text-sm font-semibold text-accent-700 hover:underline">{tx("More ")}{tx(bodyTitle(v.bodyType).toLowerCase())} →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((s) => (
              <VehicleCard key={s.id} vehicle={s} />
            ))}
          </div>
        </section>
      )}

      <SimilarComparison key={v.id} vehicle={v} />

      <MoreFromSeller vehicle={v} seller={seller} />
    </div>
  );
}

/** Up to four other live cars from the same seller, plus a link to all of them. */
function MoreFromSeller({ vehicle: v, seller }) {
  const others = useSellerListings(v.sellerId).filter((x) => x.id !== v.id);
  if (!others.length) return null;
  const T = SELLER_TYPE[v.sellerRole];
  return (
    <section className="mt-12" aria-labelledby="more-seller">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SellerTypeTag role={v.sellerRole} size="md" label={tx(T?.label)} />
          <h2 id="more-seller" className="mt-1 text-xl font-bold">{tx("More from ")}{tx(sellerName(seller))}
          </h2>
          <p className="mt-1 text-sm text-mist-600">
            {tx(others.length === 1 ? "1 other vehicle for sale" : "{n} other vehicles for sale", { n: others.length })}{seller?.city ? ` · ${seller.city}` : ''}
          </p>
        </div>
        <Button variant="secondary" iconRight={ArrowRight} to={`${sellerPath(v.sellerRole, v.sellerId)}?from=${v.id}`}>{tx("See all {n} vehicles from this {seller}", { n: others.length + 1, seller: tx(T?.label.toLowerCase()) })}
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {others.slice(0, 4).map((s) => (
          <VehicleCard key={s.id} vehicle={s} />
        ))}
      </div>
    </section>
  );
}

function TitleBlock({ v }) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        <VerificationBadge status={v.verification} />
        {v.condition !== 'Used' && <span className="rounded-full bg-ink-900 px-2 py-0.5 text-[12px] font-semibold text-white">{tx(v.condition)}</span>}
      </div>
      <h1 className="text-[24px] font-bold leading-tight md:text-[26px]">{tx(vehicleTitle(v))}</h1>
      <p className="text-[14.5px] text-mist-600">
        {tx(v.variant)} · {tx(v.fuel)} · {tx(v.transmission)}
      </p>
      <p className="mt-3 font-display text-[32px] font-extrabold leading-none text-ink-900 num" style={{ fontStretch: '112%' }}>
        <OfferPriceInline v={v} />
      </p>
      <OfferPanel v={v} />
      <p className="mt-1 text-[12.5px] text-mist-500 num">{tx("Listed ")}{tx(date(v.publishedAt || v.createdAt))} · {num(v.views)}{tx(" views · ID ")}{tx(v.id.toUpperCase())}
      </p>
    </div>
  );
}
