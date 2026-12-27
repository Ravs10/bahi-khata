'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkFeature, getMyRole, ownerDashboardTitle, setCurrentShop } from '../../lib/shop'
import { downloadShopBackup, restoreShopBackup, trashShop, untrashShop, getTrashedShops, deleteShopForever } from '../../lib/backup'
// ⭐ NAYA - Poori app ka ek hi time niyam, India ke hisaab se
import { istDate, istMonth, aajIST } from '../../lib/ist'

export default function AllShops() {
  const [shops, setShops] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [purchases, setPurchases] = useState<any[]>([])
  const [payments, setPayments] = useState<any[]>([])
  const [valuations, setValuations] = useState<any[]>([])
  // ⭐ BADLA - Khulte hi aaj ka haal, All Time nahi
  const [mode, setMode] = useState<'today' | 'month' | 'all'>('today')
  // ⭐ NAYA - Band Screen ke liye
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [showGuide, setShowGuide] = useState(false)
  // 👑 Owner Dashboard ke liye
  const [ownerName, setOwnerName] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [trashed, setTrashed] = useState<any[]>([])
  const [menuId, setMenuId] = useState('')
  const [trashAsk, setTrashAsk] = useState<any>(null)
  const [busy, setBusy] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function load() {
    // ⭐ LEVEL 3 - Maintenance + Reports Feature Check - URL se ghusne pe bhi band
    // ⭐ Band hai toh sirf Band wali screen, page nahi dikhega
    const chk: any = await checkFeature('reports')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Reports Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }

    // 👑 Naam profile se, na mile toh email se
    const my: any = await getMyRole(supabase)
    setOwnerName(my.name || '')
    setOwnerEmail(my.email || user.email || '')

    // 🗑️ Trash wali dukaan yaha nahi dikhegi
    const { data: s } = await supabase.from('shops').select('*').eq('owner_id', user.id).is('deleted_at', null).order('created_at')
    const shopIds = (s || []).map((x: any) => x.id)
    const { data: p } = await supabase.from('products').select('*').eq('owner_id', user.id).is('deleted_at', null)
    const { data: c } = await supabase.from('customers').select('*').eq('owner_id', user.id).is('deleted_at', null)
    const { data: l } = await supabase.from('ledger').select('*').eq('owner_id', user.id).is('deleted_at', null)
    const { data: e } = await supabase.from('expenses').select('*').eq('owner_id', user.id)
    // ⭐ NAYA - Supplier ko dena aur pada maal bhi, bina inke haal adhoora tha
    const { data: pur } = shopIds.length ? await supabase.from('purchases').select('*').in('shop_id', shopIds) : { data: [] }
    const { data: pay } = shopIds.length ? await supabase.from('supplier_payments').select('*').in('shop_id', shopIds) : { data: [] }
    const { data: v } = shopIds.length ? await supabase.from('stock_valuations').select('*').in('shop_id', shopIds) : { data: [] }
    setShops(s || []); setProducts(p || []); setCustomers(c || []); setLedger(l || []); setExpenses(e || [])
    setPurchases(pur || []); setPayments(pay || []); setValuations(v || [])
    setTrashed(await getTrashedShops())
  }
  useEffect(() => { load() }, [])

  const noteOf = (r: any) => String(r.note || '').trim().toLowerCase()
  function isUlta(r: any) { const n = noteOf(r); return n.startsWith('cancel') || n.startsWith('return') }
  function isBill(r: any) { return !isUlta(r) && noteOf(r).includes('bill') }
  // ⭐ BADLA - UPI bikri alag, pehle Cash me gin jaati thi
  function isUpiBill(r: any) { return r.type === 'jama' && isBill(r) && noteOf(r).includes('upi') }
  function isCashBill(r: any) { return r.type === 'jama' && isBill(r) && !noteOf(r).includes('upi') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && isBill(r) }
  function isOldCollection(r: any) { return r.type === 'jama' && !isBill(r) && !isUlta(r) }
  const sum = (rows: any[]) => rows.reduce((a: number, b: any) => a + Number(b.amount), 0)
  // ⭐ NAYA - Kisi bhi hisse ki bikri ek hi tareeke se, graph aur number mile rahe
  function saleOf(rows: any[]) {
    return sum(rows.filter((x: any) => isCashBill(x) || isUpiBill(x) || isCreditBill(x)))
      - sum(rows.filter((x: any) => noteOf(x).startsWith('cancel jama') || noteOf(x).startsWith('return jama')))
      + sum(rows.filter((x: any) => isUlta(x) && Number(x.amount) < 0))
  }

  // ⭐ BADLA - Tareekh Bharat ke time par
  function getDateRange() {
    const today = aajIST()
    const monthStart = today.slice(0, 8) + '01'
    if (mode === 'today') return { start: today, end: today, label: 'Today' }
    if (mode === 'month') return { start: monthStart, end: today, label: 'This Month' }
    return { start: '2000-01-01', end: '2999-12-31', label: 'All Time' }
  }
  const range = getDateRange()
  const inRange = (x: any) => x.created_at && istDate(x.created_at) >= range.start && istDate(x.created_at) <= range.end
  const colors = ['#16a34a', '#0284c7', '#7c3aed', '#ea580c', '#dc2626', '#eab308', '#0891b2', '#db2777']

  const perShop = shops.map((s: any, si: number) => {
    const shopLedger = ledger.filter((x: any) => x.shop_id === s.id && inRange(x))
    const shopProducts = products.filter((x: any) => x.shop_id === s.id)
    const shopCustomers = customers.filter((x: any) => x.shop_id === s.id)
    const shopExpenses = expenses.filter((x: any) => x.shop_id === s.id && inRange(x))

    const cashSales = sum(shopLedger.filter((x: any) => isCashBill(x)))
    const upiSales = sum(shopLedger.filter((x: any) => isUpiBill(x)))
    const creditSales = sum(shopLedger.filter((x: any) => isCreditBill(x)))
    const totalSales = saleOf(shopLedger)
    const oldCollection = sum(shopLedger.filter((x: any) => isOldCollection(x)))
    const oldCash = sum(shopLedger.filter((x: any) => isOldCollection(x) && !noteOf(x).includes('upi')))
    const ultaCash = sum(shopLedger.filter((x: any) => isUlta(x) && Number(x.amount) < 0))
    // ⭐ BADLA - Galle me sirf cash, UPI bank me gaya hai
    const cashInHand = cashSales + oldCash + ultaCash
    const totalExpense = sum(shopExpenses)
    const stockValue = shopProducts.reduce((a: number, b: any) => a + Number(b.price) * Number(b.stock), 0)
    const stockBuyValue = shopProducts.reduce((a: number, b: any) => a + Number(b.buy_price || 0) * Number(b.stock), 0)
    const lowCount = shopProducts.filter((p: any) => Number(p.stock) <= 5).length

    // ⭐ BADLA - Munafa Profit page wala niyam, pada maal ke saath.
    const val = valuations.find((v: any) => v.shop_id === s.id && v.month === istMonth(new Date()))
    let profit: number | null = null
    if (mode === 'month') profit = totalSales - totalExpense + stockBuyValue - Number(val?.opening_stock || 0)
    if (mode === 'all') profit = totalSales - totalExpense + stockBuyValue
    // ⭐ NAYA - Graph ke liye is mahine ka munafa hamesha, chahe upar Today chuna ho
    const monthLedger = ledger.filter((x: any) => x.shop_id === s.id && x.created_at && istMonth(x.created_at) === istMonth(new Date()))
    const monthExp = sum(expenses.filter((x: any) => x.shop_id === s.id && x.created_at && istMonth(x.created_at) === istMonth(new Date())))
    const monthProfit = saleOf(monthLedger) - monthExp + stockBuyValue - Number(val?.opening_stock || 0)

    // ⭐ NAYA - Supplier ko dena
    const purTotal = sum(purchases.filter((x: any) => x.shop_id === s.id))
    const purPaid = purchases.filter((x: any) => x.shop_id === s.id).reduce((a: number, b: any) => a + Number(b.paid || 0), 0)
    const payTotal = sum(payments.filter((x: any) => x.shop_id === s.id))
    const supplierDue = purTotal - purPaid - payTotal

    let pending = 0, pendingCount = 0
    shopCustomers.forEach((c: any) => {
      const rows = ledger.filter((x: any) => x.customer_id === c.id && x.shop_id === s.id)
      const u = sum(rows.filter((x: any) => x.type === 'udhaar'))
      const j = sum(rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)))
      const baki = u - j
      if (baki > 0) { pending += baki; pendingCount++ }
    })

    return {
      ...s, color: colors[si % colors.length],
      cashSales, upiSales, creditSales, totalSales, oldCollection, cashInHand,
      totalExpense, profit, monthProfit, stockValue, stockBuyValue, lowCount, supplierDue,
      pending, pendingCount,
      productCount: shopProducts.length,
      customerCount: shopCustomers.length,
      bills: shopLedger.filter((x: any) => isBill(x) && !(isCashBill(x) && noteOf(x).includes('(partial)'))).length,
    }
  }).sort((a: any, b: any) => b.totalSales - a.totalSales)

  const total = {
    sales: perShop.reduce((a: number, b: any) => a + b.totalSales, 0),
    cashSales: perShop.reduce((a: number, b: any) => a + b.cashSales, 0),
    upiSales: perShop.reduce((a: number, b: any) => a + b.upiSales, 0),
    creditSales: perShop.reduce((a: number, b: any) => a + b.creditSales, 0),
    oldCollection: perShop.reduce((a: number, b: any) => a + b.oldCollection, 0),
    cashInHand: perShop.reduce((a: number, b: any) => a + b.cashInHand, 0),
    expense: perShop.reduce((a: number, b: any) => a + b.totalExpense, 0),
    profit: mode === 'today' ? null : perShop.reduce((a: number, b: any) => a + Number(b.profit || 0), 0),
    pending: perShop.reduce((a: number, b: any) => a + b.pending, 0),
    pendingCount: perShop.reduce((a: number, b: any) => a + b.pendingCount, 0),
    supplierDue: perShop.reduce((a: number, b: any) => a + Math.max(b.supplierDue, 0), 0),
    stockValue: perShop.reduce((a: number, b: any) => a + b.stockValue, 0),
    // ⭐ NAYA - Aath dabbo ke liye
    stockBuyValue: perShop.reduce((a: number, b: any) => a + b.stockBuyValue, 0),
    productCount: perShop.reduce((a: number, b: any) => a + b.productCount, 0),
    customerCount: perShop.reduce((a: number, b: any) => a + b.customerCount, 0),
    bills: perShop.reduce((a: number, b: any) => a + b.bills, 0),
    low: perShop.reduce((a: number, b: any) => a + b.lowCount, 0),
  }
  // ⭐ NAYA - Haath me aaya paisa, bikri wala bhi aur purana udhaar bhi
  const paiseAaye = total.cashSales + total.upiSales + total.oldCollection
  const maxSales = Math.max(...perShop.map((s: any) => s.totalSales), 1)
  const maxProfit = Math.max(...perShop.map((s: any) => Math.abs(s.monthProfit)), 1)
  const splitTotal = Math.max(total.cashSales + total.upiSales + total.creditSales, 1)

  // ⭐ NAYA - Pichhle 6 mahine, har dukaan ka bar
  const trendMonths = (() => {
    const arr: any[] = []
    const [y, m] = istMonth(new Date()).split('-').map(Number)
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 15))
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      arr.push({ key, label: `${d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })} '${String(d.getUTCFullYear()).slice(2)}` })
    }
    return arr
  })()
  const trend = trendMonths.map((m: any) => ({
    ...m,
    shops: perShop.map((s: any) => ({
      id: s.id, name: s.shop_name, color: s.color,
      sale: saleOf(ledger.filter((x: any) => x.shop_id === s.id && x.created_at && istMonth(x.created_at) === m.key)),
    })),
  }))
  const maxTrend = Math.max(...trend.flatMap((m: any) => m.shops.map((x: any) => x.sale)), 1)

  function shareAll() {
    const lines = perShop.map((s: any) => `🏪 ${s.shop_name}\nSale: ₹${s.totalSales.toLocaleString('en-IN')} (Cash ₹${s.cashSales.toLocaleString('en-IN')} + UPI ₹${s.upiSales.toLocaleString('en-IN')} + Credit ₹${s.creditSales.toLocaleString('en-IN')}) | Pending: ₹${s.pending.toLocaleString('en-IN')} | Supplier Dena: ₹${Math.max(s.supplierDue, 0).toLocaleString('en-IN')}${s.profit === null ? '' : ` | Profit: ₹${Math.round(s.profit).toLocaleString('en-IN')}`}`).join('\n\n')
    const msg = `👑 *${ownerDashboardTitle(ownerName, ownerEmail).toUpperCase()} - ${range.label}*\n----------------------\n${lines}\n----------------------\n*TOTAL*\nSale: ₹${total.sales.toLocaleString('en-IN')} | Paise Aaye: ₹${paiseAaye.toLocaleString('en-IN')} | Kharcha: ₹${total.expense.toLocaleString('en-IN')} | Pending: ₹${total.pending.toLocaleString('en-IN')} | Supplier Dena: ₹${total.supplierDue.toLocaleString('en-IN')}${total.profit === null ? '' : ` | Profit: ₹${Math.round(total.profit).toLocaleString('en-IN')}`} | Cash In Hand: ₹${total.cashInHand.toLocaleString('en-IN')}\nDukaan: ${shops.length} | Bills: ${total.bills}\n\nThank You 🙏`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  // 👑 Enter dabaye tabhi dukaan chuni jayegi
  async function goToShop(shopName: string, shopId: string) {
    setBusy('enter-' + shopId)
    await setCurrentShop(shopName, shopId)
  }

  // 💾 Backup
  async function doBackup(s: any) {
    setMenuId('')
    setBusy('backup-' + s.id)
    try {
      const b: any = await downloadShopBackup(s.id)
      alert(`💾 ${s.shop_name} ka backup utar gaya\n\nProducts: ${b.products.length} | Customers: ${b.customers.length} | Ledger: ${b.ledger.length}\n\nFile sambhal kar rakho, isi se dukaan wapas khadi hogi.`)
    } catch (e: any) { alert('❌ Backup nahi bana: ' + e.message) }
    setBusy('')
  }

  // 🗑️ Trash - backup ke saath ya bina
  async function doTrash(withBackup: boolean) {
    const s = trashAsk
    if (!s) return
    setBusy('trash-' + s.id)
    try {
      if (withBackup) await downloadShopBackup(s.id)
      await trashShop(s.id)
      setTrashAsk(null)
      await load()
      alert(`🗑️ ${s.shop_name} Trash me chali gayi${withBackup ? '\n💾 Backup file bhi utar gayi' : ''}\n\nNeeche Trash wale hisse se wapas la sakte ho.`)
    } catch (e: any) { alert('❌ Nahi hua: ' + e.message) }
    setBusy('')
  }

  // ↩️ Trash se wapas
  async function doUntrash(s: any) {
    setBusy('untrash-' + s.id)
    try {
      await untrashShop(s.id)
      await load()
      alert(`↩️ ${s.shop_name} wapas aa gayi, jaise thi waisi`)
    } catch (e: any) { alert('❌ Nahi hua: ' + e.message) }
    setBusy('')
  }

  // ☠️ Hamesha ke liye delete - naam type karna padega
  async function doDeleteForever(s: any) {
    const typed = prompt(`☠️ ${s.shop_name} hamesha ke liye delete ho jayegi.\nSaara data ud jayega, wapas nahi aayega.\n\nPakka hai toh dukaan ka naam type karo:`)
    if (typed === null) return
    if (typed.trim().toLowerCase() !== String(s.shop_name).trim().toLowerCase()) {
      return alert('❌ Naam nahi mila, delete nahi kiya')
    }
    setBusy('delete-' + s.id)
    try {
      await deleteShopForever(s.id)
      await load()
      alert(`☠️ ${s.shop_name} hamesha ke liye delete ho gayi`)
    } catch (e: any) { alert('❌ Nahi hua: ' + e.message) }
    setBusy('')
  }

  // ⬆️ Restore
  async function doRestore(file: File) {
    setBusy('restore')
    try {
      const ids = await restoreShopBackup(file)
      await load()
      alert(`✅ ${ids.length} dukaan wapas khadi ho gayi\n\nStaff dobara jodna padega, data saara aa gaya hai.`)
    } catch (e: any) { alert('❌ Restore nahi hua: ' + e.message) }
    setBusy('')
    if (fileRef.current) fileRef.current.value = ''
  }

  // ⭐ Check pura hone tak page mat dikhao
  if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
      </div>
    )
  }

  // ⭐ Band hai toh sirf ye screen, page bilkul nahi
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
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: 16, paddingBottom: 96, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh' }}>
      <style>{`
        * { box-sizing: border-box; }
        @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }
        @keyframes popIn { 0% { opacity:0; transform:scale(0.92) translateY(12px); } 100% { opacity:1; transform:scale(1) translateY(0); } }
        @keyframes slideUp { from { opacity:0; transform:translateY(28px); } to { opacity:1; transform:translateY(0); } }
        @keyframes floaty { 0%,100% { transform:translateY(0) rotate(0deg); } 50% { transform:translateY(-7px) rotate(-3deg); } }
        @keyframes crownGlow { 0%,100% { text-shadow:0 0 0 rgba(245,158,11,0); } 50% { text-shadow:0 0 22px rgba(245,158,11,0.85); } }
        @keyframes barGrow { from { width:0; } }
        @keyframes shine { 0% { transform:translateX(-120%) skewX(-18deg); } 100% { transform:translateX(240%) skewX(-18deg); } }
        @keyframes waPulse { 0%,100% { box-shadow:0 6px 18px rgba(37,211,102,0.4); } 50% { box-shadow:0 10px 30px rgba(37,211,102,0.75); } }
        @keyframes menuDrop { from { opacity:0; transform:translateY(-8px) scale(0.96); } to { opacity:1; transform:translateY(0) scale(1); } }
        @keyframes spin { to { transform:rotate(360deg); } }
        .anim { animation: fadeUp 0.45s ease both; }
        .anim-1 { animation-delay:0.06s; } .anim-2 { animation-delay:0.13s; } .anim-3 { animation-delay:0.2s; } .anim-4 { animation-delay:0.27s; }
        .pop { animation: popIn 0.45s cubic-bezier(0.34,1.56,0.64,1) both; }
        .slide-up { animation: slideUp 0.4s ease both; }
        .floaty { display:inline-block; animation: floaty 3s ease-in-out infinite, crownGlow 3s ease-in-out infinite; }
        .bar-anim { animation: barGrow 0.8s cubic-bezier(0.22,1,0.36,1) both; }
        .spin { display:inline-block; animation: spin 0.9s linear infinite; }
        .btn { transition: transform 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease; cursor:pointer; font-family:inherit; }
        .btn:hover { transform:translateY(-3px); filter:brightness(1.08); box-shadow:0 12px 26px rgba(0,0,0,0.22); }
        .btn:active { transform:scale(0.96); }
        .btn:disabled { opacity:0.6; cursor:wait; transform:none; }
        .wa-btn { animation: waPulse 2s ease-in-out infinite; }
        .chip { transition: all 0.22s ease; cursor:pointer; font-family:inherit; }
        .chip:hover { transform:translateY(-3px) scale(1.04); box-shadow:0 10px 22px rgba(15,23,42,0.2); }
        .chip:active { transform:scale(0.95); }
        .card { transition: transform 0.28s ease, box-shadow 0.28s ease; }
        .card:hover { transform:translateY(-5px); box-shadow:0 18px 38px rgba(15,23,42,0.16); }
        .stat { transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .stat:hover { transform:translateY(-4px) scale(1.02); box-shadow:0 14px 30px rgba(15,23,42,0.14); }
        .hero { position:relative; overflow:hidden; }
        .hero::after { content:''; position:absolute; top:0; bottom:0; width:38%; background:linear-gradient(90deg,transparent,rgba(255,255,255,0.13),transparent); animation:shine 4.5s ease-in-out infinite; pointer-events:none; }
        .legend { transition: all 0.2s ease; cursor:default; padding:4px 9px; border-radius:20px; background:#fff; }
        .legend:hover { transform:translateY(-2px) scale(1.06); box-shadow:0 8px 18px rgba(15,23,42,0.15); }
        .menu-box { animation: menuDrop 0.25s cubic-bezier(0.34,1.56,0.64,1) both; transform-origin: top right; }
        .menu-item { transition: all 0.18s ease; cursor:pointer; font-family:inherit; }
        .menu-item:hover { transform:translateX(4px); filter:brightness(0.97); }
        .menu-item:active { transform:scale(0.98); }
        .dots { transition: all 0.2s ease; cursor:pointer; font-family:inherit; }
        .dots:hover { background:#0f172a !important; color:#fff !important; transform:scale(1.12) rotate(90deg); }
        .dots:active { transform:scale(0.92); }
        .trash-card { transition: all 0.25s ease; }
        .trash-card:hover { transform:translateY(-3px); box-shadow:0 14px 30px rgba(220,38,38,0.16); }
        .guide-step { display:flex; gap:12px; padding:11px 6px; border-bottom:1px dashed #e2e8f0; border-radius:10px; transition: background 0.2s ease, padding-left 0.2s ease; }
        .guide-step:hover { background:#f8fafc; padding-left:14px; }
        .guide-num { background:#0f172a; color:#fff; width:28px; height:28px; min-width:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:bold; transition: transform 0.2s ease, background 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.18) rotate(-8deg); background:#f59e0b; color:#0f172a; }
        .guide-head { font-size:15px; font-weight:bold; margin:18px 0 2px; color:#0f172a; }
        .stats-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .shop-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px; }
        .graph-grid { display:grid; grid-template-columns:1fr; gap:12px; margin-top:12px; }
        @media (min-width: 768px) { .stats-grid { grid-template-columns: repeat(4,1fr); } .shop-grid { grid-template-columns: repeat(4,1fr); } .graph-grid { grid-template-columns: 1fr 1fr; } }
      `}</style>

      {/* 👑 OWNER KA APNA DASHBOARD - kisi dukaan ke andar nahi */}
      <div className="anim" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '4px 0', fontSize: 30 }}><span className="floaty">👑</span> {ownerDashboardTitle(ownerName, ownerEmail)}</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>{shops.length} Shops • Sab dukaan ka total ek jagah • {range.label}</p>
          <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: 12 }}>Tum abhi kisi dukaan ke andar nahi ho. Enter dabao tabhi dukaan khulegi.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={() => fileRef.current?.click()} disabled={busy === 'restore'} className="btn" style={{ background: '#7c3aed', color: '#fff', padding: '11px 16px', borderRadius: 12, border: 'none', fontWeight: 'bold' }}>
            {busy === 'restore' ? <><span className="spin">⏳</span> Restore ho raha hai...</> : '⬆️ Backup se Dukaan Wapas Lao'}
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) doRestore(f) }} />
          <button onClick={shareAll} className="btn wa-btn" style={{ background: '#25D366', color: '#fff', padding: '11px 16px', borderRadius: 12, border: 'none', fontWeight: 'bold' }}>💬 Share All Report</button>
        </div>
      </div>

      <div className="anim anim-1" style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
        <button onClick={() => setMode('today')} className="chip" style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'today' ? '#0f172a' : '#fff', color: mode === 'today' ? '#fff' : '#000', fontWeight: 'bold' }}>📅 Today</button>
        <button onClick={() => setMode('month')} className="chip" style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'month' ? '#0f172a' : '#fff', color: mode === 'month' ? '#fff' : '#000', fontWeight: 'bold' }}>📆 This Month</button>
        <button onClick={() => setMode('all')} className="chip" style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'all' ? '#0f172a' : '#fff', color: mode === 'all' ? '#fff' : '#000', fontWeight: 'bold' }}>♾️ All Time</button>
      </div>

      <div className="anim anim-2 hero card" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 20, borderRadius: 18, marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div><small style={{ opacity: 0.8 }}>TOTAL - {shops.length} Dukaan Milake - {range.label}</small><h1 style={{ margin: '6px 0 2px', fontSize: 36 }}>₹{total.sales.toLocaleString('en-IN')} <span style={{ fontSize: 16, opacity: 0.7 }}>Sale</span></h1><p style={{ margin: 0, fontSize: 13, opacity: 0.85 }}>Cash ₹{total.cashSales.toLocaleString('en-IN')} + UPI ₹{total.upiSales.toLocaleString('en-IN')} + Credit ₹{total.creditSales.toLocaleString('en-IN')} • Old Collection ₹{total.oldCollection.toLocaleString('en-IN')} • Cash In Hand ₹{total.cashInHand.toLocaleString('en-IN')}</p></div>
          <div style={{ textAlign: 'right' }}><div style={{ fontSize: 13, opacity: 0.8 }}>{total.profit === null ? 'Munafa mahine par dikhega' : 'Net Profit (Pada Maal Ke Saath)'}</div><h2 style={{ margin: '4px 0', color: total.profit === null ? '#fff' : total.profit >= 0 ? '#4ade80' : '#f87171' }}>{total.profit === null ? '📆 This Month dabao' : `₹${Math.round(total.profit).toLocaleString('en-IN')}`}</h2><div style={{ fontSize: 12, opacity: 0.8 }}>Pending ₹{total.pending.toLocaleString('en-IN')} ({total.pendingCount} Cust) • Supplier Dena ₹{total.supplierDue.toLocaleString('en-IN')} • Stock Value ₹{total.stockValue.toLocaleString('en-IN')} • Bills {total.bills}{total.low > 0 ? ` • 🔴 ${total.low} Low Stock` : ''}</div></div>
        </div>
      </div>

      {/* 📊 AATH DABBE - upar ke 4 chune hue time ke, neeche ke 4 kul haal ke */}
      <div className="stats-grid anim anim-3">
        {[
          {
            icon: '💰', label: 'Total Sale', value: total.sales, color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0',
            sub: `Cash ₹${total.cashSales.toLocaleString('en-IN')} • UPI ₹${total.upiSales.toLocaleString('en-IN')} • Udhaar ₹${total.creditSales.toLocaleString('en-IN')}`
          },
          {
            icon: '💵', label: 'Paise Aaye', value: paiseAaye, color: '#0284c7', bg: '#f0f9ff', border: '#bae6fd',
            sub: `Cash + UPI + Purana Udhaar ₹${total.oldCollection.toLocaleString('en-IN')}`
          },
          {
            icon: '🧾', label: 'Kharcha', value: total.expense, color: '#dc2626', bg: '#fef2f2', border: '#fecaca',
            sub: 'Kiraya, bijli, tankhwah sab'
          },
          {
            icon: total.profit === null ? '📈' : total.profit >= 0 ? '📈' : '📉', label: 'Profit',
            value: total.profit, raw: total.profit === null ? 'Mahine par' : undefined,
            color: total.profit === null ? '#64748b' : total.profit >= 0 ? '#7c3aed' : '#dc2626',
            bg: total.profit !== null && total.profit < 0 ? '#fef2f2' : '#f5f3ff',
            border: total.profit !== null && total.profit < 0 ? '#fecaca' : '#ddd6fe',
            sub: total.profit === null ? '📆 This Month dabao' : 'Bikri - Kharcha + Pada Maal'
          },
          {
            icon: '🔴', label: 'Total Pending', value: total.pending, color: '#dc2626', bg: '#fff7ed', border: '#fed7aa',
            sub: `${total.pendingCount} graahak se lena hai`
          },
          {
            icon: '🚚', label: 'Supplier Ko Dena', value: total.supplierDue, color: '#d97706', bg: '#fffbeb', border: '#fde68a',
            sub: 'Maal walo ka baki'
          },
          {
            icon: '📦', label: 'Stock Value', value: total.stockValue, color: '#0f766e', bg: '#f0fdfa', border: '#99f6e4',
            sub: `Kharid daam par ₹${total.stockBuyValue.toLocaleString('en-IN')} • ${total.productCount} product${total.low > 0 ? ` • 🔴 ${total.low} low` : ''}`
          },
          {
            icon: '🧾', label: 'Bill Kate', value: null, raw: `${total.bills}`, color: '#0f172a', bg: '#f8fafc', border: '#e2e8f0',
            sub: `${total.customerCount} graahak • Galle me ₹${total.cashInHand.toLocaleString('en-IN')}`
          },
        ].map((c: any, i: number) => (
          <div key={c.label} className="stat slide-up" style={{ animationDelay: `${i * 0.05}s`, background: c.bg, border: `1px solid ${c.border}`, padding: 14, borderRadius: 14, minWidth: 0 }}>
            <small style={{ color: '#64748b', fontWeight: 'bold' }}>{c.icon} {c.label}</small>
            <h2 style={{ margin: '4px 0 0', fontSize: 21, color: c.color, wordBreak: 'break-word' }}>
              {c.raw !== undefined ? c.raw : `${(c.value || 0) < 0 ? '-' : ''}₹${Math.abs(Math.round(c.value || 0)).toLocaleString('en-IN')}`}
            </h2>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 3, lineHeight: 1.5 }}>{c.sub}</div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 11.5, color: '#94a3b8', margin: '8px 2px 0', lineHeight: 1.6 }}>
        Upar ki kataar <b>{range.label}</b> ki hai. Neeche wale Pending, Supplier aur Stock kul haal hai, tareekh se nahi badalte.
      </p>

      {/* ⭐ Chaar graph, sab dukaan ke hisaab se */}
      {perShop.length > 0 && (
        <div className="anim anim-4">
          <h3 style={{ margin: '20px 0 0' }}>📈 Graph - Sab Dukaan</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {perShop.map((s: any) => <span key={s.id} className="legend" style={{ fontSize: 12, fontWeight: 'bold' }}><span style={{ display: 'inline-block', width: 12, height: 12, background: s.color, borderRadius: 3, verticalAlign: 'middle', marginRight: 5 }}></span>{s.shop_name}</span>)}
          </div>

          <div className="graph-grid">
            <div className="card" style={{ background: '#fff', padding: 16, borderRadius: 16 }}>
              <b style={{ fontSize: 15 }}>🏆 Bikri - {range.label}</b>
              <p style={{ margin: '4px 0 12px', fontSize: 12, color: '#64748b' }}>Lamba bar matlab zyada bikri</p>
              {perShop.map((s: any) => (
                <div key={s.id} style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><span style={{ fontWeight: 'bold' }}>{s.shop_name}</span><span>₹{s.totalSales.toLocaleString('en-IN')}</span></div>
                  <div style={{ height: 20, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4 }}>
                    <div className="bar-anim" style={{ width: `${Math.max(0, (s.totalSales / maxSales) * 100)}%`, background: s.color, height: '100%', minWidth: s.totalSales > 0 ? 24 : 0 }}></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="card" style={{ background: '#fff', padding: 16, borderRadius: 16 }}>
              <b style={{ fontSize: 15 }}>💰 Is Mahine Ka Munafa</b>
              <p style={{ margin: '4px 0 12px', fontSize: 12, color: '#64748b' }}>Pada maal ke saath, Profit page wala hisaab. Laal matlab ghata</p>
              {[...perShop].sort((a: any, b: any) => b.monthProfit - a.monthProfit).map((s: any) => (
                <div key={s.id} style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><span style={{ fontWeight: 'bold' }}>{s.shop_name}</span><span style={{ color: s.monthProfit >= 0 ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>₹{Math.round(s.monthProfit).toLocaleString('en-IN')}</span></div>
                  <div style={{ height: 20, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4 }}>
                    <div className="bar-anim" style={{ width: `${(Math.abs(s.monthProfit) / maxProfit) * 100}%`, background: s.monthProfit >= 0 ? s.color : '#dc2626', height: '100%', minWidth: s.monthProfit !== 0 ? 24 : 0 }}></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="card" style={{ background: '#fff', padding: 16, borderRadius: 16 }}>
              <b style={{ fontSize: 15 }}>💵 Paisa Kaha Se Aaya - {range.label}</b>
              <p style={{ margin: '4px 0 12px', fontSize: 12, color: '#64748b' }}>Sab dukaan milake Cash, UPI aur Udhaar ka hissa</p>
              <div style={{ display: 'flex', height: 30, borderRadius: 10, overflow: 'hidden', background: '#f1f5f9' }}>
                <div className="bar-anim" style={{ width: `${(total.cashSales / splitTotal) * 100}%`, background: '#16a34a' }}></div>
                <div className="bar-anim" style={{ width: `${(total.upiSales / splitTotal) * 100}%`, background: '#0284c7' }}></div>
                <div className="bar-anim" style={{ width: `${(total.creditSales / splitTotal) * 100}%`, background: '#dc2626' }}></div>
              </div>
              <div style={{ display: 'grid', gap: 6, marginTop: 12, fontSize: 13 }}>
                <span><span style={{ display: 'inline-block', width: 12, height: 12, background: '#16a34a', borderRadius: 3, marginRight: 6 }}></span>Cash ₹{total.cashSales.toLocaleString('en-IN')} ({Math.round((total.cashSales / splitTotal) * 100)}%)</span>
                <span><span style={{ display: 'inline-block', width: 12, height: 12, background: '#0284c7', borderRadius: 3, marginRight: 6 }}></span>UPI ₹{total.upiSales.toLocaleString('en-IN')} ({Math.round((total.upiSales / splitTotal) * 100)}%)</span>
                <span><span style={{ display: 'inline-block', width: 12, height: 12, background: '#dc2626', borderRadius: 3, marginRight: 6 }}></span>Udhaar ₹{total.creditSales.toLocaleString('en-IN')} ({Math.round((total.creditSales / splitTotal) * 100)}%)</span>
              </div>
              {perShop.map((s: any) => {
                const t = Math.max(s.cashSales + s.upiSales + s.creditSales, 1)
                return (
                  <div key={s.id} style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 'bold', marginBottom: 4 }}>{s.shop_name}</div>
                    <div style={{ display: 'flex', height: 16, borderRadius: 8, overflow: 'hidden', background: '#f1f5f9' }}>
                      <div className="bar-anim" style={{ width: `${(s.cashSales / t) * 100}%`, background: '#16a34a' }}></div>
                      <div className="bar-anim" style={{ width: `${(s.upiSales / t) * 100}%`, background: '#0284c7' }}></div>
                      <div className="bar-anim" style={{ width: `${(s.creditSales / t) * 100}%`, background: '#dc2626' }}></div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="card" style={{ background: '#fff', padding: 16, borderRadius: 16 }}>
              <b style={{ fontSize: 15 }}>📅 Pichhle 6 Mahine Ki Bikri</b>
              <p style={{ margin: '4px 0 12px', fontSize: 12, color: '#64748b' }}>Kaun badh raha hai, kaun gir raha hai</p>
              {trend.map((m: any) => (
                <div key={m.key} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><b>{m.label}</b><span style={{ color: '#64748b' }}>Kul ₹{m.shops.reduce((a: number, x: any) => a + x.sale, 0).toLocaleString('en-IN')}</span></div>
                  {m.shops.map((x: any) => (
                    <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      <span style={{ width: 84, fontSize: 11, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name}</span>
                      <div style={{ flex: 1, height: 16, background: '#f1f5f9', borderRadius: 8, overflow: 'hidden' }}>
                        {/* ⭐ ₹0 par bar bilkul khaali, rang ki nok nahi */}
                        <div className="bar-anim" style={{ width: `${Math.max(0, (x.sale / maxTrend) * 100)}%`, background: x.color, height: '100%', minWidth: x.sale > 0 ? 20 : 0, display: 'flex', alignItems: 'center', paddingLeft: x.sale > 0 ? 6 : 0, fontSize: 10, color: '#fff', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{x.sale > 0 ? `₹${x.sale.toLocaleString('en-IN')}` : ''}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <h3 style={{ margin: '22px 0 10px' }}>🏪 Har Dukaan ka Hisab - {range.label} - Sabse Zyada Sale wali upar</h3>
      {perShop.map((s: any, idx: number) => (
        <div key={s.id} className="card slide-up" style={{ animationDelay: `${Math.min(idx, 8) * 0.07}s`, background: '#fff', padding: 16, borderRadius: 16, marginBottom: 12, borderLeft: `6px solid ${s.color}`, position: 'relative', zIndex: menuId === s.id ? 50 : 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ minWidth: 0 }}><b style={{ fontSize: 18 }}>🏪 {s.shop_name}</b> <span style={{ background: '#f1f5f9', fontSize: 11, padding: '3px 8px', borderRadius: 20 }}>{s.shop_type} • {s.address || s.phone || ''}</span><br /><small style={{ color: '#64748b' }}>{s.productCount} Products • {s.customerCount} Customers • {s.bills} Bills • Stock Value ₹{s.stockValue.toLocaleString('en-IN')} {s.lowCount > 0 && `• 🔴 ${s.lowCount} Low Stock`}</small></div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', position: 'relative' }}>
              <button onClick={() => goToShop(s.shop_name, s.id)} disabled={busy === 'enter-' + s.id} className="btn" style={{ background: '#0f172a', color: '#fff', padding: '10px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>
                {busy === 'enter-' + s.id ? <><span className="spin">⏳</span> Khul raha hai</> : '🚪 Enter Shop →'}
              </button>
              <button onClick={() => setMenuId(menuId === s.id ? '' : s.id)} className="dots" style={{ background: '#f1f5f9', color: '#0f172a', width: 40, height: 40, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 18, lineHeight: 1 }}>⋮</button>
              {menuId === s.id && (
                <div className="menu-box" style={{ position: 'absolute', top: 48, right: 0, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, boxShadow: '0 20px 44px rgba(15,23,42,0.22)', padding: 8, width: 250, zIndex: 60 }}>
                  <button onClick={() => doBackup(s)} disabled={busy === 'backup-' + s.id} className="menu-item" style={{ width: '100%', textAlign: 'left', background: '#f0fdf4', color: '#166534', border: 'none', padding: '12px 12px', borderRadius: 10, fontWeight: 'bold', fontSize: 13.5 }}>
                    {busy === 'backup-' + s.id ? '⏳ Backup ban raha hai...' : '⬇️ Backup Lo'}<br />
                    <small style={{ fontWeight: 'normal', color: '#64748b' }}>Poori dukaan ek file me, restore ke liye</small>
                  </button>
                  <button onClick={() => { setMenuId(''); setTrashAsk(s) }} className="menu-item" style={{ width: '100%', textAlign: 'left', background: '#fef2f2', color: '#dc2626', border: 'none', padding: '12px 12px', borderRadius: 10, fontWeight: 'bold', fontSize: 13.5, marginTop: 6 }}>
                    🗑️ Trash Me Bhejo<br />
                    <small style={{ fontWeight: 'normal', color: '#64748b' }}>Data nahi udega, wapas la sakte ho</small>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 12 }}><div className="bar-anim" style={{ width: `${Math.max(0, (s.totalSales / maxSales) * 100)}%`, background: s.color, height: '100%' }}></div></div>

          <div className="shop-grid">
            <div className="stat" style={{ background: '#f8fafc', padding: 10, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Sale</small><br /><b>₹{s.totalSales.toLocaleString('en-IN')}</b><br /><small style={{ color: '#64748b' }}>Cash ₹{s.cashSales.toLocaleString('en-IN')} + UPI ₹{s.upiSales.toLocaleString('en-IN')} + Credit ₹{s.creditSales.toLocaleString('en-IN')}</small></div>
            <div className="stat" style={{ background: '#fef2f2', padding: 10, borderRadius: 12 }}><small style={{ color: '#dc2626' }}>Pending</small><br /><b style={{ color: '#dc2626' }}>₹{s.pending.toLocaleString('en-IN')}</b><br /><small style={{ color: '#64748b' }}>{s.pendingCount} Customers • Supplier Dena ₹{Math.max(s.supplierDue, 0).toLocaleString('en-IN')}</small></div>
            <div className="stat" style={{ background: '#f0fdf4', padding: 10, borderRadius: 12 }}><small style={{ color: '#16a34a' }}>Profit</small><br /><b style={{ color: s.profit === null ? '#64748b' : s.profit >= 0 ? '#16a34a' : '#dc2626' }}>{s.profit === null ? 'Mahine par' : `₹${Math.round(s.profit).toLocaleString('en-IN')}`}</b><br /><small style={{ color: '#64748b' }}>Expense ₹{s.totalExpense.toLocaleString('en-IN')}</small></div>
            <div className="stat" style={{ background: '#f0f9ff', padding: 10, borderRadius: 12 }}><small style={{ color: '#0284c7' }}>Cash In Hand</small><br /><b>₹{s.cashInHand.toLocaleString('en-IN')}</b><br /><small style={{ color: '#64748b' }}>Old Collection ₹{s.oldCollection.toLocaleString('en-IN')}</small></div>
          </div>
        </div>
      ))}

      {perShop.length === 0 && <p className="pop" style={{ textAlign: 'center', color: '#94a3b8', background: '#fff', padding: 24, borderRadius: 14 }}>🏪 Koi Dukaan nahi hai. My Shops se Dukaan banao, ya upar se backup restore karo.</p>
              {/* 🗑️ TRASH */}
      {trashed.length > 0 && (
        <div className="slide-up" style={{ marginTop: 24 }}>
          <h3 style={{ margin: '0 0 4px' }}>🗑️ Trash ({trashed.length})</h3>
          <p style={{ margin: '0 0 10px', color: '#64748b', fontSize: 12.5 }}>Ye dukaan kahin nahi dikhti, staff bhi nahi ghus sakta. Data andar pada hai.</p>
          {trashed.map((s: any) => (
            <div key={s.id} className="trash-card" style={{ background: 'linear-gradient(135deg,#fff,#fef2f2)', border: '1px dashed #fca5a5', padding: 14, borderRadius: 14, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 16, color: '#991b1b' }}>🗑️ {s.shop_name}</b><br />
                <small style={{ color: '#64748b' }}>
                  {s.shop_type} • {s.address || s.phone || ''}
                  {s.deleted_at ? ` • Trash me gaya ${new Date(s.deleted_at).toLocaleDateString('en-IN')}` : ''}
                </small>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => doBackup(s)} disabled={busy === 'backup-' + s.id} className="btn" style={{ background: '#f0fdf4', color: '#166534', padding: '10px 14px', borderRadius: 10, border: '1px solid #bbf7d0', fontWeight: 'bold' }}>
                  {busy === 'backup-' + s.id ? '⏳' : '⬇️ Backup'}
                </button>
                <button onClick={() => doUntrash(s)} disabled={busy === 'untrash-' + s.id} className="btn" style={{ background: '#16a34a', color: '#fff', padding: '10px 14px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>
                  {busy === 'untrash-' + s.id ? '⏳' : '↩️ Wapas Lao'}
                </button>
                <button onClick={() => doDeleteForever(s)} disabled={busy === 'delete-' + s.id} className="btn" style={{ background: '#dc2626', color: '#fff', padding: '10px 14px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>
                  {busy === 'delete-' + s.id ? '⏳ Delete ho raha hai' : '☠️ Hamesha Ke Liye Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <button onClick={() => setShowGuide(!showGuide)} className="btn" style={{ width: '100%', marginTop: 22, background: '#0f172a', color: '#fff', padding: 15, borderRadius: 14, border: 'none', fontWeight: 'bold', fontSize: 15 }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Ye Dashboard Kaise Chalaye ▼'}
      </button>

      {showGuide && (
        <div className="pop" style={{ background: '#fff', padding: 18, borderRadius: 16, marginTop: 12, boxShadow: '0 14px 36px rgba(0,0,0,0.1)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 {ownerDashboardTitle(ownerName, ownerEmail)} - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Ye tumhari apni jagah hai. Sab dukaan ka haal yahi se dikhta hai.</p>

          <div className="guide-head">👑 Apni Jagah Aur Dukaan</div>
          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Login karte hi tum <b>yahi</b> aaoge, kisi dukaan ke andar nahi. Upar header me tumhara naam dikhega, dukaan ka nahi.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🚪 Enter Shop</b> dabao tabhi us dukaan ke andar jaoge. Wahan upar <b>⬅️ {ownerDashboardTitle(ownerName, ownerEmail)}</b> wala button milega, dabate hi wapas yaha aa jaoge.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Ek dukaan wale owner aur staff ko ye page nahi milta, woh seedha apni dukaan me jaate hai.</div></div>

          <div className="guide-head">📊 Haal Kaise Padhe</div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Khulte hi <b>aaj</b> ka haal dikhega. <b>This Month</b> se mahine ka aur <b>All Time</b> se ab tak ka. Graph bhi usi ke hisaab se badal jayega.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar kaale dabbe me sab dukaan ka <b>kul jod</b> hai. Uske neeche <b>aath dabbe</b> hai. Upar ki kataar chune hue time ki hai: <b>💰 Total Sale</b>, <b>💵 Paise Aaye</b>, <b>🧾 Kharcha</b> aur <b>📈 Profit</b>. Neeche ki kataar kul haal hai jo tareekh se nahi badalta: <b>🔴 Total Pending</b>, <b>🚚 Supplier Ko Dena</b>, <b>📦 Stock Value</b> aur <b>🧾 Bill Kate</b>. Har dabbe ke neeche chhoti line me uski detail bhi likhi hai.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Har dukaan ka apna rang</b> hai, graph ke upar rang ke saath naam likha hai. Wahi rang har graph me rahega. Neeche har dukaan ki apni line hai, sabse zyada bikri wali sabse upar.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Chaar graph hai: <b>bikri</b> kaun aage, <b>is mahine ka munafa</b>, <b>paisa kaha se aaya</b> Cash UPI ya Udhaar, aur <b>pichhle 6 mahine</b> kaun badh raha hai kaun gir raha hai.</div></div>
          <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Sale</b> me Cash, UPI aur Udhaar teeno hai, Cancel aur Return ghata ke. <b>Paise Aaye</b> me wohi paisa hai jo sach me haath me aaya: Cash, UPI aur purana udhaar jo aaj wasoola. Udhaar par bika maal isme nahi hai.</div></div>
          <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Munafa sirf mahine par</b> dikhega, kyunki din ki shuruaat ka pada maal save nahi hota. Aaj chuna hai toh dabbe me <b>Mahine par</b> likha aayega. Graph wala munafa hamesha is mahine ka hai.</div></div>
          <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Pending</b> graahako se lena hai aur <b>Supplier Dena</b> supplier ko dena hai. Dono har dukaan ke alag hai, mix nahi hota.</div></div>
          <div className="guide-step"><div className="guide-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Cash In Hand</b> me sirf cash hai, UPI bank me gaya hai. Kharcha isme se nahi ghata hai. Ye <b>Bill Kate</b> wale dabbe ke neeche likha hai. <b>Stock Value</b> bechne ke daam par hai, uske neeche kharid daam wala bhi likha hai.</div></div>

          <div className="guide-head">💾 Backup, Trash Aur Restore</div>
          <div className="guide-step"><div className="guide-num">12</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Har dukaan ke card par <b>⋮</b> dabao. Wahan <b>⬇️ Backup Lo</b> hai. Poori dukaan ek file me utar jayegi: product, customer, bill, udhaar, kharcha, supplier, sab.</div></div>
          <div className="guide-step"><div className="guide-num">13</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🗑️ Trash Me Bhejo</b> dabane par puchega backup lekar bheju ya bina. Backup wala dabao toh pehle file utregi, fir dukaan Trash me jayegi.</div></div>
          <div className="guide-step"><div className="guide-num">14</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Trash wali dukaan <b>kahin nahi dikhti</b> aur staff bhi nahi ghus sakta, par data andar pada rehta hai. Neeche <b>🗑️ Trash</b> wale hisse se <b>↩️ Wapas Lao</b> dabate hi jaise thi waisi aa jayegi.</div></div>
          <div className="guide-step"><div className="guide-num">15</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>☠️ Hamesha Ke Liye Delete</b> sirf Trash ke andar se hota hai aur dukaan ka naam type karna padta hai. Ye dabane ke baad data wapas nahi aayega, isliye pehle backup le lo.</div></div>
          <div className="guide-step"><div className="guide-num">16</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar <b>⬆️ Backup se Dukaan Wapas Lao</b> dabakar file chuno, dukaan wapas khadi ho jayegi. Usi naam ki dukaan pehle se hai toh peeche <b>(Restored)</b> lag jayega.</div></div>

          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Teen baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Restore me <b>staff ke login wapas nahi aate</b>, woh dobara jodne padenge. Data saara aa jayega.<br />
              2. Backup file jiske haath lagi, woh tumhara poora hisaab dekh sakta hai. Sambhal kar rakho, kisi ko mat bhejo.<br />
              3. Kharid daam nahi bhara hai toh munafa galat hoga.
            </div>
          </div>
        </div>
      )}

      {/* 🗑️ TRASH KA SAWAAL */}
      {trashAsk && (
        <div onClick={() => busy ? null : setTrashAsk(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.62)', zIndex: 990, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 14 }}>
          <div onClick={e => e.stopPropagation()} className="pop" style={{ background: '#fff', borderRadius: 20, padding: 20, width: '100%', maxWidth: 460, marginBottom: 70, boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
            <div style={{ textAlign: 'center', fontSize: 46 }}><span className="floaty">🗑️</span></div>
            <h3 style={{ margin: '6px 0 4px', textAlign: 'center', fontSize: 19 }}>{trashAsk.shop_name} ko Trash me bheje?</h3>
            <p style={{ margin: '0 0 16px', textAlign: 'center', color: '#64748b', fontSize: 13, lineHeight: 1.65 }}>
              Dukaan kahin nahi dikhegi aur staff bhi nahi ghus payega.<br />Data nahi udega, Trash se wapas la sakte ho.
            </p>
            <button onClick={() => doTrash(true)} disabled={!!busy} className="btn" style={{ width: '100%', background: '#16a34a', color: '#fff', padding: 15, borderRadius: 13, border: 'none', fontWeight: 'bold', fontSize: 15, marginBottom: 8 }}>
              {busy ? <><span className="spin">⏳</span> Ho raha hai...</> : '⬇️ Backup Lekar Trash Karo'}
            </button>
            <button onClick={() => doTrash(false)} disabled={!!busy} className="btn" style={{ width: '100%', background: '#fef2f2', color: '#dc2626', padding: 14, borderRadius: 13, border: '1px solid #fecaca', fontWeight: 'bold', fontSize: 14, marginBottom: 8 }}>
              Trash Karo, Backup Nahi Chahiye
            </button>
            <button onClick={() => setTrashAsk(null)} disabled={!!busy} className="btn" style={{ width: '100%', background: '#f1f5f9', color: '#0f172a', padding: 14, borderRadius: 13, border: 'none', fontWeight: 'bold', fontSize: 14 }}>
              Ruko, Rehne Do
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
