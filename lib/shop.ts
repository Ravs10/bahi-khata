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

// SaaS Logic - Har Signup Apni Duniya ka Owner hai
export async function getMyRole(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { role: 'guest', email: '', name: '', shopIds: [], userId: '' }
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()

  // 1. Kisi ki dukaan me Staff / Manager hai? -> Toh wo Staff hai, Owner nahi
  const { data: members } = await supabase.from('shop_members').select('shop_id, role').eq('user_id', user.id)
  if (members && members.length > 0) {
    return { role: members[0].role || 'manager', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: members.map((m: any) => m.shop_id), userId: user.id }
  }

  // 2. Nahi toh - Ye Naya Owner hai - Apni duniya ka Owner - Chahe uski 0 dukaan ho
  return { role: 'owner', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [], userId: user.id }
}

export async function fixShopForCurrentUser(supabase: any) {
  const my = await getMyRole(supabase)
  if (my.role === 'owner') return
  if (my.shopIds.length === 0) return
  if (getCurrentShopId() !== my.shopIds[0]) {
    const { data: shop } = await supabase.from('shops').select('shop_name').eq('id', my.shopIds[0]).single()
    if (shop) setCurrentShop(shop.shop_name, my.shopIds[0])
  }
}
