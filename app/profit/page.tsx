'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature, getEffectiveOwnerId } from '../../lib/shop'
import { istMonth, aajIST, mahinaIST, tareekhSave, dikhaoTareekh } from '../../lib/ist'

const CATEGORIES = [
  'Rent - Dukaan Kiraya',
  'Salary - Staff Tankhwah',
  'Electricity - Bijli Bill',
  'Water - Paani',
  'Internet - WiFi / Recharge',
  'Transport - Delivery / Petrol',
  'Packing - Panni / Dabba',
  'Tea-Food - Chai Nashta',
  'Repair - Marammat',
  'Cleaning - Safai',
  'Machine - Machine / Tarazu',
  'Bank - Bank Charge',
  'Tax - GST / Tax',
  'Loan Interest - Byaaj',
  'Marketing - Vigyapan',
  'Loss - Nuksaan / Kharab Maal',
  'Owner Drawing - Ghar ke liye nikala',
  'Other - Dusra Kharcha',
]
const isPurchase = (c: string) => (c || '').toLowerCase().includes('purchase')
const isDrawing = (c: string) => (c || '').toLowerCase().includes('drawing')
const saafTitle = (t: string) => (t || '').replace(/\s*\[P:[^\]]*\]\s*$/, '').replace(/\s*\(UPI\)\s*$/i, '').trim()
const supplierSeAayi = (t: string) => /\[P:[^\]]+\]/.test(t || '')
const upiSeDiya = (t: string) => /\(upi\)\s*$/i.test((t || '').trim()) || /\bupi\b/i.test(t || '')
const upiSeDiyaSupplier = (n: string) => /\[pay:upi\]/i.test(n || '') || /\(upi\)/i.test(n || '')

function prevMonthOf(m: string) {
  const [y, mo] = m.split('-').map(Number)
  const d = new Date(Date.UTC(y, mo - 2, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export default function Profit() {
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [month, setMonth] = useState(() => mahinaIST())
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [payMode, setPayMode] = useState<'cash' | 'upi'>('cash')
  const [kharchaDate, setKharchaDate] = useState(aajIST())
  const [showAdd, setShowAdd] = useState(false)
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [autoStock, setAutoStock] = useState<number | null>(null)
  const [binaBuyPrice, setBinaBuyPrice] = useState(0)
  const [valuations, setValuations] = useState<any[]>([])
  const [supplierPaid, setSupplierPaid] = useState<any[]>([])
  const [purchaseRows, setPurchaseRows] = useState<any[]>([])
  const [soldCost, setSoldCost] = useState<any>({})
  const [showGuide, setShowGuide] = useState(false)
  const [busy, setBusy] = useState(false)
  const lastAutoSaved = useRef('')

  async function load() {
    const chk: any = await checkFeature('profit')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Profit Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: e } = await supabase.from('expenses').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setLedger(l || []); setExpenses(e || [])

    const { data: v } = await supabase.from('stock_valuations').select('*').eq('shop_id', shopId)
    setValuations(v || [])

    try {
      const { data: pur } = await supabase.from('purchases').select('*').eq('shop_id', shopId)
      const { data: spay } = await supabase.from('supplier_payments').select('*').eq('shop_id', shopId)
      setPurchaseRows(pur || [])
      setSupplierPaid(spay || [])
    } catch (e) { }

    try {
      const { data: p } = await supabase.from('products').select('*').eq('shop_id', shopId)
      if (p) {
        let binaDaam = 0
        const total = p.reduce((sum: number, x: any) => {
          const qty = Number(x.stock || 0)
          const cost = Number(x.buy_price || 0)
          if (qty > 0 && cost <= 0) binaDaam++
          return sum + qty * cost
        }, 0)
        setBinaBuyPrice(binaDaam)
        setAutoStock(Math.round(total))

        const buyMap: any = {}
        p.forEach((x: any) => { buyMap[x.id] = Number(x.buy_price || 0) })
        const { data: sal } = await supabase.from('sales').select('id, created_at').eq('shop_id', shopId)
        if (sal && sal.length) {
          const monthOfSale: any = {}
          sal.forEach((s: any) => { monthOfSale[s.id] = istMonth(s.created_at) })
          const { data: items } = await supabase.from('sale_items').select('*').in('sale_id', sal.map((s: any) => s.id))
          const byMonth: any = {}
          ;(items || []).forEach((it: any) => {
            const m = monthOfSale[it.sale_id]
            if (!m) return
            byMonth[m] = (byMonth[m] || 0) + Number(it.qty || 0) * (Number(it.cost_price) || buyMap[it.product_id] || 0)
          })
          setSoldCost(byMonth)
        }
      }
    } catch (err) { }
  }
  useEffect(() => { load() }, [])

  useEffect(() => {
    if (autoStock === null) return
    const shopId = getCurrentShopId()
    if (!shopId) return
    const curMonth = mahinaIST()
    const prevRow = valuations.find((x: any) => x.month === prevMonthOf(curMonth))
    const openingNow = prevRow ? Number(prevRow.closing_stock) || 0 : 0
    const key = `${curMonth}-${openingNow}-${autoStock}`
    if (lastAutoSaved.current === key) return
    const existing = valuations.find((x: any) => x.month === curMonth)
    if (existing && Number(existing.closing_stock) === autoStock && Number(existing.opening_stock) === openingNow) {
      lastAutoSaved.current = key
      return
    }
    lastAutoSaved.current = key
    ;(async () => {
      const ownerId = await getEffectiveOwnerId()
      const row = {
        shop_id: shopId,
        owner_id: ownerId,
        month: curMonth,
        opening_stock: openingNow,
        closing_stock: autoStock,
        updated_at: new Date().toISOString(),
      }
      const { error } = await supabase.from('stock_valuations').upsert(row, { onConflict: 'shop_id,month' })
      if (!error) setValuations(prev => [...prev.filter((x: any) => x.month !== curMonth), row])
    })()
  }, [autoStock, valuations])

  function isUpiBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().startsWith('upi bill') }
  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('cash bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }
  const noteOf = (r: any) => String(r.note || '').toLowerCase()
  const isCancel = (r: any) => noteOf(r).startsWith('cancel')
  const isReturn = (r: any) => noteOf(r).startsWith('return')

  const monthRows = ledger.filter((x: any) => x.created_at && istMonth(x.created_at) === month)
  const monthExp = expenses.filter((x: any) => x.created_at && istMonth(x.created_at) === month)

  const cashSales = monthRows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const upiSales = monthRows.filter((x: any) => isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const creditSales = monthRows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const cancelCredit = monthRows.filter((x: any) => noteOf(x).startsWith('cancel jama')).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const returnCredit = monthRows.filter((x: any) => noteOf(x).startsWith('return jama')).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const totalSales = cashSales + upiSales + creditSales - cancelCredit - returnCredit

  const dinIST = (t: any) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  const billNoOf = (r: any) => { const m = String(r.note || '').match(/#?([A-Za-z]\d{4,})/); return m ? m[1].toLowerCase() : '' }
  const udhaarBillDin: any = {}
  ledger.filter((x: any) => isCreditBill(x)).forEach((x: any) => { const b = billNoOf(x); if (b) udhaarBillDin[b] = dinIST(x.created_at) })
  const jamaRows = monthRows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x) && !isCancel(x) && !isReturn(x))
  const aajKiHai = (x: any) => { const b = billNoOf(x); return !!b && udhaarBillDin[b] === dinIST(x.created_at) }
  const oldCollection = jamaRows.filter((x: any) => !aajKiHai(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const aajKiWasooli = jamaRows.reduce((a: number, b: any) => a + Number(b.amount), 0) - oldCollection
  const cashWasooli = jamaRows.filter((x: any) => !noteOf(x).includes('upi')).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const upiWasooli = jamaRows.filter((x: any) => noteOf(x).includes('upi')).reduce((a: number, b: any) => a + Number(b.amount), 0)
    - monthRows.filter((x: any) => noteOf(x).startsWith('cancel upi')).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const ultaCash = monthRows.filter((x: any) => (isReturn(x) || isCancel(x)) && Number(x.amount) < 0).reduce((a: number, b: any) => a + Math.abs(Number(b.amount)), 0)
  const cashInHand = cashSales - ultaCash + cashWasooli

  const purchase = monthExp.filter((e: any) => isPurchase(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const drawing = monthExp.filter((e: any) => isDrawing(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const operatingExp = monthExp.filter((e: any) => !isPurchase(e.category) && !isDrawing(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const upiKharcha = monthExp.filter((e: any) => !isPurchase(e.category) && upiSeDiya(e.title)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const monthPurchaseRows = purchaseRows.filter((x: any) => x.created_at && istMonth(x.created_at) === month)
  const supplierPurchaseAmt = monthPurchaseRows.reduce((a: number, b: any) => a + Number(b.amount || b.total_amount || 0), 0)
  const paidAtPurchase = monthPurchaseRows.reduce((a: number, b: any) => a + Number(b.paid || b.paid_amount || 0), 0)
  const paidLater = supplierPaid
    .filter((x: any) => x.created_at && istMonth(x.created_at) === month)
    .reduce((a: number, b: any) => a + Number(b.amount), 0)
  const manualPurchase = Math.max(purchase - supplierPurchaseAmt, 0)
  const purchasePaidOut = manualPurchase + paidAtPurchase + paidLater
  const kulPurchase = purchaseRows.reduce((a: number, b: any) => a + Number(b.amount || b.total_amount || 0), 0)
  const kulPaidAtPurchase = purchaseRows.reduce((a: number, b: any) => a + Number(b.paid || b.paid_amount || 0), 0)
  const kulPaidLater = supplierPaid.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const supplierDue = Math.max(kulPurchase - kulPaidAtPurchase - kulPaidLater, 0)
  const upiSupplier = monthPurchaseRows.filter((x: any) => upiSeDiyaSupplier(x.note)).reduce((a: number, b: any) => a + Number(b.paid || b.paid_amount || 0), 0)
    + supplierPaid.filter((x: any) => x.created_at && istMonth(x.created_at) === month && upiSeDiyaSupplier(x.note)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const asalPaidOut = purchasePaidOut + operatingExp + drawing - upiKharcha - upiSupplier

  const currentMonth = mahinaIST()
  const isCurrentMonth = month === currentMonth
  const prevVal = valuations.find((x: any) => x.month === prevMonthOf(month))
  const thisVal = valuations.find((x: any) => x.month === month)
  const opening = prevVal ? Number(prevVal.closing_stock) || 0 : (Number(thisVal?.opening_stock) || 0)
  const closing = isCurrentMonth && autoStock !== null ? autoStock : (Number(thisVal?.closing_stock) || 0)
  const stockAuto = isCurrentMonth && autoStock !== null

  const pehlaMahina = !prevVal && opening === 0
  const cogs = pehlaMahina ? Math.round(soldCost[month] || 0) : opening + purchase - closing
  const openingDikhana = pehlaMahina ? Math.max(closing + cogs - purchase, 0) : opening
  const grossProfit = totalSales - cogs
  const profit = grossProfit - operatingExp
  const margin = totalSales > 0 ? Math.round((profit / totalSales) * 100) : 0
  const grossMargin = totalSales > 0 ? Math.round((grossProfit / totalSales) * 100) : 0
  const netCash = cashInHand - asalPaidOut

  const byCat: any = {}
  monthExp.forEach((e: any) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount) })
  const catList = Object.entries(byCat).sort((a: any, b: any) => b[1] - a[1])

  function calcForMonth(m: string) {
    const rows = ledger.filter((x: any) => x.created_at && istMonth(x.created_at) === m)
    const sales = rows.filter((x: any) => isCashBill(x) || isUpiBill(x) || isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      - rows.filter((x: any) => noteOf(x).startsWith('cancel jama') || noteOf(x).startsWith('return jama')).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const exps = expenses.filter((x: any) => x.created_at && istMonth(x.created_at) === m)
    const pur = exps.filter((e: any) => isPurchase(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const ope = exps.filter((e: any) => !isPurchase(e.category) && !isDrawing(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const found = valuations.find((x: any) => x.month === m)
    const prevFound = valuations.find((x: any) => x.month === prevMonthOf(m))
    const op = prevFound ? Number(prevFound.closing_stock) || 0 : (Number(found?.opening_stock) || 0)
    const cl = m === currentMonth && autoStock !== null ? autoStock : (Number(found?.closing_stock) || 0)
    const pehla = !prevFound && op === 0
    const laagat = pehla ? Math.round(soldCost[m] || 0) : op + pur - cl
    return { sales, pur, ope, profit: sales - laagat - ope }
  }

  function last6() {
    const arr = []
    const [y, mo] = currentMonth.split('-').map(Number)
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(y, mo - 1 - i, 1))
      const m = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      const c = calcForMonth(m)
      arr.push({ month: m, label: d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }), ...c })
    }
    return arr
  }
  const last6Data = last6()
  const maxVal = Math.max(...last6Data.map((x: any) => Math.max(x.sales, x.pur + x.ope, 1)), 1)

  async function addExpense() {
    if (busy) return
    if (!title.trim() || !amount) return alert('Kharcha kis ka hai aur kitna hai, dono daalo')
    if (Number(amount) <= 0) return alert('Amount 0 se zyada likho')
    if (supplierSeAayi(title)) return alert('⚠️ Naam me [P:...] wala nishan mat likho.\n\nYe nishan Supplier wali Purchase ka hai, aisi line delete nahi hoti. Naam saada likh do.')
    if (kharchaDate > aajIST()) return alert('⚠️ Tareekh aane wale din ki hai.')
    setBusy(true)
    try {
      const shopId = getCurrentShopId()
      const ownerId = await getEffectiveOwnerId()
      const naam = saafTitle(title.trim()) + (payMode === 'upi' ? ' (UPI)' : '')
      const { error } = await supabase.from('expenses').insert([{ title: naam, category, amount: Number(amount), shop_id: shopId, owner_id: ownerId, created_at: tareekhSave(kharchaDate) }])
      if (error) return alert(error.message)
      setTitle(''); setAmount(''); setPayMode('cash'); setKharchaDate(aajIST()); setShowAdd(false); load()
      alert(isDrawing(category) ? '✅ Save ho gaya - Ye Profit me nahi katega' : `✅ Kharcha save ho gaya - Kharcha page par bhi dikhega${payMode === 'upi' ? '\n📱 UPI se diya hai, galle me kam nahi dikhega' : ''}`)
    } finally { setBusy(false) }
  }

  async function delExpense(e: any) {
    if (busy) return
    if (isPurchase(e.category) || supplierSeAayi(e.title)) {
      return alert(`⚠️ "${saafTitle(e.title)}" Supplier page se aayi hai, yaha se delete nahi hogi.\n\nYaha se hataya toh Profit se hat jayegi par Supplier ka dena pada rahega aur stock bhi nahi ghatega. Supplier page par jaake wahi Purchase delete karo, teeno jagah se hat jayegi.`)
    }
    if (!confirm(`"${saafTitle(e.title)}" delete kar de?\nKharcha page se bhi hat jayega.`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('expenses').delete().eq('id', e.id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      load()
    } finally { setBusy(false) }
  }

  const monthLabel = new Date(month + '-01T12:00:00+05:30').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  function downloadCSV() {
    const header = ['Date', 'Type', 'Title / Customer', 'Amount']
    const bizLines = monthRows.map((r: any) => {
      const type = isCashBill(r) ? 'Cash Sale' : isUpiBill(r) ? 'UPI Sale' : isCreditBill(r) ? 'Credit Sale' : isCancel(r) ? 'Cancel' : isReturn(r) ? 'Return' : noteOf(r).startsWith('upi jama') ? 'UPI Jama' : r.type === 'jama' ? 'Jama' : 'Other Udhaar'
      return [dikhaoTareekh(r.created_at), type, `"${(r.note || '').replace(/"/g, '')}"`, r.amount].join(',')
    })
    const expLines = monthExp.map((e: any) => [dikhaoTareekh(e.created_at), isPurchase(e.category) ? 'Purchase' : `Expense - ${e.category}`, `"${(saafTitle(e.title) + (upiSeDiya(e.title) ? ' (UPI)' : '')).replace(/"/g, '')}"`, -Number(e.amount)].join(','))
    const summary = ['', '', '', '', `Month,${monthLabel}`, `Cash Sales,${cashSales}`, `UPI Sales,${upiSales}`, `Credit Sales,${creditSales}`, `Cancel/Return Udhaar,${-(cancelCredit + returnCredit)}`, `Return/Cancel Cash Wapas,${ultaCash}`, `Total Sales,${totalSales}`, `Opening Stock (Automatic),${openingDikhana}`, `Purchase,${purchase}`, `Closing Stock (Automatic),${closing}`, `Cost of Goods Sold,${cogs}`, `Gross Profit,${grossProfit}`, `Operating Expense,${operatingExp}`, `UPI Se Diya Kharcha,${upiKharcha}`, `Supplier Ko UPI Se Diya,${upiSupplier}`, `Net Profit,${profit}`, `Margin %,${margin}`, `Old Collection,${oldCollection}`, `Aaj Ki Wasooli,${aajKiWasooli}`, `UPI Wasooli,${upiWasooli}`, `Owner Drawing,${drawing}`, `Supplier Paid This Month,${purchasePaidOut}`, `Supplier Due Total,${supplierDue}`, `Galla Cash,${netCash}`]
    const csv = [header.join(','), ...bizLines, ...expLines, '', ...summary].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${shopName.replace(/\s+/g, '-')}-Profit-${month}.csv`
    a.click(); URL.revokeObjectURL(url)
    alert('✅ Profit CSV Downloaded!')
  }

  async function shareProfit() {
    const msg = `💰 *${shopName.toUpperCase()} - MONTHLY PROFIT*\n📅 Month: ${monthLabel}\n----------------------\nTotal Sales: ₹${totalSales}\n(Cash ₹${cashSales} + UPI ₹${upiSales} + Credit ₹${creditSales}${cancelCredit + returnCredit > 0 ? ` - Cancel/Return ₹${cancelCredit + returnCredit}` : ''})\nBeche Maal ki Laagat: ₹${cogs}\nGross Profit: ₹${grossProfit} (${grossMargin}%)\nKharcha: ₹${operatingExp}\n----------------------\n*Net Profit: ₹${profit}* (${margin}%)\n----------------------\nPada Maal: ₹${closing}\nPurana Udhaar Wasool: ₹${oldCollection}\nAaj ke Udhaar ki Wasooli: ₹${aajKiWasooli}\nUPI se Wasool (Bank me): ₹${upiWasooli}\nSupplier ko Kul Dena Bacha: ₹${supplierDue}\nGalla me Bacha (Cash): ₹${netCash}\n\n${profit >= 0 ? '✅ In Profit!' : '⚠️ In Loss!'}\n\nThank You 🙏`
    if (navigator.share) { try { await navigator.share({ title: 'Monthly Profit Report', text: msg }); return } catch (e) { } }
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  if (checking) {
    return <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}><div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div></div>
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

  const row = (label: string, val: number, color = '#0f172a', bold = false) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderBottom: '1px dashed #e2e8f0', fontSize: 14, fontWeight: bold ? 'bold' : 'normal', color }}>
      <span style={{ minWidth: 0 }}>{label}</span><span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>₹{val.toLocaleString('en-IN')}</span>
    </div>
  )

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:14px; }
        .action-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:14px; }
        .guide-step { display:flex; gap:10px; padding:8px 0; border-bottom:1px solid #f1f5f9; }
        .guide-num { background:#16a34a; color:#fff; width:26px; height:26px; min-width:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:bold; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .top-stats { grid-template-columns: repeat(4,1fr); } .action-grid { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1fr; align-items:start; } }
        @media print { body * { visibility: hidden; } .print-area, .print-area * { visibility: visible; } .print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; } .no-print { display: none !important; } }
      `}</style>

      <div className="no-print">
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>💰 Monthly Profit - {shopName}</h1>
            <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Sab automatic hai, kuch bharna nahi hai</p>
          </div>
          <input type="month" value={month} max={mahinaIST()} onChange={e => setMonth(e.target.value)} className="input" style={{ width: 'auto' }} />
        </div>

        <div className="anim" style={{ background: profit >= 0 ? 'linear-gradient(135deg,#16a34a,#15803d)' : 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 20, borderRadius: 16, marginTop: 14, textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.15)' }}>
          <small style={{ opacity: 0.9, letterSpacing: 1 }}>{monthLabel} - ASLI NET PROFIT</small>
          <h1 style={{ margin: '6px 0 2px', fontSize: 42 }}>₹{profit.toLocaleString('en-IN')}</h1>
          <p style={{ margin: 0, opacity: 0.92, fontSize: 13 }}>{profit >= 0 ? '✅ In Profit' : '⚠️ In Loss'} • Margin {margin}% • Gross Profit ₹{grossProfit.toLocaleString('en-IN')} ({grossMargin}%)</p>
          <p style={{ margin: '6px 0 0', fontSize: 12, opacity: 0.88 }}>Sale ₹{totalSales.toLocaleString('en-IN')} - Laagat ₹{cogs.toLocaleString('en-IN')} - Kharcha ₹{operatingExp.toLocaleString('en-IN')}</p>
          <p style={{ margin: '10px 0 0', fontSize: 12.5, background: 'rgba(0,0,0,0.25)', padding: '8px 10px', borderRadius: 9 }}>
            {stockAuto ? `⚡ Pada maal ₹${closing.toLocaleString('en-IN')} app ne khud nikala hai, kuch bharna nahi hai` : '📅 Ye purana mahina hai, iska bacha maal save wale hisaab se liya gaya hai'}
          </p>
        </div>

        <div className="anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 16, borderRadius: 14, marginTop: 12 }}>
          <b style={{ fontSize: 15 }}>⚡ Stock ki Keemat - Apne Aap</b>
          <p style={{ margin: '5px 0 10px', fontSize: 12.5, color: '#166534', lineHeight: 1.6 }}>
            Kuch bharna nahi hai. App stock aur kharid daam se khud nikaal raha hai, aur khud save bhi kar raha hai taaki mahina badalne par purana hisaab bach jaye.
            {binaBuyPrice > 0 && <> ⚠️ <b>{binaBuyPrice} saaman ka kharid daam bhara nahi hai</b>, wo keemat me gina nahi gaya. Stock page se bhar do, munafa aur sahi ho jayega.</>}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, textAlign: 'center' }}>
            <div style={{ background: '#fff', padding: 12, borderRadius: 10 }}>
              <small style={{ color: '#64748b' }}>Shuruaat ka Stock</small>
              <div style={{ fontSize: 20, fontWeight: 'bold' }}>₹{openingDikhana.toLocaleString('en-IN')}</div>
              <small style={{ color: '#94a3b8' }}>{prevVal ? 'Pichhle mahine se apne aap' : 'Pehla mahina, app ne khud nikala'}</small>
            </div>
            <div style={{ background: '#fff', padding: 12, borderRadius: 10 }}>
              <small style={{ color: '#64748b' }}>{isCurrentMonth ? 'Abhi Pada Maal' : 'Mahine ke Aakhir ka Maal'}</small>
              <div style={{ fontSize: 20, fontWeight: 'bold', color: '#16a34a' }}>₹{closing.toLocaleString('en-IN')}</div>
              <small style={{ color: '#94a3b8' }}>{stockAuto ? 'Stock se apne aap nikala' : 'Save wale hisaab se'}</small>
            </div>
          </div>
          <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#166534', lineHeight: 1.7 }}>
            Laagat = {openingDikhana.toLocaleString('en-IN')} + {purchase.toLocaleString('en-IN')} - {closing.toLocaleString('en-IN')} = <b>₹{cogs.toLocaleString('en-IN')}</b>
            <br />Munafa = Bikri {totalSales.toLocaleString('en-IN')} - Laagat {cogs.toLocaleString('en-IN')} - Kharcha {operatingExp.toLocaleString('en-IN')} = <b>₹{profit.toLocaleString('en-IN')}</b>
          </p>
        </div>

        <div className="top-stats">
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>🧾 Total Sales</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalSales.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Cash ₹{cashSales.toLocaleString('en-IN')} + UPI ₹{upiSales.toLocaleString('en-IN')} + Udhaar ₹{creditSales.toLocaleString('en-IN')}{cancelCredit + returnCredit > 0 ? ` - Cancel/Return ₹${(cancelCredit + returnCredit).toLocaleString('en-IN')}` : ''}</small></div>
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>📦 Maal Kharida</small><h2 style={{ margin: '4px 0 0', color: '#7c3aed' }}>₹{purchase.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Is mahine diya ₹{purchasePaidOut.toLocaleString('en-IN')}{upiSupplier > 0 ? ` • UPI se ₹${upiSupplier.toLocaleString('en-IN')}` : ''}{supplierDue > 0 ? ` • Kul dena bacha ₹${supplierDue.toLocaleString('en-IN')}` : ''}</small></div>
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>💸 Asli Kharcha</small><h2 style={{ margin: '4px 0 0', color: '#ea580c' }}>₹{operatingExp.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Kiraya, bijli, tankhwah...{upiKharcha > 0 ? ` • UPI se diya ₹${upiKharcha.toLocaleString('en-IN')}` : ''}</small></div>
          <div className="anim" style={{ background: netCash >= 0 ? '#f0fdf4' : '#fef2f2', border: `1px solid ${netCash >= 0 ? '#bbf7d0' : '#fecaca'}`, padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>🏦 Galla me Bacha (Cash)</small><h2 style={{ margin: '4px 0 0', color: netCash >= 0 ? '#16a34a' : '#dc2626' }}>₹{netCash.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Cash aaya ₹{cashInHand.toLocaleString('en-IN')} - Gaya ₹{asalPaidOut.toLocaleString('en-IN')} • UPI isme nahi</small></div>
        </div>

        <div className="action-grid">
          <button onClick={downloadCSV} style={{ background: '#16a34a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>📥 Download CSV<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Open in Excel</small></button>
          <button onClick={() => window.print()} style={{ background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>🖨️ Print / PDF<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Save as PDF</small></button>
          <button onClick={shareProfit} style={{ background: '#25D366', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share Summary<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>WhatsApp / Any App</small></button>
          <button onClick={() => setShowAdd(!showAdd)} style={{ background: '#dc2626', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{showAdd ? '❌ Close' : '➕ Add Kharcha'}<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Kharcha page par bhi dikhega</small></button>
        </div>

        {showAdd && (
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 10, display: 'grid', gap: 10 }}>
            <select value={category} onChange={e => setCategory(e.target.value)} className="input">
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            {isDrawing(category) && <p style={{ margin: 0, fontSize: 12.5, color: '#92400e', background: '#fffbeb', padding: '9px 11px', borderRadius: 9 }}>🏠 Ghar ke liye nikala paisa kharcha nahi hai, isliye profit me nahi katega. Sirf galla me kam dikhega.</p>}
            <input className="input" placeholder="Kharcha kis ka hai? Ex: Dukaan Kiraya" value={title} onChange={e => setTitle(e.target.value)} />
            <input className="input" type="number" placeholder="Amount ₹" value={amount} onChange={e => setAmount(e.target.value)} />
            <div>
              <small style={{ color: '#64748b', fontWeight: 'bold' }}>💰 Paisa kaise diya</small>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button onClick={() => setPayMode('cash')} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', background: payMode === 'cash' ? '#16a34a' : '#f1f5f9', color: payMode === 'cash' ? '#fff' : '#0f172a' }}>💵 Cash - Galle se</button>
                <button onClick={() => setPayMode('upi')} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', background: payMode === 'upi' ? '#0284c7' : '#f1f5f9', color: payMode === 'upi' ? '#fff' : '#0f172a' }}>📱 UPI - Bank se</button>
              </div>
              <small style={{ color: '#94a3b8' }}>UPI chuna toh galla kam nahi dikhega.</small>
            </div>
            <div>
              <small style={{ color: '#64748b', fontWeight: 'bold' }}>📅 Kharcha kis din ka hai</small>
              <input className="input" type="date" value={kharchaDate} max={aajIST()} onChange={e => setKharchaDate(e.target.value)} style={{ marginTop: 4 }} />
              <small style={{ color: '#94a3b8' }}>Purana kharcha aaj daal rahe ho toh usi din ki tareekh chuno, warna is mahine ka munafa bigdega.</small>
            </div>
            <button onClick={addExpense} disabled={busy} style={{ background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Save ho raha hai...' : '✅ Save Karo'}</button>
            <p style={{ margin: 0, fontSize: 11.5, color: '#94a3b8' }}>📦 Maal kharidna yaha nahi hoga. Wo <a href="/suppliers" style={{ fontWeight: 'bold' }}>Supplier page</a> se daalo, taaki ek hi kharid do jagah na pad jaye.</p>
          </div>
        )}
      </div>

      <div className="print-area" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 14 }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ margin: 0 }}>{shopName.toUpperCase()}</h2>
          <p style={{ margin: '4px 0', fontSize: 13, color: '#64748b' }}>Monthly Profit Report - {monthLabel}</p>
        </div>
        <hr />
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          {row('💵 Cash Sales', cashSales)}
          {row('📱 UPI Sales', upiSales)}
          {row('🔴 Credit Sales (Udhaar)', creditSales)}
          {cancelCredit + returnCredit > 0 && row('↩️ Cancel / Return Udhaar', -(cancelCredit + returnCredit), '#ea580c')}
          {row('🧾 Total Sales', totalSales, '#16a34a', true)}
          {row('📦 Shuruaat ka Stock (Automatic)', openingDikhana)}
          {row('➕ Maal Kharida (Purchase)', purchase)}
          {row('➖ Bacha Maal (Automatic)', -closing)}
          {row('🏷️ Beche Maal ki Laagat', cogs, '#7c3aed', true)}
          {row(`📈 Gross Profit (${grossMargin}%)`, grossProfit, grossProfit >= 0 ? '#16a34a' : '#dc2626', true)}
          {row('💸 Asli Kharcha', -operatingExp, '#ea580c')}
          {row(`💰 NET PROFIT (${margin}%)`, profit, profit >= 0 ? '#16a34a' : '#dc2626', true)}
          <div style={{ height: 10 }} />
          {row('🟢 Purana Udhaar Wasool (Profit me nahi)', oldCollection, '#64748b')}
          {aajKiWasooli > 0 && row('🟢 Aaj ke Udhaar ki Wasooli (Profit me nahi)', aajKiWasooli, '#64748b')}
          {upiWasooli > 0 && row('📱 UPI se Wasool (Bank me gaya)', upiWasooli, '#7c3aed')}
          {upiKharcha > 0 && row('📱 UPI se Diya Kharcha (Bank se gaya)', upiKharcha, '#0284c7')}
          {upiSupplier > 0 && row('📱 Supplier ko UPI se Diya (Bank se gaya)', upiSupplier, '#0284c7')}
          {ultaCash > 0 && row('↩️ Return / Cancel me Cash Wapas Gaya', ultaCash, '#ea580c')}
          {row('🏠 Ghar ke liye nikala (Profit me nahi)', drawing, '#64748b')}
          {row('🚚 Supplier ko Kul Dena Bacha', supplierDue, supplierDue > 0 ? '#dc2626' : '#64748b')}
          {row('🏦 Galla me Bacha (Cash)', netCash, netCash >= 0 ? '#16a34a' : '#dc2626', true)}
        </div>

        <div className="layout">
          <div>
            <h3 style={{ margin: '0 0 10px' }}>🧾 Is Mahine ka Kharcha</h3>
            {catList.length > 0 && catList.map(([cat, amt]: any) => (
              <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, padding: '6px 0', borderBottom: '1px dashed #eee' }}>
                <span style={{ minWidth: 0 }}>{cat}</span><b style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>₹{Number(amt).toLocaleString('en-IN')}</b>
              </div>
            ))}
            {monthExp.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Is mahine kuch nahi dala. Supplier se purchase aur Kharcha page se kharcha dalo tabhi sahi profit aayega.</p>}
            {monthExp.map((e: any) => (
              <div key={e.id} className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 8px', borderBottom: '1px solid #f1f5f9', background: isPurchase(e.category) ? '#f5f3ff' : 'transparent', borderRadius: isPurchase(e.category) ? 8 : 0 }}>
                <div style={{ minWidth: 0, flex: 1 }}><b>{isPurchase(e.category) ? '📦 ' : ''}{saafTitle(e.title)}{upiSeDiya(e.title) ? ' 📱' : ''}</b><br /><small style={{ color: isPurchase(e.category) ? '#7c3aed' : '#64748b' }}>{e.category} • {dikhaoTareekh(e.created_at)}{isPurchase(e.category) ? ' • Sudhar Supplier page se hoga' : ''}{upiSeDiya(e.title) ? ' • UPI se diya' : ''}</small></div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}><b style={{ color: isPurchase(e.category) ? '#7c3aed' : '#dc2626', whiteSpace: 'nowrap' }}>-₹{Number(e.amount).toLocaleString('en-IN')}</b><button onClick={() => delExpense(e)} style={{ background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, padding: 2 }}>🗑️</button></div>
              </div>
            ))}
          </div>
          <div>
            <h3 style={{ margin: '0 0 12px' }}>📊 Pichhle 6 Mahine</h3>
            {last6Data.map((m: any) => (
              <div key={m.month} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}><b>{m.label} {m.month.slice(0, 4)}</b><span style={{ color: m.profit >= 0 ? '#16a34a' : '#dc2626', fontWeight: 'bold', whiteSpace: 'nowrap' }}>Profit ₹{m.profit.toLocaleString('en-IN')}</span></div>
                <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4 }}><div style={{ width: `${(m.sales / maxVal) * 100}%`, height: '100%', background: '#16a34a' }}></div></div>
                <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 2 }}><div style={{ width: `${((m.pur + m.ope) / maxVal) * 100}%`, height: '100%', background: '#f59e0b' }}></div></div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>🟢 Sale ₹{m.sales.toLocaleString('en-IN')} • 🟠 Purchase+Kharcha ₹{(m.pur + m.ope).toLocaleString('en-IN')}</div>
              </div>
            ))}
            <p style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.6 }}>Profit = Sale - (Shuruaat Stock + Purchase - Bacha Maal) - Kharcha. Pehle mahine me Shuruaat Stock app khud nikaalta hai. Purana udhaar wasool aur ghar ke liye nikala paisa profit me nahi gina jata. Galle me sirf Cash gina jata hai, UPI bank me jata hai.</p>
          </div>
        </div>
      </div>

      <button onClick={() => setShowGuide(!showGuide)} className="no-print" style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Munafa Kaise Nikalta Hai ▼'}
      </button>

      {showGuide && (
        <div className="anim no-print" style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Profit - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Ye page batata hai dukaan asal me kitna kama rahi hai. Sab automatic hai.</p>
          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Kuch bharna nahi hai.</b> Pada maal app stock aur kharid daam se khud nikaalta hai. Bill kat-te hi stock ghat-ta hai aur munafa apne aap badal jata hai.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Formula:</b> Munafa = Bikri - Laagat - Kharcha. Aur Laagat = Shuruaat ka maal + Kharida maal - Bacha maal. Upar hare dabbe me poora hisaab likha dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Misaal:</b> 15 packet ₹35 me kharide, 4 packet ₹40 me beche. Bikri 160, shuruaat ka maal 525, bacha maal 385. Laagat = 525 + 0 - 385 = 140. Munafa = 160 - 140 = <b>₹20</b>. Pehle mahine me shuruaat ka maal app khud nikaal lega.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Kharid daam zaroor bharo.</b> Jis saaman ka kharid daam Stock page par nahi bhara, wo pade maal me gina nahi jayega aur munafa kam dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Purchase kharcha nahi hai</b> aur yaha se daal bhi nahi sakte, delete bhi nahi hogi. Maal kharidna <b>Supplier page</b> se daalo, waha Cash ya UPI bhi chunna hota hai.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>➕ Add Kharcha aur Kharcha page ek hi hai.</b> Ek hi kharcha dono jagah mat daalna. Purana kharcha hai toh <b>tareekh</b> usi din ki daalo, aur paisa <b>Cash se diya ya UPI se</b> wo bhi chuno.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Bikri teen hisso me dikhegi:</b> Cash, UPI aur Udhaar. Cash+UPI wale bill ka cash hissa Cash me jayega, UPI hissa pehle Udhaar me katta hai aur paisa aane par <b>UPI se Wasool</b> wali line me dikhega. <b>Purana udhaar wasool</b> sirf tab jab udhaar pehle ke din ka ho, bill number se pehchana jata hai.</div></div>
          <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Ghar ke liye nikala paisa</b> munafe me nahi kat-ta, sirf galla kam dikhta hai. UPI se nikala hai toh Cash ya UPI sahi chunna, tab galla kam nahi dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Munafa aur galla alag hai.</b> Galle me sirf <b>Cash</b> gina jata hai, UPI bank me jata hai isliye galle me nahi aayega. Kharcha ya Supplier ko <b>UPI se diya</b> hai toh wo bhi galle se nahi katega, bas dalte time Cash ya UPI sahi chunna. Return ya Cancel me cash wapas gaya hai toh galla utna kam dikhega. <b>Supplier ko kul dena bacha</b> purana milake dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Purane mahine ka hisaab:</b> app pada maal khud save karta rehta hai. Mahina badalte hi pichhle mahine ki keemat waisi hi reh jati hai.</div></div>
          <div className="guide-step"><div className="guide-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Upar mahina badal ke</b> purana hisaab dekh sakte ho. Neeche pichhle 6 mahine ka graph hai. <b>CSV, Print aur Share</b> se report bhej sakte ho.</div></div>
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Teen baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Har saaman ka <b>kharid daam</b> Stock page par bharo, bina iske munafa andaza hai.<br />
              2. Maal kharidna <b>Supplier page</b> se, kharcha <b>Kharcha page ya yaha</b> se, ek hi jagah.<br />
              3. Ek hi kharcha ya kharid <b>do jagah mat daalo</b>, munafa galat ho jayega.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
