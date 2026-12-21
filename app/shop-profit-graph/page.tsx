'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkFeature } from '../../lib/shop'

export default function ShopProfitGraph() {
  const [shops, setShops] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [monthsBack, setMonthsBack] = useState(6)
  // ⭐ NAYA - Band Screen ke liye
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

  async function load() {
    // ⭐ LEVEL 3 - Maintenance + Profit Feature Check - URL se ghusne pe bhi band
    // ⭐ Band hai toh sirf Band wali screen, page nahi dikhega
    const chk: any = await checkFeature('profit')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Profit Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    const { data: s } = await supabase.from('shops').select('*').eq('owner_id', user.id).order('created_at')
    const { data: l } = await supabase.from('ledger').select('*').eq('owner_id', user.id)
    const { data: e } = await supabase.from('expenses').select('*').eq('owner_id', user.id)
    setShops(s || []); setLedger(l || []); setExpenses(e || [])
  }
  useEffect(() => { load() }, [])

  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }

  function getMonths() {
    const arr = []
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date()
      d.setMonth(d.getMonth() - i)
      const key = d.toISOString().slice(0, 7)
      const label = d.toLocaleDateString('en-IN', { month: 'short' })
      const year = d.getFullYear().toString().slice(2)
      arr.push({ key, label: `${label} '${year}` })
    }
    return arr
  }
  const months = getMonths()

  const colors = ['#16a34a', '#0284c7', '#7c3aed', '#ea580c', '#dc2626', '#eab308']
  const perShopMonth = shops.map((s: any, si: number) => {
    const rows = months.map((m: any) => {
      const mLedger = ledger.filter((x: any) => x.shop_id === s.id && (x.created_at || '').slice(0, 7) === m.key)
      const cash = mLedger.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const cred = mLedger.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const sale = cash + cred
      const exp = expenses.filter((x: any) => x.shop_id === s.id && (x.created_at || '').slice(0, 7) === m.key).reduce((a: number, b: any) => a + Number(b.amount), 0)
      return { ...m, sale, exp, profit: sale - exp, cash, cred }
    })
    const totalSale = rows.reduce((a: number, b: any) => a + b.sale, 0)
    const totalExp = rows.reduce((a: number, b: any) => a + b.exp, 0)
    const totalProfit = totalSale - totalExp
    const bestMonth = rows.reduce((a: any, b: any) => b.sale > a.sale ? b : a, rows[0] || { sale: 0 })
    return { ...s, color: colors[si % colors.length], rows, totalSale, totalExp, totalProfit, bestMonth }
  }).sort((a: any, b: any) => b.totalSale - a.totalSale)

  const allSales = perShopMonth.flatMap((s: any) => s.rows.map((r: any) => r.sale))
  const maxSale = Math.max(...allSales, 1)
  const totalAllSale = perShopMonth.reduce((a: number, b: any) => a + b.totalSale, 0)
  const totalAllProfit = perShopMonth.reduce((a: number, b: any) => a + b.totalProfit, 0)

  const thisMonthKey = new Date().toISOString().slice(0, 7)
  const thisMonthWinner = perShopMonth.reduce((a: any, b: any) => {
    const aSale = a.rows.find((r: any) => r.key === thisMonthKey)?.sale || 0
    const bSale = b.rows.find((r: any) => r.key === thisMonthKey)?.sale || 0
    return bSale > aSale ? b : a
  }, perShopMonth[0])

  function shareGraph() {
    const lines = perShopMonth.map((s: any) => `🏪 ${s.shop_name}\nTotal Sale: ₹${s.totalSale} | Profit: ₹${s.totalProfit} | Best: ${s.bestMonth?.label} (₹${s.bestMonth?.sale})`).join('\n\n')
    const msg = `📊 *SHOP-WISE PROFIT GRAPH*\nLast ${monthsBack} Months\n----------------------\n${lines}\n----------------------\n*TOTAL Sale: ₹${totalAllSale} | Profit: ₹${totalAllProfit}*\n\nThank You 🙏`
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
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📊 Shop-wise Profit Graph</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kaunsi Dukaan Kab Zyada Kama Rahi Hai - Graph me Dekho</p>
        </div>
        <button onClick={shareGraph} style={{ background: '#25D366', color: '#fff', padding: '10px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share Graph</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
        <button onClick={() => setMonthsBack(3)} style={{ padding: '10px 16px', borderRadius: 20, border: '1px solid #ddd', background: monthsBack === 3 ? '#0f172a' : '#fff', color: monthsBack === 3 ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Last 3 Months</button>
        <button onClick={() => setMonthsBack(6)} style={{ padding: '10px 16px', borderRadius: 20, border: '1px solid #ddd', background: monthsBack === 6 ? '#0f172a' : '#fff', color: monthsBack === 6 ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Last 6 Months</button>
        <button onClick={() => setMonthsBack(12)} style={{ padding: '10px 16px', borderRadius: 20, border: '1px solid #ddd', background: monthsBack === 12 ? '#0f172a' : '#fff', color: monthsBack === 12 ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Last 12 Months</button>
      </div>

      {perShopMonth.length > 0 && (
        <div style={{ background: 'linear-gradient(135deg,#16a34a,#15803d)', color: '#fff', padding: 18, borderRadius: 16, marginTop: 14 }}>
          <small style={{ opacity: 0.9 }}>🏆 IS MAHINE KA WINNER + TOTAL</small>
          <h2 style={{ margin: '6px 0 2px' }}>🏪 {thisMonthWinner?.shop_name} - Is Mahine ₹{thisMonthWinner?.rows.find((r: any) => r.key === thisMonthKey)?.sale || 0} Sale</h2>
          <p style={{ margin: 0, fontSize: 13, opacity: 0.9 }}>Total - {monthsBack} Mahine me Sab Dukaan Milake Sale ₹{totalAllSale} • Profit ₹{totalAllProfit} • Best Dukaan: {perShopMonth[0]?.shop_name} (₹{perShopMonth[0]?.totalSale})</p>
        </div>
      )}

      <div style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 14 }}>
        <h3 style={{ margin: '0 0 4px' }}>📈 Month-wise Sale - Har Dukaan ka Bar</h3>
        <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Lamba Bar = Zyada Sale • Har Color Ek Dukaan Hai</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {perShopMonth.map((s: any) => <span key={s.id} style={{ fontSize: 12, fontWeight: 'bold' }}><span style={{ display: 'inline-block', width: 12, height: 12, background: s.color, borderRadius: 3, verticalAlign: 'middle', marginRight: 4 }}></span>{s.shop_name}</span>)}
        </div>
        {months.map((m: any) => (
          <div key={m.key} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>{m.label}</b><span style={{ color: '#64748b' }}>Total ₹{perShopMonth.reduce((a: number, s: any) => a + (s.rows.find((r: any) => r.key === m.key)?.sale || 0), 0)}</span></div>
            {perShopMonth.map((s: any) => {
              const row = s.rows.find((r: any) => r.key === m.key)
              return (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                  <span style={{ width: 90, fontSize: 11, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.shop_name}</span>
                  <div style={{ flex: 1, height: 18, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden' }}>
                    <div style={{ width: `${(row.sale / maxSale) * 100}%`, background: s.color, height: '100%', minWidth: row.sale > 0 ? 20 : 0, display: 'flex', alignItems: 'center', paddingLeft: 6, fontSize: 10, color: '#fff', fontWeight: 'bold' }}>{row.sale > 0 ? `₹${row.sale}` : ''}</div>
                  </div>
                  <span style={{ width: 80, fontSize: 11, textAlign: 'right', color: row.profit >= 0 ? '#16a34a' : '#dc2626' }}>Profit ₹{row.profit}</span>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <h3 style={{ margin: '18px 0 10px' }}>🏪 Har Dukaan ka Detail - Last {monthsBack} Months</h3>
      {perShopMonth.map((s: any) => (
        <div key={s.id} style={{ background: '#fff', padding: 16, borderRadius: 14, marginBottom: 12, borderLeft: `6px solid ${s.color}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', flexWrap: 'wrap', gap: 8 }}>
            <div><b style={{ fontSize: 18 }}>🏪 {s.shop_name}</b> <span style={{ background: '#f1f5f9', fontSize: 11, padding: '3px 8px', borderRadius: 20 }}>{s.shop_type}</span><br /><small style={{ color: '#64748b' }}>Total Sale ₹{s.totalSale} • Expense ₹{s.totalExp} • Profit ₹{s.totalProfit} • Best Month: {s.bestMonth?.label} (₹{s.bestMonth?.sale})</small></div>
            <button onClick={() => goToShop(s.shop_name, s.id)} style={{ background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>Open Shop →</button>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 12, alignItems: 'flex-end', height: 80 }}>
            {s.rows.map((r: any) => (
              <div key={r.key} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 'bold', color: r.profit >= 0 ? '#16a34a' : '#dc2626' }}>{r.sale > 0 ? `₹${r.sale}` : '-'}</div>
                <div style={{ height: `${(r.sale / maxSale) * 60 + (r.sale > 0 ? 4 : 0)}px`, background: s.color, borderRadius: '6px 6px 0 0', opacity: r.sale > 0 ? 1 : 0.2, marginTop: 4 }}></div>
                <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>{r.label}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {s.rows.map((r: any) => <span key={r.key} style={{ fontSize: 11, background: '#f8fafc', padding: '4px 8px', borderRadius: 20 }}>{r.label}: Sale ₹{r.sale} • Profit ₹{r.profit}</span>)}
          </div>
        </div>
      ))}

      {perShopMonth.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8', background: '#fff', padding: 20, borderRadius: 12 }}>Koi Dukaan nahi hai. My Shops se Dukaan banao.</p>}

      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12, marginTop: 12, fontSize: 12, color: '#92400e', lineHeight: 1.6 }}>
        <b>💡 Kaise Padhna hai:</b><br />
        - <b>Lamba Bar = Zyada Sale</b> - Is mahine kaunsi dukaan aage hai, ek nazar me pata chalega<br />
        - <b>Best Month</b> - Us dukaan ka sabse achha mahina kaunsa tha<br />
        - <b>Winner</b> - Is mahine sabse zyada Sale wali dukaan upar Green Card me
      </div>
    </div>
  )
}
