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

  // 👇 YAHAN APNA UPI ID / NUMBER DAAL DE - OWNER YAHIN PE PAYMENT KAREGA
  const MY_UPI = '9823456789@paytm'
  const MY_NAME = 'BAHI KHATA'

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
    // ⭐ FIX - Cash pe UTR wala check nahi lagega, koi bhi text chalega
    if (method === 'Cash') {
      if (!utr.trim()) return alert('⚠️ Cash kisko diya, kab diya - Likho! Bina likhe Verify nahi hoga!')
    } else {
      if (!utr.trim()) return alert('⚠️ UTR / Transaction ID daalo! Bina UTR ke Verify nahi hoga!')
      if (utr.trim().length < 6) return alert('⚠️ UTR galat lag raha hai - Poora 12 Digit wala daalo!')
    }
    if (!confirm(`₹${selected.price} - ${selected.name} - ${method === 'Cash' ? 'Cash: ' : 'UTR: '}${utr} - Bheju?`)) return
    setLoading(true)
    const { error } = await supabase.from('payments').insert({
      owner_id: user.id,
      owner_email: user.email,
      amount: selected.price,
      method,
      utr: utr.trim(),
      plan: 'paid',
      days: selected.days,
      status: 'pending'
    })
    setLoading(false)
    if (error) return alert(error.message)
    alert('✅ Payment Request Bhej diya! Admin Approve karte hi Plan On ho jayega - Thoda Wait karo!')
    setUtr('')
    load()
  }

  const pending = myPayments.find(p => p.status === 'pending')
  const lastApproved = myPayments.find(p => p.status === 'approved')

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
          <p style={{ margin: '4px 0 0', fontSize: 13 }}>₹{pending.amount} - {pending.method === 'Cash' ? 'Cash: ' : 'UTR: '}{pending.utr} - {new Date(pending.created_at).toLocaleString('en-IN')}</p>
          <p style={{ margin: '4px 0 0', fontSize: 13 }}>Admin Approve kar raha hai - Dobara mat bhejo - Thoda Wait karo!</p>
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
        <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0' }}>Payment karne ke baad UPI App me jo 12 Digit ka UTR / Transaction ID milta hai - Wo neeche daalo!</p>
      </div>

      {/* UTR BHARO */}
      <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
        <h3 style={{ margin: '0 0 8px' }}>{method === 'Cash' ? '3️⃣ Cash - Kisko Diya, Kab Diya Likho:' : '3️⃣ UTR / Transaction ID Daalo:'}</h3>
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <button onClick={() => setMethod('UPI')} style={{ flex: 1, background: method === 'UPI' ? '#0f172a' : '#f1f5f9', color: method === 'UPI' ? '#fff' : '#000', border: 'none', padding: 10, borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>UPI</button>
          <button onClick={() => setMethod('Cash')} style={{ flex: 1, background: method === 'Cash' ? '#0f172a' : '#f1f5f9', color: method === 'Cash' ? '#fff' : '#000', border: 'none', padding: 10, borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>Cash Diya Hai</button>
        </div>
        <input value={utr} onChange={e => setUtr(e.target.value)} placeholder={method === 'Cash' ? 'Cash - Kisko Diya? Kab Diya? - Likho' : 'UTR - Jaise: 412345678901'} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 15, boxSizing: 'border-box' }} />
        <button onClick={submit} disabled={loading} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: 14, borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%', marginTop: 10, fontSize: 16 }}>
          {loading ? 'Bhej raha hu...' : `✅ ₹${selected.price} - Payment Request Bhejo`}
        </button>
        <p style={{ fontSize: 11, color: '#64748b', textAlign: 'center', margin: '8px 0 0' }}>Admin Approve karte hi Plan turant On ho jayega!</p>
      </div>

      {/* HISTORY */}
      <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
        <h3 style={{ margin: '0 0 8px' }}>📜 Meri Payment History</h3>
        {myPayments.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Abhi koi Payment nahi bheja!</p>}
        {myPayments.map(p => (
          <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #eee', fontSize: 13, flexWrap: 'wrap', gap: 4 }}>
            <span>₹{p.amount} - {p.method} - {p.method === 'Cash' ? 'Cash: ' : 'UTR: '}{p.utr} - {new Date(p.created_at).toLocaleDateString('en-IN')}</span>
            <span style={{ background: p.status === 'approved' ? '#16a34a' : p.status === 'rejected' ? '#dc2626' : '#f59e0b', color: '#fff', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>{p.status.toUpperCase()}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
