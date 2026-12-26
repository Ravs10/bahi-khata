'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkPlan } from '../../lib/shop'

const PLANS = [
  { id: 'monthly', name: '📅 1 Mahina', price: 999, days: 30, desc: 'Sab Features - 1 Mahina' },
  { id: 'quarterly', name: '📅 3 Mahina', price: 2499, days: 90, desc: '₹833 / Mahina - Sabse Zyada Lete Hai' },
  { id: 'yearly', name: '📅 1 Saal', price: 7999, days: 365, desc: '₹666 / Mahina - Best Deal - 2 Mahina FREE' },
]

export default function PayPage() {
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [selected, setSelected] = useState(PLANS[1])
  const [utr, setUtr] = useState('')
  const [method, setMethod] = useState('UPI')
  const [myPayments, setMyPayments] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [receiptNo, setReceiptNo] = useState('')
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [receiptUrl, setReceiptUrl] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const [copied, setCopied] = useState('')
  // ⭐ NAYA - Plan ke Daam Super Admin se aayenge, ye sirf pehle dikhne ke liye hai
  const [plans, setPlans] = useState<any[]>(PLANS)
  const [payLoading, setPayLoading] = useState(true)

  // ⭐ UPI sirf Super Admin se aayegi - Yaha koi nakli UPI nahi hai
  // UPI na mile toh QR banna hi nahi chahiye, warna paisa kisi aur ko jayega
  const [MY_UPI, setMyUpi] = useState('')
  const [MY_NAME, setMyName] = useState('BAHI KHATA')

  const UPLOAD_SITE = 'https://imgbazar.pages.dev/'

  // ⭐ NAYA - Din ke hisaab se Plan ka Naam banao
  function planName(days: number) {
    if (days === 30) return '📅 1 Mahina'
    if (days === 90) return '📅 3 Mahina'
    if (days === 365) return '📅 1 Saal'
    if (days % 30 === 0) return `📅 ${days / 30} Mahina`
    return `📅 ${days} Din`
  }
  // ⭐ NAYA - Din ke hisaab se Plan ki Line banao
  function planDesc(price: number, days: number, i: number) {
    if (days < 30) return `Sab Features - ${days} Din`
    const perMonth = Math.round(price / (days / 30))
    if (i === 0) return `Sab Features - ${planName(days).replace('📅 ', '')}`
    if (i === 1) return `₹${perMonth} / Mahina - Sabse Zyada Lete Hai`
    return `₹${perMonth} / Mahina - Best Deal`
  }

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    setUser(user)
    const chk = await checkPlan()
    setProfile((chk as any).profile)
    const { data } = await supabase.from('payments').select('*').eq('owner_id', user.id).order('created_at', { ascending: false })
    setMyPayments(data || [])
    // ⭐ NAYA - Super Admin wali UPI aur Plan ke Daam uthao
    try {
      const { data: set1 } = await supabase.from('app_settings').select('pay_upi, pay_name, plan1_price, plan1_days, plan2_price, plan2_days, plan3_price, plan3_days').eq('id', 1).single()
      if (set1) {
        if (set1.pay_upi) setMyUpi(String(set1.pay_upi).trim())
        if (set1.pay_name) setMyName(String(set1.pay_name).trim())
        const raw = [
          { id: 'monthly', price: Number(set1.plan1_price), days: Number(set1.plan1_days) },
          { id: 'quarterly', price: Number(set1.plan2_price), days: Number(set1.plan2_days) },
          { id: 'yearly', price: Number(set1.plan3_price), days: Number(set1.plan3_days) },
        ]
        if (raw.every(r => r.price > 0 && r.days > 0)) {
          const built = raw.map((r, i) => ({ ...r, name: planName(r.days), desc: planDesc(r.price, r.days, i) }))
          setPlans(built)
          setSelected(prev => built.find(b => b.id === prev.id) || built[1])
        }
      }
    } catch (e) { }
    setPayLoading(false)
  }
  useEffect(() => { load() }, [])

  async function submit() {
    let proof = ''
    if (method === 'Cash') {
      const hasReceipt = receiptNo.trim() && receiptDate
      const hasPhoto = receiptUrl.trim()
      if (!hasReceipt && !hasPhoto) return alert('⚠️ Cash ka Proof do! Ya toh Receipt Number + Date likho, ya Receipt ki Photo ka Link daalo. Bina Proof ke Approve nahi hoga!')
      if (hasPhoto && !receiptUrl.trim().toLowerCase().startsWith('http')) return alert('⚠️ Photo ka Link galat hai - ImgBazar se jo poora link mila hai, wahi daalo')
      const parts = []
      if (receiptNo.trim()) parts.push(`Receipt No: ${receiptNo.trim()}`)
      if (receiptDate) parts.push(`Date: ${receiptDate}`)
      if (hasPhoto) parts.push(`Photo: ${receiptUrl.trim()}`)
      proof = parts.join(' | ')
    } else {
      if (!MY_UPI.includes('@')) return alert('⚠️ UPI abhi set nahi hai! Admin se baat karo, bina UPI ke paise mat bhejo.')
      if (!utr.trim()) return alert('⚠️ UTR / Transaction ID daalo! Bina UTR ke Verify nahi hoga!')
      if (utr.trim().length < 6) return alert('⚠️ UTR galat lag raha hai - Poora 12 Digit wala daalo!')
      proof = utr.trim()
    }
    if (!confirm(`₹${selected.price} - ${selected.name} - ${method === 'Cash' ? proof : 'UTR: ' + proof} - Bheju?`)) return
    setLoading(true)
    // ⭐ Rakam aur din database se aayenge, yaha se sirf plan ka naam jayega
    const { error } = await supabase.rpc('submit_payment', {
      p_plan: selected.id,
      p_method: method,
      p_proof: proof,
    })
    setLoading(false)
    if (error) return alert(error.message)
    alert('✅ Payment Request Bhej diya! Admin Proof check karke Approve karega - Thoda Wait karo!')
    setUtr(''); setReceiptNo(''); setReceiptUrl('')
    load()
  }

  function copyText(text: string, key: string) {
    navigator.clipboard.writeText(text)
    setCopied(key)
    if (navigator.vibrate) navigator.vibrate(80)
    setTimeout(() => setCopied(''), 1800)
  }

  const pending = myPayments.find(p => p.status === 'pending')
  const lastApproved = myPayments.find(p => p.status === 'approved')
  const photoLink = (text: string) => {
    const m = (text || '').match(/https?:\/\/\S+/)
    return m ? m[0] : ''
  }
  // ⭐ NAYA - Grace wala shabd dukaan wale ko nahi dikhega
  const dikhneWalaPlan = profile?.plan === 'grace' ? 'trial' : (profile?.plan || 'trial')
  const bacheDin = profile?.plan_expiry ? Math.ceil((new Date(profile.plan_expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 0

  // ⭐ NAYA - Billing wala hi QR system, rakam plan ke hisaab se
  const upiSahiHai = MY_UPI.includes('@')
  const payNote = `${MY_NAME} ${selected.name.replace('📅 ', '')} Plan ${user?.email || ''}`.trim()
  const upiLink = `upi://pay?pa=${encodeURIComponent(MY_UPI)}&pn=${encodeURIComponent(MY_NAME)}&am=${Number(selected.price).toFixed(2)}&cu=INR&tn=${encodeURIComponent(payNote)}`
  const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(upiLink)}`

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { max-width:600px; margin:0 auto; padding:16px; font-family:system-ui; background:#eef2f7; min-height:100vh; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes popIn { 0% {opacity:0; transform:scale(0.92)} 100% {opacity:1; transform:scale(1)} }
        @keyframes slideUp { from {opacity:0; transform:translateY(20px)} to {opacity:1; transform:translateY(0)} }
        @keyframes qrGlow { 0%,100% {box-shadow:0 0 0 0 rgba(124,58,237,0.35)} 50% {box-shadow:0 0 0 10px rgba(124,58,237,0)} }
        @keyframes floaty { 0%,100% {transform:translateY(0)} 50% {transform:translateY(-5px)} }
        @keyframes blink { 0%,100% {opacity:1} 50% {opacity:0.5} }
        .anim { animation: fadeUp 0.4s ease both; }
        .anim-1 { animation-delay:0.06s } .anim-2 { animation-delay:0.12s } .anim-3 { animation-delay:0.18s }
        .slide-up { animation: slideUp 0.35s ease both; }
        .qr-pop { animation: popIn 0.4s cubic-bezier(0.34,1.56,0.64,1) both; }
        .qr-box { animation: qrGlow 2.2s ease-in-out infinite; border-radius:16px; }
        .floaty { display:inline-block; animation: floaty 3s ease-in-out infinite; }
        .blink { animation: blink 1.3s ease-in-out infinite; }
        .card { background:#fff; padding:14px; border-radius:12px; margin-top:12px; transition:transform 0.2s ease, box-shadow 0.2s ease; }
        .card:hover { transform:translateY(-2px); box-shadow:0 12px 26px rgba(15,23,42,0.12); }
        .plan { padding:14px; border-radius:12px; margin-bottom:8px; cursor:pointer; transition:all 0.2s ease; animation:fadeUp 0.35s ease both; }
        .plan:hover { transform:translateY(-3px) scale(1.01); box-shadow:0 12px 26px rgba(15,23,42,0.18); }
        .plan:active { transform:scale(0.98); }
        .btn { border:none; font-weight:bold; cursor:pointer; transition:all 0.18s ease; }
        .btn:hover { transform:translateY(-2px); filter:brightness(1.1); box-shadow:0 10px 22px rgba(0,0,0,0.2); }
        .btn:active { transform:scale(0.96); }
        .input { width:100%; padding:12px; border-radius:8px; border:1px solid #ddd; font-size:15px; outline:none; background:#fff; transition:border-color 0.2s ease, box-shadow 0.2s ease; }
        .input:hover { border-color:#94a3b8; }
        .input:focus { border-color:#16a34a; box-shadow:0 0 0 3px rgba(22,163,74,0.18); }
        .back-link { transition:all 0.2s ease; display:inline-block; }
        .back-link:hover { transform:translateX(-3px); color:#16a34a !important; }
        .hist-row { transition:all 0.2s ease; border-radius:8px; }
        .hist-row:hover { background:#f8fafc; transform:translateX(3px); }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition:background 0.2s ease, padding-left 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition:transform 0.2s ease, background 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
        .guide-num.qr-num { background:#7c3aed; }
        .guide-step:hover .guide-num.qr-num { background:#5b21b6; }
        .guide-num.cash-num { background:#ea580c; }
        .guide-step:hover .guide-num.cash-num { background:#c2410c; }
        .guide-head { font-size:15px; font-weight:bold; margin:18px 0 2px; color:#0f172a; }
      `}</style>

      <a href="/" className="back-link" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 className="anim" style={{ margin: '10px 0 4px' }}><span className="floaty">💰</span> Plan Renew / Pay</h1>
      <p style={{ color: '#64748b', margin: '0 0 12px', fontSize: 13 }}>Owner: {user?.email}</p>

      <div className="anim" style={{ background: profile?.status === 'active' ? '#dcfce7' : bacheDin <= 3 ? '#fee2e2' : '#fef9c3', padding: 14, borderRadius: 12, marginBottom: 12 }}>
        <b>📦 Tera Plan: {dikhneWalaPlan} - {profile?.status}</b>
        <p style={{ margin: '4px 0 0', fontSize: 13 }}>Expiry: {profile?.plan_expiry ? new Date(profile.plan_expiry).toLocaleString('en-IN') : 'Khatam!'}</p>
        {profile?.plan_expiry && bacheDin > 0 && <p style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 'bold', color: bacheDin <= 3 ? '#dc2626' : '#334155' }}>{bacheDin <= 3 ? `⚠️ Sirf ${bacheDin} Din bache hai - Abhi Renew karo, nahi toh App band ho jayegi!` : `⏳ ${bacheDin} Din bache hai`}</p>}
        {profile?.plan_expiry && bacheDin <= 0 && <p style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 'bold', color: '#dc2626' }}>🔴 Plan Khatam ho gaya hai - Renew karo toh App phir chalu ho jayegi!</p>}
        {lastApproved && <p style={{ margin: '4px 0 0', fontSize: 12, color: '#16a34a' }}>✅ Last Payment: ₹{lastApproved.amount} - {new Date(lastApproved.created_at).toLocaleDateString('en-IN')} - Approve ho gaya!</p>}
      </div>

      {pending && (
        <div className="anim" style={{ background: '#fef9c3', border: '2px solid #f59e0b', padding: 14, borderRadius: 12, marginBottom: 12 }}>
          <b className="blink">⏳ Tera Payment Pending Hai!</b>
          <p style={{ margin: '4px 0 0', fontSize: 13, wordBreak: 'break-all' }}>₹{pending.amount} - {pending.method === 'Cash' ? '' : 'UTR: '}{pending.utr} - {new Date(pending.created_at).toLocaleString('en-IN')}</p>
          {photoLink(pending.utr) && <p style={{ margin: '4px 0 0', fontSize: 13 }}>📸 <a href={photoLink(pending.utr)} target="_blank" rel="noreferrer">Receipt Photo Dekho</a></p>}
          <p style={{ margin: '4px 0 0', fontSize: 13 }}>Admin Proof check karke Approve kar raha hai - Dobara mat bhejo - Thoda Wait karo!</p>
        </div>
      )}

      <h3 className="anim anim-1" style={{ margin: '0 0 8px' }}>1️⃣ Plan Chuno:{payLoading && <span style={{ fontSize: 12, color: '#64748b', fontWeight: 'normal' }}> ⏳ Daam la raha hu...</span>}</h3>
      {plans.map((p, i) => (
        <div key={p.id} onClick={() => setSelected(p)} className="plan" style={{ animationDelay: `${i * 0.07}s`, background: selected.id === p.id ? '#0f172a' : '#fff', color: selected.id === p.id ? '#fff' : '#000', border: selected.id === p.id ? '2px solid #0f172a' : '1px solid #ddd' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{p.name}</b><b>₹{p.price}</b></div>
          <p style={{ margin: '4px 0 0', fontSize: 12, opacity: 0.8 }}>{p.desc} - {p.days} Din</p>
          {selected.id === p.id && <p className="slide-up" style={{ margin: '6px 0 0', fontSize: 12, fontWeight: 'bold' }}>✅ Selected - Neeche QR ₹{p.price} ka ban gaya hai</p>}
        </div>
      ))}

      <div className="card anim anim-2">
        <h3 style={{ margin: '0 0 8px' }}>2️⃣ Payment Karo:</h3>
        <p style={{ margin: '0 0 10px', fontSize: 13 }}>Kisi bhi UPI App se - Google Pay / PhonePe / Paytm se <b>QR scan karo</b>, rakam pehle se bhari milegi:</p>

        {!payLoading && !upiSahiHai && (
          <div style={{ background: '#fee2e2', border: '2px solid #dc2626', padding: 16, borderRadius: 14, textAlign: 'center' }}>
            <b style={{ color: '#dc2626' }}>⚠️ UPI abhi set nahi hai!</b>
            <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.6 }}>Admin ne UPI daali hi nahi hai, isliye QR nahi banega.<br />Paise kahi mat bhejo, pehle Admin se baat karo.<br />Cash diya hai toh neeche Cash wala button dabake Receipt ka Proof do.</p>
          </div>
        )}

        {upiSahiHai && (
        <div key={selected.id + MY_UPI} className="qr-pop" style={{ background: 'linear-gradient(135deg,#f5f3ff,#ede9fe)', border: '1px solid #ddd6fe', padding: 16, borderRadius: 14, textAlign: 'center' }}>
          <div style={{ fontSize: 15, fontWeight: 'bold' }}>📷 Scan karke ₹{selected.price} do</div>
          <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>{selected.name} - {selected.days} Din</div>
          <img className="qr-box" src={qrImg} alt="UPI QR" crossOrigin="anonymous" style={{ width: 210, height: 210, margin: '12px auto 8px', display: 'block', background: '#fff' }} />
          <p style={{ margin: 0, fontSize: 13 }}>Naam: <b>{MY_NAME}</b></p>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#334155', wordBreak: 'break-all' }}>UPI: <b>{MY_UPI}</b></p>
          <p style={{ margin: '6px 0 0', fontSize: 11.5, color: '#64748b', lineHeight: 1.6 }}>Scan karne par naam <b>{MY_NAME}</b> dikhega.<br />Rakam ₹{selected.price} pehle se bhari hogi, sirf PIN daalna hai.</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
            <a href={upiLink} className="btn" style={{ background: '#7c3aed', color: '#fff', padding: 13, borderRadius: 10, textDecoration: 'none', fontSize: 13.5, display: 'block' }}>📱 Isi Phone Se Pay Karo</a>
            <button onClick={() => copyText(MY_UPI, 'upi')} className="btn" style={{ background: copied === 'upi' ? '#16a34a' : '#0284c7', color: '#fff', padding: 13, borderRadius: 10, fontSize: 13.5 }}>{copied === 'upi' ? '✅ Copy Ho Gaya' : '📋 UPI Copy Karo'}</button>
          </div>
          <button onClick={() => copyText(String(selected.price), 'amt')} className="btn" style={{ background: '#fff', color: '#5b21b6', border: '1px solid #ddd6fe', padding: 11, borderRadius: 10, width: '100%', marginTop: 8, fontSize: 13 }}>{copied === 'amt' ? '✅ Rakam Copy Ho Gayi' : `📋 Rakam Copy Karo - ₹${selected.price}`}</button>
        </div>
        )}

        <p style={{ fontSize: 12, color: '#64748b', margin: '10px 0 0', lineHeight: 1.65 }}>
          <b>Isi phone se pay karna hai</b> toh baingani button dabao, UPI app khul jayega.<br />
          <b>Dusre phone se karna hai</b> toh upar wala QR scan karo.<br />
          Paise bhej ke <b>12 Digit ka UTR</b> neeche daalo. Cash diya hai toh neeche Cash wala button dabake Receipt ka Proof do.
        </p>
      </div>

      <div className="card anim anim-3">
        <h3 style={{ margin: '0 0 8px' }}>{method === 'Cash' ? '3️⃣ Cash ka Proof Do - Receipt Number ya Photo:' : '3️⃣ UTR / Transaction ID Daalo:'}</h3>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <button onClick={() => setMethod('UPI')} className="btn" style={{ flex: 1, background: method === 'UPI' ? '#0f172a' : '#f1f5f9', color: method === 'UPI' ? '#fff' : '#000', padding: 10, borderRadius: 8 }}>UPI</button>
          <button onClick={() => setMethod('Cash')} className="btn" style={{ flex: 1, background: method === 'Cash' ? '#0f172a' : '#f1f5f9', color: method === 'Cash' ? '#fff' : '#000', padding: 10, borderRadius: 8 }}>Cash Diya Hai</button>
        </div>

        {method === 'UPI' && (
          <div className="slide-up">
            <input className="input" value={utr} onChange={e => setUtr(e.target.value)} placeholder="UTR - Jaise: 412345678901" />
            <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0', lineHeight: 1.6 }}>UTR kaha milega? UPI app me payment kholo, waha <b>UTR / Transaction ID / Reference Number</b> likha hota hai, 12 ank ka. Wahi yaha daalo, usi se Admin check karega ki paise aaye hai.</p>
          </div>
        )}

        {method === 'Cash' && (
          <div className="slide-up">
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 10, fontSize: 13, lineHeight: 1.7, color: '#92400e' }}>
              <b>⚠️ Bina Proof ke Cash Approve nahi hoga!</b><br />
              Cash dete time jo <b>Receipt</b> mili thi, uska <b>Number + Date</b> likho, <b>ya</b> usi Receipt ki <b>Photo ka Link</b> daalo. Dono de doge toh Approve jaldi hoga.
            </div>

            <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', margin: '12px 0 4px' }}>🧾 Receipt Number:</label>
            <input className="input" value={receiptNo} onChange={e => setReceiptNo(e.target.value)} placeholder="Jaise: 4521" />

            <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', margin: '12px 0 4px' }}>📅 Receipt ki Date - Cash Kab Diya Tha:</label>
            <input className="input" type="date" value={receiptDate} onChange={e => setReceiptDate(e.target.value)} />

            <div style={{ textAlign: 'center', color: '#94a3b8', fontWeight: 'bold', fontSize: 13, margin: '14px 0 10px' }}>— YA —</div>

            <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', margin: '0 0 4px' }}>📸 Receipt ki Photo ka Link:</label>
            <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 8px', lineHeight: 1.6 }}>
              Step 1: Neeche wala button dabao, ImgBazar site khulegi<br />
              Step 2: Waha Receipt ki Photo upload karo<br />
              Step 3: Jo link mile, use copy karke yaha paste kar do
            </p>
            <a href={UPLOAD_SITE} target="_blank" rel="noreferrer" className="btn" style={{ display: 'block', background: '#7c3aed', color: '#fff', padding: 13, borderRadius: 10, textDecoration: 'none', textAlign: 'center', marginBottom: 8 }}>
              📸 Receipt Photo Upload Karo - ImgBazar Khulega →
            </a>
            <input className="input" value={receiptUrl} onChange={e => setReceiptUrl(e.target.value)} placeholder="Photo ka Link yaha paste karo - ImgBazar se jo link mila" style={{ fontSize: 14 }} />
            {receiptUrl.trim().toLowerCase().startsWith('http') && (
              <p className="slide-up" style={{ fontSize: 13, margin: '8px 0 0' }}>✅ Link mil gaya - <a href={receiptUrl.trim()} target="_blank" rel="noreferrer">Photo Khul Rahi Hai ya Nahi, Check Karo</a></p>
            )}
          </div>
        )}

        <button onClick={submit} disabled={loading} className="btn" style={{ background: '#16a34a', color: '#fff', padding: 14, borderRadius: 10, width: '100%', marginTop: 14, fontSize: 16, opacity: loading ? 0.6 : 1 }}>
          {loading ? 'Bhej raha hu...' : `✅ ₹${selected.price} - Payment Request Bhejo`}
        </button>
        <p style={{ fontSize: 11, color: '#64748b', textAlign: 'center', margin: '8px 0 0' }}>Admin Proof check karke Approve karega, tabhi Plan On hoga!</p>
      </div>

      <div className="card anim anim-3">
        <h3 style={{ margin: '0 0 8px' }}>📜 Meri Payment History</h3>
        {myPayments.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Abhi koi Payment nahi bheja!</p>}
        {myPayments.map(p => (
          <div key={p.id} className="hist-row" style={{ padding: '8px 6px', borderBottom: '1px solid #eee', fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
              <span>₹{p.amount} - {p.method} - {new Date(p.created_at).toLocaleDateString('en-IN')}</span>
              <span style={{ background: p.status === 'approved' ? '#16a34a' : p.status === 'rejected' ? '#dc2626' : '#f59e0b', color: '#fff', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>{p.status.toUpperCase()}</span>
            </div>
            <div style={{ color: '#64748b', fontSize: 12, marginTop: 2, wordBreak: 'break-all' }}>{p.method === 'Cash' ? '' : 'UTR: '}{p.utr}</div>
            {photoLink(p.utr) && <div style={{ fontSize: 12, marginTop: 2 }}>📸 <a href={photoLink(p.utr)} target="_blank" rel="noreferrer">Receipt Photo Dekho</a></div>}
          </div>
        ))}
      </div>

      <div className="card anim anim-3">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 15 }}>📖 Payment Page Ka User Guide</b>
          <button onClick={() => setShowGuide(!showGuide)} className="btn" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', fontSize: 12 }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>
            <div className="guide-head">📦 Plan Chuno</div>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar tumhara <b>abhi wala plan</b> aur uski <b>expiry date</b> dikhti hai. Neeche teen plan hai, jo lena hai us par tap karo. Tap karte hi neeche wala <b>QR usi rakam ka</b> ban jayega.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Plan galat chun liya toh ghabrao mat, dusre par tap kar do. QR aur rakam dono badal jayenge. Paise bhejne se pehle rakam dekh lena.</div></div>

            <div className="guide-head">📷 QR Se Paise Do</div>
            <div className="guide-step"><div className="guide-num qr-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Dusre phone se dena hai</b> toh baingani dabbe wala <b>QR scan</b> karo. Rakam aur naam pehle se bhara milega, sirf PIN daalna hai.</div></div>
            <div className="guide-step"><div className="guide-num qr-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Isi phone se dena hai</b> toh <b>📱 Isi Phone Se Pay Karo</b> dabao. Tumhara UPI app khul jayega, rakam bhari milegi. Wapas aake UTR daalna mat bhoolna.</div></div>
            <div className="guide-step"><div className="guide-num qr-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>QR nahi chal raha toh <b>📋 UPI Copy Karo</b> dabao aur apne UPI app me paste karke rakam haath se likh do. Rakam copy karne ka button bhi alag hai.</div></div>
            <div className="guide-step"><div className="guide-num qr-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Scan karne par naam <b>{MY_NAME}</b> dikhega. Naam alag dikhe toh paise mat bhejo, pehle Admin ko batao.</div></div>

            <div className="guide-head">🧾 Proof Do, Tabhi Plan Khulega</div>
            <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Paise bhej ke <b>UTR</b> daalo. Ye 12 ank ka number UPI app me payment kholne par milta hai, waha <b>UTR / Transaction ID / Reference Number</b> likha hota hai. Bina UTR ke Admin check nahi kar payega.</div></div>
            <div className="guide-step"><div className="guide-num cash-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Cash diya hai</b> toh <b>Cash Diya Hai</b> wala button dabao. Receipt ka <b>number aur date</b> likho, ya receipt ki <b>photo ka link</b> daalo. Bina proof ke cash approve nahi hoga.</div></div>
            <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Phir hara button <b>✅ Payment Request Bhejo</b> dabao. Upar peela dabba aa jayega ki payment <b>pending</b> hai.</div></div>
            <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Admin proof check karke approve karega, tab plan on hoga aur expiry date aage badh jayegi. <b>Pending rehte hue dobara paise mat bhejo</b>, ek hi baar kaafi hai.</div></div>

            <div className="guide-head">🔗 Is Page Ka Asar Kaha Kaha Padta Hai</div>
            <div className="guide-step"><div className="guide-num qr-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Approve hote hi</b> band hue feature khul jayenge, jaise Billing aur Reports par laga taala hat jayega. Upar plan ki expiry date bhi badal jayegi.</div></div>
            <div className="guide-step"><div className="guide-num qr-num">12</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Reject ho gaya</b> toh history me laal <b>REJECTED</b> dikhega. Matlab proof galat tha ya paise nahi aaye. Sahi UTR daal ke dobara bhejo.</div></div>
            <div className="guide-step"><div className="guide-num qr-num">13</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Tumhare hisaab par koi asar nahi.</b> Ye payment tumhari dukaan ke graahak wale hisaab me nahi judta, na stock ghat-ta hai, na bikri badhti hai. Ye sirf app ka plan hai.</div></div>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Paanch baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Paise bhejne se pehle <b>rakam aur naam</b> dekh lo.<br />
                2. <b>UTR</b> daalna mat bhoolo, bina uske plan nahi khulega.<br />
                3. <b>Pending</b> hai toh dobara paise mat bhejo.<br />
                4. Cash diya hai toh <b>receipt sambhal ke rakho</b>, photo ka link kaam aayega.<br />
                5. Apne hi phone se apni hi UPI par paise nahi jate, app rok deta hai.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
