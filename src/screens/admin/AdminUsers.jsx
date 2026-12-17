import { tx } from '@/i18n';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from '@/lib/router';
import { Download, Eye, UserCheck, UserX } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { api } from '../../lib/api';
import { Avatar, Badge, Button, ConfirmDialog, CsvModal, DataTable, DL, Modal, PageHeader, SearchInput, Select, StatusBadge, Tabs, useToast, LogoUploader, BusinessLogo } from '../../components/ui';
import { vehicleTitle } from '../../components/vehicle/VehicleCard';
import { ROLE_META } from '../../config/site';
import { date, dateTime, tzs, toCSV, tryDownload } from '../../utils/format';

export default function AdminUsers() {
  const { state, setUserStatus, setUserLogo, can } = useStore();
  const toast = useToast();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('');
  const [doc, setDoc] = useState('');
  const [profile, setProfile] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [csv, setCsv] = useState(null);

  const users = state.users.filter((u) => u.role !== 'admin');
  const counts = useMemo(() => {
    const c = { all: users.length };
    users.forEach((u) => (c[u.role] = (c[u.role] || 0) + 1));
    return c;
  }, [users]);
  const rows = users.filter((u) => {
    const t = q.trim().toLowerCase();
    if (t && !`${u.name} ${u.business || ''} ${u.agency || ''} ${u.phone} ${u.email} ${u.id}`.toLowerCase().includes(t)) return false;
    if (role !== 'all' && u.role !== role) return false;
    if (status && u.status !== status) return false;
    if (doc && u.docStatus !== doc) return false;
    return true;
  });
  const p = profile ? state.users.find((u) => u.id === profile) : null;

  const exportCsv = () => {
    const text = toCSV(rows, [
      { label: tx("ID"), value: 'id' },
      { label: tx("Name"), value: 'name' },
      { label: tx("Business"), value: (u) => u.business || u.agency || '' },
      { label: tx("Role"), value: 'role' },
      { label: tx("Phone"), value: 'phone' },
      { label: tx("Email"), value: 'email' },
      { label: tx("City"), value: 'city' },
      { label: tx("Registered"), value: (u) => u.registeredAt.slice(0, 10) },
      { label: tx("Account status"), value: 'status' },
      { label: tx("Document status"), value: 'docStatus' },
    ]);
    tryDownload('autodealer-users.csv', text);
    setCsv(text);
  };

  return (
    <div className="space-y-5">
      <PageHeader title={tx("User directory")} description={tx(
        "Everyone registered on AutoDealer. Suspending a user (needs a second admin's approval) hides their listings and blocks sign-in."
      )} actions={<Button variant="secondary" icon={Download} onClick={exportCsv}>{tx("Export CSV")}</Button>} />
      <Tabs
        value={role}
        onChange={setRole}
        tabs={[
          { value: 'all', label: tx("All"), count: counts.all },
          { value: 'seller', label: tx("Private sellers"), count: counts.seller || 0 },
          { value: 'agent', label: tx("Agents"), count: counts.agent || 0 },
          { value: 'dealer', label: tx("Dealers"), count: counts.dealer || 0 },
          { value: 'buyer', label: tx("Buyers"), count: counts.buyer || 0 },
        ]}
      />
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-mist-100 p-4 md:flex-row">
          <SearchInput value={q} onChange={setQ} placeholder={tx("Name, business, phone, email or ID")} className="md:w-80" />
          <Select aria-label={tx("Account status")} value={status} onChange={(e) => setStatus(e.target.value)} placeholder={tx("Any account status")} options={[{ value: 'active', label: tx("Active") }, { value: 'suspended', label: tx("Suspended") }]} className="md:w-48" />
          <Select aria-label={tx("Document status")} value={doc} onChange={(e) => setDoc(e.target.value)} placeholder={tx("Any document status")} options={[{ value: 'verified', label: tx("Verified") }, { value: 'pending', label: tx("Pending") }, { value: 'rejected', label: tx("Rejected") }, { value: 'flagged', label: tx("Flagged") }, { value: 'not_submitted', label: tx("Not submitted") }]} className="md:w-52" />
        </div>
        <DataTable
          rows={rows}
          initialSort={{ key: 'reg', dir: 'desc' }}
          columns={[
            {
              key: 'name',
              header: tx("User"),
              sort: (u) => u.name,
              render: (u) => (
                <button type="button" onClick={() => setProfile(u.id)} className="flex min-w-[200px] items-center gap-3 text-left">
                  <Avatar name={u.business || u.agency || u.name} size={34} tone="mist" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink-900 hover:text-accent-700">{tx(u.business) || tx(u.agency) || tx(u.name)}</span>
                    <span className="block truncate text-[12.5px] text-mist-500">{u.business || u.agency ? tx(u.name) : tx(u.id)}</span>
                  </span>
                </button>
              ),
            },
            { key: 'role', header: tx("Role"), sort: (u) => u.role, render: (u) => <Badge tone={u.role === 'dealer' ? 'dark' : u.role === 'buyer' ? 'neutral' : 'blue'}>{tx(ROLE_META[u.role].label)}</Badge> },
            {
              key: 'contact',
              header: tx("Contact"),
              render: (u) => (
                <div className="min-w-[160px]">
                  <p className="font-mono text-[12.5px]">{tx(u.phone)}</p>
                  <p className="truncate text-[12.5px] text-mist-500">{tx(u.email)}</p>
                </div>
              ),
            },
            { key: 'city', header: tx("City"), sort: (u) => u.city },
            { key: 'reg', header: tx("Registered"), sort: (u) => u.registeredAt, render: (u) => date(u.registeredAt) },
            { key: 'status', header: tx("Account"), render: (u) => <StatusBadge status={u.status} /> },
            { key: 'doc', header: tx("Documents"), render: (u) => (u.role === 'buyer' ? <span className="text-[12.5px] text-mist-400">n/a</span> : <StatusBadge status={u.docStatus} />) },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (u) => (
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" icon={Eye} onClick={() => setProfile(u.id)}>{tx("Profile")}</Button>
                  {u.role === 'admin' ? null : u.status === 'active' ? (
                    can('users.suspend') && (
                      <Button size="sm" variant="ghost" icon={UserX} className="text-bad-600" onClick={() => setConfirm({ user: u, action: 'suspend' })}>{tx("Suspend")}</Button>
                    )
                  ) : (
                    can('users.manage') && u.status === 'suspended' && (
                      <Button size="sm" variant="ghost" icon={UserCheck} className="text-ok-700" onClick={() => setConfirm({ user: u, action: 'reactivate' })}>{tx("Reactivate")}</Button>
                    )
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      <Modal side open={!!p} onClose={() => setProfile(null)} title={p ? tx(p.business) || tx(p.agency) || tx(p.name) : ''} description={p ? `${ROLE_META[p.role].label} · ${p.id}` : ''}>
        {p && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={p.status} prefix={tx("Account")} />
              {p.role !== 'buyer' && <StatusBadge status={p.docStatus} prefix={tx("Documents")} />}
            </div>
            <DL
              items={[
                ['Name', p.name],
                ['Phone', <span key="p" className="font-mono">{tx(p.phone)}</span>],
                ['Email', p.email || '—'],
                ['City', p.city],
                ['Registered', date(p.registeredAt)],
                p.gstin && ['GSTIN', <span key="g" className="font-mono">{tx(p.gstin)}</span>],
              ]}
            />
            {(p.role === 'dealer' || p.role === 'agent') && (
              <div>
                <h3 className="mb-2 text-sm font-bold">{tx("Business logo")}</h3>
                {can('users.manage') ? (
                  <LogoUploader idPrefix={`logo-${p.id}`} logo={p.logo} name={p.business || p.agency || p.name} onSave={(data) => setUserLogo(p.id, data)} onRemove={() => setUserLogo(p.id, null)} hint={tx(
                    "Replace a logo only when the business asks. PNG, JPG or WebP, up to 2 MB."
                  )} />
                ) : (
                  <BusinessLogo src={p.logo} name={p.business || p.agency || p.name} size={64} />
                )}
              </div>
            )}
            {p.role !== 'buyer' && (
              <div>
                <h3 className="mb-2 text-sm font-bold">{tx("Documents")}</h3>
                <ul className="divide-y divide-mist-100 rounded-lg border border-mist-200">
                  {state.documents.filter((d) => d.userId === p.id).map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                      <span className="min-w-0 truncate">{tx(d.label)}</span>
                      <StatusBadge status={d.status} />
                    </li>
                  ))}
                  {!state.documents.some((d) => d.userId === p.id) && <li className="px-3 py-3 text-sm text-mist-500">{tx("Nothing uploaded.")}</li>}
                </ul>
                <Link to="/admin/documents" className="mt-2 inline-block text-[13px] font-semibold text-accent-700 hover:underline">{tx("Open document queue →")}</Link>
              </div>
            )}
            {p.role !== 'buyer' && (
              <div>
                <h3 className="mb-2 text-sm font-bold">{tx("Listings")}</h3>
                <ul className="divide-y divide-mist-100 rounded-lg border border-mist-200">
                  {state.vehicles.filter((v) => v.sellerId === p.id).map((v) => (
                    <li key={v.id}>
                      <Link to={`/admin/listings/${v.id}`} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm hover:bg-mist-50">
                        <span className="min-w-0 truncate">{tx(vehicleTitle(v))}</span>
                        <StatusBadge status={v.status} />
                      </Link>
                    </li>
                  ))}
                  {!state.vehicles.some((v) => v.sellerId === p.id) && <li className="px-3 py-3 text-sm text-mist-500">{tx("No listings.")}</li>}
                </ul>
              </div>
            )}
            {p.role !== 'buyer' && (
              <div>
                <h3 className="mb-2 text-sm font-bold">{tx("Payments")}</h3>
                <p className="text-sm text-mist-600">
                  {tx(
                    state.payments.filter((x) => x.userId === p.id && x.status === 'success').length
                  )}{tx(" successful ·")}{' '}
                  {tzs(state.payments.filter((x) => x.userId === p.id && x.status === 'success').reduce((s, x) => s + x.total, 0))}{tx(" total")}</p>
              </div>
            )}
            <div>
              <h3 className="mb-2 text-sm font-bold">{tx("Admin history")}</h3>
              <ul className="space-y-2 text-[13px]">
                {state.audit.filter((a) => a.entityId === p.id).map((a) => (
                  <li key={a.id} className="rounded-lg bg-mist-50 px-3 py-2">
                    <span className="font-semibold">{tx(a.action)}</span>{tx(" by ")}{tx(a.actor)} · {tx(dateTime(a.at))}
                    {a.note && <p className="text-mist-600">{tx(a.note)}</p>}
                  </li>
                ))}
                {!state.audit.some((a) => a.entityId === p.id) && <li className="text-mist-500">{tx("No admin actions yet.")}</li>}
              </ul>
            </div>
            {p.role !== 'admin' && (
            <div className="flex flex-wrap gap-2 border-t border-mist-100 pt-4">
              {p.status === 'active'
                ? can('users.suspend') && (
                    <Button variant="danger" icon={UserX} onClick={() => setConfirm({ user: p, action: 'suspend' })}>{tx("Request suspension")}</Button>
                  )
                : can('users.manage') && p.status === 'suspended' && (
                    <Button icon={UserCheck} onClick={() => setConfirm({ user: p, action: 'reactivate' })}>{tx("Reactivate user")}</Button>
                  )}
              {can('users.delete') && p.status !== 'closed' && (
                <Button variant="ghost" className="text-bad-600" onClick={() => setConfirm({ user: p, action: 'erase' })}>{tx("Request account erasure")}</Button>
              )}
            </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        tone={confirm?.action === 'reactivate' ? 'primary' : 'danger'}
        withReason
        reasonRequired={confirm?.action !== 'reactivate'}
        title={confirm?.action === 'suspend' ? tx("Request suspension of {name}?", {
          name: confirm?.user.name
        }) : confirm?.action === 'erase' ? tx("Request erasure of {name}'s account?", {
          name: confirm?.user.name
        }) : tx("Reactivate {name}?", {
          name: confirm?.user.name
        })}
        message={
          confirm?.action === 'suspend'
            ? tx(
            "Suspensions need approval: another authorised admin must approve it. Then they can't sign in and their listings are hidden."
          )
            : confirm?.action === 'erase'
              ? tx(
            "Permanent: personal details and identity documents are erased and listings removed; payment records are kept. Another authorised admin must approve it."
          )
              : tx(
            "They can sign in again, and listings hidden by the suspension go live again."
          )
        }
        confirmLabel={confirm?.action === 'reactivate' ? tx("Reactivate") : tx("Send for approval")}
        onConfirm={async (reason) => {
          try {
            if (confirm.action === 'erase') {
              await api('POST', '/admin/approvals', { type: 'deletion', entityType: 'user', entityId: confirm.user.id, reason });
              toast('Erasure requested. It happens once another admin approves it.', { tone: 'info' });
            } else if (confirm.action === 'suspend') {
              const r = await setUserStatus(confirm.user.id, 'suspended', reason);
              toast(r?.message || 'Suspension requested.', { tone: 'info' });
            } else {
              setUserStatus(confirm.user.id, 'active', reason);
              toast('User reactivated.', { tone: 'success' });
            }
          } catch (e) {
            toast(e.message, { tone: 'error' });
          }
        }}
      />
      <CsvModal open={!!csv} onClose={() => setCsv(null)} filename="autodealer-users.csv" csv={csv || ''} />
    </div>
  );
}
