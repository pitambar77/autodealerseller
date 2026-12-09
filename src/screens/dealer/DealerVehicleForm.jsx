import { tx } from '@/i18n';
import { useParams } from '@/lib/router';
import { useStore } from '../../store/AppStore';
import { Button, EmptyState, PageHeader } from '../../components/ui';
import VehicleFormWizard from '../../components/vehicle/VehicleFormWizard';
import { vehicleTitle } from '../../components/vehicle/VehicleCard';

export default function DealerVehicleForm() {
  const { id } = useParams();
  const { me, vehicle } = useStore();
  const v = id ? vehicle(id) : null;
  if (id && (!v || v.sellerId !== me.id)) {
    return <EmptyState title={tx("Listing not found")} message={tx("It may have been deleted.")} action={<Button to="/dealer/listings">{tx("Back to listings")}</Button>} />;
  }
  return (
    <div>
      <PageHeader eyebrow={v ? tx("Editing {v0}", {
        v0: v.id.toUpperCase()
      }) : tx("New listing")} title={v ? tx(vehicleTitle(v)) : tx("Add a vehicle")} description={v ? tx("Changes to a live listing apply immediately.") : tx(
        "Start with the registration number, VIN and engine number. Save as a draft at any point from the last step."
      )} />
      <VehicleFormWizard key={id || 'new'} mode="dealer" listingId={id} onCancelTo="/dealer/listings" />
    </div>
  );
}
