'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { setCurrentShop, getCurrentShopId, getMyRole, ownerDashboardTitle, clearCurrentShop } from '../../lib/shop'
import { downloadShopBackup, trashShop } from '../../lib/backup'

export default function ShopSetup() {
  const [shops, setShops] = useState<any[]>([])
  const [name, setName] = useState('')
  const [type, setType] = useState('General Store')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [owner, setOwner] = useState('')
  const [upi, setUpi] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<any>(null)
  const [members, setMembers] = useState<any>({})
  const [staffEmail, setStaffEmail] = useState('')
  const [staffShop, setStaffShop] = useState('')
  const [staffRole, setStaffRole] = useState('manager')
  const [staffMsg, setStaffMsg] = useState('')
  const [isOwner, setIsOwner] = useState(true)
  const [staffRequests, setStaffRequests] = useState<any[]>([])
  const [approvals, setApprovals] = useState<any[]>([])
  const [myEmail, setMyEmail] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const [people, setPeople] = useState<any>({})
  const [transferRequests, setTransferRequests] = useState<any[]>([])
  const [transferItems, setTransferItems] = useState<any[]>([])
  const [savingShop, setSavingShop] = useState(false)
  const [ownerName, setOwnerName] = useState('')
  const [shopCount, setShopCount] = useState(0)
  const [busyDelete, setBusyDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  async function loadTransfers(shopIds: any[]) {
    if (!shopIds || shopIds.length === 0) { setTransferRequests([]); setTransferItems([]); return }
    try {
      const { data: tr } = await supabase.from('stock_transfers').select('*').eq('status', 'pending').in('from_shop_id', shopIds).order('created_at', { ascending: false })
      setTransferRequests(tr || [])
      const ids = (tr || []).map((t: any) => t.id)
      if (ids.length > 0) {
        const { data: it } = await supabase.from('stock_transfer_items').select('*').in('transfer_id', ids)
        setTransferItems(it || [])
      } else setTransferItems([])
    } catch (e) { setTransferRequests([]); setTransferItems([]) }
  }

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    setMyEmail(user.email || '')
    const my: any = await getMyRole(supabase)
    setOwnerName(my.name || '')
    setShopCount(my.shopIds?.length || 0)
    const { data: members } = await supabase.from('shop_members').select('shop_id, role').eq('user_id', user.id)
    const isManager = my.role !== 'owner' && members && members.length > 0
    if (isManager) {
      const shopIds = members.map((m: any) => m.shop_id)
      const { data } = await supabase.from('shops').select('*').in('id', shopIds).is('deleted_at', null).order('created_at')
      setShops(data || [])
      setIsOwner(false)
      if (data) {
        for (const s of data) {
          const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
          setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
          const { data: ppl } = await supabase.rpc('get_shop_people', { p_shop: s.id })
          setPeople((prev: any) => ({ ...prev, [s.id]: ppl || [] }))
        }
      }
      const { data: req } = await supabase.from('staff_requests').select('*').in('shop_id', shopIds).eq('status', 'pending')
      setStaffRequests(req || [])
      const { data: appr } = await supabase.from('approval_requests').select('*').in('shop_id', shopIds).eq('status', 'pending')
      setApprovals(appr || [])
      await loadTransfers(shopIds)
      return
    }
    setIsOwner(true)
    const { data } = await supabase.from('shops').select('*').eq('owner_id', user.id).is('deleted_at', null).order('created_at')
    setShops(data || [])
    if (data) {
      for (const s of data) {
        const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
        setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
        const { data: ppl } = await supabase.rpc('get_shop_people', { p_shop: s.id })
        setPeople((prev: any) => ({ ...prev, [s.id]: ppl || [] }))
      }
    }
    const myShopIds = (data || []).map((s: any) => s.id)
    if (myShopIds.length > 0) {
      const { data: req } = await supabase.from('staff_requests').select('*').in('shop_id', myShopIds).eq('status', 'pending')
      setStaffRequests(req || [])
      const { data: appr } = await supabase.from('approval_requests').select('*').in('shop_id', myShopIds).eq('status', 'pending')
      setApprovals(appr || [])
      await loadTransfers(myShopIds)
    } else {
      setStaffRequests([]); setApprovals([]); setTransferRequests([]); setTransferItems([])
    }
  }
  useEffect(() => { load() }, [])

  function resetForm() {
    setName(''); setType('General Store'); setPhone(''); setAddress(''); setOwner(''); setUpi(''); setEditingId(null)
  }
  function upiSahiHai(v: string) { return /^[a-z0-9._-]{2,}@[a-z]{2,}$/i.test(v.trim()) }
  function saafPhone(v: string) {
    const ank = v.replace(/[^0-9]/g, '')
    if (!ank) return ''
    return ank.slice(-10)
  }
  function phoneSahiHai(v: string) {
    const ank = v.replace(/[^0-9]/g, '')
    return ank.length >= 10 && ank.length <= 12
  }
  function pooraAddress(p: any) { return [p.address, p.city, p.state, p.pincode].filter(Boolean).join(', ') }

  async function createShop() {
    if (savingShop) return
    if (!isOwner) return alert('❌ Sirf Owner nayi Dukaan bana sakta hai - Tum Manager ho')
    if (!name.trim()) return alert('Dukaan ka Naam daalo')
    const naamTakraya = shops.some((s: any) => s.id !== editingId && (s.shop_name || '').trim().toLowerCase() === name.trim().toLowerCase())
    if (naamTakraya) return alert(`⚠️ "${name.trim()}" naam ki dukaan tumhare paas pehle se hai.\n\nEk Owner ki ek naam ki ek hi dukaan ho sakti hai. Naam thoda badal do, jaise "${name.trim()} 2" ya "${name.trim()} Branch".`)
    const cleanPhone = saafPhone(phone)
    if (phone.trim() && !phoneSahiHai(phone)) {
      return alert('📱 Phone number poora 10 ank ka hona chahiye.\n\nAisa likho: 9876543210\n+91 wala bhi chalega: +91 98765 43210\n\nNahi daalna hai toh khaali chhod do.')
    }
    const cleanUpi = upi.trim().toLowerCase()
    if (cleanUpi && !upiSahiHai(cleanUpi)) {
      return alert('📷 UPI ID sahi nahi lag rahi.\n\nAisi honi chahiye:\ndukaan@okbank\n9876543210@paytm\nnaam@okhdfcbank\n\n⚠️ Galat UPI daal di toh graahak ke paise kisi aur ko chale jayenge!')
    }
    setSavingShop(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (editingId) {
        const { error } = await supabase.from('shops').update({ shop_name: name.trim(), shop_type: type, phone: cleanPhone || null, address, owner_name: owner, upi_id: cleanUpi || null }).eq('id', editingId).eq('owner_id', user?.id)
        if (error) return alert(error.message.includes('shops_one_name_per_owner') ? `⚠️ "${name.trim()}" naam ki dukaan pehle se hai. Naam badal do.` : error.message)
        alert(`✅ ${name} Update ho gayi!${cleanUpi ? `\n📷 UPI: ${cleanUpi}\n\nAb Billing page par bill kaat ke apne phone se QR scan karke naam zaroor dekh lena.` : ''}`)
        resetForm(); load(); return
      }
      const { error } = await supabase.from('shops').insert([{ shop_name: name.trim(), shop_type: type, phone: cleanPhone || null, address, owner_name: owner, upi_id: cleanUpi || null, owner_id: user?.id }])
      if (error) return alert(error.message.includes('shops_one_name_per_owner') ? `⚠️ "${name.trim()}" naam ki dukaan pehle se hai. Naam badal do.` : error.message)
      alert(`✅ ${name} ban gayi!${cleanUpi ? `\n📷 UPI: ${cleanUpi}` : ''}`)
      resetForm(); load()
    } finally { setSavingShop(false) }
  }

  function startEdit(s: any) {
    if (!isOwner) return alert('❌ Dukaan Edit sirf Owner kar sakta hai')
    setEditingId(s.id); setName(s.shop_name || ''); setType(s.shop_type || 'General Store')
    setPhone(s.phone || ''); setAddress(s.address || ''); setOwner(s.owner_name || ''); setUpi(s.upi_id || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function confirmDelete(withBackup: boolean) {
    if (!deleteTarget || busyDelete) return
    if (!isOwner) {
      const reason = prompt('Dukaan Trash me bhejne ka Reason likho - Owner ko yehi dikhega:')
      if (!reason || !reason.trim()) return alert('❌ Reason likhna zaroori hai - Bina Reason request nahi jayegi')
      setBusyDelete(true)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        const { error } = await supabase.from('approval_requests').insert([{ shop_id: deleteTarget.id, requested_by: user?.id, action_type: 'delete_shop', action_data: { shop_name: deleteTarget.shop_name, shop_id: deleteTarget.id, reason: reason.trim() }, status: 'pending' }])
        if (error) return alert(error.message)
        alert('✅ Trash Request Owner ko bhej di - Owner Approve karega tabhi Trash me jayegi')
        setDeleteTarget(null); load()
      } finally { setBusyDelete(false) }
      return
    }
    setBusyDelete(true)
    try {
      if (withBackup) await downloadShopBackup(deleteTarget.id)
      await trashShop(deleteTarget.id)
      if (getCurrentShopId() === deleteTarget.id) await clearCurrentShop()
      alert(`🗑️ ${deleteTarget.shop_name} Trash me chali gayi${withBackup ? '\n💾 Backup file bhi utar gayi' : ''}\n\n${ownerDashboardTitle(ownerName, myEmail)} ke neeche Trash wale hisse se wapas la sakte ho.`)
      setDeleteTarget(null); load()
    } catch (e: any) { alert('❌ Nahi hua: ' + e.message) }
    setBusyDelete(false)
  }

  async function findUser(mail: string) {
    const { data, error } = await supabase.rpc('find_user_by_email', { mail: mail.trim().toLowerCase() })
    if (error || !data || data.length === 0) return null
    return data[0]
  }
  async function personStatus(mail: string) {
    try {
      const { data } = await supabase.rpc('get_person_status', { mail: mail.trim().toLowerCase() })
      return data || []
    } catch (e) { return [] }
  }
  async function judSaktaHai(mail: string) {
    const rows = await personStatus(mail)
    const ownerRow = rows.find((r: any) => r.kya_hai === 'owner')
    if (ownerRow) return `👑 ${mail} khud ek dukaan ka Owner hai.\n\nOwner kisi ke neeche nahi hota, use Manager ya Staff nahi bana sakte.`
    const memberRow = rows.find((r: any) => r.kya_hai === 'member')
    if (memberRow) return `⚠️ ${mail} pehle se kisi dukaan ka ${memberRow.role === 'manager' ? 'Manager 👔' : 'Staff 👷'} hai.\n\nEk aadmi sirf ek dukaan ka ho sakta hai. Pehle waha ka Owner use hataye, tab yaha judega.\n\nAgar wo tumhari hi dusri dukaan me hai toh Add mat karo, uske naam ke saamne 🔄 Transfer dabao.`
    return ''
  }

  async function addStaff() {
    if (busy) return
    if (!staffShop) return alert('Pehle Dukaan Chuno')
    if (!staffEmail.trim()) return alert('Staff ka Email daalo')
    setBusy(true)
    try {
      setStaffMsg('Dhoondh raha hu...')
      const rok = await judSaktaHai(staffEmail)
      if (rok) { setStaffMsg(''); return alert(rok) }
      const prof = await findUser(staffEmail)
      if (!prof) { setStaffMsg(''); return alert(`❌ ${staffEmail} se koi Account nahi mila! Pehle usko bolo - Signup kare`) }
      setStaffMsg('')
      if (!confirm(`👤 ${prof.full_name || 'Naam nahi bhara'}\n📧 ${prof.email || staffEmail.trim().toLowerCase()}\n\nKya yahi tumhara aadmi hai?\nIse ${shops.find((s: any) => s.id === staffShop)?.shop_name} ka ${staffRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} bana du?`)) return
      const { error } = await supabase.from('shop_members').insert([{ shop_id: staffShop, user_id: prof.id, role: staffRole }])
      if (error) { setStaffMsg(''); return alert(error.message.includes('duplicate') || error.message.includes('shop_members_one_user') ? '⚠️ Ye aadmi pehle se kisi dukaan me hai. Ek aadmi sirf ek dukaan ka ho sakta hai.' : error.message) }
      setStaffMsg(''); setStaffEmail('')
      alert(`✅ ${prof.full_name || prof.email} ko ${shops.find((s: any) => s.id === staffShop)?.shop_name} ka ${staffRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} bana diya!`)
      load()
    } finally { setBusy(false) }
  }

  async function requestStaff() {
    if (busy) return
    if (!staffShop) return alert('Pehle Dukaan Chuno')
    if (!staffEmail.trim()) return alert('Staff ka Email daalo')
    if (isOwner) { addStaff(); return }
    setBusy(true)
    try {
      const rok = await judSaktaHai(staffEmail)
      if (rok) return alert(rok + '\n\nIsliye request nahi bheji.')
      const prof = await findUser(staffEmail)
      if (!prof) return alert(`❌ ${staffEmail} se koi Account nahi mila! Pehle usko bolo - Signup kare, phir request bhejo.`)
      const { data: { user } } = await supabase.auth.getUser()
      const { error } = await supabase.from('staff_requests').insert([{ shop_id: staffShop, requested_by: user?.id, requested_email: staffEmail.trim().toLowerCase(), requested_role: staffRole, status: 'pending' }])
      if (error) return alert(error.message)
      setStaffEmail('')
      alert('✅ Request Owner ko bhej di - Owner Approve karega tabhi Staff banega')
      load()
    } finally { setBusy(false) }
  }

  async function approveStaff(req: any) {
    if (busy) return
    setBusy(true)
    try {
      const rok = await judSaktaHai(req.requested_email)
      if (rok) return alert(rok + '\n\nIsliye approve nahi hua. Request yahi padi rahegi, chaaho toh Reject kar do.')
      const prof = await findUser(req.requested_email)
      if (!prof) return alert('Pehle usko Signup karne bolo - ' + req.requested_email)
      const { error } = await supabase.from('shop_members').insert([{ shop_id: req.shop_id, user_id: prof.id, role: req.requested_role }])
      if (error && !error.message.includes('duplicate')) return alert(error.message)
      const { error: e2 } = await supabase.from('staff_requests').update({ status: 'approved' }).eq('id', req.id)
      if (e2) return alert(e2.message)
      alert('✅ Staff Approve ho gaya!')
      load()
    } finally { setBusy(false) }
  }
  async function rejectStaff(id: string) {
    if (busy) return
    setBusy(true)
    try {
      const { error } = await supabase.from('staff_requests').update({ status: 'rejected' }).eq('id', id)
      if (error) return alert(error.message)
      alert('❌ Request Reject kar di'); load()
    } finally { setBusy(false) }
  }

  async function approveAction(req: any) {
    if (busy) return
    setBusy(true)
    try {
      if (req.action_type === 'delete_shop') {
        await trashShop(req.action_data?.shop_id || req.shop_id)
        if (getCurrentShopId() === (req.action_data?.shop_id || req.shop_id)) await clearCurrentShop()
        alert('✅ Approve ho gaya - Dukaan Trash me chali gayi\nWapas laani ho toh Owner Dashboard ke Trash se lao')
      }
      if (req.action_type === 'remove_staff') {
        if (req.action_data?.member_id) {
          const { error } = await supabase.from('shop_members').delete().eq('id', req.action_data.member_id)
          if (error) return alert('Staff hata nahi: ' + error.message + '\nRequest pending hi rahegi.')
        }
        alert('✅ Remove Approve - Staff Hat gaya')
      }
      // ⭐ NAYA - Saaman delete aur kharid daam badalna bhi yaha se approve hoga
      if (req.action_type === 'delete_product') {
        const { error } = await supabase.from('products').delete()
          .eq('id', req.action_data?.product_id).eq('shop_id', req.shop_id)
        if (error) return alert('Saaman hata nahi: ' + error.message + '\nRequest pending hi rahegi.')
        alert(`✅ Approve ho gaya - ${req.action_data?.product_name || 'Saaman'} hat gaya`)
      }
      if (req.action_type === 'change_buy_price') {
        const { error } = await supabase.from('products')
          .update({ buy_price: Number(req.action_data?.naya_buy_price) || null })
          .eq('id', req.action_data?.product_id).eq('shop_id', req.shop_id)
        if (error) return alert('Kharid daam nahi badla: ' + error.message + '\nRequest pending hi rahegi.')
        alert(`✅ Approve ho gaya - ${req.action_data?.product_name || 'Saaman'} ka kharid daam ₹${req.action_data?.naya_buy_price} ho gaya`)
      }
      if (!['delete_shop', 'remove_staff', 'delete_product', 'change_buy_price'].includes(req.action_type)) {
        return alert('⚠️ Ye request is page se approve nahi hogi.\n\nRequest pending hi rahegi.')
      }
      const { error } = await supabase.from('approval_requests').update({ status: 'approved' }).eq('id', req.id)
      if (error) return alert(error.message)
      load()
    } catch (e: any) {
      alert('❌ Approve nahi hua: ' + e.message + '\nRequest pending hi rahegi, dobara try karo.')
    } finally { setBusy(false) }
  }
  async function rejectAction(id: string) {
    if (busy) return
    setBusy(true)
    try {
      const { error } = await supabase.from('approval_requests').update({ status: 'rejected' }).eq('id', id)
      if (error) return alert(error.message)
      load()
    } finally { setBusy(false) }
  }

  async function removeStaff(memberId: string, staffName: string, shopId?: string) {
    if (busy) return
    if (!isOwner) {
      if (!confirm(`${staffName} ko hatane ke liye Owner Approval bheju?`)) return
      const reason = prompt(`${staffName} ko hatane ka Reason likho - Owner ko yehi dikhega:`)
      if (!reason || !reason.trim()) return alert('❌ Reason likhna zaroori hai - Bina Reason request nahi jayegi')
      setBusy(true)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        const targetShopId = shopId || shops[0]?.id
        const { error } = await supabase.from('approval_requests').insert([{ shop_id: targetShopId, requested_by: user?.id, action_type: 'remove_staff', action_data: { member_id: memberId, staff_name: staffName, reason: reason.trim() }, status: 'pending' }])
        if (error) return alert(error.message)
        alert('✅ Remove Request Owner ko bhej di'); load()
      } finally { setBusy(false) }
      return
    }
    if (!confirm(`Are you sure? ${staffName} ko is dukaan se hatana hai?\n\nHat-te hi wo is dukaan ka data nahi dekh payega. Uska purana kaam record me rahega.`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('shop_members').delete().eq('id', memberId)
      if (error) return alert('Staff hata nahi: ' + error.message)
      alert('✅ Staff hat gaya'); load()
    } finally { setBusy(false) }
  }

  async function transferMember(p: any, fromShop: any) {
    if (busy) return
    if (!isOwner) return alert('❌ Transfer sirf Owner kar sakta hai')
    const dusri = shops.filter((s: any) => s.id !== fromShop.id)
    if (dusri.length === 0) return alert('⚠️ Tumhari sirf ek dukaan hai. Transfer ke liye dusri dukaan banao.')
    const list = dusri.map((s: any, i: number) => `${i + 1}. ${s.shop_name}`).join('\n')
    const chuna = prompt(`${p.full_name || p.email} ko ${fromShop.shop_name} se kis dukaan me bhejna hai?\n\n${list}\n\nNumber likho:`, '1')
    if (chuna === null) return
    const target = dusri[Number(chuna) - 1]
    if (!target) return alert('⚠️ Sahi number likho.')
    const roleChuna = prompt(`${target.shop_name} me wo kya rahega?\n\n1. Manager 👔\n2. Staff 👷\n\nNumber likho:`, p.role === 'manager' ? '1' : '2')
    if (roleChuna === null) return
    const nayaRole = roleChuna.trim() === '2' ? 'staff' : 'manager'
    if (!confirm(`${p.full_name || p.email} ko bheju?\n\n${fromShop.shop_name} (${p.role}) ➡️ ${target.shop_name} (${nayaRole})\n\nWo ${fromShop.shop_name} se hat jayega aur sirf ${target.shop_name} ka rahega.`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('shop_members').update({ shop_id: target.id, role: nayaRole }).eq('id', p.member_id)
      if (error) return alert('Transfer nahi hua: ' + error.message)
      alert(`✅ Transfer ho gaya!\n${p.full_name || p.email} ab ${target.shop_name} ka ${nayaRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} hai.`)
      load()
    } finally { setBusy(false) }
  }

  async function changeMemberRole(p: any, shop: any) {
    if (busy) return
    if (!isOwner) return alert('❌ Role sirf Owner badal sakta hai')
    const nayaRole = p.role === 'manager' ? 'staff' : 'manager'
    if (!confirm(`${p.full_name || p.email} ko ${shop.shop_name} me ${p.role === 'manager' ? 'Manager 👔 se Staff 👷' : 'Staff 👷 se Manager 👔'} kar du?`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('shop_members').update({ role: nayaRole }).eq('id', p.member_id)
      if (error) return alert('Role nahi badla: ' + error.message)
      alert(`✅ Role badal gaya! Ab wo ${nayaRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} hai.`)
      load()
    } finally { setBusy(false) }
  }

  const currentId = typeof window !== 'undefined' ? getCurrentShopId() : ''
  const pendingTotal = approvals.length + staffRequests.length + transferRequests.length
  const upiDaaliHai = shops.filter((s: any) => s.upi_id).length
    const guide: [string, string, string[]][] = [
    ['🏪 Dukaan Wala Hissa', '', [
      'Upar wala rang wala dabba batata hai tum kaun ho. Peela hai toh Owner, neela hai toh Manager. Saath me email, kul dukaan aur kitni me UPI daali hai. Ek se zyada dukaan wale Owner ko upar ← 👑 Apna Dashboard milega.',
      '➕ Nayi Dukaan Add Karo sirf Owner ko dikhega. Naam zaroor daalo, type chuno, Owner ka naam, phone aur address bhar do, ye bill par chhapte hai. Ek Owner ki ek naam ki ek hi dukaan hogi, Ram Store aur ram store ek hi naam hai. Button par ⏳ Ruko likha aayega, double click se duplicate nahi banegi.',
      '📱 Phone poora 10 ank ka hoga, +91 wala bhi chalega aur app use 10 ank ka rakhega. Ek number poore app me sirf ek aadmi ka hoga. Owner apna wahi number apni saari dukaanon par de sakta hai, dusra Owner ya Manager Staff wahi number nahi le sakta. Nahi daalna hai toh khaali chhod do.',
      '🚪 Enter → dabate hi us dukaan ka Dashboard khulega aur saara hisaab usi ka dikhega. Jis par ● ACTIVE likha hai tum usi me ho. Bill kaatne se pehle ye dekh lena. Bahar nikalna ho toh dukaan ke andar ⬅️ Apna Dashboard milega.',
      '✏️ Edit sirf Owner karega. Jaankari upar bhar jayegi, badal ke ✅ Save Changes dabao, mann badle toh ❌ Cancel. Naam apni dusri dukaan jaisa ya phone kisi aur wala doge toh app rok dega.',
      '🗑️ Trash Owner karega, Manager sirf Request bhejega aur reason likhega. Trash me dukaan kahin nahi dikhegi, staff bhi nahi ghusega, par data nahi udega. Backup lekar ya bina, dabba puchega. Wapas Owner Dashboard ke Trash se ↩️ Wapas Lao dabao, hamesha ke liye delete bhi wahi se naam type karke hota hai.',
    ]],
    ['📷 UPI Aur QR Wala Hissa', 'upi-num', [
      'UPI ID dukaan banate ya Edit karte time baingani dabbe me daalo, jaise dukaan@okbank ya 9876543210@paytm. Ye wahi hai jo GPay, PhonePe ya Paytm me naam ke neeche hoti hai.',
      'UPI likhte hi laal ya hara bata dega sahi hai ya nahi. Galat par Save rok dega, kyunki galat UPI matlab graahak ke paise kisi aur ko.',
      'UPI daalne ke baad Billing me 💵 Cash, 📷 UPI, 🔴 Credit aayenge. UPI chuno toh bill par QR banega, rakam aur dukaan ka naam bhara milega, graahak ko sirf PIN daalna hai.',
      'Paise aaye toh bank ka message aayega, phir ✅ Paise Aa Gaye dabao, jama ho jayega aur bill par PAID likhega. Na aaye toh ❌ Nahi Aaye, Udhaar dabao, bill udhaar rahega aur QR wala bill WhatsApp par bhej do.',
      'Udhaar wale bill par QR kul baki ka banta hai. Purana ₹500 aur aaj ₹200 hai toh QR ₹700 ka hoga.',
      'Har dukaan ke card par baingani 📷 UPI dikhegi, nahi daali toh laal likha aayega. Do dukaan ki alag UPI ho sakti hai, bill jis dukaan ka QR usi ka.',
      'Manager aur Staff UPI nahi badal sakte, form sirf Owner ko dikhta hai, warna Staff apni UPI daal ke paise apne khaate le sakta hai.',
      'UPI khaali chhod do toh Cash aur Credit pehle jaise chalega, baad me Edit karke daal dena.',
    ]],
    ['👔 Staff Aur Manager Wala Hissa', '', [
      '👔 Staff Add karne se pehle us aadmi ko Signup karne bolo. Phir dukaan chuno, wahi email daalo, Manager ya Staff chuno, ✅ Add Staff dabao. Button do baar dab jaye toh bhi ek hi baar judega.',
      'Tum khud Manager ho toh 📩 Request Bhejo aayega. Request Owner ke paas jayegi, approve par hi Staff banega.',
      '🔔 Staff Request wala peela dabba pending par dikhta hai. Owner ko ✅ Approve aur ❌ Reject, Manager ko sirf intezaar wala likha dikhega.',
      '⚠️ Manager ke Kaam wala laal dabba sirf Owner ko dikhta hai. Dukaan Trash, Staff hatana, saaman delete karna aur kharid daam badalna, ye request 📝 Reason ke saath aayegi. Saaman delete me bacha stock aur kharid daam me purana naya daam bhi dikhega. Approve par dukaan Trash me jayegi, udegi nahi. Gadbadd ho jaye toh request pending hi rahegi. Wahi request ✅ Approval page par bhi dikhti hai, dono jagah se approve kar sakte ho.',
      'Har dukaan ke neeche 👥 Is Dukaan Ke Log hai. Peeli line 👑 Owner, neeli 👔 Manager, safed 👷 Staff. Apne naam par hara Ye Tum Ho aayega.',
      '📱 Number, 📧 email aur 🏠 address har aadmi ke neeche dikhega. Owner ko sabka, Manager Staff ko sirf apna, dusre par likha aayega sirf Owner ko dikhta hai. 📞 Call aur 💬 WhatsApp button bhi hai. Number khaali hai toh use 👤 My Profile me bharne bolo.',
      'Upar ✅ Approval button saari pending request ek jagah dikhata hai. Laal matlab pending hai, hara matlab sab saaf.',
    ]],
    ['👑 Kaun Kis Dukaan Ka Hoga - Pakke Niyam', 'ppl-num', [
      'Owner kisi ke neeche nahi hota. Kisi Owner ko Manager ya Staff nahi bana sakte, app use jodne se rok dega, dukaan ka naam nahi batayega.',
      'Ek aadmi sirf ek dukaan ka Manager ya Staff hoga. Pehle se kahi hai toh dusri me nahi judega, app use jodne se rok dega, dukaan ka naam nahi batayega. Ye rok database me hai.',
      '🔄 Dusri Dukaan Bhejo sirf Owner karega. Dukaan aur role chuno, wo pehli se hat ke sirf dusri ka rahega.',
      '👔➡️👷 Staff Banao aur 👷➡️👔 Manager Banao sirf Owner karega, dukaan wahi rahegi.',
      'Remove ❌ se aadmi hat jayega aur data nahi dekhega, purana kaam email ke saath record me rahega. Manager Remove Request bhejega aur reason likhega.',
      'Manager ya Staff khud dukaan bana ke Owner nahi ban sakta, pehle hatna padega. Dukaan ka Owner badla nahi ja sakta.',
      'Manager Staff recruit kar sakta hai par Owner approval ke baad hi banega. Request bhejte time bhi check hota hai.',
    ]],
    ['🚚 Stock Transfer Wala Hissa', 'tr-num', [
      'Manager ne maal bhejne ki request bheji ho toh 🔔 🚚 Stock Transfer Request dabba aayega, kaha se kaha, kisne, kab aur kaun sa saaman kitna manga hai.',
      'Approval button ke number me ye request bhi ginti hai.',
      'Approve yaha se nahi hoga, 🚚 Stock Page Par Approve Karo dabao. Waha quantity ghata sakte ho, 0 likha toh wo saaman nahi jayega.',
      'Jab tak Owner approve nahi karega maal nahi hilega, dono dukaan ka stock waisa rahega. Manager ko intezaar wala likha dikhega.',
      'Poora record Stock page par 📜 Transfer History me rahega, manga kitna gaya kitna kisne bheja kisne approve kiya.',
    ]],
    ['🗑️ Backup Aur Trash', 'trash-num', [
      'Backup lena ho toh Owner Dashboard par dukaan ke card me ⋮ dabao, ⬇️ Backup Lo se poori dukaan ek file me utregi.',
      'Trash wali dukaan yaha nahi dikhegi, Owner Dashboard ke neeche Trash me milegi, wahi se wapas ya hamesha delete hogi.',
      'Backup se wapas laani ho toh Owner Dashboard par ⬆️ Backup se Dukaan Wapas Lao dabao aur file chuno. Staff dobara jodna padega, data saara aa jayega.',
    ]],
  ]
  let guideNo = 0

  return (
    <div className="shop-page">
      <style>{`
        * { box-sizing: border-box; } body { margin: 0; background: #eef2f7; overflow-x: hidden; }
        .shop-page { width: 100%; max-width: 1280px; margin: 0 auto; padding: 16px; padding-bottom: 96px; font-family: system-ui; }
        .shop-input { width: 100%; min-width: 0; padding: 12px; border-radius: 10px; border: 1px solid #ddd; margin-bottom: 8px; background: #fff; font-family: inherit; transition: all 0.2s ease; }
        .shop-input:hover { border-color: #94a3b8; }
        .shop-input:focus { outline: none; border-color: #16a34a !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.18); transform: translateY(-1px); }
        .upi-input:focus { border-color: #7c3aed !important; box-shadow: 0 0 0 3px rgba(124,58,237,0.2) !important; }
        .shop-layout { display: grid; grid-template-columns: 1fr; gap: 14px; align-items: start; }
        .shop-left, .shop-right { min-width: 0; }
        .shop-grid { display: grid; grid-template-columns: 1fr; gap: 10px; }
        .form-2 { display: grid; grid-template-columns: 1fr; gap: 0; }
        .staff-row { display: flex; gap: 8px; flex-wrap: wrap; } .staff-row > * { flex: 1 1 100%; min-width: 0; }
        .shop-card { transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .shop-card:hover { transform: translateY(-4px); box-shadow: 0 16px 32px rgba(15,23,42,0.14); }
        .shop-btn { transition: transform 0.18s ease, filter 0.18s ease, box-shadow 0.18s ease; font-family: inherit; }
        .shop-btn:hover { transform: translateY(-2px); filter: brightness(1.08); box-shadow: 0 10px 22px rgba(15,23,42,0.18); }
        .shop-btn:active { transform: scale(0.95); } .shop-btn:disabled { transform: none; filter: none; box-shadow: none; opacity: 0.6; }
        .shop-actions { display: flex; gap: 6px; flex-wrap: wrap; width: 100%; }
        .shop-actions > * { flex: 1 1 auto; text-align: center; white-space: nowrap; }
        .member-row { transition: filter 0.2s ease, transform 0.2s ease; }
        .member-row:hover { filter: brightness(0.97); transform: translateX(3px); }
        .break-text { word-break: break-word; overflow-wrap: anywhere; }
        .back-link { transition: all 0.2s ease; display: inline-block; }
        .back-link:hover { transform: translateX(-3px); color: #16a34a !important; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes popIn { 0% { opacity: 0; transform: scale(0.9) translateY(12px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes floaty { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        @keyframes upiGlow { 0%, 100% { box-shadow: 0 0 0 0 rgba(124,58,237,0.28); } 50% { box-shadow: 0 0 0 7px rgba(124,58,237,0); } }
        @keyframes blinkDot { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
        @keyframes shineMove { from { background-position: 0% 50%; } to { background-position: 200% 50%; } }
        @keyframes bellRing { 0%,100%{transform:rotate(0)} 20%{transform:rotate(14deg)} 40%{transform:rotate(-12deg)} 60%{transform:rotate(8deg)} 80%{transform:rotate(-6deg)} }
        @keyframes truckMove { 0%,100%{transform:translateX(0)} 50%{transform:translateX(6px)} }
        @keyframes trGlow { 0%,100%{box-shadow:0 0 0 0 rgba(245,158,11,0.4)} 50%{box-shadow:0 0 0 8px rgba(245,158,11,0)} }
        @keyframes spin { to { transform: rotate(360deg); } }
        .anim { animation: fadeUp 0.4s ease both; } .anim-1 { animation-delay: 0.05s; } .anim-2 { animation-delay: 0.12s; }
        .anim-3 { animation-delay: 0.19s; } .anim-4 { animation-delay: 0.26s; }
        .slide-up { animation: slideUp 0.4s ease both; } .pop-in { animation: popIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
        .floaty { display: inline-block; animation: floaty 3s ease-in-out infinite; }
        .bell { display: inline-block; animation: bellRing 1.4s ease-in-out infinite; }
        .truck { display: inline-block; animation: truckMove 1.6s ease-in-out infinite; }
        .tr-box { animation: trGlow 2.2s ease-in-out infinite; }
        .upi-box { animation: upiGlow 2.6s ease-in-out infinite; transition: transform 0.25s ease; } .upi-box:hover { transform: translateY(-2px); }
        .active-dot { animation: blinkDot 1.6s ease-in-out infinite; }
        .hero-bar { background-size: 200% 200%; animation: shineMove 6s linear infinite; }
        .spin { display: inline-block; animation: spin 0.9s linear infinite; }
        .guide-step { display: flex; gap: 12px; padding: 12px 6px; border-bottom: 1px dashed #e2e8f0; transition: all 0.2s ease; border-radius: 10px; }
        .guide-step:hover { background: #f8fafc; padding-left: 14px; }
        .guide-num { flex-shrink: 0; width: 30px; height: 30px; border-radius: 50%; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 14px; transition: all 0.2s ease; }
        .guide-step:hover .guide-num { transform: scale(1.18) rotate(-8deg); background: #16a34a; }
        .guide-num.upi-num { background: #7c3aed; } .guide-step:hover .guide-num.upi-num { background: #5b21b6; }
        .guide-num.tr-num { background: #f59e0b; } .guide-step:hover .guide-num.tr-num { background: #d97706; }
        .guide-num.ppl-num { background: #0284c7; } .guide-step:hover .guide-num.ppl-num { background: #0369a1; }
        .guide-num.trash-num { background: #dc2626; } .guide-step:hover .guide-num.trash-num { background: #991b1b; }
        .guide-head { font-size: 15px; font-weight: bold; margin: 18px 0 2px; color: #0f172a; }
        @media (max-width: 480px) { .shop-page { padding: 12px; padding-bottom: 96px; } .shop-title { font-size: 23px !important; } }
        @media (min-width: 600px) { .form-2 { grid-template-columns: 1fr 1fr; gap: 10px; } .staff-row > * { flex: 1 1 0; } .shop-actions { width: auto; } .shop-actions > * { flex: 0 0 auto; } }
        @media (min-width: 768px) { .shop-page { padding: 24px; padding-bottom: 96px; } .shop-grid { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 1024px) { .shop-page { padding: 28px 32px; padding-bottom: 96px; } .shop-layout { grid-template-columns: 420px 1fr; gap: 20px; } .shop-left { position: sticky; top: 76px; } }
        @media (min-width: 1400px) { .shop-page { max-width: 1400px; } .shop-grid { grid-template-columns: 1fr 1fr 1fr; } }
      `}</style>

      {isOwner && shopCount > 1 ? (
        <a href="/all-shops" className="back-link" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← 👑 {ownerDashboardTitle(ownerName, myEmail)}</a>
      ) : (
        <a href="/" className="back-link" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      )}
      <h1 className="shop-title anim" style={{ fontSize: 26, margin: '8px 0 4px' }}><span className="floaty">🏪</span> My Shops - Multi Shop</h1>
      <p className="anim anim-1" style={{ color: '#64748b', fontSize: 13, margin: 0 }}>Jitni Dukaan hai, sab yaha se chalao. Ek click me Switch karo. UPI daal do toh bill par QR apne aap banega.</p>

      <div className="anim anim-1 hero-bar" style={{ backgroundImage: isOwner ? 'linear-gradient(90deg,#f59e0b,#f97316,#f59e0b)' : 'linear-gradient(90deg,#0284c7,#2563eb,#0284c7)', color: '#fff', padding: '10px 12px', borderRadius: 10, fontWeight: 'bold', fontSize: 13, marginTop: 12, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
        <span className="break-text">{isOwner ? '👑 OWNER' : '👔 MANAGER'} - {myEmail}</span>
        <span>{shops.length} Dukaan • 📷 {upiDaaliHai} me UPI{transferRequests.length > 0 ? ` • 🔔 ${transferRequests.length} Transfer` : ''}</span>
      </div>

      {isOwner && (
        <a href="/approvals" className="shop-btn anim anim-2" style={{ display: 'block', background: pendingTotal > 0 ? '#dc2626' : '#16a34a', color: '#fff', padding: 14, borderRadius: 12, fontWeight: 'bold', textDecoration: 'none', textAlign: 'center', marginTop: 10, fontSize: 15 }}>
          {pendingTotal > 0 ? <><span className="bell">🔔</span> Approval - {pendingTotal} Request Pending Hai, Tap Karke Dekho →</> : '✅ Approval - Koi Request Pending nahi hai →'}
          {transferRequests.length > 0 && <div style={{ fontSize: 12, fontWeight: 'normal', marginTop: 4 }}>🚚 Usme {transferRequests.length} Stock Transfer ki request hai - Neeche dekho ya Stock page par approve karo</div>}
        </a>
      )}
      {!isOwner && <p className="anim anim-2" style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', padding: 10, borderRadius: 10, margin: '8px 0 0' }}>ℹ️ Tum Manager ho - Sirf apni dukaan dikhegi. Nayi Dukaan / Edit / UPI / Trash ke liye Owner Approval chahiye.</p>}

      {shops.length === 0 && isOwner && (
        <div className="anim shop-card" style={{ background: '#f0fdf4', padding: 20, borderRadius: 14, marginTop: 12, border: '1px solid #bbf7d0', textAlign: 'center' }}>
          <div className="floaty" style={{ fontSize: 40 }}>🏪</div>
          <h3 style={{ margin: '10px 0 6px' }}>Welcome! Apni Pehli Dukaan Banao</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Abhi tumhari koi Dukaan nahi hai. Neeche se Apni Pehli Dukaan banao - Sirf tumhari dikhegi. Trash me gayi dukaan yaha nahi dikhti, woh Owner Dashboard ke Trash me hai.</p>
        </div>
      )}

      <div className="shop-layout" style={{ marginTop: 12 }}>
        <div className="shop-left">
          {isOwner && (
            <div className="anim anim-2 shop-card" style={{ background: '#fff', padding: 16, borderRadius: 14, border: editingId ? '2px solid #0f172a' : '1px solid #e2e8f0' }}>
              <h3 style={{ margin: '0 0 12px' }}>{editingId ? '✏️ Dukaan Edit Karo' : '➕ Nayi Dukaan Add Karo'}</h3>
              <input className="shop-input" placeholder="Dukaan ka Naam" value={name} onChange={e => setName(e.target.value)} />
              <div className="form-2">
                <select className="shop-input" value={type} onChange={e => setType(e.target.value)}>
                  <option>Kirana</option><option>Medical</option><option>Kapda / Cloth</option><option>Mobile</option><option>Hardware</option><option>Cosmetic</option><option>Bakery</option><option>General Store</option><option>Other</option>
                </select>
                <input className="shop-input" placeholder="Owner ka Naam" value={owner} onChange={e => setOwner(e.target.value)} />
              </div>
              <div className="form-2">
                <input className="shop-input" type="tel" inputMode="numeric" placeholder="Phone - 10 ank ka" value={phone} onChange={e => setPhone(e.target.value)} />
                <input className="shop-input" placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} />
              </div>
              {phone.trim() && !phoneSahiHai(phone) && <p className="slide-up" style={{ margin: '0 0 8px', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>📱 Phone number poora 10 ank ka hona chahiye. +91 wala bhi chalega.</p>}
              {phone.trim() && phoneSahiHai(phone) && <p className="slide-up" style={{ margin: '0 0 8px', fontSize: 12, color: '#166534', fontWeight: 'bold' }}>✅ Number sahi hai: {saafPhone(phone)}</p>}
              <div className="upi-box" style={{ background: 'linear-gradient(135deg,#f5f3ff,#ede9fe)', border: '1px solid #ddd6fe', padding: 12, borderRadius: 12, marginBottom: 10 }}>
                <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 4 }}>📷 UPI ID (Bill par QR banega)</label>
                <p style={{ margin: '0 0 8px', fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>Apni UPI ID daal do, jaise <b>dukaan@okbank</b> ya <b>9876543210@paytm</b>. Bill par QR apne aap banega aur graahak scan karke paise de dega. Nahi daalna hai toh khaali chhod do, Cash aur Credit waise hi chalega.</p>
                <input className="shop-input upi-input" style={{ marginBottom: 0, fontWeight: 'bold' }} placeholder="Ex: dukaan@okbank" value={upi} onChange={e => setUpi(e.target.value.replace(/\s/g, ''))} autoCapitalize="none" autoCorrect="off" />
                {upi && !upiSahiHai(upi) && <p className="slide-up" style={{ margin: '8px 0 0', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ UPI ID aisi honi chahiye: kuch@kuch, jaise dukaan@okbank</p>}
                {upi && upiSahiHai(upi) && <p className="slide-up" style={{ margin: '8px 0 0', fontSize: 12, color: '#166534', fontWeight: 'bold', lineHeight: 1.6 }}>✅ UPI sahi lag rahi hai. Save karne ke baad Billing page par ek bill kaat ke apne phone se QR scan karke naam zaroor dekh lena.</p>}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={createShop} disabled={savingShop} className="shop-btn" style={{ flex: 1, minWidth: 140, background: savingShop ? '#94a3b8' : editingId ? '#0f172a' : '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: savingShop ? 'not-allowed' : 'pointer', opacity: savingShop ? 0.7 : 1 }}>{savingShop ? '⏳ Ruko, ho raha hai...' : editingId ? '✅ Save Changes' : '✅ Dukaan Banao'}</button>
                {editingId && <button onClick={resetForm} className="shop-btn" style={{ background: '#e2e8f0', padding: '14px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ Cancel</button>}
              </div>
            </div>
          )}

          <div className="anim anim-3 shop-card" style={{ background: '#fef3c7', padding: 16, borderRadius: 14, marginTop: 12, border: '1px solid #f59e0b' }}>
            <h3 style={{ margin: '0 0 4px' }}>{isOwner ? '👔 Staff / Manager Add Karo' : '👔 Staff Recruit Karo - Owner Approval ke liye'}</h3>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#92400e' }}>{isOwner ? 'Step 1: Staff ko bolo - Signup kare • Step 2: Email daal ke Dukaan chuno • Step 3: Add dabao' : 'Tum Staff ka Email daalo - Request Owner ke paas jayegi - Owner Approve karega tabhi Staff banega'}</p>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#92400e', lineHeight: 1.6 }}>👑 Owner kisi ke neeche nahi hota, use Manager/Staff nahi bana sakte. Ek aadmi sirf <b>ek dukaan</b> ka ho sakta hai.</p>
            <select className="shop-input" value={staffShop} onChange={e => setStaffShop(e.target.value)}>
              <option value="">-- Kis Dukaan ka Manager banana hai? --</option>
              {shops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name}</option>)}
            </select>
            <input className="shop-input" placeholder="Staff ka Email" value={staffEmail} onChange={e => setStaffEmail(e.target.value)} />
            <div className="staff-row">
              <select value={staffRole} onChange={e => setStaffRole(e.target.value)} className="shop-input" style={{ marginBottom: 0 }}>
                <option value="manager">👔 Manager - Dukaan Sambhalega</option>
                <option value="staff">👷 Staff - Sirf Bill / Kaam Karega</option>
              </select>
              <button onClick={requestStaff} disabled={busy} className="shop-btn" style={{ background: '#0f172a', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : isOwner ? '✅ Add Staff' : '📩 Request Bhejo'}</button>
            </div>
            {staffMsg && <p style={{ fontSize: 12, margin: '8px 0 0' }}>{staffMsg}</p>}
          </div>
        </div>

        <div className="shop-right">
          {transferRequests.length > 0 && (
            <div className="anim shop-card tr-box" style={{ background: '#f5f3ff', padding: 14, borderRadius: 12, border: '2px solid #f59e0b' }}>
              <h3 style={{ margin: '0 0 8px' }}><span className="bell">🔔</span> <span className="truck">🚚</span> Stock Transfer Request - Approval Pending ({transferRequests.length})</h3>
              {transferRequests.map((t: any) => (
                <div key={t.id} className="member-row" style={{ background: '#fff', padding: 12, borderRadius: 10, marginBottom: 8, border: '1px solid #ddd6fe' }}>
                  <b className="break-text" style={{ fontSize: 13.5 }}>📤 {t.from_shop_name} ➡️ 📥 {t.to_shop_name}</b>
                  <div className="break-text" style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>Bheja: {t.requested_by} ({t.requested_role}) • {new Date(t.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</div>
                  <div style={{ fontSize: 13, lineHeight: 1.75, marginTop: 6 }}>
                    {transferItems.filter((x: any) => x.transfer_id === t.id).map((x: any) => <div key={x.id}>• 📦 {x.product_name} - <b>{x.qty_manga}</b></div>)}
                  </div>
                  {isOwner ? (
                    <>
                      <p style={{ fontSize: 11.5, color: '#92400e', margin: '8px 0 0', lineHeight: 1.6 }}>Maal abhi hila nahi hai. Stock page par jaake quantity dekh ke approve karo, stock kam ho toh quantity ghata bhi sakte ho.</p>
                      <a href="/products" className="shop-btn" style={{ display: 'block', background: '#7c3aed', color: '#fff', padding: 12, borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', textAlign: 'center', marginTop: 10, fontSize: 13.5 }}>🚚 Stock Page Par Approve Karo →</a>
                    </>
                  ) : <p style={{ fontSize: 12, color: '#92400e', margin: '8px 0 0' }}>⏳ Owner ke approve ka intezaar hai. Maal abhi hila nahi hai, stock waisa ka waisa hai.</p>}
                </div>
              ))}
            </div>
          )}

          {staffRequests.length > 0 && (
            <div className="anim shop-card" style={{ background: '#fffbeb', padding: 14, borderRadius: 12, marginTop: transferRequests.length > 0 ? 12 : 0, border: '1px solid #f59e0b' }}>
              <h3 style={{ margin: '0 0 8px' }}>🔔 Staff Request - Approval Pending ({staffRequests.length})</h3>
              {staffRequests.map((r: any) => (
                <div key={r.id} className="member-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#fff', padding: 10, borderRadius: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                  <span className="break-text" style={{ fontSize: 13, flex: 1, minWidth: 160 }}><b>{r.requested_email}</b> - {r.requested_role} - {shops.find((s: any) => s.id === r.shop_id)?.shop_name || 'Dukaan'}</span>
                  {isOwner ? <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button onClick={() => approveStaff(r)} disabled={busy} className="shop-btn" style={{ background: '#16a34a', color: '#fff', padding: '6px 10px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve</button><button onClick={() => rejectStaff(r.id)} disabled={busy} className="shop-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>❌ Reject</button></div> : <span style={{ fontSize: 12, color: '#92400e' }}>⏳ Owner Approval ka Wait karo</span>}
                </div>
              ))}
            </div>
          )}

          {isOwner && approvals.length > 0 && (
            <div className="anim shop-card" style={{ background: '#fef2f2', padding: 14, borderRadius: 12, marginTop: 12, border: '1px solid #fecaca' }}>
              <h3 style={{ margin: '0 0 8px' }}>⚠️ Manager ke Kaam - Approval Chahiye ({approvals.length})</h3>
              {approvals.map((a: any) => (
                <div key={a.id} className="member-row" style={{ background: '#fff', padding: 10, borderRadius: 8, marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="break-text" style={{ fontSize: 13, flex: 1, minWidth: 160 }}><b>{a.action_type === 'delete_shop' ? '🗑️ Dukaan Trash' : a.action_type === 'remove_staff' ? '👔 Staff Hatao' : a.action_type === 'delete_product' ? '📦 Saaman Delete' : a.action_type === 'change_buy_price' ? '💰 Kharid Daam Badlo' : a.action_type}</b> - {a.action_data?.shop_name || a.action_data?.staff_name || a.action_data?.product_name || ''} - {shops.find((s: any) => s.id === a.shop_id)?.shop_name || ''}</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button onClick={() => approveAction(a)} disabled={busy} className="shop-btn" style={{ background: '#16a34a', color: '#fff', padding: '6px 10px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve</button><button onClick={() => rejectAction(a.id)} disabled={busy} className="shop-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>❌ Reject</button></div>
                  </div>
                  {a.action_type === 'delete_product' && (
                    <div className="break-text" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '8px 10px', borderRadius: 8, marginTop: 8, fontSize: 13 }}>
                      📦 Bacha stock: <b>{a.action_data?.stock ?? '?'}</b>{a.action_data?.sell_price ? <> • Bechna ₹{a.action_data.sell_price}</> : null}
                    </div>
                  )}
                  {a.action_type === 'change_buy_price' && (
                    <div className="break-text" style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: '8px 10px', borderRadius: 8, marginTop: 8, fontSize: 13 }}>
                      💰 Kharid daam: <b>₹{a.action_data?.purana_buy_price || 'nahi bhara'}</b> ➡️ <b>₹{a.action_data?.naya_buy_price}</b>
                      {a.action_data?.sell_price ? <> • Bechna ₹{a.action_data.sell_price}</> : null}
                    </div>
                  )}
                  <div className="break-text" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 10px', borderRadius: 8, marginTop: 8, fontSize: 13 }}><b>📝 Reason:</b> {a.action_data?.reason || 'Reason nahi likha gaya'}</div>
                  {a.action_data?.requested_email && <div className="break-text" style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>Bheja: {a.action_data.requested_email}</div>}
                </div>
              ))}
            </div>
          )}

          <h3 className="anim anim-3" style={{ margin: '16px 0 10px' }}>{isOwner ? `Meri Dukaane (${shops.length})` : `Meri Dukaan (${shops.length}) - Sirf Yehi Dikhegi`}</h3>

          <div className="shop-grid">
            {shops.map((s: any, idx: number) => (
              <div key={s.id} className="anim shop-card" style={{ animationDelay: `${Math.min(idx, 6) * 0.07}s`, background: currentId === s.id ? '#f0fdf4' : '#fff', border: currentId === s.id ? '2px solid #16a34a' : '1px solid #e2e8f0', padding: 14, borderRadius: 12, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div className="break-text" style={{ flex: 1, minWidth: 0, lineHeight: 1.6 }}>
                    <b>🏪 {s.shop_name}</b> {currentId === s.id && <span style={{ background: '#16a34a', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 20, whiteSpace: 'nowrap' }}><span className="active-dot">●</span> ACTIVE</span>}
                    <br /><small style={{ color: '#64748b' }}>{s.shop_type} • {s.phone || 'No Phone'} • {s.address || ''}</small>
                    {s.owner_name && <><br /><small style={{ color: '#64748b' }}>👤 {s.owner_name}</small></>}
                    <br />
                    {s.upi_id
                      ? <small className="break-text" style={{ color: '#7c3aed', fontWeight: 'bold' }}>📷 UPI: {s.upi_id}</small>
                      : <small style={{ color: '#dc2626', fontWeight: 'bold' }}>📷 UPI nahi daali{isOwner ? ' - Edit karke daal do, bill par QR banega' : ' - Owner se bolo UPI daal de'}</small>}
                  </div>
                  <div className="shop-actions">
                    {currentId !== s.id ? (
                      <button onClick={() => setCurrentShop(s.shop_name, s.id)} className="shop-btn" style={{ background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>🚪 Enter →</button>
                    ) : <span style={{ background: '#dcfce7', color: '#166534', padding: '8px 12px', borderRadius: 8, fontSize: 12, fontWeight: 'bold' }}>✅ Yehi Active Hai</span>}
                    {!isOwner && shops.length === 1 && <span style={{ background: '#dbeafe', color: '#1e40af', padding: '8px 10px', borderRadius: 8, fontSize: 11, fontWeight: 'bold' }}>🔒 Sirf 1 Dukaan Assigned Hai</span>}
                    {isOwner && <button onClick={() => startEdit(s)} className="shop-btn" style={{ background: '#fef3c7', color: '#92400e', padding: '8px 12px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✏️ Edit</button>}
                    <button onClick={() => setDeleteTarget(s)} className="shop-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>{isOwner ? '🗑️ Trash' : '🗑️ Request'}</button>
                  </div>
                </div>

                <div style={{ marginTop: 10, borderTop: '1px dashed #e2e8f0', paddingTop: 8 }}>
                  <small style={{ fontWeight: 'bold', color: '#64748b' }}>👥 Is Dukaan Ke Log:</small>
                  {(() => {
                    const list = people[s.id] || []
                    const order: any = { owner: 0, manager: 1, staff: 2 }
                    const sorted = [...list].sort((a: any, b: any) => (order[a.role] ?? 9) - (order[b.role] ?? 9))
                    if (sorted.length === 0) return <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>Jaankari load ho rahi hai...</div>
                    return sorted.map((p: any, i: number) => (
                      <div key={(p.member_id || p.user_id || i) + p.role} className="member-row" style={{ background: p.role === 'owner' ? '#fffbeb' : p.role === 'manager' ? '#eff6ff' : '#f8fafc', border: '1px solid ' + (p.role === 'owner' ? '#fde68a' : p.role === 'manager' ? '#bfdbfe' : '#e2e8f0'), padding: '9px 10px', borderRadius: 8, marginTop: 5 }}>
                        <div className="break-text" style={{ fontSize: 13, lineHeight: 1.55 }}>
                          <b>{p.role === 'owner' ? '👑 Owner:' : p.role === 'manager' ? '👔 Manager:' : '👷 Staff:'}</b>{' '}
                          {p.full_name || 'Naam nahi bhara'}
                          {p.email && p.email === myEmail && <span style={{ background: '#16a34a', color: '#fff', fontSize: 10.5, fontWeight: 'bold', padding: '2px 7px', borderRadius: 20, marginLeft: 6, whiteSpace: 'nowrap' }}>Ye Tum Ho</span>}
                        </div>
                        {(p.phone || p.email || pooraAddress(p)) ? (
                          <div className="break-text" style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.75, marginTop: 4 }}>
                            {p.phone ? <div>📱 <b>{p.phone}</b></div> : <div style={{ color: '#dc2626', fontWeight: 'bold' }}>📱 Number nahi bhara ⚠️</div>}
                            {p.email && <div>📧 {p.email}</div>}
                            {pooraAddress(p) ? <div>🏠 {pooraAddress(p)}</div> : <div style={{ color: '#94a3b8' }}>🏠 Address nahi bhara</div>}
                          </div>
                        ) : <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>🔒 Number aur address sirf Owner ko dikhta hai</div>}
                        {p.phone && p.email !== myEmail && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                            <a href={`tel:${p.phone}`} className="shop-btn" style={{ background: '#0284c7', color: '#fff', padding: '6px 10px', borderRadius: 6, textDecoration: 'none', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>📞 Call Karo</a>
                            <a href={`https://wa.me/91${p.phone}`} target="_blank" rel="noreferrer" className="shop-btn" style={{ background: '#25D366', color: '#fff', padding: '6px 10px', borderRadius: 6, textDecoration: 'none', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>💬 WhatsApp</a>
                          </div>
                        )}
                        {p.role !== 'owner' && p.member_id && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                            {isOwner && <button onClick={() => transferMember(p, s)} disabled={busy} className="shop-btn" style={{ background: '#7c3aed', color: '#fff', padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>🔄 Dusri Dukaan Bhejo</button>}
                            {isOwner && <button onClick={() => changeMemberRole(p, s)} disabled={busy} className="shop-btn" style={{ background: '#0284c7', color: '#fff', padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{p.role === 'manager' ? '👔➡️👷 Staff Banao' : '👷➡️👔 Manager Banao'}</button>}
                            <button onClick={() => removeStaff(p.member_id, p.full_name || p.email || 'Staff', s.id)} disabled={busy} className="shop-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap' }}>{isOwner ? 'Remove ❌' : 'Remove Request 📩'}</button>
                          </div>
                        )}
                      </div>
                    ))
                  })()}
                  {(people[s.id] || []).filter((p: any) => p.role !== 'owner').length === 0 && (
                    <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 6 }}>Koi Manager / Staff nahi hai - Upar se Add karo</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="anim anim-4 shop-card" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Is Page Ka User Guide - Sab Option Samjho</b>
          <button onClick={() => setShowGuide(!showGuide)} className="shop-btn" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>
            {guide.map(([head, cls, steps]) => (
              <div key={head}>
                <div className="guide-head">{head}</div>
                {steps.map((t) => { guideNo++; return (
                  <div key={guideNo} className="guide-step">
                    <div className={`guide-num ${cls}`}>{guideNo}</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.65 }}>{t}</div>
                  </div>
                ) })}
              </div>
            ))}
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Dus baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Manager ko sirf <b>ek dukaan</b> dikhegi, chahe Owner ki kitni bhi ho. Wo dukaan badal bhi nahi sakta.<br />
                2. Staff add karne se pehle uska <b>Signup</b> hona zaroori hai, aur email bilkul wahi hona chahiye.<br />
                3. Dukaan Trash me bhejna ulta ho sakta hai, par <b>hamesha ke liye delete</b> nahi. Usse pehle backup zaroor le lo.<br />
                4. UPI ID daalne ke baad <b>apne phone se QR scan karke naam zaroor dekh lo</b>. Galat UPI matlab paise kisi aur ke khaate me.<br />
                5. Bill kaatne se pehle dekh lo <b>ACTIVE dukaan</b> kaunsi hai, warna bill galat dukaan me chala jayega.<br />
                6. <b>🔔 bell</b> par number dikhe toh use chhodo mat, koi request atki hai aur Manager intezaar kar raha hai.<br />
                7. <b>Owner kisi ke neeche nahi hota</b> aur ek aadmi sirf ek dukaan ka hota hai. Dusri dukaan bhejna hai toh Add mat karo, <b>🔄 Transfer</b> dabao.<br />
                8. <b>Ek Owner ki ek naam ki ek hi dukaan</b> hogi. Naam takraye toh aage 2 ya Branch laga do. Double click se bhi duplicate nahi banegi.<br />
                9. <b>Ek number sirf ek aadmi ka</b> hoga aur poora 10 ank ka hoga. Owner apna wahi number apni saari dukaanon par de sakta hai.<br />
                10. Staff ka <b>number, email aur address</b> sirf Owner ko dikhega. Kisi ka khaali hai toh use bolo <b>👤 My Profile</b> me bhar de.
              </div>
            </div>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div onClick={() => busyDelete ? null : setDeleteTarget(null)} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15,23,42,0.62)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 999, padding: 14 }}>
          <div onClick={e => e.stopPropagation()} className="pop-in" style={{ background: '#fff', padding: 22, borderRadius: 20, maxWidth: 460, width: '100%', marginBottom: 70, textAlign: 'center', boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
            <div className="floaty" style={{ fontSize: 44 }}>🗑️</div>
            <h3 style={{ margin: '8px 0 6px', fontSize: 19 }}>{isOwner ? `${deleteTarget.shop_name} ko Trash me bheje?` : 'Owner ko Request bheju?'}</h3>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#64748b', lineHeight: 1.65 }}>
              {isOwner
                ? <>Dukaan kahin nahi dikhegi aur staff bhi nahi ghus payega.<br />Data nahi udega, Trash se wapas la sakte ho.</>
                : <>🏪 <b>{deleteTarget.shop_name}</b> ko Trash me bhejne ke liye Owner ko Request bheju?<br />📝 YES dabane ke baad Reason likhna padega, Owner ko wahi dikhega.</>}
            </p>
            {isOwner ? (
              <>
                <button onClick={() => confirmDelete(true)} disabled={busyDelete} className="shop-btn" style={{ width: '100%', background: '#16a34a', color: '#fff', padding: 15, borderRadius: 13, border: 'none', fontWeight: 'bold', fontSize: 15, marginBottom: 8, cursor: 'pointer' }}>
                  {busyDelete ? <><span className="spin">⏳</span> Ho raha hai...</> : '⬇️ Backup Lekar Trash Karo'}
                </button>
                <button onClick={() => confirmDelete(false)} disabled={busyDelete} className="shop-btn" style={{ width: '100%', background: '#fef2f2', color: '#dc2626', padding: 14, borderRadius: 13, border: '1px solid #fecaca', fontWeight: 'bold', fontSize: 14, marginBottom: 8, cursor: 'pointer' }}>
                  Trash Karo, Backup Nahi Chahiye
                </button>
              </>
            ) : (
              <button onClick={() => confirmDelete(false)} disabled={busyDelete} className="shop-btn" style={{ width: '100%', background: '#dc2626', color: '#fff', padding: 15, borderRadius: 13, border: 'none', fontWeight: 'bold', fontSize: 15, marginBottom: 8, cursor: 'pointer' }}>
                {busyDelete ? '⏳ Bhej raha hu...' : '📩 YES - Request Bhejo'}
              </button>
            )}
            <button onClick={() => setDeleteTarget(null)} disabled={busyDelete} className="shop-btn" style={{ width: '100%', background: '#f1f5f9', color: '#0f172a', padding: 14, borderRadius: 13, border: 'none', fontWeight: 'bold', fontSize: 14, cursor: 'pointer' }}>
              Ruko, Rehne Do
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
