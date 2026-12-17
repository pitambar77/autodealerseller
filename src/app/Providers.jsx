'use client';
import { Fragment, Suspense } from 'react';
import { StoreProvider, useStore } from '../store/AppStore';
import { ToastProvider } from '../components/ui/Toast';
import { ThemeProvider } from '../store/StyleContext';
import DemoNavigator from '../components/layout/DemoNavigator';
import { Logo } from '../components/layout/Brand';
import { LanguageProvider, useLanguage, useTranslationOverrides } from '../i18n/LanguageProvider';
import { tx } from '../i18n';

/** Shown until the visitor's data has loaded from the API (and if the API can't be reached). */
function Gate({ children }) {
  const { status, state, loadError, refresh } = useStore();
  const { lang, ready } = useLanguage();
  // Texts admins translated themselves (Admin → Website content → Translations).
  useTranslationOverrides(state.config?.translations);
  if (status === 'ready' && ready) {
    // Changing the language redraws the whole site in it (the data stays loaded).
    return (
      <Fragment key={lang}>
        {tx(children)}
        {state.demo?.login && <DemoNavigator />}
      </Fragment>
    );
  }
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-mist-50 px-4 text-center">
      <Logo />
      {status === 'error' ? (
        <div className="max-w-sm">
          <p className="font-semibold text-ink-900">{tx("We couldn't load AutoDealer")}</p>
          <p className="mt-1 text-sm text-mist-600">{tx(loadError)}</p>
          <button type="button" className="btn btn-md btn-primary mt-4" onClick={() => refresh().catch(() => {})}>
            {tx('Try again')}
          </button>
        </div>
      ) : (
        <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-mist-200 border-t-accent-600" role="status" aria-label={tx("Loading")} />
      )}
    </div>
  );
}

export default function Providers({ children }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
      <ToastProvider>
        <StoreProvider>
          <Gate>
            <Suspense fallback={null}>{tx(children)}</Suspense>
          </Gate>
        </StoreProvider>
      </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
