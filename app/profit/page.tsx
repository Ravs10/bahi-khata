'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'

const CATEGORIES = [
  'Purchase - Stock (Maal Kharida)',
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

export default function Profit() {
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [openingStock, setOpeningStock] = useState('')
  const [closingStock, setClosingStock] = useState('')
  // ⭐ NAYA - Database me jo save hai wo alag rakho, taaki pata chale badlaav save hua ya nahi
  const [savedOpening, setSavedOpening] = useState('')
  const [savedClosing, setSavedClosing] = useState('')
  const [stockSaving, setStockSaving] = useState(false)
  const [autoStock, setAutoStock] = useState<number | null>(null)
  const [binaBuyPrice, setBinaBuyPrice] = useState(0)
  const [valuations, setValuations] = useState<any[]>([])
  const [stockSaved, setStockSaved] = useState(false)
  const [supplierPaid, setSupplierPaid] = useState<any[]>([])
  const [purchaseRows, setPurchaseRows] = useState<any[]>([])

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
      if (p && p.length) {
        let binaDaam = 0
        const total = p.reduce((sum: number, x: any) => {
          const qty = Number(x.stock || 0)
          const cost = Number(x.buy_price || 0)
          if (qty > 0 && cost <= 0) binaDaam++
          return sum + qty * cost
        }, 0)
        setBinaBuyPrice(binaDaam)
        if (total > 0) setAutoStock(Math.round(total))
        else setAutoStock(null)
      }
    } catch (err) { }
  }
  useEffect(() => { load() }, [])

  // ⭐ Database se is mahine ki stock keemat dabbe me bhar do
  useEffect(() => {
    const found = valuations.find((x: any) => x.month === month)
    const op = found ? String(found.opening_stock ?? '') : ''
    const cl = found ? String(found.closing_stock ?? '') : ''
    setOpeningStock(op); setClosingStock(cl)
    setSavedOpening(op); setSavedClosing(cl)
  }, [month, valuations])

  // ⭐ BADLA - Ab har akshar par save nahi hoga, button dabane par hoga
  // ⭐ Dono khane khaali karke save kiya toh line hi hat jayegi
  async function saveStock() {
    if (stockSaving) return
    const shopId = getCurrentShopId()
    if (!shopId) return
    setStockSaving(true)
    try {
      if (openingStock.trim() === '' && closingStock.trim() === '') {
        const { error } = await supabase.from('stock_valuations').delete().eq('shop_id', shopId).eq('month', month)
        if (error) { alert('Stock saaf nahi hua: ' + error.message); return }
        setValuations(prev => prev.filter((x: any) => x.month !== month))
        setSavedOpening(''); setSavedClosing('')
      } else {
        const { data: { user } } = await supabase.auth.getUser()
        const row = {
          shop_id: shopId,
          owner_id: user?.id,
          month,
          opening_stock: Number(openingStock) || 0,
          closing_stock: Number(closingStock) || 0,
          updated_at: new Date().toISOString(),
        }
        const { error } = await supabase.from('stock_valuations').upsert(row, { onConflict: 'shop_id,month' })
        if (error) { alert('Stock save nahi hua: ' + error.message); return }
        setValuations(prev => [...prev.filter((x: any) => x.month !== month), row])
        setSavedOpening(String(row.opening_stock)); setSavedClosing(String(row.closing_stock))
        setOpeningStock(String(row.opening_stock)); setClosingStock(String(row.closing_stock))
      }
      setStockSaved(true)
      setTimeout(() => setStockSaved(false), 2500)
    } finally {
      setStockSaving(false)
    }
  }

  const stockBadlaHai = openingStock !== savedOpening || closingStock !== savedClosing

  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }

  const monthRows = ledger.filter((x: any) => (x.created_at || '').slice(0, 7) === month)
  const monthExp = expenses.filter((x: any) => (x.created_at || '').slice(0, 7) === month)

  const cashSales = monthRows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const creditSales = monthRows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const totalSales = cashSales + creditSales
  const oldCollection = monthRows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const cashInHand = cashSales + oldCollection

  const purchase = monthExp.filter((e: any) => isPurchase(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const drawing = monthExp.filter((e: any) => isDrawing(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const operatingExp = monthExp.filter((e: any) => !isPurchase(e.category) && !isDrawing(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const monthPurchaseRows = purchaseRows.filter((x: any) => (x.created_at || '').slice(0, 7) === month)
  const supplierPurchaseAmt = monthPurchaseRows.reduce((a: number, b: any) => a + Number(b.amount || b.total_amount || 0), 0)
  const paidAtPurchase = monthPurchaseRows.reduce((a: number, b: any) => a + Number(b.paid || b.paid_amount || 0), 0)
  const paidLater = supplierPaid
    .filter((x: any) => (x.created_at || '').slice(0, 7) === month)
    .reduce((a: number, b: any) => a + Number(b.amount), 0)
  const manualPurchase = Math.max(purchase - supplierPurchaseAmt, 0)
  const purchasePaidOut = manualPurchase + paidAtPurchase + paidLater
  const supplierDue = Math.max(supplierPurchaseAmt - paidAtPurchase - paidLater, 0)
  const asalPaidOut = purchasePaidOut + operatingExp + drawing

  const opening = Number(openingStock) || 0
  const closing = closingStock === '' ? 0 : Number(closingStock) || 0
  const stockFilled = openingStock !== '' || closingStock !== ''

  const cogs = opening + purchase - closing
  const grossProfit = totalSales - cogs
  const profit = grossProfit - operatingExp
  const margin = totalSales > 0 ? Math.round((profit / totalSales) * 100) : 0
  const grossMargin = totalSales > 0 ? Math.round((grossProfit / totalSales) * 100) : 0
  const netCash = cashInHand - asalPaidOut

  const byCat: any = {}
  monthExp.forEach((e: any) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount) })
  const catList = Object.entries(byCat).sort((a: any, b: any) => b[1] - a[1])

  function calcForMonth(m: string) {
    const rows = ledger.filter((x: any) => (x.created_at || '').slice(0, 7) === m)
    const sales = rows.filter((x: any) => isCashBill(x) || isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const exps = expenses.filter((x: any) => (x.created_at || '').slice(0, 7) === m)
    const pur = exps.filter((e: any) => isPurchase(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const ope = exps.filter((e: any) => !isPurchase(e.category) && !isDrawing(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const found = valuations.find((x: any) => x.month === m)
    const op = Number(found?.opening_stock) || 0
    const cl = Number(found?.closing_stock) || 0
    return { sales, pur, ope, profit: sales - (op + pur - cl) - ope }
  }

  function last6() {
    const arr = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i)
      const m = d.toISOString().slice(0, 7)
      const c = calcForMonth(m)
      arr.push({ month: m, label: d.toLocaleDateString('en-IN', { month: 'short' }), ...c })
    }
    return arr
  }
  const last6Data = last6()
  const maxVal = Math.max(...last6Data.map((x: any) => Math.max(x.sales, x.pur + x.ope, 1)), 1)

  async function addExpense() {
    if (!title.trim() || !amount) return alert('Please enter Title and Amount')
    const shopId = getCurrentShopId()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('expenses').insert([{ title, category, amount: Number(amount), shop_id: shopId, owner_id: user?.id }])
    if (error) return alert(error.message)
    setTitle(''); setAmount(''); setShowAdd(false); load()
    alert('✅ Save ho gaya')
  }

  async function delExpense(id: string) {
    if (!confirm('Delete this expense?')) return
    await supabase.from('expenses').delete().eq('id', id).eq('shop_id', getCurrentShopId())
    load()
  }

  const monthLabel = new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  function downloadCSV() {
    const header = ['Date', 'Type', 'Title / Customer', 'Amount']
    const bizLines = monthRows.map((r: any) => {
      const type = isCashBill(r) ? 'Cash Sale' : isCreditBill(r) ? 'Credit Sale' : r.type === 'jama' ? 'Old Collection' : 'Other Udhaar'
      return [new Date(r.created_at).toLocaleDateString('en-IN'), type, `"${(r.note || '').replace(/"/g, '')}"`, r.amount].join(',')
    })
    const expLines = monthExp.map((e: any) => [new Date(e.created_at).toLocaleDateString('en-IN'), isPurchase(e.category) ? 'Purchase' : `Expense - ${e.category}`, `"${e.title.replace(/"/g, '')}"`, -Number(e.amount)].join(','))
    const summary = ['', '', '', '', `Month,${monthLabel}`, `Cash Sales,${cashSales}`, `Credit Sales,${creditSales}`, `Total Sales,${totalSales}`, `Opening Stock,${opening}`, `Purchase,${purchase}`, `Closing Stock,${closing}`, `Cost of Goods Sold,${cogs}`, `Gross Profit,${grossProfit}`, `Operating Expense,${operatingExp}`, `Net Profit,${profit}`, `Margin %,${margin}`, `Old Collection,${oldCollection}`, `Owner Drawing,${drawing}`, `Supplier Paid,${purchasePaidOut}`, `Supplier Due,${supplierDue}`, `Net Cash,${netCash}`]
    const csv = [header.join(','), ...bizLines, ...expLines, '', ...summary].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${shopName.replace(/\s+/g, '-')}-Profit-${month}.csv`
    a.click(); URL.revokeObjectURL(url)
    alert('✅ Profit CSV Downloaded!')
  }

  async function shareProfit() {
    const msg = `💰 *${shopName.toUpperCase()} - MONTHLY PROFIT*\n📅 Month: ${monthLabel}\n----------------------\nTotal Sales: ₹${totalSales}\n(Cash ₹${cashSales} + Credit ₹${creditSales})\nBeche Maal ki Laagat: ₹${cogs}\nGross Profit: ₹${grossProfit} (${grossMargin}%)\nKharcha: ₹${operatingExp}\n----------------------\n*Net Profit: ₹${profit}* (${margin}%)\n----------------------\nPurana Udhaar Wasool: ₹${oldCollection}\nSupplier ko Dena Bacha: ₹${supplierDue}\nGalla me Bacha: ₹${netCash}\n\n${profit >= 0 ? '✅ In Profit!' : '⚠️ In Loss!'}\n\nThank You 🙏`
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
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px dashed #e2e8f0', fontSize: 14, fontWeight: bold ? 'bold' : 'normal', color }}>
      <span>{label}</span><span>₹{val.toLocaleString('en-IN')}</span>
    </div>
  )

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes pulseBtn { 0%,100% { box-shadow:0 0 0 0 rgba(22,163,74,0.45); } 50% { box-shadow:0 0 0 8px rgba(22,163,74,0); } }
        .anim { animation: fadeUp 0.4s ease; }
        .save-pulse { animation: pulseBtn 1.6s ease-in-out infinite; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:14px; }
        .action-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:14px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .top-stats { grid-template-columns: repeat(4,1fr); } .action-grid { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1fr; align-items:start; } }
        @media print { body * { visibility: hidden; } .print-area, .print-area * { visibility: visible; } .print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; } .no-print { display: none !important; } }
      `}</style>

      <div className="no-print">
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>💰 Monthly Profit - {shopName}</h1>
            <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Asli Profit = Sale - Beche Maal ki Laagat - Kharcha</p>
          </div>
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="input" style={{ width: 'auto' }} />
        </div>

        <div className="anim" style={{ background: profit >= 0 ? 'linear-gradient(135deg,#16a34a,#15803d)' : 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 20, borderRadius: 16, marginTop: 14, textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.15)' }}>
          <small style={{ opacity: 0.9, letterSpacing: 1 }}>{monthLabel} - ASLI NET PROFIT</small>
          <h1 style={{ margin: '6px 0 2px', fontSize: 42 }}>₹{profit.toLocaleString('en-IN')}</h1>
          <p style={{ margin: 0, opacity: 0.92, fontSize: 13 }}>{profit >= 0 ? '✅ In Profit' : '⚠️ In Loss'} • Margin {margin}% • Gross Profit ₹{grossProfit.toLocaleString('en-IN')} ({grossMargin}%)</p>
          <p style={{ margin: '6px 0 0', fontSize: 12, opacity: 0.88 }}>Sale ₹{totalSales.toLocaleString('en-IN')} - Laagat ₹{cogs.toLocaleString('en-IN')} - Kharcha ₹{operatingExp.toLocaleString('en-IN')}</p>
          {!stockFilled && <p style={{ margin: '10px 0 0', fontSize: 12.5, background: 'rgba(0,0,0,0.25)', padding: '8px 10px', borderRadius: 9 }}>⚠️ Neeche Stock ki keemat bhar do, tabhi profit ekdam sahi hoga. Bina bhare saara kharida maal becha hua maan liya gaya hai.</p>}
          {stockBadlaHai && <p style={{ margin: '10px 0 0', fontSize: 12.5, background: 'rgba(0,0,0,0.25)', padding: '8px 10px', borderRadius: 9 }}>✏️ Stock keemat badli hai par save nahi hui hai. Neeche 💾 Save dabao, warna refresh par purani wapas aa jayegi.</p>}
        </div>

        <div className="anim" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 16, borderRadius: 14, marginTop: 12 }}>
          <b style={{ fontSize: 15 }}>📦 Stock ki Keemat - Sahi Profit ke liye jaruri</b>
          <p style={{ margin: '5px 0 12px', fontSize: 12.5, color: '#92400e', lineHeight: 1.55 }}>
            Mahine ki <b>shuruaat</b> me dukaan me kitne ka maal tha, aur mahine ke <b>aakhir</b> me kitne ka bacha. Keemat kharid wale daam par ginna, bechne wale par nahi.
            {autoStock !== null && <> Abhi app ke hisaab se dukaan me lagbhag <b>₹{autoStock.toLocaleString('en-IN')}</b> ka maal hai, kharid daam par gina hua.</>}
            {binaBuyPrice > 0 && <> ⚠️ <b>{binaBuyPrice} saaman ka kharid daam (buy_price) bhara hi nahi hai</b>, wo is keemat me gina nahi gaya hai. Asli keemat isse zyada hogi. Stock page se kharid daam bhar do.</>}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <small style={{ color: '#92400e', fontWeight: 'bold' }}>Shuruaat ka Stock ₹</small>
              <input className="input" type="number" placeholder="Ex: 80000" value={openingStock} onChange={e => setOpeningStock(e.target.value)} style={{ marginTop: 4, borderColor: openingStock !== savedOpening ? '#f59e0b' : '#ddd' }} />
            </div>
            <div>
              <small style={{ color: '#92400e', fontWeight: 'bold' }}>Aakhir ka Bacha Stock ₹</small>
              <input className="input" type="number" placeholder="Ex: 65000" value={closingStock} onChange={e => setClosingStock(e.target.value)} style={{ marginTop: 4, borderColor: closingStock !== savedClosing ? '#f59e0b' : '#ddd' }} />
            </div>
          </div>

          {autoStock !== null && (
            <button onClick={() => setClosingStock(String(autoStock))} style={{ width: '100%', marginTop: 10, background: '#f59e0b', color: '#fff', padding: 11, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 13 }}>
              ⚡ Aakhir ka Stock khane me bhar do - ₹{autoStock.toLocaleString('en-IN')}
            </button>
          )}
          {autoStock === null && binaBuyPrice > 0 && (
            <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Kisi saaman ka kharid daam bhara hi nahi hai, isliye apne aap keemat nahi nikal sakti. Upar haath se likh do, ya Stock page se kharid daam bhar do.</p>
          )}

          <button onClick={saveStock} disabled={stockSaving || !stockBadlaHai} className={stockBadlaHai && !stockSaving ? 'save-pulse' : ''} style={{ width: '100%', marginTop: 10, background: stockBadlaHai ? '#16a34a' : '#e2e8f0', color: stockBadlaHai ? '#fff' : '#64748b', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: stockBadlaHai ? 'pointer' : 'default', fontSize: 14, opacity: stockSaving ? 0.6 : 1 }}>
            {stockSaving ? '⏳ Save ho raha hai...' : stockBadlaHai ? '💾 Stock Keemat Save Karo' : '✅ Stock Keemat Save Hai'}
          </button>
          {stockBadlaHai && !stockSaving && (
            <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Badlaav abhi save nahi hua hai. Save dabaye bina page band ya refresh kiya toh purani keemat wapas aa jayegi. Dono khane khaali karke save karoge toh is mahine ki keemat saaf ho jayegi.</p>
          )}
          {stockSaved && <p style={{ margin: '8px 0 0', fontSize: 12.5, color: '#16a34a', fontWeight: 'bold' }}>✅ Database me save ho gaya, ab refresh par bhi yahi rahega</p>}
          <p style={{ margin: '10px 0 0', fontSize: 12, color: '#92400e' }}>Laagat = {opening.toLocaleString('en-IN')} + {purchase.toLocaleString('en-IN')} - {closing.toLocaleString('en-IN')} = <b>₹{cogs.toLocaleString('en-IN')}</b></p>
        </div>

        <div className="top-stats">
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>🧾 Total Sales</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalSales.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Cash ₹{cashSales.toLocaleString('en-IN')} + Udhaar ₹{creditSales.toLocaleString('en-IN')}</small></div>
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>📦 Maal Kharida</small><h2 style={{ margin: '4px 0 0', color: '#7c3aed' }}>₹{purchase.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Diya ₹{purchasePaidOut.toLocaleString('en-IN')}{supplierDue > 0 ? ` • Dena bacha ₹${supplierDue.toLocaleString('en-IN')}` : ''}</small></div>
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>💸 Asli Kharcha</small><h2 style={{ margin: '4px 0 0', color: '#ea580c' }}>₹{operatingExp.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Kiraya, bijli, tankhwah...</small></div>
          <div className="anim" style={{ background: netCash >= 0 ? '#f0fdf4' : '#fef2f2', border: `1px solid ${netCash >= 0 ? '#bbf7d0' : '#fecaca'}`, padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>🏦 Galla me Bacha</small><h2 style={{ margin: '4px 0 0', color: netCash >= 0 ? '#16a34a' : '#dc2626' }}>₹{netCash.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Aaya ₹{cashInHand.toLocaleString('en-IN')} - Gaya ₹{asalPaidOut.toLocaleString('en-IN')}</small></div>
        </div>

        <div className="action-grid">
          <button onClick={downloadCSV} style={{ background: '#16a34a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>📥 Download CSV<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Open in Excel</small></button>
          <button onClick={() => window.print()} style={{ background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>🖨️ Print / PDF<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Save as PDF</small></button>
          <button onClick={shareProfit} style={{ background: '#25D366', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share Summary<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>WhatsApp / Any App</small></button>
          <button onClick={() => setShowAdd(!showAdd)} style={{ background: '#dc2626', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{showAdd ? '❌ Close' : '➕ Add Kharcha'}<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Purchase bhi yahi se</small></button>
        </div>

        {showAdd && (
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 10, display: 'grid', gap: 10 }}>
            <select value={category} onChange={e => setCategory(e.target.value)} className="input">
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            {isPurchase(category) && <p style={{ margin: 0, fontSize: 12.5, color: '#7c3aed', background: '#f5f3ff', padding: '9px 11px', borderRadius: 9 }}>📦 Ye kharcha me nahi katega. Ye stock me jayega, aur jab maal bikega tab laagat me katega. Supplier se liya hai toh Supplier page se dalo, waha dena bacha bhi dikhega.</p>}
            {isDrawing(category) && <p style={{ margin: 0, fontSize: 12.5, color: '#92400e', background: '#fffbeb', padding: '9px 11px', borderRadius: 9 }}>🏠 Ghar ke liye nikala paisa kharcha nahi hai, isliye profit me nahi katega. Sirf galla me kam dikhega.</p>}
            <input className="input" placeholder={isPurchase(category) ? 'Kis se maal liya? Ex: Sharma Traders - Aata 50kg' : 'Kharcha kis ka hai? Ex: Dukaan Kiraya'} value={title} onChange={e => setTitle(e.target.value)} />
            <input className="input" type="number" placeholder="Amount ₹" value={amount} onChange={e => setAmount(e.target.value)} />
            <button onClick={addExpense} style={{ background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Save Karo</button>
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
          {row('🔴 Credit Sales (Udhaar)', creditSales)}
          {row('🧾 Total Sales', totalSales, '#16a34a', true)}
          {row('📦 Shuruaat ka Stock', opening)}
          {row('➕ Maal Kharida (Purchase)', purchase)}
          {row('➖ Aakhir ka Bacha Stock', -closing)}
          {row('🏷️ Beche Maal ki Laagat', cogs, '#7c3aed', true)}
          {row(`📈 Gross Profit (${grossMargin}%)`, grossProfit, grossProfit >= 0 ? '#16a34a' : '#dc2626', true)}
          {row('💸 Asli Kharcha', -operatingExp, '#ea580c')}
          {row(`💰 NET PROFIT (${margin}%)`, profit, profit >= 0 ? '#16a34a' : '#dc2626', true)}
          <div style={{ height: 10 }} />
          {row('🟢 Purana Udhaar Wasool (Profit me nahi)', oldCollection, '#64748b')}
          {row('🏠 Ghar ke liye nikala (Profit me nahi)', drawing, '#64748b')}
          {row('🚚 Supplier ko Dena Bacha', supplierDue, supplierDue > 0 ? '#dc2626' : '#64748b')}
          {row('🏦 Galla me Bacha', netCash, netCash >= 0 ? '#16a34a' : '#dc2626', true)}
        </div>

        <div className="layout">
          <div>
            <h3 style={{ margin: '0 0 10px' }}>🧾 Is Mahine ka Kharcha</h3>
            {catList.length > 0 && catList.map(([cat, amt]: any) => (
              <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: '1px dashed #eee' }}>
                <span>{cat}</span><b>₹{Number(amt).toLocaleString('en-IN')}</b>
              </div>
            ))}
            {monthExp.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Is mahine kuch nahi dala. Purchase aur kharcha dalo tabhi sahi profit aayega.</p>}
            {monthExp.map((e: any) => (
              <div key={e.id} className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <div><b>{e.title}</b><br /><small style={{ color: '#64748b' }}>{e.category} • {new Date(e.created_at).toLocaleDateString('en-IN')}</small></div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b style={{ color: isPurchase(e.category) ? '#7c3aed' : '#dc2626' }}>-₹{Number(e.amount).toLocaleString('en-IN')}</b><button onClick={() => delExpense(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🗑️</button></div>
              </div>
            ))}
          </div>
          <div>
            <h3 style={{ margin: '0 0 12px' }}>📊 Pichhle 6 Mahine</h3>
            {last6Data.map((m: any) => (
              <div key={m.month} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>{m.label} {m.month.slice(0, 4)}</b><span style={{ color: m.profit >= 0 ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>Profit ₹{m.profit.toLocaleString('en-IN')}</span></div>
                <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4 }}><div style={{ width: `${(m.sales / maxVal) * 100}%`, height: '100%', background: '#16a34a' }}></div></div>
                <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 2 }}><div style={{ width: `${((m.pur + m.ope) / maxVal) * 100}%`, height: '100%', background: '#f59e0b' }}></div></div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>🟢 Sale ₹{m.sales.toLocaleString('en-IN')} • 🟠 Purchase+Kharcha ₹{(m.pur + m.ope).toLocaleString('en-IN')}</div>
              </div>
            ))}
            <p style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.6 }}>Profit = Sale - (Shuruaat Stock + Purchase - Aakhir Stock) - Kharcha. Purana udhaar wasool aur ghar ke liye nikala paisa profit me nahi gina jata. Galla me Supplier ko sirf utna katega jitna asal me diya hai.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
