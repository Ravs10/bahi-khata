import { supabase } from './supabase'

// 👑 SUPER ADMIN GUARD - Plan Check - Trial / Block / Expired
// ⭐ LEVEL 3 - Maintenance bhi yahi se check hoga - Poori App band
export async function checkPlan() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { allowed: false }
  const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!p) return { allowed: true }
  if (p.role === 'super_admin') return { allowed: true, profile: p }
  if (p.status === 'blocked') return { allowed: false, reason: 'blocked', profile: p }
  // ⭐ NAYA - 7. Maintenance Mode - Super Admin upar hi nikal gaya, Impersonate me bhi band nahi hoga
  const impNow = typeof window !== 'undefined' ? localStorage.getItem('impersonate_shop_id') : null
  if (!impNow) {
    try {
      const { data: set1 } = await supabase.from('app_settings').select('*').eq('id', 1).single()
      if (set1?.maintenance) {
        return { allowed: false, reason: 'maintenance', profile: p, maintenance_msg: set1.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }
      }
    } catch (e) { }
    if (p.maintenance) {
      return { allowed: false, reason: 'maintenance', profile: p, maintenance_msg: p.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }
    }
  }
  const isExpired = p.plan_expiry && new Date(p.plan_expiry) < new Date()
  if (isExpired) {
    const path = typeof window !== 'undefined' ? window.location.pathname : ''
    if (path === '/pay' || path.startsWith('/pay')) return { allowed: true, reason: 'expired', profile: p }
    return { allowed: false, reason: 'expired', profile: p }
  }
  return { allowed: true, profile: p }
}

// ⭐ NAYA - 8. Feature On / Off - Billing / Reminder / Profit / Reports / Download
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
  // 👁️ Impersonate me hai toh - Super Admin wali Shop dikhao
  if (localStorage.getItem('impersonate_shop_id')) return localStorage.getItem('impersonate_shop_id') || ''
  return localStorage.getItem('current_shop_id') || ''
}
export function getCurrentShopName() {
  if (typeof window === 'undefined') return 'My Shop'
  if (localStorage.getItem('impersonate_shop_name')) return localStorage.getItem('impersonate_shop_name') || 'My Shop'
  return localStorage.getItem('current_shop_name') || 'My Shop'
}
export function isImpersonating() {
  if (typeof window === 'undefined') return false
  return !!localStorage.getItem('impersonate_shop_id')
}
export function getImpersonatedOwnerEmail() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('impersonate_owner') || ''
}

// ⭐ NAYA - Chuni hui dukaan DATABASE me save karo
// Taaki dusre phone par bhi wahi dukaan khule
export async function saveShopToDatabase(shopId: string) {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('profiles').update({ current_shop_id: shopId || null }).eq('id', user.id)
  } catch (e) { }
}

// ⭐ NAYA - Phone me bhi likho aur Database me bhi
// Phone wala isliye rakha hai taaki page turant khule, intezaar na karna pade
async function applyShop(name: string, id: string) {
  localStorage.setItem('current_shop_name', name)
  localStorage.setItem('current_shop_id', id)
  await saveShopToDatabase(id)
}

// 🔒 SET SHOP - Manager / Impersonate me Block
// 👑 Multi shop owner ke liye yahi Enter hai - dabaye tabhi dukaan chuni jayegi
export async function setCurrentShop(name: string, id: string) {
  // Impersonate me hai toh Switch mat karne do
  if (isImpersonating()) { alert('👁️ Tu Impersonate me hai - Pehle Wapas Super Admin pe Jao!'); return }
  // Manager hai toh - Switch mat karne do - Ye check Shop-Setup page me bhi hai - Yahan Double Lock hai
  const myRoleNow = typeof window !== 'undefined' ? localStorage.getItem('my_role_cache') : null
  // Note: Role ka Pakka Check fixShopForCurrentUser me hota hai - Yahan sirf Impersonate Lock kaafi hai
  // ⭐ Pehle Database me save karo, phir page badlo
  // Warna page badalte hi save wala kaam adhoora reh jayega
  await applyShop(name, id)
  window.location.href = '/'
}

// 👑 Koi dukaan chuni nahi - Owner apni jagah par hai
// Database se saaf hone tak ruko, warna page badalte hi kaam adhoora reh jayega
export async function clearCurrentShop() {
  localStorage.removeItem('current_shop_id')
  localStorage.removeItem('current_shop_name')
  // ⭐ Database se bhi saaf kar do
  await saveShopToDatabase('')
}

// ⬅️ Dukaan chhod kar Owner Dashboard par wapas
export async function exitToOwnerDashboard() {
  await clearCurrentShop()
  window.location.href = '/all-shops'
}

// 👁️ Super Admin - Kisi ki Dukaan me Ghusna
export function startImpersonate(shopName: string, shopId: string, ownerEmail: string) {
  localStorage.setItem('impersonate_shop_id', shopId)
  localStorage.setItem('impersonate_shop_name', shopName)
  localStorage.setItem('impersonate_owner', ownerEmail)
  window.location.href = '/'
}
export function stopImpersonate() {
  localStorage.removeItem('impersonate_shop_id')
  localStorage.removeItem('impersonate_shop_name')
  localStorage.removeItem('impersonate_owner')
  window.location.href = '/super-admin'
}

// ✅ NAYA - Har Page ke liye - Asli Owner ka ID - Impersonate me Owner ka, Normal me Apna
export async function getEffectiveOwnerId(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return ''
  const impShopId = typeof window !== 'undefined' ? localStorage.getItem('impersonate_shop_id') : null
  if (!impShopId) return user.id
  // Shop se Owner nikalo
  const { data: shopRow } = await supabase.from('shops').select('owner_id').eq('id', impShopId).single()
  if (shopRow?.owner_id) return shopRow.owner_id
  // Nahi mila toh Email se dhoondo
  const impEmail = typeof window !== 'undefined' ? localStorage.getItem('impersonate_owner') || '' : ''
  if (impEmail) {
    const { data: prof } = await supabase.from('profiles').select('id').eq('email', impEmail).single()
    if (prof?.id) return prof.id
  }
  return user.id
}

export async function getMyRole(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { role: 'guest', email: '', name: '', shopIds: [], userId: '' }
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (profile?.role === 'super_admin') {
    return { role: 'super_admin', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [], userId: user.id }
  }
  // 🔒 RULE: Agar khud Owner hai (uski apni Shop hai) -> Hamesha Owner hi rahega
  // Manager/Staff sirf tab jab uski khud ki koi Shop nahi hai
  const { data: myShops } = await supabase.from('shops').select('id').eq('owner_id', user.id)
  if (myShops && myShops.length > 0) {
    return { role: 'owner', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: myShops.map((s: any) => s.id), userId: user.id, savedShopId: profile?.current_shop_id || '' }
  }
  const { data: members } = await supabase.from('shop_members').select('shop_id, role').eq('user_id', user.id)
  if (members && members.length > 0) {
    // Manager = Sirf 1 Shop - Pehli wali hi - Dusri kabhi nahi
    return { role: members[0].role || 'manager', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [members[0].shop_id], userId: user.id, savedShopId: profile?.current_shop_id || '' }
  }
  return { role: profile?.role || 'owner', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [], userId: user.id, savedShopId: profile?.current_shop_id || '' }
}

export async function fixShopForCurrentUser(supabase: any) {
  // 👁️ Impersonate me hai toh Fix mat karo - Sabse Pehle Check
  if (isImpersonating()) return
  const my: any = await getMyRole(supabase)
  // 👑 Super Admin ki koi dukaan nahi - Uska Shop Fix mat karo
  if (my.role === 'super_admin') return

  if (my.role === 'owner') {
    if (my.shopIds.length === 0) {
      // Dukaan hai hi nahi - purani padi ho toh saaf kar do
      if (getCurrentShopId()) await clearCurrentShop()
      return
    }

    // 👑 MULTI SHOP OWNER - Kisi dukaan me zabardasti mat bithao
    // Enter dabaye tabhi dukaan chuni jayegi, warna apne dashboard par rahega
    if (my.shopIds.length > 1) {
      const path = typeof window !== 'undefined' ? window.location.pathname : ''
      // Owner Dashboard par hai matlab kisi dukaan me nahi hai
      if (path.startsWith('/all-shops')) {
        if (getCurrentShopId() || my.savedShopId) await clearCurrentShop()
        return
      }
      // Phone wali dukaan sahi hai toh wahi rehne do - refresh par bahar nahi phenkna
      const cur = getCurrentShopId()
      if (cur && my.shopIds.includes(cur)) return
      // Phone me nahi, Database me hai - dusre phone par chuni thi
      const saved = my.savedShopId || ''
      if (saved && my.shopIds.includes(saved)) {
        const { data: shop } = await supabase.from('shops').select('shop_name').eq('id', saved).single()
        if (shop) {
          localStorage.setItem('current_shop_name', shop.shop_name)
          localStorage.setItem('current_shop_id', saved)
        }
        return
      }
      // Kuch chuna hi nahi hai, ya purani galat dukaan padi hai
      // Saaf karke bahar hi rehne do - pehli dukaan apne aap nahi chunenge
      if (cur) await clearCurrentShop()
      return
    }

    // ⭐ EK DUKAAN WALA OWNER - Pehle jaisa hi, seedha apni dukaan me
    // Pehle DATABASE wali dukaan dekho
    // Dusre phone par dukaan badli thi toh yaha bhi wahi khulegi
    const savedId = my.savedShopId || ''
    if (savedId && my.shopIds.includes(savedId)) {
      if (getCurrentShopId() !== savedId) {
        const { data: shop } = await supabase.from('shops').select('shop_name').eq('id', savedId).single()
        if (shop) {
          localStorage.setItem('current_shop_name', shop.shop_name)
          localStorage.setItem('current_shop_id', savedId)
          // ⭐ Page ko dobara kholo taaki sahi dukaan ka data aaye
          // Sirf tab jab page pehle se galat dukaan par khula ho
          if (typeof window !== 'undefined' && !sessionStorage.getItem('shop_synced')) {
            sessionStorage.setItem('shop_synced', '1')
            window.location.reload()
          }
        }
      }
      return
    }

    const curId = getCurrentShopId()
    // ⭐ Phone wali dukaan sahi hai toh use Database me bhi likh do
    if (curId && my.shopIds.includes(curId)) {
      if (savedId !== curId) await saveShopToDatabase(curId)
      return
    }

    // ⭐ Dukaan chuni nahi hai, ya kisi aur ki padi hai, ya delete ho gayi hai
    // Toh Owner ki pehli dukaan apne aap chun lo
    const { data: shop } = await supabase.from('shops').select('shop_name').eq('id', my.shopIds[0]).single()
    if (shop) await applyShop(shop.shop_name, my.shopIds[0])
    return
  }

  // Manager / Staff - Sirf Apni 1 Shop - Switch Shop Button bhi kaam nahi karega
  if (my.shopIds.length === 0) {
    // ⭐ NAYA - Manager hata diya gaya hai ya dukaan delete ho gayi
    // Purani dukaan phone aur database dono se saaf kar do
    // Warna hataya gaya aadmi purani dukaan dekhta rahega
    if (getCurrentShopId()) await clearCurrentShop()
    return
  }
  if (getCurrentShopId() !== my.shopIds[0]) {
    const { data: shop } = await supabase.from('shops').select('shop_name').eq('id', my.shopIds[0]).single()
    if (shop) await applyShop(shop.shop_name, my.shopIds[0])
  } else if (my.savedShopId !== my.shopIds[0]) {
    await saveShopToDatabase(my.shopIds[0])
  }
}

// ⭐ Login ke baad kaha land kare
// Ek se zyada dukaan wala Owner apne dashboard par, kisi dukaan me nahi
// Baki sab apne Dashboard par
export async function landingPathAfterLogin(): Promise<string> {
  try {
    if (isImpersonating()) return '/'
    const my: any = await getMyRole(supabase)
    if (my.role === 'owner' && my.shopIds.length > 1) {
      // 👑 Purani chuni dukaan saaf karo - login matlab apni jagah se shuru
      await clearCurrentShop()
      return '/all-shops'
    }
    return '/'
  } catch (e) {
    return '/'
  }
}

// 👑 OWNER KA NAAM - Profile se, na mile toh email ke pehle hisse se
// Header ke liye: Ravish (Owner)
export function ownerDisplayName(name?: string, email?: string) {
  let n = (name || '').trim()
  if (!n || n.includes('@')) n = (email || n || '').split('@')[0]
  n = n.replace(/[._-]+/g, ' ').trim()
  if (!n) return 'Owner'
  const first = n.split(' ')[0]
  return first.charAt(0).toUpperCase() + first.slice(1)
}

// 👑 Page ke upar bada naam: Ravish's Dashboard
// Naam s par khatam ho toh James' Dashboard, James's nahi
export function ownerDashboardTitle(name?: string, email?: string) {
  const n = ownerDisplayName(name, email)
  if (n === 'Owner') return 'Owner Dashboard'
  return n.endsWith('s') || n.endsWith('S') ? `${n}' Dashboard` : `${n}'s Dashboard`
}
