import { tx } from '@/i18n';
import { useState } from 'react';
import { Link } from '@/lib/router';
import { BadgeCheck, Eye, Flag, XCircle } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Avatar, Badge, Button, ConfirmDialog, DataTable, DL, EmptyState, Modal, PageHeader, SearchInput, StatusBadge, Tabs, useToast } from '../../components/ui';
import { DocPreview } from '../../components/documents/DocumentCard';
import { ROLE_META } from '../../config/site';
import { ago, dateTime } from '../../utils/format';

const ACTIONS = {
  verified: { label: 'Verify document', tone: 'primary', title: 'Verify this document?', msg: 'The user gets the "Documents verified" badge on their live listings once all required documents are verified.', reason: false },
  rejected: { label: 'Reject document', tone: 'danger', title: 'Reject this document?', msg: 'The user is asked to upload it again. Their live listings stay live but lose the verified badge.', reason: true },
  flagged: { label: 'Flag for investigation', tone: 'danger', title: 'Flag this document?', msg: 'Escalates to the trust & safety team. Consider suspending linked listings if fraud is suspected.', reason: true },
};

export default function AdminDocuments() {
  const { state, user, reviewDocument } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState('pending');
  const [q, setQ] = useState('');
  const [view, setView] = useState(null);
  const [act, setAct] = useState(null);

  const count = (s) => state.documents.filter((d) => d.status === s).length;
  const rows = state.documents
    .filter((d) => d.status === tab)
    .filter((d) => {
      const u = user(d.userId);
      const t = q.trim().toLowerCase();
      return !t || `${u?.name} ${u?.business || ''} ${d.label} ${d.fileName}`.toLowerCase().includes(t);
    })
    .sort((a, b) => new Date(a.uploadedAt) - new Date(b.uploadedAt));
  const doc = view ? state.documents.find((d) => d.id === view) : null;
  const du = doc ? user(doc.userId) : null;

  const actionButtons = (d, size = 'sm') => (
    <div className="flex flex-wrap justify-end gap-1">
      {d.status !== 'verified' && (
        <Button size={size} variant="secondary" icon={BadgeCheck} className="text-ok-700" onClick={() => setAct({ id: d.id, status: 'verified' })}>{tx("Verify")}</Button>
      )}
      {d.status !== 'rejected' && (
        <Button size={size} variant="ghost" icon={XCircle} className="text-bad-600" onClick={() => setAct({ id: d.id, status: 'rejected' })}>{tx("Reject")}</Button>
      )}
      {d.status !== 'flagged' && (
        <Button size={size} variant="ghost" icon={Flag} className="text-warn-700" onClick={() => setAct({ id: d.id, status: 'flagged' })}>{tx("Flag")}</Button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader title={tx("Document verification queue")} description={tx(
        "Listings publish before review. Verifying documents adds the trust badge; it never blocks publication."
      )} />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'pending', label: tx("Pending"), count: count('pending') },
          { value: 'verified', label: tx("Verified"), count: count('verified') },
          { value: 'rejected', label: tx("Rejected"), count: count('rejected') },
          { value: 'flagged', label: tx("Flagged"), count: count('flagged') },
        ]}
      />
      <div className="card">
        <div className="border-b border-mist-100 p-4">
          <SearchInput value={q} onChange={setQ} placeholder={tx("Search user, business or file")} className="md:w-80" />
        </div>
        <DataTable
          rows={rows}
          empty={<EmptyState icon={BadgeCheck} title={tab === 'pending' ? tx("Queue is clear") : tx("No {tab} documents", {
            tab
          })} message={tab === 'pending' ? tx("Nice work — every uploaded document has been reviewed.") : undefined} />}
          columns={[
            {
              key: 'user',
              header: tx("Submitted by"),
              render: (d) => {
                const u = user(d.userId);
                return (
                  <div className="flex min-w-[200px] items-center gap-3">
                    <Avatar name={u?.business || u?.agency || u?.name} size={32} tone="mist" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{tx(u?.business) || tx(u?.agency) || tx(u?.name)}</p>
                      <p className="text-[12px] text-mist-500">{tx(ROLE_META[u?.role]?.label)}</p>
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'doc',
              header: tx("Document"),
              render: (d) => (
                <div className="min-w-[180px]">
                  <p className="font-medium">{tx(d.label)}</p>
                  <p className="truncate font-mono text-[11.5px] text-mist-500">{tx(d.fileName)}</p>
                </div>
              ),
            },
            { key: 'at', header: tx("Uploaded"), sort: (d) => d.uploadedAt, render: (d) => <span title={tx(dateTime(d.uploadedAt))}>{tx(ago(d.uploadedAt))}</span> },
            { key: 'status', header: tx("Status"), render: (d) => <StatusBadge status={d.status} /> },
            {
              key: 'a',
              header: '',
              align: 'right',
              render: (d) => (
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="secondary" icon={Eye} onClick={() => setView(d.id)}>{tx("Review")}</Button>
                </div>
              ),
            },
          ]}
        />
      </div>

      <Modal open={!!doc} onClose={() => setView(null)} size="xl" title={tx(doc?.label) || ''} description={du ? `${du.business || du.agency || du.name} · ${ROLE_META[du.role].label}` : ''} footer={doc && actionButtons(doc, 'md')}>
        {doc && (
          <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
            <DocPreview doc={doc} user={du} />
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={doc.status} />
                <Badge>{tx(doc.type.replace(/_/g, ' '))}</Badge>
              </div>
              <DL
                cols={2}
                items={[
                  ['Name on account', du?.name],
                  ['Business', du?.business || du?.agency || '—'],
                  ['Phone', <span key="p" className="font-mono">{tx(du?.phone)}</span>],
                  ['City', du?.city],
                  ['ID number', doc.maskedNumber ? <span key="m" className="font-mono">{tx(doc.maskedNumber)}</span> : '—'],
                  ['Uploaded', dateTime(doc.uploadedAt)],
                ]}
              />
              <div className="rounded-lg bg-mist-50 p-3 text-[13px] text-mist-700">
                <p className="font-semibold text-ink-900">{tx("Checklist")}</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>{tx("Name matches the account")}{du?.business ? tx(" and \"{business}\"", {
                    business: du.business
                  }) : ''}</li>
                  <li>{tx("Document is legible and not expired")}</li>
                  <li>{tx("No signs of editing; all corners visible")}</li>
                </ul>
              </div>
              {doc.reviewNote && (
                <p className="text-[13px]">
                  <span className="font-semibold">{tx("Previous note:")}</span> {tx(doc.reviewNote)}
                </p>
              )}
              <div>
                <p className="mb-1.5 text-[13px] font-semibold">{tx("Live listings by this user")}</p>
                <ul className="space-y-1 text-[13px]">
                  {state.vehicles.filter((v) => v.sellerId === doc.userId && v.status === 'live').map((v) => (
                    <li key={v.id}>
                      <Link to={`/admin/listings/${v.id}`} className="text-accent-700 hover:underline">
                        {tx(v.year)} {tx(v.make)} {tx(v.model)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-[12px] text-mist-500">{tx(
                "Reviewing confirms the document looks authentic. It is not a government verification."
              )}</p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!act}
        onClose={() => setAct(null)}
        tone={act ? ACTIONS[act.status].tone : 'primary'}
        withReason={act ? ACTIONS[act.status].reason : false}
        reasonLabel={act?.status === 'rejected' ? 'Reason shown to the user' : 'Internal note'}
        title={act ? tx(ACTIONS[act.status].title) : ''}
        message={act ? tx(ACTIONS[act.status].msg) : ''}
        confirmLabel={act ? tx(ACTIONS[act.status].label) : ''}
        onConfirm={(reason) => {
          reviewDocument(act.id, act.status, reason);
          setView(null);
          toast(act.status === 'verified' ? 'Document verified.' : act.status === 'rejected' ? 'Document rejected. The user has been asked to re-upload.' : 'Document flagged for investigation.', { tone: act.status === 'verified' ? 'success' : 'warn' });
        }}
      />
    </div>
  );
}
