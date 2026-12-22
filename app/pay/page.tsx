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
  // ⭐ Cash Receipt ke liye
  const [receiptNo, setReceiptNo] = useState('')
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [receiptUrl, setReceiptUrl] = useState('')

  // 👇 YAHAN APNA UPI ID / NUMBER DAAL DE - OWNER YAHIN PE PAYMENT KAREGA
  const MY_UPI = '9823456789@paytm'
  const MY_NAME = 'BAHI KHATA'
  // ⭐ Receipt Photo Upload karne ki site - Meri Apni ImgBazar
  const UPLOAD_SITE = 'https://imgbazar.pages.dev/'

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    setUser(user)
    const chk = await checkPlan()
    setProfile((chk as any).profile)
    const { data } = await supabase.from('payments').select('*').eq('owner_id', user.id).order('created_at', { ascending: false })
    setMyPayments(data || [])
  }
  useEffect(() => { load() }, [])

  async function submit() {
    let proof = ''
    if (method === 'Cash') {
      // ⭐ Cash me Receipt Number + Date, YA Photo Link - Ek toh chahiye hi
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
      if (!utr.trim()) return alert('⚠️ UTR / Transaction ID daalo! Bina UTR ke Verify nahi hoga!')
      if (utr.trim().length < 6) return alert('⚠️ UTR galat lag raha hai - Poora 12 Digit wala daalo!')
      proof = utr.trim()
    }
    if (!confirm(`₹${selected.price} - ${selected.name} - ${method === 'Cash' ? proof : 'UTR: ' + proof} - Bheju?`)) return
    setLoading(true)
    const { error } = await supabase.from('payments').insert({
      owner_id: user.id,
      owner_email: user.email,
      amount: selected.price,
      method,
      utr: proof,
      plan: 'paid',
      days: selected.days,
      status: 'pending'
    })
    setLoading(false)
    if (error) return alert(error.message)
    alert('✅ Payment Request Bhej diya! Admin Proof check karke Approve karega - Thoda Wait karo!')
    setUtr(''); setReceiptNo(''); setReceiptUrl('')
    load()
  }

  const pending = myPayments.find(p => p.status === 'pending')
  const lastApproved = myPayments.find(p => p.status === 'approved')
  // History me Photo link alag se nikaal ke dikhao
  const photoLink = (text: string) => {
    const m = (text || '').match(/https?:\/\/\S+/)
    return m ? m[0] : ''
  }

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh' }}>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold' }}>← Dashboard</a>
      <h1 style={{ margin: '10px 0 4px' }}>💰 Plan Renew / Pay</h1>
      <p style={{ color: '#64748b', margin: '0 0 12px', fontSize: 13 }}>Owner: {user?.email}</p>

      {/* CURRENT PLAN */}
      <div style={{ background: profile?.status === 'active' ? '#dcfce7' : '#fef9c3', padding: 14, borderRadius: 12, marginBottom: 12 }}>
        <b>📦 Tera Plan: {profile?.plan || 'trial'} - {profile?.status}</b>
        <p style={{ margin: '4px 0 0', fontSize: 13 }}>Expiry: {profile?.plan_expiry ? new Date(profile.plan_expiry).toLocaleString('en-IN') : 'Khatam!'}</p>
        {lastApproved && <p style={{ margin: '4px 0 0', fontSize: 12, color: '#16a34a' }}>✅ Last Payment: ₹{lastApproved.amount} - {new Date(lastApproved.created_at).toLocaleDateString('en-IN')} - Approve ho gaya!</p>}
      </div>

      {/* PENDING HAI TOH DOBARA MAT BHEJO */}
      {pending && (
        <div style={{ background: '#fef9c3', border: '2px solid #f59e0b', padding: 14, borderRadius: 12, marginBottom: 12 }}>
          <b>⏳ Tera Payment Pending Hai!</b>
          <p style={{ margin: '4px 0 0', fontSize: 13, wordBreak: 'break-all' }}>₹{pending.amount} - {pending.method === 'Cash' ? '' : 'UTR: '}{pending.utr} - {new Date(pending.created_at).toLocaleString('en-IN')}</p>
          {photoLink(pending.utr) && <p style={{ margin: '4px 0 0', fontSize: 13 }}>📸 <a href={photoLink(pending.utr)} target="_blank" rel="noreferrer">Receipt Photo Dekho</a></p>}
          <p style={{ margin: '4px 0 0', fontSize: 13 }}>Admin Proof check karke Approve kar raha hai - Dobara mat bhejo - Thoda Wait karo!</p>
        </div>
      )}

      {/* PLAN CHUNO */}
      <h3 style={{ margin: '0 0 8px' }}>1️⃣ Plan Chuno:</h3>
      {PLANS.map(p => (
        <div key={p.id} onClick={() => setSelected(p)} style={{ background: selected.id === p.id ? '#0f172a' : '#fff', color: selected.id === p.id ? '#fff' : '#000', padding: 14, borderRadius: 12, marginBottom: 8, cursor: 'pointer', border: selected.id === p.id ? '2px solid #0f172a' : '1px solid #ddd' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{p.name}</b><b>₹{p.price}</b></div>
          <p style={{ margin: '4px 0 0', fontSize: 12, opacity: 0.8 }}>{p.desc} - {p.days} Din</p>
          {selected.id === p.id && <p style={{ margin: '6px 0 0', fontSize: 12, fontWeight: 'bold' }}>✅ Selected</p>}
        </div>
      ))}

      {/* PAYMENT KARO */}
      <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
        <h3 style={{ margin: '0 0 8px' }}>2️⃣ Payment Karo:</h3>
        <p style={{ margin: '0 0 4px', fontSize: 13 }}>Kisi bhi UPI App se - Google Pay / PhonePe / Paytm se:</p>
        <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>UPI ID - Isko Copy karke Pay karo:</p>
          <h2 style={{ margin: '4px 0' }}>{MY_UPI}</h2>
          <p style={{ margin: 0, fontSize: 13 }}>Naam: {MY_NAME} - Amount: <b>₹{selected.price}</b></p>
          <button onClick={() => { navigator.clipboard.writeText(MY_UPI); alert('✅ UPI Copy ho gaya!') }} style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>📋 UPI Copy Karo</button>
        </div>
        <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0' }}>UPI se diya hai toh 12 Digit ka UTR neeche daalo. Cash diya hai toh neeche Cash wala button dabake Receipt ka Proof do.</p>
      </div>

      {/* PROOF BHARO */}
      <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
        <h3 style={{ margin: '0 0 8px' }}>{method === 'Cash' ? '3️⃣ Cash ka Proof Do - Receipt Number ya Photo:' : '3️⃣ UTR / Transaction ID Daalo:'}</h3>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <button onClick={() => setMethod('UPI')} style={{ flex: 1, background: method === 'UPI' ? '#0f172a' : '#f1f5f9', color: method === 'UPI' ? '#fff' : '#000', border: 'none', padding: 10, borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>UPI</button>
          <button onClick={() => setMethod('Cash')} style={{ flex: 1, background: method === 'Cash' ? '#0f172a' : '#f1f5f9', color: method === 'Cash' ? '#fff' : '#000', border: 'none', padding: 10, borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>Cash Diya Hai</button>
        </div>

        {method === 'UPI' && (
          <input value={utr} onChange={e => setUtr(e.target.value)} placeholder="UTR - Jaise: 412345678901" style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 15, boxSizing: 'border-box' }} />
        )}

        {method === 'Cash' && (
          <div>
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 10, fontSize: 13, lineHeight: 1.7, color: '#92400e' }}>
              <b>⚠️ Bina Proof ke Cash Approve nahi hoga!</b><br />
              Cash dete time jo <b>Receipt</b> mili thi, uska <b>Number + Date</b> likho, <b>ya</b> usi Receipt ki <b>Photo ka Link</b> daalo. Dono de doge toh Approve jaldi hoga.
            </div>

            <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', margin: '12px 0 4px' }}>🧾 Receipt Number:</label>
            <input value={receiptNo} onChange={e => setReceiptNo(e.target.value)} placeholder="Jaise: 4521" style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 15, boxSizing: 'border-box' }} />

            <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', margin: '12px 0 4px' }}>📅 Receipt ki Date - Cash Kab Diya Tha:</label>
            <input type="date" value={receiptDate} onChange={e => setReceiptDate(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 15, boxSizing: 'border-box', background: '#fff' }} />

            <div style={{ textAlign: 'center', color: '#94a3b8', fontWeight: 'bold', fontSize: 13, margin: '14px 0 10px' }}>— YA —</div>

            <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', margin: '0 0 4px' }}>📸 Receipt ki Photo ka Link:</label>
            <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 8px', lineHeight: 1.6 }}>
              Step 1: Neeche wala button dabao, ImgBazar site khulegi<br />
              Step 2: Waha Receipt ki Photo upload karo<br />
              Step 3: Jo link mile, use copy karke yaha paste kar do
            </p>
            <a href={UPLOAD_SITE} target="_blank" rel="noreferrer" style={{ display: 'block', background: '#7c3aed', color: '#fff', padding: 13, borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', textAlign: 'center', marginBottom: 8 }}>
              📸 Receipt Photo Upload Karo - ImgBazar Khulega →
            </a>
            <input value={receiptUrl} onChange={e => setReceiptUrl(e.target.value)} placeholder="Photo ka Link yaha paste karo - ImgBazar se jo link mila" style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 14, boxSizing: 'border-box' }} />
            {receiptUrl.trim().toLowerCase().startsWith('http') && (
              <p style={{ fontSize: 13, margin: '8px 0 0' }}>✅ Link mil gaya - <a href={receiptUrl.trim()} target="_blank" rel="noreferrer">Photo Khul Rahi Hai ya Nahi, Check Karo</a></p>
            )}
          </div>
        )}

        <button onClick={submit} disabled={loading} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: 14, borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%', marginTop: 14, fontSize: 16 }}>
          {loading ? 'Bhej raha hu...' : `✅ ₹${selected.price} - Payment Request Bhejo`}
        </button>
        <p style={{ fontSize: 11, color: '#64748b', textAlign: 'center', margin: '8px 0 0' }}>Admin Proof check karke Approve karega, tabhi Plan On hoga!</p>
      </div>

      {/* HISTORY */}
      <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
        <h3 style={{ margin: '0 0 8px' }}>📜 Meri Payment History</h3>
        {myPayments.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Abhi koi Payment nahi bheja!</p>}
        {myPayments.map(p => (
          <div key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid #eee', fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
              <span>₹{p.amount} - {p.method} - {new Date(p.created_at).toLocaleDateString('en-IN')}</span>
              <span style={{ background: p.status === 'approved' ? '#16a34a' : p.status === 'rejected' ? '#dc2626' : '#f59e0b', color: '#fff', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>{p.status.toUpperCase()}</span>
            </div>
            <div style={{ color: '#64748b', fontSize: 12, marginTop: 2, wordBreak: 'break-all' }}>{p.method === 'Cash' ? '' : 'UTR: '}{p.utr}</div>
            {photoLink(p.utr) && <div style={{ fontSize: 12, marginTop: 2 }}>📸 <a href={photoLink(p.utr)} target="_blank" rel="noreferrer">Receipt Photo Dekho</a></div>}
          </div>
        ))}
      </div>
    </div>
  )
}
