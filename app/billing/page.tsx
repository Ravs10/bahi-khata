'use client'
import { useEffect, useRef, useState } from 'react'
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
  // ⭐ Cash aur Credit ke saath UPI bhi
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'udhaar'>('cash')
  const [lastBill, setLastBill] = useState<any>(null)
  const [discount, setDiscount] = useState('')
  const [tab, setTab] = useState<'add' | 'cart' | 'history'>('add')
  const [visibleCount, setVisibleCount] = useState(30)
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [shopPhone, setShopPhone] = useState('')
  const [shopAddress, setShopAddress] = useState('')
  const [shopOwner, setShopOwner] = useState('')
  // ⭐ Dukaan ki UPI ID, bill par apne aap aayegi
  const [shopUpi, setShopUpi] = useState('')
  const [sharing, setSharing] = useState(false)
  const [upiPaid, setUpiPaid] = useState(false)
  // ⭐ QR kitne ka bane: sirf is bill ka, ya kul baki ka
  const [qrMode, setQrMode] = useState<'bill' | 'total'>('bill')
  const [paidAmt, setPaidAmt] = useState(0)
  // ⭐ User Guide khula hai ya band
  const [showGuide, setShowGuide] = useState(false)
  // ⭐ NAYA - Return / Exchange
  const [showReturn, setShowReturn] = useState(false)
  const [retProduct, setRetProduct] = useState('')
  const [retQty, setRetQty] = useState('1')
  const [retMode, setRetMode] = useState<'cash' | 'udhaar' | 'exchange'>('udhaar')
  const [retSahi, setRetSahi] = useState(true)
  const [retSearch, setRetSearch] = useState('')
  const billRef = useRef<HTMLDivElement>(null)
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
      setShopUpi(shopData.upi_id || '')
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
  // ⭐ UPI me bill pehle udhaar likha jayega, paise aane par jama hoga
  const cashPart = payMode === 'cash' ? total : payMode === 'udhaar' ? Math.min(total, Math.max(0, Number(cashPaid) || 0)) : 0
  const creditPart = payMode === 'cash' ? 0 : total - cashPart
  const newBaki = payMode === 'cash' ? bal.baki : bal.baki + creditPart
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

  // ⭐ QR ki rakam, chune hue hisaab se
  function qrAmount(bill: any) {
    if (!bill) return 0
    const kulBaki = Number(bill.newBaki || 0)
    return qrMode === 'bill' ? Math.min(Number(bill.total || 0), kulBaki) : kulBaki
  }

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
    if ((payMode === 'udhaar' || payMode === 'upi') && !selectedCustomer && !hasWalkInInfo) return alert('Udhaar / UPI ke liye Customer chuno, ya upar Naam-Number bhar do')
    if (payMode === 'udhaar' && (Number(cashPaid) || 0) > total) return alert(`Cash ₹${cashPaid} Bill ₹${total} se zyada hai! Cash kam daalo ya Cash Mode chuno.`)
    if (payMode === 'upi' && !shopUpi) return alert('📷 Dukaan ki UPI ID abhi daali nahi hai. Shop Setup me jaake UPI ID daal do, phir QR banega.')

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
    const finalNewBaki = payMode === 'cash' ? oldBaki : oldBaki + creditPart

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
        : payMode === 'upi'
          ? `Credit Bill (UPI Pending) - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
          : `Credit Bill - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const { error } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: payMode === 'cash' ? 'jama' : 'udhaar', amount: total, note }])
      if (error) return alert(error.message)
    }
    for (const item of cart) {
      const prod = products.find((p: any) => p.id === item.id)
      if (prod) await supabase.from('products').update({ stock: Math.max(0, Number(prod.stock) - Number(item.qty)) }).eq('id', item.id).eq('shop_id', shopId)
    }
    await logActivity('Bill Banaya', `${payMode === 'cash' ? 'Cash' : payMode === 'upi' ? 'UPI Pending' : creditPart > 0 && cashPart > 0 ? `Partial - Cash ₹${cashPart} + Credit ₹${creditPart}` : 'Credit'} Bill - ₹${total} - ${custName} - ${itemsText.slice(0, 100)}`)
    const bill = { id: 'B' + Date.now().toString().slice(-6), date: new Date(), customer: custName, phone: custPhone, custId, items: [...cart], total, subtotal, discount: disc, mode: payMode, cashPart, creditPart, oldBaki, newBaki: finalNewBaki, shopName, shopPhone, shopAddress, shopUpi }
    setLastBill(bill); setUpiPaid(false); setPaidAmt(0)
    // ⭐ UPI bill par pehle "Sirf Aaj Ka", Credit bill par pehle "Kul Baki"
    setQrMode(payMode === 'upi' ? 'bill' : 'total')
    setCart([]); setDiscount(''); setCashPaid(''); setTab('cart'); load()
    alert(payMode === 'upi' ? `📷 Bill Ban Gaya - ₹${total} - Ab QR scan karwao` : payMode === 'udhaar' && cashPart > 0 && creditPart > 0 ? `✅ Bill Saved - Total ₹${total} (Cash ₹${cashPart} + Udhaar ₹${creditPart})` : `✅ Bill Saved - ₹${total}`)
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
    const sUpi = lastBill.shopUpi || shopUpi

    const payLine = upiPaid
      ? `Payment: UPI ✅ PAID ₹${paidAmt || lastBill.total}`
      : lastBill.mode === 'upi'
        ? `Payment: UPI 📷 Paise Baki ₹${lastBill.total}`
        : lastBill.mode === 'udhaar' && lastBill.cashPart > 0 && lastBill.creditPart > 0
          ? `💵 Cash Diya: ₹${lastBill.cashPart}\n🔴 Is Bill ka Udhaar: ₹${lastBill.creditPart}`
          : lastBill.mode === 'cash' || lastBill.creditPart === 0
            ? 'Payment: Cash ✅'
            : `Payment: Udhaar 🔴 ₹${lastBill.total}`

    const bakiLine = lastBill.customer !== 'Walk-in Customer'
      ? `\n----------------------\nPurana Baki: ₹${lastBill.oldBaki || 0}\n*Kul Dena Hai: ₹${lastBill.newBaki || 0}*`
      : ''

    // ⭐ Chuni hui rakam hi jayegi
    const qrAmt = qrAmount(lastBill)
    const upiLine = sUpi && qrAmt > 0 && !upiPaid
      ? `\n📷 UPI par ₹${qrAmt} bhej do${qrMode === 'bill' && qrAmt < Number(lastBill.newBaki || 0) ? ' (sirf is bill ka)' : ''}: ${sUpi}\n`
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
${upiLine}
Thank You! 🙏
${sPhone ? `Koi dikkat ho toh call karo: ${sPhone}` : ''}`

    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  // ⭐ Bill ki tasveer bana ke Share karo (WhatsApp par seedha jayegi)
  async function shareBillImage() {
    if (!lastBill || !billRef.current) return
    setSharing(true)
    try {
      const html2canvas = (await import('html2canvas')).default
      const canvas = await html2canvas(billRef.current, { scale: 2, backgroundColor: '#ffffff', useCORS: true })
      const blob: Blob | null = await new Promise(res => canvas.toBlob(res, 'image/png'))
      if (!blob) throw new Error('Tasveer nahi bani')
      const file = new File([blob], `Bill-${lastBill.id}.png`, { type: 'image/png' })
      const nav: any = navigator
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: `Bill ${lastBill.id}`, text: `${lastBill.shopName || shopName} - Bill ₹${lastBill.total}` })
      } else {
        // Laptop par share nahi hota - tasveer download kar do aur WhatsApp khol do
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = `Bill-${lastBill.id}.png`; a.click()
        URL.revokeObjectURL(url)
        alert('📥 Bill ki tasveer download ho gayi. Ab WhatsApp khul raha hai, waha ye tasveer laga ke bhej do.')
        sendWhatsApp()
      }
    } catch (e: any) {
      if (e?.name !== 'AbortError') alert('Share nahi hua: ' + (e?.message || e))
    }
    setSharing(false)
  }

  // ⭐ UPI ke paise aa gaye, utna hi jama karo jitna QR ka tha
  async function confirmUpiPaid() {
    if (!lastBill || upiPaid) return
    const kulBaki = Number(lastBill.newBaki || 0)
    const amt = qrAmount(lastBill)
    if (amt <= 0) return alert('Dena kuch bacha hi nahi hai')
    if (!confirm(`₹${amt} UPI se aa gaye? Pakka?\n\n${qrMode === 'bill' ? 'Sirf is bill ka' : 'Purana baki milake kul'}`)) return
    const shopId = getCurrentShopId()
    const ownerId = effOwnerId || (await getEffectiveOwnerId())
    // ⚠️ Note me "bill" shabd mat likhna, warna app ise Cash Sale maan lega aur baki nahi ghatega
    const { error } = await supabase.from('ledger').insert([{
      customer_id: lastBill.custId || null, shop_id: shopId, owner_id: ownerId,
      type: 'jama', amount: amt, note: `UPI Jama - ${lastBill.id}${qrMode === 'total' ? ' (Kul Baki)' : ''}`
    }])
    if (error) return alert(error.message)
    await logActivity('UPI Paise Aaye', `₹${amt} - ${lastBill.customer} - ${lastBill.id}`)
    setUpiPaid(true)
    setPaidAmt(amt)
    setLastBill({ ...lastBill, newBaki: Math.max(0, kulBaki - amt) })
    load()
    alert(`✅ ₹${amt} Jama Ho Gaye - Ab bill WhatsApp par bhej do`)
  }

  // ⭐ NAYA - Maal wapas aaya / Return / Exchange
  async function doReturn() {
    if (imp) return alert('👁️ Impersonate me Return nahi kar sakte')
    const prod = products.find((p: any) => p.id === retProduct)
    if (!prod) return alert('Pehle saaman chuno jo wapas aaya hai')
    const qty = Number(retQty) || 0
    if (qty <= 0) return alert('Kitna wapas aaya, wo likho')
    const amt = Number(prod.price) * qty
    if (retMode === 'udhaar' && !selectedCustomer && !existingByPhone) return alert('Udhaar ghatane ke liye pehle upar graahak chuno')
    const naam = selectedCustomer?.name || existingByPhone?.name || waName.trim() || 'Walk-in Customer'
    const bakiAbhi = selectedCustomer ? bal.baki : existingByPhone ? custBalance(existingByPhone.id).baki : 0
    if (retMode === 'udhaar' && amt > bakiAbhi) {
      if (!confirm(`⚠️ ${naam} ka baki sirf ₹${bakiAbhi} hai aur return ₹${amt} ka hai.\n\nUdhaar ghatane se baki ulta ho jayega, matlab tumhe use ₹${amt - bakiAbhi} dene hai.\n\nPakka karu?`)) return
    }
    if (!confirm(`↩️ ${prod.name} x${qty} = ₹${amt} wapas?\n\n${retMode === 'cash' ? '💵 Cash wapas doge' : retMode === 'udhaar' ? `🔴 ${naam} ka udhaar ₹${amt} ghat jayega` : '🔄 Maal badal ke dusra doge'}\n${retSahi ? '📦 Stock badh jayega' : '🗑️ Maal kharab hai, stock nahi badhega'}`)) return

    const shopId = getCurrentShopId()
    const ownerId = effOwnerId || (await getEffectiveOwnerId())
    const custId = selectedCustomer?.id || existingByPhone?.id || null

    // Hisaab ki line
    // Udhaar return: jama likho, baki ghat jayega
    // Cash return: ulta cash bill likho, bikri ghat jayegi lekin baki nahi badlega
    // Exchange: rakam 0, sirf yaad ke liye
    const row = retMode === 'udhaar'
      ? { customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: amt, note: `Return Jama - ${prod.name} x${qty}` }
      : retMode === 'cash'
        ? { customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: -amt, note: `Return Cash Bill - ${prod.name} x${qty}` }
        : { customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: 0, note: `Return Exchange - ${prod.name} x${qty}` }

    const { error } = await supabase.from('ledger').insert([row])
    if (error) return alert(error.message)

    if (retSahi) {
      await supabase.from('products').update({ stock: Number(prod.stock) + qty }).eq('id', prod.id).eq('shop_id', shopId)
    }
    await logActivity('Maal Wapas Aaya', `${prod.name} x${qty} - ₹${amt} - ${retMode} - ${naam}`)
    alert(`✅ Return ho gaya - ${prod.name} x${qty} ₹${amt}${retSahi ? `\n📦 Stock ${prod.stock} → ${Number(prod.stock) + qty}` : '\n🗑️ Kharab maal, stock nahi badha'}${retMode === 'udhaar' ? `\n🔴 ${naam} ka baki ab ₹${bakiAbhi - amt}` : ''}`)
    setShowReturn(false); setRetProduct(''); setRetQty('1'); setRetSearch('')
    load()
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
        @keyframes popIn { 0% { opacity: 0; transform: scale(0.92) translateY(10px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes waPulse { 0%, 100% { box-shadow: 0 6px 18px rgba(37,211,102,0.4); } 50% { box-shadow: 0 10px 30px rgba(37,211,102,0.75); } }
        @keyframes qrGlow { 0%, 100% { box-shadow: 0 0 0 0 rgba(124,58,237,0.35); } 50% { box-shadow: 0 0 0 9px rgba(124,58,237,0); } }
        @keyframes floaty { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes badgePop { 0% { transform: scale(0); } 70% { transform: scale(1.3); } 100% { transform: scale(1); } }
        @keyframes returnGlow { 0%,100% { box-shadow: 0 0 0 0 rgba(234,88,12,0.35); } 50% { box-shadow: 0 0 0 8px rgba(234,88,12,0); } }
        @keyframes returnSlide { from { opacity:0; transform: translateY(-14px) scale(0.98); } to { opacity:1; transform: translateY(0) scale(1); } }

        .anim { animation: fadeUp 0.4s ease both; }
        .anim-1 { animation-delay: 0.05s; } .anim-2 { animation-delay: 0.12s; } .anim-3 { animation-delay: 0.19s; }
        .bill-pop { animation: popIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .floaty { display: inline-block; animation: floaty 3s ease-in-out infinite; }
        .badge-pop { animation: badgePop 0.35s ease both; }

        .tab-btn { cursor:pointer; transition: all 0.25s ease; }
        .tab-btn.active { background:#0f172a !important; color:#fff !important; }
        .tab-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.14); }
        .tab-btn:active { transform: scale(0.97); }

        .prod { transition: all 0.2s ease; cursor:pointer; animation: fadeUp 0.35s ease both; }
        .prod:hover { transform: translateY(-3px); box-shadow: 0 10px 22px rgba(0,0,0,0.14); }
        .prod:active { transform: scale(0.97); }

        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease; }
        .input:hover { border-color: #94a3b8; }
        .input:focus { border-color: #16a34a !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.18); transform: translateY(-1px); }

        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition: all 0.15s ease; }
        .small-btn:hover { filter: brightness(0.95); transform: translateY(-1px); }
        .small-btn:active { transform: scale(0.92); }

        .btn-hover { transition: transform 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease; cursor: pointer; }
        .btn-hover:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(0,0,0,0.22); }
        .btn-hover:active { transform: scale(0.96); }
        .wa-btn { animation: waPulse 2s ease-in-out infinite; }
        .qr-box { animation: qrGlow 2.2s ease-in-out infinite; border-radius: 14px; }
        .qr-choice { transition: all 0.2s ease; cursor: pointer; }
        .qr-choice:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(124,58,237,0.25); }
        .qr-choice:active { transform: scale(0.96); }
        .hist-row { transition: all 0.2s ease; }
        .hist-row:hover { filter: brightness(0.97); transform: translateX(3px); }
        .back-link { transition: all 0.2s ease; display: inline-block; }
        .back-link:hover { transform: translateX(-3px); color: #16a34a !important; }
        .card-hover { transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .card-hover:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.13); }

        .return-box { animation: returnSlide 0.4s cubic-bezier(0.34,1.56,0.64,1) both, returnGlow 2.4s ease-in-out infinite; }
        .return-btn { transition: all 0.2s ease; cursor: pointer; }
        .return-btn:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(234,88,12,0.35); }
        .return-btn:active { transform: scale(0.96); }
        .ret-choice { transition: all 0.2s ease; cursor: pointer; }
        .ret-choice:hover { transform: translateY(-2px) scale(1.02); box-shadow: 0 8px 18px rgba(0,0,0,0.16); }
        .ret-choice:active { transform: scale(0.95); }
        .ret-item { transition: all 0.2s ease; cursor: pointer; }
        .ret-item:hover { background: #fff7ed !important; transform: translateX(4px); border-color: #fdba74 !important; }
        .ret-item:active { transform: scale(0.98); }

        .prod-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px; }
        .walkin-2 { display:grid; grid-template-columns:1fr; gap:8px; }

        .guide-step { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px dashed #e2e8f0; transition: background 0.2s ease, padding-left 0.2s ease; border-radius: 8px; }
        .guide-step:hover { background: #f8fafc; padding-left: 8px; }
        .guide-num { flex-shrink: 0; width: 30px; height: 30px; border-radius: 50%; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 14px; transition: transform 0.2s ease, background 0.2s ease; }
        .guide-step:hover .guide-num { transform: scale(1.15) rotate(-6deg); background: #16a34a; }
        .guide-num.upi-num { background: #7c3aed; }
        .guide-step:hover .guide-num.upi-num { background: #5b21b6; }
        .guide-num.ret-num { background: #ea580c; }
        .guide-step:hover .guide-num.ret-num { background: #c2410c; }
        .guide-head { font-size: 15px; font-weight: bold; margin: 18px 0 2px; color: #0f172a; }

        @media (min-width: 600px) { .walkin-2 { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 768px) { .page-wrap { padding: 24px; padding-bottom:90px; } .prod-grid { grid-template-columns: repeat(3,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; padding-bottom:32px; } .prod-grid { grid-template-columns: repeat(4,1fr); } }
        @media print { body * { visibility: hidden; } .print-bill, .print-bill * { visibility: visible; } .print-bill { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; } .no-print { display: none !important; } }
      `}</style>

      {imp && (
        <div className="no-print anim" style={{ background: '#dc2626', color: '#fff', padding: 12, borderRadius: 10, marginBottom: 12, textAlign: 'center', fontWeight: 'bold' }}>
          👁️ TU AB {impOwner} KI DUKAAN DEKH RAHA HAI - Sirf Dekh sakta hai - Bill nahi kaat sakta!
          <button onClick={() => stopImpersonate()} className="btn-hover" style={{ background: '#fff', color: '#dc2626', border: 'none', padding: '8px 14px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', marginLeft: 10 }}>↩️ Wapas Super Admin pe Jao</button>
        </div>
      )}

      <div className="no-print anim">
        <a href="/" className="back-link" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}><span className="floaty">🧾</span> Billing - {shopName}</h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>{shopAddress}{shopAddress && shopPhone ? ' • ' : ''}{shopPhone ? `📞 ${shopPhone}` : ''}{shopUpi ? ` • 📷 ${shopUpi}` : ''}</p>
        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Step 1: Customer Chuno → Step 2: Product Add Karo → Step 3: Cart me Bill Banao</p>
      </div>

      <div className="no-print anim anim-1 card-hover" style={{ background: '#fff', padding: 14, borderRadius: 14, marginTop: 12, display: 'grid', gap: 10 }}>
        <label style={{ fontSize: 13, fontWeight: 'bold' }}>Step 1 - Customer Select Karo:</label>
        <select value={selectedCustomer?.id || ''} onChange={e => selectCustomer(customers.find((c: any) => c.id === e.target.value) || null)} className="input">
          <option value="">Walk-in Customer (No Name) - {walkInCount} Bills</option>
          {customers.map((c: any) => { const b = custBalance(c.id); return <option key={c.id} value={c.id}>{c.name} - {c.phone || 'No Phone'} - Baki ₹{b.baki}</option> })}
        </select>

        {/* ⭐ Walk-in ka Naam-Number, bill se pehle, dono optional */}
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
              <p className="slide-up" style={{ margin: '10px 0 0', fontSize: 12.5, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 10px', borderRadius: 9 }}>
                ℹ️ Ye number <b>{existingByPhone.name}</b> ka hai, jo pehle se customer hai. Bill usi ke naam par katega, purana baki ₹{custBalance(existingByPhone.id).baki} hai.
              </p>
            )}
            {hasWalkInInfo && !existingByPhone && (
              <p className="slide-up" style={{ margin: '10px 0 0', fontSize: 12.5, color: '#166534' }}>
                ✅ Bill katte hi ye naya Customer ban jayega{waPhone.length === 10 ? ' aur bill WhatsApp par bhej sakoge' : ''}
              </p>
            )}
            {waPhone && waPhone.length !== 10 && (
              <p className="slide-up" style={{ margin: '10px 0 0', fontSize: 12.5, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Number 10 ank ka daalo, ya khaali chhod do</p>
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

      <div className="no-print anim anim-2" style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button onClick={() => setTab('add')} className={`tab-btn ${tab === 'add' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📦 1. Add Products<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>Total Stock List</small></button>
        <button onClick={() => setTab('cart')} className={`tab-btn ${tab === 'cart' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: tab === 'cart' ? '#0f172a' : '#fff', fontWeight: 'bold', position: 'relative' }}>🛒 2. Cart & Bill<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>{cart.length} Items - ₹{total}</small>{cart.length > 0 && <span className="badge-pop" style={{ position: 'absolute', top: -6, right: -2, background: '#dc2626', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 20 }}>{cart.length}</span>}</button>
        <button onClick={() => setTab('history')} className={`tab-btn ${tab === 'history' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📜 3. Purchase History<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>{selectedCustomer ? `${selectedCustomer.name} (${history.length})` : `Walk-in (${history.length})`}</small></button>
      </div>

      {/* ⭐ NAYA - Return / Exchange */}
      <button onClick={() => setShowReturn(!showReturn)} className="no-print return-btn anim anim-2" style={{ width: '100%', marginTop: 10, background: showReturn ? '#ea580c' : '#fff', color: showReturn ? '#fff' : '#ea580c', padding: 13, borderRadius: 12, border: '1px solid #fed7aa', fontWeight: 'bold', fontSize: 14 }}>
        ↩️ Maal Wapas Aaya / Badalna Hai {showReturn ? '▲' : '▼'}
      </button>

      {showReturn && (
        <div className="no-print return-box" style={{ background: 'linear-gradient(135deg,#fff7ed,#ffedd5)', border: '1px solid #fed7aa', padding: 16, borderRadius: 14, marginTop: 10 }}>
          <h3 style={{ margin: '0 0 4px' }}>↩️ Return / Exchange</h3>
          <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#64748b', lineHeight: 1.65 }}>
            Graahak: <b>{selectedCustomer?.name || existingByPhone?.name || waName.trim() || 'Walk-in Customer'}</b>
            {selectedCustomer ? ` • Baki ₹${bal.baki}` : existingByPhone ? ` • Baki ₹${custBalance(existingByPhone.id).baki}` : ' • Udhaar ghatana hai toh pehle upar graahak chuno'}
          </p>

          <input
            className="input"
            placeholder="🔍 Wapas aaya saaman dhoondho..."
            value={retSearch}
            onChange={e => setRetSearch(e.target.value)}
          />
          <div style={{ display: 'grid', gap: 6, marginTop: 8, maxHeight: 220, overflowY: 'auto' }}>
            {products
              .filter((p: any) => p.name.toLowerCase().includes(retSearch.toLowerCase()))
              .slice(0, 30)
              .map((p: any) => (
                <div
                  key={p.id}
                  onClick={() => setRetProduct(p.id)}
                  className="ret-item"
                  style={{
                    display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center',
                    background: retProduct === p.id ? '#ffedd5' : '#fff',
                    border: `2px solid ${retProduct === p.id ? '#ea580c' : '#e2e8f0'}`,
                    padding: '10px 12px', borderRadius: 10, fontSize: 13.5
                  }}
                >
                  <span><b>{retProduct === p.id ? '✅ ' : ''}{p.name}</b> <small style={{ color: '#64748b' }}>Stock {p.stock}</small></span>
                  <b style={{ color: '#dc2626', flexShrink: 0 }}>₹{p.price}</b>
                </div>
              ))}
            {products.filter((p: any) => p.name.toLowerCase().includes(retSearch.toLowerCase())).length === 0 && (
              <p style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', margin: '8px 0' }}>Aisa saaman nahi mila</p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 'bold' }}>Kitna wapas?</span>
            <button onClick={() => setRetQty(String(Math.max(1, (Number(retQty) || 1) - 1)))} className="small-btn" style={{ width: 36, height: 36, background: '#fee2e2', color: '#dc2626', fontSize: 18 }}>−</button>
            <input type="number" value={retQty} onChange={e => setRetQty(e.target.value)} className="input" style={{ width: 80, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }} />
            <button onClick={() => setRetQty(String((Number(retQty) || 0) + 1))} className="small-btn" style={{ width: 36, height: 36, background: '#dcfce7', color: '#16a34a', fontSize: 18 }}>+</button>
            {retProduct && (
              <b className="slide-up" style={{ color: '#ea580c', fontSize: 16 }}>
                = ₹{Number(products.find((p: any) => p.id === retProduct)?.price || 0) * (Number(retQty) || 0)}
              </b>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button onClick={() => setRetMode('cash')} className="ret-choice" style={{ flex: 1, minWidth: 100, padding: 12, borderRadius: 10, border: '1px solid #ddd', fontWeight: 'bold', background: retMode === 'cash' ? '#16a34a' : '#fff', color: retMode === 'cash' ? '#fff' : '#000' }}>💵 Cash Wapas</button>
            <button onClick={() => setRetMode('udhaar')} className="ret-choice" style={{ flex: 1, minWidth: 100, padding: 12, borderRadius: 10, border: '1px solid #ddd', fontWeight: 'bold', background: retMode === 'udhaar' ? '#dc2626' : '#fff', color: retMode === 'udhaar' ? '#fff' : '#000' }}>🔴 Udhaar Ghatao</button>
            <button onClick={() => setRetMode('exchange')} className="ret-choice" style={{ flex: 1, minWidth: 100, padding: 12, borderRadius: 10, border: '1px solid #ddd', fontWeight: 'bold', background: retMode === 'exchange' ? '#0f172a' : '#fff', color: retMode === 'exchange' ? '#fff' : '#000' }}>🔄 Badal Do</button>
          </div>
          <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#64748b', lineHeight: 1.6 }}>
            {retMode === 'cash' ? '💵 Graahak ko cash wapas doge. Aaj ki cash bikri ghat jayegi, galla mil jayega.' : retMode === 'udhaar' ? '🔴 Graahak ka udhaar ghat jayega. Cash nahi jayega.' : '🔄 Maal badal ke dusra doge. Paise ka hisaab nahi badlega, sirf stock badhega.'}
          </p>

          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12, fontSize: 13.5, cursor: 'pointer' }}>
            <input type="checkbox" checked={retSahi} onChange={e => setRetSahi(e.target.checked)} style={{ width: 19, height: 19 }} />
            Maal sahi hai, dobara bik sakta hai (stock badhega)
          </label>
          {!retSahi && <p className="slide-up" style={{ margin: '6px 0 0', fontSize: 12.5, color: '#dc2626', fontWeight: 'bold' }}>🗑️ Kharab maal hai, stock nahi badhega, sirf hisaab katega</p>}

          <button onClick={doReturn} className="return-btn" style={{ width: '100%', marginTop: 14, background: '#ea580c', color: '#fff', padding: 15, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15 }}>
            ↩️ Return Pakka Karo
          </button>
        </div>
      )}
            {tab === 'add' && (
        <div className="no-print anim" style={{ marginTop: 12 }}>
          <input className="input" placeholder="🔍 Search from Total Stock List..." value={search} onChange={e => setSearch(e.target.value)} />
          <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0' }}>Step 2 - Yaha se jo Grahak ne abhi kharida hai, usko tap karke Cart me add karo.</p>
          <div className="prod-grid">
            {filteredProducts.map((p: any, idx: number) => {
              const isOut = Number(p.stock) <= 0
              const isLow = Number(p.stock) > 0 && Number(p.stock) <= 5
              const inCart = cart.find((x: any) => x.id === p.id)?.qty || 0
              return (
                <div key={p.id} onClick={() => addToCart(p)} className="prod" style={{ animationDelay: `${Math.min(idx, 12) * 0.03}s`, background: isOut ? '#fef2f2' : isLow ? '#fffbeb' : '#fff', padding: 12, borderRadius: 12, border: `2px solid ${isOut || isLow ? '#dc2626' : '#e2e8f0'}`, borderLeft: `5px solid ${isOut ? '#dc2626' : isLow ? '#f59e0b' : '#16a34a'}`, opacity: isOut ? 0.6 : 1, position: 'relative' }}>
                  {inCart > 0 && <span className="badge-pop" style={{ position: 'absolute', top: -6, right: -6, background: '#16a34a', color: '#fff', fontSize: 11, fontWeight: 'bold', padding: '3px 8px', borderRadius: 20 }}>✓ In Cart: {inCart}</span>}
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
        <div className="no-print anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12 }}>
          <h3 style={{ margin: '0 0 4px' }}>🛒 Cart & Bill - {selectedCustomer?.name || waName.trim() || 'Walk-in Customer'}</h3>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Yaha sirf wahi Product dikhenge jo tumne Cart me add kiye hai.</p>
          {cart.length === 0 && <div style={{ textAlign: 'center', padding: 20 }}><p style={{ color: '#94a3b8' }}>Cart is empty.</p><button onClick={() => setTab('add')} className="btn-hover" style={{ background: '#0f172a', color: '#fff', padding: '11px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>← Go to Add Products</button></div>}
          {cart.map((x: any) => (
            <div key={x.id} className="slide-up" style={{ padding: '12px 0', borderBottom: '1px solid #f1f5f9' }}>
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
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}><span style={{ fontSize: 13 }}>Discount ₹</span><input type="number" placeholder="0" value={discount} onChange={e => setDiscount(e.target.value)} className="input" style={{ flex: 1, padding: '8px 10px' }} /></div>
              <h2 style={{ margin: '12px 0' }}>Total: ₹{total}</h2>
              {selectedCustomer && <p style={{ fontSize: 12, color: '#64748b' }}>Old Balance ₹{bal.baki} {payMode !== 'cash' ? `→ New Balance ₹${newBaki}` : '(Cash - Balance will NOT change)'}</p>}
              {!selectedCustomer && hasWalkInInfo && <p style={{ fontSize: 12, color: '#166534' }}>✅ {existingByPhone ? `${existingByPhone.name} ke naam par bill katega, purana baki ₹${custBalance(existingByPhone.id).baki}` : 'Naya Customer ban jayega aur bill usi ke naam par katega'}</p>}
              {!selectedCustomer && !hasWalkInInfo && <p style={{ fontSize: 12, color: '#64748b' }}>🚶 Walk-in Customer - Cash Bill, History me Walk-in me dikhega</p>}

              {/* ⭐ Cash, UPI, Credit - teeno */}
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => { setPayMode('cash'); setCashPaid('') }} className="btn-hover" style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'cash' ? '#16a34a' : '#fff', color: payMode === 'cash' ? '#fff' : '#000', fontWeight: 'bold' }}>💵 Cash</button>
                <button onClick={() => { setPayMode('upi'); setCashPaid('') }} className="btn-hover" style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'upi' ? '#7c3aed' : '#fff', color: payMode === 'upi' ? '#fff' : '#000', fontWeight: 'bold' }}>📷 UPI</button>
                <button onClick={() => setPayMode('udhaar')} className="btn-hover" style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'udhaar' ? '#dc2626' : '#fff', color: payMode === 'udhaar' ? '#fff' : '#000', fontWeight: 'bold' }}>🔴 Credit</button>
              </div>

              {payMode === 'upi' && (
                <div className="slide-up" style={{ background: 'linear-gradient(135deg,#f5f3ff,#ede9fe)', border: '1px solid #ddd6fe', borderRadius: 12, padding: 12, marginTop: 10, fontSize: 13, lineHeight: 1.6 }}>
                  📷 Bill katte hi <b>₹{total} ka QR</b> dikhega. Graahak scan karke paise de, phir <b>✅ Paise Aa Gaye</b> dabana. Paise na aaye toh bill udhaar me hi rahega, hisaab bigdega nahi.
                  {bal.baki > 0 && <div style={{ marginTop: 6 }}>Purana baki <b>₹{bal.baki}</b> hai. Bill ke neeche chun sakte ho ki QR <b>sirf aaj ke ₹{total}</b> ka bane ya <b>kul ₹{bal.baki + total}</b> ka.</div>}
                  {shopUpi
                    ? <div style={{ marginTop: 6, color: '#5b21b6', wordBreak: 'break-all' }}>UPI: <b>{shopUpi}</b></div>
                    : <div style={{ color: '#dc2626', fontWeight: 'bold', marginTop: 6 }}>⚠️ Dukaan ki UPI ID abhi daali nahi hai, QR nahi banega. Shop Setup me jaake daal do.</div>}
                </div>
              )}

              {payMode === 'udhaar' && (
                <div className="slide-up" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: 12, marginTop: 10 }}>
                  <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 8 }}>💵 Abhi Kitna Cash De Raha Hai? (Kuch Nahi Diya toh Khaali Chhodo)</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 14, fontWeight: 'bold' }}>Cash ₹</span>
                    <input type="number" placeholder="0" value={cashPaid} onChange={e => setCashPaid(e.target.value)} className="input" style={{ flex: 1, padding: '10px 12px', fontSize: 16, fontWeight: 'bold' }} />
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
                <button onClick={checkout} className="btn-hover" style={{ width: '100%', marginTop: 10, background: payMode === 'upi' ? '#7c3aed' : '#0f172a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>{payMode === 'upi' ? `📷 Bill Banao aur QR Dikhao - ₹${total}` : payMode === 'udhaar' && cashPart > 0 && creditPart > 0 ? `✅ Complete Bill - Cash ₹${cashPart} + Udhaar ₹${creditPart}` : `✅ Complete Bill - ₹${total} (${cart.length} Items)`}</button>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="no-print anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12 }}>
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
            const upiJama = String(h.note || '').startsWith('UPI Jama')
            const isReturn = String(h.note || '').startsWith('Return')
            return (
              <div key={h.id} className="hist-row" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '10px 8px', borderBottom: '1px solid #f1f5f9', background: isReturn ? '#fff7ed' : cash ? '#f0fdf4' : cred ? '#fef2f2' : upiJama ? '#f5f3ff' : 'transparent', borderRadius: 8 }}>
                <div style={{ minWidth: 0 }}><b style={{ color: h.type === 'udhaar' ? '#dc2626' : isReturn ? '#ea580c' : upiJama ? '#7c3aed' : '#16a34a' }}>{isReturn ? '↩️ Maal Wapas' : cash ? '💵 Cash Sale' : cred ? '🔴 Credit Sale' : upiJama ? '📷 UPI Jama' : h.type === 'udhaar' ? '🔴 Credit' : '🟢 Received (Old Due)'}</b><br /><small style={{ color: '#64748b' }}>{new Date(h.created_at).toLocaleDateString('en-IN')} {new Date(h.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small><br /><small>{h.note || ''}</small></div>
                <b style={{ color: h.type === 'udhaar' ? '#dc2626' : isReturn ? '#ea580c' : upiJama ? '#7c3aed' : '#16a34a', flexShrink: 0 }}>₹{h.amount}</b>
              </div>
            )
          })}
        </div>
      )}

      {lastBill && (
        <div style={{ marginTop: 14, display: 'grid', gap: 12 }}>
          <div ref={billRef} className="print-bill bill-pop" style={{ background: '#fff', padding: 20, borderRadius: 14, maxWidth: 400, margin: '0 auto', width: '100%' }}>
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

            {/* ⭐ UPI QR, rakam chuni hui */}
            {(lastBill.shopUpi || shopUpi) && (() => {
              const upi = lastBill.shopUpi || shopUpi
              const due = upiPaid ? 0 : qrAmount(lastBill)
              const upiLink = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(lastBill.shopName || shopName)}${due > 0 ? `&am=${Number(due).toFixed(2)}` : ''}&cu=INR`
              return (
                <div style={{ textAlign: 'center', marginTop: 12, borderTop: '1px dashed #cbd5e1', paddingTop: 12 }}>
                  {due > 0 ? (
                    <>
                      <div style={{ fontSize: 14, fontWeight: 'bold' }}>📷 Scan karke ₹{due} do</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{qrMode === 'bill' && due < Number(lastBill.newBaki || 0) ? 'Sirf is bill ka' : 'Purana baki milake kul'}</div>
                      <img
                        className="qr-box"
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=${encodeURIComponent(upiLink)}`}
                        alt="UPI QR"
                        crossOrigin="anonymous"
                        style={{ width: 180, height: 180, margin: '10px auto 6px', display: 'block', background: '#fff' }}
                      />
                      {due > 2000 && <div style={{ fontSize: 11.5, color: '#92400e', lineHeight: 1.6 }}>₹2,000 se zyada hai, camera se scan karo.<br />Tasveer se scan karne par nahi chalega.</div>}
                    </>
                  ) : (
                    <div style={{ fontSize: 15, fontWeight: 'bold', color: '#16a34a' }}>✅ Paise Mil Gaye{paidAmt ? ` ₹${paidAmt}` : ''}</div>
                  )}
                  <div style={{ fontSize: 12.5, color: '#334155', wordBreak: 'break-all', marginTop: 4 }}>UPI: <b>{upi}</b></div>
                </div>
              )
            })()}

            <p style={{ textAlign: 'center', fontSize: 12, marginTop: 12 }}>Payment: {upiPaid ? `UPI ✅ PAID ₹${paidAmt || lastBill.total}` : lastBill.mode === 'upi' ? 'UPI 📷 Paise Baki' : lastBill.mode === 'udhaar' && lastBill.cashPart > 0 && lastBill.creditPart > 0 ? 'Partial - Cash + Credit' : lastBill.mode === 'cash' || lastBill.creditPart === 0 ? 'Cash ✅' : 'Credit 🔴'}<br />Thank You! 🙏<br />{(lastBill.shopPhone || shopPhone) ? `📞 ${lastBill.shopPhone || shopPhone}` : ''}</p>
          </div>

          <div className="no-print slide-up" style={{ maxWidth: 400, margin: '0 auto', width: '100%', display: 'grid', gap: 10 }}>

            {/* ⭐ QR kitne ka bane, graahak chune */}
            {!upiPaid && (lastBill.shopUpi || shopUpi) && Number(lastBill.newBaki || 0) > Number(lastBill.total || 0) && (
              <div className="slide-up" style={{ background: 'linear-gradient(135deg,#f5f3ff,#ede9fe)', border: '1px solid #ddd6fe', padding: 12, borderRadius: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 'bold', marginBottom: 8 }}>📷 QR kitne ka banau?</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button onClick={() => setQrMode('bill')} className="qr-choice" style={{ padding: 12, borderRadius: 10, border: '1px solid #ddd', fontWeight: 'bold', fontSize: 13, background: qrMode === 'bill' ? '#7c3aed' : '#fff', color: qrMode === 'bill' ? '#fff' : '#0f172a' }}>
                    Sirf Aaj Ka<br />₹{lastBill.total}
                  </button>
                  <button onClick={() => setQrMode('total')} className="qr-choice" style={{ padding: 12, borderRadius: 10, border: '1px solid #ddd', fontWeight: 'bold', fontSize: 13, background: qrMode === 'total' ? '#7c3aed' : '#fff', color: qrMode === 'total' ? '#fff' : '#0f172a' }}>
                    Kul Baki<br />₹{lastBill.newBaki}
                  </button>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, lineHeight: 1.6 }}>
                  {qrMode === 'bill'
                    ? `Purana baki ₹${Number(lastBill.newBaki) - Number(lastBill.total)} waise hi rahega`
                    : 'Purana baki bhi kat jayega, hisaab saaf ho jayega'}
                </div>
              </div>
            )}

            {/* ⭐ UPI ke paise aaye ya nahi */}
            {lastBill.mode !== 'cash' && !upiPaid && Number(lastBill.newBaki || 0) > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button onClick={confirmUpiPaid} className="btn-hover" style={{ background: '#16a34a', color: '#fff', padding: 15, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 14 }}>
                  ✅ Paise Aa Gaye<br /><small>₹{qrAmount(lastBill)}</small>
                </button>
                <button onClick={() => alert('🔴 Theek hai, bill udhaar me hi rahega. QR wala bill WhatsApp par bhej do, graahak ghar se de dega.')} className="btn-hover" style={{ background: '#fff', color: '#dc2626', padding: 15, borderRadius: 12, border: '1px solid #fecaca', fontWeight: 'bold', fontSize: 14 }}>
                  ❌ Nahi Aaye, Udhaar
                </button>
              </div>
            )}
            {upiPaid && (
              <div className="slide-up" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', padding: 12, borderRadius: 12, textAlign: 'center', fontWeight: 'bold', fontSize: 14, lineHeight: 1.6 }}>
                ✅ UPI se ₹{paidAmt || lastBill.total} mil gaye, hisaab me jama ho gaya
                {Number(lastBill.newBaki || 0) > 0 && <><br /><small style={{ color: '#dc2626' }}>Ab bhi baki hai ₹{lastBill.newBaki}</small></>}
              </div>
            )}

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

            {/* ⭐ Bill ki tasveer share karo */}
            <button onClick={shareBillImage} disabled={sharing} className="btn-hover" style={{ background: '#0f172a', color: '#fff', padding: 16, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 16, opacity: sharing ? 0.6 : 1 }}>
              {sharing ? '⏳ Bill ki tasveer ban rahi hai...' : '📤 Bill Share Karo (Photo)'}
            </button>
            <button onClick={sendWhatsApp} className="btn-hover wa-btn" style={{ background: '#25D366', color: '#fff', padding: 16, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 16 }}>
              💬 WhatsApp par Bill Bhejo (Likha Hua)
            </button>
            <button onClick={printBill} className="btn-hover" style={{ background: '#334155', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold' }}>
              🖨️ Print Bill
            </button>
            <button
              onClick={() => { setLastBill(null); setUpiPaid(false); setPaidAmt(0); setWaName(''); setWaPhone(''); setTab('add') }}
              className="btn-hover"
              style={{ background: '#fff', color: '#0f172a', padding: 14, borderRadius: 12, border: '1px solid #ddd', fontWeight: 'bold' }}
            >
              ➕ Naya Bill Banao
            </button>
          </div>
        </div>
      )}

      {/* ⭐ User Guide, poora detail me */}
      <div className="no-print anim anim-3 card-hover" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Billing Page Ka User Guide - Sab Option Samjho</b>
          <button onClick={() => setShowGuide(!showGuide)} className="btn-hover" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>

            <div className="guide-head">👤 Step 1 - Graahak Chuno</div>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar wale dabbe se graahak chuno. Har naam ke saath uska number aur <b>baki</b> likha aata hai, taaki bill kaatne se pehle hi pata chal jaye kitna dena hai.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🚶 Walk-in Customer</b> matlab bina naam wala graahak. Aaya, saaman liya, cash diya, gaya. Uska bill Walk-in ki history me jayega.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Naya graahak hai?</b> Walk-in chune hue haal me hare dabbe me uska <b>naam aur WhatsApp number</b> daal do. Bill katte hi wo apne aap customer ban jayega, alag se add nahi karna padega. Graahak na bataye toh khaali chhod do, bill phir bhi katega.</div></div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Number daalte hi agar wo number <b>pehle se kisi customer ka</b> hai, toh peela dabba bata dega ki ye falane ka number hai aur purana baki itna hai. Bill usi purane customer ke naam par katega, naya nahi banega. Isse ek hi aadmi ke do hisaab nahi bante.</div></div>
            <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Graahak chunte hi neeche uska hisaab dikhega: <b>🔴 Old Balance</b> kitna hai, cash me kul kitna kharida, udhaar kitna liya, purana kitna jama kiya. Baki saaf hai toh hara likha aayega.</div></div>

            <div className="guide-head">📦 Step 2 - Saaman Add Karo</div>
            <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📦 1. Add Products</b> wale hisse me poora stock dikhta hai. Jo saaman graahak ne liya, us par <b>tap</b> karo, cart me chala jayega. Ek aur chahiye toh ek baar aur tap karo. Upar hare rang me likha aayega kitna cart me hai.</div></div>
            <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Saaman zyada hai toh upar <b>🔍 Search</b> me naam likho. Neeche <b>Load More</b> dabane se aur saaman dikhega.</div></div>
            <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Rang dekh ke samjho: <b>hara kinara</b> matlab stock theek hai, <b>peela aur ⚠️ LOW</b> matlab 5 ya usse kam bacha hai, <b>laal aur ❌ OUT</b> matlab khatam ho gaya, wo cart me nahi jayega.</div></div>

            <div className="guide-head">🛒 Step 3 - Cart Aur Bill</div>
            <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🛒 2. Cart & Bill</b> me sirf wahi saaman dikhega jo tumne add kiya hai. <b>−</b> aur <b>+</b> se ginti ghatao badhao, ya beech wale khane me seedha number likh do. Galat saaman aa gaya toh <b>✕ Remove</b> dabao. Stock se zyada ginti nahi jayegi, app rok dega.</div></div>
            <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Discount</b> dena hai toh rakam likh do, total apne aap ghat jayega. Bill par discount alag se dikhega, graahak ko lagega chhoot mili.</div></div>
            <div className="guide-step"><div className="guide-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Ab teen button hai, graahak kaise de raha hai wo chuno. <b>💵 Cash</b> matlab paise haath me mil gaye. <b>📷 UPI</b> matlab QR scan karke dega. <b>🔴 Credit</b> matlab udhaar jayega.</div></div>

            <div className="guide-head">💵 Cash Wala Bill</div>
            <div className="guide-step"><div className="guide-num">12</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Cash chuno aur <b>✅ Complete Bill</b> dabao. Stock ghat jayega aur bill ban jayega. Graahak ka purana baki <b>waise hi rahega</b>, cash bill se baki nahi ghat-ta. Ye jaan bujh ke hai, warna purana udhaar apne aap saaf ho jata.</div></div>

            <div className="guide-head">🔴 Credit (Udhaar) Wala Bill</div>
            <div className="guide-step"><div className="guide-num">13</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Credit chuno toh laal dabba khulega: <b>Abhi kitna cash de raha hai?</b> Kuch nahi diya toh khaali chhod do, poora udhaar chadh jayega. Aadha diya toh utna likh do, jaise bill ₹500 ka hai aur ₹200 diye, toh ₹200 cash aur ₹300 udhaar likha jayega. Neeche dono rakam alag alag dikhegi.</div></div>
            <div className="guide-step"><div className="guide-num">14</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Udhaar ke liye graahak ka naam hona zaroori hai. Walk-in par bina naam number ke udhaar nahi katega, app rok dega. Kyunki bina naam ke udhaar diya toh vasool kisse karoge.</div></div>

            <div className="guide-head">📷 UPI Aur QR Wala Bill</div>
            <div className="guide-step"><div className="guide-num upi-num">15</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📷 UPI</b> chuno aur <b>Bill Banao aur QR Dikhao</b> dabao. Bill ban jayega aur us par bada sa <b>QR</b> dikhega. Graahak apne phone ke camera ya GPay, PhonePe se scan karega, rakam aur naam pehle se bhara milega, use sirf PIN daalna hai.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">16</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Scan karne par graahak ko <b>tumhara asli naam</b> dikhega, dukaan ka naam nahi. Naam bank se aata hai, QR se nahi. Graahak ko pehle bata diya karo ki mera naam aayega, warna wo ruk jayega ki galat jagah ja raha hai.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">17</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>QR kitne ka banau?</b> Agar graahak ka purana baki hai toh bill ke neeche do button aayenge: <b>Sirf Aaj Ka</b> aur <b>Kul Baki</b>. Graahak bole aaj ka hi dunga, purana baad me, toh <b>Sirf Aaj Ka</b> dabao, QR utne ka ban jayega aur purana baki waise hi rahega. Poora dena chahe toh <b>Kul Baki</b> dabao, hisaab saaf ho jayega. UPI bill par pehle <b>Sirf Aaj Ka</b> chuna rehta hai, Credit bill par pehle <b>Kul Baki</b>.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">18</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Paise aa jaye toh tumhare phone par bank ka message aayega. Tab <b>✅ Paise Aa Gaye</b> dabao. Utna hi hisaab me jama hoga jitna QR ka tha, bill par <b>PAID</b> likh jayega aur QR gayab ho jayega. <b>Message dekhe bina ye button mat dabana.</b></div></div>
            <div className="guide-step"><div className="guide-num upi-num">19</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Paise na aaye, graahak bole baad me dunga, toh <b>❌ Nahi Aaye, Udhaar</b> dabao. Bill udhaar me hi rahega, hisaab bigdega nahi. QR wala bill WhatsApp par bhej do, ghar se de dega. Yehi is system ki sabse badi baat hai: <b>jab tak tum khud na dabao, app paise mile hue nahi manega.</b></div></div>
            <div className="guide-step"><div className="guide-num upi-num">20</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>₹2,000 se zyada</b> ka QR hai toh graahak ko <b>camera se</b> scan karwao. Bill ki tasveer gallery se utha ke scan karne par ₹2,000 se zyada nahi jata, app "invalid" bol deta hai. Bill par ye baat likhi bhi aayegi.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">21</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>UPI ID daali hi nahi hai toh QR nahi banega aur app bata dega. <b>Shop Setup</b> me jaake dukaan Edit karo aur baingani dabbe me apni UPI ID daal do, jaise <b>run4ravish@hdfcbank</b>. Ek baar daal di toh har bill par apne aap aayegi.</div></div>

            <div className="guide-head">↩️ Maal Wapas Aaye Toh</div>
            <div className="guide-step"><div className="guide-num ret-num">22</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Teen tab ke neeche <b>↩️ Maal Wapas Aaya / Badalna Hai</b> wala narangi button hai. Dabane se narangi dabba khulega. Pehle upar <b>graahak chun lena</b> agar udhaar ghatana hai, warna app rok dega.</div></div>
            <div className="guide-step"><div className="guide-num ret-num">23</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Saaman dhoondh ke us par <b>tap</b> karo, wo narangi ho jayega aur ✅ lag jayega. Phir <b>−</b> aur <b>+</b> se batao kitna wapas aaya. Saamne kul rakam dikh jayegi.</div></div>
            <div className="guide-step"><div className="guide-num ret-num">24</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Ab teen me se ek chuno. <b>💵 Cash Wapas</b> matlab graahak ko paise wapas diye, aaj ki cash bikri ghat jayegi taaki raat ko Cash Milan me galla mil jaye. <b>🔴 Udhaar Ghatao</b> matlab maal udhaar liya tha, ab uska baki ghat jayega. <b>🔄 Badal Do</b> matlab maal badal ke dusra diya, paise ka hisaab nahi badlega.</div></div>
            <div className="guide-step"><div className="guide-num ret-num">25</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Maal sahi hai</b> wala nishan laga rehne do toh <b>stock badh jayega</b>. Maal kharab hai, phata hai ya khula hai toh nishan hata do, stock nahi badhega, sirf hisaab katega. Kharab maal stock me chadha diya toh baad me bikega nahi aur stock galat dikhega.</div></div>
            <div className="guide-step"><div className="guide-num ret-num">26</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Graahak ka baki return se kam hai toh app pehle <b>chetavni</b> dega ki baki ulta ho jayega, matlab tumhe use paise dene hai. Soch ke haan karna.</div></div>
            <div className="guide-step"><div className="guide-num ret-num">27</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Badal ke dusra saaman diya hai toh us dusre saaman ka <b>bill alag se kaatna</b> padega, warna uska stock nahi ghatega. Return sirf wapas aaya maal sambhalta hai.</div></div>
            <div className="guide-step"><div className="guide-num ret-num">28</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>History me return <b>narangi rang</b> me <b>↩️ Maal Wapas</b> likha dikhega, taaki pata chale ye bikri nahi thi, maal wapas aaya tha.</div></div>

            <div className="guide-head">📤 Bill Bhejna</div>
            <div className="guide-step"><div className="guide-num">29</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📤 Bill Share Karo (Photo)</b> dabane se bill ki tasveer banegi aur phone ka share wala dabba khulega. WhatsApp chuno, graahak chuno, bhej do. QR bhi usi tasveer me hoga. Laptop par tasveer download ho jayegi.</div></div>
            <div className="guide-step"><div className="guide-num">30</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💬 WhatsApp par Bill Bhejo (Likha Hua)</b> se hisaab likha hua jayega, saaman, total, purana baki, kul dena hai, aur UPI ID bhi. Number nahi hai toh neeche khana aa jayega, waha daal ke bhej do.</div></div>
            <div className="guide-step"><div className="guide-num">31</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Paise milne ke baad</b> bill bhejna sahi hai, us par PAID likha jayega. Pehle bhej diya toh graahak ke paas baki wala bill jayega aur wo sochega paise dene hai, jabki de chuka hai. Udhaar wale me ulta hai, waha baki wala bill hi bhejna hai taaki use yaad rahe.</div></div>
            <div className="guide-step"><div className="guide-num">32</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🖨️ Print Bill</b> se sirf bill chhapega, poora page nahi. <b>➕ Naya Bill Banao</b> dabane se sab saaf hoke pehle hisse par aa jaoge.</div></div>

            <div className="guide-head">📜 History</div>
            <div className="guide-step"><div className="guide-num">33</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📜 3. Purchase History</b> me chune hue graahak ka poora hisaab dikhega, tareekh aur time ke saath. <b>Hara</b> matlab cash sale, <b>laal</b> matlab udhaar, <b>baingani</b> matlab UPI se jama hua, <b>narangi</b> matlab maal wapas aaya. Walk-in chuna hai toh bina naam walon ke bill dikhenge.</div></div>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Chhah baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Bill kaatne se pehle <b>graahak ka naam</b> dekh lo. Galat naam par kat gaya toh hisaab bigad jayega.<br />
                2. <b>✅ Paise Aa Gaye</b> tabhi dabao jab bank ka message aa jaye. Graahak ke kehne par mat dabana.<br />
                3. Cash bill se <b>purana baki nahi ghat-ta</b>. Purana lena hai toh alag se jama karo ya Kul Baki wala QR banao.<br />
                4. <b>₹2,000 se zyada</b> ka QR camera se scan karwao, tasveer se nahi chalega.<br />
                5. Apne hi phone se apni hi UPI par paise nahi jate, app rok deta hai. Test dusre ke phone se karo.<br />
                6. Maal wapas aaye toh <b>↩️ Return</b> se karo, jugaad se hisaab mat bigaado. Kharab maal ka stock mat badhao.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
