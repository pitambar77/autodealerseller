import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, FileCheck2, Lock, Phone, Trash2 } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { SessionsList } from '../../components/account/SessionsList';
import { MemberAccount, StaffAccount } from './StaffAccount';
import { Alert, Badge, Button, ConfirmDialog, DL, Field, Input, LogoUploader, MockNotice, Modal, OtpInput, PageHeader, PhoneInput, Section, Select, StatusBadge, Toggle, useToast } from '../../components/ui';
import { CITIES } from '../../data/catalog';
import { ROLE_META } from '../../config/site';
import { OtpNotice } from '../auth/OtpVerify';
import { date } from '../../utils/format';
import { formatPhone, isValidPhone } from '../../lib/phone';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  email: z.string().trim().email('Enter a valid email address').or(z.literal('')),
  city: z.string().min(1, 'Choose your city'),
  business: z.string().trim().optional(),
  gstin: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v.toUpperCase()), 'GSTIN is 15 characters, e.g. 21AAKCK4471M1Z6'),
});

const DOC_PAGE = { dealer: '/dealer/documents', seller: '/seller/identity', agent: '/agent/documents' };

/** Admin staff and dealership team members get their own account page. */
export default function Account() {
  const { role, member } = useStore();
  if (role === 'admin') return <StaffAccount />;
  if (member) return <MemberAccount />;
  return <OwnAccount />;
}

function OwnAccount() {
  const { me, role, updateUser, requestOtp, changePhone, closeAccount, setUserLogo } = useStore();
  const [devCode, setDevCode] = useState('');
  const [phoneBusy, setPhoneBusy] = useState(false);
  const toast = useToast();
  const [phoneModal, setPhoneModal] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [code, setCode] = useState('');
  const [phoneStep, setPhoneStep] = useState('enter');
  const [phoneErr, setPhoneErr] = useState('');
  const [del, setDel] = useState(false);
  const prefs = me.notifications || { sms: true, email: true, whatsapp: false, weekly: true };
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
    reset,
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: me.name, email: me.email || '', city: me.city || '', business: me.business || me.agency || '', gstin: me.gstin || '' } });

  const save = async (d) => {
    try {
      await updateUser(me.id, { name: d.name, email: d.email, city: d.city, ...(role === 'dealer' ? { business: d.business, gstin: d.gstin?.toUpperCase() } : role === 'agent' ? { agency: d.business } : {}) });
      reset(d);
      toast('Profile updated.');
    } catch (e) {
      toast(e.message, { tone: 'error', title: "Couldn't save" });
    }
  };

  const fullNew = () => {
    return formatPhone(newPhone);
  };
  const sendCode = async () => {
    if (!isValidPhone(newPhone)) return setPhoneErr('Enter a valid mobile number');
    setPhoneErr('');
    setPhoneBusy(true);
    try {
      const r = await requestOtp(fullNew());
      setDevCode(r?.devCode || '');
      setPhoneStep('code');
    } catch (e) {
      setPhoneErr(e.message);
    } finally {
      setPhoneBusy(false);
    }
  };
  const confirmPhone = async () => {
    if (code.length < 6) return setPhoneErr('Enter all 6 digits.');
    setPhoneBusy(true);
    try {
      await changePhone(fullNew(), code);
    } catch (e) {
      setCode('');
      return setPhoneErr(e.message);
    } finally {
      setPhoneBusy(false);
    }
    setPhoneModal(false);
    setPhoneStep('enter');
    setCode('');
    setNewPhone('');
    toast('Mobile number changed. Use it next time you sign in.');
  };

  return (
    <div>
      <PageHeader title="Account settings" description="Your profile, sign-in number and notification preferences." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title="Personal information">
            <form onSubmit={handleSubmit(save)} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="ac-name" error={errors.name?.message} required>
                  <Input id="ac-name" {...register('name')} error={errors.name} />
                </Field>
                <Field label="Email" htmlFor="ac-email" error={errors.email?.message} hint="For receipts and verification updates">
                  <Input id="ac-email" type="email" {...register('email')} error={errors.email} />
                </Field>
                <Field label="City" htmlFor="ac-city" error={errors.city?.message} required>
                  <Select id="ac-city" {...register('city')} options={CITIES.map((c) => c.name)} placeholder="Choose city" error={errors.city} />
                </Field>
                {(role === 'dealer' || role === 'agent') && (
                  <Field label={role === 'dealer' ? 'Business name' : 'Agency name'} htmlFor="ac-biz">
                    <Input id="ac-biz" {...register('business')} />
                  </Field>
                )}
                {role === 'dealer' && (
                  <Field label="GSTIN" htmlFor="ac-gst" error={errors.gstin?.message} optional>
                    <Input id="ac-gst" {...register('gstin')} error={errors.gstin} className="font-mono uppercase" />
                  </Field>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" disabled={!isDirty} onClick={() => reset()}>
                  Discard
                </Button>
                <Button type="submit" disabled={!isDirty} loading={isSubmitting}>
                  Save changes
                </Button>
              </div>
            </form>
          </Section>

          {(role === 'dealer' || role === 'agent') && (
            <Section title="Business logo" description={`Shown on your ${role === 'dealer' ? 'dealer' : 'agent'} profile, your listing cards and vehicle pages.`}>
              <LogoUploader logo={me.logo} name={me.business || me.agency || me.name} onSave={(data) => setUserLogo(me.id, data)} onRemove={() => setUserLogo(me.id, null)} />
            </Section>
          )}
          <Section title="Notifications" description="How we tell you about enquiries and listing updates.">
            <div className="space-y-4">
              {[
                ['sms', 'SMS for new enquiries', 'Instant text when a buyer contacts you.'],
                ['email', 'Email updates', 'Payment receipts, verification results and expiry reminders.'],
                ['whatsapp', 'WhatsApp alerts', 'Enquiries and reminders on WhatsApp.'],
                ['weekly', 'Weekly performance summary', 'Views and enquiries on your listings each Monday.'],
              ].map(([k, l, d]) => (
                <Toggle key={k} id={`nt-${k}`} label={l} description={d} checked={!!prefs[k]} onChange={(v) => updateUser(me.id, { notifications: { ...prefs, [k]: v } }).catch((e) => toast(e.message, { tone: 'error' }))} />
              ))}
            </div>
          </Section>

          <Section title="Security & account">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Lock className="h-4 w-4 text-mist-400" /> Signed-in devices
            </p>
            <SessionsList />
            <div className="mt-5 flex flex-col gap-4 border-t border-mist-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-3">
                <Trash2 className="mt-0.5 h-5 w-5 text-bad-600" />
                <div>
                  <p className="text-sm font-semibold">Close my account</p>
                  <p className="text-[13px] text-mist-500">Removes your listings from search. Payment records are kept for tax purposes.</p>
                </div>
              </div>
              <Button variant="secondary" className="text-bad-600" onClick={() => setDel(true)}>
                Request account closure
              </Button>
            </div>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Sign-in number">
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-mist-400" />
              <span className="font-mono text-[15px] font-semibold num">{me.phone}</span>
              <Badge tone="green">Verified</Badge>
            </div>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => setPhoneModal(true)}>
              Change number
            </Button>
          </Section>
          <Section title="Account type">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink-900 text-white">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <p className="font-bold">{ROLE_META[role].label}</p>
                <p className="text-[13px] text-mist-500">Member since {date(me.registeredAt)}</p>
              </div>
            </div>
            <p className="mt-3 text-[13px] text-mist-600">Account type can't be changed. To sell differently, register a new account with another number.</p>
          </Section>
          {role !== 'buyer' && (
            <Section title="Document status">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm">
                  <FileCheck2 className="h-4 w-4 text-mist-400" /> Verification
                </span>
                <StatusBadge status={me.docStatus} />
              </div>
              <DL
                className="mt-4"
                items={[
                  ['Account status', <StatusBadge key="s" status={me.status} />],
                  ['Listings', 'Publish once paid; verification follows'],
                ]}
              />
              <Button to={DOC_PAGE[role]} variant="secondary" size="sm" className="mt-4">
                {me.docStatus === 'not_submitted' ? 'Upload documents' : 'View documents'}
              </Button>
            </Section>
          )}
        </div>
      </div>

      <Modal
        open={phoneModal}
        onClose={() => setPhoneModal(false)}
        title="Change sign-in number"
        description={phoneStep === 'enter' ? "We'll send a code to the new number to confirm it's yours." : `Enter the code sent to ${formatPhone(newPhone)}`}
        footer={
          phoneStep === 'enter' ? (
            <Button onClick={sendCode} loading={phoneBusy}>Send code</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setPhoneStep('enter')}>
                Edit number
              </Button>
              <Button onClick={confirmPhone} loading={phoneBusy}>Confirm new number</Button>
            </>
          )
        }
      >
        {phoneStep === 'enter' ? (
          <Field label="New mobile number" htmlFor="ac-newphone" error={phoneErr}>
            <PhoneInput id="ac-newphone" value={newPhone} onChange={setNewPhone} error={phoneErr} />
          </Field>
        ) : (
          <div className="space-y-3">
            <OtpInput value={code} onChange={setCode} error={!!phoneErr} />
            {phoneErr && <p className="field-error">{phoneErr}</p>}
            <OtpNotice devCode={devCode} />
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={del}
        onClose={() => setDel(false)}
        tone="danger"
        title="Close your account?"
        message="We'll unpublish your listings and close the account after 7 days. Sign in again before then to cancel."
        confirmLabel="Request closure"
        onConfirm={async () => {
          try {
            await closeAccount();
            toast('Closure requested. Your listings are hidden. Sign in within 7 days to cancel.', { tone: 'info' });
          } catch (e) {
            toast(e.message, { tone: 'error' });
          }
        }}
      />
      {me.status === 'suspended' && <Alert tone="error" className="mt-6" title="Account suspended">Contact support to restore access.</Alert>}
    </div>
  );
}
