import { tx } from '@/i18n';
// "Back to top" floating button: appears once the visitor has scrolled down a screen or so, bottom-right,
// and scrolls smoothly back to the top (instantly for people who prefer reduced motion).
import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { cn } from '../../utils/format';

export function BackToTop({ threshold = 600 }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setShown(window.scrollY > threshold));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [threshold]);

  const toTop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    // Put keyboard focus back at the start of the page, as a fresh page load would.
    const main = document.querySelector('main');
    if (main) {
      main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
    }
  };

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label={tx("Back to top")}
      title={tx("Back to top")}
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      className={cn(
        'back-to-top fixed z-[58] flex h-12 w-12 items-center justify-center rounded-full bg-ink-900 text-white shadow-pop ring-1 ring-white/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300',
        shown ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
      )}
      style={{ right: 'max(16px, env(safe-area-inset-right, 0px))', bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))' }}
    >
      <ArrowUp className="h-5 w-5" strokeWidth={2.5} />
    </button>
  );
}
