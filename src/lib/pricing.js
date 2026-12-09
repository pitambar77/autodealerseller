// Listing packages, the featured boost and VAT as admins set them (Admin → Configuration → Packages & prices).
import { useMemo } from 'react';
import { useStore } from '../store/AppStore';
import { pricingOf } from '../config/site';

/** { vatRate, vatPercent, plans, boost, active(role), find(id), vatOf(price) } */
export function usePricing() {
  const { state } = useStore();
  return useMemo(() => pricingOf(state.config), [state.config]);
}

/** A payment's package name: the name it was bought under, else the package as it is now. */
export const planNameOf = (txn, pricing) => txn?.planName || pricing.find(txn?.planId)?.name || txn?.planId || '—';
