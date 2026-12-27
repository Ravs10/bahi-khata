'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
// ⭐ NAYA - Ek se zyada dukaan wala Owner Sab Dukaan page par land karega
import { landingPathAfterLogin } from '../../lib/shop'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  // ⭐ NAYA - Password bhool gaya wala hissa
  const [forgot, setForgot] = useState(false)
  const [resetMode, setResetMode] = useState(false)
  const [newPass, setNewPass] = useState('')
  const [newPass2, setNewPass2] = useState('')

  // ⭐ NAYA - Reset link se aaya hai toh naya password maango.
  // Pehle se login hai toh seedha andar bhejo, yaha atka mat rakho.
  useEffect(() => {
    const hash = window.location.hash || ''
    if (hash.includes('type=recovery')) { setResetMode(true); return }
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) window.location.href = await landingPathAfterLogin()
    })()
  }, [])

  async function handleLogin() {
    if (!email.trim() || !password) return alert('Email + Password daalo')
    setLoading(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    if (error) { setLoading(false); return alert(error.message) }
    // ⭐ BADLA - Dukaan gin ke sahi page par bhejo
    if (data.user) window.location.href = await landingPathAfterLogin()
    else setLoading(false)
  }

  // ⭐ NAYA - Password badalne ka link email par bhejo
  async function handleForgot() {
    if (!email.trim()) return alert('Pehle apna Email daalo, link usi par jayega')
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: window.location.origin + '/login',
    })
    setLoading(false)
    if (error) return alert(error.message)
    alert(`📧 Link bhej diya hai ${email.trim()} par.\n\nEmail kholo, link dabao, naya password bhar do.\nLink na dikhe toh Spam wala khana bhi dekh lena.`)
    setForgot(false)
  }

  // ⭐ NAYA - Link se aake naya password set karo
  async function handleNewPassword() {
    if (newPass.length < 6) return alert('Password kam se kam 6 akshar ka rakho')
    if (newPass !== newPass2) return alert('Dono password ek jaise nahi hai, dobara likho')
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password: newPass })
    if (error) { setLoading(false); return alert(error.message) }
    alert('✅ Password badal gaya. Ab andar ja rahe ho.')
    window.location.href = await landingPathAfterLogin()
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
        .input { width:100%; padding:14px 12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .input:focus { border-color:#0f172a; box-shadow: 0 0 0 2px rgba(15,23,42,0.1); }
        .btn { transition: all 0.2s ease; } .btn:hover { transform: translateY(-2px) scale(1.02); box-shadow: 0 8px 20px rgba(15,23,42,0.35); } .btn:active { transform: scale(0.97); }
        @media (min-width: 768px) { .dash-title { font-size: 28px !important; letter-spacing: 5px; } }
      `}</style>

      <div style={{ maxWidth: 420, margin: '0 auto' }}>
        {/* DASHBOARD Jaisa HEADER - Screenshot 1 wala */}
        <div className="header" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 20, borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.2)', textAlign: 'left' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <span style={{ background: '#16a34a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>🏪 Bahi-Khata ERP</span>
            <span style={{ background: '#fff', color: '#0f172a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>● LIVE</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 28 }}>📒 Bahi-Khata ERP</h1>
          <p style={{ margin: '6px 0 0', opacity: 0.8, fontSize: 13 }}>Complete Shop ERP - Apni Dukaan ka Hisaab</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <span style={{ background: '#16a34a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>✅ Safe & Secure</span>
            <span style={{ background: '#dc2626', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>🔒 100% Private</span>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <span className="dash-title">✨ LOGIN ✨</span>
          <span className="dash-badge">● LIVE</span>
          <div className="dash-line"></div>
          <p style={{ margin: '0 0 4px', fontSize: 12, color: '#64748b', letterSpacing: 1 }}>👆 APNI DUKAAN KA HISAAB - IN ONE PLACE - FIXED HISAB</p>
        </div>

        {/* LOGIN CARD */}
        <div className="card" style={{ background: '#fff', padding: 20, borderRadius: 16, marginTop: 12, border: '1px solid #e2e8f0', boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          {resetMode ? (
            <>
              <h3 style={{ margin: '0 0 4px', fontSize: 20 }}>🔑 Naya Password Banao</h3>
              <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>Email wale link se aaye ho. Naya password do baar likho.</p>
              <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>🔑 Naya Password</label>
              <input type={showPass ? 'text' : 'password'} placeholder="Kam se kam 6 akshar" value={newPass} onChange={e => setNewPass(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', outline: 'none', fontSize: 14 }} />
              <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>🔑 Dobara Wahi Password</label>
              <div style={{ position: 'relative', margin: '6px 0 14px' }}>
                <input type={showPass ? 'text' : 'password'} placeholder="Dobara likho" value={newPass2} onChange={e => setNewPass2(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleNewPassword()} style={{ width: '100%', padding: 12, paddingRight: 50, borderRadius: 10, border: '1px solid #ddd', outline: 'none', fontSize: 14 }} />
                <button onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 6, top: 6, background: '#f1f5f9', border: 'none', padding: '6px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 'bold' }}>{showPass ? '🙈 Hide' : '👁️ Show'}</button>
              </div>
              <button onClick={handleNewPassword} disabled={loading} className="btn" style={{ width: '100%', background: '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>{loading ? 'Save ho raha hai...' : '✅ Naya Password Save Karo'}</button>
            </>
          ) : forgot ? (
            <>
              <h3 style={{ margin: '0 0 4px', fontSize: 20 }}>🤔 Password Bhool Gaye?</h3>
              <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>Apna Email daalo, password badalne ka link usi par jayega.</p>
              <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>📧 Email</label>
              <input placeholder="Email - jaise rav@gmail.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleForgot()} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 14px', outline: 'none', fontSize: 14 }} />
              <button onClick={handleForgot} disabled={loading} className="btn" style={{ width: '100%', background: '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>{loading ? 'Link bhej raha hu...' : '📧 Link Bhejo'}</button>
              <p style={{ textAlign: 'center', fontSize: 13, margin: '14px 0 0' }}><a href="#" onClick={e => { e.preventDefault(); setForgot(false) }} style={{ fontWeight: 'bold', color: '#0f172a' }}>← Wapas Login Karo</a></p>
            </>
          ) : (
            <>
              <h3 style={{ margin: '0 0 4px', fontSize: 20 }}>🔐 Login Karo</h3>
              <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>Apne Email + Password se Login karo - Teri hi Dukaan khulegi</p>

              <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>📧 Email</label>
              <input placeholder="Email - jaise rav@gmail.com" value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', outline: 'none', fontSize: 14 }} />

              <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>🔑 Password</label>
              <div style={{ position: 'relative', margin: '6px 0 6px' }}>
                <input type={showPass ? 'text' : 'password'} placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleLogin()} style={{ width: '100%', padding: 12, paddingRight: 50, borderRadius: 10, border: '1px solid #ddd', outline: 'none', fontSize: 14 }} />
                <button onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 6, top: 6, background: '#f1f5f9', border: 'none', padding: '6px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 'bold' }}>{showPass ? '🙈 Hide' : '👁️ Show'}</button>
              </div>
              <div style={{ textAlign: 'right', marginBottom: 12 }}>
                <a href="#" onClick={e => { e.preventDefault(); setForgot(true) }} style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0284c7' }}>🤔 Password bhool gaye?</a>
              </div>

              <button onClick={handleLogin} disabled={loading} className="btn" style={{ width: '100%', background: '#0f172a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>{loading ? 'Login ho raha hai...' : '✅ Login'}</button>

              <p style={{ textAlign: 'center', fontSize: 13, margin: '14px 0 0' }}>Naya ho? <a href="/signup" style={{ fontWeight: 'bold', color: '#0f172a' }}>Free Account Banao →</a></p>
            </>
          )}
        </div>

        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12, marginTop: 12, textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 12, color: '#92400e', lineHeight: 1.6 }}><b>👔 Staff ho?</b><br />Owner se Invite maango - Owner ka Email + Password mat maango<br />Owner tumhe Manager / Staff banayega, tabhi Dukaan dikhegi</p>
        </div>

        <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>🚀 Kya-Kya Milega?</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.8 }}>✅ Dashboard - Multi Shop<br />✅ Billing - Cash + Credit<br />✅ Credit Ledger - Udhaar / Jama<br />✅ Stock + Customer + Reminder<br />✅ Daily Report + Profit - Sab Fixed Hisab</p>
        </div>

        <p style={{ textAlign: 'center', fontSize: 11, color: '#94a3b8', marginTop: 12 }}>Bahi-Khata ERP • Har Owner ka Data 100% Private • Kisi aur Owner ko tumhara Data nahi dikhega</p>
      </div>
    </div>
  )
}
