'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '../lib/supabase'
import { getCurrentShopId, getCurrentShopName, getMyRole, fixShopForCurrentUser, isImpersonating, ownerDisplayName, ownerDashboardTitle, exitToOwnerDashboard } from '../lib/shop'

export default function AppHeader() {
  const path = usePathname()
  const [role, setRole] = useState('')
  const [email, setEmail] = useState('')
  const [shopName, setShopName] = useState('Bahi-Khata')
  const [hasShop, setHasShop] = useState(true)
  const [pending, setPending] = useState(0)
  const [moreOpen, setMoreOpen] = useState(false)
  const [devOpen, setDevOpen] = useState(false)
  const [ownerName, setOwnerName] = useState('')
  const [shopCount, setShopCount] = useState(0)
  const [loaded, setLoaded] = useState(false)
  
  const [bellTick, setBellTick] = useState(0)
  useEffect(() => {
    const suno = () => setBellTick(x => x + 1)
    window.addEventListener('bellSeenBadla', suno)
    return () => window.removeEventListener('bellSeenBadla', suno)
  }, [])

  const hide = path === '/login' || path === '/signup'
  const onOwnerHome = path.startsWith('/all-shops')
  const impersonating = isImpersonating()
  const isMultiOwner = role === 'owner' && shopCount > 1 && !impersonating
  const ownerArea = onOwnerHome || (isMultiOwner && !hasShop)
  const isSuper = role === 'super_admin' && !impersonating
  const superArea = isSuper && !hasShop
  const adminArea = ownerArea || superArea

  useEffect(() => { setMoreOpen(false); setDevOpen(false) }, [path])

  useEffect(() => {
    if (hide) return
    async function load() {
      try { await fixShopForCurrentUser(supabase) } catch (e) { }
      const shopId = getCurrentShopId()
      setHasShop(!!shopId)
      setShopName(shopId ? getCurrentShopName() : '🏪 Dukaan Banao')
      const my: any = await getMyRole(supabase)
      if (!my.userId) return
      setEmail(my.email || '')
      setOwnerName(my.name || '')
      setShopCount(my.shopIds?.length || 0)
      const r = impersonating ? 'owner' : my.role
      setRole(r)
      setLoaded(true)
      try {
        if (my.role === 'super_admin' && !impersonating) {
          // 🔔 Payment pending + jaruri khabar, dono ki ginti
          const seen = localStorage.getItem('bellSeen') || new Date().toISOString()
          const [pay, khabar] = await Promise.all([
            supabase.from('payments').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
            supabase.from('activity_logs').select('id', { count: 'exact', head: true })
              .in('action', ['Dukaan Trash Me Bheji', 'Dukaan Trash Se Wapas Laayi', 'Dukaan Restore Ki', 'Dukaan Hamesha Ke Liye Delete', 'Backup Liya'])
              .gt('created_at', seen)
              .neq('user_id', my.userId),
          ])
          setPending((pay.count || 0) + (khabar.count || 0))
        } else if (r === 'owner') {
          const { count } = await supabase.from('approval_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
          setPending(count || 0)
        } else setPending(0)
      } catch (e) { }
    }
    load()
  }, [path, hide, bellTick])

  if (hide) return null

  async function logout() {
    if (!confirm('Logout karna hai?')) return
    await supabase.auth.signOut()
    localStorage.removeItem('current_shop_id')
    localStorage.removeItem('current_shop_name')
    localStorage.removeItem('impersonate_shop_id')
    localStorage.removeItem('impersonate_shop_name')
    localStorage.removeItem('impersonate_owner')
    window.location.href = '/login'
  }

  const roleLabel = role === 'super_admin' ? '👑 Super Admin' : role === 'owner' ? '👑 Owner' : role === 'manager' ? '👔 Manager' : role === 'staff' ? '👷 Staff' : ''
  const bellLink = role === 'super_admin' ? '/super-admin' : '/approvals'

  const headTitle = !loaded
    ? '🏪 Bahi-Khata'
    : superArea
      ? `👑 ${ownerDisplayName(ownerName, email)} (Super Admin)`
      : ownerArea
        ? `👑 ${ownerDisplayName(ownerName, email)} (Owner)`
        : (hasShop ? `🏪 ${shopName}` : shopName)
  const headSub = !loaded
    ? 'Load ho raha hai...'
    : superArea
      ? email
      : ownerArea
        ? `${shopCount} Shops`
        : (hasShop ? email : 'Pehle apni dukaan banao →')
  const headLink = superArea ? '/super-admin' : ownerArea ? '/all-shops' : '/shop-setup'

  const bottom = superArea
    ? [
        { href: '/super-admin', icon: '👑', label: 'Super Admin' },
        { href: '/shop-setup', icon: '🏪', label: 'My Shops' },
        { href: '/approvals', icon: '✅', label: 'Approval' },
      ]
    : ownerArea
      ? [
          { href: '/all-shops', icon: '👑', label: 'Dashboard' },
          { href: '/shop-setup', icon: '🏪', label: 'My Shops' },
        ]
      : [
          { href: '/', icon: '🏠', label: 'Dashboard' },
          { href: '/billing', icon: '🧾', label: 'Billing' },
          { href: '/products', icon: '📦', label: 'Stock' },
          { href: '/customers', icon: '👥', label: 'Customer' },
        ]

  const more = [
    { href: '/ledger', icon: '📒', label: 'Credit Ledger', show: !adminArea },
    { href: '/reports', icon: '📊', label: 'Daily Report', show: !adminArea },
    { href: '/stock-report', icon: '📦', label: 'Stock Report', show: !adminArea },
    { href: '/reminders', icon: '🔔', label: 'Reminder', show: !adminArea },
    { href: '/download-report', icon: '📥', label: 'Download Report', show: !adminArea },
    { href: '/profit', icon: '💰', label: 'Monthly Profit', show: role !== 'staff' && !adminArea },
    { href: '/shop-setup', icon: '🏪', label: hasShop || adminArea ? 'My Shops' : 'Dukaan Banao', show: role === 'owner' || role === 'super_admin' },
    { href: '/all-shops', icon: '👑', label: ownerDashboardTitle(ownerName, email), show: role === 'owner' || role === 'super_admin' },
    { href: '/shop-profit-graph', icon: '📈', label: 'Shop Profit Graph', show: role === 'owner' || (role === 'super_admin' && shopCount > 1) },
    { href: '/approvals', icon: '✅', label: `Approval${pending > 0 && role === 'owner' ? ` (${pending} Pending)` : ''}`, show: role === 'owner' || role === 'super_admin' },
    { href: '/pay', icon: '💳', label: 'Pay / Renew', show: role === 'owner' },
    { href: '/super-admin', icon: '👑', label: `Super Admin${pending > 0 && role === 'super_admin' ? ` (${pending} Khabar)` : ''}`, show: role === 'super_admin' },
    { href: '/suppliers', icon: '🚚', label: 'Supplier / Purchase', show: role !== 'staff' && !adminArea },
    { href: '/kharcha', icon: '💸', label: 'Kharcha', show: role !== 'staff' && !adminArea },
  ].filter(x => x.show)

  return (
    <>
      <style>{`
        @keyframes veloraFloat { 0%,100% {transform:translateY(0) rotate(0)} 50% {transform:translateY(-7px) rotate(-2deg)} }
        @keyframes veloraGlow { 0%,100% {box-shadow:0 8px 24px rgba(249,115,22,0.35)} 50% {box-shadow:0 14px 38px rgba(249,115,22,0.65)} }
        @keyframes devSlideUp { from {transform:translateY(46px);opacity:0} to {transform:translateY(0);opacity:1} }
        .velora-logo {animation:veloraFloat 3s ease-in-out infinite,veloraGlow 3s ease-in-out infinite;transition:transform 0.35s ease,box-shadow 0.35s ease;cursor:pointer}
        .velora-logo:hover {transform:scale(1.09) rotate(3deg) !important;box-shadow:0 18px 44px rgba(249,115,22,0.8) !important}
        .velora-logo:active {transform:scale(0.96) !important}
        .dev-card {animation:devSlideUp 0.35s ease both}
        .dev-btn {transition:transform 0.2s ease,box-shadow 0.2s ease}
        .dev-btn:hover {transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,0,0,0.18)}
        .dev-btn:active {transform:scale(0.97)}
        .head-logout {transition:all 0.2s ease;font-family:inherit}
        .head-logout:hover {transform:translateY(-2px) scale(1.05);background:#ef4444 !important;box-shadow:0 8px 18px rgba(220,38,38,0.45)}
        .head-logout:active {transform:scale(0.93)}
        .head-bell {transition:transform 0.2s ease;display:inline-block}
        .head-bell:hover {transform:scale(1.18) rotate(12deg)}
        .head-bell:active {transform:scale(0.9)}
        .head-exit {transition:all 0.2s ease;font-family:inherit}
        .head-exit:hover {background:#f59e0b !important;color:#0f172a !important}
        .head-exit:active {transform:scale(0.97)}
        .dev-inner {width:100%;max-width:680px;margin:0 auto;padding:20px 20px 110px;text-align:center;color:#fff}
        .dev-logo {width:clamp(104px,22vw,150px);height:clamp(104px,22vw,150px)}
        .dev-name {font-size:clamp(28px,6vw,42px)}
        .dev-text {font-size:clamp(14.5px,2.6vw,17.5px);line-height:1.8}
        .dev-chip {font-size:clamp(12px,2.4vw,14px)}
        .dev-btn-big {font-size:clamp(15px,3vw,17px);padding:clamp(14px,3vw,18px)}
        @media (max-width:380px) {.head-role{display:none !important} .head-logout{padding:7px 9px !important;font-size:12px !important}}
        @media (min-width:768px) {.dev-inner{padding:40px 32px 110px}}
        @media (min-width:1024px) {.dev-inner{max-width:760px;padding-top:56px}}
      `}</style>

      <div style={{ position: 'sticky', top: 0, zIndex: 900, background: '#0f172a', color: '#fff', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}>
        <a href={headLink} style={{ color: '#fff', textDecoration: 'none', minWidth: 0 }}>
          <div style={{ fontWeight: 'bold', fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{headTitle}</div>
          <div style={{ fontSize: 11, opacity: 0.75, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{headSub}</div>
        </a>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          {roleLabel && !adminArea && <span className="head-role" style={{ background: '#f59e0b', color: '#0f172a', padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{roleLabel}</span>}
          {(role === 'owner' || role === 'super_admin') && (
            <a href={bellLink} className="head-bell" style={{ position: 'relative', fontSize: 22, textDecoration: 'none', lineHeight: 1 }}>
              🔔
              {pending > 0 && <span style={{ position: 'absolute', top: -7, right: -9, background: '#dc2626', color: '#fff', fontSize: 10, fontWeight: 'bold', minWidth: 18, height: 18, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>{pending}</span>}
            </a>
          )}
          <button onClick={logout} className="head-logout" style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '8px 13px', borderRadius: 20, fontWeight: 'bold', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap', lineHeight: 1 }}>
            🚪 Logout
          </button>
        </div>
      </div>

      {(isMultiOwner || isSuper) && hasShop && !onOwnerHome && !path.startsWith('/super-admin') && (
        <div style={{ background: '#1e293b', padding: '7px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#cbd5e1', fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>🏪 Tum is dukaan ke andar ho</span>
          <button onClick={() => exitToOwnerDashboard()} className="head-exit" style={{ background: 'rgba(245,158,11,0.18)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.55)', padding: '6px 12px', borderRadius: 20, fontWeight: 'bold', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap', lineHeight: 1 }}>
            ⬅️ {isSuper ? 'Super Admin Panel' : ownerDashboardTitle(ownerName, email)}
          </button>
        </div>
      )}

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
              <button onClick={() => { setMoreOpen(false); setDevOpen(true) }} className="dev-btn" style={{ background: 'linear-gradient(135deg,#0f172a,#431407)', color: '#fff', padding: '13px 10px', borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 13, textAlign: 'center', cursor: 'pointer', fontFamily: 'inherit' }}>
                <div style={{ fontSize: 20, marginBottom: 3 }}>👨‍💻</div>Developer
              </button>
            </div>

            <div style={{ marginTop: 14, background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: 12 }}>
              <b style={{ fontSize: 14, color: '#14532d' }}>🆘 Support / Contact</b>
              <div style={{ fontSize: 12, color: '#166534', margin: '3px 0 10px' }}>Koi dikkat ho toh yaha sampark karo</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <a href="tel:+918299746179" style={{ background: '#16a34a', color: '#fff', padding: '12px 8px', borderRadius: 12, textDecoration: 'none', fontWeight: 'bold', fontSize: 13, textAlign: 'center' }}>
                  <div style={{ fontSize: 20, marginBottom: 3 }}>📞</div>Call Karo
                  <div style={{ fontSize: 11, fontWeight: 'normal', opacity: 0.9, marginTop: 2 }}>8299746179</div>
                </a>
                <a href="https://wa.me/918299746179?text=Namaste!%20Mujhe%20Bahi-Khata%20app%20me%20madad%20chahiye." target="_blank" rel="noreferrer" style={{ background: '#25D366', color: '#fff', padding: '12px 8px', borderRadius: 12, textDecoration: 'none', fontWeight: 'bold', fontSize: 13, textAlign: 'center' }}>
                  <div style={{ fontSize: 20, marginBottom: 3 }}>📲</div>WhatsApp
                  <div style={{ fontSize: 11, fontWeight: 'normal', opacity: 0.9, marginTop: 2 }}>8299746179</div>
                </a>
              </div>
              <a href="mailto:run4ravish@gmail.com?subject=Bahi-Khata%20Support" style={{ display: 'block', marginTop: 8, background: '#fff', color: '#14532d', border: '1px solid #86efac', padding: '12px 8px', borderRadius: 12, textDecoration: 'none', fontWeight: 'bold', fontSize: 13, textAlign: 'center', wordBreak: 'break-all' }}>
                ✉️ Email Karo
                <div style={{ fontSize: 11, fontWeight: 'normal', marginTop: 2 }}>run4ravish@gmail.com</div>
              </a>
            </div>

            <button onClick={logout} style={{ width: '100%', marginTop: 10, background: '#fee2e2', color: '#dc2626', border: 'none', padding: 14, borderRadius: 12, fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>🚪 Logout</button>
          </div>
        </div>
      )}

      {devOpen && (
        <div onClick={() => setDevOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 990, background: 'linear-gradient(180deg,#0f172a 0%,#1c1917 55%,#431407 100%)', overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <div onClick={e => e.stopPropagation()} className="dev-card dev-inner">
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => setDevOpen(false)} style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', border: 'none', width: 40, height: 40, borderRadius: 12, fontWeight: 'bold', fontSize: 16, cursor: 'pointer' }}>✕</button>
            </div>
            <a href="https://velora-cloud.run4ravish.workers.dev" target="_blank" rel="noreferrer" title="Velora ki Website Kholo" style={{ display: 'inline-block', textDecoration: 'none' }}>
              <img src="/velora-logo.png" alt="Velora Logo" className="velora-logo dev-logo" style={{ objectFit: 'contain', background: '#fff', borderRadius: 28, padding: 12 }} />
            </a>
            <p style={{ fontSize: 11, color: '#fdba74', margin: '12px 0 0', letterSpacing: 1.4, fontWeight: 'bold' }}>👆 LOGO PAR CLICK KARO - WEBSITE KHULEGI</p>
            <h2 className="dev-name" style={{ margin: '16px 0 2px', letterSpacing: 0.4 }}>VELORA</h2>
            <p style={{ margin: 0, fontSize: 13, color: '#fdba74', letterSpacing: 3, fontWeight: 'bold' }}>VELORA CLOUD</p>
            <div style={{ width: 60, height: 3, background: '#f97316', borderRadius: 4, margin: '18px auto' }} />
            <p className="dev-text" style={{ color: '#e2e8f0', margin: '0 0 14px' }}>
              <b style={{ color: '#fff' }}>Bahi-Khata</b>, a complete shop ERP for billing, udhaar, stock and profit management, is designed and developed by <b style={{ color: '#fff' }}>Velora</b>, a fast-growing digital lab founded by <b style={{ color: '#fdba74' }}>Yadav Ravish</b>.
            </p>
            <p className="dev-text" style={{ color: '#e2e8f0', margin: '0 0 18px' }}>
              At <b style={{ color: '#fff' }}>Velora Cloud</b>, we build modern websites, mobile and web applications, ERP systems, SaaS products and ready-to-launch boilerplates, crafted for speed, reliability and real business growth.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 20 }}>
              {['🌐 Websites', '📱 Apps', '🧾 ERP', '☁️ SaaS', '🧩 Boilerplates'].map(s => (
                <span key={s} className="dev-chip" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(253,186,116,0.4)', color: '#ffedd5', padding: '7px 14px', borderRadius: 20, fontWeight: 'bold' }}>{s}</span>
              ))}
            </div>
            <div style={{ background: 'rgba(249,115,22,0.14)', border: '1px solid rgba(249,115,22,0.45)', borderRadius: 14, padding: '14px 16px', marginBottom: 18 }}>
              <p className="dev-text" style={{ margin: 0, color: '#ffedd5' }}>
                ✨ <b>We are open for new projects.</b><br />
                Have an idea for your business? Let us build it for you.
              </p>
            </div>
            <a href="https://velora-cloud.run4ravish.workers.dev" target="_blank" rel="noreferrer" className="dev-btn dev-btn-big" style={{ display: 'block', background: 'linear-gradient(135deg,#f97316,#ea580c)', color: '#fff', borderRadius: 13, textDecoration: 'none', fontWeight: 'bold', marginBottom: 10 }}>
              🌐 Visit Velora Cloud
            </a>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <a href="https://wa.me/918299746179?text=Namaste!%20Mujhe%20apne%20business%20ke%20liye%20website%20%2F%20app%20banwana%20hai." target="_blank" rel="noreferrer" className="dev-btn dev-btn-big" style={{ background: '#25D366', color: '#fff', borderRadius: 13, textDecoration: 'none', fontWeight: 'bold' }}>
                📲 WhatsApp Karo
              </a>
              <a href="tel:+918299746179" className="dev-btn dev-btn-big" style={{ background: '#fff', color: '#0f172a', borderRadius: 13, textDecoration: 'none', fontWeight: 'bold' }}>
                📞 Call Karo
              </a>
            </div>
            <p style={{ fontSize: 15, color: '#cbd5e1', margin: '20px 0 4px' }}>📞 Contact: <b style={{ color: '#fff' }}>+91 8299746179</b></p>
            <a href="https://velora-cloud.run4ravish.workers.dev" target="_blank" rel="noreferrer" style={{ fontSize: 14, color: '#fdba74', wordBreak: 'break-all' }}>
              velora-cloud.run4ravish.workers.dev
            </a>
            <p style={{ fontSize: 12, color: '#94a3b8', margin: '18px 0 0' }}>Made with ❤️ in India by Velora Cloud</p>
            <button onClick={() => setDevOpen(false)} style={{ marginTop: 22, background: 'rgba(255,255,255,0.12)', color: '#fff', border: '1px solid rgba(255,255,255,0.25)', padding: '12px 26px', borderRadius: 12, fontWeight: 'bold', cursor: 'pointer' }}>
              ← Wapas Jao
            </button>
          </div>
        </div>
      )}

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
