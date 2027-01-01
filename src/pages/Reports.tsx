import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Empty, Field, fmt, Modal, PageHead, Paginate, Spinner, useLoad, usePaginate, when, useBtn, BtnSpinner } from '../ui';
import { IconPrint, IconClose } from '../Icons';

interface AnyReport {
  id: string;
  kind: 'TEXT' | 'BAR_STOCK';
  title?: string;
  body?: string;
  report_date?: string;
  total_sales?: number;
  kitchen_sales?: number;
  damages?: number; damages_note?: string | null;
  credits?: number; credits_note?: string | null;
  cash_in_hand?: number; momo_paid?: number; momo_balance?: number; total_debit?: number;
  debtors?: string | null; expenses_note?: string | null;
  lines?: Line[];
  status: string;
  manager_note: string | null;
  opened_at: string | null;
  created_at: string;
  reviewed_at: string | null;
  author_name: string;
  submitted_by?: string | null;
  author_role: string;
}
interface Line {
  id: string; item_id: string | null; item_name: string; category: string;
  unit_price: number; opening_stock: number; added_stock: number; closing_stock: number;
  stock_out: number; line_total: number;
}
interface InvItem { id: string; name: string; unit_price: number; remaining: number; opening_stock?: number; added_stock?: number; }

// Accepts 'YYYY-MM-DD' or 'YYYY-MM-DDTHH:...' — always returns '2026-12-26 - Tue'
function fmtDate(raw: string) {
  const ymd = raw.slice(0, 10); // safe regardless of what follows
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const day = new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
  return `${ymd} - ${day}`;
}

function mergeReports(text: any[], bar: any[]): AnyReport[] {
  const t = text.map((r) => ({ ...r, kind: 'TEXT' as const }));
  const b = bar.map((r) => ({ ...r, kind: 'BAR_STOCK' as const, title: 'Bar Stock Control Form' }));
  return [...t, ...b].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

const ROLE_LABEL: Record<string, string> = {
  SALES: 'Services', RECEPTION: 'Reception', MANAGER: 'Manager',
  KITCHEN: 'Kitchen', STORE_MANAGER: 'Store Manager',
};

export default function Reports() {
  const { user } = useAuth();
  const role = user!.role;
  const isManager = role === 'MANAGER';
  const isSales = role === 'SALES';

  const { data: textReports = [], loading: loadingText, reload: reloadText } = useLoad<any[]>('/reports');
  const { data: barReports = [], loading: loadingBar, reload: reloadBar } = useLoad<any[]>(isSales || isManager ? '/bar-reports' : null as any);

  const all = mergeReports(textReports || [], barReports || []);
  const unread = all.filter((r) => r.status === 'SUBMITTED' && !r.opened_at).length;
  const loading = loadingText || (isSales || isManager ? loadingBar : false);
  const { slice, page, total: pages, setPage } = usePaginate(all);

  const [writing, setWriting] = useState(false);
  const [open, setOpen] = useState<AnyReport | null>(null);

  function reload() { reloadText(); reloadBar?.(); }

  async function openReport(r: AnyReport) {
    if (!r.opened_at && isManager) {
      const endpoint = r.kind === 'BAR_STOCK' ? `/bar-reports/${r.id}/open` : `/reports/${r.id}/open`;
      await api(endpoint, { method: 'POST' }).catch(() => {});
    }
    if (r.kind === 'BAR_STOCK') {
      const full = await api<any>(`/bar-reports/${r.id}`);
      setOpen({ ...r, ...full, kind: 'BAR_STOCK' });
    } else {
      setOpen(r);
    }
    reload();
  }

  return (
    <>
      <PageHead
        title={isManager ? 'Reports' : 'My Reports'}
        hint={isManager
          ? `All staff reports.${unread > 0 ? ` ${unread} unread.` : ''}`
          : isSales ? 'Submit your daily sales report for food & beverage.' : 'Submit your daily shift or handover reports.'}
        action={!isManager && <button className="btn" onClick={() => setWriting(true)}>New report</button>}
      />

      <div className="card p-2">
        {loading ? <Spinner /> : !all.length
          ? <Empty text={isManager ? 'No reports submitted yet.' : 'You have not submitted any reports yet.'} />
          : slice.map((r) => {
            const unreadItem = r.status === 'SUBMITTED' && !r.opened_at && isManager;
            return (
              <button key={`${r.kind}-${r.id}`} onClick={() => openReport(r)}
                className="flex w-full items-center gap-3 border-b border-black/5 px-3 py-3 text-left last:border-0 hover:bg-black/[0.03]">
                {unreadItem && <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />}
                {!unreadItem && <span className="h-2 w-2 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.title}</p>
                  <p className="text-xs text-neutral-500">
                    {isManager ? `${r.author_name} (${ROLE_LABEL[r.author_role] ?? r.author_role}) · ` : ''}
                    {when(r.created_at)}
                    {r.kind === 'BAR_STOCK' && r.total_sales != null ? ` · Bar: ${fmt(r.total_sales)}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge s={r.status} />
                </div>
              </button>
            );
          })}
      </div>
      <Paginate page={page} total={pages} onChange={setPage} />

      {writing && isSales && (
        <WriteBarReport onClose={() => setWriting(false)} onDone={() => { setWriting(false); reload(); }} />
      )}
      {writing && !isSales && (
        <WriteTextReport onClose={() => setWriting(false)} onDone={() => { setWriting(false); reload(); }} />
      )}
      {open?.kind === 'BAR_STOCK' && (
        <ViewBarReport report={open} isManager={isManager} businessName={user!.businessName} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload(); }} />
      )}
      {open?.kind === 'TEXT' && (
        <ViewTextReport report={open} isManager={isManager} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload(); }} />
      )}
    </>
  );
}

// -- TEXT REPORT --------------------------------------------------------------

function WriteTextReport({ report, onClose, onDone }: { report?: AnyReport; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const [title, setTitle] = useState(report?.title || '');
  const [doneBy, setDoneBy] = useState(report?.submitted_by ?? user?.name ?? '');
  const [body, setBody] = useState(report?.body || '');
  const [error, setError] = useState('');
  const [busy, runSave] = useBtn(async (submit: boolean) => {
    if (!title.trim()) { setError('Title is required'); return; }
    if (submit && !body.trim()) { setError('Add report details before submitting'); return; }
    setError('');
    try {
      if (report) {
        await api(`/reports/${report.id}`, { method: 'PATCH', body: { title, body, submittedBy: doneBy, status: submit ? 'SUBMITTED' : undefined } });
      } else {
        await api('/reports', { method: 'POST', body: { title, body, submittedBy: doneBy, kind: 'HANDOVER', status: submit ? 'SUBMITTED' : 'DRAFT' } });
      }
      onDone();
    } catch (e: any) { setError(e.message); }
  });

  return (
    <Modal title={report ? 'Edit Report' : 'New Report'} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Title *"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. End of shift handover" /></Field>
        <Field label="Done by (your name)"><input className="input" value={doneBy} onChange={(e) => setDoneBy(e.target.value)} placeholder="Employee name who worked this shift" /></Field>
        <Field label="Report details">
          <textarea className="input min-h-[120px]" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Describe what happened during your shift..." />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button className="btn-light flex-1" onClick={() => runSave(false)} disabled={busy}>{busy ? <BtnSpinner /> : 'Save draft'}</button>
          <button className="btn flex-1" onClick={() => runSave(true)} disabled={busy}>{busy ? <><BtnSpinner /> Submitting…</> : 'Submit to manager'}</button>
        </div>
      </div>
    </Modal>
  );
}

function ViewTextReport({ report, isManager, onClose, onDone }: { report: AnyReport; isManager: boolean; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState(report.status === 'DRAFT');
  const [title, setTitle] = useState(report.title || '');
  const [body, setBody] = useState(report.body || '');
  const [error, setError] = useState('');
  const canEdit = !isManager;
  const [busy, runSave] = useBtn(async (submit: boolean) => {
    if (!title.trim()) { setError('Title is required'); return; }
    if (submit && !body.trim()) { setError('Add report details before submitting'); return; }
    setError('');
    try {
      await api(`/reports/${report.id}`, { method: 'PATCH', body: { title, body, status: submit ? 'SUBMITTED' : undefined } });
      onDone();
    } catch (e: any) { setError(e.message); }
  });
  const [reviewing, runReview] = useBtn(async () => {
    try { await api(`/reports/${report.id}/review`, { method: 'PATCH', body: { note } }); onDone(); }
    catch (e: any) { setError(e.message); }
  });
  const [deleting, runDel] = useBtn(async () => {
    if (!confirm('Delete this report? This cannot be undone.')) return;
    try { await api(`/reports/${report.id}`, { method: 'DELETE' }); onDone(); }
    catch (e: any) { setError(e.message); }
  });

  return (
    <Modal title={report.title || 'Report'} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <p className="flex-1 text-xs text-neutral-500">{report.author_name} · {when(report.created_at)}</p>
          <Badge s={report.status} />
        </div>
        {canEdit && editing ? (
          <>
            <Field label="Title"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label="Details"><textarea className="input min-h-[120px]" value={body} onChange={(e) => setBody(e.target.value)} /></Field>
            <div className="flex gap-2">
              <button className="btn-light flex-1" onClick={() => runSave(false)} disabled={busy}>{busy ? <BtnSpinner /> : 'Save draft'}</button>
              <button className="btn flex-1" onClick={() => runSave(true)} disabled={busy}>{busy ? <><BtnSpinner /> Submitting…</> : 'Submit to manager'}</button>
            </div>
            <button className="btn-light w-full text-red-600" onClick={runDel} disabled={deleting}>{deleting ? <BtnSpinner /> : 'Delete report'}</button>
          </>
        ) : (
          <>
            <p className="whitespace-pre-wrap rounded-2xl bg-neutral-50 p-4 text-sm">{report.body || <span className="text-neutral-400">No details yet.</span>}</p>
            {canEdit && (
              <div className="flex gap-2">
                <button className="btn-light flex-1" onClick={() => setEditing(true)}>Edit</button>
                {report.status === 'DRAFT' && <button className="btn flex-1" onClick={() => runSave(true)} disabled={busy}>{busy ? <><BtnSpinner /> Submitting…</> : 'Submit to manager'}</button>}
                <button className="btn-light flex-1 text-red-600" onClick={runDel} disabled={deleting}>{deleting ? <BtnSpinner /> : 'Delete'}</button>
              </div>
            )}
          </>
        )}
        {report.manager_note && <p className="rounded-2xl bg-green-50 p-3 text-sm"><b>Manager note:</b> {report.manager_note}</p>}
        {isManager && report.status === 'SUBMITTED' && (
          <div className="space-y-3 border-t border-black/5 pt-3">
            <Field label="Note for the author (optional)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <button className="btn w-full" onClick={runReview} disabled={reviewing}>{reviewing ? <><BtnSpinner /> Reviewing…</> : 'Mark as reviewed'}</button>
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}

// -- BAR / DAILY SALES REPORT -------------------------------------------------

interface DraftLine {
  itemId: string; itemName: string; category: string; unitPrice: number;
  openingStock: string; addedStock: string; stockOut: string; fromInventory: boolean;
}

interface PaymentSummary {
  kitchenSales: string;
  cashInHand: string;
  momoPaid: string;
  momoBalance: string;
  totalDebit: string;
  debtors: string;
  expensesNote: string;
}

function WriteBarReport({ existingReport, onClose, onDone }: { existingReport?: AnyReport; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const { data: inv } = useLoad<Record<string, InvItem[]>>('/bar-reports/inventory');
  const [step, setStep] = useState<1 | 2>(1);
  const [reportDate, setReportDate] = useState(existingReport?.report_date ?? new Date().toISOString().slice(0, 10));
  const [doneBy, setDoneBy] = useState(existingReport?.submitted_by ?? user?.name ?? '');
  const [damages, setDamages] = useState(String(existingReport?.damages ?? '0'));
  const [damagesNote, setDamagesNote] = useState(existingReport?.damages_note ?? '');
  const [credits, setCredits] = useState(String(existingReport?.credits ?? '0'));
  const [creditsNote, setCreditsNote] = useState(existingReport?.credits_note ?? '');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [payment, setPayment] = useState<PaymentSummary>({
    kitchenSales: String(existingReport?.kitchen_sales ?? '0'),
    cashInHand: String(existingReport?.cash_in_hand ?? '0'),
    momoPaid: String(existingReport?.momo_paid ?? '0'),
    momoBalance: String(existingReport?.momo_balance ?? '0'),
    totalDebit: String(existingReport?.total_debit ?? '0'),
    debtors: existingReport?.debtors ?? '',
    expensesNote: existingReport?.expenses_note ?? '',
  });
  const [error, setError] = useState('');
  const [busy, runSubmit] = useBtn(async () => {
    const filled = lines.filter((l) => l.itemName.trim());
    setError('');
    try {
      const body = {
        reportDate, lines: filled.map((l) => ({ ...l, closingStock: String(closingStock(l)) })),
        damages: totalDamages, damagesNote, credits: totalCredits, creditsNote,
        kitchenSales: kitchenSalesNum,
        cashInHand: Number(payment.cashInHand) || 0,
        momoPaid: Number(payment.momoPaid) || 0,
        momoBalance: Number(payment.momoBalance) || 0,
        totalDebit: Number(payment.totalDebit) || 0,
        debtors: payment.debtors || null,
        expensesNote: payment.expensesNote || null,
        submittedBy: doneBy,
      };
      if (existingReport) {
        await api(`/bar-reports/${existingReport.id}`, { method: 'PATCH', body });
      } else {
        await api('/bar-reports', { method: 'POST', body });
      }
      onDone();
    } catch (e: any) { setError(e.message); }
  });

  useEffect(() => {
    if (existingReport?.lines?.length) {
      setLines(existingReport.lines.map((l) => ({
        itemId: l.item_id ?? '', itemName: l.item_name, category: l.category,
        unitPrice: l.unit_price, openingStock: String(l.opening_stock),
        addedStock: String(l.added_stock), stockOut: String(l.stock_out), fromInventory: !!l.item_id,
      })));
    } else if (inv) {
      setLines(buildLines(inv));
    }
  }, [inv, existingReport]);

  function buildLines(grouped: Record<string, InvItem[]>): DraftLine[] {
    const draft: DraftLine[] = [];
    for (const [cat, items] of Object.entries(grouped))
      for (const item of items)
        draft.push({
          itemId: item.id,
          itemName: item.name,
          category: cat,
          unitPrice: item.unit_price,
          openingStock: String(item.remaining),
          addedStock: '0',
          stockOut: '0',
          fromInventory: true,
        });
    return draft;
  }

  function setLine(i: number, k: keyof DraftLine, v: string) {
    setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  }
  function addCustomLine() {
    setLines((prev) => [...prev, { itemId: '', itemName: '', category: prev[0]?.category || 'General', unitPrice: 0, openingStock: '0', addedStock: '0', stockOut: '0', fromInventory: false }]);
  }
  function removeLine(i: number) { setLines((prev) => prev.filter((_, idx) => idx !== i)); }
  function closingStock(l: DraftLine) { return Math.max(0, (Number(l.openingStock) + Number(l.addedStock)) - Number(l.stockOut)); }
  function lineTotal(l: DraftLine) { return Number(l.stockOut) * l.unitPrice; }

  const barSales = lines.reduce((s, l) => s + lineTotal(l), 0);
  const kitchenSalesNum = Number(payment.kitchenSales) || 0;
  const grossTotal = barSales + kitchenSalesNum;
  const totalDamages = Number(damages) || 0;
  const totalCredits = Number(credits) || 0;
  const netExpected = Math.max(0, grossTotal - totalDamages);
  const accountedTotal = (Number(payment.cashInHand) || 0) + (Number(payment.momoPaid) || 0) + (Number(payment.totalDebit) || 0);
  const balanceDiff = accountedTotal - netExpected;

  const invCategories = inv ? Object.keys(inv) : [];
  const extraCats = [...new Set(lines.map((l) => l.category))].filter((c) => !invCategories.includes(c));
  const categories = [...invCategories, ...extraCats];

  function goToStep2() {
    const filled = lines.filter((l) => l.itemName.trim());
    if (!filled.length) { setError('Add at least one item line'); return; }
    setError('');
    setStep(2);
  }

  const setP = (k: keyof PaymentSummary) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setPayment((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Modal title={existingReport ? 'Edit Bar Stock Control Form' : (step === 1 ? 'Step 1 — Bar Stock Control' : 'Step 2 — Sales Summary')} onClose={onClose} wide>
      <div className="space-y-4">

        {/* ── STEP 1: Stock table ── */}
        {step === 1 && (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Date"><input className="input w-40" type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} /></Field>
              <Field label="Done by (your name)"><input className="input w-56" value={doneBy} onChange={(e) => setDoneBy(e.target.value)} placeholder="Employee name" /></Field>
              <button className="btn-light" onClick={addCustomLine}>+ Add row</button>
            </div>
            {!lines.length && !inv && <p className="text-sm text-neutral-500">Loading inventory…</p>}
            {!lines.length && inv && Object.keys(inv).length === 0 && <p className="text-sm text-neutral-500">No inventory items. Ask the manager to add items first.</p>}
            {!!lines.length && (
              <div className="rounded-2xl border border-black/10">
                <table className="w-full" style={{ fontSize: '13px' }}>
                  <thead>
                    <tr className="bg-neutral-800 text-white">
                      <th className="px-1 py-1.5 text-left">#</th>
                      <th className="px-1 py-1.5 text-left">Item</th>
                      <th className="px-1 py-1.5 text-right">Open</th>
                      <th className="px-1 py-1.5 text-right">Add</th>
                      <th className="px-1 py-1.5 text-right">Stock Out</th>
                      <th className="px-1 py-1.5 text-right">Closing</th>
                      <th className="px-1 py-1.5 text-right">U.Price</th>
                      <th className="px-1 py-1.5 text-right">T.Price</th>
                      <th className="px-1 py-1.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => {
                      const catLines = lines.map((l, i) => ({ l, i })).filter(({ l }) => l.category === cat);
                      if (!catLines.length) return null;
                      return [
                        <tr key={`cat-${cat}`} className="bg-green-600">
                          <td colSpan={9} className="px-2 py-1 font-bold uppercase tracking-wide text-white">{cat}</td>
                        </tr>,
                        ...catLines.map(({ l, i }, ci) => (
                          <tr key={i} className={ci % 2 === 0 ? 'bg-white' : 'bg-neutral-50'}>
                            <td className="px-1 py-1 text-neutral-400">{ci + 1}</td>
                            <td className="px-1 py-1">
                              {l.fromInventory ? <span className="font-medium">{l.itemName}</span>
                                : <input className="input py-0.5" style={{ fontSize: '13px' }} placeholder="Item name" value={l.itemName} onChange={(e) => setLine(i, 'itemName', e.target.value)} />}
                            </td>
                            <td className="px-1 py-1"><input className="input w-12 py-0.5 text-right" style={{ fontSize: '13px' }} type="number" min="0" value={l.openingStock} onChange={(e) => setLine(i, 'openingStock', e.target.value)} /></td>
                            <td className="px-1 py-1"><input className="input w-12 py-0.5 text-right" style={{ fontSize: '13px' }} type="number" min="0" value={l.addedStock} onChange={(e) => setLine(i, 'addedStock', e.target.value)} /></td>
                            <td className="px-1 py-1"><input className="input w-12 py-0.5 text-right" style={{ fontSize: '13px' }} type="number" min="0" value={l.stockOut} onChange={(e) => setLine(i, 'stockOut', e.target.value)} /></td>
                            <td className="px-1 py-1 text-right font-semibold">{closingStock(l)}</td>
                            <td className="px-1 py-1 text-right">
                              {l.fromInventory ? fmt(l.unitPrice)
                                : <input className="input w-20 py-0.5 text-right" style={{ fontSize: '13px' }} type="number" min="0" value={l.unitPrice} onChange={(e) => setLine(i, 'unitPrice', e.target.value)} />}
                            </td>
                            <td className="px-1 py-1 text-right font-semibold">{fmt(lineTotal(l))}</td>
                            <td className="px-1 py-1">{!l.fromInventory && <button className="text-red-400 hover:text-red-600" onClick={() => removeLine(i)}><IconClose size={13} /></button>}</td>
                          </tr>
                        )),
                      ];
                    })}
                    <tr className="bg-neutral-800 text-white">
                      <td colSpan={7} className="px-2 py-1 text-right font-bold">Total Bar Sales</td>
                      <td colSpan={2} className="px-1 py-1 text-right font-bold">{fmt(barSales)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            {!!lines.length && (
              <button className="btn w-full" onClick={goToStep2}>Next: Fill Sales Summary →</button>
            )}
          </>
        )}

        {/* ── STEP 2: Daily Sales Summary ── */}
        {step === 2 && (
          <>
            <div className="rounded-2xl border border-black/10 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Sales Totals</p>
              <div className="flex items-center justify-between text-sm">
                <span>Total Sales from Bar</span>
                <span className="font-semibold tabular-nums">{fmt(barSales)} RWF</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex-1 text-sm">Total Sales from Kitchen</span>
                <input className="input w-36 text-right" type="number" min="0" value={payment.kitchenSales} onChange={setP('kitchenSales')} placeholder="0" />
                <span className="text-sm text-neutral-500">RWF</span>
              </div>
              <div className="flex items-center justify-between border-t border-black/10 pt-2 text-sm font-bold">
                <span>Gross Total Sales</span>
                <span className="tabular-nums">{fmt(grossTotal)} RWF</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex-1 text-sm text-red-700">Less: Damages</span>
                <input className="input w-36 text-right" type="number" min="0" value={damages} onChange={(e) => setDamages(e.target.value)} placeholder="0" />
                <span className="text-sm text-neutral-500">RWF</span>
              </div>
              <input className="input w-full text-sm" placeholder="Damages description (what was damaged)..." value={damagesNote} onChange={(e) => setDamagesNote(e.target.value)} />
              <div className="flex items-center justify-between border-t border-black/10 pt-2 text-sm font-bold">
                <span>Net Expected Sales</span>
                <span className="tabular-nums">{fmt(netExpected)} RWF</span>
              </div>
            </div>

            <div className="rounded-2xl border border-black/10 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Method of Payment</p>
              {([
                ['cashInHand', 'Total Cash Paid in Hand'],
                ['momoPaid', 'Total Cash Paid on MoMo'],
                ['momoBalance', 'Balance on MoMo'],
                ['totalDebit', 'Total Debit / Debtors'],
              ] as [keyof PaymentSummary, string][]).map(([key, label]) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="flex-1 text-sm">{label}</span>
                  <input className="input w-36 text-right" type="number" min="0" value={payment[key]} onChange={setP(key)} placeholder="0" />
                  <span className="text-sm text-neutral-500">RWF</span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-black/10 pt-2 text-sm font-semibold">
                <span>Total Accounted (Cash + MoMo + Debit)</span>
                <span className="tabular-nums">{fmt(accountedTotal)} RWF</span>
              </div>
              <div className={`flex items-center justify-between text-sm font-bold ${balanceDiff === 0 ? 'text-green-700' : 'text-amber-700'}`}>
                <span>Balance (Accounted − Net Expected)</span>
                <span className="tabular-nums">
                  {balanceDiff === 0 ? 'Balanced (0 RWF)' : `${balanceDiff > 0 ? '+' : '-'}${fmt(Math.abs(balanceDiff))} RWF`}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-black/10 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Debtors</p>
              <textarea className="input w-full" rows={2} placeholder="List debtors and amounts..." value={payment.debtors} onChange={setP('debtors')} />
            </div>

            <div className="rounded-2xl border border-black/10 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Expenses</p>
              <input className="input w-full" placeholder="Describe any expenses..." value={payment.expensesNote} onChange={setP('expensesNote')} />
            </div>

            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <div className="flex gap-2">
              <button className="btn-light flex-1" onClick={() => setStep(1)}>← Back to Stock</button>
              <button className="btn flex-1" onClick={runSubmit} disabled={busy}>{busy ? <><BtnSpinner /> Submitting…</> : 'Submit report to manager'}</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function ViewBarReport({ report, isManager, businessName, onClose, onDone }: {
  report: AnyReport; isManager: boolean; businessName: string | null;
  onClose: () => void; onDone: () => void;
}) {
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const canEdit = !isManager;

  const [reviewingBar, runReviewBar] = useBtn(async () => {
    await api(`/bar-reports/${report.id}/review`, { method: 'PATCH', body: { note } });
    onDone();
  });
  const [deletingBar, runDelBar] = useBtn(async () => {
    if (!confirm('Delete this report? This cannot be undone.')) return;
    try { await api(`/bar-reports/${report.id}`, { method: 'DELETE' }); onDone(); }
    catch (e: any) { alert(e.message); }
  });

  if (editing) return <WriteBarReport existingReport={report} onClose={() => setEditing(false)} onDone={onDone} />;

  const categories = report.lines ? [...new Set(report.lines.map((l) => l.category))] : [];
  const barSales = report.total_sales || 0;
  const kitchenSales = report.kitchen_sales || 0;
  const grossTotal = barSales + kitchenSales;
  const damages = report.damages || 0;
  const credits = report.credits || 0;

  function print() {
    const stockRows = categories.map((cat) => {
      const catLines = report.lines!.filter((l) => l.category === cat);
      const header = `<tr style="background:#16a34a;color:#fff"><td colspan="8" style="padding:4px 6px;font-weight:bold;text-transform:uppercase">${cat}</td></tr>`;
      const rows = catLines.map((l, ci) => `
        <tr style="background:${ci % 2 === 0 ? '#fff' : '#f9f9f9'}">
          <td>${ci + 1}</td><td>${l.item_name}</td>
          <td style="text-align:right">${l.opening_stock}</td>
          <td style="text-align:right">${l.added_stock}</td>
          <td style="text-align:right;font-weight:bold">${l.stock_out}</td>
          <td style="text-align:right">${l.closing_stock}</td>
          <td style="text-align:right">${l.unit_price.toLocaleString()}</td>
          <td style="text-align:right;font-weight:bold">${l.line_total.toLocaleString()}</td>
        </tr>`).join('');
      return header + rows;
    }).join('');

    const w = window.open('', '_blank')!;
    w.document.write(`<html><head><title>Daily Sales Report</title><style>
      body{font-family:serif;font-size:11px;padding:24px;max-width:800px;margin:auto}
      h2{text-align:center;font-size:14px;font-weight:bold;margin-bottom:2px}
      h3{text-align:center;font-size:11px;margin:0 0 12px}
      table{width:100%;border-collapse:collapse;margin-bottom:10px}
      th,td{border:1px solid #999;padding:3px 6px;vertical-align:middle}
      th{background:#222;color:#fff;text-align:left}
      .section{font-weight:bold;text-decoration:underline;margin:14px 0 4px}
      .row{display:flex;justify-content:space-between;margin:3px 0}
      .dots{flex:1;border-bottom:1px dotted #000;margin:0 6px 3px}
      .sig{margin-top:24px;display:flex;justify-content:space-between}
      .sig-block{min-width:200px}
      .sig-block p{margin:8px 0}
    </style></head><body>
      <h2>${businessName || ''}</h2>
      <h3>Bar Stock Control Form</h3>
      <p style="margin-bottom:8px">DATE: ${report.report_date}</p>

      <p class="section">BAR STOCK CONTROL</p>
      <table>
        <thead><tr><th>S/N</th><th>Items/Bottle</th><th style="text-align:right">Opening</th><th style="text-align:right">Add Stock</th><th style="text-align:right">Stock Out</th><th style="text-align:right">Closing</th><th style="text-align:right">U.Price</th><th style="text-align:right">T.Price</th></tr></thead>
        <tbody>
          ${stockRows}
          <tr style="background:#fee2e2"><td colspan="2"><strong>Damages</strong> ${report.damages_note || ''}</td><td colspan="5"></td><td style="text-align:right">${damages.toLocaleString()}</td></tr>
          <tr style="background:#fef3c7"><td colspan="2"><strong>Credits</strong> ${report.credits_note || ''}</td><td colspan="5"></td><td style="text-align:right">${credits.toLocaleString()}</td></tr>
          <tr style="background:#222;color:#fff"><td colspan="7" style="text-align:right;font-weight:bold">TOTAL BAR SALES</td><td style="text-align:right;font-weight:bold">${barSales.toLocaleString()} RWF</td></tr>
        </tbody>
      </table>

      <div style="display:flex;gap:40px">
        <div style="flex:1">
          <p class="section">SALES SUMMARY</p>
          <div class="row"><span>TOTAL SALES FROM BAR :</span><span class="dots"></span><span>${barSales.toLocaleString()} RWF</span></div>
          <div class="row"><span>TOTAL SALES FROM KITCHEN :</span><span class="dots"></span><span>${kitchenSales.toLocaleString()} RWF</span></div>
          <div class="row"><strong>GROSS TOTAL SALES :</strong><span class="dots"></span><strong>${grossTotal.toLocaleString()} RWF</strong></div>

          <p class="section">METHOD OF PAYMENT</p>
          <div class="row"><span>TOTAL CASH PAID IN HAND</span><span class="dots"></span><span>${(report.cash_in_hand || 0).toLocaleString()} RWF</span></div>
          <div class="row"><span>TOTAL CASH PAID ON MOMO</span><span class="dots"></span><span>${(report.momo_paid || 0).toLocaleString()} RWF</span></div>
          <div class="row"><span>BALANCE ON MOMO</span><span class="dots"></span><span>${(report.momo_balance || 0).toLocaleString()} RWF</span></div>
          <div class="row"><span>TOTAL DEBIT</span><span class="dots"></span><span>${(report.total_debit || 0).toLocaleString()} RWF</span></div>

          <p class="section">EXPENSES</p>
          <p>${report.expenses_note || '...........................'}</p>
        </div>
        <div style="min-width:180px">
          <p class="section">DEBTORS</p>
          <p style="white-space:pre-wrap">${report.debtors || '...........................\n...........................\n...........................'}</p>
        </div>
      </div>

      <div class="sig">
        <div class="sig-block">
          <p>DONE BY: .....................................</p>
          <p>RECEIVED BY: .....................................</p>
        </div>
        <div class="sig-block" style="text-align:right">
          <p>SIGNATURE: .......................</p>
          <p>SIGNATURE: .......................</p>
        </div>
      </div>
    </body></html>`);
    w.document.close(); w.print();
  }

  return (
    <Modal title={<span className="flex flex-col leading-tight"><span className="font-bold">{businessName || ''}</span><span className="text-sm font-semibold text-black">Bar Stock Control Form</span><span className="text-xs font-normal text-neutral-500">{fmtDate(report.report_date ?? report.created_at)}</span></span>} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-neutral-500">{report.author_name} · {when(report.created_at)} · <Badge s={report.status} /></p>
          <div className="flex gap-2">
            {canEdit && <button className="btn-light" onClick={() => setEditing(true)}>Edit</button>}
            {canEdit && <button className="btn-light text-red-600" onClick={runDelBar} disabled={deletingBar}>{deletingBar ? <BtnSpinner /> : 'Delete'}</button>}
            <button className="btn-light" onClick={print}><IconPrint size={14} className="inline mr-1" />Print / Download</button>
          </div>
        </div>

        <div ref={printRef}>
          {/* Stock table */}
          <div className="rounded-2xl border border-black/10">
            <table className="w-full" style={{ fontSize: '13px' }}>
              <thead>
                <tr className="bg-neutral-800 text-white">
                  <th className="px-1 py-1.5 text-left">#</th>
                  <th className="px-1 py-1.5 text-left">Item</th>
                  <th className="px-1 py-1.5 text-right">Open</th>
                  <th className="px-1 py-1.5 text-right">Add</th>
                  <th className="px-1 py-1.5 text-right">Out</th>
                  <th className="px-1 py-1.5 text-right">Close</th>
                  <th className="px-1 py-1.5 text-right">U.Price</th>
                  <th className="px-1 py-1.5 text-right">T.Price</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => {
                  const catLines = report.lines!.filter((l) => l.category === cat);
                  return [
                    <tr key={`cat-${cat}`} className="bg-green-600">
                      <td colSpan={8} className="px-2 py-1 font-bold uppercase tracking-wide text-white">{cat}</td>
                    </tr>,
                    ...catLines.map((l, ci) => (
                      <tr key={l.id} className={ci % 2 === 0 ? 'bg-white' : 'bg-neutral-50'}>
                        <td className="px-1 py-1 text-neutral-400">{ci + 1}</td>
                        <td className="px-1 py-1 font-medium">{l.item_name}</td>
                        <td className="px-1 py-1 text-right">{l.opening_stock}</td>
                        <td className="px-1 py-1 text-right">{l.added_stock}</td>
                        <td className="px-1 py-1 text-right font-semibold">{l.stock_out}</td>
                        <td className="px-1 py-1 text-right">{l.closing_stock}</td>
                        <td className="px-1 py-1 text-right">{fmt(l.unit_price)}</td>
                        <td className="px-1 py-1 text-right font-semibold">{fmt(l.line_total)}</td>
                      </tr>
                    )),
                  ];
                })}
                <tr className="bg-red-50">
                  <td colSpan={2} className="px-2 py-1 font-semibold text-red-800">Damages {report.damages_note ? `— ${report.damages_note}` : ''}</td>
                  <td colSpan={5} />
                  <td className="px-1 py-1 text-right font-semibold text-red-800">{fmt(damages)}</td>
                </tr>
                <tr className="bg-amber-50">
                  <td colSpan={2} className="px-2 py-1 font-semibold text-amber-800">Credits {report.credits_note ? `— ${report.credits_note}` : ''}</td>
                  <td colSpan={5} />
                  <td className="px-1 py-1 text-right font-semibold text-amber-800">{fmt(credits)}</td>
                </tr>
                <tr className="bg-neutral-800 text-white">
                  <td colSpan={7} className="px-2 py-1 text-right font-bold">Total Bar Sales</td>
                  <td className="px-1 py-1 text-right font-bold">{fmt(barSales)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Sales summary + payment */}
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="space-y-2 rounded-2xl border border-black/10 p-4 text-sm">
              <p className="font-bold underline">SALES SUMMARY</p>
              <div className="flex justify-between"><span>Total Sales from Bar</span><span className="tabular-nums">{fmt(barSales)}</span></div>
              <div className="flex justify-between"><span>Total Sales from Kitchen</span><span className="tabular-nums">{fmt(kitchenSales)}</span></div>
              <div className="flex justify-between border-t border-black/10 pt-1 font-bold"><span>Gross Total Sales</span><span className="tabular-nums">{fmt(grossTotal)}</span></div>

              <p className="mt-3 font-bold underline">METHOD OF PAYMENT</p>
              <div className="flex justify-between"><span>Total Cash Paid in Hand</span><span className="tabular-nums">{fmt(report.cash_in_hand || 0)}</span></div>
              <div className="flex justify-between"><span>Total Cash Paid on MoMo</span><span className="tabular-nums">{fmt(report.momo_paid || 0)}</span></div>
              <div className="flex justify-between"><span>Balance on MoMo</span><span className="tabular-nums">{fmt(report.momo_balance || 0)}</span></div>
              <div className="flex justify-between"><span>Total Debit</span><span className="tabular-nums">{fmt(report.total_debit || 0)}</span></div>

              {report.expenses_note && (
                <>
                  <p className="mt-3 font-bold underline">EXPENSES</p>
                  <p className="text-neutral-600">{report.expenses_note}</p>
                </>
              )}
            </div>

            <div className="rounded-2xl border border-black/10 p-4 text-sm">
              <p className="font-bold underline">DEBTORS</p>
              <p className="mt-2 whitespace-pre-wrap text-neutral-600">{report.debtors || '—'}</p>
            </div>
          </div>
        </div>

        {report.manager_note && <p className="rounded-2xl bg-green-50 p-3 text-sm"><b>Manager note:</b> {report.manager_note}</p>}
        {isManager && report.status === 'SUBMITTED' && (
          <div className="space-y-3 border-t border-black/5 pt-4">
            <Field label="Note for the author (optional)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <button className="btn w-full" onClick={runReviewBar} disabled={reviewingBar}>{reviewingBar ? <><BtnSpinner /> Reviewing…</> : 'Mark as reviewed'}</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
