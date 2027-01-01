import { useState } from 'react';
import { api } from '../api';
import { day, Empty, ErrorText, Field, fmt, METHOD, Modal, PageHead, Paginate, Spinner, useLoad, usePaginate, useBtn, BtnSpinner } from '../ui';

interface ResRow {
  id: string; number: string; nbr: string | null;
  reservation_date: string; guest_name: string; guest_surname: string | null;
  guest_phone: string | null; activity: string | null; notes: string | null;
  status: string; total: number; advance_paid: number; remaining_paid: number;
  payment_method: string | null; created_at: string; created_by_name: string;
  fully_paid_at: string | null;
}

const STATUS_OPTS = ['PENDING', 'CONFIRMED', 'CANCELLED'] as const;
type ResStatus = typeof STATUS_OPTS[number];

const STATUS_COLOR: Record<string, string> = {
  PENDING:   'bg-amber-100 text-amber-800',
  CONFIRMED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-800',
};

export default function Reservations() {
  const { data, loading, reload } = useLoad<ResRow[]>('/reservations?type=RESERVATION');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ResRow | null>(null);
  const { slice, page, total: pages, setPage } = usePaginate(data || []);

  const [changingId, setChangingId] = useState<string | null>(null);
  const [, runChangeStatus] = useBtn(async (id: string, status: ResStatus) => {
    setChangingId(id);
    try {
      await api(`/reservations/${id}`, { method: 'PATCH', body: { status } });
      reload();
    } catch (e: any) { alert(e.message); }
    finally { setChangingId(null); }
  });

  return (
    <>
      <PageHead title="Reservations" hint="Manage event and activity reservations." />
      <div className="mb-4 flex justify-end">
        <button className="btn" onClick={() => setCreating(true)}>+ New reservation</button>
      </div>

      <div className="card overflow-x-auto p-2">
        {loading ? <Spinner /> : !data?.length ? <Empty text="No reservations yet." /> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-neutral-50">
                <th className="th">Date</th>
                <th className="th">Name</th>
                <th className="th">Tel</th>
                <th className="th">Pax</th>
                <th className="th">Order / Description</th>
                <th className="th">Activity</th>
                <th className="th text-right">Advance</th>
                <th className="th text-right">Remaining</th>
                <th className="th">Status</th>
                <th className="th w-16" />
              </tr>
            </thead>
            <tbody>
              {slice.map((r) => {
                const remaining = r.total - r.advance_paid - r.remaining_paid;
                return (
                  <tr key={r.id} className="border-t border-black/5 hover:bg-black/[0.02]">
                    <td className="td whitespace-nowrap font-medium">{day(r.reservation_date)}</td>
                    <td className="td">
                      <p className="font-medium">{r.guest_name}{r.guest_surname ? ` ${r.guest_surname}` : ''}</p>
                      {r.number && <p className="text-xs text-neutral-400">{r.number}</p>}
                    </td>
                    <td className="td whitespace-nowrap">{r.guest_phone || '—'}</td>
                    <td className="td text-center">{r.nbr || '—'}</td>
                    <td className="td max-w-[180px]">
                      <p className="truncate text-neutral-600">{r.notes || '—'}</p>
                    </td>
                    <td className="td">{r.activity || '—'}</td>
                    <td className="td text-right tabular-nums text-green-700">{fmt(r.advance_paid)}</td>
                    <td className={`td text-right tabular-nums font-semibold ${remaining > 0 ? 'text-red-700' : 'text-green-700'}`}>
                      {fmt(Math.max(0, remaining))}
                    </td>
                    <td className="td">
                      <select
                        value={r.status}
                        onChange={(e) => runChangeStatus(r.id, e.target.value as ResStatus)}
                        className={`rounded-full px-2 py-0.5 text-xs font-medium border-0 outline-none cursor-pointer ${STATUS_COLOR[r.status] ?? 'bg-neutral-100 text-neutral-700'}`}
                      >
                        {STATUS_OPTS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="td">
                      <button className="btn-xs-light" onClick={() => setEditing(r)}>Edit</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />

      {creating && (
        <ReservationForm
          onClose={() => setCreating(false)}
          onDone={() => { setCreating(false); reload(); }}
        />
      )}
      {editing && (
        <ReservationForm
          reservation={editing}
          onClose={() => setEditing(null)}
          onDone={() => { setEditing(null); reload(); }}
        />
      )}
    </>
  );
}

function ReservationForm({
  reservation: res,
  onClose,
  onDone,
}: {
  reservation?: ResRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({
    date:          res?.reservation_date?.slice(0, 10) ?? today,
    firstName:     res?.guest_name ?? '',
    surname:       res?.guest_surname ?? '',
    phone:         res?.guest_phone ?? '',
    nbr:           res?.nbr ?? '',
    activity:      res?.activity ?? '',
    notes:         res?.notes ?? '',
    advancePaid:   String(res?.advance_paid ?? ''),
    remainingPaid: String(res?.remaining_paid ?? ''),
    payMethod:     res?.payment_method ?? '',
    status:        (res?.status ?? 'PENDING') as ResStatus,
  });
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const [busy, runSave] = useBtn(async () => {
    if (!f.firstName.trim()) { setError('First name is required'); return; }
    try {
      const body = {
        guestName: f.firstName.trim(),
        guestSurname: f.surname || null,
        guestPhone: f.phone || null,
        reservationDate: f.date,
        activity: f.activity || null,
        nbr: f.nbr || null,
        notes: f.notes || null,
        advancePaid: Number(f.advancePaid) || 0,
        remainingPaid: Number(f.remainingPaid) || 0,
        total: (Number(f.advancePaid) || 0) + (Number(f.remainingPaid) || 0),
        paymentMethod: f.payMethod || null,
        status: f.status,
        orderType: 'RESERVATION',
      };
      if (res) {
        await api(`/reservations/${res.id}`, { method: 'PATCH', body });
      } else {
        await api('/reservations', { method: 'POST', body });
      }
      onDone();
    } catch (e: any) { setError(e.message); }
  });

  return (
    <Modal title={res ? 'Edit Reservation' : 'New Reservation'} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date *">
            <input className="input" type="date" value={f.date} onChange={set('date')} />
          </Field>
          <Field label="Pax (number of people)">
            <input className="input" placeholder="e.g. 20" value={f.nbr} onChange={set('nbr')} />
          </Field>
          <Field label="First name *">
            <input className="input" value={f.firstName} onChange={set('firstName')} />
          </Field>
          <Field label="Surname">
            <input className="input" value={f.surname} onChange={set('surname')} />
          </Field>
          <Field label="Phone / Tel">
            <input className="input" value={f.phone} onChange={set('phone')} />
          </Field>
          <Field label="Activity / Event">
            <input className="input" placeholder="e.g. Wedding, Conference, Dinner" value={f.activity} onChange={set('activity')} />
          </Field>
        </div>

        <Field label="Order / Description">
          <textarea
            className="input min-h-[90px]"
            placeholder="What they want to eat or drink, special requests..."
            value={f.notes}
            onChange={set('notes')}
          />
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Advance paid (RWF)">
            <input className="input" type="number" min="0" value={f.advancePaid} onChange={set('advancePaid')} />
          </Field>
          <Field label="Remaining paid (RWF)">
            <input className="input" type="number" min="0" value={f.remainingPaid} onChange={set('remainingPaid')} />
          </Field>
          <Field label="Payment method">
            <select className="input" value={f.payMethod} onChange={set('payMethod')}>
              <option value="">— not paid yet —</option>
              {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Status">
          <select className="input" value={f.status} onChange={set('status')}>
            {STATUS_OPTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>

        <ErrorText text={error} />
        <button className="btn w-full" onClick={runSave} disabled={busy}>
          {busy ? <><BtnSpinner /> Saving…</> : res ? 'Save changes' : 'Create reservation'}
        </button>
      </div>
    </Modal>
  );
}
