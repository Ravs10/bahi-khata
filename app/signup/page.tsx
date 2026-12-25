'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Signup() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [showGuide, setShowGuide] = useState(false)

  // ⭐ NAYA - Phone number saaf karo, +91 aur aage wala 0 hata do
  function saafPhone(v: string) {
    const ank = String(v || '').replace(/\D/g, '')
    if (!ank) return ''
    return ank.slice(-10)
  }
  function phoneSahiHai(v: string) {
    const ank = String(v || '').replace(/\D/g, '')
    return ank.length >= 10 && ank.length <= 12
  }
  const cleanPhone = saafPhone(phone)
  const phoneSahi = phoneSahiHai(phone)

  // ⭐ NAYA - Strong password ki jaanch
  const aamPassword = ['password', '123456', '12345678', '123456789', 'qwerty', 'abc123', '111111', '123123', 'admin', 'letmein', 'welcome', 'india', 'bharat', 'dukaan', 'kirana']
  const passChhota = password.toLowerCase()
  const naamKaHissa = name.trim().toLowerCase().split(' ')[0]
  const emailKaHissa = email.trim().toLowerCase().split('@')[0]
  const passChecks = [
    { label: 'Kam se kam 8 letter', ok: password.length >= 8 },
    { label: 'Ek bada akshar (A-Z)', ok: /[A-Z]/.test(password) },
    { label: 'Ek chhota akshar (a-z)', ok: /[a-z]/.test(password) },
    { label: 'Ek ank (0-9)', ok: /[0-9]/.test(password) },
    { label: 'Ek nishan (@ # $ % !)', ok: /[^A-Za-z0-9]/.test(password) },
    {
      label: 'Naam, email ya number na ho',
      ok: password.length > 0 &&
        !(naamKaHissa.length >= 3 && passChhota.includes(naamKaHissa)) &&
        !(emailKaHissa.length >= 3 && passChhota.includes(emailKaHissa)) &&
        !(cleanPhone.length === 10 && password.includes(cleanPhone)) &&
        !(cleanPhone.length === 10 && password.includes(cleanPhone.slice(-4)))
    },
    { label: 'Aam password na ho', ok: password.length > 0 && !aamPassword.some(w => passChhota.includes(w)) },
  ]
  const passScore = passChecks.filter(c => c.ok).length
  const passMajboot = passChecks.every(c => c.ok)
  const passLabel = password.length === 0 ? '' : passScore <= 2 ? '🔴 Bahut kamzor' : passScore <= 4 ? '🟠 Kamzor' : passScore <= 6 ? '🟡 Theek hai, thoda aur' : '🟢 Majboot password'
  const passRang = passScore <= 2 ? '#dc2626' : passScore <= 4 ? '#f59e0b' : passScore <= 6 ? '#eab308' : '#16a34a'

  async function handleSignup() {
    if (loading) return
    if (!name.trim() || !phone.trim() || !email.trim() || !password) return alert('Sab bharo - Naam, Phone Number, Email, Password')
    if (!phoneSahi) return alert('📱 Phone number poora 10 ank ka hona chahiye.\n\nAisa likho: 9876543210\n+91 wala bhi chalega: +91 98765 43210')
    // ⭐ NAYA - Kamzor password par account nahi banega
    if (!passMajboot) {
      const bacha = passChecks.filter(c => !c.ok).map(c => '• ' + c.label).join('\n')
      return alert(`🔑 Password majboot rakho. Ye bacha hai:\n\n${bacha}\n\nAisa rakho jaise: Dukaan@2026\nYaad bhi rahega aur majboot bhi hoga.`)
    }
    setLoading(true)

    // ⭐ NAYA - Account banane se pehle number check karo
    // Warna account ban jayega aur profile nahi banega
    const { data: phoneCheck, error: phoneCheckError } = await supabase.rpc('check_phone_available', { p_phone: cleanPhone })
    if (!phoneCheckError && phoneCheck === 'aadmi') {
      setLoading(false)
      return alert('⚠️ Ye number pehle se kisi aadmi ka hai.\n\nEk number sirf ek aadmi ka hoga. Apna dusra number daalo.\n\nAgar ye tumhara hi number hai aur tumhara account pehle se hai, toh Login karo.')
    }
    if (!phoneCheckError && phoneCheck === 'dukaan') {
      setLoading(false)
      return alert('⚠️ Ye number pehle se kisi dukaan ka hai.\n\nDukaan wala number apna number nahi bana sakte. Apna personal number daalo.')
    }

    // 🔒 FIX: Pehle purane Owner ka shop_id hatao - Nahi toh naye Owner ko purani dukaan dikhegi
    localStorage.removeItem('current_shop_id')
    localStorage.removeItem('current_shop_name')
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(), password,
      options: { data: { full_name: name.trim(), phone: cleanPhone, role: 'owner' } }
    })
    if (error) { setLoading(false); return alert(error.message) }
    if (data.user) {
      // 👑 SUPER ADMIN - Signup ke baad - Profile banao - 7 Din Trial
      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        email: data.user.email,
        full_name: name.trim(),
        phone: cleanPhone,
        role: 'owner',
        status: 'trial',
        plan: 'trial',
        plan_expiry: new Date(Date.now() + 7*24*60*60*1000).toISOString().slice(0,10)
      })
      setLoading(false)
      if (profileError) {
        return alert(profileError.message.includes('profiles_one_phone')
          ? '⚠️ Ye number pehle se kisi aadmi ka hai. Account ban gaya hai par profile nahi bana. Login karke dekho, dikkat aaye toh Admin se baat karo.'
          : 'Account ban gaya par profile nahi bana: ' + profileError.message + '\n\nLogin karke dekho, dikkat aaye toh Admin se baat karo.')
      }
      alert(`✅ Account ban gaya ${name.trim()}! 7 Din Free Trial mil gaya - Ab Login karo`)
      window.location.href = '/login'
    } else {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#eef2f7', padding: 16, fontFamily: 'system-ui' }}>
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; overflow-x:hidden; }
        @keyframes slideDown { from {opacity:0; transform: translateY(-20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes fadeUp { from {opacity:0; transform: translateY(20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes slideUp { from {opacity:0; transform: translateY(24px)} to {opacity:1; transform: translateY(0)} }
        @keyframes shine { 0%{background-position: -200% center} 100%{background-position: 200% center} }
        @keyframes floatBadge { 0%,100%{transform: translateY(0)} 50%{transform: translateY(-3px)} }
        @keyframes floaty { 0%,100%{transform: translateY(0)} 50%{transform: translateY(-6px)} }
        @keyframes tickPop { 0%{transform: scale(0.4)} 70%{transform: scale(1.35)} 100%{transform: scale(1)} }
        .header { animation: slideDown 0.6s ease; transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .header:hover { transform: translateY(-3px); box-shadow: 0 18px 38px rgba(15,23,42,0.28); }
        .card { animation: fadeUp 0.6s ease both; transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .card:hover { transform: translateY(-3px); box-shadow: 0 16px 34px rgba(15,23,42,0.14); }
        .slide-up { animation: slideUp 0.35s ease both; }
        .floaty { display:inline-block; animation: floaty 3s ease-in-out infinite; }
        .tick-pop { display:inline-block; animation: tickPop 0.3s ease both; }
        .dash-title { font-size: 22px; font-weight: 900; letter-spacing: 3px; margin: 14px 0 2px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a,#0f172a); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: shine 3s linear infinite; display: inline-block; }
        .dash-badge { display:inline-block; background:#16a34a; color:#fff; font-size:11px; font-weight:bold; padding:4px 10px; border-radius:20px; margin-left:8px; vertical-align:middle; animation: floatBadge 2s ease-in-out infinite; }
        .dash-line { height:3px; border-radius:10px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a); margin: 4px 0 12px; }
        .btn { transition: all 0.2s ease; font-family: inherit; } .btn:hover { transform: translateY(-2px) scale(1.02); box-shadow: 0 8px 20px rgba(15,23,42,0.35); } .btn:active { transform: scale(0.97); }
        .btn:disabled { transform:none; box-shadow:none; cursor:not-allowed; opacity:0.7; }
        .signup-input { width:100%; min-width:0; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; font-family:inherit; transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease; }
        .signup-input:hover { border-color:#94a3b8; }
        .signup-input:focus { border-color:#16a34a !important; box-shadow:0 0 0 3px rgba(22,163,74,0.18); transform:translateY(-1px); }
        .pass-row { display:flex; gap:8px; align-items:center; font-size:12.5px; padding:3px 0; transition: color 0.2s ease, transform 0.2s ease; }
        .pass-row:hover { transform: translateX(3px); }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition: background 0.2s ease, padding-left 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition: transform 0.2s ease, background 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
        @media (min-width: 768px) { .dash-title { font-size: 28px !important; letter-spacing: 5px; } }
      `}</style>

      <div style={{ maxWidth: 420, margin: '0 auto' }}>
        <div className="header" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 20, borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.2)', textAlign: 'left' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <span style={{ background: '#16a34a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>🏪 Bahi-Khata ERP</span>
            <span style={{ background: '#fff', color: '#0f172a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>● LIVE</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 28 }}><span className="floaty">📒</span> Bahi-Khata ERP</h1>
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
          <input className="signup-input" placeholder="Tumhara Naam - Jaise Rav" value={name} onChange={e => setName(e.target.value)} style={{ margin: '6px 0 12px' }} />

          <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>📱 Phone Number</label>
          <input className="signup-input" type="tel" inputMode="numeric" placeholder="Phone Number - 9876543210" value={phone} onChange={e => setPhone(e.target.value)} style={{ margin: '6px 0 4px' }} />
          {phone.trim() && !phoneSahi && (
            <p className="slide-up" style={{ fontSize: 11, color: '#dc2626', fontWeight: 'bold', margin: '0 0 12px' }}>⚠️ Number poora 10 ank ka hona chahiye. +91 wala bhi chalega.</p>
          )}
          {phone.trim() && phoneSahi && (
            <p className="slide-up" style={{ fontSize: 11, color: '#166534', fontWeight: 'bold', margin: '0 0 12px' }}>✅ Number sahi hai: {cleanPhone}</p>
          )}
          {!phone.trim() && (
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '0 0 12px' }}>Apna number daalo. Ek number sirf ek aadmi ka hoga, dusra aadmi wahi number nahi de payega.</p>
          )}

          <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>📧 Email</label>
          <input className="signup-input" type="email" placeholder="Email - jaise rav@gmail.com" value={email} onChange={e => setEmail(e.target.value)} autoCapitalize="none" autoCorrect="off" style={{ margin: '6px 0 12px' }} />

          <label style={{ fontSize: 12, fontWeight: 'bold', color: '#64748b' }}>🔑 Password - Majboot Rakho</label>
          <div style={{ position: 'relative', margin: '6px 0 4px' }}>
            <input className="signup-input" type={showPass ? 'text' : 'password'} placeholder="Password - Jaise Dukaan@2026" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSignup()} style={{ paddingRight: 50, borderColor: password ? passRang : '#ddd' }} />
            <button onClick={() => setShowPass(!showPass)} className="btn" style={{ position: 'absolute', right: 6, top: 6, background: '#f1f5f9', border: 'none', padding: '6px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 'bold' }}>{showPass ? '🙈 Hide' : '👁️ Show'}</button>
          </div>

          {password.length > 0 ? (
            <div className="slide-up" style={{ background: passMajboot ? '#f0fdf4' : '#fffbeb', border: `1px solid ${passMajboot ? '#bbf7d0' : '#fde68a'}`, padding: 12, borderRadius: 12, margin: '8px 0 12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 'bold', color: passRang }}>
                <span>{passLabel}</span>
                <span>{passScore} / {passChecks.length}</span>
              </div>
              <div style={{ height: 9, background: '#e2e8f0', borderRadius: 10, overflow: 'hidden', margin: '8px 0 10px' }}>
                <div style={{ width: `${(passScore / passChecks.length) * 100}%`, height: '100%', background: passRang, borderRadius: 10, transition: 'width 0.35s ease, background 0.35s ease' }}></div>
              </div>
              {passChecks.map(c => (
                <div key={c.label} className="pass-row" style={{ color: c.ok ? '#166534' : '#94a3b8', fontWeight: c.ok ? 'bold' : 'normal' }}>
                  <span className={c.ok ? 'tick-pop' : ''}>{c.ok ? '✅' : '⬜'}</span>
                  <span>{c.label}</span>
                </div>
              ))}
              {passMajboot && <p className="slide-up" style={{ margin: '8px 0 0', fontSize: 12, color: '#166534', fontWeight: 'bold' }}>🟢 Password majboot hai. Ise yaad rakho, kisi ko mat batao.</p>}
            </div>
          ) : (
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '0 0 12px', lineHeight: 1.6 }}>
              Kam se kam 8 letter, ek bada akshar, ek chhota akshar, ek ank aur ek nishan. Jaise <b>Dukaan@2026</b>
            </p>
          )}

          <button onClick={handleSignup} disabled={loading} className="btn" style={{ width: '100%', background: loading ? '#94a3b8' : '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>{loading ? '⏳ Ban raha hai...' : '✅ Free Account Banao'}</button>

          <p style={{ textAlign: 'center', fontSize: 13, margin: '14px 0 0' }}>Pehle se Account hai? <a href="/login" style={{ fontWeight: 'bold', color: '#0f172a' }}>Login Karo →</a></p>
        </div>

        <div className="card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 12, marginTop: 12, textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 12, color: '#166534', lineHeight: 1.6 }}><b>🔒 100% Private</b><br />Tumhara Data sirf tumhara hai - Dusre Owner ko tumhari Dukaan / Customer / Hisab kuch nahi dikhega</p>
        </div>

        <div className="card" style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>🚀 Kya-Kya Milega?</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.8 }}>✅ Dashboard - Multi Shop<br />✅ Billing - Cash + Credit<br />✅ Credit Ledger - Udhaar / Jama<br />✅ Stock + Customer + Reminder<br />✅ Daily Report + Profit - Sab Fixed Hisab</p>
        </div>

        <div className="card" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 14, borderRadius: 12, marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <b style={{ fontSize: 14 }}>📖 Account Kaise Bane - Guide</b>
            <button onClick={() => setShowGuide(!showGuide)} className="btn" style={{ padding: '7px 12px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>
              {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
            </button>
          </div>
          {showGuide && (
            <div className="slide-up" style={{ marginTop: 4 }}>
              <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Apna <b>naam</b> likho. Yahi naam dukaan me Owner ke roop me dikhega.</div></div>
              <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Apna <b>phone number</b> likho, poora <b>10 ank</b> ka. <b>+91</b> laga ke likho ya bina, dono chalega. <b>Ek number sirf ek aadmi ka hoga.</b> Wahi number pehle se kisi aadmi ya kisi dukaan ka hai toh account nahi banega aur app bata dega. Apna wahi number tum apni saari dukaanon par de sakte ho.</div></div>
              <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Apna <b>email</b> likho. Login isi email se hoga, isliye sahi likho aur yaad rakho.</div></div>
              <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Password majboot rakho.</b> Kam se kam <b>8 letter</b>, ek <b>bada akshar</b>, ek <b>chhota akshar</b>, ek <b>ank</b> aur ek <b>nishan</b> jaise @ ya #. Jaise <b>Dukaan@2026</b>. Likhte time neeche patti dikhegi aur tick lagta jayega ki kya bacha hai. Patti <b>hari</b> ho jaye toh password majboot hai. Apna naam, email, phone number ya <b>123456</b> jaisa aam password nahi chalega, kyunki chor sabse pehle yahi try karta hai. <b>👁️ Show</b> dabake dekh sakte ho ki sahi likha hai ya nahi.</div></div>
              <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>✅ Free Account Banao</b> dabao. <b>7 din ka free trial</b> milega, koi card nahi chahiye. Phir Login page par jaake email aur password se login karo.</div></div>
              <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Login ke baad <b>Shop Setup</b> me jaake apni pehli dukaan banao. Manager ya Staff ko bhi pehle yahi se account banana padega, phir Owner unhe dukaan me jodega.</div></div>
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12, marginTop: 12 }}>
                <b style={{ fontSize: 13.5 }}>⚠️ Chaar baat yaad rakho</b>
                <div style={{ fontSize: 13, lineHeight: 1.75, marginTop: 5 }}>
                  1. <b>Ek number ek hi aadmi ka</b> hoga. Apna asli number daalo, dusre ka daala toh baad me dikkat hogi.<br />
                  2. Password <b>majboot rakho aur kisi ko mat batao</b>, Manager ko bhi nahi. Manager ka apna account hota hai.<br />
                  3. Email aur password <b>yaad rakho</b>, login usi se hoga.<br />
                  4. Pehle se account hai toh naya mat banao, <b>Login</b> karo.
                </div>
              </div>
            </div>
          )}
        </div>

        <p style={{ textAlign: 'center', fontSize: 11, color: '#94a3b8', marginTop: 12 }}>Bahi-Khata ERP • Har Owner ka Data 100% Private • 7 Din Free Trial</p>
      </div>
    </div>
  )
}
