'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkFeature } from '../../lib/shop'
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
    const { data: s } = await supabase.from('shops').select('*').eq('owner_id', user.id).order('created_at')
    const shopIds = (s || []).map((x: any) => x.id)
    const { data: p } = await supabase.from('products').select('*').eq('owner_id', user.id)
    const { data: c } = await supabase.from('customers').select('*').eq('owner_id', user.id)
    const { data: l } = await supabase.from('ledger').select('*').eq('owner_id', user.id)
    const { data: e } = await supabase.from('expenses').select('*').eq('owner_id', user.id)
    // ⭐ NAYA - Supplier ko dena aur pada maal bhi, bina inke haal adhoora tha
    const { data: pur } = shopIds.length ? await supabase.from('purchases').select('*').in('shop_id', shopIds) : { data: [] }
    const { data: pay } = shopIds.length ? await supabase.from('supplier_payments').select('*').in('shop_id', shopIds) : { data: [] }
    const { data: v } = shopIds.length ? await supabase.from('stock_valuations').select('*').in('shop_id', shopIds) : { data: [] }
    setShops(s || []); setProducts(p || []); setCustomers(c || []); setLedger(l || []); setExpenses(e || [])
    setPurchases(pur || []); setPayments(pay || []); setValuations(v || [])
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
  const sum = (rows: any[]) => rows.reduce((a: number, b: any) => a + Number(b.amount), 0)

  const perShop = shops.map((s: any) => {
    const shopLedger = ledger.filter((x: any) => x.shop_id === s.id && inRange(x))
    const shopProducts = products.filter((x: any) => x.shop_id === s.id)
    const shopCustomers = customers.filter((x: any) => x.shop_id === s.id)
    const shopExpenses = expenses.filter((x: any) => x.shop_id === s.id && inRange(x))

    const cashSales = sum(shopLedger.filter((x: any) => isCashBill(x)))
    const upiSales = sum(shopLedger.filter((x: any) => isUpiBill(x)))
    const creditSales = sum(shopLedger.filter((x: any) => isCreditBill(x)))
    // ⭐ NAYA - Cancel aur Return bikri se ghatenge
    const cancelCredit = sum(shopLedger.filter((x: any) => noteOf(x).startsWith('cancel jama')))
    const returnCredit = sum(shopLedger.filter((x: any) => noteOf(x).startsWith('return jama')))
    const ultaCash = sum(shopLedger.filter((x: any) => isUlta(x) && Number(x.amount) < 0))
    const totalSales = cashSales + upiSales + creditSales - cancelCredit - returnCredit + ultaCash
    const oldCollection = sum(shopLedger.filter((x: any) => isOldCollection(x)))
    const oldCash = sum(shopLedger.filter((x: any) => isOldCollection(x) && !noteOf(x).includes('upi')))
    // ⭐ BADLA - Galle me sirf cash, UPI bank me gaya hai
    const cashInHand = cashSales + oldCash + ultaCash
    const totalExpense = sum(shopExpenses)
    const stockValue = shopProducts.reduce((a: number, b: any) => a + Number(b.price) * Number(b.stock), 0)
    const stockBuyValue = shopProducts.reduce((a: number, b: any) => a + Number(b.buy_price || 0) * Number(b.stock), 0)
    const lowCount = shopProducts.filter((p: any) => Number(p.stock) <= 5).length

    // ⭐ BADLA - Munafa Profit page wala niyam, pada maal ke saath.
    // This Month me shuruaat ka maal save wala, All Time me abhi ka pada maal jod do.
    // Today ka munafa nahi nikal sakta, din ki shuruaat ka maal save nahi hota.
    const val = valuations.find((v: any) => v.shop_id === s.id && v.month === istMonth(new Date()))
    let profit: number | null = null
    if (mode === 'month') profit = totalSales - totalExpense + stockBuyValue - Number(val?.opening_stock || 0)
    if (mode === 'all') profit = totalSales - totalExpense + stockBuyValue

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
      ...s,
      cashSales, upiSales, creditSales, totalSales, oldCollection, cashInHand,
      totalExpense, profit, stockValue, stockBuyValue, lowCount, supplierDue,
      pending, pendingCount,
      productCount: shopProducts.length,
      customerCount: shopCustomers.length,
      // ⭐ BADLA - Aadha paisa wala bill ek hi bill hai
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
    products: perShop.reduce((a: number, b: any) => a + b.productCount, 0),
    customers: perShop.reduce((a: number, b: any) => a + b.customerCount, 0),
    bills: perShop.reduce((a: number, b: any) => a + b.bills, 0),
    low: perShop.reduce((a: number, b: any) => a + b.lowCount, 0),
  }
  const maxSales = Math.max(...perShop.map((s: any) => s.totalSales), 1)

  function shareAll() {
    const lines = perShop.map((s: any) => `🏪 ${s.shop_name}\nSale: ₹${s.totalSales.toLocaleString('en-IN')} (Cash ₹${s.cashSales.toLocaleString('en-IN')} + UPI ₹${s.upiSales.toLocaleString('en-IN')} + Credit ₹${s.creditSales.toLocaleString('en-IN')}) | Pending: ₹${s.pending.toLocaleString('en-IN')} | Supplier Dena: ₹${Math.max(s.supplierDue, 0).toLocaleString('en-IN')}${s.profit === null ? '' : ` | Profit: ₹${Math.round(s.profit).toLocaleString('en-IN')}`}`).join('\n\n')
    const msg = `📊 *ALL SHOPS REPORT - ${range.label}*\n----------------------\n${lines}\n----------------------\n*TOTAL*\nSale: ₹${total.sales.toLocaleString('en-IN')} | Pending: ₹${total.pending.toLocaleString('en-IN')} | Supplier Dena: ₹${total.supplierDue.toLocaleString('en-IN')}${total.profit === null ? '' : ` | Profit: ₹${Math.round(total.profit).toLocaleString('en-IN')}`} | Cash In Hand: ₹${total.cashInHand.toLocaleString('en-IN')}\nDukaan: ${shops.length} | Bills: ${total.bills}\n\nThank You 🙏`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  function goToShop(shopName: string, shopId: string) {
    localStorage.setItem('current_shop_id', shopId)
    localStorage.setItem('current_shop_name', shopName)
    window.location.href = '/'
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
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh' }}>
      <style>{`
        .guide-step { display:flex; gap:10px; padding:8px 0; border-bottom:1px solid #f1f5f9; }
        .guide-num { background:#0f172a; color:#fff; width:26px; height:26px; min-width:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:bold; }
        .stats-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .shop-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px; }
        @media (min-width: 768px) { .stats-grid { grid-template-columns: repeat(4,1fr); } .shop-grid { grid-template-columns: repeat(4,1fr); } }
      `}</style>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📊 All Shops Report</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Sab Dukaan ka Total - Ek Jagah - {range.label}</p>
        </div>
        <button onClick={shareAll} style={{ background: '#25D366', color: '#fff', padding: '10px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share All Report</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
        <button onClick={() => setMode('today')} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'today' ? '#0f172a' : '#fff', color: mode === 'today' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>📅 Today</button>
        <button onClick={() => setMode('month')} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'month' ? '#0f172a' : '#fff', color: mode === 'month' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>📆 This Month</button>
        <button onClick={() => setMode('all')} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'all' ? '#0f172a' : '#fff', color: mode === 'all' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>♾️ All Time</button>
      </div>

      <div style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 20, borderRadius: 16, marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div><small style={{ opacity: 0.8 }}>TOTAL - {shops.length} Dukaan Milake - {range.label}</small><h1 style={{ margin: '6px 0 2px', fontSize: 36 }}>₹{total.sales.toLocaleString('en-IN')} <span style={{ fontSize: 16, opacity: 0.7 }}>Sale</span></h1><p style={{ margin: 0, fontSize: 13, opacity: 0.85 }}>Cash ₹{total.cashSales.toLocaleString('en-IN')} + UPI ₹{total.upiSales.toLocaleString('en-IN')} + Credit ₹{total.creditSales.toLocaleString('en-IN')} • Old Collection ₹{total.oldCollection.toLocaleString('en-IN')} • Cash In Hand ₹{total.cashInHand.toLocaleString('en-IN')}</p></div>
          <div style={{ textAlign: 'right' }}><div style={{ fontSize: 13, opacity: 0.8 }}>{total.profit === null ? 'Munafa mahine par dikhega' : 'Net Profit (Pada Maal Ke Saath)'}</div><h2 style={{ margin: '4px 0', color: total.profit === null ? '#fff' : total.profit >= 0 ? '#4ade80' : '#f87171' }}>{total.profit === null ? '📆 This Month dabao' : `₹${Math.round(total.profit).toLocaleString('en-IN')}`}</h2><div style={{ fontSize: 12, opacity: 0.8 }}>Pending ₹{total.pending.toLocaleString('en-IN')} ({total.pendingCount} Cust) • Supplier Dena ₹{total.supplierDue.toLocaleString('en-IN')} • Stock Value ₹{total.stockValue.toLocaleString('en-IN')} • Bills {total.bills}{total.low > 0 ? ` • 🔴 ${total.low} Low Stock` : ''}</div></div>
        </div>
      </div>

      <div className="stats-grid">
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Sale</small><h2 style={{ margin: '4px 0 0' }}>₹{total.sales.toLocaleString('en-IN')}</h2></div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Pending</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{total.pending.toLocaleString('en-IN')}</h2></div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Supplier Ko Dena</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{total.supplierDue.toLocaleString('en-IN')}</h2></div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Stock Value</small><h2 style={{ margin: '4px 0 0' }}>₹{total.stockValue.toLocaleString('en-IN')}</h2></div>
      </div>

      <h3 style={{ margin: '18px 0 10px' }}>🏪 Har Dukaan ka Hisab - {range.label} - Sabse Zyada Sale wali upar</h3>
      {perShop.map((s: any) => (
        <div key={s.id} style={{ background: '#fff', padding: 16, borderRadius: 14, marginBottom: 12, borderLeft: `6px solid ${s.totalSales >= maxSales * 0.8 ? '#16a34a' : '#0f172a'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', flexWrap: 'wrap', gap: 8 }}>
            <div><b style={{ fontSize: 18 }}>🏪 {s.shop_name}</b> <span style={{ background: '#f1f5f9', fontSize: 11, padding: '3px 8px', borderRadius: 20 }}>{s.shop_type} • {s.address || s.phone || ''}</span><br /><small style={{ color: '#64748b' }}>{s.productCount} Products • {s.customerCount} Customers • {s.bills} Bills • Stock Value ₹{s.stockValue.toLocaleString('en-IN')} {s.lowCount > 0 && `• 🔴 ${s.lowCount} Low Stock`}</small></div>
            <button onClick={() => goToShop(s.shop_name, s.id)} style={{ background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>Open Shop →</button>
          </div>

          <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 10 }}><div style={{ width: `${Math.max(0, (s.totalSales / maxSales) * 100)}%`, background: '#16a34a', height: '100%' }}></div></div>

          <div className="shop-grid">
            <div style={{ background: '#f8fafc', padding: 10, borderRadius: 10 }}><small style={{ color: '#64748b' }}>Sale</small><br /><b>₹{s.totalSales.toLocaleString('en-IN')}</b><br /><small style={{ color: '#64748b' }}>Cash ₹{s.cashSales.toLocaleString('en-IN')} + UPI ₹{s.upiSales.toLocaleString('en-IN')} + Credit ₹{s.creditSales.toLocaleString('en-IN')}</small></div>
            <div style={{ background: '#fef2f2', padding: 10, borderRadius: 10 }}><small style={{ color: '#dc2626' }}>Pending</small><br /><b style={{ color: '#dc2626' }}>₹{s.pending.toLocaleString('en-IN')}</b><br /><small style={{ color: '#64748b' }}>{s.pendingCount} Customers • Supplier Dena ₹{Math.max(s.supplierDue, 0).toLocaleString('en-IN')}</small></div>
            <div style={{ background: '#f0fdf4', padding: 10, borderRadius: 10 }}><small style={{ color: '#16a34a' }}>Profit</small><br /><b style={{ color: s.profit === null ? '#64748b' : s.profit >= 0 ? '#16a34a' : '#dc2626' }}>{s.profit === null ? 'Mahine par' : `₹${Math.round(s.profit).toLocaleString('en-IN')}`}</b><br /><small style={{ color: '#64748b' }}>Expense ₹{s.totalExpense.toLocaleString('en-IN')}</small></div>
            <div style={{ background: '#f0f9ff', padding: 10, borderRadius: 10 }}><small style={{ color: '#0284c7' }}>Cash In Hand</small><br /><b>₹{s.cashInHand.toLocaleString('en-IN')}</b><br /><small style={{ color: '#64748b' }}>Old Collection ₹{s.oldCollection.toLocaleString('en-IN')}</small></div>
          </div>
        </div>
      ))}

      {perShop.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8', background: '#fff', padding: 20, borderRadius: 12 }}>Koi Dukaan nahi hai. My Shops se Dukaan banao.</p>}

      <button onClick={() => setShowGuide(!showGuide)} style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Sab Dukaan Ka Haal Kaise Padhe ▼'}
      </button>

      {showGuide && (
        <div style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 All Shops Report - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Sab dukaan ka haal ek screen par.</p>

          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Khulte hi <b>aaj</b> ka haal dikhega. <b>This Month</b> se mahine ka aur <b>All Time</b> se ab tak ka.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar kaale dabbe me sab dukaan ka <b>kul jod</b> hai. Neeche har dukaan ki apni line, sabse zyada bikri wali sabse upar.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Sale</b> me Cash, UPI aur Udhaar teeno hai, Cancel aur Return ghata ke. <b>Old Collection</b> bikri nahi hai, isliye alag hai.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Munafa sirf mahine par</b> dikhega, kyunki din ki shuruaat ka pada maal save nahi hota. Mahine ka munafa Profit page wala hi hisaab hai.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Pending</b> graahako se lena hai aur <b>Supplier Dena</b> supplier ko dena hai. Dono har dukaan ke alag hai, mix nahi hota.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Cash In Hand</b> me sirf cash hai, UPI bank me gaya hai. Kharcha isme se nahi ghata hai.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Open Shop</b> dabane se us dukaan ka Dashboard khul jayega.</div></div>

          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Do baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Ye page sirf <b>Owner</b> ki dukaan dikhata hai.<br />
              2. Kharid daam nahi bhara hai toh munafa galat hoga.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
