'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { checkPlan, startImpersonate } from '../../lib/shop'
import { istDate } from '../../lib/ist'
import { deleteShopForeverSuper } from '../../lib/backup'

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
  const [topShops, setTopShops] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [logSearch, setLogSearch] = useState('')
  const [selectedShopId, setSelectedShopId] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [loading, setLoading] = useState(true)
  const [debugMsg, setDebugMsg] = useState('')
  const [globalMaint, setGlobalMaint] = useState(false)
  const [globalMaintMsg, setGlobalMaintMsg] = useState('Abhi Update chal raha hai - 10 Min baad aao')
  const [ownerDelete, setOwnerDelete] = useState(false)
  const [controlOwner, setControlOwner] = useState<any>(null)
  const [waMsg, setWaMsg] = useState('Namaste! Bahi-Khata me Naya Feature aa gaya hai! App khol ke dekho 🙏')
  const [waTarget, setWaTarget] = useState('all')
  const [shopPhones, setShopPhones] = useState<any>({})
  const [allShopsList, setAllShopsList] = useState<any[]>([])
  const [paySet, setPaySet] = useState<any>({ pay_upi: '', pay_name: '', plan1_price: 999, plan1_days: 30, plan2_price: 2499, plan2_days: 90, plan3_price: 7999, plan3_days: 365 })
  const [paySaving, setPaySaving] = useState(false)
  const [showAllUsers, setShowAllUsers] = useState(false)
  const [showAllPay, setShowAllPay] = useState(false)
  const [showBell, setShowBell] = useState(false)
  const [bellSeen, setBellSeen] = useState('')
  useEffect(() => {
    const s = localStorage.getItem('bellSeen') || new Date().toISOString()
    localStorage.setItem('bellSeen', s)
    setBellSeen(s)
  }, [])

  function lock() { if (busyRef.current) return false; busyRef.current = true; setBusy(true); return true }
  function unlock() { busyRef.current = false; setBusy(false) }

  async function logAdmin(action: string, detail: string = '') {
    try { await supabase.from('activity_logs').insert({ user_id: me?.id || null, user_email: me?.email || 'super_admin', shop_id: null, action, detail }) } catch (e) { }
  }

  const JARURI = ['Dukaan Trash Me Bheji', 'Dukaan Trash Se Wapas Laayi', 'Dukaan Restore Ki', 'Dukaan Hamesha Ke Liye Delete', 'Backup Liya']
  const jaruriLogs = logs.filter((l: any) => JARURI.includes(l.action) && l.user_id !== me?.id)
  const nayiKhabar = jaruriLogs.filter((l: any) => bellSeen && l.created_at > bellSeen).length

  function bellPadhLi() {
    const ab = new Date().toISOString()
    localStorage.setItem('bellSeen', ab)
    setBellSeen(ab)
    window.dispatchEvent(new Event('bellSeenBadla'))
  }

  async function deleteLog(l: any) {
    if (!confirm(`Ye entry hata du?\n\n${l.user_email} — ${l.action}`)) return
    const { error } = await supabase.from('activity_logs').delete().eq('id', l.id)
    if (error) return alert('Nahi hati: ' + error.message)
    setLogs(logs.filter((x: any) => x.id !== l.id))
  }

  async function upd(table: string, values: any, id: string) {
    const { error } = await supabase.from(table).update(values).eq('id', id)
    if (error) { alert('Nahi hua: ' + error.message); return false }
    return true
  }

  async function load() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/login'; return }
      const chk = await checkPlan()
      const myProfile = (chk as any).profile
      setMe(myProfile)
      if (myProfile?.role !== 'super_admin') { alert('🚫 Tu Super Admin nahi hai!'); window.location.href = '/'; return }

      const [u, p, n, lg, set1, allShops, top] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(1000),
        supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('admin_notices').select('*').order('created_at', { ascending: false }).limit(100),
        supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('app_settings').select('*').eq('id', 1).single(),
        supabase.from('shops').select('id, owner_id, phone, shop_name, shop_type, address, deleted_at').order('created_at', { ascending: true }).limit(2000),
        supabase.rpc('admin_top_shops', { p_limit: 10 }),
      ])

      setUsers(u.data || [])
      setPayments(p.data || [])
      setNotices(n.data || [])
      setLogs(lg.data || [])
      if (top.error) console.error('admin_top_shops RPC error:', top.error.message)
      setTopShops((top.data || []).map((t: any) => ({
        owner_id: t.owner_id || t.owner,
        sale: Number(t.sale || t.total_sale || 0),
      })))

      const s = set1.data
      if (s) {
        setGlobalMaint(!!s.maintenance)
        setOwnerDelete(!!s.owner_delete_forever)
        setGlobalMaintMsg(s.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao')
        setPaySet({ pay_upi: s.pay_upi || '', pay_name: s.pay_name || '', plan1_price: s.plan1_price ?? 999, plan1_days: s.plan1_days ?? 30, plan2_price: s.plan2_price ?? 2499, plan2_days: s.plan2_days ?? 90, plan3_price: s.plan3_price ?? 7999, plan3_days: s.plan3_days ?? 365 })
      }

      const map: any = {}
      ;(allShops.data || []).forEach((sh: any) => {
        const ph = String(sh.phone || '').replace(/\D/g, '')
        if (sh.owner_id && ph.length >= 10 && !map[sh.owner_id]) map[sh.owner_id] = sh.phone
      })
      setShopPhones(map)
      setAllShopsList(allShops.data || [])
    } catch (e: any) {
      alert('Load fail: ' + (e?.message || 'Unknown error'))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const today = istDate(new Date())
  const owners = users.filter(u => u.role === 'owner')
  const trial = owners.filter(u => u.status === 'trial' && u.plan !== 'grace').length
  const paid = owners.filter(u => u.status === 'active').length
  const blocked = users.filter(u => u.status === 'blocked').length
  const newToday = owners.filter(u => u.created_at && istDate(u.created_at) === today).length
  const totalRevenue = payments.filter(p => p.status === 'approved').reduce((a, b) => a + Number(b.amount || 0), 0)
  const todayRevenue = payments.filter(p => p.status === 'approved' && p.created_at && istDate(p.created_at) === today).reduce((a, b) => a + Number(b.amount || 0), 0)
  const pendingPay = payments.filter(p => p.status === 'pending').length
  const binaNumber = users.filter(u => u.role !== 'super_admin' && !u.phone).length
  const binaAddress = users.filter(u => u.role !== 'super_admin' && !u.address && !u.city).length
  const expiringSoon = owners.filter(u => {
    if (!u.plan_expiry) return false
    const diff = new Date(u.plan_expiry).getTime() - Date.now()
    return diff > 0 && Math.ceil(diff / (1000 * 60 * 60 * 24)) <= 3
  })

  function calcNewExpiry(oldExpiry: any, days: number) {
    const base = Math.max(oldExpiry ? new Date(oldExpiry).getTime() : 0, Date.now())
    return new Date(base + Number(days) * 24 * 60 * 60 * 1000).toISOString()
  }
  function photoLink(text: string) { const m = String(text || '').match(/https?:\/\/\S+/); return m ? m[0] : '' }
  function proofText(text: string) {
    return String(text || '').replace(/Photo:\s*https?:\/\/\S+/g, '').replace(/https?:\/\/\S+/g, '').replace(/\|\s*$/g, '').replace(/^\s*\|/g, '').trim()
  }
  function pooraAddress(u: any) { return [u?.address, u?.city, u?.state, u?.pincode].filter(Boolean).join(', ') }
  const isBill = (x: any) => (x.note || '').toLowerCase().includes('bill')
  const isCashUpiBill = (x: any) => x.type === 'jama' && isBill(x)

  async function decidePayment(p: any, approve: boolean) {
    if (approve && !confirm(`${p.owner_email} ka ₹${p.amount} Approve karna hai? ${p.days} Din Plan On ho jayega!`)) return
    if (!approve && !confirm('Reject karna hai?')) return
    if (!lock()) return
    const { error } = await supabase.rpc('admin_decide_payment', { p_payment_id: p.id, p_approve: approve })
    unlock()
    if (error) return alert('Nahi hua: ' + error.message)
    await logAdmin(approve ? 'Payment Approve' : 'Payment Reject', `${p.owner_email} - ₹${p.amount}${approve ? ` - ${p.days} Din` : ''}`)
    if (approve) alert('✅ Payment Approve - Plan On ho gaya! Bache hue Din bhi Bach gaye!')
    load()
  }

  async function manualPayment() {
    const email = prompt('Kis Owner ka Payment hai? Email daalo:'); if (!email) return
    const u = users.find(x => x.email?.toLowerCase() === email.trim().toLowerCase())
    if (!u) return alert('Owner nahi mila! Email sahi likho.')
    const amt = prompt('Kitne Rupaye aaye?', String(paySet.plan1_price || 999)); if (!amt) return
    const days = prompt('Kitne Din ka Plan?', String(paySet.plan1_days || 30)); if (!days) return
    const amtNum = Number(amt), daysNum = Number(days)
    if (isNaN(amtNum) || amtNum <= 0) return alert('⚠️ Sahi rakam daalo (0 se bada number)!')
    if (isNaN(daysNum) || daysNum <= 0 || daysNum > 3650) return alert('⚠️ Sahi din daalo (1 se 3650)!')
    const utr = prompt('UTR / Cash / Note daalo:', 'Cash')
    if (!lock()) return
    const { error } = await supabase.rpc('admin_manual_payment', { p_owner_id: u.id, p_amount: amtNum, p_days: daysNum, p_note: utr || 'Cash' })
    unlock()
    if (error) return alert('Manual Payment nahi hua: ' + error.message + '\n\nSQL chalaya tha?')
    await logAdmin('Manual Payment', `${u.email} - ₹${amtNum} - ${daysNum} Din`)
    alert('✅ Manual Payment Add ho gaya - Plan On!'); load()
  }
  async function openShop(u: any) {
    setViewOwner(u); setTab('view'); setSelectedShopId('')
    setDebugMsg('Loading... - ' + u.email + ' ka Data dhoondh raha hu...')
    const { data: led1, error: ledErr } = await supabase.from('ledger').select('*').eq('owner_id', u.id).order('created_at', { ascending: true }).limit(10000)
    const led: any[] = led1 || []
    const ledgerShopIds = [...new Set(led.map((x: any) => x.shop_id).filter(Boolean))]
    const { data: sh, error: shErr } = await supabase.from('shops').select('*').eq('owner_id', u.id)
    let shops: any[] = sh || []
    if (shops.length === 0 && ledgerShopIds.length > 0) {
      const { data: sh2 } = await supabase.from('shops').select('*').in('id', ledgerShopIds)
      if (sh2 && sh2.length > 0) shops = sh2
    }
    if (shops.length === 0 && ledgerShopIds.length > 0) {
      shops = ledgerShopIds.map((sid: any, i: number) => ({ id: sid, shop_name: `Shop ${i + 1} (Ledger se mili)`, name: `Shop ${i + 1}`, owner_id: u.id }))
    }
    const shopIds = shops.map((s: any) => s.id)
    let pro: any[] = [], cus: any[] = []
    if (shopIds.length > 0) {
      const [pr, cu] = await Promise.all([
        supabase.from('products').select('*').in('shop_id', shopIds).limit(2000),
        supabase.from('customers').select('*').in('shop_id', shopIds).limit(2000),
      ])
      pro = pr.data || []; cus = cu.data || []
    }
    if (pro.length === 0 && cus.length === 0) {
      const [pr, cu] = await Promise.all([
        supabase.from('products').select('*').eq('owner_id', u.id).limit(2000),
        supabase.from('customers').select('*').eq('owner_id', u.id).limit(2000),
      ])
      if ((pr.data || []).length) pro = pr.data || []
      if ((cu.data || []).length) cus = cu.data || []
    }
    let dbg = `Owner: ${u.email} | Shops: ${shops.length} | Products: ${pro.length} | Customers: ${cus.length} | Ledger: ${led.length}`
    if (shErr) dbg += ` | SHOPS ERROR: ${shErr.message}`
    if (ledErr) dbg += ` | LEDGER ERROR: ${ledErr.message}`
    if (shops.length === 0 && led.length === 0 && pro.length === 0 && cus.length === 0) dbg += ` | ⚠️ SAB KHAALI HAI - Is Owner ne Abhi Kuch Kiya hi Nahi Hai`
    else if (shops.length > 0 && (sh || []).length === 0) dbg += ` | ✅ Ledger se Shop Mili - Jugaad se Ghus Payega`
    setDebugMsg(dbg)

    const sale = led.filter(isBill).reduce((a: number, b: any) => a + Number(b.amount), 0)
    let pending = 0
    cus.forEach((c: any) => {
      const rows = led.filter((x: any) => x.customer_id === c.id)
      const uu = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
      const jj = rows.filter((x: any) => x.type === 'jama' && !isCashUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
      if (uu - jj > 0) pending += uu - jj
    })
    setViewData({ products: pro, customers: cus, ledger: led, shops })
    setViewStats({ sale, pending, products: pro.length, customers: cus.length })
    await logAdmin('Dukaan Dekhi', `${u.email} ki Dukaan kholi`)
  }

  function enterShop() {
    if (!viewOwner) return
    if (viewData.shops.length === 0) { alert(`⚠️ Is Owner ki koi Shop nahi mili!\n\nDebug: ${debugMsg}\n\nOwner ko Bolo - Login karke Shop-Setup se Dukaan Banaye.`); return }
    const shop = viewData.shops.find((s: any) => s.id === selectedShopId) || viewData.shops[0]
    const shopName = shop.shop_name || shop.name || 'Shop'
    if (!confirm(`👁️ ${viewOwner.email} ki Dukaan "${shopName}" me Ghusna hai? Upar Laal Patti aayegi!`)) return
    logAdmin('Impersonate - Dukaan me Ghusa', `${viewOwner.email} - ${shopName}`)
    startImpersonate(shopName, shop.id, viewOwner.email)
  }

  async function toggleBlock(u: any) {
    const ns = u.status === 'blocked' ? 'active' : 'blocked'
    if (!confirm(`${u.email} ko ${ns} karna hai?`)) return
    if (!await upd('profiles', { status: ns }, u.id)) return
    await logAdmin(ns === 'blocked' ? 'Owner Block' : 'Owner Unblock', u.email); load()
  }
  async function changeRole(u: any, role: string) {
    if (u.id === me?.id) return alert('🚫 Apna role khud mat badlo, panel se bahar ho jaoge!')
    if (!confirm(`${u.email} ka Role ${role} karna hai?`)) return
    if (!await upd('profiles', { role }, u.id)) return
    await logAdmin('Role Badla', `${u.email} -> ${role}`); load()
  }

  async function permanentDelete(u: any) {
    if (u.role === 'super_admin') return alert('🚫 Super Admin ko Delete nahi kar sakte!')
    if (!confirm(`⚠️ PAKKA? ${u.email} ka SAB DELETE ho jayega!`)) return
    if (!confirm('DOBARA CONFIRM - Pakka Delete?\nPehle Backup le liya hai na?')) return
    if (!lock()) return
    const { error } = await supabase.rpc('admin_delete_owner', { p_owner_id: u.id })
    unlock()
    if (error) return alert('Delete nahi hua, kuch bhi nahi uda: ' + error.message)
    await logAdmin('Owner Delete', u.email)
    alert('🗑️ Delete ho gaya! Saara Data Saaf!\n\nUska login account Supabase ke Authentication page se haath se hatana padega.')
    load()
  }

  async function addUser() {
    const link = typeof window !== 'undefined' ? window.location.origin + '/signup' : '/signup'
    try { await navigator.clipboard.writeText(link) } catch (e) { }
    alert(`➕ Naya Owner aise banao:\n\n1. Ye link copy ho gaya hai:\n${link}\n\n2. Owner ko WhatsApp par bhejo\n3. Woh khud signup karega, trial apne aap shuru ho jayega\n\n⚠️ Agar link 404 de, toh Owner ko bolo:\n"Login page kholo, waha Sign Up ka button hai"`)
  }

  async function sendNotice() {
    if (!title.trim() || !msg.trim()) return alert('Title + Message daalo!')
    const expires = new Date(Date.now() + Number(hours) * 60 * 60 * 1000).toISOString()
    const row = target === 'all'
      ? { owner_id: null, title: title.trim(), message: msg.trim(), offer, expires_at: expires, is_global: true }
      : { owner_id: target, title: title.trim(), message: msg.trim(), offer, expires_at: expires, is_global: false }
    const { error } = await supabase.from('admin_notices').insert(row)
    if (error) return alert('Notice nahi gaya: ' + error.message)
    await logAdmin('Notice Bheja', `${title} - To: ${target === 'all' ? 'SAB' : target}`)
    alert('📢 Bhej diya!'); setTitle(''); setMsg(''); setOffer(''); load()
  }
  async function deleteNotice(n: any) {
    if (!confirm('Hatana hai?')) return
    const { error } = await supabase.from('admin_notices').delete().eq('id', n.id)
    if (error) return alert('Nahi hata: ' + error.message)
    load()
  }
  async function extendPlan(u: any, days: number) {
    const ne = calcNewExpiry(u.plan_expiry, days)
    if (!await upd('profiles', { plan_expiry: ne, status: 'active', plan: 'paid' }, u.id)) return
    await logAdmin('Plan Badhaya', `${u.email} - +${days} Din`)
    alert(`✅ ${days} Din badha diye!`); load()
  }
  async function giveGrace(u: any) {
    if (u.role === 'super_admin') return alert('Super Admin ko grace ki zaroorat nahi!')
    if (u.status === 'blocked') return alert('🚫 Ye Owner Block hai! Pehle Unblock karo, fir grace do.')
    const inp = prompt(`${u.email} ko kitne din ka GRACE du?\n\n3, 7 ya 15 likho.\nExpiry abhi: ${u.plan_expiry ? new Date(u.plan_expiry).toLocaleString('en-IN') : '-'}\n\nDukaan wale ko grace ka pata nahi chalega.`, '3')
    if (inp === null) return
    const days = Number(inp)
    if (!days || days <= 0 || days > 90) return alert('⚠️ 1 se 90 ke beech number daalo!')
    const ne = calcNewExpiry(u.plan_expiry, days)
    if (!confirm(`${u.email} ko ${days} Din ka Grace du?\n\nNayi Expiry: ${new Date(ne).toLocaleString('en-IN')}`)) return
    if (!await upd('profiles', { plan_expiry: ne, status: 'trial', plan: 'grace' }, u.id)) return
    await logAdmin('Grace Diya', `${u.email} - ${days} Din`)
    alert(`✅ ${days} Din ka Grace mil gaya!`); load()
  }

  async function saveSettings(patch: any) {
    const { data: cur } = await supabase.from('app_settings').select('*').eq('id', 1).single()
    const { error } = await supabase.from('app_settings').upsert({ ...(cur || {}), id: 1, ...patch, updated_at: new Date().toISOString() })
    return error
  }
  async function savePaySettings() {
    const upi = String(paySet.pay_upi || '').trim()
    if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi)) return alert('⚠️ UPI sahi nahi hai! Aisi honi chahiye: 9876543210@paytm')
    for (const k of ['plan1_price', 'plan1_days', 'plan2_price', 'plan2_days', 'plan3_price', 'plan3_days']) {
      if (!Number(paySet[k]) || Number(paySet[k]) <= 0) return alert('⚠️ Daam aur din me 0 se bada number daalo!')
    }
    if (!confirm(`Save kar du?\n\nUPI: ${upi}\nPlan 1: ₹${paySet.plan1_price} / ${paySet.plan1_days} Din\nPlan 2: ₹${paySet.plan2_price} / ${paySet.plan2_days} Din\nPlan 3: ₹${paySet.plan3_price} / ${paySet.plan3_days} Din`)) return
    setPaySaving(true)
    const error = await saveSettings({ pay_upi: upi, pay_name: String(paySet.pay_name || '').trim(), plan1_price: Number(paySet.plan1_price), plan1_days: Number(paySet.plan1_days), plan2_price: Number(paySet.plan2_price), plan2_days: Number(paySet.plan2_days), plan3_price: Number(paySet.plan3_price), plan3_days: Number(paySet.plan3_days) })
    setPaySaving(false)
    if (error) return alert('Save nahi hua: ' + error.message)
    await logAdmin('UPI / Plan Daam Badla', upi)
    alert('✅ Save ho gaya! Ab sab dukaan walon ko yahi UPI aur yahi daam dikhega.')
  }
  async function toggleGlobalMaintenance() {
    const ns = !globalMaint
    if (!confirm(ns ? '⚠️ SABKI App band kar du?' : '✅ Sabki App wapas chalu kar du?')) return
    const error = await saveSettings({ maintenance: ns, maintenance_msg: globalMaintMsg })
    if (error) return alert('Nahi hua: ' + error.message)
    setGlobalMaint(ns)
    await logAdmin(ns ? 'Global Maintenance ON' : 'Global Maintenance OFF', globalMaintMsg)
    alert(ns ? '🛠️ Sabki App BAND ho gayi!' : '✅ Sabki App CHALU ho gayi!'); load()
  }
  async function toggleOwnerDelete() {
    const ns = !ownerDelete
    if (!confirm(ns
      ? '⚠️ Owner ko Hamesha Delete ka button de du?\n\nON karte hi har Owner apni Trash wali dukaan khud hamesha ke liye uda payega.'
      : '🔒 Owner ka Hamesha Delete band kar du?\n\nFir delete sirf tumhare paas rahega, Owner ko WhatsApp wala button dikhega.')) return
    const error = await saveSettings({ owner_delete_forever: ns })
    if (error) return alert('Nahi hua: ' + error.message)
    setOwnerDelete(ns)
    await logAdmin(ns ? 'Owner Delete ON' : 'Owner Delete OFF', 'Hamesha delete wala switch')
    alert(ns ? '☠️ Owner ko Delete ka button mil gaya' : '🔒 Owner ka Delete band, control tumhare paas')
  }

  const trashShops = allShopsList.filter((s: any) => s.deleted_at)
  function trashDinBache(s: any) {
    const bache = Math.ceil((new Date(s.deleted_at).getTime() + 60 * 24 * 60 * 60 * 1000 - Date.now()) / (24 * 60 * 60 * 1000))
    return Math.max(bache, 0)
  }
  async function trashWapasLao(s: any) {
    const owner = users.find((x: any) => x.id === s.owner_id)
    if (!confirm(`↩️ ${s.shop_name} (${owner?.email || ''}) ko Trash se wapas la du?`)) return
    if (!lock()) return
    const { error } = await supabase.from('shops').update({ deleted_at: null, deleted_by: null }).eq('id', s.id)
    unlock()
    if (error) return alert('Nahi hua: ' + error.message)
    await logAdmin('Dukaan Trash Se Wapas Laayi', `Super Admin ne ${s.shop_name} (${owner?.email || ''}) wapas laayi`)
    alert('↩️ Dukaan wapas aa gayi'); load()
  }
  async function trashDeleteForever(s: any) {
    const owner = users.find((x: any) => x.id === s.owner_id)
    const typed = prompt(`☠️ ${s.shop_name} (${owner?.email || ''}) hamesha ke liye delete ho jayegi.\nSaara data ud jayega, wapas nahi aayega.\n\nBackup le liya hai na? Pakka hai toh dukaan ka naam type karo:`)
    if (typed === null) return
    if (typed.trim().toLowerCase() !== String(s.shop_name).trim().toLowerCase()) return alert('❌ Naam nahi mila, delete nahi kiya')
    if (!lock()) return
    try {
      await deleteShopForeverSuper(s.id)
      alert(`☠️ ${s.shop_name} hamesha ke liye delete ho gayi`); load()
    } catch (e: any) { alert('❌ Nahi hua: ' + e.message) }
    unlock()
  }

  async function saveGlobalMaintMsg() {
    const error = await saveSettings({ maintenance: globalMaint, maintenance_msg: globalMaintMsg })
    if (error) return alert(error.message)
    alert('✅ Message Save ho gaya!')
  }
  async function toggleOwnerMaintenance(u: any) {
    const ns = !u.maintenance
    const m = ns ? (prompt('Owner ko kya message dikhe?', 'Abhi Update chal raha hai - 10 Min baad aao') || '') : ''
    if (!confirm(`${u.email} ki App ${ns ? 'BAND' : 'CHALU'} karna hai?`)) return
    if (!await upd('profiles', { maintenance: ns, maintenance_msg: m }, u.id)) return
    await logAdmin(ns ? 'Owner Maintenance ON' : 'Owner Maintenance OFF', u.email)
    alert('✅ Ho gaya!'); load()
  }

  const featureList = [
    { key: 'billing', label: '🧾 Billing' }, { key: 'reminder', label: '🔔 Reminder' },
    { key: 'profit', label: '💰 Profit' }, { key: 'reports', label: '📊 Reports' }, { key: 'download', label: '📥 Download Report' },
  ]
  function getFeatures(u: any) { return { billing: true, reminder: true, profit: true, reports: true, download: true, ...(u?.features || {}) } }
  async function toggleFeature(u: any, key: string) {
    const f = getFeatures(u); f[key] = !f[key]
    if (!await upd('profiles', { features: f }, u.id)) return
    setUsers(users.map(x => x.id === u.id ? { ...x, features: f } : x))
    if (controlOwner?.id === u.id) setControlOwner({ ...u, features: f })
    await logAdmin('Feature ' + (f[key] ? 'ON' : 'OFF'), `${u.email} - ${key}`)
  }
  async function applyPlanFeatures(u: any, type: string) {
    const f = type === 'free'
      ? { billing: true, reminder: false, profit: false, reports: true, download: false }
      : { billing: true, reminder: true, profit: true, reports: true, download: true }
    if (!await upd('profiles', { features: f }, u.id)) return
    alert(type === 'free' ? '✅ Free Plan lag gaya' : '✅ Paid Plan lag gaya - Sab chalu'); load()
  }
  // ⭐ Backup - staff sahit
  async function downloadBackup(u: any) {
    if (!lock()) return
    try {
      const { data: shops } = await supabase.from('shops').select('*').eq('owner_id', u.id)
      const shopIds = (shops || []).map((s: any) => s.id)
      const [pr, cu, le, pa] = await Promise.all([
        supabase.from('products').select('*').eq('owner_id', u.id).limit(5000),
        supabase.from('customers').select('*').eq('owner_id', u.id).limit(5000),
        supabase.from('ledger').select('*').eq('owner_id', u.id).order('created_at').limit(10000),
        supabase.from('payments').select('*').eq('owner_id', u.id),
      ])
      let expenses: any[] = [], valuations: any[] = [], transfers: any[] = [], transferItems: any[] = []
      let suppliers: any[] = [], purchases: any[] = [], supplierPayments: any[] = []
      let sales: any[] = [], saleItems: any[] = [], dayClose: any[] = [], shopMembers: any[] = []
      if (shopIds.length) {
        const [ex, sv, trF, trT, sup, pur, spay, sal, dc, mem] = await Promise.all([
          supabase.from('expenses').select('*').in('shop_id', shopIds),
          supabase.from('stock_valuations').select('*').in('shop_id', shopIds),
          supabase.from('stock_transfers').select('*').in('from_shop_id', shopIds),
          supabase.from('stock_transfers').select('*').in('to_shop_id', shopIds),
          supabase.from('suppliers').select('*').in('shop_id', shopIds),
          supabase.from('purchases').select('*').in('shop_id', shopIds),
          supabase.from('supplier_payments').select('*').in('shop_id', shopIds),
          supabase.from('sales').select('*').in('shop_id', shopIds).limit(10000),
          supabase.from('day_close').select('*').in('shop_id', shopIds),
          supabase.from('shop_members').select('*').in('shop_id', shopIds),
        ])
        expenses = ex.data || []; valuations = sv.data || []
        suppliers = sup.data || []; purchases = pur.data || []
        supplierPayments = spay.data || []; sales = sal.data || []; dayClose = dc.data || []
        shopMembers = mem.data || []
        const trMap: any = {}
        ;[...(trF.data || []), ...(trT.data || [])].forEach((t: any) => { trMap[t.id] = t })
        transfers = Object.values(trMap)
        const trIds = transfers.map((t: any) => t.id)
        if (trIds.length) {
          const { data: ti } = await supabase.from('stock_transfer_items').select('*').in('transfer_id', trIds)
          transferItems = ti || []
        }
        const saleIds = sales.map((s: any) => s.id)
        if (saleIds.length) {
          const { data: si } = await supabase.from('sale_items').select('*').in('sale_id', saleIds).limit(20000)
          saleItems = si || []
        }
      }
      const backup = {
        app: 'Bahi-Khata', version: 4, date: new Date().toISOString(),
        owner: { id: u.id, email: u.email, full_name: u.full_name, phone: u.phone, address: u.address, city: u.city, state: u.state, pincode: u.pincode, role: u.role, plan: u.plan, status: u.status, plan_expiry: u.plan_expiry },
        shops: shops || [], products: pr.data || [], customers: cu.data || [],
        ledger: le.data || [], payments: pa.data || [], expenses, valuations,
        transfers, transferItems, suppliers, purchases, supplierPayments,
        sales, saleItems, dayClose, shop_members: shopMembers,
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
      a.download = `backup-${u.email}-${today}.json`; a.click(); URL.revokeObjectURL(a.href)
      await logAdmin('Backup Download', u.email)
      alert(`✅ Backup Download ho gaya!\nShops: ${backup.shops.length} | Products: ${backup.products.length} | Customers: ${backup.customers.length} | Ledger: ${backup.ledger.length} | Supplier: ${suppliers.length} | Sales: ${sales.length} | Staff: ${shopMembers.length}`)
    } catch (e: any) { alert('Backup fail: ' + e.message) }
    unlock()
  }

  // ⭐ Restore - staff sahit, dono dhanche padhega
  async function restoreBackup(u: any, file: File) {
    if (!confirm(`⚠️ ${u.email} me ye Backup Restore karna hai?\nPurana data delete nahi hoga, backup wala jud jayega. Duplicate ho sakta hai!`)) return
    if (!lock()) return
    let fail = 0
    const daalo = async (table: string, row: any) => {
      const { data, error } = await supabase.from(table).insert(row).select().single()
      if (error) { fail++; return null }
      return data
    }
    try {
      const b = JSON.parse(await file.text())
      if (!b.shops) { unlock(); return alert('Ye sahi Backup file nahi hai!') }
      const padho = (...naam: string[]) => { for (const n of naam) if (Array.isArray(b[n])) return b[n]; return [] }
      const shopMap: any = {}, custMap: any = {}, prodMap: any = {}
      const trMap: any = {}, supMap: any = {}, saleMap: any = {}

      for (const s of b.shops || []) {
        const { id, created_at, deleted_at, deleted_by, ...rest } = s
        const d = await daalo('shops', { ...rest, owner_id: u.id })
        if (d) shopMap[id] = d.id
      }
      for (const c of b.customers || []) {
        const { id, created_at, ...rest } = c
        const d = await daalo('customers', { ...rest, owner_id: u.id, shop_id: shopMap[c.shop_id] || c.shop_id, deleted_by: c.deleted_at ? u.id : null })
        if (d) custMap[id] = d.id
      }
      for (const p of b.products || []) {
        const { id, created_at, ...rest } = p
        const d = await daalo('products', { ...rest, owner_id: u.id, shop_id: shopMap[p.shop_id] || p.shop_id, deleted_by: p.deleted_at ? u.id : null })
        if (d) prodMap[id] = d.id
      }
      for (const l of b.ledger || []) {
        const { id, ...rest } = l
        await daalo('ledger', { ...rest, owner_id: u.id, shop_id: shopMap[l.shop_id] || l.shop_id, customer_id: l.customer_id ? (custMap[l.customer_id] || null) : null, deleted_by: l.deleted_at ? u.id : null })
      }
      for (const e of b.expenses || []) {
        const { id, created_at, ...rest } = e
        await daalo('expenses', { ...rest, owner_id: u.id, shop_id: shopMap[e.shop_id] || e.shop_id })
      }
      for (const s of b.suppliers || []) {
        const { id, created_at, ...rest } = s
        const d = await daalo('suppliers', { ...rest, owner_id: u.id, shop_id: shopMap[s.shop_id] || s.shop_id })
        if (d) supMap[id] = d.id
      }
      for (const p of b.purchases || []) {
        const { id, created_at, ...rest } = p
        await daalo('purchases', { ...rest, owner_id: u.id, shop_id: shopMap[p.shop_id] || p.shop_id, supplier_id: p.supplier_id ? (supMap[p.supplier_id] || null) : null })
      }
      for (const sp of padho('supplierPayments', 'supplier_payments')) {
        const { id, created_at, ...rest } = sp
        await daalo('supplier_payments', { ...rest, owner_id: u.id, shop_id: shopMap[sp.shop_id] || sp.shop_id, supplier_id: sp.supplier_id ? (supMap[sp.supplier_id] || null) : null })
      }
      for (const s of b.sales || []) {
        const { id, created_at, ...rest } = s
        const d = await daalo('sales', { ...rest, shop_id: shopMap[s.shop_id] || s.shop_id, customer_id: s.customer_id ? (custMap[s.customer_id] || null) : null })
        if (d) saleMap[id] = d.id
      }
      for (const si of padho('saleItems', 'sale_items')) {
        const { id, created_at, ...rest } = si
        if (!saleMap[si.sale_id] || !prodMap[si.product_id]) continue
        await daalo('sale_items', { ...rest, sale_id: saleMap[si.sale_id], product_id: prodMap[si.product_id] })
      }
      for (const dc of padho('dayClose', 'day_close')) {
        const { id, created_at, ...rest } = dc
        await daalo('day_close', { ...rest, owner_id: u.id, shop_id: shopMap[dc.shop_id] || dc.shop_id })
      }
      for (const v of padho('valuations', 'stock_valuations')) {
        const { id, created_at, updated_at, ...rest } = v
        const sid = shopMap[v.shop_id] || v.shop_id
        if (sid) {
          const { error } = await supabase.from('stock_valuations').upsert({ ...rest, shop_id: sid, owner_id: u.id }, { onConflict: 'shop_id,month' })
          if (error) fail++
        }
      }
      for (const t of b.transfers || []) {
        const { id, created_at, ...rest } = t
        const fromId = shopMap[t.from_shop_id] || t.from_shop_id
        const toId = shopMap[t.to_shop_id] || t.to_shop_id
        if (!fromId || !toId) continue
        const d = await daalo('stock_transfers', { ...rest, owner_id: u.id, from_shop_id: fromId, to_shop_id: toId })
        if (d) trMap[id] = d.id
      }
      for (const ti of b.transferItems || []) {
        const { id, created_at, ...rest } = ti
        if (!trMap[ti.transfer_id] || !prodMap[ti.product_id]) continue
        await daalo('stock_transfer_items', { ...rest, transfer_id: trMap[ti.transfer_id], product_id: prodMap[ti.product_id] })
      }
      let staffJudGaye = 0
      for (const m of padho('shop_members')) {
        if (!m.user_id || m.user_id === u.id || !shopMap[m.shop_id]) continue
        const { data: purana } = await supabase.from('shop_members').select('id, shop_id').eq('user_id', m.user_id).maybeSingle()
        if (purana) {
          const { data: puraniDukaan } = await supabase.from('shops').select('id, deleted_at').eq('id', purana.shop_id).maybeSingle()
          if (puraniDukaan && !puraniDukaan.deleted_at) { fail++; continue }
          await supabase.from('shop_members').delete().eq('id', purana.id)
        }
        const d = await daalo('shop_members', { shop_id: shopMap[m.shop_id], user_id: m.user_id, role: m.role })
        if (d) staffJudGaye++
      }
      await logAdmin('Backup Restore', `${u.email} - ${file.name}`)
      alert(fail === 0 ? `✅ Restore ho gaya! Staff ${staffJudGaye} jud gaye. Dukaan Dekho dabake check karo.` : `⚠️ Restore hua par ${fail} entry nahi gayi. Staff ${staffJudGaye} jud gaye. Dukaan Dekho me check karo.`)
      load()
    } catch (e: any) { alert('Restore fail: ' + e.message) }
    unlock()
  }

  function waList() {
    if (waTarget === 'trial') return owners.filter(u => u.status === 'trial')
    if (waTarget === 'paid') return owners.filter(u => u.status === 'active')
    if (waTarget === 'expiring') return expiringSoon
    return owners
  }
  function ownerPhone(u: any) { return u?.phone || shopPhones[u?.id] || '' }
  function waNumber(u: any) { const p = String(ownerPhone(u) || '').replace(/\D/g, ''); return p.length === 10 ? '91' + p : p }

  function samparkDabba(u: any) {
    const ph = ownerPhone(u)
    return (
      <div className="sampark">
        <div>👤 <b>{u?.full_name || 'Naam nahi bhara'}</b></div>
        {ph
          ? <div>📱 <b>{ph}</b>{!u?.phone && <small> (Dukaan wala number, Profile khaali hai)</small>}</div>
          : <div className="laal">📱 Number nahi bhara ⚠️</div>}
        <div>📧 {u?.email || '-'}</div>
        {pooraAddress(u) ? <div>🏠 {pooraAddress(u)}</div> : <div className="halka">🏠 Address nahi bhara</div>}
        {ph && (
          <div className="row-flex" style={{ marginTop: 8 }}>
            <a href={`tel:${ph}`} className="btn blue">📞 Call Karo</a>
            <a href={`https://wa.me/${waNumber(u)}`} target="_blank" rel="noreferrer" className="btn wa">💬 WhatsApp</a>
          </div>
        )}
      </div>
    )
  }

  async function sendWhatsAppAll() {
    const list = waList().filter(u => waNumber(u).length >= 12)
    const noPhone = waList().length - list.length
    if (list.length === 0) return alert(`⚠️ Kisi Owner ka Phone number nahi hai!\nBina phone wale: ${noPhone}`)
    if (!confirm(`${list.length} Owner ko WhatsApp khulega - ek-ek karke Send dabana padega.\nBina phone wale ${noPhone} ko nahi jayega.\n\nShuru karu?`)) return
    await logAdmin('WhatsApp Broadcast', `${list.length} Owners`)
    list.forEach((u, i) => {
      setTimeout(() => {
        const w = window.open(`https://wa.me/${waNumber(u)}?text=${encodeURIComponent(waMsg)}`, '_blank')
        if (!w) console.warn('Popup blocked for', u.email)
      }, i * 1200)
    })
    alert(`📲 ${list.length} WhatsApp khul rahe hai - har tab me Send dabao!`)
  }
  async function copyText(text: string, msgOk: string) {
    try { await navigator.clipboard.writeText(text); alert(msgOk) }
    catch {
      const ta = document.createElement('textarea')
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
      document.body.appendChild(ta); ta.select()
      try { document.execCommand('copy'); alert(msgOk) } catch { alert(text) }
      ta.remove()
    }
  }
  function copyWaNumbers() {
    const nums = waList().map(u => waNumber(u)).filter(n => n.length >= 12).join('\n')
    if (!nums) return alert('Koi phone number nahi mila!')
    copyText(nums, '✅ Numbers copy ho gaye!\n' + nums)
  }
  async function setOwnerPhone(u: any) {
    const p = prompt(`${u.email} ka WhatsApp number daalo (10 digit):`, u.phone || shopPhones[u.id] || '')
    if (p === null) return
    const ank = String(p || '').replace(/\D/g, '')
    if (ank.length < 10 || ank.length > 12) return alert('⚠️ Number poora 10 ank ka hona chahiye.')
    const { error } = await supabase.from('profiles').update({ phone: ank.slice(-10) }).eq('id', u.id)
    if (error) return alert(error.message.includes('profiles_one_phone') ? '⚠️ Ye number pehle se kisi aadmi ka hai.' : 'Nahi hua: ' + error.message)
    alert('✅ Phone Save ho gaya!'); load()
  }

  const filtered = users.filter(u => {
    if (filter !== 'all' && u.role !== filter) return false
    if (!search) return true
    const s = search.toLowerCase()
    return [u.email, u.full_name, u.phone, shopPhones[u.id], u.address, u.city, u.state, u.pincode, u.role, u.status, u.plan]
      .filter(Boolean).join(' ').toLowerCase().includes(s)
  })
  const shopNaam = (id: any) => allShopsList.find((s: any) => s.id === id)?.shop_name || ''
  const filteredLogs = logs.filter(l => {
    if (!logSearch) return true
    const s = logSearch.toLowerCase()
    const banda = users.find((x: any) => x.id === l.user_id || x.email === l.user_email)
    return [l.user_email, l.action, l.detail, shopNaam(l.shop_id), banda?.full_name, banda?.role]
      .filter(Boolean).join(' ').toLowerCase().includes(s)
  })

  async function deleteDikhRaheLogs() {
    if (filteredLogs.length === 0) return
    if (!confirm(`Dikh rahi ${filteredLogs.length} entry hamesha ke liye hata du?`)) return
    const ids = filteredLogs.map((l: any) => l.id)
    const { error } = await supabase.from('activity_logs').delete().in('id', ids)
    if (error) return alert('Nahi hati: ' + error.message)
    setLogs(logs.filter((x: any) => !ids.includes(x.id)))
    alert('✅ Saaf ho gayi')
  }

  const dikhneWaleUsers = showAllUsers || search ? filtered : filtered.slice(0, 50)
  const dikhneWalePay = showAllPay ? payments : payments.slice(0, 50)

  const tabDefs = [
    { key: 'dash', icon: '📊', label: 'Dashboard', badge: 0 },
    { key: 'pay', icon: '💰', label: 'Payments', badge: pendingPay },
    { key: 'users', icon: '👥', label: 'Users', badge: users.length },
    { key: 'notice', icon: '📢', label: 'Notice', badge: 0 },
    { key: 'logs', icon: '📜', label: 'Log', badge: nayiKhabar },
    { key: 'trash', icon: '🗑️', label: 'Trash', badge: trashShops.length },
    { key: 'control', icon: '🛠️', label: 'Control', badge: 0 },
  ]
  const kpis = [
    { cls: 'green', label: '💰 Total Kamai', value: `₹${totalRevenue}`, hint: `Aaj: ₹${todayRevenue}` },
    { cls: 'violet', label: '👥 Total Owners', value: owners.length, hint: `Aaj Naye: ${newToday}` },
    { cls: '', label: '🎉 Trial wale', value: trial, hint: 'Free trial chal raha' },
    { cls: '', label: '✅ Paid wale', value: paid, hint: 'Active plan' },
    { cls: 'red', label: '🚫 Blocked', value: blocked, hint: 'Band kiye hue' },
    { cls: 'amber', label: '⏳ Payment Pending', value: pendingPay, hint: 'Approve karna hai' },
    { cls: binaNumber > 0 ? 'amber' : 'green', label: '📱 Number Khaali', value: binaNumber, hint: binaNumber > 0 ? 'Profile bharne ko bolo' : 'Sabka number hai ✅' },
    { cls: binaAddress > 0 ? 'amber' : 'green', label: '🏠 Address Khaali', value: binaAddress, hint: binaAddress > 0 ? 'Profile bharne ko bolo' : 'Sabka address hai ✅' },
  ]

  if (loading) {
    return (
      <div className="sa-load">
        <div className="sa-load-box">
          <div style={{ fontSize: 52 }}>👑</div>
          <h2>Super Admin Panel</h2>
          <p>Data la raha hu, ek pal ruko...</p>
        </div>
        <style>{`.sa-load{min-height:100vh;background:#070d1a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui}.sa-load-box{text-align:center;background:linear-gradient(160deg,#141f38,#0f172a);border:1px solid rgba(167,139,250,.35);border-radius:22px;padding:36px 28px;width:100%;max-width:380px;box-shadow:0 24px 60px rgba(0,0,0,.6)}.sa-load-box h2{margin:10px 0 6px}.sa-load-box p{margin:0;color:#94a3b8}`}</style>
      </div>
    )
  }
  
    return (
    <div className="sa-wrap">
      <style>{`
        *{box-sizing:border-box}
        body{margin:0;background:#070d1a}
        .sa-wrap{min-height:100vh;width:100%;max-width:1280px;margin:0 auto;padding:14px;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#e8edf7;background:radial-gradient(900px 500px at 15% -10%,rgba(124,58,237,.28),transparent 60%),radial-gradient(800px 450px at 100% 0%,rgba(14,165,233,.16),transparent 55%),#070d1a;overflow-x:hidden}
        .sa-hero{position:relative;overflow:hidden;border-radius:24px;padding:24px 20px;margin-bottom:16px;background:linear-gradient(135deg,#2e1065,#6d28d9 55%,#9333ea);box-shadow:0 24px 60px rgba(109,40,217,.4),inset 0 1px 0 rgba(255,255,255,.25)}
        .sa-hero::before{content:'';position:absolute;right:-70px;top:-90px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.3),transparent 70%)}
        .sa-title{position:relative;margin:0;font-size:clamp(25px,5.5vw,36px);font-weight:900;letter-spacing:-.5px;color:#fff;line-height:1.1}
        .sa-sub{position:relative;margin:8px 0 0;font-size:14px;color:rgba(255,255,255,.88);line-height:1.6}
        .sa-chip{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);color:#fff;padding:6px 12px;border-radius:999px;font-size:12.5px;font-weight:700;word-break:break-word}
        .tab-bar{display:flex;gap:8px;overflow-x:auto;padding:6px;margin-bottom:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:18px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
        .tab-bar::-webkit-scrollbar{display:none}
        .tab-btn{flex:1 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid transparent;background:transparent;color:#c3cbdd;padding:11px 14px;border-radius:13px;font-weight:800;font-size:13.5px;cursor:pointer;white-space:nowrap;font-family:inherit;transition:all .18s ease}
        .tab-btn:hover{background:rgba(255,255,255,.09);color:#fff}
        .tab-btn.on{background:linear-gradient(135deg,#8b5cf6,#6366f1);color:#fff;box-shadow:0 10px 24px rgba(124,58,237,.5)}
        .tab-dot{display:inline-flex;align-items:center;justify-content:center;min-width:21px;height:21px;padding:0 6px;border-radius:999px;font-size:11px;font-weight:900;background:#dc2626;color:#fff}
        .grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
        .grid-2{display:grid;gap:12px;grid-template-columns:1fr}
        .grid-3{display:grid;gap:12px;grid-template-columns:1fr}
        .kpi{position:relative;overflow:hidden;border-radius:18px;padding:16px;background:linear-gradient(160deg,#16213c,#0e1628);border:1px solid rgba(255,255,255,.1);box-shadow:0 12px 30px rgba(0,0,0,.45);transition:transform .2s ease,border-color .2s ease}
        .kpi:hover{transform:translateY(-4px);border-color:rgba(167,139,250,.6)}
        .kpi small{display:block;font-size:11.5px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:#9fb0cc}
        .kpi h2{margin:6px 0 0;font-size:clamp(23px,4vw,31px);font-weight:900;color:#fff;line-height:1.1;word-break:break-word}
        .kpi .hint{font-size:12.5px;color:#9fb0cc;margin-top:5px}
        .kpi.green{background:linear-gradient(160deg,#05301f,#064e3b);border-color:rgba(52,211,153,.4)} .kpi.green h2{color:#4ade80}
        .kpi.red{background:linear-gradient(160deg,#3d0d12,#4c0519);border-color:rgba(248,113,113,.4)} .kpi.red h2{color:#f87171}
        .kpi.amber{background:linear-gradient(160deg,#3a2703,#451a03);border-color:rgba(251,191,36,.4)} .kpi.amber h2{color:#fbbf24}
        .kpi.violet{background:linear-gradient(160deg,#241254,#2e1065);border-color:rgba(167,139,250,.45)} .kpi.violet h2{color:#c4b5fd}
        .panel{background:linear-gradient(160deg,#121d36,#0d1526);border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:16px;box-shadow:0 12px 34px rgba(0,0,0,.45)}
        .panel h3{margin:0 0 10px;font-size:16.5px;font-weight:900;color:#fff}
        .panel p{color:#a8b6cf}
        .banner{border-radius:16px;padding:14px;margin-bottom:12px;font-weight:800;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;word-break:break-word;color:#fff}
        .banner.dark{background:linear-gradient(135deg,#7c2d12,#c2410c)}
        .banner.red{background:linear-gradient(135deg,#991b1b,#dc2626)}
        .banner.amber{background:linear-gradient(135deg,#92400e,#d97706)}
        .list-card{background:linear-gradient(160deg,#121d36,#0d1526);padding:15px;border-radius:16px;margin-bottom:11px;border:1px solid rgba(255,255,255,.1);word-break:break-word;overflow-wrap:anywhere;transition:transform .18s ease,border-color .18s ease}
        .list-card:hover{transform:translateY(-3px);border-color:rgba(167,139,250,.5)}
        .sampark{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.13);border-radius:12px;padding:10px 12px;margin-top:9px;font-size:13.5px;line-height:1.8;color:#e8edf7;word-break:break-word}
        .sampark b{color:#fff} .sampark small{color:#9fb0cc} .sampark .laal{color:#fca5a5;font-weight:800} .sampark .halka{color:#8fa1bf}
        .input{width:100%;padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.16);font-size:14.5px;background:#0a1222;color:#fff;font-family:inherit;transition:border-color .15s ease,box-shadow .15s ease}
        .input::placeholder{color:#7186a8}
        .input:focus{outline:none;border-color:#8b5cf6;box-shadow:0 0 0 3px rgba(139,92,246,.35)}
        select.input option{background:#0d1526;color:#fff}
        .btn{border:none;padding:10px 14px;border-radius:12px;font-weight:800;cursor:pointer;font-size:13.5px;white-space:nowrap;font-family:inherit;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;transition:transform .15s ease,filter .15s ease,box-shadow .15s ease}
        .btn:hover{filter:brightness(1.13);transform:translateY(-1px);box-shadow:0 10px 22px rgba(0,0,0,.4)}
        .btn:active{transform:scale(.96)}
        .btn:disabled{opacity:.5;cursor:not-allowed;transform:none;box-shadow:none}
        .btn.ghost{background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.22)}
        .btn.violet{background:linear-gradient(135deg,#8b5cf6,#6366f1);color:#fff}
        .btn.green{background:linear-gradient(135deg,#059669,#16a34a);color:#fff}
        .btn.red{background:linear-gradient(135deg,#ef4444,#b91c1c);color:#fff}
        .btn.amber{background:linear-gradient(135deg,#d97706,#f59e0b);color:#fff}
        .btn.blue{background:linear-gradient(135deg,#0284c7,#0ea5e9);color:#fff}
        .btn.teal{background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff}
        .btn.wa{background:linear-gradient(135deg,#16a34a,#25d366);color:#fff}
        .btn.dark{background:#0a1222;color:#fff;border:1px solid rgba(255,255,255,.2)}
        .row-flex{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
        .row-between{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center}
        .pill{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:900}
        .pill.green{background:rgba(52,211,153,.18);color:#6ee7b7;border:1px solid rgba(52,211,153,.4)}
        .pill.red{background:rgba(248,113,113,.18);color:#fca5a5;border:1px solid rgba(248,113,113,.4)}
        .pill.amber{background:rgba(251,191,36,.18);color:#fcd34d;border:1px solid rgba(251,191,36,.4)}
        .pill.violet{background:rgba(167,139,250,.22);color:#ddd6fe;border:1px solid rgba(167,139,250,.45)}
        .pill.blue{background:rgba(56,189,248,.18);color:#7dd3fc;border:1px solid rgba(56,189,248,.4)}
        .pill.slate{background:rgba(148,163,184,.18);color:#dbe4f3;border:1px solid rgba(148,163,184,.35)}
        .section-label{font-size:12px;font-weight:900;letter-spacing:1.4px;text-transform:uppercase;color:#a78bfa;margin:4px 0 11px}
        .divider{height:1px;background:linear-gradient(90deg,transparent,rgba(167,139,250,.7),transparent);margin:16px 0}
        .line{padding:9px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:13.5px}
        .muted{color:#9fb0cc;font-size:12.5px}
        @keyframes floaty{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:.65}}
        @keyframes fadeSlide{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulseSoft{0%,100%{box-shadow:0 0 0 0 rgba(139,92,246,.55)}50%{box-shadow:0 0 0 10px rgba(139,92,246,0)}}
        .floaty{display:inline-block;animation:floaty 3s ease-in-out infinite}
        .blink{animation:blink 1.2s ease-in-out infinite}
        .fade{animation:fadeSlide .32s ease both}
        .save-pulse{animation:pulseSoft 1.8s ease infinite}
        details.guide{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px 14px;margin-top:14px}
        details.guide summary{cursor:pointer;font-weight:900;font-size:13.5px;color:#fff}
        details.guide div{color:#c9d5ea}
        @media(min-width:640px){.grid-2{grid-template-columns:1fr 1fr}.grid-3{grid-template-columns:repeat(3,1fr)}}
        @media(min-width:768px){.sa-wrap{padding:20px}.grid{grid-template-columns:repeat(4,1fr)}}
        @media(min-width:1024px){.sa-wrap{padding:26px}.sa-hero{padding:30px 28px}.panel{padding:20px}}
        @media(max-width:480px){.sa-wrap{padding:10px}.sa-hero{padding:18px 15px;border-radius:18px}.grid{grid-template-columns:1fr 1fr;gap:9px}.kpi{padding:12px}.panel{padding:13px;border-radius:15px}.list-card{padding:12px}.btn{padding:9px 11px;font-size:12.5px}.tab-btn{flex:0 0 auto;padding:9px 11px;font-size:12.5px}.banner{padding:12px}}
        @media(max-width:340px){.grid{grid-template-columns:1fr}}
      `}</style>

      <div className="sa-hero">
        <h1 className="sa-title"><span className="floaty">👑</span> Super Admin Panel</h1>
        <p className="sa-sub">Poora control ek jagah — Owners, Payments, Plans, Features, Maintenance, Backup sab kuch.</p>
        <div className="row-flex" style={{ marginTop: 13, position: 'relative' }}>
          <span className="sa-chip">🧑‍💻 {me?.full_name || me?.email || '-'}</span>
          {me?.phone && <span className="sa-chip">📱 {me.phone}</span>}
          <span className="sa-chip">{globalMaint ? '🛠️ Maintenance ON' : '🟢 System Online'}</span>
          <button onClick={() => { setLoading(true); load() }} className="btn ghost">🔄 Refresh</button>
          <button onClick={() => { setShowBell(!showBell); if (!showBell) bellPadhLi() }} className="btn ghost">
            🔔 Khabar{nayiKhabar + pendingPay > 0 ? ` (${nayiKhabar + pendingPay})` : ''}
          </button>
        </div>
      </div>

      {showBell && (
        <div className="panel fade" style={{ marginBottom: 12 }}>
          <h3>🔔 Jaruri Khabar</h3>
          {pendingPay > 0 && (
            <div className="row-between line">
              <span>💰 {pendingPay} Payment Pending hai</span>
              <button onClick={() => { setTab('pay'); setShowBell(false) }} className="btn red">Dekho</button>
            </div>
          )}
          {jaruriLogs.slice(0, 20).map((l: any) => (
            <div key={l.id} className="row-between line">
              <span style={{ wordBreak: 'break-word' }}>
                <b style={{ color: '#c4b5fd' }}>{l.user_email}</b> — {l.action}{l.detail ? ` — ${l.detail}` : ''}
              </span>
              <span className="muted" style={{ whiteSpace: 'nowrap' }}>{new Date(l.created_at).toLocaleString('en-IN')}</span>
            </div>
          ))}
          {pendingPay === 0 && jaruriLogs.length === 0 && <p style={{ fontSize: 13.5 }}>Koi jaruri khabar nahi hai.</p>}
          <button onClick={() => { setTab('logs'); setShowBell(false) }} className="btn violet" style={{ marginTop: 10 }}>📜 Poora Log Dekho</button>
        </div>
      )}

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
          <span>📱 {binaNumber} aadmi ka Number khaali hai{binaAddress > 0 ? ` aur ${binaAddress} ka Address khaali hai` : ''}!</span>
          <button onClick={() => { setTab('users'); setSearch('') }} className="btn ghost">👥 Users Dekho</button>
        </div>
      )}

      <div className="tab-bar">
        {tabDefs.map(t => (
          <button key={t.key} onClick={() => { setTab(t.key); if (t.key === 'logs') bellPadhLi() }} className={`tab-btn ${tab === t.key ? 'on' : ''}`}>
            <span>{t.icon}</span><span>{t.label}</span>
            {t.badge ? <span className="tab-dot">{t.badge}</span> : null}
          </button>
        ))}
        {viewOwner && (
          <button onClick={() => setTab('view')} className={`tab-btn ${tab === 'view' ? 'on' : ''}`}>
            <span>👁️</span><span>{String(viewOwner.email || '').split('@')[0]} ki Dukaan</span>
          </button>
        )}
      </div>

      {tab === 'dash' && (
        <div className="fade">
          {expiringSoon.length > 0 && (
            <div className="banner red" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 10 }}>
              <b>⚠️ {expiringSoon.length} Owner ka Plan 3 Din me Khatam hone wala hai — Abhi Notify karo!</b>
              {expiringSoon.map(u => {
                const days = Math.ceil((new Date(u.plan_expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                return (
                  <div key={u.id} style={{ background: 'rgba(0,0,0,.28)', padding: 12, borderRadius: 13, width: '100%' }}>
                    <div className="row-between">
                      <span style={{ wordBreak: 'break-word' }}><b>{u.full_name || u.email}</b> • {u.plan} • {days} Din bache</span>
                      <span className="row-flex">
                        <button onClick={() => { setTab('notice'); setTarget(u.id); setTitle('⚠️ Plan Khatam Hone Wala Hai!'); setMsg(`Tera Plan ${days} Din me Khatam ho jayega - Abhi Renew karo nahi toh App band ho jayegi!`); setOffer('Renew karo - Plan On rakho!') }} className="btn ghost">📢 Notify</button>
                        <button onClick={() => extendPlan(u, 30)} className="btn green">+30 Din</button>
                        <button onClick={() => giveGrace(u)} className="btn violet">🎁 Grace</button>
                        <button onClick={() => openShop(u)} className="btn dark">👁️ Dekho</button>
                      </span>
                    </div>
                    {samparkDabba(u)}
                  </div>
                )
              })}
            </div>
          )}

          <div className="section-label">📊 Aaj Ka Hisaab</div>
          <div className="grid">
            {kpis.map(k => (
              <div key={k.label} className={`kpi ${k.cls}`}>
                <small>{k.label}</small><h2>{k.value}</h2><div className="hint">{k.hint}</div>
              </div>
            ))}
          </div>

          <div className="divider" />

          <div className="grid-2">
            <div className="panel">
              <h3>🏆 Top 10 Dukaan — Sabse Zyada Sale</h3>
              {topShops.length === 0 && <p style={{ fontSize: 13.5 }}>Abhi koi Bill wali Sale nahi hai, ya SQL nahi chalaya.</p>}
              {topShops.map((s: any, i: number) => {
                const u = users.find(x => x.id === s.owner_id)
                return (
                  <div key={i} className="row-between line">
                    <span style={{ wordBreak: 'break-word' }}><b style={{ color: '#c4b5fd' }}>#{i + 1}</b> {u?.full_name || u?.email || 'Unknown'}{u?.phone ? ` • 📱 ${u.phone}` : ''}{u?.city ? ` • 🏙️ ${u.city}` : ''}</span>
                    <b style={{ color: '#4ade80', whiteSpace: 'nowrap' }}>₹{Number(s.sale || 0)}</b>
                  </div>
                )
              })}
            </div>

            <div className="panel">
              <h3>🆕 Naye 10 Owners — Jaldi Payment lo!</h3>
              {owners.slice(0, 10).map(u => (
                <div key={u.id} className="line">
                  <div className="row-between">
                    <span style={{ wordBreak: 'break-word' }}><b>{u.full_name || u.email}</b> <span className="pill slate">{u.status}</span> <span className="muted">{new Date(u.created_at).toLocaleDateString('en-IN')}</span></span>
                    <span className="row-flex">
                      <button onClick={() => openShop(u)} className="btn blue">👁️ Dukaan</button>
                      <button onClick={() => extendPlan(u, 30)} className="btn green">+30 Din</button>
                      <button onClick={() => giveGrace(u)} className="btn violet">🎁 Grace</button>
                    </span>
                  </div>
                  {samparkDabba(u)}
                </div>
              ))}
              {owners.length === 0 && <p style={{ fontSize: 13.5 }}>Abhi koi Owner nahi hai.</p>}
            </div>
          </div>

          <button onClick={manualPayment} disabled={busy} className="btn red" style={{ width: '100%', marginTop: 14, padding: 15, fontSize: 14.5 }}>💰 Manual Payment Add karo — Cash / UPI aaya toh</button>
        </div>
      )}

      {tab === 'pay' && (
        <div className="fade">
          <div className="panel" style={{ marginBottom: 12 }}>
            <h3>💳 Meri UPI Aur Plan Ke Daam</h3>
            <p style={{ fontSize: 13.5, margin: '0 0 12px' }}>Yaha jo daaloge, wahi sab dukaan walon ke Payment page par dikhega. QR bhi isi UPI ka banega.</p>
            <div className="row-flex" style={{ marginBottom: 10 }}>
              <input value={paySet.pay_upi} onChange={e => setPaySet({ ...paySet, pay_upi: e.target.value })} placeholder="Meri UPI — jaise 9876543210@paytm" className="input" style={{ flex: 2, minWidth: 200 }} />
              <input value={paySet.pay_name} onChange={e => setPaySet({ ...paySet, pay_name: e.target.value })} placeholder="Naam — jaise BAHI KHATA" className="input" style={{ flex: 1, minWidth: 140 }} />
            </div>
            <div className="grid-3">
              {[1, 2, 3].map(n => (
                <div key={n} style={{ background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.12)', borderRadius: 13, padding: 12 }}>
                  <div style={{ fontWeight: 900, fontSize: 13.5, marginBottom: 8, color: '#c4b5fd' }}>Plan {n}</div>
                  <input type="number" value={paySet[`plan${n}_price`]} onChange={e => setPaySet({ ...paySet, [`plan${n}_price`]: e.target.value })} placeholder="Daam ₹" className="input" style={{ marginBottom: 8 }} />
                  <input type="number" value={paySet[`plan${n}_days`]} onChange={e => setPaySet({ ...paySet, [`plan${n}_days`]: e.target.value })} placeholder="Din" className="input" style={{ marginBottom: 6 }} />
                  <div className="muted">₹{paySet[`plan${n}_price`] || 0} / {paySet[`plan${n}_days`] || 0} Din</div>
                </div>
              ))}
            </div>
            <div className="row-flex" style={{ marginTop: 12 }}>
              <button onClick={savePaySettings} disabled={paySaving} className="btn green save-pulse">{paySaving ? '⏳ Save ho raha hai...' : '💾 Save Karo — Sabko Yahi Dikhega'}</button>
              {String(paySet.pay_upi || '').includes('@') && (
                <img alt="QR Namuna" width={92} height={92} style={{ borderRadius: 12, border: '1px solid rgba(255,255,255,.25)', background: '#fff', padding: 4 }}
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=184x184&data=${encodeURIComponent(`upi://pay?pa=${String(paySet.pay_upi).trim()}&pn=${encodeURIComponent(paySet.pay_name || 'BAHI KHATA')}&am=${paySet.plan1_price || 999}&cu=INR`)}`} />
              )}
            </div>
            <p className="muted" style={{ margin: '10px 0 0' }}>👆 Ye QR ka namuna hai. Apne phone se scan karke dekh lo, paisa tumhare paas hi aana chahiye.</p>
          </div>

          <button onClick={manualPayment} disabled={busy} className="btn green" style={{ width: '100%', marginBottom: 14, padding: 14 }}>➕ Manual Payment Add karo</button>
          {payments.length === 0 && <div className="panel" style={{ textAlign: 'center' }}><p style={{ margin: 0 }}>Abhi koi Payment nahi aaya.</p></div>}

          {dikhneWalePay.map(p => {
            const photo = photoLink(p.utr)
            const proof = proofText(p.utr)
            const payer = users.find((x: any) => x.id === p.owner_id)
            return (
              <div key={p.id} className="list-card" style={{ border: p.status === 'pending' ? '2px solid rgba(251,191,36,.65)' : undefined }}>
                <div className="row-between">
                  <b style={{ fontSize: 15.5 }}>{payer?.full_name || p.owner_email} — ₹{p.amount}</b>
                  <span className={`pill ${p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}`}>{String(p.status).toUpperCase()}</span>
                </div>
                <div className="muted" style={{ marginTop: 4 }}>{p.method} • {p.days} Din • {new Date(p.created_at).toLocaleString('en-IN')}</div>
                {payer && samparkDabba(payer)}
                <div style={{ marginTop: 9, fontSize: 13.5, background: 'rgba(255,255,255,.06)', padding: '9px 11px', borderRadius: 11 }}>
                  {p.method === 'Cash' ? '🧾 ' : '🔢 UTR: '}<b>{proof || (photo ? 'Receipt Photo neeche hai' : '-')}</b>
                </div>
                {photo && (
                  <div style={{ marginTop: 10 }}>
                    <a href={photo} target="_blank" rel="noreferrer" style={{ display: 'block' }}>
                      <img src={photo} alt="Receipt Photo" loading="lazy" style={{ width: '100%', maxWidth: 420, maxHeight: 420, objectFit: 'contain', borderRadius: 13, border: '1px solid rgba(255,255,255,.16)', background: 'rgba(255,255,255,.04)', display: 'block' }} />
                    </a>
                    <div className="row-flex" style={{ marginTop: 8 }}>
                      <a href={photo} target="_blank" rel="noreferrer" className="btn violet">📸 Badi Photo Dekho</a>
                      <button onClick={() => copyText(photo, '✅ Photo ka Link Copy ho gaya!')} className="btn ghost">📋 Link Copy Karo</button>
                    </div>
                  </div>
                )}
                {p.status === 'pending' && (
                  <div className="row-flex" style={{ marginTop: 11 }}>
                    <button onClick={() => decidePayment(p, true)} disabled={busy} className="btn green">✅ Approve — Plan On karo</button>
                    <button onClick={() => decidePayment(p, false)} disabled={busy} className="btn red">❌ Reject</button>
                  </div>
                )}
              </div>
            )
          })}
          {!showAllPay && payments.length > 50 && (
            <button onClick={() => setShowAllPay(true)} className="btn ghost" style={{ width: '100%', padding: 13 }}>👇 Aur {payments.length - 50} Payment Dikhao</button>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="fade">
          <div className="panel" style={{ marginBottom: 12 }}>
            <div className="row-flex">
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Naam, Email, Number ya Sheher se dhoondo..." className="input" style={{ flex: 1, minWidth: 180 }} />
              <select value={filter} onChange={e => setFilter(e.target.value)} className="input" style={{ width: 'auto', minWidth: 140 }}>
                <option value="all">Sab</option><option value="owner">Owner</option><option value="manager">Manager</option><option value="staff">Staff</option><option value="super_admin">Super Admin</option>
              </select>
              <button onClick={addUser} className="btn green">➕ Naya Owner</button>
            </div>
            <p className="muted" style={{ margin: '10px 0 0' }}>
              {filtered.length} aadmi mila • 📱 {binaNumber} ka number khaali • 🏠 {binaAddress} ka address khaali
              {!showAllUsers && !search && filtered.length > 50 ? ` • Pehle 50 dikh rahe hai` : ''}
            </p>
          </div>

          {filtered.length === 0 && <div className="panel" style={{ textAlign: 'center' }}><p style={{ margin: 0 }}>Koi nahi mila. Naam, email, number ya sheher badal ke dekho.</p></div>}

          {dikhneWaleUsers.map(u => (
            <div key={u.id} className="list-card" style={{ border: u.status === 'blocked' ? '2px solid rgba(248,113,113,.65)' : u.plan === 'grace' ? '2px solid rgba(167,139,250,.65)' : !u.phone ? '2px solid rgba(251,191,36,.55)' : undefined }}>
              <div className="row-between">
                <b style={{ fontSize: 15.5 }}>{u.full_name || u.email}</b>
                <span className={`pill ${u.role === 'super_admin' || u.plan === 'grace' ? 'violet' : u.role === 'owner' ? 'amber' : 'blue'}`}>
                  {String(u.role).toUpperCase()} • {u.plan === 'grace' ? '🎁 GRACE' : u.status}
                </span>
              </div>
              {samparkDabba(u)}
              <p className="muted" style={{ margin: '10px 0' }}>
                Plan: {u.plan} • Expiry: {u.plan_expiry ? new Date(u.plan_expiry).toLocaleString('en-IN') : '-'} • Joined: {new Date(u.created_at).toLocaleDateString('en-IN')}
                {u.maintenance ? ' • 🛠️ MAINTENANCE ON' : ''}
              </p>
              <div className="row-flex">
                <button onClick={() => openShop(u)} className="btn blue">👁️ Dukaan Dekho</button>
                <select value={u.role} onChange={e => changeRole(u, e.target.value)} className="input" style={{ width: 'auto', padding: '8px 10px', fontSize: 13 }}>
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
          {!showAllUsers && !search && filtered.length > 50 && (
            <button onClick={() => setShowAllUsers(true)} className="btn ghost" style={{ width: '100%', padding: 13 }}>👇 Aur {filtered.length - 50} Aadmi Dikhao</button>
          )}
        </div>
      )}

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
            <input value={offer} onChange={e => setOffer(e.target.value)} placeholder="Offer — jaise: 20% OFF — Code DIWALI20" className="input" style={{ marginBottom: 11 }} />
            <button onClick={sendNotice} className="btn red" style={{ width: '100%', padding: 14 }}>📢 Bhejo</button>

            <div className="divider" />
            <div className="section-label">📨 Bheje Hue Notices</div>
            {notices.length === 0 && <p style={{ fontSize: 13.5 }}>Abhi koi notice nahi bheja.</p>}
            {notices.map(n => {
              const kisko = users.find((x: any) => x.id === n.owner_id)
              const khatam = new Date(n.expires_at).getTime() < Date.now()
              return (
                <div key={n.id} className="row-between" style={{ background: 'rgba(251,191,36,.1)', border: '1px solid rgba(251,191,36,.35)', padding: 12, borderRadius: 13, marginTop: 8, opacity: khatam ? 0.55 : 1 }}>
                  <span style={{ fontSize: 13.5, wordBreak: 'break-word', color: '#fde68a' }}>
                    <b>{n.title}</b> — {n.message} {n.offer ? `• 🎁 ${n.offer}` : ''} • To: {n.is_global ? 'SAB' : (kisko ? `${kisko.full_name || kisko.email}` : n.owner_id)} • {khatam ? '⏰ Khatam ho gaya' : `Exp: ${new Date(n.expires_at).toLocaleString('en-IN')}`}
                  </span>
                  <button onClick={() => deleteNotice(n)} className="btn dark">✕</button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="fade">
          <div className="panel">
            <h3>📜 Activity Log — Kaun Kab Kya Kiya — Last 500</h3>
            <input value={logSearch} onChange={e => setLogSearch(e.target.value)} placeholder="🔍 Naam, Email, Dukaan, Role ya Kaam se dhoondo — jaise: Trash, Rosy, Manager..." className="input" style={{ marginBottom: 10 }} />
            <div className="row-flex" style={{ marginBottom: 12 }}>
              <span className="pill slate">{filteredLogs.length} entry dikh rahi hai</span>
              <button onClick={deleteDikhRaheLogs} className="btn red">🗑️ Dikh Rahi Entry Saaf Karo</button>
            </div>
            {filteredLogs.length === 0 && <p style={{ fontSize: 13.5 }}>Abhi koi Log nahi hai.</p>}
            {filteredLogs.map((l: any) => {
              const banda = users.find((x: any) => x.id === l.user_id || x.email === l.user_email)
              const dukaan = shopNaam(l.shop_id)
              return (
                <div key={l.id} className="row-between line" style={{ borderLeft: JARURI.includes(l.action) ? '4px solid #dc2626' : undefined, paddingLeft: JARURI.includes(l.action) ? 10 : undefined }}>
                  <span style={{ wordBreak: 'break-word' }}>
                    <b style={{ color: '#c4b5fd' }}>{banda?.full_name || l.user_email}</b>
                    {banda?.role ? ` (${banda.role})` : ''}
                    {banda?.phone ? ` • 📱 ${banda.phone}` : ''} — {l.action}{l.detail ? ` — ${l.detail}` : ''}
                    {dukaan ? ` • 🏪 ${dukaan}` : ''}
                  </span>
                  <span className="row-flex" style={{ whiteSpace: 'nowrap' }}>
                    <span className="muted">{new Date(l.created_at).toLocaleString('en-IN')}</span>
                    <button onClick={() => deleteLog(l)} className="btn dark">🗑️</button>
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'trash' && (
        <div className="pop">
          <h3 style={{ margin: '4px 0 4px' }}>🗑️ Trash ({trashShops.length})</h3>
          <p style={{ margin: '0 0 12px', color: '#64748b', fontSize: 12.5, lineHeight: 1.6 }}>
            Sab owner ki Trash wali dukaan yahi hai. 60 din pure hote hi apne aap hamesha ke liye delete ho jayegi. Koi jaldi karwaye toh yahi se kar do.
          </p>

          {trashShops.length === 0 && (
            <p style={{ textAlign: 'center', color: '#94a3b8', background: '#fff', padding: 24, borderRadius: 14 }}>🗑️ Trash khaali hai. Koi dukaan nahi padi.</p>
          )}

          {trashShops
            .slice()
            .sort((a: any, b: any) => new Date(a.deleted_at).getTime() - new Date(b.deleted_at).getTime())
            .map((s: any) => {
              const owner = users.find((x: any) => x.id === s.owner_id)
              const bache = trashDinBache(s)
              return (
                <div key={s.id} style={{ background: 'linear-gradient(135deg,#fff,#fef2f2)', border: '1px dashed #fca5a5', padding: 14, borderRadius: 14, marginBottom: 10 }}>
                  <b style={{ fontSize: 16, color: '#991b1b' }}>🗑️ {s.shop_name}</b><br />
                  <small style={{ color: '#64748b' }}>
                    {s.shop_type || ''}{s.address ? ` • ${s.address}` : ''}{s.phone ? ` • ${s.phone}` : ''}
                  </small><br />
                  <small style={{ color: '#334155' }}>
                    👤 {owner?.name || owner?.email || 'Owner nahi mila'}{owner?.name && owner?.email ? ` (${owner.email})` : ''}
                  </small><br />
                  <small style={{ color: '#64748b' }}>
                    Trash me gaya {new Date(s.deleted_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </small><br />
                  <small style={{ color: bache <= 7 ? '#dc2626' : '#92400e', fontWeight: 'bold' }}>
                    ⏳ {bache} din baad hamesha ke liye delete ho jayegi
                  </small>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    {owner && (
                      <button onClick={() => downloadBackup(owner)} disabled={busy} className="btn" style={{ background: '#f0fdf4', color: '#166534', padding: '10px 14px', borderRadius: 10, border: '1px solid #bbf7d0', fontWeight: 'bold' }}>
                        ⬇️ Owner Backup
                      </button>
                    )}
                    <button onClick={() => trashWapasLao(s)} disabled={busy} className="btn" style={{ background: '#16a34a', color: '#fff', padding: '10px 14px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>
                      ↩️ Wapas Lao
                    </button>
                    <button onClick={() => trashDeleteForever(s)} disabled={busy} className="btn" style={{ background: '#dc2626', color: '#fff', padding: '10px 14px', borderRadius: 10, border: 'none', fontWeight: 'bold' }}>
                      ☠️ Hamesha Ke Liye Delete
                    </button>
                  </div>
                </div>
              )
            })}
        </div>
      )}

      {tab === 'control' && (
        <div className="fade">
          <div className="panel" style={{ border: globalMaint ? '1px solid rgba(248,113,113,.55)' : undefined, marginBottom: 12 }}>
            <h3>🛠️ Global Maintenance Mode</h3>
            <p style={{ fontSize: 13.5, margin: '0 0 10px' }}>1 Button dabaye — Super Admin ko chhod ke sabki App band. Owner ko neeche wala message dikhega.</p>
            <input value={globalMaintMsg} onChange={e => setGlobalMaintMsg(e.target.value)} placeholder="Abhi Update chal raha hai — 10 Min baad aao" className="input" style={{ marginBottom: 10 }} />
            <div className="row-flex">
              <button onClick={toggleGlobalMaintenance} className={`btn ${globalMaint ? 'green' : 'red'}`}>{globalMaint ? '✅ Sabki App CHALU Karo' : '🛠️ Sabki App BAND Karo'}</button>
              <button onClick={saveGlobalMaintMsg} className="btn dark">💾 Message Save</button>
              <span className={`pill ${globalMaint ? 'red' : 'green'}`}>{globalMaint ? '🔴 ABHI BAND HAI' : '🟢 ABHI CHALU HAI'}</span>
            </div>
          </div>

          <div className="panel" style={{ marginTop: 12, border: ownerDelete ? '2px solid rgba(248,113,113,.7)' : '1px solid rgba(52,211,153,.5)' }}>
            <h3>☠️ Owner Ka Hamesha Delete</h3>
            <p style={{ fontSize: 13.5, margin: '0 0 12px', lineHeight: 1.7 }}>
              {ownerDelete
                ? 'Abhi ON hai. Har Owner apni Trash wali dukaan khud hamesha ke liye uda sakta hai.'
                : 'Abhi OFF hai. Owner sirf Trash me bhej sakta hai aur wapas la sakta hai. Hamesha wala delete sirf tumhare paas hai, Owner ko WhatsApp wala button dikhega.'}
            </p>
            <button onClick={toggleOwnerDelete} className={`btn ${ownerDelete ? 'red' : 'green'}`} style={{ width: '100%', padding: 14, fontSize: 14.5 }}>
              {ownerDelete ? '🔒 OFF Karo — Control Mere Paas Rakho' : '☠️ ON Karo — Owner Ko Delete Do'}
            </button>
          </div>

          <div className="panel" style={{ marginBottom: 12 }}>
            <h3>📲 Auto WhatsApp — Sabko Ek Saath</h3>
            <p style={{ fontSize: 13.5, margin: '0 0 10px' }}>Message likho, kisko bhejna hai chuno, button dabao. Har Owner ka WhatsApp khulega, Send dabana padega.</p>
            <select value={waTarget} onChange={e => setWaTarget(e.target.value)} className="input" style={{ marginBottom: 8 }}>
              <option value="all">🌍 Sab Owners ({owners.length})</option>
              <option value="trial">🎉 Sirf Trial wale ({trial})</option>
              <option value="paid">✅ Sirf Paid wale ({paid})</option>
              <option value="expiring">⚠️ Plan khatam hone wale ({expiringSoon.length})</option>
            </select>
            <textarea value={waMsg} onChange={e => setWaMsg(e.target.value)} rows={3} className="input" style={{ marginBottom: 8 }} placeholder="Naya Feature aa gaya!" />
            <p className="muted" style={{ margin: '0 0 9px' }}>Phone wale: {waList().filter(u => waNumber(u).length >= 12).length} / {waList().length} Owner</p>
            <div className="row-flex">
              <button onClick={sendWhatsAppAll} className="btn wa">📲 Sabko WhatsApp Bhejo</button>
              <button onClick={copyWaNumbers} className="btn dark">📋 Numbers Copy Karo</button>
            </div>
          </div>

          <div className="panel" style={{ marginBottom: 12 }}>
            <h3>🎛️ Ek Owner Ka Control</h3>
            <p style={{ fontSize: 13.5, margin: '0 0 10px' }}>Owner chuno — uski App band karo, Feature On/Off karo, Backup lo ya Restore karo.</p>
            <select value={controlOwner?.id || ''} onChange={e => setControlOwner(users.find(u => u.id === e.target.value) || null)} className="input" style={{ marginBottom: 12 }}>
              <option value="">— Owner Chuno —</option>
              {owners.map(u => <option key={u.id} value={u.id}>{u.full_name ? `${u.full_name} — ` : ''}{u.email} — {u.status} — {u.plan}{u.phone ? ` — 📱 ${u.phone}` : ' — 📱 Number khaali'}{u.maintenance ? ' — 🛠️ BAND' : ''}</option>)}
            </select>
            {!controlOwner && <p style={{ fontSize: 13.5, textAlign: 'center', color: '#8fa1bf' }}>Upar se Owner chuno, fir uska pura control yaha dikhega.</p>}
            {controlOwner && (
              <div>
                <div style={{ background: 'rgba(255,255,255,.05)', padding: 12, borderRadius: 13, marginBottom: 14 }}>
                  <div className="row-between">
                    <b style={{ fontSize: 15.5 }}>{controlOwner.full_name || controlOwner.email}</b>
                    <span className="pill slate">{controlOwner.status} • {controlOwner.plan}</span>
                  </div>
                  {samparkDabba(controlOwner)}
                </div>
                <div className="section-label">🛠️ Is Owner Ki App</div>
                <div className="row-flex" style={{ marginBottom: 16 }}>
                  <button onClick={() => toggleOwnerMaintenance(controlOwner)} className={`btn ${controlOwner.maintenance ? 'green' : 'red'}`}>{controlOwner.maintenance ? '✅ App CHALU Karo' : '🛠️ App BAND Karo'}</button>
                  <button onClick={() => setOwnerPhone(controlOwner)} className="btn wa">📞 WhatsApp Number Daalo</button>
                  <button onClick={() => giveGrace(controlOwner)} className="btn violet">🎁 Grace Do</button>
                  <button onClick={() => openShop(controlOwner)} className="btn blue">👁️ Dukaan Dekho</button>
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
                  <label className="btn violet">
                    ⬆️ Backup Restore Karo
                    <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) restoreBackup(controlOwner, f); e.target.value = '' }} />
                  </label>
                </div>
                <p className="muted" style={{ marginTop: 9 }}>Backup me Shops, Products, Customers, Ledger, Payments, Expenses, Stock Valuations, Transfers, Suppliers, Purchases, Sales, Day Close aur Staff — sab aayega.</p>
              </div>
            )}
          </div>

          <div className="panel">
            <h3>👥 Sab Owners — Jaldi Control</h3>
            {owners.slice(0, 50).map(u => (
              <div key={u.id} className="line">
                <div className="row-between">
                  <span style={{ wordBreak: 'break-word' }}>
                    <b>{u.full_name || u.email}</b>{' '}
                    <span className={`pill ${u.maintenance ? 'red' : 'green'}`}>{u.maintenance ? '🛠️ BAND' : '🟢 CHALU'}</span>{' '}
                    {u.plan === 'grace' && <span className="pill violet">🎁 GRACE</span>}
                  </span>
                  <span className="row-flex">
                    <button onClick={() => toggleOwnerMaintenance(u)} className={`btn ${u.maintenance ? 'green' : 'red'}`}>{u.maintenance ? 'Chalu' : 'Band'}</button>
                    <button onClick={() => giveGrace(u)} className="btn violet">🎁 Grace</button>
                    <button onClick={() => downloadBackup(u)} disabled={busy} className="btn teal">⬇️ Backup</button>
                    <button onClick={() => setControlOwner(u)} className="btn violet">🎛️ Feature</button>
                  </span>
                </div>
                {samparkDabba(u)}
              </div>
            ))}
            {owners.length > 50 && <p className="muted" style={{ marginTop: 10 }}>Pehle 50 dikh rahe hai. Baki ke liye upar Owner chuno ya Users me search karo.</p>}
          </div>
        </div>
      )}

      {tab === 'view' && viewOwner && (
        <div className="fade">
          <div className="panel" style={{ background: 'linear-gradient(135deg,#2e1065,#312e81)', border: '1px solid rgba(167,139,250,.45)', marginBottom: 12 }}>
            <h2 style={{ margin: '0 0 4px', fontSize: 'clamp(19px,4vw,26px)', color: '#fff' }}>👁️ Tu dekh raha hai: {viewOwner.full_name || viewOwner.email}</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: '#ddd6fe' }}>⚠️ Tu sirf dekh raha hai — Kuch badal nahi raha — Owner ka Password nahi chahiye!</p>
            {samparkDabba(viewOwner)}
            <p style={{ margin: '10px 0 0', fontSize: 13.5, wordBreak: 'break-word', color: '#e8edf7' }}>
              Shops: {viewData.shops.map((s: any) => s.shop_name || s.name).join(', ') || 'Koi Shop nahi'}
            </p>
            <div className="row-flex" style={{ marginTop: 12 }}>
              <select value={selectedShopId} onChange={e => setSelectedShopId(e.target.value)} className="input" style={{ flex: 1, minWidth: 200 }}>
                <option value="">— Kaunsi Shop me Ghusna hai? —</option>
                {viewData.shops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name || s.name}</option>)}
              </select>
              <button onClick={enterShop} className="btn red">🚀 Dukaan me Ghuso</button>
            </div>
          </div>

          {debugMsg && (
            <div className="panel" style={{ background: 'rgba(251,191,36,.1)', border: '1px solid rgba(251,191,36,.35)', fontSize: 12.5, lineHeight: 1.7, wordBreak: 'break-word', marginBottom: 12, color: '#fde68a' }}>
              <b>🔍 Debug — Kyu 0 Dikh Raha Hai?</b><br />{debugMsg}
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
              {viewData.products.slice(0, 10).map((p: any) => (
                <div key={p.id} className="row-between line">
                  <span style={{ wordBreak: 'break-word' }}>{p.name}</span>
                  <span className="muted" style={{ whiteSpace: 'nowrap' }}>Stock: {p.stock} • ₹{p.price}</span>
                </div>
              ))}
              {viewData.products.length === 0 && <p style={{ fontSize: 13.5 }}>Koi Stock nahi hai!</p>}
            </div>
            <div className="panel">
              <h3>👥 Iske Top Customers — 10</h3>
              {viewData.customers.slice(0, 10).map((c: any) => {
                const rows = viewData.ledger.filter((x: any) => x.customer_id === c.id)
                const uu = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
                const jj = rows.filter((x: any) => x.type === 'jama' && !isCashUpiBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
                const baki = uu - jj
                return (
                  <div key={c.id} className="row-between line">
                    <span style={{ wordBreak: 'break-word' }}>{c.name}{c.phone ? ` • ${c.phone}` : ''}</span>
                    <span style={{ color: baki > 0 ? '#f87171' : '#4ade80', fontWeight: 900, whiteSpace: 'nowrap' }}>Baki: ₹{baki}</span>
                  </div>
                )
              })}
              {viewData.customers.length === 0 && <p style={{ fontSize: 13.5 }}>Koi Customer nahi hai!</p>}
            </div>
          </div>

          <div className="panel" style={{ marginTop: 12 }}>
            <h3>📒 Last 10 Ledger Entries</h3>
            {viewData.ledger.slice(-10).reverse().map((l: any) => (
              <div key={l.id} className="row-between line">
                <span style={{ wordBreak: 'break-word' }}>{l.type} — {l.note}</span>
                <span className="muted" style={{ whiteSpace: 'nowrap' }}>₹{l.amount} • {new Date(l.created_at).toLocaleDateString('en-IN')}</span>
              </div>
            ))}
            {viewData.ledger.length === 0 && <p style={{ fontSize: 13.5 }}>Koi entry nahi hai.</p>}
          </div>
        </div>
      )}

      <details className="guide">
        <summary>📖 Super Admin Guide — Sab Kuch Ek Jagah</summary>
        <div style={{ fontSize: 13.5, lineHeight: 1.9, marginTop: 10 }}>
          1. <b>🔔 Khabar</b> wale button par laal ginti dikhegi jab payment pending ho ya koi dukaan Trash, Restore ya Delete kare. Dabane par list khulegi aur ginti saaf ho jayegi.<br />
          2. <b>📊 Dashboard</b> par peeli patti batayegi kitno ka number aur address khaali hai.<br />
          3. Plan khatam hone walon aur naye Owner ke neeche naam, number, email aur poora address dikhega, <b>📞 Call</b> aur <b>💬 WhatsApp</b> ke saath.<br />
          4. <b>👥 Users</b> me sabka dikhega. Jiska number khaali hai uske dabbe par peeli kinari lagegi.<br />
          5. Search me <b>naam, email, number, sheher, rajya ya PIN code</b> likh ke dhoondh sakte ho.<br />
          6. <b>➕ Naya Owner</b> dabane se signup ka link copy hoga, WhatsApp par bhej do.<br />
          7. <b>🎁 Grace</b> se kuch din ki mohlat do, dukaan wale ko pata nahi chalega.<br />
          8. <b>💰 Payments</b> me receipt ki photo yahi dikhegi, Approve karte hi plan on ho jayega aur bache din bhi bachenge.<br />
          9. <b>📜 Log</b> me aakhri 500 entry dikhengi. Naam, dukaan, role ya kaam se khoj sakte ho. Har entry ke saamne 🗑️ hai, aur dikh rahi entry ek saath bhi saaf kar sakte ho. Laal kinari wali entry jaruri hai.<br />
          10. <b>🛠️ Control</b> me sabki ya ek Owner ki app band kar sakte ho, feature on off kar sakte ho, backup le aur restore kar sakte ho. Backup me staff bhi jayega.<br />
          11. <b>🗑️ Delete</b> se pehle Backup zaroor lo. Delete ke baad login account Supabase ke Authentication page se hatana padega.<br />
          12. Ye jaankari <b>sirf tumhe</b> dikhti hai.
        </div>
      </details>
    </div>
  )
}
