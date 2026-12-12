'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Customers() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [list, setList] = useState<any[]>([])
  const [search, setSearch] = useState('')

  async function load() {
    const { data } = await supabase.from('customers').select('*').order('created_at', { ascending: false })
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function add() {
    if (!name) return alert('Enter Customer Name')
    const { error } = await supabase.from('customers').insert([{ name, phone }])
    if (error) alert(error.message)
    else { setName(''); setPhone(''); load() }
  }

  const filtered = list.filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()) || (c.phone || '').includes(search))

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .cus-card { transition: all 0.2s ease; }
        .cus-card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.1); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; }
        .input:focus { border-color:#0f172a; box-shadow: 0 0 0 2px rgba(15,23,42,0.1); }
        .btn-add { transition: all 0.2s ease; cursor:pointer; }
        .btn-add:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(15,23,42,0.3); }
        .btn-add:active { transform: scale(0.98); }

        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:8px; }

        @media (min-width: 768px) {
          .page-wrap { padding: 24px; }
          .list-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (min-width: 1024px) {
          .page-wrap { padding: 32px; }
          .layout { grid-template-columns: 1fr 1.8fr; align-items:start; }
          .form-box { position: sticky; top: 20px; }
          .list-grid { grid-template-columns: repeat(2, 1fr); gap:12px; }
        }
        @media (max-width: 360px) {
          .page-wrap { padding: 10px; }
        }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>👥 Add Customer</h1>
      <p style={{ margin: '0 0 4px', color: '#64748b', fontSize: 13 }}>Add new customer for Credit / Billing</p>

      <div className="layout">
        {/* LEFT - Form */}
        <div className="form-box anim" style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'grid', gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: 0 }}>New Customer</h3>
          <input className="input" placeholder="Customer Name - e.g. Ramesh" value={name} onChange={e => setName(e.target.value)} />
          <input className="input" placeholder="Mobile No - e.g. 98765..." value={phone} onChange={e => setPhone(e.target.value)} />
          <button onClick={add} className="btn-add" style={{ background: '#0f172a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', fontSize: 15 }}>+ Add Customer</button>
          <p style={{ margin: 0, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>Total Customers: {list.length}</p>
        </div>

        {/* RIGHT - List */}
        <div>
          <input className="input" placeholder="🔍 Search Customer..." value={search} onChange={e => setSearch(e.target.value)} style={{ background: '#fff' }} />
          <h3 style={{ margin: '14px 0 10px' }}>Customer List ({filtered.length})</h3>
          <div className="list-grid">
            {filtered.map((c: any) => (
              <div key={c.id} className="cus-card anim" style={{ background: '#fff', padding: 14, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <b style={{ fontSize: 15, display: 'block' }}>👤 {c.name}</b>
                  <span style={{ fontSize: 12, color: '#64748b' }}>📞 {c.phone || 'No Phone'}</span>
                </div>
                <span style={{ background: '#f1f5f9', padding: '6px 10px', borderRadius: 20, fontSize: 11, fontWeight: 'bold' }}>CUSTOMER</span>
              </div>
            ))}
            {filtered.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>No customer found.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
