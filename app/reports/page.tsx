'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'

export default function Reports() {
  const [ledger, setLedger] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'custom'>('today')
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [shopName, setShopName] = useState('Rav Kirana Store')
  // ⭐ NAYA - Band Screen ke liye
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

  async function load() {
    // ⭐ LEVEL 3 - Maintenance + Reports Feature Check - URL se ghusne pe bhi band
    // ⭐ Band hai toh sirf Band wali screen, page nahi dikhega
    const chk: any = await checkFeature('reports')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Reports Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId)
    setLedger(l || []); setCustomers(c || [])
  }
  useEffect(() => { load() }, [])

  function getDateStr(offset: number) {
    const d = new Date(); d.setDate(d.getDate() + offset)
    return d.toISOString().slice(0, 10)
  }

  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }
  function isBill(r: any) { return (r.note || '').toLowerCase().includes('bill') }

  const targetDate = mode === 'today' ? getDateStr(0) : mode === 'yesterday' ? getDateStr(-1) : customDate
  const dayRows = ledger.filter((x: any) => (x.created_at || '').slice(0, 10) === targetDate)

  const cashSales = dayRows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const creditSales = dayRows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const otherUdhaar = dayRows.filter((x: any) => x.type === 'udhaar' && !isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const oldCollection = dayRows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const dayUdhaar = creditSales + otherUdhaar
  const dayJama = cashSales + oldCollection
  const totalSales = cashSales + creditSales
  const cashInHand = cashSales + oldCollection
  const dayBills = dayRows.filter((x: any) => isBill(x)).length

  const perCustomer = customers.map((c: any) => {
    const rows = dayRows.filter((x: any) => x.customer_id === c.id)
    const cash = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cred = rows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const coll = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return { ...c, cash, u: cred, j: coll, totalSale: cash + cred, rows }
  }).filter((c: any) => c.cash > 0 || c.u > 0 || c.j > 0)
    .sort((a: any, b: any) => b.totalSale - a.totalSale)

  const walkInRows = dayRows.filter((x: any) => !x.customer_id)
  const walkInCash = walkInRows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const walkInCredit = walkInRows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const fmtDate = new Date(targetDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  function shareReport() {
    const msg = `📊 *${shopName.toUpperCase()} - DAILY REPORT*\n📅 ${fmtDate}\n----------------------\n💵 Cash Sales: ₹${cashSales}\n🔴 Credit Sales: ₹${creditSales}\n*Total Sales: ₹${totalSales}*\n🟢 Old Collection: ₹${oldCollection} (Sale nahi)\n💰 Cash In Hand: ₹${cashInHand}\n🧾 Bills: ${dayBills}\n----------------------\nThank You 🙏`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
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
        .anim { animation: fadeUp 0.4s ease; }
        .tab { transition: all 0.2s ease; cursor:pointer; } .tab.active { background:#0f172a !important; color:#fff !important; transform: scale(1.03); }
        .card { transition: all 0.2s ease; } .card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.1); }
        .input-date { padding:11px; border-radius:10px; border:1px solid #ddd; font-size:14px; background:#fff; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:14px; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1fr; align-items:start; } }
        @media (max-width: 360px) { .page-wrap { padding: 10px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📊 Daily Report - {shopName}</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Sale vs Collection alag - Sahi Hisab</p>
        </div>
        <button onClick={shareReport} style={{ background: '#25D366', color: '#fff', padding: '10px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share Report</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <button onClick={() => setMode('today')} className={`tab ${mode === 'today' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📅 Today</button>
        <button onClick={() => setMode('yesterday')} className={`tab ${mode === 'yesterday' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>⏪ Yesterday</button>
        <button onClick={() => setMode('custom')} className={`tab ${mode === 'custom' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>🗓️ Pick Date</button>
        {mode === 'custom' && <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="input-date" />}
      </div>

      <h2 style={{ margin: '16px 0 0', fontSize: 18 }}>🗓️ {fmtDate}</h2>

      <div className="top-stats">
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>💵 Cash Sales</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{cashSales}</h2><small style={{ color: '#64748b' }}>Cash me Maal becha</small></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>🔴 Credit Sales</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{creditSales}</h2><small style={{ color: '#64748b' }}>Udhaar me Maal becha</small></div>
        <div className="card anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 16, borderRadius: 14 }}><small style={{ color: '#16a34a' }}>🟢 Old Collection</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{oldCollection}</h2><small style={{ color: '#64748b' }}>Purana Udhaar wasool - Sale nahi</small></div>
        <div className="card anim" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.8 }}>Total Sales (Cash + Credit)</small><h2 style={{ margin: '4px 0 0' }}>₹{totalSales}</h2><small style={{ opacity: 0.8 }}>Bills: {dayBills} • Cash In Hand ₹{cashInHand}</small></div>
      </div>

      <div className="layout">
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>👥 Customer Wise - {mode === 'today' ? 'Today' : mode === 'yesterday' ? 'Yesterday' : customDate}</h3>
          {walkInCash + walkInCredit > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px dashed #ddd', background: '#f8fafc', borderRadius: 8, paddingLeft: 8, paddingRight: 8 }}>
              <div><b>🚶 Walk-in Customer</b><br /><small style={{ color: '#64748b' }}>Naam nahi chuna tha</small></div>
              <div style={{ textAlign: 'right', fontSize: 13 }}><div style={{ color: '#16a34a' }}>Cash Sale ₹{walkInCash}</div><div style={{ color: '#dc2626' }}>Credit ₹{walkInCredit}</div></div>
            </div>
          )}
          {perCustomer.length === 0 && walkInCash + walkInCredit === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No entry on this date.</p>}
          {perCustomer.map((c: any) => (
            <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div><b>{c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || ''} • {c.rows.length} entries • Sale ₹{c.totalSale}</small></div>
              <div style={{ textAlign: 'right', fontSize: 13 }}>
                <div style={{ color: '#16a34a' }}>Cash Sale ₹{c.cash}</div>
                <div style={{ color: '#dc2626' }}>Credit ₹{c.u}</div>
                {c.j > 0 && <div style={{ color: '#0284c7' }}>Old Collection ₹{c.j}</div>}
              </div>
            </div>
          ))}
        </div>

        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>🧾 All Bills / Entries - That Day</h3>
          {dayRows.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No bills on this date.</p>}
          {dayRows.map((r: any) => {
            const cust = customers.find((c: any) => c.id === r.customer_id)
            const cash = isCashBill(r)
            const cred = isCreditBill(r)
            const label = cash ? '💵 Cash Sale' : cred ? '🔴 Credit Sale' : r.type === 'udhaar' ? '🔴 Other Udhaar' : '🟢 Old Collection'
            const color = cash ? '#16a34a' : r.type === 'udhaar' ? '#dc2626' : '#0284c7'
            return (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                <span>
                  <b>{label}</b> - {cust?.name || 'Walk-in Customer'}<br />
                  <small style={{ color: '#64748b' }}>{r.note || ''}<br />{new Date(r.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small>
                </span>
                <b style={{ color, fontSize: 15 }}>{r.type === 'udhaar' ? '-' : '+'}₹{r.amount}</b>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
