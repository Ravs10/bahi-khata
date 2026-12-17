import { supabase } from './supabase'
export async function logActivity(action: string, detail: string = '') {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const shopId = localStorage.getItem('current_shop_id') || null
    await supabase.from('activity_logs').insert({
      user_id: user.id,
      user_email: user.email,
      shop_id: shopId,
      action, detail
    })
  } catch(e) {}
}
