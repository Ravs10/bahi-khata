'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Billing() {
  const [products, setProducts] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [cart, setCart] = useState<any[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null)
  const [search, setSearch] = useState('')
  const [payMode, setPayMode] = useState<'cash' | 'udhaar'>('cash')
  const [lastBill, setLastBill] = useState<any>(null)
  const [discount, setDiscount] = useState('')

  async function load() {
    const { data: p } = await supabase.from('products').select('*').order('name')
    const { data: c } = await supabase.from('customers').select('*').order('name')
    const { data: l } = await supabase.from('ledger').select('*')
    setProducts(p || []); setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  function custBalance(cid: string) {
    const rows = ledger.filter((x: any) => x.customer_id === cid)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama').reduce((a: number, b: any) => a + Number(b.amount), 0)
    return udhaar - jama
  }

  const subtotal = cart.reduce((a: number, b: any) => a + Number(b.price) * Number(b.qty), 0)
  const disc = Number(discount) || 0
  const total = Math.max(0, subtotal - disc)
  const oldBaki = selectedCustomer ? custBalance(selectedCustomer.id) : 0
  const newBaki = payMode === 'udhaar' ? oldBaki + total : oldBaki

  function addToCart(p: any) {
    if (Number(p.stock) <= 0) return alert(`${p.name} is Out of Stock!`)
    const found = cart.find((x: any) => x.id === p.id)
    if (found) {
      if (found.qty >= Number(p.stock)) return alert(`Only ${p.stock} left in stock!`)
      setCart(cart.map((x: any) => x.id === p.id ? { ...x, qty: x.qty + 1 } : x))
    } else setCart([...cart, { ...p, qty: 1 }])
  }

  function changeQty(id: string, delta: number) {
    const item = cart.find((x: any) => x.id === id)
    const prod = products.find((p: any) => p.id === id)
    if (delta > 0 && item.qty >= Number(prod?.stock)) return alert(`Only ${prod?.stock} left!`)
    setCart(cart.map((x: any) => x.id === id ? { ...x, qty: Math.max(0, x.qty + delta) } : x).filter((x: any) => x.qty > 0))
  }

  function setQtyDirect(id: string, val: string) {
    const v = Number(val)
    if (isNaN(v) || v < 0) return
    const prod = products.find((p: any) => p.id === id)
    if (v > Number(prod?.stock)) return alert(`Only ${prod?.stock} left!`)
    if (v === 0) setCart(cart.filter((x: any) => x.id !== id))
    else setCart(cart.map((x: any) => x.id === id ? { ...x, qty: v } : x))
  }

  async function checkout() {
    if (cart.length === 0) return alert('Cart is empty - First tap an item above!')
    if (payMode === 'udhaar' && !selectedCustomer) return alert('Select Customer for Credit')
    const itemsText = cart.map((x: any) => `${x.name} x${x.qty}`).join(', ')
    const note = `Bill - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
    const { error } = await supabase.from('ledger').insert([{
      customer_id: selectedCustomer ? selectedCustomer.id : null,
      type: payMode === 'cash' ? 'jama' : 'udhaar',
      amount: total,
      note
    }])
    for (const item of cart) {
      const prod = products.find((p: any) => p.id === item.id)
      if (prod) await supabase.from('products').update({ stock: Math.max(0, Number(prod.stock) - Number(item.qty)) }).eq('id', item.id)
    }
    if (error) return alert(error.message)
    const bill = { id: 'B' + Date.now().toString().slice(-6), date: new Date(), customer: selectedCustomer?.name || 'Walk-in Customer', phone: selectedCustomer?.phone || '', items: [...cart], total, subtotal, discount: disc, mode: payMode, oldBaki, newBaki }
    setLastBill(bill); setCart([]); setDiscount(''); load()
    alert(`✅ Bill Saved - ₹${total}`)
    setTimeout(() => { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }) }, 300)
  }

  function sendWhatsApp() {
    if (!lastBill) return
    if (!lastBill.phone) return alert('Customer phone not found. Select a customer with phone number.')
    const itemsLine = lastBill.items.map((x: any) => `• ${x.name} x${x.qty} = ₹${Number(x.price) * Number(x.qty)}`).join('\n')
    const msg = `🧾 *RAV KIRANA STORE*\n----------------------\nBill No: ${lastBill.id}\nDate: ${lastBill.date.toLocaleDateString('en-IN')}\nCustomer: ${lastBill.customer}\n----------------------\n${itemsLine}\n----------------------\nSubtotal: ₹${lastBill.subtotal}\n${lastBill.discount > 0 ? `Discount: -₹${lastBill.discount}\n` : ''}*Total: ₹${lastBill.total}*\nPayment: ${lastBill.mode === 'cash' ? 'Cash Received ✅' : 'Credit (Udhaar) 🔴'}\n${lastBill.mode === 'udhaar' ? `Old Balance: ₹${lastBill.oldBaki}\nNew Balance: ₹${lastBill.newBaki}` : ''}\n\nThank You! Visit Again 🙏`
    const phone = lastBill.phone.replace(/\D/g, '')
    const finalPhone = phone.length === 10 ? '91' + phone : phone
    window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  function printBill() { window.print() }
  function clearCart() { if (confirm('Clear cart?')) { setCart([]); setDiscount('') } }
  function goToCart() { document.getElementById('cart-box')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  const filteredProducts = products.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()))
  const lowProducts = products.filter((p: any) => Number(p.stock) <= 5)

  return (
    <div className="page-wrap">
      <style>{`
                * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; padding-bottom:90px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.5} }
        @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        .anim { animation: fadeUp 0.4s ease; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .floating-bar { animation: slideUp 0.3s ease; }
        .prod { transition: all 0.2s ease; cursor:pointer; }
        .prod:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.12); }
        .prod:active { transform: scale(0.97); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition:all 0.15s; }
        .small-btn:active { transform: scale(0.92); }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .prod-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; padding-bottom:90px; } .prod-grid { grid-template-columns: repeat(3,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; padding-bottom:32px; } .layout { grid-template-columns: 1.6fr 1fr; align-items:start; } .cart-box { position: sticky; top: 20px; } .floating-bar { display:none !important; } }
        @media print { body * { visibility: hidden; } .print-bill, .print-bill * { visibility: visible; } .print-bill { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; color: #000; } .no-print { display: none !important; } }
      `}</style>

      <div className="no-print">
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>🧾 Billing - POS Advance</h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Tap Item to Add • Cart me hi Qty Badlo • Customer ka Baki Dekho</p>
      </div>

      <div className="no-print anim" style={{ background: '#fff', padding: 14, borderRadius: 14, marginTop: 12, display: 'grid', gap: 10 }}>
        <select value={selectedCustomer?.id || ''} onChange={e => setSelectedCustomer(customers.find((c: any) => c.id === e.target.value) || null)} className="input">
          <option value="">Walk-in Customer (No Name)</option>
          {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name} - {c.phone || 'No Phone'} - Baki ₹{custBalance(c.id)}</option>)}
        </select>
        {selectedCustomer && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
            <span style={{ background: oldBaki > 0 ? '#fef2f2' : '#f0fdf4', color: oldBaki > 0 ? '#dc2626' : '#16a34a', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>{oldBaki > 0 ? `🔴 Old Balance: ₹${oldBaki} Pending` : '✅ Old Balance: Clear'}</span>
            {payMode === 'udhaar' && <span style={{ background: '#fffbeb', color: '#d97706', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>After This Bill: ₹{newBaki}</span>}
            <a href="/customers" style={{ color: '#0f172a', fontWeight: 'bold' }}>View Full History →</a>
          </div>
        )}
        {lowProducts.length > 0 && <div style={{ fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}><span className="blink">🔴 Low Stock: {lowProducts.length} items</span> - Red wale pe dhyan do</div>}
      </div>

      <div className="layout no-print">
        <div>
          <input className="input" placeholder="🔍 Search Item..." value={search} onChange={e => setSearch(e.target.value)} />
          <div className="prod-grid">
            {filteredProducts.map((p: any) => {
              const isOut = Number(p.stock) <= 0
              const isLow = Number(p.stock) > 0 && Number(p.stock) <= 5
              const inCart = cart.find((x: any) => x.id === p.id)?.qty || 0
              return (
                <div key={p.id} onClick={() => addToCart(p)} className="prod anim" style={{ background: isOut ? '#fef2f2' : isLow ? '#fffbeb' : '#fff', padding: 12, borderRadius: 12, border: `2px solid ${isOut || isLow ? '#dc2626' : '#e2e8f0'}`, borderLeft: `5px solid ${isOut ? '#dc2626' : isLow ? '#f59e0b' : '#16a34a'}`, opacity: isOut ? 0.6 : 1, position: 'relative' }}>
                  {inCart > 0 && <span style={{ position: 'absolute', top: -6, right: -6, background: '#16a34a', color: '#fff', fontSize: 11, fontWeight: 'bold', padding: '3px 8px', borderRadius: 20 }}>In Cart: {inCart}</span>}
                  <b style={{ fontSize: 14, display: 'block' }}>{p.name}</b>
                  <span style={{ color: '#dc2626', fontWeight: 'bold' }}>₹{p.price}</span>
                  <span style={{ fontSize: 11, display: 'block', color: isOut ? '#dc2626' : isLow ? '#d97706' : '#64748b', fontWeight: 'bold' }}>{isOut ? '❌ OUT OF STOCK' : isLow ? `⚠️ LOW - Only ${p.stock} Left` : `Stock: ${p.stock}`}</span>
                  <div style={{ fontSize: 12, marginTop: 4, fontWeight: 'bold', color: isOut ? '#dc2626' : '#0f172a' }}>{isOut ? 'OUT' : '+ ADD'}</div>
                </div>
              )
            })}
          </div>
          {filteredProducts.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center', marginTop: 20 }}>No item found. Add from Stock Page.</p>}
        </div>

        {/* CART - id added */}
        <div id="cart-box" className="cart-box anim" style={{ background: '#fff', padding: 16, borderRadius: 14, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: '0' }}>🛒 Cart - {selectedCustomer?.name || 'Walk-in'}</h3>
            {cart.length > 0 && <button onClick={clearCart} className="small-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', fontSize: 12 }}>🗑️ Clear</button>}
          </div>
          {cart.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Cart is empty. Tap any item above ↑</p>}
          {cart.map((x: any) => (
            <div key={x.id} style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>{x.name}</b><b>₹{Number(x.price) * Number(x.qty)}</b></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <button onClick={() => changeQty(x.id, -1)} className="small-btn" style={{ width: 32, height: 32, background: '#fee2e2', color: '#dc2626', fontSize: 16 }}>−</button>
                <input type="number" value={x.qty} onChange={e => setQtyDirect(x.id, e.target.value)} style={{ width: 50, textAlign: 'center', fontWeight: 'bold', padding: '6px 4px', borderRadius: 8, border: '1px solid #ddd' }} />
                <button onClick={() => changeQty(x.id, 1)} className="small-btn" style={{ width: 32, height: 32, background: '#dcfce7', color: '#16a34a', fontSize: 16 }}>+</button>
                <span style={{ fontSize: 12, color: '#64748b' }}>₹{x.price} each</span>
                <button onClick={() => setCart(cart.filter((y: any) => y.id !== x.id))} className="small-btn" style={{ marginLeft: 'auto', background: '#fee2e2', color: '#dc2626', padding: '6px 10px' }}>✕</button>
              </div>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 10 }}><span>Subtotal</span><b>₹{subtotal}</b></div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
            <span style={{ fontSize: 13 }}>Discount ₹</span>
            <input type="number" placeholder="0" value={discount} onChange={e => setDiscount(e.target.value)} style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd' }} />
            <button onClick={() => setDiscount('')} className="small-btn" style={{ background: '#f1f5f9', padding: '8px 10px' }}>Clear</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 6 }}><span>Discount</span><b style={{ color: '#16a34a' }}>-₹{disc}</b></div>
          <h2 style={{ margin: '10px 0' }}>Total: ₹{total}</h2>
          {selectedCustomer && <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 10px' }}>Old Baki ₹{oldBaki} {payMode === 'udhaar' ? `→ New Baki ₹${newBaki}` : '(Cash - Baki same rahega)'}</p>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setPayMode('cash')} style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'cash' ? '#16a34a' : '#fff', color: payMode === 'cash' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>💵 Cash</button>
            <button onClick={() => setPayMode('udhaar')} style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'udhaar' ? '#dc2626' : '#fff', color: payMode === 'udhaar' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>🔴 Credit</button>
          </div>
          <button onClick={checkout} style={{ width: '100%', marginTop: 10, background: cart.length === 0 ? '#94a3b8' : '#0f172a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{cart.length === 0 ? '🛒 Cart Empty - Tap Item Above ↑' : `✅ Complete Bill - ₹${total} (${cart.length} items)`}</button>
        </div>
      </div>

      {lastBill && (
        <div className="anim" style={{ marginTop: 14, display: 'grid', gap: 12 }}>
          <div className="print-bill" style={{ background: '#fff', padding: 20, borderRadius: 14, maxWidth: 400, margin: '0 auto', width: '100%' }}>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ margin: 0 }}>RAV KIRANA STORE</h2>
              <p style={{ margin: '4px 0', fontSize: 12, color: '#64748b' }}>Bill No: {lastBill.id} | {lastBill.date.toLocaleString('en-IN')}</p>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>Subtotal</span><span>₹{lastBill.subtotal}</span></div>
            {lastBill.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>Discount</span><span>-₹{lastBill.discount}</span></div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18 }}><b>Total</b><b>₹{lastBill.total}</b></div>
            <p style={{ textAlign: 'center', fontSize: 12, margin: '10px 0 0' }}>Payment: {lastBill.mode === 'cash' ? 'Cash ✅' : 'Credit (Udhaar) 🔴'}<br />{lastBill.mode === 'udhaar' ? `Old Balance ₹${lastBill.oldBaki} → New Balance ₹${lastBill.newBaki}` : ''}<br />Thank You! Visit Again 🙏</p>
          </div>
          <div className="no-print" style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={printBill} style={{ background: '#0f172a', color: '#fff', padding: '12px 20px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>🖨️ Print Bill</button>
            <button onClick={sendWhatsApp} style={{ background: '#25D366', color: '#fff', padding: '12px 20px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Send on WhatsApp</button>
          </div>
        </div>
      )}

      {/* FLOATING CART BAR - Mobile pe hamesha neeche dikhega */}
      <div className="no-print floating-bar" style={{ position: 'fixed', bottom: 12, left: 12, right: 12, zIndex: 99, background: cart.length === 0 ? '#fef3c7' : '#0f172a', color: cart.length === 0 ? '#92400e' : '#fff', padding: '12px 14px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.4)', border: cart.length === 0 ? '1px solid #fde68a' : 'none' }}>
        {cart.length === 0 ? (
          <>
            <b style={{ fontSize: 13 }}>👆 Upar se Item dabao - Cart me aa jayega</b>
            <span style={{ fontSize: 20 }}>🛒</span>
          </>
        ) : (
          <>
            <div><b style={{ fontSize: 15 }}>🛒 {cart.length} Items - ₹{total}</b><div style={{ fontSize: 11, opacity: 0.8 }}>{cart.map((x: any) => `${x.name} x${x.qty}`).join(', ').slice(0, 45)}{cart.map((x: any) => `${x.name} x${x.qty}`).join(', ').length > 45 ? '...' : ''}</div></div>
            <button onClick={goToCart} style={{ background: '#16a34a', color: '#fff', padding: '10px 14px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap', marginLeft: 8 }}>View Cart ↓</button>
          </>
        )}
      </div>
    </div>
  )
}
