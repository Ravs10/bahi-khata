'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'

export default function StockReport() {
  const [ledger, setLedger] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'custom' | 'all'>('today')
  const [customDate, setCustomDate] = useState(() => istDate(new Date()))
  const [search, setSearch] = useState('')
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

  // ⭐ BADLA - Tareekh Bharat ke time par, UTC par nahi
  function istDate(d: Date) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  }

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
    const { data: p } = await supabase.from('products').select('*').eq('shop_id', shopId).order('name')
    setLedger(l || []); setProducts(p || [])
  }
  useEffect(() => { load() }, [])

  function getDateStr(offset: number) {
    const d = new Date(); d.setDate(d.getDate() + offset)
    return istDate(d)
  }
  const targetDate = mode === 'today' ? getDateStr(0) : mode === 'yesterday' ? getDateStr(-1) : customDate
  const dayRows = mode === 'all' ? ledger : ledger.filter((x: any) => x.created_at && istDate(new Date(x.created_at)) === targetDate)

  // ⭐ BADLA - Cancel aur Return bikri nahi hai
  function isUlta(r: any) {
    const n = (r.note || '').trim().toLowerCase()
    return n.startsWith('cancel') || n.startsWith('return')
  }
  function isBill(r: any) { return !isUlta(r) && (r.note || '').toLowerCase().includes('bill') }
  function isCashBill(r: any) { return r.type === 'jama' && isBill(r) }
  function isCreditBill(r: any) { return r.type === 'udhaar' && isBill(r) }

  function parseItems() {
    const map: any = {}
    const addToMap = (name: string, qty: number, row: any) => {
      if (!name || !qty) return
      if (!map[name]) map[name] = { name, qty: 0, bills: 0, cashQty: 0, creditQty: 0, revenue: 0 }
      map[name].qty += qty; map[name].bills += 1
      if (isCashBill(row)) map[name].cashQty += qty
      if (isCreditBill(row)) map[name].creditQty += qty
    }
    const prodNames = [...products].map((p: any) => p.name).filter(Boolean).sort((a: string, b: string) => b.length - a.length)

    dayRows.forEach((row: any) => {
      if (!isBill(row)) return
      let after = row.note || ''
      // ⭐ BADLA - "Cash Bill (Partial) - " aur "Credit Bill (UPI Pending) - " dono katega
      after = after.replace(/^.*?bill(?:\s*\([^)]*\))?\s*-\s*/i, '')
      after = after.split('(Total')[0].split('(Discount')[0].trim()

      let rest = after
      let matchedAny = false
      let guard = 0
      while (rest.trim() && guard < 50) {
        guard++
        let found: any = null
        for (const pname of prodNames) {
          const esc = pname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          // ⭐ BADLA - Aadha kilo bhi chalega, badla hua daam bhi
          const re = new RegExp(`(^|,\\s*)${esc}\\s+x([\\d.]+)(?:\\s*@₹[\\d.]+(?:\\s*\\(asli ₹[\\d.]+\\))?)?`, 'i')
          const m = rest.match(re)
          if (m) { found = { pname, qty: Number(m[2]), match: m[0] }; break }
        }
        if (!found) break
        addToMap(found.pname, found.qty, row)
        matchedAny = true
        rest = rest.replace(found.match, ',')
      }
      if (matchedAny) {
        const leftover = rest.split(',').map((s: string) => s.trim()).filter(Boolean)
        leftover.forEach((part: string) => {
          const m = part.match(/^(.*)\s+x([\d.]+)(?:\s*@₹[\d.]+(?:\s*\(asli ₹[\d.]+\))?)?$/)
          if (m && !prodNames.includes(m[1].trim())) {
            addToMap(m[1].trim(), Number(m[2]), row)
          }
        })
        return
      }

      const parts = after.split(',').map((s: string) => s.trim()).filter(Boolean)
      parts.forEach((part: string) => {
        const m = part.match(/^(.*)\s+x([\d.]+)(?:\s*@₹[\d.]+(?:\s*\(asli ₹[\d.]+\))?)?$/)
        if (m) {
          const name = m[1].trim(); const qty = Number(m[2])
          addToMap(name, qty, row)
        }
      })
    })
    return Object.values(map) as any[]
  }

  const soldItems = parseItems().sort((a: any, b: any) => b.qty - a.qty)
  const totalQtySold = soldItems.reduce((a: number, b: any) => a + b.qty, 0)
  const totalRevenue = dayRows.filter((x: any) => isBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const cashRevenue = dayRows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const creditRevenue = dayRows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const oldCollection = dayRows.filter((x: any) => x.type === 'jama' && !isBill(x) && !isUlta(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const filteredSold = soldItems.filter((x: any) => x.name.toLowerCase().includes(search.toLowerCase()))

  const lowItems = products.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  const outItems = products.filter((p: any) => Number(p.stock) <= 0)

  const fmtDate = mode === 'all' ? 'All Time' : new Date(targetDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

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
        .tab { cursor:pointer; } .tab.active { background:#0f172a !important; color:#fff !important; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📦 Stock Report - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Which Item Sold How Much - Cash + Credit Bill se - Old Collection, Cancel aur Return nahi gina</p>

      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <button onClick={() => setMode('today')} className={`tab ${mode === 'today' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📅 Today</button>
        <button onClick={() => setMode('yesterday')} className={`tab ${mode === 'yesterday' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>⏪ Yesterday</button>
        <button onClick={() => setMode('custom')} className={`tab ${mode === 'custom' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>🗓️ Pick Date</button>
        <button onClick={() => setMode('all')} className={`tab ${mode === 'all' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>♾️ All Time</button>
        {mode === 'custom' && <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="input" style={{ width: 'auto' }} />}
      </div>

      <h2 style={{ margin: '16px 0 0', fontSize: 18 }}>🗓️ {fmtDate}</h2>

      <div className="top-stats">
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Qty Sold</small><h2 style={{ margin: '4px 0 0' }}>{totalQtySold} pcs</h2><small style={{ color: '#64748b' }}>Cash + Credit Bill se</small></div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Sale Revenue</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalRevenue}</h2><small style={{ color: '#64748b' }}>Cash ₹{cashRevenue} + Credit ₹{creditRevenue}</small></div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Items Sold</small><h2 style={{ margin: '4px 0 0' }}>{soldItems.length} types</h2><small style={{ color: '#64748b' }}>Old Collection ₹{oldCollection} alag hai</small></div>
        <a href="/products" style={{ textDecoration: 'none', background: lowItems.length + outItems.length > 0 ? '#dc2626' : '#0f172a', color: '#fff', padding: 16, borderRadius: 14, display: 'block' }}><small style={{ opacity: 0.9 }}>⚠️ Low / Out of Stock</small><h2 style={{ margin: '4px 0 0', color: '#fff' }}>{lowItems.length + outItems.length} Items → Manage →</h2></a>
      </div>

      <input className="input" placeholder="🔍 Search Sold Item..." value={search} onChange={e => setSearch(e.target.value)} style={{ marginTop: 14 }} />

      <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12 }}>
        <h3 style={{ margin: '0 0 10px' }}>🔥 Sold Items - {mode === 'all' ? 'All Time' : mode === 'today' ? 'Today' : mode === 'yesterday' ? 'Yesterday' : customDate}</h3>
        {filteredSold.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No sale on this date. Cash Bill / Credit Bill wali Entry hi yaha dikhegi, Payment Received, Cancel aur Return wali nahi.</p>}
        {filteredSold.map((x: any, i: number) => {
          const prod = products.find((p: any) => p.name === x.name)
          return (
            <div key={x.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div><b>#{i + 1} {x.name}</b><br /><small style={{ color: '#64748b' }}>{x.bills} bills • Price ₹{prod?.price || '-'} • Cash {x.cashQty} pcs • Credit {x.creditQty} pcs</small></div>
              <div style={{ textAlign: 'right' }}><b style={{ fontSize: 18, color: '#dc2626' }}>{x.qty} pcs sold</b><div style={{ fontSize: 11, color: '#64748b' }}>Remaining: {prod?.stock ?? '-'}</div></div>
            </div>
          )
        })}
      </div>
      <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 12, textAlign: 'center' }}>Stock List is managed in Add Stock Page. This page shows only Sales (Bill wali Entry).</p>
    </div>
  )
}
