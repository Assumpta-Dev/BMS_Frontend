import { useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, day, Empty, ErrorText, Field, fmt, METHOD, Modal, PageHead, Paginate, Spinner, useLoad, usePaginate, useBtn, BtnSpinner } from '../ui';
import { IconBookings, IconStaff, IconPrint, IconEdit } from '../Icons';

function bizHeader(name: string | null, phone: string | null, address: string | null) {
  if (!name) return '';
  const lines = [name, phone, address].filter(Boolean).join(' &nbsp;|&nbsp; ');
  return `<div style="text-align:center;margin-bottom:10px"><strong style="font-size:14px">${lines}</strong></div><hr style="margin-bottom:10px"/>`;
}

interface B {
  id: string; guest_name: string; guest_surname: string | null;
  guest_phone: string | null; guest_phone2: string | null; guest_email: string | null;
  id_number: string | null; doc_type: string | null; nationality: string | null; come_from: string | null;
  premise_id: string | null;
  room: string; room_type: string | null; meal_plan: string | null;
  check_in: string; check_out: string; status: string;
  amount: number; advance_paid: number; remaining_paid: number;
  payment_method: string | null; notes: string | null;
  checked_in_at: string | null; checked_out_at: string | null;
  created_by_name: string;
}

interface Premise { id: string; name: string; kind: string; capacity: number; status: string; }

type Tab = 'bookings' | 'guests' | 'meeting';

export default function Bookings() {
  const [tab, setTab] = useState<Tab>('bookings');
  const tabs: { key: Tab; label: string }[] = [
    { key: 'bookings', label: 'Registration' },
    { key: 'guests',   label: 'Room Guest List' },
    { key: 'meeting',  label: 'Meeting Attendees' },
  ];
  return (
    <>
      <PageHead title="Booking" hint="Manage guest registrations and the room guest list." />
      <div className="mb-5 flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5 w-fit">
        {tabs.map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${tab === key ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
            {key === 'bookings' ? <><IconBookings size={14} className="inline mr-1" />{label}</> : <><IconStaff size={14} className="inline mr-1" />{label}</>}
          </button>
        ))}
      </div>
      {tab === 'bookings' && <BookingsTab />}
      {tab === 'guests'   && <GuestListTab />}
      {tab === 'meeting'  && <MeetingGuestTab />}
    </>
  );
}

// -- BOOKINGS TAB -------------------------------------------------------------

function BookingsTab() {
  const { data, loading, reload } = useLoad<B[]>('/bookings');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<B | null>(null);
  const [viewing, setViewing] = useState<B | null>(null);
  const { slice, page, total: pages, setPage } = usePaginate(data || []);

  const [settingStatus, runSetStatus] = useBtn(async (id: string, status: string) => {
    await api(`/bookings/${id}/status`, { method: 'PATCH', body: { status } });
    reload();
  });

  return (
    <>
      <div className="mb-4 flex justify-end">
        <button className="btn" onClick={() => setOpen(true)}>New booking</button>
      </div>
      <div className="card overflow-x-auto p-2">
        {loading ? <Spinner /> : !data?.length ? <Empty text="No bookings yet." /> : (
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Guest</th>
                <th className="th">Room</th>
                <th className="th">Stay</th>
                <th className="th">Amount</th>
                <th className="th">Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {slice.map((b) => {
                const done = b.status === 'CHECKED_OUT' || b.status === 'CANCELLED' || b.status === 'NO_SHOW';
                return (
                <tr key={b.id} className={`border-t border-black/5 ${done ? 'opacity-50' : ''}`}>
                  <td className="td">
                    <button className="text-left" onClick={() => setViewing(b)}>
                      <p className="font-medium hover:underline">{b.guest_name}{b.guest_surname ? ` ${b.guest_surname}` : ''}</p>
                      <p className="text-xs text-neutral-500">{[b.guest_phone, b.nationality].filter(Boolean).join(' · ')}</p>
                    </button>
                  </td>
                  <td className="td">{b.room}{b.room_type ? <span className="ml-1 text-xs text-neutral-500">({b.room_type})</span> : ''}</td>
                  <td className="td whitespace-nowrap text-sm">{day(b.check_in)} → {day(b.check_out)}</td>
                  <td className="td tabular-nums">
                    <p>{fmt(b.amount)}</p>
                    {b.advance_paid > 0 && <p className="text-xs text-neutral-500">Adv: {fmt(b.advance_paid)}</p>}
                  </td>
                  <td className="td"><Badge s={b.status} /></td>
                  <td className="td">
                    <div className="flex flex-wrap justify-end gap-1">
                      <button className="btn-xs-light" onClick={() => setEditing(b)}>Edit</button>
                      {b.status === 'BOOKED' && <>
                        <button className="btn-xs-light" onClick={() => runSetStatus(b.id, 'CHECKED_IN')} disabled={settingStatus}>Check in</button>
                        <button className="btn-xs-light" onClick={() => runSetStatus(b.id, 'CANCELLED')} disabled={settingStatus}>Cancel</button>
                      </>}
                      {b.status === 'CHECKED_IN' && <button className="btn-xs" onClick={() => runSetStatus(b.id, 'CHECKED_OUT')} disabled={settingStatus}>{settingStatus ? <BtnSpinner /> : 'Check out'}</button>}
                      {done && <button className="btn-xs" onClick={() => setEditing(b)}>Re-book</button>}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />
      {open && <BookingForm onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} />}
      {editing && <BookingForm booking={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
      {viewing && <RegistrationView booking={viewing} onClose={() => setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} />}
    </>
  );
}

// -- BOOKING FORM (create + edit) ---------------------------------------------

const ROOM_TYPES = ['Single', 'Double', 'Twin', 'Triple', 'Suite', 'VIP'];
const MEAL_PLANS = ['Bed Only', 'Breakfast', 'Half Board', 'Full Board'];
const DOC_TYPES = ['National ID', 'Passport', 'Driving Licence'];

function BookingForm({ booking, onClose, onDone }: { booking?: B; onClose: () => void; onDone: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [f, setF] = useState({
    guestName: booking?.guest_name || '',
    guestSurname: booking?.guest_surname || '',
    guestPhone: booking?.guest_phone || '',
    guestPhone2: booking?.guest_phone2 || '',
    guestEmail: booking?.guest_email || '',
    idNumber: booking?.id_number || '',
    docType: booking?.doc_type || '',
    nationality: booking?.nationality || '',
    comeFrom: booking?.come_from || '',
    premiseId: booking?.premise_id || '',
    room: booking?.room || '',
    roomType: booking?.room_type || '',
    mealPlan: booking?.meal_plan || '',
    checkIn: booking?.check_in?.slice(0, 10) || today,
    checkOut: booking?.check_out?.slice(0, 10) || tomorrow,
    amount: String(booking?.amount || ''),
    advancePaid: String(booking?.advance_paid || ''),
    remainingPaid: String(booking?.remaining_paid || ''),
    paymentMethod: booking?.payment_method || '',
    notes: booking?.notes || '',
    checkInNow: false,
  });
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const nights = Math.max(0, Math.round((new Date(f.checkOut).getTime() - new Date(f.checkIn).getTime()) / 86400000));

  // Load available premises for the selected date range — availability is based on actual bookings, not premise status
  const canQuery = f.checkIn && f.checkOut && f.checkOut > f.checkIn;
  const excludeParam = booking ? `&excludeBookingId=${booking.id}` : '';
  const availPath = canQuery ? `/premises/available?checkIn=${f.checkIn}&checkOut=${f.checkOut}${excludeParam}` : null;
  const { data: availPremises } = useLoad<Premise[]>(availPath ?? '/premises');
  // When editing, always include the currently selected premise even if it shows as unavailable (it's this booking's own room)
  const allPremises = availPremises ?? [];
  const premiseList = booking?.premise_id && !allPremises.find(p => p.id === booking.premise_id)
    ? [...allPremises, { id: booking.premise_id, name: booking.room, kind: 'ROOM', capacity: 1, status: 'RESERVED' } as Premise]
    : allPremises;
  const rooms = premiseList.filter((p) => p.kind === 'ROOM');
  const meetingRooms = premiseList.filter((p) => p.kind === 'MEETING_ROOM');

  const [submitting, runSubmit] = useBtn(async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body: any = f.premiseId ? { ...f, room: undefined } : { ...f };
      if (booking) {
        if (booking.status === 'CHECKED_OUT' || booking.status === 'CANCELLED' || booking.status === 'NO_SHOW') {
          body.resetStatus = true;
        }
        await api(`/bookings/${booking.id}`, { method: 'PATCH', body });
      } else {
        await api('/bookings', { method: 'POST', body });
      }
      onDone();
    } catch (err: any) { setError(err.message); }
  });

  return (
    <Modal title={booking ? 'Edit booking' : 'New guest registration'} onClose={onClose} wide>
      <form onSubmit={runSubmit} className="space-y-5">

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Personal Details</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name *"><input className="input" required value={f.guestName} onChange={set('guestName')} /></Field>
            <Field label="Surname"><input className="input" value={f.guestSurname} onChange={set('guestSurname')} /></Field>
            <Field label="Contact / Phone"><input className="input" value={f.guestPhone} onChange={set('guestPhone')} /></Field>
            <Field label="Phone 2 (optional)"><input className="input" value={f.guestPhone2} onChange={set('guestPhone2')} /></Field>
            <Field label="Email"><input className="input" type="email" value={f.guestEmail} onChange={set('guestEmail')} /></Field>
            <Field label="Come from (country / city)"><input className="input" value={f.comeFrom} onChange={set('comeFrom')} /></Field>
            <Field label="Nationality"><input className="input" value={f.nationality} onChange={set('nationality')} /></Field>
            <Field label="Type of document">
              <select className="input" value={f.docType} onChange={set('docType')}>
                <option value="">— select —</option>
                {DOC_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="ID / Passport number"><input className="input" value={f.idNumber} onChange={set('idNumber')} /></Field>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Room / Premise Details</p>
          <div className="grid grid-cols-2 gap-3">
            {/* Dates first so the room list reflects availability for those dates */}
            <Field label="Arrival date *"><input className="input" type="date" required value={f.checkIn} onChange={set('checkIn')} /></Field>
            <Field label="Departure date *"><input className="input" type="date" required value={f.checkOut} onChange={set('checkOut')} /></Field>
            <Field label="Select room *">
              <select className="input" required value={f.premiseId} onChange={(e) => {
                const pid = e.target.value;
                const p = premiseList.find((x) => x.id === pid);
                setF((prev) => ({ ...prev, premiseId: pid, room: p?.name || '' }));
              }}>
                <option value="">— select —</option>
                {rooms.length > 0 && (
                  <optgroup label="Rooms">
                    {rooms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}{p.status === 'MAINTENANCE' ? ' (maintenance)' : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {meetingRooms.length > 0 && (
                  <optgroup label="Meeting Rooms">
                    {meetingRooms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}{p.status === 'MAINTENANCE' ? ' (maintenance)' : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {!canQuery && <option disabled value="">Pick dates first to see available rooms</option>}
                {canQuery && !premiseList.length && <option disabled>No rooms available for these dates</option>}
              </select>
            </Field>
            <Field label="Type of room">
              <select className="input" value={f.roomType} onChange={set('roomType')}>
                <option value="">— select —</option>
                {ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Number of nights">
              <input className="input bg-neutral-100" readOnly value={nights} />
            </Field>
            <Field label="Meal plan">
              <select className="input" value={f.mealPlan} onChange={set('mealPlan')}>
                <option value="">— select —</option>
                {MEAL_PLANS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Payment</p>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Total amount (RWF)"><input className="input" type="number" min="0" value={f.amount} onChange={set('amount')} /></Field>
            <Field label="Advance paid (RWF)"><input className="input" type="number" min="0" value={f.advancePaid} onChange={set('advancePaid')} /></Field>
            <Field label="Remaining paid (RWF)"><input className="input" type="number" min="0" value={f.remainingPaid} onChange={set('remainingPaid')} /></Field>
            <Field label="Payment method">
              <select className="input" value={f.paymentMethod} onChange={set('paymentMethod')}>
                <option value="">Not paid yet</option>
                {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
          </div>
        </div>

        <Field label="Notes (optional)"><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field>

        {!booking && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.checkInNow} onChange={(e) => setF((p) => ({ ...p, checkInNow: e.target.checked }))} />
            Guest is arriving now — check them in immediately
          </label>
        )}

        <ErrorText text={error} />
        <button className="btn w-full" disabled={submitting}>{submitting ? <><BtnSpinner /> Saving…</> : booking ? 'Save changes' : 'Register guest'}</button>
      </form>
    </Modal>
  );
}

// -- REGISTRATION CARD VIEW (printable) ---------------------------------------

function RegistrationView({ booking: b, onClose, onEdit }: { booking: B; onClose: () => void; onEdit: () => void }) {
  const { user } = useAuth();
  const printRef = useRef<HTMLDivElement>(null);
  const nights = Math.max(0, Math.round((new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000));

  function print() {
    const w = window.open('', '_blank')!;
    w.document.write(`<html><head><title>Registration Form</title><style>
      body{font-family:serif;font-size:12px;padding:30px;max-width:700px;margin:auto}
      h2,h3{text-align:center;text-decoration:underline;margin-bottom:4px}
      table{width:100%;border-collapse:collapse;margin-top:8px}
      td,th{border:1px solid #000;padding:5px 8px;vertical-align:top}
      .label{font-weight:bold;width:35%}
      .section{font-weight:bold;margin-top:14px;margin-bottom:2px;text-decoration:underline}
      .rules{font-size:11px;margin:10px 0}
      .rules li{margin-bottom:3px}
      .sig{margin-top:20px;display:flex;justify-content:space-between}
    </style></head><body>${bizHeader(user?.businessName??null,user?.businessPhone??null,user?.businessAddress??null)}${printRef.current?.innerHTML}</body></html>`);
    w.document.close();
    w.print();
  }

  return (
    <Modal title="Guest Registration" onClose={onClose} wide>
      <div className="mb-4 flex gap-2">
        <button className="btn-light" onClick={onEdit}><IconEdit size={14} className="inline mr-1" />Edit</button>
        <button className="btn-light" onClick={print}><IconPrint size={14} className="inline mr-1" />Print / Download</button>
        <Badge s={b.status} />
      </div>

      <div ref={printRef}>
        <h2>REGISTRATION FORM</h2>

        <p className="section">PERSONAL DETAILS</p>
        <table>
          <tbody>
            <tr>
              <td className="label">Name</td><td>{b.guest_name}</td>
              <td className="label">Sur Name</td><td>{b.guest_surname || '—'}</td>
            </tr>
            <tr>
              <td className="label">Contact</td><td>{b.guest_phone || '—'}{b.guest_phone2 ? ` / ${b.guest_phone2}` : ''}</td>
              <td className="label">Come from</td><td>{b.come_from || '—'}</td>
            </tr>
            <tr>
              <td className="label">Tel 2</td><td>{b.guest_phone2 || '—'}</td>
              <td className="label">Email</td><td>{b.guest_email || '—'}</td>
            </tr>
            <tr>
              <td className="label">Arrival date</td><td>{day(b.check_in)}</td>
              <td className="label">Departure date</td><td>{day(b.check_out)}</td>
            </tr>
            <tr>
              <td className="label">Nationality</td><td colSpan={3}>{b.nationality || '—'}</td>
            </tr>
            <tr>
              <td className="label">Type of document</td><td>{b.doc_type || '—'}</td>
              <td className="label">ID / Passport</td><td>{b.id_number || '—'}</td>
            </tr>
          </tbody>
        </table>

        <div className="rules">
          <p><strong>Rules, Regulations and Policies:</strong></p>
          <ul>
            <li>Check-in starts from 12:00 Pm up to 00:00 Am</li>
            <li>Check out starts from 01:00 Am up to 11:00 Am</li>
            <li>Do not leave your special things or money in room without notice</li>
            <li>Please note that, if you lost room key, you pay it 10,000 Rwf</li>
            <li>Make advance payment to guarantee your booking</li>
            <li>It is not allowed for two people to sleep on one bed without permission.</li>
          </ul>
        </div>

        <table>
          <thead>
            <tr>
              <th>Room number</th><th>Type of room</th><th>Number of days</th><th>Meal plan</th>
              <th colSpan={2}>Amount paid</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td rowSpan={2}>{b.room}</td>
              <td rowSpan={2}>{b.room_type || '—'}</td>
              <td rowSpan={2}>{nights}</td>
              <td rowSpan={2}>{b.meal_plan || '—'}</td>
              <td style={{ width: '60px' }}>Adv.</td>
              <td>{fmt(b.advance_paid)}</td>
            </tr>
            <tr>
              <td>Rem.</td>
              <td>{fmt(b.remaining_paid)}</td>
            </tr>
          </tbody>
        </table>

        <div className="sig">
          <div>
            <p>Guest check in date: {b.checked_in_at ? day(b.checked_in_at) : '_______________'}</p>
            <p style={{ marginTop: 12 }}>Names: ................................................</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p>Signature: _______________</p>
            <p style={{ marginTop: 12 }}>Guest check out date: {b.checked_out_at ? day(b.checked_out_at) : '_______________'}</p>
            <p style={{ marginTop: 12 }}>Signature: _______________</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// -- GUEST LIST TAB (ROOMS — multiple dated lists) ----------------------------

interface GG { slot: string; full_name: string; id_number: string | null; phone: string | null; list_date: string; }
interface BookedSlot { slot: string; guest_name: string; guest_surname: string | null; id_number: string | null; guest_phone: string | null; status: string; check_in: string; check_out: string; }
interface GuestList { listDate: string; entries: GG[]; }
interface GuestListData { slots: string[]; lists: GuestList[]; booked: Record<string, BookedSlot>; }

function GuestListTab() {
  const { user } = useAuth();
  const { data, loading, reload } = useLoad<GuestListData>('/bookings/group-guests');
  const [newListDate, setNewListDate] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, { fullName: string; idNumber: string; phone: string }>>({});
  const [error, setError] = useState('');

  const slots = data?.slots ?? [];
  const booked = data?.booked ?? {};

  function buildForm(entries: GG[]) {
    const init: typeof form = {};
    for (const s of slots) {
      if (booked[s]) continue;
      const g = entries.find(e => e.slot === s);
      init[s] = { fullName: g?.full_name ?? '', idNumber: g?.id_number ?? '', phone: g?.phone ?? '' };
    }
    return init;
  }

  function startNew() {
    const today = new Date().toISOString().slice(0, 10);
    setNewListDate(today);
    setEditingDate(today);
    setForm(buildForm([]));
    setError('');
  }

  function startEdit(list: GuestList) {
    setEditingDate(list.listDate);
    setNewListDate(null);
    setForm(buildForm(list.entries));
    setError('');
  }

  function setCell(slot: string, key: string, val: string) {
    setForm(p => ({ ...p, [slot]: { ...p[slot], [key]: val } }));
  }

  const [saving, runSave] = useBtn(async () => {
    if (!editingDate) return;
    setError('');
    try {
      const entries = slots.filter(s => !booked[s]).map(s => ({ slot: s, ...form[s] }));
      await api('/bookings/group-guests/bulk', { method: 'POST', body: { entries, listDate: editingDate } });
      setEditingDate(null); setNewListDate(null); reload();
    } catch (e: any) { setError(e.message); }
  });

  const [deletingDate, runDeleteList] = useBtn(async (listDate: string) => {
    if (!confirm(`Delete guest list for ${day(listDate)}?`)) return;
    try { await api(`/bookings/group-guests/list/${listDate}`, { method: 'DELETE' }); reload(); }
    catch (e: any) { alert(e.message); }
  });

  function printList(listDate: string, entries: GG[]) {
    const entryMap: Record<string, GG> = {};
    for (const g of entries) entryMap[g.slot] = g;
    const rows = slots.map(s => {
      const b = booked[s];
      if (b) {
        const name = [b.guest_name, b.guest_surname].filter(Boolean).join(' ');
        return `<tr><td>${s}</td><td>${name}</td><td>${b.id_number ?? ''}</td><td>${b.guest_phone ?? ''}</td><td>${b.status}</td></tr>`;
      }
      const g = entryMap[s];
      return `<tr><td>${s}</td><td>${g?.full_name ?? ''}</td><td>${g?.id_number ?? ''}</td><td>${g?.phone ?? ''}</td><td></td></tr>`;
    }).join('');
    const w = window.open('', '_blank')!;
    w.document.write(`<html><head><title>Room Guest List</title><style>
      body{font-family:serif;font-size:12px;padding:30px;max-width:750px;margin:auto}
      h2{text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;font-size:14px}
      p.date{text-align:center;font-size:11px;margin-bottom:10px}
      table{width:100%;border-collapse:collapse}
      th,td{border:1px solid #000;padding:6px 8px;vertical-align:middle}
      th{font-weight:bold;text-align:left}
      td:first-child{width:80px;font-weight:bold}
    </style></head><body>
      ${bizHeader(user?.businessName??null,user?.businessPhone??null,user?.businessAddress??null)}
      <h2>LIST OF ALL GUESTS PER ROOM</h2>
      <p class="date">Date: ${day(listDate)}</p>
      <table><thead><tr><th>ROOM</th><th>NAMES</th><th>ID / PASSPORT</th><th>TELEPHONE</th><th>STATUS</th></tr></thead>
      <tbody>${rows}</tbody></table>
    </body></html>`);
    w.document.close(); w.print();
  }

  if (loading) return <Spinner />;
  if (!slots.length) return (
    <div className="card p-6 text-center text-sm text-neutral-500">
      No rooms configured yet. Ask the manager to add rooms first.
    </div>
  );

  const lists = data?.lists ?? [];

  return (
    <>
      <div className="mb-4 flex justify-end">
        {editingDate
          ? <div className="flex gap-2">
              <button className="btn" onClick={runSave} disabled={saving}>{saving ? <><BtnSpinner /> Saving…</> : 'Save list'}</button>
              <button className="btn-light" onClick={() => { setEditingDate(null); setNewListDate(null); }}>Cancel</button>
            </div>
          : <button className="btn" onClick={startNew}>+ New list</button>
        }
      </div>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {/* New list date picker */}
      {editingDate && newListDate !== null && (
        <div className="mb-4 flex items-center gap-3">
          <label className="text-sm font-medium text-neutral-600">List date:</label>
          <input className="input w-40" type="date" value={editingDate}
            onChange={e => setEditingDate(e.target.value)} />
        </div>
      )}

      {/* Editing form */}
      {editingDate && (
        <div className="card mb-6 overflow-x-auto p-2">
          <h2 className="mb-3 text-center text-sm font-bold underline">
            LIST OF ALL GUESTS PER ROOM — {day(editingDate)}
          </h2>
          <table className="w-full text-sm">
            <thead><tr className="bg-neutral-100">
              <th className="th w-20">Room</th>
              <th className="th">Names</th>
              <th className="th">ID / Passport</th>
              <th className="th">Telephone</th>
            </tr></thead>
            <tbody>
              {slots.map(slot => {
                const b = booked[slot];
                if (b) {
                  const name = [b.guest_name, b.guest_surname].filter(Boolean).join(' ');
                  return (
                    <tr key={slot} className="border-t border-black/10 bg-amber-50">
                      <td className="td font-semibold">{slot}</td>
                      <td className="td">{name}</td>
                      <td className="td">{b.id_number ?? '—'}</td>
                      <td className="td">{b.guest_phone ?? '—'}</td>
                    </tr>
                  );
                }
                const f = form[slot];
                return (
                  <tr key={slot} className="border-t border-black/10">
                    <td className="td font-semibold">{slot}</td>
                    <td className="td p-1"><input className="input w-full" value={f?.fullName ?? ''} onChange={e => setCell(slot, 'fullName', e.target.value)} placeholder="Full name" /></td>
                    <td className="td p-1"><input className="input w-full" value={f?.idNumber ?? ''} onChange={e => setCell(slot, 'idNumber', e.target.value)} placeholder="ID / Passport" /></td>
                    <td className="td p-1"><input className="input w-full" value={f?.phone ?? ''} onChange={e => setCell(slot, 'phone', e.target.value)} placeholder="Telephone" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Saved lists */}
      {!editingDate && !lists.length && (
        <div className="card p-6 text-center text-sm text-neutral-500">No guest lists yet. Click "+ New list" to add one.</div>
      )}
      {lists.map(list => {
        const entryMap: Record<string, GG> = {};
        for (const g of list.entries) entryMap[g.slot] = g;
        return (
          <div key={list.listDate} className="card mb-4 overflow-x-auto p-2">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold underline text-sm">LIST OF ALL GUESTS PER ROOM — {day(list.listDate)}</h2>
              <div className="flex gap-2">
                <button className="btn-light text-xs" onClick={() => startEdit(list)}><IconEdit size={12} className="inline mr-1" />Edit</button>
                <button className="btn-light text-xs" onClick={() => printList(list.listDate, list.entries)}><IconPrint size={12} className="inline mr-1" />Print</button>
                <button className="btn-light text-xs text-red-600" onClick={() => runDeleteList(list.listDate)} disabled={deletingDate}>Delete</button>
              </div>
            </div>
            <table className="w-full text-sm">
              <thead><tr className="bg-neutral-100">
                <th className="th w-20">Room</th>
                <th className="th">Names</th>
                <th className="th">ID / Passport</th>
                <th className="th">Telephone</th>
                <th className="th w-24">Status</th>
              </tr></thead>
              <tbody>
                {slots.map(slot => {
                  const b = booked[slot];
                  if (b) {
                    const name = [b.guest_name, b.guest_surname].filter(Boolean).join(' ');
                    return (
                      <tr key={slot} className="border-t border-black/10 bg-amber-50">
                        <td className="td font-semibold">{slot}</td>
                        <td className="td">{name}</td>
                        <td className="td">{b.id_number ?? ''}</td>
                        <td className="td">{b.guest_phone ?? ''}</td>
                        <td className="td"><Badge s={b.status} /></td>
                      </tr>
                    );
                  }
                  const g = entryMap[slot];
                  return (
                    <tr key={slot} className="border-t border-black/10">
                      <td className="td font-semibold">{slot}</td>
                      <td className="td">{g?.full_name ?? ''}</td>
                      <td className="td">{g?.id_number ?? ''}</td>
                      <td className="td">{g?.phone ?? ''}</td>
                      <td className="td text-xs text-neutral-400">{g?.full_name ? 'Group' : 'Free'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}

// -- MEETING ROOM SESSIONS TAB -----------------------------------------------

interface MeetingRoom { id: string; name: string; status: string; }
interface MeetingGuest { full_name: string; id_number: string | null; phone: string | null; }
interface MeetingSession {
  id: string; premise_name: string; starts_at: string; ends_at: string;
  notes: string | null; created_by_name: string; guests: MeetingGuest[];
}
interface GuestRow { fullName: string; idNumber: string; phone: string; }

function MeetingGuestTab() {
  const { user } = useAuth();
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const localNow = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const localEnd = new Date(now.getTime() + 2*3600000);
  const localEndStr = `${localEnd.getFullYear()}-${pad(localEnd.getMonth()+1)}-${pad(localEnd.getDate())}T${pad(localEnd.getHours())}:${pad(localEnd.getMinutes())}`;

  const { data: rooms, reload: reloadRooms } = useLoad<MeetingRoom[]>('/bookings/meeting-sessions/available');
  const [selectedRoom, setSelectedRoom] = useState<MeetingRoom | null>(null);
  const { data: sessions, reload: reloadSessions } = useLoad<MeetingSession[]>(
    selectedRoom ? `/bookings/meeting-sessions?premiseId=${selectedRoom.id}` : null
  );
  const [showForm, setShowForm] = useState(false);
  const [startsAt, setStartsAt] = useState(localNow);
  const [endsAt, setEndsAt] = useState(localEndStr);
  const [notes, setNotes] = useState('');
  const [guestRows, setGuestRows] = useState<GuestRow[]>([{ fullName: '', idNumber: '', phone: '' }]);
  const [error, setError] = useState('');
  const [editingSession, setEditingSession] = useState<MeetingSession | null>(null);
  const [editRows, setEditRows] = useState<GuestRow[]>([]);
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState('');

  function openEdit(s: MeetingSession) {
    setEditingSession(s);
    setEditRows(s.guests.length ? s.guests.map(g => ({ fullName: g.full_name, idNumber: g.id_number ?? '', phone: g.phone ?? '' })) : [{ fullName: '', idNumber: '', phone: '' }]);
    setEditNotes(s.notes ?? '');
    setEditError('');
  }

  const [saving, runCreateSession] = useBtn(async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    try {
      await api('/bookings/meeting-sessions', { method: 'POST', body: {
        premiseId: selectedRoom!.id,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        notes: notes || null,
        guests: guestRows,
      }});
      setShowForm(false);
      setGuestRows([{ fullName: '', idNumber: '', phone: '' }]);
      setNotes('');
      reloadSessions(); reloadRooms();
    } catch (err: any) { setError(err.message); }
  });

  const [editSaving, runSaveEdit] = useBtn(async () => {
    setEditError('');
    try {
      await api(`/bookings/meeting-sessions/${editingSession!.id}`, { method: 'PATCH', body: { notes: editNotes, guests: editRows } });
      setEditingSession(null); reloadSessions();
    } catch (err: any) { setEditError(err.message); }
  });

  const [endingSession, runEndSession] = useBtn(async (id: string) => {
    await api(`/bookings/meeting-sessions/${id}/end`, { method: 'PATCH', body: {} });
    reloadSessions(); reloadRooms();
  });

  function printSession(s: MeetingSession) {
    const rows = s.guests.map((g, i) =>
      `<tr><td>${i+1}</td><td>${g.full_name}</td><td>${g.id_number ?? ''}</td><td>${g.phone ?? ''}</td></tr>`
    ).join('');
    const w = window.open('', '_blank')!;
    w.document.write(`<html><head><title>Meeting Attendees</title><style>
      body{font-family:serif;font-size:12px;padding:30px;max-width:750px;margin:auto}
      h2{text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:4px;font-size:14px}
      p{text-align:center;margin-bottom:10px;font-size:11px}
      table{width:100%;border-collapse:collapse}
      th,td{border:1px solid #000;padding:6px 8px}
      th{font-weight:bold;text-align:left}
    </style></head><body>
      ${bizHeader(user?.businessName??null,user?.businessPhone??null,user?.businessAddress??null)}
      <h2>MEETING ROOM ATTENDEES</h2>
      <p>${s.premise_name} | ${new Date(s.starts_at).toLocaleString()} → ${new Date(s.ends_at).toLocaleString()}</p>
      <table><thead><tr><th>#</th><th>NAMES</th><th>ID / PASSPORT</th><th>TELEPHONE</th></tr></thead>
      <tbody>${rows}</tbody></table>
    </body></html>`);
    w.document.close(); w.print();
  }

  const isActive = (s: MeetingSession) => new Date(s.ends_at) > new Date();

  const guestRowEditor = (rows: GuestRow[], setRows: (fn: (p: GuestRow[]) => GuestRow[]) => void) => (
    <>
      <table className="w-full text-sm mb-2">
        <thead><tr className="bg-neutral-100">
          <th className="th">Full name</th><th className="th">ID / Passport</th><th className="th">Phone</th><th className="th w-8" />
        </tr></thead>
        <tbody>
          {rows.map((g, i) => (
            <tr key={i} className="border-t border-black/10">
              <td className="td p-1"><input className="input w-full" value={g.fullName} onChange={e => setRows(p => p.map((r,j) => j===i ? {...r, fullName: e.target.value} : r))} placeholder="Full name" /></td>
              <td className="td p-1"><input className="input w-full" value={g.idNumber} onChange={e => setRows(p => p.map((r,j) => j===i ? {...r, idNumber: e.target.value} : r))} placeholder="ID" /></td>
              <td className="td p-1"><input className="input w-full" value={g.phone} onChange={e => setRows(p => p.map((r,j) => j===i ? {...r, phone: e.target.value} : r))} placeholder="Phone" /></td>
              <td className="td p-1 text-center"><button type="button" className="text-red-500 text-xs" onClick={() => setRows(p => p.filter((_,j) => j!==i))}>✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn-light text-sm" onClick={() => setRows(p => [...p, { fullName: '', idNumber: '', phone: '' }])}>+ Add person</button>
    </>
  );

  if (!rooms) return null;

  return (
    <>
      {/* Room selector — only shows currently free rooms */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium text-neutral-600">Select meeting room:</span>
        <div className="flex flex-wrap gap-2">
          {rooms.map(r => (
            <button key={r.id}
              onClick={() => { setSelectedRoom(r); setShowForm(false); }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 transition ${
                selectedRoom?.id === r.id ? 'bg-neutral-900 text-white ring-neutral-900' : 'bg-white ring-black/10 hover:bg-neutral-100'
              }`}>
              {r.name}
            </button>
          ))}
          {rooms.length === 0 && <span className="text-sm text-neutral-400">All meeting rooms are currently occupied</span>}
        </div>
        {selectedRoom && !showForm && (
          <button className="btn ml-auto" onClick={() => setShowForm(true)}>+ New session</button>
        )}
      </div>

      {/* New session form */}
      {showForm && selectedRoom && (
        <div className="card mb-4 p-4">
          <p className="mb-3 font-medium">{selectedRoom.name} — New session</p>
          <form onSubmit={runCreateSession} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start time *"><input className="input" type="datetime-local" required value={startsAt} onChange={e => setStartsAt(e.target.value)} /></Field>
              <Field label="End time *"><input className="input" type="datetime-local" required value={endsAt} onChange={e => setEndsAt(e.target.value)} /></Field>
            </div>
            <Field label="Notes (purpose, organiser, etc.)"><input className="input" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
            <div>
              <p className="label">Attendees</p>
              {guestRowEditor(guestRows, setGuestRows)}
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button className="btn" disabled={saving}>{saving ? <><BtnSpinner /> Saving…</> : 'Save session'}</button>
              <button type="button" className="btn-light" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Session history for selected room */}
      {selectedRoom && (
        <div className="space-y-3">
          {!sessions?.length && (
            <div className="card p-6 text-center text-sm text-neutral-500">
              No sessions recorded for {selectedRoom.name} yet.
            </div>
          )}
          {(sessions ?? []).map(s => (
            <div key={s.id} className={`card p-4 ${isActive(s) ? 'ring-2 ring-green-400' : 'opacity-70'}`}>
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div>
                  <p className="font-semibold text-sm">{s.premise_name}</p>
                  <p className="text-xs text-neutral-500">
                    {new Date(s.starts_at).toLocaleString()} → {new Date(s.ends_at).toLocaleString()}
                  </p>
                  {s.notes && <p className="text-xs text-neutral-400 mt-0.5 italic">{s.notes}</p>}
                </div>
                <div className="flex gap-1">
                  {isActive(s) && <button className="btn-xs-light" onClick={() => runEndSession(s.id)} disabled={endingSession}>{endingSession ? <BtnSpinner /> : 'End now'}</button>}
                  <button className="btn-xs-light" onClick={() => openEdit(s)}>Edit</button>
                  <button className="btn-xs-light" onClick={() => printSession(s)}><IconPrint size={12} className="inline" /></button>
                </div>
              </div>
              {s.guests.length > 0 ? (
                <table className="w-full text-xs">
                  <thead><tr className="bg-neutral-100">
                    <th className="th">#</th><th className="th">Name</th><th className="th">ID</th><th className="th">Phone</th>
                  </tr></thead>
                  <tbody>
                    {s.guests.map((g, i) => (
                      <tr key={i} className="border-t border-black/5">
                        <td className="td">{i+1}</td>
                        <td className="td">{g.full_name}</td>
                        <td className="td">{g.id_number ?? ''}</td>
                        <td className="td">{g.phone ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="text-xs text-neutral-400">No attendees recorded</p>}
            </div>
          ))}
        </div>
      )}

      {rooms.length === 0 && !selectedRoom && (
        <div className="card p-6 text-center text-sm text-neutral-500">
          No meeting rooms configured yet. Ask the manager to add meeting rooms first.
        </div>
      )}

      {/* Edit session modal */}
      {editingSession && (
        <Modal title={`Edit — ${editingSession.premise_name}`} onClose={() => setEditingSession(null)} wide>
          <div className="space-y-3">
            <Field label="Notes"><input className="input" value={editNotes} onChange={e => setEditNotes(e.target.value)} /></Field>
            <div>
              <p className="label">Attendees</p>
              {guestRowEditor(editRows, setEditRows)}
            </div>
            {editError && <p className="text-sm text-red-600">{editError}</p>}
            <div className="flex gap-2">
              <button className="btn" onClick={runSaveEdit} disabled={editSaving}>{editSaving ? <><BtnSpinner /> Saving…</> : 'Save'}</button>
              <button className="btn-light" onClick={() => setEditingSession(null)}>Cancel</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
