'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'

export default function Reminders() {
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [sent, setSent] = useState<string[]>([])
  const [filter, setFilter] = useState<'all' | 'high' | 'old'>('all')
  const [shopName, setShopName] = useState('Rav Kirana Store')
  // ⭐ NAYA - Band Screen ke liye
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

  async function load() {
    // ⭐ LEVEL 3 - Maintenance + Reminder Feature Check - URL se ghusne pe bhi band
    // ⭐ Band hai toh sirf Band wali screen, page nahi dikhega
    const chk: any = await checkFeature('reminder')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Reminder Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId).order('name')
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('bill') }
  function balance(customerId: string) {
    const rows = ledger.filter((x: any) => x.customer_id === customerId)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cashSales = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const lastRow = rows[0]
    return { udhaar, jama, cashSales, baki: udhaar - jama, lastDate: lastRow?.created_at }
  }

  function daysSince(date: string) {
    if (!date) return 999
    const diff = Date.now() - new Date(date).getTime()
    return Math.floor(diff / (1000 * 60 * 60 * 24))
  }

  function sendReminder(c: any, baki: number) {
    if (!c.phone) return alert('Phone number not found for ' + c.name)
    const b = balance(c.id)
    const msg = `🙏 *Namaste ${c.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nAapka *₹${baki}* ka hisab baki hai.\n\nUdhaar: ₹${b.udhaar}\nJama (Old Dues): ₹${b.jama}\n*Baki: ₹${baki}*\n${b.lastDate ? `Last Entry: ${new Date(b.lastDate).toLocaleDateString('en-IN')}\n` : ''}\nKripya jab time mile, dukaan pe aa kar jama kar dijiyega.\n\nDhanyavaad 🙏\n*${shopName}*`
    const phone = String(c.phone).replace(/\D/g, '')
    const finalPhone = phone.length === 10 ? '91' + phone : phone
    window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(msg)}`, '_blank')
    if (!sent.includes(c.id)) setSent([...sent, c.id])
  }

  function callCustomer(c: any) {
    if (!c.phone) return alert('No phone number')
    window.open(`tel:${c.phone}`, '_self')
  }

  function sendAll() {
    const withPhone = pending.filter((c: any) => c.phone)
    if (withPhone.length === 0) return alert('Kisi ka phone number nahi hai')
    if (!confirm(`Send reminder to ${withPhone.length} customers? WhatsApp will open one by one. Send first one now?`)) return
    sendReminder(withPhone[0], withPhone[0].baki)
  }

  let pending = customers.map((c: any) => ({ ...c, ...balance(c.id), days: daysSince(balance(c.id).lastDate) }))
    .filter((c: any) => c.baki > 0)
    .filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a: any, b: any) => b.baki - a.baki)

  if (filter === 'high') pending = pending.filter((c: any) => c.baki >= 500)
  if (filter === 'old') pending = pending.filter((c: any) => c.days >= 7)

  const totalPending = pending.reduce((a: number, b: any) => a + b.baki, 0)
  const noPhone = pending.filter((c: any) => !c.phone).length
  const totalPendingAll = customers.map((c: any) => balance(c.id)).filter((b: any) => b.baki > 0).reduce((a: number, b: any) => a + b.baki, 0)

  function getCardStyle(baki: number, days: number) {
    if (baki >= 1000) return { bg: '#fef2f2', border: '#dc2626', label: `🔴 HIGH ₹${baki}` }
    if (days >= 30) return { bg: '#fef2f2', border: '#dc2626', label: `🔴 OLD ${days} Days` }
    if (baki >= 500) return { bg: '#fffbeb', border: '#f59e0b', label: `🟠 PENDING ₹${baki}` }
    return { bg: '#ffffff', border: '#e2e8f0', label: `🟡 PENDING ₹${baki}` }
  }

  // ⭐ Check pura hone tak page mat dikhao
  if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
      </div>
    )
  }

  // ⭐ Band hai toh sirf ye screen, page bilkul nahi
  if (blocked) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'system-ui', boxSizing: 'border-box' }}>
        <div style={{ textAlign: 'center', maxWidth: 420, width: '100%', background: 'rgba(255,255,255,0.08)', padding: 28, borderRadius: 16 }}>
          <div style={{ fontSize: 56 }}>🔒</div>
          <h1 style={{ margin: '10px 0 8px', fontSize: 24 }}>{blocked.title}</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 18px', opacity: 0.9 }}>{blocked.msg}</p>
          <a href="/pay" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', marginBottom: 8 }}>💰 Paid Plan Lo - Feature Khol →</a>
          <a href="/" style={{ display: 'block', background: '#fff', color: '#0f172a', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none' }}>← Dashboard pe Wapas Jao</a>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.45} }
        .anim { animation: fadeUp 0.4s ease; } .blink { animation: blink 1.2s ease-in-out infinite; }
        .card { transition: all 0.2s ease; } .card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.1); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; } .small-btn:active { transform: scale(0.92); }
        .filter-btn { cursor:pointer; } .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:10px; margin-top:12px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .list-grid { grid-template-columns: repeat(2,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .list-grid { grid-template-columns: repeat(3,1fr); } }
        @media (max-width: 480px) { .top-stats { grid-template-columns: 1fr; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>🔔 Udhaar Reminder - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Send Payment Reminder on WhatsApp in 1 Click • Cash Bills Not Counted</p>

      <div className="top-stats">
        <div className="card anim" style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.9 }}>Total Pending To Collect</small><h2 style={{ margin: '4px 0 0' }}>₹{totalPendingAll}</h2><small style={{ opacity: 0.8 }}>Filtered: ₹{totalPending}</small></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Customers Pending</small><h2 style={{ margin: '4px 0 0' }}>{pending.length}</h2><small style={{ color: '#64748b' }}>Sent: {sent.length}</small></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>No Phone Number</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>{noPhone}</h2></div>
      </div>

      {pending.length > 0 && (
        <button onClick={sendAll} style={{ width: '100%', marginTop: 12, background: '#25D366', color: '#fff', padding: 13, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Send Reminder To First Pending Customer →</button>
      )}

      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <input className="input" placeholder="🔍 Search Customer..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All Pending</button>
        <button onClick={() => setFilter('high')} className={`filter-btn ${filter === 'high' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🔴 High ₹500+</button>
        <button onClick={() => setFilter('old')} className={`filter-btn ${filter === 'old' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>⏰ Old 7+ Days</button>
      </div>

      {pending.length === 0 && (
        <div style={{ background: '#fff', padding: 30, borderRadius: 14, textAlign: 'center', marginTop: 14 }}>
          <div style={{ fontSize: 40 }}>🎉</div>
          <h3 style={{ margin: '8px 0 4px' }}>All Clear!</h3>
          <p style={{ color: '#64748b', margin: 0 }}>Kisi ka bhi Udhaar Baki nahi hai. Cash wale Grahak yaha nahi dikhenge - Wo Advance nahi hai.</p>
        </div>
      )}

      <div className="list-grid">
        {pending.map((c: any) => {
          const s = getCardStyle(c.baki, c.days)
          return (
            <div key={c.id} className="card anim" style={{ background: s.bg, padding: 16, borderRadius: 14, border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div><b style={{ fontSize: 16 }}>👤 {c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || '⚠️ No Phone - Cannot Send'}<br />Last Entry: {c.lastDate ? `${new Date(c.lastDate).toLocaleDateString('en-IN')} (${c.days === 999 ? 'No Entry' : c.days + ' days ago'})` : '-'}</small></div>
                <div style={{ textAlign: 'right' }}><span style={{ fontSize: 11, background: s.border, color: '#fff', padding: '3px 8px', borderRadius: 10, fontWeight: 'bold' }}>{s.label}</span><div style={{ fontSize: 20, fontWeight: 'bold', color: '#dc2626', marginTop: 4 }}>₹{c.baki}</div></div>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, background: '#fff', padding: '8px 10px', borderRadius: 8 }}>Credit ₹{c.udhaar} • Jama (Old) ₹{c.jama} • Cash Sale ₹{c.cashSales} (Not Counted)</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <button onClick={() => sendReminder(c, c.baki)} disabled={!c.phone} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: c.phone ? (sent.includes(c.id) ? '#16a34a' : '#25D366') : '#ddd', color: c.phone ? '#fff' : '#888', fontWeight: 'bold', cursor: c.phone ? 'pointer' : 'not-allowed' }}>
                  {sent.includes(c.id) ? '✅ Sent - Send Again' : '💬 WhatsApp Reminder'}
                </button>
                <button onClick={() => callCustomer(c)} disabled={!c.phone} className="small-btn" style={{ background: '#0ea5e9', color: '#fff', padding: '12px 14px' }}>📞</button>
                <a href="/ledger" className="small-btn" style={{ background: '#0f172a', color: '#fff', padding: '12px 14px', textDecoration: 'none', display: 'flex', alignItems: 'center' }}>📒</a>
              </div>
            </div>
          )
        })}
      </div>

      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12, marginTop: 14, fontSize: 12, color: '#92400e', lineHeight: 1.6 }}>
        <b>💡 Kaise Kaam Karega:</b><br />
        1. Button dabao - WhatsApp khulega, us Grahak ka naam + Baki amount likha hua ready milega.<br />
        2. Bas Send dabao.<br />
        3. Cash me Maal lene wale Grahak yaha nahi dikhenge - Kyuki unka Baki 0 hai, Advance nahi hai.<br />
        4. WhatsApp ek saath sabko auto nahi bhejta, isliye ek-ek karke bhej na hai.
      </div>
    </div>
  )
}
