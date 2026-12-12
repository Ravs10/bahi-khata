'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Ledger() {
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<any>(null)
  const [jamaAmt, setJamaAmt] = useState('')

  async function load() {
    const { data: c } = await supabase.from('customers').select('*').order('name')
    const { data: l } = await supabase.from('ledger').select('*').order('created_at', { ascending: false })
    setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  function balance(customerId: string) {
    const rows = ledger.filter((x: any) => x.customer_id === customerId)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama').reduce((a: number, b: any) => a + Number(b.amount), 0)
    return { udhaar, jama, baki: udhaar - jama, rows }
  }

  async function doJama() {
    if (!selected || !jamaAmt) return alert('Enter Amount')
    const { error } = await supabase.from('ledger').insert([{ customer_id: selected.id, type: 'jama', amount: Number(jamaAmt), note: 'Payment Received - At Shop' }])
    if (error) alert(error.message)
    else { alert(`✅ ₹${jamaAmt} Received - ${selected.name}`); setJamaAmt(''); load() }
  }

  const filtered = customers.filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()))
  const totalBaki = customers.reduce((a: number, c: any) => a + balance(c.id).baki, 0)
  const totalUdhaar = customers.reduce((a: number, c: any) => a + balance(c.id).udhaar, 0)
  const totalJama = customers.reduce((a: number, c: any) => a + balance(c.id).jama, 0)

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .cus { transition: all 0.2s ease; cursor:pointer; }
        .cus:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.12); }
        .cus.active { border: 2px solid #0f172a !important; background:#f8fafc !important; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .input:focus { border-color:#0f172a; box-shadow: 0 0 0 2px rgba(15,23,42,0.1); }

        .top-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:12px; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .detail-box { position: static; }

        @media (min-width: 768px) {
          .page-wrap { padding: 24px; }
        }
        @media (min-width: 1024px) {
          .page-wrap { padding: 32px; }
          .layout { grid-template-columns: 1.2fr 1fr; align-items: start; }
          .detail-box { position: sticky; top: 20px; }
        }
        @media (max-width: 480px) {
          .top-stats { grid-template-columns: 1fr; }
        }
        @media (max-width: 360px) {
          .page-wrap { padding: 10px; }
        }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📒 Credit Ledger</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>All Customers Credit & Payment History</p>

      {/* Top Stats */}
      <div className="top-stats">
        <div style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ opacity: 0.9 }}>Total Pending Credit</small>
          <h2 style={{ margin: '4px 0 0', fontSize: 28 }}>₹{totalBaki}</h2>
        </div>
        <div style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>Total Credit Given</small>
          <h2 style={{ margin: '4px 0 0', fontSize: 28, color: '#dc2626' }}>₹{totalUdhaar}</h2>
        </div>
        <div style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>Total Received</small>
          <h2 style={{ margin: '4px 0 0', fontSize: 28, color: '#16a34a' }}>₹{totalJama}</h2>
        </div>
      </div>

      <div className="layout">
        {/* LEFT - Customer List */}
        <div>
          <input className="input" placeholder="🔍 Search Customer..." value={search} onChange={e => setSearch(e.target.value)} />
          <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
            {filtered.map((c: any) => {
              const b = balance(c.id)
              return (
                <div key={c.id} onClick={() => setSelected(c)} className={`cus anim ${selected?.id === c.id ? 'active' : ''}`} style={{ background: '#fff', padding: 14, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div><b style={{ fontSize: 16 }}>👤 {c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || 'No Phone'} • Credit ₹{b.udhaar} • Received ₹{b.jama}</small></div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Balance</div>
                    <b style={{ color: b.baki > 0 ? 'red' : 'green', fontSize: 18 }}>₹{b.baki}</b>
                  </div>
                </div>
              )
            })}
            {filtered.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8' }}>No Customer Found</p>}
          </div>
        </div>

        {/* RIGHT - Detail */}
        <div className="detail-box">
          {selected ? (
            <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
              <h3 style={{ margin: '0 0 4px' }}>👤 {selected.name} - Account</h3>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748b' }}>Credit ₹{balance(selected.id).udhaar} | Received ₹{balance(selected.id).jama} | <b style={{ color: 'red' }}>Balance ₹{balance(selected.id).baki}</b></p>

              <div style={{ display: 'flex', gap: 8 }}>
                <input className="input" placeholder="Payment Amount - e.g. 500" type="number" value={jamaAmt} onChange={e => setJamaAmt(e.target.value)} style={{ flex: 1 }} />
                <button onClick={doJama} style={{ background: '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>✅ Receive</button>
              </div>

              <h4 style={{ margin: '16px 0 8px' }}>📜 History</h4>
              {balance(selected.id).rows.map((r: any) => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                  <span>{r.type === 'udhaar' ? '🔴 Credit' : '🟢 Received'}<br /><small style={{ color: '#64748b' }}>{r.note || ''}</small></span>
                  <b style={{ color: r.type === 'udhaar' ? 'red' : 'green' }}>{r.type === 'udhaar' ? '-' : '+'}₹{r.amount}</b>
                </div>
              ))}
              {balance(selected.id).rows.length === 0 && <p style={{ fontSize: 13, color: '#94a3b8' }}>No entries yet</p>}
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
