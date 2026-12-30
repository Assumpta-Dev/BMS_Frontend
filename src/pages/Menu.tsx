import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { Badge, Empty, ErrorText, Field, fmt, Modal, PageHead, Spinner, useLoad } from '../ui';
import { IconEdit, IconDelete, IconPlus, IconWine, IconKitchenDept } from '../Icons';

interface MenuItem {
  id: string; name: string; category: string;
  department: 'BAR' | 'KITCHEN'; price: number; available: boolean;
}

type Dept = 'BAR' | 'KITCHEN';

export default function Menu() {
  const [dept, setDept] = useState<Dept>('BAR');
  const { data, reload } = useLoad<MenuItem[]>('/menu');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  const seedCalled = useRef(false);

  // Auto-seed on first load if menu is empty — guard prevents double-fire
  useEffect(() => {
    if (data !== null && data.length === 0 && !seedCalled.current) {
      seedCalled.current = true;
      runSeed(false);
    }
  }, [data]);

  async function runSeed(showMsg: boolean) {
    setSeeding(true);
    try {
      const r = await api<{ menuAdded: number; invAdded: number }>('/menu/seed', { method: 'POST' });
      if (showMsg) setSeedMsg(`Done — ${r.menuAdded} menu items added, ${r.invAdded} bar inventory entries created.`);
      reload();
    } catch (e: any) { if (showMsg) setSeedMsg(e.message); }
    finally { setSeeding(false); }
  }

  const items = (data ?? []).filter((i) => i.department === dept);
  const cats = [...new Set(items.map((i) => i.category))].sort();

  async function toggleAvailable(item: MenuItem) {
    await api(`/menu/${item.id}`, { method: 'PATCH', body: { available: !item.available } });
    reload();
  }

  async function del(item: MenuItem) {
    if (!confirm(`Delete "${item.name}"?`)) return;
    await api(`/menu/${item.id}`, { method: 'DELETE' });
    reload();
  }

  const barCount = (data ?? []).filter((i) => i.department === 'BAR').length;
  const kitchenCount = (data ?? []).filter((i) => i.department === 'KITCHEN').length;

  return (
    <>
      <PageHead
        title="Menu"
        hint={seeding ? 'Loading menu items…' : 'Manage the hotel menu. Bar items are linked to inventory.'}
        action={
          <div className="flex gap-2">
            <button className="btn-light" onClick={() => runSeed(true)} disabled={seeding}>
              {seeding ? 'Loading…' : 'Reload menu'}
            </button>
            <button className="btn" onClick={() => setAdding(true)}>
              <IconPlus size={14} className="mr-1 inline" />Add item
            </button>
          </div>
        }
      />

      {seedMsg && (
        <p className="mb-4 rounded-2xl bg-green-50 px-4 py-2 text-sm text-green-800">{seedMsg}</p>
      )}

      {/* Tabs */}
      <div className="mb-5 flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5 w-fit">
        {(['BAR', 'KITCHEN'] as Dept[]).map((d) => (
          <button key={d} onClick={() => setDept(d)}
            className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${dept === d ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}>
            {d === 'BAR' ? <IconWine size={14} /> : <IconKitchenDept size={14} />}
            {d === 'BAR' ? `Bar & Beverages (${barCount})` : `Kitchen & Food (${kitchenCount})`}
          </button>
        ))}
      </div>

      {!data ? <Spinner /> : !items.length
        ? <Empty text={`No ${dept === 'BAR' ? 'bar' : 'kitchen'} items yet. Click "Load hotel menu" to seed all items.`} />
        : (
          <div className="space-y-4">
            {cats.map((cat) => {
              const rows = items.filter((i) => i.category === cat);
              return (
                <div key={cat} className="card overflow-hidden p-0">
                  <div className="bg-neutral-800 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white">
                    {cat}
                  </div>
                  <table className="w-full text-sm">
                    <tbody>
                      {rows.map((item) => (
                        <tr key={item.id} className={`border-t border-black/5 ${!item.available ? 'opacity-50' : ''}`}>
                          <td className="td font-medium">{item.name}</td>
                          <td className="td text-right tabular-nums font-semibold">{fmt(item.price)}</td>
                          <td className="td text-right">
                            <Badge s={item.available ? 'AVAILABLE' : 'UNAVAILABLE'} />
                          </td>
                          <td className="td whitespace-nowrap text-right">
                            <div className="flex justify-end gap-1">
                              <button className="btn-light text-xs" onClick={() => toggleAvailable(item)}>
                                {item.available ? 'Mark off' : 'Mark on'}
                              </button>
                              <button className="btn-light" onClick={() => setEditing(item)}><IconEdit size={13} /></button>
                              <button className="btn-light text-red-600" onClick={() => del(item)}><IconDelete size={13} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}

      {adding && <MenuItemForm dept={dept} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
      {editing && <MenuItemForm item={editing} dept={editing.department} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
    </>
  );
}

const BAR_CATS = ['Scotch Whisky', 'Whisky', 'Gin', 'Tequila', 'White Wine', 'Red Wine', 'Beer', 'Liquors & Spirits', 'Soft Drinks', 'Energy Drinks', 'Fresh Juice', 'Smoothies', 'Milkshake', 'Kids Menu', 'Other'];
const KITCHEN_CATS = ['Breakfast', 'Eggs Dish', 'Hot Beverages', 'Cold Starters', 'Hot Starters', 'Chicken', 'Fish', 'Pork', 'Beef', 'Pasta', 'Wraps', 'Snacks', 'Vegetarian', 'Grilling & BBQ', 'Buffet', 'Kids Menu', 'Other'];

function MenuItemForm({ item, dept, onClose, onDone }: {
  item?: MenuItem; dept: Dept; onClose: () => void; onDone: () => void;
}) {
  const cats = dept === 'BAR' ? BAR_CATS : KITCHEN_CATS;
  const [f, setF] = useState({
    name: item?.name || '',
    category: item?.category || cats[0],
    price: String(item?.price || ''),
  });
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (item) {
        await api(`/menu/${item.id}`, { method: 'PATCH', body: f });
      } else {
        await api('/menu', { method: 'POST', body: { ...f, department: dept } });
      }
      onDone();
    } catch (err: any) { setError(err.message); }
  }

  return (
    <Modal title={item ? 'Edit menu item' : `Add ${dept === 'BAR' ? 'bar' : 'kitchen'} item`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name *"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Category">
          <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Price (RWF) *">
          <input className="input" type="number" min="0" required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        </Field>
        <ErrorText text={error} />
        <button className="btn w-full">{item ? 'Save changes' : 'Add item'}</button>
      </form>
    </Modal>
  );
}
