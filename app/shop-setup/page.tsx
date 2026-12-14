async function load() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) { window.location.href = '/login'; return }

  const { data: members } = await supabase.from('shop_members').select('shop_id, role').eq('user_id', user.id)
  const isManager = members && members.length > 0

  // MANAGER / STAFF hai - Sirf uski dukaan
  if (isManager) {
    const shopIds = members.map((m: any) => m.shop_id)
    const { data } = await supabase.from('shops').select('*').in('id', shopIds).order('created_at')
    setShops(data || [])
    setIsOwner(false)
    if (data) {
      for (const s of data) {
        const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
        setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
      }
    }
    // Manager ke liye Pending Requests bhi load karo
    const { data: req } = await supabase.from('staff_requests').select('*').eq('status', 'pending')
    setStaffRequests(req || [])
    return
  }

  // OWNER hai - Sab dukaan
  setIsOwner(true)
  const { data } = await supabase.from('shops').select('*').order('created_at')
  setShops(data || [])
  if (data) {
    for (const s of data) {
      const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
      setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
    }
  }
  const { data: req } = await supabase.from('staff_requests').select('*').eq('status', 'pending')
  setStaffRequests(req || [])
  const { data: appr } = await supabase.from('approval_requests').select('*').eq('status', 'pending')
  setApprovals(appr || [])
}
