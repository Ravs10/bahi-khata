import { supabase } from './supabase'

export async function getUser() {
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function getProfile(userId: string) {
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).single()
  return data
}

export async function getMyShops(userId: string) {
  // Owner hai toh uski saari dukaan
  // Staff hai toh sirf wahi dukaan jiska wo member hai
  const profile = await getProfile(userId)
  if (!profile) return []
  if (profile.role === 'owner') {
    const { data } = await supabase.from('shops').select('*').is('deleted_at', null).eq('owner_id', userId).order('created_at')
    // Purani dukaan jisme owner_id nahi hai - Wo bhi dikhao (Migration ke liye)
    if (!data || data.length === 0) {
      const { data: all } = await supabase.from('shops').select('*').is('deleted_at', null).order('created_at')
      return all || []
    }
    return data || []
  }
  // Staff hai
  const { data: members } = await supabase.from('shop_members').select('shop_id').eq('user_id', userId)
  const shopIds = (members || []).map((m: any) => m.shop_id)
  if (shopIds.length === 0) return []
  const { data } = await supabase.from('shops').select('*').in('id', shopIds).is('deleted_at', null)
  return data || []
}

export async function logout() {
  await supabase.auth.signOut()
  localStorage.removeItem('current_shop_id')
  localStorage.removeItem('current_shop_name')
  window.location.href = '/login'
}
