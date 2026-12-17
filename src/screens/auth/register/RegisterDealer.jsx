import { tx } from '@/i18n';
import { useState } from 'react';
import { useStore } from '../../../store/AppStore';
import { Checkbox, Field, FileUpload, RadioCards, Alert, useToast } from '../../../components/ui';
import { CITIES, MAKES } from '../../../data/catalog';
import { usePricing } from '../../../lib/pricing';
import { tzs } from '../../../utils/format';
import { isValidPhone } from '../../../lib/phone';
import { ChipsField, LANGUAGES, NavButtons, PhoneField, PhoneVerifyStep, RE, RegisterFrame, ReviewBlock, REGION_OF, SelectField, SuccessPanel, TextField, useWizard } from './RegisterKit';

const STEPS = ['Mobile', 'Business', 'Contact person', 'Showroom', 'Documents', 'Plan & review'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const V = {
  0: (d) => ({ phoneVerified: !d.phoneVerified && 'Verify your mobile number to continue' }),
  1: (d) => ({
    businessName: (d.businessName || '').trim().length < 3 && 'Enter the registered business name',
    businessType: !d.businessType && 'Choose the business type',
    yearEstablished: !(Number(d.yearEstablished) >= 1950 && Number(d.yearEstablished) <= 2026) && 'Enter a year between 1950 and 2026',
    pan: !RE.pan.test((d.pan || '').toUpperCase()) && 'PAN is 10 characters, e.g. AAKCK4471M',
    gstin: d.gstin && !RE.gstin.test(d.gstin.toUpperCase()) && 'GSTIN is 15 characters, e.g. 21AAKCK4471M1Z6',
    website: d.website && !RE.url.test(d.website) && 'Start with https://',
    stockSize: !d.stockSize && 'Tell us roughly how many cars you stock',
  }),
  2: (d) => ({
    name: (d.name || '').trim().length < 3 && "Enter the contact person's full name",
    designation: !(d.designation || '').trim() && 'Enter their designation',
    email: !RE.email.test(d.email || '') && 'Enter a valid email address',
    altPhone: d.altPhone && !isValidPhone(d.altPhone) && 'Enter a valid mobile number with its country code',
  }),
  3: (d) => ({
    line1: (d.line1 || '').trim().length < 5 && 'Enter the showroom address',
    city: !d.city && 'Choose the city',
    pin: d.pin && !RE.pin.test(d.pin) && 'Postcode is 5 digits',
    days: !(d.days || []).length && 'Choose at least one working day',
    open: !d.open && 'Opening time',
    close: (!d.close || (d.open && d.close <= d.open)) && 'Closing time must be after opening',
  }),
  4: (d) => ({ certificate: !d.certificate && 'Upload your business registration certificate' }),
  5: (d) => ({ terms: !d.terms && 'Accept the terms to create your account', conduct: !d.conduct && 'Confirm the dealer listing standards' }),
};

export default function RegisterDealer() {
  const { registerUser, uploadDocument } = useStore();
  const pricing = usePricing();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const w = useWizard({ cc: 'TZ', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], open: '10:00', close: '19:30', plan: pricing.active('dealer')[0]?.id || '', brands: [] }, V);
  const d = w.data;
  const next = () => w.validate(step) && setStep((s) => s + 1);
  const back = () => setStep((s) => s - 1);

  const submit = async () => {
    if (!w.validate(5)) return;
    setBusy(true);
    try {
      const city = CITIES.find((c) => c.name === d.city);
      const u = await registerUser({
        role: 'dealer',
        phone: d.phone,
        name: d.name.trim(),
        email: d.email.trim(),
        city: d.city,
        business: d.businessName.trim(),
        businessType: d.businessType,
        yearEstablished: Number(d.yearEstablished),
        pan: d.pan.toUpperCase(),
        gstin: d.gstin ? d.gstin.toUpperCase() : '',
        website: d.website || '',
        tradeLicence: d.tradeLicence || '',
        stockSize: d.stockSize,
        brands: d.brands,
        designation: d.designation,
        altPhone: d.altPhone || '',
        language: d.language || 'English',
        address: { line1: d.line1, line2: d.line2 || '', landmark: d.landmark || '', city: d.city, state: REGION_OF(d.city), pin: d.pin, mapLink: d.mapLink || '' },
        hours: { days: d.days, open: d.open, close: d.close },
        preferredPlan: d.plan,
        marketing: !!d.marketing,
      });
      await uploadDocument({ userId: u.id, type: 'business_certificate', label: tx("Business registration certificate"), fileName: d.certificate.fileName, size: d.certificate.size, preview: d.certificate.preview, data: d.certificate.data });
      if (d.gstCert) await uploadDocument({ userId: u.id, type: 'gst_certificate', label: tx("GST registration certificate"), fileName: d.gstCert.fileName, size: d.gstCert.size, preview: d.gstCert.preview, data: d.gstCert.data, maskedNumber: d.gstin?.toUpperCase() });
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
        role="dealer"
        name={d.name}
        next={[
          ['Business certificate in review', 'Usually 2 working days. Your listings can go live meanwhile.'],
          ['Add your stock', 'Each car goes live as soon as its listing fee is paid.'],
          ['Set up enquiry alerts', 'Choose SMS, email or WhatsApp in Account settings.'],
        ]}
      />
    );

  const state = REGION_OF(d.city);
  const frames = {
    0: ['Verify your business mobile', 'This number signs you in and shows on your listings.', <PhoneVerifyStep key="p" w={w} role="dealer" />],
    1: [
      'Tell us about your business',
      'Must match your registration certificate.',
      <div key="b" className="grid gap-4 sm:grid-cols-2">
        <TextField w={w} k="businessName" label={tx("Registered business name")} required className="sm:col-span-2" placeholder={tx("Bahari Motors Ltd")} />
        <SelectField w={w} k="businessType" label={tx("Business type")} required options={['Sole proprietorship', 'Partnership', 'Private limited company', 'LLP', 'Authorised brand dealership']} />
        <TextField w={w} k="yearEstablished" label={tx("Year established")} required inputMode="numeric" placeholder="2012" />
        <TextField w={w} k="pan" label={tx("Business PAN")} required inputClass="font-mono uppercase" placeholder={tx("AAKCK4471M")} maxLength={10} />
        <TextField w={w} k="gstin" label={tx("GSTIN")} optional inputClass="font-mono uppercase" placeholder={tx("21AAKCK4471M1Z6")} maxLength={15} />
        <TextField w={w} k="tradeLicence" label={tx("Trade licence number")} optional />
        <TextField w={w} k="website" label={tx("Website")} optional placeholder={"https://"} />
        <SelectField w={w} k="stockSize" label={tx("Cars in stock (typical)")} required options={['1–10', '11–50', '51–200', 'More than 200']} className="sm:col-span-2" />
        <div className="sm:col-span-2">
          <ChipsField w={w} k="brands" label={tx("Brands you mostly sell")} options={MAKES} hint={tx("Optional. Helps buyers find your showroom.")} />
        </div>
      </div>,
    ],
    2: [
      'Who should buyers and our team contact?',
      'Usually the owner or showroom manager.',
      <div key="c" className="grid gap-4 sm:grid-cols-2">
        <TextField w={w} k="name" label={tx("Full name")} required autoComplete="name" />
        <TextField w={w} k="designation" label={tx("Designation")} required placeholder={tx("Owner, Sales manager…")} />
        <TextField w={w} k="email" label={tx("Work email")} required type="email" autoComplete="email" hint={tx("Receipts and verification results go here")} />
        <PhoneField w={w} k="altPhone" label={tx("Alternate mobile")} optional />
        <SelectField w={w} k="language" label={tx("Preferred language")} options={LANGUAGES} placeholder={tx("English")} />
      </div>,
    ],
    3: [
      'Where is your showroom?',
      'Shown on your dealer profile so buyers can visit.',
      <div key="a" className="grid gap-4 sm:grid-cols-2">
        <TextField w={w} k="line1" label={tx("Address line 1")} required className="sm:col-span-2" placeholder={tx("Plot 42, Patia Industrial Estate")} autoComplete="address-line1" />
        <TextField w={w} k="line2" label={tx("Address line 2")} optional className="sm:col-span-2" autoComplete="address-line2" />
        <TextField w={w} k="landmark" label={tx("Landmark")} optional />
        <SelectField w={w} k="city" label={tx("City")} required options={CITIES.map((c) => c.name)} />
        <Field label={tx("State")} htmlFor="rg-state" hint={tx("Filled in from the city")}>
          <input id="rg-state" className="input" value={state || ''} readOnly placeholder="—" />
        </Field>
        <TextField w={w} k="pin" label={tx("Postcode")} optional inputMode="numeric" maxLength={5} inputClass="font-mono" />
        <TextField w={w} k="mapLink" label={tx("Google Maps link")} optional className="sm:col-span-2" placeholder={"https://maps.app.goo.gl/…"} />
        <div className="sm:col-span-2">
          <ChipsField w={w} k="days" label={tx("Working days")} required options={DAYS} />
        </div>
        <TextField w={w} k="open" label={tx("Opens at")} required type="time" />
        <TextField w={w} k="close" label={tx("Closes at")} required type="time" />
      </div>,
    ],
    4: [
      'Upload your business documents',
      'Reviewed after you start listing. Clear photo or PDF, up to 5 MB.',
      <div key="d" className="space-y-4">
        <Field label={tx("Business registration certificate")} required error={tx(w.errors.certificate)} hint={tx(
          "Shop & Establishment, Certificate of Incorporation, Udyam or partnership deed"
        )}>
          <FileUpload value={d.certificate} onChange={(f) => w.set('certificate', f)} id="rg-cert" error={tx(w.errors.certificate)} />
        </Field>
        <Field label={tx("VAT / TIN certificate")} optional>
          <FileUpload value={d.gstCert} onChange={(f) => w.set('gstCert', f)} id="rg-gst" />
        </Field>
        <Field label={tx("Showroom photo")} optional hint={tx("Shown on your dealer profile")}>
          <FileUpload value={d.showroomPhoto} onChange={(f) => w.set('showroomPhoto', f)} accept="image/*" id="rg-photo" />
        </Field>
      </div>,
    ],
    5: [
      'Choose a plan and review',
      "You won't be charged now. You pay when you publish each listing.",
      <div key="r" className="space-y-4">
        <RadioCards name="plan" columns={2} value={d.plan} onChange={(v) => w.set('plan', v)} options={pricing.active('dealer').map((p) => ({ value: p.id, label: `${p.name} · ${tzs(p.price)}`, description: p.features.slice(0, 2).join(' · ') }))} />
        <ReviewBlock title={tx("Business")} onEdit={() => setStep(1)} rows={[['Name', d.businessName], ['Type', d.businessType], ['Since', d.yearEstablished], ['PAN', d.pan?.toUpperCase()], ['GSTIN', d.gstin?.toUpperCase()], ['Stock', d.stockSize]]} />
        <ReviewBlock title={tx("Contact")} onEdit={() => setStep(2)} rows={[['Name', d.name], ['Designation', d.designation], ['Email', d.email], ['Mobile', d.phone]]} />
        <ReviewBlock title={tx("Showroom")} onEdit={() => setStep(3)} rows={[['Address', [d.line1, d.line2, d.landmark].filter(Boolean).join(', ')], ['City', `${d.city || ''}${state ? `, ${state}` : ''} ${d.pin || ''}`], ['Hours', `${(d.days || []).join(', ')} · ${d.open}–${d.close}`]]} />
        <ReviewBlock title={tx("Documents")} onEdit={() => setStep(4)} rows={[['Certificate', d.certificate?.fileName], ['VAT / TIN certificate', d.gstCert?.fileName || 'Not uploaded'], ['Showroom photo', d.showroomPhoto?.fileName || 'Not uploaded']]} />
        <div className="space-y-2.5">
          <Checkbox checked={!!d.terms} onChange={(e) => w.set('terms', e.target.checked)} label={tx("I accept the Dealer Terms and Privacy Policy")} />
          {w.errors.terms && <p className="field-error">{tx(w.errors.terms)}</p>}
          <Checkbox checked={!!d.conduct} onChange={(e) => w.set('conduct', e.target.checked)} label={tx(
            "Our listings will show real prices, real photos and the correct registration number"
          )} />
          {w.errors.conduct && <p className="field-error">{tx(w.errors.conduct)}</p>}
          <Checkbox checked={!!d.marketing} onChange={(e) => w.set('marketing', e.target.checked)} label={tx("Send me tips and offers for dealers (optional)")} />
        </div>
        <Alert tone="info">{tx(
          "Listings go live as soon as payment succeeds. The \"Documents verified\" badge appears after we review your certificate."
        )}</Alert>
      </div>,
    ],
  };
  const [title, desc, body] = frames[step];
  return (
    <RegisterFrame role="dealer" steps={STEPS} step={step} onJump={setStep} title={tx(title)} description={tx(desc)} footer={<NavButtons step={step} onBack={back} onNext={step === 5 ? submit : next} nextLabel={step === 5 ? 'Create dealer account' : 'Continue'} loading={busy} />}>
      {tx(body)}
    </RegisterFrame>
  );
}
