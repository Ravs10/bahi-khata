'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkPlan } from '../../lib/shop'

export default function SuperAdmin() {
  const [users, setUsers] = useState<any[]>([])
  const [me, setMe] = useState<any>(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [target, setTarget] = useState('all')
  const [title, setTitle] = useState('')
  const [msg, setMsg] = useState('')
  const [offer, setOffer] = useState('')
  const [hours, setHours] = useState('24')
  const [notices, setNotices] = useState<any[]>([])

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    const chk = await checkPlan()
    const myProfile = (chk as any).profile
    setMe(myProfile)
    if (myProfile?.role !== 'super_admin') { alert('🚫 Tu Super Admin nahi hai!'); window.location.href = '/'; return }
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    setUsers(data || [])
    const { data: n } = await supabase.from('admin_notices').select('*').order('created_at', { ascending: false })
    setNotices(n || [])
  }
  useEffect(() => { load() }, [])

  // 1. BLOCK / UNBLOCK
  async function toggleBlock(u: any) {
    const newStatus = u.status === 'blocked' ? 'active' : 'blocked'
    if (!confirm(`${u.email} ko ${newStatus === 'blocked' ? 'BLOCK' : 'UNBLOCK'} karna hai?`)) return
    await supabase.from('profiles').update({ status: newStatus }).eq('id', u.id)
    alert('✅ Ho gaya!'); load()
  }

  // 2. ROLE CHANGE
  async function changeRole(u: any, role: string) {
    if (!confirm(`${u.email} ka Role ${role} karna hai?`)) return
    await supabase.from('profiles').update({ role }).eq('id', u.id)
    alert('✅ Role badal gaya!'); load()
  }

  // 3. PERMANENT DELETE - Sab kuch udao
  async function permanentDelete(u: any) {
    if (u.role === 'super_admin') return alert('🚫 Super Admin ko Delete nahi kar sakte!')
    if (!confirm(`⚠️ PAKKA? ${u.email} ka Poora Data - Shop, Stock, Customer, Ledger SAB DELETE ho jayega! Wapas nahi aayega!`)) return
    if (!confirm('DOBARA CONFIRM - Pakka Delete karna hai?')) return
    await supabase.from('admin_notices').delete().eq('owner_id', u.id)
    await supabase.from('products').delete().eq('owner_id', u.id)
    await supabase.from('customers').delete().eq('owner_id', u.id)
    await supabase.from('ledger').delete().eq('owner_id', u.id)
    await supabase.from('shops').delete().eq('owner_id', u.id)
    await supabase.from('profiles').delete().eq('id', u.id)
    alert('🗑️ Permanent Delete ho gaya!')
    load()
  }

  // 4. ADD NEW OWNER / STAFF - Super Admin khud banaye
  async function addUser() {
    const email = prompt('Naya Email daalo:')
    const pass = prompt('Password daalo (min 6):')
    const role = prompt('Role - owner / manager / staff / super_admin', 'owner')
    if (!email || !pass) return
    const { data, error } = await supabase.auth.signUp({ email, password: pass })
    if (error) return alert(error.message)
    // Profile bana do - 7 din trial ke saath
    await supabase.from('profiles').insert({ id: data.user?.id, email, role: role || 'owner', status: 'trial', plan: 'trial', plan_expiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() })
    alert('✅ Naya User ban gaya!'); load()
  }

  // 5. NOTICE + OFFER + TIMER - Ek ko ya Sabko
  async function sendNotice() {
    if (!title || !msg) return alert('Title + Message daalo!')
    const expires = new Date(Date.now() + Number(hours) * 60 * 60 * 1000).toISOString()
    if (target === 'all') {
      await supabase.from('admin_notices').insert({ owner_id: null, title, message: msg, offer, expires_at: expires, is_global: true })
    } else {
      await supabase.from('admin_notices').insert({ owner_id: target, title, message: msg, offer, expires_at: expires, is_global: false })
    }
    alert('📢 Notice bhej diya!')
    setTitle(''); setMsg(''); setOffer(''); load()
  }

  async function deleteNotice(id: string) {
    if (!confirm('Notice hatana hai?')) return
    await supabase.from('admin_notices').delete().eq('id', id)
    load()
  }

  // 6. TRIAL / PLAN BADHAO
  async function extendPlan(u: any, days: number) {
    const newExpiry = new Date(new Date(u.plan_expiry || Date.now()).getTime() + days * 24 * 60 * 60 * 1000).toISOString()
    await supabase.from('profiles').update({ plan_expiry: newExpiry, status: 'active', plan: 'paid' }).eq('id', u.id)
    alert(`✅ ${days} Din badha diye!`); load()
  }

  const filtered = users.filter(u => {
    if (filter !== 'all' && u.role !== filter) return false
    if (search && !u.email?.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh' }}>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 2px' }}>👑 SUPER ADMIN PANEL</h1>
      <p style={{ color: '#64748b', margin: '0 0 12px' }}>Tu hai: {me?.email} - Total Users: {users.length} - Owner: {users.filter(u => u.role === 'owner').length} - Staff: {users.filter(u => u.role !== 'owner' && u.role !== 'super_admin').length}</p>

      {/* NOTICE + OFFER + TIMER */}
      <div style={{ background: '#fff', padding: 16, borderRadius: 12, marginBottom: 12 }}>
        <h3 style={{ margin: '0 0 8px' }}>📢 Notice / Payment Reminder / Offer bhejo + Timer</h3>
        <select value={target} onChange={e => setTarget(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, marginBottom: 8 }}>
          <option value="all">🌍 SAB Owners ko</option>
          {users.map(u => <option key={u.id} value={u.id}>👤 Sirf {u.email} - {u.role}</option>)}
        </select>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title - jaise: Payment Reminder / Diwali Offer" style={{ width: '100%', padding: 10, borderRadius: 8, marginBottom: 8 }} />
        <input value={msg} onChange={e => setMsg(e.target.value)} placeholder="Message - jaise: Tera Plan 2 din me khatam ho raha hai, 999 me Renew karo" style={{ width: '100%', padding: 10, borderRadius: 8, marginBottom: 8 }} />
        <input value={offer} onChange={e => setOffer(e.target.value)} placeholder="Offer - jaise: 20% OFF - Code DIWALI20" style={{ width: '100%', padding: 10, borderRadius: 8, marginBottom: 8 }} />
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>⏰ Timer:</label>
          <select value={hours} onChange={e => setHours(e.target.value)} style={{ padding: 10, borderRadius: 8 }}>
            <option value="1">1 Ghanta</option><option value="6">6 Ghante</option><option value="12">12 Ghante</option><option value="24">24 Ghante - 1 Din</option><option value="72">3 Din</option><option value="168">7 Din</option><option value="720">30 Din</option>
          </select>
          <button onClick={sendNotice} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>📢 Bhejo</button>
        </div>
        {notices.map(n => (
          <div key={n.id} style={{ background: '#fef9c3', padding: 10, borderRadius: 8, marginTop: 8, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 13 }}><b>{n.title}</b> - {n.message} {n.offer ? `| 🎁 ${n.offer}` : ''} | To: {n.is_global ? 'SAB' : n.owner_id} | Exp: {new Date(n.expires_at).toLocaleString('en-IN')}</span>
            <button onClick={() => deleteNotice(n.id)} style={{ background: '#000', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer' }}>✕</button>
          </div>
        ))}
      </div>

      {/* FILTER + ADD */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Email se dhoondo..." style={{ flex: 1, minWidth: 200, padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
        <select value={filter} onChange={e => setFilter(e.target.value)} style={{ padding: 10, borderRadius: 8 }}><option value="all">Sab</option><option value="owner">Owner</option><option value="manager">Manager</option><option value="staff">Staff</option><option value="super_admin">Super Admin</option></select>
        <button onClick={addUser} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>➕ Naya Owner / Staff Add karo</button>
      </div>

      {/* USERS LIST */}
      {filtered.map(u => (
        <div key={u.id} style={{ background: '#fff', padding: 14, borderRadius: 12, marginBottom: 10, border: u.status === 'blocked' ? '2px solid #dc2626' : '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <b>{u.email}</b>
            <span style={{ background: u.role === 'super_admin' ? '#0f172a' : u.role === 'owner' ? '#f59e0b' : '#0284c7', color: '#fff', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>{u.role.toUpperCase()} - {u.status}</span>
          </div>
          <p style={{ fontSize: 12, color: '#64748b', margin: '6px 0' }}>Plan: {u.plan} | Expiry: {u.plan_expiry || '-'} | Joined: {new Date(u.created_at).toLocaleDateString('en-IN')}</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <select value={u.role} onChange={e => changeRole(u, e.target.value)} style={{ padding: '6px 8px', borderRadius: 6 }}>
              <option value="owner">👑 Owner</option><option value="manager">👔 Manager</option><option value="staff">👷 Staff</option><option value="super_admin">👑 Super Admin</option>
            </select>
            <button onClick={() => toggleBlock(u)} style={{ background: u.status === 'blocked' ? '#16a34a' : '#f59e0b', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>{u.status === 'blocked' ? '✅ Unblock' : '🚫 Block'}</button>
            <button onClick={() => extendPlan(u, 30)} style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>+30 Din Plan</button>
            <button onClick={() => extendPlan(u, 7)} style={{ background: '#7c3aed', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>+7 Din Trial</button>
            <button onClick={() => permanentDelete(u)} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>🗑️ Permanent Delete</button>
          </div>
        </div>
      ))}
      {filtered.length === 0 && <p style={{ textAlign: 'center', color: '#64748b' }}>Koi User nahi mila!</p>}
    </div>
  )
}
