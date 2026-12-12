'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Reports() {
  const [ledger, setLedger] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'custom'>('today')
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().slice(0, 10))

  async function load() {
    const { data: l } = await supabase.from('ledger').select('*').order('created_at', { ascending: false })
    const { data: c } = await supabase.from('customers').select('*')
    setLedger(l || []); setCustomers(c || [])
  }
  useEffect(() => { load() }, [])

  function getDateStr(offset: number) {
    const d = new Date(); d.setDate(d.getDate() + offset)
    return d.toISOString().slice(0, 10)
  }

  const targetDate = mode === 'today' ? getDateStr(0) : mode === 'yesterday' ? getDateStr(-1) : customDate

  const dayRows = ledger.filter((x: any) => (x.created_at || '').slice(0, 10) === targetDate)
  const dayUdhaar = dayRows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
  const dayJama = dayRows.filter((x: any) => x.type === 'jama').reduce((a: number, b: any) => a + Number(b.amount), 0)
  const dayBills = dayRows.length

  // Per Customer for that day
  const perCustomer = customers.map((c: any) => {
    const rows = dayRows.filter((x: any) => x.customer_id === c.id)
    const u = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const j = rows.filter((x: any) => x.type === 'jama').reduce((a: number, b: any) => a + Number(b.amount), 0)
    return { ...c, u, j, rows }
  }).filter((c: any) => c.u > 0 || c.j > 0)

  // All History for that day
  const fmtDate = new Date(targetDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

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
        .input-date { padding:11px; border-radius:10px; border:1px solid #ddd; font-size:14px; background:#fff; }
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
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📊 Daily Report</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Today / Yesterday / Any Date - Full Hisab</p>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <button onClick={() => setMode('today')} className={`tab ${mode === 'today' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📅 Today</button>
        <button onClick={() => setMode('yesterday')} className={`tab ${mode === 'yesterday' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>⏪ Yesterday</button>
        <button onClick={() => setMode('custom')} className={`tab ${mode === 'custom' ? 'active' : ''}`} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>🗓️ Pick Date</button>
        {mode === 'custom' && <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="input-date" />}
      </div>

      <h2 style={{ margin: '16px 0 0', fontSize: 18 }}>🗓️ {fmtDate}</h2>

      {/* Top Stats */}
      <div className="top-stats">
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Bills</small><h2 style={{ margin: '4px 0 0' }}>{dayBills}</h2></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Cash Received</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{dayJama}</h2></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Credit Given</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{dayUdhaar}</h2></div>
        <div className="card anim" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.8 }}>Total Business</small><h2 style={{ margin: '4px 0 0' }}>₹{dayUdhaar + dayJama}</h2></div>
      </div>

      <div className="layout">
        {/* Per Customer */}
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>👥 Customer Wise - {mode === 'today' ? 'Today' : mode === 'yesterday' ? 'Yesterday' : customDate}</h3>
          {perCustomer.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No entry on this date.</p>}
          {perCustomer.map((c: any) => (
            <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div><b>{c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || ''} • {c.rows.length} entries</small></div>
              <div style={{ textAlign: 'right', fontSize: 13 }}>
                <div style={{ color: '#dc2626' }}>Credit ₹{c.u}</div>
                <div style={{ color: '#16a34a' }}>Received ₹{c.j}</div>
              </div>
            </div>
          ))}
        </div>

        {/* All Entries */}
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>🧾 All Bills / Entries - That Day</h3>
          {dayRows.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No bills on this date.</p>}
          {dayRows.map((r: any) => {
            const cust = customers.find((c: any) => c.id === r.customer_id)
            return (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                <span>
                  <b>{r.type === 'udhaar' ? '🔴 Credit' : '🟢 Cash'}</b> - {cust?.name || 'Walk-in Customer'}<br />
                  <small style={{ color: '#64748b' }}>{r.note || ''}<br />{new Date(r.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small>
                </span>
                <b style={{ color: r.type === 'udhaar' ? '#dc2626' : '#16a34a', fontSize: 15 }}>{r.type === 'udhaar' ? '-' : '+'}₹{r.amount}</b>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
