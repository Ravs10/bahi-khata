'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Billing() {
  const [products, setProducts] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [cart, setCart] = useState<any[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null)
  const [search, setSearch] = useState('')
  const [payMode, setPayMode] = useState<'cash' | 'udhaar'>('cash')
  const [lastBill, setLastBill] = useState<any>(null)

  async function load() {
    const { data: p } = await supabase.from('products').select('*').order('name')
    const { data: c } = await supabase.from('customers').select('*').order('name')
    setProducts(p || []); setCustomers(c || [])
  }
  useEffect(() => { load() }, [])

  const total = cart.reduce((a: number, b: any) => a + Number(b.price) * Number(b.qty), 0)

  function addToCart(p: any) {
    const found = cart.find((x: any) => x.id === p.id)
    if (found) setCart(cart.map((x: any) => x.id === p.id ? { ...x, qty: x.qty + 1 } : x))
    else setCart([...cart, { ...p, qty: 1 }])
  }

  function changeQty(id: string, delta: number) {
    setCart(cart.map((x: any) => x.id === id ? { ...x, qty: Math.max(0, x.qty + delta) } : x).filter((x: any) => x.qty > 0))
  }

  async function checkout() {
    if (cart.length === 0) return alert('Cart is empty')
    if (payMode === 'udhaar' && !selectedCustomer) return alert('Select Customer for Credit')

    const itemsText = cart.map((x: any) => `${x.name} x${x.qty}`).join(', ')
    const note = `Bill - ${itemsText}`

    // 1. Save in Ledger
    const { error } = await supabase.from('ledger').insert([{
      customer_id: selectedCustomer ? selectedCustomer.id : null,
      type: payMode === 'cash' ? 'jama' : 'udhaar',
      amount: total,
      note
    }])

    // 2. Reduce Stock
    for (const item of cart) {
      const prod = products.find((p: any) => p.id === item.id)
      if (prod) {
        await supabase.from('products').update({ stock: Math.max(0, Number(prod.stock) - Number(item.qty)) }).eq('id', item.id)
      }
    }

    if (error) return alert(error.message)

    const bill = {
      id: 'B' + Date.now().toString().slice(-6),
      date: new Date(),
      customer: selectedCustomer?.name || 'Walk-in Customer',
      phone: selectedCustomer?.phone || '',
      items: [...cart],
      total,
      mode: payMode
    }
    setLastBill(bill)
    setCart([]); load()
    alert(`✅ Bill Saved - ₹${total}`)
  }

  // WhatsApp Message
  function sendWhatsApp() {
    if (!lastBill) return
    if (!lastBill.phone) return alert('Customer phone not found. Select a customer with phone number.')
    const itemsLine = lastBill.items.map((x: any) => `• ${x.name} x${x.qty} = ₹${Number(x.price) * Number(x.qty)}`).join('\n')
    const msg = `🧾 *RAV KIRANA STORE*\n----------------------\nBill No: ${lastBill.id}\nDate: ${lastBill.date.toLocaleDateString('en-IN')}\nCustomer: ${lastBill.customer}\n----------------------\n${itemsLine}\n----------------------\n*Total: ₹${lastBill.total}*\nPayment: ${lastBill.mode === 'cash' ? 'Cash Received ✅' : 'Credit (Udhaar) 🔴'}\n\nThank You! Visit Again 🙏`
    const phone = lastBill.phone.replace(/\D/g, '')
    const finalPhone = phone.length === 10 ? '91' + phone : phone
    window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  function printBill() {
    window.print()
  }

  const filteredProducts = products.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .prod { transition: all 0.2s ease; cursor:pointer; }
        .prod:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.12); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .prod-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .prod-grid { grid-template-columns: repeat(3,1fr); } }
        @media (min-width: 1024px) {
          .page-wrap { padding: 32px; }
          .layout { grid-template-columns: 1.6fr 1fr; align-items:start; }
          .cart-box { position: sticky; top: 20px; }
          .prod-grid { grid-template-columns: repeat(3,1fr); }
        }
        @media (max-width: 360px) { .page-wrap { padding: 10px; } }
        @media print {
          body * { visibility: hidden; }
          .print-bill, .print-bill * { visibility: visible; }
          .print-bill { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; color: #000; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="no-print">
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>🧾 Billing - POS</h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Tap Item to Add to Bill</p>
      </div>

      <div className="layout no-print">
        {/* LEFT - Products */}
        <div>
          <input className="input" placeholder="🔍 Search Item..." value={search} onChange={e => setSearch(e.target.value)} />
          <select value={selectedCustomer?.id || ''} onChange={e => setSelectedCustomer(customers.find((c: any) => c.id === e.target.value) || null)} className="input" style={{ marginTop: 10 }}>
            <option value="">Walk-in Customer (No Name)</option>
            {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name} - {c.phone || 'No Phone'}</option>)}
          </select>
          <div className="prod-grid">
            {filteredProducts.map((p: any) => (
              <div key={p.id} onClick={() => addToCart(p)} className="prod anim" style={{ background: '#fff', padding: 12, borderRadius: 12, borderLeft: Number(p.stock) <= 0 ? '4px solid #dc2626' : '4px solid #16a34a' }}>
                <b style={{ fontSize: 14, display: 'block' }}>{p.name}</b>
                <span style={{ color: '#dc2626', fontWeight: 'bold' }}>₹{p.price}</span>
                <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Stock: {p.stock}</span>
                <div style={{ fontSize: 12, marginTop: 4, color: '#0f172a', fontWeight: 'bold' }}>+ ADD</div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT - Cart */}
        <div className="cart-box anim" style={{ background: '#fff', padding: 16, borderRadius: 14, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: '0 0 6px' }}>🛒 Cart - {selectedCustomer?.name || 'Walk-in'}</h3>
          {cart.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Cart is empty. Tap any item.</p>}
          {cart.map((x: any) => (
            <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
              <span><b>{x.name}</b><br /><small>₹{x.price} x {x.qty}</small></span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button onClick={() => changeQty(x.id, -1)} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>-</button>
                <b>{x.qty}</b>
                <button onClick={() => changeQty(x.id, 1)} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>+</button>
                <b style={{ minWidth: 60, textAlign: 'right' }}>₹{Number(x.price) * Number(x.qty)}</b>
              </span>
            </div>
          ))}
          <h2 style={{ margin: '12px 0' }}>Total: ₹{total}</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setPayMode('cash')} style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'cash' ? '#16a34a' : '#fff', color: payMode === 'cash' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>💵 Cash</button>
            <button onClick={() => setPayMode('udhaar')} style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'udhaar' ? '#dc2626' : '#fff', color: payMode === 'udhaar' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>🔴 Credit</button>
          </div>
          <button onClick={checkout} style={{ width: '100%', marginTop: 10, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Complete Bill - ₹{total}</button>
        </div>
      </div>

      {/* LAST BILL - Print + WhatsApp */}
      {lastBill && (
        <div className="anim" style={{ marginTop: 14, display: 'grid', gap: 12 }}>
          <div className="print-bill" style={{ background: '#fff', padding: 20, borderRadius: 14, maxWidth: 400, margin: '0 auto', width: '100%' }}>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ margin: 0 }}>RAV KIRANA STORE</h2>
              <p style={{ margin: '4px 0', fontSize: 12, color: '#64748b' }}>Dalmau, Uttar Pradesh<br />Bill No: {lastBill.id} | {lastBill.date.toLocaleString('en-IN')}</p>
              <p style={{ margin: '4px 0', fontSize: 13 }}><b>Customer:</b> {lastBill.customer} {lastBill.phone ? `(${lastBill.phone})` : ''}</p>
              <hr />
            </div>
            {lastBill.items.map((x: any) => (
              <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '4px 0' }}>
                <span>{x.name} x {x.qty} @ ₹{x.price}</span>
                <b>₹{Number(x.price) * Number(x.qty)}</b>
              </div>
            ))}
            <hr />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18 }}><b>Total</b><b>₹{lastBill.total}</b></div>
            <p style={{ textAlign: 'center', fontSize: 12, margin: '10px 0 0' }}>Payment: {lastBill.mode === 'cash' ? 'Cash ✅' : 'Credit (Udhaar) 🔴'}<br />Thank You! Visit Again 🙏</p>
          </div>

          <div className="no-print" style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={printBill} style={{ background: '#0f172a', color: '#fff', padding: '12px 20px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>🖨️ Print Bill</button>
            <button onClick={sendWhatsApp} style={{ background: '#25D366', color: '#fff', padding: '12px 20px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Send on WhatsApp</button>
          </div>
          <p className="no-print" style={{ textAlign: 'center', fontSize: 12, color: '#94a3b8', margin: 0 }}>WhatsApp needs Customer Phone Number. Select Customer before billing.</p>
        </div>
      )}
    </div>
  )
}
