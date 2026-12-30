import { api } from '../api';
import { Empty, PageHead, Spinner, useLoad } from '../ui';

interface Notif {
  id: string; title: string; body: string;
  read_at: string | null; created_at: string;
}

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
    + ' · ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export default function Notifications() {
  const { data, loading, reload } = useLoad<Notif[]>('/notifications');
  const sorted = (data ?? []).slice().sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const unread = sorted.filter(n => !n.read_at).length;

  async function markAll() {
    try { await api('/notifications/read-all', { method: 'PATCH' }); reload(); } catch {}
  }

  async function markOne(id: string) {
    try { await api(`/notifications/${id}/read`, { method: 'PATCH' }); reload(); } catch {}
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <PageHead title="Notifications" hint="Messages from the kitchen and system." />
        {unread > 0 && (
          <button className="btn-light text-sm" onClick={markAll}>Mark all as read</button>
        )}
      </div>
      <div className="card divide-y divide-black/5 p-0 overflow-hidden">
        {loading ? (
          <div className="p-8"><Spinner /></div>
        ) : !sorted.length ? (
          <Empty text="No notifications yet." />
        ) : (
          sorted.map(n => (
            <div
              key={n.id}
              onClick={() => { if (!n.read_at) markOne(n.id); }}
              className={`flex items-start gap-3 px-5 py-4 ${!n.read_at ? 'bg-amber-50 cursor-pointer hover:bg-amber-100' : 'hover:bg-neutral-50'}`}
            >
              {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />}
              {n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0" />}
              <div className="min-w-0 flex-1">
                <p className={`text-sm ${!n.read_at ? 'font-semibold text-neutral-900' : 'text-neutral-700'}`}>{n.title}</p>
                <p className="text-xs text-neutral-500 mt-0.5">{n.body}</p>
                <p className="text-xs text-neutral-400 mt-1">{fmtDateTime(n.created_at)}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
