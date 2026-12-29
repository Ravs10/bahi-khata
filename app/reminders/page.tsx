'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'

export default function Reminders() {
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [sent, setSent] = useState<string[]>([])
  const [filter, setFilter] = useState<'all' | 'high' | 'old'>('all')
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [showGuide, setShowGuide] = useState(false)
  const [queue, setQueue] = useState<any[]>([])
  const [queueIndex, setQueueIndex] = useState(0)

  async function load() {
    const chk: any = await checkFeature('reminder')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Reminder Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId).is('deleted_at', null).order('name')
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  const noteOf = (r: any) => String(r.note || '').trim().toLowerCase()
  function isUpiBill(r: any) { return r.type === 'jama' && noteOf(r).startsWith('upi bill') }
  function isCashBill(r: any) { return r.type === 'jama' && noteOf(r).includes('cash bill') }
  function balance(customerId: string) {
    const rows = ledger.filter((x: any) => x.customer_id === customerId)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const cashSales = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const upiSales = rows.filter((x: any) => isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const lastRow = rows[0]
    // ⭐ NAYA - Purana udhaar aakhri udhaar se gino, aakhri entry se nahi
    const lastUdhaar = rows.find((x: any) => x.type === 'udhaar')
    return { udhaar, jama, cashSales, upiSales, baki: udhaar - jama, lastDate: lastRow?.created_at, lastUdhaarDate: lastUdhaar?.created_at }
  }

  function daysSince(date: string) {
    if (!date) return 999
    const diff = Date.now() - new Date(date).getTime()
    return Math.floor(diff / (1000 * 60 * 60 * 24))
  }
  const tareekh = (d: string) => new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })

  function sendReminder(c: any, baki: number) {
    if (!c.phone) return alert('Phone number not found for ' + c.name)
    const b = balance(c.id)
    const msg = `🙏 *Namaste ${c.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nAapka *₹${baki}* ka hisab baki hai.\n\nUdhaar: ₹${b.udhaar}\nJama (Old Dues): ₹${b.jama}\n*Baki: ₹${baki}*\n${b.lastUdhaarDate ? `Aakhri Udhaar: ${tareekh(b.lastUdhaarDate)}\n` : ''}\nKripya jab time mile, dukaan pe aa kar jama kar dijiyega.\n\nDhanyavaad 🙏\n*${shopName}*`
    const phone = String(c.phone).replace(/\D/g, '').slice(-10)
    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, '_blank')
    if (!sent.includes(c.id)) setSent([...sent, c.id])
  }

  function callCustomer(c: any) {
    if (!c.phone) return alert('No phone number')
    window.open(`tel:${c.phone}`, '_self')
  }

  function sendAll() {
    const withPhone = pending.filter((c: any) => c.phone)
    if (withPhone.length === 0) return alert('Kisi ka phone number nahi hai')
    if (!confirm(`${withPhone.length} grahak ko reminder bhejna hai?\n\nWhatsApp ek ek karke khulega. Bhej ke wapas aao, Agla dabao.`)) return
    setQueue(withPhone); setQueueIndex(0)
  }

  let pending = customers.map((c: any) => {
    const b = balance(c.id)
    return { ...c, ...b, days: daysSince(b.lastUdhaarDate) }
  })
    .filter((c: any) => c.baki > 0)
    .filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()) || String(c.phone || '').includes(search))
    .sort((a: any, b: any) => b.baki - a.baki)

  if (filter === 'high') pending = pending.filter((c: any) => c.baki >= 500)
  if (filter === 'old') pending = pending.filter((c: any) => c.days >= 7)

  const totalPending = pending.reduce((a: number, b: any) => a + b.baki, 0)
  const noPhone = pending.filter((c: any) => !c.phone).length
  const totalPendingAll = customers.map((c: any) => balance(c.id)).filter((b: any) => b.baki > 0).reduce((a: number, b: any) => a + b.baki, 0)
  const pendingCountAll = customers.map((c: any) => balance(c.id)).filter((b: any) => b.baki > 0).length

  function getCardStyle(baki: number, days: number) {
    if (baki >= 1000) return { bg: '#fef2f2', border: '#dc2626', label: `🔴 HIGH ₹${baki}` }
    if (days >= 30) return { bg: '#fef2f2', border: '#dc2626', label: `🔴 OLD ${days} Days` }
    if (baki >= 500) return { bg: '#fffbeb', border: '#f59e0b', label: `🟠 PENDING ₹${baki}` }
    return { bg: '#ffffff', border: '#e2e8f0', label: `🟡 PENDING ₹${baki}` }
  }

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
      </div>
    )
  }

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

  const guide: [string, string[]][] = [
    ['🔔 Ye Page Kya Hai', [
      'Yaha sirf wahi grahak dikhenge jinka paisa baki hai. Cash ya UPI me maal lene wala nahi dikhega, kyunki uska baki zero hai.',
      'Upar laal dabbe me kul kitna lena hai. Neeche Filtered matlab search ya filter ke baad kitna bacha. Beech me kitne grahak pending hai aur kitno ko bhej chuke ho. Teesre me kitno ka number hi nahi hai.',
      'Sabse zyada baki wala sabse upar. Laal matlab ₹1,000 se zyada ya 30 din se purana udhaar, narangi matlab ₹500 se zyada.',
    ]],
    ['💬 Ek Grahak Ko Bhejna', [
      'Uske dabbe me 💬 WhatsApp Reminder dabao. WhatsApp khulega, naam, dukaan ka naam, udhaar, jama, baki aur aakhri udhaar ki tareekh pehle se likhi hogi. Bas bhejne wala button dabao.',
      'Bhej diya toh button ✅ Sent ho jayega, taaki dobara na bhej do. Phir bhi bhejna ho toh wahi dabao.',
      '📞 se call lagegi, 📒 se Credit Ledger khulega jaha uska poora hisaab hai.',
      'Number nahi hai toh button band rahega. Customers page par ✏️ Edit se number bhar do.',
    ]],
    ['🚀 Sabko Ek Ek Karke Bhejna', [
      'Upar hara button dabao. Pehle grahak ka naam aayega.',
      '💬 WhatsApp Bhejo dabao, WhatsApp me bhej do, wapas app me aao aur Agla dabao. Upar patti me dikhega kitno ko gaya, kitne bache.',
      'Kisi ko nahi bhejna toh ⏭️ Chhodo, beech me rokna ho toh ❌ Rok Do.',
      'Search ya filter laga rakha hai toh sirf wahi grahak jayenge jo list me dikh rahe hai. Sirf bade walo ko bhejna hai toh pehle 🔴 High ₹500+ dabao.',
    ]],
    ['🔍 Search Aur Filter', [
      'Naam ya number likho, list chhanti jayegi.',
      '🔴 High ₹500+ matlab bada baki. ⏰ Old 7+ Days matlab aakhri udhaar liye 7 din se zyada ho gaye. Ye aakhri udhaar se gina jata hai, aakhri jama se nahi.',
      'Card par Cash Sale aur UPI Sale alag dikhega, par wo baki me nahi gina jata. Wo paisa mil chuka hai.',
    ]],
  ]
  let guideNo = 0

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.45} }
        @keyframes slideUp { from {opacity:0; transform:translateY(20px)} to {opacity:1; transform:translateY(0)} }
        @keyframes floaty { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        .anim { animation: fadeUp 0.4s ease; } .blink { animation: blink 1.2s ease-in-out infinite; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .floaty { display:inline-block; animation: floaty 3s ease-in-out infinite; }
        .card { transition: all 0.2s ease; } .card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.1); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; transition:all 0.15s; }
        .input:hover { border-color:#94a3b8; }
        .input:focus { border-color:#16a34a; box-shadow:0 0 0 3px rgba(22,163,74,0.18); }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition:all 0.15s; }
        .small-btn:hover { filter:brightness(1.1); transform:translateY(-1px); }
        .small-btn:active { transform: scale(0.92); }
        .filter-btn { cursor:pointer; transition:all 0.15s; }
        .filter-btn:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(0,0,0,0.12); }
        .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:10px; margin-top:12px; }
        .guide-head { font-size:15px; font-weight:bold; margin:18px 0 2px; color:#0f172a; }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition:all 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition:all 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .list-grid { grid-template-columns: repeat(2,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .list-grid { grid-template-columns: repeat(3,1fr); } }
        @media (max-width: 480px) { .top-stats { grid-template-columns: 1fr; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>🔔 Udhaar Reminder - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Send Payment Reminder on WhatsApp in 1 Click • Cash aur UPI Bills Not Counted</p>

      <div className="top-stats">
        <div className="card anim" style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.9 }}>Total Pending To Collect</small><h2 style={{ margin: '4px 0 0' }}>₹{totalPendingAll.toLocaleString('en-IN')}</h2><small style={{ opacity: 0.8 }}>Filtered: ₹{totalPending.toLocaleString('en-IN')}</small></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Customers Pending</small><h2 style={{ margin: '4px 0 0' }}>{pending.length}{pending.length !== pendingCountAll ? ` / ${pendingCountAll}` : ''}</h2><small style={{ color: '#64748b' }}>Sent: {sent.length}</small></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>No Phone Number</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>{noPhone}</h2><small style={{ color: '#64748b' }}>Inko reminder nahi jayega</small></div>
      </div>

      {pending.length > 0 && queue.length === 0 && (
        <button onClick={sendAll} className="small-btn" style={{ width: '100%', marginTop: 12, background: '#25D366', color: '#fff', padding: 13, borderRadius: 12, fontWeight: 'bold' }}>💬 Sabko Ek Ek Karke Reminder Bhejo ({pending.filter((c: any) => c.phone).length}) →</button>
      )}

      {queue.length > 0 && (
        <div className="slide-up card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: 16, marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, flexWrap: 'wrap', gap: 6 }}>
            <b>{queue.filter((c: any) => sent.includes(c.id)).length} / {queue.length} ko gaya</b>
            <span style={{ color: '#64748b' }}>{queue.length - queueIndex} bache hai</span>
          </div>
          <div style={{ height: 10, background: '#dcfce7', borderRadius: 10, overflow: 'hidden', margin: '8px 0 12px' }}>
            <div style={{ width: `${(queueIndex / queue.length) * 100}%`, height: '100%', background: '#16a34a', transition: 'width 0.4s ease' }}></div>
          </div>
          {queueIndex < queue.length ? (
            <>
              <div style={{ textAlign: 'center', padding: '6px 0 12px' }}>
                <div style={{ fontSize: 13, color: '#64748b' }}>Ab isko bhejo ({queueIndex + 1} / {queue.length})</div>
                <div style={{ fontSize: 20, fontWeight: 'bold', marginTop: 2 }}>👤 {queue[queueIndex].name}</div>
                <div style={{ fontSize: 13, color: '#64748b' }}>📞 {queue[queueIndex].phone} • Baki <b style={{ color: '#dc2626' }}>₹{queue[queueIndex].baki.toLocaleString('en-IN')}</b></div>
              </div>
              <button onClick={() => sendReminder(queue[queueIndex], queue[queueIndex].baki)} className="small-btn" style={{ width: '100%', background: '#25D366', color: '#fff', padding: 15, borderRadius: 12, fontSize: 15 }}>
                💬 {queue[queueIndex].name} ko WhatsApp Bhejo
              </button>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button onClick={() => setQueueIndex(queueIndex + 1)} className="small-btn" style={{ flex: 1, background: '#0f172a', color: '#fff', padding: 12, borderRadius: 10 }}>
                  {queueIndex + 1 >= queue.length ? '✅ Khatam' : 'Agla Grahak →'}
                </button>
                <button onClick={() => setQueueIndex(queueIndex + 1)} className="small-btn" style={{ background: '#f1f5f9', padding: '12px 16px', borderRadius: 10 }}>⏭️ Chhodo</button>
              </div>
              <p style={{ margin: '10px 0 0', fontSize: 12, color: '#64748b', textAlign: 'center' }}>WhatsApp khulega, waha bhejne wala button dabao, phir wapas aake Agla dabao</p>
              <button onClick={() => { setQueue([]); setQueueIndex(0) }} className="small-btn" style={{ width: '100%', marginTop: 8, background: '#fee2e2', color: '#dc2626', padding: 11, borderRadius: 10 }}>❌ Rok Do</button>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '10px 0' }}>
              <div className="floaty" style={{ fontSize: 40 }}>🎉</div>
              <b>Sabko bhej diya!</b>
              <button onClick={() => { setQueue([]); setQueueIndex(0) }} className="small-btn" style={{ display: 'block', width: '100%', marginTop: 12, background: '#0f172a', color: '#fff', padding: 13, borderRadius: 12 }}>✅ Band Karo</button>
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <input className="input" placeholder="🔍 Search Naam ya Number..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All Pending</button>
        <button onClick={() => setFilter('high')} className={`filter-btn ${filter === 'high' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🔴 High ₹500+</button>
        <button onClick={() => setFilter('old')} className={`filter-btn ${filter === 'old' ? 'active' : ''}`} style={{ padding: '8px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>⏰ Old 7+ Days</button>
      </div>

      {pending.length === 0 && (
        <div style={{ background: '#fff', padding: 30, borderRadius: 14, textAlign: 'center', marginTop: 14 }}>
          <div className="floaty" style={{ fontSize: 40 }}>🎉</div>
          <h3 style={{ margin: '8px 0 4px' }}>{search || filter !== 'all' ? 'Is filter me koi nahi hai' : 'All Clear!'}</h3>
          <p style={{ color: '#64748b', margin: 0 }}>{search || filter !== 'all' ? 'Search saaf karo ya All Pending dabao.' : 'Kisi ka bhi Udhaar Baki nahi hai. Cash aur UPI wale Grahak yaha nahi dikhenge - Wo Advance nahi hai.'}</p>
        </div>
      )}

      <div className="list-grid">
        {pending.map((c: any) => {
          const s = getCardStyle(c.baki, c.days)
          return (
            <div key={c.id} className="card anim" style={{ background: s.bg, padding: 16, borderRadius: 14, border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div><b style={{ fontSize: 16 }}>👤 {c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || '⚠️ No Phone - Cannot Send'}<br />Aakhri Udhaar: {c.lastUdhaarDate ? `${tareekh(c.lastUdhaarDate)} (${c.days === 999 ? 'No Entry' : c.days + ' days ago'})` : '-'}</small></div>
                <div style={{ textAlign: 'right' }}><span style={{ fontSize: 11, background: s.border, color: '#fff', padding: '3px 8px', borderRadius: 10, fontWeight: 'bold' }}>{s.label}</span><div style={{ fontSize: 20, fontWeight: 'bold', color: '#dc2626', marginTop: 4 }}>₹{c.baki.toLocaleString('en-IN')}</div></div>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, background: '#fff', padding: '8px 10px', borderRadius: 8 }}>Credit ₹{c.udhaar.toLocaleString('en-IN')} • Jama (Old) ₹{c.jama.toLocaleString('en-IN')} • Cash Sale ₹{c.cashSales.toLocaleString('en-IN')} • UPI Sale ₹{(c.upiSales || 0).toLocaleString('en-IN')} (Not Counted)</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <button onClick={() => sendReminder(c, c.baki)} disabled={!c.phone} className="small-btn" style={{ flex: 1, padding: 12, borderRadius: 10, background: c.phone ? (sent.includes(c.id) ? '#16a34a' : '#25D366') : '#ddd', color: c.phone ? '#fff' : '#888', cursor: c.phone ? 'pointer' : 'not-allowed' }}>
                  {sent.includes(c.id) ? '✅ Sent - Send Again' : '💬 WhatsApp Reminder'}
                </button>
                <button onClick={() => callCustomer(c)} disabled={!c.phone} className="small-btn" style={{ background: '#0ea5e9', color: '#fff', padding: '12px 14px', opacity: c.phone ? 1 : 0.5 }}>📞</button>
                <a href="/ledger" className="small-btn" style={{ background: '#0f172a', color: '#fff', padding: '12px 14px', textDecoration: 'none', display: 'flex', alignItems: 'center' }}>📒</a>
              </div>
            </div>
          )
        })}
      </div>

      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12, marginTop: 14, fontSize: 12, color: '#92400e', lineHeight: 1.6 }}>
        <b>💡 Kaise Kaam Karega:</b><br />
        1. Button dabao - WhatsApp khulega, us Grahak ka naam + Baki amount likha hua ready milega.<br />
        2. Bas Send dabao.<br />
        3. Cash ya UPI me Maal lene wale Grahak yaha nahi dikhenge - Kyuki unka Baki 0 hai, Advance nahi hai.<br />
        4. WhatsApp ek saath sabko auto nahi bhejta, isliye ek-ek karke bhej na hai.
      </div>

      <div className="card" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Reminder Ka User Guide</b>
          <button onClick={() => setShowGuide(!showGuide)} className="small-btn" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', fontSize: 12 }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>
            {guide.map(([head, steps]) => (
              <div key={head}>
                <div className="guide-head">{head}</div>
                {steps.map((t) => { guideNo++; return (
                  <div key={guideNo} className="guide-step">
                    <div className="guide-num">{guideNo}</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.65 }}>{t}</div>
                  </div>
                ) })}
              </div>
            ))}
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Teen baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Hafta me ek baar reminder bhejo, roz roz mat bhejo. Grahak chidh jayega.<br />
                2. Jinka number nahi hai, unka number Customers page se bhar do.<br />
                3. Paisa mil jaye toh Credit Ledger me jama zaroor karo, warna reminder phir jayega.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
