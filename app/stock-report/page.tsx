'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName } from '../../lib/shop'

export default function StockReport() {
  const [ledger, setLedger] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'custom' | 'all'>('today')
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [search, setSearch] = useState('')
  const [shopName, setShopName] = useState('Rav Kirana Store')

  async function load() {
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: p } = await supabase.from('products').select('*').eq('shop_id', shopId).order('name')
    setLedger(l || []); setProducts(p || [])
  }
  useEffect(() => { load() }, [])

  function getDateStr(offset: number) {
    const d = new Date(); d.setDate(d.getDate() + offset)
    return d.toISOString().slice(0, 10)
  }
  const targetDate = mode === 'today' ? getDateStr(0) : mode === 'yesterday' ? getDateStr(-1) : customDate
  const dayRows = mode === 'all' ? ledger : ledger.filter((x: any) => (x.created_at || '').slice(0, 10) === targetDate)

  function isBill(r: any) { return (r.note || '').toLowerCase().includes('bill') }
  function isCashBill(r: any) { return r.type === 'jama' && isBill(r) }
  function isCreditBill(r: any) { return r.type === 'udhaar' && isBill(r) }

  // ✅ FIX - parseItems - Pehle Products List se Naam Milao - , / x2 wale Naam bhi nahi tootenge
  function parseItems() {
    const map: any = {}
    const addToMap = (name: string, qty: number, row: any) => {
      if (!name || !qty) return
      if (!map[name]) map[name] = { name, qty: 0, bills: 0, cashQty: 0, creditQty: 0, revenue: 0 }
      map[name].qty += qty; map[name].bills += 1
      if (isCashBill(row)) map[name].cashQty += qty
      if (isCreditBill(row)) map[name].creditQty += qty
    }
    // Products ke Naam - Sabse Lamba Pehle - Taaki 'Aata 5kg' se pehle 'Aata 5kg x2 Pack' mile
    const prodNames = [...products].map((p: any) => p.name).filter(Boolean).sort((a: string, b: string) => b.length - a.length)

    dayRows.forEach((row: any) => {
      if (!isBill(row)) return
      let note = row.note || ''
      const idx = note.toLowerCase().indexOf('bill')
      let after = note.slice(idx + 4)
      after = after.replace(/^\s*-\s*/, '')
      after = after.split('(Discount')[0]

      // Rasta 1 - Products List se Milao - Sabse Safe
      let rest = after
      let matchedAny = false
      // Jab tak rest me kuch bacha hai - Har baar sabse lamba Product Naam dhoondho
      let guard = 0
      while (rest.trim() && guard < 50) {
        guard++
        let found: any = null
        for (const pname of prodNames) {
          // Pattern: Naam + ' x' + Number - Naam ke aage peeche - , ya start/end ho sakta hai
          const esc = pname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const re = new RegExp(`(^|,\\s*)${esc}\\s+x(\\d+)`, 'i')
          const m = rest.match(re)
          if (m) { found = { pname, qty: Number(m[2]), match: m[0] }; break }
        }
        if (!found) break
        addToMap(found.pname, found.qty, row)
        matchedAny = true
        // Is Match ko rest se hata do - Taaki dobara na mile - Agle Maal ke liye
        rest = rest.replace(found.match, ',')
      }
      if (matchedAny) {
        // Agar kuch hissa bacha hai jo Product List me nahi mila - Toh use Purane tareeke se try karo
        // Taaki Delete hua Product bhi dikhe
        const leftover = rest.split(',').map((s: string) => s.trim()).filter(Boolean)
        leftover.forEach((part: string) => {
          const m = part.match(/^(.*)\s+x(\d+)$/)
          if (m && !prodNames.includes(m[1].trim())) {
            addToMap(m[1].trim(), Number(m[2]), row)
          }
        })
        return
      }

      // Rasta 2 - Backup - Purana tareeka - Product List me naam nahi mila toh - , se todo
      const parts = after.split(',').map((s: string) => s.trim()).filter(Boolean)
      parts.forEach((part: string) => {
        const m = part.match(/^(.*)\s+x(\d+)$/)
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
  const oldCollection = dayRows.filter((x: any) => x.type === 'jama' && !isBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const filteredSold = soldItems.filter((x: any) => x.name.toLowerCase().includes(search.toLowerCase()))

  const lowItems = products.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  const outItems = products.filter((p: any) => Number(p.stock) <= 0)

  const fmtDate = mode === 'all' ? 'All Time' : new Date(targetDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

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
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Which Item Sold How Much - Cash + Credit Bill se - Old Collection nahi gina</p>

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
        {filteredSold.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No sale on this date. Cash Bill / Credit Bill wali Entry hi yaha dikhegi, Payment Received wali nahi.</p>}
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
