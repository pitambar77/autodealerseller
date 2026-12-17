import { tx } from '@/i18n';
import { useState } from 'react';
import { useStore } from '../../../store/AppStore';
import { Alert, Badge, Checkbox, Field, FileUpload, useToast } from '../../../components/ui';
import { CITIES } from '../../../data/catalog';
import { ChipsField, NavButtons, PhoneVerifyStep, RE, RegisterFrame, ReviewBlock, REGION_OF, SelectField, SuccessPanel, TextField, ageFrom, useWizard } from './RegisterKit';

const STEPS = ['Mobile', 'Personal details', 'Agency', 'Office address', 'Documents', 'Review'];

export default function RegisterAgent() {
  const { state, registerUser, uploadDocument } = useStore();
  const toast = useToast();
  const authRequired = state.config.agentAuthorizationRequired;
  const V = {
    0: (d) => ({ phoneVerified: !d.phoneVerified && 'Verify your mobile number to continue' }),
    1: (d) => ({
      name: (d.name || '').trim().length < 3 && 'Enter your full name',
      email: !RE.email.test(d.email || '') && 'Enter a valid email address',
      dob: !d.dob ? 'Enter your date of birth' : ageFrom(d.dob) < 18 && 'Agents must be 18 or older',
      pan: !RE.pan.test((d.pan || '').toUpperCase()) && 'PAN is 10 characters, e.g. ABCDE1234F',
    }),
    2: (d) => ({
      agency: (d.agency || '').trim().length < 3 && 'Enter your agency or trading name',
      experience: !d.experience && 'Choose your experience',
      cities: !(d.cities || []).length && 'Choose at least one city you operate in',
      gstin: d.gstin && !RE.gstin.test(d.gstin.toUpperCase()) && 'GSTIN is 15 characters',
      volume: !d.volume && 'Tell us how many cars you sell a month',
    }),
    3: (d) => ({ line1: (d.line1 || '').trim().length < 5 && 'Enter your office address', city: !d.city && 'Choose the city', pin: d.pin && !RE.pin.test(d.pin) && 'Postcode is 5 digits' }),
    4: (d) => ({ idFile: !d.idFile && 'Upload your ID proof', authFile: authRequired && !d.authFile && 'Policy requires a signed owner authorisation letter' }),
    5: (d) => ({ terms: !d.terms && 'Accept the terms', conduct: !d.conduct && 'Accept the agent code of conduct', consent: !d.consent && 'Confirm you will only list with owner consent' }),
  };
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const w = useWizard({ cc: 'TZ', cities: [] }, V);
  const d = w.data;
  const next = () => w.validate(step) && setStep((s) => s + 1);

  const submit = async () => {
    if (!w.validate(5)) return;
    setBusy(true);
    try {
      const st = REGION_OF(d.city);
      const u = await registerUser({
        role: 'agent',
        phone: d.phone,
        name: d.name.trim(),
        email: d.email.trim(),
        city: d.city,
        dob: d.dob,
        pan: d.pan.toUpperCase(),
        agency: d.agency.trim(),
        experience: d.experience,
        operatingCities: d.cities,
        licenceNo: d.licence || '',
        gstin: d.gstin ? d.gstin.toUpperCase() : '',
        monthlyVolume: d.volume,
        address: { line1: d.line1, line2: d.line2 || '', city: d.city, state: st, pin: d.pin },
      });
      await uploadDocument({ userId: u.id, type: 'personal_id', label: tx("Agent identity document"), fileName: d.idFile.fileName, size: d.idFile.size, preview: d.idFile.preview, data: d.idFile.data, maskedNumber: `XXXXX${d.pan.toUpperCase().slice(5)}` });
      if (d.authFile) await uploadDocument({ userId: u.id, type: 'owner_authorization', label: tx("Owner authorisation letter"), fileName: d.authFile.fileName, size: d.authFile.size, preview: d.authFile.preview, data: d.authFile.data });
      setDone(true);
    } catch (e) {
      toast(e.message, { tone: 'error', title: tx("Couldn't create your account") });
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <SuccessPanel
        role="agent"
        name={d.name}
        next={[
          ['ID in review', 'We check your PAN and ID within 2 working days.'],
          ['List an owner\'s car', 'Add the owner\'s details privately; buyers contact you.'],
          ['Track the handover', 'Use the timeline from authorisation to delivery.'],
        ]}
      />
    );

  const frames = {
    0: ['Verify your mobile number', 'Buyers reach you on this number for every car you list.', <PhoneVerifyStep key="p" w={w} role="agent" />],
    1: [
      'Your personal details',
      'Used for identity verification.',
      <div key="b" className="grid gap-4 sm:grid-cols-2">
        <TextField w={w} k="name" label={tx("Full name")} required className="sm:col-span-2" autoComplete="name" />
        <TextField w={w} k="email" label={tx("Email")} required type="email" autoComplete="email" />
        <TextField w={w} k="dob" label={tx("Date of birth")} required type="date" max="2008-12-31" />
        <TextField w={w} k="pan" label={tx("PAN")} required inputClass="font-mono uppercase" maxLength={10} placeholder={tx("ABCDE1234F")} />
      </div>,
    ],
    2: [
      'About your agency',
      'Shown to buyers on the listings you manage.',
      <div key="c" className="grid gap-4 sm:grid-cols-2">
        <TextField w={w} k="agency" label={tx("Agency / trading name")} required className="sm:col-span-2" placeholder={tx("Salim Car Consultants")} />
        <SelectField w={w} k="experience" label={tx("Experience")} required options={['Less than 1 year', '1–3 years', '3–5 years', '5–10 years', 'More than 10 years']} />
        <SelectField w={w} k="volume" label={tx("Cars sold per month")} required options={['1–5', '6–15', '16–30', 'More than 30']} />
        <TextField w={w} k="licence" label={tx("Business licence no.")} optional />
        <TextField w={w} k="gstin" label={tx("GSTIN")} optional inputClass="font-mono uppercase" maxLength={15} />
        <div className="sm:col-span-2">
          <ChipsField w={w} k="cities" label={tx("Cities you operate in")} required options={CITIES.map((c) => c.name)} />
        </div>
      </div>,
    ],
    3: [
      'Office address',
      'Where owners and buyers can meet you.',
      <div key="a" className="grid gap-4 sm:grid-cols-2">
        <TextField w={w} k="line1" label={tx("Address line 1")} required className="sm:col-span-2" autoComplete="address-line1" />
        <TextField w={w} k="line2" label={tx("Address line 2")} optional className="sm:col-span-2" autoComplete="address-line2" />
        <SelectField w={w} k="city" label={tx("City")} required options={CITIES.map((c) => c.name)} />
        <TextField w={w} k="pin" label={tx("Postcode")} optional inputMode="numeric" maxLength={5} inputClass="font-mono" />
      </div>,
    ],
    4: [
      'Upload documents',
      'Reviewed after you start listing.',
      <div key="d" className="space-y-4">
        <Field label={tx("ID proof (PAN, driving licence or passport)")} required error={tx(w.errors.idFile)}>
          <FileUpload value={d.idFile} onChange={(f) => w.set('idFile', f)} id="rg-id" error={tx(w.errors.idFile)} />
        </Field>
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <span className="label mb-0">{tx("Signed owner authorisation letter")}</span>
            <Badge tone={authRequired ? 'dark' : 'neutral'}>{authRequired ? tx("Required by policy") : tx("Optional by policy")}</Badge>
          </div>
          <FileUpload value={d.authFile} onChange={(f) => w.set('authFile', f)} id="rg-auth" error={tx(w.errors.authFile)} />
          <p className="field-hint">{tx(
            "For your first car. You can upload letters for more cars later under ID & authorisation."
          )}</p>
        </div>
        <Field label={tx("Agency proof (business card, TIN or business licence)")} optional>
          <FileUpload value={d.agencyProof} onChange={(f) => w.set('agencyProof', f)} id="rg-agency" />
        </Field>
      </div>,
    ],
    5: [
      'Review and create your account',
      null,
      <div key="r" className="space-y-4">
        <ReviewBlock title={tx("Personal")} onEdit={() => setStep(1)} rows={[['Name', d.name], ['Email', d.email], ['PAN', d.pan?.toUpperCase()], ['Mobile', d.phone]]} />
        <ReviewBlock title={tx("Agency")} onEdit={() => setStep(2)} rows={[['Agency', d.agency], ['Experience', d.experience], ['Cities', (d.cities || []).join(', ')], ['Volume', d.volume && `${d.volume} cars / month`]]} />
        <ReviewBlock title={tx("Office")} onEdit={() => setStep(3)} rows={[['Address', [d.line1, d.line2].filter(Boolean).join(', ')], ['City', `${d.city || ''} ${d.pin || ''}`]]} />
        <ReviewBlock title={tx("Documents")} onEdit={() => setStep(4)} rows={[['ID proof', d.idFile?.fileName], ['Owner authorisation', d.authFile?.fileName || 'Not uploaded'], ['Agency proof', d.agencyProof?.fileName || 'Not uploaded']]} />
        <Alert tone="info">{tx(
          "Agent listings track the owner → agent → buyer handover. Legal ownership transfer still happens with TRA."
        )}</Alert>
        <div className="space-y-2.5">
          <Checkbox checked={!!d.consent} onChange={(e) => w.set('consent', e.target.checked)} label={tx("I will only list cars whose owners have authorised me")} />
          {w.errors.consent && <p className="field-error">{tx(w.errors.consent)}</p>}
          <Checkbox checked={!!d.conduct} onChange={(e) => w.set('conduct', e.target.checked)} label={tx(
            "I accept the agent code of conduct (no hidden fees, honest condition reports)"
          )} />
          {w.errors.conduct && <p className="field-error">{tx(w.errors.conduct)}</p>}
          <Checkbox checked={!!d.terms} onChange={(e) => w.set('terms', e.target.checked)} label={tx("I accept the Terms and Privacy Policy")} />
          {w.errors.terms && <p className="field-error">{tx(w.errors.terms)}</p>}
        </div>
      </div>,
    ],
  };
  const [title, desc, body] = frames[step];
  return (
    <RegisterFrame role="agent" steps={STEPS} step={step} onJump={setStep} title={tx(title)} description={tx(desc)} footer={<NavButtons step={step} onBack={() => setStep((s) => s - 1)} onNext={step === 5 ? submit : next} nextLabel={step === 5 ? 'Create agent account' : 'Continue'} loading={busy} />}>
      {tx(body)}
    </RegisterFrame>
  );
}
