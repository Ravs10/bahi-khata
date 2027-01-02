import { supabase } from './supabase'

const YAAD_MS = 0
function yaadPadho(key: string) {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const j = JSON.parse(raw)
    if (Date.now() - j.time > YAAD_MS) return null
    return j.data
  } catch (e) { return null }
}
function yaadRakho(key: string, data: any) {
  try { sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), data })) } catch (e) { }
}
export function yaadSaafKaro() {
  try { sessionStorage.removeItem('plan_yaad'); sessionStorage.removeItem('role_yaad') } catch (e) { }
}

export async function checkPlan() {
  const impKey = typeof window !== 'undefined' ? (localStorage.getItem('impersonate_shop_id') || '') : ''
  const yaad = yaadPadho('plan_yaad')
  if (yaad && yaad.impKey === impKey) return yaad.result
  const result: any = await checkPlanAsli()
  yaadRakho('plan_yaad', { impKey, result })
  return result
}

async function checkPlanAsli() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { allowed: false }
  const [{ data: p }, { data: set1 }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('app_settings').select('*').eq('id', 1).single(),
  ])
  if (!p) return { allowed: true }
  if (p.role === 'super_admin') return { allowed: true, profile: p }
  if (p.status === 'blocked') return { allowed: false, reason: 'blocked', profile: p }
  const impNow = typeof window !== 'undefined' ? localStorage.getItem('impersonate_shop_id') : null
  if (!impNow) {
    if (set1?.maintenance) return { allowed: false, reason: 'maintenance', profile: p, maintenance_msg: set1.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }
    if (p.maintenance) return { allowed: false, reason: 'maintenance', profile: p, maintenance_msg: p.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }
  }
  const isExpired = p.plan_expiry && new Date(p.plan_expiry) < new Date()
  if (isExpired) {
    const path = typeof window !== 'undefined' ? window.location.pathname : ''
    if (path === '/pay' || path.startsWith('/pay')) return { allowed: true, reason: 'expired', profile: p }
    return { allowed: false, reason: 'expired', profile: p }
  }
  return { allowed: true, profile: p }
}

export function getFeatures(profile: any) {
  return { billing: true, reminder: true, profit: true, reports: true, download: true, ...(profile?.features || {}) }
}
export async function checkFeature(key: 'billing' | 'reminder' | 'profit' | 'reports' | 'download') {
  const chk: any = await checkPlan()
  if (!chk.allowed) return chk
  if (chk.profile?.role === 'super_admin') return { allowed: true, profile: chk.profile }
  const impNow = typeof window !== 'undefined' ? localStorage.getItem('impersonate_shop_id') : null
  if (impNow) return { allowed: true, profile: chk.profile }
  const f = getFeatures(chk.profile)
  if (!f[key]) return { allowed: false, reason: 'feature_off', feature: key, profile: chk.profile }
  return { allowed: true, profile: chk.profile }
}

export function getCurrentShopId() {
  if (typeof window === 'undefined') return ''
  if (localStorage.getItem('impersonate_shop_id')) return localStorage.getItem('impersonate_shop_id') || ''
  return localStorage.getItem('current_shop_id') || ''
}
export function getCurrentShopName() {
  if (typeof window === 'undefined') return 'My Shop'
  if (localStorage.getItem('impersonate_shop_name')) return localStorage.getItem('impersonate_shop_name') || 'My Shop'
  return localStorage.getItem('current_shop_name') || 'My Shop'
}
export function getCurrentShopType() {
  if (typeof window === 'undefined') return 'General Store'
  if (localStorage.getItem('impersonate_shop_id')) return localStorage.getItem('impersonate_shop_type') || 'General Store'
  return localStorage.getItem('current_shop_type') || 'General Store'
}
export function isImpersonating() {
  if (typeof window === 'undefined') return false
  return !!localStorage.getItem('impersonate_shop_id')
}
export function rokImpersonate(kaam = 'Ye kaam') {
  if (!isImpersonating()) return false
  alert(`👁️ Tum sirf dekh rahe ho.\n\n${kaam} yaha se nahi hoga, warna asli dukaan ka hisaab badal jayega.\n\nPehle upar laal patti se ← Wapas Jao dabao.`)
  return true
}
export function getImpersonatedOwnerEmail() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('impersonate_owner') || ''
}

export async function saveShopToDatabase(shopId: string) {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('profiles').update({ current_shop_id: shopId || null }).eq('id', user.id)
  } catch (e) { }
}

async function applyShop(name: string, id: string, type?: string) {
  localStorage.setItem('current_shop_name', name)
  localStorage.setItem('current_shop_id', id)
  if (type) localStorage.setItem('current_shop_type', type)
  else {
    try {
      const { data } = await supabase.from('shops').select('shop_type').eq('id', id).single()
      localStorage.setItem('current_shop_type', data?.shop_type || 'General Store')
    } catch (e) { localStorage.setItem('current_shop_type', 'General Store') }
  }
  yaadSaafKaro()
  await saveShopToDatabase(id)
}

export async function setCurrentShop(name: string, id: string, type?: string) {
  if (isImpersonating()) { alert('👁️ Tum Impersonate me ho - Pehle Wapas Super Admin pe Jao!'); return }
  await applyShop(name, id, type)
  window.location.href = '/'
}

export async function clearCurrentShop() {
  try {
    Object.keys(localStorage).filter(k => k.startsWith('current_shop_')).forEach(k => localStorage.removeItem(k))
  } catch (e) { }
  yaadSaafKaro()
  await saveShopToDatabase('')
}

export async function exitToOwnerDashboard() {
  const my: any = await getMyRole(supabase)
  await clearCurrentShop()
  window.location.href = my.role === 'super_admin' ? '/super-admin' : '/all-shops'
}

export async function startImpersonate(shopName: string, shopId: string, ownerEmail: string, shopType?: string) {
  localStorage.setItem('impersonate_shop_id', shopId)
  localStorage.setItem('impersonate_shop_name', shopName)
  localStorage.setItem('impersonate_owner', ownerEmail)
  if (shopType) localStorage.setItem('impersonate_shop_type', shopType)
  else {
    try {
      const { data } = await supabase.from('shops').select('shop_type').eq('id', shopId).single()
      localStorage.setItem('impersonate_shop_type', data?.shop_type || 'General Store')
    } catch (e) { localStorage.setItem('impersonate_shop_type', 'General Store') }
  }
  yaadSaafKaro()
  window.location.href = '/'
}
export function stopImpersonate() {
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith('impersonate_') || k.startsWith('current_shop_'))
      .forEach(k => localStorage.removeItem(k))
  } catch (e) { }
  yaadSaafKaro()
  window.location.href = '/super-admin'
}

export async function getEffectiveOwnerId(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return ''
  const shopId = getCurrentShopId()
  if (shopId) {
    const { data: shopRow } = await supabase.from('shops').select('owner_id').eq('id', shopId).single()
    if (shopRow?.owner_id) return shopRow.owner_id
  }
  const impEmail = typeof window !== 'undefined' ? localStorage.getItem('impersonate_owner') || '' : ''
  if (impEmail) {
    const { data: prof } = await supabase.from('profiles').select('id').eq('email', impEmail).single()
    if (prof?.id) return prof.id
  }
  return user.id
}

export async function getMyRole(supabase: any) {
  const yaad = yaadPadho('role_yaad')
  if (yaad) return yaad
  const result: any = await getMyRoleAsli(supabase)
  if (result && result.userId) yaadRakho('role_yaad', result)
  return result
}

async function getMyRoleAsli(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { role: 'guest', email: '', name: '', shopIds: [], userId: '' }
  const [{ data: profile }, { data: myShops }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('shops').select('id').eq('owner_id', user.id).is('deleted_at', null),
  ])
  const myShopIds = (myShops || []).map((s: any) => s.id)
  if (profile?.role === 'super_admin') {
    return { role: 'super_admin', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: myShopIds, userId: user.id, savedShopId: profile?.current_shop_id || '' }
  }
  if (myShopIds.length > 0) {
    return { role: 'owner', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: myShopIds, userId: user.id, savedShopId: profile?.current_shop_id || '' }
  }
  const { data: members } = await supabase.from('shop_members').select('shop_id, role, is_blocked').eq('user_id', user.id)
  if (members && members.length > 0 && members[0].is_blocked) {
    return { role: 'blocked', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [], userId: user.id, savedShopId: '' }
  } if (members && members.length > 0) {
    return { role: members[0].role || 'manager', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [members[0].shop_id], userId: user.id, savedShopId: profile?.current_shop_id || '' }
  }
  return { role: profile?.role || 'owner', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [], userId: user.id, savedShopId: profile?.current_shop_id || '' }
}

async function shopLagao(supabase: any, id: string) {
  const { data: shop } = await supabase.from('shops').select('shop_name, shop_type').eq('id', id).single()
  if (!shop) return false
  localStorage.setItem('current_shop_name', shop.shop_name)
  localStorage.setItem('current_shop_id', id)
  localStorage.setItem('current_shop_type', shop.shop_type || 'General Store')
  return true
}

export async function fixShopForCurrentUser(supabase: any) {
  if (isImpersonating()) return
  const my: any = await getMyRole(supabase)
  const path = typeof window !== 'undefined' ? window.location.pathname : ''

  if (my.role === 'super_admin') {
    if (path.startsWith('/super-admin')) {
      if (getCurrentShopId() || my.savedShopId) await clearCurrentShop()
      return
    }
    const cur = getCurrentShopId()
    if (cur && my.shopIds.includes(cur)) { await shopLagao(supabase, cur); return }
    const saved = my.savedShopId || ''
    if (!cur && saved && my.shopIds.includes(saved) && path === '/') { await shopLagao(supabase, saved); return }
    if (cur) await clearCurrentShop()
    return
  }

  if (my.role === 'owner') {
    if (my.shopIds.length === 0) {
      if (getCurrentShopId()) await clearCurrentShop()
      return
    }
    if (my.shopIds.length > 1) {
      if (path.startsWith('/all-shops')) {
        if (getCurrentShopId() || my.savedShopId) await clearCurrentShop()
        return
      }
      const cur = getCurrentShopId()
      if (cur && my.shopIds.includes(cur)) { await shopLagao(supabase, cur); return }
      const saved = my.savedShopId || ''
      if (saved && my.shopIds.includes(saved)) { await shopLagao(supabase, saved); return }
      if (cur) await clearCurrentShop()
      return
    }
    const savedId = my.savedShopId || ''
    if (savedId && my.shopIds.includes(savedId)) {
      if (getCurrentShopId() !== savedId) {
        if (await shopLagao(supabase, savedId)) {
          if (typeof window !== 'undefined' && !sessionStorage.getItem('shop_synced')) {
            sessionStorage.setItem('shop_synced', '1')
            window.location.reload()
          }
        }
      } else await shopLagao(supabase, savedId)
      return
    }
    const curId = getCurrentShopId()
    if (curId && my.shopIds.includes(curId)) {
      await shopLagao(supabase, curId)
      if (savedId !== curId) await saveShopToDatabase(curId)
      return
    }
    const { data: shop } = await supabase.from('shops').select('shop_name, shop_type').eq('id', my.shopIds[0]).single()
    if (shop) await applyShop(shop.shop_name, my.shopIds[0], shop.shop_type)
    return
  }

  if (my.shopIds.length === 0) {
    if (getCurrentShopId()) await clearCurrentShop()
    return
  }
  if (getCurrentShopId() !== my.shopIds[0]) {
    const { data: shop } = await supabase.from('shops').select('shop_name, shop_type').eq('id', my.shopIds[0]).single()
    if (shop) await applyShop(shop.shop_name, my.shopIds[0], shop.shop_type)
  } else {
    await shopLagao(supabase, my.shopIds[0])
    if (my.savedShopId !== my.shopIds[0]) await saveShopToDatabase(my.shopIds[0])
  }
}

export async function landingPathAfterLogin(): Promise<string> {
  try {
    yaadSaafKaro()
    if (isImpersonating()) return '/'
    const my: any = await getMyRole(supabase)
    if (my.role === 'super_admin') { await clearCurrentShop(); return '/super-admin' }
    if (my.role === 'owner' && my.shopIds.length > 1) { await clearCurrentShop(); return '/all-shops' }
    return '/'
  } catch (e) { return '/' }
}

export function ownerDisplayName(name?: string, email?: string) {
  let n = (name || '').trim()
  if (!n || n.includes('@')) n = (email || n || '').split('@')[0]
  n = n.replace(/[._-]+/g, ' ').trim()
  if (!n) return 'Owner'
  const first = n.split(' ')[0]
  return first.charAt(0).toUpperCase() + first.slice(1)
}

export function ownerDashboardTitle(name?: string, email?: string) {
  const n = ownerDisplayName(name, email)
  if (n === 'Owner') return 'Owner Dashboard'
  return n.endsWith('s') || n.endsWith('S') ? `${n}' Dashboard` : `${n}'s Dashboard`
}

// ⭐ NAYA - Manager/Staff ka bada kaam Owner ke paas request banke jayega
export async function approvalBhejo(shopId: string, actionType: string, actionData: any) {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { ok: false, msg: 'Login nahi hai, pehle login karo.' }
    if (!shopId) return { ok: false, msg: 'Dukaan nahi mili, page refresh karke dobara try karo.' }
    const { data: purani } = await supabase.from('approval_requests')
      .select('id, action_data').eq('shop_id', shopId).eq('action_type', actionType).eq('status', 'pending')
    const wahi = (purani || []).find((r: any) =>
      actionData?.product_id && r.action_data?.product_id === actionData.product_id)
    if (wahi) return { ok: false, msg: '⏳ Isi kaam ki request pehle se Owner ke paas padi hai.\n\nDobara bhejne ki zaroorat nahi, Owner ke faisle ka intezaar karo.' }
    const { error } = await supabase.from('approval_requests').insert([{
      shop_id: shopId, requested_by: user.id, action_type: actionType,
      action_data: { ...actionData, requested_email: user.email || '' }, status: 'pending',
    }])
    if (error) return { ok: false, msg: 'Request nahi gayi: ' + error.message }
    logKaam('📩 Request Bheji', `${actionType} - ${actionData?.product_name || actionData?.name || ''}`)
    return { ok: true, msg: '📩 Request Owner ko bhej di!\n\nOwner approve karega tabhi ye kaam hoga. Tab tak sab waisa ka waisa rahega.' }
  } catch (e: any) {
    return { ok: false, msg: 'Request nahi gayi: ' + (e?.message || 'kuch gadbad hui') }
  }
}

// ⭐ NAYA - Kisne kya kiya, record rakho
export async function logKaam(action: string, detail = '') {
  try {
    if (isImpersonating()) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const shopId = getCurrentShopId()
    if (!shopId) return
    await supabase.from('activity_logs').insert([{
      shop_id: shopId, user_id: user.id, user_email: user.email || '',
      action, detail,
    }])
  } catch (e) { }
}
