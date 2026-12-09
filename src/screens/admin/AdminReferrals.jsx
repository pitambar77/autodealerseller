import { tx } from '@/i18n';
import { useState } from 'react';
import { Link } from '@/lib/router';
import { Download, HandCoins, Landmark, Send, TrendingUp } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Button, CsvModal, DataTable, DateRangeFilter, KpiCard, MockNotice, PageHeader, Section, SearchInput, Select, StatusBadge, inRange, useToast } from '../../components/ui';
import { Bars, CHART } from '../../components/charts/Charts';
import { date, tzs, toCSV, tryDownload, tzsShort } from '../../utils/format';

const STATUSES = [
  { value: 'referred', label: 'Referred' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'application', label: 'Application' },
  { value: 'sanctioned', label: 'Sanctioned' },
  { value: 'disbursed', label: 'Disbursed' },
  { value: 'rejected', label: 'Rejected' },
];

export default function AdminReferrals() {
  const { state, user, vehicle, setReferralStatus } = useStore();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [lender, setLender] = useState('');
  const [status, setStatus] = useState('');
  const [range, setRange] = useState({ from: '', to: '' });
  const [csv, setCsv] = useState(null);

  const rows = state.referrals.filter((r) => {
    const t = q.trim().toLowerCase();
    const u = r.buyerId ? user(r.buyerId) : null;
    if (t && !`${r.id} ${u?.name || r.buyerName || ''} ${r.vehicleId || ''}`.toLowerCase().includes(t)) return false;
    if (lender && r.lenderId !== lender) return false;
    if (status && r.status !== status) return false;
    return inRange(r.createdAt, range);
  });
  const byLender = state.config.loanProviders.map((l) => {
    const rs = rows.filter((r) => r.lenderId === l.id);
    return { label: l.name.split(' ').slice(0, 2).join(' '), earned: rs.reduce((s, r) => s + r.commission, 0), pipeline: rs.filter((r) => ['referred', 'application', 'sanctioned'].includes(r.status)).reduce((s, r) => s + r.expectedCommission, 0) };
  });

  const exportCsv = () => {
    const text = toCSV(rows, [
      { label: tx("Referral"), value: 'id' },
      { label: tx("Date"), value: (r) => r.createdAt.slice(0, 10) },
      { label: tx("Lender"), value: 'lender' },
      { label: tx("Buyer"), value: (r) => (r.buyerId ? user(r.buyerId)?.name : r.buyerName) },
      { label: tx("Vehicle"), value: (r) => r.vehicleId || '' },
      { label: tx("Loan amount (TZS)"), value: 'loanAmount' },
      { label: tx("Tenure (months)"), value: 'tenureMonths' },
      { label: tx("Status"), value: 'status' },
      { label: tx("Commission earned (TZS)"), value: 'commission' },
      { label: tx("Expected commission (TZS)"), value: 'expectedCommission' },
    ]);
    tryDownload('autodealer-loan-referrals.csv', text);
    setCsv(text);
  };

  return (
    <div className="space-y-5">
      <PageHeader title={tx("Loan referrals & commissions")} description={tx(
        "Buyers referred to lending partners from the EMI calculator. Commission accrues only when a loan is disbursed."
      )} actions={<Button variant="secondary" icon={Download} onClick={exportCsv}>{tx("Export report")}</Button>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label={tx("Referrals")} value={rows.length} icon={Send} sub={tx("in selected range")} />
        <KpiCard label={tx("Disbursed loans")} value={rows.filter((r) => r.status === 'disbursed').length} icon={Landmark} tone="green" sub={tzs(rows.filter((r) => r.status === 'disbursed').reduce((s, r) => s + r.loanAmount, 0))} />
        <KpiCard label={tx("Commission earned")} value={tzsShort(rows.reduce((s, r) => s + r.commission, 0))} icon={HandCoins} tone="dark" />
        <KpiCard label={tx("Pipeline")} value={tzsShort(rows.filter((r) => ['referred', 'application', 'sanctioned'].includes(r.status)).reduce((s, r) => s + r.expectedCommission, 0))} icon={TrendingUp} tone="amber" sub={tx("if open referrals disburse")} />
      </div>
      <Section title={tx("Commission by lender")}>
        <Bars money data={byLender} series={[{ key: 'earned', name: 'Earned', color: CHART.navy }, { key: 'pipeline', name: 'Pipeline', color: CHART.blue }]} height={220} />
      </Section>
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-mist-100 p-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <SearchInput value={q} onChange={setQ} placeholder={tx("Referral ID, buyer or vehicle")} className="md:w-72" />
            <Select aria-label={tx("Lender")} value={lender} onChange={(e) => setLender(e.target.value)} placeholder={tx("All lenders")} options={state.config.loanProviders.map((l) => ({ value: l.id, label: l.name }))} className="md:w-60" />
            <Select aria-label={tx("Status")} value={status} onChange={(e) => setStatus(e.target.value)} placeholder={tx("Any status")} options={STATUSES} className="md:w-44" />
          </div>
          <DateRangeFilter value={range} onChange={setRange} />
        </div>
        <DataTable
          rows={rows}
          initialSort={{ key: 'date', dir: 'desc' }}
          columns={[
            {
              key: 'id',
              header: tx("Referral"),
              render: (r) => (
                <span>
                  <span className="block font-mono text-[13px] font-semibold">{tx(r.id)}</span>
                  {r.enquiryId && (
                    <Link to={`/finance-enquiry/${r.enquiryId}`} className="text-[12px] text-accent-700 hover:underline">
                      {tx(r.enquiryId)}
                    </Link>
                  )}
                </span>
              ),
            },
            { key: 'date', header: tx("Date"), sort: (r) => r.createdAt, render: (r) => date(r.createdAt) },
            { key: 'lender', header: tx("Lender"), render: (r) => <span className="text-[13px]">{tx(r.lender)}</span> },
            { key: 'buyer', header: tx("Buyer"), render: (r) => <span className="text-[13px]">{r.buyerId ? tx(user(r.buyerId)?.name) : tx(r.buyerName)}</span> },
            {
              key: 'vehicle',
              header: tx("Vehicle"),
              render: (r) => {
                const v = r.vehicleId ? vehicle(r.vehicleId) : null;
                return v ? (
                  <Link to={`/admin/listings/${v.id}`} className="text-[13px] text-accent-700 hover:underline">
                    {tx(v.year)} {tx(v.make)} {tx(v.model)}
                  </Link>
                ) : (
                  <span className="text-[13px] text-mist-500">{tx("No car chosen")}</span>
                );
              },
            },
            { key: 'amount', header: tx("Loan"), align: 'right', sort: (r) => r.loanAmount, render: (r) => tzs(r.loanAmount) },
            { key: 'tenure', header: tx("Tenure"), align: 'right', render: (r) => `${r.tenureMonths} mo` },
            { key: 'status', header: tx("Status"), render: (r) => <StatusBadge status={r.status} /> },
            { key: 'commission', header: tx("Commission"), align: 'right', sort: (r) => r.commission, render: (r) => (r.commission ? <span className="font-semibold text-ok-700">{tzs(r.commission)}</span> : <span className="text-mist-500">{tzs(r.expectedCommission)}{tx(" exp.")}</span>) },
            {
              key: 'update',
              header: tx("Update"),
              render: (r) => (
                <Select
                  aria-label={tx("Update status for {id}", {
                    id: r.id
                  })}
                  value={r.status}
                  onChange={(e) => {
                    setReferralStatus(r.id, e.target.value);
                    toast(tx("{id} marked {value}.", {
                      id: r.id,
                      value: e.target.value
                    }), { tone: 'info' });
                  }}
                  options={STATUSES}
                  className="w-[140px]"
                />
              ),
            },
          ]}
        />
      </div>
      <MockNotice>{tx(
        "Partner banks update these from their lead desk (/bank-portal). You can also change them here; the dealer is notified either way."
      )}</MockNotice>
      <CsvModal open={!!csv} onClose={() => setCsv(null)} filename="autodealer-loan-referrals.csv" csv={csv || ''} />
    </div>
  );
}
