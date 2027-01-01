import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, day, Empty, fmt, PageHead, Paginate, Spinner, useLoad, usePaginate, when, useBtn, BtnSpinner } from '../ui';
import { IconKitchen, IconRefresh, IconCaptain, IconBell } from '../Icons';

interface TicketItem { id: string; name: string; qty: number; notes: string | null; status: string }
interface Ticket {
  id: string; department: string; status: string; notes: string | null;
  created_at: string; accepted_at: string | null; ready_at: string | null;
  order_number: string; table_no: string | null; customer: string | null;
  items: TicketItem[];
}
interface ResRow {
  id: string; number: string; reservation_date: string;
  guest_name: string; guest_surname: string | null;
  activity: string | null; status: string; total: number;
  created_at: string; created_by_name: string;
  items: { name: string; qty: number; unit_price: number; line_total: number }[];
}

const STATUS_NEXT: Record<string, { label: string; next: string }> = {
  NEW:       { label: 'Accept',     next: 'ACCEPTED'  },
  ACCEPTED:  { label: 'Start',      next: 'PREPARING' },
  PREPARING: { label: 'Mark ready', next: 'READY'     },
  READY:     { label: 'Served',     next: 'SERVED'    },
};

const STATUS_COLOR: Record<string, string> = {
  NEW:       'border-l-amber-400',
  ACCEPTED:  'border-l-blue-400',
  PREPARING: 'border-l-orange-400',
  READY:     'border-l-green-500',
};

const CAP_COLOR: Record<string, string> = {
  PENDING:   'bg-amber-100 text-amber-800',
  APPROVED:  'bg-green-100 text-green-800',
  CONFIRMED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-800',
};

type Tab = 'captain' | 'tickets';

export default function Kitchen() {
  const [tab, setTab] = useState<Tab>('captain');
  return (
    <>
      <PageHead title="Kitchen" hint="Captain orders and food preparation tickets. Drink (bar) orders remain in Services." />
      <div className="mb-5 flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5 w-fit">
        <button onClick={() => setTab('captain')}
          className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${tab === 'captain' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
          <IconCaptain size={14} />Captain Orders
        </button>
        <button onClick={() => setTab('tickets')}
          className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${tab === 'tickets' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
          <IconKitchen size={14} />Food Tickets
        </button>
      </div>
      {tab === 'captain' ? <CaptainOrdersView /> : <TicketsView />}
    </>
  );
}

function TicketsView() {
  const { data, loading, reload } = useLoad<Ticket[]>('/kitchen/tickets?department=KITCHEN');
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [, runAdvance] = useBtn(async (ticket: Ticket) => {
    const next = STATUS_NEXT[ticket.status]?.next;
    if (!next) return;
    setAdvancingId(ticket.id); setError('');
    try {
      await api(`/kitchen/tickets/${ticket.id}/status`, { method: 'PATCH', body: { status: next } });
      reload();
    } catch (e: any) { setError(e.message); }
    finally { setAdvancingId(null); }
  });

  const grouped: Record<string, Ticket[]> = { NEW: [], ACCEPTED: [], PREPARING: [], READY: [] };
  for (const t of data || []) if (grouped[t.status]) grouped[t.status].push(t);

  const cols = [
    { key: 'NEW',       label: 'New',       color: 'text-amber-700' },
    { key: 'ACCEPTED',  label: 'Accepted',  color: 'text-blue-700' },
    { key: 'PREPARING', label: 'Preparing', color: 'text-orange-700' },
    { key: 'READY',     label: 'Ready',     color: 'text-green-700' },
  ];

  return (
    <>
      <div className="mb-4 flex justify-end">
        <button className="btn-light" onClick={reload}><IconRefresh size={14} className="inline mr-1" />Refresh</button>
      </div>
      {error && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {loading ? <Spinner /> : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {cols.map(({ key, label, color }) => (
              <div key={key}>
                <div className="mb-2 flex items-center gap-2">
                  <IconKitchen size={14} className={color} />
                  <h2 className={`font-semibold ${color}`}>{label}</h2>
                  <span className="ml-auto rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-medium">{grouped[key].length}</span>
                </div>
                <div className="space-y-3">
                  {!grouped[key].length && <p className="rounded-2xl bg-white/60 py-6 text-center text-sm text-neutral-400">No tickets</p>}
                  {grouped[key].map((t) => (
                    <div key={t.id} className={`rounded-2xl border-l-4 bg-white p-4 shadow-sm ${STATUS_COLOR[t.status]}`}>
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm">{t.order_number}</p>
                          <p className="text-xs text-neutral-500">
                            {t.table_no ? `Table ${t.table_no}` : t.customer || '—'} · {when(t.created_at)}
                          </p>
                        </div>
                        <Badge s={t.status} />
                      </div>
                      <ul className="mb-3 space-y-1">
                        {t.items.filter(i => i.status !== 'CANCELLED').map((i) => (
                          <li key={i.id} className="flex items-baseline gap-2 text-sm">
                            <span className="font-bold tabular-nums text-neutral-800">{i.qty}×</span>
                            <span>{i.name}</span>
                            {i.notes && <span className="text-xs text-neutral-400 italic">({i.notes})</span>}
                          </li>
                        ))}
                      </ul>
                      {STATUS_NEXT[t.status] && (
                        <button
                          className="btn w-full rounded-xl py-2 text-sm disabled:opacity-50"
                          disabled={advancingId === t.id}
                          onClick={() => runAdvance(t)}
                        >
                          {advancingId === t.id ? <BtnSpinner /> : STATUS_NEXT[t.status].label}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {!data?.length && <Empty text="No active tickets. Orders will appear here automatically." />}
        </>
      )}
    </>
  );
}

function CaptainOrdersView() {
  const { data, loading, reload } = useLoad<ResRow[]>('/reservations?type=CAPTAIN');
  const [openId, setOpenId] = useState<string | null>(null);
  const open = data?.find(r => r.id === openId) ?? null;
  const { slice, page, total: pages, setPage } = usePaginate(data || []);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <button className="btn-light" onClick={reload}><IconRefresh size={14} className="inline mr-1" />Refresh</button>
      </div>
      <div className="card overflow-x-auto p-2">
        {loading ? <Spinner /> : !data?.length ? <Empty text="No captain orders yet." /> : (
          <table className="w-full text-sm">
            <thead><tr>
              <th className="th">No.</th>
              <th className="th">Client</th>
              <th className="th">Date</th>
              <th className="th">Activity</th>
              <th className="th">Status</th>
              <th className="th text-right">Total</th>
            </tr></thead>
            <tbody>
              {slice.map((r) => (
                <tr key={r.id} onClick={() => setOpenId(r.id)} className="cursor-pointer border-t border-black/5 hover:bg-black/[0.03]">
                  <td className="td font-medium">{r.number}<div className="text-xs font-normal text-neutral-500">{when(r.created_at)}</div></td>
                  <td className="td font-medium">{r.guest_name}{r.guest_surname ? ` ${r.guest_surname}` : ''}</td>
                  <td className="td whitespace-nowrap">{day(r.reservation_date)}</td>
                  <td className="td text-neutral-500">{r.activity || '—'}</td>
                  <td className="td"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${CAP_COLOR[r.status] || 'bg-neutral-100'}`}>{r.status}</span></td>
                  <td className="td text-right tabular-nums">{fmt(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />
      {open && (
        <CaptainOrderDetail order={open} onClose={() => setOpenId(null)} onChanged={reload} />
      )}
    </>
  );
}

function CaptainOrderDetail({ order: o, onClose, onChanged }: { order: ResRow; onClose: () => void; onChanged: () => void }) {
  const { data: full, loading } = useLoad<ResRow>(`/reservations/${o.id}`);
  const [notified, setNotified] = useState(false);
  const [status, setStatus] = useState(o.status);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const items = full?.items ?? [];
  const [approving, runApprove] = useBtn(async () => {
    setError('');
    try {
      await api(`/reservations/${o.id}/approve`, { method: 'POST' });
      setStatus('APPROVED');
      onChanged();
    } catch (e: any) { setError(e.message); }
  });
  const [notifying, runNotify] = useBtn(async () => {
    setError('');
    try {
      await api(`/reservations/${o.id}/notify-ready`, { method: 'POST' });
      setNotified(true);
    } catch (e: any) { setError(e.message); }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-[#f4f5f7] p-6 sm:rounded-3xl sm:max-w-lg" onClick={e => e.stopPropagation()}>

        {/* Header — business name + phone */}
        <div className="mb-1 text-center">
          <p className="text-base font-bold uppercase tracking-wide">{user?.businessName || 'Business'}</p>
          {user?.businessPhone && <p className="text-xs text-neutral-600">TEL: {user.businessPhone}</p>}
        </div>

        {/* Order number + date row */}
        <div className="mb-3 flex items-center justify-between border-b border-black/20 pb-2">
          <p className="text-sm font-bold uppercase tracking-widest">Captain Order N°: {o.number}</p>
          <p className="text-xs text-neutral-600">Date: {day(o.reservation_date)}</p>
        </div>

        {/* Client row */}
        <div className="mb-3 flex items-center gap-2 border-b border-black/10 pb-2">
          <p className="text-sm">Client: <span className="font-semibold">{o.guest_name}{o.guest_surname ? ` ${o.guest_surname}` : ''}</span></p>
          {o.activity && <p className="ml-auto text-xs text-neutral-500">{o.activity}</p>}
        </div>

        {loading ? <Spinner /> : (
          <table className="w-full border-collapse border border-black/30 text-sm">
            <thead>
              <tr className="border border-black/30">
                <th className="border border-black/30 px-2 py-1.5 text-center w-12">Qty</th>
                <th className="border border-black/30 px-2 py-1.5 text-left">Description</th>
                <th className="border border-black/30 px-2 py-1.5 text-right w-24">U.Price</th>
                <th className="border border-black/30 px-2 py-1.5 text-right w-24">T.Price</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i, k) => (
                <tr key={k} className="border border-black/30">
                  <td className="border border-black/30 px-2 py-2 text-center tabular-nums">{i.qty}</td>
                  <td className="border border-black/30 px-2 py-2">{i.name}</td>
                  <td className="border border-black/30 px-2 py-2 text-right tabular-nums">{Math.round(i.unit_price).toLocaleString()}</td>
                  <td className="border border-black/30 px-2 py-2 text-right tabular-nums">{Math.round(i.line_total).toLocaleString()}</td>
                </tr>
              ))}
              <tr className="border border-black/30 font-bold">
                <td colSpan={3} className="border border-black/30 px-2 py-2 text-right uppercase tracking-wide">Total</td>
                <td className="border border-black/30 px-2 py-2 text-right tabular-nums">{fmt(o.total)}</td>
              </tr>
            </tbody>
          </table>
        )}

        {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

        {status === 'PENDING' && (
          <button
            onClick={runApprove}
            disabled={approving}
            className="mt-4 btn-light w-full disabled:opacity-60"
          >
            {approving ? <><BtnSpinner /> Approving…</> : 'Approve captain order'}
          </button>
        )}

        <button
          onClick={runNotify}
          disabled={notified || notifying || status === 'CANCELLED'}
          className="mt-2 btn w-full disabled:opacity-60"
        >
          <IconBell size={15} className="mr-1 inline" />
          {notified ? 'Services notified' : notifying ? <><BtnSpinner /> Notifying…</> : 'Notify services — order ready for pickup'}
        </button>

        <button onClick={onClose} className="mt-2 w-full rounded-full py-2 text-sm text-neutral-500 hover:bg-black/5">Close</button>
      </div>
    </div>
  );
}
