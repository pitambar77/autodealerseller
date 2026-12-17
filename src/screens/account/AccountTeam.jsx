import { tx } from '@/i18n';
// Team (dealers and agents): the account owner adds managers, sales staff or field agents. Each signs in
// with their own mobile number and works in this account with the permissions chosen here. Their activity
// is listed below. Agents can also hand out "Handover tracking".
import { useEffect, useState } from 'react';
import { History, LogOut, Pause, Pencil, Play, Trash2, UserPlus, UsersRound } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { api } from '../../lib/api';
import { Alert, Avatar, Badge, Button, Checkbox, ConfirmDialog, DataTable, EmptyState, Field, Input, Modal, PageHeader, PhoneInput, Section, useToast } from '../../components/ui';
import { TEAM_PRESETS_BY_ROLE, teamPermissionsFor } from '../../config/permissions';
import { formatPhone, isValidPhone } from '../../lib/phone';
import { dateTime } from '../../utils/format';

const STATUS = { invited: ['amber', 'Not signed in yet'], active: ['green', 'Active'], suspended: ['red', 'Access paused'] };

/** Wording and options for the account type. */
function teamSetup(role) {
  const presets = TEAM_PRESETS_BY_ROLE[role] || TEAM_PRESETS_BY_ROLE.dealer;
  return {
    noun: role === 'agent' ? 'agency' : 'dealership',
    perms: teamPermissionsFor(role),
    presets,
    start: role === 'agent' ? presets.field : presets.sales,
    examples: role === 'agent' ? 'your office manager or field agents' : 'your manager or sales representatives',
  };
}

function MemberEditor({ member, onClose, onSaved, setup }) {
  const toast = useToast();
  const isNew = !member;
  const TEAM_PERMISSIONS = setup.perms;
  const TEAM_PRESETS = setup.presets;
  const [d, setD] = useState({ name: member?.name || '', phone: member?.phone || '', email: member?.email || '', title: member?.title || setup.start.label, permissions: member?.permissions || setup.start.permissions });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const toggle = (k) => setD((x) => ({ ...x, permissions: x.permissions.includes(k) ? x.permissions.filter((p) => p !== k) : [...x.permissions, k] }));
  const save = async () => {
    const e = {};
    if (d.name.trim().length < 2) e.name = 'Enter their name';
    if (isNew && !isValidPhone(d.phone)) e.phone = 'Enter a valid mobile number';
    if (!d.permissions.length) e.permissions = 'Choose at least one thing they can do';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const body = isNew ? { ...d, phone: formatPhone(d.phone) } : { name: d.name, email: d.email, title: d.title, permissions: d.permissions };
      const r = isNew ? await api('POST', '/team', body) : await api('PATCH', `/team/${member.id}`, body);
      onSaved(r);
      toast(isNew ? tx(
        "{name} added. We sent them a text: they sign in with their own number.",
        {
          name: d.name
        }
      ) : 'Changes saved. They apply straight away.');
      onClose();
    } catch (x) {
      setErr({ form: x.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      side
      onClose={onClose}
      title={isNew ? tx("Add a team member") : tx("Edit {name}", {
        name: member.name
      })}
      description={tx(
        "They get their own sign-in with their mobile number. Everything they do stays in your {noun} account and is shown in the activity list.",
        {
          noun: setup.noun
        }
      )}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button onClick={save} loading={busy}>
            {isNew ? tx("Add to team") : tx("Save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {err.form && <Alert tone="error">{tx(err.form)}</Alert>}
        <Field label={tx("Name")} htmlFor="tm-name" error={tx(err.name)} required>
          <Input id="tm-name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} error={tx(err.name)} />
        </Field>
        {isNew ? (
          <Field label={tx("Mobile number")} htmlFor="tm-phone" error={tx(err.phone)} required hint={tx(
            "Their own number (not already registered on AutoDealer). They sign in with it."
          )}>
            <PhoneInput id="tm-phone" value={d.phone} onChange={(v) => setD({ ...d, phone: v })} error={tx(err.phone)} />
          </Field>
        ) : (
          <p className="text-sm">
            <span className="text-mist-500">{tx("Sign-in number:")}</span> <span className="font-mono">{tx(member.phone)}</span>
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("Email")} htmlFor="tm-email" optional>
            <Input id="tm-email" type="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} />
          </Field>
          <Field label={tx("Job title")} htmlFor="tm-title" optional>
            <Input id="tm-title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder={setup.noun === 'agency' ? tx("e.g. Field agent") : tx("e.g. Sales manager")} />
          </Field>
        </div>
        <div>
          <p className="label">{tx("Start from")}</p>
          <div className="flex flex-wrap gap-2">
            {Object.values(TEAM_PRESETS).map((p) => (
              <button key={p.label} type="button" className="chip" onClick={() => setD({ ...d, title: d.title && !Object.values(TEAM_PRESETS).some((x) => x.label === d.title) ? d.title : p.label, permissions: p.permissions })}>
                {tx(p.label)}
              </button>
            ))}
          </div>
        </div>
        <fieldset>
          <legend className="label">{tx("What they can do")}</legend>
          <div className="space-y-2">
            {TEAM_PERMISSIONS.map((p) => (
              <Checkbox key={p.key} checked={d.permissions.includes(p.key)} onChange={() => toggle(p.key)} label={tx(p.label)} description={tx(p.hint)} />
            ))}
          </div>
          {err.permissions && <p className="field-error">{tx(err.permissions)}</p>}
          <p className="mt-3 text-[12.5px] text-mist-500">{tx(
            "Only you can manage the team, change the business profile or close the account."
          )}</p>
        </fieldset>
      </div>
    </Modal>
  );
}

export default function AccountTeam() {
  const { me, role } = useStore();
  const setup = teamSetup(role);
  const TEAM_PERMISSIONS = setup.perms;
  const toast = useToast();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null); // member or 'new'
  const [removing, setRemoving] = useState(null);
  const load = () =>
    api('GET', '/team')
      .then(setData)
      .catch((e) => toast(e.message, { tone: 'error' }));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (p, msg) => {
    try {
      setData(await p);
      if (msg) toast(msg, { tone: 'info' });
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={tx(me.business) || tx(me.agency) || tx(me.name)}
        title={tx("Team")}
        description={tx(
          "Let {examples} work in this {noun} account with their own sign-in. You choose what each person can do, and can change or remove access at any time. They only see the parts you allow.",
          {
            examples: setup.examples,
            noun: setup.noun
          }
        )}
        actions={
          <Button icon={UserPlus} onClick={() => setEditing('new')}>{tx("Add team member")}</Button>
        }
      />
      <Section bodyClass="p-0">
        {!data ? (
          <p className="p-5 text-sm text-mist-500">{tx("Loading…")}</p>
        ) : !data.members.length ? (
          <EmptyState icon={UsersRound} title={tx("No team members yet")} message={tx("Add {examples}. Each signs in with their own mobile number.", {
            examples: setup.examples
          })} action={<Button icon={UserPlus} onClick={() => setEditing('new')}>{tx("Add team member")}</Button>} />
        ) : (
          <ul className="divide-y divide-mist-100">
            {data.members.map((m) => (
              <li key={m.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Avatar name={m.name} size={40} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                      {tx(m.name)} {m.title && <span className="text-[13px] font-normal text-mist-500">· {tx(m.title)}</span>}
                      <Badge tone={STATUS[m.status]?.[0]}>{tx(STATUS[m.status]?.[1]) || tx(m.status)}</Badge>
                    </p>
                    <p className="text-[13px] text-mist-600">
                      {tx(m.phone)}
                      {m.email ? ` · ${m.email}` : ''} · {m.lastActiveAt ? tx("last active {dateTime}", {
                      dateTime: dateTime(m.lastActiveAt)
                    }) : tx("added {dateTime}", {
                      dateTime: dateTime(m.invitedAt)
                    })}
                      {m.active ? tx(" · signed in on {active} device{v1}", {
                        active: m.active,
                        v1: m.active === 1 ? '' : 's'
                      }) : ''}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {TEAM_PERMISSIONS.filter((p) => m.permissions.includes(p.key)).map((p) => (
                        <Badge key={p.key}>{tx(p.label)}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1">
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(m)}>{tx("Edit")}</Button>
                  {m.active > 0 && (
                    <Button size="sm" variant="ghost" icon={LogOut} onClick={() => act(api('POST', `/team/${m.id}/sessions/end`), `${m.name} was signed out.`)}>{tx("Sign out")}</Button>
                  )}
                  {m.status === 'suspended' ? (
                    <Button size="sm" variant="ghost" icon={Play} onClick={() => act(api('POST', `/team/${m.id}/status`, { status: 'active' }), `${m.name} can sign in again.`)}>{tx("Restore")}</Button>
                  ) : (
                    <Button size="sm" variant="ghost" icon={Pause} onClick={() => act(api('POST', `/team/${m.id}/status`, { status: 'suspended' }), `${m.name}'s access is paused.`)}>{tx("Pause")}</Button>
                  )}
                  <Button size="sm" variant="ghost" icon={Trash2} className="text-bad-600" onClick={() => setRemoving(m)}>{tx("Remove")}</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title={
          <span className="flex items-center gap-2">
            <History className="h-4 w-4" />{tx(" Team activity")}</span>
        }
        description={tx("What you and your team did in this account.")}
        bodyClass="p-0"
      >
        <DataTable
          rowKey="id"
          rows={data?.activity || []}
          pageSize={12}
          empty={tx("Nothing yet.")}
          columns={[
            { key: 'at', header: tx("When"), render: (e) => <span className="whitespace-nowrap">{tx(dateTime(e.at))}</span> },
            { key: 'actor', header: tx("Who"), render: (e) => <b>{tx(e.actor.replace(/ \(for .*\)$/, ''))}</b> },
            { key: 'action', header: tx("What"), render: (e) => <span>{tx(e.action)}{e.entityId ? <span className="text-mist-500"> · {tx(e.entityId)}</span> : ''}{e.note ? <span className="block text-[12.5px] text-mist-500">{tx(e.note)}</span> : null}</span> },
          ]}
        />
      </Section>

      {editing && <MemberEditor setup={setup} member={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={setData} />}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        tone="danger"
        title={tx("Remove {name} from the team?", {
          name: removing?.name
        })}
        message={tx(
          "They are signed out and can't sign in to your account any more. Listings and messages they worked on stay with the {noun}.",
          {
            noun: setup.noun
          }
        )}
        confirmLabel={tx("Remove")}
        onConfirm={() => act(api('DELETE', `/team/${removing.id}`), `${removing.name} was removed.`)}
      />
    </div>
  );
}
