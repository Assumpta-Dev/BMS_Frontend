import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { Badge, Empty, fmt, METHOD, PageHead, Spinner, useLoad, when, day } from '../ui';

interface Data {
  stats: { label: string; value: number; money?: boolean }[];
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
      {/* Dots */}
      {xs.map((x, i) => <circle key={i} cx={x} cy={ys[i]} r="3" fill="#6366f1" />)}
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

  // ── KITCHEN layout ─────────────────────────────────────────────────────────────────
  if (role === 'KITCHEN') {
    return (
      <>
        <PageHead title={`Hello, ${first}`} hint="Your kitchen overview." />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.stats.map((s, i) => (
            <StatCard key={s.label} label={s.label} value={s.value} money={s.money}
              accent={i === 1 ? 'bg-amber-50' : i === 2 ? 'bg-green-50' : ''} />
          ))}
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Recent kitchen tickets</h2>
              <Link to="/kitchen" className="text-xs text-indigo-600 underline">Open kitchen</Link>
            </div>
            {!data.recentTickets?.length ? <Empty text="No tickets yet." /> : data.recentTickets.map(t => (
              <div key={t.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
                <div><p className="font-medium">{t.number}</p><p className="text-xs text-neutral-400">{t.created_at_fmt}</p></div>
                <div className="flex items-center gap-2"><Badge s={t.status} /><span className="text-xs text-neutral-500">{t.items} item{t.items !== 1 ? 's' : ''}</span></div>
              </div>
            ))}
          </section>
          {!!data.lowStock?.length && (
            <section className="card">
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
        <PageHead title={`Hello, ${first}`} hint="Your sales overview." />

        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">Bar / Restaurant</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {barStats.map((s, i) => (
            <StatCard key={s.label} label={s.label} value={s.value} money={s.money}
              accent={i === 0 ? 'col-span-2 bg-gradient-to-r from-indigo-50 to-purple-50' : ''} />
          ))}
        </div>

        {captainStats.length > 0 && (
          <>
            <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-neutral-400">Captain Orders</p>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {captainStats.map((s) => <StatCard key={s.label} label={s.label} value={s.value} money={s.money} />)}
            </div>
          </>
        )}

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="card">
            <h2 className="mb-3 font-semibold">Payments today</h2>
            {!data.byMethod?.length ? <Empty text="No payments yet today." /> : data.byMethod.map((m) => (
              <div key={m.method} className="flex justify-between border-b border-black/5 py-2 text-sm last:border-0">
                <span>{METHOD[m.method]} <span className="text-neutral-400">({m.count})</span></span>
                <span className="font-medium tabular-nums">{fmt(m.total)}</span>
              </div>
            ))}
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
            accent={i < 2 ? 'bg-gradient-to-br from-indigo-50 to-purple-50' : ''} />
        ))}
      </div>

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

      {/* Top items + Recent orders */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">Top selling items — by quantity</h2>
          <BarSpark items={(data.topItems || []).map(i => ({ name: i.name, value: i.qty, sub: fmt(i.revenue) }))} />
        </section>
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent paid orders</h2>
            <Link to="/orders" className="text-xs text-indigo-600 underline">See all</Link>
          </div>
          {!data.recent?.length ? <Empty text="No paid orders yet." /> : data.recent.map((o) => (
            <div key={o.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
              <div><p className="font-medium">{o.number}{o.customer ? ` · ${o.customer}` : ''}</p><p className="text-xs text-neutral-400">{when(o.created_at)}</p></div>
              <span className="tabular-nums text-xs font-semibold">{fmt(o.total)}</span>
            </div>
          ))}
        </section>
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

      {/* Bookings + Reservations */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent bookings</h2>
            <Link to="/bookings" className="text-xs text-indigo-600 underline">See all</Link>
          </div>
          {!data.recentBookings?.length ? <Empty text="No bookings yet." /> : data.recentBookings.map((b) => (
            <div key={b.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
              <div>
                <p className="font-medium">{b.guest_name} — Room {b.room}</p>
                <p className="text-xs text-neutral-400">{day(b.check_in)} → {day(b.check_out)}</p>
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
          {!data.recentReservations?.length ? <Empty text="No reservations yet." /> : data.recentReservations.map((r) => (
            <div key={r.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
              <div>
                <p className="font-medium">{r.guest_name}{r.activity ? ` — ${r.activity}` : ''}</p>
                <p className="text-xs text-neutral-400">{r.number} · {day(r.reservation_date)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  r.status === 'APPROVED' || r.status === 'CONFIRMED' ? 'bg-green-100 text-green-800' :
                  r.status === 'CANCELLED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                }`}>{r.status}</span>
                <span className="tabular-nums text-xs">{fmt(r.total)}</span>
              </div>
            </div>
          ))}
        </section>
      </div>

      {/* Expenses + Requisitions */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent expenses</h2>
            <Link to="/expenses" className="text-xs text-indigo-600 underline">See all</Link>
          </div>
          {!data.recentExpenses?.length ? <Empty text="No expenses yet." /> : data.recentExpenses.map((e) => (
            <div key={e.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
              <div>
                <p className="font-medium truncate max-w-[200px]">{e.description}</p>
                <p className="text-xs text-neutral-400">{e.expense_date} · {e.department} · {e.created_by_name}</p>
              </div>
              <span className="tabular-nums text-xs font-semibold">{fmt(e.amount)}</span>
            </div>
          ))}
        </section>

        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Pending requisitions</h2>
            <Link to="/requisitions" className="text-xs text-indigo-600 underline">See all</Link>
          </div>
          {!data.recentRequisitions?.length ? <Empty text="No pending requisitions." /> : data.recentRequisitions.map((r) => (
            <div key={r.id} className="flex items-center justify-between border-b border-black/5 py-2 text-sm last:border-0">
              <div>
                <p className="font-medium truncate max-w-[200px]">{r.description}</p>
                <p className="text-xs text-neutral-400">{r.expense_date}</p>
              </div>
              <div className="flex items-center gap-2"><Badge s={r.status} /><span className="tabular-nums text-xs font-semibold">{fmt(r.amount)}</span></div>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
