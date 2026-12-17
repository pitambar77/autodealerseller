import { tx } from '@/i18n';
// Admin → Activity log: who did what, when, from where and what changed. The MD (full activity
// history) sees everyone; other staff see their own actions. Entries can't be edited or deleted.
import { useEffect, useMemo, useState } from 'react';
import { Download, History, ShieldCheck } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { api } from '../../lib/api';
import { Alert, Badge, Button, CsvModal, DataTable, EmptyState, PageHeader, SearchInput, Section, Select, useToast, DatePicker } from '../../components/ui';
import { dateTime } from '../../utils/format';

const fmt = (v) => (v === null || v === undefined || v === '' ? '—' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v));
function Changes({ changes }) {
  if (!changes || typeof changes !== 'object') return null;
  return (
    <ul className="mt-1 space-y-0.5 text-[12px] text-mist-600">
      {Object.entries(changes).map(([k, v]) => (
        <li key={k}>
          <span className="font-semibold">{tx(k)}</span>: {v && typeof v === 'object' && 'from' in v ? <>{tx(fmt(v.from))} → <b className="text-ink-800">{tx(fmt(v.to))}</b></> : tx(fmt(v))}
        </li>
      ))}
    </ul>
  );
}

export default function AdminActivity() {
  const { can, state } = useStore();
  const toast = useToast();
  const all = can('audit.view');
  const [rows, setRows] = useState(null);
  const [f, setF] = useState({ q: '', actorId: '', entityType: '', from: '', to: '' });
  const [csv, setCsv] = useState(false);
  const [chain, setChain] = useState(null);

  useEffect(() => {
    const qs = new URLSearchParams(Object.entries({ ...f, limit: 2000 }).filter(([, v]) => v));
    const t = setTimeout(() => {
      api('GET', `/admin/audit?${qs}`)
        .then((r) => setRows(r.audit))
        .catch((e) => toast(e.message, { tone: 'error' }));
    }, 250);
    return () => clearTimeout(t);
  }, [f]); // eslint-disable-line react-hooks/exhaustive-deps

  const staff = useMemo(() => state.users.filter((u) => u.role === 'admin'), [state.users]);
  const types = ['listing', 'user', 'staff', 'role', 'payment', 'config', 'backup', 'reconciliation', 'support', 'team', 'audit'];
  const csvText = useMemo(() => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    return ['When (UTC),Who,Role,Action,Record,Note,Changes,IP', ...(rows || []).map((e) => [e.at, e.actor, e.adminRole || e.actorRole, e.action, `${e.entityType}:${e.entityId}`, e.note, e.changes ? JSON.stringify(e.changes) : '', e.ip].map(esc).join(','))].join('\n');
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={tx("Activity log")}
        description={all ? tx(
          "Every important action by every administrator, with the time, the network and what changed. Entries cannot be changed or deleted."
        ) : tx(
          "Your own actions in the admin console. The Managing Director sees everyone’s."
        )}
        actions={
          <div className="flex gap-2">
            {(all || can('system.security')) && (
              <Button variant="secondary" icon={ShieldCheck} onClick={() => api('GET', '/admin/audit/verify').then(setChain).catch((e) => toast(e.message, { tone: 'error' }))}>{tx("Check integrity")}</Button>
            )}
            <Button variant="secondary" icon={Download} onClick={() => setCsv(true)} disabled={!rows?.length}>{tx("Export CSV")}</Button>
          </div>
        }
      />
      {chain && (
        <Alert tone={chain.ok ? 'success' : 'error'} title={chain.ok ? tx("Activity log intact") : tx("Tampering detected")}>
          {chain.ok ? tx("All {checked} chained entries are unchanged and none are missing.", {
            checked: chain.checked
          }) : tx(chain.problem)}
        </Alert>
      )}
      <Section bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-mist-100 p-4">
          <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder={tx("Search actions, records, notes, IP")} className="w-full sm:w-72" />
          {all && <Select aria-label={tx("Staff member")} value={f.actorId} onChange={(e) => setF({ ...f, actorId: e.target.value })} options={[{ value: '', label: tx("Everyone") }, ...staff.map((u) => ({ value: u.id, label: u.name }))]} className="h-10 w-48" />}
          <Select aria-label={tx("Record type")} value={f.entityType} onChange={(e) => setF({ ...f, entityType: e.target.value })} options={[{ value: '', label: tx("All records") }, ...types.map((t) => ({ value: t, label: t }))]} className="h-10 w-40" />
          <DatePicker aria-label={tx("From")} placeholder="From date" value={f.from} max={f.to || undefined} onChange={(from) => setF({ ...f, from })} className="w-44" />
          <DatePicker aria-label={tx("To")} placeholder="To date" value={f.to} min={f.from || undefined} onChange={(to) => setF({ ...f, to })} className="w-44" />
        </div>
        {!rows ? (
          <p className="p-5 text-sm text-mist-500">{tx("Loading…")}</p>
        ) : !rows.length ? (
          <EmptyState icon={History} title={tx("No activity found")} message={tx("Try a different search or dates.")} />
        ) : (
          <DataTable
            rowKey="id"
            rows={rows}
            pageSize={25}
            columns={[
              { key: 'at', header: tx("When"), render: (e) => <span className="whitespace-nowrap text-[13px]">{tx(dateTime(e.at))}</span> },
              {
                key: 'actor',
                header: tx("Who"),
                render: (e) => (
                  <span>
                    <b>{tx(e.actor)}</b>
                    <span className="block text-[12px] text-mist-500">{tx(e.adminRole) || tx(e.actorRole)}</span>
                  </span>
                ),
              },
              {
                key: 'action',
                header: tx("What"),
                render: (e) => (
                  <div className="min-w-[220px]">
                    <p className="font-semibold">{tx(e.action)}</p>
                    {e.note && <p className="text-[12.5px] text-mist-600">{tx(e.note)}</p>}
                    <Changes changes={e.changes} />
                  </div>
                ),
              },
              { key: 'entity', header: tx("Record"), render: (e) => <Badge>{tx(`${e.entityType || '—'} ${e.entityId || ''}`.trim())}</Badge> },
              { key: 'ip', header: tx("Network"), render: (e) => <span className="font-mono text-[12px] text-mist-600">{tx(e.ip) || '—'}</span> },
            ]}
          />
        )}
      </Section>
      <CsvModal open={csv} onClose={() => setCsv(false)} filename="autodealer-activity-log.csv" csv={csvText} />
    </div>
  );
}
