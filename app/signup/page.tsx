'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)

  async function handleSignup() {
    if (!name || !email || !password) return alert('Sab bharo - Naam, Email, Password')
    if (password.length < 6) return alert('Password kam se kam 6 letter ka rakho')
    setLoading(true)
    // 🔒 FIX: Pehle purane Owner ka shop_id hatao - Nahi toh naye Owner ko purani dukaan dikhegi
    localStorage.removeItem('current_shop_id')
    localStorage.removeItem('current_shop_name')
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: name, role: 'owner' } }
    })
    setLoading(false)
    if (error) return alert(error.message)
    if (data.user) {
      // 👑 SUPER ADMIN - Signup ke baad - Profile banao - 7 Din Trial
      await supabase.from('profiles').insert({
        id: data.user.id,
        email: data.user.email,
        full_name: name,
        role: 'owner',
        status: 'trial',
        plan: 'trial',
        plan_expiry: new Date(Date.now() + 7*24*60*60*1000).toISOString().slice(0,10)
      })
      alert(`✅ Account ban gaya ${name}! 7 Din Free Trial mil gaya - Ab Login karo`)
      window.location.href = '/login'
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#eef2f7', padding: 16, fontFamily: 'system-ui' }}>
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        @keyframes slideDown { from {opacity:0; transform: translateY(-20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes fadeUp { from {opacity:0; transform: translateY(20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes shine { 0%{background-position: -200% center} 100%{background-position: 200% center} }
        @keyframes floatBadge { 0%,100%{transform: translateY(0)} 50%{transform: translateY(-3px)} }
        .header { animation: slideDown 0.6s ease; }
        .card { animation: fadeUp 0.6s ease; }
        .dash-title { font-size: 22px; font-weight: 900; letter-spacing: 3px; margin: 14px 0 2px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a,#0f172a); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: shine 3s linear infinite; display: inline-block; }
        .dash-badge { display:inline-block; background:#16a34a; color:#fff; font-size:11px; font-weight:bold; padding:4px 10px; border-radius:20px; margin-left:8px; vertical-align:middle; animation: floatBadge 2s ease-in-out infinite; }
        .dash-line { height:3px; border-radius:10px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a); margin: 4px 0 12px; }
        .btn { transition: all 0.2s ease; } .btn:hover { transform: translateY(-2px) scale(1.02); box-shadow: 0 8px 20px rgba(15,23,42,0.35); } .btn:active { transform: scale(0.97); }
        @media (min-width: 768px) { .dash-title { font-size: 28px !important; letter-spacing: 5px; } }
      `}</style>

      <div style={{ maxWidth: 420, margin: '0 auto' }}>
        <div className="header" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 20, borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.2)', textAlign: 'left' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <span style={{ background: '#16a34a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>🏪 Bahi-Khata ERP</span>
            <span style={{ background: '#fff', color: '#0f172a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>● LIVE</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 28 }}>📒 Bahi-Khata ERP</h1>
          <p style={{ margin: '6px 0 0', opacity: 0.8, fontSize: 13 }}>Complete Shop ERP - Apni Dukaan ka Hisaab</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <span style={{ background: '#16a34a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>🎉 7 Din Free Trial</span>
            <span style={{ background: '#dc2626', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>💳 Koi Card Nahi Chahiye</span>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <span className="dash-title">✨ SIGNUP ✨</span>
          <span className="dash-badge">● LIVE</span>
          <div className="dash-line"></div>
          <p style={{ margin: '0 0 4px', fontSize: 12, color: '#64748b', letterSpacing: 1 }}>👆 APNA ACCOUNT BANAO - APNI DUKAAN SHURU KARO</p>
        </div>

        <div className="card" style={{ background: '#fff', padding: 20, borderRadius: 16, marginTop: 12, border: '1px solid #e2e8f0', boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 20 }}>🆕 Free Account Banao - Owner</h3>
          <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>Tum Owner banoge - Tumhari Dukaan sirf tumhe dikhegi, kisi aur ko nahi</p>

          <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>👤 Tumhara Naam</label>
          <input placeholder="Tumhara Naam - Jaise Rav" value={name} onChange={e => setName(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', outline: 'none', fontSize: 14 }} />

          <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>📧 Email</label>
          <input placeholder="Email - jaise rav@gmail.com" value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', outline: 'none', fontSize: 14 }} />

          <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>🔑 Password</label>
          <div style={{ position: 'relative', margin: '6px 0 4px' }}>
            <input type={showPass ? 'text' : 'password'} placeholder="Password - Kam se kam 6 letter" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSignup()} style={{ width: '100%', padding: 12, paddingRight: 50, borderRadius: 10, border: '1px solid #ddd', outline: 'none', fontSize: 14 }} />
            <button onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 6, top: 6, background: '#f1f5f9', border: 'none', padding: '6px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 'bold' }}>{showPass ? '🙈 Hide' : '👁️ Show'}</button>
          </div>
          <p style={{ fontSize: 11, color: password.length > 0 && password.length < 6 ? '#dc2626' : '#94a3b8', margin: '0 0 12px' }}>{password.length > 0 && password.length < 6 ? `⚠️ Abhi ${password.length} letter hai - ${6 - password.length} aur chahiye` : 'Kam se kam 6 letter ka Password rakho'}</p>

          <button onClick={handleSignup} disabled={loading} className="btn" style={{ width: '100%', background: '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>{loading ? 'Ban raha hai...' : '✅ Free Account Banao'}</button>

          <p style={{ textAlign: 'center', fontSize: 13, margin: '14px 0 0' }}>Pehle se Account hai? <a href="/login" style={{ fontWeight: 'bold', color: '#0f172a' }}>Login Karo →</a></p>
        </div>

        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 12, marginTop: 12, textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 12, color: '#166534', lineHeight: 1.6 }}><b>🔒 100% Private</b><br />Tumhara Data sirf tumhara hai - Dusre Owner ko tumhari Dukaan / Customer / Hisab kuch nahi dikhega</p>
        </div>

        <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>🚀 Kya-Kya Milega?</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.8 }}>✅ Dashboard - Multi Shop<br />✅ Billing - Cash + Credit<br />✅ Credit Ledger - Udhaar / Jama<br />✅ Stock + Customer + Reminder<br />✅ Daily Report + Profit - Sab Fixed Hisab</p>
        </div>

        <p style={{ textAlign: 'center', fontSize: 11, color: '#94a3b8', marginTop: 12 }}>Bahi-Khata ERP • Har Owner ka Data 100% Private • 7 Din Free Trial</p>
      </div>
    </div>
  )
}
