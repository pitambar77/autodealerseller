import { tx } from '@/i18n';
import { useMemo } from 'react';
import { Link } from '@/lib/router';
import { AlertTriangle, Car, Clock, CreditCard, Eye, Inbox, Package, Plus, Radio, Wallet } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Alert, Button, KpiCard, PageHeader, Section, StatusBadge } from '../../components/ui';
import { AreaTrend, Bars, bucket } from '../../components/charts/Charts';
import { vehicleTitle } from '../../components/vehicle/VehicleCard';
import { CarImage } from '../../components/vehicle/CarArt';
import { ago, date, num, tzs, tzsShort } from '../../utils/format';
import { packSummary } from '../../utils/packs';

/** Builds the KPI + chart data every seller-side dashboard needs. */
export function useSellerStats() {
  const { state, me } = useStore();
  return useMemo(() => {
    const mine = state.vehicles.filter((v) => v.sellerId === me.id);
    const ids = new Set(mine.map((v) => v.id));
    const enq = state.enquiries.filter((e) => ids.has(e.vehicleId));
    const pays = state.payments.filter((p) => p.userId === me.id);
    const live = mine.filter((v) => v.status === 'live');
    const weekly = bucket(enq, {
      getDate: (e) => e.createdAt,
      n: 8,
      unit: 'week',
      reducers: { enquiries: (l) => l.length },
    }).map((r, i, arr) => ({ ...r, views: Math.round((live.reduce((s, v) => s + v.views, 0) / 30) * (0.7 + 0.22 * Math.sin(i * 1.4) + (i / arr.length) * 0.45)) }));
    const perf = live
      .map((v) => ({ label: `${v.model} ’${String(v.year).slice(2)}`, views: v.views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 6);
    return {
      mine,
      live,
      enq,
      pays,
      weekly,
      perf,
      views: mine.reduce((n, v) => n + (Number(v.views) || 0), 0),
      pendingVerification: live.filter((v) => v.verification !== 'verified').length,
      newEnq: enq.filter((e) => e.status === 'new').length,
      spend: pays.filter((p) => p.status === 'success').reduce((s, p) => s + p.total, 0),
      attention: mine.filter((v) => ['draft', 'pending_payment', 'blocked_duplicate', 'suspended'].includes(v.status)),
    };
  }, [state.vehicles, state.enquiries, state.payments, me.id]);
}

export function AttentionList({ items, base }) {
  if (!items.length) return null;
  const msg = {
    draft: 'Draft — finish details and pay to publish',
    pending_payment: 'Not live — payment needed',
    blocked_duplicate: 'Blocked — duplicate registration or VIN',
    suspended: 'Suspended by AutoDealer — contact support',
  };
  return (
    <Section title={tx("Needs your attention")} description={tx("These listings aren't visible to buyers yet.")} bodyClass="p-0">
      <ul className="divide-y divide-mist-100">
        {items.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <CarImage vehicle={v} view="side" className="h-10 w-16 shrink-0 rounded" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{tx(vehicleTitle(v))}</p>
              <p className="text-[12.5px] text-mist-500">{tx(msg[v.status])}</p>
            </div>
            <StatusBadge status={v.status} />
            {['draft', 'pending_payment'].includes(v.status) ? (
              <Button size="sm" to={`/checkout/${v.id}`} icon={CreditCard}>{tx("Pay & publish")}</Button>
            ) : v.status === 'blocked_duplicate' ? (
              <Button size="sm" variant="secondary" to={`${base}/vehicles/${v.id}/edit`}>{tx("Fix details")}</Button>
            ) : (
              <Button size="sm" variant="secondary" to="/support">{tx("Support")}</Button>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default function DealerDashboard() {
  const { state, me } = useStore();
  const s = useSellerStats();
  const docOk = me.docStatus === 'verified';
  const activity = [
    ...s.enq.slice(0, 6).map((e) => ({ id: e.id, at: e.createdAt, icon: Inbox, text: tx("{buyerName} enquired about {vehicleTitle}", {
      buyerName: e.buyerName,
      vehicleTitle: vehicleTitle(state.vehicles.find((v) => v.id === e.vehicleId) || {})
    }), to: '/dealer/enquiries' })),
    ...s.pays.slice(0, 4).map((p) => ({ id: p.id, at: p.createdAt, icon: CreditCard, text: tx("Payment {id} {v1} · {tzs}", {
      id: p.id,
      v1: p.status === 'success' ? tx("succeeded") : p.status,
      tzs: tzs(p.total)
    }), to: '/payments' })),
  ]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 7);

  const pack = packSummary(me);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={tx(me.business)}
        title={tx("Good to see you, {v0}", {
          v0: me.name.split(' ')[0]
        })}
        description={tx("Your stock, leads and spend at a glance.")}
        actions={
          <>
            <Button variant="secondary" to="/dealer/enquiries" icon={Inbox}>{tx("Enquiries")}{s.newEnq ? tx(" ({newEnq} new)", {
              newEnq: s.newEnq
            }) : ''}
            </Button>
            <Button to="/dealer/vehicles/new" icon={Plus}>{tx("Add vehicle")}</Button>
          </>
        }
      />
      {!docOk && (
        <Alert tone="warn" icon={AlertTriangle} title={tx("Business documents not verified yet")} action={<Button size="sm" variant="secondary" to="/dealer/documents">{tx("Review documents")}</Button>}>{tx(
          "Your listings can go live, but they won't show the \"Documents verified\" badge until we verify your business certificate."
        )}</Alert>
      )}
      {pack.listings + pack.featured > 0 && (
        <Alert tone="success" icon={Package} title={tx("{name}: {listings} listing credit{v2} left", {
          name: pack.name,
          listings: pack.listings,
          v2: pack.listings === 1 ? '' : 's'
        })} action={<Button size="sm" to="/dealer/vehicles/new" icon={Plus}>{tx("Add vehicle")}</Button>}>{tx("New listings go live with a credit, with nothing to pay")}{pack.featured ? tx(", and you have {featured} featured slot{v1} to boost live listings", {
          featured: pack.featured,
          v1: pack.featured === 1 ? '' : 's'
        }) : ''}.{pack.expiresAt ? tx(" Use them by {date}.", {
          date: date(pack.expiresAt)
        }) : ''}
        </Alert>
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <KpiCard label={tx("Total listings")} value={s.mine.length} icon={Car} sub={tx("{length} sold", {
          length: s.mine.filter((v) => v.status === 'sold').length
        })} />
        <KpiCard label={tx("Listing views")} value={num(s.views)} icon={Eye} sub={tx("live count")} />
        <KpiCard label={tx("Active (live)")} value={s.live.length} icon={Radio} tone="green" trend={12} sub={tx("vs last month")} />
        <KpiCard label={tx("Pending verification")} value={s.pendingVerification} icon={Clock} tone="amber" sub={tx("live, docs in review")} />
        <KpiCard label={tx("Enquiries")} value={s.enq.length} icon={Inbox} trend={8} sub={tx("{newEnq} new", {
          newEnq: s.newEnq
        })} />
        <KpiCard label={tx("Listing expenses")} value={tzsShort(s.spend)} icon={Wallet} tone="dark" sub={tx("all time, incl. VAT")} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Section title={tx("Views and enquiries")} description={tx("Last 8 weeks across all live listings · enquiries on the right axis")}>
          <AreaTrend data={s.weekly} series={[{ key: 'views', name: 'Listing views' }, { key: 'enquiries', name: 'Enquiries', axis: 'right', color: '#1A9C8C' }]} />
        </Section>
        <Section title={tx("Top listings by views")} description={tx("Your six most-viewed live listings")}>
          <Bars data={s.perf} layout="vertical" series={[{ key: 'views', name: 'Views' }]} height={260} />
        </Section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <AttentionList items={s.attention} base="/dealer" />
        <Section title={tx("Recent activity")} bodyClass="p-0" className={s.attention.length ? '' : 'xl:col-span-2'}>
          <ul className="divide-y divide-mist-100">
            {activity.map((a) => (
              <li key={a.id}>
                <Link to={a.to} className="flex items-center gap-3 px-5 py-3 hover:bg-mist-50">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mist-100 text-mist-600">
                    <a.icon className="h-4 w-4" />
                  </span>
                  <p className="min-w-0 flex-1 truncate text-sm text-ink-800">{tx(a.text)}</p>
                  <span className="shrink-0 text-[12px] text-mist-500">{tx(ago(a.at))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <Section title={tx("Stock value")} description={tx("Asking price of live listings")}>
        <p className="font-display text-3xl font-bold num">{tzs(s.live.reduce((t, v) => t + v.price, 0))}</p>
        <p className="mt-1 text-sm text-mist-500">{tx("across ")}{tx(s.live.length)}{tx(" live vehicles · average ")}{tzs(s.live.length ? s.live.reduce((t, v) => t + v.price, 0) / s.live.length : 0)}
        </p>
      </Section>
    </div>
  );
}
