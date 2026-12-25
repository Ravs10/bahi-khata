'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Profile() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [passSaving, setPassSaving] = useState(false)
  const [profile, setProfile] = useState<any>(null)
  const [userEmail, setUserEmail] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [stateName, setStateName] = useState('')
  const [pincode, setPincode] = useState('')
  const [puranaPhone, setPuranaPhone] = useState('')
  const [currentPass, setCurrentPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [showGuide, setShowGuide] = useState(false)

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
  const pinSahi = !pincode.trim() || /^\d{6}$/.test(pincode.trim())

  const aamPassword = ['password', '123456', '12345678', '123456789', 'qwerty', 'abc123', '111111', '123123', 'admin', 'letmein', 'welcome', 'india', 'bharat', 'dukaan', 'kirana']
  const passChhota = newPass.toLowerCase()
  const naamKaHissa = name.trim().toLowerCase().split(' ')[0]
  const emailKaHissa = userEmail.trim().toLowerCase().split('@')[0]
  const passChecks = [
    { label: 'Kam se kam 8 letter', ok: newPass.length >= 8 },
    { label: 'Ek bada akshar (A-Z)', ok: /[A-Z]/.test(newPass) },
    { label: 'Ek chhota akshar (a-z)', ok: /[a-z]/.test(newPass) },
    { label: 'Ek ank (0-9)', ok: /[0-9]/.test(newPass) },
    { label: 'Ek nishan (@ # $ % !)', ok: /[^A-Za-z0-9]/.test(newPass) },
    {
      label: 'Naam, email ya number na ho',
      ok: newPass.length > 0 &&
        !(naamKaHissa.length >= 3 && passChhota.includes(naamKaHissa)) &&
        !(emailKaHissa.length >= 3 && passChhota.includes(emailKaHissa)) &&
        !(cleanPhone.length === 10 && newPass.includes(cleanPhone)) &&
        !(cleanPhone.length === 10 && newPass.includes(cleanPhone.slice(-4)))
    },
    { label: 'Aam password na ho', ok: newPass.length > 0 && !aamPassword.some(w => passChhota.includes(w)) },
    { label: 'Purane password se alag ho', ok: newPass.length > 0 && newPass !== currentPass },
  ]
  const passScore = passChecks.filter(c => c.ok).length
  const passMajboot = passChecks.every(c => c.ok)
  const passLabel = newPass.length === 0 ? '' : passScore <= 3 ? '🔴 Bahut kamzor' : passScore <= 5 ? '🟠 Kamzor' : passScore <= 7 ? '🟡 Theek hai, thoda aur' : '🟢 Majboot password'
  const passRang = passScore <= 3 ? '#dc2626' : passScore <= 5 ? '#f59e0b' : passScore <= 7 ? '#eab308' : '#16a34a'

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/login'; return }
      setUserEmail(user.email || '')
      const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      if (error || !data) {
        alert('Profile nahi mila. Login karke dobara try karo.')
        setLoading(false)
        return
      }
      setProfile(data)
      setName(data.full_name || '')
      setPhone(data.phone || '')
      setPuranaPhone(data.phone || '')
      setAddress(data.address || '')
      setCity(data.city || '')
      setStateName(data.state || '')
      setPincode(data.pincode || '')
      setLoading(false)
    }
    load()
  }, [])

  async function saveProfile() {
    if (saving || !profile) return
    if (!name.trim()) return alert('👤 Naam bharo')
    if (!phone.trim()) return alert('📱 Phone number bharna zaroori hai')
    if (!phoneSahi) return alert('📱 Phone number poora 10 ank ka hona chahiye.\n\nAisa likho: 9876543210\n+91 wala bhi chalega: +91 98765 43210')
    if (!pinSahi) return alert('📮 PIN code 6 ank ka hona chahiye, jaise 226001.\n\nNahi pata toh khaali chhod do.')
    setSaving(true)

    if (cleanPhone !== puranaPhone) {
      const { data: phoneCheck, error: phoneCheckError } = await supabase.rpc('check_phone_available', { p_phone: cleanPhone })
      if (!phoneCheckError && phoneCheck === 'aadmi') {
        setSaving(false)
        return alert('⚠️ Ye number pehle se kisi aadmi ka hai.\n\nEk number sirf ek aadmi ka hoga. Apna dusra number daalo.')
      }
      if (!phoneCheckError && phoneCheck === 'dukaan') {
        setSaving(false)
        return alert('⚠️ Ye number pehle se kisi dukaan ka hai.\n\nDukaan wala number apna number nahi bana sakte. Apna personal number daalo.')
      }
    }

    const { error } = await supabase.from('profiles').update({
      full_name: name.trim(),
      phone: cleanPhone,
      address: address.trim() || null,
      city: city.trim() || null,
      state: stateName.trim() || null,
      pincode: pincode.trim() || null,
    }).eq('id', profile.id)
    setSaving(false)
    if (error) {
      if (error.message.includes('profiles_one_phone')) return alert('⚠️ Ye number pehle se kisi aadmi ka hai. Apna dusra number daalo.')
      if (error.message.includes('address') || error.message.includes('city') || error.message.includes('pincode')) return alert('Address wala khana database me bana hi nahi hai. Pehle address wala SQL chalao, phir save karo.\n\n' + error.message)
      return alert('Save nahi hua: ' + error.message)
    }
    setPhone(cleanPhone)
    setPuranaPhone(cleanPhone)
    setProfile({ ...profile, full_name: name.trim(), phone: cleanPhone, address: address.trim(), city: city.trim(), state: stateName.trim(), pincode: pincode.trim() })
    alert('✅ Profile save ho gaya!')
  }

  async function changePassword() {
    if (passSaving) return
    if (!currentPass) return alert('🔑 Pehle purana password likho')
    if (!passMajboot) {
      const bacha = passChecks.filter(c => !c.ok).map(c => '• ' + c.label).join('\n')
      return alert(`🔑 Naya password majboot rakho. Ye bacha hai:\n\n${bacha}\n\nAisa rakho jaise: Dukaan@2026`)
    }
    if (newPass !== confirmPass) return alert('⚠️ Naya password dono jagah ek jaisa nahi hai. Dobara likho.')
    setPassSaving(true)
    const { error: loginError } = await supabase.auth.signInWithPassword({ email: userEmail, password: currentPass })
    if (loginError) {
      setPassSaving(false)
      return alert('❌ Purana password galat hai. Sahi likho.')
    }
    const { error } = await supabase.auth.updateUser({ password: newPass })
    setPassSaving(false)
    if (error) return alert('Password nahi badla: ' + error.message)
    setCurrentPass('')
    setNewPass('')
    setConfirmPass('')
    alert('✅ Password badal gaya! Agli baar login naye password se karna.')
  }

  const planDays = profile?.plan_expiry ? Math.ceil((new Date(profile.plan_expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 0
  const roleText = profile?.role === 'super_admin' ? '👑 Super Admin' : profile?.role === 'owner' ? '👑 Owner' : profile?.role === 'manager' ? '👔 Manager' : '👷 Staff'

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#eef2f7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui', padding: 16 }}>
        <div style={{ background: '#fff', padding: 24, borderRadius: 16, textAlign: 'center', fontWeight: 'bold' }}>⏳ Profile khul raha hai...</div>
      </div>
    )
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
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.55} }
        .header { animation: slideDown 0.6s ease; transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .header:hover { transform: translateY(-3px); box-shadow: 0 18px 38px rgba(15,23,42,0.28); }
        .card { animation: fadeUp 0.6s ease both; transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .card:hover { transform: translateY(-3px); box-shadow: 0 16px 34px rgba(15,23,42,0.14); }
        .slide-up { animation: slideUp 0.35s ease both; }
        .floaty { display:inline-block; animation: floaty 3s ease-in-out infinite; }
        .tick-pop { display:inline-block; animation: tickPop 0.3s ease both; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .dash-title { font-size: 22px; font-weight: 900; letter-spacing: 3px; margin: 14px 0 2px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a,#0f172a); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: shine 3s linear infinite; display: inline-block; }
        .dash-badge { display:inline-block; background:#16a34a; color:#fff; font-size:11px; font-weight:bold; padding:4px 10px; border-radius:20px; margin-left:8px; vertical-align:middle; animation: floatBadge 2s ease-in-out infinite; }
        .dash-line { height:3px; border-radius:10px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a); margin: 4px 0 12px; }
        .btn { transition: all 0.2s ease; font-family: inherit; } .btn:hover { transform: translateY(-2px) scale(1.02); box-shadow: 0 8px 20px rgba(15,23,42,0.35); } .btn:active { transform: scale(0.97); }
        .btn:disabled { transform:none; box-shadow:none; cursor:not-allowed; opacity:0.7; }
        .input { width:100%; min-width:0; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; font-family:inherit; transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease; }
        .input:hover { border-color:#94a3b8; }
        .input:focus { border-color:#16a34a !important; box-shadow:0 0 0 3px rgba(22,163,74,0.18); transform:translateY(-1px); }
        .input:disabled { background:#f1f5f9; color:#64748b; }
        .label { font-size:12px; font-weight:bold; color:#64748b; display:block; }
        .two { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
        .info-row { display:flex; justify-content:space-between; gap:10px; padding:9px 0; border-bottom:1px dashed #e2e8f0; font-size:13.5px; transition: background 0.2s ease, padding-left 0.2s ease; border-radius:8px; }
        .info-row:hover { background:#f8fafc; padding-left:8px; }
        .pass-row { display:flex; gap:8px; align-items:center; font-size:12.5px; padding:3px 0; transition: color 0.2s ease, transform 0.2s ease; }
        .pass-row:hover { transform: translateX(3px); }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition: background 0.2s ease, padding-left 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition: transform 0.2s ease, background 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
        @media (max-width: 420px) { .two { grid-template-columns:1fr; } }
        @media (min-width: 768px) { .dash-title { font-size: 28px !important; letter-spacing: 5px; } }
      `}</style>

      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        <div className="header" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 20, borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <span style={{ background: '#16a34a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>🏪 Bahi-Khata ERP</span>
            <span style={{ background: '#fff', color: '#0f172a', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>● LIVE</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 28 }}><span className="floaty">👤</span> My Profile</h1>
          <p style={{ margin: '6px 0 0', opacity: 0.85, fontSize: 13, wordBreak: 'break-word' }}>{name || 'Naam nahi bhara'} • {roleText} • {userEmail}</p>
          <a href="/" className="btn" style={{ display: 'inline-block', background: '#fff', color: '#0f172a', padding: '9px 14px', borderRadius: 20, fontWeight: 'bold', textDecoration: 'none', fontSize: 13, marginTop: 14 }}>← Dashboard Par Jao</a>
        </div>

        <div style={{ textAlign: 'center' }}>
          <span className="dash-title">✨ PROFILE ✨</span>
          <span className="dash-badge">● LIVE</span>
          <div className="dash-line"></div>
          <p style={{ margin: '0 0 4px', fontSize: 12, color: '#64748b', letterSpacing: 1 }}>👆 APNA NUMBER AUR ADDRESS BHARO</p>
        </div>

        {!puranaPhone && (
          <div className="blink" style={{ background: '#dc2626', color: '#fff', padding: 13, borderRadius: 12, marginTop: 12, textAlign: 'center', fontWeight: 'bold', fontSize: 14, lineHeight: 1.6 }}>
            📱 Tumhara Phone Number Khaali Hai<br />
            <small style={{ fontWeight: 'normal' }}>Neeche number bhar ke Save karo. Ek minute lagega.</small>
          </div>
        )}

        <div className="card" style={{ background: '#fff', padding: 20, borderRadius: 16, marginTop: 12, border: '1px solid #e2e8f0', boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 19 }}>👤 Meri Jaankari</h3>
          <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
            {profile?.role === 'owner'
              ? 'Ye jaankari Super Admin ko dikhegi.'
              : profile?.role === 'super_admin'
                ? 'Ye jaankari sirf tumhe dikhegi.'
                : 'Ye jaankari tumhare Owner aur Super Admin ko dikhegi, dusre staff ko nahi.'}
          </p>

          <label className="label">👤 Tumhara Naam</label>
          <input className="input" placeholder="Tumhara Naam - Jaise Rav" value={name} onChange={e => setName(e.target.value)} style={{ margin: '6px 0 12px' }} />

          <label className="label">📱 Phone Number</label>
          <input className="input" type="tel" inputMode="numeric" placeholder="Phone Number - 9876543210" value={phone} onChange={e => setPhone(e.target.value)} style={{ margin: '6px 0 4px' }} />
          {phone.trim() && !phoneSahi && <p className="slide-up" style={{ fontSize: 11, color: '#dc2626', fontWeight: 'bold', margin: '0 0 12px' }}>⚠️ Number poora 10 ank ka hona chahiye. +91 wala bhi chalega.</p>}
          {phone.trim() && phoneSahi && <p className="slide-up" style={{ fontSize: 11, color: '#166534', fontWeight: 'bold', margin: '0 0 12px' }}>✅ Number sahi hai: {cleanPhone}</p>}
          {!phone.trim() && <p style={{ fontSize: 11, color: '#dc2626', fontWeight: 'bold', margin: '0 0 12px' }}>⚠️ Number bharna zaroori hai. Ek number sirf ek aadmi ka hoga.</p>}

          <label className="label">📧 Email - Badal Nahi Sakte</label>
          <input className="input" value={userEmail} disabled style={{ margin: '6px 0 12px' }} />

          <label className="label">🏠 Poora Address</label>
          <input className="input" placeholder="Ghar number, gali, mohalla - Jaise 12, MG Road ke paas" value={address} onChange={e => setAddress(e.target.value)} style={{ margin: '6px 0 12px' }} />

          <div className="two">
            <div>
              <label className="label">🏙️ Sheher</label>
              <input className="input" placeholder="Sheher - Jaise Lucknow" value={city} onChange={e => setCity(e.target.value)} style={{ margin: '6px 0 12px' }} />
            </div>
            <div>
              <label className="label">🗺️ Rajya</label>
              <input className="input" placeholder="Rajya - Jaise Uttar Pradesh" value={stateName} onChange={e => setStateName(e.target.value)} style={{ margin: '6px 0 12px' }} />
            </div>
          </div>

          <label className="label">📮 PIN Code</label>
          <input className="input" type="tel" inputMode="numeric" placeholder="PIN Code - 226001" value={pincode} onChange={e => setPincode(e.target.value)} style={{ margin: '6px 0 4px' }} />
          {pincode.trim() && !pinSahi && <p className="slide-up" style={{ fontSize: 11, color: '#dc2626', fontWeight: 'bold', margin: '0 0 12px' }}>⚠️ PIN code 6 ank ka hona chahiye.</p>}
          {pincode.trim() && pinSahi && <p className="slide-up" style={{ fontSize: 11, color: '#166534', fontWeight: 'bold', margin: '0 0 12px' }}>✅ PIN code sahi hai</p>}
          {!pincode.trim() && <p style={{ fontSize: 11, color: '#94a3b8', margin: '0 0 12px' }}>Address bharna marzi par hai, number zaroori hai.</p>}

          <button onClick={saveProfile} disabled={saving} className="btn" style={{ width: '100%', background: saving ? '#94a3b8' : '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>
            {saving ? '⏳ Save ho raha hai...' : '✅ Profile Save Karo'}
          </button>
        </div>

        <div className="card" style={{ background: '#fff', padding: 20, borderRadius: 16, marginTop: 12, border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 17 }}>ℹ️ Account Ki Jaankari</h3>
          <div className="info-row"><span style={{ color: '#64748b' }}>Role</span><b>{roleText}</b></div>
          <div className="info-row"><span style={{ color: '#64748b' }}>Email</span><b style={{ wordBreak: 'break-word', textAlign: 'right' }}>{userEmail}</b></div>
          <div className="info-row"><span style={{ color: '#64748b' }}>Phone</span><b style={{ color: profile?.phone ? '#166534' : '#dc2626' }}>{profile?.phone || 'Khaali hai ⚠️'}</b></div>
          <div className="info-row"><span style={{ color: '#64748b' }}>Plan</span><b>{profile?.plan === 'grace' ? 'trial' : profile?.plan || '-'} • {profile?.status || '-'}</b></div>
          {profile?.plan_expiry && (
            <div className="info-row"><span style={{ color: '#64748b' }}>Plan Khatam</span><b style={{ color: planDays <= 3 ? '#dc2626' : '#0f172a', textAlign: 'right' }}>{new Date(profile.plan_expiry).toLocaleDateString('en-IN')} • {Math.max(0, planDays)} din bache</b></div>
          )}
          {profile?.created_at && (
            <div className="info-row" style={{ borderBottom: 'none' }}><span style={{ color: '#64748b' }}>Account Bana</span><b>{new Date(profile.created_at).toLocaleDateString('en-IN')}</b></div>
          )}
          <a href="/pay" className="btn" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', textAlign: 'center', marginTop: 14 }}>💰 Plan Renew / Pay Karo →</a>
        </div>

        <div className="card" style={{ background: '#fff', padding: 20, borderRadius: 16, marginTop: 12, border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 17 }}>🔑 Password Badlo</h3>
          <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>Pehle purana password likho, phir naya majboot password do baar likho.</p>

          <label className="label">🔑 Purana Password</label>
          <input className="input" type={showPass ? 'text' : 'password'} placeholder="Purana Password" value={currentPass} onChange={e => setCurrentPass(e.target.value)} style={{ margin: '6px 0 12px' }} />

          <label className="label">🆕 Naya Password - Majboot Rakho</label>
          <div style={{ position: 'relative', margin: '6px 0 4px' }}>
            <input className="input" type={showPass ? 'text' : 'password'} placeholder="Naya Password - Jaise Dukaan@2026" value={newPass} onChange={e => setNewPass(e.target.value)} style={{ paddingRight: 50, borderColor: newPass ? passRang : '#ddd' }} />
            <button onClick={() => setShowPass(!showPass)} className="btn" style={{ position: 'absolute', right: 6, top: 6, background: '#f1f5f9', border: 'none', padding: '6px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 'bold' }}>{showPass ? '🙈 Hide' : '👁️ Show'}</button>
          </div>

          {newPass.length > 0 ? (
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
            </div>
          ) : (
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '0 0 12px', lineHeight: 1.6 }}>Kam se kam 8 letter, ek bada akshar, ek chhota akshar, ek ank aur ek nishan. Jaise <b>Dukaan@2026</b></p>
          )}

          <label className="label">🆕 Naya Password Dobara Likho</label>
          <input className="input" type={showPass ? 'text' : 'password'} placeholder="Naya Password Dobara" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} onKeyDown={e => e.key === 'Enter' && changePassword()} style={{ margin: '6px 0 4px' }} />
          {confirmPass && newPass !== confirmPass && <p className="slide-up" style={{ fontSize: 11, color: '#dc2626', fontWeight: 'bold', margin: '0 0 12px' }}>⚠️ Dono password ek jaise nahi hai.</p>}
          {confirmPass && newPass === confirmPass && <p className="slide-up" style={{ fontSize: 11, color: '#166534', fontWeight: 'bold', margin: '0 0 12px' }}>✅ Dono password ek jaise hai.</p>}
          {!confirmPass && <p style={{ fontSize: 11, color: '#94a3b8', margin: '0 0 12px' }}>Galti na ho isliye do baar likhna hai.</p>}

          <button onClick={changePassword} disabled={passSaving} className="btn" style={{ width: '100%', background: passSaving ? '#94a3b8' : '#0f172a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 15 }}>
            {passSaving ? '⏳ Badal raha hai...' : '🔑 Password Badal Do'}
          </button>
        </div>

        <div className="card" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <b style={{ fontSize: 15 }}>📖 Profile Ka User Guide</b>
            <button onClick={() => setShowGuide(!showGuide)} className="btn" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>
              {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
            </button>
          </div>
          {showGuide && (
            <div className="slide-up" style={{ marginTop: 4 }}>
              <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Naam</b> sahi likho. Yahi naam dukaan me dikhega.</div></div>
              <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Phone number</b> bharna zaroori hai, poora <b>10 ank</b> ka. <b>+91</b> wala bhi chalega. <b>Ek number sirf ek aadmi ka hoga.</b> Wahi number kisi aur aadmi ya kisi dukaan ka hai toh save nahi hoga.</div></div>
              <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Email badal nahi sakte</b>, kyunki login usi se hota hai. Galat email se account ban gaya hai toh Admin se baat karo.</div></div>
              <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Address, sheher, rajya aur PIN code</b> bhar do. PIN code 6 ank ka hona chahiye. Address bharna marzi par hai, par bhar doge toh Owner ko sampark karne me aasani hogi.</div></div>
              <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Sab bhar ke <b>✅ Profile Save Karo</b> dabao. Number bharte hi Dashboard ki laal patti gayab ho jayegi.</div></div>
              <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>ℹ️ Account Ki Jaankari</b> me role, plan aur bache hue din dikhenge. Ye badal nahi sakte, sirf dekhne ke liye hai.</div></div>
              <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Password badalna hai</b> toh pehle purana password likho, phir naya majboot password do baar. Patti hari ho jaye toh password majboot hai. Purana password galat likha toh naya nahi lagega.</div></div>
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12, marginTop: 12 }}>
                <b style={{ fontSize: 13.5 }}>⚠️ Teen baat yaad rakho</b>
                <div style={{ fontSize: 13, lineHeight: 1.75, marginTop: 5 }}>
                  1. Apna <b>asli number</b> daalo, dusre ka daala toh baad me dikkat hogi.<br />
                  2. Password <b>kisi ko mat batao</b>, Owner ko bhi nahi. Har aadmi ka apna account hai.<br />
                  3. Number ya address badle toh yaha aake <b>badal do</b>, taaki Owner ke paas sahi jaankari rahe.
                </div>
              </div>
            </div>
          )}
        </div>

        <p style={{ textAlign: 'center', fontSize: 11, color: '#94a3b8', marginTop: 12 }}>Bahi-Khata ERP • My Profile</p>
      </div>
    </div>
  )
}
