import { tx } from '@/i18n';
// Account page for admin staff (password, 2-step verification, devices, my permissions) and for
// dealer and agent team members (who they work for, what they can do, devices).
import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { api } from '../../lib/api';
import { Badge, Button, DL, Field, Input, PageHeader, Section, useToast } from '../../components/ui';
import { SessionsList } from '../../components/account/SessionsList';
import { PERMISSIONS, allows, teamPermissionsFor } from '../../config/permissions';
import { date } from '../../utils/format';

function PasswordForm() {
  const toast = useToast();
  const [d, setD] = useState({ current: '', password: '', confirm: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    if (d.password !== d.confirm) return setErr({ confirm: tx("The new passwords don't match") });
    setBusy(true);
    try {
      await api('POST', '/me/password', { current: d.current, password: d.password });
      setD({ current: '', password: '', confirm: '' });
      setErr({});
      toast('Password changed. Your other devices were signed out.');
    } catch (x) {
      setErr(x.details?.fields?.current ? { current: x.message } : { password: x.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label={tx("Current password")} htmlFor="pw-current" error={tx(err.current)}>
        <Input id="pw-current" type="password" autoComplete="current-password" value={d.current} onChange={(e) => setD({ ...d, current: e.target.value })} error={tx(err.current)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("New password")} htmlFor="pw-new" error={tx(err.password)} hint={tx(
          "At least 12 characters with capital and lowercase letters, a number and a symbol. Not your name or email."
        )}>
          <Input id="pw-new" type="password" autoComplete="new-password" value={d.password} onChange={(e) => setD({ ...d, password: e.target.value })} error={tx(err.password)} />
        </Field>
        <Field label={tx("Repeat new password")} htmlFor="pw-confirm" error={tx(err.confirm)}>
          <Input id="pw-confirm" type="password" autoComplete="new-password" value={d.confirm} onChange={(e) => setD({ ...d, confirm: e.target.value })} error={tx(err.confirm)} />
        </Field>
      </div>
      <Button type="submit" icon={KeyRound} loading={busy} disabled={!d.current || !d.password}>{tx("Change password")}</Button>
    </form>
  );
}

export function StaffAccount() {
  const { me, state, perms } = useStore();
  const full = perms.includes('*');
  const mine = PERMISSIONS.filter((p) => allows(perms, p.key));
  return (
    <div>
      <PageHeader title={tx("My admin account")} description={tx("Your sign-in, 2-step verification, devices and what your role can do.")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title={tx("Password")}>
            <PasswordForm />
          </Section>
          <Section title={tx("Signed-in devices")} description={tx("Admin sessions end after {v0} minutes without activity.", {
            v0: state.session?.idleMinutes || 30
          })}>
            <SessionsList />
          </Section>
        </div>
        <div className="space-y-6">
          <Section title={tx("Account")}>
            <DL
              items={[
                ['Name', me.name],
                ['Work email', me.email],
                ['Role', <b key="r">{tx(state.session?.roleName)}</b>],
                ['2-step verification', me.twoFactor ? <Badge key="t" tone="green">{tx("On")}</Badge> : <Badge key="t" tone="amber">{tx("Set up at next sign-in")}</Badge>],
                ['Last sign-in', me.lastLoginAt ? `${date(me.lastLoginAt)}${me.lastLoginIp ? ` · ${me.lastLoginIp}` : ''}` : '—'],
              ]}
            />
            <p className="mt-3 text-[12.5px] text-mist-500">{tx(
              "Lost the phone with your authenticator? Ask the Managing Director to reset your 2-step verification."
            )}</p>
          </Section>
          <Section title={tx("What my role can do")}>
            {full ? (
              <p className="flex items-start gap-2 text-sm">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok-600" />{tx(
                " Everything: you have full Super Admin access, including staff and permissions."
              )}</p>
            ) : (
              <ul className="space-y-1.5 text-[13.5px]">
                {mine.map((p) => (
                  <li key={p.key} className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok-600" /> {tx(p.label)}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}

export function MemberAccount() {
  const { me, member, role } = useStore();
  const noun = role === 'agent' ? 'agency' : 'dealership';
  const org = me.business || me.agency || me.name;
  return (
    <div>
      <PageHeader title={tx("My account")} description={tx("You work in the {org} {noun} account.", {
        org,
        noun
      })} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Section title={tx("Signed-in devices")}>
            <SessionsList />
          </Section>
        </div>
        <div className="space-y-6">
          <Section title={tx("Me")}>
            <DL items={[['Name', member.name], ['Role', member.title || 'Team member'], ['Sign-in number', member.phone], [noun === 'agency' ? 'Agency' : 'Dealership', org], ['Owner', me.name]]} />
            <p className="mt-3 text-[12.5px] text-mist-500">{tx("The ")}{tx(noun)}{tx(" owner manages your access. Listings and messages belong to the ")}{tx(noun)}.</p>
          </Section>
          <Section title={tx("What I can do")}>
            <ul className="space-y-1.5 text-[13.5px]">
              {teamPermissionsFor(role).map((p) => (
                <li key={p.key} className={allows(member.permissions, p.key) ? 'flex items-start gap-2' : 'flex items-start gap-2 text-mist-400 line-through'}>
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> {tx(p.label)}
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}
