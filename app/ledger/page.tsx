'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName } from '../../lib/shop'

export default function Ledger() {
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<any>(null)
  const [jamaAmt, setJamaAmt] = useState('')
  const [jamaNote, setJamaNote] = useState('')
  const [filter, setFilter] = useState<'all' | 'pending' | 'clear'>('all')
  const [showAddUdhaar, setShowAddUdhaar] = useState(false)
  const [udhaarAmt, setUdhaarAmt] = useState('')
  const [udhaarNote, setUdhaarNote] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editAmt, setEditAmt] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editType, setEditType] = useState<'udhaar' | 'jama'>('udhaar')
  const [historyFilter, setHistoryFilter] = useState<'all' | 'udhaar' | 'jama' | 'cash'>('all')
  const [shopName, setShopName] = useState('Rav Kirana Store')

  async function load() {
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId).order('name')
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }

  function balance(customerId: string) {
    const rows = ledger.filter((x: any) => x.customer_id === customerId)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cashSales = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return { udhaar, jama, cashSales, baki: udhaar - jama, rows }
  }

  async function doJama() {
    if (!selected || !jamaAmt) return alert('Enter Amount')
    const shopId = getCurrentShopId()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('ledger').insert([{ customer_id: selected.id, shop_id: shopId, owner_id: user?.id, type: 'jama', amount: Number(jamaAmt), note: jamaNote || 'Payment Received - At Shop' }])
    if (error) return alert(error.message)
    alert(`✅ ₹${jamaAmt} Received - ${selected.name}`); setJamaAmt(''); setJamaNote(''); load()
  }

  async function doUdhaar() {
    if (!selected || !udhaarAmt) return alert('Enter Amount')
    const shopId = getCurrentShopId()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('ledger').insert([{ customer_id: selected.id, shop_id: shopId, owner_id: user?.id, type: 'udhaar', amount: Number(udhaarAmt), note: udhaarNote || 'Credit Given - At Shop' }])
    if (error) return alert(error.message)
    alert(`🔴 ₹${udhaarAmt} Udhaar Added - ${selected.name}`); setUdhaarAmt(''); setUdhaarNote(''); setShowAddUdhaar(false); load()
  }

  async function delEntry(id: string) {
    if (!confirm('Delete this entry? Balance will change.')) return
    await supabase.from('ledger').delete().eq('id', id).eq('shop_id', getCurrentShopId())
    load()
  }

  function startEdit(r: any) { setEditingId(r.id); setEditAmt(String(r.amount)); setEditNote(r.note || ''); setEditType(r.type) }
  async function saveEdit(id: string) {
    if (!editAmt || Number(editAmt) <= 0) return alert('Enter Amount')
    const { error } = await supabase.from('ledger').update({ amount: Number(editAmt), note: editNote, type: editType }).eq('id', id).eq('shop_id', getCurrentShopId())
    if (error) return alert(error.message)
    setEditingId(null); load()
  }

  function whatsappReminder() {
    if (!selected || !selected.phone) return alert('No phone number')
    const b = balance(selected.id)
    if (b.baki <= 0) return alert(`${selected.name} ka koi Baki nahi hai. Cash Purchases ₹${b.cashSales} alag se hai. Reminder ki zaroorat nahi.`)
    const msg = `🙏 *Namaste ${selected.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nAapka *₹${b.baki}* ka hisab baki hai.\nUdhaar: ₹${b.udhaar} | Jama: ₹${b.jama}\n\nKripya jama kar dijiyega. 🙏`
    const ph = String(selected.phone).replace(/\D/g, '')
    window.open(`https://wa.me/${ph.length === 10 ? '91' + ph : ph}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  function callCustomer() {
    if (!selected?.phone) return alert('No phone number')
    window.open(`tel:${selected.phone}`, '_self')
  }

  let filtered = customers.filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()))
  if (filter === 'pending') filtered = filtered.filter((c: any) => balance(c.id).baki > 0)
  if (filter === 'clear') filtered = filtered.filter((c: any) => balance(c.id).baki <= 0)
  filtered = [...filtered].sort((a: any, b: any) => balance(b.id).baki - balance(a.id).baki)

  const totalBaki = customers.reduce((a: number, c: any) => a + Math.max(0, balance(c.id).baki), 0)
  const totalAdvance = customers.reduce((a: number, c: any) => a + Math.max(0, -balance(c.id).baki), 0)
  const totalUdhaar = customers.reduce((a: number, c: any) => a + balance(c.id).udhaar, 0)
  const totalJama = customers.reduce((a: number, c: any) => a + balance(c.id).jama, 0)
  const totalCashSales = customers.reduce((a: number, c: any) => a + balance(c.id).cashSales, 0)
  const pendingCount = customers.filter((c: any) => balance(c.id).baki > 0).length
  const advanceCount = customers.filter((c: any) => balance(c.id).baki < 0).length

  const selHistory = selected ? balance(selected.id).rows.filter((r: any) => {
    if (historyFilter === 'all') return true
    if (historyFilter === 'cash') return isCashBill(r)
    if (historyFilter === 'udhaar') return r.type === 'udhaar'
    if (historyFilter === 'jama') return r.type === 'jama' && !isCashBill(r)
    return true
  }) : []

  function getCardStyle(baki: number) {
    if (baki > 1000) return { bg: '#fef2f2', border: '#dc2626', label: `🔴 HIGH PENDING ₹${baki}` }
    if (baki > 0) return { bg: '#fffbeb', border: '#f59e0b', label: `🟠 PENDING ₹${baki}` }
    if (baki < 0) return { bg: '#f0f9ff', border: '#0284c7', label: `🔵 ADVANCE ₹${Math.abs(baki)} - Extra Paid` }
    return { bg: '#ffffff', border: '#e2e8f0', label: '✅ CLEAR' }
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.45} }
        .anim { animation: fadeUp 0.4s ease; } .blink { animation: blink 1.2s ease-in-out infinite; }
        .cus { transition: all 0.2s ease; cursor:pointer; } .cus:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.12); }
        .cus.active { border: 2px solid #0f172a !important; background:#f8fafc !important; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .input:focus { border-color:#0f172a; box-shadow: 0 0 0 2px rgba(15,23,42,0.1); }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; } .small-btn:active { transform: scale(0.92); }
        .filter-btn { cursor:pointer; } .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:12px; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; } .detail-box { position: static; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1.2fr 1fr; align-items: start; } .detail-box { position: sticky; top: 20px; } }
        @media (max-width: 480px) { .top-stats { grid-template-columns: 1fr; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📒 Credit Ledger - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Select Customer → See Full Account → Receive / Add Udhaar / Edit / WhatsApp</p>

      <div className="top-stats">
        <div style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.9 }}>Total Pending To Collect</small><h2 style={{ margin: '4px 0 0', fontSize: 28 }}>₹{totalBaki}</h2><small style={{ opacity: 0.8 }}>{pendingCount} customers pending • Advance ₹{totalAdvance} ({advanceCount})</small></div>
        <div style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Credit Given</small><h2 style={{ margin: '4px 0 0', fontSize: 28, color: '#dc2626' }}>₹{totalUdhaar}</h2><small style={{ color: '#64748b' }}>Cash Sales ₹{totalCashSales} (Not in Balance)</small></div>
        <div style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Received (Old Dues)</small><h2 style={{ margin: '4px 0 0', fontSize: 28, color: '#16a34a' }}>₹{totalJama}</h2><small style={{ color: '#64748b' }}>Cash Bills excluded</small></div>
      </div>

      {pendingCount > 0 && (
        <div className="anim" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 12, borderRadius: 12, marginTop: 12 }}>
          <b className="blink" style={{ color: '#dc2626' }}>🔴 {pendingCount} Customers Have Pending - ₹{totalBaki} To Collect!</b>
          {totalAdvance > 0 && <div style={{ fontSize: 12, color: '#0284c7', marginTop: 4, fontWeight: 'bold' }}>🔵 Note: ₹{totalAdvance} Advance alag se pada hai.</div>}
        </div>
      )}

      <div className="layout">
        <div>
          <input className="input" placeholder="🔍 Search Customer..." value={search} onChange={e => setSearch(e.target.value)} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All ({customers.length})</button>
            <button onClick={() => setFilter('pending')} className={`filter-btn ${filter === 'pending' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🔴 Pending ({pendingCount})</button>
            <button onClick={() => setFilter('clear')} className={`filter-btn ${filter === 'clear' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #bbf7d0', background: '#f0fdf4', fontWeight: 'bold', color: '#16a34a' }}>✅ Clear</button>
          </div>
          <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
            {filtered.map((c: any) => {
              const b = balance(c.id)
              const s = getCardStyle(b.baki)
              return (
                <div key={c.id} onClick={() => setSelected(c)} className={`cus anim ${selected?.id === c.id ? 'active' : ''}`} style={{ background: s.bg, padding: 14, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
                  <div><b style={{ fontSize: 16 }}>👤 {c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || 'No Phone'} • Credit ₹{b.udhaar} • Received ₹{b.jama} • Cash Sale ₹{b.cashSales}</small><br /><span style={{ fontSize: 11, fontWeight: 'bold', color: b.baki > 0 ? '#dc2626' : b.baki < 0 ? '#0284c7' : '#16a34a' }}>{s.label}</span></div>
                  <div style={{ textAlign: 'right' }}><div style={{ fontSize: 12, color: '#64748b' }}>{b.baki > 0 ? 'Pending' : b.baki < 0 ? 'Advance' : 'Balance'}</div><b style={{ color: b.baki > 0 ? 'red' : b.baki < 0 ? '#0284c7' : 'green', fontSize: 18 }}>₹{b.baki}</b></div>
                </div>
              )
            })}
            {filtered.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8' }}>No Customer Found</p>}
          </div>
        </div>

        <div className="detail-box">
          {selected ? (
            <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div><h3 style={{ margin: '0 0 4px' }}>👤 {selected.name} - Account</h3><p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748b' }}>Credit ₹{balance(selected.id).udhaar} | Received (Old) ₹{balance(selected.id).jama} | Cash Sale ₹{balance(selected.id).cashSales} | <b style={{ color: balance(selected.id).baki > 0 ? 'red' : balance(selected.id).baki < 0 ? '#0284c7' : 'green' }}>Balance ₹{balance(selected.id).baki} {balance(selected.id).baki < 0 ? '(Advance)' : balance(selected.id).baki > 0 ? '(Pending)' : '(Clear)'}</b></p></div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={callCustomer} className="small-btn" style={{ background: '#0ea5e9', color: '#fff', padding: '8px 10px' }}>📞</button>
                  <button onClick={whatsappReminder} className="small-btn" style={{ background: '#25D366', color: '#fff', padding: '8px 10px' }}>💬</button>
                </div>
              </div>

              <p style={{ fontSize: 12, fontWeight: 'bold', margin: '0 0 6px' }}>🟢 Receive Payment (Old Udhaar):</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="input" placeholder="Amount - e.g. 500" type="number" value={jamaAmt} onChange={e => setJamaAmt(e.target.value)} style={{ flex: 1 }} />
                <button onClick={doJama} style={{ background: '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>✅ Receive</button>
              </div>
              <input className="input" placeholder="Note (optional) - Ex: Cash at Shop" value={jamaNote} onChange={e => setJamaNote(e.target.value)} style={{ marginTop: 6 }} />
              <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                {[100, 200, 500, 1000].map((amt: number) => <button key={amt} onClick={() => setJamaAmt(String(amt))} className="small-btn" style={{ background: '#f1f5f9', padding: '6px 12px', fontSize: 12 }}>₹{amt}</button>)}
                {balance(selected.id).baki > 0 && <button onClick={() => setJamaAmt(String(balance(selected.id).baki))} className="small-btn" style={{ background: '#dcfce7', color: '#16a34a', padding: '6px 12px', fontSize: 12 }}>Full ₹{balance(selected.id).baki}</button>}
              </div>

              <button onClick={() => setShowAddUdhaar(!showAddUdhaar)} style={{ width: '100%', marginTop: 10, background: '#fff', border: '1px dashed #dc2626', color: '#dc2626', padding: 10, borderRadius: 10, fontWeight: 'bold', cursor: 'pointer' }}>{showAddUdhaar ? '❌ Close Udhaar Form' : '➕ + Add Udhaar (Credit) For This Customer'}</button>
              {showAddUdhaar && (
                <div style={{ display: 'grid', gap: 8, marginTop: 8, background: '#fef2f2', padding: 10, borderRadius: 10 }}>
                  <input className="input" type="number" placeholder="Udhaar Amount" value={udhaarAmt} onChange={e => setUdhaarAmt(e.target.value)} />
                  <input className="input" placeholder="Note - Ex: Maal Diya" value={udhaarNote} onChange={e => setUdhaarNote(e.target.value)} />
                  <button onClick={doUdhaar} style={{ background: '#dc2626', color: '#fff', padding: 11, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>🔴 Save Udhaar</button>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 0 8px' }}>
                <h4 style={{ margin: 0 }}>📜 History</h4>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <button onClick={() => setHistoryFilter('all')} className="small-btn" style={{ background: historyFilter === 'all' ? '#0f172a' : '#f1f5f9', color: historyFilter === 'all' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>All</button>
                  <button onClick={() => setHistoryFilter('cash')} className="small-btn" style={{ background: historyFilter === 'cash' ? '#16a34a' : '#f1f5f9', color: historyFilter === 'cash' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>💵 Cash Sale</button>
                  <button onClick={() => setHistoryFilter('udhaar')} className="small-btn" style={{ background: historyFilter === 'udhaar' ? '#dc2626' : '#f1f5f9', color: historyFilter === 'udhaar' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>Udhaar</button>
                  <button onClick={() => setHistoryFilter('jama')} className="small-btn" style={{ background: historyFilter === 'jama' ? '#16a34a' : '#f1f5f9', color: historyFilter === 'jama' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>Jama</button>
                </div>
              </div>
              {selHistory.map((r: any) => {
                const cash = isCashBill(r)
                const cred = isCreditBill(r)
                return (
                  <div key={r.id} style={{ background: cash ? '#f0fdf4' : r.type === 'udhaar' ? '#fef2f2' : '#f0fdf4', borderLeft: `4px solid ${cash ? '#16a34a' : r.type === 'udhaar' ? '#dc2626' : '#16a34a'}`, padding: '10px 8px', borderRadius: 8, marginBottom: 6 }}>
                    {editingId === r.id ? (
                      <div style={{ display: 'grid', gap: 6 }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={() => setEditType('udhaar')} className="small-btn" style={{ flex: 1, background: editType === 'udhaar' ? '#dc2626' : '#f1f5f9', color: editType === 'udhaar' ? '#fff' : '#000', padding: 8 }}>🔴 Udhaar</button>
                          <button onClick={() => setEditType('jama')} className="small-btn" style={{ flex: 1, background: editType === 'jama' ? '#16a34a' : '#f1f5f9', color: editType === 'jama' ? '#fff' : '#000', padding: 8 }}>🟢 Jama</button>
                        </div>
                        <input className="input" type="number" value={editAmt} onChange={e => setEditAmt(e.target.value)} />
                        <input className="input" value={editNote} onChange={e => setEditNote(e.target.value)} />
                        <div style={{ display: 'flex', gap: 6 }}><button onClick={() => saveEdit(r.id)} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 8 }}>✅ Save</button><button onClick={() => setEditingId(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 8 }}>Cancel</button></div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: 13 }}><b>{cash ? '💵 Cash Sale' : cred ? '🔴 Credit Sale' : r.type === 'udhaar' ? '🔴 Credit' : '🟢 Received (Old Due)'}</b><br /><small style={{ color: '#64748b' }}>{new Date(r.created_at).toLocaleDateString('en-IN')} {new Date(r.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small><br /><small style={{ color: '#334155' }}>{r.note || ''}</small></div>
                        <div style={{ textAlign: 'right' }}><b style={{ color: r.type === 'udhaar' ? 'red' : 'green' }}>{r.type === 'udhaar' ? '-' : '+'}₹{r.amount}</b><div style={{ display: 'flex', gap: 4, marginTop: 4 }}><button onClick={() => startEdit(r)} className="small-btn" style={{ background: '#fff', border: '1px solid #ddd', padding: '4px 8px', fontSize: 11 }}>✏️</button><button onClick={() => delEntry(r.id)} className="small-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '4px 8px', fontSize: 11 }}>🗑️</button></div></div>
                      </div>
                    )}
                  </div>
                )
              })}
              {selHistory.length === 0 && <p style={{ fontSize: 13, color: '#94a3b8' }}>No entries yet</p>}
            </div>
          ) : (
            <div style={{ background: '#fff', padding: 20, borderRadius: 14, textAlign: 'center', color: '#94a3b8' }}>
              <div style={{ fontSize: 32 }}>👈</div>
              <p>Select a Customer to see<br />Full Account & History</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
