import { supabase } from './supabase'

// 👑 SUPER ADMIN GUARD - Plan Check - Trial / Block / Expired
export async function checkPlan() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { allowed: false }
  const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!p) return { allowed: true } // Purana Owner - Profile nahi hai toh chalne do
  if (p.role === 'super_admin') return { allowed: true, profile: p }

  // 🚫 BLOCKED - Pay Page pe bhi nahi ja sakta - Pehle Admin se Unblock karwaye
  if (p.status === 'blocked') return { allowed: false, reason: 'blocked', profile: p }

  // ⏰ EXPIRED - Lekin Pay Page pe jaane do - Nahi toh Pay karega kaise?
  const isExpired = p.plan_expiry && new Date(p.plan_expiry) < new Date()
  if (isExpired) {
    const path = typeof window !== 'undefined' ? window.location.pathname : ''
    // Agar Pay Page pe hai toh chalne do - Baaki sab jagah roko
    if (path === '/pay' || path.startsWith('/pay')) {
      return { allowed: true, reason: 'expired', profile: p }
    }
    return { allowed: false, reason: 'expired', profile: p }
  }
  return { allowed: true, profile: p }
}

export function getCurrentShopId() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('current_shop_id') || ''
}

export function getCurrentShopName() {
  if (typeof window === 'undefined') return 'My Shop'
  return localStorage.getItem('current_shop_name') || 'My Shop'
}

export function setCurrentShop(name: string, id: string) {
  localStorage.setItem('current_shop_name', name)
  localStorage.setItem('current_shop_id', id)
  window.location.href = '/'
}

export function clearCurrentShop() {
  localStorage.removeItem('current_shop_id')
  localStorage.removeItem('current_shop_name')
}

// SaaS Logic - Har Signup Apni Duniya ka Owner hai
export async function getMyRole(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { role: 'guest', email: '', name: '', shopIds: [], userId: '' }
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()

  // 👑 FIX - Agar Profile me Super Admin hai toh wahi batao - Owner mat batao
  if (profile?.role === 'super_admin') {
    return { role: 'super_admin', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [], userId: user.id }
  }

  // 1. Kisi ki dukaan me Staff / Manager hai? -> Toh wo Staff hai, Owner nahi
  const { data: members } = await supabase.from('shop_members').select('shop_id, role').eq('user_id', user.id)
  if (members && members.length > 0) {
    return { role: members[0].role || 'manager', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: members.map((m: any) => m.shop_id), userId: user.id }
  }

  // 2. Nahi toh - Ye Naya Owner hai - Apni duniya ka Owner - Chahe uski 0 dukaan ho
  // 3. Apni khud ki dukaan nikaalo - Sirf owner_id se
  const { data: myShops } = await supabase.from('shops').select('id').eq('owner_id', user.id)
  return { role: profile?.role || 'owner', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: (myShops || []).map((s: any) => s.id), userId: user.id }
}

export async function fixShopForCurrentUser(supabase: any) {
  const my = await getMyRole(supabase)
  // 👑 Super Admin ki koi dukaan nahi - Uska Shop Fix mat karo
  if (my.role === 'super_admin') return
  if (my.role === 'owner') {
    // Owner hai - Agar LocalStorage me kisi aur ki dukaan padi hai, toh hata do
    const curId = getCurrentShopId()
    if (curId && !my.shopIds.includes(curId)) {
      clearCurrentShop()
      return
    }
    return
  }
  if (my.shopIds.length === 0) return
  if (getCurrentShopId() !== my.shopIds[0]) {
    const { data: shop } = await supabase.from('shops').select('shop_name').eq('id', my.shopIds[0]).single()
    if (shop) setCurrentShop(shop.shop_name, my.shopIds[0])
  }
}
