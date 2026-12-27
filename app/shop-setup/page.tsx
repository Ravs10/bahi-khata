'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { setCurrentShop, getCurrentShopId, getMyRole, ownerDashboardTitle, clearCurrentShop } from '../../lib/shop'
import { downloadShopBackup, trashShop } from '../../lib/backup'

export default function ShopSetup() {
  const [shops, setShops] = useState<any[]>([])
  const [name, setName] = useState('')
  const [type, setType] = useState('Kirana')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [owner, setOwner] = useState('')
  // ⭐ NAYA - Dukaan ki UPI ID, bill par QR isi se banega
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
  // ⭐ User Guide khula hai ya band
  const [showGuide, setShowGuide] = useState(false)
  // ⭐ Har dukaan ke Owner, Manager, Staff ke email
  const [people, setPeople] = useState<any>({})
  // ⭐ NAYA - Stock Transfer ki pending request, bell me ginegi
  const [transferRequests, setTransferRequests] = useState<any[]>([])
  const [transferItems, setTransferItems] = useState<any[]>([])
  // ⭐ NAYA - Double click se duplicate dukaan na bane, button par taala
  const [savingShop, setSavingShop] = useState(false)
  // 👑 Owner Dashboard par wapas jaane ke liye
  const [ownerName, setOwnerName] = useState('')
  const [shopCount, setShopCount] = useState(0)
  const [busyDelete, setBusyDelete] = useState(false)

  // ⭐ NAYA - Transfer ki pending request uthao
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
    // 👑 Asli role wahi jo poori app maanti hai - Owner hai toh Owner hi rahega,
    // chahe wo kahi member bhi ho
    const my: any = await getMyRole(supabase)
    setOwnerName(my.name || '')
    setShopCount(my.shopIds?.length || 0)
    const { data: members } = await supabase.from('shop_members').select('shop_id, role').eq('user_id', user.id)
    const isManager = my.role !== 'owner' && members && members.length > 0
    if (isManager) {
      const shopIds = members.map((m: any) => m.shop_id)
      // 🗑️ Trash wali dukaan Manager ko bhi nahi dikhegi
      const { data } = await supabase.from('shops').select('*').in('id', shopIds).is('deleted_at', null).order('created_at')
      setShops(data || [])
      setIsOwner(false)
      if (data) {
        for (const s of data) {
          const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
          setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
          // ⭐ Owner samet sabke email, number aur address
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
    // 🗑️ Trash wali dukaan yaha nahi dikhegi, woh Owner Dashboard ke Trash me hai
    const { data } = await supabase.from('shops').select('*').eq('owner_id', user.id).is('deleted_at', null).order('created_at')
    setShops(data || [])
    if (data) {
      for (const s of data) {
        const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
        setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
        // ⭐ Owner samet sabke email, number aur address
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
      setStaffRequests([])
      setApprovals([])
      setTransferRequests([])
      setTransferItems([])
    }
  }
  useEffect(() => { load() }, [])

  function resetForm() {
    setName(''); setType('Kirana'); setPhone(''); setAddress(''); setOwner(''); setUpi(''); setEditingId(null)
  }

  // ⭐ NAYA - UPI sahi likhi hai ya nahi
  function upiSahiHai(v: string) {
    return /^[a-z0-9._-]{2,}@[a-z]{2,}$/i.test(v.trim())
  }

  // ⭐ NAYA - Phone number saaf karo, +91 aur aage wala 0 hata do
  function saafPhone(v: string) {
    const ank = v.replace(/[^0-9]/g, '')
    if (!ank) return ''
    return ank.slice(-10)
  }
  function phoneSahiHai(v: string) {
    const ank = v.replace(/[^0-9]/g, '')
    return ank.length >= 10 && ank.length <= 12
  }

  // ⭐ NAYA - Aadmi ka poora address ek line me
  function pooraAddress(p: any) {
    return [p.address, p.city, p.state, p.pincode].filter(Boolean).join(', ')
  }

  async function createShop() {
    // ⭐ NAYA - Button ek baar dab gaya toh dusri baar nahi chalega
    if (savingShop) return
    if (!isOwner) return alert('❌ Sirf Owner nayi Dukaan bana sakta hai - Tum Manager ho')
    if (!name.trim()) return alert('Dukaan ka Naam daalo')
    // ⭐ NAYA - Ek Owner ki ek naam ki ek hi dukaan
    const naamTakraya = shops.some((s: any) =>
      s.id !== editingId &&
      (s.shop_name || '').trim().toLowerCase() === name.trim().toLowerCase()
    )
    if (naamTakraya) return alert(`⚠️ "${name.trim()}" naam ki dukaan tumhare paas pehle se hai.\n\nEk Owner ki ek naam ki ek hi dukaan ho sakti hai. Naam thoda badal do, jaise "${name.trim()} 2" ya "${name.trim()} Branch".`)
    // ⭐ NAYA - Phone daala hai toh poora 10 ank ka hona chahiye
    const cleanPhone = saafPhone(phone)
    if (phone.trim() && !phoneSahiHai(phone)) {
      return alert('📱 Phone number poora 10 ank ka hona chahiye.\n\nAisa likho: 9876543210\n+91 wala bhi chalega: +91 98765 43210\n\nNahi daalna hai toh khaali chhod do.')
    }
    setSavingShop(true)
    // ⭐ NAYA - UPI daali hai toh pehle jaanch lo
    const cleanUpi = upi.trim().toLowerCase()
    if (cleanUpi && !upiSahiHai(cleanUpi)) {
      setSavingShop(false)
      return alert('📷 UPI ID sahi nahi lag rahi.\n\nAisi honi chahiye:\nrun4ravish@hdfcbank\n9876543210@paytm\nnaam@okhdfcbank\n\n⚠️ Galat UPI daal di toh graahak ke paise kisi aur ko chale jayenge!')
    }
    const { data: { user } } = await supabase.auth.getUser()
    if (editingId) {
      const { error } = await supabase.from('shops').update({ shop_name: name.trim(), shop_type: type, phone: cleanPhone || null, address, owner_name: owner, upi_id: cleanUpi || null }).eq('id', editingId).eq('owner_id', user?.id)
      setSavingShop(false)
      if (error) return alert(error.message.includes('shops_one_name_per_owner') ? `⚠️ "${name.trim()}" naam ki dukaan pehle se hai. Naam badal do.` : error.message)
      alert(`✅ ${name} Update ho gayi!${cleanUpi ? `\n📷 UPI: ${cleanUpi}\n\nAb Billing page par bill kaat ke apne phone se QR scan karke naam zaroor dekh lena.` : ''}`)
      resetForm(); load(); return
    }
    const { error } = await supabase.from('shops').insert([{ shop_name: name.trim(), shop_type: type, phone: cleanPhone || null, address, owner_name: owner, upi_id: cleanUpi || null, owner_id: user?.id }])
    setSavingShop(false)
    if (error) return alert(error.message.includes('shops_one_name_per_owner') ? `⚠️ "${name.trim()}" naam ki dukaan pehle se hai. Naam badal do.` : error.message)
    alert(`✅ ${name} ban gayi!${cleanUpi ? `\n📷 UPI: ${cleanUpi}` : ''}`)
    resetForm(); load()
  }

  function startEdit(s: any) {
    if (!isOwner) return alert('❌ Dukaan Edit sirf Owner kar sakta hai')
    setEditingId(s.id)
    setName(s.shop_name || '')
    setType(s.shop_type || 'Kirana')
    setPhone(s.phone || '')
    setAddress(s.address || '')
    setOwner(s.owner_name || '')
    setUpi(s.upi_id || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // 🗑️ Owner ka Delete matlab Trash, seedha udaana nahi
  async function confirmDelete(withBackup: boolean) {
    if (!deleteTarget || busyDelete) return
    if (!isOwner) {
      const reason = prompt('Dukaan Trash me bhejne ka Reason likho - Owner ko yehi dikhega:')
      if (!reason || !reason.trim()) return alert('❌ Reason likhna zaroori hai - Bina Reason request nahi jayegi')
      const { data: { user } } = await supabase.auth.getUser()
      const { error } = await supabase.from('approval_requests').insert([{ shop_id: deleteTarget.id, requested_by: user?.id, action_type: 'delete_shop', action_data: { shop_name: deleteTarget.shop_name, shop_id: deleteTarget.id, reason: reason.trim() }, status: 'pending' }])
      if (error) return alert(error.message)
      alert('✅ Trash Request Owner ko bhej di - Owner Approve karega tabhi Trash me jayegi')
      setDeleteTarget(null)
      load()
      return
    }
    setBusyDelete(true)
    try {
      if (withBackup) await downloadShopBackup(deleteTarget.id)
      await trashShop(deleteTarget.id)
      // Yehi dukaan chuni hui thi toh chhod do, warna khaali dukaan me baithe rahoge
      if (getCurrentShopId() === deleteTarget.id) await clearCurrentShop()
      alert(`🗑️ ${deleteTarget.shop_name} Trash me chali gayi${withBackup ? '\n💾 Backup file bhi utar gayi' : ''}\n\n${ownerDashboardTitle(ownerName, myEmail)} ke neeche Trash wale hisse se wapas la sakte ho.`)
      setDeleteTarget(null)
      load()
    } catch (e: any) {
      alert('❌ Nahi hua: ' + e.message)
    }
    setBusyDelete(false)
  }

  // ⭐ RLS ke baad profiles seedha nahi padh sakte
  // Isliye email se aadmi dhoondhne ke liye function use karo
  async function findUser(mail: string) {
    const { data, error } = await supabase.rpc('find_user_by_email', { mail: mail.trim().toLowerCase() })
    if (error || !data || data.length === 0) return null
    return data[0]
  }

  // ⭐ NAYA - Ye aadmi pehle se kaha hai, Owner hai ya kisi dukaan me hai
  async function personStatus(mail: string) {
    try {
      const { data } = await supabase.rpc('get_person_status', { mail: mail.trim().toLowerCase() })
      return data || []
    } catch (e) { return [] }
  }

  // ⭐ NAYA - Jud sakta hai ya nahi, nahi toh wajah batao
  async function judSaktaHai(mail: string) {
    const rows = await personStatus(mail)
    const ownerRow = rows.find((r: any) => r.kya_hai === 'owner')
    if (ownerRow) return `👑 ${mail} khud "${ownerRow.dukaan}" ka Owner hai.\n\nOwner kisi ke neeche nahi hota, use Manager ya Staff nahi bana sakte.`
    const memberRow = rows.find((r: any) => r.kya_hai === 'member')
    if (memberRow) return `⚠️ ${mail} pehle se "${memberRow.dukaan}" ka ${memberRow.role === 'manager' ? 'Manager 👔' : 'Staff 👷'} hai.\n\nEk aadmi sirf ek dukaan ka ho sakta hai. Pehle waha ka Owner use hataye, tab yaha judega.\n\nAgar wo tumhari hi dusri dukaan me hai toh Add mat karo, uske naam ke saamne 🔄 Transfer dabao.`
    return ''
  }

  async function addStaff() {
    if (!staffShop) return alert('Pehle Dukaan Chuno')
    if (!staffEmail.trim()) return alert('Staff ka Email daalo')
    setStaffMsg('Dhoondh raha hu...')
    const rok = await judSaktaHai(staffEmail)
    if (rok) { setStaffMsg(''); return alert(rok) }
    const prof = await findUser(staffEmail)
    if (!prof) { setStaffMsg(''); return alert(`❌ ${staffEmail} se koi Account nahi mila! Pehle usko bolo - Signup kare`) }
    const { error } = await supabase.from('shop_members').insert([{ shop_id: staffShop, user_id: prof.id, role: staffRole }])
    if (error) { setStaffMsg(''); return alert(error.message.includes('duplicate') || error.message.includes('shop_members_one_user') ? '⚠️ Ye aadmi pehle se kisi dukaan me hai. Ek aadmi sirf ek dukaan ka ho sakta hai.' : error.message) }
    setStaffMsg(''); setStaffEmail('')
    alert(`✅ ${prof.full_name || prof.email} ko ${shops.find((s: any) => s.id === staffShop)?.shop_name} ka ${staffRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} bana diya!`)
    load()
  }

  async function requestStaff() {
    if (!staffShop) return alert('Pehle Dukaan Chuno')
    if (!staffEmail.trim()) return alert('Staff ka Email daalo')
    if (isOwner) { addStaff(); return }
    // ⭐ NAYA - Request bhejne se pehle hi check kar lo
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
  }

  async function approveStaff(req: any) {
    // ⭐ NAYA - Approve karte time phir check karo, beech me kahi jud toh nahi gaya
    const rok = await judSaktaHai(req.requested_email)
    if (rok) return alert(rok + '\n\nIsliye approve nahi hua. Request yahi padi rahegi, chaaho toh Reject kar do.')
    const prof = await findUser(req.requested_email)
    if (!prof) return alert('Pehle usko Signup karne bolo - ' + req.requested_email)
    const { error } = await supabase.from('shop_members').insert([{ shop_id: req.shop_id, user_id: prof.id, role: req.requested_role }])
    if (error && !error.message.includes('duplicate')) return alert(error.message)
    await supabase.from('staff_requests').update({ status: 'approved' }).eq('id', req.id)
    alert('✅ Staff Approve ho gaya!')
    load()
  }
  async function rejectStaff(id: string) {
    await supabase.from('staff_requests').update({ status: 'rejected' }).eq('id', id)
    alert('❌ Request Reject kar di')
    load()
  }

  async function approveAction(req: any) {
    if (req.action_type === 'delete_shop') {
      // 🗑️ Approve matlab Trash, seedha udaana nahi
      await trashShop(req.action_data?.shop_id || req.shop_id)
      alert('✅ Approve ho gaya - Dukaan Trash me chali gayi\nWapas laani ho toh Owner Dashboard ke Trash se lao')
    }
    if (req.action_type === 'remove_staff') {
      if (req.action_data?.member_id) {
        await supabase.from('shop_members').delete().eq('id', req.action_data.member_id)
      }
      alert('✅ Remove Approve - Staff Hat gaya')
    }
    await supabase.from('approval_requests').update({ status: 'approved' }).eq('id', req.id)
    load()
  }
  async function rejectAction(id: string) {
    await supabase.from('approval_requests').update({ status: 'rejected' }).eq('id', id)
    load()
  }

  async function removeStaff(memberId: string, staffName: string, shopId?: string) {
    if (!isOwner) {
      if (!confirm(`${staffName} ko hatane ke liye Owner Approval bheju?`)) return
      const reason = prompt(`${staffName} ko hatane ka Reason likho - Owner ko yehi dikhega:`)
      if (!reason || !reason.trim()) return alert('❌ Reason likhna zaroori hai - Bina Reason request nahi jayegi')
      const { data: { user } } = await supabase.auth.getUser()
      const targetShopId = shopId || shops[0]?.id
      const { error } = await supabase.from('approval_requests').insert([{ shop_id: targetShopId, requested_by: user?.id, action_type: 'remove_staff', action_data: { member_id: memberId, staff_name: staffName, reason: reason.trim() }, status: 'pending' }])
      if (error) return alert(error.message)
      alert('✅ Remove Request Owner ko bhej di')
      load()
      return
    }
    if (!confirm(`Are you sure? ${staffName} ko is dukaan se hatana hai?\n\nHat-te hi wo is dukaan ka data nahi dekh payega. Uska purana kaam record me rahega.`)) return
    await supabase.from('shop_members').delete().eq('id', memberId)
    alert('✅ Staff hat gaya')
    load()
  }

  // ⭐ NAYA - Owner apne Manager/Staff ko apni dusri dukaan me bheje
  async function transferMember(p: any, fromShop: any) {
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
    const { error } = await supabase.from('shop_members').update({ shop_id: target.id, role: nayaRole }).eq('id', p.member_id)
    if (error) return alert('Transfer nahi hua: ' + error.message)
    alert(`✅ Transfer ho gaya!\n${p.full_name || p.email} ab ${target.shop_name} ka ${nayaRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} hai.`)
    load()
  }

  // ⭐ NAYA - Owner role badle, Manager ko Staff aur Staff ko Manager
  async function changeMemberRole(p: any, shop: any) {
    if (!isOwner) return alert('❌ Role sirf Owner badal sakta hai')
    const nayaRole = p.role === 'manager' ? 'staff' : 'manager'
    if (!confirm(`${p.full_name || p.email} ko ${shop.shop_name} me ${p.role === 'manager' ? 'Manager 👔 se Staff 👷' : 'Staff 👷 se Manager 👔'} kar du?`)) return
    const { error } = await supabase.from('shop_members').update({ role: nayaRole }).eq('id', p.member_id)
    if (error) return alert('Role nahi badla: ' + error.message)
    alert(`✅ Role badal gaya! Ab wo ${nayaRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} hai.`)
    load()
  }

  const currentId = typeof window !== 'undefined' ? getCurrentShopId() : ''
  // ⭐ NAYA - Bell ke number me transfer ki request bhi ginegi
  const pendingTotal = approvals.length + staffRequests.length + transferRequests.length
  const upiDaaliHai = shops.filter((s: any) => s.upi_id).length
    return (
    <div className="shop-page">
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; background: #eef2f7; overflow-x: hidden; }
        .shop-page { width: 100%; max-width: 1280px; margin: 0 auto; padding: 16px; padding-bottom: 96px; font-family: system-ui; }
        .shop-input { width: 100%; min-width: 0; padding: 12px; border-radius: 10px; border: 1px solid #ddd; margin-bottom: 8px; background: #fff; font-family: inherit; transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease; }
        .shop-input:hover { border-color: #94a3b8; }
        .shop-input:focus { outline: none; border-color: #16a34a !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.18); transform: translateY(-1px); }
        .upi-input:focus { border-color: #7c3aed !important; box-shadow: 0 0 0 3px rgba(124,58,237,0.2) !important; }
        .shop-layout { display: grid; grid-template-columns: 1fr; gap: 14px; align-items: start; }
        .shop-left, .shop-right { min-width: 0; }
        .shop-grid { display: grid; grid-template-columns: 1fr; gap: 10px; }
        .form-2 { display: grid; grid-template-columns: 1fr; gap: 0; }
        .staff-row { display: flex; gap: 8px; flex-wrap: wrap; }
        .staff-row > * { flex: 1 1 100%; min-width: 0; }
        .shop-card { transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .shop-card:hover { transform: translateY(-4px); box-shadow: 0 16px 32px rgba(15,23,42,0.14); }
        .shop-btn { transition: transform 0.18s ease, filter 0.18s ease, box-shadow 0.18s ease; font-family: inherit; }
        .shop-btn:hover { transform: translateY(-2px); filter: brightness(1.08); box-shadow: 0 10px 22px rgba(15,23,42,0.18); }
        .shop-btn:active { transform: scale(0.95); }
        .shop-btn:disabled { transform: none; filter: none; box-shadow: none; }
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

        .anim { animation: fadeUp 0.4s ease both; }
        .anim-1 { animation-delay: 0.05s; } .anim-2 { animation-delay: 0.12s; }
        .anim-3 { animation-delay: 0.19s; } .anim-4 { animation-delay: 0.26s; }
        .slide-up { animation: slideUp 0.4s ease both; }
        .pop-in { animation: popIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
        .floaty { display: inline-block; animation: floaty 3s ease-in-out infinite; }
        .bell { display: inline-block; animation: bellRing 1.4s ease-in-out infinite; }
        .truck { display: inline-block; animation: truckMove 1.6s ease-in-out infinite; }
        .tr-box { animation: trGlow 2.2s ease-in-out infinite; }
        .upi-box { animation: upiGlow 2.6s ease-in-out infinite; transition: transform 0.25s ease; }
        .upi-box:hover { transform: translateY(-2px); }
        .active-dot { animation: blinkDot 1.6s ease-in-out infinite; }
        .hero-bar { background-size: 200% 200%; animation: shineMove 6s linear infinite; }
        .spin { display: inline-block; animation: spin 0.9s linear infinite; }

        .guide-step { display: flex; gap: 12px; padding: 12px 6px; border-bottom: 1px dashed #e2e8f0; transition: background 0.2s ease, padding-left 0.2s ease; border-radius: 10px; }
        .guide-step:hover { background: #f8fafc; padding-left: 14px; }
        .guide-num { flex-shrink: 0; width: 30px; height: 30px; border-radius: 50%; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 14px; transition: transform 0.2s ease, background 0.2s ease; }
        .guide-step:hover .guide-num { transform: scale(1.18) rotate(-8deg); background: #16a34a; }
        .guide-num.upi-num { background: #7c3aed; }
        .guide-step:hover .guide-num.upi-num { background: #5b21b6; }
        .guide-num.tr-num { background: #f59e0b; }
        .guide-step:hover .guide-num.tr-num { background: #d97706; }
        .guide-num.ppl-num { background: #0284c7; }
        .guide-step:hover .guide-num.ppl-num { background: #0369a1; }
        .guide-num.trash-num { background: #dc2626; }
        .guide-step:hover .guide-num.trash-num { background: #991b1b; }
        .guide-head { font-size: 15px; font-weight: bold; margin: 18px 0 2px; color: #0f172a; }

        @media (max-width: 480px) {
          .shop-page { padding: 12px; padding-bottom: 96px; }
          .shop-title { font-size: 23px !important; }
        }
        @media (min-width: 600px) {
          .form-2 { grid-template-columns: 1fr 1fr; gap: 10px; }
          .staff-row > * { flex: 1 1 0; }
          .shop-actions { width: auto; }
          .shop-actions > * { flex: 0 0 auto; }
        }
        @media (min-width: 768px) {
          .shop-page { padding: 24px; padding-bottom: 96px; }
          .shop-grid { grid-template-columns: 1fr 1fr; }
        }
        @media (min-width: 1024px) {
          .shop-page { padding: 28px 32px; padding-bottom: 96px; }
          .shop-layout { grid-template-columns: 420px 1fr; gap: 20px; }
          .shop-left { position: sticky; top: 76px; }
        }
        @media (min-width: 1400px) {
          .shop-page { max-width: 1400px; }
          .shop-grid { grid-template-columns: 1fr 1fr 1fr; }
        }
      `}</style>

      {/* 👑 Multi shop owner wapas apne dashboard par, baaki dukaan wale par */}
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
              {phone.trim() && !phoneSahiHai(phone) && (
                <p className="slide-up" style={{ margin: '0 0 8px', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>📱 Phone number poora 10 ank ka hona chahiye. +91 wala bhi chalega.</p>
              )}
              {phone.trim() && phoneSahiHai(phone) && (
                <p className="slide-up" style={{ margin: '0 0 8px', fontSize: 12, color: '#166534', fontWeight: 'bold' }}>✅ Number sahi hai: {saafPhone(phone)}</p>
              )}

              {/* ⭐ NAYA - UPI ID, bill par QR isi se banega */}
              <div className="upi-box" style={{ background: 'linear-gradient(135deg,#f5f3ff,#ede9fe)', border: '1px solid #ddd6fe', padding: 12, borderRadius: 12, marginBottom: 10 }}>
                <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 4 }}>📷 UPI ID (Bill par QR banega)</label>
                <p style={{ margin: '0 0 8px', fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
                  Apni UPI ID daal do, jaise <b>run4ravish@hdfcbank</b> ya <b>9876543210@paytm</b>. Bill par QR apne aap banega aur graahak scan karke paise de dega. Nahi daalna hai toh khaali chhod do, Cash aur Credit waise hi chalega.
                </p>
                <input
                  className="shop-input upi-input"
                  style={{ marginBottom: 0, fontWeight: 'bold' }}
                  placeholder="Ex: run4ravish@hdfcbank"
                  value={upi}
                  onChange={e => setUpi(e.target.value.replace(/\s/g, ''))}
                  autoCapitalize="none"
                  autoCorrect="off"
                />
                {upi && !upiSahiHai(upi) && (
                  <p className="slide-up" style={{ margin: '8px 0 0', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ UPI ID aisi honi chahiye: kuch@kuch, jaise run4ravish@hdfcbank</p>
                )}
                {upi && upiSahiHai(upi) && (
                  <p className="slide-up" style={{ margin: '8px 0 0', fontSize: 12, color: '#166534', fontWeight: 'bold', lineHeight: 1.6 }}>✅ UPI sahi lag rahi hai. Save karne ke baad Billing page par ek bill kaat ke apne phone se QR scan karke naam zaroor dekh lena.</p>
                )}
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
              <button onClick={requestStaff} className="shop-btn" style={{ background: '#0f172a', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{isOwner ? '✅ Add Staff' : '📩 Request Bhejo'}</button>
            </div>
            {staffMsg && <p style={{ fontSize: 12, margin: '8px 0 0' }}>{staffMsg}</p>}
          </div>
        </div>

        <div className="shop-right">
          {/* ⭐ NAYA - Stock Transfer ki pending request */}
          {transferRequests.length > 0 && (
            <div className="anim shop-card tr-box" style={{ background: '#f5f3ff', padding: 14, borderRadius: 12, border: '2px solid #f59e0b' }}>
              <h3 style={{ margin: '0 0 8px' }}><span className="bell">🔔</span> <span className="truck">🚚</span> Stock Transfer Request - Approval Pending ({transferRequests.length})</h3>
              {transferRequests.map((t: any) => (
                <div key={t.id} className="member-row" style={{ background: '#fff', padding: 12, borderRadius: 10, marginBottom: 8, border: '1px solid #ddd6fe' }}>
                  <b className="break-text" style={{ fontSize: 13.5 }}>📤 {t.from_shop_name} ➡️ 📥 {t.to_shop_name}</b>
                  <div className="break-text" style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>Bheja: {t.requested_by} ({t.requested_role}) • {new Date(t.created_at).toLocaleString('en-IN')}</div>
                  <div style={{ fontSize: 13, lineHeight: 1.75, marginTop: 6 }}>
                    {transferItems.filter((x: any) => x.transfer_id === t.id).map((x: any) => (
                      <div key={x.id}>• 📦 {x.product_name} - <b>{x.qty_manga}</b></div>
                    ))}
                  </div>
                  {isOwner ? (
                    <>
                      <p style={{ fontSize: 11.5, color: '#92400e', margin: '8px 0 0', lineHeight: 1.6 }}>Maal abhi hila nahi hai. Stock page par jaake quantity dekh ke approve karo, stock kam ho toh quantity ghata bhi sakte ho.</p>
                      <a href="/products" className="shop-btn" style={{ display: 'block', background: '#7c3aed', color: '#fff', padding: 12, borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', textAlign: 'center', marginTop: 10, fontSize: 13.5 }}>🚚 Stock Page Par Approve Karo →</a>
                    </>
                  ) : (
                    <p style={{ fontSize: 12, color: '#92400e', margin: '8px 0 0' }}>⏳ Owner ke approve ka intezaar hai. Maal abhi hila nahi hai, stock waisa ka waisa hai.</p>
                  )}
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
                  {isOwner ? <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button onClick={() => approveStaff(r)} className="shop-btn" style={{ background: '#16a34a', color: '#fff', padding: '6px 10px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve</button><button onClick={() => rejectStaff(r.id)} className="shop-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>❌ Reject</button></div> : <span style={{ fontSize: 12, color: '#92400e' }}>⏳ Owner Approval ka Wait karo</span>}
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
                    <span className="break-text" style={{ fontSize: 13, flex: 1, minWidth: 160 }}><b>{a.action_type === 'delete_shop' ? '🗑️ Dukaan Trash' : a.action_type === 'remove_staff' ? '👔 Staff Hatao' : a.action_type}</b> - {a.action_data?.shop_name || a.action_data?.staff_name || ''} - {shops.find((s: any) => s.id === a.shop_id)?.shop_name || ''}</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button onClick={() => approveAction(a)} className="shop-btn" style={{ background: '#16a34a', color: '#fff', padding: '6px 10px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve</button><button onClick={() => rejectAction(a.id)} className="shop-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>❌ Reject</button></div>
                  </div>
                  <div className="break-text" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 10px', borderRadius: 8, marginTop: 8, fontSize: 13 }}>
                    <b>📝 Reason:</b> {a.action_data?.reason || 'Reason nahi likha gaya'}
                  </div>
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
                    ) : (
                      <span style={{ background: '#dcfce7', color: '#166534', padding: '8px 12px', borderRadius: 8, fontSize: 12, fontWeight: 'bold' }}>✅ Yehi Active Hai</span>
                    )}
                    {!isOwner && shops.length === 1 && (
                      <span style={{ background: '#dbeafe', color: '#1e40af', padding: '8px 10px', borderRadius: 8, fontSize: 11, fontWeight: 'bold' }}>🔒 Sirf 1 Dukaan Assigned Hai</span>
                    )}
                    {isOwner && <button onClick={() => startEdit(s)} className="shop-btn" style={{ background: '#fef3c7', color: '#92400e', padding: '8px 12px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✏️ Edit</button>}
                    <button onClick={() => setDeleteTarget(s)} className="shop-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>{isOwner ? '🗑️ Trash' : '🗑️ Request'}</button>
                  </div>
                </div>

                {/* ⭐ Pehle Owner, phir Manager, phir Staff, naam, number, email aur address ke saath */}
                <div style={{ marginTop: 10, borderTop: '1px dashed #e2e8f0', paddingTop: 8 }}>
                  <small style={{ fontWeight: 'bold', color: '#64748b' }}>👥 Is Dukaan Ke Log:</small>
                  {(() => {
                    const list = people[s.id] || []
                    const order: any = { owner: 0, manager: 1, staff: 2 }
                    const sorted = [...list].sort((a: any, b: any) => (order[a.role] ?? 9) - (order[b.role] ?? 9))
                    if (sorted.length === 0) return <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>Jaankari load ho rahi hai...</div>
                    return sorted.map((p: any, i: number) => (
                      <div key={(p.member_id || p.user_id || i) + p.role} className="member-row" style={{
                        background: p.role === 'owner' ? '#fffbeb' : p.role === 'manager' ? '#eff6ff' : '#f8fafc',
                        border: '1px solid ' + (p.role === 'owner' ? '#fde68a' : p.role === 'manager' ? '#bfdbfe' : '#e2e8f0'),
                        padding: '9px 10px', borderRadius: 8, marginTop: 5
                      }}>
                        <div className="break-text" style={{ fontSize: 13, lineHeight: 1.55 }}>
                          <b>{p.role === 'owner' ? '👑 Owner:' : p.role === 'manager' ? '👔 Manager:' : '👷 Staff:'}</b>{' '}
                          {p.full_name || 'Naam nahi bhara'}
                          {p.email && p.email === myEmail && <span style={{ background: '#16a34a', color: '#fff', fontSize: 10.5, fontWeight: 'bold', padding: '2px 7px', borderRadius: 20, marginLeft: 6, whiteSpace: 'nowrap' }}>Ye Tum Ho</span>}
                        </div>

                        {/* ⭐ NAYA - Number, email aur address. Owner ko sabka, baaki ko sirf apna */}
                        {(p.phone || p.email || pooraAddress(p)) ? (
                          <div className="break-text" style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.75, marginTop: 4 }}>
                            {p.phone
                              ? <div>📱 <b>{p.phone}</b></div>
                              : <div style={{ color: '#dc2626', fontWeight: 'bold' }}>📱 Number nahi bhara ⚠️</div>}
                            {p.email && <div>📧 {p.email}</div>}
                            {pooraAddress(p)
                              ? <div>🏠 {pooraAddress(p)}</div>
                              : <div style={{ color: '#94a3b8' }}>🏠 Address nahi bhara</div>}
                          </div>
                        ) : (
                          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>🔒 Number aur address sirf Owner ko dikhta hai</div>
                        )}

                        {p.phone && p.email !== myEmail && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                            <a href={`tel:${p.phone}`} className="shop-btn" style={{ background: '#0284c7', color: '#fff', padding: '6px 10px', borderRadius: 6, textDecoration: 'none', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>📞 Call Karo</a>
                            <a href={`https://wa.me/91${p.phone}`} target="_blank" rel="noreferrer" className="shop-btn" style={{ background: '#25D366', color: '#fff', padding: '6px 10px', borderRadius: 6, textDecoration: 'none', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>💬 WhatsApp</a>
                          </div>
                        )}

                        {p.role !== 'owner' && p.member_id && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                            {isOwner && <button onClick={() => transferMember(p, s)} className="shop-btn" style={{ background: '#7c3aed', color: '#fff', padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>🔄 Dusri Dukaan Bhejo</button>}
                            {isOwner && <button onClick={() => changeMemberRole(p, s)} className="shop-btn" style={{ background: '#0284c7', color: '#fff', padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{p.role === 'manager' ? '👔➡️👷 Staff Banao' : '👷➡️👔 Manager Banao'}</button>}
                            <button onClick={() => removeStaff(p.member_id, p.full_name || p.email || 'Staff', s.id)} className="shop-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap' }}>{isOwner ? 'Remove ❌' : 'Remove Request 📩'}</button>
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
            {/* ⭐ User Guide - Poora Detail Me */}
      <div className="anim anim-4 shop-card" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Is Page Ka User Guide - Sab Option Samjho</b>
          <button onClick={() => setShowGuide(!showGuide)} className="shop-btn" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>

            <div className="guide-head">🏪 Dukaan Wala Hissa</div>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar wala rang wala dabba batata hai tum kaun ho. <b>Peela hai toh tum Owner ho</b>, <b>neela hai toh Manager ho</b>. Saath me tumhara email, kul kitni dukaan hai aur kitni dukaan me UPI daali hai, ye bhi likha hai. Ek se zyada dukaan wale Owner ko upar <b>← 👑 Apna Dashboard</b> milega, wahi se wapas jaoge.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>➕ Nayi Dukaan Add Karo</b> (sirf Owner ko dikhega). Dukaan ka naam zaroor daalo, baaki sab baad me bhi bhar sakte ho. Dukaan ka type chuno, jaise Kirana ya Medical. Owner ka naam, phone aur address bhar do, ye teeno bill par chhapte hai. Phir <b>✅ Dukaan Banao</b> dabao. Nayi dukaan neeche list me aa jayegi. <b>Ek Owner ki ek naam ki ek hi dukaan hogi.</b> Usi naam ki dusri banane jaoge toh app rok dega aur kahega naam ke aage 2 ya Branch laga do. Bade chhote akshar se farak nahi padta, Ram Store aur ram store ek hi naam hai. Button dabate hi uspar <b>⏳ Ruko, ho raha hai...</b> likha aayega aur wo band ho jayega, isliye galti se do baar dab jaye toh bhi duplicate dukaan nahi banegi.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📱 Phone number ke niyam.</b> Number daalo toh <b>poora 10 ank</b> ka hona chahiye, aadha number nahi chalega. <b>+91</b> laga ke likho ya bina, app use 10 ank ka karke rakhega, dono ek hi number maana jayega. <b>Ek number poore app me sirf ek aadmi ka hoga.</b> Owner apna wahi number apni <b>saari dukaanon</b> par de sakta hai, 5 dukaan ke liye 5 number nahi chahiye. Par dusra Owner wahi number apni dukaan par nahi de sakta, aur koi Manager ya Staff use apna number nahi bana sakta. Number nahi daalna hai toh khaali chhod do, dukaan ban jayegi.</div></div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🚪 Enter →</b> ka matlab hai ab is dukaan ke andar jaana hai. Dabate hi us dukaan ka Dashboard khul jayega aur saara hisaab usi dukaan ka dikhega, stock bhi, customer bhi, bill bhi. Jis dukaan par <b>● ACTIVE</b> aur <b>✅ Yehi Active Hai</b> likha hai, tum abhi usi me ho. Bill kaatne se pehle ye zaroor dekh lena, galat dukaan me bill kat gaya toh hisaab bigad jayega. Bahar nikalna ho toh dukaan ke andar upar <b>⬅️ Apna Dashboard</b> wala button milega.</div></div>
            <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>✏️ Edit</b> (sirf Owner). Dabate hi dukaan ki saari jaankari upar wale dabbe me bhar jayegi aur page apne aap upar chala jayega. Naam, phone, address, UPI, jo badalna hai badal ke <b>✅ Save Changes</b> dabao. Mann badal jaye toh <b>❌ Cancel</b> dabao, kuch nahi badlega. Naam badal ke apni hi dusri dukaan jaisa karoge toh app rok dega. Phone badal ke kisi dusre aadmi ya dusre Owner ki dukaan wala number doge toh bhi rok dega.</div></div>
            <div className="guide-step"><div className="guide-num trash-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🗑️ Trash</b> (Owner) ya <b>🗑️ Request</b> (Manager). Trash me bhejne se dukaan <b>kahin nahi dikhegi</b> aur staff bhi nahi ghus payega, par data nahi udega. Dabba puchega backup lekar bheju ya bina. Backup wala dabao toh pehle file utregi, fir dukaan Trash me jayegi. Wapas laani ho toh <b>Owner Dashboard</b> ke neeche Trash wale hisse se <b>↩️ Wapas Lao</b> dabao. Hamesha ke liye delete bhi wahi se hota hai, naam type karke. Manager Trash me nahi bhej sakta, uski request Owner ke paas jayegi aur use <b>reason likhna padega</b>.</div></div>

            <div className="guide-head">📷 UPI Aur QR Wala Hissa</div>
            <div className="guide-step"><div className="guide-num upi-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>UPI ID kaha daalni hai?</b> Dukaan banate ya Edit karte time, Phone-Address ke neeche <b>baingani rang ke dabbe</b> me. Apni UPI ID likho, jaise <b>run4ravish@hdfcbank</b> ya <b>9876543210@paytm</b>. UPI ID wahi hai jo GPay, PhonePe ya Paytm me tumhare naam ke neeche likhi hoti hai. Beech me khaali jagah mat chhodo, app khud hata dega.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>UPI likhte hi neeche bata dega ki sahi hai ya nahi. <b>Laal likha aaye</b> toh UPI galat hai, <b>hara likha aaye</b> toh sahi lag rahi hai. Galat UPI par Save dabaaoge toh app rok dega aur samjhayega. Ye isliye hai kyunki galat UPI daal di toh graahak ke paise kisi aur ke khaate me chale jayenge.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>UPI daalne ke baad kya hoga?</b> Billing page par bill kaatte time teen button aayenge: <b>💵 Cash</b>, <b>📷 UPI</b>, <b>🔴 Credit</b>. UPI chuno aur bill banao, bill par bada sa <b>QR</b> ban jayega. Graahak apne phone se scan karega toh rakam aur dukaan ka naam pehle se bhara milega, use sirf PIN daalna hai.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Paise aaye toh?</b> Tumhare phone par bank ka message aayega. Phir bill ke neeche <b>✅ Paise Aa Gaye</b> dabao, hisaab me jama ho jayega aur bill par <b>PAID</b> likh jayega. Paise na aaye toh <b>❌ Nahi Aaye, Udhaar</b> dabao, bill udhaar me hi rahega aur QR wala bill WhatsApp par bhej do, graahak ghar se de dega. Hisaab kabhi galat nahi hoga kyunki jab tak tum khud na dabao, app paise mile hue nahi manega.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Udhaar wale bill par bhi QR aata hai</b> aur usme rakam <b>kul baki</b> ki hoti hai, sirf aaj ke bill ki nahi. Purana baki ₹500 tha aur aaj ₹200 ka udhaar hua, toh QR ₹700 ka banega. Graahak ek baar me saara de dega.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">12</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Har dukaan ke card par baingani rang me <b>📷 UPI</b> likhi dikhegi. Jis dukaan me nahi daali, waha laal rang me likha aayega ki UPI nahi daali. Do dukaan hai toh dono ki alag alag UPI daal sakte ho, bill jis dukaan ka katega QR usi ka banega.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">13</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Manager aur Staff UPI nahi badal sakte.</b> Form sirf Owner ko dikhta hai. Ye jaan bujh ke aisa hai, warna koi Staff apni UPI daal ke graahak ke paise apne khaate me le sakta hai.</div></div>
            <div className="guide-step"><div className="guide-num upi-num">14</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>UPI nahi daalni hai toh khaali chhod do. <b>Cash aur Credit pehle jaise hi chalega</b>, kuch nahi rukega. Baad me mann kare toh Edit karke daal dena.</div></div>

            <div className="guide-head">👔 Staff Aur Manager Wala Hissa</div>
            <div className="guide-step"><div className="guide-num">15</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>👔 Staff / Manager Add Karo.</b> Pehle us aadmi ko bolo app me <b>Signup</b> kare, bina account ke add nahi hoga. Phir yaha dukaan chuno, uska wahi email daalo jisse usne signup kiya tha, aur chuno ki wo <b>Manager</b> hoga ya <b>Staff</b>. Manager dukaan sambhal sakta hai, Staff sirf bill aur roz ka kaam karega. Phir <b>✅ Add Staff</b> dabao.</div></div>
            <div className="guide-step"><div className="guide-num">16</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Agar tum khud <b>Manager</b> ho aur naya Staff lana hai, toh button par <b>📩 Request Bhejo</b> likha aayega. Request Owner ke paas jayegi. Owner approve karega tabhi wo Staff banega.</div></div>
            <div className="guide-step"><div className="guide-num">17</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🔔 Staff Request</b> wala peela dabba tab dikhta hai jab koi request pending ho. Owner ko <b>✅ Approve</b> aur <b>❌ Reject</b> ke button dikhenge. Manager ko sirf ye dikhega ki Owner ke jawab ka intezaar karo.</div></div>
            <div className="guide-step"><div className="guide-num">18</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>⚠️ Manager ke Kaam</b> wala laal dabba sirf Owner ko dikhta hai. Manager ne dukaan Trash me bhejne ya Staff hatane ki request bheji ho toh yaha aayegi, saath me uska <b>📝 Reason</b> bhi likha hoga. Padh ke faisla lo, phir Approve ya Reject karo. Approve karne se dukaan <b>Trash me jayegi</b>, udegi nahi.</div></div>
            <div className="guide-step"><div className="guide-num">19</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Har dukaan ke neeche <b>👥 Is Dukaan Ke Log</b> me sabki list hai. Pehli peeli line me <b>👑 Owner</b>, phir neeli line me <b>👔 Manager</b>, phir safed line me <b>👷 Staff</b>. Jitne log honge utni line banegi. Apne naam ke saamne hara <b>Ye Tum Ho</b> likha aayega.</div></div>
            <div className="guide-step"><div className="guide-num ppl-num">20</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📱 Number, 📧 email aur 🏠 address.</b> Har aadmi ke naam ke neeche uska number, email aur poora address dikhega, sheher, rajya aur PIN code ke saath. <b>Owner ko apne saare Manager aur Staff ka dikhega.</b> Manager aur Staff ko sirf apna dikhega, dusre ke neeche likha aayega ki number aur address sirf Owner ko dikhta hai. Number ke neeche <b>📞 Call Karo</b> aur <b>💬 WhatsApp</b> ke button bhi hai, ek tap me baat ho jayegi. Kisi ka number khaali hai toh laal me likha aayega, use bolo <b>👤 My Profile</b> me jaake bhar de.</div></div>
            <div className="guide-step"><div className="guide-num">21</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar wala <b>✅ Approval</b> ka bada button saari pending request ek jagah dikhata hai. Laal hai matlab kuch pending hai, hara hai matlab sab saaf hai.</div></div>

            <div className="guide-head">👑 Kaun Kis Dukaan Ka Hoga - Pakke Niyam</div>
            <div className="guide-step"><div className="guide-num ppl-num">22</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Owner kisi ke neeche nahi hota.</b> Koi Owner, Manager ya Staff kisi Owner ko apni dukaan ka Manager ya Staff nahi bana sakta. Email daalte hi app rok dega aur likha aayega ki ye khud kis dukaan ka Owner hai. Ek Owner ki kai dukaan ho sakti hai, wo alag baat hai.</div></div>
            <div className="guide-step"><div className="guide-num ppl-num">23</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Ek aadmi sirf ek dukaan ka Manager ya Staff hoga.</b> Wo pehle se kisi dukaan me hai toh dusri dukaan me nahi judega, chahe wahi Owner ki dukaan ho ya kisi aur ki. App bata dega ki wo kis dukaan ka hai. Ye rok database me lagi hai, galti se bhi nahi judega.</div></div>
            <div className="guide-step"><div className="guide-num ppl-num">24</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🔄 Dusri Dukaan Bhejo</b> (sirf Owner). Apne Manager ya Staff ko apni dusri dukaan me bhejna ho toh ye dabao. Pehle dukaan chuno, phir chuno waha wo Manager rahega ya Staff. Wo pehli dukaan se <b>hat jayega</b> aur sirf dusri dukaan ka rahega. Dono dukaan me ek saath nahi rahega.</div></div>
            <div className="guide-step"><div className="guide-num ppl-num">25</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>👔➡️👷 Staff Banao</b> aur <b>👷➡️👔 Manager Banao</b> (sirf Owner). Ek tap me role badal jayega, dukaan wahi rahegi. Manager khud apna ya kisi aur ka role nahi badal sakta.</div></div>
            <div className="guide-step"><div className="guide-num ppl-num">26</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Remove ❌</b> dabane se aadmi dukaan se hat jayega aur us dukaan ka data nahi dekh payega. Uska purana kaam, jaise kaate hue bill aur bheji hui request, record me uske email ke saath rahega. Manager hatana chahe toh <b>Remove Request 📩</b> jayegi aur reason likhna padega.</div></div>
            <div className="guide-step"><div className="guide-num ppl-num">27</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Jo aadmi kisi dukaan ka Manager ya Staff hai, wo khud <b>dukaan bana ke Owner nahi ban sakta</b>. Use pehle waha se hatna padega. Aur kisi dukaan ka <b>Owner badla nahi ja sakta</b>, dukaan kisi aur ke naam nahi hogi.</div></div>
            <div className="guide-step"><div className="guide-num ppl-num">28</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Manager Staff recruit kar sakta hai, par <b>Owner ke approval ke baad</b> hi wo Staff banega. Request bhejte time bhi check ho jata hai, isliye agar aadmi pehle se kahi hai toh request jayegi hi nahi aur wajah likhi aa jayegi.</div></div>

            <div className="guide-head">🚚 Stock Transfer Wala Hissa</div>
            <div className="guide-step"><div className="guide-num tr-num">29</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Manager ne ek dukaan se dusri dukaan maal bhejne ki request bheji ho toh yaha upar <b>🔔 🚚 Stock Transfer Request</b> wala dabba aa jayega. Usme likha hoga maal <b>kaha se kaha</b> jayega, <b>kisne bheja</b>, kab bheja, aur kaun kaun sa saaman kitna manga hai.</div></div>
            <div className="guide-step"><div className="guide-num tr-num">30</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar wale <b>Approval</b> button ke number me ye request bhi ginti hai. Matlab bell par number dikhe toh samjho kuch na kuch pending hai, Staff ki request ho, dukaan Trash ki ho, ya maal bhejne ki.</div></div>
            <div className="guide-step"><div className="guide-num tr-num">31</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Approve yaha se nahi hoga</b>, baingani button <b>🚚 Stock Page Par Approve Karo</b> dabao, Stock page khul jayega. Waha har saaman ki quantity dekh sakte ho. Stock kam ho gaya hai toh quantity <b>ghata ke</b> approve kar sakte ho, kisi saaman me <b>0</b> likh diya toh wo nahi jayega.</div></div>
            <div className="guide-step"><div className="guide-num tr-num">32</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Jab tak Owner approve nahi karega, <b>maal nahi hilega</b>. Dono dukaan ka stock waisa ka waisa rahega. Manager ko bhi yahi dabba dikhega, usme likha hoga ki Owner ke approve ka intezaar hai.</div></div>
            <div className="guide-step"><div className="guide-num tr-num">33</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Transfer ka poora record <b>Stock page</b> par <b>📜 Transfer History</b> me rahega: manga kitna, gaya kitna, kisne bheja, kisne approve kiya. Maal kam nikle toh wahi dekho.</div></div>

            <div className="guide-head">🗑️ Backup Aur Trash</div>
            <div className="guide-step"><div className="guide-num trash-num">34</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Backup lena ho toh <b>Owner Dashboard</b> par dukaan ke card me <b>⋮</b> dabao, wahan <b>⬇️ Backup Lo</b> hai. Poori dukaan ek file me utar jayegi.</div></div>
            <div className="guide-step"><div className="guide-num trash-num">35</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Trash wali dukaan <b>yaha nahi dikhegi</b>. Woh Owner Dashboard ke neeche Trash wale hisse me milegi, wahi se wapas aayegi ya hamesha ke liye delete hogi.</div></div>
            <div className="guide-step"><div className="guide-num trash-num">36</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Backup file se dukaan wapas khadi karni ho toh Owner Dashboard par upar <b>⬆️ Backup se Dukaan Wapas Lao</b> dabao aur file chuno. Staff dobara jodna padega, data saara aa jayega.</div></div>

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

      {/* 🗑️ TRASH KA SAWAAL */}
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
              <button onClick={() => confirmDelete(false)} className="shop-btn" style={{ width: '100%', background: '#dc2626', color: '#fff', padding: 15, borderRadius: 13, border: 'none', fontWeight: 'bold', fontSize: 15, marginBottom: 8, cursor: 'pointer' }}>
                📩 YES - Request Bhejo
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
