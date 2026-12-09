import { tx } from '@/i18n';
// Seller category label, colour-coded the same way everywhere (cards, vehicle pages, search results,
// seller profiles, compare): private owner = red with white text, agent = black with white text,
// registered dealer = yellow with black text. The colours stay the same in dark mode.
import { Building2, Handshake, UserRound } from 'lucide-react';
import { cn } from '../../utils/format';

export const SELLER_TAGS = {
  seller: { short: 'Owner', long: 'Private owner', icon: UserRound, className: 'bg-[#E8201C] text-white' },
  agent: { short: 'Agent', long: 'Agent (selling for the owner)', icon: Handshake, className: 'bg-[#0B0F10] text-white ring-1 ring-inset ring-white/15' },
  dealer: { short: 'Dealer', long: 'Registered dealer', icon: Building2, className: 'bg-[#F8D000] text-[#0B0F10]' },
};

/**
 * size "sm" (cards, tables): short uppercase label. size "md" (vehicle page, profiles): with an icon and,
 * with long, the full description. label overrides the text.
 */
export function SellerTypeTag({ role, size = 'sm', long = false, label, className }) {
  const t = SELLER_TAGS[role];
  if (!t) return null;
  const Icon = t.icon;
  const text = label || (long ? t.long : t.short);
  return (
    <span
      className={cn(
        'keep-light inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded font-bold',
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px] uppercase tracking-wide' : 'px-2 py-0.5 text-[12.5px]',
        t.className,
        className,
      )}
    >
      {size !== 'sm' && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span className="truncate">{tx(text)}</span>
    </span>
  );
}
