'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, getEffectiveOwnerId, logKaam } from '../../lib/shop'
import { shopTypeData } from '../../lib/shopType'

export default function Customers() {
  const [ex, setEx] = useState<any>(shopTypeData())
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'pending' | 'clear' | 'nophone'>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [showPay, setShowPay] = useState<string | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payType, setPayType] = useState<'jama' | 'udhaar'>('jama')
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [showAdd, setShowAdd] = useState(true)
  const [showList, setShowList] = useState(true)
  const [showTop, setShowTop] = useState(true)
  const [topPeriod, setTopPeriod] = useState<'month' | 'quarter' | 'year'>('month')
  const [recordOf, setRecordOf] = useState<any>(null)
  const [showOffer, setShowOffer] = useState(false)
  const [offerText, setOfferText] = useState('')
  const [offerTo, setOfferTo] = useState<'all' | 'pending' | 'top'>('all')
  const [offerQueue, setOfferQueue] = useState<any[]>([])
  const [offerIndex, setOfferIndex] = useState(0)
  const [offerDone, setOfferDone] = useState<string[]>([])
  const [showGuide, setShowGuide] = useState(false)
  const [savingCustomer, setSavingCustomer] = useState(false)
  const [busy, setBusy] = useState(false)

  async function load() {
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    if (shopId) {
      const { data: dukaan } = await supabase.from('shops').select('shop_name, shop_type').eq('id', shopId).single()
      if (dukaan) {
        setEx({ ...shopTypeData(dukaan.shop_type, dukaan.shop_name) })
        setShopName(dukaan.shop_name || getCurrentShopName())
        try {
          localStorage.setItem('current_shop_name', dukaan.shop_name || '')
          localStorage.setItem('current_shop_type', dukaan.shop_type || 'Kirana')
        } catch (e) { }
      }
    }
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  const noteOf = (r: any) => String(r.note || '').trim().toLowerCase()
  function isUpiBill(r: any) { return r.type === 'jama' && noteOf(r).startsWith('upi bill') }
  function isCashBill(r: any) { return r.type === 'jama' && noteOf(r).includes('cash bill') }
  function isCreditBill(r: any) {
    const n = noteOf(r)
    return r.type === 'udhaar' && n.includes('bill') && !n.startsWith('cancel') && !n.startsWith('return')
  }
  function isBill(r: any) { return isCashBill(r) || isUpiBill(r) || isCreditBill(r) }
  const isPartial = (r: any) => isCashBill(r) && noteOf(r).includes('(partial)')

  function balance(cid: string) {
    const rows = ledger.filter((x: any) => x.customer_id === cid)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const bills = rows.filter((x: any) => isBill(x) && !isPartial(x))
    const shopping = bills.reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cashShopping = rows.filter((x: any) => isCashBill(x) && !isPartial(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const upiShopping = rows.filter((x: any) => isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const creditShopping = rows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const lastBill = bills[0]?.created_at
    const daysSince = lastBill ? Math.floor((Date.now() - new Date(lastBill).getTime()) / 86400000) : null
    return {
      udhaar, jama, baki: udhaar - jama, total: rows.length, last: rows[0]?.created_at,
      shopping, cashShopping, upiShopping, creditShopping, billCount: bills.length, lastBill, daysSince,
    }
  }

  function shoppingInPeriod(cid: string, days: number) {
    const from = Date.now() - days * 86400000
    const rows = ledger.filter((x: any) => x.customer_id === cid && isBill(x) && !isPartial(x) && new Date(x.created_at).getTime() >= from)
    return { amount: rows.reduce((a: number, b: any) => a + Number(b.amount), 0), bills: rows.length }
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
  function numberWalaGrahak(v: string, chhodId?: string) {
    const clean = saafPhone(v)
    if (clean.length !== 10) return null
    return customers.find((c: any) => c.id !== chhodId && saafPhone(c.phone || '') === clean) || null
  }

  async function addCustomer() {
    if (savingCustomer) return
    if (!name.trim()) return alert('Enter Customer Name')
    if (phone.trim() && !phoneSahiHai(phone)) {
      return alert('📱 Phone number poora 10 ank ka hona chahiye.\n\nAisa likho: 9876543210\n+91 wala bhi chalega: +91 98765 43210\n\nNahi daalna hai toh khaali chhod do.')
    }
    const cleanPhone = saafPhone(phone)
    const already = numberWalaGrahak(phone)
    if (already) return alert(`⚠️ Ye number pehle se ${already.name} ka hai!\n\nIs dukaan me ek number ka ek hi graahak hoga. Wahi customer list me hai, naya mat banao, usi ko chuno.\n\nAgar ye koi aur aadmi hai toh uska apna number daalo.`)
    setSavingCustomer(true)
    try {
      const shopId = getCurrentShopId()
      const ownerId = await getEffectiveOwnerId()
      const { error } = await supabase.from('customers').insert([{ name: name.trim(), phone: cleanPhone || null, shop_id: shopId, owner_id: ownerId }])
      if (error) return alert(error.message.includes('customers_one_phone_per_shop') ? '⚠️ Ye number is dukaan ke kisi graahak ka pehle se hai. Naya mat banao, purane wale ko chuno.' : error.message)
      logKaam('👤 Grahak Joda', `${name.trim()}${cleanPhone ? ` - 📱 ${cleanPhone}` : ' - Number nahi'}`)
      setName(''); setPhone(''); load()
      alert('✅ Customer ban gaya')
    } finally { setSavingCustomer(false) }
  }

  async function del(id: string, cname: string) {
    if (busy) return
    const b = balance(id)
    if (b.total > 0) {
      return alert(`🚫 ${cname} delete nahi hoga.\n\nUske naam par ${b.total} hisaab ki entry hai${b.baki > 0 ? ` aur ₹${b.baki.toLocaleString('en-IN')} baki hai` : ''}.\n\nGraahak hataya toh uska purana hisaab bhi ud jayega, isliye app rok raha hai. Hisaab saaf ho jaye tab bhi purani entry rehti hai, isliye aise graahak ko hatane ki jagah list me rehne do.`)
    }
    if (!confirm(`Delete ${cname}? Uska koi hisaab nahi hai.`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('customers').delete().eq('id', id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message.includes('foreign key') ? `🚫 ${cname} delete nahi hoga, uske naam par hisaab ya bill hai.` : error.message)
      logKaam('🗑️ Grahak Hataya', cname)
      load()
      alert(`✅ ${cname} hat gaya`)
    } finally { setBusy(false) }
  }

  function startEdit(c: any) {
    setEditingId(c.id); setEditName(c.name); setEditPhone(c.phone || '')
  }

  async function saveEdit(id: string) {
    if (busy) return
    if (!editName.trim()) return alert('Enter Name')
    if (editPhone.trim() && !phoneSahiHai(editPhone)) {
      return alert('📱 Phone number poora 10 ank ka hona chahiye.\n\nAisa likho: 9876543210\n+91 wala bhi chalega: +91 98765 43210\n\nNahi daalna hai toh khaali chhod do.')
    }
    const already = numberWalaGrahak(editPhone, id)
    if (already) return alert(`⚠️ Ye number pehle se ${already.name} ka hai!\n\nIs dukaan me ek number ka ek hi graahak hoga. Dusra number daalo, ya khaali chhod do.`)
    setBusy(true)
    try {
      const { error } = await supabase.from('customers').update({ name: editName.trim(), phone: saafPhone(editPhone) || null }).eq('id', id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message.includes('customers_one_phone_per_shop') ? '⚠️ Ye number is dukaan ke kisi graahak ka pehle se hai.' : error.message)
      const purana = customers.find((x: any) => x.id === id)
      logKaam('✏️ Grahak Badla', `${purana?.name || ''} ${purana?.phone || ''} se ${editName.trim()} ${saafPhone(editPhone) || 'number nahi'}`)
      setEditingId(null); load()
    } finally { setBusy(false) }
  }

  async function savePay(c: any) {
    if (busy) return
    if (!payAmount || Number(payAmount) <= 0) return alert('Enter Amount')
    setBusy(true)
    try {
      const shopId = getCurrentShopId()
      const ownerId = await getEffectiveOwnerId()
      const { error } = await supabase.from('ledger').insert([{
        customer_id: c.id,
        shop_id: shopId,
        owner_id: ownerId,
        type: payType,
        amount: Number(payAmount),
        note: payType === 'jama' ? `Payment Received - ${c.name}` : `Credit Given - ${c.name}`
      }])
      if (error) return alert(error.message)
      const pehleBaki = balance(c.id).baki
      const abBaki = payType === 'jama' ? pehleBaki - Number(payAmount) : pehleBaki + Number(payAmount)
      logKaam(payType === 'jama' ? '💵 Jama Aaya' : '📒 Udhaar Diya', `${c.name} - ₹${Number(payAmount).toLocaleString('en-IN')} - Baki ₹${pehleBaki.toLocaleString('en-IN')} se ₹${abBaki.toLocaleString('en-IN')}`)
      setShowPay(null); setPayAmount(''); load()
      alert(payType === 'jama' ? '✅ Payment Received!' : '🔴 Credit Added!')
    } finally { setBusy(false) }
  }

  function callCustomer(phone: string) {
    if (!phone) return alert('No phone number')
    window.open(`tel:${phone}`, '_self')
  }

  function whatsapp(c: any) {
    if (!c.phone) return alert('No phone number')
    const b = balance(c.id)
    const msg = b.baki > 0
      ? `🙏 *Namaste ${c.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nAapka *₹${b.baki}* ka hisab baki hai.\nUdhaar: ₹${b.udhaar} | Jama: ₹${b.jama}\n\nKripya jama kar dijiyega. 🙏`
      : `🙏 *Namaste ${c.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nAapka hisab *Clear* hai. Dhanyavaad! 🙏\nVisit Again!`
    const ph = String(c.phone).replace(/\D/g, '')
    const final = ph.length === 10 ? '91' + ph : ph
    window.open(`https://wa.me/${final}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  function whatsappBulao(c: any) {
    if (!c.phone) return alert('No phone number')
    const msg = `🙏 *Namaste ${c.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nBahut din ho gaye aap aaye nahi. Sab theek hai na?\nDukaan par naya maal aaya hai, ek baar ho jaiye. 🙏`
    const ph = String(c.phone).replace(/\D/g, '').slice(-10)
    window.open(`https://wa.me/91${ph}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  const enriched = customers.map((c: any) => ({ ...c, ...balance(c.id) }))
  const totalPending = enriched.reduce((a: number, b: any) => a + Math.max(0, b.baki), 0)
  const pendingCount = enriched.filter((c: any) => c.baki > 0).length
  const clearCount = enriched.filter((c: any) => c.baki <= 0).length
  const noPhoneCount = enriched.filter((c: any) => !c.phone).length
  const withPhoneCount = enriched.filter((c: any) => String(c.phone || '').replace(/\D/g, '').slice(-10).length === 10).length

  const OFFER_TEMPLATES = [
    { label: '🏪 Dukaan Ka Offer', text: ex.offer },
    { label: '🎉 Diwali Offer', text: 'Diwali ki shubhkamnaye! 🪔\nAaj se Diwali tak sab saaman par *10% chhoot*.\nJaldi aaiye, stock seemit hai!' },
    { label: '🎨 Holi Offer', text: 'Holi ki shubhkamnaye! 🎨\nRang, gulaal aur mithaas par *khaas chhoot*.\nAaj hi le jaiye!' },
    { label: '📦 Naya Maal Aaya', text: 'Dukaan par *naya maal* aa gaya hai! 📦\nTaza stock, sahi daam.\nEk baar ho jaiye.' },
    { label: '💰 Chhoot Wala Din', text: 'Aaj *khaas chhoot* wala din hai! 💰\nSab saaman par chhoot, sirf aaj ke liye.\nDer mat kijiye!' },
    { label: '🙏 Dhanyavaad', text: 'Aap hamare purane grahak hai, iske liye *dhanyavaad* 🙏\nAgle bill par aapke liye khaas chhoot rahegi.' },
  ]

  function offerList() {
    const withPhone = enriched.filter((c: any) => String(c.phone || '').replace(/\D/g, '').slice(-10).length === 10)
    if (offerTo === 'pending') return withPhone.filter((c: any) => c.baki > 0).sort((a: any, b: any) => b.baki - a.baki)
    if (offerTo === 'top') return [...withPhone].sort((a: any, b: any) => b.shopping - a.shopping).slice(0, 20)
    return withPhone
  }

  function startOffer() {
    if (!offerText.trim()) return alert('Pehle Offer likho, ya upar se namuna chuno')
    const list = offerList()
    if (list.length === 0) return alert('Inme se kisi ka number nahi hai')
    setOfferQueue(list); setOfferIndex(0); setOfferDone([])
  }

  function sendOfferTo(c: any) {
    const msg = `🙏 *Namaste ${c.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\n${offerText.trim()}${c.baki > 0 ? `\n\nℹ️ Aapka ₹${c.baki.toLocaleString('en-IN')} baki bhi hai.` : ''}`
    const ph = String(c.phone).replace(/\D/g, '').slice(-10)
    window.open(`https://wa.me/91${ph}?text=${encodeURIComponent(msg)}`, '_blank')
    if (!offerDone.includes(c.id)) setOfferDone([...offerDone, c.id])
  }

  let filtered = enriched.filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()) || (c.phone || '').includes(search))
  if (filter === 'pending') filtered = filtered.filter((c: any) => c.baki > 0)
  if (filter === 'clear') filtered = filtered.filter((c: any) => c.baki <= 0)
  if (filter === 'nophone') filtered = filtered.filter((c: any) => !c.phone)
  filtered = [...filtered].sort((a: any, b: any) => b.baki - a.baki)

  const periodDays = topPeriod === 'month' ? 30 : topPeriod === 'quarter' ? 90 : 365
  const periodLabel = topPeriod === 'month' ? 'Pichhle 30 Din' : topPeriod === 'quarter' ? 'Pichhle 3 Mahine' : 'Pichhla 1 Saal'
  const topList = enriched
    .map((c: any) => ({ ...c, period: shoppingInPeriod(c.id, periodDays) }))
    .filter((c: any) => c.period.amount > 0)
    .sort((a: any, b: any) => b.period.amount - a.period.amount)
    .slice(0, 10)
  const maxTop = Math.max(...topList.map((c: any) => c.period.amount), 1)
  const medal = (i: number) => i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`

  const inactive = enriched
    .filter((c: any) => c.daysSince !== null && c.daysSince >= 30)
    .sort((a: any, b: any) => b.daysSince - a.daysSince)

  function getStatus(c: any) {
    if (c.baki > 1000) return { label: `🔴 HIGH PENDING ₹${c.baki}`, bg: '#dc2626', cardBg: '#fef2f2', border: '#dc2626', text: '#dc2626' }
    if (c.baki > 0) return { label: `🟠 PENDING ₹${c.baki}`, bg: '#f59e0b', cardBg: '#fffbeb', border: '#f59e0b', text: '#d97706' }
    if (c.baki < 0) return { label: `🔵 ADVANCE ₹${Math.abs(c.baki)}`, bg: '#0284c7', cardBg: '#f0f9ff', border: '#0284c7', text: '#0284c7' }
    return { label: `✅ CLEAR - No Dues`, bg: '#16a34a', cardBg: '#ffffff', border: '#16a34a', text: '#16a34a' }
  }

  const recordRows = recordOf ? ledger.filter((x: any) => x.customer_id === recordOf.id) : []
  const recordBal = recordOf ? balance(recordOf.id) : null
  const recordMonth = recordOf ? shoppingInPeriod(recordOf.id, 30) : { amount: 0, bills: 0 }
  const recordFirst = recordRows.length ? recordRows[recordRows.length - 1]?.created_at : null
  const tareekh = (d: string) => new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
  const samay = (d: string) => new Date(d).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })
    return (
    <div className="page-wrap" key={ex.customer + shopName}>
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; overflow-x:hidden; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.45} }
        @keyframes pulseRed { 0%{box-shadow:0 0 0 0 rgba(220,38,38,0.4)} 100%{box-shadow:0 0 0 8px rgba(220,38,38,0)} }
        @keyframes popIn { 0% { opacity: 0; transform: scale(0.94) translateY(14px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes floaty { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes barGrow { from { width: 0; } }
        .anim { animation: fadeUp 0.4s ease both; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .card-high { animation: pulseRed 1.5s ease-out infinite; }
        .pop { animation: popIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .floaty { display:inline-block; animation: floaty 3s ease-in-out infinite; }
        .input { width:100%; min-width:0; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease; font-family: inherit; }
        .input:hover { border-color:#94a3b8; }
        .input:focus { border-color: #16a34a !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.18); transform: translateY(-1px); }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition:all 0.15s; font-family: inherit; }
        .small-btn:hover { transform: translateY(-2px); filter: brightness(1.07); box-shadow: 0 8px 18px rgba(0,0,0,0.16); }
        .small-btn:active { transform: scale(0.92); }
        .small-btn:disabled { transform:none; filter:none; box-shadow:none; cursor:not-allowed; }
        .filter-btn { cursor:pointer; transition: all 0.2s ease; font-family: inherit; }
        .filter-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.12); }
        .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .cust-card { transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .cust-card:hover { transform: translateY(-4px); box-shadow: 0 16px 32px rgba(15,23,42,0.14); }
        .stat-card { transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .stat-card:hover { transform: translateY(-4px) scale(1.02); box-shadow: 0 14px 28px rgba(15,23,42,0.12); }
        .row-hover { transition: filter 0.2s ease, transform 0.2s ease; }
        .row-hover:hover { filter: brightness(0.97); transform: translateX(3px); }
        .back-link { transition: all 0.2s ease; display:inline-block; }
        .back-link:hover { transform: translateX(-3px); color:#16a34a !important; }
        .top-bar { animation: barGrow 0.7s ease both; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:10px; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .record-stats { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition: background 0.2s ease, padding-left 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition: transform 0.2s ease, background 0.2s ease; }
        .guide-step:hover .guide-num { transform: scale(1.15) rotate(-6deg); background:#16a34a; }
        @media (min-width: 600px) { .record-stats { grid-template-columns: repeat(3,1fr); } }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .list-grid { grid-template-columns: repeat(2,1fr); } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1.8fr; align-items:start; } .form-box { position: sticky; top: 76px; } }
        @media (min-width: 1400px) { .page-wrap { max-width: 1400px; } .list-grid { grid-template-columns: repeat(3,1fr); } }
      `}</style>

      <a href="/" className="back-link" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 className="anim" style={{ margin: '8px 0 4px', fontSize: 28 }}><span className="floaty">👥</span> Customer Manager - {shopName}</h1>
      <p className="anim" style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Add Payment, Edit, Call, WhatsApp - All Direct From List</p>

      <div className="top-stats">
        <div className="anim stat-card" style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Customers</small><h2 style={{ margin: '4px 0 0' }}>{customers.length}</h2></div>
        <div className="anim stat-card" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 14, borderRadius: 12 }}><small style={{ color: '#dc2626' }}>🔴 Total Pending</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{totalPending.toLocaleString('en-IN')}</h2></div>
        <div className="anim stat-card" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12 }}><small style={{ color: '#d97706' }}>🟠 Pending Customers</small><h2 style={{ margin: '4px 0 0', color: '#d97706' }}>{pendingCount}</h2></div>
        <div className="anim stat-card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 14, borderRadius: 12 }}><small style={{ color: '#16a34a' }}>✅ Clear</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>{clearCount}</h2></div>
      </div>

      {pendingCount > 0 && (
        <div className="anim cust-card" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 14, borderRadius: 14, marginTop: 12 }}>
          <b className="blink" style={{ color: '#dc2626' }}>🔴 {pendingCount} Customers Have Pending - Total ₹{totalPending.toLocaleString('en-IN')} To Collect!</b>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Sabse zyada baki wala sabse upar dikhega.</div>
        </div>
      )}

      <div className="anim cust-card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 16, borderRadius: 14, marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📣 Offer Bhejo - Sab Customer ko</b>
          <button onClick={() => setShowOffer(!showOffer)} className="small-btn" style={{ padding: '8px 13px', borderRadius: 20, background: '#16a34a', color: '#fff', fontSize: 12 }}>
            {showOffer ? '🙈 Band Karo' : '📣 Offer Banao'}
          </button>
        </div>

        {showOffer && (
          <div className="slide-up" style={{ marginTop: 12, display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {OFFER_TEMPLATES.map(t => (
                <button key={t.label} onClick={() => setOfferText(t.text)} className="small-btn" style={{ padding: '8px 12px', borderRadius: 20, background: '#fff', border: '1px solid #bbf7d0', fontSize: 12 }}>{t.label}</button>
              ))}
            </div>

            <textarea
              className="input"
              rows={5}
              placeholder={'Offer likho...\nEx: ' + ex.offer}
              value={offerText}
              onChange={e => setOfferText(e.target.value)}
              style={{ resize: 'vertical', lineHeight: 1.6 }}
            />

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button onClick={() => setOfferTo('all')} className={`filter-btn ${offerTo === 'all' ? 'active' : ''}`} style={{ padding: '9px 13px', borderRadius: 20, border: '1px solid #bbf7d0', background: '#fff', fontWeight: 'bold', fontSize: 12 }}>👥 Sabko</button>
              <button onClick={() => setOfferTo('pending')} className={`filter-btn ${offerTo === 'pending' ? 'active' : ''}`} style={{ padding: '9px 13px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', fontSize: 12, color: '#dc2626' }}>🔴 Sirf Udhaar Walo ko</button>
              <button onClick={() => setOfferTo('top')} className={`filter-btn ${offerTo === 'top' ? 'active' : ''}`} style={{ padding: '9px 13px', borderRadius: 20, border: '1px solid #fde68a', background: '#fffbeb', fontWeight: 'bold', fontSize: 12, color: '#92400e' }}>🏆 Top 20 Grahak ko</button>
            </div>

            <p style={{ margin: 0, fontSize: 12.5, color: '#166534' }}>
              📱 <b>{offerList().length} customer</b> ko jayega jinka number hai.
              {customers.length - withPhoneCount > 0 && ` ${customers.length - withPhoneCount} ka number nahi hai, wo chhut jayenge.`}
            </p>

            {offerQueue.length === 0 ? (
              <button onClick={startOffer} className="small-btn" style={{ background: '#16a34a', color: '#fff', padding: 14, borderRadius: 12, fontSize: 15 }}>
                🚀 Shuru Karo - Ek Ek Karke Bhejo
              </button>
            ) : (
              <div style={{ background: '#fff', border: '1px solid #bbf7d0', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, flexWrap: 'wrap', gap: 6 }}>
                  <b>{offerDone.length} / {offerQueue.length} ko gaya</b>
                  <span style={{ color: '#64748b' }}>{offerQueue.length - offerDone.length} bache hai</span>
                </div>
                <div style={{ height: 10, background: '#dcfce7', borderRadius: 10, overflow: 'hidden', margin: '8px 0 12px' }}>
                  <div style={{ width: `${(offerDone.length / offerQueue.length) * 100}%`, height: '100%', background: '#16a34a', transition: 'width 0.4s ease' }}></div>
                </div>

                {offerIndex < offerQueue.length ? (
                  <>
                    <div style={{ textAlign: 'center', padding: '6px 0 12px' }}>
                      <div style={{ fontSize: 13, color: '#64748b' }}>Ab isko bhejo ({offerIndex + 1} / {offerQueue.length})</div>
                      <div style={{ fontSize: 20, fontWeight: 'bold', marginTop: 2 }}>👤 {offerQueue[offerIndex].name}</div>
                      <div style={{ fontSize: 13, color: '#64748b' }}>📞 {offerQueue[offerIndex].phone}{offerQueue[offerIndex].baki > 0 ? ` • Baki ₹${offerQueue[offerIndex].baki.toLocaleString('en-IN')}` : ''}</div>
                    </div>
                    <button
                      onClick={() => sendOfferTo(offerQueue[offerIndex])}
                      className="small-btn"
                      style={{ width: '100%', background: '#25D366', color: '#fff', padding: 15, borderRadius: 12, fontSize: 15 }}
                    >
                      💬 {offerQueue[offerIndex].name} ko WhatsApp Bhejo
                    </button>
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button onClick={() => setOfferIndex(offerIndex + 1)} className="small-btn" style={{ flex: 1, background: '#0f172a', color: '#fff', padding: 12, borderRadius: 10 }}>
                        {offerIndex + 1 >= offerQueue.length ? '✅ Khatam' : 'Agla Customer →'}
                      </button>
                      <button onClick={() => setOfferIndex(offerIndex + 1)} className="small-btn" style={{ background: '#f1f5f9', padding: '12px 16px', borderRadius: 10 }}>⏭️ Chhodo</button>
                    </div>
                    <p style={{ margin: '10px 0 0', fontSize: 12, color: '#64748b', textAlign: 'center' }}>WhatsApp khulega, waha bhejne wala button dabao, phir wapas aake Agla dabao</p>
                  </>
                ) : (
                  <div style={{ textAlign: 'center', padding: '10px 0' }}>
                    <div className="floaty" style={{ fontSize: 40 }}>🎉</div>
                    <b>Sabko bhej diya! {offerDone.length} customer ko offer gaya.</b>
                    <button onClick={() => { setOfferQueue([]); setOfferIndex(0); setOfferDone([]) }} className="small-btn" style={{ display: 'block', width: '100%', marginTop: 12, background: '#0f172a', color: '#fff', padding: 13, borderRadius: 12 }}>✅ Band Karo</button>
                  </div>
                )}

                {offerIndex < offerQueue.length && (
                  <button onClick={() => { setOfferQueue([]); setOfferIndex(0); setOfferDone([]) }} className="small-btn" style={{ width: '100%', marginTop: 8, background: '#fee2e2', color: '#dc2626', padding: 11, borderRadius: 10 }}>❌ Rok Do</button>
                )}
              </div>
            )}

            <p style={{ margin: 0, fontSize: 11.5, color: '#92400e', background: '#fffbeb', padding: '8px 10px', borderRadius: 9 }}>
              ⚠️ Ek din me 100 se zyada ko mat bhejo, aur roz roz mat bhejo. WhatsApp number band kar deta hai. Hafta me ek offer kaafi hai.
            </p>
          </div>
        )}
      </div>

      <div className="anim cust-card" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 16, borderRadius: 14, marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>🏆 Top Shopping Customer</b>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button onClick={() => setTopPeriod('month')} className={`filter-btn ${topPeriod === 'month' ? 'active' : ''}`} style={{ padding: '8px 13px', borderRadius: 20, border: '1px solid #fde68a', background: '#fff', fontWeight: 'bold', fontSize: 12 }}>📅 Mahina</button>
            <button onClick={() => setTopPeriod('quarter')} className={`filter-btn ${topPeriod === 'quarter' ? 'active' : ''}`} style={{ padding: '8px 13px', borderRadius: 20, border: '1px solid #fde68a', background: '#fff', fontWeight: 'bold', fontSize: 12 }}>📅 3 Mahina</button>
            <button onClick={() => setTopPeriod('year')} className={`filter-btn ${topPeriod === 'year' ? 'active' : ''}`} style={{ padding: '8px 13px', borderRadius: 20, border: '1px solid #fde68a', background: '#fff', fontWeight: 'bold', fontSize: 12 }}>📅 Saal</button>
            <button onClick={() => setShowTop(!showTop)} className="small-btn" style={{ padding: '8px 13px', borderRadius: 20, background: '#0f172a', color: '#fff', fontSize: 12 }}>{showTop ? '🙈 Hide' : '👁️ Show'}</button>
          </div>
        </div>
        {showTop && (
          <div className="slide-up" style={{ marginTop: 12 }}>
            <p style={{ margin: '0 0 10px', fontSize: 12, color: '#92400e' }}>{periodLabel} me sabse zyada kharidne wale. Cash, UPI aur Udhaar teeno gina hai, Cash+UPI wala bill ek hi baar gina hai. Walk-in wale bill isme nahi aayenge.</p>
            {topList.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>Is samay me kisi naam wale customer ne kharid nahi ki.</p>}
            {topList.map((c: any, i: number) => (
              <div key={c.id} className="row-hover" style={{ marginBottom: 10, borderRadius: 8, padding: '4px 6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14, flexWrap: 'wrap' }}>
                  <span><b>{medal(i)} {c.name}</b> <small style={{ color: '#64748b' }}>{c.period.bills} bill{c.baki > 0 ? ` • Baki ₹${c.baki.toLocaleString('en-IN')}` : ''}</small></span>
                  <b style={{ color: '#92400e' }}>₹{c.period.amount.toLocaleString('en-IN')}</b>
                </div>
                <div style={{ height: 9, background: '#fef3c7', borderRadius: 10, overflow: 'hidden', marginTop: 4 }}>
                  <div className="top-bar" style={{ width: `${(c.period.amount / maxTop) * 100}%`, height: '100%', background: i === 0 ? '#f59e0b' : '#fbbf24', transition: 'width 0.5s ease' }}></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {inactive.length > 0 && (
        <div className="anim cust-card" style={{ background: '#f0f9ff', border: '1px solid #bae6fd', padding: 16, borderRadius: 14, marginTop: 12 }}>
          <b style={{ fontSize: 16 }}>😴 Jo Grahak Aana Band Kar Gaya ({inactive.length})</b>
          <p style={{ margin: '4px 0 12px', fontSize: 12, color: '#0369a1' }}>30 din se nahi aaya. WhatsApp karke bula lo, naya grahak laane se purana rokna sasta padta hai.</p>
          <div style={{ display: 'grid', gap: 8 }}>
            {inactive.slice(0, 10).map((c: any) => (
              <div key={c.id} className="row-hover" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', background: '#fff', padding: '10px 12px', borderRadius: 10 }}>
                <span style={{ fontSize: 13 }}>
                  <b>👤 {c.name}</b>
                  <br /><small style={{ color: '#64748b' }}>{c.daysSince} din ho gaye • Kul Kharid ₹{c.shopping.toLocaleString('en-IN')}{c.baki > 0 ? ` • Baki ₹${c.baki.toLocaleString('en-IN')}` : ''}</small>
                </span>
                <span style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => setRecordOf(c)} className="small-btn" style={{ background: '#0f172a', color: '#fff', padding: '9px 12px', fontSize: 12 }}>📜 Record</button>
                  {c.phone && <button onClick={() => whatsappBulao(c)} className="small-btn" style={{ background: '#25D366', color: '#fff', padding: '9px 12px', fontSize: 12 }}>💬 Bulao</button>}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="layout">
        <div className="form-box anim cust-card" style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'grid', gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h3 style={{ margin: 0 }}>➕ New Customer</h3>
            <button onClick={() => setShowAdd(!showAdd)} className="small-btn" style={{ padding: '7px 12px', borderRadius: 20, background: '#0f172a', color: '#fff', fontSize: 12 }}>{showAdd ? '🙈 Hide' : '👁️ Show'}</button>
          </div>
          {showAdd && (
            <div className="slide-up" style={{ display: 'grid', gap: 10 }}>
              <input key={ex.customer} className="input" placeholder={`Customer Name - Ex: ${ex.customer}`} value={name} onChange={e => setName(e.target.value)} />
              <input className="input" placeholder="Phone - 10 ank ka, +91 bhi chalega" type="tel" inputMode="numeric" value={phone} onChange={e => setPhone(e.target.value)} />
              {phone.trim() && !phoneSahiHai(phone) && (
                <p className="slide-up" style={{ margin: 0, fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>📱 Phone number poora 10 ank ka hona chahiye. +91 wala bhi chalega.</p>
              )}
              {phone.trim() && phoneSahiHai(phone) && !numberWalaGrahak(phone) && (
                <p className="slide-up" style={{ margin: 0, fontSize: 12, color: '#166534', fontWeight: 'bold' }}>✅ Number sahi hai: {saafPhone(phone)}</p>
              )}
              {phone.trim() && phoneSahiHai(phone) && numberWalaGrahak(phone) && (
                <p className="slide-up" style={{ margin: 0, fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Ye number pehle se {numberWalaGrahak(phone).name} ka hai. Naya graahak nahi banega, usi ko chuno.</p>
              )}
              <button onClick={addCustomer} disabled={savingCustomer} className="small-btn" style={{ background: savingCustomer ? '#94a3b8' : '#0f172a', color: '#fff', padding: 13, borderRadius: 10, fontWeight: 'bold', opacity: savingCustomer ? 0.7 : 1 }}>{savingCustomer ? '⏳ Ruko, ho raha hai...' : '+ Add Customer'}</button>
              <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>💡 Billing ke time bhi customer add ho jaata hai. Yaha se bhi kar sakte ho. Ek dukaan me ek number ka ek hi graahak hoga.</p>
            </div>
          )}
          <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>🔴 Red = High Pending (1000+) • 🟠 Orange = Pending • ✅ Green/White = Clear • 🔵 Blue = Advance</p>
        </div>

        <div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input className="input" placeholder="🔍 Search Name or Phone..." value={search} onChange={e => setSearch(e.target.value)} style={{ background: '#fff', flex: 1 }} />
            <button onClick={() => setShowList(!showList)} className="small-btn" style={{ padding: '12px 14px', borderRadius: 10, background: '#0f172a', color: '#fff', fontSize: 12, flexShrink: 0 }}>{showList ? '🙈 Hide List' : '👁️ Show List'}</button>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All ({customers.length})</button>
            <button onClick={() => setFilter('pending')} className={`filter-btn ${filter === 'pending' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🔴 Pending ({pendingCount})</button>
            <button onClick={() => setFilter('clear')} className={`filter-btn ${filter === 'clear' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #bbf7d0', background: '#f0fdf4', fontWeight: 'bold', color: '#16a34a' }}>✅ Clear ({clearCount})</button>
            <button onClick={() => setFilter('nophone')} className={`filter-btn ${filter === 'nophone' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📵 No Phone ({noPhoneCount})</button>
          </div>

          <h3 style={{ margin: '14px 0 10px' }}>Customer List ({filtered.length}) - Highest Pending on Top</h3>
          {!showList && <p style={{ color: '#94a3b8', fontSize: 13 }}>List chhupa di hai. Upar 👁️ Show List dabao.</p>}
          {showList && (
            <div className="list-grid">
              {filtered.map((c: any, idx: number) => {
                const s = getStatus(c)
                const isEditing = editingId === c.id
                const isPayOpen = showPay === c.id
                return (
                  <div key={c.id} className={`anim cust-card ${c.baki > 1000 ? 'card-high' : ''}`} style={{ animationDelay: `${Math.min(idx, 8) * 0.05}s`, background: s.cardBg, padding: 14, borderRadius: 12, border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
                    {isEditing ? (
                      <div className="slide-up" style={{ display: 'grid', gap: 8 }}>
                        <input className="input" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Name" />
                        <input className="input" type="tel" inputMode="numeric" value={editPhone} onChange={e => setEditPhone(e.target.value)} placeholder="Phone - 10 ank ka" />
                        {editPhone.trim() && !phoneSahiHai(editPhone) && (
                          <p style={{ margin: 0, fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>📱 Phone number poora 10 ank ka hona chahiye.</p>
                        )}
                        {editPhone.trim() && phoneSahiHai(editPhone) && numberWalaGrahak(editPhone, c.id) && (
                          <p style={{ margin: 0, fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Ye number pehle se {numberWalaGrahak(editPhone, c.id).name} ka hai.</p>
                        )}
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button onClick={() => saveEdit(c.id)} disabled={busy} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 10, opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : '✅ Save'}</button>
                          <button onClick={() => setEditingId(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 10 }}>❌ Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8 }}>
                          <div style={{ minWidth: 0 }}><b style={{ fontSize: 16 }}>👤 {c.name}</b><div style={{ fontSize: 12, color: '#64748b' }}>{c.phone ? `📞 ${c.phone}` : '📵 No Phone - Add to send WhatsApp'}<br />{c.total} entries • Last: {c.last ? tareekh(c.last) : 'No Entry'}{c.daysSince !== null && c.daysSince >= 30 ? ` • 😴 ${c.daysSince} din se nahi aaya` : ''}</div></div>
                          <span style={{ fontSize: 11, background: s.bg, color: '#fff', padding: '4px 8px', borderRadius: 10, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{s.label}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 8, fontSize: 12, color: '#64748b', marginTop: 8, background: '#fff', padding: '8px 10px', borderRadius: 8, flexWrap: 'wrap' }}>
                          <span>Credit <b style={{ color: '#dc2626' }}>₹{c.udhaar.toLocaleString('en-IN')}</b></span><span>|</span><span>Received <b style={{ color: '#16a34a' }}>₹{c.jama.toLocaleString('en-IN')}</b></span><span>|</span><span>Balance <b style={{ color: s.text }}>₹{c.baki.toLocaleString('en-IN')}</b></span>
                        </div>
                        <div style={{ fontSize: 12, color: '#92400e', marginTop: 6, background: '#fffbeb', padding: '8px 10px', borderRadius: 8 }}>
                          🛒 Kul Kharid <b>₹{c.shopping.toLocaleString('en-IN')}</b> • {c.billCount} bill • Cash ₹{c.cashShopping.toLocaleString('en-IN')} • UPI ₹{(c.upiShopping || 0).toLocaleString('en-IN')} • Udhaar ₹{c.creditShopping.toLocaleString('en-IN')}
                        </div>
                        {isPayOpen ? (
                          <div className="slide-up" style={{ background: '#fff', padding: 10, borderRadius: 10, marginTop: 8, display: 'grid', gap: 8, border: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button onClick={() => setPayType('jama')} className="small-btn" style={{ flex: 1, background: payType === 'jama' ? '#16a34a' : '#f1f5f9', color: payType === 'jama' ? '#fff' : '#000', padding: 10 }}>🟢 Jama (Received)</button>
                              <button onClick={() => setPayType('udhaar')} className="small-btn" style={{ flex: 1, background: payType === 'udhaar' ? '#dc2626' : '#f1f5f9', color: payType === 'udhaar' ? '#fff' : '#000', padding: 10 }}>🔴 Udhaar (Credit)</button>
                            </div>
                            <input className="input" type="number" placeholder="Amount ₹" value={payAmount} onChange={e => setPayAmount(e.target.value)} />
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button onClick={() => savePay(c)} disabled={busy} className="small-btn" style={{ flex: 1, background: '#0f172a', color: '#fff', padding: 10, opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : '✅ Save'}</button>
                              <button onClick={() => setShowPay(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 10 }}>Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                            <button onClick={() => { setShowPay(c.id); setPayType('jama'); setPayAmount('') }} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: '9px 6px', fontSize: 12 }}>💵 + Jama</button>
                            <button onClick={() => { setShowPay(c.id); setPayType('udhaar'); setPayAmount('') }} className="small-btn" style={{ flex: 1, background: '#dc2626', color: '#fff', padding: '9px 6px', fontSize: 12 }}>🔴 + Udhaar</button>
                            <button onClick={() => whatsapp(c)} className="small-btn" style={{ flex: 1, background: '#25D366', color: '#fff', padding: '9px 6px', fontSize: 12 }}>💬 WhatsApp</button>
                            <button onClick={() => callCustomer(c.phone)} className="small-btn" style={{ background: '#0ea5e9', color: '#fff', padding: '9px 10px', fontSize: 12 }}>📞</button>
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                          <button onClick={() => setRecordOf(c)} className="small-btn" style={{ flex: 1, minWidth: 120, background: '#7c3aed', color: '#fff', padding: '9px 6px', fontSize: 12 }}>📜 Poora Record</button>
                          <button onClick={() => startEdit(c)} className="small-btn" style={{ flex: 1, minWidth: 110, background: '#0f172a', color: '#fff', padding: '9px 6px', fontSize: 12 }}>✏️ Edit Name / Phone</button>
                          <button onClick={() => del(c.id, c.name)} disabled={busy} className="small-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '9px 12px', fontSize: 12, opacity: busy ? 0.6 : 1 }}>🗑️ Remove</button>
                        </div>
                      </>
                    )}
                  </div>
                )
              })}
              {filtered.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>No customer found.</p>}
            </div>
          )}
        </div>
      </div>
              <div className="anim cust-card" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Is Page ko Kaise Use Kare - Step to Step Guide</b>
          <button onClick={() => setShowGuide(!showGuide)} className="small-btn" style={{ padding: '8px 13px', borderRadius: 20, background: '#0f172a', color: '#fff', fontSize: 12 }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>

        {showGuide && (
          <div className="slide-up" style={{ marginTop: 8 }}>

            <h3 style={{ margin: '16px 0 4px', fontSize: 15 }}>➕ Naya Customer Add Karna</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>➕ New Customer</b> wale dabbe me grahak ka <b>naam</b> likho, jaise {ex.customer}.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Uska <b>10 ank ka WhatsApp number</b> likho. Number zaroor lo, bina number ke bill aur offer WhatsApp par nahi jayega. <b>+91</b> laga ke likho ya bina, dono chalega aur app use 10 ank ka karke rakhega. Number aadha likha toh neeche laal me likha aayega aur graahak nahi banega.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Ek dukaan me ek number ka ek hi graahak hoga.</b> Wahi number dobara daala toh neeche likha aayega ki ye number kis graahak ka hai, aur naya nahi banega. Usi purane wale ko chuno. Isse ek hi graahak ke do khaate nahi banenge aur udhaar do jagah nahi batega. Haan, wahi graahak dusri dukaan se bhi saaman le sakta hai, waha uska number chalega.</div></div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>+ Add Customer</b> dabao. Ho gaya. Button dabate hi uspar <b>⏳ Ruko, ho raha hai...</b> likha aayega, isliye galti se do baar dab jaye toh bhi do graahak nahi banenge.<br /><small style={{ color: '#64748b' }}>💡 Billing ke time naam-number bharne se bhi customer apne aap ban jaata hai. Dono jagah se chalega.</small></div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>🔍 Customer Dhoondhna</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar <b>🔍 Search</b> wale dabbe me naam ya number likho, list apne aap chhanti jayegi.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Ya upar wale button dabao: <b>All</b> sabke liye, <b>🔴 Pending</b> jinka baki hai, <b>✅ Clear</b> jinka hisaab saaf hai, <b>📵 No Phone</b> jinka number nahi hai.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>List me <b>sabse zyada baki wala sabse upar</b> dikhta hai. Laal rang matlab ₹1,000 se zyada baki, narangi matlab kuch baki, hara matlab saaf, neela matlab grahak ne zyada de diya.</div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>💵 Jama aur Udhaar Dalna</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Grahak ne <b>paisa diya</b> toh uske dabbe me <b>💵 + Jama</b> dabao.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Grahak ne <b>udhaar liya</b> aur bill nahi kata, toh <b>🔴 + Udhaar</b> dabao.<br /><small style={{ color: '#64748b' }}>💡 Agar bill kaat rahe ho toh yaha udhaar mat dalo, billing se hi Credit chuno. Warna do baar jud jayega.</small></div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Rakam likho aur <b>✅ Save</b> dabao. Baki apne aap badal jayega. Button do baar dab jaye toh bhi do entry nahi banegi.</div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>📜 Kisi Customer ka Poora Record Dekhna</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Uske dabbe me <b>📜 Poora Record</b> dabao.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar dikhega: <b>kul kharid, dena baki, pichhle 30 din ki kharid, cash kharid, UPI kharid, udhaar kharid, ek bill ka ausat</b>. Cash+UPI wala bill kul kharid me ek hi baar gina jayega.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Neeche uski <b>saari history</b> tareekh ke saath: kab bill kata, kab udhaar liya, kab jama diya.</div></div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Wahi se <b>💬 WhatsApp par Hisaab Bhejo</b> ya <b>📞 Call</b> bhi kar sakte ho. Band karne ke liye <b>← Wapas Jao</b> dabao.</div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>💬 WhatsApp par Baki Yaad Dilana</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Customer ke dabbe me <b>💬 WhatsApp</b> dabao.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>WhatsApp khulega, message pehle se likha hoga jisme uska baki bhi hoga. Bas <b>bhejne wala button</b> dabao.</div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>📣 Offer Bhejna - Sab Customer ko</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar <b>📣 Offer Banao</b> dabao.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar se taiyaar namuna chuno. Pehla wala <b>🏪 Dukaan Ka Offer</b> tumhari dukaan ki category ke hisaab se bana hai, jaise {ex.offer} Ya <b>🎉 Diwali Offer</b> chuno, ya khud apna offer likho. Namuna chunne ke baad use badal bhi sakte ho.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Chuno kisko bhejna hai: <b>👥 Sabko</b>, <b>🔴 Sirf Udhaar Walo ko</b>, ya <b>🏆 Top 20 Grahak ko</b>. Neeche likha aayega kitno ko jayega.</div></div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🚀 Shuru Karo</b> dabao. Pehle customer ka naam aayega.</div></div>
            <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💬 WhatsApp Bhejo</b> dabao. WhatsApp khulega, message likha hoga uske naam ke saath. Waha bhejne wala button dabao.</div></div>
            <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Wapas app me aao aur <b>Agla Customer →</b> dabao. Aise hi ek ek karke sabko bhej do. Upar patti me dikhega kitno ko gaya, kitne bache.</div></div>
            <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Kisi ko nahi bhejna toh <b>⏭️ Chhodo</b> dabao. Beech me rokna ho toh <b>❌ Rok Do</b>.<br /><small style={{ color: '#92400e' }}>⚠️ Ek din me 100 se zyada ko mat bhejo, roz roz mat bhejo. WhatsApp number band kar deta hai. Hafta me ek offer kaafi hai.</small></div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>🏆 Top Shopping Customer Dekhna</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🏆 Top Shopping Customer</b> wale dabbe me <b>Mahina</b>, <b>3 Mahina</b> ya <b>Saal</b> chuno.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Sabse zyada kharidne wala sabse upar, 🥇🥈🥉 ke saath. Cash, UPI aur Udhaar teeno gina hai.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>In grahako ko sambhal ke rakho. Tyohar par inko pehle offer bhejo.<br /><small style={{ color: '#64748b' }}>💡 Walk-in wale bill is list me nahi aate, kyunki unka naam nahi hota. Isliye billing ke time naam-number lo.</small></div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>😴 Jo Grahak Aana Band Kar Gaya</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Jo grahak <b>30 din se nahi aaya</b>, wo is list me apne aap aa jayega. Saath me likha hoga kitne din ho gaye.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💬 Bulao</b> dabao, WhatsApp par pyar bhara message jayega. <b>📜 Record</b> dabao toh uska poora hisaab khulega.</div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>✏️ Naam-Number Badalna aur Hatana</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Naam ya number galat hai toh <b>✏️ Edit Name / Phone</b> dabao, theek karke <b>✅ Save</b> dabao. Number badal ke kisi dusre graahak wala number doge toh app rok dega aur bata dega wo number kiska hai. Number poora 10 ank ka hona chahiye, khaali bhi chhod sakte ho.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Customer hatana hai toh <b>🗑️ Remove</b> dabao.<br /><small style={{ color: '#dc2626' }}>⚠️ Jiske naam par hisaab ya bill hai, wo delete hi nahi hoga. App bata dega kyu roka. Sirf wahi graahak hatega jiska koi hisaab kabhi hua hi nahi, jaise galti se ban gaya ho.</small></div></div>

            <h3 style={{ margin: '18px 0 4px', fontSize: 15 }}>🙈 Show / Hide Button</h3>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Har hisse ke upar <b>🙈 Hide</b> aur <b>👁️ Show</b> wala button hai. Mobile par screen chhoti hoti hai, jo hissa kaam ka nahi use chhupa do, list jaldi dikhegi.</div></div>

            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 14, borderRadius: 12, marginTop: 16 }}>
              <b style={{ fontSize: 14 }}>💡 Chaar baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.75, marginTop: 6 }}>
                1. Har grahak ka <b>number lo</b>, poora 10 ank ka. Bina number ke na bill jayega, na offer, na baki yaad dila paoge.<br />
                2. <b>Ek dukaan me ek number ka ek hi graahak</b> hoga. Wahi number dobara daala toh app bata dega wo kiska hai.<br />
                3. <b>Udhaar billing se dalo</b>, yaha se sirf tab dalo jab bill nahi kata ho. Warna do baar jud jayega.<br />
                4. Hafta me ek baar <b>🔴 Pending</b> wali list kholo aur sabko WhatsApp kar do. Paisa wasool hota rahega.
              </div>
            </div>
          </div>
        )}
      </div>

      {recordOf && recordBal && (
        <div onClick={() => setRecordOf(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.72)', zIndex: 990, overflowY: 'auto', padding: 14 }}>
          <div onClick={e => e.stopPropagation()} className="pop" style={{ width: '100%', maxWidth: 720, margin: '24px auto 90px', background: '#fff', borderRadius: 18, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 22 }}>👤 {recordOf.name}</h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                  {recordOf.phone ? `📞 ${recordOf.phone}` : '📵 No Phone'}
                  {recordFirst ? ` • Pehli baar ${tareekh(recordFirst)}` : ''}
                  {recordBal.lastBill ? ` • Aakhri kharid ${tareekh(recordBal.lastBill)}` : ''}
                </p>
              </div>
              <button onClick={() => setRecordOf(null)} className="small-btn" style={{ background: '#f1f5f9', width: 38, height: 38, borderRadius: 10, fontWeight: 'bold', flexShrink: 0 }}>✕</button>
            </div>

            <div className="record-stats" style={{ marginTop: 14 }}>
              <div className="stat-card" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12 }}>
                <small style={{ color: '#92400e' }}>🛒 Kul Kharid</small>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: '#92400e' }}>₹{recordBal.shopping.toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>{recordBal.billCount} bill</small>
              </div>
              <div className="stat-card" style={{ background: recordBal.baki > 0 ? '#fef2f2' : '#f0fdf4', border: `1px solid ${recordBal.baki > 0 ? '#fecaca' : '#bbf7d0'}`, padding: 12, borderRadius: 12 }}>
                <small style={{ color: '#64748b' }}>{recordBal.baki > 0 ? '🔴 Dena Baki' : '✅ Hisaab Saaf'}</small>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: recordBal.baki > 0 ? '#dc2626' : '#16a34a' }}>₹{recordBal.baki.toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>Udhaar ₹{recordBal.udhaar.toLocaleString('en-IN')} • Jama ₹{recordBal.jama.toLocaleString('en-IN')}</small>
              </div>
              <div className="stat-card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: 12, borderRadius: 12 }}>
                <small style={{ color: '#64748b' }}>📅 Pichhle 30 Din</small>
                <div style={{ fontSize: 20, fontWeight: 'bold' }}>₹{recordMonth.amount.toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>{recordMonth.bills} bill</small>
              </div>
              <div className="stat-card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 12 }}>
                <small style={{ color: '#64748b' }}>💵 Cash Kharid</small>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: '#16a34a' }}>₹{recordBal.cashShopping.toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>Nakad diya</small>
              </div>
              <div className="stat-card" style={{ background: '#f0f9ff', border: '1px solid #bae6fd', padding: 12, borderRadius: 12 }}>
                <small style={{ color: '#64748b' }}>📱 UPI Kharid</small>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: '#0284c7' }}>₹{(recordBal.upiShopping || 0).toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>UPI se diya</small>
              </div>
              <div className="stat-card" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 12, borderRadius: 12 }}>
                <small style={{ color: '#64748b' }}>🔴 Udhaar Kharid</small>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: '#dc2626' }}>₹{recordBal.creditShopping.toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>Bill par udhaar</small>
              </div>
              <div className="stat-card" style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: 12, borderRadius: 12 }}>
                <small style={{ color: '#64748b' }}>🧾 Ek Bill Aausat</small>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: '#7c3aed' }}>₹{recordBal.billCount > 0 ? Math.round(recordBal.shopping / recordBal.billCount).toLocaleString('en-IN') : 0}</div>
                <small style={{ color: '#64748b' }}>{recordBal.daysSince !== null ? `${recordBal.daysSince} din pehle aaya tha` : 'Abhi kharid nahi ki'}</small>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              {recordOf.phone && <button onClick={() => whatsapp(recordOf)} className="small-btn" style={{ flex: 1, minWidth: 140, background: '#25D366', color: '#fff', padding: 13 }}>💬 WhatsApp par Hisaab Bhejo</button>}
              {recordOf.phone && <button onClick={() => callCustomer(recordOf.phone)} className="small-btn" style={{ flex: 1, minWidth: 110, background: '#0ea5e9', color: '#fff', padding: 13 }}>📞 Call Karo</button>}
            </div>

            <h3 style={{ margin: '18px 0 8px' }}>📜 Saari History ({recordRows.length})</h3>
            {recordRows.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Is customer ka abhi koi hisaab nahi hai.</p>}
            <div style={{ display: 'grid', gap: 6 }}>
              {recordRows.map((h: any) => {
                const cash = isCashBill(h)
                const upi = isUpiBill(h)
                const cred = isCreditBill(h)
                return (
                  <div key={h.id} className="row-hover" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '10px 12px', borderRadius: 10, background: cash ? '#f0fdf4' : upi ? '#f0f9ff' : cred ? '#fef2f2' : '#f8fafc' }}>
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 13, color: h.type === 'udhaar' ? '#dc2626' : '#16a34a' }}>
                        {cash ? '💵 Cash Bill' : upi ? '📱 UPI Bill' : cred ? '🔴 Udhaar Bill' : h.type === 'udhaar' ? '🔴 Udhaar Diya' : '🟢 Jama Mila'}
                      </b>
                      <br /><small style={{ color: '#64748b' }}>{tareekh(h.created_at)} {samay(h.created_at)}</small>
                      {h.note && <><br /><small style={{ wordBreak: 'break-word' }}>{h.note}</small></>}
                    </div>
                    <b style={{ color: h.type === 'udhaar' ? '#dc2626' : '#16a34a', flexShrink: 0 }}>₹{Number(h.amount).toLocaleString('en-IN')}</b>
                  </div>
                )
              })}
            </div>

            <button onClick={() => setRecordOf(null)} className="small-btn" style={{ width: '100%', marginTop: 16, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12 }}>← Wapas Jao</button>
          </div>
        </div>
      )}
    </div>
  )
}
