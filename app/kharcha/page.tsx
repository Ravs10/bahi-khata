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

  const monthExp = expenses.filter((x: any) => (x.created_at || '').slice(0, 7) === month && !isPurchase(x.category))
  const asliKharcha = monthExp.filter((x: any) => !isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const drawing = monthExp.filter((x: any) => isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const aaj = new Date().toISOString().slice(0, 10)
  const aajKharcha = expenses.filter((x: any) => (x.created_at || '').slice(0, 10) === aaj && !isPurchase(x.category) && !isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const byCat: any = {}
  monthExp.forEach((e: any) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount) })
  const catList = Object.entries(byCat).sort((a: any, b: any) => b[1] - a[1])
  const maxCat = Math.max(...catList.map((x: any) => Number(x[1])), 1)

  const filtered = monthExp.filter((x: any) =>
    (x.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (x.category || '').toLowerCase().includes(search.toLowerCase())
  )

  async function addKharcha() {
    if (!title.trim() || !amount) return alert('Kharcha kis ka hai aur kitna hai, dono daalo')
    const ownerId = await getEffectiveOwnerId()
    const { error } = await supabase.from('expenses').insert([{
      title: title.trim(), category, amount: Number(amount),
      shop_id: getCurrentShopId(), owner_id: ownerId,
    }])
    if (error) return alert(error.message)
    setTitle(''); setAmount(''); setShowAdd(false)
    alert('✅ Kharcha save ho gaya - Profit me kat jayega')
    load()
  }

  async function delKharcha(id: string) {
    if (!confirm('Ye kharcha delete kar de?')) return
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
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        .anim { animation: fadeUp 0.35s ease; }
        @media (min-width: 600px) { .form-2 { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 768px) { .k-page { padding: 24px; } .k-stats { grid-template-columns: repeat(3, 1fr); } }
        @media (min-width: 1024px) { .k-page { padding: 28px 32px; } .k-layout { grid-template-columns: 420px 1fr; gap: 20px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>💸 Kharcha - {shopName}</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kiraya, bijli, tankhwah - ye Profit me katega. Maal kharidna yaha nahi, wo Supplier page par hai.</p>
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
        <div className="anim" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>🏠 Ghar ke liye Nikala</small>
          <h2 style={{ margin: '4px 0 0', color: '#92400e' }}>₹{drawing.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Ye kharcha nahi, Profit me nahi katega</small>
        </div>
      </div>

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
        </div>

        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>🧾 {monthLabel} ki List ({filtered.length})</h3>
          <input className="k-input" placeholder="🔍 Dhoondho - Kiraya, Bijli..." value={search} onChange={e => setSearch(e.target.value)} />
          {filtered.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>Kuch nahi mila.</p>}
          {filtered.map((e: any) => (
            <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '11px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ minWidth: 0 }}>
                <b>{e.title}</b>
                <br /><small style={{ color: '#64748b' }}>{e.category} • {new Date(e.created_at).toLocaleDateString('en-IN')}</small>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                <b style={{ color: isDrawing(e.category) ? '#92400e' : '#dc2626' }}>-₹{Number(e.amount).toLocaleString('en-IN')}</b>
                <button onClick={() => delKharcha(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🗑️</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
