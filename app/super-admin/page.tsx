'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkPlan, startImpersonate } from '../../lib/shop'

export default function SuperAdmin() {
  const [tab, setTab] = useState('dash')
  const [users, setUsers] = useState<any[]>([])
  const [payments, setPayments] = useState<any[]>([])
  const [notices, setNotices] = useState<any[]>([])
  const [me, setMe] = useState<any>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [target, setTarget] = useState('all')
  const [title, setTitle] = useState('')
  const [msg, setMsg] = useState('')
  const [offer, setOffer] = useState('')
  const [hours, setHours] = useState('24')
  // Impersonate
  const [viewOwner, setViewOwner] = useState<any>(null)
  const [viewData, setViewData] = useState<any>({ products: [], customers: [], ledger: [], shops: [] })
  const [viewStats, setViewStats] = useState({ sale: 0, pending: 0, products: 0, customers: 0 })
  // ⭐ NAYA - Level 2 ke liye - Kuch Remove nahi kiya, Sirf Add kiya
  const [allLedger, setAllLedger] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [logSearch, setLogSearch] = useState('')
  const [selectedShopId, setSelectedShopId] = useState('')

  // ⭐ NAYA - Admin ka Har Kaam Log karo
  async function logAdmin(action: string, detail: string = '') {
    try { await supabase.from('activity_logs').insert({ user_id: me?.id || null, user_email: me?.email || 'super_admin', shop_id: null, action, detail }) } catch (e) { }
  }

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    const chk = await checkPlan()
    const myProfile = (chk as any).profile
    setMe(myProfile)
    if (myProfile?.role !== 'super_admin') { alert('🚫 Tu Super Admin nahi hai!'); window.location.href = '/'; return }
    const { data: u } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    setUsers(u || [])
    const { data: p } = await supabase.from('payments').select('*').order('created_at', { ascending: false })
    setPayments(p || [])
    const { data: n } = await supabase.from('admin_notices').select('*').order('created_at', { ascending: false })
    setNotices(n || [])
    // ⭐ NAYA - Top 10 + Logs ke liye Data
    const { data: led } = await supabase.from('ledger').select('owner_id, shop_id, type, amount, note, customer_id, created_at')
    setAllLedger(led || [])
    const { data: lg } = await supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(100)
    setLogs(lg || [])
  }
  useEffect(() => { load() }, [])

  // ===== LIVE DASHBOARD CALC =====
  const today = new Date().toISOString().slice(0, 10)
  const owners = users.filter(u => u.role === 'owner')
  const trial = users.filter(u => u.status === 'trial').length
  const paid = users.filter(u => u.status === 'active' && u.role !== 'super_admin').length
  const blocked = users.filter(u => u.status === 'blocked').length
  const newToday = users.filter(u => (u.created_at || '').slice(0, 10) === today).length
  const totalRevenue = payments.filter(p => p.status === 'approved').reduce((a, b) => a + Number(b.amount || 0), 0)
  const todayRevenue = payments.filter(p => p.status === 'approved' && (p.created_at || '').slice(0, 10) === today).reduce((a, b) => a + Number(b.amount || 0), 0)
  const pendingPay = payments.filter(p => p.status === 'pending').length

  // ===== 👇👇👇 YAHI ADD KIYA HAI - 1. EXPIRING SOON WALA CALC 👇👇👇 =====
  // ===== 3 DIN PEHLE EXPIRE HONE WALE =====
  const expiringSoon = users.filter(u => {
    if (u.role === 'super_admin' || !u.plan_expiry) return false
    const diff = new Date(u.plan_expiry).getTime() - Date.now()
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24))
    return diff > 0 && days <= 3
  })
  // ===== 👆👆👆 CALC KHATAM 👆👆👆 =====

  // ⭐ NAYA - Top 10 Dukaan Calc
  const topShops = (() => {
    const byShop: any = {}
    allLedger.forEach((l: any) => {
      if ((l.note || '').toLowerCase().includes('bill')) {
        const key = l.shop_id || l.owner_id
        if (!byShop[key]) byShop[key] = { sale: 0, owner_id: l.owner_id, shop_id: l.shop_id }
        byShop[key].sale += Number(l.amount || 0)
      }
    })
    return Object.values(byShop).sort((a: any, b: any) => b.sale - a.sale).slice(0, 10)
  })()

  // ===== PAYMENT VERIFY =====
  async function approvePayment(p: any) {
    if (!confirm(`${p.owner_email} ka ₹${p.amount} Approve karna hai? ${p.days} Din Plan On ho jayega!`)) return
    const newExpiry = new Date(Date.now() + Number(p.days) * 24 * 60 * 60 * 1000).toISOString()
    await supabase.from('payments').update({ status: 'approved' }).eq('id', p.id)
    await supabase.from('profiles').update({ status: 'active', plan: p.plan || 'paid', plan_expiry: newExpiry }).eq('id', p.owner_id)
    await logAdmin('Payment Approve', `${p.owner_email} - ₹${p.amount} - ${p.days} Din`)
    alert('✅ Payment Approve - Plan On ho gaya!')
    load()
  }
  async function rejectPayment(p: any) {
    if (!confirm('Reject karna hai?')) return
    await supabase.from('payments').update({ status: 'rejected' }).eq('id', p.id)
    await logAdmin('Payment Reject', `${p.owner_email} - ₹${p.amount}`)
    load()
  }
  async function manualPayment() {
    const email = prompt('Kis Owner ka Payment hai? Email daalo:')
    const amt = prompt('Kitne Rupaye aaye?', '999')
    const days = prompt('Kitne Din ka Plan?', '30')
    const utr = prompt('UTR / Cash / Note daalo:', 'Cash')
    if (!email || !amt) return
    const u = users.find(x => x.email?.toLowerCase() === email.toLowerCase())
    if (!u) return alert('Owner nahi mila!')
    await supabase.from('payments').insert({ owner_id: u.id, owner_email: u.email, amount: Number(amt), method: 'Manual', utr, plan: 'paid', days: Number(days), status: 'approved' })
    const newExpiry = new Date(Date.now() + Number(days) * 24 * 60 * 60 * 1000).toISOString()
    await supabase.from('profiles').update({ status: 'active', plan: 'paid', plan_expiry: newExpiry }).eq('id', u.id)
    await logAdmin('Manual Payment', `${u.email} - ₹${amt} - ${days} Din`)
    alert('✅ Manual Payment Add ho gaya - Plan On!')
    load()
  }

  // ===== IMPERSONATE - Kisi ki Dukaan Dekho =====
  async function openShop(u: any) {
    setViewOwner(u)
    setTab('view')
    setSelectedShopId('')
    const { data: pro } = await supabase.from('products').select('*').eq('owner_id', u.id)
    const { data: cus } = await supabase.from('customers').select('*').eq('owner_id', u.id)
    const { data: led } = await supabase.from('ledger').select('*').eq('owner_id', u.id)
    const { data: sh } = await supabase.from('shops').select('*').eq('owner_id', u.id)
    const ledger = led || []
    const sale = ledger.filter((x: any) => (x.note || '').toLowerCase().includes('bill')).reduce((a: number, b: any) => a + Number(b.amount), 0)
    let pending = 0
    ;(cus || []).forEach((c: any) => {
      const rows = ledger.filter((x: any) => x.customer_id === c.id)
      const uu = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
      const jj = rows.filter((x: any) => x.type === 'jama' && !(x.note || '').toLowerCase().includes('bill')).reduce((a: number, b: any) => a + Number(b.amount), 0)
      if (uu - jj > 0) pending += (uu - jj)
    })
    setViewData({ products: pro || [], customers: cus || [], ledger: ledger, shops: sh || [] })
    setViewStats({ sale, pending, products: (pro || []).length, customers: (cus || []).length })
    await logAdmin('Dukaan Dekhi', `${u.email} ki Dukaan kholi`)
  }

  // ⭐ NAYA - Dukaan me Asli me Ghuso
  function enterShop() {
    if (!viewOwner) return
    if (viewData.shops.length === 0) return alert('Is Owner ki koi Shop nahi hai!')
    const shopId = selectedShopId || viewData.shops[0].id
    const shop = viewData.shops.find((s: any) => s.id === shopId) || viewData.shops[0]
    const shopName = shop.shop_name || shop.name || 'Shop'
    if (!confirm(`👁️ ${viewOwner.email} ki Dukaan "${shopName}" me Ghusna hai? Upar Laal Patti aayegi - Wapas aane ke liye Wapas Jao dabana!`)) return
    logAdmin('Impersonate - Dukaan me Ghusa', `${viewOwner.email} - ${shopName}`)
    startImpersonate(shopName, shop.id, viewOwner.email)
  }

  // ===== OLD WALE - BLOCK / ROLE / DELETE / NOTICE =====
  async function toggleBlock(u: any) {
    const ns = u.status === 'blocked' ? 'active' : 'blocked'
    if (!confirm(`${u.email} ko ${ns} karna hai?`)) return
    await supabase.from('profiles').update({ status: ns }).eq('id', u.id)
    await logAdmin(ns === 'blocked' ? 'Owner Block' : 'Owner Unblock', u.email)
    load()
  }
  async function changeRole(u: any, role: string) {
    if (!confirm(`${u.email} ka Role ${role} karna hai?`)) return
    await supabase.from('profiles').update({ role }).eq('id', u.id)
    await logAdmin('Role Badla', `${u.email} -> ${role}`)
    load()
  }
  async function permanentDelete(u: any) {
    if (u.role === 'super_admin') return alert('🚫 Super Admin ko Delete nahi kar sakte!')
    if (!confirm(`⚠️ PAKKA? ${u.email} ka SAB DELETE ho jayega!`)) return
    if (!confirm('DOBARA CONFIRM - Pakka Delete?')) return
    await supabase.from('admin_notices').delete().eq('owner_id', u.id)
    await supabase.from('payments').delete().eq('owner_id', u.id)
    await supabase.from('products').delete().eq('owner_id', u.id)
    await supabase.from('customers').delete().eq('owner_id', u.id)
    await supabase.from('ledger').delete().eq('owner_id', u.id)
    await supabase.from('shops').delete().eq('owner_id', u.id)
    await supabase.from('profiles').delete().eq('id', u.id)
    await logAdmin('Owner Delete', u.email)
    alert('🗑️ Delete ho gaya!'); load()
  }
  async function addUser() {
    const email = prompt('Naya Email:')
    const pass = prompt('Password (min 6):')
    const role = prompt('Role - owner / manager / staff / super_admin', 'owner')
    if (!email || !pass) return
    const { data, error } = await supabase.auth.signUp({ email, password: pass })
    if (error) return alert(error.message)
    await supabase.from('profiles').insert({ id: data.user?.id, email, role: role || 'owner', status: 'trial', plan: 'trial', plan_expiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() })
    await logAdmin('Naya User Banaya', `${email} - ${role}`)
    alert('✅ Ban gaya!'); load()
  }
  async function sendNotice() {
    if (!title || !msg) return alert('Title + Message daalo!')
    const expires = new Date(Date.now() + Number(hours) * 60 * 60 * 1000).toISOString()
    if (target === 'all') await supabase.from('admin_notices').insert({ owner_id: null, title, message: msg, offer, expires_at: expires, is_global: true })
    else await supabase.from('admin_notices').insert({ owner_id: target, title, message: msg, offer, expires_at: expires, is_global: false })
    await logAdmin('Notice Bheja', `${title} - To: ${target === 'all' ? 'SAB' : target}`)
    alert('📢 Bhej diya!'); setTitle(''); setMsg(''); setOffer(''); load()
  }
  async function extendPlan(u: any, days: number) {
    const ne = new Date(new Date(u.plan_expiry || Date.now()).getTime() + days * 24 * 60 * 60 * 1000).toISOString()
    await supabase.from('profiles').update({ plan_expiry: ne, status: 'active', plan: 'paid' }).eq('id', u.id)
    await logAdmin('Plan Badhaya', `${u.email} - +${days} Din`)
    alert(`✅ ${days} Din badha diye!`); load()
  }

  const filtered = users.filter(u => {
    if (filter !== 'all' && u.role !== filter) return false
    if (search && !u.email?.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })
  // ⭐ NAYA - Logs ka Filter
  const filteredLogs = logs.filter(l => {
    if (!logSearch) return true
    const s = logSearch.toLowerCase()
    return (l.user_email || '').toLowerCase().includes(s) || (l.action || '').toLowerCase().includes(s) || (l.detail || '').toLowerCase().includes(s)
  })

  const tabBtn = (t: string, label: string) => (
    <button onClick={() => setTab(t)} style={{ background: tab === t ? '#0f172a' : '#fff', color: tab === t ? '#fff' : '#0f172a', border: '1px solid #ddd', padding: '10px 12px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', fontSize: 13 }}>{label}</button>
  )

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh' }}>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 2px' }}>👑 SUPER ADMIN PANEL</h1>
      <p style={{ color: '#64748b', margin: '0 0 12px' }}>Tu hai: {me?.email}</p>

      {/* 👇 👇 👇 YAHI LAGAYA HAI - PAYMENT PENDING WALA LAAL BANNER 👇 👇 👇 */}
      {pendingPay > 0 && (
        <div style={{ background: '#dc2626', color: '#fff', padding: '14px', borderRadius: 12, marginBottom: 12, textAlign: 'center', fontWeight: 'bold' }}>
          🔔 {pendingPay} Payment Pending Hai! Tap karke Dekho →
          <button onClick={() => setTab('pay')} style={{ background: '#fff', color: '#dc2626', border: 'none', padding: '8px 14px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', marginLeft: 10 }}>💰 Payments Dekho</button>
        </div>
      )}
      {/* 👆 👆 👆 BANNER KHATAM 👆 👆 👆 */}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {tabBtn('dash', '📊 Live Dashboard')}
        {tabBtn('pay', `💰 Payments (${pendingPay} Pending)`)}
        {tabBtn('users', `👥 Users (${users.length})`)}
        {tabBtn('notice', '📢 Notice / Offer')}
        {tabBtn('logs', `📜 Activity Log (${logs.length})`)}
        {viewOwner && tabBtn('view', `👁️ ${viewOwner.email} ki Dukaan`)}
      </div>

      {/* ===== 1. LIVE DASHBOARD ===== */}
      {tab === 'dash' && (
        <div>
          {/* 👇 👇 👇 YAHI ADD KIYA HAI - 2. 3 DIN WALA BANNER - DASH KE SABSE UPAR 👇 👇 👇 */}
          {expiringSoon.length > 0 && (
            <div style={{ background: '#dc2626', color: '#fff', padding: 14, borderRadius: 12, marginBottom: 12 }}>
              <h3 style={{ margin: '0 0 8px' }}>⚠️ {expiringSoon.length} Owner ka Plan 3 Din me Khatam hone wala hai - Abhi Notify karo!</h3>
              {expiringSoon.map(u => {
                const days = Math.ceil((new Date(u.plan_expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                return (
                  <div key={u.id} style={{ background: 'rgba(255,255,255,0.15)', padding: '10px', borderRadius: 8, marginBottom: 6, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: 13 }}>
                    <span><b>{u.email}</b> - {u.plan} - {days} Din bache - Expiry: {new Date(u.plan_expiry).toLocaleString('en-IN')}</span>
                    <span style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => { setTab('notice'); setTarget(u.id); setTitle('⚠️ Plan Khatam Hone Wala Hai!'); setMsg(`Tera Plan ${days} Din me Khatam ho jayega - Abhi Renew karo nahi toh App band ho jayegi!`); setOffer('Renew karo - Plan On rakho!') }} style={{ background: '#fff', color: '#dc2626', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>📢 Notify Karo</button>
                      <button onClick={() => extendPlan(u, 30)} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>+30 Din</button>
                      <button onClick={() => openShop(u)} style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>👁️ Dekho</button>
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          {/* 👆 👆 👆 3 DIN WALA BANNER KHATAM 👆 👆 👆 */}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ background: '#16a34a', color: '#fff', padding: 16, borderRadius: 12 }}><small>💰 Total Kamai</small><h2 style={{ margin: '4px 0 0' }}>₹{totalRevenue}</h2><small>Aaj: ₹{todayRevenue}</small></div>
            <div style={{ background: '#0f172a', color: '#fff', padding: 16, borderRadius: 12 }}><small>👥 Total Owners</small><h2 style={{ margin: '4px 0 0' }}>{owners.length}</h2><small>Aaj Naye: {newToday}</small></div>
            <div style={{ background: '#fff', padding: 16, borderRadius: 12 }}><small>🎉 Trial wale</small><h2 style={{ margin: '4px 0 0' }}>{trial}</h2></div>
            <div style={{ background: '#fff', padding: 16, borderRadius: 12 }}><small>✅ Paid wale</small><h2 style={{ margin: '4px 0 0' }}>{paid}</h2></div>
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 16, borderRadius: 12 }}><small>🚫 Blocked</small><h2 style={{ margin: '4px 0 0', color: 'red' }}>{blocked}</h2></div>
            <div style={{ background: '#fef9c3', padding: 16, borderRadius: 12 }}><small>⏳ Payment Pending</small><h2 style={{ margin: '4px 0 0' }}>{pendingPay}</h2><small>Approve karna hai</small></div>
          </div>

          {/* ⭐ NAYA - Top 10 Dukaan */}
          <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <h3 style={{ margin: '0 0 8px' }}>🏆 Top 10 Dukaan - Sabse Zyada Sale</h3>
            {topShops.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Abhi koi Bill wali Sale nahi hai!</p>}
            {topShops.map((s: any, i: number) => {
              const u = users.find(x => x.id === s.owner_id)
              return <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #eee', fontSize: 13 }}><span>#{i + 1} <b>{u?.email || s.owner_id}</b></span><b>₹{s.sale}</b></div>
            })}
          </div>

          <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <h3 style={{ margin: '0 0 8px' }}>🆕 Naye 10 Owners - Jaldi Payment lo!</h3>
            {owners.slice(0, 10).map(u => (
              <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #eee', fontSize: 13, flexWrap: 'wrap', gap: 6 }}>
                <span><b>{u.email}</b> - {u.status} - {new Date(u.created_at).toLocaleDateString('en-IN')}</span>
                <span style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => openShop(u)} style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: 6, cursor: 'pointer', fontWeight: 'bold' }}>👁️ Dukaan Dekho</button>
                  <button onClick={() => extendPlan(u, 30)} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: 6, cursor: 'pointer', fontWeight: 'bold' }}>+30 Din</button>
                </span>
              </div>
            ))}
          </div>
          <button onClick={manualPayment} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '12px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%', marginTop: 12 }}>💰 Manual Payment Add karo - Cash / UPI aaya toh</button>
        </div>
      )}

      {/* ===== 2. PAYMENT VERIFY ===== */}
      {tab === 'pay' && (
        <div>
          <button onClick={manualPayment} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '12px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%', marginBottom: 12 }}>➕ Manual Payment Add karo</button>
          {payments.length === 0 && <p style={{ textAlign: 'center', color: '#64748b' }}>Abhi koi Payment nahi aaya - Owner ko bol Payment karke UTR bheje</p>}
          {payments.map(p => (
            <div key={p.id} style={{ background: '#fff', padding: 14, borderRadius: 12, marginBottom: 10, border: p.status === 'pending' ? '2px solid #f59e0b' : '1px solid #eee' }}>
              <b>{p.owner_email}</b> - ₹{p.amount} - {p.method} - UTR: {p.utr || '-'} - {p.days} Din - {new Date(p.created_at).toLocaleString('en-IN')}
              <div style={{ marginTop: 6 }}><span style={{ background: p.status === 'approved' ? '#16a34a' : p.status === 'rejected' ? '#dc2626' : '#f59e0b', color: '#fff', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>{p.status.toUpperCase()}</span></div>
              {p.status === 'pending' && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button onClick={() => approvePayment(p)} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve - Plan On karo</button>
                  <button onClick={() => rejectPayment(p)} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>❌ Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ===== 3. USERS ===== */}
      {tab === 'users' && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Email se dhoondo..." style={{ flex: 1, minWidth: 200, padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
            <select value={filter} onChange={e => setFilter(e.target.value)} style={{ padding: 10, borderRadius: 8 }}><option value="all">Sab</option><option value="owner">Owner</option><option value="manager">Manager</option><option value="staff">Staff</option><option value="super_admin">Super Admin</option></select>
            <button onClick={addUser} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>➕ Add User</button>
          </div>
          {filtered.map(u => (
            <div key={u.id} style={{ background: '#fff', padding: 14, borderRadius: 12, marginBottom: 10, border: u.status === 'blocked' ? '2px solid #dc2626' : '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}><b>{u.email}</b><span style={{ background: u.role === 'super_admin' ? '#0f172a' : u.role === 'owner' ? '#f59e0b' : '#0284c7', color: '#fff', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>{u.role.toUpperCase()} - {u.status}</span></div>
              <p style={{ fontSize: 12, color: '#64748b', margin: '6px 0' }}>Plan: {u.plan} | Expiry: {u.plan_expiry || '-'} | Joined: {new Date(u.created_at).toLocaleDateString('en-IN')}</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button onClick={() => openShop(u)} style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>👁️ Dukaan Dekho</button>
                <select value={u.role} onChange={e => changeRole(u, e.target.value)} style={{ padding: '6px 8px', borderRadius: 6 }}><option value="owner">👑 Owner</option><option value="manager">👔 Manager</option><option value="staff">👷 Staff</option><option value="super_admin">👑 Super Admin</option></select>
                <button onClick={() => toggleBlock(u)} style={{ background: u.status === 'blocked' ? '#16a34a' : '#f59e0b', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>{u.status === 'blocked' ? '✅ Unblock' : '🚫 Block'}</button>
                <button onClick={() => extendPlan(u, 30)} style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>+30 Din</button>
                <button onClick={() => permanentDelete(u)} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '6px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>🗑️ Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ===== 4. NOTICE ===== */}
      {tab === 'notice' && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 12 }}>
          <h3 style={{ margin: '0 0 8px' }}>📢 Notice / Payment Reminder / Offer + Timer</h3>
          <select value={target} onChange={e => setTarget(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, marginBottom: 8 }}><option value="all">🌍 SAB ko</option>{users.map(u => <option key={u.id} value={u.id}>👤 Sirf {u.email} - {u.role}</option>)}</select>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title - jaise: Payment Reminder" style={{ width: '100%', padding: 10, borderRadius: 8, marginBottom: 8 }} />
          <input value={msg} onChange={e => setMsg(e.target.value)} placeholder="Message" style={{ width: '100%', padding: 10, borderRadius: 8, marginBottom: 8 }} />
          <input value={offer} onChange={e => setOffer(e.target.value)} placeholder="Offer - jaise: 20% OFF - Code DIWALI20" style={{ width: '100%', padding: 10, borderRadius: 8, marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>⏰ Timer:</label>
            <select value={hours} onChange={e => setHours(e.target.value)} style={{ padding: 10, borderRadius: 8 }}><option value="1">1 Ghanta</option><option value="6">6 Ghante</option><option value="12">12 Ghante</option><option value="24">24 Ghante</option><option value="72">3 Din</option><option value="168">7 Din</option><option value="720">30 Din</option></select>
            <button onClick={sendNotice} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>📢 Bhejo</button>
          </div>
          {notices.map(n => (
            <div key={n.id} style={{ background: '#fef9c3', padding: 10, borderRadius: 8, marginTop: 8, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 13 }}><b>{n.title}</b> - {n.message} {n.offer ? `| 🎁 ${n.offer}` : ''} | To: {n.is_global ? 'SAB' : n.owner_id} | Exp: {new Date(n.expires_at).toLocaleString('en-IN')}</span>
              <button onClick={async () => { if (confirm('Hatana hai?')) { await supabase.from('admin_notices').delete().eq('id', n.id); load() } }} style={{ background: '#000', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer' }}>✕</button>
            </div>
          ))}
        </div>
      )}

      {/* ⭐ NAYA - 4.5 Activity Log Tab */}
      {tab === 'logs' && (
        <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}>
          <h3 style={{ margin: '0 0 8px' }}>📜 Activity Log - Kaun Kab Kya Kiya - Last 100</h3>
          <input value={logSearch} onChange={e => setLogSearch(e.target.value)} placeholder="🔍 Email / Action se dhoondo - jaise: Bill, Delete, Block..." style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginBottom: 10 }} />
          {filteredLogs.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Abhi koi Log nahi hai - Pehle Supabase me Table banao!</p>}
          {filteredLogs.map((l: any) => (
            <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #eee', fontSize: 13, flexWrap: 'wrap', gap: 6 }}>
              <span><b>{l.user_email}</b> - {l.action} - {l.detail || ''}</span>
              <span style={{ color: '#64748b' }}>{new Date(l.created_at).toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      )}

      {/* ===== 5. IMPERSONATE VIEW ===== */}
      {tab === 'view' && viewOwner && (
        <div>
          <div style={{ background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12 }}>
            <h2 style={{ margin: '0 0 4px' }}>👁️ Tu dekh raha hai: {viewOwner.email}</h2>
            <p style={{ margin: 0, fontSize: 13, opacity: 0.8 }}>⚠️ Tu sirf dekh raha hai - Kuch badal nahi raha - Owner ka Password nahi chahiye!</p>
            <p style={{ margin: '8px 0 0', fontSize: 13 }}>Shops: {viewData.shops.map((s: any) => s.shop_name || s.name).join(', ') || 'Koi Shop nahi'}</p>
            {/* ⭐ NAYA - Dukaan me Ghuso wala */}
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <select value={selectedShopId} onChange={e => setSelectedShopId(e.target.value)} style={{ padding: 10, borderRadius: 8, color: '#000', flex: 1, minWidth: 200 }}>
                <option value="">-- Kaunsi Shop me Ghusna hai? --</option>
                {viewData.shops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name || s.name}</option>)}
              </select>
              <button onClick={enterShop} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>🚀 Dukaan me Ghuso - Asli Dashboard Dekho</button>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
            <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small>💰 Total Sale</small><h2>₹{viewStats.sale}</h2></div>
            <div style={{ background: '#fef2f2', padding: 14, borderRadius: 12 }}><small>🔴 Pending</small><h2 style={{ color: 'red' }}>₹{viewStats.pending}</h2></div>
            <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small>📦 Stock Items</small><h2>{viewStats.products}</h2></div>
            <div style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small>👥 Customers</small><h2>{viewStats.customers}</h2></div>
          </div>
          <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <h3 style={{ margin: '0 0 8px' }}>📦 Iske Top Stock - 10</h3>
            {viewData.products.slice(0, 10).map((p: any) => <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #eee', fontSize: 13 }}><span>{p.name}</span><span>Stock: {p.stock} - ₹{p.price}</span></div>)}
            {viewData.products.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Koi Stock nahi hai!</p>}
          </div>
          <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <h3 style={{ margin: '0 0 8px' }}>👥 Iske Top Customers - 10 - Pending ke saath</h3>
            {viewData.customers.slice(0, 10).map((c: any) => {
              const rows = viewData.ledger.filter((x: any) => x.customer_id === c.id)
              const uu = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
              const jj = rows.filter((x: any) => x.type === 'jama' && !(x.note || '').toLowerCase().includes('bill')).reduce((a: number, b: any) => a + Number(b.amount), 0)
              return <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #eee', fontSize: 13 }}><span>{c.name} - {c.phone}</span><span style={{ color: (uu - jj) > 0 ? 'red' : 'green', fontWeight: 'bold' }}>Baki: ₹{uu - jj}</span></div>
            })}
            {viewData.customers.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Koi Customer nahi hai!</p>}
          </div>
          <div style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <h3 style={{ margin: '0 0 8px' }}>📒 Last 10 Ledger Entries</h3>
            {viewData.ledger.slice(-10).reverse().map((l: any) => <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #eee', fontSize: 13 }}><span>{l.type} - {l.note}</span><span>₹{l.amount} - {new Date(l.created_at).toLocaleDateString('en-IN')}</span></div>)}
          </div>
        </div>
      )}
    </div>
  )
}
