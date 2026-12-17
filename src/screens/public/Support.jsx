import { tx } from '@/i18n';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ChevronDown, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { Alert, Breadcrumbs, Button, CopyText, Field, Input, MockNotice, PhoneInput, Select, Textarea } from '../../components/ui';
import { SITE } from '../../config/site';
import { cn } from '../../utils/format';
import { formatPhone, isValidPhone } from '../../lib/phone';
import { api } from '../../lib/api';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name'),
  phone: z.string().trim().refine((v) => isValidPhone(v), 'Enter a valid mobile number'),
  email: z.string().trim().email('Enter a valid email address'),
  topic: z.string().min(1, 'Choose a topic'),
  listingId: z.string().trim().max(12).optional(),
  message: z.string().trim().min(20, 'Describe the issue in at least 20 characters').max(1000, 'Keep it under 1,000 characters'),
});

const FAQ = [
  ['Why is my listing live but not "verified"?', 'Listings publish as soon as payment succeeds and automatic checks pass. Our team then reviews your documents — usually within two working days — and adds the "Documents verified" badge.'],
  ['My payment failed but money left my account. What now?', 'Failed payments are usually reversed by your bank within 5–7 working days. Your listing stays unpublished. Send us the transaction reference from Payments and we\'ll check with the gateway.'],
  ['Why was my car blocked as a duplicate?', 'Another active listing uses the same registration number or VIN. Check for typos against your RC. If the other listing isn\'t yours, contact us with a photo of your RC.'],
  ['Can a private seller list more than one vehicle?', 'Yes. Private sellers can list several vehicles, for example two motorcycles and a car. Each listing has its own fee. If you sell vehicles as a business, a dealer account gives you a dealer profile and bulk listing packs.'],
  ['Does AutoDealer verify the car with the government?', 'No. We link you to the official portal so you can check the registration yourself. We check documents uploaded by sellers, not government records.'],
  ['Is the EMI calculator a loan offer?', 'No. It\'s an estimate. Lenders decide your rate and eligibility after checking your documents.'],
  ['How do buyers pay for the car?', 'Directly to the seller, after inspecting the car and its papers. AutoDealer doesn\'t handle the car payment.'],
];

export default function Support() {
  const [open, setOpen] = useState(0);
  const [sent, setSent] = useState(null);
  const [failed, setFailed] = useState('');
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { topic: '' } });

  const submit = async (d) => {
    setFailed('');
    try {
      const r = await api('POST', '/support', { ...d, phone: formatPhone(d.phone) });
      setSent({ ref: r.ref, email: d.email });
      reset();
    } catch (e) {
      setFailed(e.message);
    }
  };

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs items={[{ label: tx("Support") }]} className="mb-4" />
      <div className="mb-8 max-w-2xl">
        <h1 className="text-[28px] font-bold md:text-[34px]">{tx("How can we help?")}</h1>
        <p className="mt-1.5 text-mist-600">{tx(
          "Questions about a listing, payment or verification? Send us a message or call during support hours."
        )}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="card p-5 md:p-6">
          {sent ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-ok-600" />
              <h2 className="mt-3 text-xl font-bold">{tx("Message received")}</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-mist-600">{tx("Your reference is ")}<span className="font-mono font-semibold text-ink-900">{tx(sent.ref)}</span>{tx(". We reply to ")}{tx(sent.email)}{tx(" within one working day.")}</p>
              <Button variant="secondary" className="mt-5" onClick={() => setSent(null)}>{tx("Send another message")}</Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
              <h2 className="text-lg font-bold">{tx("Contact support")}</h2>
              {failed && (
                <Alert tone="error" title={tx("We couldn't send your message")}>
                  {tx(failed)}{tx(" Your text is still here — try again, or call us on ")}{tx(SITE.supportPhone)}.
                </Alert>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={tx("Name")} htmlFor="sp-name" error={tx(errors.name?.message)} required>
                  <Input id="sp-name" {...register('name')} error={tx(errors.name)} autoComplete="name" />
                </Field>
                <Field label={tx("Mobile number")} htmlFor="sp-phone" error={tx(errors.phone?.message)} required>
                  <Controller name="phone" control={control} render={({ field }) => <PhoneInput id="sp-phone" value={field.value || ''} onChange={field.onChange} onBlur={field.onBlur} error={tx(errors.phone)} />} />
                </Field>
                <Field label={tx("Email")} htmlFor="sp-email" error={tx(errors.email?.message)} required>
                  <Input id="sp-email" type="email" {...register('email')} error={tx(errors.email)} autoComplete="email" />
                </Field>
                <Field label={tx("Topic")} htmlFor="sp-topic" error={tx(errors.topic?.message)} required>
                  <Select id="sp-topic" {...register('topic')} error={tx(errors.topic)} placeholder={tx("Choose a topic")} options={['Listing or duplicate block', 'Payment or refund', 'Document verification', 'Report a suspicious listing', 'Account & sign-in', 'Something else']} />
                </Field>
              </div>
              <Field label={tx("Listing ID")} optional htmlFor="sp-listing" hint={tx("Shown on the listing page, e.g. V1005")}>
                <Input id="sp-listing" {...register('listingId')} className="font-mono uppercase" />
              </Field>
              <Field label={tx("Message")} htmlFor="sp-msg" error={tx(errors.message?.message)} required>
                <Textarea id="sp-msg" rows={5} {...register('message')} error={tx(errors.message)} />
              </Field>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[12.5px] text-mist-500 sm:max-w-sm">{tx("We reply by email within one working day.")}</p>
                <Button type="submit" loading={isSubmitting} icon={Send}>{tx("Send message")}</Button>
              </div>
            </form>
          )}
        </div>

        <div className="space-y-4">
          <div className="card divide-y divide-mist-100">
            {[
              [Phone, 'Phone', SITE.supportPhone, true],
              [Mail, 'Email', SITE.supportEmail, true],
              [Clock, 'Hours', SITE.supportHours],
              [MapPin, 'Office', SITE.address],
            ].map(([Icon, k, v, copy]) => (
              <div key={k} className="flex items-start gap-3 p-4">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-medium text-mist-500">{tx(k)}</p>
                  <p className="select-all break-words text-sm font-semibold text-ink-900">{tx(v)}</p>
                  {k === 'Hours' && <OpenNow />}
                </div>
                {copy && <CopyText text={tx(v)} />}
              </div>
            ))}
          </div>
          <Alert tone="info" title={tx("Reporting fraud")}>{tx(
            "If a seller asks for an advance before you see the car, stop and report the listing with its ID. Our team can suspend it while we investigate."
          )}</Alert>
        </div>
      </div>

      <section className="mt-12">
        <h2 className="mb-4 text-2xl font-bold">{tx("Frequently asked questions")}</h2>
        <div className="card divide-y divide-mist-100">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left" aria-expanded={open === i}>
                <span className="font-semibold text-ink-900">{tx(q)}</span>
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-mist-500 transition-transform', open === i && 'rotate-180')} />
              </button>
              {open === i && <p className="px-5 pb-4 text-sm leading-relaxed text-mist-600">{tx(a)}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/** "Open now · 2:15 pm in Dar es Salaam", worked out in Tanzania time wherever the visitor is. */
function OpenNow() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null; // rendered in the browser only, so the server and browser agree
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: SITE.timeZone, weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  const hour = Number(parts.hour);
  const open = SITE.supportOpen.days.includes(day) && hour >= SITE.supportOpen.from && hour < SITE.supportOpen.to;
  const time = now.toLocaleTimeString('en-GB', { timeZone: SITE.timeZone, hour: 'numeric', minute: '2-digit', hour12: true });
  return (
    <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-mist-600">
      <span className={cn('h-2 w-2 rounded-full', open ? 'bg-ok-500' : 'bg-mist-400')} aria-hidden="true" />
      <span className={cn('font-semibold', open ? 'text-ok-700' : 'text-mist-700')}>{open ? tx("Open now") : tx("Closed now")}</span>
      <span>· {tx(time)}{tx(" in Dar es Salaam")}</span>
    </p>
  );
}
