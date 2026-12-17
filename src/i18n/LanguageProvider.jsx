'use client';
// Holds the chosen language, loads its dictionary, and re-renders the site when it changes.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_LANGUAGE, LANGUAGES, applyLanguage, loadLanguage, savedLanguage, setOverrides } from './index';

const Ctx = createContext({ lang: DEFAULT_LANGUAGE, ready: true, setLanguage: () => {}, languages: LANGUAGES });

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(DEFAULT_LANGUAGE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    const want = savedLanguage();
    loadLanguage(want)
      .then((l) => live && setLang(applyLanguage(l)))
      .catch(() => live && setLang(applyLanguage(DEFAULT_LANGUAGE)))
      .finally(() => live && setReady(true));
    // Another tab changed the language: follow it.
    const onStorage = (e) => {
      if (e.key === 'autodealer-lang' && e.newValue) loadLanguage(e.newValue).then((l) => setLang(applyLanguage(l)));
    };
    window.addEventListener('storage', onStorage);
    return () => {
      live = false;
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setLanguage = useCallback(async (code) => {
    const l = await loadLanguage(code);
    setLang(applyLanguage(l));
  }, []);

  return <Ctx.Provider value={{ lang, ready, setLanguage, languages: LANGUAGES }}>{children}</Ctx.Provider>;
}

export const useLanguage = () => useContext(Ctx);

/** Passes admin-entered translations (config.translations) to tx(). */
export function useTranslationOverrides(map) {
  useEffect(() => setOverrides(map), [map]);
  setOverrides(map); // also for this render
}
