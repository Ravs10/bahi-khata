'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin() {
    if (!email || !password) return alert('Email + Password daalo')
    setLoading(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) return alert(error.message)
    if (data.user) window.location.href = '/'
  }

  return (
    <div style={{ maxWidth: 400, margin: '0 auto', padding: 20, fontFamily: 'system-ui', minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <h1 style={{ textAlign: 'center', fontSize: 32, margin: 0 }}>🏪 Kirana ERP</h1>
      <p style={{ textAlign: 'center', color: '#64748b', fontSize: 13 }}>Apni Dukaan ka Hisaab - Safe & Secure</p>
      <div style={{ background: '#fff', padding: 20, borderRadius: 16, marginTop: 16, border: '1px solid #e2e8f0' }}>
        <h3 style={{ margin: '0 0 12px' }}>🔐 Login Karo</h3>
        <input placeholder="Email - jaise rav@gmail.com" value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 10 }} />
        <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 12 }} />
        <button onClick={handleLogin} disabled={loading} style={{ width: '100%', background: '#0f172a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{loading ? 'Login ho raha hai...' : '✅ Login'}</button>
        <p style={{ textAlign: 'center', fontSize: 13, margin: '12px 0 0' }}>Naya ho? <a href="/signup" style={{ fontWeight: 'bold', color: '#0f172a' }}>Free Account Banao</a></p>
      </div>
      <p style={{ textAlign: 'center', fontSize: 11, color: '#94a3b8', marginTop: 12 }}>Staff ho? Owner se Invite Link maango - Owner ka Email + Password mat maango</p>
    </div>
  )
}
