import { tx } from '@/i18n';
/**
 * Standard reducing-balance EMI.
 * EMI = P·r·(1+r)^n / ((1+r)^n − 1), r = monthly rate, n = months.
 * Returns an estimate only — not a loan offer.
 */
export function calcEmi({ price, downPayment = 0, ratePct, months }) {
  const principal = Math.max(0, Number(price) - Number(downPayment));
  const n = Math.max(1, Math.round(Number(months) || 1));
  const r = Number(ratePct) / 12 / 100;
  const emi = r === 0 ? principal / n : (principal * r * (1 + r) ** n) / ((1 + r) ** n - 1);
  const total = emi * n;
  return {
    principal,
    emi: Math.round(emi),
    totalPayable: Math.round(total),
    totalInterest: Math.round(total - principal),
    months: n,
  };
}

/** Year-by-year outstanding balance, used by the amortisation chart. */
export function amortisation({ price, downPayment = 0, ratePct, months }) {
  const { principal, emi } = calcEmi({ price, downPayment, ratePct, months });
  const r = Number(ratePct) / 12 / 100;
  let bal = principal;
  let interestPaid = 0;
  const rows = [];
  for (let m = 1; m <= months; m++) {
    const i = bal * r;
    interestPaid += i;
    bal = Math.max(0, bal - (emi - i));
    if (m % 12 === 0 || m === months) {
      rows.push({ label: tx("Yr {v0}", {
        v0: Math.ceil(m / 12)
      }), balance: Math.round(bal), interest: Math.round(interestPaid), principalPaid: Math.round(principal - bal) });
    }
  }
  return rows;
}

// ── Fixed choices for the loan calculators (dropdowns instead of sliders)
export const DOWN_PCT_OPTIONS = [10, 20, 30, 40, 50];
export const RATE_OPTIONS = Array.from({ length: 22 }, (_, i) => 15 + i); // 15% … 36%
export const TENURE_OPTIONS = [12, 24, 36, 48, 60];
export const tenureLabel = (m) => tx("{m} months ({v1} year{v2})", {
  m,
  v1: m / 12,
  v2: m > 12 ? 's' : ''
});

/** The option closest to a value (a bank's 17.5% → 18%, a 9% default → 15%, a 25% down payment → 30%). */
export const nearestOption = (options, value, fallback) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return options.reduce((best, o) => (Math.abs(o - n) < Math.abs(best - n) || (Math.abs(o - n) === Math.abs(best - n) && o > best) ? o : best), options[0]);
};
export const downAmount = (price, pct) => Math.round(((Number(price) || 0) * pct) / 100);
