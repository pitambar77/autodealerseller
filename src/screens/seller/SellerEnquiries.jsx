import { tx } from '@/i18n';
import { PageHeader } from '../../components/ui';
import { EnquiryInbox } from '../../components/listings/EnquiryInbox';

export default function SellerEnquiries() {
  return (
    <div>
      <PageHeader title={tx("Enquiries")} description={tx(
        "Messages from buyers about your vehicles. Reply here, call or WhatsApp them."
      )} />
      <EnquiryInbox />
    </div>
  );
}
