import { tx } from '@/i18n';
import { PageHeader } from '../../components/ui';
import { ListingsManager } from '../../components/listings/ListingsManager';

export default function SellerListings() {
  return (
    <div>
      <PageHeader title={tx("My listings")} description={tx(
        "Every vehicle you've listed. Add as many as you like: each one has its own listing fee."
      )} />
      <ListingsManager base="/seller" />
    </div>
  );
}
