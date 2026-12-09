import { tx } from '@/i18n';
import { useState } from 'react';
import { Clock, Eye, FileText, FileVideo, RefreshCw, Upload } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Alert, Badge, Button, FileUpload, Modal, StatusBadge, useToast } from '../ui';
import { dateTime } from '../../utils/format';

const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** A rendered stand-in for documents that were seeded without a real file. */
export function DocPreview({ doc, user }) {
  if (doc.preview) return <img src={doc.preview} alt={tx(doc.label)} className="max-h-[60vh] w-full rounded-lg object-contain" />;
  if (doc.fileKind === 'pdf')
    return (
      <div className="space-y-2">
        <iframe src={doc.fileUrl} title={tx(doc.label)} className="h-[60vh] w-full rounded-lg border border-mist-200 bg-white" />
        <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-accent-700 hover:underline">{tx("Open the PDF in a new tab")}</a>
      </div>
    );
  if (doc.fileKind === 'video') return <video src={doc.fileUrl} controls className="aspect-video w-full rounded-lg bg-ink-950" />;
  if (doc.type === 'verification_video')
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-lg bg-ink-950 text-ink-300">
        <FileVideo className="h-10 w-10" />
        <p className="mt-2 text-sm">{tx(doc.fileName)}</p>
        <p className="text-xs text-ink-400">{tx("No video file was uploaded")}</p>
      </div>
    );
  return (
    <div className="keep-light mx-auto aspect-[1/1.3] w-full max-w-sm rounded-lg border border-[#E1E6EE] bg-[#FBFAF6] p-6 font-serif text-[#0F1B2E] shadow-[0_2px_8px_rgba(0,0,0,.15)]">
      <div className="border-b-2 border-[#0F1B2E] pb-2 text-center">
        <p className="text-[10px] uppercase tracking-[0.2em] text-[#525E72]">{tx("Sample document")}</p>
        <p className="mt-1 text-base font-bold">{tx(doc.label)}</p>
      </div>
      <dl className="mt-5 space-y-3 text-[12.5px]">
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[#6E7B90]">{tx("Name")}</dt>
          <dd className="font-semibold">{tx(user?.business) || tx(user?.name)}</dd>
        </div>
        {doc.maskedNumber && (
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#6E7B90]">{tx("Number")}</dt>
            <dd className="font-mono">{tx(doc.maskedNumber)}</dd>
          </div>
        )}
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[#6E7B90]">{tx("Address")}</dt>
          <dd>{tx(user?.city)}{tx(", Tanzania")}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-[#6E7B90]">{tx("File")}</dt>
          <dd className="font-mono text-[11px]">{tx(doc.fileName)}</dd>
        </div>
      </dl>
      <div className="mt-8 flex justify-end">
        <span className="rotate-[-8deg] rounded border-2 border-accent-700/60 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-700/70">{tx("Placeholder")}</span>
      </div>
    </div>
  );
}

/**
 * Upload / status card for one document type.
 * Uploading sets status to "pending"; admins move it to verified / rejected / flagged.
 */
export function DocumentCard({ type, label, description, required = true, policyBadge, accept, kind, maxMB, extra }) {
  const { state, me, uploadDocument } = useStore();
  const toast = useToast();
  const doc = state.documents.find((d) => d.userId === me.id && d.type === type);
  const [file, setFile] = useState(null);
  const [replacing, setReplacing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [err, setErr] = useState('');

  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!file) {
      setErr('Choose a file to upload.');
      return;
    }
    setBusy(true);
    try {
      await uploadDocument({ userId: me.id, type, label, fileName: file.fileName, size: file.size, preview: file.preview, data: file.data, maskedNumber: extra?.maskedNumber || null });
    } catch (e) {
      setErr(e.message);
      return;
    } finally {
      setBusy(false);
    }
    setFile(null);
    setReplacing(false);
    setErr('');
    toast(tx(
      "{label} uploaded. Our team will review it — your listings can go live meanwhile.",
      {
        label
      }
    ));
  };

  const showUploader = !doc || replacing || doc.status === 'rejected';
  const Icon = kind === 'video' ? FileVideo : FileText;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-mist-100 px-5 py-4">
        <div className="flex min-w-0 gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mist-100 text-ink-800">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-bold text-ink-900">
              {tx(label)}
              {tx(policyBadge) || (required ? <Badge tone="dark">{tx("Required")}</Badge> : <Badge>{tx("Optional")}</Badge>)}
            </p>
            {description && <p className="mt-0.5 text-[13px] text-mist-600">{tx(description)}</p>}
          </div>
        </div>
        <StatusBadge status={doc ? doc.status : 'not_submitted'} />
      </div>
      <div className="space-y-4 p-5">
        {doc && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-mist-50 p-3">
            {doc.preview ? <img src={doc.preview} alt="" className="h-12 w-12 rounded object-cover" /> : <Icon className="h-8 w-8 text-mist-400" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{tx(doc.fileName)}</p>
              <p className="text-xs text-mist-500">
                {doc.size ? `${fmtSize(doc.size)} · ` : ''}{tx("uploaded ")}{tx(dateTime(doc.uploadedAt))}
              </p>
            </div>
            <Button size="sm" variant="ghost" icon={Eye} onClick={() => setPreview(true)}>{tx("Preview")}</Button>
            {!replacing && doc.status !== 'rejected' && (
              <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => setReplacing(true)}>{tx("Replace")}</Button>
            )}
          </div>
        )}
        {doc?.status === 'pending' && (
          <Alert tone="info" icon={Clock} title={tx("In review")}>{tx(
            "Usually reviewed within 2 working days. Your listings stay live while we check."
          )}</Alert>
        )}
        {doc?.status === 'verified' && <Alert tone="success" title={tx("Verified")}>{tx("Your listings show the \"Documents verified\" badge.")}</Alert>}
        {doc?.status === 'rejected' && (
          <Alert tone="error" title={tx("Rejected — please upload again")}>
            {tx(doc.reviewNote) || tx("The document could not be accepted.")}
          </Alert>
        )}
        {doc?.status === 'flagged' && (
          <Alert tone="warn" title={tx("Under further review")}>
            {tx(doc.reviewNote) || tx("Our team needs more time on this document.")}{tx(" We may contact you.")}</Alert>
        )}
        {showUploader && (
          <div className="space-y-3">
            <FileUpload value={file} onChange={(f) => { setFile(f); setErr(''); }} accept={accept} kind={kind} maxMB={maxMB} label={doc ? tx("Upload a new file") : tx("Upload {v0}", {
              v0: label.toLowerCase()
            })} error={tx(err)} id={`up-${type}`} />
            <div className="flex justify-end gap-2">
              {replacing && (
                <Button variant="ghost" onClick={() => { setReplacing(false); setFile(null); }}>{tx("Cancel")}</Button>
              )}
              <Button icon={Upload} onClick={submit} loading={busy}>{tx("Submit for review")}</Button>
            </div>
          </div>
        )}
      </div>
      <Modal open={preview} onClose={() => setPreview(false)} title={tx(label)} size="lg">
        {doc && <DocPreview doc={doc} user={me} />}
      </Modal>
    </div>
  );
}
