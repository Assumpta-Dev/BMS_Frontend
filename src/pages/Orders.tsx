import { useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, day, Empty, ErrorText, Field, fmt, METHOD, Modal, PageHead, Paginate, Spinner, useLoad, usePaginate, when, useBtn, BtnSpinner } from '../ui';
import { IconBar, IconCaptain, IconPrint } from '../Icons';
import type { Item } from './Inventory';

interface Row { id: string; number: string; customer: string | null; table_no: string | null; status: string; payment_method: string | null; total: number; created_at: string; created_by_name: string }
interface Full extends Row { payment_ref: string | null; paid_at: string | null; paid_by_name: string | null; business_name: string; amount_paid: number; items: { name: string; qty: number; unit_price: number; line_total: number }[] }

interface ResRow { id: string; number: string; nbr: string | null; reservation_date: string; guest_name: string; guest_surname: string | null; guest_phone: string | null; activity: string | null; status: string; total: number; advance_paid: number; remaining_paid: number; payment_method: string | null; created_at: string; created_by_name: string; fully_paid_at: string | null }
interface ResFull extends ResRow { payment_ref: string | null; notes: string | null; approved_at: string | null; approved_by_name: string | null; business_name: string; total_paid: number; items: { name: string; qty: number; unit_price: number; line_total: number }[] }

const STATUS_COLOR: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-800',
};

export default function Orders() {
  const { user } = useAuth();
  const role = user!.role;
  if (role === 'RECEPTION') return (
    <>
      <PageHead title="Orders" hint="Create and manage reservation orders." />
      <ReceptionReservationsTab />
    </>
  );
  if (role === 'SALES') return <SalesView />;
  return <ManagerOrdersView />;
}

function SalesView() {
  const [tab, setTab] = useState<'bar' | 'captain'>('bar');
  return (
    <>
      <PageHead title="Bar / Restaurant" hint="" />
      <div className="mb-5 flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5 w-fit">
        {(['bar', 'captain'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${tab === t ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
            {t === 'bar' ? <><IconBar size={14} className="inline mr-1" />Bar Orders</> : <><IconCaptain size={14} className="inline mr-1" />Captain Orders</>}
          </button>
        ))}
      </div>
      {tab === 'bar' ? <BarOrdersTab /> : <CaptainOrdersTab />}
    </>
  );
}

function ManagerOrdersView() {
  const [tab, setTab] = useState<'bar' | 'captain'>('bar');
  return (
    <>
      <PageHead title="Orders" hint="" />
      <div className="mb-5 flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5 w-fit">
        {(['bar', 'captain'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-5 py-2 text-sm font-medium transition ${tab === t ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
            {t === 'bar' ? <><IconBar size={14} className="inline mr-1" />Bar / Restaurant Orders</> : <><IconCaptain size={14} className="inline mr-1" />Captain Orders</>}
          </button>
        ))}
      </div>
      {tab === 'bar' ? <BarOrdersTab /> : <CaptainOrdersTab />}
    </>
  );
}

function BarOrdersTab() {
  const { data, loading, reload } = useLoad<Row[]>('/orders');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const { slice, page, total: pages, setPage } = usePaginate(data || []);
  return (
    <>
      <div className="mb-4 flex justify-end"><button className="btn" onClick={() => setCreating(true)}>New order</button></div>
      <div className="card overflow-x-auto p-2">
        {loading ? <Spinner /> : !data?.length ? <Empty text="No orders yet." /> : (
          <table className="w-full">
            <thead><tr><th className="th">No.</th><th className="th">Customer</th><th className="th">Taken by</th><th className="th">Status</th><th className="th text-right">Total</th></tr></thead>
            <tbody>
              {slice.map((o) => (
                <tr key={o.id} onClick={() => setOpenId(o.id)} className="cursor-pointer border-t border-black/5 hover:bg-black/[0.03]">
                  <td className="td font-medium">{o.number}<div className="text-xs font-normal text-neutral-500">{when(o.created_at)}</div></td>
                  <td className="td">{o.customer || '—'}{o.table_no ? ` (table ${o.table_no})` : ''}</td>
                  <td className="td">{o.created_by_name}</td>
                  <td className="td"><Badge s={o.status} /></td>
                  <td className="td text-right tabular-nums">{fmt(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />
      {creating && <NewOrder onClose={() => setCreating(false)} onDone={(id) => { setCreating(false); reload(); setOpenId(id); }} />}
      {openId && <BarDetail id={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </>
  );
}

function NewOrder({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const [customer, setCustomer] = useState('');
  const [tableNo, setTableNo] = useState('');
  const [error, setError] = useState('');
  const emptyRow = () => ({ desc: '', qty: '', price: '' });
  const [rows, setRows] = useState([emptyRow(), emptyRow(), emptyRow(), emptyRow(), emptyRow(), emptyRow(), emptyRow(), emptyRow()]);
  const upd = (i: number, f: 'desc' | 'qty' | 'price', v: string) =>
    setRows(rows.map((r, k) => k === i ? { ...r, [f]: v } : r));
  const filled = rows.filter((r) => r.desc.trim() && Number(r.qty) > 0);
  const total = filled.reduce((s, r) => s + Number(r.qty) * Number(r.price), 0);
  const [busy, runSave] = useBtn(async () => {
    if (!filled.length) { setError('Add at least one item'); return; }
    try {
      const res = await api<{ id: string }>('/orders', {
        method: 'POST',
        body: { customer, tableNo, items: filled.map((r) => ({ name: r.desc.trim(), qty: Number(r.qty), unitPrice: Number(r.price) })) },
      });
      onDone(res.id);
    } catch (e: any) { setError(e.message); }
  });
  return (
    <Modal title="New Bar / Restaurant Order" onClose={onClose} wide>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Customer (optional)"><input className="input" value={customer} onChange={(e) => setCustomer(e.target.value)} /></Field>
          <Field label="Table / room (optional)"><input className="input" value={tableNo} onChange={(e) => setTableNo(e.target.value)} /></Field>
        </div>
        <div className="overflow-hidden rounded-xl border border-black">
          <table className="w-full text-sm border-collapse">
            <thead><tr className="bg-neutral-50">
              <th className="border border-black px-2 py-2 text-center w-14">Qty</th>
              <th className="border border-black px-2 py-2 text-left">Description</th>
              <th className="border border-black px-2 py-2 text-right w-24">U.Price</th>
              <th className="border border-black px-2 py-2 text-right w-24">T. Price</th>
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const t = Number(r.qty) * Number(r.price);
                return (
                  <tr key={i}>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 text-center bg-transparent outline-none" type="number" min="0" value={r.qty} onChange={(e) => upd(i, 'qty', e.target.value)} /></td>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 bg-transparent outline-none" value={r.desc} onChange={(e) => upd(i, 'desc', e.target.value)} /></td>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 text-right bg-transparent outline-none" type="number" min="0" value={r.price} onChange={(e) => upd(i, 'price', e.target.value)} /></td>
                    <td className="border border-black px-2 py-2 text-right text-neutral-700">{t > 0 ? Math.round(t).toLocaleString() : ''}</td>
                  </tr>
                );
              })}
              <tr className="font-bold bg-neutral-50">
                <td colSpan={3} className="border border-black px-2 py-2 text-right">TOTAL</td>
                <td className="border border-black px-2 py-2 text-right">{total > 0 ? Math.round(total).toLocaleString() : ''}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <ErrorText text={error} />
        <button className="btn w-full" onClick={runSave} disabled={busy}>{busy ? <><BtnSpinner /> Creating…</> : 'Create order'}</button>
      </div>
    </Modal>
  );
}

function BarDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { user } = useAuth();
  const { data: o, reload, error: loadErr } = useLoad<Full>(`/orders/${id}`);
  const { data: inventory } = useLoad<Item[]>('/inventory');
  const [method, setMethod] = useState('CASH');
  const [ref, setRef] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [error, setError] = useState('');
  const [addQty, setAddQty] = useState<Record<string, number>>({});
  const [addSearch, setAddSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  async function act(path: string, body?: unknown) {
    try { await api(`/orders/${id}/${path}`, { method: 'POST', body }); await reload(); onChanged(); }
    catch (e: any) { setError(e.message); }
  }
  const addChosen = (inventory || []).filter((i) => addQty[i.id] > 0);
  const bump = (i: Item, d: number) => setAddQty({ ...addQty, [i.id]: Math.max(0, (addQty[i.id] || 0) + d) });
  const shown = (inventory || []).filter((i) => i.name.toLowerCase().includes(addSearch.toLowerCase()));
  const outstanding = o ? o.total - (o.amount_paid ?? 0) : 0;
  const [addingItems, runAddItems] = useBtn(async () => {
    if (!addChosen.length) return;
    try {
      await api(`/orders/${id}/add-items`, { method: 'POST', body: { items: addChosen.map((i) => ({ itemId: i.id, qty: addQty[i.id] })) } });
      setAddQty({}); setAddSearch(''); setShowAdd(false); await reload(); onChanged();
    } catch (e: any) { setError(e.message); }
  });
  const [cancelling, runCancel] = useBtn(async () => {
    if (!cancelReason.trim()) { setError('A cancellation reason is required'); return; }
    await act('cancel', { reason: cancelReason });
  });
  const [paying, runPay] = useBtn(async () => act('pay', { method, ref, amount: Number(payAmount) || outstanding }));
  const [deleting, runDelete] = useBtn(async () => {
    if (!confirm(`Delete order ${o?.number}? This cannot be undone.`)) return;
    try { await api(`/orders/${id}`, { method: 'DELETE' }); onChanged(); onClose(); }
    catch (e: any) { setError(e.message); }
  });

  if (loadErr) return <Modal title="Order" onClose={onClose}><ErrorText text={loadErr} /></Modal>;
  if (!o) return <Modal title="Order" onClose={onClose}><Spinner /></Modal>;

  const refLabel = method === 'MOMO' ? 'MoMo transaction ID' : method === 'PHONE' ? 'Phone number paid from' : method === 'BANK' ? 'Bank reference' : '';

  function printReceipt() {
    const w = window.open('', '_blank', 'width=360,height=600');
    if (!w) { setError('Please allow pop-ups to print the receipt.'); return; }
    w.document.write(`<html><head><title>Receipt ${o!.number}</title><style>
      @page{size:auto;margin:3mm}
      *{box-sizing:border-box}
      body{font-family:Arial,sans-serif;font-size:11px;padding:6px;width:100%;max-width:74mm;margin:0 auto;background:#fff;color:#000}
      .center{text-align:center}
      .biz{font-weight:bold;font-size:13px;text-transform:uppercase}
      .sub{font-size:10px;color:#555}
      .divider{border:none;border-top:1px dashed #999;margin:6px 0}
      table{width:100%;border-collapse:collapse;margin-top:4px;table-layout:fixed}
      th{font-size:9px;color:#555;text-align:left;padding:2px 0;border-bottom:1px solid #ccc}
      th.r,td.r{text-align:right;white-space:nowrap}
      td{font-size:10px;padding:2px 0;border-bottom:1px dotted #eee;word-wrap:break-word}
      .total-row td{font-weight:bold;font-size:11px;border-top:1px solid #000;border-bottom:none;padding-top:4px}
      .meta{font-size:10px;margin:2px 0}
      .paid-line{font-size:10px;color:#166534}
      .owed-line{font-size:10px;color:#991b1b;font-weight:bold}
    </style></head><body>
      <div class="center">
        <div class="biz">${o!.business_name}</div>
        <div class="sub">${o!.status === 'PAID' ? 'Payment Receipt' : 'Order (unpaid)'}</div>
      </div>
      <hr class="divider">
      <div class="meta">No: <b>${o!.number}</b></div>
      <div class="meta">Date: ${day(o!.paid_at || o!.created_at)}</div>
      ${o!.customer ? `<div class="meta">Customer: ${o!.customer}</div>` : ''}
      ${o!.table_no ? `<div class="meta">Table/Room: ${o!.table_no}</div>` : ''}
      <div class="meta">Served by: ${o!.created_by_name}</div>
      <hr class="divider">
      <table>
        <thead><tr><th>Item</th><th class="r" style="width:26px">Qty</th><th class="r" style="width:48px">U.Price</th><th class="r" style="width:52px">Total</th></tr></thead>
        <tbody>
          ${o!.items.map(i => `<tr><td>${i.name}</td><td class="r">${i.qty}</td><td class="r">${Math.round(i.unit_price).toLocaleString()}</td><td class="r">${Math.round(i.line_total).toLocaleString()}</td></tr>`).join('')}
          <tr class="total-row"><td colspan="3">TOTAL</td><td class="r">${Math.round(o!.total).toLocaleString()} RWF</td></tr>
        </tbody>
      </table>
      ${(o!.amount_paid ?? 0) > 0 ? `<div class="paid-line" style="margin-top:4px">Paid: ${Math.round(o!.amount_paid!).toLocaleString()} RWF</div>` : ''}
      ${outstanding > 0 ? `<div class="owed-line">Outstanding: ${Math.round(outstanding).toLocaleString()} RWF</div>` : ''}
      ${o!.status === 'PAID' ? `<hr class="divider"><div class="meta">Payment: <b>${METHOD[o!.payment_method||'']||o!.payment_method||''}</b>${o!.payment_ref ? ` (${o!.payment_ref})` : ''}</div><div class="meta">Received by: ${o!.paid_by_name}</div>` : ''}
      <hr class="divider">
      <div class="center sub">Thank you!</div>
    </body></html>`);
    w.document.close(); w.focus(); w.print();
  }

  return (
    <Modal title={`Order ${o.number}`} onClose={onClose}>
      <div className="space-y-4">
        {/* Header row: status + print + delete */}
        <div className="flex items-center justify-between gap-2">
          <Badge s={o.status} />
          <div className="flex items-center gap-2">
            {(user?.role === 'MANAGER' || o.status === 'PENDING' || o.status === 'CANCELLED') && (
              <button className="btn-light text-xs text-red-700" onClick={runDelete} disabled={deleting}>
                {deleting ? <BtnSpinner /> : 'Delete'}
              </button>
            )}
            <button className="btn-light text-xs" onClick={printReceipt}>
              <IconPrint size={13} className="inline mr-1" />Print receipt
            </button>
          </div>
        </div>

        {/* Order info */}
        <div className="rounded-2xl bg-neutral-100 p-4 text-sm space-y-1">
          <div className="flex justify-between">
            <span className="text-neutral-500">Order no.</span>
            <span className="font-semibold">{o.number}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Date</span>
            <span>{day(o.paid_at || o.created_at)}</span>
          </div>
          {o.customer && <div className="flex justify-between"><span className="text-neutral-500">Customer</span><span>{o.customer}</span></div>}
          {o.table_no && <div className="flex justify-between"><span className="text-neutral-500">Table / room</span><span>{o.table_no}</span></div>}
          <div className="flex justify-between">
            <span className="text-neutral-500">Served by</span>
            <span>{o.created_by_name}</span>
          </div>
        </div>

        {/* Items table */}
        <div className="overflow-hidden rounded-2xl border border-black/20">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-neutral-50 text-xs text-neutral-500">
                <th className="px-3 py-2 text-left">Item</th>
                <th className="px-3 py-2 text-center">Qty</th>
                <th className="px-3 py-2 text-right">U.Price</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((i, k) => (
                <tr key={k} className="border-t border-black/10">
                  <td className="px-3 py-2">{i.name}</td>
                  <td className="px-3 py-2 text-center">{i.qty}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{Math.round(i.unit_price).toLocaleString()}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-medium">{Math.round(i.line_total).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-black/10 bg-neutral-50 font-bold">
                <td colSpan={3} className="px-3 py-2 text-right">TOTAL</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(o.total)}</td>
              </tr>
              {(o.amount_paid ?? 0) > 0 && (
                <tr className="text-green-700 text-xs">
                  <td colSpan={3} className="px-3 py-1 text-right">Paid</td>
                  <td className="px-3 py-1 text-right tabular-nums">{fmt(o.amount_paid!)}</td>
                </tr>
              )}
              {outstanding > 0 && (
                <tr className="text-red-700 text-xs font-semibold">
                  <td colSpan={3} className="px-3 py-1 text-right">Outstanding</td>
                  <td className="px-3 py-1 text-right tabular-nums">{fmt(outstanding)}</td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>

        {o.status === 'PAID' && o.payment_method && (
          <div className="rounded-2xl bg-green-50 px-4 py-3 text-sm space-y-0.5">
            <p className="text-green-800">Paid via <b>{METHOD[o.payment_method] || o.payment_method}</b>{o.payment_ref ? ` · ${o.payment_ref}` : ''}</p>
            {o.paid_by_name && <p className="text-green-700 text-xs">Received by {o.paid_by_name}</p>}
          </div>
        )}

        <ErrorText text={error} />

        {o.status === 'PENDING' && (
          <>
            <button className="btn-light w-full" onClick={() => setShowAdd(!showAdd)}>+ Add more items</button>
            {showAdd && (
              <div className="rounded-2xl bg-neutral-50 p-3 space-y-2">
                <input className="input" placeholder="Search items..." value={addSearch} onChange={(e) => setAddSearch(e.target.value)} />
                <div className="max-h-48 overflow-y-auto rounded-xl bg-white">
                  {shown.map((i) => (
                    <div key={i.id} className="flex items-center justify-between border-b border-black/5 px-3 py-2 last:border-0">
                      <div><p className="text-sm font-medium">{i.name}</p><p className="text-xs text-neutral-500">{fmt(i.unit_price)}</p></div>
                      <div className="flex items-center gap-2">
                        <button className="btn-light !px-3" onClick={() => bump(i, -1)}>-</button>
                        <span className="w-6 text-center text-sm">{addQty[i.id] || 0}</span>
                        <button className="btn-light !px-3" onClick={() => bump(i, 1)}>+</button>
                      </div>
                    </div>
                  ))}
                </div>
                {addChosen.length > 0 && <button className="btn w-full" onClick={runAddItems} disabled={addingItems}>{addingItems ? <><BtnSpinner /> Adding…</> : `Add ${addChosen.length} item(s) to order`}</button>}
              </div>
            )}
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(METHOD).map(([k, v]) => (
                <button key={k} onClick={() => setMethod(k)} className={`rounded-xl px-2 py-2.5 text-xs font-medium ring-1 ${method === k ? 'bg-neutral-900 text-white ring-neutral-900' : 'bg-white ring-black/10'}`}>{v}</button>
              ))}
            </div>
            {refLabel && <Field label={refLabel}><input className="input" value={ref} onChange={(e) => setRef(e.target.value)} /></Field>}
            <Field label={`Amount to pay (max ${fmt(outstanding)})`}>
              <input className="input" type="number" min="1" max={outstanding} placeholder={String(Math.round(outstanding))}
                value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </Field>
            <button className="btn w-full" onClick={runPay} disabled={paying}>
              {paying ? <><BtnSpinner /> Processing…</> : Number(payAmount) > 0 && Number(payAmount) < outstanding ? `Pay ${fmt(Number(payAmount))} (partial)` : `Confirm full payment — ${fmt(outstanding)}`}
            </button>
            {!showCancel
              ? <button className="w-full rounded-full py-2 text-sm text-red-700 hover:bg-red-50" onClick={() => setShowCancel(true)}>Cancel order</button>
              : <div className="space-y-2 rounded-2xl bg-red-50 p-3">
                  <p className="text-sm font-medium text-red-800">Reason for cancellation</p>
                  <input className="input" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Required" />
                  <div className="flex gap-2">
                    <button className="btn w-full bg-red-600 hover:bg-red-700" onClick={runCancel} disabled={cancelling}>{cancelling ? <><BtnSpinner /> Cancelling…</> : 'Confirm cancel'}</button>
                    <button className="btn-light" onClick={() => setShowCancel(false)}>Back</button>
                  </div>
                </div>
            }
          </>
        )}
      </div>
    </Modal>
  );
}

function ReceptionReservationsTab() {
  return <ReservationsTabInner label="New reservation" type="RESERVATION" />;
}

function CaptainOrdersTab() {
  const { data, loading, reload } = useLoad<ResRow[]>('/reservations?type=CAPTAIN');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const { slice, page, total: pages, setPage } = usePaginate(data || []);
  return (
    <>
      <div className="mb-4 flex justify-end">
        <button className="btn" onClick={() => setCreating(true)}>New captain order</button>
      </div>
      <div className="card overflow-x-auto p-2">
        {loading ? <Spinner /> : !data?.length ? <Empty text="No captain orders yet." /> : (
          <table className="w-full text-sm">
            <thead><tr>
              <th className="th">No.</th>
              <th className="th">Client</th>
              <th className="th">Date</th>
              <th className="th">Status</th>
              <th className="th text-right">Total</th>
            </tr></thead>
            <tbody>
              {slice.map((r) => (
                <tr key={r.id} onClick={() => setOpenId(r.id)} className="cursor-pointer border-t border-black/5 hover:bg-black/[0.03]">
                  <td className="td font-medium">{r.number}<div className="text-xs font-normal text-neutral-500">{when(r.created_at)}</div></td>
                  <td className="td font-medium">{r.guest_name}{r.guest_surname ? ` ${r.guest_surname}` : ''}</td>
                  <td className="td whitespace-nowrap">{day(r.reservation_date)}</td>
                  <td className="td"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLOR[r.status]}`}>{r.status}</span></td>
                  <td className="td text-right tabular-nums">{fmt(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />
      {creating && <NewCaptainOrder onClose={() => setCreating(false)} onDone={(id) => { setCreating(false); reload(); setOpenId(id); }} />}
      {openId && <CaptainDetail id={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </>
  );
}

function ReservationsTabInner({ label, type }: { label: string; type: string }) {
  const { data, loading, reload } = useLoad<ResRow[]>(`/reservations?type=${type}`);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const { slice, page, total: pages, setPage } = usePaginate(data || []);
  return (
    <>
      <div className="mb-4 flex justify-end">
        <button className="btn" onClick={() => setCreating(true)}>{label}</button>
      </div>
      <div className="card overflow-x-auto p-2">
        {loading ? <Spinner /> : !data?.length ? <Empty text="No captain orders yet." /> : (
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="th">No.</th><th className="th">Client</th><th className="th">Date</th>
                <th className="th">Activity</th><th className="th">Status</th>
                <th className="th text-right">Total</th><th className="th text-right">Paid</th><th className="th text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {slice.map((r) => {
                const paid = r.advance_paid + r.remaining_paid;
                const balance = r.total - paid;
                return (
                  <tr key={r.id} onClick={() => setOpenId(r.id)} className="cursor-pointer border-t border-black/5 hover:bg-black/[0.03]">
                    <td className="td font-medium">{r.number}<div className="text-xs font-normal text-neutral-500">{when(r.created_at)}</div></td>
                    <td className="td font-medium">{r.guest_name}</td>
                    <td className="td whitespace-nowrap">{day(r.reservation_date)}</td>
                    <td className="td text-neutral-500">{r.activity || '-'}</td>
                    <td className="td">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLOR[r.status]}`}>{r.status}</span>
                      {r.fully_paid_at && <div className="mt-0.5 text-xs text-green-700">Fully paid</div>}
                    </td>
                    <td className="td text-right tabular-nums">{fmt(r.total)}</td>
                    <td className="td text-right tabular-nums text-green-700">{fmt(paid)}</td>
                    <td className={`td text-right tabular-nums font-semibold ${balance > 0 ? 'text-red-700' : 'text-green-700'}`}>{fmt(balance)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />
      {creating && <NewReservationOrder onClose={() => setCreating(false)} onDone={(id) => { setCreating(false); reload(); setOpenId(id); }} />}
      {openId && <CaptainDetail id={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </>
  );
}

function NewReservationOrder({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [phone, setPhone] = useState('');
  const [activity, setActivity] = useState('');
  const [nbr, setNbr] = useState('');
  const [description, setDescription] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');
  const [payMethod, setPayMethod] = useState('');
  const [payRef, setPayRef] = useState('');
  const [error, setError] = useState('');
  const [busy, runSave] = useBtn(async () => {
    if (!firstName.trim()) { setError('First name is required'); return; }
    try {
      const r = await api<{ id: string }>('/reservations', {
        method: 'POST',
        body: { guestName: firstName, guestSurname: surname || null, guestPhone: phone || null, reservationDate: date, activity, nbr: nbr || null, notes: description || null, advancePaid: Number(advancePaid) || 0, paymentMethod: payMethod || null, paymentRef: payRef || null, orderType: 'RESERVATION' },
      });
      onDone(r.id);
    } catch (e: any) { setError(e.message); }
  });
  return (
    <Modal title="New Reservation Order" onClose={onClose} wide>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date *"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Nbr (optional)"><input className="input" placeholder="e.g. room or ref number" value={nbr} onChange={(e) => setNbr(e.target.value)} /></Field>
          <Field label="First name *"><input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} /></Field>
          <Field label="Surname"><input className="input" value={surname} onChange={(e) => setSurname(e.target.value)} /></Field>
          <Field label="Phone / Tel"><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label="Activity (optional)"><input className="input" placeholder="e.g. Lunch, Conference, Dinner" value={activity} onChange={(e) => setActivity(e.target.value)} /></Field>
        </div>
        <Field label="Order description">
          <textarea className="input min-h-[100px]" placeholder="Describe what the guest needs to order..." value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Advance payment (RWF)"><input className="input" type="number" min="0" value={advancePaid} onChange={(e) => setAdvancePaid(e.target.value)} /></Field>
          <Field label="Payment method">
            <select className="input" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value=""> if paying now </option>
              {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          {payMethod && payMethod !== 'CASH' && (
            <Field label="Reference"><input className="input" value={payRef} onChange={(e) => setPayRef(e.target.value)} /></Field>
          )}
        </div>
        <ErrorText text={error} />
        <button className="btn w-full" onClick={runSave} disabled={busy}>{busy ? <><BtnSpinner /> Creating…</> : 'Create reservation order'}</button>
      </div>
    </Modal>
  );
}

function NewCaptainOrder({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [client, setClient] = useState('');
  const emptyRow = () => ({ desc: '', qty: '', price: '' });
  const [rows, setRows] = useState([emptyRow()]);
  const [error, setError] = useState('');

  function updAndGrow(i: number, f: 'desc' | 'qty' | 'price', v: string) {
    const next = rows.map((r, k) => k === i ? { ...r, [f]: v } : r);
    if (i === next.length - 1 && v.trim()) next.push(emptyRow());
    setRows(next);
  }
  const removeRow = (i: number) => setRows(rows.filter((_, k) => k !== i));
  const filled = rows.filter((r) => r.desc.trim() && Number(r.qty) > 0);
  const total = filled.reduce((s, r) => s + Number(r.qty) * Number(r.price), 0);

  const [busy, runSave] = useBtn(async () => {
    if (!client.trim()) { setError('Client name is required'); return; }
    if (!filled.length) { setError('Add at least one item'); return; }
    try {
      const r = await api<{ id: string }>('/reservations', {
        method: 'POST',
        body: { guestName: client, reservationDate: date, orderType: 'CAPTAIN', items: filled.map((r) => ({ name: r.desc.trim(), qty: Number(r.qty), unitPrice: Number(r.price) })) },
      });
      onDone(r.id);
    } catch (e: any) { setError(e.message); }
  });

  return (
    <Modal title="New Captain Order" onClose={onClose} wide>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex-1"><label className="label">Client</label><input className="input" placeholder="Client name" value={client} onChange={(e) => setClient(e.target.value)} /></div>
          <div><label className="label">Date</label><input className="input w-36" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        </div>
        <div className="overflow-hidden rounded-xl border border-black">
          <table className="w-full text-sm border-collapse">
            <thead><tr className="bg-neutral-50">
              <th className="border border-black px-2 py-2 text-center w-14">Qty</th>
              <th className="border border-black px-2 py-2 text-left">Description</th>
              <th className="border border-black px-2 py-2 text-right w-24">U.Price</th>
              <th className="border border-black px-2 py-2 text-right w-24">T. Price</th>
              <th className="border border-black w-8" />
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const t = Number(r.qty) * Number(r.price);
                return (
                  <tr key={i}>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 text-center bg-transparent outline-none" value={r.qty} onChange={(e) => updAndGrow(i, 'qty', e.target.value)} type="number" min="0" /></td>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 bg-transparent outline-none" value={r.desc} onChange={(e) => updAndGrow(i, 'desc', e.target.value)} /></td>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 text-right bg-transparent outline-none" value={r.price} onChange={(e) => updAndGrow(i, 'price', e.target.value)} type="number" min="0" /></td>
                    <td className="border border-black px-2 py-2 text-right text-neutral-700">{t > 0 ? Math.round(t).toLocaleString() : ''}</td>
                    <td className="border border-black px-1 py-2 text-center">{rows.length > 1 && <button type="button" onClick={() => removeRow(i)} className="text-red-400 hover:text-red-600 text-xs px-1">x</button>}</td>
                  </tr>
                );
              })}
              <tr className="font-bold bg-neutral-50">
                <td colSpan={3} className="border border-black px-2 py-2 text-right">TOTAL</td>
                <td className="border border-black px-2 py-2 text-right">{total > 0 ? Math.round(total).toLocaleString() : ''}</td>
                <td className="border border-black" />
              </tr>
            </tbody>
          </table>
        </div>
        <ErrorText text={error} />
        <button className="btn w-full" onClick={runSave} disabled={busy}>{busy ? <><BtnSpinner /> Creating…</> : 'Create captain order'}</button>
      </div>
    </Modal>
  );
}

function CaptainDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { user } = useAuth();
  const { data: o, reload, error: loadErr } = useLoad<ResFull>(`/reservations/${id}`);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(false);
  const emptyRow = () => ({ desc: '', qty: '', price: '' });
  const [addRows, setAddRows] = useState([emptyRow(), emptyRow(), emptyRow()]);
  const printRef = useRef<HTMLDivElement>(null);
  const isManager = user!.role === 'MANAGER';
  const isSales = user!.role === 'SALES';

  const updAdd = (i: number, f: 'desc' | 'qty' | 'price', v: string) =>
    setAddRows(addRows.map((r, k) => k === i ? { ...r, [f]: v } : r));
  const filledAdd = addRows.filter((r) => r.desc.trim() && Number(r.qty) > 0);

  async function act(path: string, body?: unknown) {
    try { await api(`/reservations/${id}/${path}`, { method: 'POST', body }); await reload(); onChanged(); setError(''); }
    catch (e: any) { setError(e.message); }
  }

  const [deleting, runDelete] = useBtn(async () => {
    if (!confirm('Delete this captain order? This cannot be undone.')) return;
    try { await api(`/reservations/${id}`, { method: 'DELETE' }); onChanged(); onClose(); }
    catch (e: any) { setError(e.message); }
  });
  const [approving, runApprove] = useBtn(() => act('approve'));
  const [cancelling, runCancel] = useBtn(() => act('cancel'));
  const [addingItems, runAddItems] = useBtn(async () => {
    if (!filledAdd.length) return;
    try {
      await api(`/reservations/${id}/add-items`, { method: 'POST', body: { items: filledAdd.map((r) => ({ name: r.desc.trim(), qty: Number(r.qty), unitPrice: Number(r.price) })) } });
      setAddRows([emptyRow(), emptyRow(), emptyRow()]); setShowAdd(false); await reload(); onChanged();
    } catch (e: any) { setError(e.message); }
  });

  if (loadErr) return <Modal title="Captain Order" onClose={onClose}><ErrorText text={loadErr} /></Modal>;
  if (!o) return <Modal title="Captain Order" onClose={onClose}><Spinner /></Modal>;

  function print() {
    const order = o!;
    const w = window.open('', '_blank', 'width=360,height=600');
    if (!w) { setError('Please allow pop-ups to print the slip.'); return; }
    w.document.write(`<html><head><title>Captain Order ${order.number}</title><style>
      @page{size:auto;margin:3mm}
      *{box-sizing:border-box}
      body{font-family:Arial,sans-serif;font-size:11px;padding:6px;width:100%;max-width:74mm;margin:0 auto;background:#fff;color:#000}
      .biz{font-weight:bold;font-size:12px;text-transform:uppercase}
      .top-row{display:flex;justify-content:space-between;align-items:flex-start;gap:6px}
      .order-no{text-align:center;font-size:12px;font-weight:bold;margin:6px 0 4px}
      table{width:100%;border-collapse:collapse;margin-top:4px;table-layout:fixed}
      th,td{border:1px solid #000;padding:3px 4px;font-size:10px;word-wrap:break-word}
      th{font-weight:bold;text-align:center}
      td.qty{text-align:center}
      td.desc{text-align:left}
      td.price{text-align:right;white-space:nowrap}
      .total-row td{font-weight:bold;text-align:right}
    </style></head><body>
      <div class="top-row">
        <div>
          <div class="biz">${order.business_name}</div>
        </div>
        <div style="text-align:right;font-size:10px;white-space:nowrap">Date: ${order.reservation_date.replace(/^(\d{4})-(\d{2})-(\d{2}).*/, '$3/$2/$1')}</div>
      </div>
      <div class="order-no">CAPTAIN ORDER N&deg;<span style="display:inline-block;border-bottom:1px dotted #000;padding:0 4px;margin-left:3px">${order.number}</span></div>
      <div style="font-size:10px;margin:4px 0">Client<span style="display:inline-block;border-bottom:1px dotted #000;padding:0 4px;margin-left:4px">${order.guest_name}${order.guest_surname ? ' ' + order.guest_surname : ''}</span></div>
      <table>
        <thead><tr><th style="width:28px">Qty</th><th>Description</th><th style="width:52px">U.Price</th><th style="width:54px">T. Price</th></tr></thead>
        <tbody>
          ${order.items.map((i: any) => `<tr><td class="qty">${i.qty}</td><td class="desc">${i.name}</td><td class="price">${Math.round(i.unit_price).toLocaleString()}</td><td class="price">${Math.round(i.line_total).toLocaleString()}</td></tr>`).join('')}
          <tr class="total-row"><td colspan="3" style="text-align:right">TOTAL</td><td style="text-align:right">${Math.round(order.total).toLocaleString()}</td></tr>
        </tbody>
      </table>
    </body></html>`);
    w.document.close(); w.focus(); w.print();
  }

  return (
    <Modal title={`Captain Order ${o.number}`} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_COLOR[o.status]}`}>{o.status}</span>
          <div className="ml-auto flex gap-2">
            {isManager && o.status === 'PENDING' && (
              <button className="btn" onClick={runApprove} disabled={approving}>{approving ? <><BtnSpinner /> Approving…</> : 'Approve'}</button>
            )}
            {(isSales || isManager) && o.status === 'PENDING' && (
              <button className="btn-light" onClick={() => setEditing(true)}>Edit</button>
            )}
            {o.status !== 'CANCELLED' && (
              <button className="btn-light text-red-700" onClick={runCancel} disabled={cancelling}>{cancelling ? <BtnSpinner /> : 'Cancel'}</button>
            )}
            {(isSales || isManager) && (o.status === 'PENDING' || o.status === 'CANCELLED') && (
              <button className="btn-light text-red-700" onClick={runDelete} disabled={deleting}>{deleting ? <BtnSpinner /> : 'Delete'}</button>
            )}
            <button className="btn-light" onClick={print}><IconPrint size={14} className="inline mr-1" />Print slip</button>
          </div>
        </div>
        <ErrorText text={error} />

        {o.status === 'PENDING' && (
          <div className="space-y-2">
            <button className="btn-light w-full" onClick={() => setShowAdd(!showAdd)}>+ Add more items to this order</button>
            {showAdd && (
              <div className="overflow-hidden rounded-xl border border-black">
                <table className="w-full text-sm border-collapse">
                  <thead><tr className="bg-neutral-50">
                    <th className="border border-black px-2 py-1.5 text-center w-14">Qty</th>
                    <th className="border border-black px-2 py-1.5 text-left">Description</th>
                    <th className="border border-black px-2 py-1.5 text-right w-24">U.Price</th>
                    <th className="border border-black px-2 py-1.5 text-right w-24">T. Price</th>
                  </tr></thead>
                  <tbody>
                    {addRows.map((r, i) => {
                      const t = Number(r.qty) * Number(r.price);
                      return (
                        <tr key={i}>
                          <td className="border border-black p-0"><input className="w-full px-2 py-1.5 text-center bg-transparent outline-none" type="number" min="0" value={r.qty} onChange={(e) => updAdd(i, 'qty', e.target.value)} /></td>
                          <td className="border border-black p-0"><input className="w-full px-2 py-1.5 bg-transparent outline-none" value={r.desc} onChange={(e) => updAdd(i, 'desc', e.target.value)} /></td>
                          <td className="border border-black p-0"><input className="w-full px-2 py-1.5 text-right bg-transparent outline-none" type="number" min="0" value={r.price} onChange={(e) => updAdd(i, 'price', e.target.value)} /></td>
                          <td className="border border-black px-2 py-1.5 text-right text-neutral-600">{t > 0 ? Math.round(t).toLocaleString() : ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filledAdd.length > 0 && <button className="btn w-full rounded-none rounded-b-xl" onClick={runAddItems} disabled={addingItems}>{addingItems ? <><BtnSpinner /> Adding…</> : `Add ${filledAdd.length} row(s) to order`}</button>}
              </div>
            )}
          </div>
        )}

        <div ref={printRef} className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-start justify-between mb-1">
            <p className="font-bold text-sm uppercase">{o.business_name}</p>
            <p className="text-xs">Date: <b>{day(o.reservation_date)}</b></p>
          </div>
          <p className="text-center text-sm font-bold mb-1">
            CAPTAIN ORDER N&deg;<span className="inline-block border-b border-dotted border-black min-w-[80px] ml-1">{o.number}</span>
          </p>
          <p className="text-xs mb-2">
            Client<span className="inline-block border-b border-dotted border-black min-w-[180px] ml-1">{o.guest_name}{o.guest_surname ? ` ${o.guest_surname}` : ''}</span>
          </p>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="border border-black px-2 py-1 text-center w-10">Qty</th>
                <th className="border border-black px-2 py-1 text-left">Description</th>
                <th className="border border-black px-2 py-1 text-center w-20">U.Price</th>
                <th className="border border-black px-2 py-1 text-center w-20">T. Price</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((i, k) => (
                <tr key={k}>
                  <td className="border border-black px-2 py-2 text-center">{i.qty}</td>
                  <td className="border border-black px-2 py-2">{i.name}</td>
                  <td className="border border-black px-2 py-2 text-right">{Math.round(i.unit_price).toLocaleString()}</td>
                  <td className="border border-black px-2 py-2 text-right">{Math.round(i.line_total).toLocaleString()}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td colSpan={3} className="border border-black px-2 py-1 text-right">TOTAL</td>
                <td className="border border-black px-2 py-1 text-right">{Math.round(o.total).toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      {editing && <EditCaptainOrder order={o} onClose={() => setEditing(false)} onDone={() => { setEditing(false); reload(); onChanged(); }} />}
    </Modal>
  );
}

function EditCaptainOrder({ order: o, onClose, onDone }: { order: ResFull; onClose: () => void; onDone: () => void }) {
  const emptyRow = () => ({ desc: '', qty: '', price: '' });
  const [date, setDate] = useState(o.reservation_date);
  const [client, setClient] = useState(o.guest_name);
  const [rows, setRows] = useState<{ desc: string; qty: string; price: string }[]>(
    [...o.items.map(i => ({ desc: i.name, qty: String(i.qty), price: String(Math.round(i.unit_price)) })), emptyRow()]
  );
  const [error, setError] = useState('');

  function updAndGrow(i: number, f: 'desc' | 'qty' | 'price', v: string) {
    const next = rows.map((r, k) => k === i ? { ...r, [f]: v } : r);
    if (i === next.length - 1 && v.trim()) next.push(emptyRow());
    setRows(next);
  }
  const removeRow = (i: number) => setRows(rows.filter((_, k) => k !== i));
  const filled = rows.filter(r => r.desc.trim() && Number(r.qty) > 0);
  const total = filled.reduce((s, r) => s + Number(r.qty) * Number(r.price), 0);

  const [busy, runSave] = useBtn(async () => {
    if (!client.trim()) { setError('Client name is required'); return; }
    if (!filled.length) { setError('Add at least one item'); return; }
    try {
      await api(`/reservations/${o.id}`, {
        method: 'PUT',
        body: { guestName: client, reservationDate: date, items: filled.map(r => ({ name: r.desc.trim(), qty: Number(r.qty), unitPrice: Number(r.price) })) },
      });
      onDone();
    } catch (e: any) { setError(e.message); }
  });

  return (
    <Modal title={`Edit Captain Order ${o.number}`} onClose={onClose} wide>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex-1"><label className="label">Client</label><input className="input" value={client} onChange={e => setClient(e.target.value)} /></div>
          <div><label className="label">Date</label><input className="input w-36" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
        </div>
        <div className="overflow-hidden rounded-xl border border-black">
          <table className="w-full text-sm border-collapse">
            <thead><tr className="bg-neutral-50">
              <th className="border border-black px-2 py-2 text-center w-14">Qty</th>
              <th className="border border-black px-2 py-2 text-left">Description</th>
              <th className="border border-black px-2 py-2 text-right w-24">U.Price</th>
              <th className="border border-black px-2 py-2 text-right w-24">T. Price</th>
              <th className="border border-black w-8" />
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const t = Number(r.qty) * Number(r.price);
                return (
                  <tr key={i}>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 text-center bg-transparent outline-none" type="number" min="0" value={r.qty} onChange={e => updAndGrow(i, 'qty', e.target.value)} /></td>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 bg-transparent outline-none" value={r.desc} onChange={e => updAndGrow(i, 'desc', e.target.value)} /></td>
                    <td className="border border-black p-0"><input className="w-full px-2 py-2 text-right bg-transparent outline-none" type="number" min="0" value={r.price} onChange={e => updAndGrow(i, 'price', e.target.value)} /></td>
                    <td className="border border-black px-2 py-2 text-right text-neutral-700">{t > 0 ? Math.round(t).toLocaleString() : ''}</td>
                    <td className="border border-black px-1 py-2 text-center">{rows.length > 1 && <button type="button" onClick={() => removeRow(i)} className="text-red-400 hover:text-red-600 text-xs px-1">x</button>}</td>
                  </tr>
                );
              })}
              <tr className="font-bold bg-neutral-50">
                <td colSpan={3} className="border border-black px-2 py-2 text-right">TOTAL</td>
                <td className="border border-black px-2 py-2 text-right">{total > 0 ? Math.round(total).toLocaleString() : ''}</td>
                <td className="border border-black" />
              </tr>
            </tbody>
          </table>
        </div>
        <ErrorText text={error} />
        <button className="btn w-full" onClick={runSave} disabled={busy}>{busy ? <><BtnSpinner /> Saving…</> : 'Save changes'}</button>
      </div>
    </Modal>
  );
}
