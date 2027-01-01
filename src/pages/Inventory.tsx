import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Empty, ErrorText, Field, fmt, Modal, PageHead, Paginate, Spinner, useLoad, usePaginate, useBtn, BtnSpinner } from '../ui';
import { IconEdit, IconPlus, IconDelete, IconWine, IconKitchenDept, IconHousekeeping, IconTransfer, IconWriteOff, IconWarning, IconPrint } from '../Icons';

export interface Item {
  id: string; name: string; category: string; sub_category: string | null;
  department: string; unit_price: number; stocked: number; sold: number;
  min_stock_level: number; remaining: number; stock_value: number; sold_value: number;
  open_stock?: number; add_stock?: number; out_stock?: number;
}

type Dept = 'BAR' | 'KITCHEN' | 'HOUSEKEEPING';

const DEPT_LABEL: Record<Dept, string> = { BAR: 'Bar & Beverage', KITCHEN: 'Kitchen & Food', HOUSEKEEPING: 'Housekeeping & Supplies' };
const DEPT_HINT: Record<Dept, string> = {
  BAR: 'Spirits, wine, beer, soft drinks, juices, mixers, garnishes.',
  KITCHEN: 'Dry goods, fresh produce, meat, dairy, frozen items.',
  HOUSEKEEPING: 'Guest amenities, cleaning chemicals, linens, paper goods.',
};

// Preset categories per department
const DEPT_CATS: Record<Dept, string[]> = {
  BAR: ['Spirits', 'Wine', 'Beer', 'Soft Drinks', 'Juices', 'Mixers', 'Water', 'Garnishes', 'Other'],
  KITCHEN: ['Dry Goods', 'Fresh Produce', 'Meat & Fish', 'Dairy', 'Frozen', 'Spices & Oils', 'Baked Goods', 'Other'],
  HOUSEKEEPING: ['Guest Amenities', 'Cleaning Chemicals', 'Linens', 'Paper Goods', 'Room Supplies', 'Other'],
};

const ROLE_DEPT: Partial<Record<string, Dept>> = { KITCHEN: 'KITCHEN', STORE_MANAGER: 'HOUSEKEEPING', SALES: 'BAR' };

export default function Inventory() {
  const { user } = useAuth();
  const isManager = user!.role === 'MANAGER';
  const lockedDept = ROLE_DEPT[user!.role] ?? null;
  const [dept, setDept] = useState<Dept>(lockedDept ?? 'BAR');
  const { data, reload } = useLoad<Item[]>('/inventory');

  const deptItems = (data ?? []).filter((i) => i.department === dept);
  const total = deptItems.reduce((s, i) => s + i.stock_value, 0);
  const lowStock = deptItems.filter((i) => i.remaining <= i.min_stock_level).length;

  const [adding, setAdding] = useState(false);
  const [restock, setRestock] = useState<Item | null>(null);
  const [edit, setEdit] = useState<Item | null>(null);
  const [transfer, setTransfer] = useState<Item | null>(null);
  const [consume, setConsume] = useState<Item | null>(null);

  const { slice, page, total: pages, setPage, reset } = usePaginate(deptItems, 25);

  function switchDept(d: Dept) { setDept(d); reset(); }

  return (
    <>
      <PageHead
        title="Inventory"
        hint={data ? `${DEPT_LABEL[dept]} — stock value ${fmt(total)}${lowStock > 0 ? ` · ⚠ ${lowStock} low` : ''}` : 'Loading…'}
        action={<button className="btn" onClick={() => setAdding(true)}><IconPlus size={15} className="mr-1 inline" />Add item</button>}
      />

      {/* Department tabs — manager only */}
      {isManager && (
        <div className="mb-5 flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5 w-fit">
          {(['BAR', 'KITCHEN', 'HOUSEKEEPING'] as Dept[]).map((d) => (
            <button key={d} onClick={() => switchDept(d)}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${dept === d ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
              {d === 'BAR' ? <IconWine size={14} /> : d === 'KITCHEN' ? <IconKitchenDept size={14} /> : <IconHousekeeping size={14} />}
              {d === 'BAR' ? 'Bar & Beverage' : d === 'KITCHEN' ? 'Kitchen & Food' : 'Housekeeping'}
            </button>
          ))}
        </div>
      )}

      <p className="mb-4 text-xs text-neutral-500">{DEPT_HINT[dept]}</p>

      <DeptTable
        items={slice} dept={dept} loading={!data} isManager={isManager}
        onRestock={setRestock} onEdit={setEdit}
        onTransfer={isManager ? setTransfer : null}
        onConsume={setConsume}
      />
      <Paginate page={page} total={pages} onChange={setPage} />

      {adding && <AddItem dept={dept} allItems={data ?? []} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
      {restock && <RestockModal item={restock} onClose={() => setRestock(null)} onDone={() => { setRestock(null); reload(); }} />}
      {edit && <EditItem item={edit} dept={dept} isManager={isManager} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
      {transfer && <TransferModal item={transfer} allItems={(data ?? []).filter((i) => i.id !== transfer.id)} onClose={() => setTransfer(null)} onDone={() => { setTransfer(null); reload(); }} />}
      {consume && <ConsumeModal item={consume} onClose={() => setConsume(null)} onDone={() => { setConsume(null); reload(); }} />}
    </>
  );
}

function DeptTable({ items, dept, onRestock, onEdit, onTransfer, onConsume, loading, isManager }: {
  items: Item[]; dept: Dept; loading?: boolean; isManager: boolean;
  onRestock: (i: Item) => void; onEdit: (i: Item) => void;
  onTransfer: ((i: Item) => void) | null;
  onConsume: (i: Item) => void;
}) {
  if (loading) return <Spinner />;
  if (!items.length) return <Empty text={`No ${DEPT_LABEL[dept]} items yet. Add your first item.`} />;

  // Group by category
  const cats = [...new Set(items.map((i) => i.category))].sort();

  return (
    <div className="space-y-4">
      {cats.map((cat) => {
        const rows = items.filter((i) => i.category === cat);
        return (
          <div key={cat} className="card overflow-x-auto p-0">
            <div className="bg-neutral-800 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white rounded-t-2xl">
              {cat}
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-neutral-100">
                  <th className="px-2 py-2 text-xs font-medium text-neutral-500 text-left">Item</th>
                  <th className="px-2 py-2 text-xs font-medium text-neutral-500 text-center">Unit price</th>
                  <th className="px-2 py-2 text-xs font-medium text-neutral-500 text-center">Open</th>
                  <th className="px-2 py-2 text-xs font-medium text-neutral-500 text-center">Add</th>
                  <th className="px-2 py-2 text-xs font-medium text-neutral-500 text-center">Out</th>
                  <th className="px-2 py-2 text-xs font-medium text-neutral-500 text-center">Close</th>
                  <th className="px-2 py-2 text-xs font-medium text-neutral-500 text-center">Value</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => {
                  const open = i.open_stock ?? i.stocked;
                  const add = i.add_stock ?? 0;
                  const out = i.out_stock ?? i.sold;
                  return (
                  <tr key={i.id} className="border-t border-black/5">
                    <td className="td font-medium">
                      {i.name}
                      {i.sub_category && <span className="ml-1 text-xs text-neutral-400">({i.sub_category})</span>}
                    </td>
                    <td className="td text-center tabular-nums">{fmt(i.unit_price)}</td>
                    <td className="td text-center tabular-nums">{open}</td>
                    <td className="td text-center tabular-nums text-green-700">{add > 0 ? `+${add}` : 0}</td>
                    <td className="td text-center tabular-nums">{out}</td>
                    <td className={`td text-center font-semibold tabular-nums ${i.remaining <= i.min_stock_level ? 'text-red-600' : ''}`}>
                      {i.remaining}
                      {i.remaining <= i.min_stock_level && <IconWarning size={12} className="ml-1 inline" />}
                    </td>
                    <td className="td text-center tabular-nums">{fmt(i.stock_value)}</td>
                    <td className="td whitespace-nowrap text-right">
                      <div className="flex justify-end gap-1">
                        <button className="btn-light" onClick={() => onRestock(i)} title="Stock in"><IconPlus size={13} /></button>
                        {onTransfer && <button className="btn-light" onClick={() => onTransfer(i)} title="Transfer"><IconTransfer size={13} /></button>}
                        <button className="btn-light" onClick={() => onConsume(i)} title="Write off"><IconWriteOff size={13} /></button>
                        <button className="btn-light" onClick={() => onEdit(i)}><IconEdit size={13} /></button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

function AddItem({ dept, allItems, onClose, onDone }: { dept: Dept; allItems: Item[]; onClose: () => void; onDone: () => void }) {
  const cats = DEPT_CATS[dept];
  const [f, setF] = useState({ name: '', category: cats[0], subCategory: '', unitPrice: '', quantity: '', minStockLevel: '5' });
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const amount = (Number(f.unitPrice) || 0) * (Number(f.quantity) || 0);

  const [busy, runSubmit] = useBtn(async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/inventory', { method: 'POST', body: { ...f, department: dept } });
      onDone();
    } catch (err: any) { setError(err.message); }
  });

  return (
    <Modal title={`Add item — ${DEPT_LABEL[dept]}`} onClose={onClose}>
      <form onSubmit={runSubmit} className="space-y-3">
        <Field label="Item name *"><input className="input" required value={f.name} onChange={set('name')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select className="input" value={f.category} onChange={set('category')}>
              {cats.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Sub-category (optional)"><input className="input" value={f.subCategory} onChange={set('subCategory')} placeholder="e.g. Whisky, Beef" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Opening qty"><input className="input" type="number" min="0" required value={f.quantity} onChange={set('quantity')} /></Field>
          <Field label="Unit price (RWF)"><input className="input" type="number" min="0" required value={f.unitPrice} onChange={set('unitPrice')} /></Field>
        </div>
        <Field label="Min stock alert level"><input className="input" type="number" min="0" value={f.minStockLevel} onChange={set('minStockLevel')} /></Field>
        {amount > 0 && <p className="text-sm text-neutral-600">Opening stock value: <b>{fmt(amount)}</b></p>}
        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Adding…</> : 'Add item'}</button>
      </form>
    </Modal>
  );
}

function RestockModal({ item, onClose, onDone }: { item: Item; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, runSubmit] = useBtn(async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api(`/inventory/${item.id}/stock`, { method: 'POST', body: { quantity: qty, notes } });
      onDone();
    } catch (err: any) { setError(err.message); }
  });
  return (
    <Modal title={`Stock in: ${item.name}`} onClose={onClose}>
      <form onSubmit={runSubmit} className="space-y-3">
        <p className="text-sm text-neutral-600">Current remaining: <b>{item.remaining}</b> → after: <b>{item.remaining + (Number(qty) || 0)}</b></p>
        <Field label="Units received *"><input className="input" type="number" min="1" required autoFocus value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="Notes (supplier, batch, etc.)"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Receiving…</> : 'Receive stock'}</button>
      </form>
    </Modal>
  );
}

function TransferModal({ item, allItems, onClose, onDone }: { item: Item; allItems: Item[]; onClose: () => void; onDone: () => void }) {
  const [toItemId, setToItemId] = useState('');
  const [qty, setQty] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  // Group destination items by department for the select
  const depts: Dept[] = ['BAR', 'KITCHEN', 'HOUSEKEEPING'];

  const [busy, runSubmit] = useBtn(async (e: FormEvent) => {
    e.preventDefault();
    if (!toItemId) { setError('Select a destination item'); return; }
    try {
      await api(`/inventory/${item.id}/transfer`, { method: 'POST', body: { toItemId, quantity: qty, notes } });
      onDone();
    } catch (err: any) { setError(err.message); }
  });

  return (
    <Modal title={`Transfer from: ${item.name}`} onClose={onClose}>
      <form onSubmit={runSubmit} className="space-y-3">
        <p className="text-sm text-neutral-600">Available: <b>{item.remaining}</b></p>
        <Field label="Qty to transfer *"><input className="input" type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="Transfer to *">
          <select className="input" required value={toItemId} onChange={(e) => setToItemId(e.target.value)}>
            <option value="">— select destination —</option>
            {depts.map((d) => {
              const group = allItems.filter((i) => i.department === d);
              if (!group.length) return null;
              return (
                <optgroup key={d} label={DEPT_LABEL[d]}>
                  {group.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.category})</option>)}
                </optgroup>
              );
            })}
          </select>
        </Field>
        <Field label="Notes (requisition ref, reason)"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Transferring…</> : 'Issue transfer'}</button>
      </form>
    </Modal>
  );
}

function ConsumeModal({ item, onClose, onDone }: { item: Item; onClose: () => void; onDone: () => void }) {
  const [qty, setQty] = useState('');
  const [type, setType] = useState<'CONSUMED' | 'WASTED'>('CONSUMED');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, runSubmit] = useBtn(async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api(`/inventory/${item.id}/consume`, { method: 'POST', body: { quantity: qty, movementType: type, notes } });
      onDone();
    } catch (err: any) { setError(err.message); }
  });
  return (
    <Modal title={`Write off: ${item.name}`} onClose={onClose}>
      <form onSubmit={runSubmit} className="space-y-3">
        <p className="text-sm text-neutral-600">Current remaining: <b>{item.remaining}</b></p>
        <Field label="Type">
          <select className="input" value={type} onChange={(e) => setType(e.target.value as any)}>
            <option value="CONSUMED">Consumed (used in service)</option>
            <option value="WASTED">Wasted / Spoiled / Broken</option>
          </select>
        </Field>
        <Field label="Quantity *"><input className="input" type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="Notes (reason, reference)"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <ErrorText text={error} />
        <button className="btn w-full" disabled={busy}>{busy ? <><BtnSpinner /> Writing off…</> : 'Write off'}</button>
      </form>
    </Modal>
  );
}

function EditItem({ item, dept, isManager, onClose, onDone }: { item: Item; dept: Dept; isManager: boolean; onClose: () => void; onDone: () => void }) {
  const cats = DEPT_CATS[dept];
  const [f, setF] = useState({
    name: item.name, category: item.category,
    subCategory: item.sub_category || '',
    unitPrice: String(item.unit_price),
    minStockLevel: String(item.min_stock_level),
  });
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [error, setError] = useState('');

  const [saveBusy, runSave] = useBtn(async (e: FormEvent) => {
    e.preventDefault();
    try { await api(`/inventory/${item.id}`, { method: 'PUT', body: f }); onDone(); }
    catch (err: any) { setError(err.message); }
  });
  const [adjustBusy, runAdjust] = useBtn(async () => {
    if (!adjustReason.trim()) { setError('Reason is required for adjustment'); return; }
    try {
      await api(`/inventory/${item.id}/adjust`, { method: 'POST', body: { newQuantity: adjustQty, reason: adjustReason } });
      onDone();
    } catch (err: any) { setError(err.message); }
  });
  const [removeBusy, runRemove] = useBtn(async () => {
    if (!confirm(`Delete ${item.name}? Past records keep their lines.`)) return;
    await api(`/inventory/${item.id}`, { method: 'DELETE' }); onDone();
  });

  return (
    <Modal title={`Edit: ${item.name}`} onClose={onClose}>
      <form onSubmit={runSave} className="space-y-3">
        <Field label="Item name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {cats.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Sub-category"><input className="input" value={f.subCategory} onChange={(e) => setF({ ...f, subCategory: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Unit price (RWF)"><input className="input" type="number" min="0" required value={f.unitPrice} onChange={(e) => setF({ ...f, unitPrice: e.target.value })} /></Field>
          <Field label="Min stock alert"><input className="input" type="number" min="0" value={f.minStockLevel} onChange={(e) => setF({ ...f, minStockLevel: e.target.value })} /></Field>
        </div>
        <ErrorText text={error} />
        <button className="btn w-full" disabled={saveBusy}>{saveBusy ? <><BtnSpinner /> Saving…</> : 'Save changes'}</button>
      </form>

      {isManager && (
        <div className="mt-4 border-t border-black/10 pt-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Stock Adjustment (physical count correction)</p>
          <p className="text-sm text-neutral-500">Current remaining: <b>{item.remaining}</b></p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="New physical qty"><input className="input" type="number" min="0" value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} /></Field>
            <Field label="Reason *"><input className="input" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="e.g. Physical count" /></Field>
          </div>
          <button type="button" className="btn-light w-full" onClick={runAdjust} disabled={adjustBusy}>{adjustBusy ? <><BtnSpinner /> Applying…</> : 'Apply adjustment'}</button>
        </div>
      )}
      {isManager && (
        <button type="button" onClick={runRemove} disabled={removeBusy} className="mt-3 w-full rounded-full py-2 text-sm text-red-700 hover:bg-red-50">
          {removeBusy ? <BtnSpinner /> : <><IconDelete size={13} className="mr-1 inline" />Delete item</>}
        </button>
      )}
    </Modal>
  );
}
