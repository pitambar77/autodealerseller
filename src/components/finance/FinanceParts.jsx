import { tx } from '@/i18n';
// Loan calculator pieces: vehicle picker, partner bank chooser, "Find out more" and "Make an enquiry" dialogs.
import { useMemo, useState } from 'react';
import { Link } from '@/lib/router';
import { AlertTriangle, ArrowRight, BadgeCheck, Building2, Car, Check, CheckCircle2, Clock, FileText, Landmark, Lock, Percent, Search, Send, X } from 'lucide-react';
import { useStore, isPublic } from '../../store/AppStore';
import { TYPE_KEYS, VEHICLE_TYPES, categoryOf, typeOf } from '../../data/vehicleTypes';
import { Alert, BusinessLogo, Button, Checkbox, Field, Input, Modal, PhoneInput, Select, Textarea } from '../ui';
import { CarImage } from '../vehicle/CarArt';
import { CITIES } from '../../data/catalog';
import { CALL_TIMES, EMPLOYMENT, INCOME } from '../../data/partnerBanks';
import { sellerDisplayName } from '../../utils/finance';
import { calcEmi } from '../../utils/emi';
import { checkEligibility } from '../../config/lenderCriteria';
import { cn, tzs } from '../../utils/format';
import { formatPhone, isValidPhone } from '../../lib/phone';
import { vehiclePath } from '../../data/vehicleTypes';

export const carTitle = (v) => `${v.year} ${v.make} ${v.model}`;

/** Whether a bank can fund this loan as set; returns a short warning or ''. */
export function bankFit(bank, { price, down, months }) {
  if (!bank || !price) return '';
  const minDown = Math.ceil((price * (1 - bank.maxFundingPct / 100)) / 1000) * 1000;
  if (down < minDown) return `Funds up to ${bank.maxFundingPct}% — needs at least ${tzs(minDown)} down`;
  if (months > bank.maxMonths) return `Maximum tenure is ${bank.maxMonths} months`;
  return '';
}

/** Why a lender's own eligibility criteria rule this vehicle and loan out ([] = it fits). */
export const lenderMisfit = (bank, car, { price, down, months }) =>
  checkEligibility(bank?.criteria, { vehicle: car || undefined, price, downPayment: down, months }, { category: (k) => VEHICLE_TYPES[k]?.plural || k });

/* ───────────────────────── Car being financed */

export function CarPicker({ onPick, autoFocus }) {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const pool = useMemo(() => {
    const live = state.vehicles.filter(isPublic);
    const byId = Object.fromEntries(live.map((v) => [v.id, v]));
    const first = [...state.recent, ...state.saved].map((id) => byId[id]).filter(Boolean);
    return [...new Map([...first, ...live].map((v) => [v.id, v])).values()];
  }, [state.vehicles, state.recent, state.saved]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = pool.filter((v) => !type || categoryOf(v) === type).filter((v) => !words.length || words.every((w) => `${v.year} ${v.make} ${v.model} ${v.variant || ''} ${v.city}`.toLowerCase().includes(w))).slice(0, 6);
  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-400" />
        <input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search make, model or city")} aria-label={tx("Search cars")} className="input pl-9" />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={tx("Vehicle type")}>
        {['', ...TYPE_KEYS].map((k) => (
          <button key={k || 'all'} type="button" aria-pressed={type === k} onClick={() => setType(k)} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-semibold', type === k ? 'border-accent-500 bg-accent-50 text-accent-700' : 'border-mist-200 text-mist-700 hover:border-mist-300')}>
            {k && tx(
              (() => { const I = VEHICLE_TYPES[k].icon; return <I className="h-3.5 w-3.5" />; })()
            )} {k ? tx(VEHICLE_TYPES[k].plural) : tx("All")}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[12px] font-semibold uppercase tracking-wide text-mist-500">{q ? tx("Matching vehicles") : state.recent.length || state.saved.length ? tx("Recently viewed and saved first") : tx("Cars for sale")}</p>
      <ul className="mt-1.5 divide-y divide-mist-100 overflow-hidden rounded-xl border border-mist-200">
        {list.length === 0 && <li className="px-4 py-6 text-center text-sm text-mist-500">{tx("Nothing matches “")}{tx(q)}”.</li>}
        {list.map((v) => (
          <li key={v.id}>
            <button type="button" onClick={() => onPick(v)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-mist-50">
              <CarImage vehicle={v} className="h-12 w-[72px] shrink-0 rounded-md object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-900">{tx(carTitle(v))}</span>
                <span className="block truncate text-[12.5px] text-mist-500">
                  {tx(v.variant)} · {tx(v.city)}
                </span>
              </span>
              <span className="shrink-0 text-sm font-bold text-ink-900 num">{tzs(v.price)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Link to="/cars" className="mt-2 inline-flex text-[13px] font-semibold text-accent-700 hover:underline">{tx("Browse all vehicles")}</Link>
    </div>
  );
}

export function FinancingCar({ car, seller, onChange, onClear }) {
  const [open, setOpen] = useState(false);
  if (!car)
    return (
      <div className="card flex flex-col gap-3 border-dashed p-4 sm:flex-row sm:items-center">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mist-100 text-mist-500">
          <Car className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink-900">{tx("Which vehicle do you want to finance?")}</p>
          <p className="text-[13px] text-mist-600">{tx(
            "Choose a vehicle to use its price and send your enquiry to the dealer selling it."
          )}</p>
        </div>
        <Button variant="secondary" icon={Search} onClick={() => setOpen(true)}>{tx("Choose a vehicle")}</Button>
        <Modal open={open} onClose={() => setOpen(false)} title={tx("Choose the vehicle to finance")}>
          <CarPicker
            autoFocus
            onPick={(v) => {
              onChange(v);
              setOpen(false);
            }}
          />
        </Modal>
      </div>
    );
  return (
    <div className="card flex items-center gap-3 p-3 sm:gap-4">
      <Link to={`${vehiclePath(car)}`} className="shrink-0">
        <CarImage vehicle={car} className="h-16 w-24 rounded-lg object-cover sm:h-[72px] sm:w-28" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] font-bold uppercase tracking-wide text-accent-700">{tx("Financing this ")}{tx(typeOf(car).noun)}</p>
        <Link to={`${vehiclePath(car)}`} className="block truncate font-bold text-ink-900 hover:text-accent-700">
          {tx(carTitle(car))} <span className="font-medium text-mist-500">{tx(car.variant)}</span>
        </Link>
        <p className="truncate text-[13px] text-mist-600">
          <span className="font-semibold text-ink-900 num">{tzs(car.price)}</span>{tx(" · sold by ")}{tx(sellerDisplayName(seller))}, {tx(car.city)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
        <button type="button" onClick={() => setOpen(true)} className="btn btn-sm btn-ghost">{tx("Change")}</button>
        <button type="button" onClick={onClear} className="btn-icon h-8 w-8" aria-label={tx("Remove vehicle")} title={tx("Remove vehicle")}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={tx("Choose the vehicle to finance")}>
        <CarPicker
          autoFocus
          onPick={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
      </Modal>
    </div>
  );
}

/* ───────────────────────── Partner banks */

export function BankChooser({ banks, value, onChange, onMore, loan, car }) {
  // Lenders whose own criteria fit come first; the others are shown, greyed out, with the reason.
  const rows = banks.map((b) => ({ b, misfit: lenderMisfit(b, car, loan) })).sort((x, y) => (x.misfit.length ? 1 : 0) - (y.misfit.length ? 1 : 0));
  return (
    <div role="radiogroup" aria-label={tx("Partner bank")} className="space-y-2.5">
      {rows.map(({ b, misfit }) => {
        const on = value === b.id && !misfit.length;
        const r = calcEmi({ price: loan.price, downPayment: loan.down, ratePct: b.rate, months: loan.months });
        const warn = misfit.length ? '' : bankFit(b, loan);
        return (
          <div key={b.id} aria-disabled={misfit.length ? true : undefined} className={cn('rounded-xl border transition-colors', misfit.length ? 'border-dashed border-mist-200 bg-mist-50' : on ? 'border-accent-500 bg-white ring-2 ring-accent-100' : 'border-mist-200 bg-white hover:border-mist-300')}>
            <label className={cn('flex items-start gap-3 p-3.5', misfit.length ? 'cursor-not-allowed opacity-70' : 'cursor-pointer')}>
              <input type="radio" name="bank" value={b.id} checked={on} disabled={!!misfit.length} onChange={() => onChange(b)} className="sr-only" aria-describedby={misfit.length ? `misfit-${b.id}` : undefined} />
              <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-accent-600 bg-accent-600 text-white' : 'border-mist-300')}>
                {on && <Check className="h-3 w-3" strokeWidth={3.5} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                  <span className="flex items-center gap-2 font-semibold text-ink-900">
                    {b.logo ? <BusinessLogo src={b.logo} name={b.name} size={28} rounded="rounded-md" /> : <Landmark className="h-4 w-4 text-mist-500" />} {tx(b.name)}
                  </span>
                  <span className="text-[13px] text-mist-600 num">{tx("from ")}<span className="font-bold text-ink-900">{b.rate.toFixed(2)}%</span> p.a.
                  </span>
                </span>
                <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[12.5px] text-mist-500 num">
                  <span>{tx("EMI about ")}<span className="font-semibold text-ink-800">{tzs(r.emi)}</span>{tx("/mo")}</span>
                  <span>{tx("Up to ")}{tx(b.maxFundingPct)}{tx("% funding")}</span>
                  <span>{tx("Fee: ")}{tx(b.processingFee)}</span>
                </span>
                {warn && (
                  <span className="mt-1.5 flex items-start gap-1.5 text-[12.5px] font-semibold text-warn-700">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {tx(warn)}
                  </span>
                )}
                {misfit.length > 0 && (
                  <span id={`misfit-${b.id}`} className="mt-1.5 block text-[12.5px] text-mist-600">
                    <span className="font-semibold text-ink-800">{tx("Doesn't match this lender's criteria:")}</span> {misfit.map((m) => m.text).join(' · ')}
                  </span>
                )}
              </span>
            </label>
            <div className="flex justify-end border-t border-mist-100 px-3.5 py-1.5">
              {misfit.length ? (
                <span className="text-[12.5px] font-semibold text-mist-500">{tx("Not available for this vehicle")}</span>
              ) : (
                <button type="button" onClick={() => onMore(b)} className="text-[13px] font-semibold text-accent-700 hover:underline">{tx("Find out more")}</button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function BankInfoModal({ bank, loan, car, onClose, onEnquire }) {
  if (!bank) return null;
  const r = calcEmi({ price: loan.price, downPayment: loan.down, ratePct: bank.rate, months: loan.months });
  const misfit = lenderMisfit(bank, car, loan);
  const warn = misfit.length ? '' : bankFit(bank, loan);
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={
        <span className="flex items-center gap-2.5">
          {bank.logo && <BusinessLogo src={bank.logo} name={bank.name} size={36} rounded="rounded-lg" />}
          {tx(bank.name)}
        </span>
      }
      description={tx(bank.tagline)}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Close")}</Button>
          {!misfit.length && (
            <Button icon={Send} onClick={() => onEnquire(bank)}>{tx("Make an enquiry")}</Button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        {misfit.length > 0 && (
          <Alert tone="warn" title={tx("Not available for this vehicle")}>
            {tx(bank.name)}{tx(" only takes enquiries that meet its lending criteria: ")}{misfit.map((m) => m.text.charAt(0).toLowerCase() + m.text.slice(1)).join('; ')}.
          </Alert>
        )}
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {[
            [Percent, 'Rates from', `${bank.rate.toFixed(2)}% p.a.`],
            [Building2, 'Funding', `Up to ${bank.maxFundingPct}% of price`],
            [Clock, 'Tenure', `Up to ${bank.maxMonths} months`],
            [FileText, 'Processing fee', bank.processingFee],
            [BadgeCheck, 'Decision', bank.decision],
          ].map(([Icon, k, val]) => (
            <div key={k} className="rounded-xl bg-mist-50 p-3">
              <dt className="flex items-center gap-1.5 text-[12px] text-mist-500">
                <Icon className="h-3.5 w-3.5" /> {tx(k)}
              </dt>
              <dd className="mt-0.5 text-[13.5px] font-semibold text-ink-900">{tx(val)}</dd>
            </div>
          ))}
        </dl>

        <div className="rounded-xl border border-mist-200 p-4">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-mist-500">{tx("Your estimate with ")}{tx(bank.short)}</p>
          <p className="mt-1 text-[15px] text-ink-800 num">{tx("Loan of ")}<b>{tzs(r.principal)}</b>{tx(" over ")}{tx(loan.months)}{tx(" months · EMI about ")}<b>{tzs(r.emi)}</b>{tx("/month")}</p>
          {warn && (
            <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold text-warn-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {tx(warn)}{tx(". You can still enquire and discuss it with the bank.")}</p>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <h3 className="text-[14px] font-bold">{tx("Who can apply")}</h3>
            <ul className="mt-2 space-y-1.5">
              {bank.eligibility.map((x) => (
                <li key={x} className="flex gap-2 text-[13.5px] text-ink-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok-600" /> {tx(x)}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-[14px] font-bold">{tx("Documents to keep ready")}</h3>
            <ul className="mt-2 space-y-1.5">
              {bank.documents.map((x) => (
                <li key={x} className="flex gap-2 text-[13.5px] text-ink-800">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-mist-500" /> {tx(x)}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="rounded-xl bg-accent-50 p-3.5 text-[13.5px] text-ink-800">
          <b>{tx("How it works:")}</b>{tx(" when you make an enquiry, ")}{tx(bank.name)}{tx(
          "’s loan desk and the dealer selling the vehicle are both notified. The bank calls you to check eligibility and the dealer confirms the car and paperwork. Enquiring is free and isn’t a loan application."
        )}</p>
      </div>
    </Modal>
  );
}

/* ───────────────────────── Make an enquiry */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function FinanceEnquiryModal({ open, onClose, car, seller, bank, loan, onPickCar, onSubmit }) {
  const { me, role } = useStore();
  const buyer = role === 'buyer' ? me : null;
  const [f, setF] = useState(() => ({
    name: buyer?.name || '',
    phone: buyer?.phone || '',
    email: buyer?.email || '',
    city: car?.city || buyer?.city || '',
    employment: '',
    income: '',
    callTime: CALL_TIMES[0],
    testDrive: true,
    exchange: false,
    message: '',
    consent: false,
  }));
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const r = calcEmi({ price: loan.price, downPayment: loan.down, ratePct: loan.rate, months: loan.months });
  // The lender must accept this vehicle and loan (its own criteria); checked again on every change.
  const misfit = bank ? lenderMisfit(bank, car, loan) : [{ text: tx("Choose a partner lender first") }];

  const submit = async () => {
    if (misfit.length) {
      setErr({ form: `${bank?.name || 'This lender'} can't take this enquiry: ${misfit.map((m) => m.text.charAt(0).toLowerCase() + m.text.slice(1)).join('; ')}. Close this form and choose another lender.` });
      return;
    }
    const phone = f.phone;
    const e = {
      car: !car && 'Choose the car you want to finance',
      name: f.name.trim().length < 2 && 'Enter your full name',
      phone: !isValidPhone(phone) && 'Enter a valid mobile number',
      email: f.email && !EMAIL_RE.test(f.email.trim()) && 'Enter a valid email or leave it empty',
      city: !f.city && 'Choose your city',
      employment: !f.employment && 'Choose how you earn',
      consent: !f.consent && 'Tick this box so we can share your enquiry',
    };
    Object.keys(e).forEach((k) => !e[k] && delete e[k]);
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await onSubmit({ ...f, phone: formatPhone(phone) });
    } catch (ex) {
      setErr({ form: ex.message });
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={tx("Make a finance enquiry")}
      description={car && bank ? tx("{sellerDisplayName} and {name} will both get your enquiry.", {
        sellerDisplayName: sellerDisplayName(seller),
        name: bank.name
      }) : tx("Tell us a little about you and we’ll pass it on.")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button icon={Send} loading={busy} onClick={submit} disabled={!!car && misfit.length > 0}>{tx("Send enquiry")}</Button>
        </>
      }
    >
      <div className="space-y-5">
        {car && bank && misfit.length > 0 && !err.form && (
          <Alert tone="warn" title={tx("{name} can't finance this vehicle", {
            name: bank.name
          })}>
            {misfit.map((m) => m.text).join(' · ')}{tx(". Close this form and choose another lender.")}</Alert>
        )}
        {err.form && (
          <Alert tone="error" title={tx("Your enquiry wasn't sent")}>
            {tx(err.form)}
          </Alert>
        )}
        {car ? (
          <div className="overflow-hidden rounded-xl border border-mist-200">
            <div className="flex items-center gap-3 p-3">
              <CarImage vehicle={car} className="h-14 w-20 shrink-0 rounded-md object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink-900">
                  {tx(carTitle(car))} <span className="font-normal text-mist-500">{tx(car.variant)}</span>
                </p>
                <p className="truncate text-[13px] text-mist-600">
                  {tx(sellerDisplayName(seller))} · {tx(car.city)}
                </p>
              </div>
              <span className="shrink-0 font-bold text-ink-900 num">{tzs(car.price)}</span>
            </div>
            <dl className="grid grid-cols-2 gap-px border-t border-mist-200 bg-mist-200 sm:grid-cols-4">
              {[
                ['Bank', bank?.short || '—'],
                ['Loan', tzs(r.principal)],
                ['EMI', `${tzs(r.emi)}/mo`],
                ['Terms', `${loan.months} mo · ${Number(loan.rate).toFixed(2)}%`],
              ].map(([k, val]) => (
                <div key={k} className="min-w-0 bg-white px-3 py-2">
                  <dt className="text-[11.5px] text-mist-500">{tx(k)}</dt>
                  <dd className="truncate text-[13.5px] font-semibold text-ink-900 num">{tx(val)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <div>
            <p className="mb-2 text-sm font-semibold text-ink-900">{tx("Which vehicle is this for?")}</p>
            <CarPicker onPick={onPickCar} />
            {err.car && <p className="field-error mt-1.5">{tx(err.car)}</p>}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("Full name")} htmlFor="fe-name" required error={tx(err.name)}>
            <Input id="fe-name" autoComplete="name" value={f.name} onChange={set('name')} error={tx(err.name)} />
          </Field>
          <Field label={tx("Mobile number")} htmlFor="fe-phone" required error={tx(err.phone)} hint={!err.phone ? tx("The dealer and bank will call this number") : undefined}>
            <PhoneInput id="fe-phone" value={f.phone} onChange={set('phone')} error={tx(err.phone)} />
          </Field>
          <Field label={tx("Email")} htmlFor="fe-email" optional error={tx(err.email)}>
            <Input id="fe-email" type="email" autoComplete="email" value={f.email} onChange={set('email')} error={tx(err.email)} />
          </Field>
          <Field label={tx("Your city")} htmlFor="fe-city" required error={tx(err.city)}>
            <Select id="fe-city" value={f.city} onChange={set('city')} placeholder={tx("Choose city")} options={CITIES.map((c) => c.name)} error={tx(err.city)} />
          </Field>
          <Field label={tx("How do you earn?")} htmlFor="fe-emp" required error={tx(err.employment)}>
            <Select id="fe-emp" value={f.employment} onChange={set('employment')} placeholder={tx("Choose one")} options={EMPLOYMENT} error={tx(err.employment)} />
          </Field>
          <Field label={tx("Monthly income")} htmlFor="fe-income" optional hint={tx("Helps the bank check eligibility faster")}>
            <Select id="fe-income" value={f.income} onChange={set('income')} placeholder={tx("Prefer not to say")} options={INCOME} />
          </Field>
          <Field label={tx("Best time to call")} htmlFor="fe-time" className="sm:col-span-2">
            <div className="flex flex-wrap gap-2" role="radiogroup" id="fe-time">
              {CALL_TIMES.map((t) => (
                <button key={t} type="button" role="radio" aria-checked={f.callTime === t} onClick={() => set('callTime')(t)} className={cn('rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors', f.callTime === t ? 'border-accent-500 bg-accent-50 text-accent-700' : 'border-mist-200 text-mist-700 hover:border-mist-300')}>
                  {tx(t)}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Checkbox checked={f.testDrive} onChange={set('testDrive')} label={tx("I’d like a test drive")} />
          <Checkbox checked={f.exchange} onChange={set('exchange')} label={tx("I want to exchange my current vehicle")} />
        </div>

        <Field label={tx("Anything else?")} htmlFor="fe-msg" optional>
          <Textarea id="fe-msg" rows={3} maxLength={500} value={f.message} onChange={set('message')} placeholder={tx("For example: when you’d like delivery, or questions for the bank")} />
        </Field>

        <div className={cn('rounded-xl border p-3.5', err.consent ? 'border-bad-600' : 'border-mist-200 bg-mist-50')}>
          <Checkbox
            checked={f.consent}
            onChange={set('consent')}
            label={
              <span>{tx("I agree that AutoDealer shares these details with ")}<b>{car ? tx(sellerDisplayName(seller)) : tx("the dealer selling the car")}</b>{tx(" and ")}<b>{tx(bank?.name) || tx("the bank I chose")}</b>{tx(" so they can contact me about this car and loan.")}</span>
            }
          />
          {err.consent && <p className="field-error ml-7 mt-1">{tx(err.consent)}</p>}
        </div>
        <p className="flex items-start gap-1.5 text-[12px] text-mist-500">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />{tx(
          " Free and no obligation. This is an enquiry, not a loan application, and it doesn’t affect your credit score."
        )}</p>
      </div>
    </Modal>
  );
}

export function EnquireCta({ disabled, onMore, onEnquire, bank, dark }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Button icon={Send} onClick={onEnquire} disabled={disabled} className="flex-1 whitespace-nowrap">{tx("Make an enquiry")}</Button>
      <Button variant={dark ? 'secondary' : 'secondary'} iconRight={ArrowRight} onClick={onMore} disabled={disabled || !bank} className="flex-1 whitespace-nowrap">{tx("Find out more")}</Button>
    </div>
  );
}
