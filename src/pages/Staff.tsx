import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, ErrorText, Field, Modal, PageHead, Paginate, Spinner, useLoad, usePaginate, useBtn, BtnSpinner } from '../ui';
import { IconEdit, IconKey, IconToggleOff, IconToggleOn, IconUserPlus } from '../Icons';

interface Person { id: string; name: string; email: string; phone: string | null; role: string; business_name: string | null; active: boolean }
const ROLE_LABEL: Record<string, string> = { MANAGER: 'Manager', RECEPTION: 'Reception', SALES: 'Sales (waiter / waitress)', KITCHEN: 'Kitchen (chef / cook)', STORE_MANAGER: 'Store Manager (housekeeping)' };
const makePassword = () => Math.random().toString(36).slice(2, 6) + Math.random().toString(36).slice(2, 6).toUpperCase() + '7';

export default function Staff() {
  const { user } = useAuth();
  const isAdmin = user!.role === 'SYSTEM_ADMIN';
  const { data, reload } = useLoad<Person[]>('/users');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [resetting, setResetting] = useState<Person | null>(null);
  const noun = isAdmin ? 'manager' : 'employee';
  const { slice, page, total: pages, setPage } = usePaginate(data || [], 15);

  const [toggling, runToggle] = useBtn(async (p: Person) => {
    await api(`/users/${p.id}`, { method: 'PATCH', body: { active: !p.active } });
    reload();
  });

  return (
    <>
      <PageHead
        title={isAdmin ? 'Managers' : 'Staff'}
        hint={isAdmin ? 'Create a manager account for each business.' : 'Create accounts for your reception and sales team.'}
        action={<button className="btn" onClick={() => setOpen(true)}><IconUserPlus size={15} className="mr-1 inline" />Add {noun}</button>}
      />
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
                  <td className="td"><Badge s={p.active ? 'PAID' : 'CANCELLED'} /></td>
                  <td className="td text-right">
                    <div className="flex justify-end gap-2">
                      {!isAdmin && <button className="btn-light" onClick={() => setEditing(p)}><IconEdit size={13} className="mr-1 inline" />Edit</button>}
                      {!isAdmin && <button className="btn-light" onClick={() => setResetting(p)}><IconKey size={13} className="mr-1 inline" />Reset password</button>}
                      <button className="btn-light" onClick={() => runToggle(p)} disabled={toggling}>
                        {p.active ? <IconToggleOn size={13} className="mr-1 inline text-green-600" /> : <IconToggleOff size={13} className="mr-1 inline text-neutral-400" />}
                        {toggling ? <BtnSpinner /> : p.active ? 'Turn off' : 'Turn on'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />
      {open && <AddPerson isAdmin={isAdmin} onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} />}
      {editing && <EditPerson person={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
      {resetting && <ResetPassword person={resetting} onClose={() => setResetting(null)} />}
    </>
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
                <option value="SALES">Sales: waiter or waitress selling food and drinks</option>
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
            <option value="SALES">Sales: waiter or waitress selling food and drinks</option>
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
