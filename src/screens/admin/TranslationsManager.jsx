'use client';
import { tx } from '@/i18n';
// Admin → Website content → Translations. The website's own texts already have Swahili in src/i18n/sw.json.
// Here content admins give Swahili wording for texts they wrote themselves (banner heading, tiles, packages,
// trust indicators, categories, loan providers) and correct any built-in translation. Saved translations
// (config.translations.sw) reach every visitor with the site configuration.
import { useEffect, useMemo, useState } from 'react';
import { Check, Languages, RotateCcw } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { api } from '../../lib/api';
import { dictionary, missingTranslations } from '../../i18n';
import { Badge, Button, SearchInput, Section, Tabs, Textarea, useToast } from '../../components/ui';
import { VEHICLE_TYPES, bodyTitle } from '../../data/vehicleTypes';
import { DEFAULT_HEADING } from '../../config/heading';

const PAGE = 40;
const placeholders = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');

/** Texts admins control, grouped by where they appear. */
function contentTexts(config, categories) {
  const groups = [];
  const group = (name, list) => {
    const texts = [...new Set(list.flat().filter((t) => typeof t === 'string').map((t) => t.trim()).filter((t) => /[A-Za-z]{2,}/.test(t)))];
    if (texts.length) groups.push({ name, texts });
  };
  const headingParts = (segs) => (segs || []).flatMap((s) => String(s?.text || '').split('\n'));
  group('Home page banner', [
    headingParts(config.heroHeading?.length ? config.heroHeading : DEFAULT_HEADING),
    config.heroSellButton?.label || 'Sell your car',
    (config.heroSlides || []).flatMap((s) => [headingParts(s.heading), s.title, s.subtitle, s.ctaLabel, s.alt]),
  ]);
  group('Trust indicators', (config.trustIndicators || []).map((t) => t.text));
  group('Popular categories', [config.popularCategories?.title, (config.popularCategories?.tiles || []).map((t) => t.label)]);
  const p = config.pricing || {};
  group('Packages & prices', [(p.plans || []).flatMap((x) => [x.name, x.features || []]), p.boost ? [p.boost.name, p.boost.features || []] : []]);
  group(
    'Vehicle categories',
    (categories || []).map((c) => {
      const T = VEHICLE_TYPES[c.key];
      return [c.name, c.singular, T?.noun, c.nounPlural, c.tagline, c.typeLabel, c.types || [], (c.types || []).map(bodyTitle), c.fuels || [], c.transmissions || [], c.features || []];
    }),
  );
  group('Loan providers', (config.loanProviders || []).map((l) => [l.tagline, l.description, l.responseTime, l.processingFee, l.desk?.name, l.eligibility || [], l.documents || []]));
  return groups;
}

function Row({ en, builtIn, mine, onSave }) {
  const [text, setText] = useState(mine || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => setText(mine || ''), [mine]);
  const changed = text.trim() !== (mine || '');
  const save = async (value) => {
    if (value && placeholders(value) !== placeholders(en)) return setErr(tx('Keep the {placeholders} from the English text exactly as they are, e.g. {count}.'));
    setErr('');
    setBusy(true);
    try {
      await onSave(en, value);
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="grid gap-2 border-t border-mist-100 px-5 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] md:items-start">
      <div className="min-w-0">
        <p className="whitespace-pre-line break-words text-[13.5px] text-ink-900" lang="en">{en}</p>
        <div className="mt-1">
          {mine ? <Badge tone="green">{tx('Your translation')}</Badge> : builtIn ? <Badge tone="neutral">{tx('Built-in')}</Badge> : <Badge tone="amber">{tx('Not translated')}</Badge>}
        </div>
      </div>
      <div className="min-w-0">
        <Textarea
          rows={en.length > 70 ? 3 : 1}
          lang="sw"
          aria-label={tx('Swahili for “{en}”', { en: en.slice(0, 60) })}
          value={text}
          placeholder={builtIn || ''}
          onChange={(e) => setText(e.target.value)}
          error={err}
        />
        {err && <p className="field-error">{err}</p>}
        {builtIn && !mine && <p className="mt-1 text-[12px] text-mist-500">{tx('Leave empty to keep the built-in Swahili shown above.')}</p>}
      </div>
      <div className="flex gap-1 md:pt-0.5">
        {mine && (
          <Button size="sm" variant="ghost" icon={RotateCcw} disabled={busy} onClick={() => save('')} title={tx('Remove your translation')}>
            {builtIn ? tx('Use built-in') : tx('Remove')}
          </Button>
        )}
        <Button size="sm" icon={Check} loading={busy} disabled={!changed || !text.trim()} onClick={() => save(text.trim())}>
          {tx('Save')}
        </Button>
      </div>
    </li>
  );
}

export function TranslationsManager() {
  const { state, setConfig } = useStore();
  const toast = useToast();
  const [dict, setDict] = useState(null);
  const [tab, setTab] = useState('content');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => {
    dictionary('sw').then(setDict);
  }, []);
  useEffect(() => setLimit(PAGE), [tab, q]);
  const mine = state.config.translations?.sw || {};
  const groups = useMemo(() => contentTexts(state.config, state.categories), [state.config, state.categories]);
  const builtIn = (en) => dict?.[en] || '';
  const isTranslated = (en) => !!(mine[en] || builtIn(en));
  const contentMissing = groups.reduce((n, g) => n + g.texts.filter((t) => !isTranslated(t)).length, 0);
  const swValues = useMemo(() => new Set([...Object.values(dict || {}), ...Object.values(mine)]), [dict, mine]);
  const seen = tab === 'seen' ? missingTranslations().filter((t) => !isTranslated(t) && !swValues.has(t) && !/^[\d\s.,:/+-]+$/.test(t)) : [];

  const save = async (en, text) => {
    const r = await api('PUT', '/admin/translations', { lang: 'sw', en, text });
    setConfig(r.config);
    toast(text ? tx('Swahili saved. Visitors see it on their next page load.') : tx('Your translation was removed.'));
  };

  const match = (en) => !q || `${en}\n${mine[en] || ''}\n${builtIn(en)}`.toLowerCase().includes(q.toLowerCase());
  let list = [];
  if (tab === 'content') list = groups.map((g) => ({ ...g, texts: g.texts.filter(match) })).filter((g) => g.texts.length);
  else if (tab === 'mine') list = [{ name: '', texts: Object.keys(mine).filter(match).sort() }];
  else if (tab === 'all') list = [{ name: '', texts: q.trim().length >= 2 ? Object.keys(dict || {}).filter(match) : [] }];
  else list = [{ name: '', texts: seen.filter(match) }];
  const total = list.reduce((n, g) => n + g.texts.length, 0);
  let left = limit;
  const visible = list.map((g) => {
    const texts = g.texts.slice(0, Math.max(0, left));
    left -= texts.length;
    return { ...g, texts };
  });

  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Languages className="h-4 w-4" />
          {tx('Translations (Kiswahili)')}
        </span>
      }
      description={tx(
        'English is the default language. The website’s own wording is already translated into Kiswahili; here you add Swahili for texts you wrote yourself (banner heading, tiles, packages, categories) and correct any built-in translation. Listings and messages written by users are shown as they were written.',
      )}
      bodyClass="p-0"
    >
      <div className="space-y-3 px-5 pt-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'content', label: tx('Your website content'), count: contentMissing || undefined },
            { value: 'mine', label: tx('Your translations'), count: Object.keys(mine).length || undefined },
            { value: 'all', label: tx('Search all texts') },
            { value: 'seen', label: tx('Seen without Swahili') },
          ]}
        />
        <SearchInput value={q} onChange={setQ} placeholder={tx('Search English or Swahili')} className="max-w-md" />
        {tab === 'content' && <p className="text-[13px] text-mist-600">{tx('The number on the tab is how many of your texts have no Swahili yet. Visitors who chose Kiswahili see those in English.')}</p>}
        {tab === 'all' && <p className="text-[13px] text-mist-600">{tx('Type at least 2 letters to find any text on the website and change its Swahili.')}</p>}
        {tab === 'seen' && <p className="text-[13px] text-mist-600">{tx('Texts this browser showed in English while Kiswahili was chosen. Browse the website in Kiswahili first, then come back here. Names and other user-written text also appear here; skip those.')}</p>}
      </div>
      {!dict ? (
        <p className="px-5 py-6 text-sm text-mist-500">{tx('Loading…')}</p>
      ) : total === 0 ? (
        <p className="px-5 py-6 text-sm text-mist-500">{tab === 'all' && q.trim().length < 2 ? '' : tx('Nothing to show.')}</p>
      ) : (
        <div className="mt-3">
          {visible.map((g) =>
            g.texts.length ? (
              <div key={g.name || 'list'}>
                {g.name && <p className="bg-mist-50 px-5 py-2 text-[12px] font-semibold uppercase tracking-wider text-mist-500">{tx(g.name)}</p>}
                <ul>
                  {g.texts.map((en) => (
                    <Row key={en} en={en} builtIn={builtIn(en)} mine={mine[en]} onSave={save} />
                  ))}
                </ul>
              </div>
            ) : null,
          )}
          {total > limit && (
            <div className="border-t border-mist-100 px-5 py-3">
              <Button size="sm" variant="secondary" onClick={() => setLimit((n) => n + PAGE)}>
                {tx('Show more ({n} left)', { n: total - limit })}
              </Button>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
