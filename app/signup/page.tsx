'use client'
import { useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSignup() {
    if (!name || !email || !password) return alert('Sab bharo - Naam, Email, Password')
    if (password.length < 6) return alert('Password kam se kam 6 letter ka rakho')
    setLoading(true)
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: name, role: 'owner' } }
    })
    setLoading(false)
    if (error) return alert(error.message)
    if (data.user) {
      alert(`✅ Account ban gaya ${name}! Ab Login karo`)
      window.location.href = '/login'
    }
  }

  return (
    <div style={{ maxWidth: 400, margin: '0 auto', padding: 20, fontFamily: 'system-ui', minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <h1 style={{ textAlign: 'center', fontSize: 32, margin: 0 }}>🏪 Kirana ERP</h1>
      <p style={{ textAlign: 'center', color: '#64748b', fontSize: 13 }}>7 Din Free Trial - Koi Card Nahi Chahiye</p>
      <div style={{ background: '#fff', padding: 20, borderRadius: 16, marginTop: 16, border: '1px solid #e2e8f0' }}>
        <h3 style={{ margin: '0 0 12px' }}>🆕 Free Account Banao - Owner</h3>
        <input placeholder="Tumhara Naam - Jaise Rav" value={name} onChange={e => setName(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 10 }} />
        <input placeholder="Email - jaise rav@gmail.com" value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 10 }} />
        <input type="password" placeholder="Password - Kam se kam 6 letter" value={password} onChange={e => setPassword(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 12 }} />
        <button onClick={handleSignup} disabled={loading} style={{ width: '100%', background: '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{loading ? 'Ban raha hai...' : '✅ Free Account Banao'}</button>
        <p style={{ textAlign: 'center', fontSize: 13, margin: '12px 0 0' }}>Pehle se Account hai? <a href="/login" style={{ fontWeight: 'bold', color: '#0f172a' }}>Login Karo</a></p>
      </div>
    </div>
  )
}
