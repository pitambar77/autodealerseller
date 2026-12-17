import { tx } from '@/i18n';
// Admin → Configuration → Loan providers: add, edit, switch off and remove the banks and lenders
// buyers can send finance enquiries to from the loan calculator.
import { useEffect, useState } from 'react';
import { Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Badge, Button, ConfirmDialog, Field, Input, Modal, PhoneInput, Section, Textarea, Toggle, useToast, LogoUploader, BusinessLogo } from '../../components/ui';
import { formatPhone, isValidPhone } from '../../lib/phone';
import { api } from '../../lib/api';
import { DEFAULT_BANK, bankInfo } from '../../data/partnerBanks';

const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);

const BLANK = {
  name: '',
  short: '',
  tagline: '',
  rate: '',
  commissionPct: '0.5',
  processingFee: '',
  maxFundingPct: '80',
  maxMonths: '72',
  decision: '',
  deskName: 'Car loans desk',
  deskPhone: '',
  deskEmail: '',
  eligibility: DEFAULT_BANK.eligibility.join('\n'),
  documents: 'NIDA ID and TIN certificate\nLast 3 months’ payslips or 2 years’ tax returns\nLast 6 months’ bank statement\nProforma invoice or registration card copy (from the dealer)',
  apiKey: '',
  loginPhone: '',
  enabled: true,
};

/** Form values for an existing provider (the details buyers see, with built-in defaults filled in). */
function toDraft(p) {
  const b = bankInfo(p);
  return {
    ...BLANK,
    name: p.name,
    short: p.short || '',
    tagline: b.tagline || '',
    rate: String(b.rate ?? ''),
    commissionPct: String(p.commissionPct ?? ''),
    processingFee: b.processingFee || '',
    maxFundingPct: String(b.maxFundingPct ?? ''),
    maxMonths: String(b.maxMonths ?? ''),
    decision: b.decision || '',
    deskName: b.desk?.name || '',
    deskPhone: b.desk?.phone || '',
    deskEmail: b.desk?.email || '',
    eligibility: (b.eligibility || []).join('\n'),
    documents: (b.documents || []).join('\n'),
    apiKey: p.apiKey || '',
    loginPhone: p.loginPhone || '',
    enabled: p.enabled !== false,
  };
}

const toPayload = (d) => ({
  name: d.name.trim(),
  short: d.short.trim(),
  tagline: d.tagline.trim(),
  rate: Number(d.rate),
  commissionPct: Number(d.commissionPct),
  processingFee: d.processingFee.trim(),
  maxFundingPct: Number(d.maxFundingPct) || undefined,
  maxMonths: Number(d.maxMonths) || undefined,
  decision: d.decision.trim(),
  desk: { name: d.deskName.trim(), phone: d.deskPhone ? formatPhone(d.deskPhone) : '', email: d.deskEmail.trim() },
  eligibility: lines(d.eligibility),
  documents: lines(d.documents),
  apiKey: d.apiKey.trim(),
  loginPhone: d.loginPhone ? formatPhone(d.loginPhone) : '',
  enabled: d.enabled,
});

/** The lender's logo (saved straight away, separately from the other details). */
function ProviderLogo({ id, name }) {
  const { state, setLenderLogo } = useStore();
  const live = state.config.loanProviders.find((l) => l.id === id);
  return (
    <LogoUploader idPrefix={`lpv-logo-${id}`} logo={live?.logo} name={name} onSave={(data) => setLenderLogo(id, data)} onRemove={() => setLenderLogo(id, null)} hint={tx(
      "Shown next to the lender's name in the loan calculator and finance updates. PNG, JPG or WebP, up to 2 MB. Saved straight away."
    )} />
  );
}

function ProviderEditor({ provider, onClose, onSaved }) {
  const toast = useToast();
  const isNew = !provider;
  const [d, setD] = useState(() => (provider ? toDraft(provider) : { ...BLANK }));
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const bind = (k) => ({ value: d[k], onChange: (e) => setD((x) => ({ ...x, [k]: e.target.value })), error: errs[k] });

  const save = async () => {
    const e = {};
    if (d.name.trim().length < 2) e.name = 'Enter the lender name';
    if (d.rate === '' || !(Number(d.rate) >= 0 && Number(d.rate) <= 60)) e.rate = 'Enter the rate, e.g. 16.5';
    if (d.deskPhone && !isValidPhone(d.deskPhone)) e.deskPhone = 'Enter a valid phone number';
    if (d.loginPhone && !isValidPhone(d.loginPhone)) e.loginPhone = 'Enter a valid mobile number';
    if (d.commissionPct === '' || !(Number(d.commissionPct) >= 0 && Number(d.commissionPct) <= 10)) e.commissionPct = '0 to 10%';
    setErrs(e);
    if (Object.keys(e).length) return toast('Some fields need attention.', { tone: 'error' });
    setBusy(true);
    try {
      const r = isNew ? await api('POST', '/admin/loan-providers', toPayload(d)) : await api('PATCH', `/admin/loan-providers/${provider.id}`, toPayload(d));
      onSaved(r);
      toast(isNew ? tx("{name} added. Buyers can now choose it on the loan calculator.", {
        name: d.name
      }) : tx("{name} saved.", {
        name: d.name
      }));
      onClose();
    } catch (err) {
      const f = err.details?.fields || {};
      setErrs(Object.fromEntries(Object.entries(f).map(([k, v]) => [k.split('.')[0] === 'desk' ? `desk${k.split('.')[1]?.replace(/^./, (c) => c.toUpperCase())}` : k.split('.')[0], v])));
      toast(err.message, { tone: 'error', title: tx("Couldn't save") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      side
      onClose={onClose}
      title={isNew ? tx("Add a loan provider") : tx("Edit {name}", {
        name: provider.name
      })}
      description={tx(
        "Buyers see these details on the loan calculator when they choose a lender."
      )}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button onClick={save} loading={busy}>
            {isNew ? tx("Add provider") : tx("Save changes")}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <fieldset className="space-y-4">
          <legend className="mb-1 text-[12px] font-bold uppercase tracking-[0.08em] text-mist-500">{tx("Lender")}</legend>
          <Field label={tx("Name")} required htmlFor="lpv-name" error={tx(errs.name)}>
            <Input id="lpv-name" {...bind('name')} placeholder={tx("CRDB Bank Car Loans")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tx("Short name")} optional htmlFor="lpv-short" hint={tx("Used where space is tight")}>
              <Input id="lpv-short" {...bind('short')} placeholder={tx("CRDB")} />
            </Field>
            <Toggle id="lpv-on" label={tx("Shown to buyers")} description={tx("Off hides it from the loan calculator")} checked={d.enabled} onChange={(v) => setD((x) => ({ ...x, enabled: v }))} />
          </div>
          {!isNew && (
            <div>
              <p className="label">{tx("Logo")}</p>
              <ProviderLogo id={provider.id} name={d.name || provider.name} />
            </div>
          )}
          <Field label={tx("Short description")} optional htmlFor="lpv-tag">
            <Input id="lpv-tag" {...bind('tagline')} placeholder={tx("Car loans for salaried and self-employed buyers")} maxLength={200} />
          </Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-1 text-[12px] font-bold uppercase tracking-[0.08em] text-mist-500">{tx("Loan terms")}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tx("Interest rate")} required htmlFor="lpv-rate" error={tx(errs.rate)} hint={tx("Indicative rate shown to buyers")}>
              <Input id="lpv-rate" type="number" step="0.05" min="0" suffix="% p.a." {...bind('rate')} />
            </Field>
            <Field label={tx("Your commission")} required htmlFor="lpv-com" error={tx(errs.commissionPct)} hint={tx("% of the disbursed loan (not shown to buyers)")}>
              <Input id="lpv-com" type="number" step="0.05" min="0" max="10" suffix="%" {...bind('commissionPct')} />
            </Field>
            <Field label={tx("Maximum funding")} optional htmlFor="lpv-fund" hint={tx("Share of the vehicle price")}>
              <Input id="lpv-fund" type="number" min="10" max="100" suffix="%" {...bind('maxFundingPct')} />
            </Field>
            <Field label={tx("Longest term")} optional htmlFor="lpv-months">
              <Input id="lpv-months" type="number" min="6" max="180" suffix={tx("months")} {...bind('maxMonths')} />
            </Field>
          </div>
          <Field label={tx("Processing fee")} optional htmlFor="lpv-fee">
            <Input id="lpv-fee" {...bind('processingFee')} placeholder={tx("1% of the loan (min TSh 100,000)")} />
          </Field>
          <Field label={tx("How fast they respond")} optional htmlFor="lpv-dec">
            <Input id="lpv-dec" {...bind('decision')} placeholder={tx("Call within 1 working day")} />
          </Field>
          <Field label={tx("Who can apply")} optional htmlFor="lpv-elig" hint={tx("One per line")}>
            <Textarea id="lpv-elig" rows={4} {...bind('eligibility')} />
          </Field>
          <Field label={tx("Documents needed")} optional htmlFor="lpv-docs" hint={tx("One per line")}>
            <Textarea id="lpv-docs" rows={4} {...bind('documents')} />
          </Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-1 text-[12px] font-bold uppercase tracking-[0.08em] text-mist-500">{tx("Contact and access")}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={tx("Desk name")} optional htmlFor="lpv-dn">
              <Input id="lpv-dn" {...bind('deskName')} />
            </Field>
            <Field label={tx("Desk phone")} optional htmlFor="lpv-dp" error={tx(errs.deskPhone)}>
              <PhoneInput id="lpv-dp" value={d.deskPhone} onChange={(v) => setD((x) => ({ ...x, deskPhone: v }))} error={tx(errs.deskPhone)} placeholder="22 211 0000" />
            </Field>
            <Field label={tx("Desk email")} optional htmlFor="lpv-de" error={tx(errs.deskEmail)}>
              <Input id="lpv-de" type="email" {...bind('deskEmail')} />
            </Field>
          </div>
          <Field
            label={tx("Lead desk sign-in mobile")}
            optional
            htmlFor="lpv-login"
            error={tx(errs.loginPhone)}
            hint={tx(
              "The bank's staff sign in with this number (one-time SMS code) to see and update their leads on the bank lead desk. Leave empty for no sign-in."
            )}
          >
            <PhoneInput id="lpv-login" value={d.loginPhone} onChange={(v) => setD((x) => ({ ...x, loginPhone: v }))} error={tx(errs.loginPhone)} />
          </Field>
          <Field label={tx("API key")} optional htmlFor="lpv-key" hint={tx(
            "Only if the lender gave you one for an integration. Never shown to buyers."
          )}>
            <Input id="lpv-key" type="password" autoComplete="off" {...bind('apiKey')} />
          </Field>
        </fieldset>
      </div>
    </Modal>
  );
}

export function LoanProviders() {
  const { setConfig } = useStore();
  const toast = useToast();
  const [providers, setProviders] = useState(null);
  const [editing, setEditing] = useState(null); // provider, or 'new'
  const [removing, setRemoving] = useState(null);

  const apply = (r) => {
    setProviders(r.providers);
    setConfig(r.config);
  };
  useEffect(() => {
    api('GET', '/admin/loan-providers').then(apply).catch((e) => toast(e.message, { tone: 'error' }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = async (p) => {
    try {
      apply(await api('PATCH', `/admin/loan-providers/${p.id}`, { enabled: !p.enabled }));
      toast(p.enabled ? tx("{name} is hidden from buyers.", {
        name: p.name
      }) : tx("{name} is shown to buyers.", {
        name: p.name
      }), { tone: 'info' });
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };

  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Landmark className="h-4 w-4" />{tx(" Loan providers")}</span>
      }
      description={tx(
        "Banks and lenders buyers can send a finance enquiry to from the loan calculator. Commission is a % of the disbursed loan."
      )}
      actions={
        <Button size="sm" icon={Plus} onClick={() => setEditing('new')}>{tx("Add loan provider")}</Button>
      }
      bodyClass="p-0"
    >
      {!providers ? (
        <p className="p-5 text-sm text-mist-500">{tx("Loading…")}</p>
      ) : !providers.length ? (
        <p className="p-5 text-sm text-mist-500">{tx("No loan providers yet. Add one to offer finance on the loan calculator.")}</p>
      ) : (
        <ul className="divide-y divide-mist-100">
          {providers.map((p) => {
            const b = bankInfo(p);
            return (
              <li key={p.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <BusinessLogo src={p.logo} name={p.name} size={44} fallbackIcon={Landmark} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                    {tx(p.name)}
                    {p.enabled ? <Badge tone="green">{tx("Shown")}</Badge> : <Badge>{tx("Hidden")}</Badge>}
                  </p>
                  <p className="text-[13px] text-mist-600 num">
                    {tx(b.rate)}{tx("% p.a. · up to ")}{tx(b.maxFundingPct)}{tx("% for ")}{tx(b.maxMonths)}{tx(" months · commission ")}{tx(p.commissionPct)}%
                  </p>
                  <p className="text-[12.5px] text-mist-500">{p.loginPhone ? tx("Lead desk sign-in: {loginPhone}", {
                    loginPhone: p.loginPhone
                  }) : tx("No lead desk sign-in")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Toggle id={`lp-on-${p.id}`} label={p.enabled ? tx("On") : tx("Off")} checked={p.enabled} onChange={() => toggle(p)} />
                  <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(p)}>{tx("Edit")}</Button>
                  <button type="button" className="btn-icon text-bad-600" aria-label={tx("Remove {name}", {
                    name: p.name
                  })} title={tx("Remove")} onClick={() => setRemoving(p)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <ProviderEditor provider={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={apply} />}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={tx("Remove {name}?", {
          name: removing?.name
        })}
        message={tx(
          "Only lenders that never received a finance enquiry can be removed. To keep the history, switch it off instead."
        )}
        confirmLabel={tx("Remove")}
        tone="danger"
        onConfirm={async () => {
          try {
            apply(await api('DELETE', `/admin/loan-providers/${removing.id}`));
            toast(tx("{name} removed.", {
              name: removing.name
            }));
          } catch (e) {
            toast(e.message, { tone: 'error', title: tx("Couldn't remove") });
          }
        }}
      />
    </Section>
  );
}
