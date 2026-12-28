'use client'
import { useEffect, useRef, useState } from 'react'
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
  const [viewOwner, setViewOwner] = useState<any>(null)
  const [viewData, setViewData] = useState<any>({ products: [], customers: [], ledger: [], shops: [] })
  const [viewStats, setViewStats] = useState({ sale: 0, pending: 0, products: 0, customers: 0 })
  const [allLedger, setAllLedger] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [logSearch, setLogSearch] = useState('')
  const [selectedShopId, setSelectedShopId] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [debugMsg, setDebugMsg] = useState('')
  const [globalMaint, setGlobalMaint] = useState(false)
  const [globalMaintMsg, setGlobalMaintMsg] = useState('Abhi Update chal raha hai - 10 Min baad aao')
  const [controlOwner, setControlOwner] = useState<any>(null)
  const [waMsg, setWaMsg] = useState('Namaste! Bahi-Khata me Naya Feature aa gaya hai! App khol ke dekho 🙏')
  const [waTarget, setWaTarget] = useState('all')
  const [shopPhones, setShopPhones] = useState<any>({})
  const [shopOwnerMap, setShopOwnerMap] = useState<any>({})
  const [paySet, setPaySet] = useState<any>({ pay_upi: '', pay_name: '', plan1_price: 999, plan1_days: 30, plan2_price: 2499, plan2_days: 90, plan3_price: 7999, plan3_days: 365 })
  const [paySaving, setPaySaving] = useState(false)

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
    const { data: led } = await supabase.from('ledger').select('owner_id, shop_id, type, amount, note, customer_id, created_at')
    setAllLedger(led || [])
    const { data: lg } = await supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(100)
    setLogs(lg || [])
    const { data: set1 } = await supabase.from('app_settings').select('*').eq('id', 1).single()
    if (set1) { setGlobalMaint(!!set1.maintenance); setGlobalMaintMsg(set1.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao') }
    if (set1) setPaySet({ pay_upi: set1.pay_upi || '', pay_name: set1.pay_name || '', plan1_price: set1.plan1_price ?? 999, plan1_days: set1.plan1_days ?? 30, plan2_price: set1.plan2_price ?? 2499, plan2_days: set1.plan2_days ?? 90, plan3_price: set1.plan3_price ?? 7999, plan3_days: set1.plan3_days ?? 365 })
    try {
      const { data: allShops } = await supabase.from('shops').select('owner_id, phone, shop_name').order('created_at', { ascending: true })
      const map: any = {}
      const omap: any = {}
      ;(allShops || []).forEach((s: any) => {
        const ph = String(s.phone || '').replace(/\D/g, '')
        if (s.owner_id && ph.length >= 10 && !map[s.owner_id]) map[s.owner_id] = s.phone
        if (s.id && s.owner_id) omap[s.id] = s.owner_id
      })
      setShopPhones(map); setShopOwnerMap(omap)
    } catch (e) { }
  }
  useEffect(() => { load() }, [])

  const today = new Date().toISOString().slice(0, 10)
  const owners = users.filter(u => u.role === 'owner')
  const trial = users.filter(u => u.status === 'trial').length
  const paid = users.filter(u => u.status === 'active' && u.role !== 'super_admin').length
  const blocked = users.filter(u => u.status === 'blocked').length
  const newToday = users.filter(u => (u.created_at || '').slice(0, 10) === today).length
  const totalRevenue = payments.filter(p => p.status === 'approved').reduce((a, b) => a + Number(b.amount || 0), 0)
  const todayRevenue = payments.filter(p => p.status === 'approved' && (p.created_at || '').slice(0, 10) === today).reduce((a, b) => a + Number(b.amount || 0), 0)
  const pendingPay = payments.filter(p => p.status === 'pending').length
  const binaNumber = users.filter(u => u.role !== 'super_admin' && !u.phone).length
  const binaAddress = users.filter(u => u.role !== 'super_admin' && !u.address && !u.city).length
  const expiringSoon = users.filter(u => {
    if (u.role === 'super_admin' || !u.plan_expiry) return false
    const diff = new Date(u.plan_expiry).getTime() - Date.now()
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24))
    return diff > 0 && days <= 3
  })
  const topShops = (() => {
    const byShop: any = {}
    allLedger.forEach((l: any) => {
      if ((l.note || '').toLowerCase().includes('bill')) {
        const key = l.shop_id || l.owner_id
        if (!byShop[key]) byShop[key] = { sale: 0, owner_id: l.owner_id || shopOwnerMap[l.shop_id] || null, shop_id: l.shop_id }
        byShop[key].sale += Number(l.amount || 0)
      }
    })
    return Object.values(byShop).sort((a: any, b: any) => b.sale - a.sale).slice(0, 10)
  })()
  function calcNewExpiry(oldExpiry: any, days: number) {
    const oldTime = oldExpiry ? new Date(oldExpiry).getTime() : 0
    const base = Math.max(oldTime, Date.now())
    return new Date(base + Number(days) * 24 * 60 * 60 * 1000).toISOString()
  }
  function photoLink(text: string) {
    const m = String(text || '').match(/https?:\/\/\S+/)
    return m ? m[0] : ''
  }
  function proofText(text: string) {
    return String(text || '').replace(/Photo:\s*https?:\/\/\S+/g, '').replace(/https?:\/\/\S+/g, '').replace(/\|\s*$/g, '').replace(/^\s*\|/g, '').trim()
  }
  function pooraAddress(u: any) {
    return [u?.address, u?.city, u?.state, u?.pincode].filter(Boolean).join(', ')
  }

  async function approvePayment(p: any) {
    if (busyRef.current) return
    if (!confirm(`${p.owner_email} ka ₹${p.amount} Approve karna hai? ${p.days} Din Plan On ho jayega!`)) return
    busyRef.current = true; setBusy(true)
    const { error } = await supabase.rpc('admin_decide_payment', { p_payment_id: p.id, p_approve: true })
    busyRef.current = false; setBusy(false)
    if (error) return alert('Approve nahi hua: ' + error.message)
    await logAdmin('Payment Approve', `${p.owner_email} - ₹${p.amount} - ${p.days} Din`)
    alert('✅ Payment Approve - Plan On ho gaya! Bache hue Din bhi Bach gaye!'); load()
  }
  async function rejectPayment(p: any) {
    if (busyRef.current) return
    if (!confirm('Reject karna hai?')) return
    busyRef.current = true; setBusy(true)
    const { error } = await supabase.rpc('admin_decide_payment', { p_payment_id: p.id, p_approve: false })
    busyRef.current = false; setBusy(false)
    if (error) return alert('Reject nahi hua: ' + error.message)
    await logAdmin('Payment Reject', `${p.owner_email} - ₹${p.amount}`); load()
  }
  async function manualPayment() {
    const email = prompt('Kis Owner ka Payment hai? Email daalo:'); if (!email) return
    const amt = prompt('Kitne Rupaye aaye?', String(paySet.plan1_price || 999)); if (!amt) return
    const days = prompt('Kitne Din ka Plan?', String(paySet.plan1_days || 30)); if (!days) return
    const amtNum = Number(amt); const daysNum = Number(days)
    if (isNaN(amtNum) || amtNum <= 0) return alert('⚠️ Sahi rakam daalo (0 se bada number)!')
    if (isNaN(daysNum) || daysNum <= 0 || daysNum > 3650) return alert('⚠️ Sahi din daalo (1 se 3650)!')
    const utr = prompt('UTR / Cash / Note daalo:', 'Cash')
    const u = users.find(x => x.email?.toLowerCase() === email.toLowerCase())
    if (!u) return alert('Owner nahi mila!')
    await supabase.from('payments').insert({ owner_id: u.id, owner_email: u.email, amount: amtNum, method: 'Manual', utr, plan: 'paid', days: daysNum, status: 'approved' })
    const newExpiry = calcNewExpiry(u.plan_expiry, daysNum)
    await supabase.from('profiles').update({ status: 'active', plan: 'paid', plan_expiry: newExpiry }).eq('id', u.id)
    await logAdmin('Manual Payment', `${u.email} - ₹${amtNum} - ${daysNum} Din`)
    alert('✅ Manual Payment Add ho gaya - Plan On!'); load()
  }
  async function openShop(u: any) {
    setViewOwner(u); setTab('view'); setSelectedShopId('')
    setDebugMsg('Loading... - ' + u.email + ' ka Data dhoondh raha hu...')
    const { data: led1, error: ledErr } = await supabase.from('ledger').select('*').eq('owner_id', u.id)
    const led: any[] = led1 || []
    const ledgerShopIds = [...new Set(led.map((x: any) => x.shop_id).filter(Boolean))]
    const { data: sh, error: shErr } = await supabase.from('shops').select('*').eq('owner_id', u.id)
    let shops: any[] = sh || []
    if (shops.length === 0 && ledgerShopIds.length > 0) {
      const { data: sh2 } = await supabase.from('shops').select('*').in('id', ledgerShopIds)
      if (sh2 && sh2.length > 0) shops = sh2
    }
    if (shops.length === 0 && ledgerShopIds.length > 0) {
      shops = ledgerShopIds.map((sid: any, i: number) => ({ id: sid, shop_name: `Shop ${i + 1} (Ledger se mili - Shops Table me nahi hai)`, name: `Shop ${i + 1}`, owner_id: u.id }))
    }
    const shopIds = shops.map((s: any) => s.id)
    let pro: any[] = []; let cus: any[] = []
    if (shopIds.length > 0) {
      const { data: pro2, error: proErr } = await supabase.from('products').select('*').in('shop_id', shopIds)
      const { data: cus2, error: cusErr } = await supabase.from('customers').select('*').in('shop_id', shopIds)
      pro = pro2 || []; cus = cus2 || []
      if (proErr) setDebugMsg('Products error: ' + proErr.message)
      if (cusErr) setDebugMsg('Customers error: ' + cusErr.message)
    }
    if (pro.length === 0 && cus.length === 0 && shopIds.length === 0) {
      const { data: pro3 } = await supabase.from('products').select('*').eq('owner_id', u.id)
      const { data: cus3 } = await supabase.from('customers').select('*').eq('owner_id', u.id)
      pro = pro3 || []; cus = cus3 || []
    }
    let dbg = `Owner: ${u.email} | ID: ${u.id} | Shops: ${shops.length} | Products: ${pro.length} | Customers: ${cus.length} | Ledger: ${led.length}`
    if (shErr) dbg += ` | SHOPS ERROR: ${shErr.message}`
    if (ledErr) dbg += ` | LEDGER ERROR: ${ledErr.message}`
    if (shops.length === 0 && led.length === 0 && pro.length === 0 && cus.length === 0) dbg += ` | ⚠️ SAB KHAALI HAI - Is Owner ne Abhi Kuch Kiya hi Nahi Hai`
    else if (shops.length > 0 && (sh || []).length === 0) dbg += ` | ✅ Ledger se Shop Mili - Shops Table me Nahi Thi - Jugaad se Ghus Payega`
    else if (shops.length === 0 && led.length > 0) dbg += ` | ⚠️ Shops Table me Koi Dukaan Nahi Hai - Par Ledger me ${led.length} Entry Hai - Owner ne Shop-Setup se Dukaan Nahi Banayi`
    setDebugMsg(dbg)
    const sale = led.filter((x: any) => (x.note || '').toLowerCase().includes('bill')).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const isUpiBill = (x: any) => x.type === 'jama' && (x.note || '').toLowerCase().includes('bill') && (x.note || '').toLowerCase().includes('upi')
    const isCashBill = (x: any) => x.type === 'jama' && (x.note || '').toLowerCase().includes('bill') && !(x.note || '').toLowerCase().includes('upi')
    let pending = 0
    ;(cus || []).forEach((c: any) => {
      const rows = led.filter((x: any) => x.customer_id === c.id)
      const uu = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
      const jj = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      if (uu - jj > 0) pending += (uu - jj)
    })
    setViewData({ products: pro || [], customers: cus || [], ledger: led, shops: shops || [] })
    setViewStats({ sale, pending, products: (pro || []).length, customers: (cus || []).length })
    await logAdmin('Dukaan Dekhi', `${u.email} ki Dukaan kholi`)
  }
  function enterShop() {
    if (!viewOwner) return
    if (viewData.shops.length === 0) { alert(`⚠️ Is Owner ki koi Shop nahi mili!\n\nDebug: ${debugMsg}\n\nOwner ko Bolo - Login karke Shop-Setup se Dukaan Banaye.`); return }
    const shopId = selectedShopId || viewData.shops[0].id
    const shop = viewData.shops.find((s: any) => s.id === shopId) || viewData.shops[0]
    const shopName = shop.shop_name || shop.name || 'Shop'
    if (!confirm(`👁️ ${viewOwner.email} ki Dukaan "${shopName}" me Ghusna hai? Upar Laal Patti aayegi - Wapas aane ke liye Wapas Jao dabana!`)) return
    logAdmin('Impersonate - Dukaan me Ghusa', `${viewOwner.email} - ${shopName}`)
    startImpersonate(shopName, shop.id, viewOwner.email)
  }
  async function toggleBlock(u: any) {
    const ns = u.status === 'blocked' ? 'active' : 'blocked'
    if (!confirm(`${u.email} ko ${ns} karna hai?`)) return
    await supabase.from('profiles').update({ status: ns }).eq('id', u.id)
    await logAdmin(ns === 'blocked' ? 'Owner Block' : 'Owner Unblock', u.email); load()
  }
  async function changeRole(u: any, role: string) {
    if (!confirm(`${u.email} ka Role ${role} karna hai?`)) return
    await supabase.from('profiles').update({ role }).eq('id', u.id)
    await logAdmin('Role Badla', `${u.email} -> ${role}`); load()
  }
  async function permanentDelete(u: any) {
    if (u.role === 'super_admin') return alert('🚫 Super Admin ko Delete nahi kar sakte!')
    if (!confirm(`⚠️ PAKKA? ${u.email} ka SAB DELETE ho jayega!`)) return
    if (!confirm('DOBARA CONFIRM - Pakka Delete?')) return
    if (busyRef.current) return; busyRef.current = true; setBusy(true)
    try {
      const { data: myShops } = await supabase.from('shops').select('id').eq('owner_id', u.id)
      const shopIds = (myShops || []).map((s: any) => s.id)
      if (shopIds.length > 0) {
        await supabase.from('stock_valuations').delete().in('shop_id', shopIds)
        const { data: trFrom } = await supabase.from('stock_transfers').select('id').in('from_shop_id', shopIds)
        const { data: trTo } = await supabase.from('stock_transfers').select('id').in('to_shop_id', shopIds)
        const trIds = [...new Set([...(trFrom || []).map((t: any) => t.id), ...(trTo || []).map((t: any) => t.id)])]
        if (trIds.length > 0) {
          await supabase.from('stock_transfer_items').delete().in('transfer_id', trIds)
          await supabase.from('stock_transfers').delete().in('id', trIds)
        }
        await supabase.from('expenses').delete().in('shop_id', shopIds)
        await supabase.from('shop_members').delete().in('shop_id', shopIds)
        await supabase.from('staff_requests').delete().in('shop_id', shopIds)
        await supabase.from('approval_requests').delete().in('shop_id', shopIds)
      }
      await supabase.from('admin_notices').delete().eq('owner_id', u.id)
      await supabase.from('payments').delete().eq('owner_id', u.id)
      await supabase.from('products').delete().eq('owner_id', u.id)
      await supabase.from('customers').delete().eq('owner_id', u.id)
      await supabase.from('ledger').delete().eq('owner_id', u.id)
      await supabase.from('activity_logs').delete().eq('user_id', u.id)
      await supabase.from('shops').delete().eq('owner_id', u.id)
      await supabase.from('profiles').delete().eq('id', u.id)
      await logAdmin('Owner Delete', u.email)
      alert('🗑️ Delete ho gaya! Saara Data Saaf!')
    } catch (e: any) { alert('Delete me problem: ' + (e?.message || 'Unknown')) }
    busyRef.current = false; setBusy(false); load()
  }
  async function addUser() {
    const email = prompt('Naya Email:'); if (!email) return
    const pass = prompt('Password (min 6):'); if (!pass) return
    if (pass.length < 6) return alert('⚠️ Password kam se kam 6 akshar ka hona chahiye!')
    const role = prompt('Role - owner / manager / staff / super_admin', 'owner')
    const { data, error } = await supabase.auth.signUp({ email, password: pass })
    if (error) return alert(error.message)
    if (!data.user) return alert('⚠️ Ye email pehle se hai ya signup fail ho gaya. Dusra email try karo.')
    const { error: perr } = await supabase.from('profiles').insert({ id: data.user.id, email, role: role || 'owner', status: 'trial', plan: 'trial', plan_expiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() })
    if (perr) return alert('User bana par Profile nahi bana: ' + perr.message)
    await logAdmin('Naya User Banaya', `${email} - ${role}`); alert('✅ Ban gaya!'); load()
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
    const ne = calcNewExpiry(u.plan_expiry, days)
    await supabase.from('profiles').update({ plan_expiry: ne, status: 'active', plan: 'paid' }).eq('id', u.id)
    await logAdmin('Plan Badhaya', `${u.email} - +${days} Din - New Expiry ${ne.slice(0, 10)}`)
    alert(`✅ ${days} Din badha diye!`); load()
  }
  async function giveGrace(u: any) {
    if (u.role === 'super_admin') return alert('Super Admin ko grace ki zaroorat nahi!')
    if (u.status === 'blocked') return alert('🚫 Ye Owner Block hai! Pehle Unblock karo, fir grace do.')
    const inp = prompt(`${u.email} ko kitne din ka GRACE du?\n\n3, 7 ya 15 likho, ya apni marzi ka number.\nExpiry abhi: ${u.plan_expiry ? new Date(u.plan_expiry).toLocaleString('en-IN') : '-'}\n\nDukaan wale ko grace ka pata nahi chalega, sirf expiry aage badhegi.`, '3')
    if (inp === null) return
    const days = Number(inp)
    if (!days || days <= 0 || days > 90) return alert('⚠️ 1 se 90 ke beech number daalo!')
    const ne = calcNewExpiry(u.plan_expiry, days)
    if (!confirm(`${u.email} ko ${days} Din ka Grace du?\n\nNayi Expiry: ${new Date(ne).toLocaleString('en-IN')}\n\nYe Paid nahi dikhega, Grace me dikhega.`)) return
    const { error } = await supabase.from('profiles').update({ plan_expiry: ne, status: 'trial', plan: 'grace' }).eq('id', u.id)
    if (error) return alert('Grace nahi mila: ' + error.message)
    await logAdmin('Grace Diya', `${u.email} - ${days} Din - Nayi Expiry ${ne.slice(0, 10)}`)
    alert(`✅ ${days} Din ka Grace mil gaya!\nApp chalu ho gayi hogi. Paise aaye toh Payment Approve kar dena, plan normal chalega.`)
    load()
  }
  async function savePaySettings() {
    const upi = String(paySet.pay_upi || '').trim()
    if (!upi.includes('@')) return alert('⚠️ UPI sahi nahi hai! Aisi honi chahiye: 9876543210@paytm')
    const nums = ['plan1_price', 'plan1_days', 'plan2_price', 'plan2_days', 'plan3_price', 'plan3_days']
    for (const k of nums) { if (!Number(paySet[k]) || Number(paySet[k]) <= 0) return alert('⚠️ Daam aur din me 0 se bada number daalo!') }
    if (!confirm(`Save kar du?\n\nUPI: ${upi}\nPlan 1: ₹${paySet.plan1_price} / ${paySet.plan1_days} Din\nPlan 2: ₹${paySet.plan2_price} / ${paySet.plan2_days} Din\nPlan 3: ₹${paySet.plan3_price} / ${paySet.plan3_days} Din\n\nSab dukaan walon ko yahi dikhega!`)) return
    setPaySaving(true)
    const { data: cur } = await supabase.from('app_settings').select('*').eq('id', 1).single()
    const { error } = await supabase.from('app_settings').upsert({ ...(cur || {}), id: 1, pay_upi: upi, pay_name: String(paySet.pay_name || '').trim(), plan1_price: Number(paySet.plan1_price), plan1_days: Number(paySet.plan1_days), plan2_price: Number(paySet.plan2_price), plan2_days: Number(paySet.plan2_days), plan3_price: Number(paySet.plan3_price), plan3_days: Number(paySet.plan3_days), updated_at: new Date().toISOString() })
    setPaySaving(false)
    if (error) return alert('Save nahi hua: ' + error.message)
    await logAdmin('UPI / Plan Daam Badla', `${upi} - ₹${paySet.plan1_price}/${paySet.plan1_days}d, ₹${paySet.plan2_price}/${paySet.plan2_days}d, ₹${paySet.plan3_price}/${paySet.plan3_days}d`)
    alert('✅ Save ho gaya! Ab sab dukaan walon ko yahi UPI aur yahi daam dikhega.')
  }
  async function toggleGlobalMaintenance() {
    const ns = !globalMaint
    if (!confirm(ns ? '⚠️ SABKI App band kar du? Super Admin ko chhod ke sabko Maintenance dikhega!' : '✅ Sabki App wapas chalu kar du?')) return
    const { data: cur } = await supabase.from('app_settings').select('*').eq('id', 1).single()
    const { error } = await supabase.from('app_settings').upsert({ ...(cur || {}), id: 1, maintenance: ns, maintenance_msg: globalMaintMsg, updated_at: new Date().toISOString() })
    if (error) return alert('SQL chalaya? Error: ' + error.message)
    setGlobalMaint(ns); await logAdmin(ns ? 'Global Maintenance ON' : 'Global Maintenance OFF', globalMaintMsg)
    alert(ns ? '🛠️ Sabki App BAND ho gayi!' : '✅ Sabki App CHALU ho gayi!'); load()
  }
  async function saveGlobalMaintMsg() {
    const { data: cur } = await supabase.from('app_settings').select('*').eq('id', 1).single()
    const { error } = await supabase.from('app_settings').upsert({ ...(cur || {}), id: 1, maintenance: globalMaint, maintenance_msg: globalMaintMsg, updated_at: new Date().toISOString() })
    if (error) return alert(error.message); alert('✅ Message Save ho gaya!')
  }
  async function toggleOwnerMaintenance(u: any) {
    const ns = !u.maintenance
    const m = ns ? (prompt('Owner ko kya message dikhe?', 'Abhi Update chal raha hai - 10 Min baad aao') || '') : ''
    if (!confirm(`${u.email} ki App ${ns ? 'BAND' : 'CHALU'} karna hai?`)) return
    const { error } = await supabase.from('profiles').update({ maintenance: ns, maintenance_msg: m }).eq('id', u.id)
    if (error) return alert('SQL chalaya? Error: ' + error.message)
    await logAdmin(ns ? 'Owner Maintenance ON' : 'Owner Maintenance OFF', u.email); alert('✅ Ho gaya!'); load()
  }
  const featureList = [
    { key: 'billing', label: '🧾 Billing' }, { key: 'reminder', label: '🔔 Reminder' },
    { key: 'profit', label: '💰 Profit' }, { key: 'reports', label: '📊 Reports' }, { key: 'download', label: '📥 Download Report' },
  ]
  function getFeatures(u: any) { return { billing: true, reminder: true, profit: true, reports: true, download: true, ...(u?.features || {}) } }
  async function toggleFeature(u: any, key: string) {
    const f = getFeatures(u); f[key] = !f[key]
    const { error } = await supabase.from('profiles').update({ features: f }).eq('id', u.id)
    if (error) return alert('SQL chalaya? Error: ' + error.message)
    setUsers(users.map(x => x.id === u.id ? { ...x, features: f } : x))
    if (controlOwner?.id === u.id) setControlOwner({ ...u, features: f })
    await logAdmin('Feature ' + (f[key] ? 'ON' : 'OFF'), `${u.email} - ${key}`)
  }
  async function applyPlanFeatures(u: any, type: string) {
    const f = type === 'free'
      ? { billing: true, reminder: false, profit: false, reports: true, download: false }
      : { billing: true, reminder: true, profit: true, reports: true, download: true }
    const { error } = await supabase.from('profiles').update({ features: f }).eq('id', u.id)
    if (error) return alert(error.message)
    alert(type === 'free' ? '✅ Free Plan lag gaya - Profit/Reminder/Download band' : '✅ Paid Plan lag gaya - Sab chalu'); load()
  }
  async function downloadBackup(u: any) {
    if (busyRef.current) return; busyRef.current = true; setBusy(true)
    try {
      const { data: shops } = await supabase.from('shops').select('*').eq('owner_id', u.id)
      const shopIds = (shops || []).map((s: any) => s.id)
      const { data: products } = await supabase.from('products').select('*').eq('owner_id', u.id)
      const { data: customers } = await supabase.from('customers').select('*').eq('owner_id', u.id)
      const { data: ledger } = await supabase.from('ledger').select('*').eq('owner_id', u.id)
      const { data: payments2 } = await supabase.from('payments').select('*').eq('owner_id', u.id)
      let expenses: any[] = []
      let valuations: any[] = []
      let transfers: any[] = []
      let transferItems: any[] = []
      if (shopIds.length) {
        const { data: ex } = await supabase.from('expenses').select('*').in('shop_id', shopIds); expenses = ex || []
        const { data: sv } = await supabase.from('stock_valuations').select('*').in('shop_id', shopIds); valuations = sv || []
        const { data: trF } = await supabase.from('stock_transfers').select('*').in('from_shop_id', shopIds)
        const { data: trT } = await supabase.from('stock_transfers').select('*').in('to_shop_id', shopIds)
        const trMap: any = {}
        ;[...(trF || []), ...(trT || [])].forEach((t: any) => { trMap[t.id] = t })
        transfers = Object.values(trMap)
        const trIds = transfers.map((t: any) => t.id)
        if (trIds.length) { const { data: ti } = await supabase.from('stock_transfer_items').select('*').in('transfer_id', trIds); transferItems = ti || [] }
      }
      const backup = { app: 'Bahi-Khata', version: 2, date: new Date().toISOString(), owner: { id: u.id, email: u.email, full_name: u.full_name, phone: u.phone, address: u.address, city: u.city, state: u.state, pincode: u.pincode, role: u.role, plan: u.plan, status: u.status, plan_expiry: u.plan_expiry }, shops: shops || [], products: products || [], customers: customers || [], ledger: ledger || [], payments: payments2 || [], expenses, valuations, transfers, transferItems }
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
      a.download = `backup-${u.email}-${today}.json`; a.click(); URL.revokeObjectURL(a.href)
      await logAdmin('Backup Download', u.email)
      alert(`✅ Backup Download ho gaya!\nShops: ${backup.shops.length} | Products: ${backup.products.length} | Customers: ${backup.customers.length} | Ledger: ${backup.ledger.length} | Valuations: ${valuations.length} | Transfers: ${transfers.length}`)
    } catch (e: any) { alert('Backup fail: ' + e.message) }
    busyRef.current = false; setBusy(false)
  }
  async function restoreBackup(u: any, file: File) {
    if (!confirm(`⚠️ ${u.email} me ye Backup Restore karna hai?\nPurana data delete nahi hoga, backup wala data jud jayega. Duplicate ho sakta hai!`)) return
    try {
      const text = await file.text(); const b = JSON.parse(text)
      if (!b.shops) return alert('Ye sahi Backup file nahi hai!')
      const shopMap: any = {}
      for (const s of b.shops || []) {
        const { id, created_at, ...rest } = s
        const { data, error } = await supabase.from('shops').insert({ ...rest, owner_id: u.id }).select().single()
        if (!error && data) shopMap[id] = data.id
      }
      const custMap: any = {}
      for (const c of b.customers || []) {
        const { id, created_at, ...rest } = c
        const { data } = await supabase.from('customers').insert({ ...rest, owner_id: u.id, shop_id: shopMap[c.shop_id] || c.shop_id }).select().single()
        if (data) custMap[id] = data.id
      }
      for (const p of b.products || []) {
        const { id, created_at, ...rest } = p
        await supabase.from('products').insert({ ...rest, owner_id: u.id, shop_id: shopMap[p.shop_id] || p.shop_id })
      }
      for (const l of b.ledger || []) {
        const { id, created_at, ...rest } = l
        await supabase.from('ledger').insert({ ...rest, owner_id: u.id, shop_id: shopMap[l.shop_id] || l.shop_id, customer_id: l.customer_id ? (custMap[l.customer_id] || null) : null })
      }
      for (const v of b.valuations || []) {
        const { id, created_at, ...rest } = v
        const sid = shopMap[v.shop_id] || v.shop_id
        if (sid) await supabase.from('stock_valuations').upsert({ ...rest, shop_id: sid, owner_id: u.id }, { onConflict: 'shop_id,month' })
      }
      const trIdMap: any = {}
      for (const t of b.transfers || []) {
        const { id, created_at, ...rest } = t
        const fromId = shopMap[t.from_shop_id] || t.from_shop_id
        const toId = shopMap[t.to_shop_id] || t.to_shop_id
        if (!fromId || !toId) continue
        const { data } = await supabase.from('stock_transfers').insert({ ...rest, owner_id: u.id, from_shop_id: fromId, to_shop_id: toId }).select().single()
        if (data) trIdMap[id] = data.id
      }
      for (const ti of b.transferItems || []) {
        const { id, created_at, ...rest } = ti
        const newTrId = trIdMap[ti.transfer_id]
        if (!newTrId) continue
        await supabase.from('stock_transfer_items').insert({ ...rest, transfer_id: newTrId })
      }
      await logAdmin('Backup Restore', `${u.email} - ${file.name}`)
      alert('✅ Restore ho gaya! Dukaan Dekho dabake check karo.'); load()
    } catch (e: any) { alert('Restore fail: ' + e.message) }
  }
  function waList() {
    let list = owners
    if (waTarget === 'trial') list = owners.filter(u => u.status === 'trial')
    if (waTarget === 'paid') list = owners.filter(u => u.status === 'active')
    if (waTarget === 'expiring') list = expiringSoon.filter(u => u.role === 'owner')
    return list
  }
  function ownerPhone(u: any) { return u?.phone || shopPhones[u?.id] || '' }
  function waNumber(u: any) { const p = String(ownerPhone(u) || '').replace(/\D/g, ''); return p.length === 10 ? '91' + p : p }
  function samparkDabba(u: any, halka: boolean = false) {
    const ph = ownerPhone(u)
    return (
      <div style={{ background: halka ? 'rgba(255,255,255,0.14)' : '#f8fafc', border: halka ? '1px solid rgba(255,255,255,0.25)' : '1px solid #e2e8f0', padding: '9px 11px', borderRadius: 10, marginTop: 8, fontSize: 13, lineHeight: 1.75, wordBreak: 'break-word' }}>
        <div>👤 <b>{u?.full_name || 'Naam nahi bhara'}</b></div>
        {ph
          ? <div>📱 <b>{ph}</b>{!u?.phone && <small style={{ opacity: 0.75 }}> (Dukaan wala number, Profile khaali hai)</small>}</div>
          : <div style={{ color: halka ? '#fecaca' : '#dc2626', fontWeight: 'bold' }}>📱 Number nahi bhara ⚠️</div>}
        <div>📧 {u?.email || '-'}</div>
        {pooraAddress(u)
          ? <div>🏠 {pooraAddress(u)}</div>
          : <div style={{ opacity: 0.7 }}>🏠 Address nahi bhara</div>}
        {ph && (
          <div className="row-flex" style={{ marginTop: 7 }}>
            <a href={`tel:${ph}`} className="btn" style={{ background: '#0284c7', color: '#fff', textDecoration: 'none', display: 'inline-block' }}>📞 Call Karo</a>
            <a href={`https://wa.me/${waNumber(u)}`} target="_blank" rel="noreferrer" className="btn" style={{ background: '#25D366', color: '#fff', textDecoration: 'none', display: 'inline-block' }}>💬 WhatsApp</a>
          </div>
        )}
      </div>
    )
  }
  async function sendWhatsAppAll() {
    const list = waList().filter(u => waNumber(u).length >= 12)
    const noPhone = waList().length - list.length
    if (list.length === 0) return alert(`⚠️ Kisi Owner ka Phone number nahi hai!\nNa profiles me hai, na Dukaan me hai.\nNeeche Owner chuno aur 📱 WhatsApp Number Daalo se number daalo.\nBina phone wale: ${noPhone}`)
    if (!confirm(`${list.length} Owner ko WhatsApp khulega - ek-ek karke Send dabana padega.\nBrowser popup allow karna.\nBina phone wale ${noPhone} ko nahi jayega.\n\nShuru karu?`)) return
    await logAdmin('WhatsApp Broadcast', `${list.length} Owners - ${waMsg.slice(0, 80)}`)
    list.forEach((u, i) => { setTimeout(() => window.open(`https://wa.me/${waNumber(u)}?text=${encodeURIComponent(waMsg)}`, '_blank'), i * 1200) })
    alert(`📲 ${list.length} WhatsApp khul rahe hai - har tab me Send dabao!`)
  }
  async function copyWaNumbers() {
    const nums = waList().map(u => waNumber(u)).filter(n => n.length >= 12).join('\n')
    if (!nums) return alert('Koi phone number nahi mila!')
    try {
      await navigator.clipboard.writeText(nums)
      alert('✅ Numbers copy ho gaye!\n' + nums)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = nums; ta.style.position = 'fixed'; ta.style.opacity = '0'
      document.body.appendChild(ta); ta.select()
      try { document.execCommand('copy'); alert('✅ Numbers copy ho gaye!\n' + nums) }
      catch { alert('Copy nahi hua. Manually select karke copy karo:\n' + nums) }
      ta.remove()
    }
  }
  async function setOwnerPhone(u: any) {
    const p = prompt(`${u.email} ka WhatsApp number daalo (10 digit):`, u.phone || shopPhones[u.id] || '')
    if (p === null) return
    const ank = String(p || '').replace(/\D/g, '')
    if (ank.length < 10 || ank.length > 12) return alert('⚠️ Number poora 10 ank ka hona chahiye. +91 wala bhi chalega.')
    const { error } = await supabase.from('profiles').update({ phone: ank.slice(-10) }).eq('id', u.id)
    if (error) return alert(error.message.includes('profiles_one_phone') ? '⚠️ Ye number pehle se kisi aadmi ka hai. Ek number sirf ek aadmi ka hoga.' : 'SQL chalaya? Error: ' + error.message)
    alert('✅ Phone Save ho gaya!'); load()
  }

  const filtered = users.filter(u => {
    if (filter !== 'all' && u.role !== filter) return false
    if (search) {
      const s = search.toLowerCase()
      const sab = [u.email, u.full_name, u.phone, shopPhones[u.id], u.address, u.city, u.state, u.pincode, u.role, u.status, u.plan].filter(Boolean).join(' ').toLowerCase()
      if (!sab.includes(s)) return false
    }
    return true
  })
  const filteredLogs = logs.filter(l => {
    if (!logSearch) return true
    const s = logSearch.toLowerCase()
    return (l.user_email || '').toLowerCase().includes(s) || (l.action || '').toLowerCase().includes(s) || (l.detail || '').toLowerCase().includes(s)
  })

  const tabDefs = [
    { key: 'dash', icon: '📊', label: 'Live Dashboard' },
    { key: 'pay', icon: '💰', label: 'Payments', badge: pendingPay },
    { key: 'users', icon: '👥', label: 'Users', badge: users.length },
    { key: 'notice', icon: '📢', label: 'Notice / Offer' },
    { key: 'logs', icon: '📜', label: 'Activity Log', badge: logs.length },
    { key: 'control', icon: '🛠️', label: 'Level 3 Control' },
  ]

  return (
    <div className="sa-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; background: #0b1220; }
        .sa-wrap { min-height: 100vh; width: 100%; max-width: 1280px; margin: 0 auto; padding: 14px; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: radial-gradient(1200px 600px at 20% -10%, #1e293b 0%, #0b1220 55%); color: #e2e8f0; overflow-x: hidden; }
        .sa-hero { position: relative; overflow: hidden; border-radius: 22px; padding: 22px 20px; background: linear-gradient(135deg, #1e1b4b 0%, #4c1d95 45%, #7c3aed 100%); box-shadow: 0 24px 60px rgba(124,58,237,0.35), inset 0 1px 0 rgba(255,255,255,0.18); margin-bottom: 16px; }
        .sa-hero::before { content: ''; position: absolute; inset: -40% -10% auto auto; width: 260px; height: 260px; background: radial-gradient(circle, rgba(255,255,255,0.28) 0%, transparent 70%); pointer-events: none; }
        .sa-hero::after { content: ''; position: absolute; inset: auto auto -50% -10%; width: 220px; height: 220px; background: radial-gradient(circle, rgba(255,255,255,0.14) 0%, transparent 70%); pointer-events: none; }
        .sa-title { margin: 0; font-size: clamp(24px, 5vw, 34px); font-weight: 900; letter-spacing: -0.5px; color: #fff; line-height: 1.1; display: flex; align-items: center; gap: 10px; position: relative; z-index: 2; }
        .sa-sub { margin: 8px 0 0; font-size: 13.5px; color: rgba(255,255,255,0.85); line-height: 1.6; position: relative; z-index: 2; word-break: break-word; }
        .sa-chip { display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.24); color: #fff; padding: 6px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; backdrop-filter: blur(6px); margin-top: 10px; }
        .tab-bar { display: flex; gap: 8px; overflow-x: auto; padding: 6px; margin-bottom: 16px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
        .tab-bar::-webkit-scrollbar { display: none; }
        .tab-btn { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 7px; border: 1px solid transparent; background: transparent; color: #cbd5e1; padding: 10px 14px; border-radius: 13px; font-weight: 700; font-size: 13px; cursor: pointer; transition: all 0.18s ease; white-space: nowrap; font-family: inherit; }
        .tab-btn:hover { background: rgba(255,255,255,0.08); color: #fff; transform: translateY(-1px); }
        .tab-btn.on { background: linear-gradient(135deg, #7c3aed, #4f46e5); color: #fff; box-shadow: 0 10px 24px rgba(124,58,237,0.45); }
        .tab-dot { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; font-size: 11px; font-weight: 800; background: rgba(255,255,255,0.22); }
        .tab-btn.on .tab-dot { background: rgba(255,255,255,0.3); }
        .grid { display: grid; gap: 12px; }
        .kpi { position: relative; overflow: hidden; border-radius: 18px; padding: 16px; background: linear-gradient(160deg, #111c33, #0f172a); border: 1px solid rgba(255,255,255,0.08); box-shadow: 0 10px 30px rgba(2,6,23,0.55); transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease; }
        .kpi:hover { transform: translateY(-4px); box-shadow: 0 22px 44px rgba(2,6,23,0.7); border-color: rgba(124,58,237,0.55); }
        .kpi::after { content: ''; position: absolute; inset: 0 0 auto auto; width: 90px; height: 90px; background: radial-gradient(circle, rgba(124,58,237,0.25), transparent 70%); pointer-events: none; }
        .kpi small { display: block; font-size: 11.5px; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; color: #94a3b8; }
        .kpi h2 { margin: 6px 0 0; font-size: clamp(22px, 4vw, 30px); font-weight: 900; color: #f8fafc; line-height: 1.1; }
        .kpi .hint { font-size: 12px; color: #94a3b8; margin-top: 4px; }
        .kpi.green { background: linear-gradient(160deg, #052e16, #064e3b); border-color: rgba(16,185,129,0.35); }
        .kpi.green h2 { color: #34d399; }
        .kpi.red { background: linear-gradient(160deg, #3f0d0d, #450a0a); border-color: rgba(239,68,68,0.35); }
        .kpi.red h2 { color: #f87171; }
        .kpi.amber { background: linear-gradient(160deg, #3b2a05, #422006); border-color: rgba(245,158,11,0.35); }
        .kpi.amber h2 { color: #fbbf24; }
        .kpi.violet { background: linear-gradient(160deg, #1e1b4b, #2e1065); border-color: rgba(139,92,246,0.4); }
        .kpi.violet h2 { color: #c4b5fd; }
        .panel { background: linear-gradient(160deg, #0f172a, #111c33); border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; padding: 16px; box-shadow: 0 12px 34px rgba(2,6,23,0.55); }
        .panel h3 { margin: 0 0 10px; font-size: 16px; font-weight: 800; color: #f1f5f9; letter-spacing: -0.2px; }
        .panel p { color: #94a3b8; }
        .banner { border-radius: 16px; padding: 14px; margin-bottom: 12px; font-weight: 700; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; word-break: break-word; }
        .banner.dark { background: linear-gradient(135deg, #7c2d12, #9a3412); color: #fff; box-shadow: 0 14px 30px rgba(124,45,18,0.45); }
        .banner.red { background: linear-gradient(135deg, #b91c1c, #dc2626); color: #fff; box-shadow: 0 14px 30px rgba(185,28,28,0.45); }
        .banner.amber { background: linear-gradient(135deg, #b45309, #f59e0b); color: #fff; box-shadow: 0 14px 30px rgba(180,83,9,0.45); }
        .list-card { background: linear-gradient(160deg, #0f172a, #111c33); padding: 14px; border-radius: 16px; margin-bottom: 10px; border: 1px solid rgba(255,255,255,0.08); word-break: break-word; overflow-wrap: anywhere; transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease; }
        .list-card:hover { transform: translateY(-3px); box-shadow: 0 18px 40px rgba(2,6,23,0.65); border-color: rgba(124,58,237,0.45); }
        .input { width: 100%; padding: 11px 12px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.12); font-size: 14px; background: rgba(15,23,42,0.9); color: #f1f5f9; font-family: inherit; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
        .input::placeholder { color: #64748b; }
        .input:hover { border-color: rgba(255,255,255,0.24); }
        .input:focus { outline: none; border-color: #7c3aed; box-shadow: 0 0 0 3px rgba(124,58,237,0.3); background: rgba(15,23,42,1); }
        select.input option { background: #0f172a; color: #f1f5f9; }
        .btn { border: none; padding: 9px 13px; border-radius: 11px; font-weight: 800; cursor: pointer; font-size: 13px; white-space: nowrap; font-family: inherit; transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease; display: inline-flex; align-items: center; gap: 6px; }
        .btn:hover { filter: brightness(1.12); transform: translateY(-1px); box-shadow: 0 10px 22px rgba(0,0,0,0.35); }
        .btn:active { transform: scale(0.96); }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: none; }
        .btn.ghost { background: rgba(255,255,255,0.08); color: #e2e8f0; border: 1px solid rgba(255,255,255,0.14); }
        .btn.ghost:hover { background: rgba(255,255,255,0.14); }
        .btn.violet { background: linear-gradient(135deg, #7c3aed, #4f46e5); color: #fff; }
        .btn.green { background: linear-gradient(135deg, #059669, #16a34a); color: #fff; }
        .btn.red { background: linear-gradient(135deg, #dc2626, #b91c1c); color: #fff; }
        .btn.amber { background: linear-gradient(135deg, #d97706, #f59e0b); color: #fff; }
        .btn.blue { background: linear-gradient(135deg, #0284c7, #0ea5e9); color: #fff; }
        .btn.teal { background: linear-gradient(135deg, #0f766e, #14b8a6); color: #fff; }
        .btn.wa { background: linear-gradient(135deg, #16a34a, #25D366); color: #fff; }
        .btn.dark { background: #0f172a; color: #fff; border: 1px solid rgba(255,255,255,0.14); }
        .row-flex { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
        .row-between { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; align-items: center; }
        .pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 800; letter-spacing: 0.3px; }
        .pill.green { background: rgba(16,185,129,0.18); color: #6ee7b7; border: 1px solid rgba(16,185,129,0.35); }
        .pill.red { background: rgba(239,68,68,0.18); color: #fca5a5; border: 1px solid rgba(239,68,68,0.35); }
        .pill.amber { background: rgba(245,158,11,0.18); color: #fcd34d; border: 1px solid rgba(245,158,11,0.35); }
        .pill.violet { background: rgba(139,92,246,0.2); color: #c4b5fd; border: 1px solid rgba(139,92,246,0.4); }
        .pill.blue { background: rgba(14,165,233,0.18); color: #7dd3fc; border: 1px solid rgba(14,165,233,0.35); }
        .pill.slate { background: rgba(148,163,184,0.16); color: #cbd5e1; border: 1px solid rgba(148,163,184,0.3); }
        .section-label { font-size: 11.5px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: #7c3aed; margin: 4px 0 10px; }
        .divider { height: 1px; background: linear-gradient(90deg, transparent, rgba(124,58,237,0.6), transparent); margin: 14px 0; }
        @keyframes floaty { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
        @keyframes blink { 0%,100% { opacity: 1; } 50% { opacity: 0.6; } }
        @keyframes fadeSlide { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulseSoft { 0%,100% { box-shadow: 0 0 0 0 rgba(124,58,237,0.5); } 50% { box-shadow: 0 0 0 10px rgba(124,58,237,0); } }
        .floaty { display: inline-block; animation: floaty 3s ease-in-out infinite; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .fade { animation: fadeSlide 0.32s ease both; }
        .save-pulse { animation: pulseSoft 1.8s ease infinite; }
        details.guide { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 10px 12px; margin-top: 12px; }
        details.guide summary { cursor: pointer; font-weight: 800; font-size: 13px; color: #e2e8f0; }
        details.guide summary:hover { color: #c4b5fd; }
        details.guide p, details.guide div { color: #cbd5e1; }
        .grid-2 { display: grid; grid-template-columns: 1fr; gap: 12px; }
        .grid-3 { display: grid; grid-template-columns: 1fr; gap: 12px; }
        @media (min-width: 640px) { .grid-2 { grid-template-columns: 1fr 1fr; } .grid-3 { grid-template-columns: repeat(3, 1fr); } }
        @media (min-width: 768px) { .sa-wrap { padding: 20px; } .grid { grid-template-columns: repeat(3, 1fr); } }
        @media (min-width: 1024px) { .sa-wrap { padding: 26px; } .grid { grid-template-columns: repeat(4, 1fr); } .sa-hero { padding: 28px 26px; } }
        @media (max-width: 480px) { .sa-wrap { padding: 10px; } .kpi { padding: 13px; } .panel { padding: 13px; } .btn { padding: 8px 10px; font-size: 12px; } .tab-btn { padding: 8px 10px; font-size: 12px; } }
      `}</style>

      {/* ⭐ HERO */}
      <div className="sa-hero">
        <h1 className="sa-title"><span className="floaty">👑</span> Super Admin Panel</h1>
        <p className="sa-sub">Poora control ek jagah — Owners, Payments, Plans, Features, Maintenance, Backup sab kuch.</p>
        <div className="row-flex" style={{ marginTop: 12, position: 'relative', zIndex: 2 }}>
          <span className="sa-chip">🧑‍💻 {me?.full_name ? `${me.full_name}` : me?.email || '-'}</span>
          {me?.phone && <span className="sa-chip">📱 {me.phone}</span>}
          <span className="sa-chip">🟢 {globalMaint ? 'Global Maintenance ON' : 'System Online'}</span>
        </div>
      </div>

      {/* ⭐ BANNERS */}
      {globalMaint && (
        <div className="banner dark fade">
          <span>🛠️ GLOBAL MAINTENANCE ON — Sabki App band hai!</span>
          <button onClick={() => setTab('control')} className="btn ghost">🛠️ Control Khol</button>
        </div>
      )}
      {pendingPay > 0 && (
        <div className="banner red fade">
          <span>🔔 {pendingPay} Payment Pending Hai! Approve ya Reject karo.</span>
          <button onClick={() => setTab('pay')} className="btn ghost">💰 Payments Dekho</button>
        </div>
      )}
      {binaNumber > 0 && (
        <div className="banner amber blink fade">
          <span>📱 {binaNumber} aadmi ka Phone Number khaali hai{binaAddress > 0 ? ` aur ${binaAddress} ka Address khaali hai` : ''}!</span>
          <button onClick={() => { setTab('users'); setSearch('') }} className="btn ghost">👥 Users Dekho</button>
        </div>
      )}

      {/* ⭐ TABS */}
      <div className="tab-bar">
        {tabDefs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`tab-btn ${tab === t.key ? 'on' : ''}`}>
            <span>{t.icon}</span><span>{t.label}</span>
            {t.badge ? <span className="tab-dot">{t.badge}</span> : null}
          </button>
        ))}
        {viewOwner && (
          <button onClick={() => setTab('view')} className={`tab-btn ${tab === 'view' ? 'on' : ''}`}>
            <span>👁️</span><span className="hide-sm">{viewOwner.email.split('@')[0]} ki Dukaan</span>
          </button>
        )}
      </div>

      {/* ⭐ DASHBOARD */}
      {tab === 'dash' && (
        <div className="fade">
          {expiringSoon.length > 0 && (
            <div className="banner red" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 10 }}>
              <b>⚠️ {expiringSoon.length} Owner ka Plan 3 Din me Khatam hone wala hai — Abhi Notify karo!</b>
              {expiringSoon.map(u => {
                const days = Math.ceil((new Date(u.plan_expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                return (
                  <div key={u.id} style={{ background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 12, width: '100%' }}>
                    <div className="row-between">
                      <span style={{ wordBreak: 'break-word' }}><b>{u.full_name || u.email}</b> • {u.plan} • {days} Din bache • Expiry: {new Date(u.plan_expiry).toLocaleString('en-IN')}</span>
                      <span className="row-flex">
                        <button onClick={() => { setTab('notice'); setTarget(u.id); setTitle('⚠️ Plan Khatam Hone Wala Hai!'); setMsg(`Tera Plan ${days} Din me Khatam ho jayega - Abhi Renew karo nahi toh App band ho jayegi!`); setOffer('Renew karo - Plan On rakho!') }} className="btn ghost">📢 Notify</button>
                        <button onClick={() => extendPlan(u, 30)} className="btn green">+30 Din</button>
                        <button onClick={() => giveGrace(u)} className="btn violet">🎁 Grace</button>
                        <button onClick={() => openShop(u)} className="btn dark">👁️ Dekho</button>
                      </span>
                    </div>
                    {samparkDabba(u, true)}
                  </div>
                )
              })}
            </div>
          )}

          <div className="section-label">📊 Aaj Ka Hisaab</div>
          <div className="grid">
            <div className="kpi green"><small>💰 Total Kamai</small><h2>₹{totalRevenue}</h2><div className="hint">Aaj: ₹{todayRevenue}</div></div>
            <div className="kpi violet"><small>👥 Total Owners</small><h2>{owners.length}</h2><div className="hint">Aaj Naye: {newToday}</div></div>
            <div className="kpi"><small>🎉 Trial wale</small><h2>{trial}</h2><div className="hint">Free trial chal raha</div></div>
            <div className="kpi"><small>✅ Paid wale</small><h2>{paid}</h2><div className="hint">Active plan</div></div>
            <div className="kpi red"><small>🚫 Blocked</small><h2>{blocked}</h2><div className="hint">Band kiye hue</div></div>
            <div className="kpi amber"><small>⏳ Payment Pending</small><h2>{pendingPay}</h2><div className="hint">Approve karna hai</div></div>
            <div className={`kpi ${binaNumber > 0 ? 'amber' : 'green'}`}><small>📱 Number Khaali</small><h2>{binaNumber}</h2><div className="hint">{binaNumber > 0 ? 'Profile bharne ko bolo' : 'Sabka number hai ✅'}</div></div>
            <div className={`kpi ${binaAddress > 0 ? 'amber' : 'green'}`}><small>🏠 Address Khaali</small><h2>{binaAddress}</h2><div className="hint">{binaAddress > 0 ? 'Profile bharne ko bolo' : 'Sabka address hai ✅'}</div></div>
          </div>

          <div className="divider" />

          <div className="grid-2">
            <div className="panel">
              <h3>🏆 Top 10 Dukaan — Sabse Zyada Sale</h3>
              {topShops.length === 0 && <p style={{ fontSize: 13 }}>Abhi koi Bill wali Sale nahi hai!</p>}
              {topShops.map((s: any, i: number) => {
                const u = users.find(x => x.id === s.owner_id)
                return (
                  <div key={i} className="row-between" style={{ padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 13 }}>
                    <span style={{ wordBreak: 'break-word' }}><b style={{ color: '#c4b5fd' }}>#{i + 1}</b> {u?.full_name || u?.email || 'Unknown'}{u?.phone ? ` • 📱 ${u.phone}` : ''}{u?.city ? ` • 🏙️ ${u.city}` : ''}</span>
                    <b style={{ color: '#34d399', whiteSpace: 'nowrap' }}>₹{s.sale}</b>
                  </div>
                )
              })}
            </div>

            <div className="panel">
              <h3>🆕 Naye 10 Owners — Jaldi Payment lo!</h3>
              {owners.slice(0, 10).map(u => (
                <div key={u.id} style={{ padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 13 }}>
                  <div className="row-between">
                    <span style={{ wordBreak: 'break-word' }}><b>{u.full_name || u.email}</b> <span className="pill slate">{u.status}</span> <span style={{ color: '#64748b' }}>{new Date(u.created_at).toLocaleDateString('en-IN')}</span></span>
                    <span className="row-flex">
                      <button onClick={() => openShop(u)} className="btn blue">👁️ Dukaan</button>
                      <button onClick={() => extendPlan(u, 30)} className="btn green">+30 Din</button>
                      <button onClick={() => giveGrace(u)} className="btn violet">🎁 Grace</button>
                    </span>
                  </div>
                  {samparkDabba(u)}
                </div>
              ))}
            </div>
          </div>

          <button onClick={manualPayment} className="btn red" style={{ width: '100%', marginTop: 14, padding: 14, fontSize: 14, justifyContent: 'center' }}>💰 Manual Payment Add karo — Cash / UPI aaya toh</button>
        </div>
      )}

      {/* ⭐ PAYMENTS */}
      {tab === 'pay' && (
        <div className="fade">
          <div className="panel" style={{ marginBottom: 12 }}>
            <h3>💳 Meri UPI Aur Plan Ke Daam</h3>
            <p style={{ fontSize: 13, margin: '0 0 12px' }}>Yaha jo daaloge, wahi sab dukaan walon ke Payment page par dikhega. QR bhi isi UPI ka banega.</p>
            <div className="row-flex" style={{ marginBottom: 10 }}>
              <input value={paySet.pay_upi} onChange={e => setPaySet({ ...paySet, pay_upi: e.target.value })} placeholder="Meri UPI — jaise 9876543210@paytm" className="input" style={{ flex: 2, minWidth: 200 }} />
              <input value={paySet.pay_name} onChange={e => setPaySet({ ...paySet, pay_name: e.target.value })} placeholder="Naam — jaise BAHI KHATA" className="input" style={{ flex: 1, minWidth: 140 }} />
            </div>
            <div className="grid-3">
              {[1, 2, 3].map(n => (
                <div key={n} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 12 }}>
                  <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8, color: '#c4b5fd' }}>Plan {n}</div>
                  <input type="number" value={paySet[`plan${n}_price`]} onChange={e => setPaySet({ ...paySet, [`plan${n}_price`]: e.target.value })} placeholder="Daam ₹" className="input" style={{ marginBottom: 8 }} />
                  <input type="number" value={paySet[`plan${n}_days`]} onChange={e => setPaySet({ ...paySet, [`plan${n}_days`]: e.target.value })} placeholder="Din" className="input" style={{ marginBottom: 6 }} />
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>₹{paySet[`plan${n}_price`] || 0} / {paySet[`plan${n}_days`] || 0} Din</div>
                </div>
              ))}
            </div>
            <div className="row-flex" style={{ marginTop: 12 }}>
              <button onClick={savePaySettings} disabled={paySaving} className="btn green save-pulse">{paySaving ? '⏳ Save ho raha hai...' : '💾 Save Karo — Sabko Yahi Dikhega'}</button>
              {String(paySet.pay_upi || '').includes('@') && (
                <img alt="QR Namuna" width={92} height={92} style={{ borderRadius: 12, border: '1px solid rgba(255,255,255,0.2)', background: '#fff', padding: 4 }}
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=184x184&data=${encodeURIComponent(`upi://pay?pa=${String(paySet.pay_upi).trim()}&pn=${encodeURIComponent(paySet.pay_name || 'BAHI KHATA')}&am=${paySet.plan1_price || 999}&cu=INR`)}`} />
              )}
            </div>
            <p style={{ fontSize: 12, margin: '10px 0 0' }}>👆 Ye QR ka namuna hai, Plan 1 ke daam ke saath. Apne phone se scan karke dekh lo, paisa tumhare paas hi aana chahiye.</p>
            <details className="guide">
              <summary>📖 Guide — Ye kaise kaam karta hai?</summary>
              <div style={{ fontSize: 13, lineHeight: 1.8, marginTop: 8 }}>
                1. Apni asli UPI daalo, jaise <b>9876543210@paytm</b><br />
                2. Teeno plan ke daam aur din apni marzi se rakho<br />
                3. <b>Save</b> dabao, sab dukaan walon ko turant yahi dikhega<br />
                4. Daam badalne se <b>purane pending payment nahi badlenge</b>, wo purani rakam par hi rahenge<br />
                5. Kisi ko kuch din ki mohlat deni ho toh <b>👥 Users</b> me jaake <b>🎁 Grace</b> dabao.
              </div>
            </details>
          </div>

          <button onClick={manualPayment} className="btn green" style={{ width: '100%', marginBottom: 14, padding: 13, justifyContent: 'center' }}>➕ Manual Payment Add karo</button>

          {payments.length === 0 && <div className="panel" style={{ textAlign: 'center' }}><p style={{ margin: 0 }}>Abhi koi Payment nahi aaya — Owner ko bol Payment karke UTR bheje</p></div>}

          {payments.map(p => {
            const photo = photoLink(p.utr)
            const proof = proofText(p.utr)
            const payer = users.find((x: any) => x.id === p.owner_id)
            return (
              <div key={p.id} className="list-card" style={{ border: p.status === 'pending' ? '2px solid rgba(245,158,11,0.6)' : '1px solid rgba(255,255,255,0.08)' }}>
                <div className="row-between">
                  <b style={{ wordBreak: 'break-word', fontSize: 15 }}>{payer?.full_name || p.owner_email} — ₹{p.amount}</b>
                  <span className={`pill ${p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}`}>{p.status.toUpperCase()}</span>
                </div>
                <div style={{ fontSize: 12.5, color: '#94a3b8', marginTop: 4 }}>{p.method} • {p.days} Din • {new Date(p.created_at).toLocaleString('en-IN')}</div>
                {payer && samparkDabba(payer)}
                <div style={{ marginTop: 8, fontSize: 13, background: 'rgba(255,255,255,0.05)', padding: '8px 10px', borderRadius: 10 }}>
                  {p.method === 'Cash' ? '🧾 ' : '🔢 UTR: '}<b>{proof || (photo ? 'Receipt Photo neeche hai' : '-')}</b>
                </div>
                {photo && (
                  <div style={{ marginTop: 10 }}>
                    <a href={photo} target="_blank" rel="noreferrer" style={{ display: 'block' }}>
                      <img src={photo} alt="Receipt Photo" loading="lazy" style={{ width: '100%', maxWidth: 420, maxHeight: 420, objectFit: 'contain', borderRadius: 12, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(255,255,255,0.04)', display: 'block' }} />
                    </a>
                    <div className="row-flex" style={{ marginTop: 8 }}>
                      <a href={photo} target="_blank" rel="noreferrer" className="btn violet">📸 Badi Photo Dekho</a>
                      <button onClick={async () => { try { await navigator.clipboard.writeText(photo); alert('✅ Photo ka Link Copy ho gaya!') } catch { alert(photo) } }} className="btn ghost">📋 Link Copy Karo</button>
                    </div>
                    <p style={{ fontSize: 11, color: '#64748b', margin: '6px 0 0', wordBreak: 'break-all' }}>{photo}</p>
                  </div>
                )}
                {p.status === 'pending' && (
                  <div className="row-flex" style={{ marginTop: 10 }}>
                    <button onClick={() => approvePayment(p)} disabled={busy} className="btn green">✅ Approve — Plan On karo</button>
                    <button onClick={() => rejectPayment(p)} disabled={busy} className="btn red">❌ Reject</button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ⭐ USERS */}
      {tab === 'users' && (
        <div className="fade">
          <div className="panel" style={{ marginBottom: 12 }}>
            <div className="row-flex">
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Naam, Email, Number ya Sheher se dhoondo..." className="input" style={{ flex: 1, minWidth: 180 }} />
              <select value={filter} onChange={e => setFilter(e.target.value)} className="input" style={{ width: 'auto', minWidth: 140 }}>
                <option value="all">Sab</option><option value="owner">Owner</option><option value="manager">Manager</option><option value="staff">Staff</option><option value="super_admin">Super Admin</option>
              </select>
              <button onClick={addUser} className="btn green">➕ Add User</button>
            </div>
            <p style={{ fontSize: 12.5, margin: '10px 0 0', color: '#94a3b8' }}>
              {filtered.length} aadmi dikh raha hai • 📱 {binaNumber} ka number khaali • 🏠 {binaAddress} ka address khaali
            </p>
          </div>

          {filtered.length === 0 && <div className="panel" style={{ textAlign: 'center' }}><p style={{ margin: 0 }}>Koi nahi mila. Naam, email, number ya sheher badal ke dekho.</p></div>}

          {filtered.map(u => (
            <div key={u.id} className="list-card" style={{ border: u.status === 'blocked' ? '2px solid rgba(239,68,68,0.6)' : u.plan === 'grace' ? '2px solid rgba(139,92,246,0.6)' : !u.phone ? '2px solid rgba(245,158,11,0.6)' : '1px solid rgba(255,255,255,0.08)' }}>
              <div className="row-between">
                <b style={{ wordBreak: 'break-word', fontSize: 15 }}>{u.full_name || u.email}</b>
                <span className={`pill ${u.role === 'super_admin' ? 'violet' : u.plan === 'grace' ? 'violet' : u.role === 'owner' ? 'amber' : 'blue'}`}>
                  {u.role.toUpperCase()} • {u.plan === 'grace' ? '🎁 GRACE' : u.status}
                </span>
              </div>
              {samparkDabba(u)}
              <p style={{ fontSize: 12, color: '#94a3b8', margin: '10px 0' }}>Plan: {u.plan} • Expiry: {u.plan_expiry ? new Date(u.plan_expiry).toLocaleString('en-IN') : '-'} • Joined: {new Date(u.created_at).toLocaleDateString('en-IN')}{u.maintenance ? ' • 🛠️ MAINTENANCE ON' : ''}</p>
              <div className="row-flex">
                <button onClick={() => openShop(u)} className="btn blue">👁️ Dukaan Dekho</button>
                <select value={u.role} onChange={e => changeRole(u, e.target.value)} className="input" style={{ width: 'auto', padding: '7px 9px', fontSize: 12.5 }}>
                  <option value="owner">👑 Owner</option><option value="manager">👔 Manager</option><option value="staff">👷 Staff</option><option value="super_admin">👑 Super Admin</option>
                </select>
                <button onClick={() => toggleBlock(u)} className={`btn ${u.status === 'blocked' ? 'green' : 'amber'}`}>{u.status === 'blocked' ? '✅ Unblock' : '🚫 Block'}</button>
                <button onClick={() => extendPlan(u, 30)} className="btn blue">+30 Din</button>
                <button onClick={() => giveGrace(u)} className="btn violet">🎁 Grace</button>
                <button onClick={() => setOwnerPhone(u)} className="btn wa">📱 Number Daalo / Badlo</button>
                <button onClick={() => { setControlOwner(u); setTab('control') }} className="btn violet">🛠️ Control</button>
                <button onClick={() => downloadBackup(u)} disabled={busy} className="btn teal">⬇️ Backup</button>
                <button onClick={() => permanentDelete(u)} disabled={busy} className="btn red">🗑️ Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ⭐ NOTICE */}
      {tab === 'notice' && (
        <div className="fade">
          <div className="panel">
            <h3>📢 Notice / Payment Reminder / Offer + Timer</h3>
            <div className="grid-2" style={{ marginBottom: 10 }}>
              <select value={target} onChange={e => setTarget(e.target.value)} className="input">
                <option value="all">🌍 SAB ko</option>
                {owners.map(u => <option key={u.id} value={u.id}>👤 {u.full_name ? `${u.full_name} — ` : ''}{u.email}{u.phone ? ` — 📱 ${u.phone}` : ''}</option>)}
              </select>
              <select value={hours} onChange={e => setHours(e.target.value)} className="input">
                <option value="1">⏰ 1 Ghanta</option><option value="6">⏰ 6 Ghante</option><option value="12">⏰ 12 Ghante</option><option value="24">⏰ 24 Ghante</option><option value="72">⏰ 3 Din</option><option value="168">⏰ 7 Din</option><option value="720">⏰ 30 Din</option>
              </select>
            </div>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title — jaise: Payment Reminder" className="input" style={{ marginBottom: 8 }} />
            <input value={msg} onChange={e => setMsg(e.target.value)} placeholder="Message" className="input" style={{ marginBottom: 8 }} />
            <input value={offer} onChange={e => setOffer(e.target.value)} placeholder="Offer — jaise: 20% OFF — Code DIWALI20" className="input" style={{ marginBottom: 10 }} />
            <button onClick={sendNotice} className="btn red" style={{ width: '100%', justifyContent: 'center', padding: 13 }}>📢 Bhejo</button>

            <div className="divider" />
            <div className="section-label">📨 Bheje Hue Notices</div>
            {notices.length === 0 && <p style={{ fontSize: 13 }}>Abhi koi notice nahi bheja.</p>}
            {notices.map(n => {
              const kisko = users.find((x: any) => x.id === n.owner_id)
              return (
                <div key={n.id} className="row-between" style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', padding: 11, borderRadius: 12, marginTop: 8 }}>
                  <span style={{ fontSize: 13, wordBreak: 'break-word', color: '#fcd34d' }}>
                    <b>{n.title}</b> — {n.message} {n.offer ? `• 🎁 ${n.offer}` : ''} • To: {n.is_global ? 'SAB' : (kisko ? `${kisko.full_name || kisko.email}${kisko.phone ? ` — 📱 ${kisko.phone}` : ''}` : n.owner_id)} • Exp: {new Date(n.expires_at).toLocaleString('en-IN')}
                  </span>
                  <button onClick={async () => { if (confirm('Hatana hai?')) { await supabase.from('admin_notices').delete().eq('id', n.id); load() } }} className="btn dark">✕</button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ⭐ LOGS */}
      {tab === 'logs' && (
        <div className="fade">
          <div className="panel">
            <h3>📜 Activity Log — Kaun Kab Kya Kiya — Last 100</h3>
            <input value={logSearch} onChange={e => setLogSearch(e.target.value)} placeholder="🔍 Email / Action se dhoondo — jaise: Bill, Delete, Block..." className="input" style={{ marginBottom: 12 }} />
            {filteredLogs.length === 0 && <p style={{ fontSize: 13 }}>Abhi koi Log nahi hai.</p>}
            {filteredLogs.map((l: any) => {
              const banda = users.find((x: any) => x.id === l.user_id || x.email === l.user_email)
              return (
                <div key={l.id} className="row-between" style={{ padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 13 }}>
                  <span style={{ wordBreak: 'break-word' }}><b style={{ color: '#c4b5fd' }}>{banda?.full_name || l.user_email}</b>{banda?.phone ? ` • 📱 ${banda.phone}` : ''} — {l.action} — {l.detail || ''}</span>
                  <span style={{ color: '#64748b', whiteSpace: 'nowrap' }}>{new Date(l.created_at).toLocaleString('en-IN')}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ⭐ CONTROL */}
      {tab === 'control' && (
        <div className="fade">
          <div className="panel" style={{ border: globalMaint ? '1px solid rgba(239,68,68,0.5)' : '1px solid rgba(255,255,255,0.08)', marginBottom: 12 }}>
            <h3>🛠️ Global Maintenance Mode</h3>
            <p style={{ fontSize: 13, margin: '0 0 10px' }}>1 Button dabaye — Super Admin ko chhod ke sabki App band. Owner ko neeche wala message dikhega.</p>
            <input value={globalMaintMsg} onChange={e => setGlobalMaintMsg(e.target.value)} placeholder="Abhi Update chal raha hai — 10 Min baad aao" className="input" style={{ marginBottom: 10 }} />
            <div className="row-flex">
              <button onClick={toggleGlobalMaintenance} className={`btn ${globalMaint ? 'green' : 'red'}`}>{globalMaint ? '✅ Sabki App CHALU Karo' : '🛠️ Sabki App BAND Karo'}</button>
              <button onClick={saveGlobalMaintMsg} className="btn dark">💾 Message Save</button>
              <span className={`pill ${globalMaint ? 'red' : 'green'}`}>{globalMaint ? '🔴 ABHI BAND HAI' : '🟢 ABHI CHALU HAI'}</span>
            </div>
          </div>

          <div className="panel" style={{ marginBottom: 12 }}>
            <h3>📲 Auto WhatsApp — Sabko Ek Saath</h3>
            <p style={{ fontSize: 13, margin: '0 0 10px' }}>Message likho, kisko bhejna hai chuno, button dabao. Har Owner ka WhatsApp khulega, Send dabana padega. Number pehle Owner ka, nahi hai toh uski Dukaan wala apne aap uth jayega.</p>
            <select value={waTarget} onChange={e => setWaTarget(e.target.value)} className="input" style={{ marginBottom: 8 }}>
              <option value="all">🌍 Sab Owners ({owners.length})</option>
              <option value="trial">🎉 Sirf Trial wale ({owners.filter(u => u.status === 'trial').length})</option>
              <option value="paid">✅ Sirf Paid wale ({owners.filter(u => u.status === 'active').length})</option>
              <option value="expiring">⚠️ Plan khatam hone wale ({expiringSoon.length})</option>
            </select>
            <textarea value={waMsg} onChange={e => setWaMsg(e.target.value)} rows={3} className="input" style={{ marginBottom: 8 }} placeholder="Naya Feature aa gaya!" />
            <p style={{ fontSize: 12, margin: '0 0 8px', color: '#94a3b8' }}>Phone wale: {waList().filter(u => waNumber(u).length >= 12).length} / {waList().length} Owner</p>
            <div className="row-flex">
              <button onClick={sendWhatsAppAll} className="btn wa">📲 Sabko WhatsApp Bhejo</button>
              <button onClick={copyWaNumbers} className="btn dark">📋 Numbers Copy Karo</button>
            </div>
          </div>

          <div className="panel" style={{ marginBottom: 12 }}>
            <h3>🎛️ Ek Owner Ka Control</h3>
            <p style={{ fontSize: 13, margin: '0 0 10px' }}>Owner chuno — uski App band karo, Feature On/Off karo, Backup lo ya Restore karo.</p>
            <select value={controlOwner?.id || ''} onChange={e => setControlOwner(users.find(u => u.id === e.target.value) || null)} className="input" style={{ marginBottom: 12 }}>
              <option value="">— Owner Chuno —</option>
              {owners.map(u => <option key={u.id} value={u.id}>{u.full_name ? `${u.full_name} — ` : ''}{u.email} — {u.status} — {u.plan}{u.phone ? ` — 📱 ${u.phone}` : ' — 📱 Number khaali'}{u.maintenance ? ' — 🛠️ BAND' : ''}</option>)}
            </select>
            {!controlOwner && <p style={{ fontSize: 13, textAlign: 'center', color: '#64748b' }}>Upar se Owner chuno, fir uska pura control yaha dikhega.</p>}
            {controlOwner && (
              <div>
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: 12, borderRadius: 12, marginBottom: 14 }}>
                  <div className="row-between">
                    <b style={{ wordBreak: 'break-word', fontSize: 15 }}>{controlOwner.full_name || controlOwner.email}</b>
                    <span className="pill slate">{controlOwner.status} • {controlOwner.plan}</span>
                  </div>
                  {samparkDabba(controlOwner)}
                </div>
                <div className="section-label">🛠️ Is Owner Ki App</div>
                <div className="row-flex" style={{ marginBottom: 16 }}>
                  <button onClick={() => toggleOwnerMaintenance(controlOwner)} className={`btn ${controlOwner.maintenance ? 'green' : 'red'}`}>{controlOwner.maintenance ? '✅ App CHALU Karo' : '🛠️ App BAND Karo'}</button>
                  <button onClick={() => setOwnerPhone(controlOwner)} className="btn wa">📞 WhatsApp Number Daalo</button>
                  <button onClick={() => giveGrace(controlOwner)} className="btn violet">🎁 Grace Do</button>
                </div>
                <div className="section-label">🎛️ Feature On / Off</div>
                <div className="row-flex" style={{ marginBottom: 10 }}>
                  {featureList.map(f => {
                    const on = getFeatures(controlOwner)[f.key]
                    return <button key={f.key} onClick={() => toggleFeature(controlOwner, f.key)} className={`btn ${on ? 'green' : 'red'}`}>{f.label} {on ? '✅ ON' : '❌ OFF'}</button>
                  })}
                </div>
                <div className="row-flex" style={{ marginBottom: 16 }}>
                  <button onClick={() => applyPlanFeatures(controlOwner, 'free')} className="btn amber">🎉 Free Plan Lagao</button>
                  <button onClick={() => applyPlanFeatures(controlOwner, 'paid')} className="btn dark">👑 Paid Plan Lagao</button>
                </div>
                <div className="section-label">💾 Backup / Restore</div>
                <div className="row-flex">
                  <button onClick={() => downloadBackup(controlOwner)} disabled={busy} className="btn teal">⬇️ Poora Backup Download Karo</button>
                  <label className="btn violet" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    ⬆️ Backup Restore Karo
                    <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) restoreBackup(controlOwner, f); e.target.value = '' }} />
                  </label>
                </div>
                <p style={{ fontSize: 12, marginTop: 8, color: '#94a3b8' }}>Backup me Shops, Products, Customers, Ledger, Payments, Expenses, Stock Valuations, Transfers — sab aayega, Owner ka naam, number aur address bhi.</p>
              </div>
            )}
          </div>

          <div className="panel">
            <h3>👥 Sab Owners — Jaldi Control</h3>
            {owners.map(u => (
              <div key={u.id} style={{ padding: '11px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 13 }}>
                <div className="row-between">
                  <span style={{ wordBreak: 'break-word' }}>
                    <b>{u.full_name || u.email}</b>{' '}
                    <span className={`pill ${u.maintenance ? 'red' : 'green'}`}>{u.maintenance ? '🛠️ BAND' : '🟢 CHALU'}</span>{' '}
                    {u.plan === 'grace' && <span className="pill violet">🎁 GRACE</span>}
                  </span>
                  <span className="row-flex">
                    <button onClick={() => toggleOwnerMaintenance(u)} className={`btn ${u.maintenance ? 'green' : 'red'}`}>{u.maintenance ? 'Chalu' : 'Band'}</button>
                    <button onClick={() => giveGrace(u)} className="btn violet">🎁 Grace</button>
                    <button onClick={() => downloadBackup(u)} className="btn teal">⬇️ Backup</button>
                    <button onClick={() => setControlOwner(u)} className="btn violet">🎛️ Feature</button>
                  </span>
                </div>
                {samparkDabba(u)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ⭐ VIEW OWNER */}
      {tab === 'view' && viewOwner && (
        <div className="fade">
          <div className="panel" style={{ background: 'linear-gradient(135deg, #1e1b4b, #312e81)', border: '1px solid rgba(139,92,246,0.4)', marginBottom: 12 }}>
            <h2 style={{ margin: '0 0 4px', fontSize: 'clamp(19px, 4vw, 26px)', color: '#fff' }}>👁️ Tu dekh raha hai: {viewOwner.full_name || viewOwner.email}</h2>
            <p style={{ margin: 0, fontSize: 13, color: '#c4b5fd' }}>⚠️ Tu sirf dekh raha hai — Kuch badal nahi raha — Owner ka Password nahi chahiye!</p>
            {samparkDabba(viewOwner, true)}
            <p style={{ margin: '10px 0 0', fontSize: 13, wordBreak: 'break-word', color: '#e2e8f0' }}>Shops: {viewData.shops.map((s: any) => s.shop_name || s.name).join(', ') || 'Koi Shop nahi'}</p>
            <div className="row-flex" style={{ marginTop: 12 }}>
              <select value={selectedShopId} onChange={e => setSelectedShopId(e.target.value)} className="input" style={{ flex: 1, minWidth: 200 }}>
                <option value="">— Kaunsi Shop me Ghusna hai? —</option>
                {viewData.shops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name || s.name}</option>)}
              </select>
              <button onClick={enterShop} className="btn red">🚀 Dukaan me Ghuso</button>
            </div>
          </div>
          {debugMsg && (
            <div className="panel" style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', fontSize: 12, lineHeight: 1.7, wordBreak: 'break-word', marginBottom: 12 }}>
              <b style={{ color: '#fcd34d' }}>🔍 Debug — Kyu 0 Dikh Raha Hai?</b><br />{debugMsg}
            </div>
          )}
          <div className="grid" style={{ marginBottom: 12 }}>
            <div className="kpi green"><small>💰 Total Sale</small><h2>₹{viewStats.sale}</h2></div>
            <div className="kpi red"><small>🔴 Pending</small><h2>₹{viewStats.pending}</h2></div>
            <div className="kpi"><small>📦 Stock Items</small><h2>{viewStats.products}</h2></div>
            <div className="kpi"><small>👥 Customers</small><h2>{viewStats.customers}</h2></div>
          </div>
          <div className="grid-2">
            <div className="panel">
              <h3>📦 Iske Top Stock — 10</h3>
              {viewData.products.slice(0, 10).map((p: any) => <div key={p.id} className="row-between" style={{ padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 13 }}><span style={{ wordBreak: 'break-word' }}>{p.name}</span><span style={{ whiteSpace: 'nowrap', color: '#94a3b8' }}>Stock: {p.stock} • ₹{p.price}</span></div>)}
              {viewData.products.length === 0 && <p style={{ fontSize: 13 }}>Koi Stock nahi hai!</p>}
            </div>
            <div className="panel">
              <h3>👥 Iske Top Customers — 10</h3>
              {viewData.customers.slice(0, 10).map((c: any) => {
                const rows = viewData.ledger.filter((x: any) => x.customer_id === c.id)
                const uu = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
                const isUpiBill = (x: any) => x.type === 'jama' && (x.note || '').toLowerCase().includes('bill') && (x.note || '').toLowerCase().includes('upi')
                const isCashBill = (x: any) => x.type === 'jama' && (x.note || '').toLowerCase().includes('bill') && !(x.note || '').toLowerCase().includes('upi')
                const jj = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
                const baki = uu - jj
                return <div key={c.id} className="row-between" style={{ padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 13 }}><span style={{ wordBreak: 'break-word' }}>{c.name} • {c.phone}</span><span style={{ color: baki > 0 ? '#f87171' : '#34d399', fontWeight: 800, whiteSpace: 'nowrap' }}>Baki: ₹{baki}</span></div>
              })}
              {viewData.customers.length === 0 && <p style={{ fontSize: 13 }}>Koi Customer nahi hai!</p>}
            </div>
          </div>
          <div className="panel" style={{ marginTop: 12 }}>
            <h3>📒 Last 10 Ledger Entries</h3>
            {viewData.ledger.slice(-10).reverse().map((l: any) => <div key={l.id} className="row-between" style={{ padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 13 }}><span style={{ wordBreak: 'break-word' }}>{l.type} — {l.note}</span><span style={{ whiteSpace: 'nowrap', color: '#94a3b8' }}>₹{l.amount} • {new Date(l.created_at).toLocaleDateString('en-IN')}</span></div>)}
          </div>
        </div>
      )}

      {/* ⭐ GUIDE */}
      <details className="guide" style={{ marginTop: 18 }}>
        <summary>📖 Super Admin Guide — Number, Email Aur Address Kaha Dikhega?</summary>
        <div style={{ fontSize: 13.5, lineHeight: 1.85, marginTop: 10 }}>
          1. <b>📊 Live Dashboard</b> par upar peeli patti batayegi kitno ka number aur address khaali hai. Neeche do dabbe bhi hai, <b>📱 Number Khaali</b> aur <b>🏠 Address Khaali</b>.<br />
          2. Plan khatam hone walon aur naye Owner ke neeche unka <b>naam, number, email aur poora address</b> dikhega, <b>📞 Call</b> aur <b>💬 WhatsApp</b> button ke saath.<br />
          3. <b>👥 Users</b> me sabka dikhega, Owner, Manager, Staff, sabka. Jiska number khaali hai uske dabbe par peeli kinari lagegi.<br />
          4. Search me <b>naam, email, number, sheher, rajya ya PIN code</b> likh ke dhoondh sakte ho.<br />
          5. Kisi ka number tum khud daalna chaho toh <b>📱 Number Daalo / Badlo</b> dabao. Number poora 10 ank ka hona chahiye aur <b>ek number sirf ek aadmi ka</b> hoga.<br />
          6. Profile me number khaali hai par dukaan par number hai, toh wahi dikhega aur saath me likha aayega <b>Dukaan wala number, Profile khaali hai</b>.<br />
          7. <b>💰 Payments</b> me jisne paise bheje uska number aur address bhi dikhega, taaki receipt dekh ke turant baat kar sako.<br />
          8. <b>🛠️ Control</b> me Owner chunte hi uska number aur address dikh jayega.<br />
          9. Backup file me bhi Owner ka naam, number aur address jayega.<br />
          10. Ye jaankari <b>sirf tumhe</b> dikhti hai. Owner ko sirf apne staff ka dikhta hai, Manager aur Staff ko sirf apna.
        </div>
      </details>
    </div>
  )
}
