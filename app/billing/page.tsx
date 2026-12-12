'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Billing() {
  const [products, setProducts] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [cart, setCart] = useState<any[]>([])
  const [customer, setCustomer] = useState('')
  const [payType, setPayType] = useState('cash')
  const [search, setSearch] = useState('')

  async function load() {
    const { data: p } = await supabase.from('products').select('*').order('name')
    const { data: c } = await supabase.from('customers').select('*').order('name')
    setProducts(p || []); setCustomers(c || [])
  }
  useEffect(() => { load() }, [])

  function addToCart(p: any) {
    const found = cart.find((x: any) => x.id === p.id)
    if (found) {
      setCart(cart.map((x: any) => x.id === p.id ? { ...x, qty: x.qty + 1 } : x))
    } else {
      setCart([...cart, { ...p, qty: 1 }])
    }
  }

  function changeQty(id: string, delta: number) {
    setCart(cart.map((x: any) => x.id === id ? { ...x, qty: Math.max(0, x.qty + delta) } : x).filter((x: any) => x.qty > 0))
  }

  const total = cart.reduce((a: number, b: any) => a + b.price * b.qty, 0)
  const filtered = products.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()))

  async function checkout() {
    if (cart.length === 0) return alert('Bill is empty! Add items first')
    if (payType === 'udhaar' && !customer) return alert('Select Customer for Credit')

    for (let item of cart) {
      const { data: cur } = await supabase.from('products').select('stock').eq('id', item.id).single()
      await supabase.from('products').update({ stock: (cur?.stock || 0) - item.qty }).eq('id', item.id)
    }
    if (payType === 'udhaar') {
      await supabase.from('ledger').insert([{ customer_id: customer, type: 'udhaar', amount: total, note: `Bill - ${cart.map((x: any) => x.name + ' x' + x.qty).join(', ')}` }])
    } else {
      await supabase.from('ledger').insert([{ customer_id: customer || null, type: 'jama', amount: total, note: `Cash Bill - ${cart.map((x: any) => x.name + ' x' + x.qty).join(', ')}` }])
    }
    alert(`✅ Bill Done! Total ₹${total} - ${payType === 'cash' ? 'Cash Received' : 'Credit'}`)
    setCart([]); setCustomer(''); load()
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .item-btn { transition: all 0.2s ease; cursor:pointer; }
        .item-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.15); }
        .item-btn:active { transform: scale(0.97); }
        .pay-btn { transition: all 0.2s ease; cursor:pointer; }
        .pay-btn.active { background:#0f172a !important; color:#fff !important; transform: scale(1.03); }

        /* Responsive Layout */
        .billing-grid { display:grid; grid-template-columns: 1fr; gap:14px; margin-top:12px; }
        .items-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
        .cart-box { position: static; }

        /* Tablet */
        @media (min-width: 768px) {
          .page-wrap { padding: 24px; }
          .items-grid { grid-template-columns: repeat(3, 1fr); gap: 12px; }
        }

        /* Desktop - POS Style: Left Items, Right Bill */
        @media (min-width: 1024px) {
          .page-wrap { padding: 32px; }
          .billing-grid { grid-template-columns: 1.6fr 1fr; align-items: start; }
          .items-grid { grid-template-columns: repeat(3, 1fr); }
          .cart-box { position: sticky; top: 20px; }
        }
        @media (max-width: 360px) {
          .page-wrap { padding: 10px; }
          .items-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>🧾 POS Billing</h1>
      <p style={{ margin: '0 0 12px', color: '#64748b', fontSize: 13 }}>Tap Item, Make Bill, Stock Will Auto Decrease</p>

      <div className="billing-grid">
        {/* LEFT - Items */}
        <div>
          <input placeholder="🔍 Search Item - e.g. Aata..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', background: '#fff' }} />
          <div className="items-grid" style={{ marginTop: 12 }}>
            {filtered.map((p: any) => (
              <button key={p.id} onClick={() => addToCart(p)} className="item-btn anim" style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 14, textAlign: 'left' }}>
                <b style={{ display: 'block', fontSize: 14 }}>{p.name}</b>
                <span style={{ color: '#dc2626', fontWeight: 'bold' }}>₹{p.price}</span>
                <span style={{ float: 'right', fontSize: 12, color: p.stock <= 2 ? 'red' : '#64748b' }}>Stock: {p.stock}</span>
              </button>
            ))}
            {filtered.length === 0 && <p style={{ gridColumn: 'span 3', textAlign: 'center', color: '#94a3b8' }}>No item found. Add Stock first.</p>}
          </div>
        </div>

        {/* RIGHT - Cart */}
        <div className="cart-box anim" style={{ background: '#fff', borderRadius: 14, padding: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: '0 0 10px' }}>🛒 Bill ({cart.length} items)</h3>
          {cart.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Bill is empty</p>}
          {cart.map((x: any) => (
            <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ flex: 1 }}><b>{x.name}</b><br /><small>₹{x.price} x {x.qty} = ₹{x.price * x.qty}</small></span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button onClick={() => changeQty(x.id, -1)} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #ddd', background: '#f8fafc', cursor: 'pointer' }}>-</button>
                <b>{x.qty}</b>
                <button onClick={() => changeQty(x.id, 1)} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid #ddd', background: '#f8fafc', cursor: 'pointer' }}>+</button>
              </div>
            </div>
          ))}

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 18, fontWeight: 'bold' }}>
            <span>Total</span><span>₹{total}</span>
          </div>

          <select value={customer} onChange={e => setCustomer(e.target.value)} style={{ width: '100%', padding: 11, borderRadius: 10, border: '1px solid #ddd', marginTop: 12 }}>
            <option value="">Select Customer (Optional for Cash)</option>
            {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name} - {c.phone}</option>)}
          </select>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
            <button onClick={() => setPayType('cash')} className={`pay-btn ${payType === 'cash' ? 'active' : ''}`} style={{ padding: 12, borderRadius: 10, border: '1px solid #ddd', background: '#f0fdf4', fontWeight: 'bold' }}>💵 Cash</button>
            <button onClick={() => setPayType('udhaar')} className={`pay-btn ${payType === 'udhaar' ? 'active' : ''}`} style={{ padding: 12, borderRadius: 10, border: '1px solid #ddd', background: '#fef2f2', fontWeight: 'bold' }}>📒 Credit</button>
          </div>

          <button onClick={checkout} style={{ width: '100%', background: '#dc2626', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', fontSize: 16, marginTop: 10, cursor: 'pointer' }}>
            ✅ Confirm Bill - ₹{total}
          </button>
        </div>
      </div>
    </div>
  )
}
