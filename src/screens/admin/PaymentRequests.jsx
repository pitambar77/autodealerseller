import { tx } from '@/i18n';
// Finance: ask for a refund or a payment adjustment (both need another admin's approval), and the
// reconciliation view (match payments with gateway / bank statements).
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Scale } from 'lucide-react';
import { api } from '../../lib/api';
import { useStore } from '../../store/AppStore';
import { Alert, Badge, Button, DataTable, Field, Input, MoneyInput, KpiCard, Modal, RadioCards, Section, Textarea, useToast } from '../../components/ui';
import { dateTime, tzs, tzsShort } from '../../utils/format';

/** Request a refund ('refund') or an adjustment ('adjustment') on a payment. */
export function PaymentRequestModal({ payment, type, onClose }) {
  const toast = useToast();
  const refunded = Number(payment.refundedAmount) || 0;
  const left = (Number(payment.total) || 0) - refunded;
  const [d, setD] = useState({ amount: type === 'refund' ? String(left) : '', kind: payment.status === 'success' ? 'correction' : 'mark_paid', statementRef: '', reason: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await api('POST', '/admin/approvals', { type, paymentId: payment.id, reason: d.reason, ...(type === 'refund' ? { amount: Number(d.amount) } : { kind: d.kind, statementRef: d.statementRef, ...(d.kind === 'correction' ? { amount: Number(d.amount) } : {}) }) });
      toast('Request sent. It takes effect once another authorised admin approves it (Approvals).');
      onClose();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={type === 'refund' ? tx("Request a refund on {id}", {
        id: payment.id
      }) : tx("Request an adjustment to {id}", {
        id: payment.id
      })}
      description={`${tzs(payment.total)} · ${payment.method} · ${payment.status}${refunded ? ` · ${tzs(refunded)} already refunded` : ''}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button onClick={send} loading={busy}>{tx("Send for approval")}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Alert tone="info">{tx(
          "Refunds and adjustments need a second person: another admin with the matching approval permission must approve it. You can't approve your own request."
        )}</Alert>
        {err && <Alert tone="error">{tx(err)}</Alert>}
        {type === 'refund' ? (
          <Field label={tx("Amount to refund (TSh)")} htmlFor="pr-amt" hint={tx("Up to {tzs}.", {
            tzs: tzs(left)
          })}>
            <MoneyInput id="pr-amt" value={d.amount} onValueChange={(v) => setD({ ...d, amount: v })} />
          </Field>
        ) : (
          <>
            <RadioCards
              name="adj-kind"
              columns={payment.status === 'success' ? 2 : 3}
              value={d.kind}
              onChange={(kind) => setD({ ...d, kind })}
              options={[
                ...(payment.status !== 'success' ? [{ value: 'mark_paid', label: tx("Mark paid"), description: tx("Money is on the statement: publish the listing.") }] : []),
                ...(payment.status === 'pending' ? [{ value: 'mark_failed', label: tx("Mark failed"), description: tx("Money never arrived.") }] : []),
                { value: 'correction', label: tx("Correct the amount"), description: tx("Record a difference (+ or −).") },
              ]}
            />
            {d.kind === 'correction' && (
              <Field label={tx("Correction (TSh)")} htmlFor="pr-adj" hint={tx("Negative to reduce, e.g. -5000.")}>
                <MoneyInput id="pr-adj" allowNegative value={d.amount} onValueChange={(v) => setD({ ...d, amount: v })} />
              </Field>
            )}
            <Field label={tx("Statement reference")} htmlFor="pr-ref" optional hint={tx("Bank or gateway statement line that proves it.")}>
              <Input id="pr-ref" value={d.statementRef} onChange={(e) => setD({ ...d, statementRef: e.target.value })} />
            </Field>
          </>
        )}
        <Field label={tx("Reason")} htmlFor="pr-reason" required hint={tx("The approver sees this.")}>
          <Textarea id="pr-reason" rows={3} value={d.reason} onChange={(e) => setD({ ...d, reason: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

/** Day-by-day totals; select successful payments and record that they match a statement. */
export function Reconciliation() {
  const { can, refresh } = useStore();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState([]);
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () =>
    api('GET', '/admin/reconciliation')
      .then((r) => {
        setData(r);
        setPicked([]);
      })
      .catch((e) => toast(e.message, { tone: 'error' }));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = useMemo(() => (data?.payments || []).filter((p) => p.status === 'success' && !p.reconciledAt), [data]);
  const sum = (rows, k) => rows.reduce((n, r) => n + (Number(r[k]) || 0), 0);
  const pickedTotal = open.filter((p) => picked.includes(p.id)).reduce((n, p) => n + (Number(p.adjustedTotal ?? p.total) || 0) - (Number(p.refundedAmount) || 0), 0);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api('POST', '/admin/reconciliation', { paymentIds: picked, statementRef: ref, note });
      toast(tx("{count} payment(s) reconciled against {statementRef}.", {
        count: r.batch.count,
        statementRef: r.batch.statementRef
      }));
      setRef('');
      setNote('');
      load();
      refresh().catch(() => {});
    } catch (e) {
      toast(e.message, { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };
  if (!data) return <p className="text-sm text-mist-500">{tx("Loading…")}</p>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label={tx("Collected (30 days)")} value={tzsShort(sum(data.days, 'gross'))} icon={Scale} tone="green" />
        <KpiCard label={tx("Refunded")} value={tzsShort(sum(data.days, 'refunds'))} icon={Scale} tone="red" />
        <KpiCard label={tx("Net")} value={tzsShort(sum(data.days, 'net'))} icon={Scale} />
        <KpiCard label={tx("Not reconciled yet")} value={open.length} icon={CheckCircle2} tone={open.length ? 'amber' : 'green'} />
      </div>
      <Section title={tx("By day")} bodyClass="p-0">
        <DataTable
          rowKey="date"
          rows={data.days}
          pageSize={10}
          columns={[
            { key: 'date', header: tx("Day") },
            { key: 'success', header: tx("Paid"), align: 'right' },
            { key: 'gross', header: tx("Collected"), align: 'right', render: (d) => tzs(d.gross) },
            { key: 'refunds', header: tx("Refunds"), align: 'right', render: (d) => (d.refunds ? tzs(d.refunds) : '—') },
            { key: 'net', header: tx("Net"), align: 'right', render: (d) => <b>{tzs(d.net)}</b> },
            { key: 'pending', header: tx("Pending / failed"), align: 'right', render: (d) => `${d.pending} / ${d.failed}` },
            { key: 'rec', header: tx("Reconciled"), align: 'right', render: (d) => (d.unreconciled ? <Badge tone="amber">{tx(d.reconciled)}/{tx(d.success)}</Badge> : <Badge tone="green">{tx("All")}</Badge>) },
          ]}
        />
      </Section>
      {can('payments.reconcile') && (
        <Section title={tx("Match payments with a statement")} description={tx(
          "Tick the payments that appear on the gateway settlement or bank statement, then record its reference."
        )}>
          {open.length ? (
            <>
              <div className="max-h-80 overflow-y-auto rounded-xl border border-mist-200">
                <label className="flex items-center gap-3 border-b border-mist-100 bg-mist-50 px-3 py-2 text-[13px] font-semibold">
                  <input type="checkbox" checked={picked.length === open.length} onChange={(e) => setPicked(e.target.checked ? open.map((p) => p.id) : [])} />{tx(" Select all (")}{tx(open.length)})
                </label>
                {open.map((p) => (
                  <label key={p.id} className="flex items-center gap-3 border-b border-mist-100 px-3 py-2 text-[13px] last:border-0">
                    <input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked((x) => (e.target.checked ? [...x, p.id] : x.filter((i) => i !== p.id)))} />
                    <span className="w-28 font-mono">{tx(p.id)}</span>
                    <span className="w-40 font-mono text-[12px] text-mist-500">{tx(p.gatewayRef)}</span>
                    <span className="flex-1 text-mist-600">{tx(dateTime(p.createdAt))} · {tx(p.method)}</span>
                    <b className="num">{tzs((Number(p.adjustedTotal ?? p.total) || 0) - (Number(p.refundedAmount) || 0))}</b>
                  </label>
                ))}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <Field label={tx("Statement / settlement reference")} htmlFor="rc-ref">
                  <Input id="rc-ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder={tx("e.g. NMB-STMT-2026-11-14")} />
                </Field>
                <Field label={tx("Note")} htmlFor="rc-note" optional>
                  <Input id="rc-note" value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
                <Button onClick={save} loading={busy} disabled={!picked.length || ref.trim().length < 2}>{tx("Reconcile ")}{tx(picked.length) || ''} · {tzs(pickedTotal)}
                </Button>
              </div>
            </>
          ) : (
            <p className="flex items-center gap-2 text-sm text-ok-700">
              <CheckCircle2 className="h-4 w-4" />{tx(" Every successful payment in this period is reconciled.")}</p>
          )}
        </Section>
      )}
      <Section title={tx("Reconciliation records")} bodyClass="p-0">
        <DataTable
          rowKey="id"
          rows={data.batches}
          empty={tx("No reconciliations recorded yet.")}
          columns={[
            { key: 'at', header: tx("When"), render: (b) => dateTime(b.at) },
            { key: 'by', header: tx("By") },
            { key: 'statementRef', header: tx("Statement"), render: (b) => <span className="font-mono text-[12.5px]">{tx(b.statementRef)}</span> },
            { key: 'count', header: tx("Payments"), align: 'right' },
            { key: 'total', header: tx("Total"), align: 'right', render: (b) => tzs(b.total) },
            { key: 'note', header: tx("Note") },
          ]}
        />
      </Section>
    </div>
  );
}


