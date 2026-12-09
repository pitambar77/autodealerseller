import { tx } from '@/i18n';
// Partner bank lead desk (demo of what a bank receives).
// Route: /bank-portal?bank=lp2&lead=LR1234
// Finance enquiries from the loan calculator land here as new leads; the bank updates progress,
// and each update is pushed to the selling dealer and shown to the customer on their enquiry page.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from '@/lib/router';
import { ArrowLeft, Bell, Building2, Car, CheckCircle2, CircleDot, Clock, Filter, Inbox, Landmark, Mail, Pencil, Phone, Send, User, XCircle } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Logo } from '../../components/layout/Brand';
import { StyleToggle } from '../../store/StyleContext';
import { Alert, Badge, Button, Checkbox, CopyText, EmptyState, Field, Input, KpiCard, LogoUploader, BusinessLogo, MockNotice, Modal, MoneyInput, SearchInput, Select, StatusBadge, Tabs, useToast } from '../../components/ui';
import { EMPTY_CRITERIA, SELLER_TYPES, describeCriteria, hasCriteria } from '../../config/lenderCriteria';
import { CONDITIONS } from '../../data/catalog';
import { TYPE_KEYS, VEHICLE_TYPES } from '../../data/vehicleTypes';
import { api } from '../../lib/api';
import { CarImage } from '../../components/vehicle/CarArt';
import { LOAN_STEPS, bankInfo } from '../../data/partnerBanks';
import { sellerDisplayName } from '../../utils/finance';
import { ago, cn, dateTime, tzs, tzsShort } from '../../utils/format';
import { vehiclePath } from '../../data/vehicleTypes';
import { LanguageSwitcher } from '@/i18n/LanguageSwitcher';

const OPEN = ['referred', 'contacted', 'application', 'sanctioned'];
const NEXT = {
  referred: [['contacted', 'Mark customer contacted', Phone]],
  contacted: [['application', 'Start application', Send]],
  application: [['sanctioned', 'Sanction loan', CheckCircle2]],
  sanctioned: [['disbursed', 'Mark paid to dealer', Landmark]],
};

const catName = (k) => VEHICLE_TYPES[k]?.plural || k;

/** The lender's own eligibility criteria: only enquiries that meet them are sent to this desk. */
function CriteriaEditor({ bank, cities, onClose, onSaved }) {
  const [d, setD] = useState({ ...EMPTY_CRITERIA, ...(bank.criteria || {}) });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const toggle = (k, v) => setD((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const numField = (k) => ({ value: d[k] ?? '', onChange: (e) => setD({ ...d, [k]: e.target.value === '' ? null : e.target.value }) });
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await api('PUT', `/lenders/${bank.id}/criteria`, { criteria: d });
      onSaved(r);
      onClose();
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  const Chips = ({ k, options, label }) => (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const on = d[k].includes(v);
        return (
          <button key={v} type="button" aria-pressed={on} onClick={() => toggle(k, v)} className={cn('rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors', on ? 'border-ink-900 bg-ink-900 text-white' : 'border-mist-200 bg-white text-ink-700 hover:border-mist-300')}>
            {typeof o === 'string' ? tx(o) : tx(o.label)}
          </button>
        );
      })}
      {!d[k].length && <span className="self-center text-[12.5px] text-mist-500">{tx("None chosen: ")}{tx(label)}</span>}
    </div>
  );
  return (
    <Modal
      open
      side
      onClose={onClose}
      title={tx("Eligibility criteria")}
      description={tx(
        "{name} only receives finance enquiries that meet these. Leave anything empty for no limit.",
        {
          name: bank.name
        }
      )}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button onClick={save} loading={busy}>{tx("Save criteria")}</Button>
        </>
      }
    >
      <div className="space-y-5">
        {err && <Alert tone="error">{tx(err)}</Alert>}
        <div>
          <p className="label">{tx("Vehicle categories")}</p>
          <Chips k="categories" options={TYPE_KEYS.map((k) => ({ value: k, label: catName(k) }))} label={tx("every category")} />
        </div>
        <div>
          <p className="label">{tx("Who sells the vehicle")}</p>
          <Chips k="sellerTypes" options={SELLER_TYPES} label={tx("any seller")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("Maximum vehicle age")} htmlFor="lc-age" hint={tx("Years since the model year, e.g. 8 or 10")}>
            <Input id="lc-age" type="number" min={0} max={50} suffix={tx("years")} placeholder={tx("No limit")} {...numField('maxVehicleAge')} />
          </Field>
          <Field label={tx("Maximum mileage")} htmlFor="lc-km">
            <Input id="lc-km" type="number" min={0} step={1000} suffix={tx("km")} placeholder={tx("No limit")} {...numField('maxMileageKm')} />
          </Field>
          <Field label={tx("Lowest vehicle price")} htmlFor="lc-minp">
            <MoneyInput id="lc-minp" placeholder={tx("No limit")} value={d.minPrice ?? ''} onValueChange={(v) => setD((x) => ({ ...x, minPrice: v === '' ? null : v }))} />
          </Field>
          <Field label={tx("Highest vehicle price")} htmlFor="lc-maxp">
            <MoneyInput id="lc-maxp" placeholder={tx("No limit")} value={d.maxPrice ?? ''} onValueChange={(v) => setD((x) => ({ ...x, maxPrice: v === '' ? null : v }))} />
          </Field>
          <Field label={tx("Minimum down payment")} htmlFor="lc-down" hint={tx("Also shown to buyers as your funding limit")}>
            <Input id="lc-down" type="number" min={0} max={90} suffix="%" placeholder={tx("No minimum")} {...numField('minDownPct')} />
          </Field>
          <Field label={tx("Longest loan")} htmlFor="lc-tenure">
            <Select id="lc-tenure" value={d.maxTenureMonths == null ? '' : String(d.maxTenureMonths)} onChange={(e) => setD({ ...d, maxTenureMonths: e.target.value ? Number(e.target.value) : null })} placeholder={tx("No limit")} options={[12, 24, 36, 48, 60, 72, 84].map((m) => ({ value: String(m), label: tx("{m} months", {
              m
            }) }))} />
          </Field>
        </div>
        <div>
          <p className="label">{tx("Vehicle condition")}</p>
          <Chips k="conditions" options={CONDITIONS} label={tx("any condition")} />
        </div>
        <div>
          <p className="label">{tx("Where the vehicle is")}</p>
          <div className="max-h-44 overflow-y-auto rounded-xl border border-mist-200 p-2.5">
            <Chips k="cities" options={cities} label={tx("anywhere in Tanzania")} />
          </div>
        </div>
      </div>
    </Modal>
  );
}

function CriteriaPanel({ bank, canEdit }) {
  const { state, setConfig } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const cities = (state.config.cities || []).filter((c) => c.enabled !== false).map((c) => c.name);
  return (
    <section className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist-100 text-ink-800">
        <Filter className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[14px] font-bold">{tx("Enquiries you receive")}</h2>
        <p className="text-[13px] text-mist-600">{tx(describeCriteria(bank.criteria, { category: catName }))}</p>
        {!hasCriteria(bank.criteria) && <p className="mt-0.5 text-[12.5px] text-mist-500">{tx(
          "Set your eligibility criteria so you only receive enquiries you can finance."
        )}</p>}
      </div>
      {canEdit && (
        <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setOpen(true)}>{tx("Edit criteria")}</Button>
      )}
      {open && (
        <CriteriaEditor
          bank={bank}
          cities={cities}
          onClose={() => setOpen(false)}
          onSaved={(r) => {
            setConfig(r.config);
            toast('Criteria saved. New enquiries are filtered by them straight away.');
          }}
        />
      )}
    </section>
  );
}

export default function BankPortal() {
  const { state, me, role, user, vehicle, setReferralStatus, setLenderLogo, can } = useStore();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  // Bank staff see their own bank's leads; admins can look at every bank's desk.
  const banks = state.config.loanProviders
    .filter((l) => l.enabled && (role === 'admin' || l.id === me?.lenderId))
    .map(bankInfo);
  const bank = banks.find((b) => b.id === params.get('bank')) || banks[0];
  const [tab, setTab] = useState('open');
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');

  const leads = useMemo(
    () => state.referrals.filter((r) => r.lenderId === bank?.id).sort((a, b) => (b.enquiryId ? 1 : 0) - (a.enquiryId ? 1 : 0) || new Date(b.createdAt) - new Date(a.createdAt)),
    [state.referrals, bank?.id],
  );
  const name = (r) => r.buyerName || user(r.buyerId)?.name || 'Customer';
  const list = leads.filter((r) => {
    if (tab === 'new' && r.status !== 'referred') return false;
    if (tab === 'open' && !OPEN.includes(r.status)) return false;
    if (tab === 'closed' && OPEN.includes(r.status)) return false;
    const t = q.trim().toLowerCase();
    if (t && !`${r.id} ${name(r)} ${r.buyerPhone || ''} ${r.vehicleId || ''}`.toLowerCase().includes(t)) return false;
    return true;
  });
  const current = leads.find((r) => r.id === params.get('lead')) || list[0] || null;
  const setLead = (id) => {
    const n = new URLSearchParams(params);
    n.set('lead', id);
    setParams(n, { replace: true });
    setNote('');
  };
  const setBank = (id) => setParams({ bank: id }, { replace: true });
  const alerts = (state.notifications || []).filter((n) => n.audience === 'bank' && n.recipientId === bank?.id).slice(0, 4);

  const update = (status) => {
    setReferralStatus(current.id, status, note.trim());
    setNote('');
    toast(current.enquiryId ? 'Updated. The dealer has been notified and the customer can see the new status.' : 'Lead updated.', { title: LOAN_STEPS.find((s) => s.value === status)?.label || tx("Loan declined") });
  };

  if (role !== 'bank' && role !== 'admin') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist-50 px-4 py-10">
        <div className="card w-full max-w-md p-6 text-center md:p-8">
          <div className="mb-5 flex justify-center">
            <Logo />
          </div>
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-ink-900 text-white">
            <Landmark className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-bold">{tx("Partner bank lead desk")}</h1>
          <p className="mt-1.5 text-sm text-mist-600">{tx(
            "Sign in with your lead desk mobile number to see the car loan enquiries sent to your bank."
          )}</p>
          <Link to="/signin?next=%2Fbank-portal" className="btn btn-lg btn-primary mt-6 w-full">{tx("Sign in")}</Link>
          <Link to="/" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-mist-600 hover:text-ink-900">
            <ArrowLeft className="h-4 w-4" />{tx(" Back to the marketplace")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-mist-50">
      <header className="sticky top-0 z-30 border-b border-mist-200 bg-white/95 backdrop-blur">
        <div className="container-page flex h-16 items-center gap-3">
          <Logo />
          <span className="hidden rounded-md bg-ink-900 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white sm:inline">{tx("Partner desk")}</span>
          <div className="ml-auto flex items-center gap-2">
            <Select aria-label={tx("Bank")} value={bank?.id || ''} onChange={(e) => setBank(e.target.value)} options={banks.map((b) => ({ value: b.id, label: b.name }))} className="hidden w-[240px] sm:block" />
            <LanguageSwitcher compact />
            <StyleToggle compact />
          </div>
        </div>
      </header>

      <main className="container-page space-y-5 py-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <Link to="/loan-calculator" className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-mist-600 hover:text-ink-900">
              <ArrowLeft className="h-4 w-4" />{tx(" Back to the marketplace")}</Link>
            <div className="flex items-center gap-3">
              {bank && <BusinessLogo src={bank.logo} name={bank.name} size={48} fallbackIcon={Landmark} />}
              <h1 className="text-[26px] font-bold">{tx(bank?.name) || tx("Partner bank")}{tx(" · car loan leads")}</h1>
            </div>
            <p className="mt-1 text-sm text-mist-600">{tx(
              "Enquiries customers send from the AutoDealer loan calculator. Each update you make is shared with the dealer and the customer."
            )}</p>
          </div>
        </div>
        <Select aria-label={tx("Bank (mobile)")} value={bank?.id || ''} onChange={(e) => setBank(e.target.value)} options={banks.map((b) => ({ value: b.id, label: b.name }))} className="sm:hidden" />
        <p className="text-[12.5px] text-mist-500">{tx("New leads also arrive by email to ")}{tx(bank?.desk?.email) || tx("your lead desk")}.</p>
        {bank && <CriteriaPanel bank={bank} canEdit={role === 'bank' || can('finance.settings')} />}
        {bank && (role === 'bank' || can('finance.settings')) && (
          <details className="card group p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-bold">
              <span className="flex items-center gap-2">
                <BusinessLogo src={bank.logo} name={bank.name} size={28} rounded="rounded-lg" fallbackIcon={Landmark} /> {bank.logo ? tx("Your logo") : tx("Add your logo")}
              </span>
              <span className="text-[12.5px] font-semibold text-accent-700 group-open:hidden">{bank.logo ? tx("Change") : tx("Upload")}</span>
            </summary>
            <div className="mt-4">
              <LogoUploader idPrefix={`lender-${bank.id}`} logo={bank.logo} name={bank.name} onSave={(data) => setLenderLogo(bank.id, data)} onRemove={() => setLenderLogo(bank.id, null)} hint={tx(
                "Shown next to your name in the loan calculator and on customers' finance updates. PNG, JPG or WebP, up to 2 MB."
              )} />
            </div>
          </details>
        )}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard label={tx("New leads")} value={leads.filter((r) => r.status === 'referred').length} icon={Inbox} tone="amber" sub={tx("waiting for a call")} />
          <KpiCard label={tx("In progress")} value={leads.filter((r) => ['contacted', 'application'].includes(r.status)).length} icon={Clock} />
          <KpiCard label={tx("Sanctioned")} value={leads.filter((r) => r.status === 'sanctioned').length} icon={CheckCircle2} tone="green" />
          <KpiCard label={tx("Paid to dealers")} value={tzsShort(leads.filter((r) => r.status === 'disbursed').reduce((t, r) => t + r.loanAmount, 0))} icon={Landmark} tone="dark" />
        </div>

        {alerts.length > 0 && (
          <section className="card p-4">
            <h2 className="mb-2 flex items-center gap-2 text-[14px] font-bold">
              <Bell className="h-4 w-4 text-accent-600" />{tx(" Latest notifications")}</h2>
            <ul className="divide-y divide-mist-100">
              {alerts.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => setLead(n.link.split('lead=')[1])} className="flex w-full items-start justify-between gap-3 py-2 text-left hover:text-accent-700">
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-ink-900">{tx(n.title)}</span>
                      <span className="block truncate text-[12.5px] text-mist-600">{tx(n.body)}</span>
                    </span>
                    <span className="shrink-0 text-[12px] text-mist-500">{tx(ago(n.at))}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="card overflow-hidden">
          <div className="border-b border-mist-100 px-4 pt-2">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'open', label: tx("Open"), count: leads.filter((r) => OPEN.includes(r.status)).length },
                { value: 'new', label: tx("New"), count: leads.filter((r) => r.status === 'referred').length },
                { value: 'closed', label: tx("Closed"), count: leads.filter((r) => !OPEN.includes(r.status)).length },
                { value: 'all', label: tx("All"), count: leads.length },
              ]}
            />
          </div>
          <div className="grid lg:grid-cols-[minmax(300px,380px)_1fr]">
            <div className="border-mist-100 lg:border-r">
              <div className="border-b border-mist-100 p-3">
                <SearchInput value={q} onChange={setQ} placeholder={tx("Lead ID, customer or phone")} />
              </div>
              {list.length === 0 ? (
                <div className="p-4">
                  <EmptyState icon={Inbox} title={tx("No leads here")} message={tx("New enquiries from the loan calculator appear in this list.")} />
                </div>
              ) : (
                <ul className="max-h-[640px] divide-y divide-mist-100 overflow-y-auto">
                  {list.map((r) => {
                    const v = vehicle(r.vehicleId);
                    return (
                      <li key={r.id}>
                        <button type="button" onClick={() => setLead(r.id)} className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-mist-50', current?.id === r.id && 'bg-accent-50/60')}>
                          <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', r.status === 'referred' ? 'bg-accent-600' : 'bg-transparent')} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className={cn('truncate text-sm', r.status === 'referred' ? 'font-bold text-ink-900' : 'font-semibold text-ink-800')}>{tx(name(r))}</p>
                              <span className="shrink-0 text-[11.5px] text-mist-500">{tx(ago(r.createdAt))}</span>
                            </div>
                            <p className="truncate text-[12.5px] text-mist-500">
                              {tx(r.id)} · {tzs(r.loanAmount)} · {v ? `${v.make} ${v.model}` : tx("No car chosen")}
                            </p>
                            <div className="mt-1 flex items-center gap-2">
                              <StatusBadge status={r.status} />
                              {r.enquiryId && (
                                <Badge tone="info" icon={Landmark}>{tx("Finance enquiry")}</Badge>
                              )}
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {current ? (
              <LeadDetail r={current} name={name(current)} note={tx(note)} setNote={setNote} onUpdate={update} />
            ) : (
              <div className="hidden p-10 lg:block">
                <EmptyState icon={Landmark} title={tx("Choose a lead")} message={tx("Select a lead to see the customer, car and dealer.")} />
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function LeadDetail({ r, name, note, setNote, onUpdate }) {
  const { user, vehicle } = useStore();
  const v = vehicle(r.vehicleId);
  const dealer = user(r.dealerId || v?.sellerId);
  const buyer = r.buyerId ? user(r.buyerId) : null;
  const phone = r.buyerPhone || buyer?.phone;
  const email = r.buyerEmail || buyer?.email;
  const price = r.price || v?.price;
  const step = LOAN_STEPS.findIndex((s) => s.value === r.status);
  const closed = !OPEN.includes(r.status);

  const Box = ({ icon: Icon, title, children }) => (
    <div className="rounded-xl border border-mist-200 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-mist-500">
        <Icon className="h-3.5 w-3.5" /> {tx(title)}
      </p>
      {tx(children)}
    </div>
  );
  const Line = ({ k, children }) => (
    <div className="flex justify-between gap-3 py-0.5 text-[13.5px]">
      <span className="text-mist-600">{tx(k)}</span>
      <span className="min-w-0 text-right font-semibold text-ink-900 num">{tx(children)}</span>
    </div>
  );

  return (
    <div className="min-w-0 space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[12.5px] font-semibold text-mist-500">
            {tx(r.id)}
            {r.enquiryId ? tx(" · enquiry {enquiryId}", {
              enquiryId: r.enquiryId
            }) : ''}
          </p>
          <h2 className="text-xl font-bold">{tx(name)}</h2>
          <p className="text-[13px] text-mist-500">{tx("Received ")}{tx(dateTime(r.createdAt))}</p>
        </div>
        <StatusBadge status={r.status} />
      </div>

      <ol className="flex flex-wrap gap-x-1 gap-y-2">
        {LOAN_STEPS.map((s, i) => (
          <li key={s.value} className={cn('flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold', r.status === 'rejected' ? 'bg-mist-100 text-mist-500' : i <= step ? 'bg-ok-50 text-ok-700' : 'bg-mist-100 text-mist-500')}>
            {i <= step && r.status !== 'rejected' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <CircleDot className="h-3.5 w-3.5" />} {tx(s.label)}
          </li>
        ))}
        {r.status === 'rejected' && (
          <li className="flex items-center gap-1 rounded-full bg-bad-50 px-2.5 py-1 text-[12px] font-semibold text-bad-700">
            <XCircle className="h-3.5 w-3.5" />{tx(" Declined")}</li>
        )}
      </ol>

      <div className="grid gap-3 xl:grid-cols-2">
        <Box icon={User} title={tx("Customer")}>
          {phone && (
            <div className="flex items-center justify-between gap-2 text-[13.5px]">
              <a href={`tel:${phone.replace(/\s/g, '')}`} className="flex items-center gap-1.5 font-mono font-semibold text-ink-900">
                <Phone className="h-3.5 w-3.5 text-mist-400" /> {tx(phone)}
              </a>
              <CopyText text={tx(phone)} />
            </div>
          )}
          {email && (
            <p className="mt-1 flex min-w-0 items-center gap-1.5 truncate text-[13.5px] text-ink-800">
              <Mail className="h-3.5 w-3.5 shrink-0 text-mist-400" /> {tx(email)}
            </p>
          )}
          <div className="mt-2 border-t border-mist-100 pt-2">
            {r.buyerCity && <Line k="City">{tx(r.buyerCity)}</Line>}
            {r.employment && <Line k="Earns as">{tx(r.employment)}</Line>}
            {r.income && <Line k="Monthly income">{tx(r.income)}</Line>}
            {r.callTime && <Line k="Best time to call">{tx(r.callTime)}</Line>}
          </div>
        </Box>

        <Box icon={Send} title={tx("Loan requested")}>
          {price ? <Line k="Car price">{tzs(price)}</Line> : null}
          {r.downPayment !== undefined && <Line k="Down payment">{tzs(r.downPayment)}</Line>}
          <Line k="Loan amount">{tzs(r.loanAmount)}</Line>
          {price ? <Line k="Funding">{tx(Math.round((r.loanAmount / price) * 100))}{tx("% of price")}</Line> : null}
          <Line k="Tenure">{tx(r.tenureMonths)}{tx(" months")}</Line>
          {r.ratePct && <Line k="Rate shown">{r.ratePct.toFixed(2)}%</Line>}
          {r.emi && <Line k="EMI shown">{tzs(r.emi)}{tx("/mo")}</Line>}
        </Box>

        {v && (
          <Box icon={Car} title={tx("Car")}>
            <Link to={`${vehiclePath(v)}`} target="_blank" className="flex gap-3 hover:text-accent-700">
              <CarImage vehicle={v} className="h-14 w-20 shrink-0 rounded-md object-cover" />
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {tx(v.year)} {tx(v.make)} {tx(v.model)}
                </span>
                <span className="block truncate text-[12.5px] text-mist-500">
                  {tx(v.variant)} · {tx(v.fuel)} · {tx(v.regNumber) || tx(v.id.toUpperCase())}
                </span>
              </span>
            </Link>
          </Box>
        )}

        {dealer && (
          <Box icon={Building2} title={tx("Dealer (for the invoice and RC)")}>
            <p className="font-semibold text-ink-900">{tx(sellerDisplayName(dealer))}</p>
            <p className="text-[13px] text-mist-600">
              {tx(dealer.name)} · {tx(dealer.city)}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[13.5px]">
              <a href={`tel:${dealer.phone.replace(/\s/g, '')}`} className="flex items-center gap-1.5 font-mono font-semibold text-ink-900">
                <Phone className="h-3.5 w-3.5 text-mist-400" /> {tx(dealer.phone)}
              </a>
              <CopyText text={tx(dealer.phone)} />
            </div>
          </Box>
        )}
      </div>

      {r.note && <p className="whitespace-pre-line rounded-xl bg-mist-50 p-3.5 text-[13.5px] text-ink-800">“{tx(r.note)}”</p>}

      <section className="rounded-xl border border-mist-200 p-4">
        <h3 className="text-[14px] font-bold">{tx("Update progress")}</h3>
        {closed ? (
          <p className="mt-1 text-[13.5px] text-mist-600">{tx("This lead is closed (")}{r.status === 'disbursed' ? tx("loan paid to the dealer") : tx("declined")}).</p>
        ) : (
          <>
            <p className="mt-0.5 text-[12.5px] text-mist-500">{tx(
              "The dealer is notified and the customer sees the new status on their enquiry page."
            )}</p>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tx("Optional note, e.g. “Asked for 3 months’ bank statement”")} className="mt-3" maxLength={140} aria-label={tx("Note for the dealer")} />
            <div className="mt-3 flex flex-wrap gap-2">
              {(NEXT[r.status] || []).map(([s, label, Icon]) => (
                <button key={s} type="button" onClick={() => onUpdate(s)} className="btn btn-md btn-primary">
                  <Icon className="h-4 w-4" /> {tx(label)}
                </button>
              ))}
              <button type="button" onClick={() => onUpdate('rejected')} className="btn btn-md btn-secondary text-bad-600">
                <XCircle className="h-4 w-4" />{tx(" Decline")}</button>
            </div>
          </>
        )}
      </section>

      {r.history?.length > 0 && (
        <section>
          <h3 className="mb-2 text-[14px] font-bold">{tx("History")}</h3>
          <ul className="space-y-2">
            {r.history.map((h, i) => (
              <li key={i} className="flex gap-2 text-[13px]">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mist-400" />
                <span className="min-w-0">
                  <span className="font-semibold text-ink-900">{tx(LOAN_STEPS.find((s) => s.value === h.status)?.label) || (h.status === 'rejected' ? tx("Declined") : tx(h.status))}</span>
                  <span className="text-mist-500"> · {tx(dateTime(h.at))}</span>
                  {h.note && <span className="block text-mist-600">{tx(h.note)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
