import { tx } from '@/i18n';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from '@/lib/router';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, CircleAlert, CreditCard, DatabaseZap, PencilLine, Save, Search, XCircle } from 'lucide-react';
import { TYPE_KEYS, VEHICLE_TYPES, defaultCategory, typeFor, usageLabel, usageText } from '../../data/vehicleTypes';
import { SPEC_FIELDS, SPEC_KEYS } from '../../data/specFields';
import { Alert, Button, Checkbox, Field, Input, Modal, MockNotice, PhoneInput, PhotoUploader, Plate, RadioCards, Select, Stepper, Textarea, useToast, DL, MoneyInput, DatePicker } from '../ui';
import { VehicleCard } from './VehicleCard';
import { useStore, useDuplicateCheck, ACTIVE_STATUSES } from '../../store/AppStore';
import { CITIES, COLORS, CONDITIONS, OWNERSHIP, findModel, makesFor, modelsFor } from '../../data/catalog';
import { cn, km, tzs, normId, prettyReg, REG_RE, REG_HINT } from '../../utils/format';
import { formatPhone, isValidPhone } from '../../lib/phone';
import { packSummary } from '../../utils/packs';
import { offerOf } from './OfferPrice';
import { AGENT_OWNERSHIP, needsOwnerAuthorization, ownershipOf } from '../../config/site';

// Tanzanian registration numbers (REG_RE in utils/format): T 123 ABC, MC 123 ABC, Z 123 AB.
const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
const OTHER = '__other';
// Every specification field is a text value in the form; each category decides which ones it shows.
const specSchema = Object.fromEntries(SPEC_KEYS.map((k) => [k, z.string().optional()]));
const thisYear = 2026;
const numStr = (msg, min, max) =>
  z
    .string()
    .trim()
    .min(1, msg)
    .refine((v) => !Number.isNaN(Number(v.replace(/,/g, ''))), 'Enter numbers only')
    .refine((v) => Number(v.replace(/,/g, '')) >= min, `Must be at least ${min.toLocaleString('en-US')}`)
    .refine((v) => Number(v.replace(/,/g, '')) <= max, `Must be ${max.toLocaleString('en-US')} or less`);

const schema = z
  .object({
    category: z.string().min(1, 'Choose what you are selling'),
    make: z.string().min(1, 'Choose a brand'),
    model: z.string().min(1, 'Choose a model'),
    variant: z.string().trim().min(1, 'Enter the variant, e.g. VXi or SX (O)'),
    year: z.string().min(1, 'Choose the model year'),
    bodyType: z.string().min(1, 'Choose a body type'),
    color: z.string().min(1, 'Choose a colour'),
    price: numStr('Enter your asking price', 200000, 3000000000),
    mileage: numStr('Enter how much it has been used', 0, 5000000),
    condition: z.string().min(1, 'Choose the condition'),
    fuel: z.string().min(1, 'Choose the fuel type'),
    transmission: z.string().min(1, 'Choose the transmission'),
    owners: z.string().min(1, 'Choose ownership'),
    city: z.string().min(1, 'Choose the city where the vehicle is'),
    regNumber: z.string().trim().optional(),
    vin: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine((v) => VIN_RE.test(v), 'VIN / chassis number must be 17 characters (letters I, O and Q are not used)'),
    engineNo: z.string().trim().min(6, 'Enter the engine number from the registration card'),
    insuranceUntil: z.string().optional(),
    ownerName: z.string().optional(),
    ownerPhone: z.string().optional(),
    ownerRelation: z.string().optional(),
    ownership: z.string().optional(),
    modifications: z.string().max(400, 'Keep it under 400 characters').optional(),
    authorised: z.boolean().optional(),
    ...specSchema,
    features: z.array(z.string()).optional(),
    description: z.string().trim().min(40, 'Write at least 40 characters — buyers skip listings with thin descriptions').max(1500, 'Keep it under 1,500 characters'),
    photos: z.array(z.string()).optional(),
    mode: z.string(),
  })
  .superRefine((d, ctx) => {
    const num = (x) => Number(String(x || '').replace(/,/g, ''));
    // Limits and required specifications come from the category (Admin → Categories).
    const T = typeFor(d.category);
    if (T.minPrice && d.price && num(d.price) < T.minPrice) ctx.addIssue({ code: 'custom', path: ['price'], message: tx("Must be at least TSh {v0}", {
      v0: T.minPrice.toLocaleString('en-US')
    }) });
    if (T.maxUsage && d.mileage && num(d.mileage) > T.maxUsage) ctx.addIssue({ code: 'custom', path: ['mileage'], message: tx("Must be {v0} {v1} or less", {
      v0: T.maxUsage.toLocaleString('en-US'),
      v1: T.usage === 'hours' ? tx("hours") : tx("km")
    }) });
    T.specFields.forEach(({ key, required }) => {
      const f = SPEC_FIELDS[key];
      const val = (d[key] || '').trim();
      if (required && !val) ctx.addIssue({ code: 'custom', path: [key], message: tx("Enter the {v0}", {
        v0: f.label.toLowerCase()
      }) });
      else if (val && (f.type === 'number' || f.type === 'decimal') && (Number.isNaN(num(val)) || num(val) < 0)) ctx.addIssue({ code: 'custom', path: [key], message: tx("Enter numbers only") });
    });
    if (d.condition !== 'New') {
      if (!d.regNumber || !REG_RE.test(normId(d.regNumber))) ctx.addIssue({ code: 'custom', path: ['regNumber'], message: tx("Enter a valid Tanzanian registration number, {REG_HINT}", {
        REG_HINT
      }) });
    }
    if (d.mode === 'agent') {
      // Your own vehicle: no owner details or authorisation. For someone else: their details and their go-ahead.
      if (!AGENT_OWNERSHIP.some((o) => o.value === d.ownership)) ctx.addIssue({ code: 'custom', path: ['ownership'], message: tx("Choose who owns this vehicle") });
      else if (d.ownership !== 'own') {
        const company = d.ownership === 'company';
        if (!d.ownerName || d.ownerName.trim().length < 3) ctx.addIssue({ code: 'custom', path: ['ownerName'], message: company ? tx("Enter the company or organization name as on the RC") : tx("Enter the owner's full name as on the RC") });
        if (!d.ownerPhone || !isValidPhone(d.ownerPhone)) ctx.addIssue({ code: 'custom', path: ['ownerPhone'], message: company ? tx("Enter the contact person's mobile number, e.g. +255 712 345 678") : tx("Enter the owner's mobile number, e.g. +255 712 345 678") });
        if (!d.authorised) ctx.addIssue({ code: 'custom', path: ['authorised'], message: company ? tx("Confirm the company has authorised you to sell this vehicle") : tx("Confirm the owner has authorised you to sell this vehicle") });
      }
    }
  });

const STEP_FIELDS = {
  basics: ['category', 'make', 'model', 'variant', 'year', 'bodyType', 'color'],
  pricing: ['price', 'mileage', 'condition', 'fuel', 'transmission', 'owners', 'city'],
  registration: ['regNumber', 'vin', 'engineNo', 'insuranceUntil'],
  owner: ['ownership', 'ownerName', 'ownerPhone', 'ownerRelation', 'modifications', 'authorised'],
  specs: [...SPEC_KEYS, 'features', 'description'],
  photos: ['photos'],
  preview: [],
};
const STEP_LABELS = { basics: 'Make & model', pricing: 'Price & condition', registration: 'Vehicle identification', owner: 'Owner details', specs: 'Specs & description', photos: 'Photos', preview: 'Preview & publish' };
const STEP_SHORT = { registration: 'Identify', basics: 'Model', pricing: 'Price', owner: 'Owner', specs: 'Specs', photos: 'Photos', preview: 'Publish' };

/** Fields a registry lookup can fill, with their labels for the review card. */
const LOOKUP_FIELDS = [
  ['category', 'Vehicle type'],
  ['make', 'Brand'],
  ['model', 'Model'],
  ['variant', 'Variant'],
  ['year', 'Model year'],
  ['color', 'Colour'],
  ['bodyType', 'Body type'],
  ['fuel', 'Fuel'],
  ['transmission', 'Transmission'],
  ['engineCc', 'Engine (cc)'],
  ['seats', 'Seats'],
  ['ownerName', 'Registered owner'],
];

function toForm(v, mode, type) {
  const str = (x) => (x == null || x === '' ? '' : String(x));
  return {
    mode,
    category: v?.category || (VEHICLE_TYPES[type]?.enabled ? type : defaultCategory()),
    ...Object.fromEntries(SPEC_KEYS.map((k) => [k, str(v?.specs?.[k])])),
    make: v?.make || '',
    model: v?.model || '',
    variant: v?.variant || '',
    year: v?.year ? String(v.year) : '',
    bodyType: v?.bodyType || '',
    color: v?.color || '',
    price: v?.price ? String(v.price) : '',
    mileage: v?.mileage != null ? String(v.mileage) : '',
    condition: v?.condition || (mode === 'dealer' ? '' : 'Used'),
    fuel: v?.fuel || '',
    transmission: v?.transmission || '',
    owners: v?.owners || '',
    city: v?.city || '',
    regNumber: v?.regNumber ? prettyReg(v.regNumber) : '',
    vin: v?.vin || '',
    engineNo: v?.engineNo || '',
    insuranceUntil: v?.insuranceUntil ? v.insuranceUntil.slice(0, 10) : '',
    // An agent's own vehicle keeps no separate owner details.
    ownership: v?.ownerInfo ? ownershipOf(v.ownerInfo) : '',
    ownerName: v?.ownerInfo && ownershipOf(v.ownerInfo) !== 'own' ? v.ownerInfo.name || '' : '',
    ownerPhone: v?.ownerInfo && ownershipOf(v.ownerInfo) !== 'own' ? v.ownerInfo.phone || '' : '',
    ownerRelation: v?.ownerInfo?.relation || '',
    modifications: v?.modifications || '',
    authorised: !!v?.ownerInfo && needsOwnerAuthorization(v.ownerInfo) && v.ownerInfo.authorised !== false,
    features: v?.specs?.features || [],
    description: v?.description || '',
    photos: v?.photos || [],
  };
}

/** `me`: the signed-in agent, who is the owner when they list their own vehicle. */
function toVehicle(d, me) {
  const color = COLORS.find((c) => c.name === d.color);
  const n = (s) => (s === '' || s == null ? null : Number(String(s).replace(/,/g, '')));
  // Only the specification fields this category uses are saved.
  const specs = { features: d.features || [] };
  typeFor(d.category).specFields.forEach(({ key }) => {
    const f = SPEC_FIELDS[key];
    const raw = (d[key] ?? '').toString().trim();
    specs[key] = raw === '' ? null : f.type === 'number' || f.type === 'decimal' ? n(raw) : raw;
  });
  return {
    category: d.category || defaultCategory(),
    make: d.make,
    model: d.model,
    variant: d.variant.trim(),
    year: Number(d.year),
    bodyType: d.bodyType,
    color: d.color,
    colorHex: color?.hex || '#8A919C',
    price: n(d.price),
    mileage: n(d.mileage),
    condition: d.condition,
    fuel: d.fuel,
    transmission: d.transmission,
    owners: d.owners,
    city: d.city,
    regNumber: d.condition === 'New' ? normId(d.regNumber) : normId(d.regNumber),
    vin: d.vin.toUpperCase(),
    engineNo: d.engineNo.toUpperCase(),
    insuranceUntil: d.insuranceUntil ? new Date(d.insuranceUntil).toISOString() : null,
    ownerInfo: d.mode === 'agent' ? agentOwnerInfo(d, me) : null,
    modifications: d.mode === 'agent' ? (d.modifications || '').trim() : '',
    specs,
    description: d.description.trim(),
    photos: d.photos || [],
  };
}

/** What an agent listing records about the owner (kept private: only the agent and verification see it). */
function agentOwnerInfo(d, me) {
  const o = AGENT_OWNERSHIP.find((x) => x.value === d.ownership);
  if (!o) return null; // not chosen yet (a draft saved before the owner step)
  if (o.value === 'own') return { ownership: 'own', relation: o.label, name: me?.name || '', phone: me?.phone || '', authorised: false };
  return { ownership: o.value, relation: o.label, name: d.ownerName.trim(), phone: formatPhone(d.ownerPhone), authorised: !!d.authorised };
}

/**
 * Which uploaded documents are required before a listing can go to payment. For agents, the owner's
 * authorisation letter only when they sell for someone else (`ownerInfo`) and the policy requires it.
 */
export function requiredDocsFor(mode, config, ownerInfo) {
  if (mode === 'dealer') return [['business_certificate', 'Business registration certificate', '/dealer/documents']];
  if (mode === 'seller') return [['personal_id', 'Personal ID document', '/seller/identity']];
  return [
    ['personal_id', 'Agent identity document', '/agent/documents'],
    ...(config.agentAuthorizationRequired && (!ownerInfo || needsOwnerAuthorization(ownerInfo)) ? [['owner_authorization', 'Owner authorisation letter', '/agent/documents']] : []),
  ];
}

export function DuplicateModal({ open, onClose, duplicates, regNumber, vin, supportTo = '/support' }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tx("This vehicle is already listed on AutoDealer")}
      description={tx(
        "We blocked publication to protect buyers from duplicate or fraudulent listings."
      )}
      footer={
        <>
          <Button variant="secondary" to={supportTo}>{tx("Contact support")}</Button>
          <Button onClick={onClose}>{tx("Review my details")}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Alert tone="error" icon={XCircle} title={tx("Publication blocked")}>{tx("An active listing uses the same ")}{duplicates?.[0]?.matchedOn.join(' and ')}{tx(
          ". Each registration number and VIN can only appear in one active listing."
        )}</Alert>
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-mist-50 p-3 text-sm">
          <Plate value={regNumber} />
          <span className="font-mono text-[12.5px] text-mist-600">{tx("VIN ")}{tx(vin)}</span>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold">{tx("What you can do")}</p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-mist-700">
            <li>{tx(
              "Check for a typing mistake in the registration number or VIN — compare with the RC."
            )}</li>
            <li>{tx(
              "If you sold this vehicle to a dealer or listed it before, ask them to remove that listing, or mark yours sold."
            )}</li>
            <li>{tx(
              "If you believe someone else listed your vehicle without permission, contact support with a photo of your RC. We'll investigate."
            )}</li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}

export default function VehicleFormWizard({ mode, listingId, onCancelTo }) {
  const { state, me, saveListing, submitListing, vehicle, lookupVehicle } = useStore();
  const credits = packSummary(me).listings;
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const existing = listingId ? vehicle(listingId) : null;
  // Identification comes first: the registration number, VIN and engine number identify the vehicle,
  // and (once the TRA connection is live) fill in its details for the seller to confirm.
  const steps = ['registration', 'basics', 'pricing', ...(mode === 'agent' ? ['owner'] : []), 'specs', 'photos', 'preview'];
  const [step, setStep] = useState(0);
  const [dups, setDups] = useState(null);
  const [busy, setBusy] = useState(false);
  // Registry lookup: { status, source, vehicle, message } from the API; `applied` once the seller confirms.
  const [lookup, setLookup] = useState(null);
  const [looking, setLooking] = useState(false);
  const [applied, setApplied] = useState(null);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toForm(existing, mode, params.get('type')), mode: 'onTouched' });

  const category = watch('category') || defaultCategory();
  const T = typeFor(category);
  const make = watch('make');
  const model = watch('model');
  // Brands and models outside the catalogue can be typed in.
  const [customMake, setCustomMake] = useState(false);
  const knownModels = make ? modelsFor(make, category) : [];
  const condition = watch('condition');
  const regNumber = watch('regNumber');
  const vin = watch('vin');

  // Prefill specs from the catalogue when a model is picked on a new listing.
  useEffect(() => {
    const m = findModel(make, model, category);
    if (!m || existing) return;
    setValue('bodyType', m.body);
    const fill = (k, val) => val != null && !getValues(k) && setValue(k, String(val));
    typeFor(category).specFields.forEach(({ key }) => fill(key, m.specs?.[key]));
  }, [make, model, category, existing, setValue, getValues]);

  // Switching vehicle type clears the choices that depend on it.
  const switchCategory = (c) => {
    if (c === category) return;
    setValue('category', c);
    ['make', 'model', 'variant', 'bodyType', 'fuel', 'transmission', ...SPEC_KEYS].forEach((k) => setValue(k, ''));
    setValue('features', []);
    setCustomMake(false);
  };

  const runLookup = async () => {
    const ok = await trigger(['regNumber', 'vin']);
    const reg = normId(getValues('regNumber'));
    const v = (getValues('vin') || '').toUpperCase();
    if (!reg && !v) return toast('Enter the registration number or VIN first.', { tone: 'error' });
    if (!ok && !(reg && REG_RE.test(reg))) return undefined;
    setLooking(true);
    try {
      const res = await lookupVehicle({ regNumber: reg, vin: VIN_RE.test(v) ? v : '' });
      setLookup(res);
      // The record's VIN and engine number fill the identification fields that are still empty.
      if (res.status === 'found') {
        if (res.vehicle?.vin && !getValues('vin')) setValue('vin', res.vehicle.vin, { shouldValidate: true });
        if (res.vehicle?.engineNo && !getValues('engineNo')) setValue('engineNo', res.vehicle.engineNo, { shouldValidate: true });
      }
    } catch (e) {
      setLookup({ status: 'unavailable', message: e.message });
    } finally {
      setLooking(false);
    }
    return undefined;
  };

  /** Seller confirmed the registry details: fill the form, then continue to check them. */
  const applyLookup = async () => {
    const d = lookup?.vehicle || {};
    if (d.category && VEHICLE_TYPES[d.category] && !existing) setValue('category', d.category);
    ['make', 'model', 'variant', 'year', 'color', 'fuel', 'transmission', 'engineCc', 'seats'].forEach((k) => d[k] && setValue(k, String(d[k])));
    if (d.bodyType) setTimeout(() => setValue('bodyType', d.bodyType), 0); // after the model's catalogue defaults
    if (d.vin && !getValues('vin')) setValue('vin', d.vin);
    if (d.engineNo && !getValues('engineNo')) setValue('engineNo', d.engineNo);
    if (mode === 'agent' && d.ownerName) setValue('ownerName', d.ownerName);
    setApplied({ source: lookup.source, fields: LOOKUP_FIELDS.filter(([k]) => d[k]).map(([, l]) => l) });
    toast(tx("Details filled from {source}. Check each step before publishing.", {
      source: lookup.source
    }), { tone: 'info' });
    // Move on once the identification fields are valid (the record may not include everything).
    if (await trigger(STEP_FIELDS.registration)) setStep(1);
  };

  // Live duplicate hint on the registration step (checked by the API against every active listing).
  const dupQuery = useMemo(() => {
    const reg = normId(regNumber);
    const v = (vin || '').toUpperCase();
    if (reg.length < 8 && v.length < 17) return null;
    return { regNumber: reg.length >= 8 ? reg : '', vin: v.length === 17 ? v : '' };
  }, [regNumber, vin]);
  const liveDups = useDuplicateCheck(dupQuery, listingId);

  const ownership = watch('ownership');
  const docsNeeded = requiredDocsFor(mode, state.config, mode === 'agent' && ownership ? { ownership } : null);
  const myDocs = state.documents.filter((d) => d.userId === me?.id);
  const missingDocs = docsNeeded.filter(([type]) => !myDocs.some((d) => d.type === type && d.status !== 'rejected'));

  const key = steps[step];
  const next = async () => {
    const ok = await trigger(STEP_FIELDS[key]);
    if (!ok) {
      toast('Fix the highlighted fields to continue.', { tone: 'error' });
      return;
    }
    setStep((s) => Math.min(steps.length - 1, s + 1));
  };
  const back = () => setStep((s) => Math.max(0, s - 1));

  const persist = (data) => saveListing(toVehicle(data, me), listingId);

  const saveDraft = handleSubmit(
    async (data) => {
      setBusy(true);
      try {
        const id = await persist(data);
        toast(existing ? 'Changes saved.' : 'Draft saved. It stays private until you pay and publish.');
        nav(onCancelTo, { replace: true, state: { highlight: id } });
      } catch (e) {
        toast(e.message, { tone: 'error', title: tx("Couldn't save") });
      } finally {
        setBusy(false);
      }
    },
    () => toast('Some fields need attention before saving.', { tone: 'error' }),
  );

  const publish = handleSubmit(
    async (data) => {
      setBusy(true);
      let id;
      let res;
      try {
        id = await persist(data);
        res = await submitListing(id);
      } catch (e) {
        toast(e.message, { tone: 'error', title: tx("Couldn't save") });
        return;
      } finally {
        setBusy(false);
      }
      if (res.problems.length) {
        toast(res.problems.join(' '), { tone: 'error', title: tx("This listing is missing some details") });
        return;
      }
      if (!res.ok) {
        setDups({ list: res.duplicates, id });
        return;
      }
      const v = vehicle(id);
      if (existing && existing.paymentStatus === 'paid') {
        toast('Listing updated. Changes are live.');
        nav(onCancelTo);
      } else {
        nav(`/checkout/${id}`, { state: { fromForm: true, wasPaid: v?.paymentStatus === 'paid' } });
      }
    },
    (errs) => {
      const first = Object.keys(errs)[0];
      const stepIdx = steps.findIndex((s) => STEP_FIELDS[s].includes(first));
      if (stepIdx >= 0) setStep(stepIdx);
      toast('Some details are missing or invalid. We took you to the first one.', { tone: 'error' });
    },
  );

  const preview = { ...toVehicle({ ...getValues(), price: getValues('price') || '0', mileage: getValues('mileage') || '0', description: getValues('description') || '' }, me), id: listingId || 'preview', sellerRole: mode, verification: 'unverified', featured: false, status: 'draft' };
  const years = Array.from({ length: 20 }, (_, i) => String(thisYear - i));

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <form onSubmit={(e) => e.preventDefault()} noValidate className="card min-w-0">
        <div className="border-b border-mist-100 px-5 py-4">
          <Stepper steps={steps.map((s) => STEP_SHORT[s])} current={step} onStepClick={setStep} />
          <p className="mt-2 text-[13px] text-mist-500 lg:hidden">{tx("Step ")}{step + 1}{tx(" of ")}{tx(steps.length)}: <span className="font-semibold text-ink-800">{tx(STEP_LABELS[key])}</span>
          </p>
        </div>

        <div className="space-y-5 p-5 md:p-6">
          {key === 'basics' && (
            <div className="grid gap-4 md:grid-cols-2">
              {applied && (
                <Alert tone="success" title={tx("Filled from {source}", {
                  source: applied.source
                })} className="md:col-span-2">{tx("Check ")}{tx(applied.fields.slice(0, 4).join(', ').toLowerCase())}
                  {applied.fields.length > 4 ? tx(" and the rest") : ''}{tx(" below and correct anything that doesn't match the vehicle.")}</Alert>
              )}
              <div className="md:col-span-2">
                <p className="label">{tx("What are you selling?")}</p>
                {existing ? (
                  <p className="flex items-center gap-2 rounded-xl border border-mist-200 bg-mist-50 px-3.5 py-3 text-sm font-semibold text-ink-900">
                    <T.icon className="h-5 w-5 text-accent-600" /> {tx(T.label)}
                    <span className="font-normal text-mist-500">{tx("· the type can't be changed after listing")}</span>
                  </p>
                ) : (
                  <RadioCards name="vf-category" columns={3} value={category} onChange={switchCategory} options={TYPE_KEYS.map((k) => ({ value: k, label: VEHICLE_TYPES[k].label, description: VEHICLE_TYPES[k].tagline, icon: VEHICLE_TYPES[k].icon }))} />
                )}
              </div>
              <Field label={tx("Brand")} required error={tx(errors.make?.message)} htmlFor="vf-make" hint={customMake ? <button type="button" className="font-semibold text-accent-700 hover:underline" onClick={() => { setCustomMake(false); setValue('make', ''); setValue('model', ''); }}>{tx("Choose from the list instead")}</button> : undefined}>
                {customMake ? (
                  <Input id="vf-make" {...register('make', { onChange: () => setValue('model', '') })} error={tx(errors.make)} placeholder={tx("Type the brand")} autoFocus />
                ) : (
                  <Select
                    id="vf-make"
                    {...register('make', {
                      onChange: (e) => {
                        setValue('model', '');
                        if (e.target.value === OTHER) {
                          setCustomMake(true);
                          setValue('make', '');
                        }
                      },
                    })}
                    placeholder={tx("Select brand")}
                    options={[...makesFor(category), ...(make && !makesFor(category).includes(make) ? [make] : []), { value: OTHER, label: tx("Other brand (type it)") }]}
                    error={tx(errors.make)}
                  />
                )}
              </Field>
              <Field label={tx("Model")} required error={tx(errors.model?.message)} htmlFor="vf-model" hint={make && !knownModels.length ? tx("Type the model as written on the registration card") : undefined}>
                {make && !knownModels.length ? (
                  <Input id="vf-model" {...register('model')} error={tx(errors.model)} placeholder={tx("e.g. 320 GC")} />
                ) : (
                  <Select id="vf-model" {...register('model')} placeholder={make ? tx("Select model") : tx("Select a brand first")} options={[...knownModels, ...(model && !knownModels.includes(model) ? [model] : [])]} disabled={!make} error={tx(errors.model)} />
                )}
              </Field>
              <Field label={tx("Variant")} required error={tx(errors.variant?.message)} htmlFor="vf-variant" hint={findModel(make, model, category) ? tx("Common variants: {v0}", {
                v0: findModel(make, model, category).variants.join(', ')
              }) : tx("As written on the badge or invoice")}>
                <Input id="vf-variant" {...register('variant')} error={tx(errors.variant)} placeholder={tx("e.g. ZXi+")} list="vf-variants" />
                <datalist id="vf-variants">
                  {(findModel(make, model, category)?.variants || []).map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </Field>
              <Field label={tx("Model year")} required error={tx(errors.year?.message)} htmlFor="vf-year">
                <Select id="vf-year" {...register('year')} placeholder={tx("Select year")} options={years} error={tx(errors.year)} />
              </Field>
              <Field label={tx(T.bodyLabel)} required error={tx(errors.bodyType?.message)} htmlFor="vf-body" hint={tx("Filled in from the model; change it if needed")}>
                <Select id="vf-body" {...register('bodyType')} placeholder={tx("Select {v0}", {
                  v0: T.bodyLabel.toLowerCase()
                })} options={T.bodies} error={tx(errors.bodyType)} />
              </Field>
              <Field label={tx("Colour")} required error={tx(errors.color?.message)} htmlFor="vf-color">
                <Select id="vf-color" {...register('color')} placeholder={tx("Select colour")} options={COLORS.map((c) => c.name)} error={tx(errors.color)} />
              </Field>
            </div>
          )}

          {key === 'pricing' && (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={tx("Asking price")} required error={tx(errors.price?.message)} htmlFor="vf-price" hint={watch('price') && !errors.price ? tx("Shown to buyers as {tzs}", {
                tzs: tzs(Number(String(watch('price')).replace(/,/g, '')))
              }) : tx("Enter the full amount in Tanzanian shillings")}>
                <Controller name="price" control={control} render={({ field }) => <MoneyInput id="vf-price" ref={field.ref} name={field.name} value={field.value} onValueChange={field.onChange} onBlur={field.onBlur} error={tx(errors.price)} placeholder="19,850,000" />} />
                {offerOf(existing)?.kind === 'discount' && (
                  <p className="mt-1.5 rounded-lg bg-warn-50 px-2.5 py-1.5 text-[12.5px] text-warn-700">{tx("This is the discounted price (original ")}{tzs(offerOf(existing).originalPrice)}{tx(
                    "). Changing it ends the discount. To change only the discount, use “Change the offer” in Listings."
                  )}</p>
                )}
              </Field>
              <Field label={tx(usageLabel(T))} required error={tx(errors.mileage?.message)} htmlFor="vf-km" hint={T.usage === 'hours' ? tx("Read it from the hour meter") : tx("Read it from the odometer")}>
                <Input id="vf-km" suffix={T.usage === 'hours' ? tx("hours") : tx("km")} inputMode="numeric" {...register('mileage')} error={tx(errors.mileage)} placeholder={T.usage === 'hours' ? '4200' : '38420'} />
              </Field>
              <Field label={tx("Condition")} required error={tx(errors.condition?.message)} htmlFor="vf-cond">
                <Select id="vf-cond" {...register('condition')} placeholder={tx("Select condition")} options={mode === 'dealer' ? CONDITIONS : CONDITIONS.filter((c) => c !== 'New')} error={tx(errors.condition)} />
              </Field>
              <Field label={tx("Ownership")} required error={tx(errors.owners?.message)} htmlFor="vf-own">
                <Select id="vf-own" {...register('owners')} placeholder={tx("Select ownership")} options={condition === 'New' ? ['New'] : OWNERSHIP} error={tx(errors.owners)} />
              </Field>
              <Field label={tx("Fuel type")} required error={tx(errors.fuel?.message)} htmlFor="vf-fuel">
                <Select id="vf-fuel" {...register('fuel')} placeholder={tx("Select fuel")} options={T.fuels} error={tx(errors.fuel)} />
              </Field>
              <Field label={tx("Transmission")} required error={tx(errors.transmission?.message)} htmlFor="vf-trans">
                <Select id="vf-trans" {...register('transmission')} placeholder={tx("Select transmission")} options={T.transmissions} error={tx(errors.transmission)} />
              </Field>
              <Field label={tx("{label} location", {
                label: T.label
              })} required error={tx(errors.city?.message)} htmlFor="vf-city" className="md:col-span-2">
                <Select id="vf-city" {...register('city')} placeholder={tx("Select city")} options={CITIES.map((c) => c.name)} error={tx(errors.city)} />
              </Field>
            </div>
          )}

          {key === 'registration' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-ink-900">{tx("Start with the vehicle's identity")}</h2>
                <p className="mt-1 text-sm text-mist-600">{tx(
                  "Copy these exactly from the registration card. We use them to block duplicate listings, buyers use them to check the vehicle, and we can fill in its details from the official records."
                )}</p>
              </div>
              <Controller
                control={control}
                name="condition"
                render={({ field }) => (
                  <Checkbox
                    checked={field.value === 'New'}
                    onChange={(e) => field.onChange(e.target.checked ? 'New' : mode === 'dealer' ? '' : 'Used')}
                    label={tx("This is a brand-new vehicle that isn't registered yet")}
                    description={tx("New vehicles can be listed with the VIN and engine number only.")}
                  />
                )}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <Field label={tx("Registration number")} required={condition !== 'New'} optional={condition === 'New'} error={tx(errors.regNumber?.message)} htmlFor="vf-reg" hint={condition === 'New' ? tx("Leave empty until the vehicle is registered") : tx("e.g. T 123 ABC")}>
                  <Input id="vf-reg" {...register('regNumber')} error={tx(errors.regNumber)} className="font-mono uppercase" placeholder={tx("T 123 ABC")} autoCapitalize="characters" autoFocus={!existing} />
                </Field>
                <Field label={tx("VIN / chassis number")} required error={tx(errors.vin?.message)} htmlFor="vf-vin" hint={tx("{length}/17 characters", {
                  length: (vin || '').length
                })}>
                  <Input id="vf-vin" {...register('vin')} error={tx(errors.vin)} className="font-mono uppercase" placeholder={tx("MA3EWDE1S00123456")} maxLength={17} autoCapitalize="characters" />
                </Field>
                <Field label={tx("Engine number")} required error={tx(errors.engineNo?.message)} htmlFor="vf-eng">
                  <Input id="vf-eng" {...register('engineNo')} error={tx(errors.engineNo)} className="font-mono uppercase" placeholder={tx("K12MN1234567")} autoCapitalize="characters" />
                </Field>
                <Field label={tx("Insurance valid until")} optional htmlFor="vf-ins">
                  <Controller name="insuranceUntil" control={control} render={({ field }) => <DatePicker id="vf-ins" value={field.value || ''} onChange={field.onChange} onBlur={field.onBlur} />} />
                </Field>
              </div>
              {liveDups.length > 0 && (
                <Alert tone="warn" title={tx("Possible duplicate")} icon={AlertTriangle}>{tx("This ")}{liveDups[0].matchedOn.join(' and ')}{tx(" matches an active listing (")}{tx(liveDups[0].title)}, {tx(liveDups[0].city)}{tx("). You can continue, but publishing will be blocked until it's resolved.")}</Alert>
              )}

              {/* Registry lookup, with typing the details as the fallback */}
              <div className="rounded-xl border border-mist-200 bg-mist-50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ink-900 text-white">
                      <DatabaseZap className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-semibold text-ink-900">{tx("Fill in the details from official records")}</p>
                      <p className="text-[13px] text-mist-600">{tx(
                        "We look up the make, model, year and more from the registration number or VIN. You check everything before it's used."
                      )}</p>
                    </div>
                  </div>
                  <Button variant="dark" icon={Search} onClick={runLookup} loading={looking} className="w-full shrink-0 sm:w-auto">{tx("Look up details")}</Button>
                </div>

                {lookup?.status === 'found' && (
                  <div className="mt-4 rounded-lg border border-ok-600/30 bg-white p-4">
                    <p className="flex items-center gap-2 font-semibold text-ink-900">
                      <CheckCircle2 className="h-5 w-5 text-ok-600" />{tx(" Record found · ")}{tx(lookup.source)}
                    </p>
                    <p className="mt-0.5 text-[13px] text-mist-600">{tx(
                      "Check these details. If anything is wrong, choose \"Enter manually\" and type the correct details."
                    )}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                      {LOOKUP_FIELDS.filter(([k]) => lookup.vehicle?.[k] && (k !== 'ownerName' || mode === 'agent')).map(([k, l]) => (
                        <div key={k} className="min-w-0">
                          <dt className="text-[12px] text-mist-500">{tx(l)}</dt>
                          <dd className="truncate font-semibold text-ink-900">{k === 'category' ? tx(VEHICLE_TYPES[lookup.vehicle[k]]?.label) || tx(lookup.vehicle[k]) : tx(lookup.vehicle[k])}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <Button icon={CheckCircle2} onClick={applyLookup}>{tx("Use these details")}</Button>
                      <Button variant="secondary" icon={PencilLine} onClick={() => { setLookup(null); next(); }}>{tx("Enter manually")}</Button>
                    </div>
                  </div>
                )}
                {lookup && lookup.status !== 'found' && (
                  <Alert tone={lookup.status === 'not_found' ? 'warn' : 'info'} title={lookup.status === 'not_found' ? tx("No record found") : tx("Automatic lookup unavailable")} className="mt-4">
                    {tx(lookup.message)}{tx(" You can enter the details yourself in the next steps.")}</Alert>
                )}
                {!lookup && (
                  <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-mist-500">
                    <PencilLine className="h-3.5 w-3.5" />{tx(
                    " Prefer to type everything? Choose Continue to enter the details manually."
                  )}</p>
                )}
              </div>
              {state.demo?.login && (
                <MockNotice>{tx("Test lookup: ")}<span className="font-mono font-semibold">{tx("T 123 DEF")}</span>, <span className="font-mono font-semibold">{tx("T 456 DCB")}</span>{tx(" or ")}<span className="font-mono font-semibold">{tx("MC 456 ABC")}</span>{tx(". Duplicate check: ")}<span className="font-mono font-semibold">{prettyReg(state.vehicles.find((v) => v.status === 'live' && v.regNumber)?.regNumber)}</span>.
                </MockNotice>
              )}
            </div>
          )}

          {key === 'owner' && (
            <div className="space-y-4">
              <Field label={tx("Who owns this vehicle?")} required error={tx(errors.ownership?.message)}>
                <Controller
                  control={control}
                  name="ownership"
                  render={({ field }) => (
                    <RadioCards
                      name="ownership"
                      columns={3}
                      value={field.value}
                      onChange={(val) => {
                        field.onChange(val);
                        // Your own vehicle needs no owner's authorisation.
                        if (val === 'own') setValue('authorised', false);
                      }}
                      options={AGENT_OWNERSHIP.map((o) => ({
                        value: o.value,
                        label: o.label,
                        description: o.value === 'own' ? tx("From your own stock. No owner authorisation needed.") : o.value === 'private' ? tx("An individual owner asked you to sell it.") : tx("A business or organization asked you to sell it."),
                      }))}
                    />
                  )}
                />
              </Field>

              {ownership === 'own' && (
                <Alert tone="info" title={tx("Listed as your own vehicle")}>{tx(
                  "Buyers contact you, and no owner authorisation or authorisation letter is needed for this listing."
                )}</Alert>
              )}

              {(ownership === 'private' || ownership === 'company') && (
                <>
                  <Alert tone="info" title={tx("Owner details stay private")}>{tx(
                    "Buyers see you as the contact. The owner's details are only visible to you and AutoDealer's verification team."
                  )}</Alert>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label={ownership === 'company' ? tx("Company / organization name") : tx("Owner's full name")} required error={tx(errors.ownerName?.message)} htmlFor="vf-oname" hint={tx("As printed on the registration card")}>
                      <Input id="vf-oname" {...register('ownerName')} error={tx(errors.ownerName)} />
                    </Field>
                    <Field label={ownership === 'company' ? tx("Contact person's mobile number") : tx("Owner's mobile number")} required error={tx(errors.ownerPhone?.message)} htmlFor="vf-ophone">
                      <Controller control={control} name="ownerPhone" render={({ field }) => <PhoneInput id="vf-ophone" value={field.value || ''} onChange={field.onChange} onBlur={field.onBlur} error={tx(errors.ownerPhone)} />} />
                    </Field>
                  </div>
                </>
              )}

              {ownership && (
                <Field label={tx("Modifications")} optional error={tx(errors.modifications?.message)} htmlFor="vf-mods" hint={tx(
                  "Aftermarket parts, CNG kit, wraps, lift kits. Say whether they're endorsed on the RC."
                )}>
                  <Textarea id="vf-mods" rows={3} {...register('modifications')} error={tx(errors.modifications)} placeholder={tx("e.g. Company-fitted CNG kit, endorsed on RC")} />
                </Field>
              )}

              {(ownership === 'private' || ownership === 'company') && (
                <Controller
                  control={control}
                  name="authorised"
                  render={({ field }) => (
                    <div>
                      <Checkbox
                        checked={!!field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                        label={ownership === 'company' ? tx("The company/organization has authorised me to list and sell this vehicle") : tx("The owner has authorised me to list and sell this vehicle")}
                        description={state.config.agentAuthorizationRequired ? tx(
                          "Upload the signed authorisation letter under ID & authorisation before publishing."
                        ) : tx(
                          "A signed letter is optional under the current policy, but speeds up verification."
                        )}
                      />
                      {errors.authorised && <p className="field-error">{tx(errors.authorised.message)}</p>}
                    </div>
                  )}
                />
              )}
            </div>
          )}

          {key === 'specs' && (
            <div className="space-y-4">
              {/* The specification fields chosen for this category in Admin → Categories */}
              {T.specFields.length > 0 && (
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {T.specFields.map(({ key: k, required }) => {
                    const f = SPEC_FIELDS[k];
                    return (
                      <Field key={k} label={tx(f.label)} required={required} optional={!required} error={tx(errors[k]?.message)} htmlFor={`vf-${k}`} hint={tx(f.hint)} className={f.type === 'text' ? 'col-span-2' : undefined}>
                        {f.type === 'select' ? (
                          <Select id={`vf-${k}`} {...register(k)} placeholder={tx("Select")} options={f.options} error={tx(errors[k])} />
                        ) : (
                          <Input id={`vf-${k}`} {...register(k)} inputMode={f.type === 'number' ? 'numeric' : f.type === 'decimal' ? 'decimal' : undefined} suffix={tx(f.unit)} error={tx(errors[k])} />
                        )}
                      </Field>
                    );
                  })}
                </div>
              )}
              <Controller
                control={control}
                name="features"
                render={({ field }) => (
                  <fieldset>
                    <legend className="label">{tx("Features")}</legend>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {T.features.map((f) => (
                        <Checkbox
                          key={f}
                          label={tx(f)}
                          checked={field.value?.includes(f)}
                          onChange={(e) => field.onChange(e.target.checked ? [...(field.value || []), f] : field.value.filter((x) => x !== f))}
                        />
                      ))}
                    </div>
                  </fieldset>
                )}
              />
              <Field label={tx("Description")} required error={tx(errors.description?.message)} htmlFor="vf-desc" hint={tx(
                "{length}/1,500 · Mention service history, accidents, tyres and why you're selling",
                {
                  length: (watch('description') || '').length
                }
              )}>
                <Textarea id="vf-desc" rows={6} {...register('description')} error={tx(errors.description)} />
              </Field>
            </div>
          )}

          {key === 'photos' && (
            <div className="space-y-4">
              <Controller control={control} name="photos" render={({ field }) => <PhotoUploader photos={field.value || []} onChange={field.onChange} />} />
              {(watch('photos') || []).length === 0 && (
                <Alert tone="warn" title={tx("Listings with photos get far more calls")}>{tx(
                  "You can publish without photos, but add at least the front, side, rear, cabin and odometer. Until you do, buyers see an illustrated placeholder."
                )}</Alert>
              )}
            </div>
          )}

          {key === 'preview' && (
            <div className="space-y-5">
              <div className="grid gap-5 md:grid-cols-[280px_1fr]">
                <div className="pointer-events-none">
                  <VehicleCard vehicle={preview} />
                </div>
                <DL
                  cols={2}
                  items={[
                    ['Price', tzs(preview.price)],
                    [T.usage === 'hours' ? 'Hours used' : 'Kilometres', usageText(preview)],
                    ['Fuel / gearbox', `${preview.fuel} · ${preview.transmission}`],
                    ['Ownership', preview.owners],
                    ['Registration', <Plate key="p" value={preview.regNumber} size="sm" />],
                    ['VIN', <span key="v" className="font-mono text-[12.5px]">{tx(preview.vin)}</span>],
                    ['Location', preview.city],
                    ['Photos', `${preview.photos.length} uploaded`],
                    mode === 'agent' && ['Owner (private)', ownership === 'own' ? 'Your own vehicle' : [AGENT_OWNERSHIP.find((o) => o.value === ownership)?.short, preview.ownerInfo?.name].filter(Boolean).join(': ')],
                  ]}
                />
              </div>
              <div className="rounded-xl border border-mist-200">
                <p className="border-b border-mist-100 px-4 py-3 text-sm font-bold">{tx("Before your listing goes live")}</p>
                <ul className="divide-y divide-mist-100 text-sm">
                  <li className="flex items-start gap-3 px-4 py-3">
                    {liveDups.length ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-bad-600" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok-600" />}
                    <span>{liveDups.length ? tx("Duplicate check: matches an active listing — publishing will be blocked") : tx("Duplicate check: no active listing uses this registration number or VIN")}</span>
                  </li>
                  {docsNeeded.map(([type, label, to]) => {
                    const missing = missingDocs.some(([t]) => t === type);
                    return (
                      <li key={type} className="flex items-start gap-3 px-4 py-3">
                        {missing ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn-600" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok-600" />}
                        <span className="flex-1">
                          {tx(label)}: {missing ? tx("not uploaded yet") : tx("uploaded (review happens after publishing)")}
                          {missing && (
                            <Button variant="ghost" size="sm" to={to} className="ml-1 h-auto px-1 py-0 text-accent-700 underline">{tx("Upload now")}</Button>
                          )}
                        </span>
                      </li>
                    );
                  })}
                  <li className="flex items-start gap-3 px-4 py-3">
                    {existing?.paymentStatus === 'paid' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok-600" /> : <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" />}
                    <span>{existing?.paymentStatus === 'paid' ? tx("Listing fee: already paid") : tx(
                      "Listing fee: paid on the next screen. The listing goes live automatically once payment succeeds."
                    )}</span>
                  </li>
                </ul>
              </div>
              {missingDocs.length > 0 && (
                <Alert tone="warn" title={tx("Upload your documents to publish")}>{tx(
                  "You can save this as a draft now. Publishing needs the documents above to be uploaded; our team verifies them after the listing goes live."
                )}</Alert>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mist-100 bg-mist-50/60 px-5 py-3.5">
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="secondary" icon={ArrowLeft} onClick={back}>{tx("Back")}</Button>
            ) : (
              <Button variant="ghost" to={onCancelTo}>{tx("Cancel")}</Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {key === 'preview' ? (
              <>
                <Button variant="secondary" icon={Save} onClick={saveDraft}>
                  {existing ? tx("Save changes") : tx("Save as draft")}
                </Button>
                <Button icon={CreditCard} onClick={publish} loading={busy} disabled={missingDocs.length > 0}>
                  {existing?.paymentStatus === 'paid' ? tx("Save & keep live") : credits > 0 ? tx("Continue to publish · {credits} credit{v1} left", {
                    credits,
                    v1: credits === 1 ? '' : 's'
                  }) : tx("Continue to payment")}
                </Button>
              </>
            ) : (
              <Button iconRight={ArrowRight} onClick={next}>{tx("Continue")}</Button>
            )}
          </div>
        </div>
      </form>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <div className="card p-4">
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-mist-500">{tx("Live preview")}</p>
          <p className="mt-2 font-display text-lg font-bold" style={{ fontStretch: '108%' }}>
            {[watch('year'), make, model].filter(Boolean).join(' ') || tx("Your {noun}", {
              noun: T.noun
            })}
          </p>
          <p className="text-sm text-mist-500">{tx(watch('variant')) || tx("Variant")}</p>
          <p className="mt-2 font-display text-xl font-bold num">{watch('price') ? tzs(Number(String(watch('price')).replace(/,/g, ''))) : tx("TSh —")}</p>
          {regNumber && (
            <div className="mt-3">
              <Plate value={regNumber} size="sm" />
            </div>
          )}
        </div>
        <div className={cn('card p-4 text-[13px] text-mist-600')}>
          <p className="mb-1.5 font-semibold text-ink-900">{tx("How publishing works")}</p>
          <ol className="list-decimal space-y-1 pl-4">
            <li>{tx("Fill in details and check the preview.")}</li>
            <li>{credits > 0 ? tx("Publish with a credit from your pack (or pay the listing fee).") : tx("Pay the listing fee.")}</li>
            <li>{tx("Your listing goes live straight away.")}</li>
            <li>{tx("Our team reviews your documents and adds a \"Verified\" badge.")}</li>
          </ol>
        </div>
      </aside>

      <DuplicateModal open={!!dups} onClose={() => setDups(null)} duplicates={dups?.list} regNumber={normId(regNumber)} vin={(vin || '').toUpperCase()} supportTo={mode === 'seller' ? '/seller/listing-status' : '/support'} />
    </div>
  );
}

export { ACTIVE_STATUSES };
