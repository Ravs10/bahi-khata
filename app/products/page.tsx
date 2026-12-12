'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Products() {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [list, setList] = useState<any[]>([])
  const [search, setSearch] = useState('')

  async function load() {
    const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false })
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function add() {
    if (!name || !price) return alert('Enter Name and Price')
    const { error } = await supabase.from('products').insert([{ name, price: Number(price), stock: Number(stock || 0) }])
    if (error) alert(error.message)
    else { setName(''); setPrice(''); setStock(''); load() }
  }

  const filtered = list.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()))
  const totalValue = list.reduce((a: number, b: any) => a + Number(b.price) * Number(b.stock), 0)
  const lowStock = list.filter((p: any) => Number(p.stock) <= 2).length

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .prod-card { transition: all 0.2s ease; }
        .prod-card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.1); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; }
        .input:focus { border-color:#0f172a; box-shadow: 0 0 0 2px rgba(15,23,42,0.1); }
        .btn-add { transition: all 0.2s ease; cursor:pointer; }
        .btn-add:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(15,23,42,0.3); }
        .btn-add:active { transform: scale(0.98); }

        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:8px; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:12px; }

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
        @media (max-width: 480px) {
          .top-stats { grid-template-columns: 1fr; }
        }
        @media (max-width: 360px) {
          .page-wrap { padding: 10px; }
        }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📦 Add Stock</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Add Items to Your Shop Stock</p>

      {/* Top Stats */}
      <div className="top-stats">
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Items</small><h2 style={{ margin: '4px 0 0' }}>{list.length}</h2></div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Stock Value</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalValue}</h2></div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Low Stock (≤2)</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>{lowStock}</h2></div>
      </div>

      <div className="layout">
        {/* LEFT - Form */}
        <div className="form-box anim" style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'grid', gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: 0 }}>New Item</h3>
          <input className="input" placeholder="Item Name - e.g. Aata 5kg" value={name} onChange={e => setName(e.target.value)} />
          <input className="input" placeholder="Price - e.g. 250" type="number" value={price} onChange={e => setPrice(e.target.value)} />
          <input className="input" placeholder="Stock Qty - e.g. 20" type="number" value={stock} onChange={e => setStock(e.target.value)} />
          <button onClick={add} className="btn-add" style={{ background: '#0f172a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', fontSize: 15 }}>+ Add to Stock</button>
        </div>

        {/* RIGHT - List */}
        <div>
          <input className="input" placeholder="🔍 Search Item..." value={search} onChange={e => setSearch(e.target.value)} style={{ background: '#fff' }} />
          <h3 style={{ margin: '14px 0 10px' }}>Stock List ({filtered.length})</h3>
          <div className="list-grid">
            {filtered.map((p: any) => (
              <div key={p.id} className="prod-card anim" style={{ background: '#fff', padding: 14, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: Number(p.stock) <= 2 ? '4px solid #dc2626' : '4px solid #16a34a' }}>
                <div>
                  <b style={{ fontSize: 15, display: 'block' }}>📦 {p.name}</b>
                  <span style={{ fontSize: 13, color: '#dc2626', fontWeight: 'bold' }}>₹{p.price}</span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Stock</div>
                  <b style={{ fontSize: 18, color: Number(p.stock) <= 2 ? '#dc2626' : '#0f172a' }}>{p.stock}</b>
                  {Number(p.stock) <= 2 && <div style={{ fontSize: 10, color: '#fff', background: '#dc2626', padding: '2px 6px', borderRadius: 10, marginTop: 2 }}>LOW!</div>}
                </div>
              </div>
            ))}
            {filtered.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>No item found.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
