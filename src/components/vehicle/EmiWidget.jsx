import { tx } from '@/i18n';
import { useId, useMemo, useState } from 'react';
import { Link } from '@/lib/router';
import { Info } from 'lucide-react';
import { DOWN_PCT_OPTIONS, RATE_OPTIONS, TENURE_OPTIONS, calcEmi, downAmount, nearestOption, tenureLabel } from '../../utils/emi';
import { tzs } from '../../utils/format';
import { Field, Select } from '../ui';

export function EmiDisclaimer({ className = '' }) {
  return (
    <p className={`flex gap-1.5 text-[12px] leading-relaxed text-mist-500 ${className}`}>
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{tx(
        "Estimate only. This is not a loan offer or approval. Your actual rate, EMI and eligibility are decided by the lender after checking your documents and credit profile."
      )}</p>
  );
}

function Range({ id, label, value, min, max, step, onChange, display }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-semibold text-ink-800">
          {tx(label)}
        </label>
        <span className="font-mono text-[13px] font-semibold text-ink-900 num">{tx(display)}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-accent-600" />
    </div>
  );
}

/** Compact calculator used on the vehicle details page: fixed choices, recalculated on every change. */
export function EmiWidget({ price, rate = 18, vehicleId, noun = 'vehicle' }) {
  const [downPct, setDownPct] = useState(20);
  const [ratePct, setRatePct] = useState(() => nearestOption(RATE_OPTIONS, rate, 18));
  const [months, setMonths] = useState(60);
  const down = downAmount(price, downPct);
  const r = useMemo(() => calcEmi({ price, downPayment: down, ratePct, months }), [price, down, ratePct, months]);
  const query = `downPct=${downPct}&rate=${ratePct}&months=${months}`;
  const uid = useId(); // the details page shows this widget twice (phone and desktop layouts)
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-ink-900 p-4 text-white">
        <p className="text-[12px] font-medium text-ink-200">{tx("Estimated EMI")}</p>
        <p className="font-display text-[28px] font-bold leading-tight num" style={{ fontStretch: '110%' }}>
          {tzs(r.emi)}
          <span className="text-sm font-medium text-ink-300">{tx(" /month")}</span>
        </p>
        <p className="mt-1 text-[12px] text-ink-300 num">
          {tx(months)}{tx(" months at ")}{tx(ratePct)}{tx("% · loan ")}{tzs(r.principal)}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={tx("Down payment")} htmlFor={`${uid}-down`} className="col-span-2" hint={`= ${tzs(down)}`}>
          <Select id={`${uid}-down`} value={String(downPct)} onChange={(e) => setDownPct(Number(e.target.value))} options={DOWN_PCT_OPTIONS.map((p) => ({ value: String(p), label: `${p}%` }))} />
        </Field>
        <Field label={tx("Interest rate (per year)")} htmlFor={`${uid}-rate`}>
          <Select id={`${uid}-rate`} value={String(ratePct)} onChange={(e) => setRatePct(Number(e.target.value))} options={RATE_OPTIONS.map((x) => ({ value: String(x), label: `${x}%` }))} />
        </Field>
        <Field label={tx("Loan tenure")} htmlFor={`${uid}-tenure`}>
          <Select id={`${uid}-tenure`} value={String(months)} onChange={(e) => setMonths(Number(e.target.value))} options={TENURE_OPTIONS.map((m) => ({ value: String(m), label: tenureLabel(m) }))} />
        </Field>
      </div>
      <dl className="space-y-1.5 text-[13px]" aria-live="polite">
        {[
          ['Loan amount', tzs(r.principal)],
          ['Total interest payable', tzs(r.totalInterest)],
          ['Total repayment amount', tzs(r.totalPayable)],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3">
            <dt className="text-mist-600">{tx(k)}</dt>
            <dd className="font-semibold num">{tx(v)}</dd>
          </div>
        ))}
      </dl>
      {vehicleId ? (
        <div className="grid gap-2">
          <Link to={`/loan-calculator?car=${vehicleId}&${query}`} className="btn btn-md btn-primary w-full">{tx("Get finance for this ")}{tx(noun)}
          </Link>
          <p className="text-center text-[12px] text-mist-500">{tx("Compare partner banks and send one enquiry to the bank and the seller.")}</p>
        </div>
      ) : (
        <Link to={`/loan-calculator?price=${price}&${query}`} className="btn btn-sm btn-secondary w-full">{tx("Open full loan calculator")}</Link>
      )}
      <EmiDisclaimer />
    </div>
  );
}

export { Range as RangeInput };
