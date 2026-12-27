'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature, getEffectiveOwnerId } from '../../lib/shop'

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

export default function Kharcha() {
  const [expenses, setExpenses] = useState<any[]>([])
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [shopName, setShopName] = useState('My Shop')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [search, setSearch] = useState('')
  const [showGuide, setShowGuide] = useState(false)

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

  // ⭐ BADLA - Purchase wali line bhi dikhegi, chhupayenge nahi
  const monthAll = expenses.filter((x: any) => (x.created_at || '').slice(0, 7) === month)
  const monthExp = monthAll.filter((x: any) => !isPurchase(x.category))
  const monthPurchase = monthAll.filter((x: any) => isPurchase(x.category))
  const purchaseTotal = monthPurchase.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const asliKharcha = monthExp.filter((x: any) => !isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const drawing = monthExp.filter((x: any) => isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  // ⭐ BADLA - Aaj ki tareekh India ke time se
  const istDate = (d: any) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d))
  const aaj = istDate(new Date())
  const aajKharcha = expenses.filter((x: any) => x.created_at && istDate(x.created_at) === aaj && !isPurchase(x.category) && !isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const byCat: any = {}
  monthExp.forEach((e: any) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount) })
  const catList = Object.entries(byCat).sort((a: any, b: any) => b[1] - a[1])
  const maxCat = Math.max(...catList.map((x: any) => Number(x[1])), 1)

  // ⭐ BADLA - List me sab dikhega, Purchase bhi
  const filtered = monthAll.filter((x: any) =>
    (x.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (x.category || '').toLowerCase().includes(search.toLowerCase())
  )

  async function addKharcha() {
    if (!title.trim() || !amount) return alert('Kharcha kis ka hai aur kitna hai, dono daalo')
    if (Number(amount) <= 0) return alert('Amount 0 se zyada likho')
    const ownerId = await getEffectiveOwnerId()
    const { error } = await supabase.from('expenses').insert([{
      title: title.trim(), category, amount: Number(amount),
      shop_id: getCurrentShopId(), owner_id: ownerId,
    }])
    if (error) return alert(error.message)
    setTitle(''); setAmount(''); setShowAdd(false)
    alert(isDrawing(category) ? '✅ Save ho gaya - Ye Profit me nahi katega' : '✅ Kharcha save ho gaya - Profit me kat jayega')
    load()
  }

  async function delKharcha(id: string, naam: string) {
    if (!confirm(`"${naam}" delete kar de?\nProfit ka hisaab bhi badal jayega.`)) return
    await supabase.from('expenses').delete().eq('id', id).eq('shop_id', getCurrentShopId())
    load()
  }

  const monthLabel = new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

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
        <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="k-input" style={{ width: 'auto' }} />
      </div>

      <div className="k-stats">
        <div className="anim" style={{ background: '#fff7ed', border: '1px solid #fed7aa', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>💸 {monthLabel} ka Kharcha</small>
          <h2 style={{ margin: '4px 0 0', color: '#ea580c' }}>₹{asliKharcha.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Profit me itna katega</small>
        </div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>📅 Aaj ka Kharcha</small>
          <h2 style={{ margin: '4px 0 0' }}>₹{aajKharcha.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Aaj jo gaya</small>
        </div>
        {/* ⭐ NAYA - Maal kharida alag dabbe me */}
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
          📦 Neeche list me <b>baingani rang</b> wali line maal kharidne ki hai. Ye Profit page ya Supplier page se aayi hogi. Ye kharche ke jod me nahi gini gayi hai, kyunki maal jab bikega tab laagat me katega. Galti se kharcha Purchase me daal diya tha toh use delete karke sahi category me dobara daal do.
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
          <button onClick={addKharcha} style={{ background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Save Karo</button>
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
            return (
              <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '11px 8px', borderBottom: '1px solid #f1f5f9', background: pur ? '#f5f3ff' : 'transparent', borderRadius: pur ? 8 : 0 }}>
                <div style={{ minWidth: 0 }}>
                  <b>{pur ? '📦 ' : ''}{e.title}</b>
                  <br /><small style={{ color: pur ? '#7c3aed' : '#64748b' }}>{e.category} • {new Date(e.created_at).toLocaleDateString('en-IN')}{pur ? ' • Laagat me katega' : ''}</small>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                  <b style={{ color: pur ? '#7c3aed' : isDrawing(e.category) ? '#92400e' : '#dc2626' }}>-₹{Number(e.amount).toLocaleString('en-IN')}</b>
                  <button onClick={() => delKharcha(e.id, e.title)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🗑️</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ⭐ NAYA - User Guide */}
      <button onClick={() => setShowGuide(!showGuide)} style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
        {showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Kharcha Aur Profit Ka Rishta ▼'}
      </button>

      {showGuide && (
        <div className="anim" style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Kharcha - Complete User Guide</h2>
          <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>Dukaan chalane me jo paisa gaya, wo yaha likho.</p>

          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>➕ Kharcha Daalo</b> dabao, category chuno, kis ka hai likho aur kitna hai likho. Save karte hi Profit page par munafa utna kam ho jayega.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Profit page wala Add Kharcha aur ye page ek hi hai.</b> Dono ek hi jagah likhte hai. Profit se daala toh yaha dikhega, yaha se daala toh Profit me katega. Ek hi kharcha dono jagah mat daalna, warna do baar kat jayega.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Ek fark hai:</b> Profit page par pehli category <b>Purchase</b> chuni hoti hai. Waha kharcha daalte waqt category badalna mat bhoolna, warna wo maal kharidna ban jayega. Yaha pehli category Rent hai aur Purchase hai hi nahi.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📦 Baingani line</b> maal kharidne ki hai. Wo list me dikhegi par kharche ke jod me nahi gini jayegi, kyunki maal jab bikega tab laagat me katega. Upar uska alag dabba hai.</div></div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🏠 Ghar ke liye nikala</b> paisa kharcha nahi hai. Wo Profit me nahi katega, sirf galla kam dikhega. Ghar ka kharcha dukaan ke munafe me mat ghusao.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar chaar dabbe hai: <b>mahine ka kharcha</b>, <b>aaj ka kharcha</b>, <b>maal kharida</b> aur <b>ghar ke liye nikala</b>. Neeche graph batata hai paisa sabse zyada kaha gaya.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar <b>mahina badal ke</b> purana kharcha dekh sakte ho. List ke upar dhoondh bhi sakte ho, jaise Kiraya likho toh sirf kiraya dikhega.</div></div>
          <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Galat daal diya toh 🗑️ se delete kar do, Profit ka hisaab bhi theek ho jayega. Category galat chuni thi toh delete karke sahi me dobara daalo.</div></div>

          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Teen baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. Ek kharcha <b>ek hi jagah</b> daalo, Profit par ya yaha.<br />
              2. Profit page par category <b>Purchase</b> se badalna mat bhoolna.<br />
              3. Maal kharidna <b>Supplier page</b> se daalo, yaha nahi.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
