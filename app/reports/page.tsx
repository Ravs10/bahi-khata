'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'
import { istDate, aajIST } from '../../lib/ist'

export default function Reports() {
  const [ledger, setLedger] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'custom'>('today')
  const [customDate, setCustomDate] = useState(() => aajIST())
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [showGuide, setShowGuide] = useState(false)

  async function load() {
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
    const d = new Date(aajIST() + 'T12:00:00+05:30')
    d.setDate(d.getDate() + offset)
    return istDate(d)
  }

  const noteOf = (r: any) => String(r.note || '').trim().toLowerCase()
  function isUlta(r: any) { const n = noteOf(r); return n.startsWith('cancel') || n.startsWith('return') }
  function isBill(r: any) { return !isUlta(r) && noteOf(r).includes('bill') }
  // ⭐ BADLA - Cash Bill se shuru ho toh cash, aage UPI likha ho tab bhi.
  // Pehle Cash+UPI ka cash hissa UPI Sales me gin jata tha.
  function isUpiBill(r: any) { return r.type === 'jama' && noteOf(r).startsWith('upi bill') }
  function isCashBill(r: any) { return r.type === 'jama' && noteOf(r).includes('cash bill') && !isUlta(r) }
  function isCreditBill(r: any) { return r.type === 'udhaar' && isBill(r) }
  function isUpiJama(r: any) { return noteOf(r).startsWith('upi jama') }
  function isOldCollection(r: any) { return r.type === 'jama' && !isBill(r) && !isUlta(r) }
  // ⭐ NAYA - UPI se kitna aaya, bill wala aur QR wala dono, cancel ghata ke
  function upiAaya(rows: any[]) {
    return rows.filter((x: any) => isUpiBill(x) || isUpiJama(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      - rows.filter((x: any) => noteOf(x).startsWith('cancel upi')).reduce((a: number, b: any) => a + Number(b.amount), 0)
  }

  const targetDate = mode === 'today' ? getDateStr(0) : mode === 'yesterday' ? getDateStr(-1) : customDate
  const dayRows = ledger.filter((x: any) => x.created_at && istDate(x.created_at) === targetDate)
  const sum = (rows: any[]) => rows.reduce((a: number, b: any) => a + Number(b.amount), 0)

  const cashSales = sum(dayRows.filter((x: any) => isCashBill(x)))
  const upiSales = sum(dayRows.filter((x: any) => isUpiBill(x)))
  const upiAayaAaj = upiAaya(dayRows)
  const creditSales = sum(dayRows.filter((x: any) => isCreditBill(x)))
  const otherUdhaar = sum(dayRows.filter((x: any) => x.type === 'udhaar' && !isCreditBill(x) && !isUlta(x)))
  const oldCollection = sum(dayRows.filter((x: any) => isOldCollection(x)))
  const oldCash = sum(dayRows.filter((x: any) => isOldCollection(x) && !noteOf(x).includes('upi')))
  const oldUpi = oldCollection - oldCash
  const cancelCredit = sum(dayRows.filter((x: any) => noteOf(x).startsWith('cancel jama')))
  const returnCredit = sum(dayRows.filter((x: any) => noteOf(x).startsWith('return jama')))
  const ultaCash = sum(dayRows.filter((x: any) => isUlta(x) && Number(x.amount) < 0))

  const totalSales = cashSales + upiSales + creditSales - cancelCredit - returnCredit + ultaCash
  const cashInHand = cashSales + oldCash + ultaCash
  const dayBills = dayRows.filter((x: any) => isBill(x) && !(isCashBill(x) && noteOf(x).includes('(partial)'))).length

  const perCustomer = customers.map((c: any) => {
    const rows = dayRows.filter((x: any) => x.customer_id === c.id)
    const cash = sum(rows.filter((x: any) => isCashBill(x)))
    const upi = upiAaya(rows)
    const upiBill = sum(rows.filter((x: any) => isUpiBill(x)))
    const cred = sum(rows.filter((x: any) => isCreditBill(x)))
    const coll = sum(rows.filter((x: any) => isOldCollection(x) && !isUpiJama(x)))
    const wapas = sum(rows.filter((x: any) => noteOf(x).startsWith('cancel jama') || noteOf(x).startsWith('return jama'))) - sum(rows.filter((x: any) => isUlta(x) && Number(x.amount) < 0))
    return { ...c, cash, upi, u: cred, j: coll, wapas, totalSale: cash + upiBill + cred - wapas, rows }
  }).filter((c: any) => c.cash !== 0 || c.upi !== 0 || c.u !== 0 || c.j !== 0 || c.wapas !== 0)
    .sort((a: any, b: any) => b.totalSale - a.totalSale)

  const walkInRows = dayRows.filter((x: any) => !x.customer_id)
  const walkInCash = sum(walkInRows.filter((x: any) => isCashBill(x)))
  const walkInUpi = upiAaya(walkInRows)
  const walkInCredit = sum(walkInRows.filter((x: any) => isCreditBill(x)))

  const fmtDate = new Date(targetDate + 'T12:00:00+05:30').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  function shareReport() {
    const msg = `📊 *${shopName.toUpperCase()} - DAILY REPORT*\n📅 ${fmtDate}\n----------------------\n💵 Cash Sales: ₹${cashSales}\n📱 UPI Aaya: ₹${upiAayaAaj} (Bank me)\n🔴 Credit Sales: ₹${creditSales}${cancelCredit + returnCredit - ultaCash > 0 ? `\n↩️ Cancel/Return: -₹${cancelCredit + returnCredit - ultaCash}` : ''}\n*Total Sales: ₹${totalSales}*\n🟢 Old Collection: ₹${oldCollection} (Sale nahi)${oldUpi > 0 ? `\n   Cash ₹${oldCash} + UPI ₹${oldUpi}` : ''}\n💰 Cash In Hand: ₹${cashInHand}\n🧾 Bills: ${dayBills}\n----------------------\nThank You 🙏`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
      </div>
    )
  }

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
        .guide-step { display:flex; gap:10px; padding:8px 0; border-bottom:1px solid #f1f5f9; }
        .guide-num { background:#0f172a; color:#fff; width:26px; height:26px; min-width:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:bold; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .top-stats { grid-template-columns: repeat(5,1fr); } }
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
        {mode === 'custom' && <input type="date" value={customDate} max={aajIST()} onChange={e => setCustomDate(e.target.value)} className="input-date" />}
      </div>

      <h2 style={{ margin: '16px 0 0', fontSize: 18 }}>🗓️ {fmtDate}</h2>

      <div className="top-stats">
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>💵 Cash Sales</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{cashSales.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Cash me Maal becha</small></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>📱 UPI Aaya</small><h2 style={{ margin: '4px 0 0', color: '#0284c7' }}>₹{upiAayaAaj.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Bank me gaya, galle me nahi</small></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>🔴 Credit Sales</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{creditSales.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Udhaar me Maal becha{otherUdhaar > 0 ? ` • Bina bill udhaar ₹${otherUdhaar.toLocaleString('en-IN')}` : ''}</small></div>
        <div className="card anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 16, borderRadius: 14 }}><small style={{ color: '#16a34a' }}>🟢 Old Collection</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{oldCollection.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Purana Udhaar wasool - Sale nahi{oldUpi > 0 ? ` • Cash ₹${oldCash.toLocaleString('en-IN')} + UPI ₹${oldUpi.toLocaleString('en-IN')}` : ''}</small></div>
        <div className="card anim" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.8 }}>Total Sales (Cash + UPI + Credit)</small><h2 style={{ margin: '4px 0 0' }}>₹{totalSales.toLocaleString('en-IN')}</h2><small style={{ opacity: 0.8 }}>Bills: {dayBills} • Cash In Hand ₹{cashInHand.toLocaleString('en-IN')}{cancelCredit + returnCredit - ultaCash > 0 ? ` • Cancel/Return -₹${(cancelCredit + returnCredit - ultaCash).toLocaleString('en-IN')}` : ''}</small></div>
      </div>

      <div className="layout">
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>👥 Customer Wise - {mode === 'today' ? 'Today' : mode === 'yesterday' ? 'Yesterday' : customDate}</h3>
          {walkInCash + walkInUpi + walkInCredit > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px dashed #ddd', background: '#f8fafc', borderRadius: 8, paddingLeft: 8, paddingRight: 8 }}>
              <div><b>🚶 Walk-in Customer</b><br /><small style={{ color: '#64748b' }}>Naam nahi chuna tha</small></div>
              <div style={{ textAlign: 'right', fontSize: 13 }}><div style={{ color: '#16a34a' }}>Cash Sale ₹{walkInCash.toLocaleString('en-IN')}</div>{walkInUpi > 0 && <div style={{ color: '#0284c7' }}>UPI Aaya ₹{walkInUpi.toLocaleString('en-IN')}</div>}<div style={{ color: '#dc2626' }}>Credit ₹{walkInCredit.toLocaleString('en-IN')}</div></div>
            </div>
          )}
          {perCustomer.length === 0 && walkInCash + walkInUpi + walkInCredit === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No entry on this date.</p>}
          {perCustomer.map((c: any) => (
            <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div><b>{c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || ''} • {c.rows.length} entries • Sale ₹{c.totalSale.toLocaleString('en-IN')}</small></div>
              <div style={{ textAlign: 'right', fontSize: 13 }}>
                <div style={{ color: '#16a34a' }}>Cash Sale ₹{c.cash.toLocaleString('en-IN')}</div>
                {c.upi > 0 && <div style={{ color: '#0284c7' }}>UPI Aaya ₹{c.upi.toLocaleString('en-IN')}</div>}
                <div style={{ color: '#dc2626' }}>Credit ₹{c.u.toLocaleString('en-IN')}</div>
                {c.wapas > 0 && <div style={{ color: '#d97706' }}>Cancel/Return -₹{c.wapas.toLocaleString('en-IN')}</div>}
                {c.j > 0 && <div style={{ color: '#0284c7' }}>Old Collection ₹{c.j.toLocaleString('en-IN')}</div>}
              </div>
            </div>
          ))}
        </div>

        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>🧾 All Bills / Entries - That Day</h3>
          {dayRows.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No bills on this date.</p>}
          {dayRows.map((r: any) => {
            const cust = customers.find((c: any) => c.id === r.customer_id)
            const ulta = isUlta(r)
            const upi = isUpiBill(r)
            const cash = isCashBill(r)
            const cred = isCreditBill(r)
            const label = ulta ? (noteOf(r).startsWith('cancel') ? '↩️ Cancel' : '↩️ Return') : upi ? '📱 UPI Sale' : cash ? '💵 Cash Sale' : cred ? '🔴 Credit Sale' : isUpiJama(r) ? '📷 UPI Jama' : r.type === 'udhaar' ? '🔴 Other Udhaar' : noteOf(r).includes('upi') ? '🟢 Old Collection (UPI)' : '🟢 Old Collection'
            const color = ulta ? '#d97706' : upi || isUpiJama(r) ? '#0284c7' : cash ? '#16a34a' : r.type === 'udhaar' ? '#dc2626' : '#0284c7'
            return (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '10px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                <span>
                  <b>{label}</b> - {cust?.name || 'Walk-in Customer'}<br />
                  <small style={{ color: '#64748b' }}>{r.note || ''}<br />{new Date(r.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</small>
                </span>
                <b style={{ color, fontSize: 15, flexShrink: 0 }}>{r.type === 'udhaar' ? '-' : '+'}₹{Number(r.amount).toLocaleString('en-IN')}</b>
              </div>
            )
          })}
        </div>
      </div>

      <button onClick={() => setShowGuide(!showGuide)} style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Report Kaise Padhe ▼'}
      </button>

      {showGuide && (
        <div className="anim" style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Daily Report - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Ek din ki bikri aur wasooli alag alag.</p>

          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar se din chuno: <b>Today</b>, <b>Yesterday</b> ya <b>Pick Date</b>. Din India ke time se gina jata hai, raat ki entry usi din me rahegi.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Cash Sales</b> aur <b>Credit Sales</b> bikri hai. Cash+UPI wale bill ka cash hissa Cash me jayega, UPI hissa pehle Credit me katta hai. Dono jod ke Cancel aur Return ghata do toh <b>Total Sales</b> banta hai.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📱 UPI Aaya</b> matlab aaj UPI se kitna paisa bank me aaya, QR wala bhi isme hai. Ye bikri me alag se nahi judta, kyunki wo paisa Credit Sales me pehle hi gin liya gaya tha.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Old Collection</b> bikri nahi hai, purana udhaar wasool hai. Isliye Total Sales me nahi judta.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Cash In Hand</b> matlab galle me kitna cash aana chahiye: cash bikri aur cash wasooli, wapas diya paisa ghata ke. UPI isme nahi hai, wo bank me gaya hai. Kharcha aur supplier ko diya paisa isme se nahi ghata hai, uske liye <b>Cash Milan</b> dekho.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Aadha paisa wala bill ek hi bill</b> gina jayega, cash hissa aur udhaar hissa alag alag dabbe me jayega.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Neeche left me graahak ke hisaab se aur right me din ki saari entry samay ke saath dikhegi. <b>↩️ Cancel</b>, <b>↩️ Return</b> aur <b>📷 UPI Jama</b> alag dikhenge.</div></div>
          <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💬 Share Report</b> se ye hisaab WhatsApp par bhej sakte ho.</div></div>

          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Do baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Ye report <b>bikri</b> batati hai, munafa nahi. Munafa <b>Profit</b> page par hai.<br />
              2. Bina bill diya udhaar <b>Credit Sales</b> me nahi, uske neeche alag likha aayega.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
