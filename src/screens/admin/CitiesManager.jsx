import { tx } from '@/i18n';
// Admin → Configuration → Cities: the cities and towns shown in every city picker (registration,
// listing a vehicle, account, search filters). Add one and people there can sign up and list at once.
import { useEffect, useMemo, useState } from 'react';
import { MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Badge, Button, Checkbox, ConfirmDialog, Field, Input, Modal, Section, Toggle, useToast } from '../../components/ui';
import { api } from '../../lib/api';

function CityEditor({ city, onClose, onSaved }) {
  const toast = useToast();
  const [d, setD] = useState({ name: city.name, region: city.region || '', zanzibar: !!city.zanzibar });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (d.name.trim().length < 2) return setErr('Enter the city or town name');
    setSaving(true);
    try {
      const r = await api('PATCH', `/admin/cities/${encodeURIComponent(city.name)}`, { name: d.name.trim(), region: d.region.trim(), zanzibar: d.zanzibar });
      onSaved(r);
      toast(d.name.trim() !== city.name ? tx("Renamed to {v0}. Its listings and accounts moved too.", {
        v0: d.name.trim()
      }) : tx("{name} updated.", {
        name: city.name
      }));
      onClose();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={tx("Edit {name}", {
        name: city.name
      })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
          <Button onClick={save} loading={saving}>{tx("Save")}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={tx("City or town")} htmlFor="ce-name" error={tx(err)} hint={city.listings + city.accounts ? tx(
          "Renaming moves its {listings} listing(s) and {accounts} account(s) to the new name.",
          {
            listings: city.listings,
            accounts: city.accounts
          }
        ) : undefined}>
          <Input id="ce-name" value={d.name} onChange={(e) => (setD({ ...d, name: e.target.value }), setErr(''))} error={tx(err)} />
        </Field>
        <Field label={tx("Region")} htmlFor="ce-region" optional hint={tx("Shown next to addresses, e.g. Moshi is in Kilimanjaro region.")}>
          <Input id="ce-region" value={d.region} onChange={(e) => setD({ ...d, region: e.target.value })} />
        </Field>
        <Checkbox label={tx("In Zanzibar (registration numbers start with Z)")} checked={d.zanzibar} onChange={(e) => setD({ ...d, zanzibar: e.target.checked })} />
      </div>
    </Modal>
  );
}

export function CitiesManager() {
  const { setConfig } = useStore();
  const toast = useToast();
  const [cities, setCities] = useState(null);
  const [add, setAdd] = useState({ name: '', region: '', zanzibar: false });
  const [addErr, setAddErr] = useState('');
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const apply = (r) => {
    setCities(r.cities);
    setConfig(r.config); // every city picker on the site updates at once
  };
  useEffect(() => {
    api('GET', '/admin/cities').then(apply).catch((e) => toast(e.message, { tone: 'error' }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addCity = async (e) => {
    e.preventDefault();
    if (add.name.trim().length < 2) return setAddErr('Enter the city or town name');
    setAdding(true);
    try {
      apply(await api('POST', '/admin/cities', { name: add.name.trim(), region: add.region.trim(), zanzibar: add.zanzibar }));
      toast(tx(
        "{v0} added. People can now pick it when they register or list a vehicle.",
        {
          v0: add.name.trim()
        }
      ));
      setAdd({ name: '', region: '', zanzibar: false });
    } catch (err) {
      setAddErr(err.message);
    } finally {
      setAdding(false);
    }
  };

  const toggle = async (c) => {
    try {
      apply(await api('PATCH', `/admin/cities/${encodeURIComponent(c.name)}`, { enabled: !c.enabled }));
      toast(c.enabled ? tx("{name} is hidden from forms. Its listings and accounts keep it.", {
        name: c.name
      }) : tx("{name} is shown in forms again.", {
        name: c.name
      }), { tone: 'info' });
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };

  const shown = useMemo(() => (cities || []).filter((c) => !q || `${c.name} ${c.region}`.toLowerCase().includes(q.toLowerCase())), [cities, q]);
  const onCount = (cities || []).filter((c) => c.enabled).length;

  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <MapPin className="h-4 w-4" />{tx(" Cities and towns")}</span>
      }
      description={tx(
        "The places people can choose when they register, list a vehicle or search. Add a city and it appears in every form straight away."
      )}
      bodyClass="p-0"
    >
      <form onSubmit={addCity} className="grid gap-3 border-b border-mist-100 bg-mist-50/60 px-5 py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label={tx("New city or town")} htmlFor="ct-name" error={tx(addErr)}>
          <Input id="ct-name" value={add.name} onChange={(e) => (setAdd({ ...add, name: e.target.value }), setAddErr(''))} placeholder={tx("e.g. Shinyanga")} error={tx(addErr)} />
        </Field>
        <Field label={tx("Region")} htmlFor="ct-region" optional>
          <Input id="ct-region" value={add.region} onChange={(e) => setAdd({ ...add, region: e.target.value })} placeholder={tx("Same as the city if empty")} />
        </Field>
        <Button type="submit" icon={Plus} loading={adding} className="sm:mb-[1px]">{tx("Add city")}</Button>
        <div className="sm:col-span-3">
          <Checkbox label={tx("In Zanzibar")} checked={add.zanzibar} onChange={(e) => setAdd({ ...add, zanzibar: e.target.checked })} />
        </div>
      </form>

      {!cities ? (
        <p className="p-5 text-sm text-mist-500">{tx("Loading…")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
            <p className="text-[13px] text-mist-600">
              <b className="text-ink-900">{tx(onCount)}</b>{tx(" shown in forms · ")}{cities.length - onCount}{tx(" switched off")}</p>
            {cities.length > 8 && (
              <Input aria-label={tx("Find a city")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Find a city")} prefix={<Search className="h-4 w-4" />} className="h-9 w-48 text-[13px]" />
            )}
          </div>
          <ul className="mt-2 grid md:grid-cols-2 md:gap-x-6 md:px-0">
            {shown.map((c) => (
              <li key={c.name} className="flex items-center gap-3 border-t border-mist-100 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                    {tx(c.name)}
                    {c.zanzibar && <Badge tone="info">{tx("Zanzibar")}</Badge>}
                    {!c.enabled && <Badge>{tx("Hidden")}</Badge>}
                  </p>
                  <p className="text-[12.5px] text-mist-500 num">
                    {c.region && c.region !== c.name ? tx("{region} region · ", {
                      region: c.region
                    }) : ''}
                    {tx(c.listings === 1 ? "1 listing" : "{n} listings", { n: c.listings })} · {tx(c.accounts === 1 ? "1 account" : "{n} accounts", { n: c.accounts })}
                  </p>
                </div>
                <Toggle id={`ct-on-${c.name}`} label={<span className="sr-only">{c.enabled ? tx("Hide {name}", {
                  name: c.name
                }) : tx("Show {name}", {
                  name: c.name
                })}</span>} checked={c.enabled} onChange={() => toggle(c)} />
                <button type="button" className="btn-icon" aria-label={tx("Edit {name}", {
                  name: c.name
                })} title={tx("Edit")} onClick={() => setEditing(c)}>
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" className="btn-icon text-bad-600" aria-label={tx("Remove {name}", {
                  name: c.name
                })} title={tx("Remove")} onClick={() => setRemoving(c)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
            {!shown.length && <li className="px-5 py-4 text-sm text-mist-500">{tx("No city matches “")}{tx(q)}”.</li>}
          </ul>
        </>
      )}

      {editing && <CityEditor city={editing} onClose={() => setEditing(null)} onSaved={apply} />}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={tx("Remove {name}?", {
          name: removing?.name
        })}
        message={removing && removing.listings + removing.accounts ? tx(
          "{name} has listings or accounts, so it can't be removed. Switch it off instead to hide it from forms.",
          {
            name: removing.name
          }
        ) : tx("It disappears from every city picker. You can add it again later.")}
        confirmLabel={tx("Remove")}
        tone="danger"
        onConfirm={async () => {
          try {
            apply(await api('DELETE', `/admin/cities/${encodeURIComponent(removing.name)}`));
            toast(tx("{name} removed.", {
              name: removing.name
            }));
          } catch (e) {
            toast(e.message, { tone: 'error', title: tx("Couldn't remove") });
          }
        }}
      />
    </Section>
  );
}
