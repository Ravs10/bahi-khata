'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, getEffectiveOwnerId, isImpersonating, stopImpersonate, checkFeature, getMyRole, approvalBhejo } from '../../lib/shop'
import { logActivity } from '../../lib/activity'
// ⭐ NAYA - Poori app ka ek hi time niyam, India ke hisaab se
import { dikhaoTareekh, dikhaoTime } from '../../lib/ist'
import { shopTypeData } from '../../lib/shopType'

export default function huBilling() {
  const [products, setProducts] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [cart, setCart] = useState<any[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null)
  const [search, setSearch] = useState('')
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'udhaar' | 'cashupi'>('cash')
  const [lastBill, setLastBill] = useState<any>(null)
  const [discount, setDiscount] = useState('')
  const [tab, setTab] = useState<'add' | 'cart' | 'history'>('add')
  const [visibleCount, setVisibleCount] = useState(30)
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [shopPhone, setShopPhone] = useState('')
  const [shopAddress, setShopAddress] = useState('')
  const [shopOwner, setShopOwner] = useState('')
  const [shopUpi, setShopUpi] = useState('')
  const [shopType, setShopType] = useState('')
  const [sharing, setSharing] = useState(false)
  const [upiPaid, setUpiPaid] = useState(false)
  const [qrMode, setQrMode] = useState<'bill' | 'total' | 'custom'>('bill')
  const [customAmt, setCustomAmt] = useState('')
  const [paidAmt, setPaidAmt] = useState(0)
  const [showGuide, setShowGuide] = useState(false)
  const [showReturn, setShowReturn] = useState(false)
  const [retProduct, setRetProduct] = useState('')
  const [retQty, setRetQty] = useState('1')
  const [retMode, setRetMode] = useState<'cash' | 'udhaar' | 'exchange'>('udhaar')
  const [retSahi, setRetSahi] = useState(true)
  const [retSearch, setRetSearch] = useState('')
  const [cancelled, setCancelled] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [heldBills, setHeldBills] = useState<any[]>([])
  const billRef = useRef<HTMLDivElement>(null)
  const [imp, setImp] = useState(false)
  const [impOwner, setImpOwner] = useState('')
  const [effOwnerId, setEffOwnerId] = useState('')
  const [cashPaid, setCashPaid] = useState('')
  const [waPhone, setWaPhone] = useState('')
  const [waName, setWaName] = useState('')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [billBanRaha, setBillBanRaha] = useState(false)
  const [myRole, setMyRole] = useState('owner')
  const [scanning, setScanning] = useState(false)
  const [scanMsg, setScanMsg] = useState('')
  const [lastScanned, setLastScanned] = useState('')
  const scanVideoRef = useRef<any>(null)
  const scanStreamRef = useRef<any>(null)
  const scanRafRef = useRef<any>(null)
  const lastCodeRef = useRef<{ code: string; time: number }>({ code: '', time: 0 })
  const cartRef = useRef<any[]>([])
  useEffect(() => { cartRef.current = cart }, [cart])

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
      try {
        const saved = localStorage.getItem(`held_bills_${shopId}`)
        if (saved) setHeldBills(JSON.parse(saved))
      } catch (e) { }
    }
    const effId = await getEffectiveOwnerId()
    try { const my: any = await getMyRole(supabase); setMyRole(my.role || 'owner') } catch (e) { }
    setEffOwnerId(effId)
    const { data: shopData } = await supabase.from('shops').select('*').eq('id', shopId).single()
    if (shopData) {
      setShopName(shopData.shop_name || getCurrentShopName())
      setShopPhone(shopData.phone || '')
      setShopAddress(shopData.address || '')
      setShopOwner(shopData.owner_name || '')
      setShopUpi(shopData.upi_id || '')
      setShopType(shopData.shop_type || '')
    }
    const { data: p } = await supabase.from('products').select('*').eq('shop_id', shopId).order('name')
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId).order('name')
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setProducts(p || []); setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  // ⭐ NAYA - Kata hua bill phone me bacha ke rakho, page refresh ho jaye
  // toh bhi Cancel mil jaye. Warna bill haath se nikal jata tha.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`last_bill_${getCurrentShopId()}`)
      if (saved) {
        const b = JSON.parse(saved)
        if (b && !b.cancelled && Date.now() - new Date(b.date).getTime() < 86400000) {
          setLastBill({ ...b, date: new Date(b.date) })
        }
      }
    } catch (e) { }
  }, [])
  useEffect(() => {
    try {
      if (lastBill && !lastBill.purana) {
        localStorage.setItem(`last_bill_${getCurrentShopId()}`, JSON.stringify({ ...lastBill, cancelled }))
      }
    } catch (e) { }
  }, [lastBill, cancelled])

  // ⭐ Cash aur UPI bills ko note ke exact prefix/pattern se alag pehchano
  function isUpiBill(r: any) {
    const n = (r.note || '').toLowerCase()
    return r.type === 'jama' && n.startsWith('upi bill')
  }
  function isCashBill(r: any) {
    const n = (r.note || '').toLowerCase()
    return r.type === 'jama' && n.includes('cash bill')
  }
  function isPaidBill(r: any) { return isCashBill(r) || isUpiBill(r) }
  // ⭐ NAYA - UPI se kitna khareeda, sirf dikhane ke liye. Baki wala hisaab alag hai.
  function upiKhareed(rows: any[]) {
    const aaya = rows.filter((x: any) => isUpiBill(x) || String(x.note || '').toLowerCase().startsWith('upi jama')).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const ulta = rows.filter((x: any) => String(x.note || '').toLowerCase().startsWith('cancel upi')).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return aaya - ulta
  }
  function isCreditBill(r: any) {
    const n = (r.note || '').toLowerCase()
    return r.type === 'udhaar' && n.includes('bill')
  }
  function custBalance(cid: string) {
    const rows = ledger.filter((x: any) => x.customer_id === cid)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama' && !isPaidBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cash = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const upi = upiKhareed(rows)
    return { udhaar, jama, cashSales: cash, upiSales: upi, baki: udhaar - jama }
  }
  function cashSales(cid: string) {
    return ledger.filter((x: any) => x.customer_id === cid && isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  }
  function upiSales(cid: string) {
    return upiKhareed(ledger.filter((x: any) => x.customer_id === cid))
  }
  function saafPhone(v: string) {
    const ank = String(v || '').replace(/\D/g, '')
    if (!ank) return ''
    return ank.slice(-10)
  }
  function phoneSahiHai(v: string) {
    const ank = String(v || '').replace(/\D/g, '')
    return ank.length >= 10 && ank.length <= 12
  }
  const cleanWaPhone = saafPhone(waPhone)
  const waPhoneSahi = phoneSahiHai(waPhone)

  const subtotal = cart.reduce((a: number, b: any) => a + Number(b.price) * Number(b.qty), 0)
  const daamChhoot = cart.reduce((a: number, b: any) => a + (Number(b.origPrice ?? b.price) - Number(b.price)) * Number(b.qty), 0)
  // ⭐ NAYA - Kharid se neeche bikri pakdo, discount milake bhi
  const kulLaagat = cart.reduce((a: number, b: any) => a + Number(b.buy_price || 0) * Number(b.qty), 0)
  const ghataWale = cart.filter((x: any) => Number(x.buy_price) > 0 && Number(x.price) < Number(x.buy_price))
  const kulGhata = Math.max(0, kulLaagat - (subtotal - (Number(discount) || 0)))
  const disc = Number(discount) || 0
  const total = Math.max(0, subtotal - disc)
  const bal = selectedCustomer ? custBalance(selectedCustomer.id) : { udhaar: 0, jama: 0, cashSales: 0, upiSales: 0, baki: 0 }
  const cashPart = payMode === 'cash' ? total : (payMode === 'udhaar' || payMode === 'cashupi') ? Math.min(total, Math.max(0, Number(cashPaid) || 0)) : 0
  const creditPart = payMode === 'cash' ? 0 : total - cashPart
  const newBaki = payMode === 'cash' ? bal.baki : bal.baki + creditPart
  const history = selectedCustomer
    ? ledger.filter((x: any) => x.customer_id === selectedCustomer.id)
    : ledger.filter((x: any) => !x.customer_id)
  const historyTotal = history.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const historyCash = history.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const historyUpi = upiKhareed(history)
  const historyCredit = history.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const walkInCount = ledger.filter((x: any) => !x.customer_id).length
  const hasWalkInInfo = !selectedCustomer && (waName.trim() !== '' || waPhoneSahi)
  const existingByPhone = waPhoneSahi
    ? customers.find((c: any) => saafPhone(c.phone || '') === cleanWaPhone)
    : null
  const naamAlagHai = !!(existingByPhone && waName.trim() && waName.trim().toLowerCase() !== String(existingByPhone.name || '').trim().toLowerCase())
  const ex = shopTypeData(shopType, shopName)

  function qrAmount(bill: any) {
    if (!bill) return 0
    const kulBaki = Number(bill.newBaki || 0)
    if (qrMode === 'custom') return Math.min(Math.max(0, Number(customAmt) || 0), kulBaki)
    const aajKa = Number(bill.cashPart) > 0 && Number(bill.creditPart) > 0 ? Number(bill.creditPart) : Number(bill.total || 0)
    return qrMode === 'bill' ? Math.min(aajKa, kulBaki) : kulBaki
  }

  function addToCart(p: any) {
    if (imp) return alert('👁️ Tu Impersonate me hai - Sirf Dekh sakta hai - Bill nahi kaat sakta!')
    if (Number(p.stock) <= 0) return alert(`${p.name} is Out of Stock!`)
    const found = cart.find((x: any) => x.id === p.id)
    if (found) {
      if (found.qty >= Number(p.stock)) return alert(`Only ${p.stock} left!`)
      setCart(cart.map((x: any) => x.id === p.id ? { ...x, qty: x.qty + 1 } : x))
    } else setCart([...cart, { ...p, qty: 1, origPrice: Number(p.price) }])
  }

  function addByBarcode(code: string) {
    const p = products.find((x: any) => String(x.barcode || '').trim() === code)
    if (!p) {
      if (navigator.vibrate) navigator.vibrate([80, 60, 80])
      setScanMsg(`⚠️ Ye barcode kisi saaman me save nahi hai: ${code}\nStock page me jaake is saaman me barcode bharo`)
      return
    }
    if (imp) { setScanMsg('👁️ Impersonate me bill nahi kaat sakte'); return }
    if (Number(p.stock) <= 0) { setScanMsg(`❌ ${p.name} Out of Stock hai`); return }
    const inCart = cartRef.current.find((x: any) => x.id === p.id)
    if (inCart && inCart.qty >= Number(p.stock)) { setScanMsg(`⚠️ ${p.name} sirf ${p.stock} bacha hai`); return }
    const newCart = inCart
      ? cartRef.current.map((x: any) => x.id === p.id ? { ...x, qty: x.qty + 1 } : x)
      : [...cartRef.current, { ...p, qty: 1, origPrice: Number(p.price) }]
    cartRef.current = newCart
    setCart(newCart)
    if (navigator.vibrate) navigator.vibrate(120)
    const qty = newCart.find((x: any) => x.id === p.id)?.qty || 1
    setLastScanned(`✅ ${p.name} - ₹${p.price} x ${qty}`)
    setScanMsg('Agla saaman scan karo, ya ✅ Ho Gaya dabao')
  }

  function stopScan() {
    if (scanRafRef.current) cancelAnimationFrame(scanRafRef.current)
    if (scanStreamRef.current) scanStreamRef.current.getTracks().forEach((t: any) => t.stop())
    scanStreamRef.current = null
    setScanning(false)
  }

  async function startScan() {
    setLastScanned('')
    setScanMsg('Camera khul raha hai...')
    setScanning(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      scanStreamRef.current = stream
      setTimeout(async () => {
        if (!scanVideoRef.current) return
        scanVideoRef.current.srcObject = stream
        await scanVideoRef.current.play().catch(() => {})
        const BD = (window as any).BarcodeDetector
        if (!BD) { setScanMsg('Is browser me scan nahi chalega. Search me barcode number likh do.'); return }
        const detector = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'] })
        setScanMsg('Barcode ko camera ke saamne rakho...')
        const tick = async () => {
          if (!scanStreamRef.current || !scanVideoRef.current) return
          try {
            const codes = await detector.detect(scanVideoRef.current)
            if (codes && codes.length > 0) {
              const code = String(codes[0].rawValue || '').trim()
              const now = Date.now()
              if (code && !(lastCodeRef.current.code === code && now - lastCodeRef.current.time < 1800)) {
                lastCodeRef.current = { code, time: now }
                addByBarcode(code)
              }
            }
          } catch (e) {}
          scanRafRef.current = requestAnimationFrame(tick)
        }
        tick()
      }, 300)
    } catch (e: any) {
      setScanning(false)
      alert('Camera nahi khula. Browser me camera ki permission do, phir dobara try karo.')
    }
  }

  useEffect(() => { return () => stopScan() }, [])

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
  function setPriceDirect(id: string, val: string) {
    if (val === '') { setCart(cart.map((x: any) => x.id === id ? { ...x, price: '' } : x)); return }
    const v = Number(val)
    if (isNaN(v) || v < 0) return
    setCart(cart.map((x: any) => x.id === id ? { ...x, price: v } : x))
  }

  function saveHeld(list: any[]) {
    setHeldBills(list)
    try { localStorage.setItem(`held_bills_${getCurrentShopId()}`, JSON.stringify(list)) } catch (e) { }
  }
  function holdBill() {
    if (cart.length === 0) return alert('Cart khaali hai, rokne ko kuch nahi hai')
    const naam = selectedCustomer?.name || waName.trim() || 'Walk-in Customer'
    const held = {
      id: 'H' + Date.now().toString().slice(-6),
      time: new Date().toISOString(),
      naam,
      customerId: selectedCustomer?.id || null,
      waName, waPhone,
      cart: [...cart],
      discount, payMode, cashPaid, total,
    }
    saveHeld([held, ...heldBills])
    setCart([]); setDiscount(''); setCashPaid(''); setPayMode('cash')
    setSelectedCustomer(null); setWaName(''); setWaPhone('')
    setTab('add')
    alert(`⏸️ ${naam} ka bill rok diya - ₹${total}\nAb dusra bill kaato, ruka hua bill upar dikhega`)
  }
  function resumeBill(h: any) {
    if (cart.length > 0) {
      if (!confirm('Cart me abhi saaman hai. Ruka hua bill uthane se ye cart hat jayega.\n\nPehle is cart ko bhi Hold kar lo, ya haan karke aage badho.')) return
    }
    const cust = h.customerId ? customers.find((c: any) => c.id === h.customerId) : null
    setSelectedCustomer(cust || null)
    setWaName(cust ? '' : (h.waName || ''))
    setWaPhone(cust ? '' : (h.waPhone || ''))
    setCart(h.cart || [])
    setDiscount(h.discount || '')
    setPayMode(h.payMode || 'cash')
    setCashPaid(h.cashPaid || '')
    saveHeld(heldBills.filter((x: any) => x.id !== h.id))
    setTab('cart')
    alert(`▶️ ${h.naam} ka ruka hua bill wapas aa gaya - ₹${h.total}`)
  }
  function deleteHeld(h: any) {
    if (!confirm(`🗑️ ${h.naam} ka ruka hua bill ₹${h.total} hata du?\n\nSaaman cart me tha, stock ghata nahi tha, toh hisaab par koi asar nahi padega.`)) return
    saveHeld(heldBills.filter((x: any) => x.id !== h.id))
  }

  function openOldBill(h: any) {
    const note = String(h.note || '')
    if (note.startsWith('Cancel') || note.startsWith('Return')) return alert('Ye bill nahi hai, ye cancel / return ki line hai. Bill wali line par tap karo.')
    let itemsText = note
    const dash = note.indexOf(' - ')
    if (dash >= 0) itemsText = note.slice(dash + 3)
    itemsText = itemsText.replace(/\s*\(Total ₹[^)]*\)/g, '').replace(/\s*\(Discount ₹[^)]*\)/g, '').trim()
    const items = itemsText.split(',').map((s: string, i: number) => {
      const t = s.trim()
      const m = t.match(/^(.*) x([\d.]+)(?: @₹([\d.]+)(?: \(asli ₹([\d.]+)\))?)?$/)
      if (!m) return { id: 'old' + i, name: t, qty: 1, price: 0, origPrice: 0 }
      const naam = m[1].trim()
      const qty = Number(m[2]) || 1
      const prod = products.find((p: any) => p.name.toLowerCase() === naam.toLowerCase())
      const price = m[3] ? Number(m[3]) : Number(prod?.price || 0)
      const origPrice = m[4] ? Number(m[4]) : price
      return { id: prod?.id || 'old' + i, name: naam, qty, price, origPrice }
    }).filter((x: any) => x.name)
    // ⭐ NAYA - Note se bill number nikalo, usi bill ki saari line jodo
    const billNo = (note.match(/#(B\d+)/) || [])[1] || ''
    const billRows = billNo ? ledger.filter((x: any) => String(x.note || '').includes('#' + billNo)) : [h]
    const pehleCancel = billNo ? ledger.some((x: any) => String(x.note || '').startsWith('Cancel') && String(x.note || '').includes(billNo)) : false
    const cashJod = billRows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const creditJod = billRows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const upiJamaJod = billNo ? ledger.filter((x: any) => String(x.note || '').startsWith('UPI Jama - ' + billNo)).reduce((a: number, b: any) => a + Number(b.amount), 0) : 0
    const amt = Math.abs(Number(h.amount) || 0)
    const cashBill = isCashBill(h)
    const upiBill = isUpiBill(h)
    const upiJama = note.startsWith('UPI Jama')
    const cust = h.customer_id ? customers.find((c: any) => c.id === h.customer_id) : null
    const bakiAbhi = cust ? custBalance(cust.id).baki : 0
    const bill = {
      id: billNo || 'Purana-' + dikhaoTareekh(h.created_at),
      cancelHoSakta: !!billNo && !pehleCancel,
      date: new Date(h.created_at),
      customer: cust?.name || 'Walk-in Customer',
      phone: cust?.phone || '',
      custId: cust?.id || null,
      items: items.length > 0 ? items : [{ id: 'old0', name: note, qty: 1, price: amt, origPrice: amt }],
      total: billNo ? cashJod + creditJod : amt,
      subtotal: billNo ? cashJod + creditJod : amt,
      discount: 0,
      mode: cashBill ? 'cash' : (upiBill || upiJama) ? 'upi' : 'udhaar',
      cashPart: billNo ? cashJod : cashBill ? amt : 0,
      creditPart: billNo ? creditJod : cashBill || upiBill || upiJama ? 0 : amt,
      oldBaki: bakiAbhi,
      newBaki: bakiAbhi,
      shopName, shopPhone, shopAddress, shopUpi,
      purana: true,
    }
    setLastBill(bill)
    setUpiPaid(billNo ? upiJamaJod > 0 : upiJama || upiBill)
    setPaidAmt(billNo ? upiJamaJod : upiJama || upiBill ? amt : 0)
    setCancelled(pehleCancel)
    setCustomAmt('')
    setQrMode('total')
    setTab('cart')
    setTimeout(() => { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }) }, 150)
  }
    async function checkout() {
    if (billBanRaha) return
    setBillBanRaha(true)
    try { await checkoutAsli() } finally { setBillBanRaha(false) }
  }

  async function checkoutAsli() {
    if (imp) return alert('👁️ Impersonate me Bill nahi kaat sakte - Pehle Wapas Super Admin pe Jao!')
    if (cart.length === 0) return alert('Cart is empty - First add items from Add Products tab!')
    if (cart.some((x: any) => x.price === '' || x.price === null)) return alert('Kisi saaman ka daam khaali hai. Daam likho ya asli daam wapas karo.')
    if (waPhone.trim() && !waPhoneSahi) return alert('📱 Number poora 10 ank ka daalo, +91 wala bhi chalega, ya khaali chhod do')
    if ((payMode === 'udhaar' || payMode === 'upi' || payMode === 'cashupi') && !selectedCustomer && !hasWalkInInfo) return alert('Udhaar / UPI ke liye Customer chuno, ya upar Naam-Number bhar do')
    if ((payMode === 'udhaar' || payMode === 'cashupi') && (Number(cashPaid) || 0) > total) return alert(`Cash ₹${cashPaid} Bill ₹${total} se zyada hai! Cash kam daalo ya Cash Mode chuno.`)
    if (payMode === 'cashupi' && cashPart <= 0) return alert('Cash kitna diya wo likho. Cash nahi diya toh sirf UPI wala button chuno.')
    if (payMode === 'cashupi' && creditPart <= 0) return alert('Poora cash de diya hai. Sirf Cash wala button chuno.')
    if ((payMode === 'upi' || payMode === 'cashupi') && !shopUpi) return alert('📷 Dukaan ki UPI ID abhi daali nahi hai. Shop Setup me jaake UPI ID daal do, phir QR banega.')

    // ⭐ NAYA - Kharid se neeche bill nahi katega
    if (kulGhata > 0) {
      const listGhata = ghataWale.map((x: any) => `• ${x.name} x${x.qty} - kharid ₹${x.buy_price}, bech rahe ho ₹${x.price}`).join('\n')
      const wajah = ghataWale.length > 0 ? listGhata : '• Daam theek hai, par discount zyada de diya hai'
      if (myRole !== 'owner' && myRole !== 'super_admin') {
        // ⭐ NAYA - Owner ne ijazat di hai kya, pichhle 30 minute me
        const { data: { user: meUser } } = await supabase.auth.getUser()
        const { data: ijazat } = await supabase.from('approval_requests')
          .select('*').eq('shop_id', getCurrentShopId()).eq('requested_by', meUser?.id)
          .in('action_type', ['sell_below_cost', 'below_cost_sale']).eq('status', 'approved')
          .gte('created_at', new Date(Date.now() - 30 * 60000).toISOString())
          .order('created_at', { ascending: false }).limit(1)
        if (ijazat && ijazat.length > 0) {
          if (!confirm(`✅ Owner ne ijazat de di hai.\n\nGhata ₹${kulGhata} ka hai. Bill kaat du?\n\nYe ijazat ek hi baar chalegi.`)) return
          await supabase.from('approval_requests').update({ status: 'used' }).eq('id', ijazat[0].id)
        } else {
          if (!confirm(`🔴 Ye bill ghate me ja raha hai!\n\n${wajah}\n\nKul laagat ₹${kulLaagat}, bill ₹${total}, ghata ₹${kulGhata}\n\nBill nahi katega. Owner ko request bheju?\nDaam badha do ya discount ghata do toh bill kat jayega.`)) return
          const reason = prompt('Ghate me bechne ka Reason likho - Owner ko yehi dikhega:')
          if (!reason || !reason.trim()) return alert('❌ Reason likhna zaroori hai')
          const jawab: any = await approvalBhejo(getCurrentShopId(), 'sell_below_cost', {
            graahak: selectedCustomer?.name || waName.trim() || 'Walk-in Customer',
            saaman: cart.map((x: any) => `${x.name} x${x.qty} @₹${x.price} (kharid ₹${x.buy_price || 'nahi bhara'})`).join(', '),
            bill_total: total,
            kul_laagat: kulLaagat,
            ghata: kulGhata,
            reason: reason.trim(),
          })
          return alert(jawab.msg + '\n\nBill abhi nahi kata hai. Owner haan kare toh 30 minute ke andar wahi bill dobara kaatna, kat jayega.')
        }
      }
      if (!confirm(`🔴 Ruko, ye bill ghate me ja raha hai!\n\n${wajah}\n\nKul laagat ₹${kulLaagat}, bill ₹${total}, ghata ₹${kulGhata}\n\nPakka ghate me bechu?`)) return
      if (!confirm(`⚠️ Ek baar aur soch lo.\n\n₹${kulGhata} ka ghata hoga. Maal purana hai ya kharab hone wala hai toh theek hai, warna daam badha do.\n\nHaan karte hi bill kat jayega.`)) return
    }

    const itemsText = cart.map((x: any) => `${x.name} x${x.qty}${Number(x.price) !== Number(x.origPrice ?? x.price) ? ` @₹${x.price} (asli ₹${x.origPrice})` : ''}`).join(', ')
    const shopId = getCurrentShopId()
    const ownerId = effOwnerId || (await getEffectiveOwnerId())

    let custId: string | null = selectedCustomer ? selectedCustomer.id : null
    let custName = selectedCustomer?.name || 'Walk-in Customer'
    let custPhone = selectedCustomer?.phone || cleanWaPhone || ''
    let oldBaki = bal.baki

    if (!selectedCustomer && hasWalkInInfo) {
      if (existingByPhone) {
        custId = existingByPhone.id
        custName = existingByPhone.name
        custPhone = existingByPhone.phone || cleanWaPhone
        oldBaki = custBalance(existingByPhone.id).baki
      } else {
        const { data: newCust, error: custErr } = await supabase
          .from('customers')
          .insert([{ shop_id: shopId, owner_id: ownerId, name: waName.trim() || `Customer ${cleanWaPhone}`, phone: cleanWaPhone || null }])
          .select()
          .single()
        if (custErr) return alert(custErr.message.includes('customers_one_phone_per_shop') ? '⚠️ Ye number is dukaan ke kisi graahak ka pehle se hai. Page refresh karke usi graahak ko chuno, bill phir kaato.' : 'Customer save nahi hua: ' + custErr.message)
        custId = newCust.id
        custName = newCust.name
        custPhone = newCust.phone || cleanWaPhone
        oldBaki = 0
      }
    }
    const finalNewBaki = payMode === 'cash' ? oldBaki : oldBaki + creditPart

    // ⭐ NAYA - Bill sales aur sale_items me bhi likho, warna laagat nahi nikalti
    const billId = 'B' + Date.now().toString().slice(-6)
    const { data: saleRow, error: saleErr } = await supabase
      .from('sales')
      .insert([{
        shop_id: shopId,
        customer_id: custId,
        bill_no: billId,
        total_amount: total,
        paid_amount: payMode === 'cash' ? total : cashPart,
        payment_type: payMode,
        sale_date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
      }])
      .select()
      .single()
    if (saleErr) return alert('Bill save nahi hua: ' + saleErr.message)
    const { error: itemErr } = await supabase.from('sale_items').insert(
      cart.map((x: any) => ({
        sale_id: saleRow.id,
        product_id: x.id,
        qty: Number(x.qty),
        price: Number(x.price),
        total: Number(x.price) * Number(x.qty),
        cost_price: Number(x.buy_price || 0),
      }))
    )
    if (itemErr) return alert('Bill ke saaman save nahi hue: ' + itemErr.message)

    // ⭐ BADLA - Har note me #billId, taaki bill aur hisaab juda rahe
    if ((payMode === 'udhaar' || payMode === 'cashupi') && cashPart > 0 && creditPart > 0) {
      const dusra = payMode === 'cashupi' ? 'UPI' : 'Udhaar'
      const cashNote = `Cash Bill #${billId} (Partial) - ${itemsText} (Total ₹${total}, Cash ₹${cashPart}, ${dusra} ₹${creditPart})${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const creditNote = payMode === 'cashupi'
        ? `Credit Bill #${billId} (Cash+UPI Pending) - ${itemsText} (Total ₹${total}, Cash ₹${cashPart}, UPI ₹${creditPart})${disc > 0 ? ` (Discount ₹${disc})` : ''}`
        : `Credit Bill #${billId} (Partial) - ${itemsText} (Total ₹${total}, Cash ₹${cashPart}, Udhaar ₹${creditPart})${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const { error: e1 } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: cashPart, note: cashNote }])
      if (e1) return alert(e1.message)
      const { error: e2 } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'udhaar', amount: creditPart, note: creditNote }])
      if (e2) return alert(e2.message)
    } else if (payMode === 'udhaar' && cashPart > 0 && creditPart === 0) {
      const note = `Cash Bill #${billId} - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const { error } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: total, note }])
      if (error) return alert(error.message)
    } else {
      const note = payMode === 'cash'
        ? `Cash Bill #${billId} - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
        : payMode === 'upi'
          ? `Credit Bill #${billId} (UPI Pending) - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
          : `Credit Bill #${billId} - ${itemsText}${disc > 0 ? ` (Discount ₹${disc})` : ''}`
      const { error } = await supabase.from('ledger').insert([{ customer_id: custId, shop_id: shopId, owner_id: ownerId, type: payMode === 'cash' ? 'jama' : 'udhaar', amount: total, note }])
      if (error) return alert(error.message)
    }
    for (const item of cart) {
      const prod = products.find((p: any) => p.id === item.id)
      if (prod) await supabase.from('products').update({ stock: Math.max(0, Number(prod.stock) - Number(item.qty)) }).eq('id', item.id).eq('shop_id', shopId)
    }
    await logActivity('Bill Banaya', `${payMode === 'cash' ? 'Cash' : payMode === 'upi' ? 'UPI Pending' : payMode === 'cashupi' ? `Cash ₹${cashPart} + UPI Pending ₹${creditPart}` : creditPart > 0 && cashPart > 0 ? `Partial - Cash ₹${cashPart} + Credit ₹${creditPart}` : 'Credit'} Bill - ₹${total} - ${custName} - ${itemsText.slice(0, 100)}`)
    const bill = { id: billId, date: new Date(), customer: custName, phone: custPhone, custId, items: [...cart], total, subtotal, discount: disc, mode: payMode, cashPart, creditPart, oldBaki, newBaki: finalNewBaki, shopName, shopPhone, shopAddress, shopUpi }
    setLastBill(bill); setUpiPaid(false); setPaidAmt(0); setCancelled(false); setCustomAmt('')
    setQrMode(payMode === 'upi' || payMode === 'cashupi' ? 'bill' : 'total')
    setCart([]); setDiscount(''); setCashPaid(''); setTab('cart'); load()
    alert(payMode === 'upi' ? `📷 Bill Ban Gaya - ₹${total} - Ab QR scan karwao` : payMode === 'cashupi' ? `📷 Bill Ban Gaya - Cash ₹${cashPart} mil gaya, ab ₹${creditPart} ka QR scan karwao` : payMode === 'udhaar' && cashPart > 0 && creditPart > 0 ? `✅ Bill Saved - Total ₹${total} (Cash ₹${cashPart} + Udhaar ₹${creditPart})` : `✅ Bill Saved - ₹${total}`)
  }

  function sendWhatsApp() {
    if (!lastBill) return
    const rawPhone = lastBill.phone || waPhone
    const phone = String(rawPhone || '').replace(/\D/g, '').slice(-10)
    if (phone.length !== 10) return alert('📱 Customer ka 10 ank ka WhatsApp number daalo, phir bhejo')
    const itemsLine = lastBill.items
      .map((x: any) => `• ${x.name} x${x.qty} @ ₹${x.price}${Number(x.price) !== Number(x.origPrice ?? x.price) ? ` (asli ₹${x.origPrice})` : ''} = ₹${Number(x.price) * Number(x.qty)}`)
      .join('\n')
    const sName = lastBill.shopName || shopName
    const sPhone = lastBill.shopPhone || shopPhone
    const sAddr = lastBill.shopAddress || shopAddress
    const sUpi = lastBill.shopUpi || shopUpi
    const payLine = cancelled
      ? 'Payment: ❌ BILL CANCEL HO GAYA'
      : upiPaid
        ? lastBill.mode === 'cashupi'
          ? `💵 Cash Diya: ₹${lastBill.cashPart}\n📷 UPI Diya: ₹${paidAmt} ✅ PAID`
          : `Payment: UPI ✅ PAID ₹${paidAmt || lastBill.total}`
        : lastBill.mode === 'cashupi'
          ? `💵 Cash Diya: ₹${lastBill.cashPart}\n📷 UPI Baki: ₹${lastBill.creditPart}`
          : lastBill.mode === 'upi'
            ? `Payment: UPI 📷 Paise Baki ₹${lastBill.total}`
            : lastBill.mode === 'udhaar' && lastBill.cashPart > 0 && lastBill.creditPart > 0
              ? `💵 Cash Diya: ₹${lastBill.cashPart}\n🔴 Is Bill ka Udhaar: ₹${lastBill.creditPart}`
              : lastBill.mode === 'cash' || lastBill.creditPart === 0
                ? 'Payment: Cash ✅'
                : `Payment: Udhaar 🔴 ₹${lastBill.total}`
    const bakiLine = lastBill.customer !== 'Walk-in Customer' && !cancelled
      ? lastBill.purana
        ? `\n----------------------\n*Abhi Kul Dena Hai: ₹${lastBill.newBaki || 0}*`
        : `\n----------------------\nPurana Baki: ₹${lastBill.oldBaki || 0}\n*Kul Dena Hai: ₹${lastBill.newBaki || 0}*`
      : ''
    const qrAmt = qrAmount(lastBill)
    const upiLine = sUpi && qrAmt > 0 && !upiPaid && !cancelled
      ? `\n📷 UPI par ₹${qrAmt} bhej do${qrMode === 'bill' && qrAmt < Number(lastBill.newBaki || 0) ? ' (sirf is bill ka baaki hissa)' : qrMode === 'custom' ? ' (itna abhi de do, baaki baad me)' : ''}: ${sUpi}\n`
      : ''
    const msg =
`🧾 *${sName.toUpperCase()}*${lastBill.purana ? '\n(Purana Bill Dobara Bheja Hai)' : ''}
${sAddr ? `${sAddr}\n` : ''}${sPhone ? `📞 ${sPhone}\n` : ''}Bill No: ${lastBill.id}
Date: ${dikhaoTime(lastBill.date)}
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

  // ⭐ BADLA - Paise Aa Gaye par do baar poochhega, galti se dabne par baki saaf nahi hoga
  async function confirmUpiPaid() {
    if (!lastBill || upiPaid || cancelled || lastBill.purana) return
    const kulBaki = Number(lastBill.newBaki || 0)
    const amt = qrAmount(lastBill)
    if (amt <= 0) return alert(qrMode === 'custom' ? 'Pehle rakam likho, kitne ka QR banaya tha' : 'Dena kuch bacha hi nahi hai')
    if (!confirm(`₹${amt} UPI se aa gaye? Pakka?\n\n${qrMode === 'bill' ? 'Sirf is bill ka baaki hissa' : qrMode === 'custom' ? `Marzi ki rakam, baaki ₹${kulBaki - amt} bacha rahega` : 'Purana baki milake kul'}`)) return
    if (!confirm(`⚠️ Ruko, ek baar aur soch lo.\n\nBank ka message sach me aa gaya hai kya?\n\nHaan karte hi ${lastBill.customer} ka baki ₹${amt} ghat jayega. Paise na aaye ho aur haan kar diya toh baki saaf ho jayega aur paisa bhi nahi milega.\n\nMessage aaya hai toh hi haan karo.`)) return
    const shopId = getCurrentShopId()
    const ownerId = effOwnerId || (await getEffectiveOwnerId())
    const { error } = await supabase.from('ledger').insert([{
      customer_id: lastBill.custId || null, shop_id: shopId, owner_id: ownerId,
      type: 'jama', amount: amt, note: `UPI Jama - ${lastBill.id}${qrMode === 'total' ? ' (Kul Baki)' : qrMode === 'custom' ? ' (Marzi Ki Rakam)' : lastBill.mode === 'cashupi' ? ' (Cash+UPI)' : ''}`
    }])
    if (error) return alert(error.message)
    await logActivity('UPI Paise Aaye', `₹${amt} - ${lastBill.customer} - ${lastBill.id}`)
    setUpiPaid(true)
    setPaidAmt(amt)
    setLastBill({ ...lastBill, newBaki: Math.max(0, kulBaki - amt) })
    load()
    alert(`✅ ₹${amt} Jama Ho Gaye - Ab bill WhatsApp par bhej do`)
  }

  async function cancelBill() {
    if (!lastBill || cancelled || cancelling || (lastBill.purana && !lastBill.cancelHoSakta)) return
    if (imp) return alert('👁️ Impersonate me Bill cancel nahi kar sakte')
    const itemsText = lastBill.items.map((x: any) => `${x.name} x${x.qty}`).join(', ')
    if (!confirm(`❌ Bill ${lastBill.id} cancel kar du?\n\n${lastBill.customer} - ₹${lastBill.total}\n${itemsText}\n\n• Saara stock wapas badh jayega\n• Hisaab ulta ho jayega${upiPaid && paidAmt > 0 ? `\n• UPI se aaye ₹${paidAmt} bhi ulte ho jayenge, graahak ko wapas karne padenge` : ''}\n• History me Cancel likha dikhega\n\nPakka?`)) return
    setCancelling(true)
    const shopId = getCurrentShopId()
    const ownerId = effOwnerId || (await getEffectiveOwnerId())
    const rows: any[] = []
    if (upiPaid && paidAmt > 0) {
      rows.push({ customer_id: lastBill.custId || null, shop_id: shopId, owner_id: ownerId, type: 'udhaar', amount: paidAmt, note: `Cancel UPI Ulta - ${lastBill.id}` })
    }
    if (Number(lastBill.creditPart) > 0) {
      rows.push({ customer_id: lastBill.custId || null, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: Number(lastBill.creditPart), note: `Cancel Jama - ${lastBill.id} - ${itemsText}` })
    }
    if (Number(lastBill.cashPart) > 0) {
      rows.push({ customer_id: lastBill.custId || null, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: -Number(lastBill.cashPart), note: `Cancel Cash Bill - ${lastBill.id} - ${itemsText}` })
    }
    if (rows.length > 0) {
      const { error } = await supabase.from('ledger').insert(rows)
      if (error) { setCancelling(false); return alert(error.message) }
    }
    // ⭐ NAYA - Cancel bill sales se bhi hatao, warna laagat me gina rahega
    const { data: saleRow } = await supabase
      .from('sales').select('id')
      .eq('shop_id', shopId).eq('bill_no', lastBill.id).maybeSingle()
    if (saleRow) {
      await supabase.from('sale_items').delete().eq('sale_id', saleRow.id)
      await supabase.from('sales').delete().eq('id', saleRow.id)
    }
    for (const item of lastBill.items) {
      const { data: prod } = await supabase.from('products').select('stock').eq('id', item.id).eq('shop_id', shopId).single()
      if (prod) await supabase.from('products').update({ stock: Number(prod.stock) + Number(item.qty) }).eq('id', item.id).eq('shop_id', shopId)
    }
    await logActivity('Bill Cancel Kiya', `${lastBill.id} - ₹${lastBill.total} - ${lastBill.customer} - ${itemsText.slice(0, 100)}`)
    setCancelled(true)
    setCancelling(false)
    load()
    alert(`❌ Bill ${lastBill.id} cancel ho gaya\n📦 Stock wapas badh gaya\n🧾 Hisaab ulta ho gaya`)
  }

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
    const row = retMode === 'udhaar'
      ? { customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: amt, note: `Return Jama - ${prod.name} x${qty}` }
      : retMode === 'cash'
        ? { customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: -amt, note: `Return Cash Bill - ${prod.name} x${qty}` }
        : { customer_id: custId, shop_id: shopId, owner_id: ownerId, type: 'jama', amount: 0, note: `Return Exchange - ${prod.name} x${qty}` }
    const { error } = await supabase.from('ledger').insert([row])
    if (error) return alert(error.message)
    // ⭐ NAYA - Return ki laagat bhi ghatao, warna munafa kam dikhega
    if (retMode !== 'exchange') {
      const { data: retSale } = await supabase.from('sales').insert([{
        shop_id: shopId, customer_id: custId,
        bill_no: 'R' + Date.now().toString().slice(-6),
        total_amount: -amt, paid_amount: retMode === 'cash' ? -amt : 0,
        payment_type: 'return',
        sale_date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
      }]).select().single()
      if (retSale) await supabase.from('sale_items').insert([{
        sale_id: retSale.id, product_id: prod.id, qty: -qty,
        price: Number(prod.price), total: -amt,
        cost_price: Number(prod.buy_price || 0),
      }])
    }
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
  const allFiltered = products.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()) || String(p.barcode || '').includes(search.trim()) || String(p.location || '').toLowerCase().includes(search.toLowerCase().trim()) || String(p.serial_no ?? '') === search.trim().replace(/^#/, ''))
  const filteredProducts = search ? allFiltered : allFiltered.slice(0, visibleCount)
    if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}><div className="floaty" style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
      </div>
    )
  }

  if (blocked) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'system-ui', boxSizing: 'border-box' }}>
        <div className="bill-pop" style={{ textAlign: 'center', maxWidth: 420, width: '100%', background: 'rgba(255,255,255,0.08)', padding: 28, borderRadius: 16 }}>
          <div className="floaty" style={{ fontSize: 56 }}>🔒</div>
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
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; overflow-x:hidden; }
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
        @keyframes cancelStamp { 0% { opacity:0; transform: scale(2.4) rotate(-18deg); } 60% { opacity:1; transform: scale(0.92) rotate(-12deg); } 100% { opacity:1; transform: scale(1) rotate(-12deg); } }
        @keyframes shakeX { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
        @keyframes pricePop { 0% { transform: scale(1); } 50% { transform: scale(1.12); } 100% { transform: scale(1); } }
        @keyframes holdPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(245,158,11,0.4); } 50% { box-shadow: 0 0 0 8px rgba(245,158,11,0); } }
        @keyframes scanLine { 0%{top:8%} 50%{top:88%} 100%{top:8%} }
        .anim { animation: fadeUp 0.4s ease both; }
        .anim-1 { animation-delay: 0.05s; } .anim-2 { animation-delay: 0.12s; } .anim-3 { animation-delay: 0.19s; }
        .bill-pop { animation: popIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .floaty { display: inline-block; animation: floaty 3s ease-in-out infinite; }
        .badge-pop { animation: badgePop 0.35s ease both; }
        .tab-btn { cursor:pointer; transition: all 0.25s ease; font-family: inherit; }
        .tab-btn.active { background:#0f172a !important; color:#fff !important; }
        .tab-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.14); }
        .tab-btn:active { transform: scale(0.97); }
        .prod { transition: all 0.2s ease; cursor:pointer; animation: fadeUp 0.35s ease both; }
        .prod:hover { transform: translateY(-3px); box-shadow: 0 10px 22px rgba(0,0,0,0.14); }
        .prod:active { transform: scale(0.97); }
        .input { width:100%; min-width:0; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease; font-family: inherit; }
        .input:hover { border-color: #94a3b8; }
        .input:focus { border-color: #16a34a !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.18); transform: translateY(-1px); }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition: all 0.15s ease; font-family: inherit; }
        .small-btn:hover { filter: brightness(0.95); transform: translateY(-1px); }
        .small-btn:active { transform: scale(0.92); }
        .btn-hover { transition: transform 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease; cursor: pointer; font-family: inherit; }
        .btn-hover:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(0,0,0,0.22); }
        .btn-hover:active { transform: scale(0.96); }
        .btn-hover:disabled { transform:none; filter:none; box-shadow:none; cursor:not-allowed; }
        .wa-btn { animation: waPulse 2s ease-in-out infinite; }
        .qr-box { animation: qrGlow 2.2s ease-in-out infinite; border-radius: 14px; }
        .qr-choice { transition: all 0.2s ease; cursor: pointer; font-family: inherit; }
        .qr-choice:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(124,58,237,0.25); }
        .qr-choice:active { transform: scale(0.96); }
        .hist-row { transition: all 0.2s ease; cursor: pointer; }
        .hist-row:hover { filter: brightness(0.97); transform: translateX(3px); box-shadow: 0 6px 16px rgba(15,23,42,0.1); }
        .hist-row:active { transform: scale(0.99); }
        .back-link { transition: all 0.2s ease; display: inline-block; }
        .back-link:hover { transform: translateX(-3px); color: #16a34a !important; }
        .card-hover { transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .card-hover:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.13); }
        .return-box { animation: returnSlide 0.4s cubic-bezier(0.34,1.56,0.64,1) both, returnGlow 2.4s ease-in-out infinite; }
        .return-btn { transition: all 0.2s ease; cursor: pointer; font-family: inherit; }
        .return-btn:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(234,88,12,0.35); }
        .return-btn:active { transform: scale(0.96); }
        .ret-choice { transition: all 0.2s ease; cursor: pointer; font-family: inherit; }
        .ret-choice:hover { transform: translateY(-2px) scale(1.02); box-shadow: 0 8px 18px rgba(0,0,0,0.16); }
        .ret-choice:active { transform: scale(0.95); }
        .ret-item { transition: all 0.2s ease; cursor: pointer; }
        .ret-item:hover { background: #fff7ed !important; transform: translateX(4px); border-color: #fdba74 !important; }
        .ret-item:active { transform: scale(0.98); }
        .cancel-btn { transition: all 0.2s ease; cursor: pointer; font-family: inherit; }
        .cancel-btn:hover { background: #dc2626 !important; color: #fff !important; transform: translateY(-2px); box-shadow: 0 10px 24px rgba(220,38,38,0.35); animation: shakeX 0.3s ease; }
        .cancel-btn:active { transform: scale(0.96); }
        .cancel-stamp { animation: cancelStamp 0.45s cubic-bezier(0.34,1.56,0.64,1) both; }
        .price-input { transition: all 0.2s ease; font-family: inherit; }
        .price-input:hover { border-color: #f59e0b !important; }
        .price-input:focus { outline: none; border-color: #f59e0b !important; box-shadow: 0 0 0 3px rgba(245,158,11,0.25); animation: pricePop 0.3s ease; }
        .hold-card { animation: slideUp 0.35s ease both, holdPulse 2.4s ease-in-out infinite; transition: all 0.2s ease; }
        .hold-card:hover { transform: translateY(-2px); }
        .scan-frame { position:relative; overflow:hidden; border-radius:14px; background:#000; }
        .scan-line { position:absolute; left:6%; right:6%; height:3px; background:#22c55e; box-shadow:0 0 12px #22c55e; animation:scanLine 1.6s ease-in-out infinite; }
        .scan-btn { animation: qrGlow 2.4s ease-in-out infinite; }
        .prod-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px; }
        .walkin-2 { display:grid; grid-template-columns:1fr; gap:8px; }
        .pay-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
        .guide-step { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px dashed #e2e8f0; transition: background 0.2s ease, padding-left 0.2s ease; border-radius: 8px; }
        .guide-step:hover { background: #f8fafc; padding-left: 8px; }
        .guide-num { flex-shrink: 0; width: 30px; height: 30px; border-radius: 50%; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 14px; transition: transform 0.2s ease, background 0.2s ease; }
        .guide-step:hover .guide-num { transform: scale(1.15) rotate(-6deg); background: #16a34a; }
        .guide-num.upi-num { background: #7c3aed; }
        .guide-step:hover .guide-num.upi-num { background: #5b21b6; }
        .guide-num.ret-num { background: #ea580c; }
        .guide-step:hover .guide-num.ret-num { background: #c2410c; }
        .guide-num.cancel-num { background: #dc2626; }
        .guide-step:hover .guide-num.cancel-num { background: #991b1b; }
        .guide-num.price-num { background: #f59e0b; }
        .guide-step:hover .guide-num.price-num { background: #d97706; }
        .guide-num.hold-num { background: #0ea5e9; }
        .guide-step:hover .guide-num.hold-num { background: #0284c7; }
        .guide-num.scan-num { background: #16a34a; }
        .guide-step:hover .guide-num.scan-num { background: #15803d; }
        .guide-head { font-size: 15px; font-weight: bold; margin: 18px 0 2px; color: #0f172a; }
        @media (min-width: 600px) { .walkin-2 { grid-template-columns: 1fr 1fr; } .pay-grid { grid-template-columns: repeat(4, 1fr); } }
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
        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Step 1: Customer Chuno → Step 2: Product Add Karo ya 📷 Scan Karo → Step 3: Cart me Bill Banao</p>
      </div>

      {heldBills.length > 0 && (
        <div className="no-print anim" style={{ marginTop: 12, display: 'grid', gap: 8 }}>
          <b style={{ fontSize: 14 }}>⏸️ Ruke Hue Bill ({heldBills.length}) - Uthana hai toh ▶️ dabao</b>
          {heldBills.map((h: any) => (
            <div key={h.id} className="hold-card" style={{ background: 'linear-gradient(135deg,#fffbeb,#fef3c7)', border: '1px solid #fde68a', padding: '12px 14px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 15 }}>⏸️ {h.naam} - ₹{h.total}</b>
                <br />
                <small style={{ color: '#64748b' }}>
                  {(h.cart || []).length} saaman • {dikhaoTime(h.time)} par roka tha
                  <br />{(h.cart || []).map((x: any) => `${x.name} x${x.qty}`).join(', ').slice(0, 70)}
                </small>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <button onClick={() => resumeBill(h)} className="btn-hover" style={{ background: '#0ea5e9', color: '#fff', padding: '11px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>▶️ Bill Uthao</button>
                <button onClick={() => deleteHeld(h)} className="btn-hover" style={{ background: '#fee2e2', color: '#dc2626', padding: '11px 13px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="no-print anim anim-1 card-hover" style={{ background: '#fff', padding: 14, borderRadius: 14, marginTop: 12, display: 'grid', gap: 10 }}>
        <label style={{ fontSize: 13, fontWeight: 'bold' }}>Step 1 - Customer Select Karo:</label>
        <select value={selectedCustomer?.id || ''} onChange={e => selectCustomer(customers.find((c: any) => c.id === e.target.value) || null)} className="input">
          <option value="">Walk-in Customer (No Name) - {walkInCount} Bills</option>
          {customers.map((c: any) => { const b = custBalance(c.id); return <option key={c.id} value={c.id}>{c.name} - {c.phone || 'No Phone'} - Baki ₹{b.baki}</option> })}
        </select>

        {!selectedCustomer && (
          <div className="slide-up" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 4 }}>🚶 Naya grahak hai? Naam-Number daal do</label>
            <p style={{ margin: '0 0 10px', fontSize: 12, color: '#64748b' }}>Grahak bataye toh bharo, na bataye toh khaali chhod do. Bill WhatsApp par jayega aur grahak save ho jayega. Number poora 10 ank ka ho, +91 wala bhi chalega.</p>
            <div className="walkin-2">
              <input key={ex.customer} className="input" placeholder={`Naam - Ex: ${ex.customer}`} value={waName} onChange={e => setWaName(e.target.value)} />
              <input className="input" type="tel" inputMode="numeric" placeholder="WhatsApp Number - 9876543210" value={waPhone} onChange={e => setWaPhone(e.target.value)} />
            </div>
            {existingByPhone && (
              <div className="slide-up" style={{ margin: '10px 0 0', fontSize: 12.5, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', padding: '10px', borderRadius: 9, lineHeight: 1.65 }}>
                ℹ️ Ye number <b>{existingByPhone.name}</b> ka hai, jo pehle se customer hai. Bill usi ke naam par katega, purana baki ₹{custBalance(existingByPhone.id).baki} hai.
                {naamAlagHai && (
                  <div style={{ marginTop: 6, color: '#dc2626', fontWeight: 'bold' }}>
                    ⚠️ Tumne naam "{waName.trim()}" likha hai, par ye number {existingByPhone.name} ka hai. Bill {existingByPhone.name} ke naam par hi katega. Ye koi aur aadmi hai toh uska apna number daalo.
                  </div>
                )}
                <button onClick={() => selectCustomer(existingByPhone)} className="btn-hover" style={{ display: 'block', width: '100%', marginTop: 10, background: '#0f172a', color: '#fff', padding: 11, borderRadius: 9, border: 'none', fontWeight: 'bold', fontSize: 13 }}>
                  ✅ {existingByPhone.name} Ko Hi Chuno
                </button>
              </div>
            )}
            {hasWalkInInfo && !existingByPhone && (
              <p className="slide-up" style={{ margin: '10px 0 0', fontSize: 12.5, color: '#166534' }}>
                ✅ Bill katte hi ye naya Customer ban jayega{waPhoneSahi ? ` aur bill WhatsApp par bhej sakoge (${cleanWaPhone})` : ''}
              </p>
            )}
            {waPhone.trim() && !waPhoneSahi && (
              <p className="slide-up" style={{ margin: '10px 0 0', fontSize: 12.5, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Number poora 10 ank ka daalo, +91 wala bhi chalega, ya khaali chhod do</p>
            )}
            {waPhone.trim() && waPhoneSahi && !existingByPhone && (
              <p className="slide-up" style={{ margin: '10px 0 0', fontSize: 12.5, color: '#166534', fontWeight: 'bold' }}>✅ Number sahi hai: {cleanWaPhone}</p>
            )}
          </div>
        )}

        {selectedCustomer ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
            <span style={{ background: bal.baki > 0 ? '#fef2f2' : '#f0fdf4', color: bal.baki > 0 ? '#dc2626' : '#16a34a', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>{bal.baki > 0 ? `🔴 Old Balance: ₹${bal.baki}` : '✅ Balance Clear (Cash Bills Not Counted)'}</span>
            <span style={{ background: '#f1f5f9', padding: '6px 12px', borderRadius: 20 }}>Cash Purchases: ₹{cashSales(selectedCustomer.id)} • UPI Purchases: ₹{upiSales(selectedCustomer.id)} • Udhaar: ₹{bal.udhaar} • Jama (Old Dues): ₹{bal.jama}</span>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
            <span style={{ background: '#f0fdf4', color: '#16a34a', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>🚶 Walk-in Customer - Cash Sale ₹{historyCash} • UPI Sale ₹{historyUpi} • Bills: {history.length}</span>
            <span style={{ background: '#f1f5f9', padding: '6px 12px', borderRadius: 20 }}>Walk-in ki History neeche History Tab me dikhegi</span>
          </div>
        )}
      </div>

      <div className="no-print anim anim-2" style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button onClick={() => setTab('add')} className={`tab-btn ${tab === 'add' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📦 1. Add Products<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>Tap ya 📷 Scan</small></button>
        <button onClick={() => setTab('cart')} className={`tab-btn ${tab === 'cart' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: tab === 'cart' ? '#0f172a' : '#fff', fontWeight: 'bold', position: 'relative' }}>🛒 2. Cart & Bill<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>{cart.length} Items - ₹{total}</small>{cart.length > 0 && <span className="badge-pop" style={{ position: 'absolute', top: -6, right: -2, background: '#dc2626', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 20 }}>{cart.length}</span>}</button>
        <button onClick={() => setTab('history')} className={`tab-btn ${tab === 'history' ? 'active' : ''}`} style={{ flex: 1, padding: '13px 8px', borderRadius: 12, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📜 3. Purchase History<br /><small style={{ fontWeight: 'normal', opacity: 0.7 }}>{selectedCustomer ? `${selectedCustomer.name} (${history.length})` : `Walk-in (${history.length})`}</small></button>
      </div>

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
          <input className="input" placeholder="🔍 Wapas aaya saaman dhoondho..." value={retSearch} onChange={e => setRetSearch(e.target.value)} />
          <div style={{ display: 'grid', gap: 6, marginTop: 8, maxHeight: 220, overflowY: 'auto' }}>
            {products
              .filter((p: any) => p.name.toLowerCase().includes(retSearch.toLowerCase()) || String(p.barcode || '').includes(retSearch.trim()))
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
                  <span><b>{retProduct === p.id ? '✅ ' : ''}{p.name}</b> <small style={{ color: '#64748b' }}>Stock {p.stock}</small>{p.location && <small style={{ display: 'block', color: '#7c3aed', fontWeight: 'bold' }}>📍 {p.location} me wapas rakho</small>}</span>
                  <b style={{ color: '#dc2626', flexShrink: 0 }}>₹{p.price}</b>
                </div>
              ))}
            {products.filter((p: any) => p.name.toLowerCase().includes(retSearch.toLowerCase()) || String(p.barcode || '').includes(retSearch.trim())).length === 0 && (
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
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" placeholder="🔍 Naam, Barcode ya Jagah likho - jaise godown..." value={search} onChange={e => setSearch(e.target.value)} style={{ flex: 1 }} />
            <button onClick={startScan} className="btn-hover scan-btn" style={{ background: '#16a34a', color: '#fff', padding: '0 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', whiteSpace: 'nowrap' }}>📷 Scan</button>
          </div>
          {cart.length > 0 && <p className="slide-up" style={{ fontSize: 12.5, color: '#166534', fontWeight: 'bold', margin: '8px 0 0' }}>🛒 Cart me {cart.length} saaman - ₹{total}</p>}
          <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0' }}>Step 2 - Saaman par tap karo, ya 📷 Scan dabake barcode dikhao. Dono se cart me jud jayega.</p>
          <div className="prod-grid">
            {filteredProducts.map((p: any, idx: number) => {
              const isOut = Number(p.stock) <= 0
              const isLow = Number(p.stock) > 0 && Number(p.stock) <= 5
              const inCart = cart.find((x: any) => x.id === p.id)?.qty || 0
              return (
                <div key={p.id} onClick={() => addToCart(p)} className="prod" style={{ animationDelay: `${Math.min(idx, 12) * 0.03}s`, background: isOut ? '#fef2f2' : isLow ? '#fffbeb' : '#fff', padding: 12, borderRadius: 12, border: `2px solid ${isOut || isLow ? '#dc2626' : '#e2e8f0'}`, borderLeft: `5px solid ${isOut ? '#dc2626' : isLow ? '#f59e0b' : '#16a34a'}`, opacity: isOut ? 0.6 : 1, position: 'relative' }}>
                  {inCart > 0 && <span className="badge-pop" style={{ position: 'absolute', top: -6, right: -6, background: '#16a34a', color: '#fff', fontSize: 11, fontWeight: 'bold', padding: '3px 8px', borderRadius: 20 }}>✓ In Cart: {inCart}</span>}
                  <b style={{ fontSize: 14, display: 'block' }}>{p.name} {p.serial_no && <span style={{ background: '#0f172a', color: '#fff', fontSize: 10, padding: '1px 7px', borderRadius: 12 }}>#{p.serial_no}</span>}</b>
                  <span style={{ color: '#dc2626', fontWeight: 'bold' }}>₹{p.price}</span>
                  <span style={{ fontSize: 11, display: 'block', color: isOut ? '#dc2626' : isLow ? '#d97706' : '#64748b', fontWeight: 'bold' }}>{isOut ? '❌ OUT' : isLow ? `⚠️ LOW - ${p.stock} Left` : `Stock: ${p.stock}`}</span>
                  <span style={{ fontSize: 10.5, display: 'block', color: p.barcode ? '#16a34a' : '#cbd5e1' }}>{p.barcode ? `🏷️ ${p.barcode}` : '🏷️ Barcode nahi hai'}</span>
                  {p.location && <span style={{ fontSize: 11, display: 'block', color: '#7c3aed', fontWeight: 'bold' }}>📍 {p.location}</span>}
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
          <h3 style={{ margin: '0 0 4px' }}>🛒 Cart & Bill - {selectedCustomer?.name || existingByPhone?.name || waName.trim() || 'Walk-in Customer'}</h3>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Yaha sirf wahi Product dikhenge jo tumne Cart me add kiye hai, tap karke ya 📷 scan karke. Daam badalna hai toh peele khane me naya daam likh do, sirf is bill ke liye hoga.</p>
          {cart.length === 0 && <div style={{ textAlign: 'center', padding: 20 }}><p style={{ color: '#94a3b8' }}>Cart is empty.</p><button onClick={() => setTab('add')} className="btn-hover" style={{ background: '#0f172a', color: '#fff', padding: '11px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>← Go to Add Products</button></div>}
          {cart.map((x: any) => {
            const daamBadla = Number(x.price) !== Number(x.origPrice ?? x.price)
            return (
              <div key={x.id} className="slide-up" style={{ padding: '12px 0', borderBottom: '1px solid #f1f5f9', background: daamBadla ? '#fffbeb' : 'transparent', borderRadius: 10, paddingLeft: daamBadla ? 8 : 0, paddingRight: daamBadla ? 8 : 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                  <b>📦 {x.name}</b>
                  <b style={{ color: daamBadla ? '#d97706' : '#0f172a' }}>₹{Number(x.price || 0) * Number(x.qty)}</b>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <button onClick={() => changeQty(x.id, -1)} className="small-btn" style={{ width: 36, height: 36, background: '#fee2e2', color: '#dc2626', fontSize: 18 }}>−</button>
                  <input type="number" value={x.qty} onChange={e => setQtyDirect(x.id, e.target.value)} style={{ width: 56, textAlign: 'center', fontWeight: 'bold', padding: '8px 4px', borderRadius: 8, border: '1px solid #ddd', fontSize: 16 }} />
                  <button onClick={() => changeQty(x.id, 1)} className="small-btn" style={{ width: 36, height: 36, background: '#dcfce7', color: '#16a34a', fontSize: 18 }}>+</button>
                  <span style={{ fontSize: 13, fontWeight: 'bold' }}>× ₹</span>
                  <input
                    type="number"
                    value={x.price}
                    onChange={e => setPriceDirect(x.id, e.target.value)}
                    className="price-input"
                    style={{ width: 78, textAlign: 'center', fontWeight: 'bold', padding: '8px 4px', borderRadius: 8, border: `2px solid ${daamBadla ? '#f59e0b' : '#fde68a'}`, background: '#fffbeb', fontSize: 16, color: daamBadla ? '#d97706' : '#0f172a' }}
                  />
                  {daamBadla && (
                    <button onClick={() => setPriceDirect(x.id, String(x.origPrice))} className="small-btn slide-up" style={{ background: '#fef3c7', color: '#92400e', padding: '8px 10px', fontSize: 12 }}>
                      ↩️ Asli ₹{x.origPrice}
                    </button>
                  )}
                  <span style={{ fontSize: 12, color: '#64748b' }}>Stock: {products.find((p: any) => p.id === x.id)?.stock}</span>
                  <button onClick={() => setCart(cart.filter((y: any) => y.id !== x.id))} className="small-btn" style={{ marginLeft: 'auto', background: '#fee2e2', color: '#dc2626', padding: '8px 12px' }}>✕ Remove</button>
                </div>
                {daamBadla && (
                  <p className="slide-up" style={{ margin: '6px 0 0', fontSize: 12, color: '#92400e' }}>
                    🏷️ Daam badla hai: <s>₹{x.origPrice}</s> → <b>₹{x.price}</b> {Number(x.price) < Number(x.origPrice) ? `(₹${(Number(x.origPrice) - Number(x.price)) * Number(x.qty)} chhoot)` : `(₹${(Number(x.price) - Number(x.origPrice)) * Number(x.qty)} zyada)`} • Stock wala daam nahi badlega
                  </p>
                )}
              </div>
            )
          })}
          {cart.length > 0 && (
            <>
              <button onClick={() => setTab('add')} className="btn-hover" style={{ width: '100%', marginTop: 12, background: '#f0fdf4', color: '#166534', padding: 12, borderRadius: 10, border: '1px solid #bbf7d0', fontWeight: 'bold' }}>📷 Aur Saaman Scan / Add Karna Hai →</button>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 12 }}><span>Subtotal</span><b>₹{subtotal}</b></div>
              {daamChhoot !== 0 && (
                <div className="slide-up" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: daamChhoot > 0 ? '#d97706' : '#64748b' }}>
                  <span>🏷️ Daam badalne se {daamChhoot > 0 ? 'chhoot' : 'zyada'}</span>
                  <b>{daamChhoot > 0 ? `-₹${daamChhoot}` : `+₹${Math.abs(daamChhoot)}`}</b>
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}><span style={{ fontSize: 13 }}>Discount ₹</span><input type="number" placeholder="0" value={discount} onChange={e => setDiscount(e.target.value)} className="input" style={{ flex: 1, padding: '8px 10px' }} /></div>
              <h2 style={{ margin: '12px 0' }}>Total: ₹{total}</h2>
              {kulGhata > 0 && (
                <div className="slide-up" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 12, borderRadius: 12, marginBottom: 10 }}>
                  <b style={{ color: '#dc2626' }}>🔴 Ye bill ghate me hai - ₹{kulGhata} ka ghata</b>
                  <div style={{ fontSize: 12.5, color: '#7f1d1d', marginTop: 4, lineHeight: 1.65 }}>
                    Kul laagat ₹{kulLaagat}, bill ₹{total}.<br />
                    {ghataWale.length > 0
                      ? ghataWale.map((x: any) => `${x.name}: kharid ₹${x.buy_price}, bech rahe ho ₹${x.price}`).join(' • ')
                      : 'Daam theek hai, discount zyada ho gaya hai.'}
                    <br />{(myRole === 'owner' || myRole === 'super_admin') ? 'Tum Owner ho, bill kat jayega par app do baar poochhega.' : 'Bill nahi katega. Daam badhao, discount ghatao, ya Owner ko request bhejo.'}
                  </div>
                </div>
              )}
              {selectedCustomer && <p style={{ fontSize: 12, color: '#64748b' }}>Old Balance ₹{bal.baki} {payMode !== 'cash' ? `→ New Balance ₹${newBaki}` : '(Cash - Balance will NOT change)'}</p>}
              {!selectedCustomer && hasWalkInInfo && <p style={{ fontSize: 12, color: '#166534' }}>✅ {existingByPhone ? `${existingByPhone.name} ke naam par bill katega, purana baki ₹${custBalance(existingByPhone.id).baki}` : 'Naya Customer ban jayega aur bill usi ke naam par katega'}</p>}
              {!selectedCustomer && !hasWalkInInfo && <p style={{ fontSize: 12, color: '#64748b' }}>🚶 Walk-in Customer - Cash Bill, History me Walk-in me dikhega</p>}

              <div className="pay-grid">
                <button onClick={() => { setPayMode('cash'); setCashPaid('') }} className="btn-hover" style={{ padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'cash' ? '#16a34a' : '#fff', color: payMode === 'cash' ? '#fff' : '#000', fontWeight: 'bold', fontSize: 13.5 }}>💵 Cash</button>
                <button onClick={() => { setPayMode('upi'); setCashPaid('') }} className="btn-hover" style={{ padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'upi' ? '#7c3aed' : '#fff', color: payMode === 'upi' ? '#fff' : '#000', fontWeight: 'bold', fontSize: 13.5 }}>📷 UPI</button>
                <button onClick={() => setPayMode('cashupi')} className="btn-hover" style={{ padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'cashupi' ? 'linear-gradient(135deg,#16a34a,#7c3aed)' : '#fff', color: payMode === 'cashupi' ? '#fff' : '#000', fontWeight: 'bold', fontSize: 13.5 }}>💵+📷 Cash+UPI</button>
                <button onClick={() => setPayMode('udhaar')} className="btn-hover" style={{ padding: 12, borderRadius: 10, border: '1px solid #ddd', background: payMode === 'udhaar' ? '#dc2626' : '#fff', color: payMode === 'udhaar' ? '#fff' : '#000', fontWeight: 'bold', fontSize: 13.5 }}>🔴 Credit</button>
              </div>

              {payMode === 'upi' && (
                <div className="slide-up" style={{ background: 'linear-gradient(135deg,#f5f3ff,#ede9fe)', border: '1px solid #ddd6fe', borderRadius: 12, padding: 12, marginTop: 10, fontSize: 13, lineHeight: 1.6 }}>
                  📷 Bill katte hi <b>₹{total} ka QR</b> dikhega. Graahak scan karke paise de, phir <b>✅ Paise Aa Gaye</b> dabana. App do baar poochhega, bank ka message dekh ke hi haan karna. Paise na aaye toh bill udhaar me hi rahega, hisaab bigdega nahi.
                  {bal.baki > 0 && <div style={{ marginTop: 6 }}>Purana baki <b>₹{bal.baki}</b> hai. Bill ke neeche chun sakte ho ki QR <b>sirf aaj ke ₹{total}</b> ka bane, <b>kul ₹{bal.baki + total}</b> ka, ya <b>marzi ki rakam</b> ka.</div>}
                  {shopUpi
                    ? <div style={{ marginTop: 6, color: '#5b21b6', wordBreak: 'break-all' }}>UPI: <b>{shopUpi}</b></div>
                    : <div style={{ color: '#dc2626', fontWeight: 'bold', marginTop: 6 }}>⚠️ Dukaan ki UPI ID abhi daali nahi hai, QR nahi banega. Shop Setup me jaake daal do.</div>}
                </div>
              )}

              {payMode === 'cashupi' && (
                <div className="slide-up" style={{ background: 'linear-gradient(135deg,#f0fdf4,#f5f3ff)', border: '1px solid #ddd6fe', borderRadius: 12, padding: 12, marginTop: 10 }}>
                  <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 8 }}>💵 Cash Kitna De Raha Hai? Baaki Ka QR Banega</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 14, fontWeight: 'bold' }}>Cash ₹</span>
                    <input type="number" placeholder="Ex: 200" value={cashPaid} onChange={e => setCashPaid(e.target.value)} className="input" style={{ flex: 1, padding: '10px 12px', fontSize: 16, fontWeight: 'bold' }} />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10, fontSize: 13 }}>
                    <span style={{ background: '#dcfce7', color: '#166534', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>💵 Cash: ₹{cashPart}</span>
                    <span style={{ background: '#ede9fe', color: '#5b21b6', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold' }}>📷 QR Se: ₹{creditPart}</span>
                    <span style={{ background: '#f1f5f9', padding: '6px 12px', borderRadius: 20 }}>Total: ₹{total}</span>
                  </div>
                  <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#64748b', lineHeight: 1.6 }}>
                    Bill katte hi <b>₹{creditPart} ka QR</b> dikhega. Paise aa jaye toh <b>✅ Paise Aa Gaye</b> dabana. Na aaye toh ₹{creditPart} udhaar me rahega, cash wala hissa hisaab me chadh chuka hoga.
                  </p>
                  {(Number(cashPaid) || 0) > total && <p style={{ margin: '8px 0 0', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Cash Bill se zyada hai! Cash ₹{total} se kam daalo.</p>}
                  {!shopUpi && <p style={{ margin: '8px 0 0', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Dukaan ki UPI ID abhi daali nahi hai, QR nahi banega. Shop Setup me jaake daal do.</p>}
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
                <>
                  <button onClick={checkout} disabled={billBanRaha} className="btn-hover" style={{ width: '100%', marginTop: 10, background: billBanRaha ? '#94a3b8' : payMode === 'upi' ? '#7c3aed' : payMode === 'cashupi' ? 'linear-gradient(135deg,#16a34a,#7c3aed)' : '#0f172a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: billBanRaha ? 0.7 : 1 }}>{billBanRaha ? '⏳ Ruko, bill ban raha hai...' : payMode === 'upi' ? `📷 Bill Banao aur QR Dikhao - ₹${total}` : payMode === 'cashupi' ? `💵+📷 Bill Banao - Cash ₹${cashPart} + QR ₹${creditPart}` : payMode === 'udhaar' && cashPart > 0 && creditPart > 0 ? `✅ Complete Bill - Cash ₹${cashPart} + Udhaar ₹${creditPart}` : `✅ Complete Bill - ₹${total} (${cart.length} Items)`}</button>
                  <button onClick={holdBill} disabled={billBanRaha} className="btn-hover" style={{ width: '100%', marginTop: 8, background: '#fffbeb', color: '#92400e', padding: 13, borderRadius: 10, border: '1px solid #fde68a', fontWeight: 'bold', opacity: billBanRaha ? 0.6 : 1 }}>⏸️ Ye Bill Roko (Hold) - Dusra Bill Kaatna Hai</button>
                </>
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
              <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Phone: {selectedCustomer.phone || 'No Phone'} • Cash Purchases: ₹{cashSales(selectedCustomer.id)} • UPI Purchases: ₹{upiSales(selectedCustomer.id)} • Credit ₹{bal.udhaar} • Jama (Old Dues) ₹{bal.jama} • <b style={{ color: bal.baki > 0 ? '#dc2626' : '#16a34a' }}>Balance ₹{bal.baki}</b></p>
            </>
          ) : (
            <>
              <h3 style={{ margin: '0 0 4px' }}>🚶 Walk-in Customer - Full Purchase History</h3>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Bina Naam wale Grahak - Total Bills: {history.length} • Cash Sale ₹{historyCash} • UPI Sale ₹{historyUpi} • Credit Sale ₹{historyCredit} • Total ₹{historyTotal}</p>
            </>
          )}
          <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#0284c7', background: '#f0f9ff', border: '1px solid #bae6fd', padding: '8px 10px', borderRadius: 9 }}>
            👆 <b>Bill dobara bhejna hai?</b> Neeche bill wali line par tap karo, bill ban jayega, WhatsApp par bhej sakoge.
          </p>
          {history.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>{selectedCustomer ? 'Is Grahak ki abhi koi History nahi hai.' : 'Abhi tak koi Walk-in Bill nahi kata hai. Walk-in select karke Bill kaato, fir yaha dikhega.'}</p>}
          {history.map((h: any) => {
            const cash = isCashBill(h)
            const upiBill = isUpiBill(h)
            const cred = isCreditBill(h)
            const upiJama = String(h.note || '').startsWith('UPI Jama')
            const isReturn = String(h.note || '').startsWith('Return')
            const isCancel = String(h.note || '').startsWith('Cancel')
            return (
              <div key={h.id} onClick={() => openOldBill(h)} className="hist-row" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '10px 8px', borderBottom: '1px solid #f1f5f9', background: isCancel ? '#f1f5f9' : isReturn ? '#fff7ed' : cash ? '#f0fdf4' : cred ? '#fef2f2' : (upiJama || upiBill) ? '#f5f3ff' : 'transparent', borderRadius: 8, opacity: isCancel ? 0.75 : 1 }}>
                <div style={{ minWidth: 0 }}><b style={{ color: isCancel ? '#64748b' : h.type === 'udhaar' ? '#dc2626' : isReturn ? '#ea580c' : (upiJama || upiBill) ? '#7c3aed' : '#16a34a', textDecoration: isCancel ? 'line-through' : 'none' }}>{isCancel ? '❌ Bill Cancel' : isReturn ? '↩️ Maal Wapas' : cash ? '💵 Cash Sale' : upiBill ? '📱 UPI Sale' : cred ? '🔴 Credit Sale' : upiJama ? '📷 UPI Jama' : h.type === 'udhaar' ? '🔴 Credit' : '🟢 Received (Old Due)'}</b>{!isCancel && !isReturn && <span style={{ fontSize: 11, color: '#0284c7', fontWeight: 'bold' }}> 👆 Bill Dekho</span>}<br /><small style={{ color: '#64748b' }}>{dikhaoTime(h.created_at)}</small><br /><small>{h.note || ''}</small></div>
                <b style={{ color: isCancel ? '#64748b' : h.type === 'udhaar' ? '#dc2626' : isReturn ? '#ea580c' : (upiJama || upiBill) ? '#7c3aed' : '#16a34a', flexShrink: 0 }}>₹{h.amount}</b>
              </div>
            )
          })}
        </div>
      )}
            {lastBill && (
        <div style={{ marginTop: 14, display: 'grid', gap: 12 }}>
          {lastBill.purana && (
            <div className="no-print slide-up" style={{ maxWidth: 400, margin: '0 auto', width: '100%', background: '#f0f9ff', border: '1px solid #bae6fd', color: '#075985', padding: 12, borderRadius: 12, textAlign: 'center', fontWeight: 'bold', fontSize: 13.5, lineHeight: 1.6 }}>
              📜 Ye purana bill hai - {dikhaoTareekh(lastBill.date)}<br />
              <small style={{ fontWeight: 'normal' }}>{lastBill.cancelHoSakta ? 'Galat bill hai toh neeche ❌ Cancel wala button hai. Stock aur hisaab dono ulte ho jayenge.' : 'WhatsApp par bhej sakte ho, photo bhej sakte ho, print kar sakte ho. Is bill me number nahi hai, isliye Cancel nahi hoga.'}</small>
            </div>
          )}
          <div ref={billRef} className="print-bill bill-pop" style={{ background: '#fff', padding: 20, borderRadius: 14, maxWidth: 400, margin: '0 auto', width: '100%', position: 'relative', overflow: 'hidden' }}>
            {cancelled && (
              <div className="cancel-stamp" style={{ position: 'absolute', top: '38%', left: '50%', marginLeft: -105, width: 210, textAlign: 'center', border: '5px solid #dc2626', color: '#dc2626', fontSize: 34, fontWeight: 'bold', padding: '6px 0', borderRadius: 12, letterSpacing: 3, opacity: 0.9, pointerEvents: 'none', zIndex: 2 }}>CANCEL</div>
            )}
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ margin: 0 }}>{(lastBill.shopName || shopName).toUpperCase()}</h2>
              {lastBill.purana && <p style={{ margin: '2px 0', fontSize: 11, color: '#0284c7', fontWeight: 'bold' }}>(Purana Bill Dobara Bheja Hai)</p>}
              <p style={{ margin: '2px 0', fontSize: 12, color: '#64748b' }}>{lastBill.shopAddress || shopAddress}{((lastBill.shopAddress || shopAddress) && (lastBill.shopPhone || shopPhone)) ? ' | ' : ''}{(lastBill.shopPhone || shopPhone) ? `📞 ${lastBill.shopPhone || shopPhone}` : ''}</p>
              <p style={{ margin: '4px 0', fontSize: 12, color: '#64748b' }}>Bill No: {lastBill.id} | {dikhaoTime(lastBill.date)}</p>
              <p style={{ margin: '4px 0', fontSize: 13 }}><b>Customer:</b> {lastBill.customer}</p>
              <hr />
            </div>
            {lastBill.items.map((x: any) => {
              const daamBadla = Number(x.price) !== Number(x.origPrice ?? x.price)
              return (
                <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '4px 0' }}>
                  <span>{x.name} x {x.qty}{Number(x.price) > 0 ? <> @ {daamBadla && <s style={{ color: '#94a3b8' }}>₹{x.origPrice}</s>} ₹{x.price}</> : ''}</span>
                  <b>{Number(x.price) > 0 ? `₹${Number(x.price) * Number(x.qty)}` : ''}</b>
                </div>
              )
            })}
            <hr />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b' }}><span>Subtotal</span><span>₹{lastBill.subtotal}</span></div>
            {lastBill.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b' }}><span>Discount</span><span>-₹{lastBill.discount}</span></div>}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, marginTop: 4 }}><b>Total</b><b>₹{lastBill.total}</b></div>
            {lastBill.cashPart > 0 && lastBill.creditPart > 0 && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#16a34a', marginTop: 6 }}><span>💵 Cash Diya</span><b>₹{lastBill.cashPart}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: lastBill.mode === 'cashupi' ? '#7c3aed' : '#dc2626' }}>
                  <span>{lastBill.mode === 'cashupi' ? (upiPaid ? '📷 UPI Diya' : '📷 UPI Baki') : '🔴 Udhaar Baki'}</span>
                  <b>₹{lastBill.mode === 'cashupi' && upiPaid ? paidAmt : lastBill.creditPart}</b>
                </div>
              </>
            )}
            {lastBill.customer !== 'Walk-in Customer' && !cancelled && (
              <>
                <hr />
                {lastBill.purana ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, color: (lastBill.newBaki || 0) > 0 ? '#dc2626' : '#16a34a' }}><b>Abhi Kul Dena Hai</b><b>₹{lastBill.newBaki || 0}</b></div>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b' }}><span>Purana Baki</span><span>₹{lastBill.oldBaki || 0}</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, color: (lastBill.newBaki || 0) > 0 ? '#dc2626' : '#16a34a' }}><b>Kul Dena Hai</b><b>₹{lastBill.newBaki || 0}</b></div>
                  </>
                )}
              </>
            )}

            {(lastBill.shopUpi || shopUpi) && !cancelled && (() => {
              const upi = lastBill.shopUpi || shopUpi
              const due = upiPaid ? 0 : qrAmount(lastBill)
              const upiLink = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(lastBill.shopName || shopName)}${due > 0 ? `&am=${Number(due).toFixed(2)}` : ''}&cu=INR`
              return (
                <div style={{ textAlign: 'center', marginTop: 12, borderTop: '1px dashed #cbd5e1', paddingTop: 12 }}>
                  {due > 0 ? (
                    <>
                      <div style={{ fontSize: 14, fontWeight: 'bold' }}>📷 Scan karke ₹{due} do</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{qrMode === 'custom' ? `Marzi ki rakam, baaki ₹${Number(lastBill.newBaki || 0) - due} baad me` : qrMode === 'bill' && due < Number(lastBill.newBaki || 0) ? (lastBill.mode === 'cashupi' ? 'Cash ke baad baaki hissa' : 'Sirf is bill ka') : 'Purana baki milake kul'}</div>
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
                    <div style={{ fontSize: 15, fontWeight: 'bold', color: '#16a34a' }}>{upiPaid ? `✅ Paise Mil Gaye${paidAmt ? ` ₹${paidAmt}` : ''}` : qrMode === 'custom' ? '✏️ Neeche rakam likho, QR ban jayega' : '✅ Paise Mil Gaye'}</div>
                  )}
                  <div style={{ fontSize: 12.5, color: '#334155', wordBreak: 'break-all', marginTop: 4 }}>UPI: <b>{upi}</b></div>
                </div>
              )
            })()}

            <p style={{ textAlign: 'center', fontSize: 12, marginTop: 12 }}>Payment: {cancelled ? '❌ BILL CANCEL HO GAYA' : upiPaid ? (lastBill.mode === 'cashupi' ? `Cash ₹${lastBill.cashPart} + UPI ₹${paidAmt} ✅ PAID` : `UPI ✅ PAID ₹${paidAmt || lastBill.total}`) : lastBill.mode === 'cashupi' ? `Cash ₹${lastBill.cashPart} ✅ + UPI ₹${lastBill.creditPart} 📷 Baki` : lastBill.mode === 'upi' ? 'UPI 📷 Paise Baki' : lastBill.mode === 'udhaar' && lastBill.cashPart > 0 && lastBill.creditPart > 0 ? 'Partial - Cash + Credit' : lastBill.mode === 'cash' || lastBill.creditPart === 0 ? 'Cash ✅' : 'Credit 🔴'}<br />Thank You! 🙏<br />{(lastBill.shopPhone || shopPhone) ? `📞 ${lastBill.shopPhone || shopPhone}` : ''}</p>
          </div>

          <div className="no-print slide-up" style={{ maxWidth: 400, margin: '0 auto', width: '100%', display: 'grid', gap: 10 }}>

            {!upiPaid && !cancelled && (lastBill.shopUpi || shopUpi) && Number(lastBill.newBaki || 0) > 0 && (
              <div className="slide-up" style={{ background: 'linear-gradient(135deg,#f5f3ff,#ede9fe)', border: '1px solid #ddd6fe', padding: 12, borderRadius: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 'bold', marginBottom: 8 }}>📷 QR kitne ka banau?</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <button onClick={() => setQrMode('bill')} className="qr-choice" style={{ padding: '12px 4px', borderRadius: 10, border: '1px solid #ddd', fontWeight: 'bold', fontSize: 12.5, background: qrMode === 'bill' ? '#7c3aed' : '#fff', color: qrMode === 'bill' ? '#fff' : '#0f172a' }}>
                    {lastBill.mode === 'cashupi' ? 'Baaki Hissa' : 'Sirf Aaj Ka'}<br />₹{Math.min(Number(lastBill.cashPart) > 0 && Number(lastBill.creditPart) > 0 ? Number(lastBill.creditPart) : Number(lastBill.total || 0), Number(lastBill.newBaki || 0))}
                  </button>
                  <button onClick={() => setQrMode('total')} className="qr-choice" style={{ padding: '12px 4px', borderRadius: 10, border: '1px solid #ddd', fontWeight: 'bold', fontSize: 12.5, background: qrMode === 'total' ? '#7c3aed' : '#fff', color: qrMode === 'total' ? '#fff' : '#0f172a' }}>
                    Kul Baki<br />₹{lastBill.newBaki}
                  </button>
                  <button onClick={() => setQrMode('custom')} className="qr-choice" style={{ padding: '12px 4px', borderRadius: 10, border: '1px solid #ddd', fontWeight: 'bold', fontSize: 12.5, background: qrMode === 'custom' ? '#7c3aed' : '#fff', color: qrMode === 'custom' ? '#fff' : '#0f172a' }}>
                    ✏️ Marzi Ki<br />Rakam
                  </button>
                </div>
                {qrMode === 'custom' && (
                  <div className="slide-up" style={{ marginTop: 10 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ fontSize: 14, fontWeight: 'bold' }}>₹</span>
                      <input
                        type="number"
                        placeholder={`Ex: 500 (Kul dena hai ₹${lastBill.newBaki})`}
                        value={customAmt}
                        onChange={e => setCustomAmt(e.target.value)}
                        className="input"
                        style={{ flex: 1, padding: '11px 12px', fontSize: 17, fontWeight: 'bold', textAlign: 'center' }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                      {[100, 200, 500, 1000].filter(v => v < Number(lastBill.newBaki || 0)).map(v => (
                        <button key={v} onClick={() => setCustomAmt(String(v))} className="qr-choice" style={{ padding: '7px 14px', borderRadius: 20, border: '1px solid #ddd6fe', background: Number(customAmt) === v ? '#7c3aed' : '#fff', color: Number(customAmt) === v ? '#fff' : '#5b21b6', fontWeight: 'bold', fontSize: 13 }}>₹{v}</button>
                      ))}
                    </div>
                    {(Number(customAmt) || 0) > Number(lastBill.newBaki || 0) && (
                      <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Kul dena hi ₹{lastBill.newBaki} hai, QR utne ka hi banega</p>
                    )}
                  </div>
                )}
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, lineHeight: 1.6 }}>
                  {qrMode === 'bill'
                    ? Number(lastBill.newBaki) > qrAmount(lastBill)
                      ? `Baaki ₹${Number(lastBill.newBaki) - qrAmount(lastBill)} waise hi rahega`
                      : 'Poora bill kat jayega'
                    : qrMode === 'total'
                      ? 'Purana baki bhi kat jayega, hisaab saaf ho jayega'
                      : qrAmount(lastBill) > 0
                        ? `₹${qrAmount(lastBill)} abhi jama hoga, baaki ₹${Number(lastBill.newBaki) - qrAmount(lastBill)} bacha rahega`
                        : 'Rakam likho, QR upar bill par ban jayega'}
                </div>
              </div>
            )}

            {!upiPaid && !cancelled && !lastBill.purana && Number(lastBill.newBaki || 0) > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button onClick={confirmUpiPaid} className="btn-hover" style={{ background: '#16a34a', color: '#fff', padding: 15, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 14, opacity: qrAmount(lastBill) > 0 ? 1 : 0.55 }}>
                  ✅ Paise Aa Gaye<br /><small>{qrAmount(lastBill) > 0 ? `₹${qrAmount(lastBill)} - Message Dekha?` : 'Rakam likho'}</small>
                </button>
                <button onClick={() => alert(lastBill.mode === 'cashupi' ? `🔴 Theek hai, cash ₹${lastBill.cashPart} hisaab me chadh gaya hai aur ₹${lastBill.creditPart} udhaar me rahega. QR wala bill WhatsApp par bhej do.` : '🔴 Theek hai, bill udhaar me hi rahega. QR wala bill WhatsApp par bhej do, graahak ghar se de dega.')} className="btn-hover" style={{ background: '#fff', color: '#dc2626', padding: 15, borderRadius: 12, border: '1px solid #fecaca', fontWeight: 'bold', fontSize: 14 }}>
                  ❌ Nahi Aaye, Udhaar
                </button>
              </div>
            )}
            {upiPaid && !cancelled && (
              <div className="slide-up" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', padding: 12, borderRadius: 12, textAlign: 'center', fontWeight: 'bold', fontSize: 14, lineHeight: 1.6 }}>
                ✅ UPI se ₹{paidAmt || lastBill.total} mil gaye, hisaab me jama ho gaya
                {lastBill.mode === 'cashupi' && <><br /><small>💵 Cash ₹{lastBill.cashPart} + 📷 UPI ₹{paidAmt} = ₹{Number(lastBill.cashPart) + Number(paidAmt)}</small></>}
                {Number(lastBill.newBaki || 0) > 0 && <><br /><small style={{ color: '#dc2626' }}>Ab bhi baki hai ₹{lastBill.newBaki}</small></>}
              </div>
            )}
            {cancelled && (
              <div className="slide-up" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: 12, borderRadius: 12, textAlign: 'center', fontWeight: 'bold', fontSize: 14, lineHeight: 1.6 }}>
                ❌ Ye bill cancel ho gaya hai<br />
                <small style={{ color: '#64748b' }}>Stock wapas badh gaya, hisaab ulta ho gaya. Naya bill banao.</small>
              </div>
            )}

            {!lastBill.phone && !cancelled && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 8 }}>📱 Customer ka WhatsApp Number Daalo</label>
                <input
                  className="input"
                  type="tel"
                  inputMode="numeric"
                  placeholder="Ex: 9876543210, +91 bhi chalega"
                  value={waPhone}
                  onChange={e => setWaPhone(e.target.value)}
                />
                {waPhone.trim() && !waPhoneSahi && <p className="slide-up" style={{ margin: '8px 0 0', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Number poora 10 ank ka daalo, +91 wala bhi chalega</p>}
                {waPhone.trim() && waPhoneSahi && <p className="slide-up" style={{ margin: '8px 0 0', fontSize: 12, color: '#166534', fontWeight: 'bold' }}>✅ Number sahi hai: {cleanWaPhone}</p>}
                <small style={{ color: '#64748b', fontSize: 12 }}>Upar number nahi dala tha, yaha daal ke bhej do</small>
              </div>
            )}

            <button onClick={shareBillImage} disabled={sharing} className="btn-hover" style={{ background: '#0f172a', color: '#fff', padding: 16, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 16, opacity: sharing ? 0.6 : 1 }}>
              {sharing ? '⏳ Bill ki tasveer ban rahi hai...' : '📤 Bill Share Karo (Photo)'}
            </button>
            <button onClick={sendWhatsApp} className="btn-hover wa-btn" style={{ background: '#25D366', color: '#fff', padding: 16, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 16 }}>
              💬 WhatsApp par Bill Bhejo (Likha Hua)
            </button>
            <button onClick={printBill} className="btn-hover" style={{ background: '#334155', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold' }}>
              🖨️ Print Bill
            </button>
            {!cancelled && (!lastBill.purana || lastBill.cancelHoSakta) && (
              <button onClick={cancelBill} disabled={cancelling} className="cancel-btn" style={{ background: '#fff', color: '#dc2626', padding: 14, borderRadius: 12, border: '1px solid #fecaca', fontWeight: 'bold', fontSize: 14, opacity: cancelling ? 0.6 : 1 }}>
                {cancelling ? '⏳ Cancel ho raha hai...' : '❌ Galat Bill Kat Gaya? Cancel Karo'}
              </button>
            )}
            <button
              onClick={() => { setLastBill(null); setUpiPaid(false); setPaidAmt(0); setCancelled(false); setCustomAmt(''); setWaName(''); setWaPhone(''); setTab('add') }}
              className="btn-hover"
              style={{ background: '#fff', color: '#0f172a', padding: 14, borderRadius: 12, border: '1px solid #ddd', fontWeight: 'bold' }}
            >
              ➕ Naya Bill Banao
            </button>
          </div>
        </div>
      )}
      {scanning && (
        <div className="no-print" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div className="bill-pop" style={{ width: '100%', maxWidth: 420, background: '#fff', borderRadius: 16, padding: 16 }}>
            <h3 style={{ margin: '0 0 10px', textAlign: 'center' }}>📷 Barcode Scan Karo</h3>
            <div className="scan-frame">
              <video ref={scanVideoRef} playsInline muted style={{ width: '100%', display: 'block', minHeight: 240, objectFit: 'cover' }} />
              <div className="scan-line" />
            </div>
            {lastScanned && <p className="slide-up" style={{ textAlign: 'center', fontSize: 16, fontWeight: 'bold', color: '#16a34a', margin: '12px 0 0' }}>{lastScanned}</p>}
            <p style={{ textAlign: 'center', fontSize: 13, color: '#64748b', margin: '8px 0', whiteSpace: 'pre-line' }}>{scanMsg}</p>
            <button onClick={stopScan} className="btn-hover" style={{ width: '100%', background: '#16a34a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 16 }}>✅ Ho Gaya - Bill Banao</button>
          </div>
        </div>
      )}
    </div>
  )
}
