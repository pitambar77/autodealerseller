// English / Swahili. English is the source language: every text in the code is written in English and
// passed through tx(), which returns the Swahili translation when Swahili is chosen.
//   tx('Save')                                  → 'Hifadhi'
//   tx('{count} vehicles', { count: 3 })       → 'Magari 3'
// Unknown texts (and anything that isn't a string, like a React element) come back unchanged, so tx() is
// safe to call on user data and on texts that are already translated.
// Swahili lives in sw.json (loaded only when chosen). Admins can add or override any translation in
// Admin → Website content → Translations (config.translations), e.g. for texts they wrote themselves.

export const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN', locale: 'en-GB' },
  { code: 'sw', label: 'Kiswahili', short: 'SW', locale: 'sw-TZ' },
];
export const DEFAULT_LANGUAGE = 'en';
export const STORAGE_KEY = 'autodealer-lang';

let current = DEFAULT_LANGUAGE;
const dictionaries = { en: {} };
let overrides = {};
const missing = new Set();

const isLang = (c) => LANGUAGES.some((l) => l.code === c);

export const getLanguage = () => current;
export const localeOf = (lang = current) => LANGUAGES.find((l) => l.code === lang)?.locale || 'en-GB';

/** The language the visitor chose before (saved in this browser), else English. */
export function savedLanguage() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isLang(v) ? v : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

/** Load a language's dictionary (Swahili is a separate file, fetched the first time it's chosen). */
export async function loadLanguage(lang) {
  if (!isLang(lang)) return DEFAULT_LANGUAGE;
  if (!dictionaries[lang]) {
    if (lang === 'sw') dictionaries.sw = (await import('./sw.json')).default;
  }
  return lang;
}

/** Make `lang` the active language (call loadLanguage first) and remember it. */
export function applyLanguage(lang) {
  current = isLang(lang) && dictionaries[lang] ? lang : DEFAULT_LANGUAGE;
  try {
    localStorage.setItem(STORAGE_KEY, current);
    document.cookie = `${STORAGE_KEY}=${current}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = current;
  } catch {
    /* private mode */
  }
  return current;
}

/** Admin-entered translations: { sw: { 'English text': 'Swahili text' } }. */
export function setOverrides(map) {
  overrides = map && typeof map === 'object' ? map : {};
}

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k]))) : s);

/** The text in the current language. `vars` fill {placeholders}. */
export function tx(text, vars) {
  if (typeof text !== 'string') return text;
  if (current === DEFAULT_LANGUAGE || !text) return fill(text, vars);
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  const key = m[2];
  if (!key) return text;
  const hit = overrides[current]?.[key] ?? dictionaries[current]?.[key];
  if (hit) return fill(m[1] + hit + m[3], vars);
  if (/[A-Za-z]{2,}/.test(key)) missing.add(key);
  return fill(text, vars);
}

/** Every text shown in a non-English language without a translation (for Admin → Translations and checks). */
export const missingTranslations = () => [...missing];
if (typeof window !== 'undefined') window.__autodealerMissingTranslations = missingTranslations;

/** The built-in dictionary for a language (Admin → Translations lists it). */
export async function dictionary(lang) {
  await loadLanguage(lang);
  return dictionaries[lang] || {};
}
