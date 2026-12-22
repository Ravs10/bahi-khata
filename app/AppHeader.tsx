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
  // ⭐ NAYA - Developer wala card
  const [devOpen, setDevOpen] = useState(false)

  // Login / Signup par Header-Menu nahi dikhega
  const hide = path === '/login' || path === '/signup'

  useEffect(() => { setMoreOpen(false); setDevOpen(false) }, [path])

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
      <style>{`
        @keyframes veloraFloat { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-7px) rotate(-2deg); } }
        @keyframes veloraGlow { 0%, 100% { box-shadow: 0 8px 24px rgba(249,115,22,0.35); } 50% { box-shadow: 0 14px 38px rgba(249,115,22,0.65); } }
        @keyframes devSlideUp { from { transform: translateY(46px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .velora-logo { animation: veloraFloat 3s ease-in-out infinite, veloraGlow 3s ease-in-out infinite; transition: transform 0.35s ease, box-shadow 0.35s ease; cursor: pointer; }
        .velora-logo:hover { transform: scale(1.09) rotate(3deg) !important; box-shadow: 0 18px 44px rgba(249,115,22,0.8) !important; }
        .velora-logo:active { transform: scale(0.96) !important; }
        .dev-card { animation: devSlideUp 0.35s ease both; }
        .dev-btn { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .dev-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(0,0,0,0.18); }
        .dev-btn:active { transform: scale(0.97); }
      `}</style>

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
              {/* ⭐ NAYA - Developer wala option - Sabko dikhega */}
              <button onClick={() => { setMoreOpen(false); setDevOpen(true) }} className="dev-btn" style={{ background: 'linear-gradient(135deg, #0f172a, #431407)', color: '#fff', padding: '13px 10px', borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 13, textAlign: 'center', cursor: 'pointer', fontFamily: 'inherit' }}>
                <div style={{ fontSize: 20, marginBottom: 3 }}>👨‍💻</div>Developer
              </button>
            </div>
            <button onClick={logout} style={{ width: '100%', marginTop: 10, background: '#fee2e2', color: '#dc2626', border: 'none', padding: 14, borderRadius: 12, fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>🚪 Logout</button>
          </div>
        </div>
      )}

      {/* ⭐ NAYA - DEVELOPER CARD - Velora */}
      {devOpen && (
        <div onClick={() => setDevOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.72)', zIndex: 970, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()} className="dev-card" style={{ width: '100%', maxWidth: 520, maxHeight: '92vh', overflowY: 'auto', background: 'linear-gradient(180deg, #0f172a 0%, #1c1917 58%, #431407 100%)', color: '#fff', borderRadius: '24px 24px 0 0', padding: '18px 20px 96px', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => setDevOpen(false)} style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', border: 'none', width: 34, height: 34, borderRadius: 10, fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
            </div>

            {/* Logo - Click karte hi Website khulegi */}
            <a href="https://velora-cloud.run4ravish.workers.dev" target="_blank" rel="noreferrer" title="Velora ki Website Kholo" style={{ display: 'inline-block', textDecoration: 'none' }}>
              <img src="/velora-logo.png" alt="Velora Logo" className="velora-logo" style={{ width: 118, height: 118, objectFit: 'contain', background: '#fff', borderRadius: 26, padding: 10 }} />
            </a>
            <p style={{ fontSize: 11, color: '#fdba74', margin: '10px 0 0', letterSpacing: 1.4, fontWeight: 'bold' }}>👆 LOGO PAR CLICK KARO - WEBSITE KHULEGI</p>

            <h2 style={{ margin: '14px 0 2px', fontSize: 27, letterSpacing: 0.4 }}>VELORA</h2>
            <p style={{ margin: 0, fontSize: 12, color: '#fdba74', letterSpacing: 2.6, fontWeight: 'bold' }}>VELORA CLOUD</p>

            <div style={{ width: 54, height: 3, background: '#f97316', borderRadius: 4, margin: '16px auto' }} />

            <p style={{ fontSize: 14.5, lineHeight: 1.75, color: '#e2e8f0', margin: '0 0 12px' }}>
              <b style={{ color: '#fff' }}>Bahi-Khata</b>, a complete shop ERP for billing, udhaar, stock and profit management, is designed and developed by <b style={{ color: '#fff' }}>Velora</b>, a fast-growing digital lab founded by <b style={{ color: '#fdba74' }}>Yadav Ravish</b>.
            </p>
            <p style={{ fontSize: 14.5, lineHeight: 1.75, color: '#e2e8f0', margin: '0 0 16px' }}>
              At <b style={{ color: '#fff' }}>Velora Cloud</b>, we build modern websites, mobile and web applications, ERP systems, SaaS products and ready-to-launch boilerplates, crafted for speed, reliability and real business growth.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, justifyContent: 'center', marginBottom: 18 }}>
              {['🌐 Websites', '📱 Apps', '🧾 ERP', '☁️ SaaS', '🧩 Boilerplates'].map(s => (
                <span key={s} style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(253,186,116,0.4)', color: '#ffedd5', padding: '6px 12px', borderRadius: 20, fontSize: 12, fontWeight: 'bold' }}>{s}</span>
              ))}
            </div>

            <div style={{ background: 'rgba(249,115,22,0.14)', border: '1px solid rgba(249,115,22,0.45)', borderRadius: 14, padding: '12px 14px', marginBottom: 16 }}>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#ffedd5' }}>
                ✨ <b>We are open for new projects.</b><br />
                Have an idea for your business? Let us build it for you.
              </p>
            </div>

            <a href="https://velora-cloud.run4ravish.workers.dev" target="_blank" rel="noreferrer" className="dev-btn" style={{ display: 'block', background: 'linear-gradient(135deg, #f97316, #ea580c)', color: '#fff', padding: 15, borderRadius: 13, textDecoration: 'none', fontWeight: 'bold', fontSize: 15, marginBottom: 9 }}>
              🌐 Visit Velora Cloud
            </a>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
              <a href="https://wa.me/918299746179?text=Namaste!%20Mujhe%20apne%20business%20ke%20liye%20website%20%2F%20app%20banwana%20hai." target="_blank" rel="noreferrer" className="dev-btn" style={{ background: '#25D366', color: '#fff', padding: 14, borderRadius: 13, textDecoration: 'none', fontWeight: 'bold', fontSize: 14 }}>
                📲 WhatsApp Karo
              </a>
              <a href="tel:+918299746179" className="dev-btn" style={{ background: '#fff', color: '#0f172a', padding: 14, borderRadius: 13, textDecoration: 'none', fontWeight: 'bold', fontSize: 14 }}>
                📞 Call Karo
              </a>
            </div>

            <p style={{ fontSize: 13, color: '#cbd5e1', margin: '16px 0 3px' }}>📞 Contact: <b style={{ color: '#fff' }}>+91 8299746179</b></p>
            <a href="https://velora-cloud.run4ravish.workers.dev" target="_blank" rel="noreferrer" style={{ fontSize: 12.5, color: '#fdba74', wordBreak: 'break-all' }}>
              velora-cloud.run4ravish.workers.dev
            </a>
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '16px 0 0' }}>Made with ❤️ in India by Velora Cloud</p>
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
