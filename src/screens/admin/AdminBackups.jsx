import { tx } from '@/i18n';
// Admin → Backups (IT / Technical Administrator, MD): automatic backup history, back up now, download.
// Restoring runs on the server (npm run restore) — see BACKUP_AND_RECOVERY.md in the API.
import { useEffect, useState } from 'react';
import { CheckCircle2, CloudUpload, DatabaseBackup, Download, Lock, TriangleAlert } from 'lucide-react';
import { API_URL, api, getToken } from '../../lib/api';
import { Alert, Badge, Button, DataTable, DL, PageHeader, Section, useToast } from '../../components/ui';
import { dateTime } from '../../utils/format';

const size = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function AdminBackups() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () =>
    api('GET', '/admin/backups')
      .then(setData)
      .catch((e) => toast(e.message, { tone: 'error' }));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async () => {
    setBusy(true);
    try {
      const r = await api('POST', '/admin/backups');
      toast(tx("Backup {file} written{v1}.", {
        file: r.backup.file,
        v1: r.backup.offsite?.ok ? tx(" and copied off-site") : ''
      }));
      load();
    } catch (e) {
      toast(e.message, { tone: 'error', title: tx("Backup failed") });
    } finally {
      setBusy(false);
    }
  };
  // Download with the sign-in token (a plain link wouldn't carry it).
  const download = async (b) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/backups/${b.id}/download`, { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Download failed.');
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: b.file });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };

  if (!data) return <p className="text-sm text-mist-500">{tx("Loading…")}</p>;
  const s = data.settings;
  const last = data.backups.find((b) => b.status !== 'failed');
  return (
    <div className="space-y-6">
      <PageHeader
        title={tx("Backups")}
        description={tx(
          "Copies of the whole database (and uploaded files stored on this server), made automatically. Each backup's checksum is recorded so a damaged or altered file is detected before restoring."
        )}
        actions={
          <Button icon={DatabaseBackup} onClick={run} loading={busy}>{tx("Back up now")}</Button>
        }
      />
      {!s.encrypted && (
        <Alert tone="warn" title={tx("Backups are not encrypted")}>{tx("Set ")}<span className="font-mono">{tx("BACKUP_ENCRYPTION_KEY")}</span>{tx(
          " in the API's settings so backups (which contain customer details and identity documents) are encrypted. Keep the key somewhere safe and separate from the backups."
        )}</Alert>
      )}
      {!s.offsite && (
        <Alert tone="warn" title={tx("No off-site copy")}>{tx("Set ")}<span className="font-mono">{tx("BACKUP_OFFSITE")}</span>{tx(
          " (Cloudinary, or a mounted cloud folder) so a copy survives if this server is lost."
        )}</Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Section title={tx("Backup history")} bodyClass="p-0">
          <DataTable
            rowKey="id"
            rows={data.backups}
            empty={tx("No backups yet. Click “Back up now”.")}
            columns={[
              { key: 'at', header: tx("When"), render: (b) => dateTime(b.at) },
              {
                key: 'status',
                header: tx("Result"),
                render: (b) =>
                  b.status === 'failed' ? (
                    <Badge tone="red" icon={TriangleAlert} title={tx(b.error)}>{tx("Failed")}</Badge>
                  ) : b.offsite?.ok ? (
                    <Badge tone="green" icon={CloudUpload}>{tx("Local + off-site")}</Badge>
                  ) : (
                    <Badge tone="amber" title={tx(b.offsite?.error)}>{tx("Local only")}</Badge>
                  ),
              },
              { key: 'size', header: tx("Size"), render: (b) => (b.size ? size(b.size) : '—') },
              { key: 'enc', header: '', render: (b) => (b.encrypted ? <Lock className="h-4 w-4 text-ok-600" aria-label={tx("Encrypted")} /> : null) },
              { key: 'by', header: tx("By"), render: (b) => b.by },
              { key: 'dl', header: '', align: 'right', render: (b) => (b.onDisk ? <Button size="sm" variant="ghost" icon={Download} onClick={() => download(b)}>{tx("Download")}</Button> : <span className="text-[12px] text-mist-400">{tx("removed")}</span>) },
            ]}
          />
        </Section>
        <div className="space-y-6">
          <Section title={tx("Settings")}>
            <DL
              cols={1}
              items={[
                ['Automatic backups', s.everyHours ? `Every ${s.everyHours} hours` : 'Off (use a scheduled npm run backup)'],
                ['Kept on the server', `Last ${s.keep}`],
                ['Encryption', s.encrypted ? 'AES-256-GCM' : 'Off'],
                ['Off-site copy', s.offsite || 'Not set up'],
                ['Last good backup', last ? dateTime(last.at) : '—'],
              ]}
            />
            <p className="mt-3 text-[12.5px] text-mist-500">{tx("These are set in the API's .env file (see BACKUP_AND_RECOVERY.md).")}</p>
          </Section>
          <Section title={tx("Restoring")}>
            <p className="flex items-start gap-2 text-[13.5px] text-mist-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok-600" />{tx(
              " Restoring replaces live data, so it's done on the server by the technical administrator, following the recovery procedure: "
            )}<span className="font-mono">{tx("npm run restore -- <file>")}</span>{tx(" first checks the file, then ")}<span className="font-mono">{"--yes"}</span>{tx(" restores it.")}</p>
          </Section>
        </div>
      </div>
    </div>
  );
}
