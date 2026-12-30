import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, ErrorText, Field, fmt, METHOD, Modal, PageHead, Paginate, Spinner, useLoad, useBtn, BtnSpinner } from '../ui';
import { IconPlus, IconCheck, IconDelete } from '../Icons';

interface Expense {
  id: string; category: string; description: string; amount: number;
  qty: number | null; unit_price: number | null;
  department: string; status: string;
  expense_date: string; payment_method: string | null; reference: string | null;
  created_at: string; created_by_name: string; created_by_role: string;
  approved_by_name: string | null; approved_at: string | null;
  rejected_by_name: string | null; rejected_at: string | null; reject_reason: string | null;
}

interface PagedResponse { data: Expense[]; total: number; page: number; limit: number; }

const CATEGORIES = ['GENERAL', 'FOOD & SUPPLIES', 'UTILITIES', 'MAINTENANCE', 'SALARIES', 'TRANSPORT', 'OTHER'];
// MANAGER and RECEPTION → direct expense (auto-APPROVED)
// SALES, KITCHEN, STORE_MANAGER → requisition (PENDING, needs manager approval)
const REQUISITION_ROLES = new Set(['SALES', 'KITCHEN', 'STORE_MANAGER']);
const PAGE_SIZE = 20;

export default function Expenses() {
  const { user } = useAuth();
  const isManager = user!.role === 'MANAGER';
  const isRequisitionUser = REQUISITION_ROLES.has(user!.role);
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(today.slice(0, 7) + '-01');
  const [to, setTo] = useState(today);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [rejectId, setRejectId] = useState<string | null>(null);

  // Requisition users: no date filter — show all their own submissions
  const query = isRequisitionUser
    ? `/expenses?page=${page}&limit=${PAGE_SIZE}`
    : `/expenses?from=${from}&to=${to}&page=${page}&limit=${PAGE_SIZE}${statusFilter ? `&status=${statusFilter}` : ''}`;
  const { data: resp, reload, error } = useLoad<PagedResponse>(query);

  const rows = resp?.data ?? [];
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const pending = rows.filter(e => e.status === 'PENDING').length;
  const totalPages = resp ? Math.ceil(resp.total / PAGE_SIZE) : 1;

  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approving, runApprove] = useBtn(async (id: string) => {
    setApprovingId(id);
    try { await api(`/expenses/${id}/approve`, { method: 'PATCH' }); reload(); }
    catch (e: any) { alert(e.message); }
    finally { setApprovingId(null); }
  });

  return (
    <>
      <PageHead
        title={isRequisitionUser ? 'Requisitions' : 'Expenses'}
        hint={resp ? `${fmt(total)} shown · ${resp.total} total · ${pending} pending` : ''}
        action={
          <button className="btn" onClick={() => setAdding(true)}>
            <IconPlus size={14} className="inline mr-1" />
            {isRequisitionUser ? 'New requisition' : 'Add expense'}
          </button>
        }
      />

      {/* Filters — only for manager/reception who use date ranges */}
      {!isRequisitionUser && (
        <div className="mb-4 flex flex-wrap gap-3 items-end">
          <div className="flex items-center gap-2 text-sm">
            <label className="text-neutral-500">From</label>
            <input className="input w-36" type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }} />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <label className="text-neutral-500">To</label>
            <input className="input w-36" type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1); }} />
          </div>
          {isManager && (
            <select className="input w-36 text-sm" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          )}
        </div>
      )}

      <div className="card overflow-x-auto p-2">
        {!resp && !error ? <Spinner /> : error ? <ErrorText text={error} /> : !rows.length ? <Empty text={isRequisitionUser ? 'No requisitions yet.' : 'No expenses for this period.'} /> : (
          <>
            <table className="w-full text-sm">
              <thead><tr>
                <th className="th">Date</th>
                <th className="th">Dept</th>
                <th className="th">Category</th>
                <th className="th">Description</th>
                <th className="th">By</th>
                {isManager && <th className="th">Qty × Price</th>}
                <th className="th text-right">Amount</th>
                {(isRequisitionUser || isManager) && <th className="th">Status</th>}
                {isManager && <th />}
              </tr></thead>
              <tbody>
                {rows.map(e => (
                  <tr key={e.id} className="border-t border-black/5">
                    <td className="td whitespace-nowrap">{e.expense_date}</td>
                    <td className="td"><span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">{e.department}</span></td>
                    <td className="td"><span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">{e.category}</span></td>
                    <td className="td">{e.description}</td>
                    <td className="td text-neutral-500 whitespace-nowrap">{e.created_by_name}</td>
                    {isManager && (
                      <td className="td text-neutral-500 whitespace-nowrap text-xs">
                        {e.qty && e.unit_price ? `${e.qty} × ${fmt(e.unit_price)}` : '—'}
                      </td>
                    )}
                    <td className="td text-right font-semibold tabular-nums">{fmt(e.amount)}</td>
                    {(isRequisitionUser || isManager) && (
                      <td className="td">
                        {(isRequisitionUser || (isManager && e.department !== 'MANAGEMENT' && e.department !== 'RECEPTION')) ? (
                          <>
                            <Badge s={e.status} />
                            {e.status === 'APPROVED' && e.approved_by_name && (
                              <div className="text-xs text-neutral-400 mt-0.5">{e.approved_by_name} · {e.approved_at}</div>
                            )}
                            {e.status === 'REJECTED' && e.reject_reason && (
                              <div className="text-xs text-red-500 mt-0.5" title={e.reject_reason}>
                                {e.reject_reason.length > 30 ? e.reject_reason.slice(0, 30) + '…' : e.reject_reason}
                              </div>
                            )}
                          </>
                        ) : null}
                      </td>
                    )}
                    {isManager && (
                      <td className="td text-right whitespace-nowrap">
                        {e.status === 'PENDING' && (
                          <div className="flex gap-1 justify-end">
                            <button className="btn-light text-xs" onClick={() => runApprove(e.id)} disabled={approving && approvingId === e.id}>
                              {approving && approvingId === e.id ? <BtnSpinner /> : <><IconCheck size={12} className="inline mr-1" />Approve</>}
                            </button>
                            <button className="btn-light text-xs text-red-600" onClick={() => setRejectId(e.id)}>
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                <tr className="border-t-2 border-neutral-300 bg-neutral-50 font-bold">
                  <td colSpan={isManager ? 6 : isRequisitionUser ? 5 : 4} className="td text-right">Expense total</td>
                  <td className="td text-right tabular-nums">{fmt(total)}</td>
                  <td colSpan={isManager ? 2 : 1} />
                </tr>
              </tbody>
            </table>
            <Paginate page={page} total={totalPages} onChange={p => setPage(p)} />
          </>
        )}
      </div>

      {adding && isRequisitionUser && (
        <RequisitionForm
          onClose={() => setAdding(false)}
          onDone={() => { setAdding(false); reload(); }}
        />
      )}
      {adding && !isRequisitionUser && (
        <ExpenseForm
          onClose={() => setAdding(false)}
          onDone={() => { setAdding(false); reload(); }}
        />
      )}
      {rejectId && (
        <RejectExpense
          id={rejectId}
          onClose={() => setRejectId(null)}
          onDone={() => { setRejectId(null); reload(); }}
        />
      )}
    </>
  );
}

// ── Expense form: MANAGER / RECEPTION — single direct expense ────────────────
function ExpenseForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ category: 'GENERAL', description: '', amount: '', expenseDate: today, paymentMethod: '', reference: '' });
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF(p => ({ ...p, [k]: e.target.value }));

  const [busy, runSubmit] = useBtn(async (ev: React.FormEvent) => {
    ev.preventDefault(); setError('');
    try { await api('/expenses', { method: 'POST', body: f }); onDone(); }
    catch (e: any) { setError(e.message); }
  });

  return (
    <Modal title="Record expense" onClose={onClose}>
      <form onSubmit={runSubmit} className="space-y-3">
        <Field label="Category">
          <select className="input" value={f.category} onChange={set('category')}>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Description *">
          <input className="input" required value={f.description} onChange={set('description')} />
        </Field>
        <Field label="Amount (RWF) *">
          <input className="input" type="number" min="1" required value={f.amount} onChange={set('amount')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date *">
            <input className="input" type="date" required value={f.expenseDate} onChange={set('expenseDate')} />
          </Field>
          <Field label="Payment method">
            <select className="input" value={f.paymentMethod} onChange={set('paymentMethod')}>
              <option value="">— optional —</option>
              {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Reference (optional)">
            <input className="input" value={f.reference} onChange={set('reference')} />
          </Field>
        </div>
        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Saving…</> : 'Save expense'}</button>
      </form>
    </Modal>
  );
}

// ── Requisition form: SALES / KITCHEN / STORE_MANAGER — multi-item table ─────
type ReqLine = { description: string; category: string; qty: string; unitPrice: string };
const emptyLine = (): ReqLine => ({ description: '', category: 'GENERAL', qty: '', unitPrice: '' });

function RequisitionForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [lines, setLines] = useState<ReqLine[]>([emptyLine()]);
  const [error, setError] = useState('');

  const setLine = (i: number, k: keyof ReqLine, v: string) =>
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  const addLine = () => setLines(prev => [...prev, emptyLine()]);
  const removeLine = (i: number) => setLines(prev => prev.length === 1 ? prev : prev.filter((_, idx) => idx !== i));

  const grandTotal = lines.reduce((s, l) => {
    const q = Number(l.qty); const p = Number(l.unitPrice);
    return s + (q > 0 && p > 0 ? q * p : 0);
  }, 0);

  const [busy, runSubmit] = useBtn(async (ev: React.FormEvent) => {
    ev.preventDefault(); setError('');
    try {
      await api('/expenses', { method: 'POST', body: { items: lines } });
      onDone();
    } catch (e: any) { setError(e.message); }
  });

  return (
    <Modal title="Submit requisition" onClose={onClose} wide>
      <form onSubmit={runSubmit} className="space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/10">
                <th className="pb-2 text-left font-medium text-neutral-500">#</th>
                <th className="pb-2 text-left font-medium text-neutral-500">Item / description *</th>
                <th className="pb-2 text-left font-medium text-neutral-500">Category</th>
                <th className="pb-2 text-left font-medium text-neutral-500">Qty *</th>
                <th className="pb-2 text-left font-medium text-neutral-500">Unit price *</th>
                <th className="pb-2 text-right font-medium text-neutral-500">Total</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => {
                const lineTotal = Number(l.qty) > 0 && Number(l.unitPrice) > 0 ? Number(l.qty) * Number(l.unitPrice) : null;
                return (
                  <tr key={i} className="border-b border-black/5">
                    <td className="py-1.5 pr-2 text-neutral-400 text-xs">{i + 1}</td>
                    <td className="py-1.5 pr-2">
                      <input
                        className="input w-full min-w-[140px]"
                        required
                        placeholder="e.g. Sugar 1kg"
                        value={l.description}
                        onChange={e => setLine(i, 'description', e.target.value)}
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <select className="input" value={l.category} onChange={e => setLine(i, 'category', e.target.value)}>
                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        className="input w-20"
                        type="number" min="1" required
                        placeholder="0"
                        value={l.qty}
                        onChange={e => setLine(i, 'qty', e.target.value)}
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        className="input w-28"
                        type="number" min="1" required
                        placeholder="0"
                        value={l.unitPrice}
                        onChange={e => setLine(i, 'unitPrice', e.target.value)}
                      />
                    </td>
                    <td className="py-1.5 pr-2 text-right tabular-nums font-medium whitespace-nowrap">
                      {lineTotal !== null ? fmt(lineTotal) : '—'}
                    </td>
                    <td className="py-1.5">
                      <button type="button" onClick={() => removeLine(i)} className="rounded-full p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500" disabled={lines.length === 1}>
                        <IconDelete size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5} className="pt-3 text-right text-sm font-semibold">Grand total</td>
                <td className="pt-3 text-right tabular-nums font-bold">{fmt(grandTotal)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        <button type="button" onClick={addLine} className="btn-light text-sm">
          <IconPlus size={13} className="inline mr-1" />Add item
        </button>

        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Submitting…</> : 'Submit for approval'}</button>
      </form>
    </Modal>
  );
}

function RejectExpense({ id, onClose, onDone }: { id: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const [busy, runSubmit] = useBtn(async (ev: React.FormEvent) => {
    ev.preventDefault(); setError('');
    try {
      await api(`/expenses/${id}/reject`, { method: 'PATCH', body: { reason } });
      onDone();
    } catch (e: any) { setError(e.message); }
  });

  return (
    <Modal title="Reject requisition" onClose={onClose}>
      <form onSubmit={runSubmit} className="space-y-3">
        <Field label="Reason *">
          <input className="input" required value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain why this is rejected" />
        </Field>
        <ErrorText text={error} />
        <button className="btn w-full bg-red-600 hover:bg-red-700" disabled={busy}>{busy ? <><BtnSpinner /> Rejecting…</> : 'Reject'}</button>
      </form>
    </Modal>
  );
}
