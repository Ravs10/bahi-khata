'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkFeature } from '../../lib/shop'
// ⭐ NAYA - Poori app ka ek hi time niyam, India ke hisaab se
import { istMonth } from '../../lib/ist'

export default function ShopProfitGraph() {
  const [shops, setShops] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [valuations, setValuations] = useState<any[]>([])
  const [monthsBack, setMonthsBack] = useState(6)
  // ⭐ NAYA - Band Screen ke liye
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [showGuide, setShowGuide] = useState(false)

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
    const shopIds = (s || []).map((x: any) => x.id)
    const { data: l } = await supabase.from('ledger').select('*').eq('owner_id', user.id)
    const { data: e } = await supabase.from('expenses').select('*').eq('owner_id', user.id)
    // ⭐ NAYA - Pada maal bhi lao, bina iske munafa Profit page se nahi milta tha
    const { data: p } = shopIds.length ? await supabase.from('products').select('*').in('shop_id', shopIds) : { data: [] }
    const { data: v } = shopIds.length ? await supabase.from('stock_valuations').select('*').in('shop_id', shopIds) : { data: [] }
    setShops(s || []); setLedger(l || []); setExpenses(e || []); setProducts(p || []); setValuations(v || [])
  }
  useEffect(() => { load() }, [])

  const noteOf = (r: any) => String(r.note || '').trim().toLowerCase()
  function isUlta(r: any) { const n = noteOf(r); return n.startsWith('cancel') || n.startsWith('return') }
  function isBill(r: any) { return !isUlta(r) && noteOf(r).includes('bill') }
  function isCashBill(r: any) { return r.type === 'jama' && isBill(r) }
  function isCreditBill(r: any) { return r.type === 'udhaar' && isBill(r) }

  // ⭐ BADLA - Mahina Bharat ke time par, aur 31 tareekh par mahina fislega nahi
  function getMonths() {
    const arr = []
    const nowKey = istMonth(new Date())
    const [y, m] = nowKey.split('-').map(Number)
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 15))
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })
      const year = String(d.getUTCFullYear()).slice(2)
      arr.push({ key, label: `${label} '${year}` })
    }
    return arr
  }
  const months = getMonths()
  const thisMonthKey = istMonth(new Date())

  const colors = ['#16a34a', '#0284c7', '#7c3aed', '#ea580c', '#dc2626', '#eab308']
  const perShopMonth = shops.map((s: any, si: number) => {
    // ⭐ NAYA - Is mahine ka bacha maal stock se, kharid daam par
    const abhiStockValue = products.filter((p: any) => p.shop_id === s.id)
      .reduce((a: number, p: any) => a + Number(p.stock || 0) * Number(p.buy_price || 0), 0)
    const rows = months.map((m: any) => {
      const mLedger = ledger.filter((x: any) => x.shop_id === s.id && x.created_at && istMonth(x.created_at) === m.key)
      const cash = mLedger.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const cred = mLedger.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      // ⭐ NAYA - Cancel aur Return bikri se ghatenge
      const cancelCredit = mLedger.filter((x: any) => noteOf(x).startsWith('cancel jama')).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const returnCredit = mLedger.filter((x: any) => noteOf(x).startsWith('return jama')).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const ultaCash = mLedger.filter((x: any) => isUlta(x) && Number(x.amount) < 0).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const sale = cash + cred - cancelCredit - returnCredit + ultaCash
      const exp = expenses.filter((x: any) => x.shop_id === s.id && x.created_at && istMonth(x.created_at) === m.key).reduce((a: number, b: any) => a + Number(b.amount), 0)
      // ⭐ NAYA - Munafa Profit page wala: Sale - Kharcha + Bacha Maal - Shuruaat Ka Maal
      const val = valuations.find((v: any) => v.shop_id === s.id && v.month === m.key)
      const opening = Number(val?.opening_stock || 0)
      const closing = m.key === thisMonthKey ? abhiStockValue : Number(val?.closing_stock || 0)
      const stockPakka = m.key === thisMonthKey || !!val
      const profit = sale - exp + closing - opening
      return { ...m, sale, exp, profit, cash, cred, opening, closing, stockPakka }
    })
    const totalSale = rows.reduce((a: number, b: any) => a + b.sale, 0)
    const totalExp = rows.reduce((a: number, b: any) => a + b.exp, 0)
    const totalProfit = rows.reduce((a: number, b: any) => a + b.profit, 0)
    const bestMonth = rows.reduce((a: any, b: any) => b.sale > a.sale ? b : a, rows[0] || { sale: 0 })
    return { ...s, color: colors[si % colors.length], rows, totalSale, totalExp, totalProfit, bestMonth }
  }).sort((a: any, b: any) => b.totalSale - a.totalSale)

  const allSales = perShopMonth.flatMap((s: any) => s.rows.map((r: any) => r.sale))
  const maxSale = Math.max(...allSales, 1)
  const totalAllSale = perShopMonth.reduce((a: number, b: any) => a + b.totalSale, 0)
  const totalAllProfit = perShopMonth.reduce((a: number, b: any) => a + b.totalProfit, 0)

  const thisMonthWinner = perShopMonth.reduce((a: any, b: any) => {
    const aSale = a.rows.find((r: any) => r.key === thisMonthKey)?.sale || 0
    const bSale = b.rows.find((r: any) => r.key === thisMonthKey)?.sale || 0
    return bSale > aSale ? b : a
  }, perShopMonth[0])

  function shareGraph() {
    const lines = perShopMonth.map((s: any) => `🏪 ${s.shop_name}\nTotal Sale: ₹${s.totalSale.toLocaleString('en-IN')} | Profit: ₹${s.totalProfit.toLocaleString('en-IN')} | Best: ${s.bestMonth?.label} (₹${Number(s.bestMonth?.sale || 0).toLocaleString('en-IN')})`).join('\n\n')
    const msg = `📊 *SHOP-WISE PROFIT GRAPH*\nLast ${monthsBack} Months\n----------------------\n${lines}\n----------------------\n*TOTAL Sale: ₹${totalAllSale.toLocaleString('en-IN')} | Profit: ₹${totalAllProfit.toLocaleString('en-IN')}*\n\nThank You 🙏`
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
      `}</style>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📊 Shop-wise Profit Graph</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kaunsi Dukaan Kab Zyada Kama Rahi Hai - Graph me Dekho</p>
        </div>
        <button onClick={shareGraph} style={{ background: '#25D366', color: '#fff', padding: '10px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share Graph</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
        <button onClick={() => setMonthsBack(3)} style={{ padding: '10px 16px', borderRadius: 20, border: '1px solid #ddd', background: monthsBack === 3 ? '#0f172a' : '#fff', color: monthsBack === 3 ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Last 3 Months</button>
        <button onClick={() => setMonthsBack(6)} style={{ padding: '10px 16px', borderRadius: 20, border: '1px solid #ddd', background: monthsBack === 6 ? '#0f172a' : '#fff', color: monthsBack === 6 ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Last 6 Months</button>
        <button onClick={() => setMonthsBack(12)} style={{ padding: '10px 16px', borderRadius: 20, border: '1px solid #ddd', background: monthsBack === 12 ? '#0f172a' : '#fff', color: monthsBack === 12 ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Last 12 Months</button>
      </div>

      {perShopMonth.length > 0 && (
        <div style={{ background: 'linear-gradient(135deg,#16a34a,#15803d)', color: '#fff', padding: 18, borderRadius: 16, marginTop: 14 }}>
          <small style={{ opacity: 0.9 }}>🏆 IS MAHINE KA WINNER + TOTAL</small>
          <h2 style={{ margin: '6px 0 2px' }}>🏪 {thisMonthWinner?.shop_name} - Is Mahine ₹{Number(thisMonthWinner?.rows.find((r: any) => r.key === thisMonthKey)?.sale || 0).toLocaleString('en-IN')} Sale</h2>
          <p style={{ margin: 0, fontSize: 13, opacity: 0.9 }}>Total - {monthsBack} Mahine me Sab Dukaan Milake Sale ₹{totalAllSale.toLocaleString('en-IN')} • Profit ₹{totalAllProfit.toLocaleString('en-IN')} • Best Dukaan: {perShopMonth[0]?.shop_name} (₹{perShopMonth[0]?.totalSale.toLocaleString('en-IN')})</p>
        </div>
      )}

      <div style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 14 }}>
        <h3 style={{ margin: '0 0 4px' }}>📈 Month-wise Sale - Har Dukaan ka Bar</h3>
        <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b' }}>Lamba Bar = Zyada Sale • Har Color Ek Dukaan Hai • Profit me pada maal bhi gina hai</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {perShopMonth.map((s: any) => <span key={s.id} style={{ fontSize: 12, fontWeight: 'bold' }}><span style={{ display: 'inline-block', width: 12, height: 12, background: s.color, borderRadius: 3, verticalAlign: 'middle', marginRight: 4 }}></span>{s.shop_name}</span>)}
        </div>
        {months.map((m: any) => (
          <div key={m.key} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>{m.label}</b><span style={{ color: '#64748b' }}>Total ₹{perShopMonth.reduce((a: number, s: any) => a + (s.rows.find((r: any) => r.key === m.key)?.sale || 0), 0).toLocaleString('en-IN')}</span></div>
            {perShopMonth.map((s: any) => {
              const row = s.rows.find((r: any) => r.key === m.key)
              return (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                  <span style={{ width: 90, fontSize: 11, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.shop_name}</span>
                  <div style={{ flex: 1, height: 18, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden' }}>
                    <div style={{ width: `${Math.max(0, (row.sale / maxSale) * 100)}%`, background: s.color, height: '100%', minWidth: row.sale > 0 ? 20 : 0, display: 'flex', alignItems: 'center', paddingLeft: 6, fontSize: 10, color: '#fff', fontWeight: 'bold' }}>{row.sale > 0 ? `₹${row.sale.toLocaleString('en-IN')}` : ''}</div>
                  </div>
                  <span style={{ width: 96, fontSize: 11, textAlign: 'right', color: row.profit >= 0 ? '#16a34a' : '#dc2626' }}>Profit ₹{Math.round(row.profit).toLocaleString('en-IN')}{row.stockPakka ? '' : ' *'}</span>
                </div>
              )
            })}
          </div>
        ))}
        <p style={{ fontSize: 11.5, color: '#94a3b8', margin: '4px 0 0' }}>* Us mahine ka pada maal save nahi hai, isliye munafa andaza hai. Profit page par wo mahina khologe toh save ho jayega.</p>
      </div>

      <h3 style={{ margin: '18px 0 10px' }}>🏪 Har Dukaan ka Detail - Last {monthsBack} Months</h3>
      {perShopMonth.map((s: any) => (
        <div key={s.id} style={{ background: '#fff', padding: 16, borderRadius: 14, marginBottom: 12, borderLeft: `6px solid ${s.color}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', flexWrap: 'wrap', gap: 8 }}>
            <div><b style={{ fontSize: 18 }}>🏪 {s.shop_name}</b> <span style={{ background: '#f1f5f9', fontSize: 11, padding: '3px 8px', borderRadius: 20 }}>{s.shop_type}</span><br /><small style={{ color: '#64748b' }}>Total Sale ₹{s.totalSale.toLocaleString('en-IN')} • Expense ₹{s.totalExp.toLocaleString('en-IN')} • Profit ₹{Math.round(s.totalProfit).toLocaleString('en-IN')} • Best Month: {s.bestMonth?.label} (₹{Number(s.bestMonth?.sale || 0).toLocaleString('en-IN')})</small></div>
            <button onClick={() => goToShop(s.shop_name, s.id)} style={{ background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>Open Shop →</button>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 12, alignItems: 'flex-end', height: 80 }}>
            {s.rows.map((r: any) => (
              <div key={r.key} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 'bold', color: r.profit >= 0 ? '#16a34a' : '#dc2626' }}>{r.sale > 0 ? `₹${r.sale.toLocaleString('en-IN')}` : '-'}</div>
                <div style={{ height: `${Math.max(0, (r.sale / maxSale) * 60) + (r.sale > 0 ? 4 : 0)}px`, background: s.color, borderRadius: '6px 6px 0 0', opacity: r.sale > 0 ? 1 : 0.2, marginTop: 4 }}></div>
                <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>{r.label}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {s.rows.map((r: any) => <span key={r.key} style={{ fontSize: 11, background: '#f8fafc', padding: '4px 8px', borderRadius: 20 }}>{r.label}: Sale ₹{r.sale.toLocaleString('en-IN')} • Profit ₹{Math.round(r.profit).toLocaleString('en-IN')}{r.stockPakka ? '' : ' *'}</span>)}
          </div>
        </div>
      ))}

      {perShopMonth.length === 0 && <p style={{ textAlign: 'center', color: '#94a3b8', background: '#fff', padding: 20, borderRadius: 12 }}>Koi Dukaan nahi hai. My Shops se Dukaan banao.</p>}

      <button onClick={() => setShowGuide(!showGuide)} style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Graph Kaise Padhe ▼'}
      </button>

      {showGuide && (
        <div style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Shop-wise Profit Graph - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Kaunsi dukaan kab zyada kama rahi hai.</p>

          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar se <b>3, 6 ya 12 mahine</b> chuno. Mahina India ke time se gina jata hai.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Lamba bar matlab zyada bikri.</b> Har dukaan ka apna rang hai, upar rang ke saath naam likha hai.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Bar ke saamne <b>Profit</b> likha hai. Ye Profit page wala hi hisaab hai: bikri, kharcha ghata ke, aur <b>pada maal</b> jod ghata ke. Isliye maal kharidne wale mahine me ghata nahi dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Profit ke peeche <b>*</b> hai toh us mahine ka pada maal save nahi hai, munafa andaza hai. Profit page par wo mahina khol doge toh save ho jayega.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar hare dabbe me <b>is mahine ka winner</b> hai, sabse zyada bikri wali dukaan. Neeche har dukaan ka <b>Best Month</b> bhi likha hai.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Open Shop</b> dabane se wo dukaan khul jayegi. <b>💬 Share Graph</b> se hisaab WhatsApp par jayega.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Cancel aur Return bikri se ghat jata hai. Purana udhaar wasool bikri nahi hai, isliye graph me nahi aata.</div></div>

          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Do baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Kharid daam nahi bhara hai toh pada maal kam gina jayega aur munafa galat hoga.<br />
              2. Ye page sirf <b>Owner</b> ki dukaan dikhata hai.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
