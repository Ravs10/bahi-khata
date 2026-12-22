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
      const reason = prompt('Dukaan Delete karne ka Reason likho - Owner ko yehi dikhega:')
      if (!reason || !reason.trim()) return alert('❌ Reason likhna zaroori hai - Bina Reason request nahi jayegi')
      const { data: { user } } = await supabase.auth.getUser()
      const { error } = await supabase.from('approval_requests').insert([{ shop_id: deleteTarget.id, requested_by: user?.id, action_type: 'delete_shop', action_data: { shop_name: deleteTarget.shop_name, shop_id: deleteTarget.id, reason: reason.trim() }, status: 'pending' }])
      if (error) return alert(error.message)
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
    if (!confirm(`Are you sure? ${staffName} ko is dukaan se hatana hai?`)) return
    await supabase.from('shop_members').delete().eq('id', memberId)
    alert('✅ Staff hat gaya')
    load()
  }

  const currentId = typeof window !== 'undefined' ? getCurrentShopId() : ''
  const pendingTotal = approvals.length + staffRequests.length

  return (
    <div className="shop-page">
      <style>{`
        * { box-sizing: border-box; }
        .shop-page { width: 100%; max-width: 1280px; margin: 0 auto; padding: 16px; font-family: system-ui; }
        .shop-input { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #ddd; margin-bottom: 8px; background: #fff; }
        .shop-layout { display: grid; grid-template-columns: 1fr; gap: 14px; align-items: start; }
        .shop-left, .shop-right { min-width: 0; }
        .shop-grid { display: grid; grid-template-columns: 1fr; gap: 10px; }
        .form-2 { display: grid; grid-template-columns: 1fr; gap: 0; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        .anim { animation: fadeUp 0.35s ease; }

        /* 📱 Chhota Mobile */
        @media (max-width: 480px) {
          .shop-page { padding: 12px; }
          .shop-title { font-size: 23px !important; }
        }
        /* 📱 Bada Mobile / Chhota Tablet */
        @media (min-width: 600px) {
          .form-2 { grid-template-columns: 1fr 1fr; gap: 10px; }
        }
        /* 💻 Tablet */
        @media (min-width: 768px) {
          .shop-page { padding: 24px; }
          .shop-grid { grid-template-columns: 1fr 1fr; }
        }
        /* 🖥️ Laptop / Desktop - Dashboard jaisa poora faila hua */
        @media (min-width: 1024px) {
          .shop-page { padding: 28px 32px; }
          .shop-layout { grid-template-columns: 420px 1fr; gap: 20px; }
          .shop-left { position: sticky; top: 76px; }
        }
        /* 🖥️ Badi Screen */
        @media (min-width: 1400px) {
          .shop-page { max-width: 1400px; }
          .shop-grid { grid-template-columns: 1fr 1fr 1fr; }
        }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 className="shop-title" style={{ fontSize: 26, margin: '8px 0 4px' }}>🏪 My Shops - Multi Shop</h1>
      <p style={{ color: '#64748b', fontSize: 13, margin: 0 }}>Jitni Dukaan hai, sab yaha se chalao. Ek click me Switch karo.</p>

      <div style={{ background: isOwner ? '#f59e0b' : '#0284c7', color: '#fff', padding: '10px 12px', borderRadius: 10, fontWeight: 'bold', fontSize: 13, marginTop: 12, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
        <span>{isOwner ? '👑 OWNER' : '👔 MANAGER'} - {myEmail}</span>
        <span>{shops.length} Dukaan</span>
      </div>

      {isOwner && (
        <a href="/approvals" style={{ display: 'block', background: pendingTotal > 0 ? '#dc2626' : '#16a34a', color: '#fff', padding: 14, borderRadius: 12, fontWeight: 'bold', textDecoration: 'none', textAlign: 'center', marginTop: 10, fontSize: 15 }}>
          ✅ Approval {pendingTotal > 0 ? `- ${pendingTotal} Request Pending Hai, Tap Karke Dekho →` : '- Koi Request Pending nahi hai →'}
        </a>
      )}
      {!isOwner && <p style={{ fontSize: 12, color: '#92400e', background: '#fffbeb', padding: 10, borderRadius: 10, margin: '8px 0 0' }}>ℹ️ Tum Manager ho - Sirf apni dukaan dikhegi. Nayi Dukaan / Edit / Delete ke liye Owner Approval chahiye.</p>}

      {shops.length === 0 && isOwner && (
        <div className="anim" style={{ background: '#f0fdf4', padding: 20, borderRadius: 14, marginTop: 12, border: '1px solid #bbf7d0', textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>🏪</div>
          <h3 style={{ margin: '10px 0 6px' }}>Welcome! Apni Pehli Dukaan Banao</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Abhi tumhari koi Dukaan nahi hai. Neeche se Apni Pehli Dukaan banao - Sirf tumhari dikhegi.</p>
        </div>
      )}

      {/* ⭐ RESPONSIVE - Laptop par Left / Right, Mobile par Upar / Neeche */}
      <div className="shop-layout" style={{ marginTop: 12 }}>

        {/* 👈 LEFT - Nayi Dukaan + Staff */}
        <div className="shop-left">
          {isOwner && (
            <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, border: editingId ? '2px solid #0f172a' : '1px solid #e2e8f0' }}>
              <h3 style={{ margin: '0 0 12px' }}>{editingId ? '✏️ Dukaan Edit Karo' : '➕ Nayi Dukaan Add Karo'}</h3>
              <input className="shop-input" placeholder="Dukaan ka Naam" value={name} onChange={e => setName(e.target.value)} />
              <div className="form-2">
                <select className="shop-input" value={type} onChange={e => setType(e.target.value)}>
                  <option>Kirana</option><option>Medical</option><option>Kapda / Cloth</option><option>Mobile</option><option>Hardware</option><option>Cosmetic</option><option>Bakery</option><option>General Store</option><option>Other</option>
                </select>
                <input className="shop-input" placeholder="Owner ka Naam" value={owner} onChange={e => setOwner(e.target.value)} />
              </div>
              <div className="form-2">
                <input className="shop-input" placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} />
                <input className="shop-input" placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={createShop} style={{ flex: 1, background: editingId ? '#0f172a' : '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{editingId ? '✅ Save Changes' : '✅ Dukaan Banao'}</button>
                {editingId && <button onClick={resetForm} style={{ background: '#e2e8f0', padding: '14px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ Cancel</button>}
              </div>
            </div>
          )}

          <div className="anim" style={{ background: '#fef3c7', padding: 16, borderRadius: 14, marginTop: 12, border: '1px solid #f59e0b' }}>
            <h3 style={{ margin: '0 0 4px' }}>{isOwner ? '👔 Staff / Manager Add Karo' : '👔 Staff Recruit Karo - Owner Approval ke liye'}</h3>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#92400e' }}>{isOwner ? 'Step 1: Staff ko bolo - Signup kare • Step 2: Email daal ke Dukaan chuno • Step 3: Add dabao' : 'Tum Staff ka Email daalo - Request Owner ke paas jayegi - Owner Approve karega tabhi Staff banega'}</p>
            <select className="shop-input" value={staffShop} onChange={e => setStaffShop(e.target.value)}>
              <option value="">-- Kis Dukaan ka Manager banana hai? --</option>
              {shops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name}</option>)}
            </select>
            <input className="shop-input" placeholder="Staff ka Email" value={staffEmail} onChange={e => setStaffEmail(e.target.value)} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select value={staffRole} onChange={e => setStaffRole(e.target.value)} style={{ flex: 1, minWidth: 170, padding: 12, borderRadius: 10, border: '1px solid #ddd', background: '#fff' }}>
                <option value="manager">👔 Manager - Dukaan Sambhalega</option>
                <option value="staff">👷 Staff - Sirf Bill / Kaam Karega</option>
              </select>
              <button onClick={requestStaff} style={{ flex: 1, minWidth: 140, background: '#0f172a', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{isOwner ? '✅ Add Staff' : '📩 Request Bhejo'}</button>
            </div>
            {staffMsg && <p style={{ fontSize: 12, margin: '8px 0 0' }}>{staffMsg}</p>}
          </div>
        </div>

        {/* 👉 RIGHT - Request + Meri Dukaane */}
        <div className="shop-right">
          {staffRequests.length > 0 && (
            <div className="anim" style={{ background: '#fffbeb', padding: 14, borderRadius: 12, border: '1px solid #f59e0b' }}>
              <h3 style={{ margin: '0 0 8px' }}>🔔 Staff Request - Approval Pending ({staffRequests.length})</h3>
              {staffRequests.map((r: any) => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#fff', padding: 10, borderRadius: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13 }}><b>{r.requested_email}</b> - {r.requested_role} - {shops.find((s: any) => s.id === r.shop_id)?.shop_name || 'Dukaan'}</span>
                  {isOwner ? <div style={{ display: 'flex', gap: 6 }}><button onClick={() => approveStaff(r)} style={{ background: '#16a34a', color: '#fff', padding: '6px 10px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve</button><button onClick={() => rejectStaff(r.id)} style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>❌ Reject</button></div> : <span style={{ fontSize: 12, color: '#92400e' }}>⏳ Owner Approval ka Wait karo</span>}
                </div>
              ))}
            </div>
          )}

          {isOwner && approvals.length > 0 && (
            <div className="anim" style={{ background: '#fef2f2', padding: 14, borderRadius: 12, marginTop: 12, border: '1px solid #fecaca' }}>
              <h3 style={{ margin: '0 0 8px' }}>⚠️ Manager ke Kaam - Approval Chahiye ({approvals.length})</h3>
              {approvals.map((a: any) => (
                <div key={a.id} style={{ background: '#fff', padding: 10, borderRadius: 8, marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13 }}><b>{a.action_type === 'delete_shop' ? '🗑️ Dukaan Delete' : a.action_type === 'remove_staff' ? '👔 Staff Hatao' : a.action_type}</b> - {a.action_data?.shop_name || a.action_data?.staff_name || ''} - {shops.find((s: any) => s.id === a.shop_id)?.shop_name || ''}</span>
                    <div style={{ display: 'flex', gap: 6 }}><button onClick={() => approveAction(a)} style={{ background: '#16a34a', color: '#fff', padding: '6px 10px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve</button><button onClick={() => rejectAction(a.id)} style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>❌ Reject</button></div>
                  </div>
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 10px', borderRadius: 8, marginTop: 8, fontSize: 13 }}>
                    <b>📝 Reason:</b> {a.action_data?.reason || 'Reason nahi likha gaya'}
                  </div>
                </div>
              ))}
            </div>
          )}

          <h3 style={{ margin: '16px 0 10px' }}>{isOwner ? `Meri Dukaane (${shops.length})` : `Meri Dukaan (${shops.length}) - Sirf Yehi Dikhegi`}</h3>

          <div className="shop-grid">
            {shops.map((s: any) => (
              <div key={s.id} className="anim" style={{ background: currentId === s.id ? '#f0fdf4' : '#fff', border: currentId === s.id ? '2px solid #16a34a' : '1px solid #e2e8f0', padding: 14, borderRadius: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 150 }}>
                    <b>🏪 {s.shop_name}</b> {currentId === s.id && <span style={{ background: '#16a34a', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 20 }}>● ACTIVE</span>}
                    <br /><small style={{ color: '#64748b' }}>{s.shop_type} • {s.phone || 'No Phone'} • {s.address || ''}</small>
                    {s.owner_name && <><br /><small style={{ color: '#64748b' }}>👤 {s.owner_name}</small></>}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
                    {currentId !== s.id ? (
                      <button onClick={() => setCurrentShop(s.shop_name, s.id)} style={{ background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>Switch →</button>
                    ) : (
                      <span style={{ background: '#dcfce7', color: '#166534', padding: '8px 12px', borderRadius: 8, fontSize: 12, fontWeight: 'bold' }}>✅ Yehi Active Hai</span>
                    )}
                    {!isOwner && shops.length === 1 && (
                      <span style={{ background: '#dbeafe', color: '#1e40af', padding: '8px 10px', borderRadius: 8, fontSize: 11, fontWeight: 'bold' }}>🔒 Sirf 1 Dukaan Assigned Hai</span>
                    )}
                    {isOwner && <button onClick={() => startEdit(s)} style={{ background: '#fef3c7', color: '#92400e', padding: '8px 12px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✏️ Edit</button>}
                    <button onClick={() => setDeleteTarget(s)} style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>{isOwner ? '🗑️' : '🗑️ Request'}</button>
                  </div>
                </div>
                <div style={{ marginTop: 10, borderTop: '1px dashed #e2e8f0', paddingTop: 8 }}>
                  <small style={{ fontWeight: 'bold', color: '#64748b' }}>👔 Manager / Staff:</small>
                  {(members[s.id] || []).length === 0 && <div style={{ fontSize: 12, color: '#94a3b8' }}>Koi Staff nahi hai - Upar se Add karo</div>}
                  {(members[s.id] || []).map((m: any) => (
                    <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', background: '#f8fafc', padding: '6px 10px', borderRadius: 8, marginTop: 4 }}>
                      <span style={{ fontSize: 13 }}><b>{m.role === 'manager' ? '👔 Manager:' : '👷 Staff:'}</b> {m.profiles?.full_name || m.profiles?.email} <small style={{ color: '#64748b' }}>({m.profiles?.email})</small></span>
                      <button onClick={() => removeStaff(m.id, m.profiles?.full_name || m.profiles?.email, s.id)} style={{ background: '#fee2e2', color: '#dc2626', padding: '4px 8px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12 }}>{isOwner ? 'Remove ❌' : 'Remove Request 📩'}</button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {deleteTarget && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 16 }}>
          <div style={{ background: '#fff', padding: 22, borderRadius: 16, maxWidth: 380, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 40 }}>⚠️</div>
            <h3 style={{ margin: '10px 0 6px' }}>{isOwner ? 'Are you sure to delete?' : 'Owner ko Request bheju?'}</h3>
            <p style={{ margin: '0 0 4px', fontSize: 14 }}>🏪 <b>{deleteTarget.shop_name}</b> ko {isOwner ? 'delete kar de?' : 'delete karne ke liye Owner ko Request bheju?'}</p>
            <p style={{ margin: '0 0 16px', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Iska saara Data - Stock, Customer, Bill, Pending - Sab Delete ho jayega! Ye wapas nahi aayega!</p>
            {!isOwner && <p style={{ margin: '0 0 16px', fontSize: 12, color: '#92400e', fontWeight: 'bold' }}>📝 YES dabane ke baad Reason likhna padega - Owner ko wahi dikhega</p>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setDeleteTarget(null)} style={{ flex: 1, background: '#e2e8f0', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ NO - Cancel</button>
              <button onClick={confirmDelete} style={{ flex: 1, background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{isOwner ? '✅ YES - Delete' : '📩 YES - Request Bhejo'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
