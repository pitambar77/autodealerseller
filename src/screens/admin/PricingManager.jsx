// Admin → Configuration → Packages & prices: the listing packages each seller type can buy (price, days
// listed, featured days, packs of several listings), the "Feature this listing" boost and the VAT rate.
// Checkout, the How it works page, the home page and dealer sign-up all read these.
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Sparkles, Tag, Trash2 } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { api } from '../../lib/api';
import { usePricing } from '../../lib/pricing';
import { Alert, Badge, Button, Checkbox, ConfirmDialog, Field, IconButton, Input, Modal, MoneyInput, Section, Select, Textarea, Toggle, useToast } from '../../components/ui';
import { PLAN_ROLES } from '../../config/site';
import { tzs } from '../../utils/format';

const ROLE_LABEL = { seller: 'Private sellers', agent: 'Agents', dealer: 'Dealers' };
const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
const num = (v) => (v === '' || v == null ? '' : String(v));

const BLANK = { name: '', role: 'seller', price: '', validityDays: '60', vehicles: '1', featuredDays: '0', featuredSlots: '0', creditDays: '180', highlight: false, enabled: true, features: '' };
const toDraft = (p) => ({ ...BLANK, ...p, price: p.price, validityDays: num(p.validityDays), vehicles: num(p.vehicles || 1), featuredDays: num(p.featuredDays || 0), featuredSlots: num(p.featuredSlots || 0), creditDays: num(p.creditDays || 180), highlight: !!p.highlight, enabled: p.enabled !== false, features: (p.features || []).join('\n') });

/** One line describing what a package gives. */
export function planSummary(p) {
  const bits = [p.vehicles > 1 ? `${p.vehicles} listings` : 'One listing', `listed ${p.validityDays} days`];
  if (p.featuredDays) bits.push(`featured ${p.featuredDays} days`);
  if (p.vehicles > 1) bits.push(`credits valid ${p.creditDays || 180} days`, `${p.featuredSlots || 0} featured slot${p.featuredSlots === 1 ? '' : 's'}`);
  return bits.join(' · ');
}

function PlanEditor({ plan, role, vatOf, onClose, onSaved }) {
  const toast = useToast();
  const [d, setD] = useState(() => (plan ? toDraft(plan) : { ...BLANK, role }));
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, v) => {
    setD((x) => ({ ...x, [k]: v }));
    if (err[k]) setErr((x) => ({ ...x, [k]: undefined }));
  };
  const pack = Number(d.vehicles) > 1;
  const save = async () => {
    const e = {};
    if (d.name.trim().length < 2) e.name = 'Give the package a name';
    if (d.price === '' || d.price == null) e.price = 'Enter the price (0 for a free package)';
    if (!(Number(d.validityDays) >= 7 && Number(d.validityDays) <= 365)) e.validityDays = '7–365 days';
    if (!(Number(d.vehicles) >= 1 && Number(d.vehicles) <= 100)) e.vehicles = '1–100';
    if (!(Number(d.featuredDays) >= 0 && Number(d.featuredDays) <= 90)) e.featuredDays = '0–90 days';
    if (lines(d.features).length > 8) e.features = 'Up to 8 features';
    setErr(e);
    if (Object.keys(e).length) return;
    const body = {
      name: d.name.trim(),
      role: d.role,
      price: Number(d.price),
      validityDays: Number(d.validityDays),
      vehicles: Number(d.vehicles),
      featuredDays: Number(d.featuredDays || 0),
      featuredSlots: pack ? Number(d.featuredSlots || 0) : 0,
      creditDays: pack ? Number(d.creditDays || 180) : 180,
      highlight: d.highlight,
      enabled: d.enabled,
      features: lines(d.features),
    };
    setBusy(true);
    try {
      const r = plan ? await api('PATCH', `/admin/pricing/plans/${plan.id}`, body) : await api('POST', '/admin/pricing/plans', body);
      onSaved(r, plan ? `${body.name} saved. New checkouts use it now.` : `${body.name} added.`);
      onClose();
    } catch (x) {
      setErr({ form: x.message, ...(x.fields || {}) });
      toast(x.message, { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };
  const price = Number(d.price) || 0;
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={plan ? `Edit ${plan.name}` : 'Add a listing package'}
      description="Changes apply to new checkouts. Earlier payments keep what they bought."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : plan ? 'Save package' : 'Add package'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {err.form && <Alert tone="error">{err.form}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Package name" htmlFor="pl-name" error={err.name} required>
            <Input id="pl-name" maxLength={40} value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Agent Listing + Featured" error={err.name} />
          </Field>
          <Field label="Who can buy it" htmlFor="pl-role">
            <Select id="pl-role" value={d.role} onChange={(e) => set('role', e.target.value)} options={PLAN_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} disabled={!!plan} />
          </Field>
          <Field label="Price before VAT" htmlFor="pl-price" error={err.price} hint={price ? `${tzs(price + vatOf(price))} with VAT` : 'Enter 0 for a free package'} required>
            <MoneyInput id="pl-price" value={d.price} onValueChange={(v) => set('price', v)} error={err.price} />
          </Field>
          <Field label="Days listed" htmlFor="pl-days" error={err.validityDays}>
            <Input id="pl-days" type="number" min={7} max={365} suffix="days" value={d.validityDays} onChange={(e) => set('validityDays', e.target.value)} error={err.validityDays} />
          </Field>
          <Field label="Listings included" htmlFor="pl-veh" error={err.vehicles} hint={pack ? 'A pack: the first listing is published now, the rest later with no payment' : '1 = one listing'}>
            <Input id="pl-veh" type="number" min={1} max={100} value={d.vehicles} onChange={(e) => set('vehicles', e.target.value)} error={err.vehicles} />
          </Field>
          <Field label="Featured for" htmlFor="pl-feat" error={err.featuredDays} hint="0 = not featured">
            <Input id="pl-feat" type="number" min={0} max={90} suffix="days" value={d.featuredDays} onChange={(e) => set('featuredDays', e.target.value)} error={err.featuredDays} />
          </Field>
          {pack && (
            <>
              <Field label="Use the listings within" htmlFor="pl-credit" error={err.creditDays}>
                <Input id="pl-credit" type="number" min={30} max={730} suffix="days" value={d.creditDays} onChange={(e) => set('creditDays', e.target.value)} error={err.creditDays} />
              </Field>
              <Field label="Featured slots in the pack" htmlFor="pl-slots" error={err.featuredSlots} hint="Free boosts for listings in the pack">
                <Input id="pl-slots" type="number" min={0} max={100} value={d.featuredSlots} onChange={(e) => set('featuredSlots', e.target.value)} error={err.featuredSlots} />
              </Field>
            </>
          )}
        </div>
        <Field label="What's included" htmlFor="pl-features" error={err.features} hint="One per line, up to 8. Shown on the pricing page and at checkout." optional>
          <Textarea id="pl-features" rows={4} value={d.features} onChange={(e) => set('features', e.target.value)} placeholder={'Per vehicle\nListed for 60 days\nCall & chat enquiries'} error={err.features} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Checkbox id="pl-highlight" checked={d.highlight} onChange={(e) => set('highlight', e.target.checked)} label='Mark as "Most popular"' />
          <Toggle id="pl-enabled" checked={d.enabled} onChange={(v) => set('enabled', v)} label="On sale" description="Switched off: hidden from checkout and the pricing page" />
        </div>
      </div>
    </Modal>
  );
}

function BoostEditor({ boost, onSaved }) {
  const toast = useToast();
  const initial = () => ({ name: boost.name, price: boost.price, featuredDays: String(boost.featuredDays), features: (boost.features || []).join('\n') });
  const [d, setD] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  useEffect(() => setD(initial()), [boost.name, boost.price, boost.featuredDays, (boost.features || []).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify(d) !== JSON.stringify(initial());
  const save = async () => {
    setBusy(true);
    try {
      const r = await api('PUT', '/admin/pricing/boost', { name: d.name.trim(), price: Number(d.price), featuredDays: Number(d.featuredDays), features: lines(d.features) });
      setErr({});
      onSaved(r, 'Featured boost saved.');
    } catch (x) {
      setErr({ form: x.message, ...(x.fields || {}) });
      toast(x.message, { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-xl border border-mist-200 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink-900"><Sparkles className="h-4 w-4 text-accent-600" /> Featured boost</p>
      <p className="mt-0.5 text-[13px] text-mist-500">Bought for a listing that is already live, by any seller type. Buying again extends it.</p>
      {err.form && <Alert tone="error" className="mt-3">{err.form}</Alert>}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Field label="Name" htmlFor="bo-name">
          <Input id="bo-name" maxLength={40} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </Field>
        <Field label="Price before VAT" htmlFor="bo-price">
          <MoneyInput id="bo-price" value={d.price} onValueChange={(v) => setD({ ...d, price: v })} />
        </Field>
        <Field label="Featured for" htmlFor="bo-days">
          <Input id="bo-days" type="number" min={1} max={90} suffix="days" value={d.featuredDays} onChange={(e) => setD({ ...d, featuredDays: e.target.value })} />
        </Field>
      </div>
      <Field label="What's included" htmlFor="bo-features" hint="One per line" className="mt-3" optional>
        <Textarea id="bo-features" rows={3} value={d.features} onChange={(e) => setD({ ...d, features: e.target.value })} />
      </Field>
      <div className="mt-3 flex justify-end gap-2">
        {dirty && <Button variant="ghost" size="sm" onClick={() => setD(initial())}>Reset</Button>}
        <Button size="sm" onClick={save} disabled={!dirty || busy}>{busy ? 'Saving…' : 'Save boost'}</Button>
      </div>
    </div>
  );
}

export default function PricingManager() {
  const { state, setConfig } = useStore();
  const toast = useToast();
  const pricing = usePricing();
  const [role, setRole] = useState('seller');
  const [editing, setEditing] = useState(null); // plan, or {} for a new one
  const [deleting, setDeleting] = useState(null);
  const [vat, setVat] = useState(String(pricing.vatPercent));
  const [busy, setBusy] = useState(false);
  useEffect(() => setVat(String(pricing.vatPercent)), [pricing.vatPercent]);

  const apply = (r, msg) => {
    setConfig({ ...state.config, pricing: r.pricing, featuredDays: r.config?.featuredDays ?? state.config.featuredDays });
    if (msg) toast(msg);
  };
  const run = async (p, msg) => {
    setBusy(true);
    try {
      apply(await p, msg);
      return true;
    } catch (x) {
      toast(x.message, { tone: 'error' });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const rolePlans = pricing.plans.filter((p) => p.role === role);
  const move = (p, dir) => {
    // Reorder within this seller type; other types keep their places.
    const ids = pricing.plans.map((x) => x.id);
    const mine = rolePlans.map((x) => x.id);
    const i = mine.indexOf(p.id);
    const j = i + dir;
    if (j < 0 || j >= mine.length) return;
    const a = ids.indexOf(mine[i]);
    const b = ids.indexOf(mine[j]);
    [ids[a], ids[b]] = [ids[b], ids[a]];
    run(api('POST', '/admin/pricing/plans/reorder', { ids }));
  };

  return (
    <Section
      title={<span className="flex items-center gap-2"><Tag className="h-4 w-4" /> Packages & prices</span>}
      description="What private sellers, agents and dealers pay to publish and feature listings. Used by checkout, the pricing page and dealer sign-up."
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div role="tablist" aria-label="Seller type" className="inline-flex rounded-lg bg-mist-100 p-1">
            {PLAN_ROLES.map((r) => (
              <button
                key={r}
                role="tab"
                type="button"
                aria-selected={role === r}
                onClick={() => setRole(r)}
                className={`rounded-md px-3 py-1.5 text-[13px] font-semibold ${role === r ? 'bg-white text-ink-900 shadow-sm' : 'text-mist-600 hover:text-ink-900'}`}
              >
                {ROLE_LABEL[r]} <span className="text-mist-400">{pricing.plans.filter((p) => p.role === r).length}</span>
              </button>
            ))}
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(api('PUT', '/admin/pricing/vat', { percent: vat }), `VAT set to ${vat}%. New checkouts use it now.`);
            }}
          >
            <Field label="VAT" htmlFor="pl-vat" className="w-28">
              <Input id="pl-vat" type="number" min={0} max={50} step="0.01" suffix="%" value={vat} onChange={(e) => setVat(e.target.value)} />
            </Field>
            <Button type="submit" size="sm" variant="secondary" disabled={busy || vat === String(pricing.vatPercent) || vat === ''}>Save VAT</Button>
          </form>
        </div>

        <ul className="divide-y divide-mist-100 rounded-xl border border-mist-200" aria-label={`${ROLE_LABEL[role]} packages`}>
          {rolePlans.map((p, i) => (
            <li key={p.id} className={`flex flex-wrap items-center gap-3 p-3.5 ${p.enabled ? '' : 'bg-mist-50'}`}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-900">
                  {p.name}
                  {p.highlight && <Badge tone="blue">Most popular</Badge>}
                  {p.vehicles > 1 && <Badge tone="info">Pack</Badge>}
                  {!p.enabled && <Badge>Off sale</Badge>}
                </p>
                <p className="text-[12.5px] text-mist-500">{planSummary(p)}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold num">{p.price ? tzs(p.price) : 'Free'}</p>
                {p.price > 0 && <p className="text-[12px] text-mist-500 num">{tzs(p.price + pricing.vatOf(p.price))} with VAT</p>}
              </div>
              <div className="flex items-center gap-1">
                <IconButton icon={p.enabled ? EyeOff : Eye} label={`${p.enabled ? 'Take off sale' : 'Put on sale'}: ${p.name}`} disabled={busy} onClick={() => run(api('PATCH', `/admin/pricing/plans/${p.id}`, { enabled: !p.enabled }), p.enabled ? `${p.name} is off sale.` : `${p.name} is on sale.`)} />
                <IconButton icon={ArrowUp} label={`Move ${p.name} up`} disabled={busy || i === 0} onClick={() => move(p, -1)} />
                <IconButton icon={ArrowDown} label={`Move ${p.name} down`} disabled={busy || i === rolePlans.length - 1} onClick={() => move(p, 1)} />
                <IconButton icon={Pencil} label={`Edit ${p.name}`} onClick={() => setEditing(p)} />
                <IconButton icon={Trash2} label={`Delete ${p.name}`} disabled={busy} onClick={() => setDeleting(p)} />
              </div>
            </li>
          ))}
          {!rolePlans.length && <li className="p-4 text-sm text-mist-500">No packages for {ROLE_LABEL[role].toLowerCase()} yet.</li>}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12.5px] text-mist-500">The first package on sale is shown on the home page. Each seller type needs at least one package on sale.</p>
          <Button size="sm" icon={Plus} onClick={() => setEditing({})}>Add package for {ROLE_LABEL[role].toLowerCase()}</Button>
        </div>

        <BoostEditor boost={pricing.boost} onSaved={apply} />
      </div>

      {editing && <PlanEditor plan={editing.id ? editing : null} role={role} vatOf={pricing.vatOf} onClose={() => setEditing(null)} onSaved={apply} />}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        tone="danger"
        title={`Delete ${deleting?.name}?`}
        message="It disappears from checkout and the pricing page. A package that has already been bought can't be deleted: take it off sale instead."
        confirmLabel="Delete package"
        onConfirm={() => run(api('DELETE', `/admin/pricing/plans/${deleting.id}`), `${deleting.name} deleted.`)}
      />
    </Section>
  );
}
