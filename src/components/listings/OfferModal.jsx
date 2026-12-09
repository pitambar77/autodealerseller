import { tx } from '@/i18n';
// Seller: start, change or end a discount or special offer on a listing.
import { useState } from 'react';
import { Gift, Tag } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Alert, Button, Field, Input, Modal, MoneyInput, RadioCards, Segmented, Textarea, useToast } from '../ui';
import { offerOf } from '../vehicle/OfferPrice';
import { vehicleTitle } from '../vehicle/VehicleCard';
import { tzs } from '../../utils/format';

const in30 = () => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

export function OfferModal({ vehicle: v, onClose }) {
  const { setOffer, endOffer } = useStore();
  const toast = useToast();
  const current = offerOf(v);
  const base = current?.originalPrice || v.price;
  const [d, setD] = useState({
    kind: current?.kind || 'discount',
    discountType: current?.discountType || 'percent',
    value: current?.value ? String(current.value) : '',
    label: current?.label || '',
    details: current?.details || '',
    endsAt: current?.endsAt ? current.endsAt.slice(0, 10) : in30(),
    noEnd: current ? !current.endsAt : true, // new offers run until the seller ends them; an end date is optional
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const value = Number(d.value) || 0;
  const cut = d.kind === 'discount' ? (d.discountType === 'percent' ? Math.round((base * value) / 100) : Math.round(value)) : 0;
  const newPrice = base - cut;

  const save = async () => {
    setBusy(true);
    try {
      await setOffer(v.id, { kind: d.kind, discountType: d.discountType, value: d.kind === 'discount' ? value : undefined, label: d.label, details: d.details, endsAt: d.noEnd ? undefined : d.endsAt });
      toast(d.kind === 'discount' ? tx("Discount on. The price is now {tzs}; buyers who saved it are told.", {
        tzs: tzs(newPrice)
      }) : 'Special offer added to the listing.');
      onClose();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const stop = async () => {
    setBusy(true);
    try {
      await endOffer(v.id);
      toast(current?.kind === 'discount' ? tx("Offer ended. The price is back to {tzs}.", {
        tzs: tzs(base)
      }) : 'Offer ended.', { tone: 'info' });
      onClose();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={current ? tx("Change the offer") : tx("Discount or special offer")}
      description={`${vehicleTitle(v)} · ${tzs(base)}`}
      footer={
        <>
          {current && (
            <Button variant="ghost" className="mr-auto text-bad-600" onClick={stop} disabled={busy}>{tx("End offer")}</Button>
          )}
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button onClick={save} loading={busy}>
            {current ? tx("Save offer") : tx("Start offer")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {err && <Alert tone="error">{tx(err)}</Alert>}
        <RadioCards
          name="offer-kind"
          columns={2}
          value={d.kind}
          onChange={(kind) => setD({ ...d, kind })}
          options={[
            { value: 'discount', label: tx("Price discount"), description: tx("Lower the price; the old price shows struck through."), icon: Tag },
            { value: 'special', label: tx("Special offer"), description: tx("An extra, e.g. free service or insurance."), icon: Gift },
          ]}
        />
        {d.kind === 'discount' && (
          <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
            <Segmented value={d.discountType} onChange={(discountType) => setD({ ...d, discountType })} options={[{ value: 'percent', label: tx("% off") }, { value: 'amount', label: tx("TSh off") }]} />
            <Field label={d.discountType === 'percent' ? tx("Discount (%)") : tx("Discount (TSh)")} htmlFor="of-val">
              {d.discountType === 'amount' ? (
                <MoneyInput id="of-val" value={d.value} onValueChange={(v) => setD({ ...d, value: v })} placeholder="500,000" />
              ) : (
              <Input id="of-val" type="number" inputMode="numeric" min={1} value={d.value} onChange={(e) => setD({ ...d, value: e.target.value })} placeholder="10" suffix="%" />
              )}
            </Field>
          </div>
        )}
        {d.kind === 'discount' && cut > 0 && cut < base && (
          <p className="rounded-xl bg-ok-50 px-3.5 py-2.5 text-sm text-ok-700">{tx("New price ")}<b>{tzs(newPrice)}</b> <s className="text-mist-500">{tzs(base)}</s>{tx(" · buyers save ")}{tzs(cut)}
          </p>
        )}
        <Field label={tx("Offer name")} htmlFor="of-label" optional hint={tx("Shown as the heading, e.g. “Year-end deal”")}>
          <Input id="of-label" maxLength={40} value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} />
        </Field>
        <Field label={d.kind === 'special' ? tx("What buyers get") : tx("Extras (optional)")} htmlFor="of-details" required={d.kind === 'special'}>
          <Textarea id="of-details" rows={2} maxLength={200} value={d.details} onChange={(e) => setD({ ...d, details: e.target.value })} placeholder={tx("e.g. Free first service and 1 year comprehensive insurance")} />
        </Field>
        <fieldset className="rounded-xl border border-mist-200 p-3.5">
          <legend className="label px-1">{tx("How long it runs")}</legend>
          <div className="space-y-2.5 text-sm">
            <label className="flex items-start gap-2">
              <input type="radio" name="of-length" className="mt-1" checked={d.noEnd} onChange={() => setD({ ...d, noEnd: true })} />
              <span>
                <b>{tx("Until I end it")}</b>
                <span className="block text-[12.5px] text-mist-500">{tx(
                  "Stays on the listing until you choose “End offer” or change the asking price."
                )}</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" name="of-length" className="mt-1" checked={!d.noEnd} onChange={() => setD({ ...d, noEnd: false })} />
              <span className="min-w-0 flex-1">
                <b>{tx("Ends on a date")}</b>
                <span className="block text-[12.5px] text-mist-500">{tx("Ends automatically at the end of that day (Tanzania time)")}{d.kind === 'discount' ? ' and the price goes back to ' + tzs(base) : ''}{tx(". We'll notify you when it ends.")}</span>
                {!d.noEnd && <Input id="of-end" type="date" className="mt-2 max-w-[13rem]" aria-label={tx("Offer ends on")} value={d.endsAt} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setD({ ...d, endsAt: e.target.value })} />}
              </span>
            </label>
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}
