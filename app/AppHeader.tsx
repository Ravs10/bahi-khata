'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabase'

export default function AppHeader() {
  const path = usePathname()
  const [role, setRole] = useState('')
  const [email, setEmail] = useState('')
  const [shopName, setShopName] = useState('Bahi-Khata')
  const [pending, setPending] = useState(0)
  const [moreOpen, setMoreOpen] = useState(false)

  // Login / Signup par Header-Menu nahi dikhega
  const hide = path === '/login' || path === '/signup'

  useEffect(() => { setMoreOpen(false) }, [path])

  useEffect(() => {
    if (hide) return
    async function load() {
      // Dukaan ka naam - jo bhi naam se save ho, utha lo
      const name = localStorage.getItem('current_shop_name') || localStorage.getItem('shop_name') || localStorage.getItem('impersonate_shop_name') || ''
      if (name) setShopName(name)

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setEmail(user.email || '')

      const { data: prof } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      const r = prof?.role || ''
      setRole(r)

      // 🔔 Ghanti ki ginti
      try {
        if (r === 'super_admin') {
          // Super Admin ko Payment Pending dikhe
          const { count } = await supabase.from('payments').select('id', { count: 'exact', head: true }).eq('status', 'pending')
          setPending(count || 0)
        } else if (r === 'owner') {
          // Owner ko Approval Pending dikhe
          const { count } = await supabase.from('approval_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
          setPending(count || 0)
        }
      } catch (e) { }
    }
    load()
  }, [path, hide])

  if (hide) return null

  async function logout() {
    if (!confirm('Logout karna hai?')) return
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  const roleLabel = role === 'super_admin' ? '👑 Super Admin' : role === 'owner' ? '👑 Owner' : role === 'manager' ? '👔 Manager' : role === 'staff' ? '👷 Staff' : ''
  const bellLink = role === 'super_admin' ? '/super-admin' : '/approvals'

  // Neeche wali patti ke 4 button
  const bottom = [
    { href: '/', icon: '🏠', label: 'Dashboard' },
    { href: '/billing', icon: '🧾', label: 'Billing' },
    { href: '/products', icon: '📦', label: 'Stock' },
    { href: '/customers', icon: '👥', label: 'Customer' },
  ]

  // More ke andar wale - Owner wale Manager ko nahi dikhenge
  const more = [
    { href: '/ledger', icon: '📒', label: 'Credit Ledger', show: true },
    { href: '/reports', icon: '📊', label: 'Daily Report', show: true },
    { href: '/stock-report', icon: '📦', label: 'Stock Report', show: true },
    { href: '/reminders', icon: '🔔', label: 'Reminder', show: true },
    { href: '/download-report', icon: '📥', label: 'Download Report', show: true },
    { href: '/profit', icon: '💰', label: 'Monthly Profit', show: role !== 'staff' },
    { href: '/shop-setup', icon: '🏪', label: 'My Shops', show: role === 'owner' || role === 'super_admin' },
    { href: '/all-shops', icon: '🏬', label: 'All Shops Report', show: role === 'owner' || role === 'super_admin' },
    { href: '/shop-profit-graph', icon: '📈', label: 'Shop Profit Graph', show: role === 'owner' || role === 'super_admin' },
    { href: '/approvals', icon: '✅', label: `Approval${pending > 0 && role === 'owner' ? ` (${pending} Pending)` : ''}`, show: role === 'owner' || role === 'super_admin' },
    { href: '/pay', icon: '💳', label: 'Pay / Renew', show: role === 'owner' },
    { href: '/super-admin', icon: '👑', label: `Super Admin${pending > 0 && role === 'super_admin' ? ` (${pending} Payment Pending)` : ''}`, show: role === 'super_admin' },
  ].filter(x => x.show)

  return (
    <>
      {/* ⭐ HEADER - Upar chipka rahega */}
      <div style={{ position: 'sticky', top: 0, zIndex: 900, background: '#0f172a', color: '#fff', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}>
        <a href="/shop-setup" style={{ color: '#fff', textDecoration: 'none', minWidth: 0 }}>
          <div style={{ fontWeight: 'bold', fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>🏪 {shopName}</div>
          <div style={{ fontSize: 11, opacity: 0.75, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{email}</div>
        </a>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          {roleLabel && <span style={{ background: '#f59e0b', color: '#0f172a', padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{roleLabel}</span>}
          {(role === 'owner' || role === 'super_admin') && (
            <a href={bellLink} style={{ position: 'relative', fontSize: 22, textDecoration: 'none', lineHeight: 1 }}>
              🔔
              {pending > 0 && <span style={{ position: 'absolute', top: -7, right: -9, background: '#dc2626', color: '#fff', fontSize: 10, fontWeight: 'bold', minWidth: 18, height: 18, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>{pending}</span>}
            </a>
          )}
        </div>
      </div>

      {/* ⭐ MORE MENU - Neeche se upar khulega */}
      {moreOpen && (
        <div onClick={() => setMoreOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 950 }}>
          <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: '#fff', borderRadius: '18px 18px 0 0', padding: '14px 14px 84px', maxHeight: '78vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <b style={{ fontSize: 16 }}>☰ Saare Page</b>
              <button onClick={() => setMoreOpen(false)} style={{ background: '#f1f5f9', border: 'none', width: 34, height: 34, borderRadius: 10, fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {more.map(m => (
                <a key={m.href} href={m.href} style={{ background: path === m.href ? '#0f172a' : '#f1f5f9', color: path === m.href ? '#fff' : '#0f172a', padding: '13px 10px', borderRadius: 12, textDecoration: 'none', fontWeight: 'bold', fontSize: 13, textAlign: 'center' }}>
                  <div style={{ fontSize: 20, marginBottom: 3 }}>{m.icon}</div>{m.label}
                </a>
              ))}
            </div>
            <button onClick={logout} style={{ width: '100%', marginTop: 10, background: '#fee2e2', color: '#dc2626', border: 'none', padding: 14, borderRadius: 12, fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>🚪 Logout</button>
          </div>
        </div>
      )}

      {/* ⭐ BOTTOM MENU - Neeche chipka rahega */}
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 960, background: '#fff', borderTop: '1px solid #e2e8f0', display: 'flex', boxShadow: '0 -2px 10px rgba(0,0,0,0.08)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {bottom.map(b => {
          const active = path === b.href
          return (
            <a key={b.href} href={b.href} style={{ flex: 1, textAlign: 'center', padding: '7px 2px 8px', textDecoration: 'none', color: active ? '#16a34a' : '#64748b', fontWeight: active ? 'bold' : 'normal', borderTop: active ? '3px solid #16a34a' : '3px solid transparent' }}>
              <div style={{ fontSize: 21, lineHeight: 1.15 }}>{b.icon}</div>
              <div style={{ fontSize: 11 }}>{b.label}</div>
            </a>
          )
        })}
        <button onClick={() => setMoreOpen(!moreOpen)} style={{ flex: 1, textAlign: 'center', padding: '7px 2px 8px', background: 'none', border: 'none', borderTop: moreOpen ? '3px solid #16a34a' : '3px solid transparent', color: moreOpen ? '#16a34a' : '#64748b', fontWeight: moreOpen ? 'bold' : 'normal', cursor: 'pointer', fontFamily: 'inherit' }}>
          <div style={{ fontSize: 21, lineHeight: 1.15 }}>☰</div>
          <div style={{ fontSize: 11 }}>More{pending > 0 ? ` (${pending})` : ''}</div>
        </button>
      </div>

      
    </>
  )
}
