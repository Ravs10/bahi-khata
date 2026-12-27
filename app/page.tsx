'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getCurrentShopId, getCurrentShopName, fixShopForCurrentUser, getMyRole, checkPlan, stopImpersonate } from '../lib/shop'

export default function Home() {
  const [stats, setStats] = useState<any>({ products: 0, customers: 0, udhaar: 0, jama: 0, cashSales: 0, upiSales: 0, creditSales: 0, oldCollection: 0, pending: 0, pendingCount: 0, todaySales: 0, todayCash: 0, todayUpi: 0 })
  const [lowCount, setLowCount] = useState(0)
  const [lowNames, setLowNames] = useState<string[]>([])
  const [shopName, setShopName] = useState('My Shop')
  const [myRole, setMyRole] = useState('owner')
  const [myEmail, setMyEmail] = useState('')
  const [pendingApprovals, setPendingApprovals] = useState(0)
  const [planInfo, setPlanInfo] = useState<any>(null)
  const [notices, setNotices] = useState<any[]>([])
  const [now, setNow] = useState(Date.now())
  const [impOwner, setImpOwner] = useState('')
  const [impShop, setImpShop] = useState('')
  const [isImp, setIsImp] = useState(false)
  const [maintenance, setMaintenance] = useState<any>(null)
  const [features, setFeatures] = useState<any>({ billing: true, reminder: true, profit: true, reports: true, download: true })
  const [noShop, setNoShop] = useState<any>(null)
  const [showPlanReminder, setShowPlanReminder] = useState(false)
  const [closedExpiry, setClosedExpiry] = useState('')
  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sid = localStorage.getItem('impersonate_shop_id')
      if (sid) {
        setIsImp(true)
        setImpOwner(localStorage.getItem('impersonate_owner') || '')
        setImpShop(localStorage.getItem('impersonate_shop_name') || '')
      }
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const lastClosed = Number(localStorage.getItem('plan_reminder_closed_at') || 0)
    const sevenDays = 7 * 24 * 60 * 60 * 1000
    if (!lastClosed || Date.now() - lastClosed >= sevenDays) setShowPlanReminder(true)
    setClosedExpiry(localStorage.getItem('plan_reminder_closed_expiry') || '')
  }, [])

  function closePlanReminder() {
    localStorage.setItem('plan_reminder_closed_at', String(Date.now()))
    localStorage.setItem('plan_reminder_closed_expiry', String(planInfo?.plan_expiry || ''))
    setClosedExpiry(String(planInfo?.plan_expiry || ''))
    setShowPlanReminder(false)
  }

  function timeLeft(exp: string) {
    const diff = new Date(exp).getTime() - now
    if (diff <= 0) return '⏰ Khatam!'
    const d = Math.floor(diff / (1000 * 60 * 60 * 24))
    const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    const s = Math.floor((diff % (1000 * 60)) / 1000)
    if (d > 0) return `⏰ ${d} Din ${h} Ghanta ${m} Min Bache`
    return `⏰ ${h} Ghanta ${m} Min ${s} Sec Bache`
  }

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/login'; return }
      const planCheck = await checkPlan()
      if (!planCheck.allowed && (planCheck as any).reason === 'maintenance') {
        setMaintenance({ msg: (planCheck as any).maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' })
        setMyEmail(user.email || '')
        return
      }
      if (!planCheck.allowed) {
        if (planCheck.reason === 'expired') { alert('⏰ Plan Khatam! Pay Page pe le ja raha hu - Wahan se Renew karo!'); window.location.href = '/pay'; return }
        if (planCheck.reason === 'blocked') alert('🚫 Tera Account Block hai! Admin se Contact karo')
        window.location.href = '/login'
        return
      }
      const profile = (planCheck as any).profile || null
      setPlanInfo(profile)
      const impNow = typeof window !== 'undefined' ? localStorage.getItem('impersonate_shop_id') : null
      if (profile?.role !== 'super_admin' && !impNow) {
        try {
          const { data: set1 } = await supabase.from('app_settings').select('*').eq('id', 1).single()
          if (set1?.maintenance) {
            setMaintenance({ msg: set1.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' })
            setMyEmail(user.email || '')
            return
          }
        } catch (e) { }
        if (profile?.maintenance) {
          setMaintenance({ msg: profile.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' })
          setMyEmail(user.email || '')
          return
        }
      }
      if (profile?.features) {
        setFeatures({ billing: true, reminder: true, profit: true, reports: true, download: true, ...profile.features })
      }
      const { data: myNotices } = await supabase.from('admin_notices').select('*').or(`owner_id.eq.${user.id},is_global.eq.true`).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })
      setNotices(myNotices || [])
      await fixShopForCurrentUser(supabase)
      const my: any = await getMyRole(supabase)
      setMyRole(my.role); setMyEmail(my.email)
      setShopName(getCurrentShopName())

      if (my.role !== 'super_admin' && !impNow && (!my.shopIds || my.shopIds.length === 0)) {
        setNoShop({ role: my.role, email: my.email })
        return
      }

      let effectiveOwnerId = user.id
      const impShopId = typeof window !== 'undefined' ? localStorage.getItem('impersonate_shop_id') : null
      if (impShopId) {
        const { data: shopRow } = await supabase.from('shops').select('owner_id, shop_name').eq('id', impShopId).single()
        if (shopRow?.owner_id) effectiveOwnerId = shopRow.owner_id
        if (!shopRow?.owner_id) {
          const impEmail = localStorage.getItem('impersonate_owner') || ''
          if (impEmail) {
            const { data: prof } = await supabase.from('profiles').select('id').eq('email', impEmail).single()
            if (prof?.id) effectiveOwnerId = prof.id
          }
        }
      }

      if (my.role === 'owner' && !impShopId) {
        const { data: p } = await supabase.from('approval_requests').select('*').eq('status', 'pending').in('shop_id', my.shopIds)
        const { data: s } = await supabase.from('staff_requests').select('*').eq('status', 'pending').in('shop_id', my.shopIds)
        setPendingApprovals((p?.length || 0) + (s?.length || 0))
      }
      const shopId = getCurrentShopId()
      if (!shopId) {
        setStats({ products: 0, customers: 0, udhaar: 0, jama: 0, cashSales: 0, upiSales: 0, creditSales: 0, oldCollection: 0, pending: 0, pendingCount: 0, todaySales: 0, todayCash: 0, todayUpi: 0 })
        setLowCount(0); setLowNames([]); return
      }

      // ⭐ CHANGED: shop_id only, no owner_id filter
      const { data: pro } = await supabase.from('products').select('*').eq('shop_id', shopId)
      const { data: cus } = await supabase.from('customers').select('*').eq('shop_id', shopId)
      const { data: led } = await supabase.from('ledger').select('*').eq('shop_id', shopId)

      const ledger = led || []
      // ⭐ CHANGED: separate UPI vs Cash bills
      const isUpiBill = (x: any) => x.type === 'jama' && (x.note || '').toLowerCase().includes('bill') && (x.note || '').toLowerCase().includes('upi')
      const isCashBill = (x: any) => x.type === 'jama' && (x.note || '').toLowerCase().includes('bill') && !(x.note || '').toLowerCase().includes('upi')
      const isCreditBill = (x: any) => x.type === 'udhaar' && (x.note || '').toLowerCase().includes('bill')

      const cashSales = ledger.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const upiSales = ledger.filter((x: any) => isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const creditSales = ledger.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      // ⭐ CHANGED: old collection excludes both cash and UPI bills
      const oldCollection = ledger.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const udhaar = ledger.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
      const jama = oldCollection

      let pending = 0, pendingCount = 0
      ;(cus || []).forEach((c: any) => {
        const rows = ledger.filter((x: any) => x.customer_id === c.id)
        const u = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
        // ⭐ CHANGED: exclude UPI bills too
        const j = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
        const baki = u - j
        if (baki > 0) { pending += baki; pendingCount++ }
      })

      // ⭐ CHANGED: IST date for "today"
      const istDate = (d: any) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d))
      const today = istDate(new Date())
      const todayRows = ledger.filter((x: any) => x.created_at && istDate(x.created_at) === today)
      // ⭐ CHANGED: todaySales includes UPI, plus todayUpi
      const todaySales = todayRows.filter((x: any) => isCashBill(x) || isUpiBill(x) || isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const todayCash = todayRows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      const todayUpi = todayRows.filter((x: any) => isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)

      // ⭐ CHANGED: include upiSales and todayUpi
      setStats({ products: pro?.length || 0, customers: cus?.length || 0, udhaar, jama, cashSales, upiSales, creditSales, oldCollection, pending, pendingCount, todaySales, todayCash, todayUpi })
      const lows = (pro || []).filter((p: any) => Number(p.stock) <= 5)
      setLowCount(lows.length)
      setLowNames(lows.map((p: any) => `${p.name} (${p.stock})`))

      // ⭐ NAYA - Pada maal apne aap save, taaki mahina badalne par purana hisaab bach jaye
      // Dashboard roz khulta hai, isliye Profit page kholna bhi nahi padega
      if (!impShopId) {
        try {
          const stockKeemat = Math.round((pro || []).reduce((sum: number, x: any) => sum + Number(x.stock || 0) * Number(x.buy_price || 0), 0))
          const curMonth = new Date().toISOString().slice(0, 7)
          const d = new Date(curMonth + '-01')
          d.setMonth(d.getMonth() - 1)
          const prevMonth = d.toISOString().slice(0, 7)
          const { data: vals } = await supabase.from('stock_valuations').select('*').eq('shop_id', shopId)
          const prevRow = (vals || []).find((x: any) => x.month === prevMonth)
          const openingNow = prevRow ? Number(prevRow.closing_stock) || 0 : 0
          const existing = (vals || []).find((x: any) => x.month === curMonth)
          if (!existing || Number(existing.closing_stock) !== stockKeemat || Number(existing.opening_stock) !== openingNow) {
            await supabase.from('stock_valuations').upsert({
              shop_id: shopId,
              owner_id: effectiveOwnerId,
              month: curMonth,
              opening_stock: openingNow,
              closing_stock: stockKeemat,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'shop_id,month' })
          }
        } catch (e) { }
      }
    }
    init()
  }, [])

  async function handleLogout() {
    if (!confirm('Logout karna hai?')) return
    await supabase.auth.signOut()
    localStorage.removeItem('current_shop_id')
    localStorage.removeItem('current_shop_name')
    localStorage.removeItem('impersonate_shop_id')
    localStorage.removeItem('impersonate_shop_name')
    localStorage.removeItem('impersonate_owner')
    window.location.href = '/login'
  }

  function handleExitImpersonate() {
    if (!confirm('Wapas Super Admin pe jana hai?')) return
    stopImpersonate()
  }

  const planDiff = planInfo?.plan_expiry ? new Date(planInfo.plan_expiry).getTime() - now : 0
  const planDaysLeft = planInfo?.plan_expiry ? Math.ceil(planDiff / (1000 * 60 * 60 * 24)) : 0
  const planExpiryText = planInfo?.plan_expiry ? new Date(planInfo.plan_expiry).toLocaleString('en-IN') : ''
  const dikhneWalaPlan = planInfo?.plan === 'grace' ? 'trial' : planInfo?.plan
  const expiryBadalGayi = !!planInfo?.plan_expiry && !!closedExpiry && closedExpiry !== String(planInfo.plan_expiry)
  const haraDabbaDikhe = !!planInfo && planInfo.role !== 'super_admin' && (
    planInfo.status === 'blocked' ||
    !planInfo.plan_expiry ||
    (planDiff > 3 * 24 * 60 * 60 * 1000 &&
      planDiff <= 30 * 24 * 60 * 60 * 1000 &&
      (showPlanReminder || expiryBadalGayi))
  )
  const laalDabbaDikhe = !!planInfo && planInfo.role !== 'super_admin' && !!planInfo.plan_expiry && planDiff > 0 && planDaysLeft <= 3

  if (maintenance) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'system-ui', boxSizing: 'border-box' }}>
        <div style={{ textAlign: 'center', maxWidth: 420, width: '100%', background: 'rgba(255,255,255,0.08)', padding: 28, borderRadius: 16 }}>
          <div style={{ fontSize: 56 }}>🛠️</div>
          <h1 style={{ margin: '10px 0 8px', fontSize: 24 }}>Maintenance Mode</h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, margin: '0 0 8px' }}>{maintenance.msg}</p>
          <p style={{ fontSize: 13, opacity: 0.7, margin: '0 0 18px' }}>{myEmail}</p>
          <button onClick={() => window.location.reload()} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%', marginBottom: 8 }}>🔄 Dobara Check Karo</button>
          <button onClick={handleLogout} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%' }}>🚪 Logout</button>
        </div>
      </div>
    )
  }

  if (noShop) {
    const isManager = noShop.role === 'manager' || noShop.role === 'staff'
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'system-ui', boxSizing: 'border-box' }}>
        <div style={{ textAlign: 'center', maxWidth: 420, width: '100%', background: 'rgba(255,255,255,0.08)', padding: 28, borderRadius: 16 }}>
          <div style={{ fontSize: 56 }}>{isManager ? '🚫' : '🏪'}</div>
          <h1 style={{ margin: '10px 0 8px', fontSize: 24 }}>
            {isManager ? 'Tumhe Dukaan Se Hata Diya Gaya Hai' : 'Tumhari Koi Dukaan Nahi Hai'}
          </h1>
          <p style={{ fontSize: 15, lineHeight: 1.65, margin: '0 0 8px', opacity: 0.92 }}>
            {isManager
              ? 'Ab tum kisi dukaan ke Manager ya Staff nahi ho, isliye data nahi dikhega. Owner se baat karo, wo dobara jod dega toh sab wapas dikhne lagega.'
              : 'Pehle apni dukaan banao, uske baad billing, udhaar aur stock sab shuru ho jayega. Ek minute lagega.'}
          </p>
          <p style={{ fontSize: 13, opacity: 0.7, margin: '0 0 18px' }}>{noShop.email}</p>
          {!isManager && (
            <a href="/shop-setup" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: '14px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', marginBottom: 8, fontSize: 15 }}>🏪 + Meri Dukaan Banao →</a>
          )}
          <a href="/profile" style={{ display: 'block', background: '#fff', color: '#0f172a', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', marginBottom: 8 }}>👤 My Profile - Number Aur Address Bharo</a>
          <button onClick={() => window.location.reload()} style={{ background: '#fff', color: '#0f172a', border: 'none', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%', marginBottom: 8 }}>🔄 Dobara Check Karo</button>
          <button onClick={handleLogout} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%' }}>🚪 Logout</button>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; overflow-x:hidden; }
        .page-wrap { min-height:100vh; width:100%; max-width:1200px; margin:0 auto; padding:16px; font-family:system-ui; }
        .break-text { word-break: break-word; overflow-wrap: anywhere; }
        @keyframes slideDown { from {opacity:0; transform: translateY(-20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes fadeUp { from {opacity:0; transform: translateY(20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes pop { 0%{transform:scale(0.9)} 100%{transform:scale(1)} }
        @keyframes shine { 0%{background-position: -200% center} 100%{background-position: 200% center} }
        @keyframes floatBadge { 0%,100%{transform: translateY(0)} 50%{transform: translateY(-3px)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.5} }
        @keyframes planSlide { from {opacity:0; transform: translateY(-14px) scale(0.98)} to {opacity:1; transform: translateY(0) scale(1)} }
        @keyframes planGlow { 0%,100%{box-shadow: 0 0 0 0 rgba(22,163,74,0.35)} 50%{box-shadow: 0 0 0 7px rgba(22,163,74,0)} }
        @keyframes laalGlow { 0%,100%{box-shadow: 0 0 0 0 rgba(220,38,38,0.45)} 50%{box-shadow: 0 0 0 9px rgba(220,38,38,0)} }
        @keyframes headerGlow { 0%,100%{background-position: 0% 50%} 50%{background-position: 100% 50%} }
        @keyframes wiggle { 0%,100%{transform: rotate(0deg)} 25%{transform: rotate(-6deg)} 75%{transform: rotate(6deg)} }
        @keyframes slideUp { from {opacity:0; transform: translateY(24px)} to {opacity:1; transform: translateY(0)} }
        .plan-reminder { animation: planSlide 0.45s ease, planGlow 2.2s ease-in-out infinite; transition: all 0.25s ease; }
        .plan-reminder:hover { transform: translateY(-3px) scale(1.01); box-shadow: 0 12px 28px rgba(0,0,0,0.16); }
        .plan-laal { animation: planSlide 0.45s ease, laalGlow 1.8s ease-in-out infinite; transition: all 0.25s ease; }
        .plan-laal:hover { transform: translateY(-3px) scale(1.01); box-shadow: 0 12px 28px rgba(220,38,38,0.35); }
        .plan-close { transition: all 0.2s ease; }
        .plan-close:hover { transform: scale(1.25) rotate(90deg); color: #dc2626 !important; }
        .header { animation: slideDown 0.6s ease; background-size: 180% 180% !important; animation: slideDown 0.6s ease, headerGlow 9s ease infinite; }
        .head-row1 { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: nowrap; }
        .head-shop { flex: 1; min-width: 0; background: #16a34a; color: #fff; padding: 10px 14px; border-radius: 20px; font-size: 16px; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: all 0.25s ease; }
        .head-shop:hover { background: #15803d; transform: translateY(-2px); box-shadow: 0 10px 22px rgba(22,163,74,0.45); }
        .head-switch { flex-shrink: 0; background: #fff; color: #0f172a; padding: 10px 14px; border-radius: 20px; font-weight: bold; text-decoration: none; font-size: 13px; white-space: nowrap; transition: all 0.2s ease; }
        .head-switch:hover { transform: translateY(-2px) scale(1.05); box-shadow: 0 10px 22px rgba(0,0,0,0.35); }
        .head-switch:active { transform: scale(0.94); }
        .head-strip { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 12px; border-radius: 10px; font-size: 13px; font-weight: bold; margin-top: 12px; transition: all 0.25s ease; }
        .head-strip:hover { transform: translateY(-2px); filter: brightness(1.05); box-shadow: 0 10px 22px rgba(0,0,0,0.3); }
        .head-pills { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
        .head-pill { padding: 10px 8px; border-radius: 20px; font-size: 12.5px; font-weight: bold; text-align: center; line-height: 1.45; transition: all 0.22s ease; }
        .head-pill:hover { transform: translateY(-3px) scale(1.03); filter: brightness(1.1); box-shadow: 0 12px 24px rgba(0,0,0,0.32); }
        .head-pill:active { transform: scale(0.96); }
        .shop-btn { transition: all 0.18s ease; }
        .shop-btn:hover { transform: translateY(-2px); filter: brightness(1.06); box-shadow: 0 10px 22px rgba(0,0,0,0.25); }
        .shop-btn:active { transform: scale(0.96); }
        .card { animation: fadeUp 0.55s ease both; transition: all 0.25s ease; cursor:pointer; }
        .card:hover { transform: translateY(-5px) scale(1.03); box-shadow: 0 14px 30px rgba(0,0,0,0.17); }
        .card:active { transform: scale(0.97); }
        .btn { position: relative; overflow: hidden; transition: all 0.2s ease; display:block; text-align:center; text-decoration:none; animation: pop 0.4s ease both; }
        .btn::after { content: ''; position: absolute; top: 0; left: -80%; width: 55%; height: 100%; background: linear-gradient(100deg, transparent, rgba(255,255,255,0.38), transparent); transform: skewX(-20deg); transition: left 0.55s ease; }
        .btn:hover { transform: translateY(-4px) scale(1.04); box-shadow: 0 12px 26px rgba(15,23,42,0.38); filter: brightness(1.07); }
        .btn:hover::after { left: 130%; }
        .btn:active { transform: scale(0.94); }
        .menu-card { animation: pop 0.4s ease both; transition: all 0.22s ease; }
        .menu-card:hover { transform: translateY(-3px) scale(1.01); box-shadow: 0 12px 26px rgba(0,0,0,0.14); }
        .dash-title { font-size: 22px; font-weight: 900; letter-spacing: 3px; margin: 14px 0 2px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a,#0f172a); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: shine 3s linear infinite; display: inline-block; }
        .dash-badge { display:inline-block; background:#16a34a; color:#fff; font-size:11px; font-weight:bold; padding:4px 10px; border-radius:20px; margin-left:8px; vertical-align:middle; animation: floatBadge 2s ease-in-out infinite; }
        .dash-line { height:3px; border-radius:10px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a); margin: 4px 0 12px; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .wiggle { display:inline-block; animation: wiggle 1.6s ease-in-out infinite; }
        .slide-up { animation: slideUp 0.4s ease both; }
        .stats-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:6px; }
        .btn-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition:all 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition:all 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
        .guide-head { font-size:15px; font-weight:bold; margin:18px 0 2px; color:#0f172a; }
        @media (max-width: 380px) {
          .head-shop { font-size: 14px; padding: 9px 11px; }
          .head-switch { font-size: 12px; padding: 9px 11px; }
          .head-pill { font-size: 11.5px; padding: 9px 5px; }
        }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .header h1 { font-size: 34px !important; } .head-shop { font-size: 19px; } .head-switch { font-size: 14px; } .head-pill { font-size: 14px; } .dash-title { font-size: 28px !important; letter-spacing: 5px; } .stats-grid { grid-template-columns: repeat(4, 1fr); gap: 14px; } .btn-grid { grid-template-columns: repeat(3, 1fr); gap: 14px; } .card h2 { font-size: 28px; } .btn { padding: 20px 6px !important; font-size: 15px !important; } }
        @media (min-width: 1024px) { .page-wrap { max-width: 1280px; padding: 32px; } .header { padding: 28px !important; } .stats-grid { gap: 16px; } .btn-grid { grid-template-columns: repeat(5, 1fr); gap: 14px; } .card { padding: 20px !important; } .menu-card { padding: 22px !important; } }
        @media (max-width: 360px) { .page-wrap { padding: 10px; } .dash-title { font-size: 18px !important; letter-spacing: 1px; } .stats-grid, .btn-grid { gap: 8px; } }
      `}</style>

      {isImp && (
        <div style={{ background: '#dc2626', color: '#fff', padding: 12, borderRadius: 10, marginBottom: 12, textAlign: 'center', fontWeight: 'bold', position: 'sticky', top: 0, zIndex: 100, boxShadow: '0 4px 15px rgba(220,38,38,0.4)' }}>
          <div style={{ fontSize: 14 }}>👁️ TU AB <span style={{ background: '#fff', color: '#dc2626', padding: '2px 8px', borderRadius: 20 }}>{impOwner}</span> KI DUKAAN DEKH RAHA HAI - 🏪 {impShop}</div>
          <div style={{ fontSize: 12, marginTop: 4, opacity: 0.9 }}>⚠️ Tu sirf dekh raha hai - Galti se bhi kuch Delete mat karna!</div>
          <button onClick={handleExitImpersonate} className="shop-btn" style={{ background: '#fff', color: '#dc2626', border: 'none', padding: '8px 18px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer', marginTop: 8, fontSize: 13 }}>↩️ Wapas Super Admin pe Jao</button>
        </div>
      )}

      <div className="header" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b,#0f172a)', color: '#fff', padding: 18, borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>

        <div className="head-row1">
          <span className="head-shop">🏪 {shopName}</span>
          {!isImp && <a href="/shop-setup" className="head-switch">🏪 Switch Shop →</a>}
        </div>

        <h1 style={{ margin: '16px 0 0', fontSize: 27, lineHeight: 1.15 }}>📒 Bahi-Khata ERP</h1>
        <p className="break-text" style={{ margin: '5px 0 0', opacity: 0.85, fontSize: 14.5 }}>{shopName} - Complete Shop ERP</p>

        <div className="head-strip" style={{ background: myRole === 'super_admin' ? '#0f172a' : myRole === 'owner' ? '#f59e0b' : '#0284c7', border: myRole === 'super_admin' ? '1px solid rgba(255,255,255,0.35)' : 'none' }}>
          <span className="break-text" style={{ flex: 1, minWidth: 0 }}>{myRole === 'super_admin' ? '👑 SUPER ADMIN' : myRole === 'owner' ? '👑 OWNER' : myRole === 'manager' ? '👔 MANAGER' : '👷 STAFF'} - {myEmail}</span>
          <span style={{ whiteSpace: 'nowrap' }}>🏪 {shopName}</span>
        </div>

        {myRole === 'owner' && pendingApprovals > 0 && !isImp && (
          <a href="/shop-setup" className="shop-btn" style={{ display: 'block', background: '#fff', color: '#92400e', padding: '10px 12px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', fontSize: 13, marginTop: 10, textAlign: 'center' }}>
            <span className="wiggle">🔔</span> {pendingApprovals} Approval Pending hai - Tap karke Approve karo →
          </a>
        )}
        {myRole !== 'owner' && myRole !== 'super_admin' && (
          <div style={{ background: 'rgba(255,255,255,0.15)', padding: '8px 12px', borderRadius: 10, fontSize: 12, marginTop: 10, lineHeight: 1.55 }}>
            ℹ️ Tum {shopName} ke {myRole} ho - Delete / Bada kaam Owner Approval ke baad hoga
          </div>
        )}

        {/* ⭐ CHANGED: todayUpi added */}
        <div className="head-pills">
          <span className="head-pill" style={{ background: '#16a34a' }}>📅 Today Sales ₹{stats.todaySales}<br /><small style={{ opacity: 0.92 }}>Cash ₹{stats.todayCash} • UPI ₹{(stats as any).todayUpi || 0}</small></span>
          <span className="head-pill" style={{ background: '#dc2626' }}>🔴 Pending ₹{stats.pending}<br /><small style={{ opacity: 0.92 }}>{stats.pendingCount} Customers</small></span>
        </div>
      </div>

      {planInfo && planInfo.role === 'super_admin' && !isImp && (
        <a href="/super-admin" className="shop-btn" style={{ display: 'block', background: '#0f172a', color: '#fff', padding: '12px', borderRadius: 10, marginTop: 12, fontSize: 13, fontWeight: 'bold', textAlign: 'center', textDecoration: 'none' }}>
          👑 TU SUPER ADMIN HAI - Sab Owner ka Control - Tap karke Super Admin Panel Khol →
        </a>
      )}

      {planInfo && !isImp && !planInfo.phone && (
        <a href="/profile" className="shop-btn blink" style={{ display: 'block', background: '#dc2626', color: '#fff', padding: '13px', borderRadius: 10, marginTop: 12, fontSize: 14, fontWeight: 'bold', textAlign: 'center', textDecoration: 'none', lineHeight: 1.6 }}>
          📱 Apna Phone Number Bharo - Tap Karo →<br />
          <small style={{ fontWeight: 'normal' }}>Number ke bina Profile adhoora hai. Ek minute lagega.</small>
        </a>
      )}

      {haraDabbaDikhe && (
        <div className="plan-reminder" style={{ background: planInfo.status === 'trial' ? '#fef9c3' : planInfo.status === 'active' ? '#dcfce7' : '#fee2e2', border: '1px solid #fde68a', padding: '10px 12px', borderRadius: 10, marginTop: 12, fontSize: 13, fontWeight: 'bold', textAlign: 'center' }}>
          {planInfo.status !== 'blocked' && planInfo.plan_expiry && (
            <div style={{ textAlign: 'right', marginBottom: 2 }}>
              <button onClick={closePlanReminder} className="plan-close" style={{ background: 'transparent', border: 'none', fontSize: 16, cursor: 'pointer', color: '#64748b', padding: '2px 6px', lineHeight: 1 }}>✕</button>
            </div>
          )}
          {planInfo.status === 'trial' ? `🎉 FREE TRIAL - ${Math.max(0, planDaysLeft)} Din Bache Hai - Expiry: ${planExpiryText}` : planInfo.status === 'active' ? `✅ PAID PLAN - ${dikhneWalaPlan} - ${Math.max(0, planDaysLeft)} Din Bache Hai - Expiry: ${planExpiryText}` : `🚫 BLOCKED - Admin se Contact karo`}
          {planInfo.status !== 'blocked' && (
            <a href="/pay" className="shop-btn" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: '12px', borderRadius: 8, fontWeight: 'bold', textDecoration: 'none', marginTop: 10, fontSize: 14 }}>
              💰 Plan Renew / Pay Karo →
            </a>
          )}
          {planInfo.status === 'trial' && (
            <div style={{ fontSize: 11, fontWeight: 'normal', marginTop: 6, color: '#92400e' }}>Trial khatam hone se pehle Pay karo - Nahi toh App band ho jayegi!</div>
          )}
        </div>
      )}

      {laalDabbaDikhe && (
        <div className="plan-laal" style={{ background: '#dc2626', color: '#fff', padding: '14px', borderRadius: 12, marginTop: 12, textAlign: 'center' }}>
          <div style={{ fontWeight: 'bold', fontSize: 15 }}>⚠️ PLAN KHATAM HONE WALA HAI!</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>Tera Plan {planDaysLeft} Din me Khatam ho jayega - {planExpiryText}</div>
          <div className="blink" style={{ fontSize: 14, fontWeight: 'bold', marginTop: 6 }}>{timeLeft(planInfo.plan_expiry)}</div>
          <a href="/pay" className="shop-btn" style={{ display: 'block', background: '#fff', color: '#dc2626', padding: '12px', borderRadius: 8, fontWeight: 'bold', textDecoration: 'none', marginTop: 10, fontSize: 14 }}>💰 Abhi Renew Karo - Plan Chuno →</a>
          <div style={{ fontSize: 11, marginTop: 6, opacity: 0.9 }}>Renew nahi kiya toh App band ho jayegi!</div>
        </div>
      )}

      {notices.map((n: any) => (
        <div key={n.id} className="menu-card" style={{ background: '#dc2626', color: '#fff', padding: '12px', borderRadius: 10, marginTop: 12, textAlign: 'center' }}>
          <div style={{ fontWeight: 'bold', fontSize: 14 }}>📢 {n.title}</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>{n.message}</div>
          {n.offer && <div style={{ background: '#fff', color: '#dc2626', display: 'inline-block', padding: '4px 10px', borderRadius: 20, fontWeight: 'bold', fontSize: 12, marginTop: 6 }}>🎁 {n.offer}</div>}
          <div className="blink" style={{ fontSize: 13, fontWeight: 'bold', marginTop: 6 }}>{timeLeft(n.expires_at)}</div>
        </div>
      ))}

      <div style={{ textAlign: 'center' }}>
        <span className="dash-title">✨ DASHBOARD ✨</span>
        <span className="dash-badge">● LIVE</span>
        <div className="dash-line"></div>
        <p style={{ margin: '0 0 4px', fontSize: 12, color: '#64748b', letterSpacing: 1 }}>👆 FULL SHOP ACCOUNT - IN ONE PLACE - FIXED HISAB</p>
      </div>

      <div className="stats-grid">
        <a href="/products" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#fff', padding: 14, borderRadius: 12, animationDelay: '0.02s' }}><small>📦 Stock Items</small><h2 style={{ margin: '4px 0 0' }}>{stats.products}</h2><small style={{ color: '#0f172a', fontWeight: 'bold' }}>Tap to View →</small></div></a>
        <a href="/customers" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#fff', padding: 14, borderRadius: 12, animationDelay: '0.07s' }}><small>👥 Customers</small><h2 style={{ margin: '4px 0 0' }}>{stats.customers}</h2><small style={{ color: '#0f172a', fontWeight: 'bold' }}>Tap to View →</small></div></a>
        <a href="/ledger" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 14, borderRadius: 12, animationDelay: '0.12s' }}><small>🔴 Pending To Collect</small><h2 style={{ color: 'red', margin: '4px 0 0' }}>₹{stats.pending}</h2><small style={{ color: '#dc2626', fontWeight: 'bold' }}>{stats.pendingCount} Customers • Tap →</small></div></a>
        <a href="/ledger" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 14, borderRadius: 12, animationDelay: '0.17s' }}><small>🟢 Old Collection</small><h2 style={{ color: 'green', margin: '4px 0 0' }}>₹{stats.jama}</h2><small style={{ color: '#16a34a', fontWeight: 'bold' }}>Purana Udhaar Wasool</small></div></a>
        {features.billing && <a href="/billing" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#fff', padding: 14, borderRadius: 12, animationDelay: '0.22s' }}><small>💵 Cash Sales (All Time)</small><h2 style={{ color: '#16a34a', margin: '4px 0 0' }}>₹{stats.cashSales}</h2><small style={{ color: '#64748b' }}>Cash me Maal becha</small></div></a>}
        {/* ⭐ NAYA: UPI Sales card */}
        {features.billing && <a href="/billing" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#fff', padding: 14, borderRadius: 12, animationDelay: '0.24s' }}><small>📱 UPI Sales (All Time)</small><h2 style={{ color: '#0284c7', margin: '4px 0 0' }}>₹{(stats as any).upiSales || 0}</h2><small style={{ color: '#64748b' }}>UPI me Maal becha</small></div></a>}
        {features.billing && <a href="/billing" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#fff', padding: 14, borderRadius: 12, animationDelay: '0.27s' }}><small>🔴 Credit Sales (All Time)</small><h2 style={{ color: '#dc2626', margin: '4px 0 0' }}>₹{stats.creditSales}</h2><small style={{ color: '#64748b' }}>Udhaar me Maal becha</small></div></a>}
        {features.profit && <a href="/profit" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#fff', padding: 14, borderRadius: 12, animationDelay: '0.32s' }}><small>📈 Total Sales</small><h2 style={{ margin: '4px 0 0' }}>₹{stats.cashSales + ((stats as any).upiSales || 0) + stats.creditSales}</h2><small style={{ color: '#64748b' }}>Cash + UPI + Credit Sale</small></div></a>}
        {features.reports && <a href="/reports" style={{ textDecoration: 'none', color: 'inherit' }}><div className="card" style={{ background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, animationDelay: '0.37s' }}><small style={{ opacity: 0.8 }}>📅 Today Sales</small><h2 style={{ margin: '4px 0 0' }}>₹{stats.todaySales}</h2><small style={{ opacity: 0.8 }}>Cash ₹{stats.todayCash} • UPI ₹{(stats as any).todayUpi || 0} • Tap →</small></div></a>}
      </div>

      {lowCount > 0 ? (
        <a href="/products" style={{ textDecoration: 'none' }}>
          <div className="menu-card" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <b className="blink" style={{ color: '#dc2626' }}>🔴 LOW STOCK ALERT - {lowCount} Items Need Restocking! Tap to View →</b>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{lowNames.slice(0, 4).join(', ')}{lowNames.length > 4 ? ` +${lowNames.length - 4} more` : ''}</div>
          </div>
        </a>
      ) : (
        <div className="menu-card" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 12, borderRadius: 12, marginTop: 12 }}>
          <b style={{ color: '#16a34a' }}>✅ All Stock OK - No Low Stock</b>
        </div>
      )}

      {features.reminder && stats.pending > 0 && (
        <a href="/reminders" style={{ textDecoration: 'none' }}>
          <div className="menu-card" style={{ background: '#fffbeb', border: '2px solid #f59e0b', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <b style={{ color: '#92400e' }}><span className="wiggle">🔔</span> {stats.pendingCount} Customers se ₹{stats.pending} Pending hai - Reminder bhejo →</b>
          </div>
        </a>
      )}

      <div className="btn-grid">
        <a href="/products" className="btn" style={{ background: '#0f172a', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.02s' }}>📦<br />Add Stock</a>
        <a href="/products" className="btn" style={{ background: '#0284c7', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.05s' }}>📋<br />View Stock {lowCount > 0 ? `(${lowCount} Low)` : ''}</a>
        <a href="/customers" className="btn" style={{ background: '#0f172a', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.08s' }}>👥<br />Add Customer</a>
        {features.billing && <a href="/billing" className="btn" style={{ background: '#dc2626', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.11s' }}>🧾<br />Billing</a>}
        <a href="/ledger" className="btn" style={{ background: '#16a34a', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.14s' }}>📒<br />Credit Ledger</a>
        {features.reports && <a href="/reports" className="btn" style={{ background: '#7c3aed', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.17s' }}>📊<br />Daily Report</a>}
        {features.reports && <a href="/stock-report" className="btn" style={{ background: '#ea580c', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.2s' }}>📦<br />Stock Report</a>}
        {features.reminder && <a href="/reminders" className="btn" style={{ background: '#f59e0b', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.23s' }}>🔔<br />Reminder {stats.pendingCount > 0 ? `(${stats.pendingCount})` : ''}</a>}
        {features.download && <a href="/download-report" className="btn" style={{ background: '#0284c7', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.26s' }}>📥<br />Download Report</a>}
        {features.profit && <a href="/profit" className="btn" style={{ background: '#16a34a', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.29s' }}>💰<br />Monthly Profit</a>}
        {features.profit && <a href="/suppliers" className="btn" style={{ background: '#7c3aed', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.30s' }}>🚚<br />Supplier / Purchase</a>}
        {features.profit && <a href="/kharcha" className="btn" style={{ background: '#ea580c', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.31s' }}>💸<br />Kharcha</a>}
        {features.profit && <a href="/cash-milan" className="btn" style={{ background: '#0f172a', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.315s' }}>💵<br />Cash Milan</a>}
        {!isImp && <a href="/shop-setup" className="btn" style={{ background: '#f59e0b', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.32s' }}>🏪<br />My Shops</a>}
        {features.reports && <a href="/all-shops" className="btn" style={{ background: '#7c3aed', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.35s' }}>📊<br />All Shops Report</a>}
        {features.profit && <a href="/shop-profit-graph" className="btn" style={{ background: '#ea580c', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.38s' }}>📈<br />Shop Profit Graph</a>}
        <a href="/pay" className="btn" style={{ background: '#16a34a', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.41s' }}>💰<br />Pay / Renew</a>
        {!isImp && <a href="/profile" className="btn" style={{ background: '#0f172a', color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: '0.44s' }}>👤<br />My Profile{planInfo && !planInfo.phone ? ' ⚠️' : ''}</a>}
      </div>

      {(!features.billing || !features.reminder || !features.profit || !features.reports || !features.download) && (
        <div className="menu-card" style={{ background: '#fef9c3', border: '1px solid #f59e0b', padding: 14, borderRadius: 12, marginTop: 12, textAlign: 'center' }}>
          <b>🔒 Kuch Feature Band Hai - Paid Plan me Sab Khulega</b>
          <div style={{ fontSize: 12, color: '#92400e', marginTop: 4 }}>
            {!features.billing && '🧾 Billing '}{!features.reminder && '🔔 Reminder '}{!features.profit && '💰 Profit '}{!features.reports && '📊 Reports '}{!features.download && '📥 Download '}
          </div>
          <a href="/pay" className="shop-btn" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: 12, borderRadius: 8, fontWeight: 'bold', textDecoration: 'none', marginTop: 10 }}>💰 Paid Plan Lo - Sab Feature Khol →</a>
        </div>
      )}

      <div className="menu-card" style={{ background: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
        <h3 style={{ margin: '0 0 8px' }}>🚀 Status - Multi Shop Added</h3>
        <p style={{ margin: 0, lineHeight: 1.8 }}>✅ Dashboard - Multi Shop Filter<br />✅ Billing - Fixed<br />✅ Credit Ledger - Fixed<br />✅ Reminder - Fixed<br />✅ Daily Report - Fixed<br />✅ Download Report - Fixed<br />✅ Monthly Profit - Fixed<br />✅ Stock Report - Fixed<br />✅ Stock & Customers - Done<br />✅ Supplier / Purchase - Done<br />✅ Kharcha - Done<br />✅ Cash Milan - Done<br />✅ My Profile - Done</p>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: '#64748b' }}>Cash Sale ₹{stats.cashSales} + UPI Sale ₹{(stats as any).upiSales || 0} + Credit Sale ₹{stats.creditSales} = Total Sale ₹{stats.cashSales + ((stats as any).upiSales || 0) + stats.creditSales} • Old Collection ₹{stats.oldCollection} alag hai • Pending ₹{stats.pending}</p>
      </div>

      <div className="menu-card" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Dashboard Ka User Guide - Sab Option Samjho</b>
          <button onClick={() => setShowGuide(!showGuide)} className="shop-btn" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>

            <div className="guide-head">🏪 Upar Wala Kaala Dabba</div>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Sabse upar hare rang me <b>dukaan ka naam</b> hai jis dukaan me tum abhi ho. Bill kaatne se pehle ye zaroor dekh lena, galat dukaan me bill kat gaya toh hisaab bigad jayega.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🏪 Switch Shop →</b> dabane se dusri dukaan me ja sakte ho. Do dukaan hai toh yahi se badlo. Manager ko ye nahi dikhega, kyunki use sirf ek dukaan mili hai.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Peeli patti batati hai tum kaun ho. <b>👑 OWNER</b> matlab dukaan tumhari hai, <b>👔 MANAGER</b> ya <b>👷 STAFF</b> matlab tum kisi aur ki dukaan sambhal rahe ho. Saath me tumhara email likha hai.</div></div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Hara dabba <b>📅 Today Sales</b> hai, aaj kul kitna becha aur usme cash kitna aur UPI kitna aaya.. Laal dabba <b>🔴 Pending</b> hai, graahako se kul kitna lena hai aur kitne graahak hai. Ye do number roz dekhne ke hai.</div></div>
            <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Agar <b>🔔 Approval Pending</b> wala safed dabba dikhe, matlab Manager ne kuch karne ki request bheji hai, jaise Staff jodna ya hatana. Tap karke haan ya na karo. Bina tumhare haan ke wo kaam nahi hoga.</div></div>

            <div className="guide-head">💰 Plan Wale Dabbe</div>
            <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Hara ya peela dabba plan ka hai. <b>🎉 FREE TRIAL</b> me kitne din bache hai wo likha aayega, <b>✅ PAID PLAN</b> me kitne din bache hai aur khatam hone ki tareekh. Ye dabba <b>aakhri 30 din</b> me hi dikhta hai. Upar kone me <b>✕</b> dabaa ke band kar do toh <b>7 din baad</b> phir yaad dilayega. Usse pehle nahi aayega, taaki pareshan na ho.</div></div>
            <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Laal dabba <b>⚠️ PLAN KHATAM HONE WALA HAI</b> aaye toh samjho <b>3 din ya kam</b> bache hai. Ghadi chalti hui dikhegi ki kitna time bacha hai. Ye dabba <b>band nahi hota</b>, teeno din lagataar dikhega. <b>💰 Abhi Renew Karo</b> dabaa ke plan le lo, warna app band ho jayegi aur data nahi dikhega.</div></div>
            <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Laal dabba <b>📢</b> wala notice hai jo admin ne bheja hai, koi offer ya khabar. Usme bhi time chalta dikhega ki kab tak hai.</div></div>
            <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Laal patti <b>📱 Apna Phone Number Bharo</b> dikhe toh samjho tumhara number Profile me khaali hai. Tap karte hi Profile khul jayega. Number bharte hi patti gayab ho jayegi.</div></div>

            <div className="guide-head">📊 Beech Wale Number Ke Dabbe</div>
            <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Har dabbe par <b>tap</b> kar sakte ho, wahi page khul jayega. <b>📦 Stock Items</b> matlab kul kitne saaman hai, <b>👥 Customers</b> matlab kul kitne graahak hai.</div></div>
            <div className="guide-step"><div className="guide-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🔴 Pending To Collect</b> sabse kaam ka number hai, graahako se kul kitna lena hai. <b>🟢 Old Collection</b> matlab purana udhaar jo ab tak vasool ho chuka hai.</div></div>
            <div className="guide-step"><div className="guide-num">12</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💵 Cash Sales</b>, <b>📱 UPI Sales</b> aur <b>🔴 Credit Sales</b> shuru se ab tak ka hai. Teeno jod ke <b>📈 Total Sales</b> banta hai. <b>📅 Today Sales</b> sirf aaj ka hai. Manager ya Staff bill kaate toh wo bhi inhi number me gina jayega, kyunki hisaab dukaan ka hai, aadmi ka nahi.</div></div>
            <div className="guide-step"><div className="guide-num">13</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Ek baat samajh lo: <b>purana udhaar vasool hona bikri nahi hai.</b> Wo paisa pehle hi bikri me gin liya gaya tha jab udhaar diya tha. Isliye Old Collection alag dikhaya hai, Total Sales me nahi joda.</div></div>

            <div className="guide-head">⚠️ Chetaavni Wale Dabbe</div>
            <div className="guide-step"><div className="guide-num">14</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Laal dabba <b>🔴 LOW STOCK ALERT</b> aaye toh samjho kuch saaman 5 ya usse kam bacha hai. Naam bhi likhe aayenge. Tap karke stock kholo aur maal mangao. Hara dabba <b>✅ All Stock OK</b> matlab sab theek hai.</div></div>
            <div className="guide-step"><div className="guide-num">15</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Peela dabba <b>🔔 Reminder</b> batata hai kitne graahak se kitna lena hai. Tap karke WhatsApp par yaad dila sakte ho. Paise maangne me sharam aati hai, ye dabba wahi kaam aasan karta hai.</div></div>

            <div className="guide-head">🔘 Neeche Wale Button</div>
            <div className="guide-step"><div className="guide-num">16</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📦 Add Stock</b> aur <b>📋 View Stock</b> se saaman jodo aur dekho. View Stock par laal me likha aayega kitna saaman kam hai. <b>👥 Add Customer</b> se graahak jodo.</div></div>
            <div className="guide-step"><div className="guide-num">17</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🧾 Billing</b> roz ka sabse zyada use hone wala hai. Cash, UPI QR aur udhaar, teeno ka bill yahi katega. Maal wapas aaye toh bhi yahi se hoga.</div></div>
            <div className="guide-step"><div className="guide-num">18</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📒 Credit Ledger</b> me har graahak ka udhaar aur jama dikhega. Kisi ne paise diye toh yahi jama karo, baki ghat jayega.</div></div>
            <div className="guide-step"><div className="guide-num">19</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🚚 Supplier / Purchase</b> me likho maal kaha se aaya aur kis ko kitna dena hai. <b>💸 Kharcha</b> me kiraya, bijli, tankhwah likho. Ye dono likhoge tabhi <b>💰 Monthly Profit</b> sach dikhayega.</div></div>
            {/* ⭐ NAYA - Pada maal auto save */}
            <div className="guide-step"><div className="guide-num">19A</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Pada maal apne aap save hota hai.</b> Dashboard khulte hi app stock aur kharid daam se keemat nikaal ke save kar deta hai. Isliye mahina badalne par purane mahine ka munafa sahi rehta hai. Tumhe kuch bharna nahi hai, bas har saaman ka kharid daam Stock page par bhara hona chahiye.</div></div>
            <div className="guide-step"><div className="guide-num">20</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💵 Cash Milan</b> raat ko dukaan band karte time kholo. App batayega galle me kitna hona chahiye, tum gin ke likho kitna nikla. Fark aaya toh wahi pakda jayega.</div></div>
            <div className="guide-step"><div className="guide-num">21</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📊 Daily Report</b> din ka hisaab, <b>📦 Stock Report</b> saaman ka hisaab, <b>📥 Download Report</b> file me utaarne ke liye, <b>📊 All Shops Report</b> saari dukaan ek saath, <b>📈 Shop Profit Graph</b> munafa tasveer me.</div></div>
            <div className="guide-step"><div className="guide-num">22</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🏪 My Shops</b> me dukaan banao, badlo, UPI ID daalo aur Manager Staff jodo. <b>💰 Pay / Renew</b> se plan lo.</div></div>
            <div className="guide-step"><div className="guide-num">23</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>👤 My Profile</b> me apna naam, phone number aur address bharo, aur password badlo. Number khaali hai toh Dashboard par laal patti dikhegi aur button par ⚠️ lagega. Owner ko apne Manager aur Staff ka number, email aur address dikhega, isliye sahi bharna.</div></div>
            <div className="guide-step"><div className="guide-num">24</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Koi button <b>dikh hi nahi raha</b> toh wo tumhare plan me band hai. Neeche peela dabba bata dega kaun kaun se band hai. Paid plan lene par sab khul jayega.</div></div>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Chhe baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Kaam shuru karne se pehle upar <b>dukaan ka naam</b> dekh lo, sahi dukaan me ho ya nahi.<br />
                2. Roz subah do number dekho: <b>Today Sales</b> aur <b>Pending</b>. Bas itne se pata chal jayega dukaan kaisi chal rahi hai.<br />
                3. <b>LOW STOCK</b> wala laal dabba dikhe toh usi din maal mangao, khatam hone ka intezaar mat karo.<br />
                4. Raat ko <b>💵 Cash Milan</b> zaroor karo. Ek din chhoda toh fark kaha se aaya pata nahi chalega.<br />
                5. Plan khatam hone wala laal dabba aaye toh usi din renew karo, app band hone par data nahi dikhega.<br />
                6. <b>👤 My Profile</b> me number aur address bhar do, taaki Owner ko tumse sampark karne me dikkat na ho.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
