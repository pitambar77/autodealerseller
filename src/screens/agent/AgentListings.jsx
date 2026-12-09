import { tx } from '@/i18n';
import { useSearchParams } from '@/lib/router';
import { useStore } from '../../store/AppStore';
import { PageHeader, Tabs } from '../../components/ui';
import { ListingsManager } from '../../components/listings/ListingsManager';
import { EnquiryInbox } from '../../components/listings/EnquiryInbox';

export default function AgentListings() {
  const { state, me, memberCan } = useStore();
  const [params, setParams] = useSearchParams();
  // Team members without "Respond to enquiries" don't get the enquiries tab.
  const canEnq = memberCan('enquiries.respond');
  const tab = canEnq ? params.get('tab') || 'listings' : 'listings';
  const listings = state.vehicles.filter((v) => v.sellerId === me.id).length;
  const enq = state.enquiries.filter((e) => e.sellerId === me.id).length;
  return (
    <div>
      <PageHeader
        title={canEnq ? tx("Listings & enquiries") : tx("Listings")}
        description={canEnq ? tx(
          "Manage the cars you list for owners and follow up with interested buyers."
        ) : tx("The cars the agency lists for owners.")}
      />
      {canEnq && (
        <Tabs
          className="mb-5"
          value={tab}
          onChange={(t) => setParams(t === 'listings' ? {} : { tab: t }, { replace: true })}
          tabs={[
            { value: 'listings', label: tx("Listings"), count: listings },
            { value: 'enquiries', label: tx("Enquiries"), count: enq },
          ]}
        />
      )}
      {tab === 'listings' ? <ListingsManager base="/agent" showOwner={!!state.vehicles.find((v) => v.sellerId === me.id && v.ownerInfo) || memberCan('listings.edit')} /> : <EnquiryInbox />}
    </div>
  );
}
