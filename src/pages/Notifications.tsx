import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth, type Role } from '../auth';
import { BtnSpinner, Empty, ErrorText, PageHead, Paginate, Spinner, useLoad, usePaginate } from '../ui';

interface Notif {
  id: string;
  type: string;
  title: string;
  body: string;
  reference_id: string | null;
  created_by_name: string | null;
  read_at: string | null;
  created_at: string;
}

const ROLE_HINT: Record<Role, string> = {
  SYSTEM_ADMIN: 'System notifications.',
  MANAGER: 'Approvals, orders, bookings, reservations, reports, and requisitions.',
  RECEPTION: 'Reservations, report reviews, and front-desk updates.',
  SALES: 'Captain order updates (approved, ready for pickup), requisitions, and report reviews.',
  KITCHEN: 'Incoming captain orders to approve or mark ready, plus requisition updates.',
  STORE_MANAGER: 'Requisition approvals and stock updates.',
};

const TYPE_BADGE: Record<string, { label: string; cls: string }> = {
  CAPTAIN_ORDER:    { label: 'Captain Order',  cls: 'bg-indigo-100 text-indigo-800' },
  CAPTAIN_APPROVED: { label: 'Approved',       cls: 'bg-green-100 text-green-800' },
  ORDER_READY:      { label: 'Ready',          cls: 'bg-emerald-100 text-emerald-800' },
  CAPTAIN_CANCELLED:{ label: 'Cancelled',      cls: 'bg-red-100 text-red-800' },
  RESERVATION:      { label: 'Reservation',    cls: 'bg-sky-100 text-sky-800' },
  BOOKING:          { label: 'Booking',        cls: 'bg-purple-100 text-purple-800' },
  EXPENSE:          { label: 'Requisition',    cls: 'bg-amber-100 text-amber-800' },
  REPORT:           { label: 'Report',         cls: 'bg-neutral-200 text-neutral-800' },
  REPORT_REVIEWED:  { label: 'Reviewed',       cls: 'bg-green-100 text-green-800' },
  ORDER_CANCELLED:  { label: 'Order Cancelled',cls: 'bg-red-100 text-red-800' },
};

function targetLink(type: string, role: Role): { to: string; label: string } | null {
  if (type === 'CAPTAIN_ORDER' || type === 'CAPTAIN_APPROVED' || type === 'ORDER_READY' || type === 'CAPTAIN_CANCELLED') {
    if (role === 'KITCHEN') return { to: '/kitchen', label: 'Open Kitchen' };
    if (role === 'SALES') return { to: '/orders', label: 'Open Orders' };
    return null;
  }
  if (type === 'RESERVATION') return { to: '/reservations', label: 'Open Reservations' };
  if (type === 'BOOKING') return { to: '/bookings', label: 'Open Bookings' };
  if (type === 'EXPENSE') {
    return role === 'MANAGER' || role === 'RECEPTION'
      ? { to: '/requisitions', label: 'Open Requisitions' }
      : { to: '/expenses', label: 'View Requisitions' };
  }
  if (type === 'REPORT' || type === 'REPORT_REVIEWED') return { to: '/reports', label: 'Open Reports' };
  if (type === 'ORDER_CANCELLED') return { to: '/orders', label: 'Open Orders' };
  return null;
}

function notifyBadge() {
  window.dispatchEvent(new Event('notifications-updated'));
}

export default function Notifications() {
  const { user } = useAuth();
  const role = user!.role;
  const { data, loading, reload } = useLoad<Notif[]>('/notifications');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [doneMap, setDoneMap] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;
  const { slice, page, total: pages, setPage } = usePaginate(items, 8);

  async function markAll() {
    try {
      await api('/notifications/read-all', { method: 'PATCH' });
      notifyBadge();
      reload();
    } catch (e: any) { setError(e.message); }
  }

  async function markOne(id: string) {
    try {
      await api(`/notifications/${id}/read`, { method: 'PATCH' });
      notifyBadge();
      reload();
    } catch {}
  }

  async function runCaptainAction(n: Notif, action: 'approve' | 'notify-ready') {
    if (!n.reference_id) return;
    setBusyId(`${n.id}:${action}`);
    setError('');
    try {
      await api(`/reservations/${n.reference_id}/${action}`, { method: 'POST' });
      if (!n.read_at) {
        await api(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
      }
      setDoneMap((m) => ({
        ...m,
        [n.id]: action === 'approve' ? 'Order approved — Services notified' : 'Marked ready — Services notified',
      }));
      notifyBadge();
      reload();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const canActOnCaptain = role === 'KITCHEN' || role === 'MANAGER';

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHead title="Notifications" hint={ROLE_HINT[role]} />
        {unread > 0 && (
          <button className="btn-light text-sm" onClick={markAll}>Mark all as read</button>
        )}
      </div>

      {error && <div className="mb-4"><ErrorText text={error} /></div>}

      <div className="card divide-y divide-black/5 p-0 overflow-hidden">
        {loading ? (
          <div className="p-8"><Spinner /></div>
        ) : !items.length ? (
          <Empty text="No notifications yet." />
        ) : (
          slice.map((n) => {
            const badge = TYPE_BADGE[n.type];
            const link = targetLink(n.type, role);
            const isCaptainActionable = canActOnCaptain && n.type === 'CAPTAIN_ORDER' && !!n.reference_id;
            const approving = busyId === `${n.id}:approve`;
            const readying = busyId === `${n.id}:notify-ready`;
            return (
              <div
                key={n.id}
                onClick={() => { if (!n.read_at) markOne(n.id); }}
                className={`flex items-start gap-3 px-5 py-4 transition ${!n.read_at ? 'bg-amber-50/80 cursor-pointer hover:bg-amber-100/70' : 'hover:bg-neutral-50'}`}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${!n.read_at ? 'bg-red-500' : 'bg-transparent'}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`text-sm ${!n.read_at ? 'font-semibold text-neutral-900' : 'text-neutral-700'}`}>{n.title}</p>
                    {badge && (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>{badge.label}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-600">{n.body}</p>
                  <p className="mt-1 text-xs text-neutral-400">
                    {n.created_at}{n.created_by_name ? ` · ${n.created_by_name}` : ''}
                  </p>

                  {doneMap[n.id] && (
                    <p className="mt-2 text-xs font-medium text-green-700">{doneMap[n.id]}</p>
                  )}

                  {(isCaptainActionable || link) && (
                    <div className="mt-2.5 flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                      {isCaptainActionable && (
                        <>
                          <button
                            className="btn-xs"
                            disabled={!!busyId}
                            onClick={() => runCaptainAction(n, 'approve')}
                          >
                            {approving ? <><BtnSpinner /> Approving…</> : 'Approve order'}
                          </button>
                          <button
                            className="btn-xs-light text-emerald-700"
                            disabled={!!busyId}
                            onClick={() => runCaptainAction(n, 'notify-ready')}
                          >
                            {readying ? <><BtnSpinner /> Sending…</> : 'Order ready → Notify Services'}
                          </button>
                        </>
                      )}
                      {link && (
                        <Link to={link.to} className="btn-xs-light">{link.label}</Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />
    </>
  );
}
