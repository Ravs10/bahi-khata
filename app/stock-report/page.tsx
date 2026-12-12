'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function StockReport() {
  const [ledger, setLedger] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'custom' | 'all'>('today')
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [search, setSearch] = useState('')

  async function load() {
    const { data: l } = await supabase.from('ledger').select('*').order('created_at', { ascending: false })
    const { data: p } = await supabase.from('products').select('*').order('name')
    setLedger(l || []); setProducts(p || [])
  }
  useEffect(() => { load() }, [])

  function getDateStr(offset: number) {
    const d = new Date(); d.setDate(d.getDate() + offset)
    return d.toISOString().slice(0, 10)
  }

  const targetDate = mode === 'today' ? getDateStr(0) : mode === 'yesterday' ? getDateStr(-1) : customDate

  // Filter by date - All means no filter
  const dayRows = mode === 'all' ? ledger : ledger.filter((x: any) => (x.created_at || '').slice(0, 10) === targetDate)

  // Parse Note: "Bill - Aata x2, Daal x1" -> per item qty
  function parseItems() {
    const map: any = {}
    dayRows.forEach((row: any) => {
      const note = row.note || ''
      // Only Bill notes have items
      if (!note.includes('Bill')) return
      const after = note.split('Bill - ')[1] || note.split('Bill')[1] || ''
      const parts = after.split(',').map((s: string) => s.trim()).filter(Boolean)
      parts.forEach((part: string) => {
        // "Aata x2" -> name=Aata, qty=2
        const m = part.match(/^(.*)\s+x(\d+)$/)
        if (m) {
          const name = m[1].trim()
          const qty = Number(m[2])
          if (!map[name]) map[name] = { name, qty: 0, bills: 0 }
          map[name].qty += qty
          map[name].bills += 1
        } else if (part) {
          if (!map[part]) map[part] = { name: part, qty: 0, bills: 0 }
          map[part].qty += 1
          map[part].bills += 1
        }
      })
    })
    return Object.values(map) as any[]
  }

  const soldItems = parseItems().sort((a: any, b: any) => b.qty - a.qty)
  const totalQtySold = soldItems.reduce((a: number, b: any) => a + b.qty, 0)
  const totalRevenue = dayRows.reduce((a: number, b: any) => a + Number(b.amount), 0)

  // Current Stock + Sold
  const filteredSold = soldItems.filter((x: any) => x.name.toLowerCase().includes(search.toLowerCase()))
  const filteredStock = products.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()))

  const fmtDate = mode === 'all' ? 'All Time' : new Date(targetDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .tab { transition: all 0.2s ease; cursor:pointer; }
        .tab.active { background:#0f172a !important; color:#fff !important; transform: scale(1.03); }
        .card { transition: all 0.2s ease; }
        .card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.1); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:14px; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:10px; margin-top:12px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } }
        @media (min-width: 1024px) {
          .page-wrap { padding: 32px; }
          .layout { grid-template-columns: 1fr 1fr; align-items:start; }
        }
        @media (max-width: 640px) { .top-stats { grid-template-columns: 1fr 1fr; } }
        @media (max-width: 360px) { .page-wrap { padding: 10px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📦 Stock Report</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Which Item Sold How Much - Date Wise</p>

      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <button onClick={() => setMode('today')} className={`tab ${mode === 'today' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📅 Today</button>
        <button onClick={() => setMode('yesterday')} className={`tab ${mode === 'yesterday' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>⏪ Yesterday</button>
        <button onClick={() => setMode('custom')} className={`tab ${mode === 'custom' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>🗓️ Pick Date</button>
        <button onClick={() => setMode('all')} className={`tab ${mode === 'all' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>♾️ All Time</button>
        {mode === 'custom' && <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="input" style={{ width: 'auto' }} />}
      </div>

      <h2 style={{ margin: '16px 0 0', fontSize: 18 }}>🗓️ {fmtDate}</h2>

      <div className="top-stats">
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Qty Sold</small><h2 style={{ margin: '4px 0 0' }}>{totalQtySold} pcs</h2></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Revenue</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalRevenue}</h2></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Items Sold</small><h2 style={{ margin: '4px 0 0' }}>{soldItems.length} types</h2></div>
        <div className="card anim" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.8 }}>Current Stock Items</small><h2 style={{ margin: '4px 0 0' }}>{products.length}</h2></div>
      </div>

      <input className="input" placeholder="🔍 Search Item..." value={search} onChange={e => setSearch(e.target.value)} style={{ marginTop: 14 }} />

      <div className="layout">
        {/* Sold Items */}
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>🔥 Sold Items - {mode === 'all' ? 'All Time' : mode === 'today' ? 'Today' : mode === 'yesterday' ? 'Yesterday' : customDate}</h3>
          {filteredSold.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No sale on this date. Billing se Bill kaato, yaha dikhega.</p>}
          {filteredSold.map((x: any, i: number) => {
            const prod = products.find((p: any) => p.name === x.name)
            return (
              <div key={x.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <div><b>#{i + 1} {x.name}</b><br /><small style={{ color: '#64748b' }}>{x.bills} bills • Price ₹{prod?.price || '-'}</small></div>
                <div style={{ textAlign: 'right' }}>
                  <b style={{ fontSize: 18, color: '#dc2626' }}>{x.qty} pcs sold</b>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Remaining: {prod?.stock ?? '-'}</div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Current Stock */}
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>📦 Current Stock - All Items</h3>
          {filteredStock.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No stock found.</p>}
          {filteredStock.map((p: any) => {
            const sold = soldItems.find((x: any) => x.name === p.name)
            return (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <div><b>{p.name}</b><br /><small style={{ color: '#64748b' }}>Price ₹{p.price} • Sold {mode === 'all' ? 'All Time' : 'Today'}: {sold?.qty || 0}</small></div>
                <b style={{ color: Number(p.stock) <= 2 ? '#dc2626' : '#0f172a' }}>Stock: {p.stock} {Number(p.stock) <= 2 ? '⚠️ LOW' : ''}</b>
              </div>
            )
          })}
        </div>
      </div>
      <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 12, textAlign: 'center' }}>Note: Sold qty is calculated from Billing Notes. Old bills before this update may show 0 if note format is different.</p>
    </div>
  )
}
