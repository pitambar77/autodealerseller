import { tx } from '@/i18n';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from '@/lib/router';
import { ExternalLink, Loader2, Receipt, RefreshCw } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Button, DataTable, DL, EmptyState, KpiCard, MockNotice, Modal, PageHeader, Section, Segmented, StatusBadge, VerificationBadge } from '../../components/ui';
import { PaymentStatusHero } from '../../components/payment/Payment';
import { Confetti } from '../../components/interactive/Interactive';
import { vehicleTitle } from '../../components/vehicle/VehicleCard';
import { ROLE_META, SITE } from '../../config/site';
import { planNameOf, usePricing } from '../../lib/pricing';
import { dateTime, tzs, tzsShort } from '../../utils/format';
import { vehiclePath } from '../../data/vehicleTypes';

export function ReceiptModal({ txn, open, onClose, vehicle, user }) {
  const pricing = usePricing();
  if (!txn) return null;
  // The VAT rate charged on this payment (it may differ from today's rate).
  const vatPct = txn.vatRate != null ? Math.round(txn.vatRate * 10000) / 100 : txn.amount ? Math.round((txn.gst / txn.amount) * 100) : pricing.vatPercent;
  return (
    <Modal open={open} onClose={onClose} title={tx("Receipt {id}", {
      id: txn.id
    })} size="md" footer={<Button onClick={onClose}>{tx("Close")}</Button>}>
      <div className="space-y-5 text-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-lg font-bold">{tx(SITE.name)}{tx(" Technologies Pvt. Ltd.")}</p>
            <p className="text-[12.5px] text-mist-500">{tx(SITE.address)}</p>
          </div>
          <StatusBadge status={txn.status} />
        </div>
        <DL
          items={[
            ['Billed to', user?.business || user?.name],
            ['Date', dateTime(txn.createdAt)],
            ['Transaction', <span key="t" className="font-mono">{tx(txn.id)}</span>],
            ['Gateway reference', <span key="g" className="font-mono text-[12.5px]">{tx(txn.gatewayRef)}</span>],
            ['Method', txn.method],
            ['Listing', vehicle ? `${vehicleTitle(vehicle)} (${vehicle.id.toUpperCase()})` : txn.listingId],
          ]}
        />
        <div className="rounded-lg border border-mist-200">
          <div className="flex justify-between border-b border-mist-100 px-4 py-2.5">
            <span>{tx(planNameOf(txn, pricing))}</span>
            <span className="num">{tzs(txn.amount)}</span>
          </div>
          <div className="flex justify-between border-b border-mist-100 px-4 py-2.5 text-mist-600">
            <span>{tx("VAT ")}{tx(vatPct)}%</span>
            <span className="num">{tzs(txn.gst)}</span>
          </div>
          <div className="flex justify-between px-4 py-2.5 font-bold">
            <span>{tx("Total")}</span>
            <span className="num">{tzs(txn.total)}</span>
          </div>
        </div>
        <MockNotice>{tx(
          "Sample receipt. A real VAT invoice is issued by the backend after payment capture."
        )}</MockNotice>
      </div>
    </Modal>
  );
}

export function PaymentResult() {
  const { txnId } = useParams();
  const { state, me, role, vehicle, resolvePending, refresh, checkPayment } = useStore();
  const [params, setParams] = useSearchParams();
  const [receipt, setReceipt] = useState(false);
  const [looking, setLooking] = useState(true); // fetching a payment this page doesn't have yet
  const [checking, setChecking] = useState(false);
  const [checkNote, setCheckNote] = useState('');
  const txn = state.payments.find((p) => p.id === txnId);
  const home = ROLE_META[role].home;
  const viaGateway = ['pesapal', 'selcom', 'azampay'].includes(txn?.gateway);
  const gatewayName = { pesapal: 'Pesapal', selcom: 'Selcom', azampay: 'AzamPay' }[txn?.gateway] || 'the payment gateway';
  const viaAzam = txn?.gateway === 'azampay';
  // A real gateway: ask it for the result every few seconds until the payment is settled.
  const pending = txn?.status === 'pending' && !state.demo?.mockPayments;
  const cameBackCancelled = params.get('cancelled') === '1';

  const check = async (cancelled = false) => {
    if (!viaGateway) return refresh().catch(() => {});
    try {
      const r = await checkPayment(txnId, cancelled);
      setCheckNote(r.checkError || '');
      if (r.changed) refresh().catch(() => {});
    } catch (e) {
      setCheckNote(e.message);
    }
    return undefined;
  };

  // Coming back from the gateway's page: the page may not have this payment yet.
  useEffect(() => {
    if (txn) return setLooking(false);
    checkPayment(txnId).catch(() => {}).finally(() => setLooking(false));
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txnId, !!txn]);

  useEffect(() => {
    if (!pending) return undefined;
    let stop = false;
    let timer;
    let n = 0;
    const tick = async (cancelled) => {
      await check(cancelled);
      n += 1;
      if (!stop) timer = setTimeout(() => tick(false), n < 30 ? 4000 : 15000);
    };
    tick(cameBackCancelled);
    if (cameBackCancelled) setParams({}, { replace: true });
    return () => {
      stop = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, txnId, viaGateway]);

  if (!txn && looking) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-mist-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />{tx(" Loading your payment…")}</div>
    );
  }
  if (!txn) return <EmptyState title={tx("Transaction not found")} message={tx("Check Payments for your full history.")} action={<Button to="/payments">{tx("Payment history")}</Button>} />;
  const v = vehicle(txn.listingId);
  const canRetry = (txn.status === 'failed' || txn.status === 'cancelled') && v && (v.paymentStatus !== 'paid' || txn.planId === 'feature-boost');

  return (
    <div className="mx-auto max-w-2xl">
      {txn.status === 'success' && <Confetti key={txn.id} />}
      <div className="card p-6 md:p-10">
        <PaymentStatusHero status={txn.status} boost={txn.planId === 'feature-boost'} credit={txn.method === 'Pack credit'} />
        <div className="mt-8 grid grid-cols-1 gap-3 rounded-xl bg-mist-50 p-4 sm:grid-cols-3">
          <div>
            <p className="text-[12px] text-mist-500">{tx("Payment")}</p>
            <StatusBadge status={txn.status} />
          </div>
          <div>
            <p className="text-[12px] text-mist-500">{tx("Listing")}</p>
            {v ? <StatusBadge status={v.status} /> : '—'}
          </div>
          <div>
            <p className="text-[12px] text-mist-500">{tx("Documents")}</p>
            {v ? <VerificationBadge status={v.verification} size="sm" /> : '—'}
          </div>
        </div>
        <DL
          className="mt-6"
          items={[
            ['Transaction', <span key="t" className="font-mono">{tx(txn.id)}</span>],
            ['Amount', tzs(txn.total)],
            ['Method', txn.method],
            ['Date', dateTime(txn.createdAt)],
            ['Vehicle', v ? vehicleTitle(v) : txn.listingId],
            ['Gateway ref.', <span key="g" className="font-mono text-[12.5px]">{tx(txn.gatewayRef)}</span>],
          ]}
        />
        {txn.status === 'pending' && viaAzam && (
          <div className="mt-6 rounded-xl border border-warn-100 bg-warn-50/50 p-4" aria-live="polite">
            <p className="flex items-center gap-2 text-sm font-semibold text-warn-700">
              <Loader2 className="h-4 w-4 animate-spin" />{tx(" Check your phone to approve the payment")}</p>
            <p className="mt-1 text-[13px] text-mist-600">{tx("We sent a request for ")}{tzs(txn.total)}{tx(" to ")}{tx(txn.method)}{txn.payerMsisdn ? ` (${txn.payerMsisdn})` : ''}{tx(
              ". Enter your PIN on the phone to approve it. This page updates by itself."
            )}</p>
            {checkNote && <p className="mt-1 text-[13px] text-mist-600">{tx(checkNote)}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" icon={RefreshCw} to={`/checkout/${txn.listingId}${txn.planId === 'feature-boost' ? '?boost=1' : ''}`}>{tx("No prompt? Send a new one")}</Button>
            </div>
          </div>
        )}
        {txn.status === 'pending' && viaGateway && !viaAzam && (
          <div className="mt-6 rounded-xl border border-warn-100 bg-warn-50/50 p-4" aria-live="polite">
            <p className="flex items-center gap-2 text-sm font-semibold text-warn-700">
              <Loader2 className="h-4 w-4 animate-spin" />{tx(" Waiting for ")}{tx(gatewayName)}{tx(" to confirm your payment")}</p>
            <p className="mt-1 text-[13px] text-mist-600">{tx("This page updates by itself. If you left ")}{tx(gatewayName)}{tx("'s page before paying, you can go back to it.")}</p>
            {checkNote && <p className="mt-1 text-[13px] text-mist-600">{tx(checkNote)}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={RefreshCw}
                disabled={checking}
                onClick={async () => {
                  setChecking(true);
                  await check(false);
                  setChecking(false);
                }}
              >
                {checking ? tx("Checking…") : tx("Check again")}
              </Button>
              {txn.redirectUrl && (
                <Button size="sm" variant="ghost" icon={ExternalLink} onClick={() => window.location.assign(txn.redirectUrl)}>{tx("Continue on ")}{tx(gatewayName)}
                </Button>
              )}
            </div>
          </div>
        )}
        {txn.status === 'pending' && state.demo?.mockPayments && (
          <div className="mt-6 rounded-xl border border-dashed border-warn-100 bg-warn-50/50 p-4">
            <p className="text-sm font-semibold text-warn-700">{tx("Simulate the bank's confirmation")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => resolvePending(txn.id, 'success')}>{tx("Bank confirms payment")}</Button>
              <Button size="sm" variant="secondary" onClick={() => resolvePending(txn.id, 'failed')}>{tx("Bank declines payment")}</Button>
            </div>
          </div>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {txn.status === 'success' && (
            <>
              <Button to={v ? vehiclePath(v) : `/cars/${txn.listingId}`}>{tx("View live listing")}</Button>
              <Button variant="secondary" icon={Receipt} onClick={() => setReceipt(true)}>{tx("View receipt")}</Button>
            </>
          )}
          {canRetry && (
            <Button to={`/checkout/${txn.listingId}${txn.planId === 'feature-boost' ? '?boost=1' : ''}`} icon={RefreshCw}>{tx("Retry payment")}</Button>
          )}
          <Button variant="ghost" to={home}>{tx("Go to dashboard")}</Button>
        </div>
      </div>
      <p className="mt-4 text-center text-[13px] text-mist-500">{tx("Questions about a charge? ")}<Link to="/support" className="font-semibold text-accent-700 hover:underline">{tx("Contact support")}</Link>{tx(" with the transaction ID.")}</p>
      <ReceiptModal open={receipt} onClose={() => setReceipt(false)} txn={txn} vehicle={v} user={me} />
    </div>
  );
}

export function PaymentHistory() {
  const { state, me, vehicle } = useStore();
  const pricing = usePricing();
  const [filter, setFilter] = useState('all');
  const [receipt, setReceipt] = useState(null);
  const mine = useMemo(() => state.payments.filter((p) => p.userId === me.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), [state.payments, me.id]);
  const rows = filter === 'all' ? mine : mine.filter((p) => p.status === filter);
  const paid = mine.filter((p) => p.status === 'success');

  return (
    <div>
      <PageHeader title={tx("Payments")} description={tx(
        "Listing fees and receipts. Payment status is separate from document verification."
      )} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label={tx("Total spent")} value={tzsShort(paid.reduce((s, p) => s + p.total, 0))} sub={tx("incl. VAT")} />
        <KpiCard label={tx("Successful")} value={paid.length} tone="green" />
        <KpiCard label={tx("Failed / cancelled")} value={mine.filter((p) => p.status === 'failed' || p.status === 'cancelled').length} tone="red" />
        <KpiCard label={tx("Pending")} value={mine.filter((p) => p.status === 'pending').length} tone="amber" />
      </div>
      <Section
        title={tx("Transaction history")}
        bodyClass="p-0"
        actions={<Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: tx("All") }, { value: 'success', label: tx("Paid") }, { value: 'failed', label: tx("Failed") }, { value: 'cancelled', label: tx("Cancelled") }, { value: 'pending', label: tx("Pending") }]} />}
      >
        <DataTable
          rows={rows}
          empty={<EmptyState title={tx("No payments yet")} message={tx("Payments appear here after you check out a listing.")} />}
          columns={[
            { key: 'id', header: tx("Transaction"), render: (p) => <span className="font-mono text-[13px] font-semibold">{tx(p.id)}</span> },
            { key: 'createdAt', header: tx("Date"), sort: (p) => p.createdAt, render: (p) => dateTime(p.createdAt) },
            {
              key: 'listing',
              header: tx("Listing"),
              render: (p) => {
                const v = vehicle(p.listingId);
                return v ? (
                  <Link to={`${vehiclePath(v)}`} className="font-medium hover:text-accent-700">
                    {tx(vehicleTitle(v))}
                  </Link>
                ) : (
                  p.listingId
                );
              },
            },
            { key: 'plan', header: tx("Plan"), render: (p) => planNameOf(p, pricing) },
            { key: 'total', header: tx("Amount"), align: 'right', sort: (p) => p.total, render: (p) => tzs(p.total) },
            { key: 'status', header: tx("Status"), render: (p) => <StatusBadge status={p.status} /> },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (p) => {
                const v = vehicle(p.listingId);
                return (
                  <div className="flex justify-end gap-1">
                    {p.status === 'success' && (
                      <Button size="sm" variant="ghost" icon={Receipt} onClick={() => setReceipt(p)}>{tx("Receipt")}</Button>
                    )}
                    {(p.status === 'failed' || p.status === 'cancelled') && v && v.paymentStatus !== 'paid' && v.status !== 'blocked_duplicate' && (
                      <Button size="sm" variant="secondary" to={`/checkout/${p.listingId}`}>{tx("Retry")}</Button>
                    )}
                    {p.status === 'pending' && (
                      <Button size="sm" variant="secondary" to={`/payments/result/${p.id}`}>{tx("Check status")}</Button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      </Section>
      <ReceiptModal open={!!receipt} onClose={() => setReceipt(null)} txn={receipt} vehicle={receipt ? vehicle(receipt.listingId) : null} user={me} />
    </div>
  );
}
