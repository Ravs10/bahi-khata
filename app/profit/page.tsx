'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'

export default function Profit() {
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Purchase - Stock')
  const [amount, setAmount] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [shopName, setShopName] = useState('Rav Kirana Store')
  // ⭐ NAYA - Band Screen ke liye
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

  async function load() {
    // ⭐ LEVEL 3 - Band hai toh sirf Band wali screen, page nahi dikhega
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
  }
  useEffect(() => { load() }, [])

  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }

  const monthRows = ledger.filter((x: any) => (x.created_at || '').slice(0, 7) === month)
  const monthExp = expenses.filter((x: any) => (x.created_at || '').slice(0, 7) === month)

  const cashSales = monthRows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const creditSales = monthRows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const totalSales = cashSales + creditSales
  const oldCollection = monthRows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const otherUdhaar = monthRows.filter((x: any) => x.type === 'udhaar' && !isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const totalUdhaar = creditSales + otherUdhaar
  const totalJama = cashSales + oldCollection
  const totalBusiness = totalSales
  const totalExpense = monthExp.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const profit = totalBusiness - totalExpense
  const margin = totalBusiness > 0 ? Math.round((profit / totalBusiness) * 100) : 0
  const cashInHand = cashSales + oldCollection

  const byCat: any = {}
  monthExp.forEach((e: any) => {
    if (!byCat[e.category]) byCat[e.category] = 0
    byCat[e.category] += Number(e.amount)
  })
  const catList = Object.entries(byCat).sort((a: any, b: any) => b[1] - a[1])

  function calcBizForMonth(m: string) {
    const rows = ledger.filter((x: any) => (x.created_at || '').slice(0, 7) === m)
    const cash = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cred = rows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return cash + cred
  }

  function last6() {
    const arr = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date()
      d.setMonth(d.getMonth() - i)
      const m = d.toISOString().slice(0, 7)
      const biz = calcBizForMonth(m)
      const exp = expenses.filter((x: any) => (x.created_at || '').slice(0, 7) === m).reduce((a: number, b: any) => a + Number(b.amount), 0)
      arr.push({ month: m, label: d.toLocaleDateString('en-IN', { month: 'short' }), biz, exp, profit: biz - exp })
    }
    return arr
  }
  const last6Data = last6()
  const maxVal = Math.max(...last6Data.map((x: any) => Math.max(x.biz, x.exp, 1)), 1)

  async function addExpense() {
    if (!title.trim() || !amount) return alert('Please enter Title and Amount')
    const shopId = getCurrentShopId()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('expenses').insert([{ title, category, amount: Number(amount), shop_id: shopId, owner_id: user?.id }])
    if (error) return alert(error.message)
    setTitle(''); setAmount(''); setShowAdd(false); load()
    alert('✅ Expense Added Successfully')
  }

  async function delExpense(id: string) {
    if (!confirm('Delete this expense?')) return
    await supabase.from('expenses').delete().eq('id', id).eq('shop_id', getCurrentShopId())
    load()
  }

  function downloadCSV() {
    const monthLabel = new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    const header = ['Date', 'Type', 'Title / Customer', 'Amount']
    const bizLines = monthRows.map((r: any) => {
      const d = new Date(r.created_at)
      const type = isCashBill(r) ? 'Cash Sale' : isCreditBill(r) ? 'Credit Sale' : r.type === 'jama' ? 'Old Collection' : 'Other Udhaar'
      return [d.toLocaleDateString('en-IN'), type, `"${(r.note || '').replace(/"/g, '')}"`, r.amount].join(',')
    })
    const expLines = monthExp.map((e: any) => {
      const d = new Date(e.created_at)
      return [d.toLocaleDateString('en-IN'), `Expense - ${e.category}`, `"${e.title.replace(/"/g, '')}"`, -Number(e.amount)].join(',')
    })
    const summary = ['', '', '', '', `Month,${monthLabel}`, `Cash Sales,${cashSales}`, `Credit Sales,${creditSales}`, `Total Sales,${totalSales}`, `Old Collection,${oldCollection}`, `Total Expense,${totalExpense}`, `Net Profit (Sales-Expense),${profit}`, `Margin %,${margin}`]
    const csv = [header.join(','), ...bizLines, ...expLines, '', ...summary].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${shopName.replace(/\s+/g, '-')}-Profit-${month}.csv`
    a.click(); URL.revokeObjectURL(url)
    alert('✅ Profit CSV Downloaded!')
  }

  function printReport() { window.print() }

  async function shareProfit() {
    const monthLabel = new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    const msg = `💰 *${shopName.toUpperCase()} - MONTHLY PROFIT*\n📅 Month: ${monthLabel}\n----------------------\nCash Sales: ₹${cashSales}\nCredit Sales: ₹${creditSales}\nTotal Sales: ₹${totalSales}\nOld Collection: ₹${oldCollection} (Profit me nahi gina)\nTotal Expense: ₹${totalExpense}\n----------------------\n*Net Profit: ₹${profit}* (${margin}%)\nCash In Hand: ₹${cashInHand}\n\n${profit >= 0 ? '✅ In Profit!' : '⚠️ In Loss!'}\n\nThank You 🙏`
    if (navigator.share) {
      try { await navigator.share({ title: 'Monthly Profit Report', text: msg }); return } catch (e) { }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  async function shareCSVFile() {
    const monthLabel = new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    const csv = `Month,${monthLabel}\nCash Sales,${cashSales}\nCredit Sales,${creditSales}\nTotal Sales,${totalSales}\nOld Collection,${oldCollection}\nTotal Expense,${totalExpense}\nNet Profit,${profit}\n`
    const file = new File([csv], `Profit-${month}.csv`, { type: 'text/csv' })
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ title: 'Profit Report CSV', files: [file] }); return } catch (e) { }
    }
    downloadCSV()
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
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .top-stats { grid-template-columns: repeat(4,1fr); } .action-grid { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1fr; align-items:start; } }
        @media (max-width: 360px) { .page-wrap { padding: 10px; } }
        @media print { body * { visibility: hidden; } .print-area, .print-area * { visibility: visible; } .print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; } .no-print { display: none !important; } }
      `}</style>

      <div className="no-print">
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>💰 Monthly Profit - {shopName}</h1>
            <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Profit = Sale - Expense • Old Collection Profit me nahi gina</p>
          </div>
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="input" style={{ width: 'auto' }} />
        </div>

        <div className="anim" style={{ background: profit >= 0 ? 'linear-gradient(135deg,#16a34a,#15803d)' : 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 20, borderRadius: 16, marginTop: 14, textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.15)' }}>
          <small style={{ opacity: 0.9, letterSpacing: 1 }}>{new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} - NET PROFIT (Sale - Expense)</small>
          <h1 style={{ margin: '6px 0 2px', fontSize: 42 }}>₹{profit}</h1>
          <p style={{ margin: 0, opacity: 0.9, fontSize: 13 }}>{profit >= 0 ? '✅ In Profit' : '⚠️ In Loss'} • Margin {margin}% • Sales ₹{totalSales} - Expense ₹{totalExpense}</p>
          <p style={{ margin: '6px 0 0', fontSize: 12, opacity: 0.85 }}>Cash Sale ₹{cashSales} + Credit Sale ₹{creditSales} = Total Sale ₹{totalSales} • Old Collection ₹{oldCollection} alag hai • Cash In Hand ₹{cashInHand}</p>
        </div>

        <div className="top-stats">
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>💵 Cash Sales</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{cashSales}</h2><small style={{ color: '#64748b' }}>Cash me Maal becha</small></div>
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>🔴 Credit Sales</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{creditSales}</h2><small style={{ color: '#64748b' }}>Udhaar me Maal becha</small></div>
          <div className="anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 16, borderRadius: 14 }}><small style={{ color: '#16a34a' }}>🟢 Old Collection</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{oldCollection}</h2><small style={{ color: '#64748b' }}>Purana Udhaar wasool - Profit me nahi</small></div>
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Expense</small><h2 style={{ margin: '4px 0 0', color: '#ea580c' }}>₹{totalExpense}</h2><small style={{ color: '#64748b' }}>{monthExp.length} expenses</small></div>
        </div>

        <div className="action-grid">
          <button onClick={downloadCSV} style={{ background: '#16a34a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>📥 Download CSV<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Open in Excel</small></button>
          <button onClick={printReport} style={{ background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>🖨️ Print / PDF<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Save as PDF</small></button>
          <button onClick={shareProfit} style={{ background: '#25D366', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share Summary<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>WhatsApp / Any App</small></button>
          <button onClick={shareCSVFile} style={{ background: '#7c3aed', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>📤 Share CSV File<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Direct File Share</small></button>
        </div>

        <button onClick={() => setShowAdd(!showAdd)} style={{ width: '100%', marginTop: 14, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{showAdd ? '❌ Close' : '➕ + Add Expense'}</button>

        {showAdd && (
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 10, display: 'grid', gap: 10 }}>
            <input className="input" placeholder="What was the expense? Ex: Wheat 50kg, Shop Rent" value={title} onChange={e => setTitle(e.target.value)} />
            <select value={category} onChange={e => setCategory(e.target.value)} className="input">
              <option>Purchase - Stock</option><option>Rent - Shop Rent</option><option>Salary - Staff</option><option>Electricity - Bill</option><option>Transport - Delivery</option><option>Other - Other</option>
            </select>
            <input className="input" type="number" placeholder="Amount ₹" value={amount} onChange={e => setAmount(e.target.value)} />
            <button onClick={addExpense} style={{ background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Save Expense</button>
          </div>
        )}
      </div>

      <div className="print-area" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 14 }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ margin: 0 }}>{shopName.toUpperCase()}</h2>
          <p style={{ margin: '4px 0', fontSize: 13, color: '#64748b' }}>Monthly Profit Report - {new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
          <p style={{ margin: '4px 0', fontSize: 13 }}>Cash Sale ₹{cashSales} + Credit Sale ₹{creditSales} = Sales ₹{totalBusiness} | Expense ₹{totalExpense} | <b>Net Profit ₹{profit} ({margin}%)</b> | Old Collection ₹{oldCollection} (Not in Profit)</p>
        </div>
        <hr />
        <div className="layout" style={{ marginTop: 0 }}>
          <div>
            <h3 style={{ margin: '0 0 10px' }}>🧾 Expenses This Month</h3>
            {catList.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                {catList.map(([cat, amt]: any) => (
                  <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: '1px dashed #eee' }}>
                    <span>{cat}</span><b>₹{amt}</b>
                  </div>
                ))}
              </div>
            )}
            {monthExp.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No expense added this month. Add expense to get correct profit.</p>}
            {monthExp.map((e: any) => (
              <div key={e.id} className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <div><b>{e.title}</b><br /><small style={{ color: '#64748b' }}>{e.category} • {new Date(e.created_at).toLocaleDateString('en-IN')}</small></div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b style={{ color: '#dc2626' }}>-₹{e.amount}</b><button onClick={() => delExpense(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🗑️</button></div>
              </div>
            ))}
          </div>
          <div>
            <h3 style={{ margin: '0 0 12px' }}>📊 Last 6 Months - Sales vs Expense vs Profit</h3>
            {last6Data.map((m: any) => (
              <div key={m.month} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>{m.label} {m.month.slice(0, 4)}</b><span style={{ color: m.profit >= 0 ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>Profit ₹{m.profit}</span></div>
                <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4, display: 'flex' }}><div style={{ width: `${(m.biz / maxVal) * 100}%`, background: '#16a34a' }}></div></div>
                <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 2, display: 'flex' }}><div style={{ width: `${(m.exp / maxVal) * 100}%`, background: '#f59e0b' }}></div></div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>🟢 Sales ₹{m.biz} • 🟠 Expense ₹{m.exp}</div>
              </div>
            ))}
            <p style={{ fontSize: 11, color: '#94a3b8' }}>Profit = Sales (Cash + Credit) - Expense. Old Collection Profit me nahi gina jata.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
