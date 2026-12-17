import { tx } from '@/i18n';
import { useState } from 'react';
import { Link } from '@/lib/router';
import { Banknote, Clock, Download, Percent, XCircle } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Badge, Button, CsvModal, DataTable, DateRangeFilter, KpiCard, PageHeader, SearchInput, Select, StatusBadge, Tabs, inRange } from '../../components/ui';
import { PaymentRequestModal, Reconciliation } from './PaymentRequests';
import { ReceiptModal } from '../account/Payments';
import { ROLE_META } from '../../config/site';
import { planNameOf, usePricing } from '../../lib/pricing';
import { dateTime, tzs, toCSV, tryDownload, tzsShort } from '../../utils/format';

export default function AdminPayments() {
  const { state, user, vehicle, can } = useStore();
  const pricing = usePricing();
  const [tab, setTab] = useState(can('payments.view') ? 'ledger' : 'reconcile');
  const [request, setRequest] = useState(null); // { payment, type }
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
  const [plan, setPlan] = useState('');
  const [range, setRange] = useState({ from: '', to: '' });
  const [csv, setCsv] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const rows = state.payments.filter((p) => {
    const t = q.trim().toLowerCase();
    const u = user(p.userId);
    if (t && !`${p.id} ${p.gatewayRef} ${p.listingId} ${u?.name} ${u?.business || ''}`.toLowerCase().includes(t)) return false;
    if (status && p.status !== status) return false;
    if (method && p.method !== method) return false;
    if (plan && p.planId !== plan) return false;
    return inRange(p.createdAt, range);
  });
  const ok = rows.filter((p) => p.status === 'success');

  const exportCsv = () => {
    const text = toCSV(rows, [
      { label: tx("Transaction"), value: 'id' },
      { label: tx("Gateway reference"), value: 'gatewayRef' },
      { label: tx("Date"), value: (p) => p.createdAt.slice(0, 19).replace('T', ' ') },
      { label: tx("User"), value: (p) => user(p.userId)?.name },
      { label: tx("Role"), value: (p) => user(p.userId)?.role },
      { label: tx("Listing"), value: 'listingId' },
      { label: tx("Plan"), value: (p) => planNameOf(p, pricing) },
      { label: tx("Fee (TZS)"), value: 'amount' },
      { label: tx("VAT (TZS)"), value: 'gst' },
      { label: tx("Total (TZS)"), value: 'total' },
      { label: tx("Method"), value: 'method' },
      { label: tx("Status"), value: 'status' },
    ]);
    tryDownload('autodealer-listing-fees.csv', text);
    setCsv(text);
  };

  return (
    <div className="space-y-5">
      <PageHeader title={tx("Payments & reconciliation")} description={tx(
        "Every listing-fee transaction, recorded automatically from the payment gateway. Refunds and adjustments need a second admin's approval. Card details are never stored here."
      )} actions={tab === 'ledger' && <Button variant="secondary" icon={Download} onClick={exportCsv}>{tx("Export CSV")}</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[...(can('payments.view') ? [{ value: 'ledger', label: tx("Ledger") }] : []), { value: 'reconcile', label: tx("Reconciliation") }]} />
      {tab === 'reconcile' ? (
        <Reconciliation />
      ) : (
      <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label={tx("Fee revenue (filtered)")} value={tzsShort(ok.reduce((s, p) => s + p.amount, 0))} icon={Banknote} tone="green" sub={tx("+ {tzs} VAT", {
          tzs: tzs(ok.reduce((s, p) => s + p.gst, 0))
        })} />
        <KpiCard label={tx("Success rate")} value={`${Math.round((ok.length / Math.max(1, rows.length)) * 100)}%`} icon={Percent} sub={tx("{length} of {length2}", {
          length: ok.length,
          length2: rows.length
        })} />
        <KpiCard label={tx("Failed / cancelled")} value={rows.filter((p) => ['failed', 'cancelled'].includes(p.status)).length} icon={XCircle} tone="red" sub={tx("never activated a listing")} />
        <KpiCard label={tx("Pending")} value={rows.filter((p) => p.status === 'pending').length} icon={Clock} tone="amber" sub={tx("awaiting bank confirmation")} />
      </div>
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-mist-100 p-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <SearchInput value={q} onChange={setQ} placeholder={tx("Transaction, gateway ref, listing or user")} className="md:w-80" />
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Select aria-label={tx("Status")} value={status} onChange={(e) => setStatus(e.target.value)} placeholder={tx("Any status")} options={[{ value: 'success', label: tx("Paid") }, { value: 'failed', label: tx("Failed") }, { value: 'cancelled', label: tx("Cancelled") }, { value: 'pending', label: tx("Pending") }]} className="sm:w-40" />
              <Select aria-label={tx("Method")} value={method} onChange={(e) => setMethod(e.target.value)} placeholder={tx("Any method")} options={['Mobile money', 'Card', 'Bank transfer']} className="sm:w-40" />
              <Select aria-label={tx("Plan")} value={plan} onChange={(e) => setPlan(e.target.value)} placeholder={tx("Any plan")} options={[...pricing.plans, pricing.boost].map((p) => ({ value: p.id, label: p.name }))} className="col-span-2 sm:w-48" />
            </div>
          </div>
          <DateRangeFilter value={range} onChange={setRange} />
        </div>
        <DataTable
          rows={rows}
          pageSize={12}
          initialSort={{ key: 'date', dir: 'desc' }}
          columns={[
            {
              key: 'id',
              header: tx("Transaction"),
              render: (p) => (
                <div className="min-w-[150px]">
                  <p className="font-mono text-[13px] font-semibold">{tx(p.id)}</p>
                  <p className="font-mono text-[11px] text-mist-500">{tx(p.gatewayRef)}</p>
                </div>
              ),
            },
            { key: 'date', header: tx("Date"), sort: (p) => p.createdAt, render: (p) => dateTime(p.createdAt) },
            {
              key: 'user',
              header: tx("Paid by"),
              render: (p) => {
                const u = user(p.userId);
                return (
                  <div className="min-w-[140px]">
                    <p className="truncate text-[13px] font-medium">{tx(u?.business) || tx(u?.agency) || tx(u?.name)}</p>
                    <p className="text-[12px] text-mist-500">{tx(ROLE_META[u?.role]?.label)}</p>
                  </div>
                );
              },
            },
            {
              key: 'listing',
              header: tx("Listing"),
              render: (p) => {
                const v = vehicle(p.listingId);
                return (
                  <Link to={`/admin/listings/${p.listingId}`} className="text-[13px] text-accent-700 hover:underline">
                    {v ? `${v.make} ${v.model}` : tx(p.listingId)}
                  </Link>
                );
              },
            },
            { key: 'plan', header: tx("Plan"), render: (p) => <span className="text-[13px]">{tx(planNameOf(p, pricing))}</span> },
            { key: 'fee', header: tx("Fee"), align: 'right', sort: (p) => p.amount, render: (p) => tzs(p.amount) },
            { key: 'gst', header: tx("VAT"), align: 'right', render: (p) => <span className="text-mist-600">{tzs(p.gst)}</span> },
            { key: 'total', header: tx("Total"), align: 'right', sort: (p) => p.total, render: (p) => <span className="font-semibold">{tzs(p.total)}</span> },
            { key: 'method', header: tx("Method"), render: (p) => p.method },
            {
              key: 'status',
              header: tx("Status"),
              render: (p) => (
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge status={p.status} />
                  {p.refundStatus && <Badge tone="red">{p.refundStatus === 'full' ? tx("Refunded") : tx("Refunded {tzs}", {
                    tzs: tzs(p.refundedAmount)
                  })}</Badge>}
                  {p.reconciledAt && <Badge tone="green" title={`${p.statementRef} · ${p.reconciledBy}`}>{tx("Reconciled")}</Badge>}
                </div>
              ),
            },
            {
              key: 'r',
              header: '',
              align: 'right',
              render: (p) => (
                <div className="flex justify-end gap-1">
                  {p.status === 'success' && (
                    <Button size="sm" variant="ghost" onClick={() => setReceipt(p)}>{tx("Receipt")}</Button>
                  )}
                  {can('payments.refund') && p.status === 'success' && p.total > 0 && p.refundStatus !== 'full' && (
                    <Button size="sm" variant="ghost" onClick={() => setRequest({ payment: p, type: 'refund' })}>{tx("Refund")}</Button>
                  )}
                  {can('payments.adjust') && (
                    <Button size="sm" variant="ghost" onClick={() => setRequest({ payment: p, type: 'adjustment' })}>{tx("Adjust")}</Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>
      </>
      )}
      {request && <PaymentRequestModal payment={request.payment} type={request.type} onClose={() => setRequest(null)} />}
      <CsvModal open={!!csv} onClose={() => setCsv(null)} filename="autodealer-listing-fees.csv" csv={csv || ''} />
      <ReceiptModal open={!!receipt} onClose={() => setReceipt(null)} txn={receipt} vehicle={receipt ? vehicle(receipt.listingId) : null} user={receipt ? user(receipt.userId) : null} />
    </div>
  );
}
