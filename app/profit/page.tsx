'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Profit() {
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Purchase - Maal')
  const [amount, setAmount] = useState('')
  const [showAdd, setShowAdd] = useState(false)

  async function load() {
    const { data: l } = await supabase.from('ledger').select('*').order('created_at', { ascending: false })
    const { data: e } = await supabase.from('expenses').select('*').order('created_at', { ascending: false })
    setLedger(l || []); setExpenses(e || [])
  }
  useEffect(() => { load() }, [])

  // Month Filter
  const monthRows = ledger.filter((x: any) => (x.created_at || '').slice(0, 7) === month)
  const monthExp = expenses.filter((x: any) => (x.created_at || '').slice(0, 7) === month)

  const totalUdhaar = monthRows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
  const totalJama = monthRows.filter((x: any) => x.type === 'jama').reduce((a: number, b: any) => a + Number(b.amount), 0)
  const totalBusiness = totalUdhaar + totalJama

  const totalExpense = monthExp.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const profit = totalBusiness - totalExpense
  const margin = totalBusiness > 0 ? Math.round((profit / totalBusiness) * 100) : 0

  // Category wise Kharcha
  const byCat: any = {}
  monthExp.forEach((e: any) => {
    if (!byCat[e.category]) byCat[e.category] = 0
    byCat[e.category] += Number(e.amount)
  })
  const catList = Object.entries(byCat).sort((a: any, b: any) => b[1] - a[1])

  // Last 6 Months Profit for Chart
  function last6() {
    const arr = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date()
      d.setMonth(d.getMonth() - i)
      const m = d.toISOString().slice(0, 7)
      const biz = ledger.filter((x: any) => (x.created_at || '').slice(0, 7) === m).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const exp = expenses.filter((x: any) => (x.created_at || '').slice(0, 7) === m).reduce((a: number, b: any) => a + Number(b.amount), 0)
      arr.push({ month: m, label: d.toLocaleDateString('en-IN', { month: 'short' }), biz, exp, profit: biz - exp })
    }
    return arr
  }
  const last6Data = last6()
  const maxVal = Math.max(...last6Data.map((x: any) => Math.max(x.biz, x.exp, 1)), 1)

  async function addExpense() {
    if (!title.trim() || !amount) return alert('Title aur Amount bharo')
    // Sahi wali
const { error } = await supabase.from('expenses').insert([{ title, category, amount: Number(amount) }])
    if (error) return alert(error.message)
    setTitle(''); setAmount(''); setShowAdd(false); load()
    alert('✅ Kharcha Add Ho Gaya')
  }

  async function delExpense(id: string) {
    if (!confirm('Ye Kharcha delete karna hai?')) return
    await supabase.from('expenses').delete().eq('id', id)
    load()
  }

  function shareProfit() {
    const msg = `💰 *RAV KIRANA STORE - MONTHLY PROFIT*\n📅 Month: ${month}\n----------------------\nTotal Business: ₹${totalBusiness}\nCash Received: ₹${totalJama}\nCredit: ₹${totalUdhaar}\nTotal Kharcha: ₹${totalExpense}\n----------------------\n*Net Profit: ₹${profit}* (${margin}%)\n\n${profit >= 0 ? '✅ Profit me hai!' : '⚠️ Loss me hai!'}\n\nThank You 🙏`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:14px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1fr; align-items:start; } }
        @media (max-width: 360px) { .page-wrap { padding: 10px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>💰 Monthly Profit</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kitna Kamaya - Kharcha Nikaal Ke</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="input" style={{ width: 'auto' }} />
          <button onClick={shareProfit} style={{ background: '#25D366', color: '#fff', padding: '12px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share</button>
        </div>
      </div>

      {/* PROFIT CARD */}
      <div className="anim" style={{ background: profit >= 0 ? 'linear-gradient(135deg,#16a34a,#15803d)' : 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 20, borderRadius: 16, marginTop: 14, textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.15)' }}>
        <small style={{ opacity: 0.9, letterSpacing: 1 }}>{new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} - NET PROFIT</small>
        <h1 style={{ margin: '6px 0 2px', fontSize: 42 }}>₹{profit}</h1>
        <p style={{ margin: 0, opacity: 0.9, fontSize: 13 }}>{profit >= 0 ? '✅ Profit Me Ho' : '⚠️ Loss Me Ho'} • Margin {margin}% • Business ₹{totalBusiness} - Kharcha ₹{totalExpense}</p>
      </div>

      <div className="top-stats">
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Business</small><h2 style={{ margin: '4px 0 0' }}>₹{totalBusiness}</h2><small style={{ color: '#64748b' }}>{monthRows.length} entries</small></div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Cash Received</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalJama}</h2></div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Credit Given</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{totalUdhaar}</h2></div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Total Kharcha</small><h2 style={{ margin: '4px 0 0', color: '#ea580c' }}>₹{totalExpense}</h2><small style={{ color: '#64748b' }}>{monthExp.length} kharche</small></div>
      </div>

      <button onClick={() => setShowAdd(!showAdd)} style={{ width: '100%', marginTop: 14, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{showAdd ? '❌ Band Karo' : '➕ + Kharcha Add Karo'}</button>

      {showAdd && (
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 10, display: 'grid', gap: 10 }}>
          <input className="input" placeholder="Kya Kharcha Hua? Ex: Aata 50kg, Dukaan Kiraya" value={title} onChange={e => setTitle(e.target.value)} />
          <select value={category} onChange={e => setCategory(e.target.value)} className="input">
            <option>Purchase - Maal</option><option>Rent - Kiraya</option><option>Salary - Tankhwah</option><option>Electricity - Bijli</option><option>Transport - Bhada</option><option>Other - Aur</option>
          </select>
          <input className="input" type="number" placeholder="Amount ₹" value={amount} onChange={e => setAmount(e.target.value)} />
          <button onClick={addExpense} style={{ background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Save Kharcha</button>
        </div>
      )}

      <div className="layout">
        {/* Kharcha List + Category */}
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>🧾 Is Mahine Ke Kharche</h3>
          {catList.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              {catList.map(([cat, amt]: any) => (
                <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: '1px dashed #eee' }}>
                  <span>{cat}</span><b>₹{amt}</b>
                </div>
              ))}
            </div>
          )}
          {monthExp.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Is mahine koi kharcha add nahi hua. Upar se Add Karo, tabhi sahi Profit niklega.</p>}
          {monthExp.map((e: any) => (
            <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div><b>{e.title}</b><br /><small style={{ color: '#64748b' }}>{e.category} • {new Date(e.created_at).toLocaleDateString('en-IN')}</small></div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b style={{ color: '#dc2626' }}>-₹{e.amount}</b><button onClick={() => delExpense(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🗑️</button></div>
            </div>
          ))}
        </div>

        {/* Last 6 Months Chart */}
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>📊 Last 6 Months - Business vs Kharcha vs Profit</h3>
          {last6Data.map((m: any) => (
            <div key={m.month} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>{m.label} {m.month.slice(0, 4)}</b><span style={{ color: m.profit >= 0 ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>Profit ₹{m.profit}</span></div>
              <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4, display: 'flex' }}>
                <div style={{ width: `${(m.biz / maxVal) * 100}%`, background: '#16a34a' }}></div>
              </div>
              <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 2, display: 'flex' }}>
                <div style={{ width: `${(m.exp / maxVal) * 100}%`, background: '#f59e0b' }}></div>
              </div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>🟢 Business ₹{m.biz} • 🟠 Kharcha ₹{m.exp}</div>
            </div>
          ))}
          <p style={{ fontSize: 11, color: '#94a3b8' }}>🟢 Green = Business • 🟠 Orange = Kharcha. Profit = Business - Kharcha.</p>
        </div>
      </div>
    </div>
  )
}
