'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, getEffectiveOwnerId, isImpersonating, stopImpersonate, checkFeature } from '../../lib/shop'
import { logActivity } from '../../lib/activity'

export default function huBilling() {
  const [products, setProducts] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [cart, setCart] = useState<any[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null)
  const [search, setSearch] = useState('')
  const [payMode, setPayMode] = useState<'cash' | 'udhaar'>('cash')
  const [lastBill, setLastBill] = useState<any>(null)
  const [discount, setDiscount] = useState('')
  const [tab, setTab] = useState<'add' | 'cart' | 'history'>('add')
  const [visibleCount, setVisibleCount] = useState(30)
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [shopPhone, setShopPhone] = useState('')
  const [shopAddress, setShopAddress] = useState('')
  const [shopOwner, setShopOwner] = useState('')
  const [imp, setImp] = useState(false)
  const [impOwner, setImpOwner] = useState('')
  const [effOwnerId, setEffOwnerId] = useState('')
  const [cashPaid, setCashPaid] = useState('')
  const [waPhone, setWaPhone] = useState('')   // ⭐ Walk-in customer ka WhatsApp number
  const [waName, setWaName] = useState('')     // ⭐ Walk-in customer ka naam
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

  async function load() {
    const chk: any = await checkFeature('billing')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Billing Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    if (typeof window !== 'undefined') {
      setImp(isImpersonating())
      setImpOwner(localStorage.getItem('impersonate_owner') || '')
    }
    const effId = await getEffectiveOwnerId()
    setEffOwnerId(effId)
    const { data: shopData } = await supabase.from('shops').select('*').eq('id', shopId).single()
    if (shopData) {
      setShopName(shopData.shop_name || getCurrentShopName())
      setShopPhone(shopData.phone || '')
      setShopAddress(shopData.address || '')
      setShopOwner(shopData.owner_name || '')
    }
    const { data: p } = await supabase.from('products').select('*').eq('shop_id', shopId).order('name')
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId).order('name')
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setProducts(p || []); setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  function isCashBill(r: any) {
    const n = (r.note || '').toLowerCase()
    return r.type === 'jama' && n.includes('bill')
  }
  function isCreditBill(r: any) {
    const n = (r.note || '').toLowerCase()
    return r.type === 'udhaar' && n.includes('bill')
  }
  function custBalance(cid: string) {
    const rows = ledger.filter((x: any) => x.customer_id === cid)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cash = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return { udhaar, jama, cashSales: cash, baki: udhaar - jama }
  }
  function cashSales(cid: string) {
    return ledger.filter((x: any) => x.customer_id === cid && isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  }
  const subtotal = cart.reduce((a: number, b: any) => a + Number(b.price) * Number(b.qty), 0)
  const disc = Number(discount) || 0
  const total = Math.max(0, subtotal - disc)
  const bal = selectedCustomer ? custBalance(selectedCustomer.id) : { udhaar: 0, jama: 0, cashSales: 0, baki: 0 }
  const cashPart = payMode === 'udhaar' ? Math.min(total, Math.max(0, Number(cashPaid) || 0)) : total
  const creditPart = payMode === 'udhaar' ? Math.max(0, total - cashPart) : 0
  const newBaki = payMode === 'udhaar' ? bal.baki + creditPart : bal.baki
  const history = selectedCustomer
    ? ledger.filter((x: any) => x.customer_id === selectedCustomer.id)
    : ledger.filter((x: any) => !x.customer_id)
  const historyTotal = history.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const historyCash = history.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const historyCredit = history.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const walkInCount = ledger.filter((x: any) => !x.customer_id).length

  // ⭐ Walk-in ka naam-number bhara hai ya nahi
  const hasWalkInInfo = !selectedCustomer && (waName.trim() !== '' || waPhone.length === 10)
  // ⭐ Number pehle se kisi customer ka hai toh wo wala
  const existingByPhone = waPhone.length === 10
    ? customers.find((c: any) => String(c.phone || '').replace(/\D/g, '').slice(-10) === waPhone)
    : null

  function addToCart(p: any) {
    if (imp) return alert('👁️ Tu Impersonate me hai - Sirf Dekh sakta hai - Bill nahi kaat sakta!')
    if (Number(p.stock) <= 0) return alert(`${p.name} is Out of Stock!`)
    const found = cart.find((x: any) => x.id === p.id)
    if (found) {
      if (found.qty >= Number(p.stock)) return alert(`Only ${p.stock} left!`)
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
    if (imp) return alert('👁️ Impersonate me Bill nahi kaat sakte - Pehle Wapas Super Admin pe Jao!')
    if (cart.length === 0) return alert('Cart is empty - First add items from Add Products tab!')
    if (waPhone && waPhone.length !== 10) return alert('📱 Number 10 ank ka daalo, ya khaali chhod do')
    if (payMode === 'udhaar' && !selectedCustomer && !hasWalkInInfo) return alert('Udhaar ke liye Customer chuno, ya upar Naam-Number bhar do')
    if (payMode === 'udhaar' && (Number(cashPaid) || 0) > total) return alert(`Cash ₹${cashPaid} Bill ₹${total} se zyada hai! Cash kam daalo ya Cash Mode chuno.`)

    const itemsText = cart.map((x: any) => `${x.name} x${x.qty}`).join(', ')
    const shopId = getCurrentShopId()
    const ownerId = effOwnerId || (await getEffectiveOwnerId())

    // ⭐ STEP 1 - Customer pakka karo, bill kaatne se PEHLE
    let custId: string | null = selectedCustomer ? selectedCustomer.id : null
    let custName = selectedCustomer?.name || 'Walk-in Customer'
    let custPhone = selectedCustomer?.phone || waPhone || ''
    let oldBaki = bal.baki

    if (!selectedCustomer && hasWalkInInfo) {
      if (existingByPhone) {
        // ⭐ Number pehle se hai - wahi purana customer, naya nahi banega
        custId = existingByPhone.id
        custName = existingByPhone.name
        custPhone = existingByPhone.phone || waPhone
        oldBaki = custBalance(existingByPhone.id).baki
      } else {
        // ⭐ Naya customer banao
        const { data: newCust, error: custErr } = await supabase
          .from('customers')
          .insert([{ shop_id: shopId, owner_id: ownerId, name: waName.trim() || `Customer ${waPhone}`, phone: waPhone || null }])
          .select()
          .single()
        if (custErr) return alert('Customer save nahi hua: ' + custErr.message)
        custId = newCust.id
        custName = newCust.name
        custPhone = newCust.phone || waPhone
        oldBaki = 0
      }
    }
    const finalNewBaki = payMode === 'udhaar' ? oldBaki + creditPart : oldBaki

    // ⭐ STEP 2 - Bill kaato, sahi customer ke naam par
    if (payMode === 'udhaar' && cashPart > 0 && creditPart > 0) {
      const cashNote = `Cash Bill (Partial) - ${itemsText} (Total ₹${total}, Cash ₹${cashPart}, Udhaar ₹${creditPart})${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const creditNote = `Credit Bill (Partial) - ${itemsText} (Total ₹${total}, Cash ₹${cashPart}, Udhaar ₹${creditPart})${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const { error: e1 } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: cashPart, note: cashNote }])
      if (e1) return alert(e1.message)
      const { error: e2 } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'udhaar', amount: creditPart, note: creditNote }])
      if (e2) return alert(e2.message)
    } else if (payMode === 'udhaar' && cashPart > 0 && creditPart === 0) {
      const note = `Cash Bill - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const { error } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: total, note }])
      if (error) return alert(error.message)
    } else {
      const note = payMode === 'cash'
        ? `Cash Bill - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
        : `Credit Bill - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const { error } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: payMode === 'cash' ? 'jama' : 'udhaar', amount: total, note }])
      if (error) return alert(error.message)
    }
    for (const item of cart) {
      const prod = products.find((p: any) => p.id === item.id)
      if (prod) await supabase.from('products').update({ stock: Math.max(0, Number(prod.stock) - Number(item.qty)) }).eq('id', item.id).eq('shop_id', shopId)
    }
    await logActivity('Bill Banaya', `${payMode === 'cash' ? 'Cash' : creditPart > 0 && cashPart > 0 ? `Partial - Cash ₹${cashPart} + Credit ₹${creditPart}` : 'Credit'} Bill - ₹${total} - ${custName} - ${itemsText.slice(0, 100)}`)
    const bill = { id: 'B' + Date.now().toString().slice(-6), date: new Date(), customer: custName, phone: custPhone, items: [...cart], total, subtotal, discount: disc, mode: payMode, cashPart, creditPart, oldBaki, newBaki: finalNewBaki, shopName, shopPhone, shopAddress }
    setLastBill(bill); setCart([]); setDiscount(''); setCashPaid(''); setTab('cart'); load()
    alert(payMode === 'udhaar' && cashPart > 0 && creditPart > 0 ? `✅ Bill Saved - Total ₹${total} (Cash ₹${cashPart} + Udhaar ₹${creditPart})` : `✅ Bill Saved - ₹${total}`)
  }

  // ⭐ WhatsApp Bill - Walk-in ko bhi jayega, purana baki bhi jayega
  function sendWhatsApp() {
    if (!lastBill) return
    const rawPhone = lastBill.phone || waPhone
    const phone = String(rawPhone || '').replace(/\D/g, '').slice(-10)
    if (phone.length !== 10) return alert('📱 Customer ka 10 ank ka WhatsApp number daalo, phir bhejo')

    const itemsLine = lastBill.items
      .map((x: any) => `• ${x.name} x${x.qty} @ ₹${x.price} = ₹${Number(x.price) * Number(x.qty)}`)
      .join('\n')
    const sName = lastBill.shopName || shopName
    const sPhone = lastBill.shopPhone || shopPhone
    const sAddr = lastBill.shopAddress || shopAddress

    const payLine = lastBill.mode === 'udhaar' && lastBill.cashPart > 0 && lastBill.creditPart > 0
      ? `💵 Cash Diya: ₹${lastBill.cashPart}\n🔴 Is Bill ka Udhaar: ₹${lastBill.creditPart}`
      : lastBill.mode === 'cash' || lastBill.creditPart === 0
        ? 'Payment: Cash ✅'
        : `Payment: Udhaar 🔴 ₹${lastBill.total}`

    const bakiLine = lastBill.customer !== 'Walk-in Customer'
      ? `\n----------------------\nPurana Baki: ₹${lastBill.oldBaki || 0}\n*Kul Dena Hai: ₹${lastBill.newBaki || 0}*`
      : ''

    const msg =
`🧾 *${sName.toUpperCase()}*
${sAddr ? `${sAddr}\n` : ''}${sPhone ? `📞 ${sPhone}\n` : ''}Bill No: ${lastBill.id}
Date: ${new Date(lastBill.date).toLocaleString('en-IN')}
Customer: ${lastBill.customer}

${itemsLine}

Subtotal: ₹${lastBill.subtotal}${lastBill.discount > 0 ? `\nDiscount: -₹${lastBill.discount}` : ''}
*Total: ₹${lastBill.total}*
${payLine}${bakiLine}

Thank You! 🙏
${sPhone ? `Koi dikkat ho toh call karo: ${sPhone}` : ''}`

    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, '_blank')
  }
  function printBill() { window.print() }
  function selectCustomer(c: any) { setSelectedCustomer(c); setSearch(''); setVisibleCount(30); if (c) { setWaName(''); setWaPhone('') } }
  const allFiltered = products.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()))
  const filteredProducts = search ? allFiltered : allFiltered.slice(0, visibleCount)

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
      </div>
    )
  }

  if (blocked) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'system-ui', boxSizing: 'border-box' }}>
        <div style={{ textAlign: 'center', maxWidth: 420, width: '100%', background: 'rgba(255,255,255,0.08)', padding: 28, borderRadius: 16 }}>
          <div style={{ fontSize: 56 }}>🔒</div>
          <h1 style={{ margin: '10px 0 8px', fontSize: 24 }}>{blocked.title}</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 18px', opacity: 0.9 }}>{blocked.msg}</p>
          <a href="/pay" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', marginBottom: 8 }}>💰 Paid Plan Lo - Feature Khol →</a>
          <a href="/" style={{ display: 'block', background: '#fff', color: '#0f172a', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none' }}>← Dashboard pe Wapas Jao</a>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; padding-bottom:90px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .tab-btn { cursor:pointer; } .tab-btn.active { background:#0f172a !important; color:#fff !important; }
        .prod { transition: all 0.2s ease; cursor:pointer; } .prod:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.12); } .prod:active { transform: scale(0.97); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; } .small-btn:active { transform: scale(0.92); }
        .prod-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px; }
        .walkin-2 { display:grid; grid-template-columns:1fr; gap:8px; }

        /* ⭐ HOVER + ANIMATION */
        @keyframes popIn { 0% { opacity: 0; transform: scale(0.92) translateY(10px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes waPulse { 0%, 100% { box-shadow: 0 6px 18px rgba(37,211,102,0.4); } 50% { box-shadow: 0 10px 30px rgba(37,211,102,0.75); } }
        .bill-pop { animation: popIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .btn-hover { transition: transform 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease; cursor: pointer; }
        .btn-hover:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(0,0,0,0.22); }
        .btn-hover:active { transform: scale(0.96); }
        .wa-btn { animation: waPulse 2s ease-in-out infinite; }
        .tab-btn { transition: all 0.25s ease; }
        .tab-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.14); }
        .input { transition: border-color 0.2s ease, box-shadow 0.2s ease; }
        .input:focus { border-color: #16a34a !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.18); }
        .prod { animation: fadeUp 0.35s ease both; }

        @media (min-width: 600px) { .walkin-2 { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 768px) { .page-wrap { padding: 24px; padding-bottom:90px; } .prod-grid { grid-template-columns: repeat(3,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; padding-bottom:32px; } .prod-grid { grid-template-columns: repeat(4,1fr); } }
        @media print { body * { visibility: hidden; } .print-bill, .print-bill * { visibility: visible; } .print-bill { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; } .no-print { display: none !important; } }
      `}</style>

      {imp && (
        <div className="no-print" style={{ background: '#dc2626', color: '#fff', padding: 12, borderRadius: 10, marginBottom: 12, textAlign: 'center', fontWeight: 'bold' }}>
          👁️ TU AB {impOwner} KI DUKAAN DEKH RAHA HAI - Sirf Dekh sakta hai - Bill nahi kaat sakta!
          <button onClick={() => stopImpersonate()} style={{ background: '#fff', color: '#dc2626', border: 'none', padding: '8px 14px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', marginLeft: 10 }}>↩️ Wapas Super Admin pe Jao</button>
        </div>
      )}

      <div className="no-print">
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>🧾 Billing - {shopName}</h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>{shopAddress}{shopAddress && shopPhone ? ' • ' : ''}{shopPhone ? `📞 ${shopPhone}` : ''}</p>
        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Step 1: Customer Chuno → Step 2: Product Add Karo → Step 3: Cart me Bill Banao</p>
      </div>

      <div className="no-print anim" style={{ background: '#fff', padding: 14, borderRadius: 14, marginTop: 12, display: 'grid', gap: 10 }}>
        <label style={{ fontSize: 13, fontWeight: 'bold' }}>Step 1 - Customer Select Karo:</label>
        <select value={selectedCustomer?.id || ''} onChange={e => selectCustomer(customers.find((c: any) => c.id === e.target.value) || null)} className="input">
          <option value="">Walk-in Customer (No Name) - {walkInCount} Bills</option>
          {customers.map((c: any) => { const b = custBalance(c.id); return <option key={c.id} value={c.id}>{c.name} - {c.phone || 'No Phone'} - Baki ₹{b.baki}</option> })}
        </select>

        {/* ⭐ NAYA - Walk-in ka Naam-Number, bill se pehle, dono optional */}
        {!selectedCustomer && (
          <div className="slide-up" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 4 }}>🚶 Naya grahak hai? Naam-Number daal do</label>
            <p style={{ margin: '0 0 10px', fontSize: 12, color: '#64748b' }}>Grahak bataye toh bharo, na bataye toh khaali chhod do. Bill WhatsApp par jayega aur grahak save ho jayega.</p>
            <div className="walkin-2">
              <input
                className="input"
                placeholder="Naam - Ex: Ramesh Bhaiya"
                value={waName}
                onChange={e => setWaName(e.target.value)}
              />
              <input
                className="input"
                type="tel"
                maxLength={10}
                placeholder="WhatsApp Number - 9876543210"
                value={waPhone}
                onChange={e => setWaPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              />
            </div>
            {existingByPhone && (
              <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 10px', borderRadius: 9 }}>
                ℹ️ Ye number <b>{existingByPhone.name}</b> ka hai, jo pehle se customer hai. Bill usi ke naam par katega, purana baki ₹{custBalance(existingByPhone.id).baki} hai.
              </p>
            )}
            {hasWalkInInfo && !existingByPhone && (
              <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#166534' }}>
                ✅ Bill katte hi ye naya Customer ban jayega{waPhone.length === 10 ? ' aur bill WhatsApp par bhej sakoge' : ''}
              </p>
            )}
            {waPhone && waPhone.length !== 10 && (
              <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Number 10 ank ka daalo, ya khaali chhod do</p>
            )}
          </div>
        )}

        {selectedCustomer ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
            <span style={{ background: bal.baki > 0 ? '#fef2f2' : '#f0fdf4', color: bal.baki > 0 ? '#dc2626' : '#16a34a', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>{bal.baki > 0 ? `🔴 Old Balance: ₹${bal.baki}` : '✅ Balance Clear (Cash Bills Not Counted)'}</span>
            <span style={{ background: '#f1f5f9', padding: '6px 12px', borderRadius: 20 }}>Cash Purchases: ₹{cashSales(selectedCustomer.id)} • Udhaar: ₹{bal.udhaar} • Jama (Old Dues): ₹{bal.jama}</span>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
            <span style={{ background: '#f0fdf4', color: '#16a34a', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>🚶 Walk-in Customer - Cash Sale ₹{historyCash} • Bills: {history.length}</span>
            <span style={{ background: '#f1f5f9', padding: '6px 12px', borderRadius: 20 }}>Walk-in ki History neeche History Tab me dikhegi</span>
          </div>
        )}
      </div>

      <div className="no-print" style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button onClick={() => setTab('add')} className={`tab-btn ${tab === 'add' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📦 1. Add Products<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>Total Stock List</small></button>
        <button onClick={() => setTab('cart')} className={`tab-btn ${tab === 'cart' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: tab === 'cart' ? '#0f172a' : '#fff', fontWeight: 'bold', position: 'relative' }}>🛒 2. Cart & Bill<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>{cart.length} Items - ₹{total}</small>{cart.length > 0 && <span style={{ position: 'absolute', top: -6, right: -2, background: '#dc2626', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 20 }}>{cart.length}</span>}</button>
        <button onClick={() => setTab('history')} className={`tab-btn ${tab === 'history' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📜 3. Purchase History<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>{selectedCustomer ? `${selectedCustomer.name} (${history.length})` : `Walk-in (${history.length})`}</small></button>
      </div>

      {tab === 'add' && (
        <div className="no-print anim" style={{ marginTop: 12 }}>
          <input className="input" placeholder="🔍 Search from Total Stock List..." value={search} onChange={e => setSearch(e.target.value)} />
          <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0' }}>Step 2 - Yaha se jo Grahak ne abhi kharida hai, usko tap karke Cart me add karo.</p>
          <div className="prod-grid">
            {filteredProducts.map((p: any) => {
              const isOut = Number(p.stock) <= 0
              const isLow = Number(p.stock) > 0 && Number(p.stock) <= 5
              const inCart = cart.find((x: any) => x.id === p.id)?.qty || 0
              return (
                <div key={p.id} onClick={() => addToCart(p)} className="prod" style={{ background: isOut ? '#fef2f2' : isLow ? '#fffbeb' : '#fff', padding: 12, borderRadius: 12, border: `2px solid ${isOut || isLow ? '#dc2626' : '#e2e8f0'}`, borderLeft: `5px solid ${isOut ? '#dc2626' : isLow ? '#f59e0b' : '#16a34a'}`, opacity: isOut ? 0.6 : 1, position: 'relative' }}>
                  {inCart > 0 && <span style={{ position: 'absolute', top: -6, right: -6, background: '#16a34a', color: '#fff', fontSize: 11, fontWeight: 'bold', padding: '3px 8px', borderRadius: 20 }}>✓ In Cart: {inCart}</span>}
                  <b style={{ fontSize: 14, display: 'block' }}>{p.name}</b>
                  <span style={{ color: '#dc2626', fontWeight: 'bold' }}>₹{p.price}</span>
                  <span style={{ fontSize: 11, display: 'block', color: isOut ? '#dc2626' : isLow ? '#d97706' : '#64748b', fontWeight: 'bold' }}>{isOut ? '❌ OUT' : isLow ? `⚠️ LOW - ${p.stock} Left` : `Stock: ${p.stock}`}</span>
                  <div style={{ fontSize: 12, marginTop: 4, fontWeight: 'bold' }}>{isOut ? 'OUT' : '+ ADD TO CART'}</div>
                </div>
              )
            })}
          </div>
          {filteredProducts.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8', marginTop: 20 }}>No item found.</p>}
          {!search && allFiltered.length > visibleCount && <button onClick={() => setVisibleCount(visibleCount + 30)} className="btn-hover" style={{ width: '100%', marginTop: 12, background: '#fff', border: '1px solid #ddd', padding: 13, borderRadius: 10, fontWeight: 'bold' }}>↓ Load More - {allFiltered.length - visibleCount} Remaining</button>}
          {cart.length > 0 && <button onClick={() => setTab('cart')} className="btn-hover" style={{ width: '100%', marginTop: 12, background: '#16a34a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold' }}>Next → Go to Cart & Bill ({cart.length} Items - ₹{total})</button>}
        </div>
      )}

      {tab === 'cart' && (
        <div className="no-print anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12 }}>
          <h3 style={{ margin: '0 0 4px' }}>🛒 Cart & Bill - {selectedCustomer?.name || waName.trim() || 'Walk-in Customer'}</h3>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Yaha sirf wahi Product dikhenge jo tumne Cart me add kiye hai.</p>
          {cart.length === 0 && <div style={{ textAlign: 'center', padding: 20 }}><p style={{ color: '#94a3b8' }}>Cart is empty.</p><button onClick={() => setTab('add')} className="btn-hover" style={{ background: '#0f172a', color: '#fff', padding: '11px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>← Go to Add Products</button></div>}
          {cart.map((x: any) => (
            <div key={x.id} style={{ padding: '12px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><b>📦 {x.name}</b><b>₹{Number(x.price) * Number(x.qty)}</b></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                <button onClick={() => changeQty(x.id, -1)} className="small-btn" style={{ width: 36, height: 36, background: '#fee2e2', color: '#dc2626', fontSize: 18 }}>−</button>
                <input type="number" value={x.qty} onChange={e => setQtyDirect(x.id, e.target.value)} style={{ width: 60, textAlign: 'center', fontWeight: 'bold', padding: '8px 4px', borderRadius: 8, border: '1px solid #ddd', fontSize: 16 }} />
                <button onClick={() => changeQty(x.id, 1)} className="small-btn" style={{ width: 36, height: 36, background: '#dcfce7', color: '#16a34a', fontSize: 18 }}>+</button>
                <span style={{ fontSize: 12, color: '#64748b' }}>₹{x.price} each • Stock: {products.find((p: any) => p.id === x.id)?.stock}</span>
                <button onClick={() => setCart(cart.filter((y: any) => y.id !== x.id))} className="small-btn" style={{ marginLeft: 'auto', background: '#fee2e2', color: '#dc2626', padding: '8px 12px' }}>✕ Remove</button>
              </div>
            </div>
          ))}
          {cart.length > 0 && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 12 }}><span>Subtotal</span><b>₹{subtotal}</b></div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}><span style={{ fontSize: 13 }}>Discount ₹</span><input type="number" placeholder="0" value={discount} onChange={e => setDiscount(e.target.value)} style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd' }} /></div>
              <h2 style={{ margin: '12px 0' }}>Total: ₹{total}</h2>
              {selectedCustomer && <p style={{ fontSize: 12, color: '#64748b' }}>Old Balance ₹{bal.baki} {payMode === 'udhaar' ? `→ New Balance ₹${newBaki}` : '(Cash - Balance will NOT change)'}</p>}
              {!selectedCustomer && hasWalkInInfo && <p style={{ fontSize: 12, color: '#166534' }}>✅ {existingByPhone ? `${existingByPhone.name} ke naam par bill katega, purana baki ₹${custBalance(existingByPhone.id).baki}` : 'Naya Customer ban jayega aur bill usi ke naam par katega'}</p>}
              {!selectedCustomer && !hasWalkInInfo && <p style={{ fontSize: 12, color: '#64748b' }}>🚶 Walk-in Customer - Cash Bill, History me Walk-in me dikhega</p>}
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => { setPayMode('cash'); setCashPaid('') }} className="btn-hover" style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'cash' ? '#16a34a' : '#fff', color: payMode === 'cash' ? '#fff' : '#000', fontWeight: 'bold' }}>💵 Cash</button>
                <button onClick={() => setPayMode('udhaar')} className="btn-hover" style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'udhaar' ? '#dc2626' : '#fff', color: payMode === 'udhaar' ? '#fff' : '#000', fontWeight: 'bold' }}>🔴 Credit</button>
              </div>
              {payMode === 'udhaar' && (
                <div className="slide-up" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: 12, marginTop: 10 }}>
                  <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 8 }}>💵 Abhi Kitna Cash De Raha Hai? (Kuch Nahi Diya toh Khaali Chhodo)</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 14, fontWeight: 'bold' }}>Cash ₹</span>
                    <input type="number" placeholder="0" value={cashPaid} onChange={e => setCashPaid(e.target.value)} style={{ flex: 1, padding: '10px 12px', borderRadius: 8, border: '1px solid #ddd', fontSize: 16, fontWeight: 'bold' }} />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10, fontSize: 13 }}>
                    <span style={{ background: '#dcfce7', color: '#166534', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>💵 Cash: ₹{cashPart}</span>
                    <span style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>🔴 Udhaar Baki: ₹{creditPart}</span>
                    <span style={{ background: '#f1f5f9', padding: '6px 12px', borderRadius: 20 }}>Total: ₹{total}</span>
                  </div>
                  {(Number(cashPaid) || 0) > total && <p style={{ margin: '8px 0 0', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Cash Bill se zyada hai! Cash ₹{total} se kam daalo.</p>}
                </div>
              )}
              {imp ? (
                <div style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 12, borderRadius: 10, marginTop: 10, textAlign: 'center', fontWeight: 'bold', color: '#dc2626' }}>👁️ Impersonate me Bill nahi kaat sakte - Sirf Dekh sakte ho!</div>
              ) : (
                <button onClick={checkout} className="btn-hover" style={{ width: '100%', marginTop: 10, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>{payMode === 'udhaar' && cashPart > 0 && creditPart > 0 ? `✅ Complete Bill - Cash ₹${cashPart} + Udhaar ₹${creditPart}` : `✅ Complete Bill - ₹${total} (${cart.length} Items)`}</button>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="no-print anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12 }}>
          {selectedCustomer ? (
            <>
              <h3 style={{ margin: '0 0 4px' }}>📜 {selectedCustomer.name} - Full Purchase History</h3>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Phone: {selectedCustomer.phone || 'No Phone'} • Cash Purchases: ₹{cashSales(selectedCustomer.id)} • Credit ₹{bal.udhaar} • Jama (Old Dues) ₹{bal.jama} • <b style={{ color: bal.baki > 0 ? '#dc2626' : '#16a34a' }}>Balance ₹{bal.baki}</b></p>
            </>
          ) : (
            <>
              <h3 style={{ margin: '0 0 4px' }}>🚶 Walk-in Customer - Full Purchase History</h3>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Bina Naam wale Grahak - Total Bills: {history.length} • Cash Sale ₹{historyCash} • Credit Sale ₹{historyCredit} • Total ₹{historyTotal}</p>
            </>
          )}
          {history.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>{selectedCustomer ? 'Is Grahak ki abhi koi History nahi hai.' : 'Abhi tak koi Walk-in Bill nahi kata hai. Walk-in select karke Bill kaato, fir yaha dikhega.'}</p>}
          {history.map((h: any) => {
            const cash = isCashBill(h)
            const cred = isCreditBill(h)
            return (
              <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '10px 8px', borderBottom: '1px solid #f1f5f9', background: cash ? '#f0fdf4' : cred ? '#fef2f2' : 'transparent', borderRadius: 8 }}>
                <div style={{ minWidth: 0 }}><b style={{ color: h.type === 'udhaar' ? '#dc2626' : '#16a34a' }}>{cash ? '💵 Cash Sale' : cred ? '🔴 Credit Sale' : h.type === 'udhaar' ? '🔴 Credit' : '🟢 Received (Old Due)'}</b><br /><small style={{ color: '#64748b' }}>{new Date(h.created_at).toLocaleDateString('en-IN')} {new Date(h.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small><br /><small>{h.note || ''}</small></div>
                <b style={{ color: h.type === 'udhaar' ? '#dc2626' : '#16a34a', flexShrink: 0 }}>₹{h.amount}</b>
              </div>
            )
          })}
        </div>
      )}

      {lastBill && (
        <div style={{ marginTop: 14, display: 'grid', gap: 12 }}>
          <div className="print-bill bill-pop" style={{ background: '#fff', padding: 20, borderRadius: 14, maxWidth: 400, margin: '0 auto', width: '100%' }}>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ margin: 0 }}>{(lastBill.shopName || shopName).toUpperCase()}</h2>
              <p style={{ margin: '2px 0', fontSize: 12, color: '#64748b' }}>{lastBill.shopAddress || shopAddress}{((lastBill.shopAddress || shopAddress) && (lastBill.shopPhone || shopPhone)) ? ' | ' : ''}{(lastBill.shopPhone || shopPhone) ? `📞 ${lastBill.shopPhone || shopPhone}` : ''}</p>
              <p style={{ margin: '4px 0', fontSize: 12, color: '#64748b' }}>Bill No: {lastBill.id} | {lastBill.date.toLocaleString('en-IN')}</p>
              <p style={{ margin: '4px 0', fontSize: 13 }}><b>Customer:</b> {lastBill.customer}</p>
              <hr />
            </div>
            {lastBill.items.map((x: any) => (<div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '4px 0' }}><span>{x.name} x {x.qty} @ ₹{x.price}</span><b>₹{Number(x.price) * Number(x.qty)}</b></div>))}
            <hr />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b' }}><span>Subtotal</span><span>₹{lastBill.subtotal}</span></div>
            {lastBill.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b' }}><span>Discount</span><span>-₹{lastBill.discount}</span></div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, marginTop: 4 }}><b>Total</b><b>₹{lastBill.total}</b></div>
            {lastBill.mode === 'udhaar' && lastBill.cashPart > 0 && lastBill.creditPart > 0 && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#16a34a', marginTop: 6 }}><span>💵 Cash Diya</span><b>₹{lastBill.cashPart}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#dc2626' }}><span>🔴 Udhaar Baki</span><b>₹{lastBill.creditPart}</b></div>
              </>
            )}
            {lastBill.customer !== 'Walk-in Customer' && (
              <>
                <hr />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b' }}><span>Purana Baki</span><span>₹{lastBill.oldBaki || 0}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, color: (lastBill.newBaki || 0) > 0 ? '#dc2626' : '#16a34a' }}><b>Kul Dena Hai</b><b>₹{lastBill.newBaki || 0}</b></div>
              </>
            )}
            <p style={{ textAlign: 'center', fontSize: 12 }}>Payment: {lastBill.mode === 'udhaar' && lastBill.cashPart > 0 && lastBill.creditPart > 0 ? 'Partial - Cash + Credit' : lastBill.mode === 'cash' || lastBill.creditPart === 0 ? 'Cash ✅' : 'Credit 🔴'}<br />Thank You! 🙏<br />{(lastBill.shopPhone || shopPhone) ? `📞 ${lastBill.shopPhone || shopPhone}` : ''}</p>
          </div>

          <div className="no-print slide-up" style={{ maxWidth: 400, margin: '0 auto', width: '100%', display: 'grid', gap: 10 }}>
            {!lastBill.phone && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 8 }}>📱 Customer ka WhatsApp Number Daalo</label>
                <input
                  className="input"
                  type="tel"
                  maxLength={10}
                  placeholder="Ex: 9876543210"
                  value={waPhone}
                  onChange={e => setWaPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                />
                <small style={{ color: '#64748b', fontSize: 12 }}>Upar number nahi dala tha, yaha daal ke bhej do</small>
              </div>
            )}
            <button onClick={sendWhatsApp} className="btn-hover wa-btn" style={{ background: '#25D366', color: '#fff', padding: 16, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 16 }}>
              💬 WhatsApp par Bill Bhejo
            </button>
            <button onClick={printBill} className="btn-hover" style={{ background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold' }}>
              🖨️ Print Bill
            </button>
            <button
              onClick={() => { setLastBill(null); setWaName(''); setWaPhone(''); setTab('add') }}
              className="btn-hover"
              style={{ background: '#fff', color: '#0f172a', padding: 14, borderRadius: 12, border: '1px solid #ddd', fontWeight: 'bold' }}
            >
              ➕ Naya Bill Banao
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
