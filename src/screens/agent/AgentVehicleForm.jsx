import { tx } from '@/i18n';
import { useParams } from '@/lib/router';
import { useStore } from '../../store/AppStore';
import { Button, EmptyState, PageHeader } from '../../components/ui';
import VehicleFormWizard from '../../components/vehicle/VehicleFormWizard';
import { vehicleTitle } from '../../components/vehicle/VehicleCard';

export default function AgentVehicleForm() {
  const { id } = useParams();
  const { me, vehicle } = useStore();
  const v = id ? vehicle(id) : null;
  if (id && (!v || v.sellerId !== me.id)) {
    return <EmptyState title={tx("Listing not found")} action={<Button to="/agent/listings">{tx("Back to listings")}</Button>} />;
  }
  return (
    <div>
      <PageHeader eyebrow={v ? tx("Editing {v0}", {
        v0: v.id.toUpperCase()
      }) : tx("List an owner's vehicle")} title={v ? tx(vehicleTitle(v)) : tx("Add a vehicle for an owner")} description={tx(
        "Start with the registration number, VIN and engine number, then add the owner's details. Buyers contact you, not the owner."
      )} />
      <VehicleFormWizard key={id || 'new'} mode="agent" listingId={id} onCancelTo="/agent/listings" />
    </div>
  );
}
