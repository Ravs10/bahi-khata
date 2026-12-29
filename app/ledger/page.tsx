'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, getEffectiveOwnerId } from '../../lib/shop'
import { logActivity } from '../../lib/activity'
import { dikhaoTime } from '../../lib/ist'

function aajIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
function tareekhSave(d: string) {
  return d ? new Date(`${d}T12:00:00+05:30`).toISOString() : new Date().toISOString()
}

export default function Ledger() {
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<any>(null)
  const [jamaAmt, setJamaAmt] = useState('')
  const [jamaNote, setJamaNote] = useState('')
  const [jamaDate, setJamaDate] = useState(aajIST())
  const [filter, setFilter] = useState<'all' | 'pending' | 'clear'>('all')
  const [showAddUdhaar, setShowAddUdhaar] = useState(false)
  const [udhaarAmt, setUdhaarAmt] = useState('')
  const [udhaarNote, setUdhaarNote] = useState('')
  const [udhaarDate, setUdhaarDate] = useState(aajIST())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editAmt, setEditAmt] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editType, setEditType] = useState<'udhaar' | 'jama'>('udhaar')
  const [historyFilter, setHistoryFilter] = useState<'all' | 'udhaar' | 'jama' | 'cash' | 'upi'>('all')
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [showGuide, setShowGuide] = useState(false)
  const [busy, setBusy] = useState(false)

  async function load() {
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId).order('name')
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  // ⭐ BADLA - Cash Bill se shuru ho toh cash, aage UPI likha ho tab bhi.
  // Pehle Cash+UPI ka cash hissa UPI me gin jata tha.
  function isUpiBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().startsWith('upi bill') }
  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('cash bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }
  function isBill(r: any) { return isCashBill(r) || isUpiBill(r) || isCreditBill(r) }
  function isUpiJama(r: any) { return String(r.note || '').startsWith('UPI Jama') }
  function isReturnCancel(r: any) { const n = String(r.note || ''); return n.startsWith('Return') || n.startsWith('Cancel') }
  function isProtected(r: any) { return isBill(r) || isUpiJama(r) || isReturnCancel(r) }
  // ⭐ NAYA - UPI se kitna khareeda, sirf dikhane ke liye. Baki wala hisaab alag hai.
  function upiKhareed(rows: any[]) {
    const aaya = rows.filter((x: any) => isUpiBill(x) || isUpiJama(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const ulta = rows.filter((x: any) => String(x.note || '').toLowerCase().startsWith('cancel upi')).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return aaya - ulta
  }

  function balance(customerId: string) {
    const rows = ledger.filter((x: any) => x.customer_id === customerId)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cashSales = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const upiSales = upiKhareed(rows)
    return { udhaar, jama, cashSales, upiSales, paidSales: cashSales + upiSales, baki: udhaar - jama, rows }
  }

  function noteTheekHai(note: string) {
    const n = (note || '').trim().toLowerCase()
    if (n.includes('bill')) {
      alert('⚠️ Note me "bill" shabd mat likho.\n\nApp bill wali line ko bikri maan leta hai, isse Profit galat ho jayega. "Maal diya" ya "Paisa mila" jaisa kuch likh do.')
      return false
    }
    // ⭐ NAYA - Ye shabd app khud likhta hai, haath se likhe toh hisaab bigdega
    if (n.startsWith('upi jama') || n.startsWith('return') || n.startsWith('cancel')) {
      alert('⚠️ Note ki shuruaat me "UPI Jama", "Return" ya "Cancel" mat likho.\n\nYe shabd app khud likhta hai, haath se likha toh Cash Milan aur Profit galat ho jayega. UPI se paisa aaya hai toh sirf "UPI" likh do.')
      return false
    }
    return true
  }

  async function doJama() {
    if (busy) return
    if (!selected || !jamaAmt) return alert('Amount daalo')
    if (Number(jamaAmt) <= 0) return alert('Amount 0 se zyada likho')
    if (!noteTheekHai(jamaNote)) return
    if (jamaDate > aajIST()) return alert('⚠️ Tareekh aane wale din ki hai.')
    const b = balance(selected.id)
    if (Number(jamaAmt) > b.baki && !confirm(`⚠️ ${selected.name} ka baki sirf ₹${b.baki.toLocaleString('en-IN')} hai, tum ₹${Number(jamaAmt).toLocaleString('en-IN')} jama kar rahe ho.\n\n₹${(Number(jamaAmt) - b.baki).toLocaleString('en-IN')} advance ho jayega. Pakka yahi rakam mili hai?`)) return
    setBusy(true)
    try {
      const ownerId = await getEffectiveOwnerId()
      const { error } = await supabase.from('ledger').insert([{
        customer_id: selected.id, shop_id: getCurrentShopId(), owner_id: ownerId,
        type: 'jama', amount: Number(jamaAmt),
        note: jamaNote.trim() || 'Payment Received - At Shop',
        created_at: tareekhSave(jamaDate),
      }])
      if (error) return alert(error.message)
      try { await logActivity('Udhaar Jama', `${selected.name} - ₹${jamaAmt}`) } catch (e) { }
      alert(`✅ ₹${Number(jamaAmt).toLocaleString('en-IN')} jama ho gaya - ${selected.name}\nNaya baki ₹${(b.baki - Number(jamaAmt)).toLocaleString('en-IN')}`)
      setJamaAmt(''); setJamaNote(''); setJamaDate(aajIST()); load()
    } finally { setBusy(false) }
  }

  async function doUdhaar() {
    if (busy) return
    if (!selected || !udhaarAmt) return alert('Amount daalo')
    if (Number(udhaarAmt) <= 0) return alert('Amount 0 se zyada likho')
    if (!noteTheekHai(udhaarNote)) return
    if (udhaarDate > aajIST()) return alert('⚠️ Tareekh aane wale din ki hai.')
    setBusy(true)
    try {
      const ownerId = await getEffectiveOwnerId()
      const { error } = await supabase.from('ledger').insert([{
        customer_id: selected.id, shop_id: getCurrentShopId(), owner_id: ownerId,
        type: 'udhaar', amount: Number(udhaarAmt),
        note: udhaarNote.trim() || 'Credit Given - At Shop',
        created_at: tareekhSave(udhaarDate),
      }])
      if (error) return alert(error.message)
      try { await logActivity('Udhaar Diya', `${selected.name} - ₹${udhaarAmt}`) } catch (e) { }
      alert(`🔴 ₹${Number(udhaarAmt).toLocaleString('en-IN')} udhaar jud gaya - ${selected.name}\nDhyaan rahe, ye bikri me nahi gina jayega. Maal becha hai toh Billing se bill kaato.`)
      setUdhaarAmt(''); setUdhaarNote(''); setUdhaarDate(aajIST()); setShowAddUdhaar(false); load()
    } finally { setBusy(false) }
  }

  async function delEntry(r: any) {
    if (busy) return
    if (isProtected(r)) return alert('⚠️ Ye bill wali line hai, yaha se delete nahi hogi.\n\nYaha se hataya toh Profit ki bikri badal jayegi par stock wapas nahi hoga. Maal wapas aaya hai ya bill galat kata hai toh Billing page se karo.')
    if (!confirm(`Ye line delete kar de?\n\n${r.type === 'udhaar' ? '🔴 Udhaar' : '🟢 Jama'} ₹${Number(r.amount).toLocaleString('en-IN')} - ${r.note || ''}\n\nBaki badal jayega.`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('ledger').delete().eq('id', r.id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      load()
    } finally { setBusy(false) }
  }

  function startEdit(r: any) {
    if (isProtected(r)) return alert('⚠️ Ye bill wali line hai, yaha se edit nahi hogi.\n\nRakm badli toh Profit ki bikri badal jayegi par stock waisa hi rahega. Sudhar Billing page se karo.')
    setEditingId(r.id); setEditAmt(String(r.amount)); setEditNote(r.note || ''); setEditType(r.type)
  }
  async function saveEdit(id: string) {
    if (busy) return
    if (!editAmt || Number(editAmt) <= 0) return alert('Amount 0 se zyada likho')
    if (!noteTheekHai(editNote)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('ledger').update({ amount: Number(editAmt), note: editNote.trim(), type: editType }).eq('id', id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      setEditingId(null); load()
    } finally { setBusy(false) }
  }

  function whatsappReminder() {
    if (!selected || !selected.phone) return alert('Is graahak ka phone number nahi hai')
    const b = balance(selected.id)
    if (b.baki <= 0) return alert(`${selected.name} ka koi baki nahi hai.${b.baki < 0 ? ` ₹${Math.abs(b.baki).toLocaleString('en-IN')} advance pada hai.` : ''} Reminder ki zaroorat nahi.`)
    const msg = `🙏 *Namaste ${selected.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nAapka *₹${b.baki.toLocaleString('en-IN')}* ka hisab baki hai.\nUdhaar: ₹${b.udhaar.toLocaleString('en-IN')} | Jama: ₹${b.jama.toLocaleString('en-IN')}\n\nKripya jama kar dijiyega. 🙏`
    const ph = String(selected.phone).replace(/\D/g, '')
    window.open(`https://wa.me/${ph.length === 10 ? '91' + ph : ph}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  function callCustomer() {
    if (!selected?.phone) return alert('Is graahak ka phone number nahi hai')
    window.open(`tel:${selected.phone}`, '_self')
  }

  let filtered = customers.filter((c: any) =>
    (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (c.phone || '').includes(search)
  )
  if (filter === 'pending') filtered = filtered.filter((c: any) => balance(c.id).baki > 0)
  if (filter === 'clear') filtered = filtered.filter((c: any) => balance(c.id).baki <= 0)
  filtered = [...filtered].sort((a: any, b: any) => balance(b.id).baki - balance(a.id).baki)

  const totalBaki = customers.reduce((a: number, c: any) => a + Math.max(0, balance(c.id).baki), 0)
  const totalAdvance = customers.reduce((a: number, c: any) => a + Math.max(0, -balance(c.id).baki), 0)
  const totalUdhaar = customers.reduce((a: number, c: any) => a + balance(c.id).udhaar, 0)
  const totalJama = customers.reduce((a: number, c: any) => a + balance(c.id).jama, 0)
  const totalCashSales = customers.reduce((a: number, c: any) => a + balance(c.id).cashSales, 0)
  const totalUpiSales = customers.reduce((a: number, c: any) => a + balance(c.id).upiSales, 0)
  const pendingCount = customers.filter((c: any) => balance(c.id).baki > 0).length
  const advanceCount = customers.filter((c: any) => balance(c.id).baki < 0).length

  const selHistory = selected ? balance(selected.id).rows.filter((r: any) => {
    if (historyFilter === 'all') return true
    if (historyFilter === 'cash') return isCashBill(r)
    if (historyFilter === 'upi') return isUpiBill(r) || isUpiJama(r)
    if (historyFilter === 'udhaar') return r.type === 'udhaar'
    if (historyFilter === 'jama') return r.type === 'jama' && !isCashBill(r) && !isUpiBill(r) && !isUpiJama(r)
    return true
  }) : []

  function getCardStyle(baki: number) {
    if (baki > 1000) return { bg: '#fef2f2', border: '#dc2626', label: `🔴 HIGH PENDING ₹${baki.toLocaleString('en-IN')}` }
    if (baki > 0) return { bg: '#fffbeb', border: '#f59e0b', label: `🟠 PENDING ₹${baki.toLocaleString('en-IN')}` }
    if (baki < 0) return { bg: '#f0f9ff', border: '#0284c7', label: `🔵 ADVANCE ₹${Math.abs(baki).toLocaleString('en-IN')} - Extra Paid` }
    return { bg: '#ffffff', border: '#e2e8f0', label: '✅ CLEAR' }
  }

  const selBal = selected ? balance(selected.id) : null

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
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition:all 0.15s; } .small-btn:hover { filter:brightness(1.1); } .small-btn:active { transform: scale(0.92); }
        .filter-btn { cursor:pointer; } .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:12px; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; } .detail-box { position: static; }
        .guide-step { display:flex; gap:10px; padding:8px 0; border-bottom:1px solid #f1f5f9; }
        .guide-num { background:#dc2626; color:#fff; width:26px; height:26px; min-width:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:bold; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1.2fr 1fr; align-items: start; } .detail-box { position: sticky; top: 20px; } }
        @media (max-width: 480px) { .top-stats { grid-template-columns: 1fr; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📒 Credit Ledger - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Graahak chuno, poora hisaab dekho, paisa jama karo ya udhaar jodo</p>

      <div className="top-stats">
        <div style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.9 }}>Kul Lena Hai</small><h2 style={{ margin: '4px 0 0', fontSize: 28 }}>₹{totalBaki.toLocaleString('en-IN')}</h2><small style={{ opacity: 0.8 }}>{pendingCount} graahak pending • Advance ₹{totalAdvance.toLocaleString('en-IN')} ({advanceCount})</small></div>
        <div style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Kul Udhaar Diya</small><h2 style={{ margin: '4px 0 0', fontSize: 28, color: '#dc2626' }}>₹{totalUdhaar.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Graahako ki Cash bikri ₹{totalCashSales.toLocaleString('en-IN')} • UPI ₹{totalUpiSales.toLocaleString('en-IN')} (baki me nahi)</small></div>
        <div style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Kul Jama Aaya (Purana Udhaar)</small><h2 style={{ margin: '4px 0 0', fontSize: 28, color: '#16a34a' }}>₹{totalJama.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Cash bill isme nahi gina, UPI Jama isme hai</small></div>
      </div>

      {pendingCount > 0 && (
        <div className="anim" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 12, borderRadius: 12, marginTop: 12 }}>
          <b className="blink" style={{ color: '#dc2626' }}>🔴 {pendingCount} graahak ka ₹{totalBaki.toLocaleString('en-IN')} lena hai!</b>
          {totalAdvance > 0 && <div style={{ fontSize: 12, color: '#0284c7', marginTop: 4, fontWeight: 'bold' }}>🔵 Note: ₹{totalAdvance.toLocaleString('en-IN')} advance alag se pada hai, wo isme se ghata nahi hai.</div>}
        </div>
      )}

      <div className="layout">
        <div>
          <input className="input" placeholder="🔍 Graahak dhoondho - Naam ya Phone..." value={search} onChange={e => setSearch(e.target.value)} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All ({customers.length})</button>
            <button onClick={() => setFilter('pending')} className={`filter-btn ${filter === 'pending' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🔴 Pending ({pendingCount})</button>
            <button onClick={() => setFilter('clear')} className={`filter-btn ${filter === 'clear' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #bbf7d0', background: '#f0fdf4', fontWeight: 'bold', color: '#16a34a' }}>✅ Clear</button>
          </div>
          <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
            {filtered.map((c: any) => {
              const b = balance(c.id)
              const s = getCardStyle(b.baki)
              return (
                <div key={c.id} onClick={() => setSelected(c)} className={`cus anim ${selected?.id === c.id ? 'active' : ''}`} style={{ background: s.bg, padding: 14, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
                  <div style={{ minWidth: 0 }}><b style={{ fontSize: 16 }}>👤 {c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || 'No Phone'} • Udhaar ₹{b.udhaar.toLocaleString('en-IN')} • Jama ₹{b.jama.toLocaleString('en-IN')} • Cash ₹{b.cashSales.toLocaleString('en-IN')} • UPI ₹{b.upiSales.toLocaleString('en-IN')}</small><br /><span style={{ fontSize: 11, fontWeight: 'bold', color: b.baki > 0 ? '#dc2626' : b.baki < 0 ? '#0284c7' : '#16a34a' }}>{s.label}</span></div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}><div style={{ fontSize: 12, color: '#64748b' }}>{b.baki > 0 ? 'Pending' : b.baki < 0 ? 'Advance' : 'Balance'}</div><b style={{ color: b.baki > 0 ? 'red' : b.baki < 0 ? '#0284c7' : 'green', fontSize: 18 }}>₹{Math.abs(b.baki).toLocaleString('en-IN')}</b></div>
                </div>
              )
            })}
            {filtered.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8' }}>Koi graahak nahi mila</p>}
          </div>
        </div>

        <div className="detail-box">
          {selected && selBal ? (
            <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8 }}>
                <div>
                  <h3 style={{ margin: '0 0 4px' }}>👤 {selected.name} - Account</h3>
                  <p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748b', lineHeight: 1.7 }}>
                    Udhaar ₹{selBal.udhaar.toLocaleString('en-IN')} | Jama ₹{selBal.jama.toLocaleString('en-IN')} | Cash ₹{selBal.cashSales.toLocaleString('en-IN')} | UPI ₹{selBal.upiSales.toLocaleString('en-IN')}
                    <br /><b style={{ color: selBal.baki > 0 ? 'red' : selBal.baki < 0 ? '#0284c7' : 'green', fontSize: 15 }}>
                      {selBal.baki > 0 ? `🔴 Baki ₹${selBal.baki.toLocaleString('en-IN')}` : selBal.baki < 0 ? `🔵 Advance ₹${Math.abs(selBal.baki).toLocaleString('en-IN')}` : '✅ Hisaab Saaf'}
                    </b>
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button onClick={callCustomer} className="small-btn" style={{ background: '#0ea5e9', color: '#fff', padding: '8px 10px' }}>📞</button>
                  <button onClick={whatsappReminder} className="small-btn" style={{ background: '#25D366', color: '#fff', padding: '8px 10px' }}>💬</button>
                </div>
              </div>

              <p style={{ fontSize: 12, fontWeight: 'bold', margin: '0 0 6px' }}>🟢 Paisa Aaya (Purana Udhaar Jama):</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="input" placeholder="Amount - e.g. 500" type="number" value={jamaAmt} onChange={e => setJamaAmt(e.target.value)} style={{ flex: 1 }} />
                <button onClick={doJama} disabled={busy} style={{ background: '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳' : '✅ Receive'}</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                <input className="input" placeholder="Note (optional) - UPI se aaya toh UPI likho" value={jamaNote} onChange={e => setJamaNote(e.target.value)} />
                <input className="input" type="date" value={jamaDate} max={aajIST()} onChange={e => setJamaDate(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                {[100, 200, 500, 1000].map((amt: number) => <button key={amt} onClick={() => setJamaAmt(String(amt))} className="small-btn" style={{ background: '#f1f5f9', padding: '6px 12px', fontSize: 12 }}>₹{amt}</button>)}
                {selBal.baki > 0 && <button onClick={() => setJamaAmt(String(selBal.baki))} className="small-btn" style={{ background: '#dcfce7', color: '#16a34a', padding: '6px 12px', fontSize: 12 }}>Full ₹{selBal.baki.toLocaleString('en-IN')}</button>}
              </div>
              {Number(jamaAmt) > 0 && (
                <small style={{ color: Number(jamaAmt) > selBal.baki ? '#0284c7' : '#16a34a', fontWeight: 'bold', display: 'block', marginTop: 6 }}>
                  Jama ke baad baki ₹{(selBal.baki - Number(jamaAmt)).toLocaleString('en-IN')}{Number(jamaAmt) > selBal.baki ? ' (advance ho jayega)' : ''}
                </small>
              )}

              <button onClick={() => setShowAddUdhaar(!showAddUdhaar)} style={{ width: '100%', marginTop: 10, background: '#fff', border: '1px dashed #dc2626', color: '#dc2626', padding: 10, borderRadius: 10, fontWeight: 'bold', cursor: 'pointer' }}>{showAddUdhaar ? '❌ Close Udhaar Form' : '➕ + Add Udhaar (Credit) For This Customer'}</button>
              {showAddUdhaar && (
                <div style={{ display: 'grid', gap: 8, marginTop: 8, background: '#fef2f2', padding: 10, borderRadius: 10 }}>
                  <input className="input" type="number" placeholder="Udhaar Amount" value={udhaarAmt} onChange={e => setUdhaarAmt(e.target.value)} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <input className="input" placeholder="Note - Ex: Maal Diya" value={udhaarNote} onChange={e => setUdhaarNote(e.target.value)} />
                    <input className="input" type="date" value={udhaarDate} max={aajIST()} onChange={e => setUdhaarDate(e.target.value)} />
                  </div>
                  <button onClick={doUdhaar} disabled={busy} style={{ background: '#dc2626', color: '#fff', padding: 11, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : '🔴 Save Udhaar'}</button>
                  <small style={{ color: '#92400e', lineHeight: 1.55 }}>⚠️ Ye haath wala udhaar hai, bikri me nahi gina jayega. Maal becha hai toh Billing se bill kaato, waha se udhaar apne aap jud jayega aur stock bhi ghatega.</small>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 0 8px', flexWrap: 'wrap', gap: 6 }}>
                <h4 style={{ margin: 0 }}>📜 History</h4>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <button onClick={() => setHistoryFilter('all')} className="small-btn" style={{ background: historyFilter === 'all' ? '#0f172a' : '#f1f5f9', color: historyFilter === 'all' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>All</button>
                  <button onClick={() => setHistoryFilter('cash')} className="small-btn" style={{ background: historyFilter === 'cash' ? '#16a34a' : '#f1f5f9', color: historyFilter === 'cash' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>💵 Cash</button>
                  <button onClick={() => setHistoryFilter('upi')} className="small-btn" style={{ background: historyFilter === 'upi' ? '#0284c7' : '#f1f5f9', color: historyFilter === 'upi' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>📱 UPI</button>
                  <button onClick={() => setHistoryFilter('udhaar')} className="small-btn" style={{ background: historyFilter === 'udhaar' ? '#dc2626' : '#f1f5f9', color: historyFilter === 'udhaar' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>Udhaar</button>
                  <button onClick={() => setHistoryFilter('jama')} className="small-btn" style={{ background: historyFilter === 'jama' ? '#16a34a' : '#f1f5f9', color: historyFilter === 'jama' ? '#fff' : '#000', padding: '5px 10px', fontSize: 11 }}>Jama</button>
                </div>
              </div>
              {selHistory.map((r: any) => {
                const cash = isCashBill(r)
                const upi = isUpiBill(r)
                const cred = isCreditBill(r)
                const bill = isProtected(r)
                const n = String(r.note || '')
                // ⭐ BADLA - Return aur Cancel par sahi naam
                const naam = n.startsWith('Return') ? '↩️ Return' : n.startsWith('Cancel') ? '🚫 Cancel' : cash ? '💵 Cash Sale' : upi ? '📱 UPI Sale' : cred ? '🔴 Credit Sale' : isUpiJama(r) ? '📷 UPI Jama' : r.type === 'udhaar' ? '🔴 Credit' : '🟢 Received (Old Due)'
                return (
                  <div key={r.id} style={{ background: cash || upi ? '#f0fdf4' : r.type === 'udhaar' ? '#fef2f2' : '#f0fdf4', borderLeft: `4px solid ${upi ? '#0284c7' : cash ? '#16a34a' : r.type === 'udhaar' ? '#dc2626' : '#16a34a'}`, padding: '10px 8px', borderRadius: 8, marginBottom: 6 }}>
                    {editingId === r.id ? (
                      <div style={{ display: 'grid', gap: 6 }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={() => setEditType('udhaar')} className="small-btn" style={{ flex: 1, background: editType === 'udhaar' ? '#dc2626' : '#f1f5f9', color: editType === 'udhaar' ? '#fff' : '#000', padding: 8 }}>🔴 Udhaar</button>
                          <button onClick={() => setEditType('jama')} className="small-btn" style={{ flex: 1, background: editType === 'jama' ? '#16a34a' : '#f1f5f9', color: editType === 'jama' ? '#fff' : '#000', padding: 8 }}>🟢 Jama</button>
                        </div>
                        <input className="input" type="number" value={editAmt} onChange={e => setEditAmt(e.target.value)} />
                        <input className="input" value={editNote} onChange={e => setEditNote(e.target.value)} />
                        <div style={{ display: 'flex', gap: 6 }}><button onClick={() => saveEdit(r.id)} disabled={busy} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 8, opacity: busy ? 0.6 : 1 }}>✅ Save</button><button onClick={() => setEditingId(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 8 }}>Cancel</button></div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ fontSize: 13, minWidth: 0 }}>
                          <b>{naam}</b>
                          <br /><small style={{ color: '#64748b' }}>{dikhaoTime(r.created_at)}</small>
                          <br /><small style={{ color: '#334155' }}>{r.note || ''}</small>
                          {bill && <><br /><small style={{ color: '#94a3b8' }}>🧾 Bill wali line, sudhar Billing se hoga</small></>}
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <b style={{ color: r.type === 'udhaar' ? 'red' : 'green' }}>{r.type === 'udhaar' ? '-' : '+'}₹{Number(r.amount).toLocaleString('en-IN')}</b>
                          {!bill && (
                            <div style={{ display: 'flex', gap: 4, marginTop: 4, justifyContent: 'flex-end' }}>
                              <button onClick={() => startEdit(r)} className="small-btn" style={{ background: '#fff', border: '1px solid #ddd', padding: '4px 8px', fontSize: 11 }}>✏️</button>
                              <button onClick={() => delEntry(r)} className="small-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '4px 8px', fontSize: 11 }}>🗑️</button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
              {selHistory.length === 0 && <p style={{ fontSize: 13, color: '#94a3b8' }}>Koi line nahi hai</p>}
            </div>
          ) : (
            <div style={{ background: '#fff', padding: 20, borderRadius: 14, textAlign: 'center', color: '#94a3b8' }}>
              <div style={{ fontSize: 32 }}>👈</div>
              <p>Graahak chuno, poora hisaab<br />aur history dikhegi</p>
            </div>
          )}
        </div>
      </div>

      <button onClick={() => setShowGuide(!showGuide)} style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Udhaar Ka Hisaab Samjho ▼'}
      </button>

      {showGuide && (
        <div className="anim" style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Credit Ledger - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Kis graahak se kitna lena hai, ye yaha hai.</p>

          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Baki = Udhaar - Jama.</b> Cash aur UPI se becha maal baki me nahi aata, kyunki paisa mil chuka hai. Wo alag dikhta hai. Cash+UPI wale bill ka cash hissa Cash me aur UPI hissa UPI me gina jayega.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar laal dabba <b>kul lena hai</b> batata hai. Kisi ka advance pada hai toh wo alag likha aayega, lene wale me se ghata nahi hoga, kyunki wo dusre graahak ka paisa hai.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Graahak ke dabbe par <b>tap</b> karo, uska poora hisaab khul jayega. Sabse zyada baki wala sabse upar rehta hai. Naam ya phone se dhoondh bhi sakte ho.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🟢 Paisa aaya</b> toh rakam likh ke <b>✅ Receive</b> dabao. Neeche pehle hi dikh jayega jama ke baad baki kitna bachega. Poora baki aaya hai toh <b>Full</b> wala button dabaa do. UPI se aaya hai toh note me <b>UPI</b> likh do, warna Cash Milan me galla zyada dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Baki se zyada paisa aa gaya toh app pehle poochhega, kyunki bacha hua <b>advance</b> ban jayega. Advance neele rang me dikhega aur agle udhaar me apne aap kat jayega.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📅 Tareekh</b> aaj ki apne aap aayegi. Paisa kal mila tha aur aaj daal rahe ho toh kal ki tareekh chuno, warna Cash Milan aur Profit ka mahina bigdega.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>➕ Add Udhaar</b> sirf tab use karo jab bina bill ke udhaar diya ho, jaise purana baki chadhana hai. Maal becha hai toh <b>Billing se bill kaato</b>, udhaar apne aap jud jayega, stock bhi ghatega aur bikri bhi gini jayegi. Yaha haath se dala udhaar bikri me nahi gina jata.</div></div>
          <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Note me <b>"bill"</b> shabd mat likho, aur shuruaat me <b>"UPI Jama", "Return" ya "Cancel"</b> bhi mat likho. Ye shabd app khud likhta hai, isliye wo rok dega. "Maal diya" ya sirf "UPI" likh do.</div></div>
          <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Neeche <b>📜 History</b> me har line dikhegi. Upar ke button se sirf Cash, sirf UPI, sirf Udhaar ya sirf Jama dekh sakte ho. QR se aaya paisa <b>📷 UPI Jama</b> likha aayega aur UPI wale button me milega. Maal wapas aaya toh <b>↩️ Return</b> aur bill kata toh <b>🚫 Cancel</b> likha aayega.</div></div>
          <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Haath se daali line <b>✏️ edit</b> aur <b>🗑️ delete</b> ho sakti hai. <b>Bill wali line nahi hogi</b>, us par button hi nahi hai. <b>UPI Jama, Return aur Cancel wali line bhi yaha se nahi badlegi.</b> Bill galat kata hai ya maal wapas aaya hai toh Billing page se karo, waha stock bhi theek hoga.</div></div>
          <div className="guide-step"><div className="guide-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💬</b> dabane se graahak ko WhatsApp par baki ka message taiyaar milega. <b>📞</b> se seedha call lagegi. Baki nahi hai toh app reminder bhejne se rok dega.</div></div>

          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Chaar baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Maal becha hai toh <b>Billing se bill</b> kaato, yaha haath se udhaar mat daalo.<br />
              2. Paisa mile toh usi din jama karo, <b>tareekh</b> sahi rakho.<br />
              3. Note me <b>"bill"</b> shabd mat likho.<br />
              4. Bill wali line ka sudhar <b>Billing</b> se hoga, yaha se nahi.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
