import { tx, localeOf } from '@/i18n';
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { cn, TIME_ZONE } from '../../utils/format';

/*
 * AutoDealer date and time pickers — used everywhere instead of the browser's own pickers, so the
 * calendar looks the same on every device and uses the site's colours (dark mode included).
 *
 * <DatePicker value="2027-01-16" onChange={(iso) => …} min="2026-12-17" max="…" />
 * <TimePicker value="08:30" onChange={(hhmm) => …} step={15} />
 *
 * Values are plain strings, exactly like <input type="date"> / <input type="time"> gave before:
 * "YYYY-MM-DD" and "HH:MM" (24-hour), or "" when empty.
 */

// ── Plain-date helpers (UTC maths, so the visitor's own time zone never shifts a day) ──────────────
const pad = (n) => String(n).padStart(2, '0');
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parseIso = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const addDays = (iso, n) => {
  const p = parseIso(iso);
  const t = new Date(Date.UTC(p.y, p.m, p.d + n));
  return toIso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
};
const addMonths = (iso, n) => {
  const p = parseIso(iso);
  const first = new Date(Date.UTC(p.y, p.m + n, 1));
  const y = first.getUTCFullYear();
  const m = first.getUTCMonth();
  return toIso(y, m, Math.min(p.d, daysIn(y, m)));
};
/** Today in Tanzania time, as YYYY-MM-DD. */
export const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const clampIso = (iso, min, max) => (min && iso < min ? min : max && iso > max ? max : iso);
const fmt = (iso, opts) => {
  const p = parseIso(iso);
  return p ? new Date(Date.UTC(p.y, p.m, p.d)).toLocaleDateString(localeOf(), { timeZone: 'UTC', ...opts }) : '';
};
const monthName = (m, style = 'long') => new Date(Date.UTC(2024, m, 1)).toLocaleDateString(localeOf(), { timeZone: 'UTC', month: style });
// Weeks start on Monday. 1 Jan 2024 was a Monday.
const weekdayNames = () => Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(localeOf(), { timeZone: 'UTC', weekday: 'short' }));

// ── Shared popover: fixed to the viewport, so a modal's scrolling body never clips it ──────────────
function usePopover(open, setOpen, triggerRef, popRef, width) {
  const [pos, setPos] = useState(null);
  const place = useCallback(() => {
    const t = triggerRef.current;
    const p = popRef.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const h = p?.offsetHeight || 360;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const below = r.bottom + 6 + h <= vh - 8 || r.top - 6 - h < 8;
    const left = Math.max(8, Math.min(r.left, vw - width - 8));
    setPos({ left, top: below ? r.bottom + 6 : Math.max(8, r.top - 6 - h) });
  }, [triggerRef, popRef, width]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    const raf = requestAnimationFrame(place); // again once the panel has its real height
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (triggerRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    // Capture phase, so Escape closes only the calendar and not a modal around it.
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('touchstart', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('touchstart', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, setOpen, triggerRef, popRef]);
  return pos;
}

function Trigger({ tref, id, open, setOpen, disabled, error, className, size, label, placeholder, icon: Icon, onClear, ariaLabel, describedBy, popId, onBlur }) {
  return (
    <div className={cn('relative', className)}>
      <button
        ref={tref}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        aria-label={ariaLabel ? `${ariaLabel}${label ? `: ${label}` : ''}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={cn('input flex items-center gap-2 text-left', size === 'sm' && 'h-9 px-2.5 text-[13px]', onClear && label ? 'pr-16' : 'pr-9', !label && 'text-mist-400', open && 'border-accent-500 shadow-focus', error && 'input-error')}
      >
        <span className="min-w-0 flex-1 truncate">{label || tx(placeholder)}</span>
      </button>
      {onClear && label && !disabled && (
        <button type="button" onClick={onClear} className="absolute right-8 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-mist-400 hover:bg-mist-100 hover:text-ink-900" aria-label={tx("Clear")}>
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      <Icon className={cn('pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2', open ? 'text-accent-600' : 'text-mist-500')} aria-hidden="true" />
    </div>
  );
}

// ── Date picker ─────────────────────────────────────────────────────────────────────────────────────
export function DatePicker({
  id,
  name,
  value = '',
  onChange,
  onBlur,
  min,
  max,
  placeholder = 'Select a date',
  disabled,
  error,
  className,
  clearable = true,
  size,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
}) {
  const auto = useId();
  const popId = `${auto}-cal`;
  const tref = useRef(null);
  const pref = useRef(null);
  const gridRef = useRef(null);
  const [open, setOpenRaw] = useState(false);
  const [view, setView] = useState('days'); // days | months | years
  const [focus, setFocus] = useState(() => clampIso(parseIso(value) ? value : todayIso(), min, max));
  const today = todayIso();

  const setOpen = useCallback(
    (v) => {
      if (v) {
        setFocus(clampIso(parseIso(value) ? value : today, min, max));
        setView('days');
      }
      setOpenRaw(v);
    },
    [value, today, min, max],
  );
  const pos = usePopover(open, setOpenRaw, tref, pref, 300);

  const fp = parseIso(focus);
  const allowed = (iso) => (!min || iso >= min) && (!max || iso <= max);
  const pick = (iso) => {
    if (!allowed(iso)) return;
    onChange?.(iso);
    setOpenRaw(false);
    tref.current?.focus();
  };

  // Keep keyboard focus on the highlighted day.
  useEffect(() => {
    if (!open || view !== 'days') return;
    const el = gridRef.current?.querySelector(`[data-iso="${focus}"]`);
    el?.focus({ preventScroll: true });
  }, [open, view, focus]);

  const weeks = useMemo(() => {
    if (!fp) return [];
    const first = new Date(Date.UTC(fp.y, fp.m, 1)).getUTCDay(); // 0 Sun … 6 Sat
    const lead = (first + 6) % 7; // Monday first
    const start = addDays(toIso(fp.y, fp.m, 1), -lead);
    return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  }, [fp?.y, fp?.m]); // eslint-disable-line react-hooks/exhaustive-deps

  const onGridKey = (e) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let next = null;
    if (moves[e.key]) next = addDays(focus, moves[e.key]);
    else if (e.key === 'PageUp') next = addMonths(focus, e.shiftKey ? -12 : -1);
    else if (e.key === 'PageDown') next = addMonths(focus, e.shiftKey ? 12 : 1);
    else if (e.key === 'Home') next = addDays(focus, -((new Date(Date.UTC(fp.y, fp.m, fp.d)).getUTCDay() + 6) % 7));
    else if (e.key === 'End') next = addDays(focus, 6 - ((new Date(Date.UTC(fp.y, fp.m, fp.d)).getUTCDay() + 6) % 7));
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      return pick(focus);
    }
    if (next) {
      e.preventDefault();
      setFocus(clampIso(next, min, max));
    }
    return undefined;
  };

  const minY = parseIso(min)?.y ?? 1900;
  const maxY = parseIso(max)?.y ?? 2100;
  const yearStart = fp ? Math.floor(fp.y / 12) * 12 : 2020;
  const canPrev = view === 'days' ? !min || toIso(fp.y, fp.m, 1) > min : view === 'months' ? fp.y > minY : yearStart > minY;
  const canNext = view === 'days' ? !max || toIso(fp.y, fp.m, daysIn(fp.y, fp.m)) < max : view === 'months' ? fp.y < maxY : yearStart + 11 < maxY;
  const step = (dir) => {
    if (view === 'days') setFocus(clampIso(addMonths(focus, dir), min, max));
    else if (view === 'months') setFocus(clampIso(addMonths(focus, dir * 12), min, max));
    else setFocus(clampIso(addMonths(focus, dir * 144), min, max));
  };
  const monthAllowed = (y, m) => (!min || toIso(y, m, daysIn(y, m)) >= min) && (!max || toIso(y, m, 1) <= max);
  const label = value && parseIso(value) ? fmt(value, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  const navBtn = 'flex h-8 w-8 items-center justify-center rounded-lg text-ink-900 hover:bg-mist-100 disabled:pointer-events-none disabled:opacity-30';
  return (
    <>
      <Trigger
        tref={tref}
        id={id}
        open={open}
        setOpen={setOpen}
        disabled={disabled}
        error={error}
        className={className}
        size={size}
        label={label}
        placeholder={placeholder}
        icon={Calendar}
        onClear={clearable ? () => onChange?.('') : null}
        ariaLabel={ariaLabel}
        describedBy={describedBy}
        popId={popId}
        onBlur={onBlur}
      />
      {name && <input type="hidden" name={name} value={value} />}
      {open &&
        fp &&
        createPortal(
          <div
            ref={pref}
            id={popId}
            role="dialog"
            aria-label={tx(ariaLabel || 'Choose a date')}
            className="fixed z-[85] w-[300px] rounded-xl border border-mist-200 bg-white p-3 text-ink-900 shadow-pop animate-fade-up"
            style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
          >
            <div className="mb-2 flex items-center justify-between gap-1">
              <button type="button" className={navBtn} onClick={() => step(-1)} disabled={!canPrev} aria-label={tx(view === 'days' ? 'Previous month' : view === 'months' ? 'Previous year' : 'Earlier years')}>
                <ChevronLeft className="h-[18px] w-[18px]" />
              </button>
              <div className="flex items-center gap-0.5">
                {view === 'days' && (
                  <button type="button" onClick={() => setView('months')} className="rounded-lg px-2 py-1 text-[14.5px] font-bold hover:bg-mist-100" aria-label={tx("Choose month")}>
                    {monthName(fp.m)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setView(view === 'years' ? 'days' : 'years')}
                  className={cn('rounded-lg px-2 py-1 text-[14.5px] font-bold hover:bg-mist-100', view === 'years' && 'text-accent-600')}
                  aria-label={tx("Choose year")}
                >
                  {view === 'years' ? `${yearStart} – ${yearStart + 11}` : fp.y}
                </button>
              </div>
              <button type="button" className={navBtn} onClick={() => step(1)} disabled={!canNext} aria-label={tx(view === 'days' ? 'Next month' : view === 'months' ? 'Next year' : 'Later years')}>
                <ChevronRight className="h-[18px] w-[18px]" />
              </button>
            </div>

            {view === 'days' && (
              <div role="grid" ref={gridRef} onKeyDown={onGridKey} aria-label={`${monthName(fp.m)} ${fp.y}`}>
                <div role="row" className="mb-1 grid grid-cols-7">
                  {weekdayNames().map((w) => (
                    <span key={w} role="columnheader" className="py-1 text-center text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                      {w.slice(0, 2)}
                    </span>
                  ))}
                </div>
                {weeks.map((wk) => (
                  <div role="row" key={wk[0]} className="grid grid-cols-7 gap-y-0.5">
                    {wk.map((iso) => {
                      const p = parseIso(iso);
                      const outside = p.m !== fp.m;
                      const sel = iso === value;
                      const isToday = iso === today;
                      const ok = allowed(iso);
                      return (
                        <button
                          key={iso}
                          type="button"
                          role="gridcell"
                          data-iso={iso}
                          tabIndex={iso === focus ? 0 : -1}
                          aria-selected={sel}
                          aria-current={isToday ? 'date' : undefined}
                          aria-disabled={!ok || undefined}
                          aria-label={fmt(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                          onClick={() => pick(iso)}
                          className={cn(
                            'relative mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-[13.5px] font-medium tabular-nums outline-none transition-colors',
                            'focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-1',
                            sel
                              ? 'bg-accent-600 font-bold text-white hover:bg-accent-700'
                              : !ok
                                ? 'cursor-not-allowed text-mist-300 line-through decoration-mist-300'
                                : outside
                                  ? 'text-mist-400 hover:bg-mist-100'
                                  : 'text-ink-900 hover:bg-accent-50 hover:text-accent-700',
                            isToday && !sel && ok && 'font-bold text-accent-600 ring-1 ring-inset ring-accent-300',
                          )}
                        >
                          {p.d}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {view === 'months' && (
              <div className="grid grid-cols-3 gap-1.5 py-1">
                {Array.from({ length: 12 }, (_, m) => {
                  const ok = monthAllowed(fp.y, m);
                  const cur = m === fp.m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={!ok}
                      onClick={() => {
                        setFocus(clampIso(toIso(fp.y, m, Math.min(fp.d, daysIn(fp.y, m))), min, max));
                        setView('days');
                      }}
                      className={cn('h-11 rounded-lg text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:text-mist-300', cur ? 'bg-accent-600 text-white' : 'text-ink-900 hover:bg-accent-50 hover:text-accent-700')}
                    >
                      {monthName(m, 'short')}
                    </button>
                  );
                })}
              </div>
            )}

            {view === 'years' && (
              <div className="grid grid-cols-3 gap-1.5 py-1">
                {Array.from({ length: 12 }, (_, i) => {
                  const y = yearStart + i;
                  const ok = y >= minY && y <= maxY;
                  const cur = y === fp.y;
                  return (
                    <button
                      key={y}
                      type="button"
                      disabled={!ok}
                      onClick={() => {
                        setFocus(clampIso(toIso(y, fp.m, Math.min(fp.d, daysIn(y, fp.m))), min, max));
                        setView('months');
                      }}
                      className={cn('h-11 rounded-lg text-[13.5px] font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:text-mist-300', cur ? 'bg-accent-600 text-white' : 'text-ink-900 hover:bg-accent-50 hover:text-accent-700')}
                    >
                      {y}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-2 flex items-center justify-between border-t border-mist-200 pt-2.5">
              {clearable ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange?.('');
                    setOpenRaw(false);
                    tref.current?.focus();
                  }}
                  className="rounded-md px-2 py-1 text-[13px] font-semibold text-mist-600 hover:bg-mist-100 hover:text-ink-900"
                >
                  {tx("Clear")}
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                disabled={!allowed(today)}
                onClick={() => pick(today)}
                className="rounded-md px-2 py-1 text-[13px] font-semibold text-accent-600 hover:bg-accent-50 hover:text-accent-700 disabled:cursor-not-allowed disabled:text-mist-300 disabled:hover:bg-transparent"
              >
                {tx("Today")}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

// ── Time picker ─────────────────────────────────────────────────────────────────────────────────────
const fmtTime = (hhmm) => {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm || '');
  if (!m) return '';
  return new Date(Date.UTC(2024, 0, 1, +m[1], +m[2])).toLocaleTimeString(localeOf(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
};

export function TimePicker({ id, name, value = '', onChange, onBlur, step = 15, min, max, placeholder = 'Select a time', disabled, error, className, size, clearable = false, 'aria-label': ariaLabel, 'aria-describedby': describedBy }) {
  const auto = useId();
  const popId = `${auto}-time`;
  const tref = useRef(null);
  const pref = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const pos = usePopover(open, setOpen, tref, pref, 200);
  const times = useMemo(() => {
    const out = [];
    for (let t = 0; t < 24 * 60; t += step) out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
    if (value && /^\d{2}:\d{2}$/.test(value) && !out.includes(value)) out.push(value);
    return out.sort().filter((t) => (!min || t >= min) && (!max || t <= max));
  }, [step, min, max, value]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector('[aria-selected="true"]') || listRef.current?.querySelector('[data-t="08:00"]') || listRef.current?.firstElementChild;
    if (el) {
      el.scrollIntoView({ block: 'center' });
      el.focus({ preventScroll: true });
    }
  }, [open]);

  const pick = (t) => {
    onChange?.(t);
    setOpen(false);
    tref.current?.focus();
  };
  const onKey = (e) => {
    const items = [...(listRef.current?.querySelectorAll('button') || [])];
    const i = items.indexOf(document.activeElement);
    const go = (n) => {
      e.preventDefault();
      items[Math.max(0, Math.min(items.length - 1, n))]?.focus();
    };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
  };

  return (
    <>
      <Trigger
        tref={tref}
        id={id}
        open={open}
        setOpen={setOpen}
        disabled={disabled}
        error={error}
        className={className}
        size={size}
        label={fmtTime(value)}
        placeholder={placeholder}
        icon={Clock}
        onClear={clearable ? () => onChange?.('') : null}
        ariaLabel={ariaLabel}
        describedBy={describedBy}
        popId={popId}
        onBlur={onBlur}
      />
      {name && <input type="hidden" name={name} value={value} />}
      {open &&
        createPortal(
          <div
            ref={pref}
            id={popId}
            role="dialog"
            aria-label={tx(ariaLabel || 'Choose a time')}
            className="fixed z-[85] w-[200px] rounded-xl border border-mist-200 bg-white p-1.5 text-ink-900 shadow-pop animate-fade-up"
            style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
          >
            <div ref={listRef} role="listbox" onKeyDown={onKey} className="max-h-64 overflow-y-auto overscroll-contain">
              {times.map((t) => {
                const sel = t === value;
                return (
                  <button
                    key={t}
                    type="button"
                    role="option"
                    data-t={t}
                    aria-selected={sel}
                    onClick={() => pick(t)}
                    className={cn(
                      'flex w-full items-center rounded-lg px-3 py-2 text-left text-[13.5px] font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-500',
                      sel ? 'bg-accent-600 font-bold text-white' : 'text-ink-900 hover:bg-accent-50 hover:text-accent-700',
                    )}
                  >
                    {fmtTime(t)}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
