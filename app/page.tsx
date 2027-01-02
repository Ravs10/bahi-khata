'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getCurrentShopId, getCurrentShopName, fixShopForCurrentUser, getMyRole, checkPlan, stopImpersonate } from '../lib/shop'
import { istDate, istMonth, aajIST, mahinaIST, prevMonthOf, dikhaoTime } from '../lib/ist'

export default function Home() {
  const [stats, setStats] = useState<any>({ products: 0, customers: 0, udhaar: 0, jama: 0, cashSales: 0, upiSales: 0, creditSales: 0, oldCollection: 0, pending: 0, pendingCount: 0, todaySales: 0, todayCash: 0, todayUpi: 0, monthProfit: 0, monthSales: 0, monthMargin: 0, stockSellValue: 0, stockBuyValue: 0, stockMunafa: 0, binaBuyPrice: 0, outCount: 0 })
  const [lowCount, setLowCount] = useState(0)
  const [lowNames, setLowNames] = useState<string[]>([])
  const [shopName, setShopName] = useState('My Shop')
  const [myRole, setMyRole] = useState('owner')
  const [myEmail, setMyEmail] = useState('')
  const [pendingApprovals, setPendingApprovals] = useState(0)
  const [meriRequest, setMeriRequest] = useState<any[]>([])
  const [transferPending, setTransferPending] = useState<any[]>([])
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
  const [checking, setChecking] = useState(true)
  const [faltu, setFaltu] = useState<any>({ count: 0, paisa: 0, dead: 0 })
  const [bellOpen, setBellOpen] = useState(false)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    async function ghantiJaacho() {
      try {
        if (typeof window !== 'undefined' && localStorage.getItem('impersonate_shop_id')) return
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const shopId = getCurrentShopId()
        const { data: myShops } = await supabase.from('shops').select('id').eq('owner_id', user.id).is('deleted_at', null)
        const ownerIds = (myShops || []).map((s: any) => s.id)
        if (ownerIds.length > 0) {
          const { data: p } = await supabase.from('approval_requests').select('id').eq('status', 'pending').in('shop_id', ownerIds)
          const { data: s } = await supabase.from('staff_requests').select('id').eq('status', 'pending').in('shop_id', ownerIds)
          setPendingApprovals((p?.length || 0) + (s?.length || 0))
        }
        // ⭐ NAYA - Manager Staff ko apni request ka haal
        const [mr1, mr2] = await Promise.all([
          supabase.from('approval_requests').select('*').eq('requested_by', user.id).neq('status', 'pending').eq('requester_seen', false).order('created_at', { ascending: false }),
          supabase.from('staff_requests').select('*').eq('requested_by', user.id).neq('status', 'pending').eq('requester_seen', false).order('created_at', { ascending: false }),
        ])
        setMeriRequest([...(mr1.data || []), ...(mr2.data || [])])
        const dukaanIds: string[] = [...new Set([...ownerIds, shopId].filter(Boolean))]
        if (dukaanIds.length > 0) {
          const { data: tr } = await supabase.from('stock_transfers').select('*')
            .or(`from_shop_id.in.(${dukaanIds.join(',')}),to_shop_id.in.(${dukaanIds.join(',')})`)
            .eq('status', 'pending').order('created_at', { ascending: false })
          const saari = tr || []
          setTransferPending(ownerIds.length > 0 ? saari : saari.filter((t: any) => t.from_shop_id === shopId || t.to_shop_id === shopId))
        }
        const { data: myNotices } = await supabase.from('admin_notices').select('*').or(`owner_id.eq.${user.id},is_global.eq.true`).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })
        setNotices(myNotices || [])
      } catch (e) { }
    }
    ghantiJaacho()
    const t = setInterval(ghantiJaacho, 30000)
    // ⭐ NAYA - Khabar turant, 30 second ka intezaar nahi
    const channel = supabase.channel('ghanti-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'approval_requests' }, () => ghantiJaacho())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_requests' }, () => ghantiJaacho())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stock_transfers' }, () => ghantiJaacho())
      .subscribe()
    return () => { clearInterval(t); supabase.removeChannel(channel) }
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
        setChecking(false)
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
            setChecking(false)
            return
          }
        } catch (e) { }
        if (profile?.maintenance) {
          setMaintenance({ msg: profile.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' })
          setMyEmail(user.email || '')
          setChecking(false)
          return
        }
      }
      if (profile?.features) {
        setFeatures({ billing: true, reminder: true, profit: true, reports: true, download: true, ...profile.features })
      }

      await fixShopForCurrentUser(supabase)
      const my: any = await getMyRole(supabase)
      setMyRole(my.role); setMyEmail(my.email)
      setShopName(getCurrentShopName())

      if (!impNow && !getCurrentShopId()) {
        if (my.role === 'super_admin') { window.location.href = '/super-admin'; return }
        if (my.role === 'owner' && my.shopIds?.length > 1) { window.location.href = '/all-shops'; return }
        setNoShop({ role: my.role, email: my.email })
        setChecking(false)
        return
      }

      // ⭐ NAYA - Page pehle kholo, hisaab peeche banta rahega
      setChecking(false)

      const { data: myNotices } = await supabase.from('admin_notices').select('*').or(`owner_id.eq.${user.id},is_global.eq.true`).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })
      setNotices(myNotices || [])

      let effectiveOwnerId = user.id
      const impShopId = impNow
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

      if ((my.role === 'owner' || my.role === 'super_admin') && !impShopId) {
        const { data: meriDukaan } = await supabase.from('shops').select('id').eq('owner_id', user.id).is('deleted_at', null)
        const meriIds = (meriDukaan || []).map((s: any) => s.id)
        if (meriIds.length > 0) {
          const { data: p } = await supabase.from('approval_requests').select('*').eq('status', 'pending').in('shop_id', meriIds)
          const { data: s } = await supabase.from('staff_requests').select('*').eq('status', 'pending').in('shop_id', meriIds)
          setPendingApprovals((p?.length || 0) + (s?.length || 0))
        }
      }

      // ⭐ NAYA - Page khulte hi apni request ka haal, 30 second ka intezaar nahi
      if ((my.role === 'manager' || my.role === 'staff') && !impShopId) {
        const [mr1, mr2] = await Promise.all([
          supabase.from('approval_requests').select('*').eq('requested_by', user.id).neq('status', 'pending').eq('requester_seen', false).order('created_at', { ascending: false }),
          supabase.from('staff_requests').select('*').eq('requested_by', user.id).neq('status', 'pending').eq('requester_seen', false).order('created_at', { ascending: false }),
        ])
        setMeriRequest([...(mr1.data || []), ...(mr2.data || [])])
      }

      const shopId = getCurrentShopId()
            try {
        const dukaanIds: string[] = [...new Set([...(my.shopIds || []), shopId].filter(Boolean))]
        if (dukaanIds.length > 0) {
          const { data: tr } = await supabase.from('stock_transfers').select('*')
            .or(`from_shop_id.in.(${dukaanIds.join(',')}),to_shop_id.in.(${dukaanIds.join(',')})`)
            .eq('status', 'pending').order('created_at', { ascending: false })
          const saari = tr || []
          const meri = (my.role === 'owner' || my.role === 'super_admin')
            ? saari
            : saari.filter((t: any) => t.from_shop_id === shopId || t.to_shop_id === shopId)
          setTransferPending(meri)
        }
      } catch (e) { }

      const { data: pro } = await supabase.from('products').select('*').eq('shop_id', shopId)
      const { data: cus } = await supabase.from('customers').select('*').eq('shop_id', shopId)
      const { data: led } = await supabase.from('ledger').select('*').eq('shop_id', shopId)
      const ledger = led || []
      const note = (x: any) => (x.note || '').toLowerCase()
      const isUpiBill = (x: any) => x.type === 'jama' && note(x).startsWith('upi bill')
      const isCashBill = (x: any) => x.type === 'jama' && note(x).includes('cash bill')
      const isCreditBill = (x: any) => x.type === 'udhaar' && note(x).includes('bill')
      const isUpiJama = (x: any) => note(x).startsWith('upi jama')
      const isCancelReturn = (x: any) => note(x).startsWith('cancel') || note(x).startsWith('return')
      const total = (rows: any[]) => rows.reduce((a: number, b: any) => a + Number(b.amount), 0)
      const ultaUdhaar = (rows: any[]) => total(rows.filter((x: any) => note(x).startsWith('cancel jama') || note(x).startsWith('return jama')))
      const ultaCash = (rows: any[]) => rows.filter((x: any) => isCancelReturn(x) && Number(x.amount) < 0).reduce((a: number, b: any) => a + Math.abs(Number(b.amount)), 0)

      const cashSales = total(ledger.filter(isCashBill))
      const upiSales = total(ledger.filter(isUpiBill))
      const creditSales = total(ledger.filter(isCreditBill))
      const oldCollection = total(ledger.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x) && !isCancelReturn(x)))
      const udhaar = total(ledger.filter((x: any) => x.type === 'udhaar'))

      let pending = 0, pendingCount = 0
      ;(cus || []).forEach((c: any) => {
        const rows = ledger.filter((x: any) => x.customer_id === c.id)
        const baki = total(rows.filter((x: any) => x.type === 'udhaar')) - total(rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)))
        if (baki > 0) { pending += baki; pendingCount++ }
      })

      const today = istDate(new Date())
      const todayRows = ledger.filter((x: any) => x.created_at && istDate(x.created_at) === today)
      const todayUpi = total(todayRows.filter((x: any) => isUpiBill(x) || isUpiJama(x)))
        - total(todayRows.filter((x: any) => note(x).startsWith('cancel upi')))

      let monthProfit = 0, monthSales = 0, monthMargin = 0
      try {
        const mahina = mahinaIST()
        const monthRows = ledger.filter((x: any) => x.created_at && istMonth(x.created_at) === mahina)
        monthSales = total(monthRows.filter((x: any) => isCashBill(x) || isUpiBill(x) || isCreditBill(x))) - ultaUdhaar(monthRows)
        const { data: exp } = await supabase.from('expenses').select('*').eq('shop_id', shopId)
        const monthExp = (exp || []).filter((x: any) => x.created_at && istMonth(x.created_at) === mahina)
        const isPurchase = (c: string) => (c || '').toLowerCase().includes('purchase')
        const isDrawing = (c: string) => (c || '').toLowerCase().includes('drawing')
        const purchase = monthExp.filter((e: any) => isPurchase(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
        const operatingExp = monthExp.filter((e: any) => !isPurchase(e.category) && !isDrawing(e.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
        const closing = Math.round((pro || []).reduce((sum: number, x: any) => sum + Number(x.stock || 0) * Number(x.buy_price || 0), 0))
        const { data: vals } = await supabase.from('stock_valuations').select('*').eq('shop_id', shopId)
        const prevRow = (vals || []).find((x: any) => x.month === prevMonthOf(mahina))
        const thisRow = (vals || []).find((x: any) => x.month === mahina)
        const opening = prevRow ? Number(prevRow.closing_stock) || 0 : (Number(thisRow?.opening_stock) || 0)
        let cogs = 0
        if (!prevRow && opening === 0) {
          const buyMap: any = {}
          ;(pro || []).forEach((x: any) => { buyMap[x.id] = Number(x.buy_price || 0) })
          const { data: sal } = await supabase.from('sales').select('id, created_at').eq('shop_id', shopId)
          const mahineWali = (sal || []).filter((s: any) => istMonth(s.created_at) === mahina)
          if (mahineWali.length) {
            const { data: items } = await supabase.from('sale_items').select('*').in('sale_id', mahineWali.map((s: any) => s.id))
            cogs = Math.round((items || []).reduce((a: number, it: any) => a + Number(it.qty || 0) * (Number(it.cost_price) || buyMap[it.product_id] || 0), 0))
          }
        } else {
          cogs = opening + purchase - closing
        }
        monthProfit = monthSales - cogs - operatingExp
        monthMargin = monthSales > 0 ? Math.round((monthProfit / monthSales) * 100) : 0
      } catch (e) { }

      const zindaSaaman = (pro || []).filter((p: any) => !p.deleted_at)
      const stockSellValue = Math.round(zindaSaaman.reduce((a: number, p: any) => a + Number(p.price || 0) * Number(p.stock || 0), 0))
      const stockBuyValue = Math.round(zindaSaaman.reduce((a: number, p: any) => a + Number(p.buy_price || 0) * Number(p.stock || 0), 0))
      const stockMunafa = Math.round(zindaSaaman.reduce((a: number, p: any) => a + (Number(p.buy_price) ? (Number(p.price || 0) - Number(p.buy_price)) * Number(p.stock || 0) : 0), 0))
      const binaBuyPrice = zindaSaaman.filter((p: any) => Number(p.stock) > 0 && !Number(p.buy_price)).length
      const outCount = zindaSaaman.filter((p: any) => Number(p.stock) <= 0).length

      setStats({
        products: zindaSaaman.length, customers: cus?.length || 0, udhaar, jama: oldCollection,
        cashSales, upiSales, creditSales, oldCollection, pending, pendingCount,
        todaySales: total(todayRows.filter((x: any) => isCashBill(x) || isUpiBill(x) || isCreditBill(x))) - ultaUdhaar(todayRows),
        todayCash: total(todayRows.filter(isCashBill)) - ultaCash(todayRows),
        todayUpi,
        monthProfit, monthSales, monthMargin,
        totalSales: cashSales + upiSales + creditSales - ultaUdhaar(ledger),
        stockSellValue, stockBuyValue, stockMunafa, binaBuyPrice, outCount,
      })
      const lows = zindaSaaman.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
      setLowCount(lows.length)
            setLowNames(lows.map((p: any) => `${p.name}${p.serial_no ? ` #${p.serial_no}` : ''} (${p.stock})`))
                        try {
        const d30 = new Date(aajIST() + 'T12:00:00+05:30')
        d30.setDate(d30.getDate() - 29)
        const pichle30 = istDate(d30)
        const rows30 = ledger.filter((x: any) => x.created_at && istDate(x.created_at) >= pichle30)
        const pehlaBill = ledger.filter((x: any) => note(x).includes('bill')).map((x: any) => istDate(x.created_at)).sort()[0]
        const dataDin = pehlaBill
          ? Math.min(30, Math.max(1, Math.round((new Date(aajIST()).getTime() - new Date(pehlaBill).getTime()) / 86400000) + 1))
          : 30

        const sold30: any = {}
        const prodNames = (pro || []).map((p: any) => p.name).filter(Boolean).sort((a: string, b: string) => b.length - a.length)
        rows30.forEach((row: any) => {
          const n = note(row).trim()
          const ulta = n.startsWith('cancel') || n.startsWith('return')
          if (!n.includes('bill') && !ulta) return
          if (isCashBill(row) && n.includes('(partial)')) return
          const sign = ulta ? -1 : 1
          let rest = String(row.note || '')
            .replace(/^.*?bill(?:\s*\([^)]*\))?\s*-\s*/i, '')
            .replace(/^(cancel|return)[^-]*-\s*/i, '')
            .split('(Total')[0].split('(Discount')[0].trim()
          let guard = 0
          while (rest.trim() && guard < 50) {
            guard++
            let found: any = null
            for (const pname of prodNames) {
              const esc = pname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
              const m = rest.match(new RegExp(`(^|,\\s*)${esc}\\s+x([\\d.]+)`, 'i'))
              if (m) { found = { pname, qty: Number(m[2]), match: m[0] }; break }
            }
            if (!found) break
            sold30[found.pname] = (sold30[found.pname] || 0) + found.qty * sign
            rest = rest.replace(found.match, ',')
          }
        })

        let fCount = 0, fPaisa = 0, fDead = 0
        ;(pro || []).filter((p: any) => Number(p.stock) > 0).forEach((p: any) => {
          const stock = Number(p.stock)
          const bika = Math.max(0, sold30[p.name] || 0)
          const umar = p.created_at
            ? Math.max(1, Math.round((new Date(aajIST()).getTime() - new Date(istDate(p.created_at)).getTime()) / 86400000) + 1)
            : dataDin
          if (umar < 15) return
          const roz = bika / Math.min(dataDin, umar)
          const dinKa = roz > 0 ? stock / roz : 9999
          if (bika === 0 || dinKa > 30) {
            fCount++
            if (bika === 0) fDead++
            const faltuQty = roz > 0 ? Math.max(0, stock - roz * 30) : stock
            fPaisa += faltuQty * Number(p.buy_price || 0)
          }
        })
        setFaltu({ count: fCount, paisa: Math.round(fPaisa), dead: fDead })
      } catch (e) { }

      setChecking(false)

      if (!impShopId) {
        try {
          const stockKeemat = Math.round((pro || []).reduce((sum: number, x: any) => sum + Number(x.stock || 0) * Number(x.buy_price || 0), 0))
          const curMonth = mahinaIST()
          const prevMonth = prevMonthOf(curMonth)
          const { data: vals } = await supabase.from('stock_valuations').select('*').eq('shop_id', shopId)
          const prevRow = (vals || []).find((x: any) => x.month === prevMonth)
          const openingNow = prevRow ? Number(prevRow.closing_stock) || 0 : 0
          const existing = (vals || []).find((x: any) => x.month === curMonth)
          if (!existing || Number(existing.closing_stock) !== stockKeemat || Number(existing.opening_stock) !== openingNow) {
            await supabase.from('stock_valuations').upsert({
              shop_id: shopId, owner_id: effectiveOwnerId, month: curMonth,
              opening_stock: openingNow, closing_stock: stockKeemat,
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
  const planExpiryText = planInfo?.plan_expiry ? dikhaoTime(planInfo.plan_expiry) : ''
  const dikhneWalaPlan = planInfo?.plan === 'grace' ? 'trial' : planInfo?.plan
  const expiryBadalGayi = !!planInfo?.plan_expiry && !!closedExpiry && closedExpiry !== String(planInfo.plan_expiry)
  const haraDabbaDikhe = !!planInfo && planInfo.role !== 'super_admin' && (
    planInfo.status === 'blocked' || !planInfo.plan_expiry ||
    (planDiff > 3 * 24 * 60 * 60 * 1000 && planDiff <= 30 * 24 * 60 * 60 * 1000 && (showPlanReminder || expiryBadalGayi))
  )
  const laalDabbaDikhe = !!planInfo && planInfo.role !== 'super_admin' && !!planInfo.plan_expiry && planDiff > 0 && planDaysLeft <= 3
  const keematDikhe = myRole === 'owner' || myRole === 'manager' || myRole === 'super_admin'

  const ghantiya: any[] = []
  if ((myRole === 'owner' || myRole === 'super_admin') && !isImp && pendingApprovals > 0) ghantiya.push({ icon: '✅', rang: '#dc2626', text: `${pendingApprovals} Approval Pending hai`, sub: 'Manager ne request bheji hai, haan ya na karo', href: '/approvals' })
  // ⭐ NAYA - Manager Staff ko apni request ka faisla
  meriRequest.forEach((r: any) => ghantiya.push({
    icon: r.status === 'approved' ? '✅' : '❌',
    rang: r.status === 'approved' ? '#16a34a' : '#dc2626',
    text: r.status === 'approved' ? 'Tumhari request manzoor ho gayi' : 'Tumhari request mana kar di gayi',
    sub: r.action_type ? `Kaam: ${r.action_type} • Tap karke haal dekho` : `Naya ${r.requested_role || 'Staff'}: ${r.requested_email || ''} • Tap karke haal dekho`,
    href: '/approvals',
  }))
  if (transferPending.length > 0) ghantiya.push({ icon: '🚚', rang: '#7c3aed', text: `${transferPending.length} Stock Transfer Request`, sub: transferPending.slice(0, 2).map((t: any) => `${t.from_shop_name} ➡️ ${t.to_shop_name}`).join(' • '), href: '/products?transfer=pending' })
  notices.forEach((n: any) => ghantiya.push({ icon: '📢', rang: '#dc2626', text: n.title, sub: n.message, href: '/' }))
  if (lowCount > 0) ghantiya.push({ icon: '🔴', rang: '#dc2626', text: `${lowCount} Saaman Low Stock me hai`, sub: lowNames.slice(0, 3).join(', '), href: '/products' })
  if (stats.outCount > 0) ghantiya.push({ icon: '❌', rang: '#0f172a', text: `${stats.outCount} Saaman Khatam ho gaya`, sub: 'Stock 0 hai, maal mangao', href: '/products' })
  if (features.reminder && stats.pendingCount > 0) ghantiya.push({ icon: '🔔', rang: '#f59e0b', text: `${stats.pendingCount} Graahak se ₹${stats.pending} lena hai`, sub: 'WhatsApp par yaad dilao', href: '/reminders' })
  if (faltu.count > 0) ghantiya.push({ icon: '🟠', rang: '#ea580c', text: `Faltu stock me ₹${faltu.paisa.toLocaleString('en-IN')} fasa hai`, sub: `${faltu.count} saaman 30 din se zyada ka pada hai`, href: '/stock-report' })
  if (planInfo && !planInfo.phone) ghantiya.push({ icon: '📱', rang: '#dc2626', text: 'Apna phone number bharo', sub: 'Profile adhoora hai', href: '/profile' })
  if (laalDabbaDikhe) ghantiya.push({ icon: '⚠️', rang: '#dc2626', text: `Plan ${planDaysLeft} din me khatam`, sub: planExpiryText, href: '/pay' })
  if (stats.binaBuyPrice > 0 && keematDikhe) ghantiya.push({ icon: '💰', rang: '#92400e', text: `${stats.binaBuyPrice} saaman ka kharid daam nahi bhara`, sub: 'Isse munafa aur stock value kam dikh raha hai', href: '/products' })
  const kulGhanti = ghantiya.length
    const guide: [string, string[]][] = [
    ['🏪 Upar Wala Kaala Dabba', [
      'Sabse upar hare rang me dukaan ka naam hai jis dukaan me tum abhi ho. Neeche 📒 Bahi-Khata ERP aur A Complete Multi Shop ERP likha hai, matlab ek se zyada dukaan ek hi app me chal sakti hai. Bill kaatne se pehle dukaan ka naam zaroor dekh lena, galat dukaan me bill kat gaya toh hisaab bigad jayega.',
      '🏪 Switch Shop → dabane se dusri dukaan me ja sakte ho. Manager ko ye nahi dikhega, kyunki use sirf ek dukaan mili hai.',
      'Peeli patti batati hai tum kaun ho. 👑 OWNER matlab dukaan tumhari hai, 👔 MANAGER ya 👷 STAFF matlab tum kisi aur ki dukaan sambhal rahe ho.',
      'Hara dabba 📅 Today Sales hai, aaj kul kitna becha aur usme cash kitna aur UPI kitna aaya. Return ya Cancel me cash wapas gaya hai toh Cash utna kam dikhega. Laal dabba 🔴 Pending hai, graahako se kul kitna lena hai. Din India ke time se gina jata hai.',
    ]],
    ['🔔 Dabbe Wali Ghanti - Dukaan Ki Notification', [
      'Dukaan ke naam ke bagal me 🔔 ghanti hai. Ye dukaan wali ghanti hai, Owner Manager Staff teeno ke liye. Uspar laal ginti dikhe toh utni notification ruki hai. Ghanti hilti bhi rahegi taaki nazar pad jaye.',
      'Ghanti dabane par saari notification ek list me khul jayegi. Har line par tap karte hi wahi page khulega jaha uska kaam hoga. ✕ dabaa ke band kar do.',
      'Owner ko ghanti me ✅ Approval Pending dikhega, Manager ne jo request bheji hai. Super Admin jab apni dukaan me Owner ke roop me hoga toh use bhi dikhega.',
      'Manager aur Staff ko ghanti me apni request ka faisla dikhega. ✅ Manzoor ho gayi ya ❌ Mana kar di gayi. Tap karte hi Meri Request page khulega, waha poora haal dikhega. Faisla dekh lene ke baad wo line ghanti se hat jayegi.',
      'Baaki sab teeno ko dikhega: 🚚 Stock Transfer Request, 📢 Admin ka Notice, 🔴 Low Stock, ❌ Khatam Saaman, 🔔 Udhaar Reminder, 🟠 Faltu Stock, 📱 Phone Number, ⚠️ Plan Khatam aur 💰 Kharid Daam Nahi Bhara.',
      'Ghanti har 30 second me apne aap jaanchti hai. Dashboard khula rakha hai aur Manager ne request bheji, toh aadhe minute ke andar Owner ki ginti badh jayegi. Owner ne faisla kiya toh Manager ki ghanti me bhi aadhe minute me aa jayega. Page refresh karne ki zaroorat nahi. Haan, Low Stock aur Udhaar wali ginti page khulne par banti hai, wo refresh par badlegi.',
      'Upar Header wali ghanti alag hai. Wo control wali hai, sirf Owner aur Super Admin ke liye. Dukaan ki roz ki baat dabbe wali ghanti me aayegi, control ki baat upar wali me.',
      'Ghanti par koi ginti nahi hai toh sab theek hai. Dabane par likha aayega koi notification nahi hai.',
    ]],
    ['✅ Approval Aur 🚚 Transfer', [
      '🔔 Approval Pending wala safed dabba dikhe toh Manager ne kuch karne ki request bheji hai. Tap karte hi Approval page khulega, waha haan ya na karo. Bina tumhare haan ke wo kaam nahi hoga. Saaman delete, kharid daam badalna, ghate me bechna, Staff hatana, naya Manager jodna, sab yahi aayega.',
      'Manager aur Staff ko neeche ✅ Meri Request wala button dikhega. Waha unki bheji har request ka haal dikhega, pending hai, manzoor hui ya mana hui.',
      'Uske neeche baingani dabba 🔔 Stock Transfer wala hai. Manager ne maal dusri dukaan bhejne ki request bheji hai toh yahi Dashboard par ghanti bajegi, Products page kholne ki zaroorat nahi. Kis dukaan se kis dukaan jaana hai wo bhi likha aayega. Tap karte hi Stock page khulega aur 🔄 Stock Transfer dabba khula milega, waha Approve ya Reject karo. Maal tab tak nahi hilega jab tak Owner haan na kare. Manager ko bhi ye dabba dikhega taaki use pata rahe request abhi pending hai.',
    ]],
    ['💰 Plan Wale Dabbe', [
      'Hara ya peela dabba plan ka hai, kitne din bache hai aur khatam hone ki tareekh. Ye aakhri 30 din me hi dikhta hai. ✕ dabaa ke band kar do toh 7 din baad phir yaad dilayega.',
      'Laal dabba ⚠️ PLAN KHATAM HONE WALA HAI aaye toh 3 din ya kam bache hai. Ye band nahi hota. 💰 Abhi Renew Karo dabaa ke plan le lo, warna app band ho jayegi.',
      'Laal dabba 📢 wala notice hai jo admin ne bheja hai, koi offer ya khabar.',
      'Laal patti 📱 Apna Phone Number Bharo dikhe toh tumhara number Profile me khaali hai. Tap karte hi Profile khul jayega.',
    ]],
    ['📊 Beech Wale Number Ke Dabbe', [
      'Har dabbe par tap kar sakte ho, wahi page khul jayega. 📦 Stock Items matlab kul kitne saaman hai, 👥 Customers matlab kul kitne graahak hai.',
      '🔴 Pending To Collect sabse kaam ka number hai, graahako se kul kitna lena hai. 🟢 Old Collection matlab purana udhaar jo ab tak vasool ho chuka hai.',
      '💵 Cash Sales, 📱 UPI Sales aur 🔴 Credit Sales shuru se ab tak ka hai. Cash+UPI wale bill ka cash hissa Cash me gina jayega. Teeno jod ke, cancel aur return ghata ke, 📈 Total Sales banta hai. 📅 Today Sales sirf aaj ka hai, usme UPI wala paisa UPI Jama se gina jata hai.',
      '💰 Is Mahine Ka Profit wala dabba is mahine ka munafa batata hai, Profit page jaisa hi hisaab. Neeche margin aur is mahine ki bikri likhi aayegi. Munafa ghate me hoga toh dabba laal ho jayega. Tap karte hi Profit page khul jayega.',
      'Purana udhaar vasool hona bikri nahi hai. Wo paisa pehle hi bikri me gin liya gaya tha jab udhaar diya tha. Isliye Old Collection alag dikhaya hai.',
    ]],
    ['📦 Current Stock Value Wala Dabba', [
      'Number wale dabbo ke neeche bada dabba hai 📦 Current Stock Value. Ye batata hai abhi is dukaan me kitne ka maal pada hai. Stock page kholne ki zaroorat nahi, Dashboard khulte hi dikh jata hai.',
      'Bechne Par wali keemat hai bacha stock × bechne ka daam. Kharid Par wali hai bacha stock × kharid daam. Neeche poora stock bikne par kitna munafa hoga wo bhi likha hai. Saath me kul saaman, kitna Low hai aur kitna Khatam hai.',
      'Ye keemat apne aap badalti hai. Bill kata toh kam, naya maal aaya toh zyada, dusri dukaan transfer kiya toh bhejne wali dukaan ki utni kam aur paane wali ki utni zyada. Kuch bharna nahi hai.',
      'Owner aur Manager ko teeno keemat dikhegi, taaki discount dete time pata rahe kharid kitne ki hai. Staff ko keemat nahi dikhegi, use sirf ginti aur Low Khatam dikhega.',
      '⚠️ wali line aaye toh kuch saaman ka kharid daam bhara hi nahi hai. Unki kharid keemat 0 gini jayegi, isliye Kharid Par wali keemat kam dikhegi aur munafa bhi kam. Tap karke Stock page par jaao aur ✏️ Edit se kharid daam bhar do.',
      'Ye keemat sirf is dukaan ki hai jis me tum abhi ho. Saari dukaan ki ek saath dekhni hai toh 📊 All Shops Report kholo.',
    ]],
    ['⚠️ Chetaavni Wale Dabbe', [
      'Laal dabba 🔴 LOW STOCK ALERT aaye toh kuch saaman 5 ya usse kam bacha hai. Naam ke saath serial number bhi likha aayega. Hara dabba ✅ All Stock OK matlab sab theek hai.',
      'Peela dabba 🔔 Reminder batata hai kitne graahak se kitna lena hai. Tap karke WhatsApp par yaad dila sakte ho.',
      'Narangi dabba 🟠 FALTU STOCK aaye toh kuch saaman 30 din se zyada ka pada hai aur usme paisa fasa hai. Tap karke Stock Report me dekho kaunsa hai, use aur mat mangao.',
    ]],
    ['🔘 Neeche Wale Button', [
      '📦 Add Stock aur 📋 View Stock se saaman jodo aur dekho. 👥 Add Customer se graahak jodo.',
      '🧾 Billing roz ka sabse zyada use hone wala hai. Cash, UPI QR aur udhaar, teeno ka bill yahi katega.',
      '📒 Credit Ledger me har graahak ka udhaar aur jama dikhega. Kisi ne paise diye toh yahi jama karo.',
      '🚚 Supplier / Purchase me likho maal kaha se aaya aur kis ko kitna dena hai. 💸 Kharcha me kiraya, bijli, tankhwah likho. Dono me Cash ya UPI chunna hota hai. Ye likhoge tabhi 💰 Monthly Profit sach dikhayega.',
      'Pada maal apne aap save hota hai. Dashboard khulte hi app stock aur kharid daam se keemat nikaal ke save kar deta hai. Tumhe kuch bharna nahi hai, bas har saaman ka kharid daam Stock page par bhara hona chahiye.',
      '💵 Cash Milan raat ko dukaan band karte time kholo. App batayega galle me kitna hona chahiye, tum gin ke likho kitna nikla. UPI se diya kharcha aur Supplier ka paisa app apne aap gin lega.',
      '📊 Daily Report din ka hisaab, 📦 Stock Report saaman ka hisaab, 📥 Download Report file me utaarne ke liye, 📊 All Shops Report saari dukaan ek saath, 📈 Shop Profit Graph munafa tasveer me.',
      '✅ Approval button Owner ke liye hai, waha request par haan na hota hai. Manager aur Staff ko wahi button ✅ Meri Request naam se dikhega, waha unki request ka haal dikhega.',
      '🏪 My Shops me dukaan banao, badlo, UPI ID daalo aur Manager Staff jodo. 💰 Pay / Renew se plan lo.',
      '👤 My Profile me apna naam, phone number aur address bharo, aur password badlo.',
      'Koi button dikh hi nahi raha toh wo tumhare plan me band hai. Neeche peela dabba bata dega kaun kaun se band hai.',
    ]],
  ]
  let guideNo = 0

  const bandScreen = (icon: string, title: string, msg: string, extra: any) => (
    <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'system-ui', boxSizing: 'border-box' }}>
      <div style={{ textAlign: 'center', maxWidth: 420, width: '100%', background: 'rgba(255,255,255,0.08)', padding: 28, borderRadius: 16 }}>
        <div style={{ fontSize: 56 }}>{icon}</div>
        <h1 style={{ margin: '10px 0 8px', fontSize: 24 }}>{title}</h1>
        <p style={{ fontSize: 15, lineHeight: 1.65, margin: '0 0 8px', opacity: 0.92 }}>{msg}</p>
        {extra}
      </div>
    </div>
  )

  if (checking) return bandScreen('⏳', 'Check kar raha hu...', 'Tumhari dukaan dhoondh raha hu, ek pal ruko.', null)

  if (maintenance) return bandScreen('🛠️', 'Maintenance Mode', maintenance.msg, (
    <>
      <p style={{ fontSize: 13, opacity: 0.7, margin: '0 0 18px' }}>{myEmail}</p>
      <button onClick={() => window.location.reload()} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%', marginBottom: 8 }}>🔄 Dobara Check Karo</button>
      <button onClick={handleLogout} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%' }}>🚪 Logout</button>
    </>
  ))

  if (noShop) {
    const isManager = noShop.role === 'manager' || noShop.role === 'staff'
    return bandScreen(
      isManager ? '🚫' : '🏪',
      isManager ? 'Tumhe Dukaan Se Hata Diya Gaya Hai' : 'Tumhari Koi Dukaan Nahi Hai',
      isManager
        ? 'Ab tum kisi dukaan ke Manager ya Staff nahi ho, isliye data nahi dikhega. Owner se baat karo, wo dobara jod dega toh sab wapas dikhne lagega.'
        : 'Pehle apni dukaan banao, uske baad billing, udhaar aur stock sab shuru ho jayega. Ek minute lagega.',
      <>
        <p style={{ fontSize: 13, opacity: 0.7, margin: '0 0 18px' }}>{noShop.email}</p>
        {!isManager && <a href="/shop-setup" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: '14px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', marginBottom: 8, fontSize: 15 }}>🏪 + Meri Dukaan Banao →</a>}
        <a href="/profile" style={{ display: 'block', background: '#fff', color: '#0f172a', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', marginBottom: 8 }}>👤 My Profile - Number Aur Address Bharo</a>
        <button onClick={() => window.location.reload()} style={{ background: '#fff', color: '#0f172a', border: 'none', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%', marginBottom: 8 }}>🔄 Dobara Check Karo</button>
        <button onClick={handleLogout} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', cursor: 'pointer', width: '100%' }}>🚪 Logout</button>
      </>
    )
  }

  const statCards = [
    { href: '/products', show: true, bg: '#fff', border: 'none', label: '📦 Stock Items', value: stats.products, color: '#0f172a', sub: 'Tap to View →', subColor: '#0f172a' },
    { href: '/customers', show: true, bg: '#fff', border: 'none', label: '👥 Customers', value: stats.customers, color: '#0f172a', sub: 'Tap to View →', subColor: '#0f172a' },
    { href: '/ledger', show: true, bg: '#fef2f2', border: '1px solid #fecaca', label: '🔴 Pending To Collect', value: `₹${stats.pending}`, color: 'red', sub: `${stats.pendingCount} Customers • Tap →`, subColor: '#dc2626' },
    { href: '/ledger', show: true, bg: '#f0fdf4', border: '1px solid #bbf7d0', label: '🟢 Old Collection', value: `₹${stats.jama}`, color: 'green', sub: 'Purana Udhaar Wasool', subColor: '#16a34a' },
    { href: '/billing', show: features.billing, bg: '#fff', border: 'none', label: '💵 Cash Sales (All Time)', value: `₹${stats.cashSales}`, color: '#16a34a', sub: 'Cash me Maal becha', subColor: '#64748b' },
    { href: '/billing', show: features.billing, bg: '#fff', border: 'none', label: '📱 UPI Sales (All Time)', value: `₹${stats.upiSales || 0}`, color: '#0284c7', sub: 'UPI me Maal becha', subColor: '#64748b' },
    { href: '/billing', show: features.billing, bg: '#fff', border: 'none', label: '🔴 Credit Sales (All Time)', value: `₹${stats.creditSales}`, color: '#dc2626', sub: 'Udhaar me Maal becha', subColor: '#64748b' },
    { href: '/profit', show: features.profit, bg: '#fff', border: 'none', label: '📈 Total Sales', value: `₹${stats.totalSales ?? (stats.cashSales + (stats.upiSales || 0) + stats.creditSales)}`, color: '#0f172a', sub: 'Cash + UPI + Credit Sale', subColor: '#64748b' },
    { href: '/profit', show: features.profit, bg: stats.monthProfit >= 0 ? 'linear-gradient(135deg,#16a34a,#15803d)' : 'linear-gradient(135deg,#dc2626,#b91c1c)', border: 'none', label: '💰 Is Mahine Ka Profit', value: `₹${(stats.monthProfit || 0).toLocaleString('en-IN')}`, color: '#fff', sub: `${stats.monthProfit >= 0 ? '✅ Munafa' : '⚠️ Ghata'} • Margin ${stats.monthMargin || 0}% • Bikri ₹${(stats.monthSales || 0).toLocaleString('en-IN')} • Tap →`, subColor: 'rgba(255,255,255,0.88)', dark: true },
    { href: '/reports', show: features.reports, bg: '#0f172a', border: 'none', label: '📅 Today Sales', value: `₹${stats.todaySales}`, color: '#fff', sub: `Cash ₹${stats.todayCash} • UPI ₹${stats.todayUpi || 0} • Tap →`, subColor: 'rgba(255,255,255,0.8)', dark: true },
  ].filter((c: any) => c.show)

  const buttons = [
    { href: '/products', show: true, bg: '#0f172a', icon: '📦', label: 'Add Stock' },
    { href: '/products', show: true, bg: '#0284c7', icon: '📋', label: `View Stock ${lowCount > 0 ? `(${lowCount} Low)` : ''}` },
    { href: '/customers', show: true, bg: '#0f172a', icon: '👥', label: 'Add Customer' },
    { href: '/billing', show: features.billing, bg: '#dc2626', icon: '🧾', label: 'Billing' },
    { href: '/ledger', show: true, bg: '#16a34a', icon: '📒', label: 'Credit Ledger' },
    { href: '/reports', show: features.reports, bg: '#7c3aed', icon: '📊', label: 'Daily Report' },
    { href: '/stock-report', show: features.reports, bg: '#ea580c', icon: '📦', label: 'Stock Report' },
    { href: '/reminders', show: features.reminder, bg: '#f59e0b', icon: '🔔', label: `Reminder ${stats.pendingCount > 0 ? `(${stats.pendingCount})` : ''}` },
    { href: '/download-report', show: features.download, bg: '#0284c7', icon: '📥', label: 'Download Report' },
    { href: '/profit', show: features.profit, bg: '#16a34a', icon: '💰', label: 'Monthly Profit' },
    { href: '/suppliers', show: features.profit, bg: '#7c3aed', icon: '🚚', label: 'Supplier / Purchase' },
    { href: '/kharcha', show: features.profit, bg: '#ea580c', icon: '💸', label: 'Kharcha' },
    { href: '/cash-milan', show: features.profit, bg: '#0f172a', icon: '💵', label: 'Cash Milan' },
    // ⭐ BADLAV - Button sabko, naam role ke hisaab se
    { href: '/approvals', show: !isImp, bg: '#dc2626', icon: '✅', label: (myRole === 'owner' || myRole === 'super_admin') ? `Approval ${pendingApprovals > 0 ? `(${pendingApprovals})` : ''}` : `Meri Request ${meriRequest.length > 0 ? `(${meriRequest.length})` : ''}` },
    { href: '/shop-setup', show: !isImp, bg: '#f59e0b', icon: '🏪', label: 'My Shops' },
    { href: '/all-shops', show: features.reports, bg: '#7c3aed', icon: '📊', label: 'All Shops Report' },
    { href: '/shop-profit-graph', show: features.profit, bg: '#ea580c', icon: '📈', label: 'Shop Profit Graph' },
    { href: '/pay', show: true, bg: '#16a34a', icon: '💰', label: 'Pay / Renew' },
    { href: '/profile', show: !isImp, bg: '#0f172a', icon: '👤', label: `My Profile${planInfo && !planInfo.phone ? ' ⚠️' : ''}` },
  ].filter((b: any) => b.show)
    return (
    <div className="page-wrap">
      <style>{`
        * {box-sizing:border-box} body {margin:0;background:#eef2f7;overflow-x:hidden}
        .page-wrap {min-height:100vh;width:100%;max-width:1200px;margin:0 auto;padding:16px;font-family:system-ui}
        .break-text {word-break:break-word;overflow-wrap:anywhere}
        @keyframes slideDown {from{opacity:0;transform:translateY(-20px)} to{opacity:1;transform:translateY(0)}}
        @keyframes fadeUp {from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)}}
        @keyframes pop {0%{transform:scale(0.9)} 100%{transform:scale(1)}}
        @keyframes shine {0%{background-position:-200% center} 100%{background-position:200% center}}
        @keyframes floatBadge {0%,100%{transform:translateY(0)} 50%{transform:translateY(-3px)}}
        @keyframes blink {0%,100%{opacity:1} 50%{opacity:0.5}}
        @keyframes planSlide {from{opacity:0;transform:translateY(-14px) scale(0.98)} to{opacity:1;transform:translateY(0) scale(1)}}
        @keyframes planGlow {0%,100%{box-shadow:0 0 0 0 rgba(22,163,74,0.35)} 50%{box-shadow:0 0 0 7px rgba(22,163,74,0)}}
        @keyframes laalGlow {0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,0.45)} 50%{box-shadow:0 0 0 9px rgba(220,38,38,0)}}
        @keyframes bainganiGlow {0%,100%{box-shadow:0 0 0 0 rgba(124,58,237,0.45)} 50%{box-shadow:0 0 0 9px rgba(124,58,237,0)}}
        @keyframes headerGlow {0%,100%{background-position:0% 50%} 50%{background-position:100% 50%}}
        @keyframes wiggle {0%,100%{transform:rotate(0)} 25%{transform:rotate(-6deg)} 75%{transform:rotate(6deg)}}
        @keyframes slideUp {from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:translateY(0)}}
        @keyframes bellPop {0%{transform:scale(0)} 70%{transform:scale(1.35)} 100%{transform:scale(1)}}
        .plan-reminder {animation:planSlide 0.45s ease,planGlow 2.2s ease-in-out infinite;transition:all 0.25s ease}
        .plan-reminder:hover {transform:translateY(-3px) scale(1.01);box-shadow:0 12px 28px rgba(0,0,0,0.16)}
        .plan-laal {animation:planSlide 0.45s ease,laalGlow 1.8s ease-in-out infinite;transition:all 0.25s ease}
        .plan-laal:hover {transform:translateY(-3px) scale(1.01);box-shadow:0 12px 28px rgba(220,38,38,0.35)}
        .transfer-ghanti {animation:planSlide 0.45s ease,bainganiGlow 1.8s ease-in-out infinite;transition:all 0.25s ease}
        .transfer-ghanti:hover {transform:translateY(-3px) scale(1.01);box-shadow:0 12px 28px rgba(124,58,237,0.4)}
        .stock-value {animation:fadeUp 0.55s ease both;transition:all 0.25s ease;cursor:pointer}
        .stock-value:hover {transform:translateY(-4px) scale(1.01);box-shadow:0 16px 34px rgba(2,132,199,0.35)}
        .stock-value:active {transform:scale(0.98)}
        .plan-close {transition:all 0.2s ease}
        .plan-close:hover {transform:scale(1.25) rotate(90deg);color:#dc2626 !important}
        .header {background-size:180% 180% !important;animation:slideDown 0.6s ease,headerGlow 9s ease infinite}
        .head-row1 {display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap}
        .head-shop {flex:1;min-width:0;background:#16a34a;color:#fff;padding:10px 14px;border-radius:20px;font-size:16px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:all 0.25s ease}
        .head-shop:hover {background:#15803d;transform:translateY(-2px);box-shadow:0 10px 22px rgba(22,163,74,0.45)}
        .head-switch {flex-shrink:0;background:#fff;color:#0f172a;padding:10px 14px;border-radius:20px;font-weight:bold;text-decoration:none;font-size:13px;white-space:nowrap;transition:all 0.2s ease}
        .head-switch:hover {transform:translateY(-2px) scale(1.05);box-shadow:0 10px 22px rgba(0,0,0,0.35)}
        .head-switch:active {transform:scale(0.94)}
        .bell-btn {position:relative;border:none;cursor:pointer;font-family:inherit}
        .bell-ginti {position:absolute;top:-7px;right:-7px;background:#dc2626;color:#fff;font-size:11px;font-weight:bold;min-width:21px;height:21px;border-radius:20px;display:flex;align-items:center;justify-content:center;padding:0 5px;animation:bellPop 0.4s ease both}
        .ghanti-line {display:flex;gap:11px;align-items:flex-start;background:#f8fafc;padding:11px 12px;border-radius:10px;transition:all 0.2s ease}
        .ghanti-line:hover {background:#fff;transform:translateX(4px);box-shadow:0 8px 20px rgba(15,23,42,0.12)}
        .head-strip {display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;font-size:13px;font-weight:bold;margin-top:12px;transition:all 0.25s ease}
        .head-strip:hover {transform:translateY(-2px);filter:brightness(1.05);box-shadow:0 10px 22px rgba(0,0,0,0.3)}
        .head-pills {display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
        .head-pill {padding:10px 8px;border-radius:20px;font-size:12.5px;font-weight:bold;text-align:center;line-height:1.45;transition:all 0.22s ease}
        .head-pill:hover {transform:translateY(-3px) scale(1.03);filter:brightness(1.1);box-shadow:0 12px 24px rgba(0,0,0,0.32)}
        .shop-btn {transition:all 0.18s ease}
        .shop-btn:hover {transform:translateY(-2px);filter:brightness(1.06);box-shadow:0 10px 22px rgba(0,0,0,0.25)}
        .shop-btn:active {transform:scale(0.96)}
        .card {animation:fadeUp 0.55s ease both;transition:all 0.25s ease;cursor:pointer}
        .card:hover {transform:translateY(-5px) scale(1.03);box-shadow:0 14px 30px rgba(0,0,0,0.17)}
        .card:active {transform:scale(0.97)}
        .btn {position:relative;overflow:hidden;transition:all 0.2s ease;display:block;text-align:center;text-decoration:none;animation:pop 0.4s ease both}
        .btn::after {content:'';position:absolute;top:0;left:-80%;width:55%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,0.38),transparent);transform:skewX(-20deg);transition:left 0.55s ease}
        .btn:hover {transform:translateY(-4px) scale(1.04);box-shadow:0 12px 26px rgba(15,23,42,0.38);filter:brightness(1.07)}
        .btn:hover::after {left:130%}
        .btn:active {transform:scale(0.94)}
        .menu-card {animation:pop 0.4s ease both;transition:all 0.22s ease}
        .menu-card:hover {transform:translateY(-3px) scale(1.01);box-shadow:0 12px 26px rgba(0,0,0,0.14)}
        .dash-title {font-size:22px;font-weight:900;letter-spacing:3px;margin:14px 0 2px;background:linear-gradient(90deg,#0f172a,#dc2626,#16a34a,#0f172a);background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 3s linear infinite;display:inline-block}
        .dash-badge {display:inline-block;background:#16a34a;color:#fff;font-size:11px;font-weight:bold;padding:4px 10px;border-radius:20px;margin-left:8px;vertical-align:middle;animation:floatBadge 2s ease-in-out infinite}
        .dash-line {height:3px;border-radius:10px;background:linear-gradient(90deg,#0f172a,#dc2626,#16a34a);margin:4px 0 12px}
        .blink {animation:blink 1.2s ease-in-out infinite}
        .wiggle {display:inline-block;animation:wiggle 1.6s ease-in-out infinite}
        .slide-up {animation:slideUp 0.4s ease both}
        .stats-grid {display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px}
        .btn-grid {display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
        .guide-step {display:flex;gap:12px;padding:12px 0;border-bottom:1px dashed #e2e8f0;transition:all 0.2s ease;border-radius:8px}
        .guide-step:hover {background:#f8fafc;padding-left:8px}
        .guide-num {flex-shrink:0;width:30px;height:30px;border-radius:50%;background:#0f172a;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:14px;transition:all 0.2s ease}
        .guide-step:hover .guide-num {transform:scale(1.15) rotate(-6deg);background:#16a34a}
        .guide-head {font-size:15px;font-weight:bold;margin:18px 0 2px;color:#0f172a}
        @media (max-width:380px) {.head-shop{font-size:14px;padding:9px 11px} .head-switch{font-size:12px;padding:9px 11px} .head-pill{font-size:11.5px;padding:9px 5px}}
        @media (min-width:768px) {.page-wrap{padding:24px} .header h1{font-size:34px !important} .head-shop{font-size:19px} .head-switch{font-size:14px} .head-pill{font-size:14px} .dash-title{font-size:28px !important;letter-spacing:5px} .stats-grid{grid-template-columns:repeat(4,1fr);gap:14px} .btn-grid{grid-template-columns:repeat(3,1fr);gap:14px} .card h2{font-size:28px} .btn{padding:20px 6px !important;font-size:15px !important}}
        @media (min-width:1024px) {.page-wrap{max-width:1280px;padding:32px} .header{padding:28px !important} .stats-grid{gap:16px} .btn-grid{grid-template-columns:repeat(5,1fr);gap:14px} .card{padding:20px !important} .menu-card{padding:22px !important}}
        @media (max-width:360px) {.page-wrap{padding:10px} .dash-title{font-size:18px !important;letter-spacing:1px} .stats-grid,.btn-grid{gap:8px}}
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
          <button onClick={() => setBellOpen(!bellOpen)} className="head-switch bell-btn" style={{ fontSize: 17, padding: '8px 13px' }} title="Dukaan Ki Notification">
            <span className={kulGhanti > 0 ? 'wiggle' : ''}>🔔</span>
            {kulGhanti > 0 && <span className="bell-ginti">{kulGhanti}</span>}
          </button>
          {!isImp && <a href="/shop-setup" className="head-switch">🏪 Switch Shop →</a>}
        </div>
        <h1 style={{ margin: '16px 0 0', fontSize: 27, lineHeight: 1.15 }}>📒 Bahi-Khata ERP</h1>
        <p className="break-text" style={{ margin: '5px 0 0', opacity: 0.85, fontSize: 14.5 }}>{shopName} - A Complete Multi Shop ERP</p>
        <div className="head-strip" style={{ background: myRole === 'super_admin' ? '#0f172a' : myRole === 'owner' ? '#f59e0b' : '#0284c7', border: myRole === 'super_admin' ? '1px solid rgba(255,255,255,0.35)' : 'none' }}>
          <span className="break-text" style={{ flex: 1, minWidth: 0 }}>{myRole === 'super_admin' ? '👑 SUPER ADMIN' : myRole === 'owner' ? '👑 OWNER' : myRole === 'manager' ? '👔 MANAGER' : '👷 STAFF'} - {myEmail}</span>
          <span style={{ whiteSpace: 'nowrap' }}>🏪 {shopName}</span>
        </div>
        {(myRole === 'owner' || myRole === 'super_admin') && pendingApprovals > 0 && !isImp && (
          <a href="/approvals" className="shop-btn" style={{ display: 'block', background: '#fff', color: '#92400e', padding: '10px 12px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', fontSize: 13, marginTop: 10, textAlign: 'center' }}>
            <span className="wiggle">🔔</span> {pendingApprovals} Approval Pending hai - Tap karke Approve karo →
          </a>
        )}
        {/* ⭐ NAYA - Manager Staff ko faisle wala dabba */}
        {(myRole === 'manager' || myRole === 'staff') && meriRequest.length > 0 && !isImp && (
          <a href="/approvals" className="shop-btn" style={{ display: 'block', background: '#fff', color: '#92400e', padding: '10px 12px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', fontSize: 13, marginTop: 10, textAlign: 'center' }}>
            <span className="wiggle">🔔</span> Tumhari {meriRequest.length} request ka faisla ho gaya - Tap karke dekho →
          </a>
        )}
        {myRole !== 'owner' && myRole !== 'super_admin' && (
          <div style={{ background: 'rgba(255,255,255,0.15)', padding: '8px 12px', borderRadius: 10, fontSize: 12, marginTop: 10, lineHeight: 1.55 }}>
            ℹ️ Tum {shopName} ke {myRole} ho - Delete / Bada kaam Owner Approval ke baad hoga
          </div>
        )}
        <div className="head-pills">
          <span className="head-pill" style={{ background: '#16a34a' }}>📅 Today Sales ₹{stats.todaySales}<br /><small style={{ opacity: 0.92 }}>Cash ₹{stats.todayCash} • UPI ₹{stats.todayUpi || 0}</small></span>
          <span className="head-pill" style={{ background: '#dc2626' }}>🔴 Pending ₹{stats.pending}<br /><small style={{ opacity: 0.92 }}>{stats.pendingCount} Customers</small></span>
        </div>
      </div>

      {bellOpen && (
        <div className="slide-up" style={{ background: '#fff', borderRadius: 14, padding: 14, marginTop: 12, boxShadow: '0 14px 32px rgba(15,23,42,0.16)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <b style={{ fontSize: 16 }}>🔔 Dukaan Ki Notification ({kulGhanti})</b>
            <button onClick={() => setBellOpen(false)} className="shop-btn" style={{ background: '#f1f5f9', border: 'none', width: 34, height: 34, borderRadius: 9, fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
          </div>
          {kulGhanti === 0 && <p style={{ color: '#64748b', fontSize: 13.5, textAlign: 'center', margin: '14px 0 6px' }}>🎉 Koi notification nahi hai. Sab theek chal raha hai.</p>}
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            {ghantiya.map((g: any, i: number) => (
              <a key={i} href={g.href} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="ghanti-line" style={{ borderLeft: `5px solid ${g.rang}` }}>
                  <span style={{ fontSize: 20 }}>{g.icon}</span>
                  <span style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 14 }}>{g.text}</b>
                    <br /><small style={{ color: '#64748b', lineHeight: 1.55 }}>{g.sub}</small>
                  </span>
                  <span style={{ marginLeft: 'auto', color: '#94a3b8', fontWeight: 'bold' }}>→</span>
                </div>
              </a>
            ))}
          </div>
          <p style={{ margin: '10px 0 0', fontSize: 11.5, color: '#94a3b8' }}>Approval, Request ka faisla, Transfer aur Notice har 30 second me apne aap jaanchte hai. Low Stock aur Udhaar page refresh par badalte hai.</p>
        </div>
      )}
            {transferPending.length > 0 && (
        <a href="/products?transfer=pending" style={{ textDecoration: 'none' }}>
          <div className="transfer-ghanti" style={{ background: 'linear-gradient(135deg,#7c3aed,#5b21b6)', color: '#fff', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <b style={{ fontSize: 15 }}><span className="wiggle">🔔</span> 🚚 {transferPending.length} Stock Transfer Request Pending Hai!</b>
            <div style={{ fontSize: 12.5, marginTop: 5, lineHeight: 1.65, opacity: 0.95, whiteSpace: 'pre-line' }}>
              {transferPending.slice(0, 3).map((t: any) => `📤 ${t.from_shop_name} ➡️ 📥 ${t.to_shop_name} (${t.requested_by})`).join('\n')}
              {transferPending.length > 3 ? `\n+${transferPending.length - 3} aur request` : ''}
            </div>
            <div style={{ fontSize: 12.5, marginTop: 6, fontWeight: 'bold' }}>
              {(myRole === 'owner' || myRole === 'super_admin')
                ? 'Maal abhi hila nahi hai. Tap karke Approve ya Reject karo →'
                : 'Owner ke approve ka intezaar hai. Maal abhi hila nahi hai. Tap karke dekho →'}
            </div>
          </div>
        </a>
      )}

      {planInfo && planInfo.role === 'super_admin' && !isImp && (
        <a href="/super-admin" className="shop-btn" style={{ display: 'block', background: '#0f172a', color: '#fff', padding: 12, borderRadius: 10, marginTop: 12, fontSize: 13, fontWeight: 'bold', textAlign: 'center', textDecoration: 'none' }}>
          👑 TU SUPER ADMIN HAI - Sab Owner ka Control - Tap karke Super Admin Panel Khol →
        </a>
      )}

      {planInfo && !isImp && !planInfo.phone && (
        <a href="/profile" className="shop-btn blink" style={{ display: 'block', background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, marginTop: 12, fontSize: 14, fontWeight: 'bold', textAlign: 'center', textDecoration: 'none', lineHeight: 1.6 }}>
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
            <a href="/pay" className="shop-btn" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: 12, borderRadius: 8, fontWeight: 'bold', textDecoration: 'none', marginTop: 10, fontSize: 14 }}>
              💰 Plan Renew / Pay Karo →
            </a>
          )}
          {planInfo.status === 'trial' && (
            <div style={{ fontSize: 11, fontWeight: 'normal', marginTop: 6, color: '#92400e' }}>Trial khatam hone se pehle Pay karo - Nahi toh App band ho jayegi!</div>
          )}
        </div>
      )}

      {laalDabbaDikhe && (
        <div className="plan-laal" style={{ background: '#dc2626', color: '#fff', padding: 14, borderRadius: 12, marginTop: 12, textAlign: 'center' }}>
          <div style={{ fontWeight: 'bold', fontSize: 15 }}>⚠️ PLAN KHATAM HONE WALA HAI!</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>Tera Plan {planDaysLeft} Din me Khatam ho jayega - {planExpiryText}</div>
          <div className="blink" style={{ fontSize: 14, fontWeight: 'bold', marginTop: 6 }}>{timeLeft(planInfo.plan_expiry)}</div>
          <a href="/pay" className="shop-btn" style={{ display: 'block', background: '#fff', color: '#dc2626', padding: 12, borderRadius: 8, fontWeight: 'bold', textDecoration: 'none', marginTop: 10, fontSize: 14 }}>💰 Abhi Renew Karo - Plan Chuno →</a>
          <div style={{ fontSize: 11, marginTop: 6, opacity: 0.9 }}>Renew nahi kiya toh App band ho jayegi!</div>
        </div>
      )}

      {notices.map((n: any) => (
        <div key={n.id} className="menu-card" style={{ background: '#dc2626', color: '#fff', padding: 12, borderRadius: 10, marginTop: 12, textAlign: 'center' }}>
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
        {statCards.map((c: any, i: number) => (
          <a key={i} href={c.href} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="card" style={{ background: c.bg, border: c.border, padding: 14, borderRadius: 12, animationDelay: `${0.02 + i * 0.05}s`, color: c.dark ? '#fff' : undefined }}>
              <small style={{ opacity: c.dark ? 0.8 : 1 }}>{c.label}</small>
              <h2 style={{ color: c.color, margin: '4px 0 0' }}>{c.value}</h2>
              <small style={{ color: c.subColor, fontWeight: 'bold' }}>{c.sub}</small>
            </div>
          </a>
        ))}
      </div>

      <a href="/products" style={{ textDecoration: 'none' }}>
        <div className="stock-value" style={{ background: 'linear-gradient(135deg,#0284c7,#0369a1)', color: '#fff', padding: 16, borderRadius: 14, marginTop: 12, boxShadow: '0 12px 28px rgba(2,132,199,0.32)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <b style={{ fontSize: 16 }}>📦 Current Stock Value - {shopName}</b>
            <small style={{ fontWeight: 'bold', opacity: 0.9 }}>Tap to View →</small>
          </div>
          {keematDikhe ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
                <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 12, padding: 12 }}>
                  <small style={{ opacity: 0.9 }}>🏷️ Bechne Par (Sale Value)</small>
                  <div style={{ fontSize: 24, fontWeight: 900, marginTop: 2 }}>₹{(stats.stockSellValue || 0).toLocaleString('en-IN')}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 12, padding: 12 }}>
                  <small style={{ opacity: 0.9 }}>🛒 Kharid Par (Purchase Value)</small>
                  <div style={{ fontSize: 24, fontWeight: 900, marginTop: 2 }}>₹{(stats.stockBuyValue || 0).toLocaleString('en-IN')}</div>
                </div>
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 'bold', marginTop: 10, lineHeight: 1.65 }}>
                💰 Poora stock bikne par munafa ₹{(stats.stockMunafa || 0).toLocaleString('en-IN')}
                <br />
                <span style={{ fontWeight: 'normal', opacity: 0.95 }}>{stats.products} saaman • {lowCount} Low • {stats.outCount || 0} Khatam</span>
              </div>
              {stats.binaBuyPrice > 0 && (
                <div style={{ background: '#fffbeb', color: '#92400e', borderRadius: 10, padding: '9px 11px', marginTop: 10, fontSize: 12.5, fontWeight: 'bold', lineHeight: 1.6 }}>
                  ⚠️ {stats.binaBuyPrice} saaman ka kharid daam nahi bhara hai, isliye kharid wali keemat aur munafa kam dikh raha hai. Tap karke Stock page par ✏️ Edit se bhar do.
                </div>
              )}
            </>
          ) : (
            <div style={{ fontSize: 14, fontWeight: 'bold', marginTop: 10, lineHeight: 1.7 }}>
              {stats.products} saaman • {lowCount} Low • {stats.outCount || 0} Khatam
              <br />
              <small style={{ fontWeight: 'normal', opacity: 0.92 }}>Keemat Owner aur Manager ko dikhti hai.</small>
            </div>
          )}
        </div>
      </a>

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

      {features.reports && faltu.count > 0 && (
        <a href="/stock-report" style={{ textDecoration: 'none' }}>
          <div className="menu-card" style={{ background: 'linear-gradient(135deg,#9a3412,#ea580c)', color: '#fff', padding: 14, borderRadius: 12, marginTop: 12, boxShadow: '0 12px 26px rgba(234,88,12,0.35)' }}>
            <b>🟠 FALTU STOCK ME ₹{faltu.paisa.toLocaleString('en-IN')} FASA HAI - Tap karke dekho →</b>
            <div style={{ fontSize: 12.5, marginTop: 4, opacity: 0.92 }}>
              {faltu.count} items 30 din se zyada ke pade hai{faltu.dead > 0 ? ` • ${faltu.dead} toh bike hi nahi` : ''} • Inhe aur mat mangao
            </div>
          </div>
        </a>
      )}

      {features.reminder && stats.pending > 0 && (
        <a href="/reminders" style={{ textDecoration: 'none' }}>
          <div className="menu-card" style={{ background: '#fffbeb', border: '2px solid #f59e0b', padding: 14, borderRadius: 12, marginTop: 12 }}>
            <b style={{ color: '#92400e' }}><span className="wiggle">🔔</span> {stats.pendingCount} Customers se ₹{stats.pending} Pending hai - Reminder bhejo →</b>
          </div>
        </a>
      )}

      <div className="btn-grid">
        {buttons.map((b: any, i: number) => (
          <a key={i} href={b.href} className="btn" style={{ background: b.bg, color: '#fff', padding: '14px 6px', borderRadius: 12, fontWeight: 'bold', fontSize: 13, animationDelay: `${0.02 + i * 0.03}s` }}>
            {b.icon}<br />{b.label}
          </a>
        ))}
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
        <p style={{ margin: 0, lineHeight: 1.8 }}>✅ Dashboard - Multi Shop Filter<br />✅ Billing - Fixed<br />✅ Credit Ledger - Fixed<br />✅ Reminder - Fixed<br />✅ Daily Report - Fixed<br />✅ Download Report - Fixed<br />✅ Monthly Profit - Fixed<br />✅ Stock Report - Fixed<br />✅ Stock & Customers - Done<br />✅ Supplier / Purchase - Done<br />✅ Kharcha - Done<br />✅ Cash Milan - Done<br />✅ My Profile - Done<br />✅ Serial Number - Done<br />✅ Stock Table Download Print Share - Done<br />✅ Transfer Ghanti Dashboard Par - Done<br />✅ Current Stock Value Dashboard Par - Done<br />✅ Saari Notification Ek Ghanti Me - Done<br />✅ Ghanti Har 30 Second Me Jaanchti Hai - Done<br />✅ Kharid Se Neeche Bikri Par Rok - Done<br />✅ Super Admin Ko Apni Dukaan Ki Approval Ghanti - Done<br />✅ Manager Staff Ko Request Ka Haal Ghanti Me - Done<br />✅ Meri Request Button Manager Staff Ko - Done</p>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: '#64748b' }}>Cash Sale ₹{stats.cashSales} + UPI Sale ₹{stats.upiSales || 0} + Credit Sale ₹{stats.creditSales} = Total Sale ₹{stats.totalSales ?? (stats.cashSales + (stats.upiSales || 0) + stats.creditSales)} • Is Mahine Ka Profit ₹{(stats.monthProfit || 0).toLocaleString('en-IN')} • Old Collection ₹{stats.oldCollection} alag hai • Pending ₹{stats.pending}</p>
        {keematDikhe && <p style={{ margin: '4px 0 0', fontSize: 13, color: '#0369a1', fontWeight: 'bold' }}>📦 Stock Value: Bechne par ₹{(stats.stockSellValue || 0).toLocaleString('en-IN')} • Kharid par ₹{(stats.stockBuyValue || 0).toLocaleString('en-IN')} • Poora bikne par munafa ₹{(stats.stockMunafa || 0).toLocaleString('en-IN')}</p>}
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
            {guide.map(([head, steps]) => (
              <div key={head}>
                <div className="guide-head">{head}</div>
                {steps.map((t) => { guideNo++; return (
                  <div key={guideNo} className="guide-step">
                    <div className="guide-num">{guideNo}</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.65 }}>{t}</div>
                  </div>
                ) })}
              </div>
            ))}
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Nau baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Kaam shuru karne se pehle upar dukaan ka naam dekh lo, sahi dukaan me ho ya nahi.<br />
                2. 🔔 Ghanti par laal ginti dikhe toh dabaa ke saari notification dekh lo, kuch chhutega nahi.<br />
                3. Roz subah chaar number dekho: Today Sales, Pending, Is Mahine Ka Profit aur Current Stock Value.<br />
                4. Baingani ghanti 🔔 dikhe toh transfer request pending hai, usi din faisla karo.<br />
                5. LOW STOCK wala laal dabba dikhe toh usi din maal mangao.<br />
                6. Kharid daam har saaman ka bharo, warna Stock Value aur munafa dono kam dikhenge.<br />
                7. Raat ko 💵 Cash Milan zaroor karo.<br />
                8. Plan khatam hone wala laal dabba aaye toh usi din renew karo.<br />
                9. 👤 My Profile me number aur address bhar do.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
