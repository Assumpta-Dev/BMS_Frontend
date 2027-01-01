import { useState } from 'react';
import { api } from './api';
import { day, Empty, fmt } from './ui';

export interface PeriodColumn {
  key: string;
  label: string;
}

export interface PeriodRange {
  from: string;
  to: string;
  days: Record<string, any>[];
  totals: Record<string, number>;
}

export function addDaysStr(ymd: string, n: number) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function shortDay(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  return `${wd} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export function getDatePresets(todayDate?: string, weekStart?: string, weekEnd?: string) {
  const today = todayDate || new Date().toISOString().slice(0, 10);
  const [y, m, d] = today.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  const ws = weekStart || addDaysStr(today, -dow);
  const we = weekEnd || addDaysStr(ws, 6);
  return [
    { key: 'today' as const, label: 'Today', f: today, t: today },
    { key: 'week' as const, label: 'This week', f: ws, t: we },
    { key: 'last7' as const, label: 'Last 7 days', f: addDaysStr(today, -6), t: today },
    { key: 'month' as const, label: 'This month', f: `${today.slice(0, 7)}-01`, t: today },
  ];
}

const TONE_CLS = {
  indigo: { barToday: 'bg-indigo-600', bar: 'bg-indigo-400', rowToday: 'bg-indigo-50/60', textToday: 'text-indigo-800', badge: 'bg-indigo-100 text-indigo-700', total: 'text-indigo-700' },
  red:    { barToday: 'bg-rose-600',   bar: 'bg-rose-400',   rowToday: 'bg-rose-50/60',   textToday: 'text-rose-800',   badge: 'bg-rose-100 text-rose-700',     total: 'text-rose-700' },
};

export function DailyPeriodCard({
  endpoint,
  initial,
  todayDate,
  columns,
  totalKey,
  totalLabel,
  titleNoun,
  tone = 'indigo',
  subtitleNote,
}: {
  endpoint: string;
  initial: PeriodRange;
  todayDate: string;
  columns: PeriodColumn[];
  totalKey: string;
  totalLabel: string;
  titleNoun: string;
  tone?: 'indigo' | 'red';
  subtitleNote?: (totals: Record<string, number>) => string | null;
}) {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [activePreset, setActivePreset] = useState<'today' | 'week' | 'last7' | 'month' | 'custom'>('week');
  const [range, setRange] = useState<PeriodRange>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [showZeroDays, setShowZeroDays] = useState(initial.days.length <= 14);
  const c = TONE_CLS[tone];

  async function fetchRange(f: string, t: string, preset: 'today' | 'week' | 'last7' | 'month' | 'custom') {
    setFrom(f); setTo(t); setActivePreset(preset); setErr('');
    if (f === initial.from && t === initial.to) {
      setRange(initial);
      setShowZeroDays(initial.days.length <= 14);
      return;
    }
    setBusy(true);
    try {
      const res = await api<PeriodRange>(`${endpoint}?from=${f}&to=${t}`);
      setRange(res);
      setShowZeroDays(res.days.length <= 14);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const maxTotal = Math.max(...range.days.map((d) => Number(d[totalKey]) || 0), 1);
  const hasAny = (d: Record<string, any>) => columns.some((col) => (Number(d[col.key]) || 0) > 0) || (Number(d[totalKey]) || 0) > 0;
  const displayDays = showZeroDays ? range.days : range.days.filter((d) => hasAny(d) || d.day === todayDate);
  const presets = getDatePresets(todayDate, initial.from, initial.to);
  const title = activePreset === 'week'
    ? `This week — daily ${titleNoun}`
    : activePreset === 'today'
      ? `Today's ${titleNoun}`
      : activePreset === 'last7'
        ? `Last 7 days — daily ${titleNoun}`
        : activePreset === 'month'
          ? `This month — daily ${titleNoun}`
          : `${titleNoun.charAt(0).toUpperCase() + titleNoun.slice(1)} by date range`;
  const note = subtitleNote?.(range.totals);

  return (
    <section className="card mt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-xs text-neutral-500">
            {day(range.from)}{range.from !== range.to ? ` – ${day(range.to)}` : ''} · {totalLabel}:{' '}
            <span className="font-semibold text-neutral-900">{fmt(range.totals[totalKey] || 0)}</span>
            {note ? ` · ${note}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((p) => (
            <button key={p.key} type="button" onClick={() => fetchRange(p.f, p.t, p.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${activePreset === p.key ? 'bg-neutral-900 text-white' : 'bg-white text-neutral-600 ring-1 ring-black/10 hover:bg-black/5'}`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2 border-b border-black/5 pb-3">
        <label className="flex items-center gap-1.5 text-xs text-neutral-500">
          From
          <input type="date" className="input !w-auto !py-1.5 !text-xs" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-neutral-500">
          To
          <input type="date" className="input !w-auto !py-1.5 !text-xs" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button className="btn-xs" type="button" onClick={() => fetchRange(from, to, 'custom')} disabled={busy}>
          {busy ? 'Loading…' : 'Filter'}
        </button>
        {range.days.length > 14 && (
          <button className="btn-xs-light ml-auto" type="button" onClick={() => setShowZeroDays((v) => !v)}>
            {showZeroDays ? 'Hide zero days' : 'Show all days'}
          </button>
        )}
      </div>

      {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{err}</p>}

      {range.days.length > 0 && (
        <div className="mt-4">
          {(() => {
            const W = 680;
            const H = 150;
            const PAD = { t: 14, r: 8, b: 24, l: 42 };
            const iW = W - PAD.l - PAD.r;
            const iH = H - PAD.t - PAD.b;
            const n = range.days.length;
            const slotW = iW / n;
            const barW = Math.max(4, Math.min(36, slotW * 0.58));
            const yTicks = [0, 0.5, 1].map((f) => ({ v: maxTotal * f, y: PAD.t + iH - f * iH }));
            const labelStep = n <= 10 ? 1 : n <= 20 ? 2 : Math.ceil(n / 8);
            const fillToday = tone === 'indigo' ? '#4f46e5' : '#e11d48';
            const fillNorm = tone === 'indigo' ? '#818cf8' : '#fb7185';
            return (
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 150 }}>
                {yTicks.map((t, idx) => (
                  <g key={idx}>
                    <line x1={PAD.l} y1={t.y} x2={W - PAD.r} y2={t.y} stroke="#e5e7eb" strokeDasharray={idx === 0 ? undefined : '3 3'} strokeWidth="1" />
                    <text x={PAD.l - 6} y={t.y + 3} textAnchor="end" fontSize="9" fill="#9ca3af">
                      {t.v >= 1000 ? `${Math.round(t.v / 1000)}k` : Math.round(t.v)}
                    </text>
                  </g>
                ))}
                {range.days.map((d, i) => {
                  const val = Number(d[totalKey]) || 0;
                  const isToday = d.day === todayDate;
                  const barH = val > 0 ? Math.max(4, (val / maxTotal) * iH) : 2;
                  const x = PAD.l + i * slotW + (slotW - barW) / 2;
                  const y = PAD.t + iH - barH;
                  return (
                    <g key={d.day}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx={Math.min(4, barW / 2)}
                        fill={val > 0 ? (isToday ? fillToday : fillNorm) : '#e5e7eb'}
                        opacity={val > 0 ? 0.92 : 0.7}
                      >
                        <title>{`${day(d.day)}: ${fmt(val)}`}</title>
                      </rect>
                      {i % labelStep === 0 && (
                        <text
                          x={x + barW / 2}
                          y={H - 6}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight={isToday ? '700' : '400'}
                          fill={isToday ? fillToday : '#6b7280'}
                        >
                          {n <= 7 ? shortDay(d.day).split(' ')[0] : d.day.slice(5)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            );
          })()}
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        {!displayDays.length ? <Empty text={`No ${titleNoun} recorded for this date range.`} /> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/10 text-xs text-neutral-500">
                <th className="py-2 pr-2 text-left font-medium">Day</th>
                {columns.map((col) => (
                  <th key={col.key} className="px-2 py-2 text-right font-medium">{col.label}</th>
                ))}
                <th className="py-2 pl-2 text-right font-medium">{totalLabel}</th>
              </tr>
            </thead>
            <tbody>
              {displayDays.map((d) => {
                const isToday = d.day === todayDate;
                const val = Number(d[totalKey]) || 0;
                return (
                  <tr key={d.day} className={`border-b border-black/5 ${isToday ? c.rowToday : ''}`}>
                    <td className="py-2 pr-2 whitespace-nowrap">
                      <span className={isToday ? `font-semibold ${c.textToday}` : ''}>{shortDay(d.day)}</span>
                      {isToday && <span className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${c.badge}`}>Today</span>}
                    </td>
                    {columns.map((col) => {
                      const cv = Number(d[col.key]) || 0;
                      return (
                        <td key={col.key} className="px-2 py-2 text-right tabular-nums text-neutral-600">
                          {cv > 0 ? fmt(cv) : '—'}
                        </td>
                      );
                    })}
                    <td className={`py-2 pl-2 text-right tabular-nums font-semibold ${val > 0 ? 'text-neutral-900' : 'text-neutral-400'}`}>
                      {val > 0 ? fmt(val) : '0 RWF'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-black/10 bg-neutral-50/80 font-bold">
                <td className="py-2.5 pr-2">TOTAL</td>
                {columns.map((col) => (
                  <td key={col.key} className="px-2 py-2.5 text-right tabular-nums">{fmt(range.totals[col.key] || 0)}</td>
                ))}
                <td className={`py-2.5 pl-2 text-right tabular-nums ${c.total}`}>{fmt(range.totals[totalKey] || 0)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </section>
  );
}
