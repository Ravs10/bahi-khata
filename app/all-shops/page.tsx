'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkFeature, getMyRole, ownerDashboardTitle, setCurrentShop } from '../../lib/shop'
import { downloadShopBackup, restoreShopBackup, trashShop, untrashShop, getTrashedShops, deleteShopForever } from '../../lib/backup'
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
  const [mode, setMode] = useState<'today' | 'month' | 'all'>('today')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [showGuide, setShowGuide] = useState(false)
  const [ownerName, setOwnerName] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [trashed, setTrashed] = useState<any[]>([])
  const [ownerDelete, setOwnerDelete] = useState(false)
  const [menuId, setMenuId] = useState('')
  const [trashAsk, setTrashAsk] = useState<any>(null)
  const [busy, setBusy] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function load() {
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
    const my: any = await getMyRole(supabase)
    setOwnerName(my.name || '')
    setOwnerEmail(my.email || user.email || '')
    const { data: s } = await supabase.from('shops').select('*').eq('owner_id', user.id).is('deleted_at', null).order('created_at')
    const shopIds = (s || []).map((x: any) => x.id)
    const { data: p } = await supabase.from('products').select('*').eq('owner_id', user.id).is('deleted_at', null)
    const { data: c } = await supabase.from('customers').select('*').eq('owner_id', user.id).is('deleted_at', null)
    const { data: l } = await supabase.from('ledger').select('*').eq('owner_id', user.id).is('deleted_at', null)
    const { data: e } = await supabase.from('expenses').select('*').eq('owner_id', user.id)
    const { data: pur } = shopIds.length ? await supabase.from('purchases').select('*').in('shop_id', shopIds) : { data: [] }
    const { data: pay } = shopIds.length ? await supabase.from('supplier_payments').select('*').in('shop_id', shopIds) : { data: [] }
    const { data: v } = shopIds.length ? await supabase.from('stock_valuations').select('*').in('shop_id', shopIds) : { data: [] }
    setShops(s || []); setProducts(p || []); setCustomers(c || []); setLedger(l || []); setExpenses(e || [])
    setPurchases(pur || []); setPayments(pay || []); setValuations(v || [])
    setTrashed(await getTrashedShops())
    const { data: set1 } = await supabase.from('app_settings').select('owner_delete_forever').eq('id', 1).single()
    setOwnerDelete(!!set1?.owner_delete_forever)
  }
  useEffect(() => { load() }, [])

  const noteOf = (r: any) => String(r.note || '').trim().toLowerCase()
  function isUlta(r: any) { const n = noteOf(r); return n.startsWith('cancel') || n.startsWith('return') }
  function isBill(r: any) { return !isUlta(r) && noteOf(r).includes('bill') }
  function isUpiBill(r: any) { return r.type === 'jama' && noteOf(r).startsWith('upi bill') }
  function isCashBill(r: any) { return r.type === 'jama' && noteOf(r).includes('cash bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && isBill(r) }
  function isOldCollection(r: any) { return r.type === 'jama' && !isBill(r) && !isUlta(r) }
  const isDrawing = (c: string) => (c || '').toLowerCase().includes('drawing')
  const sum = (rows: any[]) => rows.reduce((a: number, b: any) => a + Number(b.amount), 0)
  function saleOf(rows: any[]) {
    return sum(rows.filter((x: any) => isCashBill(x) || isUpiBill(x) || isCreditBill(x)))
      - sum(rows.filter((x: any) => noteOf(x).startsWith('cancel jama') || noteOf(x).startsWith('return jama')))
      + sum(rows.filter((x: any) => isUlta(x) && Number(x.amount) < 0))
  }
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
  const rs = (n: number) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`

  const perShop = shops.map((s: any, si: number) => {
    const shopLedger = ledger.filter((x: any) => x.shop_id === s.id && inRange(x))
    const shopProducts = products.filter((x: any) => x.shop_id === s.id)
    const shopCustomers = customers.filter((x: any) => x.shop_id === s.id)
    const shopExpenses = expenses.filter((x: any) => x.shop_id === s.id && inRange(x))
    const cashSales = sum(shopLedger.filter(isCashBill))
    const upiSales = sum(shopLedger.filter(isUpiBill))
    const creditSales = sum(shopLedger.filter(isCreditBill))
    const totalSales = saleOf(shopLedger)
    const oldCollection = sum(shopLedger.filter(isOldCollection))
    const oldCash = sum(shopLedger.filter((x: any) => isOldCollection(x) && !noteOf(x).includes('upi')))
    const ultaCash = sum(shopLedger.filter((x: any) => isUlta(x) && Number(x.amount) < 0))
    const cashInHand = cashSales + oldCash + ultaCash
    const totalExpense = sum(shopExpenses)
    const profitExpense = sum(shopExpenses.filter((x: any) => !isDrawing(x.category)))
    const stockValue = shopProducts.reduce((a: number, b: any) => a + Number(b.price) * Number(b.stock), 0)
    const stockBuyValue = shopProducts.reduce((a: number, b: any) => a + Number(b.buy_price || 0) * Number(b.stock), 0)
    const lowCount = shopProducts.filter((p: any) => Number(p.stock) <= 5).length
    const val = valuations.find((v: any) => v.shop_id === s.id && v.month === istMonth(new Date()))
    let profit: number | null = null
    if (mode === 'month') profit = totalSales - profitExpense + stockBuyValue - Number(val?.opening_stock || 0)
    if (mode === 'all') profit = totalSales - profitExpense + stockBuyValue
    const monthLedger = ledger.filter((x: any) => x.shop_id === s.id && x.created_at && istMonth(x.created_at) === istMonth(new Date()))
    const monthExp = sum(expenses.filter((x: any) => x.shop_id === s.id && x.created_at && istMonth(x.created_at) === istMonth(new Date()) && !isDrawing(x.category)))
    const monthProfit = saleOf(monthLedger) - monthExp + stockBuyValue - Number(val?.opening_stock || 0)
    const purTotal = sum(purchases.filter((x: any) => x.shop_id === s.id))
    const purPaid = purchases.filter((x: any) => x.shop_id === s.id).reduce((a: number, b: any) => a + Number(b.paid || 0), 0)
    const payTotal = sum(payments.filter((x: any) => x.shop_id === s.id))
    const supplierDue = purTotal - purPaid - payTotal
    let pending = 0, pendingCount = 0
    shopCustomers.forEach((c: any) => {
      const rows = ledger.filter((x: any) => x.customer_id === c.id && x.shop_id === s.id)
      const baki = sum(rows.filter((x: any) => x.type === 'udhaar')) - sum(rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)))
      if (baki > 0) { pending += baki; pendingCount++ }
    })
    return {
      ...s, color: colors[si % colors.length], cashSales, upiSales, creditSales, totalSales,
      ulta: cashSales + upiSales + creditSales - totalSales,
      oldCollection, cashInHand, totalExpense, profit, monthProfit, stockValue, stockBuyValue,
      lowCount, supplierDue, pending, pendingCount,
      productCount: shopProducts.length, customerCount: shopCustomers.length,
      bills: shopLedger.filter((x: any) => isBill(x) && !(isCashBill(x) && noteOf(x).includes('(partial)'))).length,
    }
  }).sort((a: any, b: any) => b.totalSales - a.totalSales)

  const add = (k: string) => perShop.reduce((a: number, b: any) => a + Number(b[k] || 0), 0)
  const total = {
    sales: add('totalSales'), cashSales: add('cashSales'), upiSales: add('upiSales'),
    creditSales: add('creditSales'), oldCollection: add('oldCollection'), cashInHand: add('cashInHand'),
    expense: add('totalExpense'),
    profit: mode === 'today' ? null : perShop.reduce((a: number, b: any) => a + Number(b.profit || 0), 0),
    pending: add('pending'), pendingCount: add('pendingCount'),
    supplierDue: perShop.reduce((a: number, b: any) => a + Math.max(b.supplierDue, 0), 0),
    stockValue: add('stockValue'), stockBuyValue: add('stockBuyValue'),
    productCount: add('productCount'), customerCount: add('customerCount'),
    bills: add('bills'), low: add('lowCount'),
  }
  const paiseAaye = total.cashSales + total.upiSales + total.oldCollection
  const ultaTotal = total.cashSales + total.upiSales + total.creditSales - total.sales
  const maxSales = Math.max(...perShop.map((s: any) => s.totalSales), 1)
  const maxProfit = Math.max(...perShop.map((s: any) => Math.abs(s.monthProfit)), 1)
  const splitTotal = Math.max(total.cashSales + total.upiSales + total.creditSales, 1)

  const trend = (() => {
    const arr: any[] = []
    const [y, m] = istMonth(new Date()).split('-').map(Number)
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 15))
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      arr.push({
        key, label: `${d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })} '${String(d.getUTCFullYear()).slice(2)}`,
        shops: perShop.map((s: any) => ({ id: s.id, name: s.shop_name, color: s.color, sale: saleOf(ledger.filter((x: any) => x.shop_id === s.id && x.created_at && istMonth(x.created_at) === key)) })),
      })
    }
    return arr
  })()
  const maxTrend = Math.max(...trend.flatMap((m: any) => m.shops.map((x: any) => x.sale)), 1)

  function shareAll() {
    const lines = perShop.map((s: any) => `🏪 ${s.shop_name}\nSale: ${rs(s.totalSales)} (Cash ${rs(s.cashSales)} + UPI ${rs(s.upiSales)} + Credit ${rs(s.creditSales)}${s.ulta !== 0 ? ` - Cancel/Return ${rs(s.ulta)}` : ''}) | Pending: ${rs(s.pending)} | Supplier Dena: ${rs(Math.max(s.supplierDue, 0))}${s.profit === null ? '' : ` | Profit: ${rs(s.profit)}`}`).join('\n\n')
    const msg = `👑 *${ownerDashboardTitle(ownerName, ownerEmail).toUpperCase()} - ${range.label}*\n----------------------\n${lines}\n----------------------\n*TOTAL*\nSale: ${rs(total.sales)} | Paise Aaye: ${rs(paiseAaye)} | Kharcha: ${rs(total.expense)} | Pending: ${rs(total.pending)} | Supplier Dena: ${rs(total.supplierDue)}${total.profit === null ? '' : ` | Profit: ${rs(total.profit)}`} | Cash In Hand: ${rs(total.cashInHand)}\nDukaan: ${shops.length} | Bills: ${total.bills}\n\nThank You 🙏`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }
  async function goToShop(s: any) { setBusy('enter-' + s.id); await setCurrentShop(s.shop_name, s.id, s.shop_type || 'General Store') }
  async function doBackup(s: any) {
    setMenuId(''); setBusy('backup-' + s.id)
    try { const b: any = await downloadShopBackup(s.id); alert(`💾 ${s.shop_name} ka backup utar gaya\n\nProducts: ${b.products.length} | Customers: ${b.customers.length} | Ledger: ${b.ledger.length}\n\nFile sambhal kar rakho, isi se dukaan wapas khadi hogi.`) }
    catch (e: any) { alert('❌ Backup nahi bana: ' + e.message) }
    setBusy('')
  }
  async function doTrash(withBackup: boolean) {
    const s = trashAsk; if (!s) return; setBusy('trash-' + s.id)
    try {
      if (withBackup) await downloadShopBackup(s.id)
      await trashShop(s.id); setTrashAsk(null); await load()
      alert(`🗑️ ${s.shop_name} Trash me chali gayi${withBackup ? '\n💾 Backup file bhi utar gayi' : ''}\n\nNeeche Trash wale hisse se wapas la sakte ho. 60 din baad hamesha ke liye delete ho jayegi.`)
    } catch (e: any) { alert('❌ Nahi hua: ' + e.message) }
    setBusy('')
  }
  async function doUntrash(s: any) {
    setBusy('untrash-' + s.id)
    try { await untrashShop(s.id); await load(); alert(`↩️ ${s.shop_name} wapas aa gayi, jaise thi waisi`) }
    catch (e: any) { alert('❌ Nahi hua: ' + e.message) }
    setBusy('')
  }
  async function doDeleteForever(s: any) {
    const typed = prompt(`☠️ ${s.shop_name} hamesha ke liye delete ho jayegi.\nSaara data ud jayega, wapas nahi aayega.\n\nPakka hai toh dukaan ka naam type karo:`)
    if (typed === null) return
    if (typed.trim().toLowerCase() !== String(s.shop_name).trim().toLowerCase()) return alert('❌ Naam nahi mila, delete nahi kiya')
    setBusy('delete-' + s.id)
    try { await deleteShopForever(s.id); await load(); alert(`☠️ ${s.shop_name} hamesha ke liye delete ho gayi`) }
    catch (e: any) { alert('❌ Nahi hua: ' + e.message) }
    setBusy('')
  }
  function dinBache(s: any) {
    if (!s.deleted_at) return 60
    const bache = Math.ceil((new Date(s.deleted_at).getTime() + 60 * 24 * 60 * 60 * 1000 - Date.now()) / (24 * 60 * 60 * 1000))
    return Math.max(bache, 0)
  }
  function jaldiDelete(s: any) {
    const msg = `Namaste! Meri dukaan "${s.shop_name}" Trash me hai. Use 60 din se pehle hamesha ke liye delete kar dijiye. Mera email: ${ownerEmail}`
    window.open(`https://wa.me/918299746179?text=${encodeURIComponent(msg)}`, '_blank')
  }
  async function doRestore(file: File) {
    setBusy('restore')
    try {
      const ids: any = await restoreShopBackup(file); await load()
      alert(`✅ ${ids.length} dukaan wapas khadi ho gayi\n\nStaff file me: ${ids.staffInFile || 0} | Jud gaye: ${ids.staffAdded || 0}${ids.staffErrors?.length ? `\n❌ Staff nahi juda: ${ids.staffErrors[0]}` : ''}`)
    }
    catch (e: any) { alert('❌ Restore nahi hua: ' + e.message) }
    setBusy(''); if (fileRef.current) fileRef.current.value = ''
  }
    if (checking) return (
    <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
      <div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
    </div>
  )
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

  const cards = [
    { icon: '💰', label: 'Total Sale', value: total.sales, color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0', sub: `Cash ${rs(total.cashSales)} • UPI ${rs(total.upiSales)} • Udhaar ${rs(total.creditSales)}${ultaTotal !== 0 ? ` • Cancel/Return -${rs(ultaTotal)}` : ''}` },
    { icon: '💵', label: 'Paise Aaye', value: paiseAaye, color: '#0284c7', bg: '#f0f9ff', border: '#bae6fd', sub: `Cash + UPI + Purana Udhaar ${rs(total.oldCollection)}` },
    { icon: '🧾', label: 'Kharcha', value: total.expense, color: '#dc2626', bg: '#fef2f2', border: '#fecaca', sub: 'Kiraya, bijli, tankhwah sab' },
    { icon: total.profit !== null && total.profit < 0 ? '📉' : '📈', label: 'Profit', value: total.profit, raw: total.profit === null ? 'Mahine par' : undefined, color: total.profit === null ? '#64748b' : total.profit >= 0 ? '#7c3aed' : '#dc2626', bg: total.profit !== null && total.profit < 0 ? '#fef2f2' : '#f5f3ff', border: total.profit !== null && total.profit < 0 ? '#fecaca' : '#ddd6fe', sub: total.profit === null ? '📆 This Month dabao' : total.stockBuyValue === 0 ? '⚠️ Kharid daam nahi bhara, munafa zyada dikh raha hai' : 'Bikri - Kharcha + Pada Maal' },
    { icon: '🔴', label: 'Total Pending', value: total.pending, color: '#dc2626', bg: '#fff7ed', border: '#fed7aa', sub: `${total.pendingCount} graahak se lena hai` },
    { icon: '🚚', label: 'Supplier Ko Dena', value: total.supplierDue, color: '#d97706', bg: '#fffbeb', border: '#fde68a', sub: 'Maal walo ka baki' },
    { icon: '📦', label: 'Stock Value', value: total.stockValue, color: '#0f766e', bg: '#f0fdfa', border: '#99f6e4', sub: `Kharid daam par ${rs(total.stockBuyValue)} • ${total.productCount} product${total.low > 0 ? ` • 🔴 ${total.low} low` : ''}` },
    { icon: '🧾', label: 'Bill Kate', value: null, raw: `${total.bills}`, color: '#0f172a', bg: '#f8fafc', border: '#e2e8f0', sub: `${total.customerCount} graahak • Galle me ${rs(total.cashInHand)}` },
  ]

  const guide: [string, string[]][] = [
    ['👑 Apni Jagah Aur Dukaan', [
      'Login karte hi tum yahi aaoge, kisi dukaan ke andar nahi. Upar header me tumhara naam dikhega, dukaan ka nahi.',
      '🚪 Enter Shop dabao tabhi us dukaan ke andar jaoge. Category bhi saath jayegi, isliye andar placeholder usi dukaan ke hisaab ke aayenge, Medical me Paracetamol aur Hardware me Keel. Wahan upar wapas aane wala button milega.',
      'Ek dukaan wale owner aur staff ko ye page nahi milta, woh seedha apni dukaan me jaate hai.',
    ]],
    ['📊 Haal Kaise Padhe', [
      'Khulte hi aaj ka haal dikhega. This Month se mahine ka aur All Time se ab tak ka. Graph bhi usi ke hisaab se badal jayega.',
      'Upar kaale dabbe me sab dukaan ka kul jod hai. Uske neeche aath dabbe hai. Upar ki kataar chune hue time ki hai: 💰 Total Sale, 💵 Paise Aaye, 🧾 Kharcha aur 📈 Profit. Neeche ki kataar kul haal hai jo tareekh se nahi badalta: 🔴 Total Pending, 🚚 Supplier Ko Dena, 📦 Stock Value aur 🧾 Bill Kate.',
      'Har dukaan ka apna rang hai, graph ke upar rang ke saath naam likha hai. Neeche har dukaan ki apni line hai, sabse zyada bikri wali sabse upar.',
      'Chaar graph hai: bikri kaun aage, is mahine ka munafa, paisa kaha se aaya Cash UPI ya Udhaar, aur pichhle 6 mahine kaun badh raha hai kaun gir raha hai. Bar asali hisaab se banta hai, chhoti dukaan ka bar chhota hi dikhega.',
      'Sale me Cash, UPI aur Udhaar teeno hai, Cancel aur Return ghata ke. Cash+UPI wale bill ka cash hissa Cash me gina jayega. Neeche wali line me Cancel/Return alag se likha hai taaki jod mil jaye. Paise Aaye me wohi paisa hai jo sach me haath me aaya.',
      'Munafa sirf mahine par dikhega, kyunki din ki shuruaat ka pada maal save nahi hota. Ghar ke liye nikala paisa munafe me nahi katega. Kharid daam nahi bhara hai toh dabbe me chetaavni likhi aayegi.',
      'Pending graahako se lena hai aur Supplier Dena supplier ko dena hai. Dono har dukaan ke alag hai, mix nahi hota.',
      'Cash In Hand me sirf cash hai, UPI bank me gaya hai. Kharcha isme se nahi ghata hai. Ye Bill Kate wale dabbe ke neeche likha hai.',
    ]],
    ['💾 Backup, Trash Aur Restore', [
      'Har dukaan ke card par ⋮ dabao. Wahan ⬇️ Backup Lo hai. Poori dukaan ek file me utar jayegi: product, customer, bill, udhaar, kharcha, supplier, sab.',
      '🗑️ Trash Me Bhejo dabane par puchega backup lekar bheju ya bina. Backup wala dabao toh pehle file utregi, fir dukaan Trash me jayegi.',
      'Trash wali dukaan kahin nahi dikhti aur staff bhi nahi ghus sakta, par data andar pada rehta hai. Neeche Trash wale hisse se ↩️ Wapas Lao dabate hi jaise thi waisi aa jayegi.',
      '☠️ Trash me gayi dukaan 60 din baad hamesha ke liye delete ho jati hai, card par bache hue din likhe aate hai. Usse pehle delete karwana ho toh ☠️ Jaldi Delete Karwana Hai dabao, WhatsApp par humse baat ho jayegi. Kuch samay par ☠️ Hamesha Ke Liye Delete button bhi mil sakta hai, usme dukaan ka naam type karna padta hai. Delete ke baad data wapas nahi aayega, isliye backup pehle le lo.',
      'Upar ⬆️ Backup se Dukaan Wapas Lao dabakar file chuno, dukaan wapas khadi ho jayegi. Usi naam ki dukaan pehle se hai toh peeche (Restored) lag jayega.',
    ]],
  ]
  let guideNo = 0
  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: 16, paddingBottom: 96, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh' }}>
      <style>{`
        * { box-sizing:border-box; }
        @keyframes fadeUp { from {opacity:0;transform:translateY(16px)} to {opacity:1;transform:translateY(0)} }
        @keyframes popIn { 0% {opacity:0;transform:scale(0.92) translateY(12px)} 100% {opacity:1;transform:scale(1) translateY(0)} }
        @keyframes slideUp { from {opacity:0;transform:translateY(28px)} to {opacity:1;transform:translateY(0)} }
        @keyframes floaty { 0%,100% {transform:translateY(0) rotate(0)} 50% {transform:translateY(-7px) rotate(-3deg)} }
        @keyframes crownGlow { 0%,100% {text-shadow:0 0 0 rgba(245,158,11,0)} 50% {text-shadow:0 0 22px rgba(245,158,11,0.85)} }
        @keyframes barGrow { from {width:0} }
        @keyframes shine { 0% {transform:translateX(-120%) skewX(-18deg)} 100% {transform:translateX(240%) skewX(-18deg)} }
        @keyframes waPulse { 0%,100% {box-shadow:0 6px 18px rgba(37,211,102,0.4)} 50% {box-shadow:0 10px 30px rgba(37,211,102,0.75)} }
        @keyframes menuDrop { from {opacity:0;transform:translateY(-8px) scale(0.96)} to {opacity:1;transform:translateY(0) scale(1)} }
        @keyframes spin { to {transform:rotate(360deg)} }
        .anim {animation:fadeUp 0.45s ease both} .anim-1{animation-delay:0.06s} .anim-2{animation-delay:0.13s} .anim-3{animation-delay:0.2s} .anim-4{animation-delay:0.27s}
        .pop {animation:popIn 0.45s cubic-bezier(0.34,1.56,0.64,1) both}
        .slide-up {animation:slideUp 0.4s ease both}
        .floaty {display:inline-block;animation:floaty 3s ease-in-out infinite,crownGlow 3s ease-in-out infinite}
        .bar-anim {animation:barGrow 0.8s cubic-bezier(0.22,1,0.36,1) both}
        .spin {display:inline-block;animation:spin 0.9s linear infinite}
        .btn {transition:transform 0.2s ease,box-shadow 0.2s ease,filter 0.2s ease;cursor:pointer;font-family:inherit}
        .btn:hover {transform:translateY(-3px);filter:brightness(1.08);box-shadow:0 12px 26px rgba(0,0,0,0.22)}
        .btn:active {transform:scale(0.96)} .btn:disabled {opacity:0.6;cursor:wait;transform:none}
        .wa-btn {animation:waPulse 2s ease-in-out infinite}
        .chip {transition:all 0.22s ease;cursor:pointer;font-family:inherit}
        .chip:hover {transform:translateY(-3px) scale(1.04);box-shadow:0 10px 22px rgba(15,23,42,0.2)}
        .chip:active {transform:scale(0.95)}
        .card {transition:transform 0.28s ease,box-shadow 0.28s ease}
        .card:hover {transform:translateY(-5px);box-shadow:0 18px 38px rgba(15,23,42,0.16)}
        .stat {transition:transform 0.25s ease,box-shadow 0.25s ease}
        .stat:hover {transform:translateY(-4px) scale(1.02);box-shadow:0 14px 30px rgba(15,23,42,0.14)}
        .hero {position:relative;overflow:hidden}
        .hero::after {content:'';position:absolute;top:0;bottom:0;width:38%;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.13),transparent);animation:shine 4.5s ease-in-out infinite;pointer-events:none}
        .legend {transition:all 0.2s ease;padding:4px 9px;border-radius:20px;background:#fff}
        .legend:hover {transform:translateY(-2px) scale(1.06);box-shadow:0 8px 18px rgba(15,23,42,0.15)}
        .menu-box {animation:menuDrop 0.25s cubic-bezier(0.34,1.56,0.64,1) both;transform-origin:top right}
        .menu-item {transition:all 0.18s ease;cursor:pointer;font-family:inherit}
        .menu-item:hover {transform:translateX(4px);filter:brightness(0.97)}
        .dots {transition:all 0.2s ease;cursor:pointer;font-family:inherit}
        .dots:hover {background:#0f172a !important;color:#fff !important;transform:scale(1.12) rotate(90deg)}
        .trash-card {transition:all 0.25s ease}
        .trash-card:hover {transform:translateY(-3px);box-shadow:0 14px 30px rgba(220,38,38,0.16)}
        .guide-step {display:flex;gap:12px;padding:11px 6px;border-bottom:1px dashed #e2e8f0;border-radius:10px;transition:background 0.2s ease,padding-left 0.2s ease}
        .guide-step:hover {background:#f8fafc;padding-left:14px}
        .guide-num {background:#0f172a;color:#fff;width:28px;height:28px;min-width:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:bold;transition:transform 0.2s ease,background 0.2s ease}
        .guide-step:hover .guide-num {transform:scale(1.18) rotate(-8deg);background:#f59e0b;color:#0f172a}
        .guide-head {font-size:15px;font-weight:bold;margin:18px 0 2px;color:#0f172a}
        .stats-grid {display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
        .shop-grid {display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
        .graph-grid {display:grid;grid-template-columns:1fr;gap:12px;margin-top:12px}
        @media (min-width:768px) {.stats-grid{grid-template-columns:repeat(4,1fr)} .shop-grid{grid-template-columns:repeat(4,1fr)} .graph-grid{grid-template-columns:1fr 1fr}}
      `}</style>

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
          <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) doRestore(f) }} />
          <button onClick={shareAll} className="btn wa-btn" style={{ background: '#25D366', color: '#fff', padding: '11px 16px', borderRadius: 12, border: 'none', fontWeight: 'bold' }}>💬 Share All Report</button>
        </div>
      </div>

      <div className="anim anim-1" style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
        {([['today', '📅 Today'], ['month', '📆 This Month'], ['all', '♾️ All Time']] as any[]).map(([k, label]: any) => (
          <button key={k} onClick={() => setMode(k)} className="chip" style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === k ? '#0f172a' : '#fff', color: mode === k ? '#fff' : '#000', fontWeight: 'bold' }}>{label}</button>
        ))}
      </div>

      <div className="anim anim-2 hero card" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 20, borderRadius: 18, marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <small style={{ opacity: 0.8 }}>TOTAL - {shops.length} Dukaan Milake - {range.label}</small>
            <h1 style={{ margin: '6px 0 2px', fontSize: 36 }}>{rs(total.sales)} <span style={{ fontSize: 16, opacity: 0.7 }}>Sale</span></h1>
            <p style={{ margin: 0, fontSize: 13, opacity: 0.85 }}>Cash {rs(total.cashSales)} + UPI {rs(total.upiSales)} + Credit {rs(total.creditSales)}{ultaTotal !== 0 ? ` - Cancel/Return ${rs(ultaTotal)}` : ''} • Old Collection {rs(total.oldCollection)} • Cash In Hand {rs(total.cashInHand)}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 13, opacity: 0.8 }}>{total.profit === null ? 'Munafa mahine par dikhega' : 'Net Profit (Pada Maal Ke Saath)'}</div>
            <h2 style={{ margin: '4px 0', color: total.profit === null ? '#fff' : total.profit >= 0 ? '#4ade80' : '#f87171' }}>{total.profit === null ? '📆 This Month dabao' : rs(total.profit)}</h2>
            <div style={{ fontSize: 12, opacity: 0.8 }}>Pending {rs(total.pending)} ({total.pendingCount} Cust) • Supplier Dena {rs(total.supplierDue)} • Stock Value {rs(total.stockValue)} • Bills {total.bills}{total.low > 0 ? ` • 🔴 ${total.low} Low Stock` : ''}</div>
          </div>
        </div>
      </div>

      <div className="stats-grid anim anim-3">
        {cards.map((c: any, i: number) => (
          <div key={c.label} className="stat slide-up" style={{ animationDelay: `${i * 0.05}s`, background: c.bg, border: `1px solid ${c.border}`, padding: 14, borderRadius: 14, minWidth: 0 }}>
            <small style={{ color: '#64748b', fontWeight: 'bold' }}>{c.icon} {c.label}</small>
            <h2 style={{ margin: '4px 0 0', fontSize: 21, color: c.color, wordBreak: 'break-word' }}>
              {c.raw !== undefined ? c.raw : `${(c.value || 0) < 0 ? '-' : ''}${rs(Math.abs(c.value || 0))}`}
            </h2>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 3, lineHeight: 1.5 }}>{c.sub}</div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 11.5, color: '#94a3b8', margin: '8px 2px 0', lineHeight: 1.6 }}>
        Upar ki kataar <b>{range.label}</b> ki hai. Neeche wale Pending, Supplier aur Stock kul haal hai, tareekh se nahi badalte.
      </p>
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><span style={{ fontWeight: 'bold' }}>{s.shop_name}</span><span>{rs(s.totalSales)}</span></div>
                  <div style={{ height: 20, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4 }}>
                    <div className="bar-anim" style={{ width: `${Math.max(0, (s.totalSales / maxSales) * 100)}%`, background: s.color, height: '100%' }}></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="card" style={{ background: '#fff', padding: 16, borderRadius: 16 }}>
              <b style={{ fontSize: 15 }}>💰 Is Mahine Ka Munafa</b>
              <p style={{ margin: '4px 0 12px', fontSize: 12, color: '#64748b' }}>Pada maal ke saath, Profit page wala hisaab. Laal matlab ghata</p>
              {[...perShop].sort((a: any, b: any) => b.monthProfit - a.monthProfit).map((s: any) => (
                <div key={s.id} style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><span style={{ fontWeight: 'bold' }}>{s.shop_name}</span><span style={{ color: s.monthProfit >= 0 ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>{rs(s.monthProfit)}</span></div>
                  <div style={{ height: 20, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4 }}>
                    <div className="bar-anim" style={{ width: `${(Math.abs(s.monthProfit) / maxProfit) * 100}%`, background: s.monthProfit >= 0 ? s.color : '#dc2626', height: '100%' }}></div>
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
                {([['#16a34a', 'Cash', total.cashSales], ['#0284c7', 'UPI', total.upiSales], ['#dc2626', 'Udhaar', total.creditSales]] as any[]).map(([col, label, v]: any) => (
                  <span key={label}><span style={{ display: 'inline-block', width: 12, height: 12, background: col, borderRadius: 3, marginRight: 6 }}></span>{label} {rs(v)} ({v > 0 && (v / splitTotal) * 100 < 1 ? '<1' : Math.round((v / splitTotal) * 100)}%)</span>
                ))}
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}><b>{m.label}</b><span style={{ color: '#64748b' }}>Kul {rs(m.shops.reduce((a: number, x: any) => a + x.sale, 0))}</span></div>
                  {m.shops.map((x: any) => (
                    <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      <span style={{ width: 84, fontSize: 11, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name}</span>
                      <div style={{ flex: 1, height: 16, background: '#f1f5f9', borderRadius: 8, overflow: 'hidden' }}>
                        <div className="bar-anim" style={{ width: `${Math.max(0, (x.sale / maxTrend) * 100)}%`, background: x.color, height: '100%' }}></div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 'bold', color: x.sale > 0 ? '#0f172a' : '#cbd5e1', minWidth: 58, textAlign: 'right' }}>{x.sale > 0 ? rs(x.sale) : '₹0'}</span>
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
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: 18 }}>🏪 {s.shop_name}</b> <span style={{ background: '#f1f5f9', fontSize: 11, padding: '3px 8px', borderRadius: 20 }}>{s.shop_type} • {s.address || s.phone || ''}</span><br />
              <small style={{ color: '#64748b' }}>{s.productCount} Products • {s.customerCount} Customers • {s.bills} Bills • Stock Value {rs(s.stockValue)} {s.lowCount > 0 && `• 🔴 ${s.lowCount} Low Stock`}</small>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', position: 'relative' }}>
              <button onClick={() => goToShop(s)} disabled={busy === 'enter-' + s.id} className="btn" style={{ background: '#0f172a', color: '#fff', padding: '10px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>
                {busy === 'enter-' + s.id ? <><span className="spin">⏳</span> Khul raha hai</> : '🚪 Enter Shop →'}
              </button>
              <button onClick={() => setMenuId(menuId === s.id ? '' : s.id)} className="dots" style={{ background: '#f1f5f9', color: '#0f172a', width: 40, height: 40, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 18, lineHeight: 1 }}>⋮</button>
              {menuId === s.id && (
                <div className="menu-box" style={{ position: 'absolute', top: 48, right: 0, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, boxShadow: '0 20px 44px rgba(15,23,42,0.22)', padding: 8, width: 250, zIndex: 60 }}>
                  <button onClick={() => doBackup(s)} disabled={busy === 'backup-' + s.id} className="menu-item" style={{ width: '100%', textAlign: 'left', background: '#f0fdf4', color: '#166534', border: 'none', padding: 12, borderRadius: 10, fontWeight: 'bold', fontSize: 13.5 }}>
                    {busy === 'backup-' + s.id ? '⏳ Backup ban raha hai...' : '⬇️ Backup Lo'}<br />
                    <small style={{ fontWeight: 'normal', color: '#64748b' }}>Poori dukaan ek file me, restore ke liye</small>
                  </button>
                  <button onClick={() => { setMenuId(''); setTrashAsk(s) }} className="menu-item" style={{ width: '100%', textAlign: 'left', background: '#fef2f2', color: '#dc2626', border: 'none', padding: 12, borderRadius: 10, fontWeight: 'bold', fontSize: 13.5, marginTop: 6 }}>
                    🗑️ Trash Me Bhejo<br />
                    <small style={{ fontWeight: 'normal', color: '#64748b' }}>Data nahi udega, wapas la sakte ho</small>
                  </button>
                </div>
              )}
            </div>
          </div>
          <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 12 }}>
            <div className="bar-anim" style={{ width: `${Math.max(0, (s.totalSales / maxSales) * 100)}%`, background: s.color, height: '100%' }}></div>
          </div>
          <div className="shop-grid">
            <div className="stat" style={{ background: '#f8fafc', padding: 10, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Sale</small><br /><b>{rs(s.totalSales)}</b><br /><small style={{ color: '#64748b' }}>Cash {rs(s.cashSales)} + UPI {rs(s.upiSales)} + Credit {rs(s.creditSales)}{s.ulta !== 0 ? ` - Cancel/Return ${rs(s.ulta)}` : ''}</small></div>
            <div className="stat" style={{ background: '#fef2f2', padding: 10, borderRadius: 12 }}><small style={{ color: '#dc2626' }}>Pending</small><br /><b style={{ color: '#dc2626' }}>{rs(s.pending)}</b><br /><small style={{ color: '#64748b' }}>{s.pendingCount} Customers • Supplier Dena {rs(Math.max(s.supplierDue, 0))}</small></div>
            <div className="stat" style={{ background: '#f0fdf4', padding: 10, borderRadius: 12 }}><small style={{ color: '#16a34a' }}>Profit</small><br /><b style={{ color: s.profit === null ? '#64748b' : s.profit >= 0 ? '#16a34a' : '#dc2626' }}>{s.profit === null ? 'Mahine par' : rs(s.profit)}</b><br /><small style={{ color: '#64748b' }}>Expense {rs(s.totalExpense)}</small></div>
            <div className="stat" style={{ background: '#f0f9ff', padding: 10, borderRadius: 12 }}><small style={{ color: '#0284c7' }}>Cash In Hand</small><br /><b>{rs(s.cashInHand)}</b><br /><small style={{ color: '#64748b' }}>Old Collection {rs(s.oldCollection)}</small></div>
          </div>
        </div>
      ))}
      {perShop.length === 0 && <p className="pop" style={{ textAlign: 'center', color: '#94a3b8', background: '#fff', padding: 24, borderRadius: 14 }}>🏪 Koi Dukaan nahi hai. My Shops se Dukaan banao, ya upar se backup restore karo.</p>} 
              {trashed.length > 0 && (
        <div className="slide-up" style={{ marginTop: 24 }}>
          <h3 style={{ margin: '0 0 4px' }}>🗑️ Trash ({trashed.length})</h3>
          <p style={{ margin: '0 0 10px', color: '#64748b', fontSize: 12.5 }}>Ye dukaan kahin nahi dikhti, staff bhi nahi ghus sakta. Data andar pada hai. 60 din baad hamesha ke liye delete ho jayegi.</p>
          {trashed.map((s: any) => (
            <div key={s.id} className="trash-card" style={{ background: 'linear-gradient(135deg,#fff,#fef2f2)', border: '1px dashed #fca5a5', padding: 14, borderRadius: 14, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 16, color: '#991b1b' }}>🗑️ {s.shop_name}</b><br />
                <small style={{ color: '#64748b' }}>{s.shop_type} • {s.address || s.phone || ''}{s.deleted_at ? ` • Trash me gaya ${new Date(s.deleted_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}` : ''}</small>
                <br /><small style={{ color: dinBache(s) <= 7 ? '#dc2626' : '#92400e', fontWeight: 'bold' }}>⏳ {dinBache(s)} din baad hamesha ke liye delete ho jayegi</small>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => doBackup(s)} disabled={busy === 'backup-' + s.id} className="btn" style={{ background: '#f0fdf4', color: '#166534', padding: '10px 14px', borderRadius: 10, border: '1px solid #bbf7d0', fontWeight: 'bold' }}>{busy === 'backup-' + s.id ? '⏳' : '⬇️ Backup'}</button>
                <button onClick={() => doUntrash(s)} disabled={busy === 'untrash-' + s.id} className="btn" style={{ background: '#16a34a', color: '#fff', padding: '10px 14px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>{busy === 'untrash-' + s.id ? '⏳' : '↩️ Wapas Lao'}</button>
                {ownerDelete ? (
                  <button onClick={() => doDeleteForever(s)} disabled={busy === 'delete-' + s.id} className="btn" style={{ background: '#dc2626', color: '#fff', padding: '10px 14px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>{busy === 'delete-' + s.id ? '⏳ Delete ho raha hai' : '☠️ Hamesha Ke Liye Delete'}</button>
                ) : (
                  <button onClick={() => jaldiDelete(s)} className="btn" style={{ background: '#fff', color: '#dc2626', padding: '10px 14px', borderRadius: 10, border: '1px solid #fca5a5', fontWeight: 'bold' }}>☠️ Jaldi Delete Karwana Hai</button>
                )}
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
          {guide.map(([head, steps]) => (
            <div key={head}>
              <div className="guide-head">{head}</div>
              {steps.map((t) => { guideNo++; return (
                <div key={guideNo} className="guide-step">
                  <div className="guide-num">{guideNo}</div>
                  <div style={{ fontSize: 13.5, lineHeight: 1.65 }}>{t}</div>
                </div>
              ) })}
            </div>
          ))}
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Teen baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Restore me staff ke login wapas nahi aate, woh dobara jodne padenge. Data saara aa jayega.<br />
              2. Backup file jiske haath lagi, woh tumhara poora hisaab dekh sakta hai. Sambhal kar rakho, kisi ko mat bhejo.<br />
              3. Kharid daam nahi bhara hai toh munafa galat hoga.
            </div>
          </div>
        </div>
      )}

      {trashAsk && (
        <div onClick={() => busy ? null : setTrashAsk(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.62)', zIndex: 990, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 14 }}>
          <div onClick={e => e.stopPropagation()} className="pop" style={{ background: '#fff', borderRadius: 20, padding: 20, width: '100%', maxWidth: 460, marginBottom: 70, boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
            <div style={{ textAlign: 'center', fontSize: 46 }}><span className="floaty">🗑️</span></div>
            <h3 style={{ margin: '6px 0 4px', textAlign: 'center', fontSize: 19 }}>{trashAsk.shop_name} ko Trash me bheje?</h3>
            <p style={{ margin: '0 0 16px', textAlign: 'center', color: '#64748b', fontSize: 13, lineHeight: 1.65 }}>
              Dukaan kahin nahi dikhegi aur staff bhi nahi ghus payega.<br />Data nahi udega, Trash se wapas la sakte ho.<br /><b>60 din baad hamesha ke liye delete ho jayegi.</b>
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
