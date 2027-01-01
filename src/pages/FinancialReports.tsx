import { useEffect, useState } from 'react';
import { api } from '../api';
import { Empty, fmt, PageHead, Paginate } from '../ui';
import { getDatePresets } from '../DailyPeriodCard';

type Tab = 'summary' | 'daily' | 'payments' | 'stock' | 'occupancy';

const TABS: { key: Tab; label: string }[] = [
  { key: 'summary',   label: 'Summary' },
  { key: 'daily',     label: 'Daily' },
  { key: 'payments',  label: 'Payments' },
  { key: 'stock',     label: 'Stock Movements' },
  { key: 'occupancy', label: 'Occupancy' },
];

const METHOD: Record<string, string> = { CASH: 'Cash', MOMO: 'MoMo', PHONE: 'Phone', BANK: 'Bank' };

function useDateRange() {
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(today.slice(0, 7) + '-01');
  const [to, setTo] = useState(today);
  return { from, to, setFrom, setTo };
}

function DateFilter({ from, to, setFrom, setTo, onLoad }: { from: string; to: string; setFrom: (v: string) => void; setTo: (v: string) => void; onLoad: (f?: string, t?: string) => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <div className="flex items-center gap-2 text-sm">
        <label className="text-neutral-500">From</label>
        <input className="input w-36" type="date" value={from} onChange={e => { const v = e.target.value; setFrom(v); if (v && to && v <= to) onLoad(v, to); }} />
      </div>
      <div className="flex items-center gap-2 text-sm">
        <label className="text-neutral-500">To</label>
        <input className="input w-36" type="date" value={to} onChange={e => { const v = e.target.value; setTo(v); if (from && v && from <= v) onLoad(from, v); }} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {getDatePresets().map((p) => (
          <button key={p.key} type="button" onClick={() => { setFrom(p.f); setTo(p.t); onLoad(p.f, p.t); }}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${from === p.f && to === p.t ? 'bg-neutral-900 text-white ring-neutral-900' : 'bg-white text-neutral-600 ring-black/10 hover:bg-black/5'}`}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── SUMMARY ───────────────────────────────────────────────────────────────────
function SummaryTab() {
  const { from, to, setFrom, setTo } = useDateRange();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');

  async function load(f = from, t = to) {
    setErr('');
    try { setData(await api(`/financial-reports/summary?from=${f}&to=${t}`)); }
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

  async function load(f = from, t = to) {
    setErr('');
    try { setData(await api(`/financial-reports/daily?from=${f}&to=${t}`)); }
    catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  const revMap: Record<string, { ordersRev: number; bookingsRev: number; reservationsRev: number; revenue: number; orders: number }> = {};
  for (const r of data?.orders || []) {
    revMap[r.day] = {
      ordersRev: r.orders_rev ?? 0,
      bookingsRev: r.bookings_rev ?? 0,
      reservationsRev: r.reservations_rev ?? 0,
      revenue: r.revenue,
      orders: r.orders,
    };
  }
  const expMap: Record<string, number> = {};
  for (const e of data?.expenses || []) expMap[e.day] = e.expenses;
  const days = Array.from(new Set([...Object.keys(revMap), ...Object.keys(expMap)])).sort();
  const totals = days.reduce(
    (acc, d) => {
      const r = revMap[d];
      const exp = expMap[d] || 0;
      return {
        ordersRev: acc.ordersRev + (r?.ordersRev || 0),
        bookingsRev: acc.bookingsRev + (r?.bookingsRev || 0),
        reservationsRev: acc.reservationsRev + (r?.reservationsRev || 0),
        revenue: acc.revenue + (r?.revenue || 0),
        expenses: acc.expenses + exp,
      };
    },
    { ordersRev: 0, bookingsRev: 0, reservationsRev: 0, revenue: 0, expenses: 0 }
  );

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
                <th className="th text-right">Orders</th>
                <th className="th text-right">Bookings</th>
                <th className="th text-right">Reservations</th>
                <th className="th text-right">Total Revenue</th>
                <th className="th text-right">Expenses</th>
                <th className="th text-right">Net</th>
              </tr></thead>
              <tbody>
                {days.map((d) => {
                  const r = revMap[d];
                  const rev = r?.revenue || 0;
                  const exp = expMap[d] || 0;
                  const net = rev - exp;
                  return (
                    <tr key={d} className="border-t border-black/5">
                      <td className="td whitespace-nowrap">{d}</td>
                      <td className="td text-right tabular-nums text-neutral-600">{r?.ordersRev ? fmt(r.ordersRev) : '—'}</td>
                      <td className="td text-right tabular-nums text-neutral-600">{r?.bookingsRev ? fmt(r.bookingsRev) : '—'}</td>
                      <td className="td text-right tabular-nums text-neutral-600">{r?.reservationsRev ? fmt(r.reservationsRev) : '—'}</td>
                      <td className="td text-right tabular-nums font-medium">{fmt(rev)}</td>
                      <td className="td text-right tabular-nums text-red-700">{exp ? fmt(exp) : '—'}</td>
                      <td className={`td text-right tabular-nums font-semibold ${net >= 0 ? 'text-green-700' : 'text-red-700'}`}>{fmt(net)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-black/10 bg-neutral-50 font-bold">
                  <td className="td">TOTAL</td>
                  <td className="td text-right tabular-nums">{fmt(totals.ordersRev)}</td>
                  <td className="td text-right tabular-nums">{fmt(totals.bookingsRev)}</td>
                  <td className="td text-right tabular-nums">{fmt(totals.reservationsRev)}</td>
                  <td className="td text-right tabular-nums">{fmt(totals.revenue)}</td>
                  <td className="td text-right tabular-nums text-red-700">{fmt(totals.expenses)}</td>
                  <td className={`td text-right tabular-nums ${totals.revenue - totals.expenses >= 0 ? 'text-green-700' : 'text-red-700'}`}>{fmt(totals.revenue - totals.expenses)}</td>
                </tr>
              </tfoot>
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

  async function load(f = from, t = to) {
    setErr('');
    try { setData(await api(`/financial-reports/payments?from=${f}&to=${t}`)); }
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
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [err, setErr] = useState('');

  async function load(f = from, t = to, p = 1) {
    setErr('');
    try {
      const res = await api<any>(`/financial-reports/stock-movements?from=${f}&to=${t}&page=${p}&limit=20`);
      const rows = Array.isArray(res) ? res : res?.data || [];
      setData(rows);
      setPage(p);
      setTotalPages(res?.total ? Math.ceil(res.total / (res.limit || 20)) : 1);
    } catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(from, to, 1); }, []);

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
      <Paginate page={page} total={totalPages} onChange={(p) => load(from, to, p)} />
    </>
  );
}

// ── OCCUPANCY ─────────────────────────────────────────────────────────────────
function OccupancyTab() {
  const { from, to, setFrom, setTo } = useDateRange();
  const [data, setData] = useState<{ bookings: any[]; rooms: any } | null>(null);
  const [err, setErr] = useState('');

  async function load(f = from, t = to) {
    setErr('');
    try { setData(await api(`/financial-reports/occupancy?from=${f}&to=${t}`)); }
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
    </>
  );
}
