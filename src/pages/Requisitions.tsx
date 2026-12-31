import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, ErrorText, Field, fmt, Modal, PageHead, Paginate, Spinner, useLoad, useBtn, BtnSpinner } from '../ui';
import { IconCheck } from '../Icons';

interface Requisition {
  id: string; category: string; description: string; amount: number;
  qty: number | null; unit_price: number | null;
  department: string; status: string;
  expense_date: string;
  created_at: string; created_by_name: string; created_by_role: string;
  approved_by_name: string | null; approved_at: string | null;
  rejected_by_name: string | null; rejected_at: string | null; reject_reason: string | null;
}

interface PagedResponse { data: Requisition[]; total: number; page: number; limit: number; }

const PAGE_SIZE = 50;
const DEPTS = ['BAR', 'KITCHEN', 'HOUSEKEEPING'];

export default function Requisitions() {
  const { user } = useAuth();
  const isManager = user!.role === 'MANAGER';
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const query = `/expenses?page=${page}&limit=${PAGE_SIZE}&excludeDepts=MANAGEMENT,RECEPTION`
    + (statusFilter ? `&status=${statusFilter}` : '')
    + (deptFilter ? `&department=${deptFilter}` : '');

  const { data: resp, reload, error } = useLoad<PagedResponse>(query);
  const rows = resp?.data ?? [];
  const totalPages = resp ? Math.ceil(resp.total / PAGE_SIZE) : 1;
  const pendingCount = (resp?.total ?? 0);

  const [approving, runApprove] = useBtn(async (id: string) => {
    setApprovingId(id);
    try { await api(`/expenses/${id}/approve`, { method: 'PATCH' }); reload(); }
    catch (e: any) { alert(e.message); }
    finally { setApprovingId(null); }
  });

  // Group by submitter name + department
  const groups: { key: string; name: string; dept: string; rows: Requisition[] }[] = [];
  for (const row of rows) {
    const key = `${row.created_by_name}__${row.department}`;
    let g = groups.find(g => g.key === key);
    if (!g) { g = { key, name: row.created_by_name, dept: row.department, rows: [] }; groups.push(g); }
    g.rows.push(row);
  }

  return (
    <>
      <PageHead
        title="Requisitions"
        hint={resp ? `${resp.total} total` : ''}
      />

      <div className="mb-4 flex flex-wrap gap-3 items-end">
        <select className="input w-36 text-sm" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="PENDING">Pending</option>
          <option value="">All statuses</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <select className="input w-40 text-sm" value={deptFilter} onChange={e => { setDeptFilter(e.target.value); setPage(1); }}>
          <option value="">All departments</option>
          {DEPTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>

      {!resp && !error ? <Spinner /> : error ? <ErrorText text={error} /> : !rows.length
        ? <Empty text={statusFilter === 'PENDING' ? 'No pending requisitions.' : 'No requisitions found.'} />
        : (
          <div className="space-y-5">
            {groups.map(g => {
              const groupTotal = g.rows.reduce((s, r) => s + r.amount, 0);
              const gPending = g.rows.filter(r => r.status === 'PENDING').length;
              return (
                <div key={g.key} className="card overflow-hidden">
                  {/* Group header */}
                  <div className="flex items-center justify-between px-4 py-3 bg-neutral-50 border-b border-black/5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{g.name}</span>
                      <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs text-neutral-600">{g.dept}</span>
                      {gPending > 0 && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 font-medium">
                          {gPending} pending
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-neutral-700">{fmt(groupTotal)}</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-black/5 text-neutral-500 text-xs">
                          <th className="th">Date</th>
                          <th className="th">Category</th>
                          <th className="th">Item / Description</th>
                          <th className="th text-center">Qty</th>
                          <th className="th text-right">Unit Price</th>
                          <th className="th text-right">Total</th>
                          <th className="th">Status</th>
                          <th className="th" />
                        </tr>
                      </thead>
                      <tbody>
                        {g.rows.map(r => (
                          <tr key={r.id} className="border-t border-black/5 hover:bg-neutral-50">
                            <td className="td whitespace-nowrap text-neutral-500 text-xs">{r.expense_date}</td>
                            <td className="td">
                              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">{r.category}</span>
                            </td>
                            <td className="td font-medium">{r.description}</td>
                            <td className="td text-center tabular-nums">{r.qty ?? '—'}</td>
                            <td className="td text-right tabular-nums">{r.unit_price ? fmt(r.unit_price) : '—'}</td>
                            <td className="td text-right font-semibold tabular-nums">{fmt(r.amount)}</td>
                            <td className="td">
                              <Badge s={r.status} />
                              {r.status === 'APPROVED' && r.approved_by_name && (
                                <div className="text-xs text-neutral-400 mt-0.5">{r.approved_by_name} · {r.approved_at}</div>
                              )}
                              {r.status === 'REJECTED' && r.reject_reason && (
                                <div className="text-xs text-red-500 mt-0.5" title={r.reject_reason}>
                                  {r.reject_reason.length > 35 ? r.reject_reason.slice(0, 35) + '…' : r.reject_reason}
                                </div>
                              )}
                            </td>
                            <td className="td text-right whitespace-nowrap">
                              {r.status === 'PENDING' && (
                                <div className="flex gap-1 justify-end">
                                  <button
                                    className="btn-light text-xs"
                                    onClick={() => runApprove(r.id)}
                                    disabled={approving && approvingId === r.id}
                                  >
                                    {approving && approvingId === r.id
                                      ? <BtnSpinner />
                                      : <><IconCheck size={12} className="inline mr-1" />Approve</>}
                                  </button>
                                  {isManager && (
                                    <button className="btn-light text-xs text-red-600" onClick={() => setRejectId(r.id)}>
                                      Reject
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
            <Paginate page={page} total={totalPages} onChange={p => setPage(p)} />
          </div>
        )}

      {rejectId && (
        <RejectModal id={rejectId} onClose={() => setRejectId(null)} onDone={() => { setRejectId(null); reload(); }} />
      )}
    </>
  );
}

function RejectModal({ id, onClose, onDone }: { id: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, run] = useBtn(async (ev: React.FormEvent) => {
    ev.preventDefault(); setError('');
    try { await api(`/expenses/${id}/reject`, { method: 'PATCH', body: { reason } }); onDone(); }
    catch (e: any) { setError(e.message); }
  });
  return (
    <Modal title="Reject requisition" onClose={onClose}>
      <form onSubmit={run} className="space-y-3">
        <Field label="Reason *">
          <input className="input" required value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain why this is rejected" />
        </Field>
        <ErrorText text={error} />
        <button className="btn w-full bg-red-600 hover:bg-red-700" disabled={busy}>
          {busy ? <><BtnSpinner /> Rejecting…</> : 'Reject'}
        </button>
      </form>
    </Modal>
  );
}
