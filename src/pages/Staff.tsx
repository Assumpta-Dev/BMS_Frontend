import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, ErrorText, Field, Modal, PageHead, Paginate, Spinner, useLoad, usePaginate, useBtn, BtnSpinner } from '../ui';
import { IconEdit, IconKey, IconToggleOff, IconToggleOn, IconUserPlus, IconPlus } from '../Icons';

interface Person { id: string; name: string; email: string; phone: string | null; role: string; business_name: string | null; active: boolean }
const ROLE_LABEL: Record<string, string> = { MANAGER: 'Manager', RECEPTION: 'Reception', SALES: 'Services (waiter / waitress)', KITCHEN: 'Kitchen (chef / cook)', STORE_MANAGER: 'Store Manager (housekeeping)' };
const makePassword = () => Math.random().toString(36).slice(2, 6) + Math.random().toString(36).slice(2, 6).toUpperCase() + '7';

interface Shift {
  id: string;
  shift_date: string;
  user_id: string | null;
  staff_name: string;   // resolved: account name or ext_name
  staff_role: string;   // resolved: account role or ext_role
  ext_name: string | null;  // raw external name
  ext_role: string | null;  // raw external role
  start_time: string;
  end_time: string;
  notes: string | null;
}

export default function Staff() {
  const { user } = useAuth();
  const isAdmin = user!.role === 'SYSTEM_ADMIN';
  const isManager = user!.role === 'MANAGER';
  const { data, reload } = useLoad<Person[]>('/users');
  const [tab, setTab] = useState<'staff' | 'shifts' | 'dayoff'>('staff');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [resetting, setResetting] = useState<Person | null>(null);
  const noun = isAdmin ? 'manager' : 'employee';
  const { slice, page, total: pages, setPage } = usePaginate(data || [], 15);

  const [toggling, runToggle] = useBtn(async (p: Person) => {
    await api(`/users/${p.id}`, { method: 'PATCH', body: { active: !p.active } });
    reload();
  });
  const [deletingStaff, runDeleteStaff] = useBtn(async (p: Person) => {
    if (!confirm(`Delete ${p.name}? This cannot be undone.`)) return;
    await api(`/users/${p.id}`, { method: 'DELETE' });
    reload();
  });

  return (
    <>
      <PageHead
        title={isAdmin ? 'Managers' : 'Staff'}
        hint={isAdmin ? 'Create a manager account for each business.' : 'Create accounts for your reception and sales team.'}
        action={
          tab === 'staff'
            ? <button className="btn" onClick={() => setOpen(true)}><IconUserPlus size={15} className="mr-1 inline" />Add {noun}</button>
            : undefined
        }
      />

      {/* Tabs — only MANAGER sees Shifts */}
      {isManager && (
        <div className="mb-4 flex gap-1 border-b border-black/10">
          {(['staff', 'shifts', 'dayoff'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium capitalize transition border-b-2 -mb-px ${
                tab === t ? 'border-neutral-900 text-neutral-900' : 'border-transparent text-neutral-500 hover:text-neutral-700'
              }`}>
              {t === 'dayoff' ? 'Day off schedule' : t}
            </button>
          ))}
        </div>
      )}

      {tab === 'staff' && (
        <>
          <div className="card overflow-x-auto p-2">
            {!data ? <Spinner /> : !data.length ? <Empty text={`No ${noun}s yet. Add the first one.`} /> : (
              <table className="w-full">
                <thead><tr><th className="th">Name</th><th className="th">Email</th><th className="th">{isAdmin ? 'Business' : 'Role'}</th><th className="th">Status</th><th /></tr></thead>
                <tbody>
                  {slice.map((p) => (
                    <tr key={p.id} className="border-t border-black/5">
                      <td className="td font-medium">{p.name}<div className="text-xs font-normal text-neutral-500">{p.phone}</div></td>
                      <td className="td">{p.email}</td>
                      <td className="td">{isAdmin ? p.business_name : ROLE_LABEL[p.role]}</td>
                      <td className="td">
                        {isAdmin ? (
                          <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${p.active ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                            {p.active ? 'Paid / Active' : 'Unpaid'}
                          </span>
                        ) : (
                          <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${p.active ? 'bg-green-100 text-green-800' : 'bg-neutral-100 text-neutral-600'}`}>
                            {p.active ? 'Active' : 'Inactive'}
                          </span>
                        )}
                      </td>
                      <td className="td text-right">
                        <div className="flex justify-end gap-2">
                          {!isAdmin && <button className="btn-light" onClick={() => setEditing(p)}><IconEdit size={13} className="mr-1 inline" />Edit</button>}
                          {!isAdmin && <button className="btn-light" onClick={() => setResetting(p)}><IconKey size={13} className="mr-1 inline" />Reset password</button>}
                          <button className="btn-light" onClick={() => runToggle(p)} disabled={toggling}>
                            {p.active ? <IconToggleOn size={13} className="mr-1 inline text-green-600" /> : <IconToggleOff size={13} className="mr-1 inline text-neutral-400" />}
                            {toggling ? <BtnSpinner /> : isAdmin ? (p.active ? 'Mark unpaid' : 'Mark paid') : (p.active ? 'Turn off' : 'Turn on')}
                          </button>
                          {!isAdmin && (
                            <button className="btn-light text-red-600" onClick={() => runDeleteStaff(p)} disabled={deletingStaff}>
                              {deletingStaff ? <BtnSpinner /> : 'Delete'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <Paginate page={page} total={pages} onChange={setPage} />
        </>
      )}

      {tab === 'shifts' && isManager && <ShiftsTab staff={data || []} />}
      {tab === 'dayoff' && isManager && <DayOffTab staff={data || []} />}

      {open && <AddPerson isAdmin={isAdmin} onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} />}
      {editing && <EditPerson person={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
      {resetting && <ResetPassword person={resetting} onClose={() => setResetting(null)} />}
    </>
  );
}

// ── Shifts tab ────────────────────────────────────────────────────────────────
const SHIFT_ROLES = ['Reception', 'Services / Waiter', 'Kitchen / Chef', 'Store Manager', 'Security', 'Cleaner', 'Driver', 'Other'];

function ShiftsTab({ staff }: { staff: Person[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const [dateFilter, setDateFilter] = useState(today);
  const { data: shifts, reload, error } = useLoad<Shift[]>(`/shifts?date=${dateFilter}`);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Shift | null>(null);

  const [deleting, runDelete] = useBtn(async (id: string) => {
    if (!confirm('Delete this shift?')) return;
    await api(`/shifts/${id}`, { method: 'DELETE' });
    reload();
  });

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <label className="text-neutral-500">Date</label>
          <input className="input w-40" type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} />
        </div>
        <button className="btn" onClick={() => setAdding(true)}>
          <IconPlus size={14} className="mr-1 inline" />Add shift
        </button>
      </div>
      <div className="card overflow-x-auto p-2">
        {!shifts && !error ? <Spinner /> : error ? <ErrorText text={error} /> : !shifts?.length
          ? <Empty text="No shifts for this date." />
          : (
            <table className="w-full text-sm">
              <thead><tr>
                <th className="th">Date</th>
                <th className="th">Staff member</th>
                <th className="th">Role / Position</th>
                <th className="th text-center">Start</th>
                <th className="th text-center">End</th>
                <th className="th">Notes</th>
                <th />
              </tr></thead>
              <tbody>
                {shifts.map(s => (
                  <tr key={s.id} className="border-t border-black/5">
                    <td className="td whitespace-nowrap text-neutral-500 text-xs">{s.shift_date}</td>
                    <td className="td font-medium">
                      {s.staff_name}
                      {!s.user_id && <span className="ml-1 text-xs text-neutral-400">(external)</span>}
                    </td>
                    <td className="td"><span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">{ROLE_LABEL[s.staff_role] ?? s.staff_role}</span></td>
                    <td className="td text-center tabular-nums whitespace-nowrap">{s.start_time}</td>
                    <td className="td text-center tabular-nums whitespace-nowrap">{s.end_time}</td>
                    <td className="td text-neutral-500 text-xs">{s.notes ?? '—'}</td>
                    <td className="td text-right whitespace-nowrap">
                      <div className="flex justify-end gap-2">
                        <button className="btn-light text-xs" onClick={() => setEditing(s)}>
                          <IconEdit size={12} className="mr-1 inline" />Edit
                        </button>
                        <button className="btn-light text-xs text-red-600" onClick={() => runDelete(s.id)} disabled={deleting}>
                          {deleting ? <BtnSpinner /> : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
      {adding && <ShiftForm staff={staff} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
      {editing && <ShiftForm staff={staff} shift={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function ShiftForm({ staff, shift, onClose, onDone }: { staff: Person[]; shift?: Shift; onClose: () => void; onDone: () => void }) {
  const isEdit = !!shift;
  const today = new Date().toISOString().slice(0, 10);
  // external = no system account (security, cleaners, etc.)
  const [isExternal, setIsExternal] = useState(!shift?.user_id);
  const [f, setF] = useState({
    userId:    shift?.user_id ?? '',
    staffName: shift?.ext_name ?? '',
    staffRole: shift?.ext_role ?? '',
    shiftDate: shift?.shift_date ?? today,
    startTime: shift?.start_time?.slice(0, 5) ?? '08:00',
    endTime:   shift?.end_time?.slice(0, 5)   ?? '16:00',
    notes:     shift?.notes ?? '',
  });
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF(p => ({ ...p, [k]: e.target.value }));

  const [busy, run] = useBtn(async (ev: React.FormEvent) => {
    ev.preventDefault(); setError('');
    const body = isExternal
      ? { staffName: f.staffName, staffRole: f.staffRole, shiftDate: f.shiftDate, startTime: f.startTime, endTime: f.endTime, notes: f.notes }
      : { userId: f.userId, shiftDate: f.shiftDate, startTime: f.startTime, endTime: f.endTime, notes: f.notes };
    try {
      if (isEdit) await api(`/shifts/${shift!.id}`, { method: 'PATCH', body });
      else        await api('/shifts', { method: 'POST', body });
      onDone();
    } catch (e: any) { setError(e.message); }
  });

  const activeStaff = staff.filter(p => p.active && p.role !== 'MANAGER');

  return (
    <Modal title={isEdit ? 'Edit shift' : 'Add shift'} onClose={onClose}>
      <form onSubmit={run} className="space-y-3">
        {/* Staff type toggle */}
        <div className="flex rounded-lg border border-black/10 overflow-hidden text-sm">
          <button type="button"
            className={`flex-1 py-2 transition ${ !isExternal ? 'bg-neutral-900 text-white font-medium' : 'hover:bg-neutral-50 text-neutral-600'}`}
            onClick={() => setIsExternal(false)}>System account</button>
          <button type="button"
            className={`flex-1 py-2 transition ${ isExternal ? 'bg-neutral-900 text-white font-medium' : 'hover:bg-neutral-50 text-neutral-600'}`}
            onClick={() => setIsExternal(true)}>External (no account)</button>
        </div>

        {!isExternal ? (
          <Field label="Staff member *">
            <select className="input" required value={f.userId} onChange={set('userId')}>
              <option value="">— select —</option>
              {activeStaff.map(p => (
                <option key={p.id} value={p.id}>{p.name} — {ROLE_LABEL[p.role] ?? p.role}</option>
              ))}
            </select>
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Full name *">
              <input className="input" required value={f.staffName} onChange={set('staffName')} placeholder="e.g. Jean Pierre" />
            </Field>
            <Field label="Role / Position *">
              <select className="input" required value={f.staffRole} onChange={set('staffRole')}>
                <option value="">— select —</option>
                {SHIFT_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </Field>
          </div>
        )}

        <Field label="Date *">
          <input className="input" type="date" required value={f.shiftDate} onChange={set('shiftDate')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start time *">
            <input className="input" type="time" required value={f.startTime} onChange={set('startTime')} />
          </Field>
          <Field label="End time *">
            <input className="input" type="time" required value={f.endTime} onChange={set('endTime')} />
          </Field>
        </div>
        <Field label="Notes (optional)">
          <textarea className="input" rows={2} value={f.notes} onChange={set('notes')} />
        </Field>
        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>
          {busy ? <><BtnSpinner /> Saving…</> : isEdit ? 'Save changes' : 'Add shift'}
        </button>
      </form>
    </Modal>
  );
}

// ── Day-off schedule tab ─────────────────────────────────────────────────────
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface DayOffRow {
  id: string;
  user_id: string | null;
  staff_name: string;
  staff_role: string;
  days_off: number[];
  notes: string | null;
}

function DayOffTab({ staff }: { staff: Person[] }) {
  const { data, reload, error } = useLoad<DayOffRow[]>('/shifts/day-off');
  const [editing, setEditing] = useState<DayOffRow | null>(null);
  const [adding, setAdding] = useState(false);

  const [deleting, runDelete] = useBtn(async (id: string) => {
    if (!confirm('Remove this row?')) return;
    await api(`/shifts/day-off/${id}`, { method: 'DELETE' });
    reload();
  });

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-neutral-500">Weekly day-off schedule — which days each employee is off.</p>
        <button className="btn" onClick={() => setAdding(true)}>
          <IconPlus size={14} className="mr-1 inline" />Add row
        </button>
      </div>
      <div className="card overflow-x-auto p-2">
        {!data && !error ? <Spinner /> : error ? <ErrorText text={error} /> : !data?.length
          ? <Empty text="No day-off schedule yet. Add the first row." />
          : (
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="th">Employee</th>
                  <th className="th">Role</th>
                  {DAYS.map(d => <th key={d} className="th text-center w-10">{d}</th>)}
                  <th className="th">Notes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map(row => (
                  <tr key={row.id} className="border-t border-black/5">
                    <td className="td font-medium">
                      {row.staff_name}
                      {!row.user_id && <span className="ml-1 text-xs text-neutral-400">(ext)</span>}
                    </td>
                    <td className="td">
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">
                        {ROLE_LABEL[row.staff_role] ?? row.staff_role}
                      </span>
                    </td>
                    {[1,2,3,4,5,6,7].map(d => (
                      <td key={d} className="td text-center">
                        {row.days_off.includes(d)
                          ? <span className="inline-block h-4 w-4 rounded-full bg-red-400" title="Day off" />
                          : <span className="inline-block h-4 w-4 rounded-full bg-green-200" title="Working" />}
                      </td>
                    ))}
                    <td className="td text-neutral-500 text-xs">{row.notes ?? '—'}</td>
                    <td className="td text-right whitespace-nowrap">
                      <div className="flex justify-end gap-2">
                        <button className="btn-light text-xs" onClick={() => setEditing(row)}>
                          <IconEdit size={12} className="mr-1 inline" />Edit
                        </button>
                        <button className="btn-light text-xs text-red-600" onClick={() => runDelete(row.id)} disabled={deleting}>
                          {deleting ? <BtnSpinner /> : 'Remove'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
      {adding && <DayOffForm staff={staff} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
      {editing && <DayOffForm staff={staff} row={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function DayOffForm({ staff, row, onClose, onDone }: { staff: Person[]; row?: DayOffRow; onClose: () => void; onDone: () => void }) {
  const isEdit = !!row;
  const [isExternal, setIsExternal] = useState(!row?.user_id);
  const [userId, setUserId] = useState(row?.user_id ?? '');
  const [staffName, setStaffName] = useState(row?.staff_name ?? '');
  const [staffRole, setStaffRole] = useState(row?.staff_role ?? '');
  const [daysOff, setDaysOff] = useState<number[]>(row?.days_off ?? []);
  const [notes, setNotes] = useState(row?.notes ?? '');
  const [error, setError] = useState('');

  const toggleDay = (d: number) =>
    setDaysOff(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);

  const [busy, run] = useBtn(async (ev: React.FormEvent) => {
    ev.preventDefault(); setError('');
    try {
      const body = isExternal
        ? { staffName, staffRole, daysOff, notes }
        : { userId, daysOff, notes };
      await api('/shifts/day-off', { method: 'PUT', body });
      onDone();
    } catch (e: any) { setError(e.message); }
  });

  const activeStaff = staff.filter(p => p.active && p.role !== 'MANAGER');

  return (
    <Modal title={isEdit ? 'Edit day-off schedule' : 'Add day-off schedule'} onClose={onClose}>
      <form onSubmit={run} className="space-y-4">
        {/* Staff type toggle */}
        <div className="flex rounded-lg border border-black/10 overflow-hidden text-sm">
          <button type="button"
            className={`flex-1 py-2 transition ${!isExternal ? 'bg-neutral-900 text-white font-medium' : 'hover:bg-neutral-50 text-neutral-600'}`}
            onClick={() => setIsExternal(false)}>System account</button>
          <button type="button"
            className={`flex-1 py-2 transition ${isExternal ? 'bg-neutral-900 text-white font-medium' : 'hover:bg-neutral-50 text-neutral-600'}`}
            onClick={() => setIsExternal(true)}>External (no account)</button>
        </div>

        {!isExternal ? (
          <Field label="Staff member *">
            <select className="input" required value={userId} onChange={e => setUserId(e.target.value)}>
              <option value="">— select —</option>
              {activeStaff.map(p => (
                <option key={p.id} value={p.id}>{p.name} — {ROLE_LABEL[p.role] ?? p.role}</option>
              ))}
            </select>
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Full name *">
              <input className="input" required value={staffName} onChange={e => setStaffName(e.target.value)} placeholder="e.g. Jean Pierre" />
            </Field>
            <Field label="Role / Position *">
              <select className="input" required value={staffRole} onChange={e => setStaffRole(e.target.value)}>
                <option value="">— select —</option>
                {SHIFT_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </Field>
          </div>
        )}

        {/* Day checkboxes */}
        <Field label="Days off">
          <div className="flex gap-2 flex-wrap">
            {DAYS.map((label, i) => {
              const d = i + 1; // 1=Mon … 7=Sun
              const on = daysOff.includes(d);
              return (
                <button key={d} type="button"
                  onClick={() => toggleDay(d)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                    on ? 'border-red-400 bg-red-50 text-red-700' : 'border-black/10 bg-white text-neutral-600 hover:bg-neutral-50'
                  }`}>
                  {label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-neutral-400">Red = day off, unselected = working day.</p>
        </Field>

        <Field label="Notes (optional)">
          <textarea className="input" rows={2} value={notes} onChange={e => setNotes(e.target.value)} />
        </Field>

        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>
          {busy ? <><BtnSpinner /> Saving…</> : isEdit ? 'Save changes' : 'Add row'}
        </button>
      </form>
    </Modal>
  );
}

function AddPerson({ isAdmin, onClose, onDone }: { isAdmin: boolean; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', password: makePassword(), role: 'RECEPTION', businessName: '' });
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const [busy, runSubmit] = useBtn(async (e: FormEvent) => {
    e.preventDefault();
    try { await api('/users', { method: 'POST', body: f }); onDone(); }
    catch (err: any) { setError(err.message); }
  });

  return (
    <Modal title={isAdmin ? 'Add manager' : 'Add employee'} onClose={onClose}>
      <form onSubmit={runSubmit} className="space-y-3">
        <Field label="Full name"><input className="input" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Email"><input className="input" type="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label="Phone (optional)"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
        {isAdmin
          ? <Field label="Business name"><input className="input" required value={f.businessName} onChange={set('businessName')} /></Field>
          : <Field label="What will they do?">
              <select className="input" value={f.role} onChange={set('role')}>
                <option value="RECEPTION">Reception: orders, bookings, check-in and check-out</option>
                <option value="SALES">Services: waiter or waitress serving food and drinks</option>
                <option value="KITCHEN">Kitchen: chef or cook preparing food orders</option>
                <option value="STORE_MANAGER">Store Manager: manages housekeeping inventory</option>
              </select>
            </Field>}
        <Field label="Password (share it with them)">
          <div className="flex gap-2">
            <input className="input" required minLength={6} value={f.password} onChange={set('password')} />
            <button type="button" className="btn-light" onClick={() => setF({ ...f, password: makePassword() })}>New</button>
          </div>
        </Field>
        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Creating…</> : 'Create account'}</button>
      </form>
    </Modal>
  );
}

function EditPerson({ person, onClose, onDone }: { person: Person; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: person.name, email: person.email, phone: person.phone || '', role: person.role });
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const [busy, runSubmit] = useBtn(async (e: FormEvent) => {
    e.preventDefault();
    try { await api(`/users/${person.id}`, { method: 'PATCH', body: f }); onDone(); }
    catch (err: any) { setError(err.message); }
  });

  return (
    <Modal title="Edit employee" onClose={onClose}>
      <form onSubmit={runSubmit} className="space-y-3">
        <Field label="Full name"><input className="input" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Email"><input className="input" type="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label="Phone (optional)"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Role">
          <select className="input" value={f.role} onChange={set('role')}>
            <option value="RECEPTION">Reception: orders, bookings, check-in and check-out</option>
            <option value="SALES">Services: waiter or waitress serving food and drinks</option>
            <option value="KITCHEN">Kitchen: chef or cook preparing food orders</option>
            <option value="STORE_MANAGER">Store Manager: manages housekeeping inventory</option>
          </select>
        </Field>
        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Saving…</> : 'Save changes'}</button>
      </form>
    </Modal>
  );
}

function ResetPassword({ person, onClose }: { person: Person; onClose: () => void }) {
  const [password, setPassword] = useState(makePassword());
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const [busy, runSubmit] = useBtn(async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api(`/users/${person.id}`, { method: 'PATCH', body: { password } });
      setDone(true);
    } catch (err: any) { setError(err.message); }
  });

  return (
    <Modal title={`Reset password — ${person.name}`} onClose={onClose}>
      {done ? (
        <div className="space-y-3">
          <p className="text-sm text-green-700">✓ Password updated. Share the new password with {person.name}.</p>
          <div className="rounded-xl bg-neutral-100 px-4 py-3 font-mono text-sm font-semibold tracking-wide">{password}</div>
          <button className="btn-light w-full" onClick={onClose}>Close</button>
        </div>
      ) : (
          <form onSubmit={runSubmit} className="space-y-3">
          <p className="text-sm text-neutral-600">A new password will be set for <strong>{person.name}</strong>. Share it with them after saving.</p>
          <Field label="New password">
            <div className="flex gap-2">
              <input className="input" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="btn-light" onClick={() => setPassword(makePassword())}>New</button>
            </div>
          </Field>
          <ErrorText text={error} />
          <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Saving…</> : 'Set password'}</button>
          </form>
      )}
    </Modal>
  );
}
