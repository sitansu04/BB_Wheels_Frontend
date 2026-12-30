'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { api, type FreightControl } from '@/lib/api';
import { inr, useLanguage } from './i18n';
import { card, danger, ErrorText, field, findTrucks, Fold, Label, NoAccount, plain, primary, secondary, useAction } from './shared';

type Refresh = () => Promise<void>;

/** The secret key of a new machine. The server keeps only a fingerprint of it, so it cannot be shown again. */
function NewKey({ name, value, onClose }: { name: string; value: string; onClose: () => void }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      <p className="font-semibold">{t('Secret key for {name}', { name })}</p>
      <p className="break-all rounded-lg bg-white p-2 font-mono text-slate-900">{value}</p>
      <p>{t('Give this to whoever installs the machine. It is shown only once.')}</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(true), () => {})} className={secondary}><Copy aria-hidden="true" className="h-4 w-4" /> {t(copied ? 'Copied' : 'Copy')}</button>
        <button type="button" onClick={onClose} className={plain}>{t('I saved it')}</button>
      </div>
    </div>
  );
}
const Item = ({ title, text, onRemove, busy, label, children }: { title: string; text: string; onRemove: () => void; busy: boolean; label: string; children?: ReactNode }) => (
  <li className="space-y-2 py-3 text-sm">
    <div className="flex items-start justify-between gap-3">
      <div><p className="text-base font-semibold text-slate-900">{title}</p><p className="text-slate-600">{text}</p></div>
      <button type="button" disabled={busy} aria-label={label} onClick={onRemove} className={`${danger} w-11 shrink-0 px-0`}><Trash2 className="h-4 w-4" /></button>
    </div>
    {children}
  </li>
);
type Inputs = Record<string, string>;
/** A form of plain text and number boxes. It is emptied after saving. */
function AddForm({ fields, extra, button, onSave }: { fields: [key: string, label: string, props?: React.InputHTMLAttributes<HTMLInputElement>][]; extra?: ReactNode; button: string; onSave: (f: Inputs) => Promise<boolean> }) {
  const { t } = useLanguage();
  const empty = Object.fromEntries(fields.map(([k]) => [k, '']));
  const [f, setF] = useState<Inputs>(empty);
  const submit = async (e: FormEvent) => { e.preventDefault(); if (await onSave(f)) setF(empty); };
  return (
    <form onSubmit={submit} className="space-y-3 pt-1">
      {extra}
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([key, label, props]) => <Label key={key} text={label}><input className={field} required maxLength={100} autoComplete="off" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...props} /></Label>)}
      </div>
      <button type="submit" className={`${primary} text-sm`}>{t(button)}</button>
    </form>
  );
}
const amount = { type: 'number', inputMode: 'decimal', min: '0.01', step: '0.01' } as const;

const PAGE = 20;
/** The transporter's trucks. A fleet can have a thousand trucks, so only a part is drawn at a time. */
export function TruckSetup({ control, userId, refresh }: { control: FreightControl; userId: string; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [key, setKey] = useState<{ name: string; value: string } | null>(null);
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(PAGE);
  const found = findTrucks(control.trucks, search);
  return (
    <div className="max-w-2xl">
      <section className={card}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">{t('My trucks')}</h2>
          <p className="text-sm font-semibold tabular-nums text-slate-700">{t('Total: {count}', { count: control.trucks.length.toLocaleString('en-IN') })}</p>
        </div>
        <p className="mt-1 text-sm text-slate-600">{t('Only these trucks, with their own RFID tag and driver, can enter with a pass.')}</p>
        {!control.paid_to_bank.includes(userId) && <div className="mt-3 rounded-xl bg-amber-50 p-3"><NoAccount /></div>}
        {key && <div className="mt-3"><NewKey name={key.name} value={key.value} onClose={() => setKey(null)} /></div>}
        {control.trucks.length > PAGE && (
          <div className="mt-3 space-y-2">
            <Label text={t('Find a truck by number or driver')}><input className={field} type="search" autoComplete="off" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} /></Label>
            <p role="status" className="text-sm text-slate-600">{found.length ? t('Showing {shown} of {count}', { shown: Math.min(shown, found.length), count: found.length.toLocaleString('en-IN') }) : t('No truck found.')}</p>
          </div>
        )}
        <ul className="divide-y divide-slate-200">
          {found.slice(0, shown).map((k) => <Item key={k.id} title={k.number} busy={busy} label={t('Remove {name}', { name: k.number })} onRemove={() => run(() => api.removeTruck(k.id))}
            text={t('{driver} · carries {max} t · weighs {empty} t empty', { driver: k.driver_name, max: k.max_load_tonnes, empty: k.empty_tonnes })} />)}
        </ul>
        {found.length > shown && <button type="button" onClick={() => setShown(shown + PAGE)} className={`${plain} mb-3 w-full`}>{t('Show more trucks')}</button>}
        <ErrorText>{error}</ErrorText>
        <Fold title={t('Add a truck')}>
          <AddForm button="Add truck" fields={[['number', t('Truck number'), { maxLength: 20, placeholder: 'OD 05 AB 1234' }], ['rfid', t('RFID tag number'), { maxLength: 60 }], ['driver_name', t('Driver name')], ['driver_licence', t('Driving licence number'), { maxLength: 30 }],
            ['max_load_tonnes', t('Most it can carry (tonnes)'), amount], ['empty_tonnes', t('Weight when empty (tonnes)'), amount]]}
            onSave={(f) => run(async () => { const made = await api.addTruck(f); setKey({ name: `GPS ${made.number}`, value: made.key }); })} />
        </Fold>
      </section>
    </div>
  );
}

const MACHINES = { GATE: 'Gate reader (RFID and camera)', WEIGHBRIDGE: 'Weighbridge', LAB: 'Sample lab' } as const;
const SIDES = { PICKUP: 'At pickup', DROPOFF: 'At delivery' } as const;
/** The load owner's machines, loading contractors, gangs and workers. */
export function SiteSetup({ control, refresh }: { control: FreightControl; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [key, setKey] = useState<{ name: string; value: string } | null>(null);
  const [machine, setMachine] = useState({ kind: 'WEIGHBRIDGE' as keyof typeof MACHINES, side: 'PICKUP' as keyof typeof SIDES });
  const [kind, setKind] = useState('MACHINE');
  const side = machine.kind === 'GATE' ? 'PICKUP' : machine.side;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className={card}>
        <h2 className="text-xl font-bold text-slate-900">{t('Machines')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('Weights and entries come only from these machines. Nobody can type them.')}</p>
        {key && <div className="mt-3"><NewKey name={key.name} value={key.value} onClose={() => setKey(null)} /></div>}
        <ul className="divide-y divide-slate-200">
          {control.devices.map((d) => <Item key={d.id} title={d.name} text={`${t(MACHINES[d.kind])} · ${t(SIDES[d.side])}`} busy={busy} label={t('Remove {name}', { name: d.name })} onRemove={() => run(() => api.removeDevice(d.id))} />)}
        </ul>
        <ErrorText>{error}</ErrorText>
        <Fold title={t('Add a machine')}>
          <AddForm button="Add machine" fields={[['name', t('Machine name'), { maxLength: 60 }]]}
            extra={<div className="grid gap-3 sm:grid-cols-2">
              <Label text={t('Kind')}><select className={field} value={machine.kind} onChange={(e) => setMachine({ ...machine, kind: e.target.value as typeof machine.kind })}>{Object.entries(MACHINES).map(([k, label]) => <option key={k} value={k}>{t(label)}</option>)}</select></Label>
              <Label text={t('Place')}><select className={field} disabled={machine.kind === 'GATE'} value={side} onChange={(e) => setMachine({ ...machine, side: e.target.value as typeof machine.side })}>{Object.entries(SIDES).map(([k, label]) => <option key={k} value={k}>{t(label)}</option>)}</select></Label>
            </div>}
            onSave={(f) => run(async () => { const made = await api.addDevice({ ...f, kind: machine.kind, side }); setKey({ name: made.name, value: made.key }); })} />
        </Fold>
      </section>
      <section className={card}>
        <h2 className="text-xl font-bold text-slate-900">{t('Loading contractors and workers')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('A contractor is paid for the tonnes loaded. A gang\'s pay is shared equally by the workers present that day.')}</p>
        <ul className="divide-y divide-slate-200">
          {control.crews.map((c) => (
            <Item key={c.id} title={c.name} busy={busy} label={t('Remove {name}', { name: c.name })} onRemove={() => run(() => api.removeCrew(c.id))}
              text={`${t(c.kind === 'MACHINE' ? 'Contractor with a machine' : 'Gang of workers')} · ${t('code {code}', { code: c.code })} · ${t('{amount} per tonne', { amount: inr(c.rate_per_tonne) })}`}>
              {c.kind === 'MACHINE' ? (control.paid_to_bank.includes(c.id) ? null : <NoAccount />) : (
                <Fold title={t('Workers')} note={String(c.workers.length)}>
                  <ul className="divide-y divide-slate-100">
                    {c.workers.map((w) => <Item key={w.id} title={w.name} text={t('Card {card}', { card: w.card })} busy={busy} label={t('Remove {name}', { name: w.name })} onRemove={() => run(() => api.removeWorker(w.id))}>
                      {!control.paid_to_bank.includes(w.id) && <NoAccount />}</Item>)}
                  </ul>
                  <AddForm button="Add worker" fields={[['name', t('Worker name')], ['card', t('Attendance card number'), { maxLength: 60 }]]} onSave={(f) => run(() => api.addWorker(c.id, f))} />
                </Fold>
              )}
            </Item>
          ))}
        </ul>
        <Fold title={t('Add a contractor or gang')}>
          <AddForm button="Add" fields={[['name', t('Name')], ['code', t('Code used at the weighbridge'), { maxLength: 60 }], ['rate_per_tonne', t('Pay per tonne loaded (₹)'), amount]]}
            extra={<Label text={t('Kind')}><select className={field} value={kind} onChange={(e) => setKind(e.target.value)}><option value="MACHINE">{t('Contractor with a machine')}</option><option value="GANG">{t('Gang of workers')}</option></select></Label>}
            onSave={(f) => run(() => api.addCrew({ ...f, kind }))} />
        </Fold>
      </section>
    </div>
  );
}
