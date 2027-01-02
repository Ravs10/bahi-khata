'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature, getEffectiveOwnerId, logKaam } from '../../lib/shop'
import { aajIST, istMonth, tareekhSave, dikhaoTareekh } from '../../lib/ist'

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [purchases, setPurchases] = useState<any[]>([])
  const [payments, setPayments] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [shopName, setShopName] = useState('My Shop')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [showGuide, setShowGuide] = useState(false)
  const [busy, setBusy] = useState(false)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [search, setSearch] = useState('')

  const [openId, setOpenId] = useState<string | null>(null)
  const [billNo, setBillNo] = useState('')
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  const [paidNow, setPaidNow] = useState('')
  const [paidMode, setPaidMode] = useState<'cash' | 'upi'>('cash')
  const [payAmount, setPayAmount] = useState('')
  const [payMode, setPayMode] = useState<'cash' | 'upi'>('cash')
  const [purProduct, setPurProduct] = useState('')
  const [purQty, setPurQty] = useState('')
  const [purSearch, setPurSearch] = useState('')
  const [purDate, setPurDate] = useState(aajIST())
  const [payDate, setPayDate] = useState(aajIST())
  const [updateBuy, setUpdateBuy] = useState(true)

  async function load() {
    const chk: any = await checkFeature('profit')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Ye Feature Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    if (!shopId) return
    const { data: s } = await supabase.from('suppliers').select('*').eq('shop_id', shopId).order('name')
    const { data: p } = await supabase.from('purchases').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: pay } = await supabase.from('supplier_payments').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: pro } = await supabase.from('products').select('*').eq('shop_id', shopId).order('name')
    setSuppliers(s || []); setPurchases(p || []); setPayments(pay || []); setProducts(pro || [])
  }
  useEffect(() => { load() }, [])

  function balanceOf(supplierId: string) {
    const totalPurchase = purchases.filter((x: any) => x.supplier_id === supplierId).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const paidInPurchase = purchases.filter((x: any) => x.supplier_id === supplierId).reduce((a: number, b: any) => a + Number(b.paid || 0), 0)
    const paidLater = payments.filter((x: any) => x.supplier_id === supplierId).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return { totalPurchase, totalPaid: paidInPurchase + paidLater, due: totalPurchase - paidInPurchase - paidLater }
  }

  const totalDue = suppliers.reduce((a: number, s: any) => a + Math.max(balanceOf(s.id).due, 0), 0)
  const totalAdvance = suppliers.reduce((a: number, s: any) => a + Math.max(-balanceOf(s.id).due, 0), 0)
  const monthPurchase = purchases
    .filter((x: any) => x.created_at && istMonth(x.created_at) === istMonth(new Date()))
    .reduce((a: number, b: any) => a + Number(b.amount), 0)

  function saafNote(n: string) {
    return (n || '').replace(/\s*\[Stock:[^\]]*\]/g, '').replace(/\s*\[Pay:UPI\]/gi, '').trim()
  }
  function stockNishan(n: string) {
    const m = (n || '').match(/\[Stock:([^:]+):([\d.]+)\]/)
    return m ? { productId: m[1], qty: Number(m[2]) } : null
  }
  const upiSeDiya = (n: string) => /\[pay:upi\]/i.test(n || '') || /\(upi\)/i.test(n || '')

  function dabbaKholo(id: string) {
    setOpenId(openId === id ? null : id)
    setBillNo(''); setNote(''); setAmount(''); setPaidNow(''); setPayAmount('')
    setPaidMode('cash'); setPayMode('cash')
    setPurProduct(''); setPurQty(''); setPurSearch('')
    setPurDate(aajIST()); setPayDate(aajIST()); setUpdateBuy(true)
  }

  async function addSupplier() {
    if (busy) return
    if (!name.trim()) return alert('Supplier ka Naam daalo')
    const pehleSe = suppliers.find((s: any) => (s.name || '').trim().toLowerCase() === name.trim().toLowerCase())
    if (pehleSe && !confirm(`"${pehleSe.name}" naam ka Supplier pehle se hai.\n\nDo alag Supplier hai toh haan karo, wahi hai toh na karo aur usi me maal daalo, warna hisaab do jagah bat jayega.`)) return
    setBusy(true)
    try {
      const ownerId = await getEffectiveOwnerId()
      const { error } = await supabase.from('suppliers').insert([{ shop_id: getCurrentShopId(), owner_id: ownerId, name: name.trim(), phone: phone.trim(), address: address.trim() }])
      if (error) return alert(error.message)
      logKaam('🚚 Supplier Joda', `${name.trim()}${phone.trim() ? ` - 📱 ${phone.trim()}` : ''}${address.trim() ? ` - ${address.trim()}` : ''}`)
      setName(''); setPhone(''); setAddress(''); setShowAdd(false)
      alert('✅ Supplier ban gaya')
      load()
    } finally { setBusy(false) }
  }

  async function delSupplier(s: any) {
    if (busy) return
    const b = balanceOf(s.id)
    const kitnePurchase = purchases.filter((x: any) => x.supplier_id === s.id).length
    const kitnePayment = payments.filter((x: any) => x.supplier_id === s.id).length
    if (kitnePurchase > 0 || kitnePayment > 0) {
      return alert(`⚠️ "${s.name}" delete nahi hoga, iska hisaab pada hai.\n\n• ${kitnePurchase} Purchase\n• ${kitnePayment} Payment\n• Dena bacha ₹${b.due.toLocaleString('en-IN')}\n\nPehle dabba khol ke saare Purchase aur Payment delete karo, tab Supplier hatega. Aise hi hata diya toh Profit me uska maal pada reh jayega aur munafa galat ho jayega.`)
    }
    if (!confirm(`${s.name} ko delete kar de? Iska koi hisaab nahi hai.`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('suppliers').delete().eq('id', s.id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      logKaam('🗑️ Supplier Hataya', s.name)
      load()
    } finally { setBusy(false) }
  }

  async function addPurchase(s: any) {
    if (busy) return
    if (!amount) return alert('Maal ki keemat daalo')
    if (Number(amount) <= 0) return alert('Keemat 0 se zyada likho')
    if (Number(paidNow) < 0) return alert('Diya hua paisa galat likha hai')
    if (Number(paidNow) > Number(amount)) return alert(`⚠️ Diya hua ₹${Number(paidNow).toLocaleString('en-IN')} keemat ₹${Number(amount).toLocaleString('en-IN')} se zyada hai.\n\nAdvance diya hai toh pehle Purchase keemat bhar ke daalo, bacha hua paisa neeche Payment me daal do.`)
    const prod = products.find((p: any) => p.id === purProduct)
    const qty = Number(purQty) || 0
    if (purProduct && qty <= 0) return alert('Saaman chuna hai toh kitna aaya wo bhi likho, ya saaman hata do')
    if (!purProduct && purQty) return alert('Ginti likhi hai lekin saaman nahi chuna. Pehle saaman chuno.')
    if (purDate > aajIST()) return alert('⚠️ Bill ki tareekh aane wale din ki hai. Tareekh theek karo.')

    setBusy(true)
    try {
      const shopId = getCurrentShopId()
      const ownerId = await getEffectiveOwnerId()
      const noteSaaf = note.trim().replace(/\[Stock:[^\]]*\]/g, '').replace(/\[Pay:[^\]]*\]/gi, '').trim()
      const noteText = noteSaaf || (prod ? `${prod.name} x${qty}` : '')
      let noteSave = prod ? `${noteText} [Stock:${prod.id}:${qty}]` : noteText
      if (paidMode === 'upi' && Number(paidNow) > 0) noteSave = `${noteSave} [Pay:UPI]`.trim()
      const kab = tareekhSave(purDate)

      const { data: pur, error } = await supabase.from('purchases').insert([{
        shop_id: shopId, owner_id: ownerId, supplier_id: s.id,
        bill_no: billNo.trim(), note: noteSave, amount: Number(amount), paid: Number(paidNow) || 0,
        created_at: kab,
      }]).select().single()
      if (error) return alert(error.message)

      const title = `${s.name}${billNo.trim() ? ` - Bill ${billNo.trim()}` : ''}${noteText ? ` - ${noteText}` : ''} [P:${pur.id}]`
      const { error: e2 } = await supabase.from('expenses').insert([{
        title, category: 'Purchase - Stock (Maal Kharida)',
        amount: Number(amount), shop_id: shopId, owner_id: ownerId, created_at: kab,
      }])
      if (e2) {
        await supabase.from('purchases').delete().eq('id', pur.id).eq('shop_id', shopId)
        return alert('⚠️ Purchase save nahi hua, Profit me line nahi gayi: ' + e2.message + '\n\nKuch bhi save nahi hua hai, dobara try karo.')
      }

      let stockMsg = ''
      if (prod && qty > 0) {
        const { data: taaza } = await supabase.from('products').select('*').eq('id', prod.id).eq('shop_id', shopId).single()
        const abhiStock = Number(taaza?.stock ?? prod.stock)
        const puranaDaam = Number(taaza?.buy_price ?? prod.buy_price ?? 0)
        const ekKaDaam = Math.round((Number(amount) / qty) * 100) / 100
        const ausatDaam = abhiStock > 0 && puranaDaam > 0
          ? Math.round(((abhiStock * puranaDaam + Number(amount)) / (abhiStock + qty)) * 100) / 100
          : ekKaDaam
        const badlav: any = { stock: abhiStock + qty }
        if (updateBuy && ausatDaam > 0) badlav.buy_price = ausatDaam
        const { error: e3 } = await supabase.from('products').update(badlav).eq('id', prod.id).eq('shop_id', shopId)
        stockMsg = e3
          ? `\n⚠️ Stock nahi badha: ${e3.message}\nStock page se haath se badha lena.`
          : `\n📦 ${prod.name} stock ${abhiStock} → ${abhiStock + qty}${updateBuy ? `\n🏷️ Kharid daam ₹${puranaDaam} se ausat ₹${ausatDaam} ho gaya (naya maal ₹${ekKaDaam} ka pada)` : ''}`
      }

      const pehleDena = balanceOf(s.id).due
      const abDena = pehleDena + Number(amount) - (Number(paidNow) || 0)
      logKaam('📦 Maal Kharida', `${s.name}${billNo.trim() ? ` - Bill ${billNo.trim()}` : ''}${noteText ? ` - ${noteText}` : ''} - Keemat ₹${Number(amount).toLocaleString('en-IN')} - Diya ₹${(Number(paidNow) || 0).toLocaleString('en-IN')} ${paidMode === 'upi' ? 'UPI' : 'Cash'} - Dena ₹${pehleDena.toLocaleString('en-IN')} se ₹${abDena.toLocaleString('en-IN')}`)
      setBillNo(''); setNote(''); setAmount(''); setPaidNow(''); setPaidMode('cash')
      setPurProduct(''); setPurQty(''); setPurSearch(''); setPurDate(aajIST())
      alert(`✅ Purchase save ho gaya - Profit me bhi chala gaya${stockMsg}`)
      load()
    } finally { setBusy(false) }
  }

  async function addPayment(s: any) {
    if (busy) return
    if (!payAmount) return alert('Kitna paisa diya, wo daalo')
    if (Number(payAmount) <= 0) return alert('Amount 0 se zyada likho')
    if (payDate > aajIST()) return alert('⚠️ Tareekh aane wale din ki hai. Tareekh theek karo.')
    const b = balanceOf(s.id)
    if (Number(payAmount) > b.due && !confirm(`⚠️ Dena bacha sirf ₹${b.due.toLocaleString('en-IN')} hai, tum ₹${Number(payAmount).toLocaleString('en-IN')} de rahe ho.\n\n₹${(Number(payAmount) - b.due).toLocaleString('en-IN')} advance ho jayega. Pakka yahi rakam hai?`)) return
    setBusy(true)
    try {
      const ownerId = await getEffectiveOwnerId()
      const { error } = await supabase.from('supplier_payments').insert([{
        shop_id: getCurrentShopId(), owner_id: ownerId, supplier_id: s.id,
        amount: Number(payAmount), note: payMode === 'upi' ? 'Payment diya [Pay:UPI]' : 'Payment diya', created_at: tareekhSave(payDate),
      }])
      if (error) return alert(error.message)
      logKaam('🏭 Supplier Ko Paisa Diya', `${s.name} - ₹${Number(payAmount).toLocaleString('en-IN')} ${payMode === 'upi' ? 'UPI' : 'Cash'} - Dena ₹${b.due.toLocaleString('en-IN')} se ₹${(b.due - Number(payAmount)).toLocaleString('en-IN')}`)
      setPayAmount(''); setPayMode('cash'); setPayDate(aajIST())
      alert(`✅ Payment save ho gaya - Dena ghat gaya, Profit par asar nahi padega${payMode === 'upi' ? '\n📱 UPI se diya hai, galla kam nahi dikhega' : ''}`)
      load()
    } finally { setBusy(false) }
  }

  async function delPayment(p: any) {
    if (busy) return
    if (!confirm(`₹${Number(p.amount).toLocaleString('en-IN')} wala payment delete kar de?\n\nSupplier ko dena utna badh jayega. Profit par asar nahi padega.`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('supplier_payments').delete().eq('id', p.id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      const sup = suppliers.find((x: any) => x.id === p.supplier_id)
      logKaam('🗑️ Supplier Payment Hataya', `${sup?.name || 'Supplier'} - ₹${Number(p.amount).toLocaleString('en-IN')} - ${dikhaoTareekh(p.created_at)}`)
      alert('✅ Payment delete ho gaya')
      load()
    } finally { setBusy(false) }
  }

  async function delPurchase(p: any) {
    if (busy) return
    const nishan = stockNishan(p.note)
    const prod = nishan ? products.find((x: any) => x.id === nishan.productId) : null
    if (!confirm(`Ye Purchase delete kar de?\n\n• Profit se ₹${Number(p.amount).toLocaleString('en-IN')} hat jayega${prod ? `\n• ${prod.name} ka stock ${nishan!.qty} ghat jayega (${prod.stock} → ${Math.max(0, Number(prod.stock) - nishan!.qty)}) aur kharid daam ausat se wapas ho jayega` : ''}`)) return
    setBusy(true)
    try {
      const shopId = getCurrentShopId()

      const { data: mili } = await supabase.from('expenses')
        .select('*').eq('shop_id', shopId)
        .ilike('title', `%[P:${p.id}]%`)
      let hatayi = 0
      if (mili && mili.length > 0) {
        for (const e of mili) {
          await supabase.from('expenses').delete().eq('id', e.id).eq('shop_id', shopId)
          hatayi++
        }
      } else {
        const s = suppliers.find((x: any) => x.id === p.supplier_id)
        const puranaTitle = `${s?.name || ''}${p.bill_no ? ` - Bill ${p.bill_no}` : ''}${saafNote(p.note) ? ` - ${saafNote(p.note)}` : ''}`
        const { data: purani } = await supabase.from('expenses')
          .select('*').eq('shop_id', shopId)
          .eq('title', puranaTitle)
          .eq('amount', Number(p.amount))
          .order('created_at', { ascending: false })
        if (purani && purani.length > 0) {
          await supabase.from('expenses').delete().eq('id', purani[0].id).eq('shop_id', shopId)
          hatayi = 1
        }
      }

      if (prod && nishan) {
        const { data: taaza } = await supabase.from('products').select('*').eq('id', prod.id).eq('shop_id', shopId).single()
        const abhiStock = Number(taaza?.stock ?? prod.stock)
        const abhiDaam = Number(taaza?.buy_price ?? prod.buy_price ?? 0)
        const bachaStock = Math.max(0, abhiStock - nishan.qty)
        const badlav: any = { stock: bachaStock }
        if (bachaStock > 0 && abhiDaam > 0) {
          const bachiKeemat = abhiStock * abhiDaam - Number(p.amount)
          if (bachiKeemat > 0) badlav.buy_price = Math.round((bachiKeemat / bachaStock) * 100) / 100
        }
        await supabase.from('products')
          .update(badlav)
          .eq('id', prod.id).eq('shop_id', shopId)
      }

      const purMonth = istMonth(p.created_at)
      const { data: vals } = await supabase.from('stock_valuations').select('*').eq('shop_id', shopId)
      if (vals) {
        for (const v of vals) {
          if (v.month < purMonth) continue
          const badlavVal: any = {
            closing_stock: Math.max(0, Number(v.closing_stock || 0) - Number(p.amount)),
          }
          if (v.month > purMonth) {
            badlavVal.opening_stock = Math.max(0, Number(v.opening_stock || 0) - Number(p.amount))
          }
          await supabase.from('stock_valuations').update(badlavVal).eq('shop_id', shopId).eq('month', v.month)
        }
      }

      const { error } = await supabase.from('purchases').delete().eq('id', p.id).eq('shop_id', shopId)
      if (error) return alert(error.message)

      const sup = suppliers.find((x: any) => x.id === p.supplier_id)
      logKaam('🗑️ Purchase Hataya', `${sup?.name || 'Supplier'}${p.bill_no ? ` - Bill ${p.bill_no}` : ''} - ${saafNote(p.note) || 'Maal'} - ₹${Number(p.amount).toLocaleString('en-IN')}`)
      alert(`✅ Purchase delete ho gaya${hatayi > 0 ? '\n🧾 Profit se bhi hat gaya' : '\n⚠️ Profit wali line nahi mili, Kharcha page par dekh lena'}${prod ? `\n📦 ${prod.name} ka stock ghat gaya` : ''}`)
      load()
    } finally { setBusy(false) }
  }

  const filtered = suppliers.filter((s: any) =>
    (s.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.phone || '').includes(search)
  )

  const modeButtons = (mode: 'cash' | 'upi', setMode: any) => (
    <div style={{ display: 'flex', gap: 8 }}>
      <button onClick={() => setMode('cash')} style={{ flex: 1, padding: 11, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', background: mode === 'cash' ? '#16a34a' : '#f1f5f9', color: mode === 'cash' ? '#fff' : '#0f172a' }}>💵 Cash - Galle se</button>
      <button onClick={() => setMode('upi')} style={{ flex: 1, padding: 11, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', background: mode === 'upi' ? '#0284c7' : '#f1f5f9', color: mode === 'upi' ? '#fff' : '#0f172a' }}>📱 UPI - Bank se</button>
    </div>
  )

  if (checking) return <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}><div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div></div>

  if (blocked) return (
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

  return (
    <div className="sup-page">
      <style>{`
        * { box-sizing: border-box; } body { margin: 0; background: #eef2f7; }
        .sup-page { width: 100%; max-width: 1280px; margin: 0 auto; padding: 16px; padding-bottom: 90px; font-family: system-ui; }
        .sup-input { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #ddd; background: #fff; transition: all 0.2s ease; }
        .sup-input:hover { border-color: #94a3b8; }
        .sup-input:focus { outline: none; border-color: #7c3aed; box-shadow: 0 0 0 3px rgba(124,58,237,0.18); transform: translateY(-1px); }
        .sup-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
        .sup-grid { display: grid; grid-template-columns: 1fr; gap: 12px; margin-top: 14px; align-items: start; }
        .form-2 { display: grid; grid-template-columns: 1fr; gap: 8px; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes floaty { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes stockGlow { 0%,100% { box-shadow: 0 0 0 0 rgba(22,163,74,0.35); } 50% { box-shadow: 0 0 0 8px rgba(22,163,74,0); } }
        .anim { animation: fadeUp 0.35s ease both; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .floaty { display: inline-block; animation: floaty 3s ease-in-out infinite; }
        .btn-hover { transition: all 0.2s ease; cursor: pointer; }
        .btn-hover:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(0,0,0,0.22); }
        .btn-hover:active { transform: scale(0.96); }
        .card-hover { transition: all 0.25s ease; }
        .card-hover:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.13); }
        .row-hover { transition: all 0.2s ease; }
        .row-hover:hover { transform: translateX(3px); filter: brightness(0.97); }
        .back-link { transition: all 0.2s ease; display: inline-block; }
        .back-link:hover { transform: translateX(-3px); color: #16a34a !important; }
        .stock-box { animation: slideUp 0.35s ease both, stockGlow 2.4s ease-in-out infinite; }
        .pur-item { transition: all 0.2s ease; cursor: pointer; }
        .pur-item:hover { background: #f0fdf4 !important; transform: translateX(4px); border-color: #86efac !important; }
        .pur-item:active { transform: scale(0.98); }
        .guide-step { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px dashed #e2e8f0; transition: all 0.2s ease; border-radius: 8px; }
        .guide-step:hover { background: #f8fafc; padding-left: 8px; }
        .guide-num { flex-shrink: 0; width: 30px; height: 30px; border-radius: 50%; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 14px; transition: all 0.2s ease; }
        .guide-step:hover .guide-num { transform: scale(1.15) rotate(-6deg); background: #7c3aed; }
        .guide-num.green-num { background: #16a34a; }
        .guide-step:hover .guide-num.green-num { background: #15803d; }
        .guide-head { font-size: 15px; font-weight: bold; margin: 18px 0 2px; color: #0f172a; }
        @media (min-width: 600px) { .form-2 { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 768px) { .sup-page { padding: 24px; padding-bottom: 90px; } .sup-stats { grid-template-columns: repeat(3, 1fr); } .sup-grid { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 1200px) { .sup-page { padding: 28px 32px; } .sup-grid { grid-template-columns: 1fr 1fr 1fr; } }
      `}</style>

      <a href="/" className="back-link" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}><span className="floaty">🚚</span> Supplier / Purchase - {shopName}</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kis se kitna maal liya, kitna paisa dena bacha hai</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} className="btn-hover" style={{ background: showAdd ? '#64748b' : '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 12, border: 'none', fontWeight: 'bold' }}>
          {showAdd ? '❌ Band Karo' : '➕ Naya Supplier'}
        </button>
      </div>

      <div className="sup-stats">
        <div className="anim card-hover" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>🔴 Supplier ko Dena Hai</small>
          <h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{totalDue.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Sab Supplier mila ke{totalAdvance > 0 ? ` • Advance diya ₹${totalAdvance.toLocaleString('en-IN')}` : ''}</small>
        </div>
        <div className="anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>📦 Is Mahine Maal Liya</small>
          <h2 style={{ margin: '4px 0 0', color: '#7c3aed' }}>₹{monthPurchase.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Profit me apne aap gaya</small>
        </div>
        <div className="anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>🚚 Kul Supplier</small>
          <h2 style={{ margin: '4px 0 0' }}>{suppliers.length}</h2>
          <small style={{ color: '#64748b' }}>Jin se maal aata hai</small>
        </div>
      </div>

      {showAdd && (
        <div className="slide-up" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ margin: 0 }}>➕ Naya Supplier</h3>
          <div className="form-2">
            <input className="sup-input" placeholder="Supplier ka Naam - Ex: Sharma Traders" value={name} onChange={e => setName(e.target.value)} />
            <input className="sup-input" placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>
          <input className="sup-input" placeholder="Address / Shahar" value={address} onChange={e => setAddress(e.target.value)} />
          <button onClick={addSupplier} disabled={busy} className="btn-hover" style={{ background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : '✅ Supplier Banao'}</button>
          <p style={{ margin: 0, fontSize: 11.5, color: '#94a3b8' }}>Purana dena bacha hai toh Supplier banane ke baad usi rakam ka Purchase daal do aur note me "Purana baki" likh do. Dhyaan rahe, wo is mahine ke Profit me katega.</p>
        </div>
      )}

      <input className="sup-input" style={{ marginTop: 12 }} placeholder="🔍 Supplier dhoondho - Naam ya Phone" value={search} onChange={e => setSearch(e.target.value)} />

      {filtered.length === 0 && (
        <div className="anim" style={{ background: '#fff', padding: 26, borderRadius: 14, marginTop: 12, textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>🚚</div>
          <h3 style={{ margin: '10px 0 6px' }}>Abhi koi Supplier nahi hai</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Upar se pehla Supplier banao, phir us se liya maal yaha dalo. Profit apne aap sahi ho jayega.</p>
        </div>
      )}

      <div className="sup-grid">
        {filtered.map((s: any) => {
          const b = balanceOf(s.id)
          const open = openId === s.id
          const myPurchases = purchases.filter((x: any) => x.supplier_id === s.id)
          const myPayments = payments.filter((x: any) => x.supplier_id === s.id)
          const chunaSaaman = products.find((p: any) => p.id === purProduct)
          const ekKaDaam = chunaSaaman && Number(purQty) > 0 && Number(amount) > 0 ? Math.round((Number(amount) / Number(purQty)) * 100) / 100 : 0
          const ausatDaam = chunaSaaman && ekKaDaam > 0
            ? (Number(chunaSaaman.stock) > 0 && Number(chunaSaaman.buy_price) > 0
              ? Math.round(((Number(chunaSaaman.stock) * Number(chunaSaaman.buy_price) + Number(amount)) / (Number(chunaSaaman.stock) + Number(purQty))) * 100) / 100
              : ekKaDaam)
            : 0
          return (
            <div key={s.id} className="anim card-hover" style={{ background: '#fff', border: b.due > 0 ? '1px solid #fecaca' : '1px solid #e2e8f0', padding: 16, borderRadius: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <b style={{ fontSize: 16 }}>🚚 {s.name}</b>
                  <br /><small style={{ color: '#64748b' }}>{s.phone || 'No Phone'}{s.address ? ` • ${s.address}` : ''}</small>
                </div>
                <button onClick={() => delSupplier(s)} className="btn-hover" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 9px', borderRadius: 8, border: 'none', flexShrink: 0 }}>🗑️</button>
              </div>

              <div style={{ background: b.due > 0 ? '#fef2f2' : b.due < 0 ? '#eff6ff' : '#f0fdf4', borderRadius: 10, padding: '10px 12px', marginTop: 10 }}>
                <small style={{ color: '#64748b' }}>{b.due > 0 ? '🔴 Dena Bacha Hai' : b.due < 0 ? '🔵 Advance Diya Hai' : '✅ Hisaab Saaf Hai'}</small>
                <div style={{ fontSize: 24, fontWeight: 'bold', color: b.due > 0 ? '#dc2626' : b.due < 0 ? '#0284c7' : '#16a34a' }}>₹{Math.abs(b.due).toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>Maal liya ₹{b.totalPurchase.toLocaleString('en-IN')} • Diya ₹{b.totalPaid.toLocaleString('en-IN')}</small>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                {s.phone && <a href={`tel:${s.phone}`} className="btn-hover" style={{ flex: 1, minWidth: 90, textAlign: 'center', background: '#f1f5f9', color: '#0f172a', padding: 10, borderRadius: 10, textDecoration: 'none', fontWeight: 'bold', fontSize: 13 }}>📞 Call</a>}
                {s.phone && <a href={`https://wa.me/91${String(s.phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Namaste ${s.name}, ${shopName} se. Hamara hisaab: ${b.due > 0 ? `₹${b.due} dena bacha hai` : b.due < 0 ? `₹${Math.abs(b.due)} advance diya hai` : 'hisaab saaf hai'}.`)}`} target="_blank" rel="noreferrer" className="btn-hover" style={{ flex: 1, minWidth: 90, textAlign: 'center', background: '#25D366', color: '#fff', padding: 10, borderRadius: 10, textDecoration: 'none', fontWeight: 'bold', fontSize: 13 }}>💬 WhatsApp</a>}
                <button onClick={() => dabbaKholo(s.id)} className="btn-hover" style={{ flex: 1, minWidth: 110, background: '#0f172a', color: '#fff', padding: 10, borderRadius: 10, border: 'none', fontWeight: 'bold', fontSize: 13 }}>
                  {open ? '❌ Band Karo' : '📦 Maal / Payment'}
                </button>
              </div>

              {open && (
                <div className="slide-up" style={{ marginTop: 12, borderTop: '1px dashed #e2e8f0', paddingTop: 12, display: 'grid', gap: 8 }}>
                  <b style={{ fontSize: 14 }}>📦 Naya Maal Liya (Purchase)</b>
                  <div className="form-2">
                    <input className="sup-input" placeholder="Bill No (agar hai)" value={billNo} onChange={e => setBillNo(e.target.value)} />
                    <input className="sup-input" placeholder="Maal ka naam, ginti ke saath" value={note} onChange={e => setNote(e.target.value)} />
                  </div>
                  <div className="form-2">
                    <input className="sup-input" type="number" placeholder="Maal ki Keemat ₹" value={amount} onChange={e => setAmount(e.target.value)} />
                    <input className="sup-input" type="number" placeholder="Abhi kitna diya ₹ (0 bhi chalega)" value={paidNow} onChange={e => setPaidNow(e.target.value)} />
                  </div>
                  {Number(paidNow) > 0 && (
                    <div>
                      <small style={{ color: '#64748b', fontWeight: 'bold' }}>💰 Diya hua paisa kaise diya</small>
                      <div style={{ marginTop: 4 }}>{modeButtons(paidMode, setPaidMode)}</div>
                    </div>
                  )}
                  <div>
                    <small style={{ color: '#64748b', fontWeight: 'bold' }}>📅 Bill ki Tareekh</small>
                    <input className="sup-input" type="date" value={purDate} max={aajIST()} onChange={e => setPurDate(e.target.value)} style={{ marginTop: 4 }} />
                    <small style={{ color: '#94a3b8' }}>Purana bill hai toh usi ki tareekh daalo, warna is mahine ka munafa bigdega.</small>
                  </div>
                  {Number(amount) > 0 && (
                    <small style={{ color: '#7c3aed', fontWeight: 'bold' }}>
                      Dena badhega ₹{Math.max(Number(amount) - (Number(paidNow) || 0), 0).toLocaleString('en-IN')} • Profit me katega ₹{Number(amount).toLocaleString('en-IN')}
                    </small>
                  )}

                  <div className="stock-box" style={{ background: 'linear-gradient(135deg,#f0fdf4,#dcfce7)', border: '1px solid #bbf7d0', borderRadius: 12, padding: 12 }}>
                    <b style={{ fontSize: 13.5 }}>📦 Stock bhi badhana hai? (Optional)</b>
                    <p style={{ margin: '4px 0 10px', fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
                      Ek saaman aaya hai toh chuno, stock apne aap badh jayega. Bahut saaman aaya hai toh khaali chhod do aur Stock page se badha lena.
                    </p>
                    <input className="sup-input" placeholder="🔍 Saaman dhoondho..." value={purSearch} onChange={e => setPurSearch(e.target.value)} />
                    <div style={{ display: 'grid', gap: 6, marginTop: 8, maxHeight: 190, overflowY: 'auto' }}>
                      {products
                        .filter((p: any) => p.name.toLowerCase().includes(purSearch.toLowerCase()))
                        .slice(0, 25)
                        .map((p: any) => (
                          <div
                            key={p.id}
                            onClick={() => setPurProduct(purProduct === p.id ? '' : p.id)}
                            className="pur-item"
                            style={{
                              display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center',
                              background: purProduct === p.id ? '#dcfce7' : '#fff',
                              border: `2px solid ${purProduct === p.id ? '#16a34a' : '#e2e8f0'}`,
                              padding: '9px 11px', borderRadius: 10, fontSize: 13
                            }}
                          >
                            <span><b>{purProduct === p.id ? '✅ ' : ''}{p.name}</b><br /><small style={{ color: '#64748b' }}>Kharid ₹{p.buy_price || 0} • Bechna ₹{p.price}</small></span>
                            <small style={{ color: Number(p.stock) <= 5 ? '#dc2626' : '#64748b', fontWeight: 'bold', flexShrink: 0 }}>Stock {p.stock} {p.unit || 'pcs'}</small>
                          </div>
                        ))}
                      {products.filter((p: any) => p.name.toLowerCase().includes(purSearch.toLowerCase())).length === 0 && (
                        <p style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', margin: '6px 0' }}>Aisa saaman nahi mila. Pehle Stock page par banao.</p>
                      )}
                    </div>
                    {chunaSaaman && (
                      <div className="slide-up" style={{ marginTop: 10, display: 'grid', gap: 8 }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 13, fontWeight: 'bold' }}>Kitna aaya? ({chunaSaaman.unit || 'pcs'})</span>
                          <input type="number" placeholder="Ex: 50" value={purQty} onChange={e => setPurQty(e.target.value)} className="sup-input" style={{ width: 110, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }} />
                          {Number(purQty) > 0 && (
                            <b style={{ color: '#16a34a', fontSize: 13.5 }}>
                              Stock {chunaSaaman.stock} → {Number(chunaSaaman.stock) + Number(purQty)}
                            </b>
                          )}
                        </div>
                        {ekKaDaam > 0 && (
                          <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12.5, lineHeight: 1.55, cursor: 'pointer' }}>
                            <input type="checkbox" checked={updateBuy} onChange={e => setUpdateBuy(e.target.checked)} style={{ marginTop: 3 }} />
                            <span>
                              Kharid daam <b>₹{chunaSaaman.buy_price || 0}</b> se badal ke <b>ausat ₹{ausatDaam}</b> kar do
                              <br /><small style={{ color: '#64748b' }}>Naya maal ₹{ekKaDaam} ka pada hai, purane pade maal ke saath ausat nikala hai taaki pada maal asal keemat par gina jaye. Bill me aur saaman bhi hai toh ye hisaab galat hoga, tab tick hata do.</small>
                            </span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  <button onClick={() => addPurchase(s)} disabled={busy} className="btn-hover" style={{ background: '#7c3aed', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Save ho raha hai...' : '✅ Purchase Save Karo'}</button>

                  <b style={{ fontSize: 14, marginTop: 6 }}>💵 Paisa Diya (Payment)</b>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input className="sup-input" type="number" placeholder="Kitna diya ₹" value={payAmount} onChange={e => setPayAmount(e.target.value)} />
                    <button onClick={() => addPayment(s)} disabled={busy} className="btn-hover" style={{ background: '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', flexShrink: 0, opacity: busy ? 0.6 : 1 }}>{busy ? '⏳' : '✅ Diya'}</button>
                  </div>
                  <div>
                    <small style={{ color: '#64748b', fontWeight: 'bold' }}>💰 Paisa kaise diya</small>
                    <div style={{ marginTop: 4 }}>{modeButtons(payMode, setPayMode)}</div>
                    <small style={{ color: '#94a3b8' }}>UPI chuna toh galla kam nahi dikhega.</small>
                  </div>
                  <div>
                    <small style={{ color: '#64748b', fontWeight: 'bold' }}>📅 Paisa dene ki Tareekh</small>
                    <input className="sup-input" type="date" value={payDate} max={aajIST()} onChange={e => setPayDate(e.target.value)} style={{ marginTop: 4 }} />
                  </div>

                  <b style={{ fontSize: 14, marginTop: 6 }}>🧾 Hisaab</b>
                  {myPurchases.length === 0 && myPayments.length === 0 && <small style={{ color: '#94a3b8' }}>Abhi kuch nahi dala</small>}
                  {myPurchases.map((p: any) => {
                    const nishan = stockNishan(p.note)
                    const prod = nishan ? products.find((x: any) => x.id === nishan.productId) : null
                    return (
                      <div key={p.id} className="row-hover" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#f5f3ff', padding: '8px 10px', borderRadius: 8 }}>
                        <span style={{ fontSize: 13 }}>📦 {saafNote(p.note) || 'Maal'}{p.bill_no ? ` • Bill ${p.bill_no}` : ''}<br /><small style={{ color: '#64748b' }}>{dikhaoTareekh(p.created_at)} • Diya ₹{Number(p.paid || 0).toLocaleString('en-IN')}{upiSeDiya(p.note) ? ' 📱 UPI se' : ''}{prod ? ` • 📦 Stock +${nishan!.qty}` : ''}</small></span>
                        <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                          <b style={{ color: '#7c3aed' }}>₹{Number(p.amount).toLocaleString('en-IN')}</b>
                          <button onClick={() => delPurchase(p)} className="btn-hover" style={{ background: 'none', border: 'none' }}>🗑️</button>
                        </span>
                      </div>
                    )
                  })}
                  {myPayments.map((p: any) => (
                    <div key={p.id} className="row-hover" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#f0fdf4', padding: '8px 10px', borderRadius: 8 }}>
                      <span style={{ fontSize: 13 }}>💵 Payment diya{upiSeDiya(p.note) ? ' 📱' : ''}<br /><small style={{ color: '#64748b' }}>{dikhaoTareekh(p.created_at)}{upiSeDiya(p.note) ? ' • UPI se diya' : ''}</small></span>
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                        <b style={{ color: '#16a34a' }}>-₹{Number(p.amount).toLocaleString('en-IN')}</b>
                        <button onClick={() => delPayment(p)} className="btn-hover" style={{ background: 'none', border: 'none' }}>🗑️</button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="anim card-hover" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Supplier Page Ka User Guide - Sab Option Samjho</b>
          <button onClick={() => setShowGuide(!showGuide)} className="btn-hover" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12 }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>

            <div className="guide-head">📊 Upar Wale Teen Dabbe</div>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🔴 Supplier ko Dena Hai</b> matlab sab supplier ko milake kul kitna dena bacha hai. Kisi ko advance diya hai toh wo bhi wahi likha aayega.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📦 Is Mahine Maal Liya</b> matlab is mahine kul kitne ka maal kharida. Ye rakam Profit page me apne aap kat jati hai.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🚚 Kul Supplier</b> matlab kitne logo se maal aata hai.</div></div>

            <div className="guide-head">➕ Naya Supplier Banana</div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar <b>➕ Naya Supplier</b> dabao. Naam zaroor daalo, phone aur address daal do toh baad me kaam aayega. Phone daala hai toh <b>📞 Call</b> aur <b>💬 WhatsApp</b> ke button apne aap aa jayenge. Ek hi naam dobara banane jaoge toh app pehle poochhega, taaki hisaab do jagah na bat jaye.</div></div>
            <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Supplier zyada hai toh upar <b>🔍</b> me naam ya phone likh ke dhoondho.</div></div>
            <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Har supplier ke dabbe me hisaab dikhega. <b>Laal</b> matlab dena bacha hai, <b>hara</b> matlab hisaab saaf hai, <b>neela</b> matlab advance diya hai. Neeche likha hoga kul maal kitna liya aur kul diya kitna.</div></div>
            <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💬 WhatsApp</b> dabane se supplier ko message taiyaar milega ki kitna dena bacha hai.</div></div>

            <div className="guide-head">📦 Maal Liya Toh (Purchase)</div>
            <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Supplier ke dabbe me <b>📦 Maal / Payment</b> dabao, neeche khul jayega. Dusra supplier khologe toh pehle wali rakam saaf ho jayegi, galat jagah save nahi hogi.</div></div>
            <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Bill No</b> hai toh daal do, nahi hai toh khaali chhod do. <b>Kya liya</b> me likh do jaise "Maal ka naam, ginti ke saath".</div></div>
            <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Maal ki Keemat</b> poori likho, jitne ka bill hai. <b>Abhi kitna diya</b> me utna likho jitna usi time de diya. Kuch nahi diya toh khaali chhod do. Diya hua keemat se zyada likha toh app rok dega. Neeche likha aayega dena kitna badhega.</div></div>
            <div className="guide-step"><div className="guide-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💰 Diya hua paisa kaise diya</b> ye bhi chuno, Cash ya UPI. UPI chuna toh galla kam nahi dikhega, kyunki paisa bank se gaya hai.</div></div>
            <div className="guide-step"><div className="guide-num">12</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📅 Bill ki Tareekh</b> aaj ki apne aap aayegi. Purana bill aaj daal rahe ho toh usi ki tareekh chuno, warna is mahine ka munafa kam aur purane mahine ka zyada dikhega.</div></div>
            <div className="guide-step"><div className="guide-num green-num">13</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📦 Stock bhi badhana hai?</b> wala hara dabba. Ek saaman aaya hai toh use dhoondh ke <b>tap</b> karo, phir likho kitna aaya. Neeche dikh jayega stock kitne se kitna ho jayega. Save karte hi stock badh jayega.</div></div>
            <div className="guide-step"><div className="guide-num green-num">14</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Kharid daam ausat hoga.</b> Pehle 10 kilo ₹80 wala pada hai aur 10 kilo ₹100 wala aaya, toh daam ₹90 ho jayega. Isse pada maal ₹1,800 ka gina jayega, asal jitna hai utna hi, aur munafa sahi rahega. Bill me aur saaman bhi hai toh ye hisaab galat hoga, tab tick hata do.</div></div>
            <div className="guide-step"><div className="guide-num green-num">15</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Bahut saaman ek saath aaya hai toh hara dabba <b>khaali chhod do</b>. Sirf keemat daal ke save kar do, aur stock Stock page se badha lena. Saaman list me nahi mil raha toh wo abhi Stock me bana hi nahi hai, pehle waha banao.</div></div>
            <div className="guide-step"><div className="guide-num">16</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>✅ Purchase Save Karo</b> dabate hi teen kaam honge: supplier ka dena badh jayega, Profit me keemat kat jayegi, aur saaman chuna tha toh stock aur kharid daam badal jayega.</div></div>

            <div className="guide-head">💵 Paisa Diya Toh (Payment)</div>
            <div className="guide-step"><div className="guide-num">17</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Baad me supplier ko paisa do toh <b>💵 Paisa Diya</b> wale khane me rakam, <b>Cash ya UPI</b> aur tareekh daal ke <b>✅ Diya</b> dabao. Dena bacha ghat jayega. Dena se zyada de rahe ho toh app pehle poochhega, kyunki bacha hua advance ban jayega.</div></div>
            <div className="guide-step"><div className="guide-num">18</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Ek baat samajh lo: <b>payment dene se Profit nahi badalta.</b> Maal ki keemat Purchase dalte hi kat gayi thi. Payment sirf dena ghatata hai.</div></div>
            <div className="guide-step"><div className="guide-num">19</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Cash diya hai toh raat ko <b>💵 Cash Milan</b> me galla apne aap kam dikhega. UPI se diya hai toh galla kam nahi hoga, kyunki paisa bank se gaya hai. Isliye Cash ya UPI sahi chunna.</div></div>

            <div className="guide-head">🧾 Hisaab Aur Galti Sudharna</div>
            <div className="guide-step"><div className="guide-num">20</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Neeche <b>🧾 Hisaab</b> me saara liya diya dikhega. <b>Baingani</b> matlab maal liya, <b>hara</b> matlab paisa diya. Stock badhaya tha toh <b>📦 Stock +50</b> likha aayega, UPI se diya tha toh <b>📱</b> likha aayega.</div></div>
            <div className="guide-step"><div className="guide-num">21</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Galat Purchase dal gaya toh uske saamne <b>🗑️</b> dabao. App pehle bata dega ki Profit se kitna hatega aur stock kitna ghatega. Haan karte hi teeno jagah se hat jayega aur kharid daam ausat se wapas ho jayega. Purane mahine ka Purchase delete kiya toh us mahine ka save wala pada maal bhi apne aap ghat jayega, taaki us mahine ka munafa galat na dikhe.</div></div>
            <div className="guide-step"><div className="guide-num">22</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Galat payment dal gaya toh uske saamne bhi <b>🗑️</b> hai. Delete karte hi dena utna badh jayega.</div></div>
            <div className="guide-step"><div className="guide-num">23</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Hisaab wala supplier <b>delete nahi hoga</b>, app rok dega. Pehle uske saare Purchase aur Payment delete karo, tab hatega. Aise hi hata dene se Profit me uska maal pada reh jata tha.</div></div>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Paanch baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Maal aate hi Purchase daal do, chahe paisa diya ho ya na diya ho. Nahi dala toh Profit zyada dikhega aur dena bhi nahi dikhega.<br />
                2. <b>Keemat poori</b> likho, diya hua alag khane me, aur Cash ya UPI sahi chuno.<br />
                3. Purana bill hai toh <b>tareekh</b> usi ki daalo.<br />
                4. Wahi maal <b>Kharcha page par dobara mat dalna</b>. Purchase se Profit me pehle hi chala gaya hai.<br />
                5. Galti ho jaye toh Purchase ya payment delete kar do, hisaab apne aap theek ho jayega.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
