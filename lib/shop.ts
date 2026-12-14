// Staff ko sirf uski dukaan - Owner ko sab dukaan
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

// Staff Login karte hi uski dukaan Auto-Set ho jaye - Koi aur dukaan khol hi na paye
export async function fixShopForCurrentUser(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) return
  if (profile.role === 'owner') return // Owner ko sab chalega - Kuch mat karo

  // Staff / Manager hai - Uski dukaan kaunsi hai?
  const { data: members } = await supabase.from('shop_members').select('shop_id, shops:shop_id (shop_name)').eq('user_id', user.id)
  if (!members || members.length === 0) return
  const myShop = members[0]
  const current = getCurrentShopId()
  // Agar uski dukaan alag hai ya khali hai - Toh uski wali dukaan pe lock kar do
  if (current !== myShop.shop_id) {
    setCurrentShop((myShop.shops as any)?.shop_name || 'My Shop', myShop.shop_id)
  }
}
