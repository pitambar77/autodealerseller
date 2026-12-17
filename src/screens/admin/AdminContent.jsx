import { tx } from '@/i18n';
// Admin → Website content: the home page banner slides, trust indicators, popular categories, brand logos, the cities list and city photos.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BadgeCheck, Eye, EyeOff, ImagePlus, Images, Pencil, Plus, RotateCcw, Tag, Trash2, Type, Upload } from 'lucide-react';
import { isPublic, useStore } from '../../store/AppStore';
import { api, fileToDataUrl } from '../../lib/api';
import { Alert, Badge, Button, Checkbox, ConfirmDialog, Field, Input, Modal, MoneyInput, PageHeader, SearchInput, Section, Select, Tabs, Textarea, resizeImage, useToast } from '../../components/ui';
import { BrandLogo, builtInBrandLogo } from '../../components/vehicle/BrandLogo';
import { TYPE_KEYS, VEHICLE_TYPES, bodyTitle, categoryOf } from '../../data/vehicleTypes';
import { FUELS, makesFor } from '../../data/catalog';
import { HeadingEditor } from '../../components/ui/HeadingEditor';
import { HeadingPieces } from '../../components/layout/HeroHeading';
import { DEFAULT_HEADING, HEADING_MAX_CHARS, HEADING_MAX_LINES, cleanHeading, hasHeading, headingText } from '../../config/heading';
import { TRUST_ICON_OPTIONS, TrustIcon, TrustIndicators } from '../../components/layout/TrustIndicators';
import { DEFAULT_CONFIG, MAX_TRUST_INDICATORS } from '../../config/site';
import { CitiesManager } from './CitiesManager';
import { CityPhotos } from './AdminSettings';
import { TranslationsManager } from './TranslationsManager';

const MAX_MB = 6;

function SlideEditor({ slide, onClose, onSaved }) {
  const toast = useToast();
  const isNew = !slide.id;
  const [d, setD] = useState({ heading: slide.heading?.length ? slide.heading : slide.title ? [{ text: slide.title }] : [], subtitle: slide.subtitle || '', ctaLabel: slide.ctaLabel || '', ctaLink: slide.ctaLink || '', alt: slide.alt || '' });
  const headingCheck = cleanHeading(d.heading);
  const [image, setImage] = useState(null); // data URL of a newly chosen photo
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef(null);
  const pick = async (f) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setErr('Use a JPG, PNG or WebP photo.');
    if (f.size > MAX_MB * 1048576) return setErr(tx("Keep the photo under {MAX_MB} MB.", {
      MAX_MB
    }));
    setErr('');
    setImage(await fileToDataUrl(f));
  };
  const save = async () => {
    if (isNew && !image) return setErr('Choose a photo for the slide.');
    if (d.ctaLabel && !d.ctaLink) return setErr('Add where the button goes, e.g. /cars or /dealers.');
    if (headingCheck.error) return setErr(headingCheck.error);
    setBusy(true);
    try {
      const body = { ...d, heading: headingCheck.segments, ...(image ? { imageData: image } : {}) };
      const r = isNew ? await api('POST', '/admin/banners', body) : await api('PATCH', `/admin/banners/${slide.id}`, body);
      onSaved(r);
      toast(isNew ? 'Slide added. It shows on the home page now.' : 'Slide updated.');
      onClose();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const preview = image || slide.imageUrl;
  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={isNew ? tx("Add a banner slide") : tx("Edit banner slide")}
      description={tx(
        "A wide landscape photo works best (at least 1920 × 800 px). Text is optional: without a headline the slide shows the standard heading."
      )}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button onClick={save} loading={busy}>
            {isNew ? tx("Add slide") : tx("Save slide")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {err && <Alert tone="error">{tx(err)}</Alert>}
        <button
          type="button"
          onClick={() => file.current?.click()}
          className="group relative block aspect-[12/5] w-full overflow-hidden rounded-xl border-2 border-dashed border-mist-300 bg-mist-50 hover:border-accent-400"
        >
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : null}
          <span className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-semibold ${preview ? 'bg-ink-950/45 text-white opacity-0 transition-opacity group-hover:opacity-100' : 'text-mist-600'}`}>
            <Upload className="h-6 w-6" /> {preview ? tx("Replace photo") : tx("Choose a photo")}
          </span>
        </button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <div>
          <p className="label">{tx("Headline ")}<span className="font-normal text-mist-500">{tx("(optional: empty uses the standard heading)")}</span>
          </p>
          <HeadingEditor id="sl-heading" value={d.heading} onChange={(h) => setD((x) => ({ ...x, heading: h }))} placeholder={tx("e.g. Year-end deals on SUVs")} error={tx(headingCheck.error)} />
          {headingCheck.error && <p className="field-error">{tx(headingCheck.error)}</p>}
        </div>
        <Field label={tx("Photo description")} htmlFor="sl-alt" optional hint={tx("For screen readers, e.g. “Blue sports car on a mountain road”")}>
          <Input id="sl-alt" maxLength={140} value={d.alt} onChange={(e) => setD({ ...d, alt: e.target.value })} />
        </Field>
        <Field label={tx("Text under the headline")} htmlFor="sl-sub" optional>
          <Textarea id="sl-sub" rows={2} maxLength={220} value={d.subtitle} onChange={(e) => setD({ ...d, subtitle: e.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("Button text")} htmlFor="sl-cta" optional hint={tx("e.g. “See the offers”")}>
            <Input id="sl-cta" maxLength={30} value={d.ctaLabel} onChange={(e) => setD({ ...d, ctaLabel: e.target.value })} />
          </Field>
          <Field label={tx("Button goes to")} htmlFor="sl-link" optional hint={tx("A page here (/cars, /dealers) or https://…")}>
            <Input id="sl-link" value={d.ctaLink} onChange={(e) => setD({ ...d, ctaLink: e.target.value })} placeholder={"/cars"} className="font-mono text-[13px]" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function BannerManager() {
  const { setConfig } = useStore();
  const toast = useToast();
  const [slides, setSlides] = useState(null);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const apply = (r) => {
    setSlides(r.slides);
    setConfig(r.config); // the home page updates at once
  };
  useEffect(() => {
    api('GET', '/admin/banners').then(apply).catch((e) => toast(e.message, { tone: 'error' }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (p, msg) => {
    try {
      apply(await p);
      if (msg) toast(msg, { tone: 'info' });
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };
  const move = (i, dir) => {
    const ids = slides.map((x) => x.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    run(api('POST', '/admin/banners/reorder', { ids }));
  };
  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Images className="h-4 w-4" />{tx(" Home page banner")}</span>
      }
      description={tx(
        "Photos that slide behind the home page headline, in this order. Hidden slides stay here for later."
      )}
      actions={
        <Button size="sm" icon={ImagePlus} onClick={() => setEditing({})} disabled={!slides || slides.length >= 10}>{tx("Add slide")}</Button>
      }
      bodyClass="p-0"
    >
      {!slides ? (
        <p className="p-5 text-sm text-mist-500">{tx("Loading…")}</p>
      ) : (
        <ul className="divide-y divide-mist-100">
          {slides.map((sl, i) => (
            <li key={sl.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <img src={sl.imageUrl} alt={tx(sl.alt) || ''} className={`aspect-[12/5] w-full shrink-0 rounded-lg bg-mist-100 object-cover sm:w-48 ${sl.enabled === false ? 'opacity-40 grayscale' : ''}`} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">{tx("Slide ")}{i + 1} {sl.enabled === false && <Badge>{tx("Hidden")}</Badge>}
                </p>
                <p className="truncate text-[13.5px] text-mist-700">{tx(sl.title) || <span className="text-mist-500">{tx("Standard headline")}</span>}</p>
                {sl.ctaLabel && (
                  <p className="text-[12.5px] text-mist-500">{tx("Button “")}{tx(sl.ctaLabel)}” → <span className="font-mono">{tx(sl.ctaLink)}</span>
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" className="btn-icon" aria-label={tx("Move up")} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" className="btn-icon" aria-label={tx("Move down")} disabled={i === slides.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" className="btn-icon" aria-label={sl.enabled === false ? tx("Show slide") : tx("Hide slide")} title={sl.enabled === false ? tx("Show") : tx("Hide")} onClick={() => run(api('PATCH', `/admin/banners/${sl.id}`, { enabled: sl.enabled === false }), sl.enabled === false ? 'Slide shown.' : 'Slide hidden.')}>
                  {sl.enabled === false ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <button type="button" className="btn-icon" aria-label={tx("Edit slide")} onClick={() => setEditing(sl)}>
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" className="btn-icon text-bad-600" aria-label={tx("Remove slide")} onClick={() => setRemoving(sl)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <SlideEditor slide={editing} onClose={() => setEditing(null)} onSaved={apply} />}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={tx("Remove this slide?")}
        message={tx("It disappears from the home page. To keep it for later, hide it instead.")}
        confirmLabel={tx("Remove")}
        tone="danger"
        onConfirm={() => run(api('DELETE', `/admin/banners/${removing.id}`), 'Slide removed.')}
      />
    </Section>
  );
}

const SELL_ACTIONS = [
  { value: 'smart', label: 'Smart: sellers to their listing form, others to the Sell page' },
  { value: 'sell', label: 'Always the Sell page (/how-it-works)' },
  { value: 'register', label: 'Registration page (/register)' },
  { value: 'link', label: 'A link I choose' },
];

/** How the heading and buttons look on the banner, at desktop or phone size. */
function BannerPreview({ heading, sellBtn, image, phone }) {
  return (
    <div className={phone ? 'w-[343px] max-w-full' : 'min-w-0 flex-1'}>
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-mist-500">{phone ? tx("Phone") : tx("Desktop")}</p>
      <div className="relative overflow-hidden rounded-xl bg-[#13282D]" style={{ backgroundImage: image ? `url(${image})` : undefined, backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B191D]/90 via-[#13282D]/70 to-[#13282D]/40" />
        <div className="relative px-4 py-5" style={phone ? undefined : { zoom: 0.55 }}>
          <div style={phone ? undefined : { width: 768 }}>
            <p className={`font-display font-extrabold leading-[1.08] tracking-tight text-white ${phone ? 'text-[34px]' : 'text-[60px]'}`}>
              <HeadingPieces segments={heading} />
            </p>
            <div className={`mt-4 grid gap-2 ${sellBtn.enabled ? 'grid-cols-2' : 'grid-cols-1'} ${phone ? '' : 'w-max grid-flow-col'}`}>
              <span className="btn btn-lg btn-primary pointer-events-none px-4">{tx("Explore cars")}</span>
              {sellBtn.enabled && <span className="btn btn-lg btn-sun pointer-events-none truncate px-4 uppercase tracking-wide">{tx(sellBtn.label) || tx("Sell your car")}</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The standard banner heading (coloured words, line breaks) and the "Sell your car" button. */
function BannerTextManager() {
  const { state, setConfig } = useStore();
  const toast = useToast();
  const savedHeading = hasHeading(state.config.heroHeading) ? state.config.heroHeading : DEFAULT_HEADING;
  const savedBtn = { ...DEFAULT_CONFIG.heroSellButton, ...(state.config.heroSellButton || {}) };
  const [heading, setHeading] = useState(savedHeading);
  const [btn, setBtn] = useState(savedBtn);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  useEffect(() => setHeading(hasHeading(state.config.heroHeading) ? state.config.heroHeading : DEFAULT_HEADING), [state.config.heroHeading]);
  useEffect(() => setBtn({ ...DEFAULT_CONFIG.heroSellButton, ...(state.config.heroSellButton || {}) }), [state.config.heroSellButton]);
  const check = cleanHeading(heading, { required: true });
  const changed = JSON.stringify(check.segments) !== JSON.stringify(cleanHeading(savedHeading).segments) || JSON.stringify(btn) !== JSON.stringify(savedBtn);
  const image = (state.config.heroSlides || []).find((h) => h.enabled !== false)?.image;
  const save = async () => {
    const e = {};
    if (check.error) e.heading = check.error;
    if (btn.enabled && (btn.label.trim().length < 2 || btn.label.trim().length > 24)) e.label = 'Use 2–24 characters';
    if (btn.action === 'link' && !/^\/(?!\/)/.test(btn.link.trim()) && !/^https:\/\//.test(btn.link.trim())) e.link = 'Start with / (a page on this site) or https://';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const r = await api('PATCH', '/admin/config', { heroHeading: check.segments, heroSellButton: { ...btn, label: btn.label.trim(), link: btn.link.trim() } });
      setConfig(r.config);
      toast('Banner heading and button saved. The home page shows them straight away.');
    } catch (x) {
      setErr({ form: x.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Type className="h-4 w-4" />{tx(" Banner heading & Sell button")}</span>
      }
      description={tx(
        "The big heading on the home banner (used on every slide that has no headline of its own) and the yellow “Sell your car” button. Size and weight stay the same on desktop and phones; only the words, line breaks and colours change."
      )}
    >
      <div className="space-y-5">
        {err.form && <Alert tone="error">{tx(err.form)}</Alert>}
        <div>
          <p className="label">{tx("Heading")}</p>
          <HeadingEditor id="hero-heading" value={heading} onChange={setHeading} error={tx(err.heading) || tx(check.error)} />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <span className={err.heading || check.error ? 'text-bad-600' : 'text-mist-500'}>
              {tx(err.heading) || tx(check.error) || tx(
                "{length}/{HEADING_MAX_CHARS} characters · {length2}/{HEADING_MAX_LINES} lines",
                {
                  length: headingText(heading).replace(/\n/g, '').length,
                  HEADING_MAX_CHARS,
                  length2: headingText(heading).split('\n').length,
                  HEADING_MAX_LINES
                }
              )}
            </span>
            <button type="button" className="inline-flex items-center gap-1 font-semibold text-mist-600 hover:text-ink-900" onClick={() => setHeading(DEFAULT_HEADING)}>
              <RotateCcw className="h-3.5 w-3.5" />{tx(" Use the standard heading")}</button>
          </div>
        </div>

        <fieldset className="rounded-xl border border-mist-200 p-4">
          <legend className="label px-1">{tx("“Sell your car” button")}</legend>
          <div className="space-y-3">
            <Checkbox checked={btn.enabled} onChange={() => setBtn({ ...btn, enabled: !btn.enabled })} label={tx("Show the button on the banner")} />
            {btn.enabled && (
              <div className="grid gap-3 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
                <Field label={tx("Button text")} htmlFor="sell-label" error={tx(err.label)}>
                  <Input id="sell-label" maxLength={24} value={btn.label} onChange={(e) => setBtn({ ...btn, label: e.target.value })} error={tx(err.label)} />
                </Field>
                <Field label={tx("When clicked, go to")} htmlFor="sell-action">
                  <Select id="sell-action" value={btn.action} onChange={(e) => setBtn({ ...btn, action: e.target.value })} options={SELL_ACTIONS} />
                </Field>
                {btn.action === 'link' && (
                  <Field label={tx("Link")} htmlFor="sell-link" error={tx(err.link)} hint={tx("A page here (/dealers, /how-it-works) or https://… (opens in a new tab)")} className="md:col-span-2">
                    <Input id="sell-link" value={btn.link} placeholder={"/how-it-works"} onChange={(e) => setBtn({ ...btn, link: e.target.value })} error={tx(err.link)} className="font-mono text-[13px]" />
                  </Field>
                )}
              </div>
            )}
          </div>
        </fieldset>

        <div>
          <p className="label">{tx("Preview")}</p>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <BannerPreview heading={check.segments.length ? tx(check.segments) : tx(heading)} sellBtn={btn} image={image} />
            <BannerPreview heading={check.segments.length ? tx(check.segments) : tx(heading)} sellBtn={btn} image={image} phone />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {changed && (
            <Button variant="ghost" onClick={() => { setHeading(savedHeading); setBtn(savedBtn); setErr({}); }}>{tx("Discard changes")}</Button>
          )}
          <Button onClick={save} loading={busy} disabled={!changed}>{tx("Save heading & button")}</Button>
        </div>
      </div>
    </Section>
  );
}

/** What a popular-category tile opens, in words ("Cars · SUV · from TSh 87,000,000"). */
function tileSummary(t) {
  const T = VEHICLE_TYPES[t.category];
  const money = (n) => `TSh ${Number(n).toLocaleString('en-US')}`;
  return [
    tx(T?.plural || t.category),
    t.body && tx(bodyTitle(t.body)),
    t.fuel && tx(t.fuel),
    t.minPrice != null && t.maxPrice != null ? `${money(t.minPrice)}–${money(t.maxPrice)}` : t.minPrice != null ? tx('from {price}', { price: money(t.minPrice) }) : t.maxPrice != null ? tx('up to {price}', { price: money(t.maxPrice) }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
const tileFits = (t, v) =>
  categoryOf(v) === t.category && (!t.body || v.bodyType === t.body) && (!t.fuel || v.fuel === t.fuel) && (t.minPrice == null || v.price >= Number(t.minPrice)) && (t.maxPrice == null || v.price <= Number(t.maxPrice));

function TileEditor({ tile, onClose, onSaved }) {
  const { state } = useStore();
  const isNew = !tile.id;
  const [d, setD] = useState({ label: tile.label || '', category: tile.category || TYPE_KEYS[0], body: tile.body || '', fuel: tile.fuel || '', minPrice: tile.minPrice ?? '', maxPrice: tile.maxPrice ?? '', enabled: tile.enabled !== false });
  const [photo, setPhoto] = useState(null); // new photo as a data URL
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const T = VEHICLE_TYPES[d.category];
  const asNum = (v) => (v === '' || v == null ? null : Number(v));
  const preview = { ...d, minPrice: asNum(d.minPrice), maxPrice: asNum(d.maxPrice) };
  const matches = state.vehicles.filter((v) => isPublic(v) && tileFits(preview, v)).length;
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return setErr({ image: 'Use a JPG, PNG or WebP photo.' });
    setErr((x) => ({ ...x, image: undefined }));
    setPhoto(await resizeImage(file, 1200));
  };
  const save = async () => {
    const e = {};
    if (d.label.trim().length < 2) e.label = 'Give the tile a name';
    if (isNew && !photo) e.image = 'Add a photo';
    if (preview.minPrice != null && preview.maxPrice != null && preview.minPrice > preview.maxPrice) e.maxPrice = 'Below the lowest price';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const body = { ...d, label: d.label.trim(), minPrice: preview.minPrice, maxPrice: preview.maxPrice, ...(photo ? { imageData: photo } : {}) };
      const r = isNew ? await api('POST', '/admin/popular-categories', body) : await api('PATCH', `/admin/popular-categories/${tile.id}`, body);
      onSaved(r.section, isNew ? 'Tile added.' : 'Tile saved.');
      onClose();
    } catch (x) {
      setErr({ form: x.message, ...(x.fields || {}) });
    } finally {
      setBusy(false);
    }
  };
  const shown = photo || tile.image;
  return (
    <Modal
      open
      side
      onClose={onClose}
      title={isNew ? tx("Add a popular category") : tx("Edit “{label}”", {
        label: tile.label
      })}
      description={tx(
        "A photo tile on the home page that opens a vehicle category with these filters."
      )}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button onClick={save} loading={busy}>
            {isNew ? tx("Add tile") : tx("Save tile")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {err.form && <Alert tone="error">{tx(err.form)}</Alert>}
        <div>
          <p className="label">{tx("Photo")}</p>
          <label className={`group relative block aspect-[16/9] cursor-pointer overflow-hidden rounded-xl border-2 border-dashed ${err.image ? 'border-bad-500' : 'border-mist-200'} bg-mist-50`}>
            {shown ? <img src={shown} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center gap-2 text-sm font-semibold text-mist-500"><ImagePlus className="h-5 w-5" />{tx(" Choose a photo")}</span>}
            {shown && <span className="absolute inset-x-0 bottom-0 bg-black/55 py-1.5 text-center text-[12.5px] font-semibold text-white opacity-0 transition group-hover:opacity-100">{tx("Change photo")}</span>}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} aria-label={shown ? tx("Change photo") : tx("Choose a photo")} />
          </label>
          <p className={`mt-1 text-[12.5px] ${err.image ? 'text-bad-600' : 'text-mist-500'}`}>{tx(err.image) || tx(
            "A wide landscape photo (shown at 16:9). JPG, PNG or WebP; it is resized automatically."
          )}</p>
        </div>
        <Field label={tx("Name on the tile")} htmlFor="pc-label" error={tx(err.label)} required>
          <Input id="pc-label" maxLength={30} value={d.label} onChange={(e) => { setD({ ...d, label: e.target.value }); if (err.label) setErr((x) => ({ ...x, label: undefined })); }} placeholder={tx("e.g. Tipper trucks")} error={tx(err.label)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("Vehicle category")} htmlFor="pc-cat">
            <Select id="pc-cat" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value, body: '' })} options={TYPE_KEYS.map((k) => ({ value: k, label: VEHICLE_TYPES[k].plural }))} />
          </Field>
          <Field label={tx(T?.bodyLabel) || tx("Type")} htmlFor="pc-body" optional>
            <Select id="pc-body" value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} placeholder={tx("Any {v0}", {
              v0: (T?.bodyLabel || 'type').toLowerCase()
            })} options={(T?.bodies || []).map((b) => ({ value: b, label: bodyTitle(b) }))} />
          </Field>
          <Field label={tx("Fuel")} htmlFor="pc-fuel" optional>
            <Select id="pc-fuel" value={d.fuel} onChange={(e) => setD({ ...d, fuel: e.target.value })} placeholder={tx("Any fuel")} options={FUELS} />
          </Field>
          <div />
          <Field label={tx("Price from")} htmlFor="pc-minp" optional>
            <MoneyInput id="pc-minp" placeholder={tx("No minimum")} value={d.minPrice} onValueChange={(v) => setD({ ...d, minPrice: v })} />
          </Field>
          <Field label={tx("Price up to")} htmlFor="pc-maxp" optional error={tx(err.maxPrice)}>
            <MoneyInput id="pc-maxp" placeholder={tx("No maximum")} value={d.maxPrice} onValueChange={(v) => { setD({ ...d, maxPrice: v }); if (err.maxPrice) setErr((x) => ({ ...x, maxPrice: undefined })); }} error={tx(err.maxPrice)} />
          </Field>
        </div>
        <Checkbox checked={d.enabled} onChange={() => setD({ ...d, enabled: !d.enabled })} label={tx("Show on the home page")} />
        <p className="rounded-xl bg-mist-50 px-3.5 py-2.5 text-[13px] text-mist-600">{tx("Opens ")}<b className="text-ink-900">{tx(tileSummary(preview))}</b>. <span className="num">{tx(matches)}</span>{tx(" vehicle")}{matches === 1 ? '' : 's'}{tx(" match right now.")}</p>
      </div>
    </Modal>
  );
}

/** "Popular categories" on the home page: heading, tiles, their photos, filters and order. */
function PopularCategoriesManager() {
  const { state, setConfig } = useStore();
  const toast = useToast();
  const section = state.config.popularCategories || DEFAULT_CONFIG.popularCategories;
  const tiles = section.tiles || [];
  const [title, setTitle] = useState(section.title);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setTitle(section.title), [section.title]);
  const apply = (sec, msg) => {
    setConfig({ ...state.config, popularCategories: sec });
    if (msg) toast(msg);
  };
  const run = async (p, msg) => {
    setBusy(true);
    try {
      apply((await p).section, msg);
    } catch (x) {
      toast(x.message, { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };
  const move = (i, dir) => {
    const ids = tiles.map((t) => t.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    run(api('POST', '/admin/popular-categories/reorder', { ids }));
  };
  const count = (t) => state.vehicles.filter((v) => isPublic(v) && tileFits(t, v)).length;
  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Images className="h-4 w-4" />{tx(" Popular categories")}</span>
      }
      description={tx(
        "The photo tiles on the home page. Each opens a vehicle category with filters, for example SUVs, electric cars or tipper trucks. Up to 12; hidden tiles stay here for later."
      )}
      actions={
        <Button size="sm" icon={Plus} disabled={tiles.length >= 12} onClick={() => setEditing({})}>{tx("Add tile")}</Button>
      }
    >
      <div className="space-y-4">
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            run(api('PUT', '/admin/popular-categories/title', { title }), 'Heading saved.');
          }}
        >
          <Field label={tx("Section heading")} htmlFor="pc-title" className="min-w-0 flex-1">
            <Input id="pc-title" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary" disabled={busy || title.trim() === section.title || title.trim().length < 2}>{tx("Save heading")}</Button>
        </form>
        {tiles.length ? (
          <ul className="divide-y divide-mist-100 rounded-xl border border-mist-200">
            {tiles.map((t, i) => (
              <li key={t.id} className={`flex flex-col gap-3 p-3 sm:flex-row sm:items-center ${t.enabled === false ? 'bg-mist-50/70' : ''}`}>
                <span className="relative block aspect-[16/9] w-full shrink-0 overflow-hidden rounded-lg bg-mist-100 sm:w-28">
                  {t.image ? <img src={t.image} alt="" className={`h-full w-full object-cover ${t.enabled === false ? 'opacity-50' : ''}`} /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                    {tx(t.label)} {t.enabled === false && <Badge>{tx("Hidden")}</Badge>}
                  </p>
                  <p className="text-[13px] text-mist-600">
                    {tx(tileSummary(t))} · <span className="num">{tx(count(t))}</span>{tx(" for sale")}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" className="btn-icon" disabled={busy} aria-label={t.enabled === false ? tx("Show {label}", {
                    label: t.label
                  }) : tx("Hide {label}", {
                    label: t.label
                  })} title={t.enabled === false ? tx("Show") : tx("Hide")} onClick={() => run(api('PATCH', `/admin/popular-categories/${t.id}`, { enabled: t.enabled === false }))}>
                    {t.enabled === false ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <button type="button" className="btn-icon" disabled={busy || i === 0} aria-label={tx("Move {label} up", {
                    label: t.label
                  })} onClick={() => move(i, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" className="btn-icon" disabled={busy || i === tiles.length - 1} aria-label={tx("Move {label} down", {
                    label: t.label
                  })} onClick={() => move(i, 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" className="btn-icon" aria-label={tx("Edit {label}", {
                    label: t.label
                  })} onClick={() => setEditing(t)}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" className="btn-icon text-bad-600" disabled={busy} aria-label={tx("Delete {label}", {
                    label: t.label
                  })} onClick={() => setDeleting(t)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-mist-200 p-4 text-sm text-mist-500">{tx("No tiles: the section is hidden on the home page. Add one to show it.")}</p>
        )}
      </div>
      {editing && <TileEditor tile={editing} onClose={() => setEditing(null)} onSaved={apply} />}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        tone="danger"
        title={tx("Delete “{label}”?", {
          label: deleting?.label
        })}
        message={tx(
          "The tile and its uploaded photo are removed from the home page. To keep it for later, hide it instead."
        )}
        confirmLabel={tx("Delete tile")}
        onConfirm={() => run(api('DELETE', `/admin/popular-categories/${deleting.id}`), 'Tile deleted.')}
      />
    </Section>
  );
}

/** One brand: its current logo, where it comes from, and upload / replace / remove. */
function BrandLogoCard({ make, count, uploaded, builtIn, onChanged }) {
  const toast = useToast();
  const input = useRef(null);
  const [busy, setBusy] = useState(null);
  const source = uploaded ? ['green', 'Uploaded'] : builtIn ? ['neutral', 'Built-in'] : ['amber', 'Initials only'];
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return toast('Choose a PNG, JPG or WebP image.', { tone: 'error' });
    if (file.size > 10 * 1024 * 1024) return toast('That image is over 10 MB.', { tone: 'error' });
    setBusy('up');
    try {
      const r = await api('PUT', `/admin/brand-logos/${encodeURIComponent(make)}`, { imageData: await resizeImage(file, 400) });
      onChanged(r.config);
      toast(tx("{make} logo {v1}. It shows on the website straight away.", {
        make,
        v1: uploaded ? tx("replaced") : tx("added")
      }));
    } catch (x) {
      toast(x.message, { tone: 'error', title: tx("The logo wasn't saved") });
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    setBusy('rm');
    try {
      const r = await api('DELETE', `/admin/brand-logos/${encodeURIComponent(make)}`);
      onChanged(r.config);
      toast(builtIn ? tx("{make} is back to its built-in logo.", {
        make
      }) : tx("{make} now shows its initials.", {
        make
      }), { tone: 'info' });
    } catch (x) {
      toast(x.message, { tone: 'error' });
    } finally {
      setBusy(null);
    }
  };
  return (
    <li className="flex flex-col items-center rounded-xl border border-mist-200 bg-white p-3 text-center">
      <BrandLogo make={make} size="lg" />
      <p className="mt-2 w-full truncate text-[14px] font-bold text-ink-900" title={tx(make)}>{tx(make)}</p>
      <p className="mb-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[12px] text-mist-500">
        <Badge tone={source[0]}>{tx(source[1])}</Badge>
        <span className="whitespace-nowrap">{count ? tx("{count} listed", {
          count
        }) : tx("none listed")}</span>
      </p>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={upload} aria-label={tx("{v0} the {make} logo", {
        v0: uploaded || builtIn ? tx("Replace") : tx("Upload"),
        make
      })} tabIndex={-1} />
      <div className="mt-auto flex w-full flex-nowrap justify-center gap-1">
        <Button size="sm" variant="secondary" icon={Upload} loading={busy === 'up'} disabled={!!busy} onClick={() => input.current?.click()} className="px-2.5">
          {uploaded || builtIn ? tx("Replace") : tx("Upload")}
        </Button>
        {uploaded && (
          <Button size="sm" variant="ghost" icon={Trash2} loading={busy === 'rm'} disabled={!!busy} onClick={remove} aria-label={tx("Remove the uploaded {make} logo", {
            make
          })} className="text-bad-600" />
        )}
      </div>
    </li>
  );
}

/** Logos for vehicle brands (Popular brands on the home page, brand filters), per category. */
function BrandLogosManager() {
  const { state, setConfig } = useStore();
  const uploaded = state.config.brandLogos || {};
  const [cat, setCat] = useState(TYPE_KEYS[0]);
  const [q, setQ] = useState('');
  const [show, setShow] = useState('all');
  const counts = useMemo(() => {
    const c = {};
    for (const v of state.vehicles) if (isPublic(v) && v.make) {
      const k = categoryOf(v);
      (c[k] ||= {})[v.make] = (c[k][v.make] || 0) + 1;
    }
    return c;
  }, [state.vehicles]);
  const brandsFor = (k) => [...new Set([...makesFor(k), ...Object.keys(counts[k] || {})])].sort((a, b) => (counts[k]?.[b] || 0) - (counts[k]?.[a] || 0) || a.localeCompare(b));
  const all = brandsFor(cat);
  const missing = (m) => !uploaded[m] && !builtInBrandLogo(m);
  const list = all.filter((m) => m.toLowerCase().includes(q.trim().toLowerCase())).filter((m) => (show === 'missing' ? missing(m) : show === 'uploaded' ? !!uploaded[m] : true));
  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Tag className="h-4 w-4" />{tx(" Brand logos")}</span>
      }
      description={tx(
        "The logos in Popular brands on the home page. An uploaded logo replaces the built-in one; brands without either show their initials. PNG, JPG or WebP, up to 2 MB; a transparent or white background looks best."
      )}
    >
      <div className="space-y-4">
        <Tabs
          value={cat}
          onChange={(k) => {
            setCat(k);
            setQ('');
          }}
          tabs={TYPE_KEYS.map((k) => ({ value: k, label: VEHICLE_TYPES[k].plural, count: brandsFor(k).filter(missing).length || undefined }))}
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput value={q} onChange={setQ} placeholder={tx("Search {v0} brands", {
            v0: VEHICLE_TYPES[cat].plural.toLowerCase()
          })} className="sm:max-w-xs" />
          <Select
            aria-label={tx("Show")}
            value={show}
            onChange={(e) => setShow(e.target.value)}
            options={[
              { value: 'all', label: tx("All brands ({length})", {
                length: all.length
              }) },
              { value: 'missing', label: tx("Showing initials ({length})", {
                length: all.filter(missing).length
              }) },
              { value: 'uploaded', label: tx("Uploaded ({length})", {
                length: all.filter((m) => uploaded[m]).length
              }) },
            ]}
            className="sm:w-56"
          />
          <p className="text-[12.5px] text-mist-500 sm:ml-auto">{tx("The number on each tab is how many brands still show initials.")}</p>
        </div>
        {list.length ? (
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {list.map((m) => (
              <BrandLogoCard key={m} make={m} count={counts[cat]?.[m] || 0} uploaded={uploaded[m]} builtIn={!!builtInBrandLogo(m)} onChanged={(c) => setConfig({ ...state.config, ...c })} />
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-mist-200 p-4 text-sm text-mist-500">{tx("No brands match.")}</p>
        )}
      </div>
    </Section>
  );
}

/** Trust indicators: the short lines with icons under the home banner buttons. */
function TrustManager() {
  const { state, setConfig } = useStore();
  const toast = useToast();
  const saved = state.config.trustIndicators || DEFAULT_CONFIG.trustIndicators;
  const [rows, setRows] = useState(saved);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setRows(state.config.trustIndicators || DEFAULT_CONFIG.trustIndicators), [state.config.trustIndicators]);
  const changed = JSON.stringify(rows) !== JSON.stringify(saved);
  const set = (i, patch) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i, d) => setRows((r) => {
    const n = [...r];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    return n;
  });
  const add = () => setRows((r) => [...r, { id: `ti_new${Date.now().toString(36)}`, text: '', icon: 'badge-check', link: '', enabled: true }]);
  const save = async () => {
    const e = {};
    rows.forEach((t, i) => {
      const n = t.text.trim().length;
      if (n < 2 || n > 40) e[i] = 'Use 2–40 characters';
      else if (t.link && !/^\/(?!\/)/.test(t.link) && !/^https:\/\//.test(t.link)) e[i] = 'Links start with / (a page on this site) or https://';
    });
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const r = await api('PATCH', '/admin/config', { trustIndicators: rows.map((t) => ({ ...t, text: t.text.trim(), link: (t.link || '').trim() })) });
      setConfig(r.config);
      toast('Trust indicators saved. The home page shows them straight away.');
    } catch (x) {
      toast(x.message, { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };
  const shown = rows.filter((t) => t.enabled !== false && t.text.trim());
  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <BadgeCheck className="h-4 w-4" />{tx(" Trust indicators")}</span>
      }
      description={tx(
        "The short lines with icons under the banner buttons on the home page. Up to {MAX_TRUST_INDICATORS}; hidden ones stay here for later.",
        {
          MAX_TRUST_INDICATORS
        }
      )}
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-[#13282D] px-5 py-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/50">{tx("Preview")}</p>
          {shown.length ? <TrustIndicators items={shown} /> : <p className="text-sm text-white/60">{tx("Nothing is shown under the banner.")}</p>}
        </div>
        <ul className="space-y-2">
          {rows.map((t, i) => (
            <li key={t.id} className={`rounded-xl border p-3 ${t.enabled === false ? 'border-dashed border-mist-200 bg-mist-50/60' : 'border-mist-200'}`}>
              <div className="flex flex-col gap-2 md:flex-row md:items-start">
                <div className="flex shrink-0 items-center gap-2 md:w-44">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#13282D]">
                    <TrustIcon name={t.icon} className="h-4 w-4 text-[#F8D000]" />
                  </span>
                  <Select aria-label={tx("Icon for indicator {v0}", {
                    v0: i + 1
                  })} value={t.icon} onChange={(e) => set(i, { icon: e.target.value })} options={TRUST_ICON_OPTIONS.map(({ value, label }) => ({ value, label }))} />
                </div>
                <div className="min-w-0 flex-1">
                  <Input aria-label={tx("Text for indicator {v0}", {
                    v0: i + 1
                  })} value={t.text} maxLength={40} placeholder={tx("e.g. Verified documents")} onChange={(e) => set(i, { text: e.target.value })} error={tx(errors[i])} />
                  {errors[i] && <p className="field-error">{tx(errors[i])}</p>}
                </div>
                <div className="md:w-56">
                  <Input aria-label={tx("Link for indicator {v0}", {
                    v0: i + 1
                  })} value={t.link || ''} placeholder={tx("Link (optional), e.g. /how-it-works")} onChange={(e) => set(i, { link: e.target.value })} />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {t.enabled === false && <Badge>{tx("Hidden")}</Badge>}
                  <button type="button" className="btn-icon" aria-label={t.enabled === false ? tx("Show on the home page") : tx("Hide from the home page")} title={t.enabled === false ? tx("Show") : tx("Hide")} onClick={() => set(i, { enabled: t.enabled === false })}>
                    {t.enabled === false ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <button type="button" className="btn-icon" aria-label={tx("Move up")} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" className="btn-icon" aria-label={tx("Move down")} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" className="btn-icon text-bad-600" aria-label={tx("Remove")} onClick={() => setRows((r) => r.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
          {!rows.length && <li className="rounded-xl border border-dashed border-mist-200 p-4 text-sm text-mist-500">{tx("No trust indicators. Add one, or leave it empty to show none.")}</li>}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" icon={Plus} onClick={add} disabled={rows.length >= MAX_TRUST_INDICATORS}>{tx("Add indicator")}</Button>
          <Button variant="ghost" icon={RotateCcw} onClick={() => setRows(DEFAULT_CONFIG.trustIndicators)}>{tx("Use the standard three")}</Button>
          <span className="flex-1" />
          {changed && (
            <Button variant="ghost" onClick={() => { setRows(saved); setErrors({}); }}>{tx("Discard changes")}</Button>
          )}
          <Button onClick={save} loading={busy} disabled={!changed}>{tx("Save trust indicators")}</Button>
        </div>
      </div>
    </Section>
  );
}

export default function AdminContent() {
  return (
    <div className="space-y-6">
      <PageHeader title={tx("Website content")} description={tx(
        "What visitors see: the home page banner (slides, heading, Sell button and trust indicators), popular categories, brand logos, the cities people can choose, the photos on the Dealers page and the Swahili translations."
      )} />
      <BannerManager />
      <BannerTextManager />
      <TrustManager />
      <PopularCategoriesManager />
      <BrandLogosManager />
      <CitiesManager />
      <CityPhotos />
      <TranslationsManager />
    </div>
  );
}
