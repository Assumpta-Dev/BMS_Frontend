import { useEffect, useState } from 'react';
import { api } from '../api';
import { Empty, fmt, PageHead } from '../ui';

type Tab = 'summary' | 'daily' | 'payments' | 'stock' | 'occupancy' | 'audit';

const TABS: { key: Tab; label: string }[] = [
  { key: 'summary',   label: 'Summary' },
  { key: 'daily',     label: 'Daily' },
  { key: 'payments',  label: 'Payments' },
  { key: 'stock',     label: 'Stock Movements' },
  { key: 'occupancy', label: 'Occupancy' },
  { key: 'audit',     label: 'Audit Log' },
];

const METHOD: Record<string, string> = { CASH: 'Cash', MOMO: 'MoMo', PHONE: 'Phone', BANK: 'Bank' };

function useDateRange() {
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(today.slice(0, 7) + '-01');
  const [to, setTo] = useState(today);
  return { from, to, setFrom, setTo };
}

function DateFilter({ from, to, setFrom, setTo, onLoad }: { from: string; to: string; setFrom: (v: string) => void; setTo: (v: string) => void; onLoad: () => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <div className="flex items-center gap-2 text-sm"><label className="text-neutral-500">From</label><input className="input w-36" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
      <div className="flex items-center gap-2 text-sm"><label className="text-neutral-500">To</label><input className="input w-36" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
      <button className="btn" onClick={onLoad}>Load</button>
    </div>
  );
}

// ── SUMMARY ───────────────────────────────────────────────────────────────────
function SummaryTab() {
  const { from, to, setFrom, setTo } = useDateRange();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try { setData(await api(`/financial-reports/summary?from=${from}&to=${to}`)); }
    catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  return (
    <>
      <DateFilter from={from} to={to} setFrom={setFrom} setTo={setTo} onLoad={load} />
      {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {data && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: 'Sales revenue', value: data.salesRevenue, sub: `${data.salesCount} paid orders` },
            { label: 'Booking revenue', value: data.bookingRevenue },
            { label: 'Reservations & captain', value: data.reservationRevenue || 0 },
            { label: 'Total revenue', value: data.totalRevenue, accent: 'bg-indigo-50' },
            { label: 'Approved expenses', value: data.totalExpenses, accent: 'bg-red-50', sub: data.pendingExpenses > 0 ? `${fmt(data.pendingExpenses)} pending requisitions` : undefined },
            { label: 'Gross profit', value: data.grossProfit, accent: data.grossProfit >= 0 ? 'bg-green-50' : 'bg-red-50' },
          ].map(s => (
            <div key={s.label} className={`card ${s.accent || ''}`}>
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">{s.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{fmt(s.value)}</p>
              {s.sub && <p className="text-xs text-neutral-400">{s.sub}</p>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// ── DAILY ─────────────────────────────────────────────────────────────────────
function DailyTab() {
  const { from, to, setFrom, setTo } = useDateRange();
  const [data, setData] = useState<{ orders: any[]; expenses: any[] } | null>(null);
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try { setData(await api(`/financial-reports/daily?from=${from}&to=${to}`)); }
    catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  const revMap: Record<string, { revenue: number; orders: number }> = {};
  for (const r of data?.orders || []) revMap[r.day] = { revenue: r.revenue, orders: r.orders };
  const expMap: Record<string, number> = {};
  for (const e of data?.expenses || []) expMap[e.day] = e.expenses;
  const days = Array.from(new Set([...Object.keys(revMap), ...Object.keys(expMap)])).sort();

  return (
    <>
      <DateFilter from={from} to={to} setFrom={setFrom} setTo={setTo} onLoad={load} />
      {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {data && (
        <div className="card overflow-x-auto p-2">
          {!days.length ? <Empty text="No data for this period." /> : (
            <table className="w-full text-sm">
              <thead><tr>
                <th className="th">Date</th>
                <th className="th text-right">Entries</th>
                <th className="th text-right">Revenue</th>
                <th className="th text-right">Expenses</th>
                <th className="th text-right">Net</th>
              </tr></thead>
              <tbody>
                {days.map((d) => {
                  const rev = revMap[d]?.revenue || 0;
                  const orders = revMap[d]?.orders || 0;
                  const exp = expMap[d] || 0;
                  const net = rev - exp;
                  return (
                    <tr key={d} className="border-t border-black/5">
                      <td className="td">{d}</td>
                      <td className="td text-right tabular-nums">{orders}</td>
                      <td className="td text-right tabular-nums">{fmt(rev)}</td>
                      <td className="td text-right tabular-nums text-red-700">{fmt(exp)}</td>
                      <td className={`td text-right tabular-nums font-semibold ${net >= 0 ? 'text-green-700' : 'text-red-700'}`}>{fmt(net)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}

// ── PAYMENTS ──────────────────────────────────────────────────────────────────
function PaymentsTab() {
  const { from, to, setFrom, setTo } = useDateRange();
  const [data, setData] = useState<{ byMethod: any[]; outstanding: any } | null>(null);
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try { setData(await api(`/financial-reports/payments?from=${from}&to=${to}`)); }
    catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  return (
    <>
      <DateFilter from={from} to={to} setFrom={setFrom} setTo={setTo} onLoad={load} />
      {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card">
            <h3 className="mb-3 font-semibold">Payments by method</h3>
            {!data.byMethod.length ? <Empty text="No payments in this period." /> : (
              <table className="w-full text-sm">
                <thead><tr><th className="th">Method</th><th className="th text-right">Count</th><th className="th text-right">Total</th></tr></thead>
                <tbody>
                  {data.byMethod.map((m: any) => (
                    <tr key={m.method} className="border-t border-black/5">
                      <td className="td">{METHOD[m.method] || m.method}</td>
                      <td className="td text-right tabular-nums">{m.count}</td>
                      <td className="td text-right tabular-nums font-semibold">{fmt(m.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="card">
            <h3 className="mb-3 font-semibold">Outstanding balances</h3>
            <p className="text-3xl font-bold tabular-nums text-red-700">{fmt(data.outstanding.outstanding)}</p>
            <p className="mt-1 text-sm text-neutral-500">{data.outstanding.count} unpaid items</p>
            {data.outstanding.orders && (
              <div className="mt-3 space-y-1 border-t border-black/5 pt-2 text-xs text-neutral-600">
                <div className="flex justify-between"><span>Bar orders ({data.outstanding.orders.count})</span><span className="tabular-nums font-medium">{fmt(data.outstanding.orders.outstanding)}</span></div>
                <div className="flex justify-between"><span>Bookings ({data.outstanding.bookings.count})</span><span className="tabular-nums font-medium">{fmt(data.outstanding.bookings.outstanding)}</span></div>
                <div className="flex justify-between"><span>Reservations &amp; captain ({data.outstanding.reservations.count})</span><span className="tabular-nums font-medium">{fmt(data.outstanding.reservations.outstanding)}</span></div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ── STOCK MOVEMENTS ───────────────────────────────────────────────────────────
function StockTab() {
  const { from, to, setFrom, setTo } = useDateRange();
  const [data, setData] = useState<any[]>([]);
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try {
      const res = await api<any>(`/financial-reports/stock-movements?from=${from}&to=${to}`);
      setData(Array.isArray(res) ? res : res?.data || []);
    } catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  const TYPE_COLOR: Record<string, string> = {
    RECEIVED: 'text-green-700', SOLD: 'text-blue-700', CONSUMED: 'text-orange-700',
    WASTED: 'text-red-700', ADJUSTED: 'text-purple-700', TRANSFERRED: 'text-neutral-600',
  };

  return (
    <>
      <DateFilter from={from} to={to} setFrom={setFrom} setTo={setTo} onLoad={load} />
      {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="card overflow-x-auto p-2">
        {!data.length ? <Empty text="Load a date range to see stock movements." /> : (
          <table className="w-full text-sm">
            <thead><tr>
              <th className="th">Date</th>
              <th className="th">Item</th>
              <th className="th">Type</th>
              <th className="th text-right">Qty</th>
              <th className="th">Notes</th>
              <th className="th">By</th>
            </tr></thead>
            <tbody>
              {data.map((m: any) => (
                <tr key={m.id} className="border-t border-black/5">
                  <td className="td whitespace-nowrap text-xs text-neutral-500">{new Date(m.created_at).toLocaleDateString()}</td>
                  <td className="td font-medium">{m.item_name}</td>
                  <td className={`td font-semibold text-xs ${TYPE_COLOR[m.movement_type] || ''}`}>{m.movement_type}</td>
                  <td className="td text-right tabular-nums">{m.qty > 0 ? `+${m.qty}` : m.qty}</td>
                  <td className="td text-neutral-500 text-xs">{m.notes || '—'}</td>
                  <td className="td text-neutral-500 text-xs">{m.created_by_name || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

// ── OCCUPANCY ─────────────────────────────────────────────────────────────────
function OccupancyTab() {
  const { from, to, setFrom, setTo } = useDateRange();
  const [data, setData] = useState<{ bookings: any[]; rooms: any } | null>(null);
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try { setData(await api(`/financial-reports/occupancy?from=${from}&to=${to}`)); }
    catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  return (
    <>
      <DateFilter from={from} to={to} setFrom={setFrom} setTo={setTo} onLoad={load} />
      {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card">
            <h3 className="mb-3 font-semibold">Bookings by status</h3>
            <table className="w-full text-sm">
              <thead><tr><th className="th">Status</th><th className="th text-right">Count</th><th className="th text-right">Revenue</th></tr></thead>
              <tbody>
                {data.bookings.map((b: any) => (
                  <tr key={b.status} className="border-t border-black/5">
                    <td className="td">{b.status}</td>
                    <td className="td text-right tabular-nums">{b.count}</td>
                    <td className="td text-right tabular-nums">{fmt(b.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.rooms && (
            <div className="card">
              <h3 className="mb-3 font-semibold">Room status now</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Total rooms</span><span className="font-bold">{data.rooms.total}</span></div>
                <div className="flex justify-between text-green-700"><span>Occupied</span><span className="font-bold">{data.rooms.occupied}</span></div>
                <div className="flex justify-between text-blue-700"><span>Available</span><span className="font-bold">{data.rooms.available}</span></div>
                {data.rooms.total > 0 && (
                  <div className="mt-2 h-3 w-full rounded-full bg-neutral-200">
                    <div className="h-3 rounded-full bg-green-500 transition-all" style={{ width: `${(data.rooms.occupied / data.rooms.total) * 100}%` }} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

// ── AUDIT LOG ─────────────────────────────────────────────────────────────────
function AuditTab() {
  const { from, to, setFrom, setTo } = useDateRange();
  const [data, setData] = useState<any[]>([]);
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try {
      const res = await api<any>(`/financial-reports/audit?from=${from}&to=${to}`);
      setData(Array.isArray(res) ? res : res?.data || []);
    } catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  return (
    <>
      <DateFilter from={from} to={to} setFrom={setFrom} setTo={setTo} onLoad={load} />
      {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="card overflow-x-auto p-2">
        {!data.length ? <Empty text="Load a date range to see the audit log." /> : (
          <table className="w-full text-sm">
            <thead><tr>
              <th className="th">Time</th>
              <th className="th">User</th>
              <th className="th">Action</th>
              <th className="th">Entity</th>
              <th className="th">Detail</th>
            </tr></thead>
            <tbody>
              {data.map((l: any) => (
                <tr key={l.id} className="border-t border-black/5">
                  <td className="td whitespace-nowrap text-xs text-neutral-500">{new Date(l.created_at).toLocaleString()}</td>
                  <td className="td">{l.user_name || '—'}</td>
                  <td className="td font-semibold text-xs">{l.action}</td>
                  <td className="td text-xs text-neutral-500">{l.entity}{l.entity_id ? ` #${l.entity_id.slice(0, 8)}` : ''}</td>
                  <td className="td text-xs text-neutral-400">{l.detail ? JSON.stringify(l.detail) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

// ── MAIN ──────────────────────────────────────────────────────────────────────
export default function FinancialReports() {
  const [tab, setTab] = useState<Tab>('summary');

  return (
    <>
      <PageHead title="Financial Reports" hint="Manager-only financial and operational reports." />
      <div className="mb-5 flex flex-wrap gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5 w-fit">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${tab === t.key ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'summary'   && <SummaryTab />}
      {tab === 'daily'     && <DailyTab />}
      {tab === 'payments'  && <PaymentsTab />}
      {tab === 'stock'     && <StockTab />}
      {tab === 'occupancy' && <OccupancyTab />}
      {tab === 'audit'     && <AuditTab />}
    </>
  );
}
