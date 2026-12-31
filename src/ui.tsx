import { ReactNode, useCallback, useEffect, useState } from 'react';
import { api } from './api';

export const fmt = (n: number | string) => `${Math.round(Number(n)).toLocaleString()} RWF`;

// Format a full timestamp: "30/12/2026 Wed 09:49 pm" — uses browser local timezone
export const when = (d: string) => {
  const dt = new Date(d);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  const weekday = dt.toLocaleDateString([], { weekday: 'short' });
  const time = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase();
  return `${dd}/${mm}/${yyyy} ${weekday} ${time}`;
};

// Format a date-only string (YYYY-MM-DD) without timezone shift: "30/12/2026"
export const day = (d: string) => {
  const plain = /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (plain) {
    const [y, m, dy] = d.split('-');
    return `${dy}/${m}/${y}`;
  }
  const dt = new Date(d);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${dt.getFullYear()}`;
};
export const METHOD: Record<string, string> = { CASH: 'Cash', MOMO: 'MoMo', PHONE: 'Phone number', BANK: 'Bank transfer' };

/** Wraps an async action: returns [busy, run]. While busy the button should be disabled. */
export function useBtn(action: (...args: any[]) => Promise<any>): [boolean, (...args: any[]) => Promise<void>] {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (...args: any[]) => {
    if (busy) return;
    setBusy(true);
    try { await action(...args); } finally { setBusy(false); }
  }, [busy, action]);
  return [busy, run];
}

/** Tiny inline spinner shown inside a button while it is busy */
export function BtnSpinner() {
  return (
    <svg className="inline-block h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!path);
  const reload = useCallback(() => {
    if (!path) return Promise.resolve();
    setLoading(true);
    return api<T>(path).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload };
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-neutral-700" />
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="no-print-bg fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-[#f4f5f7] p-6 sm:rounded-3xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-full px-3 py-1 text-xl text-neutral-500 hover:bg-black/5" aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div><label className="label">{label}</label>{children}</div>;
}

export function PageHead({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {hint && <p className="mt-1 text-sm text-neutral-500">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

const TONE: Record<string, string> = {
  PAID: 'bg-green-100 text-green-800', REVIEWED: 'bg-green-100 text-green-800', CHECKED_IN: 'bg-green-100 text-green-800', AVAILABLE: 'bg-green-100 text-green-800', APPROVED: 'bg-green-100 text-green-800', CONFIRMED: 'bg-green-100 text-green-800',
  PENDING: 'bg-amber-100 text-amber-800', SUBMITTED: 'bg-amber-100 text-amber-800', BOOKED: 'bg-sky-100 text-sky-800',
  CANCELLED: 'bg-red-100 text-red-800', REJECTED: 'bg-red-100 text-red-800', CHECKED_OUT: 'bg-neutral-200 text-neutral-700', UNAVAILABLE: 'bg-red-100 text-red-800',
};
const LABELS: Record<string, string> = {
  CHECKED_IN: 'Check in', CHECKED_OUT: 'Check out', NO_SHOW: 'No show',
};
export const Badge = ({ s }: { s: string }) => (
  <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[s] || 'bg-neutral-200'}`}>
    {LABELS[s] ?? s.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}
  </span>
);

export const Empty = ({ text }: { text: string }) => <p className="py-10 text-center text-sm text-neutral-500">{text}</p>;
export const ErrorText = ({ text }: { text: string }) => (text ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{text}</p> : null);

export function usePaginate<T>(items: T[], pageSize = 20) {
  const [page, setPage] = useState(1);
  const total = Math.ceil(items.length / pageSize);
  const slice = items.slice((page - 1) * pageSize, page * pageSize);
  const reset = () => setPage(1);
  return { slice, page, total, setPage, reset };
}

export function Paginate({ page, total, onChange }: { page: number; total: number; onChange: (p: number) => void }) {
  if (total <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-2">
      <button disabled={page === 1} onClick={() => onChange(page - 1)}
        className="rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-black/10 disabled:opacity-30 hover:bg-black/5">
        ‹ Prev
      </button>
      <span className="text-sm text-neutral-500">Page {page} of {total}</span>
      <button disabled={page === total} onClick={() => onChange(page + 1)}
        className="rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-black/10 disabled:opacity-30 hover:bg-black/5">
        Next ›
      </button>
    </div>
  );
}
