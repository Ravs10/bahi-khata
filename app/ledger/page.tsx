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
    if (!selected || !jamaAmt) return alert('Amount daalo')
    const { error } = await supabase.from('ledger').insert([{ customer_id: selected.id, type: 'jama', amount: Number(jamaAmt), note: 'Paisa Jama - Dukaan pe' }])
    if (error) alert(error.message)
    else { alert(`✅ ₹${jamaAmt} Jama Ho Gaya - ${selected.name}`); setJamaAmt(''); load() }
  }

  const filtered = customers.filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()))
  const totalBaki = customers.reduce((a: number, c: any) => a + balance(c.id).baki, 0)

  return (
    <div style={{ maxWidth: 650, margin: '0 auto', padding: 16, fontFamily: 'system-ui' }}>
      <style>{`
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .cus { transition: all 0.2s ease; cursor:pointer; }
        .cus:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.12); }
        .cus.active { border: 2px solid #0f172a !important; background:#f8fafc !important; }
      `}</style>

      <a href="/" style={{ textDecoration: 'none' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px' }}>📒 Udhaar Bahi</h1>

      <div style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 16, borderRadius: 14 }}>
        <small style={{ opacity: 0.9 }}>Total Baki Udhaar (Sab Grahak)</small>
        <h2 style={{ margin: '4px 0 0', fontSize: 32 }}>₹{totalBaki}</h2>
      </div>

      <input placeholder="🔍 Grahak dhoondo..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginTop: 12, boxSizing: 'border-box' }} />

      <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
        {filtered.map((c: any) => {
          const b = balance(c.id)
          return (
            <div key={c.id} onClick={() => setSelected(c)} className={`cus anim ${selected?.id === c.id ? 'active' : ''}`} style={{ background: '#fff', padding: 14, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div><b style={{ fontSize: 16 }}>{c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || 'No Phone'} • Udhaar ₹{b.udhaar} • Jama ₹{b.jama}</small></div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Baki</div>
                <b style={{ color: b.baki > 0 ? 'red' : 'green', fontSize: 18 }}>₹{b.baki}</b>
              </div>
            </div>
          )
        })}
        {filtered.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8' }}>Koi Grahak nahi mila</p>}
      </div>

      {selected && (
        <div className="anim" style={{ background: '#fff', padding: 14, borderRadius: 14, marginTop: 12 }}>
          <h3 style={{ margin: '0 0 4px' }}>👤 {selected.name} - Hisab</h3>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: '#64748b' }}>Udhaar ₹{balance(selected.id).udhaar} | Jama ₹{balance(selected.id).jama} | <b style={{ color: 'red' }}>Baki ₹{balance(selected.id).baki}</b></p>

          <div style={{ display: 'flex', gap: 8 }}>
            <input placeholder="Jama Amount - jaise 500" type="number" value={jamaAmt} onChange={e => setJamaAmt(e.target.value)} style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd' }} />
            <button onClick={doJama} style={{ background: '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>✅ Jama Karo</button>
          </div>

          <h4 style={{ margin: '14px 0 8px' }}>📜 History</h4>
          {balance(selected.id).rows.map((r: any) => (
            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
              <span>{r.type === 'udhaar' ? '🔴 Udhaar' : '🟢 Jama'}<br /><small style={{ color: '#64748b' }}>{r.note || ''}</small></span>
              <b style={{ color: r.type === 'udhaar' ? 'red' : 'green' }}>{r.type === 'udhaar' ? '-' : '+'}₹{r.amount}</b>
            </div>
          ))}
          {balance(selected.id).rows.length === 0 && <p style={{ fontSize: 13, color: '#94a3b8' }}>Abhi koi entry nahi hai</p>}
        </div>
      )}
    </div>
  )
}
