export function getCurrentShopId() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('current_shop_id') || ''
}
export function getCurrentShopName() {
  if (typeof window === 'undefined') return 'Rav Kirana Store'
  return localStorage.getItem('current_shop_name') || 'Rav Kirana Store'
}
export function setCurrentShop(name: string, id: string) {
  localStorage.setItem('current_shop_name', name)
  localStorage.setItem('current_shop_id', id)
  window.location.href = '/'
}

// Kaun hai? Owner / Manager / Staff - shop_members se pakka pata chalega
export async function getMyRole(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { role: 'guest', email: '', name: '', shopIds: [] }
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  const { data: members } = await supabase.from('shop_members').select('shop_id, role').eq('user_id', user.id)
  // Agar shop_members me hai - Toh wo Manager/Staff hai - Chahe profile me kuch bhi likha ho
  if (members && members.length > 0) {
    return { role: members[0].role || 'manager', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: members.map((m: any) => m.shop_id), userId: user.id }
  }
  return { role: 'owner', email: profile?.email || user.email, name: profile?.full_name || user.email, shopIds: [], userId: user.id }
}

export async function fixShopForCurrentUser(supabase: any) {
  const my = await getMyRole(supabase)
  if (my.role === 'owner') return
  if (my.shopIds.length === 0) return
  // Manager hai - Uski dukaan pe lock karo - Dusri dukaan khul hi nahi sakti
  if (getCurrentShopId() !== my.shopIds[0]) {
    const { data: shop } = await supabase.from('shops').select('shop_name').eq('id', my.shopIds[0]).single()
    setCurrentShop(shop?.shop_name || 'My Shop', my.shopIds[0])
  }
}

// Manager ka kaam - Owner Approval ke liye bhejo
export async function requestApproval(supabase: any, shopId: string, actionType: string, actionData: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  const my = await getMyRole(supabase)
  if (my.role === 'owner') return { approved: true } // Owner ko approval nahi chahiye
  await supabase.from('approval_requests').insert([{ shop_id: shopId, requested_by: user.id, action_type: actionType, action_data: actionData, status: 'pending' }])
  return { approved: false }
}
