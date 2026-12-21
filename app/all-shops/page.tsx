'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkFeature } from '../../lib/shop'

export default function AllShops() {
  const [shops, setShops] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'month' | 'all'>('all')
  // ⭐ NAYA - Band Screen ke liye
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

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
    const { data: p } = await supabase.from('products').select('*').eq('owner_id', user.id)
    const { data: c } = await supabase.from('customers').select('*').eq('owner_id', user.id)
    const { data: l } = await supabase.from('ledger').select('*').eq('owner_id', user.id)
    const { data: e } = await supabase.from('expenses').select('*').eq('owner_id', user.id)
    setShops(s || []); setProducts(p || []); setCustomers(c || []); setLedger(l || []); setExpenses(e || [])
  }
  useEffect(() => { load() }, [])

  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }

  function getDateRange() {
    const today = new Date().toISOString().slice(0, 10)
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
    if (mode === 'today') return { start: today, end: today, label: 'Today' }
    if (mode === 'month') return { start: monthStart, end: today, label: 'This Month' }
    return { start: '2000-01-01', end: '2999-12-31', label: 'All Time' }
  }
  const range = getDateRange()

  const perShop = shops.map((s: any) => {
    const shopLedger = ledger.filter((x: any) => x.shop_id === s.id && (x.created_at || '').slice(0, 10) >= range.start && (x.created_at || '').slice(0, 10) <= range.end)
    const shopProducts = products.filter((x: any) => x.shop_id === s.id)
    const shopCustomers = customers.filter((x: any) => x.shop_id === s.id)
    const shopExpenses = expenses.filter((x: any) => x.shop_id === s.id && (x.created_at || '').slice(0, 10) >= range.start && (x.created_at || '').slice(0, 10) <= range.end)

    const cashSales = shopLedger.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const creditSales = shopLedger.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const totalSales = cashSales + creditSales
    const oldCollection = shopLedger.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cashInHand = cashSales + oldCollection
    const totalExpense = shopExpenses.reduce((a: number, b: any) => a + Number(b.amount), 0)
    const profit = totalSales - totalExpense
    const stockValue = shopProducts.reduce((a: number, b: any) => a + Number(b.price) * Number(b.stock), 0)
    const lowCount = shopProducts.filter((p: any) => Number(p.stock) <= 5).length

    let pending = 0, pendingCount = 0
    shopCustomers.forEach((c: any) => {
      const rows = ledger.filter((x: any) => x.customer_id === c.id && x.shop_id === s.id)
      const u = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
      const j = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const baki = u - j
      if (baki > 0) { pending += baki; pendingCount++ }
    })

    return {
      ...s,
      cashSales, creditSales, totalSales, oldCollection, cashInHand,
      totalExpense, profit, stockValue, lowCount,
      pending, pendingCount,
      productCount: shopProducts.length,
      customerCount: shopCustomers.length,
      bills: shopLedger.filter((x: any) => (x.note || '').toLowerCase().includes('bill')).length,
    }
  }).sort((a: any, b: any) => b.totalSales - a.totalSales)

  const total = {
    sales: perShop.reduce((a: number, b: any) => a + b.totalSales, 0),
    cashSales: perShop.reduce((a: number, b: any) => a + b.cashSales, 0),
    creditSales: perShop.reduce((a: number, b: any) => a + b.creditSales, 0),
    oldCollection: perShop.reduce((a: number, b: any) => a + b.oldCollection, 0),
    cashInHand: perShop.reduce((a: number, b: any) => a + b.cashInHand, 0),
    expense: perShop.reduce((a: number, b: any) => a + b.totalExpense, 0),
    profit: perShop.reduce((a: number, b: any) => a + b.profit, 0),
    pending: perShop.reduce((a: number, b: any) => a + b.pending, 0),
    pendingCount: perShop.reduce((a: number, b: any) => a + b.pendingCount, 0),
    stockValue: perShop.reduce((a: number, b: any) => a + b.stockValue, 0),
    products: perShop.reduce((a: number, b: any) => a + b.productCount, 0),
    customers: perShop.reduce((a: number, b: any) => a + b.customerCount, 0),
    bills: perShop.reduce((a: number, b: any) => a + b.bills, 0),
  }
  const maxSales = Math.max(...perShop.map((s: any) => s.totalSales), 1)

  function shareAll() {
    const lines = perShop.map((s: any) => `🏪 ${s.shop_name}\nSale: ₹${s.totalSales} (Cash ₹${s.cashSales} + Credit ₹${s.creditSales}) | Pending: ₹${s.pending} | Profit: ₹${s.profit}`).join('\n\n')
    const msg = `📊 *ALL SHOPS REPORT - ${range.label}*\n----------------------\n${lines}\n----------------------\n*TOTAL*\nSale: ₹${total.sales} | Pending: ₹${total.pending} | Profit: ₹${total.profit} | Cash In Hand: ₹${total.cashInHand}\nDukaan: ${shops.length} | Bills: ${total.bills}\n\nThank You 🙏`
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
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📊 All Shops Report</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Sab Dukaan ka Total - Ek Jagah - {range.label}</p>
        </div>
        <button onClick={shareAll} style={{ background: '#25D366', color: '#fff', padding: '10px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share All Report</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button onClick={() => setMode('today')} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'today' ? '#0f172a' : '#fff', color: mode === 'today' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>📅 Today</button>
        <button onClick={() => setMode('month')} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'month' ? '#0f172a' : '#fff', color: mode === 'month' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>📆 This Month</button>
        <button onClick={() => setMode('all')} style={{ padding: '11px 18px', borderRadius: 20, border: '1px solid #ddd', background: mode === 'all' ? '#0f172a' : '#fff', color: mode === 'all' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>♾️ All Time</button>
      </div>

      <div style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 20, borderRadius: 16, marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div><small style={{ opacity: 0.8 }}>TOTAL - {shops.length} Dukaan Milake - {range.label}</small><h1 style={{ margin: '6px 0 2px', fontSize: 36 }}>₹{total.sales} <span style={{ fontSize: 16, opacity: 0.7 }}>Sale</span></h1><p style={{ margin: 0, fontSize: 13, opacity: 0.85 }}>Cash ₹{total.cashSales} + Credit ₹{total.creditSales} • Old Collection ₹{total.oldCollection} • Cash In Hand ₹{total.cashInHand}</p></div>
          <div style={{ textAlign: 'right' }}><div style={{ fontSize: 13, opacity: 0.8 }}>Net Profit (Sale - Expense)</div><h2 style={{ margin: '4px 0', color: total.profit >= 0 ? '#4ade80' : '#f87171' }}>₹{total.profit}</h2><div style={{ fontSize: 12, opacity: 0.8 }}>Pending ₹{total.pending} ({total.pendingCount} Cust) • Stock Value ₹{total.stockValue} • Bills {total.bills}</div></div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 10, marginTop: 12 }}>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Sale</small><h2 style={{ margin: '4px 0 0' }}>₹{total.sales}</h2></div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Pending</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{total.pending}</h2></div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Profit</small><h2 style={{ margin: '4px 0 0', color: total.profit >= 0 ? '#16a34a' : '#dc2626' }}>₹{total.profit}</h2></div>
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Stock Value</small><h2 style={{ margin: '4px 0 0' }}>₹{total.stockValue}</h2></div>
      </div>

      <h3 style={{ margin: '18px 0 10px' }}>🏪 Har Dukaan ka Hisab - {range.label} - Sabse Zyada Sale wali upar</h3>
      {perShop.map((s: any) => (
        <div key={s.id} style={{ background: '#fff', padding: 16, borderRadius: 14, marginBottom: 12, borderLeft: `6px solid ${s.totalSales >= maxSales * 0.8 ? '#16a34a' : '#0f172a'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', flexWrap: 'wrap', gap: 8 }}>
            <div><b style={{ fontSize: 18 }}>🏪 {s.shop_name}</b> <span style={{ background: '#f1f5f9', fontSize: 11, padding: '3px 8px', borderRadius: 20 }}>{s.shop_type} • {s.address || s.phone || ''}</span><br /><small style={{ color: '#64748b' }}>{s.productCount} Products • {s.customerCount} Customers • {s.bills} Bills • Stock Value ₹{s.stockValue} {s.lowCount > 0 && `• 🔴 ${s.lowCount} Low Stock`}</small></div>
            <button onClick={() => goToShop(s.shop_name, s.id)} style={{ background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>Open Shop →</button>
          </div>

          <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 10 }}><div style={{ width: `${(s.totalSales / maxSales) * 100}%`, background: '#16a34a', height: '100%' }}></div></div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8, marginTop: 12 }}>
            <div style={{ background: '#f8fafc', padding: 10, borderRadius: 10 }}><small style={{ color: '#64748b' }}>Sale</small><br /><b>₹{s.totalSales}</b><br /><small style={{ color: '#64748b' }}>Cash ₹{s.cashSales} + Credit ₹{s.creditSales}</small></div>
            <div style={{ background: '#fef2f2', padding: 10, borderRadius: 10 }}><small style={{ color: '#dc2626' }}>Pending</small><br /><b style={{ color: '#dc2626' }}>₹{s.pending}</b><br /><small style={{ color: '#64748b' }}>{s.pendingCount} Customers</small></div>
            <div style={{ background: '#f0fdf4', padding: 10, borderRadius: 10 }}><small style={{ color: '#16a34a' }}>Profit</small><br /><b style={{ color: s.profit >= 0 ? '#16a34a' : '#dc2626' }}>₹{s.profit}</b><br /><small style={{ color: '#64748b' }}>Expense ₹{s.totalExpense}</small></div>
            <div style={{ background: '#f0f9ff', padding: 10, borderRadius: 10 }}><small style={{ color: '#0284c7' }}>Cash In Hand</small><br /><b>₹{s.cashInHand}</b><br /><small style={{ color: '#64748b' }}>Old Collection ₹{s.oldCollection}</small></div>
          </div>
        </div>
      ))}

      {perShop.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8', background: '#fff', padding: 20, borderRadius: 12 }}>Koi Dukaan nahi hai. My Shops se Dukaan banao.</p>}

      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12, marginTop: 12, fontSize: 12, color: '#92400e', lineHeight: 1.6 }}>
        <b>💡 Kaise Padhna hai:</b><br />
        • <b>Sale</b> = Cash Sale + Credit Sale - Old Collection isme nahi hai<br />
        • <b>Profit</b> = Sale - Expense - Old Collection Profit me nahi gina<br />
        • <b>Pending</b> = Us dukaan ke Customers ka hi Baki hai, doosri dukaan ka mix nahi<br />
        • <b>Open Shop</b> dabao toh us dukaan pe Switch ho jaoge
      </div>
    </div>
  )
}
