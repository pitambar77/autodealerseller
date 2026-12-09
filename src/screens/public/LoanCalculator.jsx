import { tx } from '@/i18n';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from '@/lib/router';
import { Landmark, Lock, RotateCcw } from 'lucide-react';
import { useStore, isPublic } from '../../store/AppStore';
import { Breadcrumbs, Button, Field, Input, MoneyInput, Select } from '../../components/ui';
import { EmiDisclaimer } from '../../components/vehicle/EmiWidget';
import { AreaTrend, Donut, CHART } from '../../components/charts/Charts';
import { BankChooser, BankInfoModal, EnquireCta, FinanceEnquiryModal, FinancingCar, lenderMisfit } from '../../components/finance/FinanceParts';
import { partnerBanks } from '../../data/partnerBanks';
import { DOWN_PCT_OPTIONS, RATE_OPTIONS, TENURE_OPTIONS, amortisation, calcEmi, downAmount, nearestOption, tenureLabel } from '../../utils/emi';
import { tzs } from '../../utils/format';
import { vehiclePath, typeOf } from '../../data/vehicleTypes';

function NumberField({ id, label, value, onChange, prefix, suffix, min, max, step, error, disabled, hint }) {
  return (
    <Field label={tx(label)} htmlFor={id} error={tx(error)} hint={tx(hint)}>
      {prefix === 'TSh' ? (
        <MoneyInput id={id} value={value} disabled={disabled} onValueChange={(v) => onChange(v === '' ? '' : Number(v))} error={tx(error)} />
      ) : (
        <Input id={id} type="number" inputMode="decimal" prefix={tx(prefix)} suffix={tx(suffix)} value={value} min={min} max={max} step={step} disabled={disabled} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} error={tx(error)} />
      )}
    </Field>
  );
}


export default function LoanCalculator() {
  const [params, setParams] = useSearchParams();
  const { state, vehicle, user, submitFinanceEnquiry } = useStore();
  const navigate = useNavigate();
  const banks = useMemo(() => partnerBanks(state.config), [state.config]);

  const paramCar = vehicle(params.get('car'));
  const [car, setCar] = useState(paramCar && isPublic(paramCar) ? paramCar : null);
  const startBank = banks.find((b) => b.id === params.get('bank')) || banks[0];
  const startPrice = car?.price || Number(params.get('price')) || 25000000;
  // Down payment, rate and tenure are fixed choices (dropdowns); links may still carry old values,
  // so each is moved to the nearest choice.
  const init = {
    price: startPrice,
    downPct: nearestOption(DOWN_PCT_OPTIONS, params.get('downPct') || (Number(params.get('down')) ? (Number(params.get('down')) / startPrice) * 100 : 20), 20),
    rate: nearestOption(RATE_OPTIONS, params.get('rate') || startBank?.rate || state.config.defaultInterestRate, 18),
    months: nearestOption(TENURE_OPTIONS, params.get('months'), 60),
    bank: startBank?.id,
  };
  const [price, setPrice] = useState(init.price);
  const [downPct, setDownPct] = useState(init.downPct);
  const [rate, setRate] = useState(init.rate);
  const [months, setMonths] = useState(init.months);
  const down = downAmount(price, downPct);
  const [bankId, setBankId] = useState(init.bank);
  const [info, setInfo] = useState(null);
  const [enquire, setEnquire] = useState(false);

  const bank = banks.find((b) => b.id === bankId) || null;
  const seller = car ? user(car.sellerId) : null;

  const errors = {
    price: price === '' || price < 200000 ? 'Enter a vehicle price of at least TSh 200,000' : price > 2000000000 ? 'Price looks too high' : '',
  };
  const ok = !Object.values(errors).some(Boolean);
  const r = useMemo(() => (ok ? calcEmi({ price, downPayment: down, ratePct: rate, months }) : null), [ok, price, down, rate, months]);
  const sched = useMemo(() => (ok ? amortisation({ price, downPayment: down, ratePct: rate, months }) : []), [ok, price, down, rate, months]);
  const loan = { price: Number(price) || 0, down: Number(down) || 0, rate: Number(rate) || 0, months: Number(months) || 0 };

  const syncUrl = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  const pickCar = (v) => {
    setCar(v);
    setPrice(v.price);
    syncUrl({ car: v.id, price: '', down: '' });
  };
  const clearCar = () => {
    setCar(null);
    syncUrl({ car: '' });
  };
  const pickBank = (b) => {
    setBankId(b.id);
    setRate(nearestOption(RATE_OPTIONS, b.rate, 18));
    syncUrl({ bank: b.id });
  };
  const openEnquiry = (b) => {
    const target = b || bank;
    // Never open the enquiry form for a lender whose own criteria this vehicle or loan doesn't meet.
    if (!target || lenderMisfit(target, car, loan).length) return;
    if (b) pickBank(b);
    setInfo(null);
    setEnquire(true);
  };
  const send = async (f) => {
    const res = await submitFinanceEnquiry({
      vehicleId: car.id,
      lenderId: bank.id,
      price: loan.price,
      downPayment: loan.down,
      ratePct: loan.rate,
      months: loan.months,
      buyerName: f.name,
      buyerPhone: f.phone,
      buyerEmail: f.email,
      city: f.city,
      employment: f.employment,
      income: f.income,
      callTime: f.callTime,
      testDrive: f.testDrive,
      exchange: f.exchange,
      message: f.message,
    });
    navigate(`/finance-enquiry/${res.enquiry.id}?key=${encodeURIComponent(res.accessKey)}`);
  };

  // Lenders only receive enquiries that meet their own criteria (vehicle age, category, down payment…).
  const fits = (b) => !!b && !lenderMisfit(b, car, loan).length;
  const anyFit = banks.some(fits);
  useEffect(() => {
    if (bank && !fits(bank)) {
      const alt = banks.find(fits);
      if (alt) setBankId(alt.id);
    }
  }, [car?.id, loan.price, loan.down, loan.months]); // eslint-disable-line react-hooks/exhaustive-deps
  const ctaProps = { disabled: !r || !bank || !fits(bank), bank, onMore: () => setInfo(bank), onEnquire: () => openEnquiry() };

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs items={[...(car ? [{ label: typeOf(car).plural, to: typeOf(car).path }, { label: `${car.make} ${car.model}`, to: `${vehiclePath(car)}` }] : []), { label: tx("Loan calculator") }]} className="mb-4" />
      <div className="mb-6 max-w-2xl">
        <h1 className="text-[28px] font-bold md:text-[32px]">{tx("Vehicle loan EMI calculator")}</h1>
        <p className="mt-1.5 text-mist-600">{tx(
          "Choose your down payment, interest rate and tenure, pick a partner bank, then make an enquiry. The dealer and the bank are both notified and follow up with you."
        )}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="min-w-0 space-y-5">
          <FinancingCar car={car} seller={seller} onChange={pickCar} onClear={clearCar} />

          <section className="card space-y-5 p-5 md:p-6" aria-labelledby="lc-step1">
            <h2 id="lc-step1" className="flex items-center gap-2 text-[16px] font-bold">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-900 text-[12px] text-white">1</span>{tx(" Adjust your loan")}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField id="lc-price" label={tx("Vehicle price")} prefix={tx("TSh")} value={price} onChange={setPrice} step={100000} error={tx(errors.price)} disabled={!!car} hint={car ? tx("Set by the listing") : undefined} />
              <Field label={tx("Down payment")} htmlFor="lc-down" hint={errors.price ? undefined : tx("= {tzs} of {tzs2}", {
                tzs: tzs(down),
                tzs2: tzs(Number(price) || 0)
              })}>
                <Select id="lc-down" value={String(downPct)} onChange={(e) => setDownPct(Number(e.target.value))} options={DOWN_PCT_OPTIONS.map((p) => ({ value: String(p), label: `${p}%` }))} />
              </Field>
              <Field label={tx("Interest rate (per year)")} htmlFor="lc-rate" hint={bank && Number(rate) !== bank.rate ? tx("{short}'s indicative rate is {v1}%", {
                short: bank.short,
                v1: Number(bank.rate).toFixed(2).replace(/\.00$/, '')
              }) : undefined}>
                <Select id="lc-rate" value={String(rate)} onChange={(e) => setRate(Number(e.target.value))} options={RATE_OPTIONS.map((r) => ({ value: String(r), label: `${r}%` }))} />
              </Field>
              <Field label={tx("Loan tenure")} htmlFor="lc-months">
                <Select id="lc-months" value={String(months)} onChange={(e) => setMonths(Number(e.target.value))} options={TENURE_OPTIONS.map((m) => ({ value: String(m), label: tenureLabel(m) }))} />
              </Field>
            </div>
            {ok && r && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-mist-50 p-4 text-[13.5px] sm:grid-cols-3" aria-live="polite">
                {[
                  ['Down payment', tzs(down)],
                  ['Loan amount', tzs(r.principal)],
                  ['Monthly repayment (EMI)', tzs(r.emi), true],
                  ['Total interest payable', tzs(r.totalInterest)],
                  ['Total repayment amount', tzs(r.totalPayable)],
                ].map(([k, v, strong]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-[12px] text-mist-500">{tx(k)}</dt>
                    <dd className={`num truncate font-semibold ${strong ? 'text-accent-700' : 'text-ink-900'}`}>{tx(v)}</dd>
                  </div>
                ))}
              </dl>
            )}
            <Button
              variant="ghost"
              icon={RotateCcw}
              onClick={() => {
                setPrice(car ? car.price : init.price);
                setDownPct(20);
                setMonths(60);
                setRate(nearestOption(RATE_OPTIONS, bank?.rate || state.config.defaultInterestRate, 18));
              }}
            >{tx("Reset")}</Button>
          </section>

          <section className="card space-y-4 p-5 md:p-6" aria-labelledby="lc-step2">
            <div>
              <h2 id="lc-step2" className="flex items-center gap-2 text-[16px] font-bold">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-900 text-[12px] text-white">2</span>{tx(" Choose a partner bank")}</h2>
              <p className="mt-1 text-[13.5px] text-mist-600">{tx(
                "Picking a bank uses its indicative rate. Your enquiry goes to this bank’s loan desk. Banks whose lending criteria this vehicle or loan doesn’t meet can’t be chosen."
              )}</p>
            </div>
            {banks.length ? (
              <>
              {!anyFit && (
                <p className="mb-3 rounded-xl bg-warn-50 px-3.5 py-2.5 text-[13px] text-warn-700">{tx("None of our partner lenders finance this ")}{car ? tx(typeOf(car).noun) : tx("vehicle")}{tx(
                  " with these loan settings. Each lender's reason is shown below: a bigger down payment or a shorter tenure may help."
                )}</p>
              )}
              <BankChooser banks={banks} value={bankId} onChange={pickBank} onMore={setInfo} loan={loan} car={car} />
              </>
            ) : (
              <p className="flex items-center gap-2 rounded-xl bg-mist-50 p-4 text-sm text-mist-600">
                <Landmark className="h-4 w-4" />{tx(" No partner banks are taking enquiries right now.")}</p>
            )}
            <div className="border-t border-mist-100 pt-4 lg:hidden">
              <p className="mb-2.5 text-[13px] text-mist-600 num">
                {r && bank ? (
                  <>
                    <b className="text-ink-900">{tzs(r.emi)}{tx("/month")}</b>{tx(" with ")}{tx(bank.short)}{tx(" for ")}{tx(months)}{tx(" months")}</>
                ) : (
                  tx("Fix the highlighted fields to continue")
                )}
              </p>
              <EnquireCta {...ctaProps} />
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="card overflow-hidden">
            <div className="bg-ink-950 p-6 text-white">
              <p className="text-sm text-ink-300">{tx("Estimated monthly EMI")}{bank ? tx(" with {name}", {
                name: bank.name
              }) : ''}</p>
              <p className="mt-1 font-display text-[44px] font-extrabold leading-none num" style={{ fontStretch: '112%' }} aria-live="polite">
                {r ? tzs(r.emi) : '—'}
              </p>
              <p className="mt-2 text-[13px] text-ink-300 num">{r ? tx("for {months} months at {v1}% p.a.", {
                months,
                v1: Number(rate).toFixed(2)
              }) : tx("Fix the highlighted fields to see your EMI")}</p>
              <div className="mt-5 border-t border-white/10 pt-5">
                <p className="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-sun-400">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sun-400 text-[11px] font-bold text-ink-950">3</span>{tx(" Happy with this? Ask the dealer and bank to call you.")}</p>
                <EnquireCta {...ctaProps} dark />
                <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-ink-300">
                  <Lock className="h-3.5 w-3.5" />{tx(" Free, no obligation and no effect on your credit score.")}</p>
              </div>
            </div>
            {r && (
              <div className="grid gap-5 p-5 sm:grid-cols-[180px_1fr] sm:items-center">
                <Donut
                  height={170}
                  data={[
                    { label: tx("Principal"), value: r.principal, color: CHART.navy },
                    { label: tx("Interest"), value: r.totalInterest, color: CHART.blue },
                  ]}
                  centerValue={`${Math.round((r.totalInterest / r.totalPayable) * 100)}%`}
                  centerLabel={tx("is interest")}
                />
                <dl className="space-y-2.5 text-sm">
                  {[
                    ['Loan amount (principal)', tzs(r.principal), CHART.navy],
                    ['Total interest', tzs(r.totalInterest), CHART.blue],
                    ['Total repayment (loan + interest)', tzs(r.totalPayable)],
                    ['Down payment', tzs(down)],
                    [`Total cost of the ${car ? typeOf(car).noun : 'vehicle'}`, tzs(r.totalPayable + Number(down))],
                  ].map(([k, val, c]) => (
                    <div key={k} className="flex items-center justify-between gap-3 border-b border-mist-100 pb-2.5 last:border-0">
                      <dt className="flex items-center gap-2 text-mist-600">
                        {c && <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />}
                        {tx(k)}
                      </dt>
                      <dd className="font-semibold text-ink-900 num">{tx(val)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          {r && sched.length > 1 && (
            <div className="card p-5">
              <h2 className="mb-3 text-[15px] font-bold">{tx("Outstanding balance by year")}</h2>
              <AreaTrend money data={sched} series={[{ key: 'balance', name: 'Balance left' }, { key: 'interest', name: 'Interest paid so far', color: CHART.amber }]} height={220} />
            </div>
          )}
          <EmiDisclaimer />
        </div>
      </div>

      <BankInfoModal bank={info} loan={loan} car={car} onClose={() => setInfo(null)} onEnquire={openEnquiry} />
      {enquire && <FinanceEnquiryModal open onClose={() => setEnquire(false)} car={car} seller={seller} bank={bank} loan={loan} onPickCar={pickCar} onSubmit={send} />}
    </div>
  );
}
