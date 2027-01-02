'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature, getEffectiveOwnerId, logKaam } from '../../lib/shop'
import { istMonth, istDate, aajIST, mahinaIST, tareekhSave, dikhaoTareekh } from '../../lib/ist'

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
const isDrawing = (c: string) => (c || '').toLowerCase().includes('drawing')
const isPurchase = (c: string) => (c || '').toLowerCase().includes('purchase')
const saafTitle = (t: string) => (t || '').replace(/\s*\[P:[^\]]*\]\s*$/, '').replace(/\s*\(UPI\)\s*$/i, '').trim()
const supplierSeAayi = (t: string) => /\[P:[^\]]+\]/.test(t || '')
const upiSeDiya = (t: string) => /\(upi\)\s*$/i.test((t || '').trim()) || /\bupi\b/i.test(t || '')

export default function Kharcha() {
  const [expenses, setExpenses] = useState<any[]>([])
  const [month, setMonth] = useState(() => mahinaIST())
  const [shopName, setShopName] = useState('My Shop')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [payMode, setPayMode] = useState<'cash' | 'upi'>('cash')
  const [kharchaDate, setKharchaDate] = useState(aajIST())
  const [showAdd, setShowAdd] = useState(false)
  const [search, setSearch] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const [busy, setBusy] = useState(false)

  async function load() {
    const chk: any = await checkFeature('profit')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Ye Feature Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    setShopName(getCurrentShopName())
    const { data } = await supabase.from('expenses').select('*').eq('shop_id', getCurrentShopId()).order('created_at', { ascending: false })
    setExpenses(data || [])
  }
  useEffect(() => { load() }, [])

  const monthAll = expenses.filter((x: any) => x.created_at && istMonth(x.created_at) === month)
  const monthExp = monthAll.filter((x: any) => !isPurchase(x.category))
  const monthPurchase = monthAll.filter((x: any) => isPurchase(x.category))
  const purchaseTotal = monthPurchase.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const asliRows = monthExp.filter((x: any) => !isDrawing(x.category))
  const asliKharcha = asliRows.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const asliUpi = asliRows.filter((x: any) => upiSeDiya(x.title)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const drawing = monthExp.filter((x: any) => isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const aaj = aajIST()
  const aajRows = expenses.filter((x: any) => x.created_at && istDate(x.created_at) === aaj && !isPurchase(x.category) && !isDrawing(x.category))
  const aajKharcha = aajRows.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const aajUpi = aajRows.filter((x: any) => upiSeDiya(x.title)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const byCat: any = {}
  monthExp.forEach((e: any) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount) })
  const catList = Object.entries(byCat).sort((a: any, b: any) => b[1] - a[1])
  const maxCat = Math.max(...catList.map((x: any) => Number(x[1])), 1)

  const filtered = monthAll.filter((x: any) =>
    saafTitle(x.title).toLowerCase().includes(search.toLowerCase()) ||
    (x.category || '').toLowerCase().includes(search.toLowerCase())
  )

  async function addKharcha() {
    if (busy) return
    if (!title.trim() || !amount) return alert('Kharcha kis ka hai aur kitna hai, dono daalo')
    if (Number(amount) <= 0) return alert('Amount 0 se zyada likho')
    if (supplierSeAayi(title)) return alert('⚠️ Naam me [P:...] wala nishan mat likho.\n\nYe nishan Supplier wali Purchase ka hai, aisi line yaha se delete nahi hoti. Naam saada likh do.')
    if (kharchaDate > aajIST()) return alert('⚠️ Tareekh aane wale din ki hai.')
    setBusy(true)
    try {
      const ownerId = await getEffectiveOwnerId()
      const naam = saafTitle(title.trim()) + (payMode === 'upi' ? ' (UPI)' : '')
      const { error } = await supabase.from('expenses').insert([{
        title: naam, category, amount: Number(amount),
        shop_id: getCurrentShopId(), owner_id: ownerId,
        created_at: tareekhSave(kharchaDate),
      }])
      if (error) return alert(error.message)
      logKaam(isDrawing(category) ? '🏠 Ghar Ke Liye Nikala' : '🧾 Kharcha Joda', `${saafTitle(title.trim())} - ${category} - ₹${Number(amount).toLocaleString('en-IN')} - ${payMode === 'upi' ? 'UPI' : 'Cash'}${kharchaDate !== aajIST() ? ` - Tareekh ${kharchaDate}` : ''}`)
      setTitle(''); setAmount(''); setPayMode('cash'); setKharchaDate(aajIST()); setShowAdd(false)
      alert(isDrawing(category) ? '✅ Save ho gaya - Ye Profit me nahi katega' : `✅ Kharcha save ho gaya - Profit me kat jayega${payMode === 'upi' ? '\n📱 UPI se diya hai, galle me kam nahi dikhega' : ''}`)
      load()
    } finally { setBusy(false) }
  }

  async function delKharcha(e: any) {
    if (busy) return
    if (supplierSeAayi(e.title)) {
      return alert(`⚠️ "${saafTitle(e.title)}" Supplier page se aayi hai, yaha se delete nahi hogi.\n\nYaha se hataya toh Profit se hat jayegi par Supplier ka dena pada rahega aur stock bhi nahi ghatega. Supplier page par jaake wahi Purchase delete karo, teeno jagah se hat jayegi.`)
    }
    if (isPurchase(e.category) && !confirm(`⚠️ "${saafTitle(e.title)}" maal kharidne ki line hai.\n\nDelete karne se Profit badal jayega par stock waisa hi rahega. Pakka delete karna hai?`)) return
    if (!isPurchase(e.category) && !confirm(`"${saafTitle(e.title)}" delete kar de?\nProfit ka hisaab bhi badal jayega.`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('expenses').delete().eq('id', e.id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      logKaam('🗑️ Kharcha Hataya', `${saafTitle(e.title)} - ${e.category} - ₹${Number(e.amount).toLocaleString('en-IN')} - ${dikhaoTareekh(e.created_at)}`)
      load()
    } finally { setBusy(false) }
  }

  const monthLabel = new Date(month + '-01T12:00:00+05:30').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  if (checking) return <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}><div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div></div>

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
    <div className="k-page">
      <style>{`
        * { box-sizing: border-box; } body { margin: 0; background: #eef2f7; }
        .k-page { width: 100%; max-width: 1280px; margin: 0 auto; padding: 16px; font-family: system-ui; }
        .k-input { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #ddd; background: #fff; }
        .k-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
        .k-layout { display: grid; grid-template-columns: 1fr; gap: 14px; margin-top: 14px; align-items: start; }
        .form-2 { display: grid; grid-template-columns: 1fr; gap: 8px; }
        .guide-step { display:flex; gap:10px; padding:8px 0; border-bottom:1px solid #f1f5f9; }
        .guide-num { background:#ea580c; color:#fff; width:26px; height:26px; min-width:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:bold; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        .anim { animation: fadeUp 0.35s ease; }
        @media (min-width: 600px) { .form-2 { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 768px) { .k-page { padding: 24px; } .k-stats { grid-template-columns: repeat(4, 1fr); } }
        @media (min-width: 1024px) { .k-page { padding: 28px 32px; } .k-layout { grid-template-columns: 420px 1fr; gap: 20px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>💸 Kharcha - {shopName}</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kiraya, bijli, tankhwah - ye Profit me katega. Profit page se daala kharcha bhi yahi dikhega.</p>
        </div>
        <input type="month" value={month} max={mahinaIST()} onChange={e => setMonth(e.target.value)} className="k-input" style={{ width: 'auto' }} />
      </div>

      <div className="k-stats">
        <div className="anim" style={{ background: '#fff7ed', border: '1px solid #fed7aa', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>💸 {monthLabel} ka Kharcha</small>
          <h2 style={{ margin: '4px 0 0', color: '#ea580c' }}>₹{asliKharcha.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Profit me itna katega • Cash ₹{(asliKharcha - asliUpi).toLocaleString('en-IN')} + UPI ₹{asliUpi.toLocaleString('en-IN')}</small>
        </div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>📅 Aaj ka Kharcha</small>
          <h2 style={{ margin: '4px 0 0' }}>₹{aajKharcha.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Cash ₹{(aajKharcha - aajUpi).toLocaleString('en-IN')} + UPI ₹{aajUpi.toLocaleString('en-IN')}</small>
        </div>
        <div className="anim" style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>📦 Maal Kharida (Purchase)</small>
          <h2 style={{ margin: '4px 0 0', color: '#7c3aed' }}>₹{purchaseTotal.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Ye kharcha nahi, laagat me katega</small>
        </div>
        <div className="anim" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>🏠 Ghar ke liye Nikala</small>
          <h2 style={{ margin: '4px 0 0', color: '#92400e' }}>₹{drawing.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Ye kharcha nahi, Profit me nahi katega</small>
        </div>
      </div>

      {purchaseTotal > 0 && (
        <div className="anim" style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: 13, borderRadius: 12, marginTop: 12, fontSize: 12.5, color: '#5b21b6', lineHeight: 1.65 }}>
          📦 Neeche list me <b>baingani rang</b> wali line maal kharidne ki hai, Supplier page se aayi hai. Ye kharche ke jod me nahi gini gayi hai, kyunki maal jab bikega tab laagat me katega. Galat hai toh Supplier page se delete karo, yaha se nahi hogi.
        </div>
      )}

      <button onClick={() => setShowAdd(!showAdd)} style={{ width: '100%', marginTop: 12, background: showAdd ? '#64748b' : '#dc2626', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>
        {showAdd ? '❌ Band Karo' : '➕ Kharcha Daalo'}
      </button>

      {showAdd && (
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 10, display: 'grid', gap: 8 }}>
          <select className="k-input" value={category} onChange={e => setCategory(e.target.value)}>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          {isDrawing(category) && <p style={{ margin: 0, fontSize: 12.5, color: '#92400e', background: '#fffbeb', padding: '9px 11px', borderRadius: 9 }}>🏠 Ghar ke liye nikala paisa kharcha nahi hai, isliye Profit me nahi katega. Sirf galla me kam dikhega.</p>}
          <div className="form-2">
            <input className="k-input" placeholder="Kharcha kis ka hai? Ex: Dukaan Kiraya" value={title} onChange={e => setTitle(e.target.value)} />
            <input className="k-input" type="number" placeholder="Amount ₹" value={amount} onChange={e => setAmount(e.target.value)} />
          </div>
          <div>
            <small style={{ color: '#64748b', fontWeight: 'bold' }}>💰 Paisa kaise diya</small>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button onClick={() => setPayMode('cash')} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', background: payMode === 'cash' ? '#16a34a' : '#f1f5f9', color: payMode === 'cash' ? '#fff' : '#0f172a' }}>💵 Cash - Galle se</button>
              <button onClick={() => setPayMode('upi')} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', background: payMode === 'upi' ? '#0284c7' : '#f1f5f9', color: payMode === 'upi' ? '#fff' : '#0f172a' }}>📱 UPI - Bank se</button>
            </div>
            <small style={{ color: '#94a3b8' }}>UPI chuna toh Cash Milan me galla kam nahi dikhega.</small>
          </div>
          <div>
            <small style={{ color: '#64748b', fontWeight: 'bold' }}>📅 Kharcha kis din ka hai</small>
            <input className="k-input" type="date" value={kharchaDate} max={aajIST()} onChange={e => setKharchaDate(e.target.value)} style={{ marginTop: 4 }} />
            <small style={{ color: '#94a3b8' }}>Purana kharcha aaj daal rahe ho toh usi din ki tareekh chuno, warna is mahine ka munafa bigdega.</small>
          </div>
          <button onClick={addKharcha} disabled={busy} style={{ background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Save ho raha hai...' : '✅ Save Karo'}</button>
          <p style={{ margin: 0, fontSize: 11.5, color: '#94a3b8' }}>📦 Maal kharidna yaha mat daalo. Wo Supplier page se daalo, waha kis ko kitna dena hai wo bhi dikhega.</p>
        </div>
      )}

      <div className="k-layout">
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 12px' }}>📊 Kaha Gaya Paisa</h3>
          {catList.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>Is mahine koi kharcha nahi dala.</p>}
          {catList.map(([cat, amt]: any) => (
            <div key={cat} style={{ marginBottom: 11 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, gap: 8 }}>
                <span>{cat}</span><b>₹{Number(amt).toLocaleString('en-IN')}</b>
              </div>
              <div style={{ height: 8, background: '#f1f5f9', borderRadius: 10, overflow: 'hidden', marginTop: 4 }}>
                <div style={{ width: `${(Number(amt) / maxCat) * 100}%`, height: '100%', background: isDrawing(cat) ? '#f59e0b' : '#ea580c' }}></div>
              </div>
            </div>
          ))}
          {purchaseTotal > 0 && (
            <p style={{ fontSize: 12, color: '#7c3aed', margin: '10px 0 0', lineHeight: 1.6 }}>📦 Maal kharida ₹{purchaseTotal.toLocaleString('en-IN')} is graph me nahi hai, kyunki wo kharcha nahi hai.</p>
          )}
        </div>

        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>🧾 {monthLabel} ki List ({filtered.length})</h3>
          <input className="k-input" placeholder="🔍 Dhoondho - Kiraya, Bijli, Purchase..." value={search} onChange={e => setSearch(e.target.value)} />
          {filtered.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Kuch nahi mila.</p>}
          {filtered.map((e: any) => {
            const pur = isPurchase(e.category)
            const upi = upiSeDiya(e.title)
            return (
              <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '11px 8px', borderBottom: '1px solid #f1f5f9', background: pur ? '#f5f3ff' : 'transparent', borderRadius: pur ? 8 : 0 }}>
                <div style={{ minWidth: 0 }}>
                  <b>{pur ? '📦 ' : ''}{saafTitle(e.title)}{upi ? ' 📱' : ''}</b>
                  <br /><small style={{ color: pur ? '#7c3aed' : '#64748b' }}>{e.category} • {dikhaoTareekh(e.created_at)}{pur ? ' • Laagat me katega' : ''}{upi ? ' • UPI se diya' : ''}</small>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                  <b style={{ color: pur ? '#7c3aed' : isDrawing(e.category) ? '#92400e' : '#dc2626' }}>-₹{Number(e.amount).toLocaleString('en-IN')}</b>
                  <button onClick={() => delKharcha(e)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🗑️</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <button onClick={() => setShowGuide(!showGuide)} style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Kharcha Aur Profit Ka Rishta ▼'}
      </button>

      {showGuide && (
        <div className="anim" style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Kharcha - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Dukaan chalane me jo paisa gaya, wo yaha likho.</p>

          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>➕ Kharcha Daalo</b> dabao, category chuno, kis ka hai likho, kitna hai likho, <b>Cash ya UPI</b> chuno aur <b>tareekh</b> dekho. Save karte hi Profit page par munafa utna kam ho jayega.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📱 UPI se diya</b> hai toh UPI wala button dabao. List me us par 📱 ka nishan aayega aur Cash Milan me galla kam nahi dikhega, kyunki paisa bank se gaya hai.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Profit page wala Add Kharcha aur ye page ek hi hai.</b> Dono ek hi jagah likhte hai aur dono ki category bhi ek jaisi hai. Profit se daala toh yaha dikhega, yaha se daala toh Profit me katega. Ek hi kharcha dono jagah mat daalna.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📅 Tareekh</b> aaj ki apne aap aayegi. Purana kharcha aaj daal rahe ho toh usi din ki tareekh chuno, warna is mahine ka munafa kam aur purane mahine ka zyada dikhega. Saara hisaab India ke time se hota hai.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📦 Baingani line</b> maal kharidne ki hai, Supplier page se aayi hai. Wo list me dikhegi par kharche ke jod me nahi gini jayegi, kyunki maal jab bikega tab laagat me katega.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🏠 Ghar ke liye nikala</b> paisa kharcha nahi hai. Wo Profit me nahi katega, sirf galla kam dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar chaar dabbe hai: <b>mahine ka kharcha</b>, <b>aaj ka kharcha</b>, <b>maal kharida</b> aur <b>ghar ke liye nikala</b>. Pehle do me Cash aur UPI alag likha aayega. Neeche graph batata hai paisa sabse zyada kaha gaya.</div></div>
          <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar <b>mahina badal ke</b> purana kharcha dekh sakte ho. List ke upar dhoondh bhi sakte ho.</div></div>
          <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Galat kharcha dal diya toh 🗑️ se delete kar do. <b>Baingani Purchase line yaha se delete nahi hogi</b>, app rok dega. Use Supplier page se delete karo, waha se stock aur dena bhi theek hoga.</div></div>

          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Teen baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Ek kharcha <b>ek hi jagah</b> daalo, Profit par ya yaha.<br />
              2. Purana kharcha hai toh <b>tareekh</b> usi din ki daalo.<br />
              3. Maal kharidna <b>Supplier page</b> se daalo, yaha nahi.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
