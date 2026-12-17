import { tx } from '@/i18n';
import { useStore } from '../../store/AppStore';
import { PageHeader } from '../../components/ui';
import { ListingsManager } from '../../components/listings/ListingsManager';

export default function DealerListings() {
  const { state, me } = useStore();
  const mine = state.vehicles.filter((v) => v.sellerId === me.id);
  return (
    <div>
      <PageHeader title={tx("Listings")} description={tx(
        "{length} vehicles · {length2} live. Listing status and document verification are tracked separately.",
        {
          length: mine.length,
          length2: mine.filter((v) => v.status === 'live').length
        }
      )} />
      <ListingsManager base="/dealer" />
    </div>
  );
}
