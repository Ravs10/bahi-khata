'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName } from '../../lib/shop'

export default function Products() {
  const [list, setList] = useState<any[]>([])
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'low' | 'out' | 'ok'>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editPrice, setEditPrice] = useState('')
  const [editStock, setEditStock] = useState('')
  const [shopName, setShopName] = useState('Rav Kirana Store')

  async function load() {
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data } = await supabase.from('products').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function add() {
    if (!name.trim() || !price) return alert('Enter Name and Price')
    const shopId = getCurrentShopId()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('products').insert([{ name: name.trim(), price: Number(price), stock: Number(stock || 0), shop_id: shopId, owner_id: user?.id }])
    if (error) return alert(error.message)
    setName(''); setPrice(''); setStock(''); load()
  }

  async function changeStock(p: any, delta: number) {
    const newStock = Math.max(0, Number(p.stock) + delta)
    await supabase.from('products').update({ stock: newStock }).eq('id', p.id).eq('shop_id', getCurrentShopId())
    setList(list.map((x: any) => x.id === p.id ? { ...x, stock: newStock } : x))
  }

  async function setStockDirect(p: any, val: string) {
    const v = Number(val)
    if (isNaN(v) || v < 0) return
    await supabase.from('products').update({ stock: v }).eq('id', p.id).eq('shop_id', getCurrentShopId())
    setList(list.map((x: any) => x.id === p.id ? { ...x, stock: v } : x))
  }

  async function del(id: string, itemName: string) {
    if (!confirm(`Delete ${itemName}?`)) return
    await supabase.from('products').delete().eq('id', id).eq('shop_id', getCurrentShopId())
    load()
  }

  function startEdit(p: any) {
    setEditingId(p.id); setEditName(p.name); setEditPrice(String(p.price)); setEditStock(String(p.stock))
  }

  async function saveEdit(id: string) {
    if (!editName.trim() || !editPrice) return alert('Enter Name and Price')
    const { error } = await supabase.from('products').update({ name: editName.trim(), price: Number(editPrice), stock: Number(editStock) }).eq('id', id).eq('shop_id', getCurrentShopId())
    if (error) return alert(error.message)
    setEditingId(null); load()
  }

  function shareLowStock() {
    const lows = list.filter((p: any) => Number(p.stock) <= 5)
    if (lows.length === 0) return alert('No Low Stock items!')
    const text = lows.map((p: any) => `${Number(p.stock) <= 0 ? '❌ OUT' : '⚠️ LOW'} - ${p.name} (${p.stock} left)`).join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(`📦 *${shopName.toUpperCase()} - LOW STOCK*\n----------------------\n${text}\n----------------------\nPlease arrange stock. 🙏`)}`, '_blank')
  }

  const totalValue = list.reduce((a: number, b: any) => a + Number(b.price) * Number(b.stock), 0)
  const lowList = list.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  const outList = list.filter((p: any) => Number(p.stock) <= 0)
  const okList = list.filter((p: any) => Number(p.stock) > 5)

  let filtered = list.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()))
  if (filter === 'low') filtered = filtered.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  if (filter === 'out') filtered = filtered.filter((p: any) => Number(p.stock) <= 0)
  if (filter === 'ok') filtered = filtered.filter((p: any) => Number(p.stock) > 5)
  filtered = [...filtered].sort((a: any, b: any) => Number(a.stock) - Number(b.stock))

  function getStatus(p: any) {
    if (Number(p.stock) <= 0) return { label: '❌ OUT OF STOCK', bg: '#dc2626', cardBg: '#fef2f2', border: '#dc2626', text: '#dc2626' }
    if (Number(p.stock) <= 5) return { label: `⚠️ LOW - Only ${p.stock} Left`, bg: '#f59e0b', cardBg: '#fffbeb', border: '#f59e0b', text: '#d97706' }
    if (Number(p.stock) <= 10) return { label: `🟡 Medium - ${p.stock} Left`, bg: '#eab308', cardBg: '#fefce8', border: '#eab308', text: '#a16207' }
    return { label: `✅ In Stock - ${p.stock}`, bg: '#16a34a', cardBg: '#ffffff', border: '#16a34a', text: '#16a34a' }
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.45} }
        @keyframes pulseRed { 0%{box-shadow:0 0 0 0 rgba(220,38,38,0.4)} 100%{box-shadow:0 0 0 8px rgba(220,38,38,0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .card-low { animation: pulseRed 1.5s ease-out infinite; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition:all 0.15s; }
        .small-btn:active { transform: scale(0.92); }
        .filter-btn { cursor:pointer; }
        .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .qty-btn { width:36px; height:36px; font-size:18px; display:flex; align-items:center; justify-content:center; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:10px; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .list-grid { grid-template-columns: repeat(2,1fr); } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1.8fr; align-items:start; } .form-box { position: sticky; top: 20px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📦 Stock Manager - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Edit, +/-, Delete - All Direct From List</p>

      <div className="top-stats">
        <div className="anim" style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Items</small><h2 style={{ margin: '4px 0 0' }}>{list.length}</h2></div>
        <div className="anim" style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Stock Value</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalValue}</h2></div>
        <div className="anim" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 14, borderRadius: 12 }}><small style={{ color: '#dc2626' }}>🔴 Low + Out</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>{lowList.length + outList.length}</h2></div>
        <div className="anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 14, borderRadius: 12 }}><small style={{ color: '#16a34a' }}>✅ OK Stock</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>{okList.length}</h2></div>
      </div>

      {(lowList.length + outList.length) > 0 && (
        <div className="anim" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 14, borderRadius: 14, marginTop: 12 }}>
          <b className="blink" style={{ color: '#dc2626' }}>🔴 LOW STOCK ALERT - {lowList.length + outList.length} Items Need Restocking!</b>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{[...outList, ...lowList].map((p: any) => `${p.name} (${p.stock})`).join(', ')}</div>
          <button onClick={shareLowStock} style={{ background: '#25D366', color: '#fff', padding: '9px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>💬 Share Low List on WhatsApp</button>
        </div>
      )}

      <div className="layout">
        <div className="form-box anim" style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'grid', gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: 0 }}>➕ New Item</h3>
          <input className="input" placeholder="Item Name - Ex: Aata 5kg" value={name} onChange={e => setName(e.target.value)} />
          <input className="input" placeholder="Price ₹" type="number" value={price} onChange={e => setPrice(e.target.value)} />
          <input className="input" placeholder="Stock Qty" type="number" value={stock} onChange={e => setStock(e.target.value)} />
          <button onClick={add} style={{ background: '#0f172a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>+ Add to Stock</button>
          <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>🟢 Green = OK (6+) • 🟡 Yellow = Medium (6-10) • 🟠 Orange = Low (1-5) • 🔴 Red = Out (0)</p>
        </div>

        <div>
          <input className="input" placeholder="🔍 Search Item..." value={search} onChange={e => setSearch(e.target.value)} style={{ background: '#fff' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All ({list.length})</button>
            <button onClick={() => setFilter('low')} className={`filter-btn ${filter === 'low' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🟠 Low ({lowList.length})</button>
            <button onClick={() => setFilter('out')} className={`filter-btn ${filter === 'out' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#dc2626', color: '#fff', fontWeight: 'bold' }}>🔴 Out ({outList.length})</button>
            <button onClick={() => setFilter('ok')} className={`filter-btn ${filter === 'ok' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #bbf7d0', background: '#f0fdf4', fontWeight: 'bold', color: '#16a34a' }}>✅ OK ({okList.length})</button>
          </div>

          <h3 style={{ margin: '14px 0 10px' }}>Stock List ({filtered.length}) - Tap + / - to Update</h3>
          <div className="list-grid">
            {filtered.map((p: any) => {
              const s = getStatus(p)
              const isEditing = editingId === p.id
              return (
                <div key={p.id} className={`anim ${Number(p.stock) <= 0 ? 'card-low' : ''}`} style={{ background: s.cardBg, padding: 14, borderRadius: 12, border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
                  {isEditing ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <input className="input" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Name" />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <input className="input" type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)} placeholder="Price" />
                        <input className="input" type="number" value={editStock} onChange={e => setEditStock(e.target.value)} placeholder="Stock" />
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => saveEdit(p.id)} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 10 }}>✅ Save</button>
                        <button onClick={() => setEditingId(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 10 }}>❌ Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <div><b style={{ fontSize: 16 }}>📦 {p.name}</b><div style={{ fontSize: 13, color: '#dc2626', fontWeight: 'bold' }}>₹{p.price} • Value ₹{Number(p.price) * Number(p.stock)}</div></div>
                        <span style={{ fontSize: 11, background: s.bg, color: '#fff', padding: '4px 8px', borderRadius: 10, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{s.label}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, background: '#fff', padding: 8, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                        <button onClick={() => changeStock(p, -1)} className="small-btn qty-btn" style={{ background: '#fee2e2', color: '#dc2626' }}>−</button>
                        <button onClick={() => changeStock(p, -5)} className="small-btn" style={{ background: '#fff7ed', color: '#ea580c', padding: '8px 10px', fontSize: 12 }}>-5</button>
                        <div style={{ flex: 1, textAlign: 'center' }}>
                          <div style={{ fontSize: 10, color: '#64748b' }}>STOCK</div>
                          <input type="number" value={p.stock} onChange={e => setStockDirect(p, e.target.value)} style={{ width: 60, textAlign: 'center', fontSize: 20, fontWeight: 'bold', border: '1px solid #ddd', borderRadius: 8, padding: '2px 4px', color: s.text }} />
                        </div>
                        <button onClick={() => changeStock(p, 5)} className="small-btn" style={{ background: '#dcfce7', color: '#16a34a', padding: '8px 10px', fontSize: 12 }}>+5</button>
                        <button onClick={() => changeStock(p, 1)} className="small-btn qty-btn" style={{ background: '#dcfce7', color: '#16a34a' }}>+</button>
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <button onClick={() => startEdit(p)} className="small-btn" style={{ flex: 1, background: '#0f172a', color: '#fff', padding: '9px 6px', fontSize: 12 }}>✏️ Edit Name / Price / Stock</button>
                        <button onClick={() => del(p.id, p.name)} className="small-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '9px 12px', fontSize: 12 }}>🗑️ Remove</button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
            {filtered.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>No item found.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
