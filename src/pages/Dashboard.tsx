import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { Badge, Empty, fmt, METHOD, PageHead, Spinner, useLoad, when, day } from '../ui';
import { DailyPeriodCard, type PeriodRange } from '../DailyPeriodCard';

const REV_COLS_MANAGER = [
  { key: 'orders', label: 'Orders' },
  { key: 'bookings', label: 'Bookings' },
  { key: 'reservations', label: 'Reservations' },
  { key: 'captain', label: 'Captain' },
];
const REV_COLS_SALES = [
  { key: 'orders', label: 'Orders' },
  { key: 'captain', label: 'Captain' },
];
const EXP_COLS = [
  { key: 'approved', label: 'Approved' },
  { key: 'pending', label: 'Pending req.' },
];

interface Data {
  stats: { label: string; value: number; money?: boolean }[];
  todayDate?: string;
  weeklyRevenue?: PeriodRange;
  weeklyExpenses?: PeriodRange | null;
  byMethod?: { method: string; count: number; total: number }[];
  recent?: { id: string; number: string; customer: string | null; status: string; total: number; created_at: string }[];
  lowStock?: { name: string; remaining: number }[];
  revenueChart?: { day: string; revenue: number; orders: number }[];
  topItems?: { name: string; qty: number; revenue: number }[];
  recentBookings?: { id: string; guest_name: string; room: string; check_in: string; check_out: string; status: string; amount: number }[];
  recentReservations?: { id: string; number: string; guest_name: string; reservation_date: string; activity: string | null; status: string; total: number; advance_paid: number }[];
  bookingStats?: { arrivals_today: number; in_house: number; departures_today: number; upcoming: number; total_bookings: number };
  recentTickets?: { id: string; number: string; status: string; items: number; created_at_fmt: string }[];
  recentRequisitions?: { id: string; description: string; amount: number; qty: number | null; unit_price: number | null; status: string; expense_date: string; created_at: string }[];
  recentExpenses?: { id: string; description: string; amount: number; department: string; expense_date: string; created_by_name: string }[];
  recentCaptainOrders?: { id: string; number: string; guest_name: string; reservation_date: string; activity: string | null; status: string; total: number; created_at: string }[];
}

// ── SVG Line Chart ────────────────────────────────────────────────────────────
function LineChart({ data }: { data: { day: string; revenue: number }[] }) {
  if (!data.length) return <p className="py-8 text-center text-sm text-neutral-400">No revenue data yet.</p>;
  const W = 600; const H = 160; const PAD = { t: 10, r: 10, b: 30, l: 60 };
  const iW = W - PAD.l - PAD.r; const iH = H - PAD.t - PAD.b;
  const maxV = Math.max(...data.map((d) => d.revenue), 1);
  const xs = data.map((_, i) => PAD.l + (i / Math.max(data.length - 1, 1)) * iW);
  const ys = data.map((d) => PAD.t + iH - (d.revenue / maxV) * iH);
  const path = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
  const area = `${path} L${xs[xs.length - 1].toFixed(1)},${(PAD.t + iH).toFixed(1)} L${PAD.l},${(PAD.t + iH).toFixed(1)} Z`;
  // Y axis labels
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ v: maxV * f, y: PAD.t + iH - f * iH }));
  // X axis: show first, middle, last
  const xLabels = [0, Math.floor(data.length / 2), data.length - 1].filter((i, _, a) => a.indexOf(i) === a.lastIndexOf(i) || data.length <= 3 ? true : i < data.length);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 160 }}>
      <defs>
        <linearGradient id="rev-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {/* Grid lines */}
      {yTicks.map((t) => (
        <g key={t.v}>
          <line x1={PAD.l} y1={t.y} x2={W - PAD.r} y2={t.y} stroke="#e5e7eb" strokeWidth="1" />
          <text x={PAD.l - 6} y={t.y + 4} textAnchor="end" fontSize="9" fill="#9ca3af">
            {t.v >= 1000 ? `${(t.v / 1000).toFixed(0)}k` : t.v.toFixed(0)}
          </text>
        </g>
      ))}
      {/* Area fill */}
      <path d={area} fill="url(#rev-grad)" />
      {/* Line */}
      <path d={path} fill="none" stroke="#6366f1" strokeWidth="2" strokeLinejoin="round" />
      {/* Dots with hover tooltips */}
      {xs.map((x, i) => (
        <circle key={i} cx={x} cy={ys[i]} r="3.5" fill="#4f46e5" stroke="#fff" strokeWidth="1.5">
          <title>{`${data[i]?.day}: ${fmt(data[i]?.revenue || 0)}`}</title>
        </circle>
      ))}
      {/* X labels */}
      {xLabels.map((i) => (
        <text key={i} x={xs[i]} y={H - 6} textAnchor="middle" fontSize="9" fill="#9ca3af">
          {data[i]?.day?.slice(5)}
        </text>
      ))}
    </svg>
  );
}

// ── SVG Donut Chart ───────────────────────────────────────────────────────────
const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#3b82f6'];
function DonutChart({ slices }: { slices: { label: string; value: number; color: string }[] }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (!total) return <p className="py-4 text-center text-sm text-neutral-400">No data.</p>;
  let angle = -Math.PI / 2;
  const R = 60; const cx = 80; const cy = 70;
  const paths = slices.map((s) => {
    const sweep = (s.value / total) * 2 * Math.PI;
    const x1 = cx + R * Math.cos(angle); const y1 = cy + R * Math.sin(angle);
    angle += sweep;
    const x2 = cx + R * Math.cos(angle); const y2 = cy + R * Math.sin(angle);
    const large = sweep > Math.PI ? 1 : 0;
    return { ...s, d: `M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${R},${R} 0 ${large} 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z` };
  });
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 160 140" style={{ width: 140, height: 120, flexShrink: 0 }}>
        {paths.map((p, i) => <path key={i} d={p.d} fill={p.color} opacity="0.9" />)}
        <circle cx={cx} cy={cy} r={R * 0.55} fill="white" />
        <text x={cx} y={cy + 4} textAnchor="middle" fontSize="11" fontWeight="bold" fill="#374151">{fmt(total)}</text>
      </svg>
      <div className="space-y-1.5 text-xs">
        {slices.map((s) => (
          <div key={s.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: s.color }} />
            <span className="text-neutral-600">{s.label}</span>
            <span className="ml-auto font-medium tabular-nums">{fmt(s.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Bar spark ─────────────────────────────────────────────────────────────────
function BarSpark({ items }: { items: { name: string; value: number; sub?: string }[] }) {
  if (!items.length) return <Empty text="No sales data yet." />;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.name}>
          <div className="mb-0.5 flex justify-between text-xs">
            <span className="truncate text-neutral-700 max-w-[60%]">{item.name}</span>
            <span className="tabular-nums text-neutral-500">{item.sub ?? item.value}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-neutral-100">
            <div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Stacked proportional bar ────────────────────────────────────────────────
function SegmentedBar({ title, segments }: { title: string; segments: { label: string; value: number; color: string; money?: boolean }[] }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (!total) return null;
  return (
    <section className="card">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="text-xs text-neutral-500 tabular-nums">
          Total: {segments.some((s) => s.money) ? fmt(total) : total}
        </span>
      </div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-neutral-100">
        {segments.filter((s) => s.value > 0).map((s) => (
          <div
            key={s.label}
            style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
            title={`${s.label}: ${s.money ? fmt(s.value) : s.value}`}
          />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
            <span className="text-neutral-600">{s.label}</span>
            <span className="font-semibold tabular-nums">{s.money ? fmt(s.value) : s.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ label, value, money, accent }: { label: string; value: number; money?: boolean; accent?: string }) {
  return (
    <div className={`card ${accent || ''}`}>
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tabular-nums">{money ? fmt(value) : value}</p>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error } = useLoad<Data>('/dashboard');
  const first = user!.name.split(' ')[0];
  if (error) return <p className="text-red-700">{error}</p>;
  if (!data) return <Spinner />;

  const role = user!.role;
  const isManager = role === 'MANAGER';

  // ── SYSTEM_ADMIN layout ─────────────────────────────────────────────────────
  if (role === 'SYSTEM_ADMIN') {
    return (
      <>
        <PageHead
          title={`Hello, ${first}`}
          hint="Manage business manager accounts and subscriptions."
          action={<Link to="/staff" className="btn">Manage managers</Link>}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {data.stats.map((s, i) => (
            <StatCard
              key={s.label}
              label={s.label}
              value={s.value}
              accent={i === 1 ? 'bg-green-50' : i === 2 ? 'bg-amber-50' : ''}
            />
          ))}
        </div>
      </>
    );
  }

  // ── KITCHEN layout ─────────────────────────────────────────────────────────────────
  if (role === 'KITCHEN') {
    const capPending = data.stats.find((s) => s.label === 'Pending captain')?.value ?? 0;
    const capApproved = data.stats.find((s) => s.label === 'Approved captain')?.value ?? 0;
    const tkActive = data.stats.find((s) => s.label === 'Food tickets active')?.value ?? 0;
    return (
      <>
        <PageHead title={`Hello, ${first}`} hint="Your kitchen overview — captain orders and food tickets." />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.stats.map((s, i) => (
            <StatCard key={s.label} label={s.label} value={s.value} money={s.money}
              accent={i === 1 ? 'bg-amber-50' : i === 2 ? 'bg-green-50' : ''} />
          ))}
        </div>
        <div className="mt-4">
          <SegmentedBar
            title="Kitchen workload"
            segments={[
              { label: 'Pending captain', value: capPending, color: '#f59e0b' },
              { label: 'Approved captain', value: capApproved, color: '#10b981' },
              { label: 'Active food tickets', value: tkActive, color: '#6366f1' },
            ]}
          />
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Recent captain orders</h2>
              <Link to="/kitchen" className="text-xs text-indigo-600 underline">Open kitchen</Link>
            </div>
            {!data.recentCaptainOrders?.length ? <Empty text="No captain orders yet." /> : data.recentCaptainOrders.map((r) => (
              <div key={r.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
                <div>
                  <p className="font-medium">{r.number} · {r.guest_name}{r.activity ? ` — ${r.activity}` : ''}</p>
                  <p className="text-xs text-neutral-400">{day(r.reservation_date)} · {when(r.created_at)}</p>
                </div>
                <Badge s={r.status} />
              </div>
            ))}
          </section>
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Recent food tickets</h2>
              <Link to="/kitchen" className="text-xs text-indigo-600 underline">Open kitchen</Link>
            </div>
            {!data.recentTickets?.length ? <Empty text="No food tickets yet." /> : data.recentTickets.map(t => (
              <div key={t.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
                <div><p className="font-medium">{t.number}</p><p className="text-xs text-neutral-400">{t.created_at_fmt}</p></div>
                <div className="flex items-center gap-2"><Badge s={t.status} /><span className="text-xs text-neutral-500">{t.items} item{t.items !== 1 ? 's' : ''}</span></div>
              </div>
            ))}
          </section>
          {!!data.lowStock?.length && (
            <section className="card lg:col-span-2">
              <h2 className="mb-3 font-semibold text-red-700">⚠ Low kitchen stock</h2>
              <div className="flex flex-wrap gap-2">
                {data.lowStock.map(i => (
                  <span key={i.name} className="rounded-full bg-red-50 px-3 py-1.5 text-sm text-red-800">{i.name}: {i.remaining} left</span>
                ))}
              </div>
            </section>
          )}
        </div>
      </>
    );
  }

  // ── STORE_MANAGER layout ──────────────────────────────────────────────────────────
  if (role === 'STORE_MANAGER') {
    return (
      <>
        <PageHead title={`Hello, ${first}`} hint="Your housekeeping &amp; stock overview." />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.stats.map((s, i) => (
            <StatCard key={s.label} label={s.label} value={s.value} money={s.money}
              accent={i === 1 ? 'bg-amber-50' : i === 2 ? 'bg-red-50' : i === 3 ? 'bg-indigo-50' : ''} />
          ))}
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Recent requisitions</h2>
              <Link to="/expenses" className="text-xs text-indigo-600 underline">See all</Link>
            </div>
            {!data.recentRequisitions?.length ? <Empty text="No requisitions yet." /> : data.recentRequisitions.map(r => (
              <div key={r.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
                <div><p className="font-medium truncate max-w-[200px]">{r.description}</p><p className="text-xs text-neutral-400">{r.expense_date}</p></div>
                <div className="flex items-center gap-2"><Badge s={r.status} /><span className="tabular-nums text-xs font-medium">{fmt(r.amount)}</span></div>
              </div>
            ))}
          </section>
          {!!data.lowStock?.length && (
            <section className="card">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold text-red-700">⚠ Low housekeeping stock</h2>
                <Link to="/inventory" className="text-xs text-indigo-600 underline">Open inventory</Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {data.lowStock.map(i => (
                  <span key={i.name} className="rounded-full bg-red-50 px-3 py-1.5 text-sm text-red-800">{i.name}: {i.remaining} left</span>
                ))}
              </div>
            </section>
          )}
        </div>
      </>
    );
  }

  // ── RECEPTION layout ───────────────────────────────────────────────────────────
  if (role === 'RECEPTION') {
    const bkStats = data.stats.slice(0, 5);
    const resStats = data.stats.slice(5);
    return (
      <>
        <PageHead title={`Hello, ${first}`} hint="Your front desk overview." />

        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">Bookings</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {bkStats.map((s, i) => (
            <StatCard key={s.label} label={s.label} value={s.value}
              accent={i === 0 ? 'bg-green-50' : i === 1 ? 'bg-amber-50' : i === 2 ? 'bg-indigo-50' : ''} />
          ))}
        </div>

        <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-neutral-400">Reservations</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {resStats.map((s, i) => (
            <StatCard key={s.label} label={s.label} value={s.value}
              accent={i === 0 ? 'bg-amber-50' : i === 1 ? 'bg-red-50' : ''} />
          ))}
        </div>

        <div className="mt-4">
          <SegmentedBar
            title="Front desk activity"
            segments={[
              { label: 'Guests in house', value: bkStats[2]?.value ?? 0, color: '#6366f1' },
              { label: 'Upcoming bookings', value: bkStats[3]?.value ?? 0, color: '#0ea5e9' },
              { label: 'Pending reservations', value: resStats[0]?.value ?? 0, color: '#f59e0b' },
              { label: 'Unpaid reservations', value: resStats[1]?.value ?? 0, color: '#ef4444' },
            ]}
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Recent bookings</h2>
              <Link to="/bookings" className="text-xs text-indigo-600 underline">See all</Link>
            </div>
            {!data.recentBookings?.length ? <Empty text="No bookings yet." /> : data.recentBookings.map(b => (
              <div key={b.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
                <div>
                  <p className="font-medium">{b.guest_name} — Room {b.room}</p>
                  <p className="text-xs text-neutral-400">{b.check_in} → {b.check_out}</p>
                </div>
                <div className="flex items-center gap-2"><Badge s={b.status} /><span className="tabular-nums text-xs">{fmt(b.amount)}</span></div>
              </div>
            ))}
          </section>
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Recent reservations</h2>
              <Link to="/reservations" className="text-xs text-indigo-600 underline">See all</Link>
            </div>
            {!data.recentReservations?.length ? <Empty text="No reservations yet." /> : data.recentReservations.map(r => (
              <div key={r.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
                <div>
                  <p className="font-medium">{r.guest_name}{r.activity ? ` — ${r.activity}` : ''}</p>
                  <p className="text-xs text-neutral-400">{r.number} · {r.reservation_date}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge s={r.status} />
                  <span className="tabular-nums text-xs">{fmt(r.total)}</span>
                </div>
              </div>
            ))}
          </section>
        </div>
      </>
    );
  }

  // ── SALES layout ─────────────────────────────────────────────────────────────────
  if (!isManager) {
    const barStats = data.stats.slice(0, 5);
    const captainStats = data.stats.slice(5);
    const CAP_COLOR: Record<string, string> = {
      PENDING: 'bg-amber-100 text-amber-800',
      APPROVED: 'bg-green-100 text-green-800',
      CANCELLED: 'bg-red-100 text-red-800',
    };
    return (
      <>
        <PageHead title={`Hello, ${first}`} hint="Your services overview." />

        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">Bar / Restaurant</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {barStats.map((s, i) => (
            <StatCard key={s.label} label={s.label} value={s.value} money={s.money}
              accent={i === 0 ? 'col-span-2 bg-gradient-to-r from-indigo-50 to-purple-50' : ''} />
          ))}
        </div>

        {captainStats.length > 0 && (
          <>
            <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-neutral-400">Orders &amp; Captain Summary</p>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {captainStats.map((s) => <StatCard key={s.label} label={s.label} value={s.value} money={s.money} />)}
            </div>
          </>
        )}

        {data.weeklyRevenue && data.todayDate && (
          <DailyPeriodCard
            endpoint="/dashboard/revenue"
            initial={data.weeklyRevenue}
            todayDate={data.todayDate}
            columns={REV_COLS_SALES}
            totalKey="total"
            totalLabel="Total earned"
            titleNoun="revenue"
            tone="indigo"
          />
        )}

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="card">
            <h2 className="mb-3 font-semibold">Payments today — by method</h2>
            <DonutChart
              slices={(data.byMethod || []).map((m, i) => ({
                label: METHOD[m.method] || m.method,
                value: m.total,
                color: COLORS[i % COLORS.length],
              }))}
            />
          </section>
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Recent bar orders</h2>
              <Link to="/orders" className="text-xs text-indigo-600 underline">See all</Link>
            </div>
            {!data.recent?.length ? <Empty text="No bar orders yet." /> : data.recent.slice(0, 6).map((o) => (
              <div key={o.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
                <div><p className="font-medium">{o.number}{o.customer ? ` · ${o.customer}` : ''}</p><p className="text-xs text-neutral-400">{when(o.created_at)}</p></div>
                <span className="tabular-nums text-xs font-semibold">{fmt(o.total)}</span>
              </div>
            ))}
          </section>
        </div>

        <section className="card mt-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">My captain orders</h2>
            <Link to="/orders" className="text-xs text-indigo-600 underline">See all</Link>
          </div>
          {!data.recentCaptainOrders?.length ? <Empty text="No captain orders yet." /> : data.recentCaptainOrders.map((r) => (
            <div key={r.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
              <div>
                <p className="font-medium">{r.guest_name}{r.activity ? ` — ${r.activity}` : ''}</p>
                <p className="text-xs text-neutral-400">{r.number} · {day(r.reservation_date)} · {when(r.created_at)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${CAP_COLOR[r.status] ?? 'bg-neutral-100 text-neutral-700'}`}>{r.status}</span>
                <span className="tabular-nums text-xs font-semibold">{fmt(r.total)}</span>
              </div>
            </div>
          ))}
        </section>
      </>
    );
  }

  // ── MANAGER DASHBOARD ───────────────────────────────────────────────────────
  const keyStats = data.stats.slice(0, 5);
  const extraStats = data.stats.slice(5);
  const paymentSlices = (data.byMethod || []).map((m, i) => ({ label: METHOD[m.method] || m.method, value: m.total, color: COLORS[i % COLORS.length] }));

  return (
    <>
      <PageHead title={`Hello, ${first}`} hint="Your business overview — live data." />

      {/* Key metric cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        {keyStats.map((s, i) => (
          <StatCard key={s.label} label={s.label} value={s.value} money={s.money}
            accent={i < 3 ? 'bg-gradient-to-br from-indigo-50 to-purple-50' : ''} />
        ))}
      </div>

      {/* Daily, Weekly & Date-range Revenue */}
      {data.weeklyRevenue && data.todayDate && (
        <DailyPeriodCard
          endpoint="/dashboard/revenue"
          initial={data.weeklyRevenue}
          todayDate={data.todayDate}
          columns={REV_COLS_MANAGER}
          totalKey="total"
          totalLabel="Total earned"
          titleNoun="revenue"
          tone="indigo"
        />
      )}

      {/* Daily, Weekly & Date-range Expenses */}
      {data.weeklyExpenses && data.todayDate && (
        <DailyPeriodCard
          endpoint="/dashboard/expenses"
          initial={data.weeklyExpenses}
          todayDate={data.todayDate}
          columns={EXP_COLS}
          totalKey="approved"
          totalLabel="Approved total"
          titleNoun="expenses"
          tone="red"
          subtitleNote={(t) => (t.pending > 0 ? `${fmt(t.pending)} pending requisitions` : null)}
        />
      )}

      {/* Secondary stats */}
      {extraStats.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-5">
          {extraStats.map((s) => <StatCard key={s.label} label={s.label} value={s.value} money={s.money} />)}
        </div>
      )}

      {/* Revenue chart + Payment donut */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">Revenue — last 30 days</h2>
          <LineChart data={data.revenueChart || []} />
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Payments today — by method</h2>
          <DonutChart slices={paymentSlices} />
        </section>
      </div>

      {/* Revenue mix & Booking collection bars */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <SegmentedBar
          title="All-time revenue mix"
          segments={[
            { label: 'Bar & Restaurant', value: Math.max(0, (data.stats[2]?.value ?? 0) - (data.stats.find((s) => s.label === 'Booking revenue')?.value ?? 0) - (data.stats.find((s) => s.label === 'Reservations revenue')?.value ?? 0)), color: '#6366f1', money: true },
            { label: 'Bookings', value: data.stats.find((s) => s.label === 'Booking revenue')?.value ?? 0, color: '#10b981', money: true },
            { label: 'Reservations', value: data.stats.find((s) => s.label === 'Reservations revenue')?.value ?? 0, color: '#f59e0b', money: true },
          ]}
        />
        <SegmentedBar
          title="Booking collections"
          segments={[
            { label: 'Collected', value: Math.max(0, (data.stats.find((s) => s.label === 'Booking revenue')?.value ?? 0) - (data.stats.find((s) => s.label === 'Booking balance due')?.value ?? 0)), color: '#10b981', money: true },
            { label: 'Balance due', value: data.stats.find((s) => s.label === 'Booking balance due')?.value ?? 0, color: '#ef4444', money: true },
          ]}
        />
      </div>

      {/* Top items + Recent activity (tabbed to avoid long page scroll) */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">Top selling items — by quantity</h2>
          <BarSpark items={(data.topItems || []).slice(0, 6).map(i => ({ name: i.name, value: i.qty, sub: fmt(i.revenue) }))} />
        </section>
        <ManagerActivityCard data={data} />
      </div>

      {/* Low stock */}
      {!!data.lowStock?.length && (
        <section className="card mt-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-red-700">⚠ Running low on stock</h2>
            <Link to="/inventory" className="text-xs text-indigo-600 underline">Open inventory</Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.lowStock.map((i) => (
              <span key={i.name} className="rounded-full bg-red-50 px-3 py-1.5 text-sm text-red-800">{i.name}: {i.remaining} left</span>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

type ActivityTab = 'orders' | 'bookings' | 'reservations' | 'expenses' | 'requisitions';

function ManagerActivityCard({ data }: { data: Data }) {
  const [tab, setTab] = useState<ActivityTab>('orders');
  const tabs: { key: ActivityTab; label: string; to: string }[] = [
    { key: 'orders', label: 'Orders', to: '/orders' },
    { key: 'bookings', label: 'Bookings', to: '/bookings' },
    { key: 'reservations', label: 'Reservations', to: '/reservations' },
    { key: 'expenses', label: 'Expenses', to: '/expenses' },
    { key: 'requisitions', label: 'Requisitions', to: '/requisitions' },
  ];
  const active = tabs.find((t) => t.key === tab)!;

  return (
    <section className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${tab === t.key ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Link to={active.to} className="text-xs text-indigo-600 underline">See all</Link>
      </div>

      {tab === 'orders' && (
        !data.recent?.length ? <Empty text="No paid orders yet." /> : data.recent.slice(0, 5).map((o) => (
          <div key={o.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
            <div><p className="font-medium">{o.number}{o.customer ? ` · ${o.customer}` : ''}</p><p className="text-xs text-neutral-400">{when(o.created_at)}</p></div>
            <span className="tabular-nums text-xs font-semibold">{fmt(o.total)}</span>
          </div>
        ))
      )}

      {tab === 'bookings' && (
        !data.recentBookings?.length ? <Empty text="No bookings yet." /> : data.recentBookings.slice(0, 5).map((b) => (
          <div key={b.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
            <div>
              <p className="font-medium">{b.guest_name} — Room {b.room}</p>
              <p className="text-xs text-neutral-400">{day(b.check_in)} → {day(b.check_out)}</p>
            </div>
            <div className="flex items-center gap-2"><Badge s={b.status} /><span className="tabular-nums text-xs">{fmt(b.amount)}</span></div>
          </div>
        ))
      )}

      {tab === 'reservations' && (
        !data.recentReservations?.length ? <Empty text="No reservations yet." /> : data.recentReservations.slice(0, 5).map((r) => (
          <div key={r.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
            <div>
              <p className="font-medium">{r.guest_name}{r.activity ? ` — ${r.activity}` : ''}</p>
              <p className="text-xs text-neutral-400">{r.number} · {day(r.reservation_date)}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge s={r.status} />
              <span className="tabular-nums text-xs">{fmt(r.total)}</span>
            </div>
          </div>
        ))
      )}

      {tab === 'expenses' && (
        !data.recentExpenses?.length ? <Empty text="No expenses yet." /> : data.recentExpenses.slice(0, 5).map((e) => (
          <div key={e.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
            <div>
              <p className="font-medium truncate max-w-[200px]">{e.description}</p>
              <p className="text-xs text-neutral-400">{e.expense_date} · {e.department} · {e.created_by_name}</p>
            </div>
            <span className="tabular-nums text-xs font-semibold">{fmt(e.amount)}</span>
          </div>
        ))
      )}

      {tab === 'requisitions' && (
        !data.recentRequisitions?.length ? <Empty text="No pending requisitions." /> : data.recentRequisitions.slice(0, 5).map((r) => (
          <div key={r.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
            <div>
              <p className="font-medium truncate max-w-[200px]">{r.description}</p>
              <p className="text-xs text-neutral-400">{r.expense_date}</p>
            </div>
            <div className="flex items-center gap-2"><Badge s={r.status} /><span className="tabular-nums text-xs font-semibold">{fmt(r.amount)}</span></div>
          </div>
        ))
      )}
    </section>
  );
}
