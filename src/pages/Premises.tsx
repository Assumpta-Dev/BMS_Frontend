import { useState } from 'react';
import { api } from '../api';
import { Badge, Empty, ErrorText, Field, fmt, Modal, PageHead, Spinner, useLoad } from '../ui';
import { IconPremises, IconEdit, IconDelete } from '../Icons';

interface Premise {
  id: string; name: string; kind: 'ROOM' | 'MEETING_ROOM';
  capacity: number; price_per_night: number;
  description: string | null; facilities: string | null;
  status: string; created_at: string;
}

type Tab = 'ROOM' | 'MEETING_ROOM';

export default function Premises() {
  const [tab, setTab] = useState<Tab>('ROOM');
  const { data, reload } = useLoad<Premise[]>('/premises');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Premise | null>(null);

  const rows = (data ?? []).filter((p) => p.kind === tab);

  async function del(p: Premise) {
    if (!confirm(`Delete "${p.name}"?`)) return;
    try { await api(`/premises/${p.id}`, { method: 'DELETE' }); reload(); }
    catch (e: any) { alert(e.message); }
  }

  async function setStatus(p: Premise, status: string) {
    await api(`/premises/${p.id}/status`, { method: 'PATCH', body: { status } });
    reload();
  }

  const label = tab === 'ROOM' ? 'Room' : 'Meeting Room';

  return (
    <>
      <PageHead title="Premises" hint="Manage rooms and meeting rooms. Bookings will prevent double-booking." />

      <div className="mb-5 flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5 w-fit">
        {(['ROOM', 'MEETING_ROOM'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${tab === t ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
            <IconPremises size={14} className="inline mr-1" />
            {t === 'ROOM' ? 'Rooms' : 'Meeting Rooms'}
          </button>
        ))}
      </div>

      <div className="mb-4 flex justify-end">
        <button className="btn" onClick={() => setOpen(true)}>Add {label}</button>
      </div>

      <div className="card overflow-x-auto p-2">
        {!data ? <Spinner /> : !rows.length ? <Empty text={`No ${label.toLowerCase()}s added yet.`} /> : (
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Name</th>
                <th className="th">Capacity</th>
                <th className="th">Price / Night (RWF)</th>
                <th className="th">Facilities</th>
                <th className="th">Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-black/5">
                  <td className="td font-medium">{p.name}</td>
                  <td className="td">{p.capacity}</td>
                  <td className="td tabular-nums">{fmt(p.price_per_night)}</td>
                  <td className="td text-sm text-neutral-500">{p.facilities || '—'}</td>
                  <td className="td"><Badge s={p.status} /></td>
                  <td className="td whitespace-nowrap text-right">
                    <div className="flex justify-end gap-1">
                      <button className="btn-light" onClick={() => setEditing(p)}><IconEdit size={13} /></button>
                      {p.status === 'AVAILABLE' && (
                        <button className="btn-light" onClick={() => setStatus(p, 'MAINTENANCE')}>Maintenance</button>
                      )}
                      {p.status === 'MAINTENANCE' && (
                        <button className="btn-light" onClick={() => setStatus(p, 'AVAILABLE')}>Set available</button>
                      )}
                      {p.status === 'CLEANING' && (
                        <button className="btn-light" onClick={() => setStatus(p, 'AVAILABLE')}>Done cleaning</button>
                      )}
                      <button className="btn-light text-red-600" onClick={() => del(p)}><IconDelete size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {open && (
        <PremiseForm kind={tab} onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} />
      )}
      {editing && (
        <PremiseForm premise={editing} kind={editing.kind} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />
      )}
    </>
  );
}

function PremiseForm({ premise, kind, onClose, onDone }: {
  premise?: Premise; kind: Tab; onClose: () => void; onDone: () => void;
}) {
  const label = kind === 'ROOM' ? 'Room' : 'Meeting Room';
  const [f, setF] = useState({
    name: premise?.name || '',
    capacity: String(premise?.capacity || ''),
    pricePerNight: String(premise?.price_per_night || ''),
    description: premise?.description || '',
    facilities: premise?.facilities || '',
  });
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (premise) {
        await api(`/premises/${premise.id}`, { method: 'PATCH', body: f });
      } else {
        await api('/premises', { method: 'POST', body: { ...f, kind } });
      }
      onDone();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title={premise ? `Edit ${label}` : `Add ${label}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name *"><input className="input" required value={f.name} onChange={set('name')} placeholder={kind === 'ROOM' ? 'e.g. 101' : 'e.g. Conference A'} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Capacity (persons)"><input className="input" type="number" min="1" value={f.capacity} onChange={set('capacity')} /></Field>
          <Field label="Price per night (RWF)"><input className="input" type="number" min="0" value={f.pricePerNight} onChange={set('pricePerNight')} /></Field>
        </div>
        <Field label="Facilities (optional)"><input className="input" value={f.facilities} onChange={set('facilities')} placeholder="e.g. AC, TV, WiFi" /></Field>
        <Field label="Description (optional)"><textarea className="input" rows={2} value={f.description} onChange={set('description')} /></Field>
        <ErrorText text={error} />
        <button className="btn w-full">{premise ? 'Save changes' : `Add ${label}`}</button>
      </form>
    </Modal>
  );
}
