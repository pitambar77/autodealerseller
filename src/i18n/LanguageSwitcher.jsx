'use client';
// English / Kiswahili switch for the headers (public site, dashboards, sign-in pages).
import { Globe } from 'lucide-react';
import { useLanguage } from './LanguageProvider';
import { cn } from '../utils/format';

export function LanguageSwitcher({ className, onDark, compact }) {
  const { lang, setLanguage, languages } = useLanguage();
  return (
    <div
      role="radiogroup"
      aria-label={lang === 'sw' ? 'Lugha' : 'Language'}
      className={cn('lang-switch inline-flex h-9 shrink-0 items-center gap-0.5 rounded-full p-1', onDark ? 'bg-white/10 text-ink-200' : 'bg-mist-100 text-mist-600', className)}
    >
      {!compact && <Globe className="ml-1.5 mr-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {languages.map((l) => {
        const on = lang === l.code;
        return (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={on}
            lang={l.code}
            title={l.label}
            aria-label={l.label}
            onClick={() => !on && setLanguage(l.code)}
            className={cn(
              'flex h-7 min-w-[2.1rem] items-center justify-center rounded-full px-2 text-[12px] font-bold tracking-wide transition-all',
              on ? (onDark ? 'bg-white text-ink-900 shadow-card' : 'bg-white text-accent-600 shadow-card') : onDark ? 'hover:text-white' : 'hover:text-ink-900',
            )}
          >
            {l.short}
          </button>
        );
      })}
    </div>
  );
}
