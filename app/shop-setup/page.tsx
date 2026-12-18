'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { setCurrentShop, getCurrentShopId } from '../../lib/shop'

export default function ShopSetup() {
  const [shops, setShops] = useState<any[]>([])
  const [name, setName] = useState('')
  const [type, setType] = useState('Kirana')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [owner, setOwner] = useState('')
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

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    setMyEmail(user.email || '')
    const { data: members } = await supabase.from('shop_members').select('shop_id, role').eq('user_id', user.id)
    const isManager = members && members.length > 0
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
      const { data: req } = await supabase.from('staff_requests').select('*').in('shop_id', shopIds).eq('status', 'pending')
      setStaffRequests(req || [])
      const { data: appr } = await supabase.from('approval_requests').select('*').in('shop_id', shopIds).eq('status', 'pending')
      setApprovals(appr || [])
      return
    }
    setIsOwner(true)
    const { data } = await supabase.from('shops').select('*').eq('owner_id', user.id).order('created_at')
    setShops(data || [])
    if (data) {
      for (const s of data) {
        const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
        setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
      }
    }
    const myShopIds = (data || []).map((s: any) => s.id)
    if (myShopIds.length > 0) {
      const { data: req } = await supabase.from('staff_requests').select('*').in('shop_id', myShopIds).eq('status', 'pending')
      setStaffRequests(req || [])
      const { data: appr } = await supabase.from('approval_requests').select('*').in('shop_id', myShopIds).eq('status', 'pending')
      setApprovals(appr || [])
    } else {
      setStaffRequests([])
      setApprovals([])
    }
  }
  useEffect(() => { load() }, [])

  function resetForm() {
    setName(''); setType('Kirana'); setPhone(''); setAddress(''); setOwner(''); setEditingId(null)
  }

  async function createShop() {
    if (!isOwner) return alert('❌ Sirf Owner nayi Dukaan bana sakta hai - Tum Manager ho')
    if (!name.trim()) return alert('Dukaan ka Naam daalo')
    const { data: { user } } = await supabase.auth.getUser()
    if (editingId) {
      const { error } = await supabase.from('shops').update({ shop_name: name, shop_type: type, phone, address, owner_name: owner }).eq('id', editingId).eq('owner_id', user?.id)
      if (error) return alert(error.message)
      alert(`✅ ${name} Update ho gayi!`)
      resetForm(); load(); return
    }
    const { error } = await supabase.from('shops').insert([{ shop_name: name, shop_type: type, phone, address, owner_name: owner, owner_id: user?.id }])
    if (error) return alert(error.message)
    alert(`✅ ${name} ban gayi!`)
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
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    if (!isOwner) {
      const { data: { user } } = await supabase.auth.getUser()
      await supabase.from('approval_requests').insert([{ shop_id: deleteTarget.id, requested_by: user?.id, action_type: 'delete_shop', action_data: { shop_name: deleteTarget.shop_name, shop_id: deleteTarget.id }, status: 'pending' }])
      alert('✅ Delete Request Owner ko bhej di - Owner Approve karega tabhi Delete hogi')
      setDeleteTarget(null)
      load()
      return
    }
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('shops').delete().eq('id', deleteTarget.id).eq('owner_id', user?.id)
    if (error) return alert(error.message)
    if (getCurrentShopId() === deleteTarget.id) { localStorage.removeItem('current_shop_id'); localStorage.removeItem('current_shop_name') }
    alert(`🗑️ ${deleteTarget.shop_name} Delete ho gayi`)
    setDeleteTarget(null)
    load()
  }

  async function addStaff() {
    if (!staffShop) return alert('Pehle Dukaan Chuno')
    if (!staffEmail.trim()) return alert('Staff ka Email daalo')
    setStaffMsg('Dhoondh raha hu...')
    const { data: prof } = await supabase.from('profiles').select('*').eq('email', staffEmail.trim().toLowerCase()).single()
    if (!prof) { setStaffMsg(''); return alert(`❌ ${staffEmail} se koi Account nahi mila! Pehle usko bolo - Signup kare`) }
    const { error } = await supabase.from('shop_members').insert([{ shop_id: staffShop, user_id: prof.id, role: staffRole }])
    if (error) { setStaffMsg(''); return alert(error.message.includes('duplicate') ? 'Ye Staff pehle se is dukaan me hai!' : error.message) }
    setStaffMsg(''); setStaffEmail('')
    alert(`✅ ${prof.full_name || prof.email} ko ${shops.find((s: any) => s.id === staffShop)?.shop_name} ka ${staffRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} bana diya!`)
    load()
  }

  async function requestStaff() {
    if (!staffShop) return alert('Pehle Dukaan Chuno')
    if (!staffEmail.trim()) return alert('Staff ka Email daalo')
    if (isOwner) { addStaff(); return }
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('staff_requests').insert([{ shop_id: staffShop, requested_by: user?.id, requested_email: staffEmail.trim().toLowerCase(), requested_role: staffRole, status: 'pending' }])
    if (error) return alert(error.message)
    setStaffEmail('')
    alert('✅ Request Owner ko bhej di - Owner Approve karega tabhi Staff add hoga')
    load()
  }

  async function approveStaff(req: any) {
    const { data: prof } = await supabase.from('profiles').select('*').eq('email', req.requested_email).single()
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

  // ✅ FIX - approveAction me remove_staff wala kaam jod diya - Ab Staff Sach me Hatega
  async function approveAction(req: any) {
    if (req.action_type === 'delete_shop') {
      await supabase.from('shops').delete().eq('id', req.action_data?.shop_id || req.shop_id)
      alert('✅ Delete Approve - Dukaan Delete ho gayi')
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

  async function removeStaff(memberId: string, staffName: string) {
    if (!isOwner) {
      if (!confirm(`${staffName} ko hatane ke liye Owner Approval bheju?`)) return
      const { data: { user } } = await supabase.auth.getUser()
      const shopId = shops[0]?.id
      await supabase.from('approval_requests').insert([{ shop_id: shopId, requested_by: user?.id, action_type: 'remove_staff', action_data: { member_id: memberId, staff_name: staffName }, status: 'pending' }])
      alert('✅ Remove Request Owner ko bhej di')
      load()
      return
    }
    if (!confirm(`Are you sure? ${staffName} ko is dukaan se hatana hai?`)) return
    await supabase.from('shop_members').delete().eq('id', memberId)
    alert('✅ Staff hat gaya')
    load()
  }

  const currentId = typeof window !== 'undefined' ? getCurrentShopId() : ''

  return (
    <div className="shop-wrap">
      <style>{`
        * { box-sizing: border-box; max-width: 100%; }
        html, body { margin: 0; padding: 0; background: #eef2f7; overflow-x: hidden; width: 100%; }
        .shop-wrap { width: 100%; max-width: 600px; margin: 0 auto; padding: 16px; font-family: system-ui; background: #eef2f7; min-height: 100vh; overflow-x: hidden; }
        /* ✅ Responsive - Har Device pe Full Page View */
        @media (min-width: 768px) { .shop-wrap { max-width: 720px; padding: 20px; } .shop-grid { grid-template-columns: 1fr 1fr !important; } .staff-row { flex-wrap: nowrap !important; } .staff-row .btn-staff { flex: 0 0 auto !important; width: auto !important; } }
        @media (min-width: 1024px) { .shop-wrap { max-width: 900px; padding: 24px; } }
        @media (min-width: 1280px) { .shop-wrap { max-width: 1100px; } }
        @media (max-width: 480px) {
          .shop-wrap { padding: 10px; }
          .staff-row { flex-direction: column !important; }
          .staff-row > * { width: 100% !important; flex: 1 1 100% !important; }
          .shop-head { flex-direction: column !important; align-items: stretch !important; }
          .shop-actions { width: 100% !important; }
          .shop-actions > * { flex: 1 1 auto !important; }
        }
      `}</style>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ fontSize: 26, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>🏪 My Shops - Multi Shop</h1>
      <p style={{ color: '#64748b', fontSize: 13, wordBreak: 'break-word' }}>Jitni Dukaan hai, sab yaha se chalao. Ek click me Switch karo.</p>
      <div style={{ background: isOwner ? '#f59e0b' : '#0284c7', color: '#fff', padding: '10px 12px', borderRadius: 10, fontWeight: 'bold', fontSize: 13, marginTop: 12, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
        <span style={{ wordBreak: 'break-word', overflowWrap: 'anywhere', minWidth: 0 }}>{isOwner ? '👑 OWNER' : '👔 MANAGER'} - {myEmail}</span>
        <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{shops.length} Dukaan</span>
      </div>
      {!isOwner && <p style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', padding: 10, borderRadius: 10, margin: '8px 0 0', wordBreak: 'break-word' }}>ℹ️ Tum Manager ho - Sirf apni dukaan dikhegi. Nayi Dukaan / Edit / Delete ke liye Owner Approval chahiye.</p>}
      {shops.length === 0 && isOwner && (
        <div style={{ background: '#f0fdf4', padding: 20, borderRadius: 14, marginTop: 12, border: '1px solid #bbf7d0', textAlign: 'center', wordBreak: 'break-word' }}>
          <div style={{ fontSize: 40 }}>🏪</div>
          <h3 style={{ margin: '10px 0 6px' }}>Welcome! Apni Pehli Dukaan Banao</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Abhi tumhari koi Dukaan nahi hai. Neeche se Apni Pehli Dukaan banao - Sirf tumhari dikhegi.</p>
        </div>
      )}
      {isOwner && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, border: editingId ? '2px solid #0f172a' : '1px solid #e2e8f0', minWidth: 0, overflow: 'hidden' }}>
          <h3 style={{ margin: '0 0 12px', wordBreak: 'break-word' }}>{editingId ? '✏️ Dukaan Edit Karo' : '➕ Nayi Dukaan Add Karo'}</h3>
          <input placeholder="Dukaan ka Naam" value={name} onChange={e => setName(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8, minWidth: 0 }} />
          <select value={type} onChange={e => setType(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8, minWidth: 0 }}>
            <option>Kirana</option><option>Medical</option><option>Kapda / Cloth</option><option>Mobile</option><option>Hardware</option><option>Cosmetic</option><option>Bakery</option><option>General Store</option><option>Other</option>
          </select>
          <input placeholder="Owner ka Naam" value={owner} onChange={e => setOwner(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8, minWidth: 0 }} />
          <input placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8, minWidth: 0 }} />
          <input placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8, minWidth: 0 }} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', width: '100%' }}>
            <button onClick={createShop} style={{ flex: '1 1 180px', minWidth: 0, background: editingId ? '#0f172a' : '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{editingId ? '✅ Save Changes' : '✅ Dukaan Banao'}</button>
            {editingId && <button onClick={resetForm} style={{ flex: '0 0 auto', background: '#e2e8f0', padding: '14px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ Cancel</button>}
          </div>
        </div>
      )}
      <div style={{ background: '#fef3c7', padding: 16, borderRadius: 14, marginTop: 12, border: '1px solid #f59e0b', minWidth: 0, overflow: 'hidden' }}>
        <h3 style={{ margin: '0 0 4px', wordBreak: 'break-word' }}>{isOwner ? '👔 Staff / Manager Add Karo' : '👔 Staff Recruit Karo - Owner Approval ke liye'}</h3>
        <p style={{ margin: '0 0 12px', fontSize: 12, color: '#92400e', wordBreak: 'break-word' }}>{isOwner ? 'Step 1: Staff ko bolo - Signup kare • Step 2: Email daal ke Dukaan chuno • Step 3: Add dabao' : 'Tum Staff ka Email daalo - Request Owner ke paas jayegi - Owner Approve karega tabhi Staff banega'}</p>
        <select value={staffShop} onChange={e => setStaffShop(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8, minWidth: 0 }}>
          <option value="">-- Kis Dukaan ka Manager banana hai? --</option>
          {shops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name}</option>)}
        </select>
        <input placeholder="Staff ka Email" value={staffEmail} onChange={e => setStaffEmail(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8, minWidth: 0 }} />
        {/* ✅ FIXED - Pehle: display flex, gap 8 - Ab: wrap + Mobile pe column - Button kabhi 2 line me nahi tutega */}
        <div className="staff-row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', width: '100%' }}>
          <select value={staffRole} onChange={e => setStaffRole(e.target.value)} style={{ flex: '1 1 200px', minWidth: 0, padding: 12, borderRadius: 10, border: '1px solid #ddd' }}>
            <option value="manager">👔 Manager - Dukaan Sambhalega</option>
            <option value="staff">👷 Staff - Sirf Bill / Kaam Karega</option>
          </select>
          <button onClick={requestStaff} className="btn-staff" style={{ flex: '1 1 140px', minWidth: 0, background: '#0f172a', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>{isOwner ? '✅ Add Staff' : '📩 Request Bhejo'}</button>
        </div>
        {staffMsg && <p style={{ fontSize: 12, margin: '8px 0 0', wordBreak: 'break-word' }}>{staffMsg}</p>}
      </div>
      {staffRequests.length > 0 && (
        <div style={{ background: '#fffbeb', padding: 14, borderRadius: 12, marginTop: 12, border: '1px solid #f59e0b', minWidth: 0, overflow: 'hidden' }}>
          <h3 style={{ margin: '0 0 8px', wordBreak: 'break-word' }}>🔔 Staff Request - Approval Pending ({staffRequests.length})</h3>
          {staffRequests.map((r: any) => (
            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#fff', padding: 10, borderRadius: 8, marginBottom: 6, flexWrap: 'wrap', minWidth: 0 }}>
              <span style={{ fontSize: 13, wordBreak: 'break-word', overflowWrap: 'anywhere', minWidth: 0, flex: '1 1 180px' }}><b>{r.requested_email}</b> - {r.requested_role} - {shops.find((s: any) => s.id === r.shop_id)?.shop_name || 'Dukaan'}</span>
              {isOwner ? <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button onClick={() => approveStaff(r)} style={{ background: '#16a34a', color: '#fff', padding: '6px 10px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>✅ Approve</button><button onClick={() => rejectStaff(r.id)} style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>❌ Reject</button></div> : <span style={{ fontSize: 12, color: '#92400e' }}>⏳ Owner Approval ka Wait karo</span>}
            </div>
          ))}
        </div>
      )}
      {isOwner && approvals.length > 0 && (
        <div style={{ background: '#fef2f2', padding: 14, borderRadius: 12, marginTop: 12, border: '1px solid #fecaca', minWidth: 0, overflow: 'hidden' }}>
          <h3 style={{ margin: '0 0 8px', wordBreak: 'break-word' }}>⚠️ Manager ke Kaam - Approval Chahiye ({approvals.length})</h3>
          {approvals.map((a: any) => (
            <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#fff', padding: 10, borderRadius: 8, marginBottom: 6, flexWrap: 'wrap', minWidth: 0 }}>
              <span style={{ fontSize: 13, wordBreak: 'break-word', minWidth: 0, flex: '1 1 180px' }}><b>{a.action_type}</b> - {a.action_data?.shop_name || a.action_data?.staff_name || ''}</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button onClick={() => approveAction(a)} style={{ background: '#16a34a', color: '#fff', padding: '6px 10px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>✅ Approve</button><button onClick={() => rejectAction(a.id)} style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>❌ Reject</button></div>
            </div>
          ))}
        </div>
      )}
      <h3 style={{ margin: '16px 0 8px', wordBreak: 'break-word' }}>{isOwner ? `Meri Dukaane (${shops.length})` : `Meri Dukaan (${shops.length}) - Sirf Yehi Dikhegi`}</h3>
      <div className="shop-grid" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10, width: '100%' }}>
      {shops.map((s: any) => (
        <div key={s.id} style={{ background: currentId === s.id ? '#f0fdf4' : '#fff', border: currentId === s.id ? '2px solid #16a34a' : '1px solid #e2e8f0', padding: 14, borderRadius: 12, marginBottom: 0, minWidth: 0, overflow: 'hidden', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
          {/* ✅ FIXED - Pehle: Ek hi flex row - Sab Bahar ja raha tha - Ab: Naam Upar, Button Neeche - Wrap */}
          <div className="shop-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap', width: '100%' }}>
            <div style={{ flex: '1 1 180px', minWidth: 0 }}><b style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>🏪 {s.shop_name}</b> {currentId === s.id && <span style={{ background: '#16a34a', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 20, whiteSpace: 'nowrap', display: 'inline-block', marginLeft: 4 }}>● ACTIVE</span>}<br /><small style={{ color: '#64748b', wordBreak: 'break-word' }}>{s.shop_type} • {s.phone || 'No Phone'} • {s.address || ''}</small></div>
            {!isOwner && shops.length === 1 && (
              <span style={{ background: '#dbeafe', color: '#1e40af', padding: '8px 10px', borderRadius: 8, fontSize: 11, fontWeight: 'bold', whiteSpace: 'normal', wordBreak: 'break-word', textAlign: 'center' }}>🔒 Sirf 1 Dukaan Assigned Hai</span>
            )}
          </div>
          <div className="shop-actions" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', width: '100%', marginTop: 10 }}>
            {currentId !== s.id ? (
              <button onClick={() => setCurrentShop(s.shop_name, s.id)} style={{ flex: '1 1 auto', minWidth: 0, background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>Switch →</button>
            ) : (
              <span style={{ flex: '1 1 auto', background: '#dcfce7', color: '#166534', padding: '8px 12px', borderRadius: 8, fontSize: 12, fontWeight: 'bold', textAlign: 'center', whiteSpace: 'nowrap' }}>✅ Yehi Active Hai</span>
            )}
            {isOwner && <button onClick={() => startEdit(s)} style={{ flex: '1 1 auto', minWidth: 0, background: '#fef3c7', color: '#92400e', padding: '8px 12px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>✏️ Edit</button>}
            <button onClick={() => setDeleteTarget(s)} style={{ flex: '1 1 auto', minWidth: 0, background: '#fee2e2', color: '#dc2626', padding: '8px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', fontWeight: 'bold' }}>{isOwner ? '🗑️' : '🗑️ Request'}</button>
          </div>
          <div style={{ marginTop: 10, borderTop: '1px dashed #e2e8f0', paddingTop: 8, minWidth: 0 }}>
            <small style={{ fontWeight: 'bold', color: '#64748b' }}>👔 Manager / Staff:</small>
            {(members[s.id] || []).length === 0 && <div style={{ fontSize: 12, color: '#94a3b8' }}>Koi Staff nahi hai - Upar se Add karo</div>}
            {(members[s.id] || []).map((m: any) => (
              <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', background: '#f8fafc', padding: '6px 10px', borderRadius: 8, marginTop: 4, minWidth: 0 }}>
                <span style={{ fontSize: 13, wordBreak: 'break-word', overflowWrap: 'anywhere', minWidth: 0, flex: '1 1 160px' }}><b>{m.role === 'manager' ? '👔 Manager:' : '👷 Staff:'}</b> {m.profiles?.full_name || m.profiles?.email} <small style={{ color: '#64748b', wordBreak: 'break-word' }}>({m.profiles?.email})</small></span>
                <button onClick={() => removeStaff(m.id, m.profiles?.full_name || m.profiles?.email)} style={{ background: '#fee2e2', color: '#dc2626', padding: '4px 8px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0 }}>{isOwner ? 'Remove ❌' : 'Remove Request 📩'}</button>
              </div>
            ))}
          </div>
        </div>
      ))}
      </div>
      {deleteTarget && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 16, boxSizing: 'border-box' }}>
          <div style={{ background: '#fff', padding: 22, borderRadius: 16, maxWidth: 380, width: '100%', textAlign: 'center', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
            <div style={{ fontSize: 40 }}>⚠️</div>
            <h3 style={{ margin: '10px 0 6px' }}>{isOwner ? 'Are you sure to delete?' : 'Owner ko Request bheju?'}</h3>
            <p style={{ margin: '0 0 4px', fontSize: 14 }}>🏪 <b>{deleteTarget.shop_name}</b> ko {isOwner ? 'delete kar de?' : 'delete karne ke liye Owner ko Request bheju?'}</p>
            <p style={{ margin: '0 0 16px', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Iska saara Data - Stock, Customer, Bill, Pending - Sab Delete ho jayega! Ye wapas nahi aayega!</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button onClick={() => setDeleteTarget(null)} style={{ flex: '1 1 140px', minWidth: 0, background: '#e2e8f0', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ NO - Cancel</button>
              <button onClick={confirmDelete} style={{ flex: '1 1 140px', minWidth: 0, background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{isOwner ? '✅ YES - Delete' : '📩 YES - Request Bhejo'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
