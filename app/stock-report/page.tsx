'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'
import { istDate, aajIST } from '../../lib/ist'

export default function StockReport() {
  const [ledger, setLedger] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'custom' | 'all'>('today')
  const [customDate, setCustomDate] = useState(() => aajIST())
  const [search, setSearch] = useState('')
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [showGuide, setShowGuide] = useState(false)
  const [showAllFaltu, setShowAllFaltu] = useState(false)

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
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const [l, p] = await Promise.all([
      supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false }).limit(5000),
      supabase.from('products').select('*').eq('shop_id', shopId).order('name'),
    ])
    setLedger(l.data || []); setProducts(p.data || [])
  }
  useEffect(() => { load() }, [])

  function getDateStr(offset: number) {
    const d = new Date(aajIST() + 'T12:00:00+05:30')
    d.setDate(d.getDate() + offset)
    return istDate(d)
  }
  const targetDate = mode === 'today' ? getDateStr(0) : mode === 'yesterday' ? getDateStr(-1) : customDate
  const dayRows = mode === 'all' ? ledger : ledger.filter((x: any) => x.created_at && istDate(x.created_at) === targetDate)
  const pichle30 = getDateStr(-29)
  const rows30 = ledger.filter((x: any) => x.created_at && istDate(x.created_at) >= pichle30)

  const noteOf = (r: any) => String(r.note || '').trim().toLowerCase()
  function isUlta(r: any) { const n = noteOf(r); return n.startsWith('cancel') || n.startsWith('return') }
  function isBill(r: any) { return !isUlta(r) && noteOf(r).includes('bill') }
  // ⭐ BADLA - Cash Bill se shuru ho toh cash, aage UPI likha ho tab bhi.
  // Pehle Cash+UPI ka cash hissa UPI me gin jata tha aur bikri do baar judti thi.
  function isUpiBill(r: any) { return r.type === 'jama' && noteOf(r).startsWith('upi bill') }
  function isCashBill(r: any) { return r.type === 'jama' && noteOf(r).includes('cash bill') && !isUlta(r) }
  function isCreditBill(r: any) { return r.type === 'udhaar' && isBill(r) }
  // ⭐ NAYA - Cash+UPI wala bill, cash hissa aur UPI hissa alag alag
  function isCashUpiCash(r: any) { return isCashBill(r) && noteOf(r).includes('(partial)') }
  function isCashUpiUpi(r: any) { return isCreditBill(r) && noteOf(r).includes('cash+upi') }

  function parseItems(rows: any[]) {
    const map: any = {}
    const addToMap = (name: string, qty: number, row: any, sign = 1) => {
      if (!name || !qty) return
      if (!map[name]) map[name] = { name, qty: 0, bills: 0, cashQty: 0, upiQty: 0, creditQty: 0, wapasQty: 0 }
      // ⭐ BADLA - Cash+UPI ke cash hisse se sirf Cash ginti badhegi,
      // kul ginti aur bill ek hi baar, UPI wali line se.
      if (sign > 0 && isCashUpiCash(row)) { map[name].cashQty += qty; return }
      map[name].qty += qty * sign
      if (sign > 0) map[name].bills += 1
      if (sign < 0) map[name].wapasQty += qty
      if (sign > 0 && isCashBill(row)) map[name].cashQty += qty
      if (sign > 0 && (isUpiBill(row) || isCashUpiUpi(row))) map[name].upiQty += qty
      if (sign > 0 && isCreditBill(row) && !isCashUpiUpi(row)) map[name].creditQty += qty
    }
    const prodNames = products.map((p: any) => p.name).filter(Boolean).sort((a: string, b: string) => b.length - a.length)

    rows.forEach((row: any) => {
      const ulta = isUlta(row)
      if (!isBill(row) && !ulta) return
      const sign = ulta ? -1 : 1
      let after = row.note || ''
      after = after.replace(/^.*?bill(?:\s*\([^)]*\))?\s*-\s*/i, '')
      after = after.replace(/^(cancel|return)[^-]*-\s*/i, '')
      after = after.split('(Total')[0].split('(Discount')[0].trim()

      let rest = after
      let matchedAny = false
      let guard = 0
      while (rest.trim() && guard < 50) {
        guard++
        let found: any = null
        for (const pname of prodNames) {
          const esc = pname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const re = new RegExp(`(^|,\\s*)${esc}\\s+x([\\d.]+)(?:\\s*@₹[\\d.]+(?:\\s*\\(asli ₹[\\d.]+\\))?)?`, 'i')
          const m = rest.match(re)
          if (m) { found = { pname, qty: Number(m[2]), match: m[0] }; break }
        }
        if (!found) break
        addToMap(found.pname, found.qty, row, sign)
        matchedAny = true
        rest = rest.replace(found.match, ',')
      }
      if (matchedAny) {
        rest.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((part: string) => {
          const m = part.match(/^(.*)\s+x([\d.]+)(?:\s*@₹[\d.]+(?:\s*\(asli ₹[\d.]+\))?)?$/)
          if (m && !prodNames.includes(m[1].trim())) addToMap(m[1].trim(), Number(m[2]), row, sign)
        })
        return
      }
      after.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((part: string) => {
        const m = part.match(/^(.*)\s+x([\d.]+)(?:\s*@₹[\d.]+(?:\s*\(asli ₹[\d.]+\))?)?$/)
        if (m) addToMap(m[1].trim(), Number(m[2]), row, sign)
      })
    })
    return (Object.values(map) as any[]).filter((x: any) => x.qty !== 0 || x.wapasQty > 0)
  }

  const soldItems = parseItems(dayRows).sort((a: any, b: any) => b.qty - a.qty)
  const totalQtySold = Math.round(soldItems.reduce((a: number, b: any) => a + b.qty, 0) * 100) / 100
  const sumAmt = (rows: any[]) => rows.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const cashRevenue = sumAmt(dayRows.filter(isCashBill))
  const upiRevenue = sumAmt(dayRows.filter(isUpiBill))
  const creditRevenue = sumAmt(dayRows.filter(isCreditBill))
  const cancelCredit = sumAmt(dayRows.filter((x: any) => noteOf(x).startsWith('cancel jama')))
  const returnCredit = sumAmt(dayRows.filter((x: any) => noteOf(x).startsWith('return jama')))
  const ultaCash = sumAmt(dayRows.filter((x: any) => isUlta(x) && Number(x.amount) < 0))
  const totalRevenue = cashRevenue + upiRevenue + creditRevenue - cancelCredit - returnCredit + ultaCash
  const oldCollection = sumAmt(dayRows.filter((x: any) => x.type === 'jama' && !isBill(x) && !isUlta(x)))
  const filteredSold = soldItems.filter((x: any) => x.name.toLowerCase().includes(search.toLowerCase()))

  const lowItems = products.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  const outItems = products.filter((p: any) => Number(p.stock) <= 0)

  const pehlaBill = ledger.filter(isBill).map((x: any) => istDate(x.created_at)).sort()[0]
  const dataDin = pehlaBill
    ? Math.min(30, Math.max(1, Math.round((new Date(aajIST()).getTime() - new Date(pehlaBill).getTime()) / 86400000) + 1))
    : 30
  const sold30: any = {}
  parseItems(rows30).forEach((x: any) => { sold30[x.name] = Math.max(0, x.qty) })

  const stockHisaab = products
    .filter((p: any) => Number(p.stock) > 0)
    .map((p: any) => {
      const stock = Number(p.stock)
      const bika30 = sold30[p.name] || 0
      const umar = p.created_at
        ? Math.max(1, Math.round((new Date(aajIST()).getTime() - new Date(istDate(p.created_at)).getTime()) / 86400000) + 1)
        : dataDin
      const hisaabDin = Math.min(dataDin, umar)
      const rozBikri = bika30 / hisaabDin
      const dinKaStock = rozBikri > 0 ? stock / rozBikri : 9999
      const kharid = Number(p.buy_price || 0)
      const faltuQty = rozBikri > 0 ? Math.max(0, stock - rozBikri * 30) : stock
      const faltuPaisa = Math.round(faltuQty * kharid)
      const mangao = Math.max(0, Math.ceil(rozBikri * 15 - stock))
      const halat = umar < 15 ? 'theek'
        : bika30 === 0 ? 'dead'
        : dinKaStock > 60 ? 'laal'
        : dinKaStock > 30 ? 'peela'
        : 'theek'
      return { ...p, stock, bika30, rozBikri, dinKaStock, faltuQty, faltuPaisa, mangao, halat, umar, hisaabDin }
    })

  const faltuItems = stockHisaab
    .filter((x: any) => x.halat !== 'theek')
    .sort((a: any, b: any) => b.faltuPaisa - a.faltuPaisa)
  const faltuPaisaKul = faltuItems.reduce((a: number, b: any) => a + b.faltuPaisa, 0)
  const deadItems = faltuItems.filter((x: any) => x.halat === 'dead')
  const dikhneWaleFaltu = (showAllFaltu ? faltuItems : faltuItems.slice(0, 10))
    .filter((x: any) => x.name.toLowerCase().includes(search.toLowerCase()))

  const fmtDate = mode === 'all' ? 'All Time' : new Date(targetDate + 'T12:00:00+05:30').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const paisa = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
  const gol = (n: number) => Math.round(n * 100) / 100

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

  return (
    <div className="page-wrap">
      <style>{`
        *{box-sizing:border-box} body{margin:0;background:#eef2f7}
        .page-wrap{min-height:100vh;width:100%;max-width:1280px;margin:0 auto;padding:16px;font-family:system-ui}
        @keyframes fadeUp{from{opacity:0;transform:translateY(15px)}to{opacity:1;transform:translateY(0)}}
        .anim{animation:fadeUp .4s ease}
        .tab{cursor:pointer;padding:11px 18px;border-radius:20px;border:1px solid #ddd;background:#fff;font-weight:bold;font-family:inherit;transition:all .18s ease}
        .tab:hover{transform:translateY(-2px);box-shadow:0 8px 18px rgba(15,23,42,.15)}
        .tab.active{background:#0f172a;color:#fff;border-color:#0f172a}
        .input{width:100%;padding:12px;border-radius:10px;border:1px solid #ddd;outline:none;font-size:14px;background:#fff;font-family:inherit}
        .input:focus{border-color:#16a34a;box-shadow:0 0 0 3px rgba(22,163,74,.18)}
        .top-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
        .card{background:#fff;padding:16px;border-radius:14px;box-shadow:0 4px 14px rgba(15,23,42,.06)}
        .line{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid #f1f5f9;flex-wrap:wrap}
        .pill{display:inline-block;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:bold}
        .guide-step{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #f1f5f9}
        .guide-num{background:#0f172a;color:#fff;width:26px;height:26px;min-width:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:bold}
        @media(min-width:768px){.page-wrap{padding:24px}.top-stats{grid-template-columns:repeat(4,1fr)}}
        @media(min-width:1024px){.page-wrap{padding:32px}}
        @media(max-width:380px){.page-wrap{padding:10px}.tab{padding:9px 13px;font-size:13px}}
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📦 Stock Report - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kaunsa saaman kitna bika, aur kitna faltu pada hai jisme paisa fasa hai</p>

      <div className="anim" style={{ marginTop: 16, borderRadius: 16, padding: 16, color: '#fff', background: faltuItems.length ? 'linear-gradient(135deg,#9a3412,#ea580c)' : 'linear-gradient(135deg,#14532d,#16a34a)', boxShadow: '0 14px 30px rgba(15,23,42,.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <small style={{ opacity: 0.9, fontWeight: 'bold' }}>{faltuItems.length ? '🟠 FALTU STOCK ME FASA PAISA' : '✅ STOCK SAHI HAI'}</small>
            <h2 style={{ margin: '4px 0 0', fontSize: 30 }}>{faltuItems.length ? paisa(faltuPaisaKul) : 'Kuch faltu nahi'}</h2>
            <small style={{ opacity: 0.92 }}>
              {faltuItems.length
                ? `${faltuItems.length} items 30 din se zyada ke pade hai${deadItems.length ? ` • ${deadItems.length} toh bike hi nahi` : ''}`
                : 'Koi saaman 30 din se zyada ka nahi pada'}
            </small>
          </div>
          <div style={{ textAlign: 'right', fontSize: 12.5, opacity: 0.92 }}>
            Hisaab pichle {dataDin} din ki bikri se<br />Kharid daam par gina hai
          </div>
        </div>
      </div>

      {faltuItems.length > 0 && (
        <div className="anim card" style={{ marginTop: 12, border: '1px solid #fed7aa' }}>
          <h3 style={{ margin: '0 0 4px' }}>🟠 Ye Saaman Zyada Pada Hai — Abhi Aur Mat Mangao</h3>
          <p style={{ margin: '0 0 8px', fontSize: 12.5, color: '#64748b' }}>Sabse zyada paisa fasa wala sabse upar hai.</p>
          {dikhneWaleFaltu.map((x: any) => (
            <div key={x.id} className="line">
              <div style={{ minWidth: 0 }}>
                <b>{x.name}</b>{' '}
                <span className="pill" style={{ background: x.halat === 'peela' ? '#fef9c3' : '#fee2e2', color: x.halat === 'peela' ? '#92400e' : '#b91c1c' }}>
                  {x.halat === 'dead'
                    ? `🔴 ${x.umar} din se nahi bika`
                    : x.halat === 'laal'
                      ? `🔴 ${Math.round(x.dinKaStock)} din ka pada hai`
                      : `🟡 ${Math.round(x.dinKaStock)} din ka pada hai`}
                </span>
                <br />
                <small style={{ color: '#64748b' }}>
                  Stock {gol(x.stock)} {x.unit || 'pcs'} • Pichle {x.hisaabDin} din me bika {gol(x.bika30)} • Roz {gol(x.rozBikri)}
                  {x.buy_price ? ` • Kharid ₹${x.buy_price}` : ' • ⚠️ Kharid daam nahi bhara'}
                </small>
                <br />
                <small style={{ color: '#9a3412', fontWeight: 'bold' }}>
                  {x.halat === 'dead'
                    ? 'Daam ghata ke nikalo ya supplier ko wapas karo'
                    : `Aur mat mangao, ${Math.max(0, Math.round(x.dinKaStock - 15))} din baad sochna`}
                </small>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <b style={{ fontSize: 18, color: '#ea580c' }}>{paisa(x.faltuPaisa)}</b>
                <div style={{ fontSize: 11, color: '#64748b' }}>{gol(x.faltuQty)} {x.unit || 'pcs'} faltu</div>
              </div>
            </div>
          ))}
          {dikhneWaleFaltu.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Search se koi faltu item nahi mila.</p>}
          {!showAllFaltu && faltuItems.length > 10 && (
            <button onClick={() => setShowAllFaltu(true)} style={{ width: '100%', marginTop: 12, background: '#fff7ed', color: '#9a3412', border: '1px solid #fed7aa', padding: 12, borderRadius: 10, fontWeight: 'bold', cursor: 'pointer' }}>
              👇 Aur {faltuItems.length - 10} Faltu Item Dikhao
            </button>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap', alignItems: 'center' }}>
        <button onClick={() => setMode('today')} className={`tab ${mode === 'today' ? 'active' : ''}`}>📅 Today</button>
        <button onClick={() => setMode('yesterday')} className={`tab ${mode === 'yesterday' ? 'active' : ''}`}>⏪ Yesterday</button>
        <button onClick={() => setMode('custom')} className={`tab ${mode === 'custom' ? 'active' : ''}`}>🗓️ Pick Date</button>
        <button onClick={() => setMode('all')} className={`tab ${mode === 'all' ? 'active' : ''}`}>♾️ All Time</button>
        {mode === 'custom' && <input type="date" value={customDate} max={aajIST()} onChange={e => setCustomDate(e.target.value)} className="input" style={{ width: 'auto' }} />}
      </div>

      <h2 style={{ margin: '16px 0 0', fontSize: 18 }}>🗓️ {fmtDate}</h2>

      <div className="top-stats">
        <div className="anim card"><small style={{ color: '#64748b' }}>Total Qty Sold</small><h2 style={{ margin: '4px 0 0' }}>{totalQtySold}</h2><small style={{ color: '#64748b' }}>Cash + UPI + Udhaar, wapas ghata ke</small></div>
        <div className="anim card"><small style={{ color: '#64748b' }}>Total Sale Revenue</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>{paisa(totalRevenue)}</h2><small style={{ color: '#64748b' }}>Cash {paisa(cashRevenue)} + UPI {paisa(upiRevenue)} + Credit {paisa(creditRevenue)}{cancelCredit + returnCredit - ultaCash > 0 ? ` - Cancel/Return ${paisa(cancelCredit + returnCredit - ultaCash)}` : ''}</small></div>
        <div className="anim card"><small style={{ color: '#64748b' }}>Items Sold</small><h2 style={{ margin: '4px 0 0' }}>{soldItems.length} types</h2><small style={{ color: '#64748b' }}>Old Collection {paisa(oldCollection)} alag hai</small></div>
        <a href="/products" style={{ textDecoration: 'none', background: lowItems.length + outItems.length > 0 ? '#dc2626' : '#0f172a', color: '#fff', padding: 16, borderRadius: 14, display: 'block' }}>
          <small style={{ opacity: 0.9 }}>⚠️ Low / Out of Stock</small>
          <h2 style={{ margin: '4px 0 0', color: '#fff' }}>{lowItems.length + outItems.length} Items → Manage →</h2>
        </a>
      </div>

      <input className="input" placeholder="🔍 Search Item..." value={search} onChange={e => setSearch(e.target.value)} style={{ marginTop: 14 }} />

      <div className="anim card" style={{ marginTop: 12 }}>
        <h3 style={{ margin: '0 0 10px' }}>🔥 Sold Items - {mode === 'all' ? 'All Time' : mode === 'today' ? 'Today' : mode === 'yesterday' ? 'Yesterday' : customDate}</h3>
        {filteredSold.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Is din koi bikri nahi. Bill wali entry hi yaha dikhegi, purana wasool nahi.</p>}
        {filteredSold.map((x: any, i: number) => {
          const prod = products.find((p: any) => p.name === x.name)
          const hisaab = stockHisaab.find((s: any) => s.name === x.name)
          const unit = prod?.unit || 'pcs'
          return (
            <div key={x.name} className="line">
              <div style={{ minWidth: 0 }}>
                <b>#{i + 1} {x.name}</b><br />
                <small style={{ color: '#64748b' }}>{x.bills} bills • Price ₹{prod?.price || '-'} • Cash {x.cashQty} {unit} • UPI {x.upiQty} {unit} • Credit {x.creditQty} {unit}{x.wapasQty > 0 ? ` • Wapas ${x.wapasQty} ${unit}` : ''}</small>
                {hisaab && hisaab.rozBikri > 0 && (
                  <><br /><small style={{ color: hisaab.halat === 'theek' ? '#16a34a' : '#ea580c', fontWeight: 'bold' }}>
                    {Math.round(hisaab.dinKaStock)} din ka stock pada hai{hisaab.mangao > 0 ? ` • ${hisaab.mangao} ${unit} aur mangao` : ' • Aur mat mangao'}
                  </small></>
                )}
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <b style={{ fontSize: 18, color: '#dc2626' }}>{gol(x.qty)} {unit} sold</b>
                <div style={{ fontSize: 11, color: '#64748b' }}>Remaining: {prod?.stock ?? '-'} {prod ? unit : ''}</div>
              </div>
            </div>
          )
        })}
      </div>
      <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 12, textAlign: 'center' }}>Stock badalna hai toh Stock page se karo, ye page sirf dikhata hai.</p>

      <button onClick={() => setShowGuide(!showGuide)} style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Report Kaise Padhe ▼'}
      </button>

      {showGuide && (
        <div className="anim card" style={{ marginTop: 12, padding: 18 }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Stock Report - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Kaunsa saaman kitna bika, aur kitna faltu pada hai.</p>

          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Sabse upar <b>narangi dabba</b> batata hai faltu stock me kul kitna paisa fasa hai. Hara hai toh samjho stock sahi hai.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Faltu ka matlab hai <b>30 din se zyada ka stock</b> pada hai. Hisaab pichle 30 din ki bikri se lagta hai, isliye jo cheez tez bikti hai uska zyada stock bhi sahi mana jayega.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🟡 Peela</b> matlab 30 din se zyada, <b>🔴 Laal</b> matlab 60 din se zyada, aur <b>nahi bika</b> matlab utne din me ek bhi nahi gaya jitne din se saaman dukaan me hai. Laal wale ko daam ghata ke nikalo ya supplier ko wapas karo.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Naya saaman <b>15 din tak</b> faltu me nahi aayega. Aaj maal laya aur kal app bole paisa fasa hai, aisa nahi hoga. 15 din baad bhi na bike toh tab dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Fasa paisa <b>kharid daam</b> par gina hai. Kisi item ka kharid daam bhara nahi hai toh uska paisa zero dikhega, Stock page par jaake bhar do.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Season wali cheez, jaise thand me heater, garmi me faltu dikhegi par woh faltu nahi hai. Use chhod ke baki par dhyan do.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Neeche din chuno: <b>Today</b>, <b>Yesterday</b>, <b>Pick Date</b> ya <b>All Time</b>. List me sabse zyada bikne wala sabse upar hoga, aur har item ke neeche likha hoga kitne din ka stock pada hai aur aur kitna mangana hai.</div></div>
          <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Cash+UPI wala bill ek hi baar gina jayega.</b> Cash hissa Cash me aur UPI hissa UPI me dikhega. Maal wapas aaya ya bill cancel hua toh ginti aur bikri dono ghat jayegi.</div></div>
          <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Purana udhaar wasool</b> bikri nahi hai, isliye is report me nahi gina jata. Upar alag se likha aayega.</div></div>
          <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar laal dabba batata hai kitna saaman <b>kam ya khatam</b> hai. Use dabane se Stock page khul jayega.</div></div>

          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Teen baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Ye report <b>bill par likhe naam</b> se banti hai. Bina bill becha maal yaha nahi dikhega, aur woh faltu me gin liya jayega.<br />
              2. Har item ka <b>kharid daam</b> bharo, warna fasa paisa kam dikhega.<br />
              3. Nayi dukaan me hisaab kam din ka hoga, 30 din pure hote hi pakka ho jayega.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
