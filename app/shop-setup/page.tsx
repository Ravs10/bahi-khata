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

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }

    const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()

    // STAFF / MANAGER hai toh SIRF uski dukaan dikhao
    if (profile?.role === 'staff') {
      const { data: members } = await supabase.from('shop_members').select('shop_id').eq('user_id', user.id)
      const shopIds = (members || []).map((m: any) => m.shop_id)
      if (shopIds.length === 0) { setShops([]); return }
      const { data } = await supabase.from('shops').select('*').in('id', shopIds).order('created_at')
      setShops(data || [])
      if (data) {
        for (const s of data) {
          const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
          setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
        }
      }
      return
    }

    // OWNER hai toh sab dukaan dikhao
    const { data } = await supabase.from('shops').select('*').order('created_at')
    setShops(data || [])
    if (data) {
      for (const s of data) {
        const { data: m } = await supabase.from('shop_members').select('*, profiles: user_id (email, full_name)').eq('shop_id', s.id)
        setMembers((prev: any) => ({ ...prev, [s.id]: m || [] }))
      }
    }
  }
  useEffect(() => { load() }, [])

  function resetForm() {
    setName(''); setType('Kirana'); setPhone(''); setAddress(''); setOwner(''); setEditingId(null)
  }

  async function createShop() {
    if (!name.trim()) return alert('Dukaan ka Naam daalo')
    if (editingId) {
      const { error } = await supabase.from('shops').update({ shop_name: name, shop_type: type, phone, address, owner_name: owner }).eq('id', editingId)
      if (error) return alert(error.message)
      alert(`✅ ${name} Update ho gayi!`)
      resetForm(); load(); return
    }
    const { error } = await supabase.from('shops').insert([{ shop_name: name, shop_type: type, phone, address, owner_name: owner }])
    if (error) return alert(error.message)
    alert(`✅ ${name} ban gayi!`)
    resetForm(); load()
  }

  function startEdit(s: any) {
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
    const { error } = await supabase.from('shops').delete().eq('id', deleteTarget.id)
    if (error) return alert(error.message)
    if (getCurrentShopId() === deleteTarget.id) { localStorage.removeItem('current_shop_id'); localStorage.removeItem('current_shop_name') }
    alert(`🗑️ ${deleteTarget.shop_name} Delete ho gayi`)
    setDeleteTarget(null)
    load()
  }

  // STAFF / MANAGER ADD KARO - Email se
  async function addStaff() {
    if (!staffShop) return alert('Pehle Dukaan Chuno - Kis dukaan ka Manager banana hai?')
    if (!staffEmail.trim()) return alert('Staff ka Email daalo')
    setStaffMsg('Dhoondh raha hu...')
    const { data: prof } = await supabase.from('profiles').select('*').eq('email', staffEmail.trim().toLowerCase()).single()
    if (!prof) {
      setStaffMsg('')
      return alert(`❌ ${staffEmail} se koi Account nahi mila! Pehle usko bolo - Signup kare - Fir wapas aake Add karo`)
    }
    const { error } = await supabase.from('shop_members').insert([{ shop_id: staffShop, user_id: prof.id, role: staffRole }])
    if (error) {
      setStaffMsg('')
      return alert(error.message.includes('duplicate') ? 'Ye Staff pehle se is dukaan me hai!' : error.message)
    }
    // Staff ka Profile me Owner set karo - Taaki uska Data Owner se link ho
    const { data: { user } } = await supabase.auth.getUser()
    if (user) await supabase.from('profiles').update({ owner_id: user.id, role: 'staff' }).eq('id', prof.id)
    setStaffMsg('')
    setStaffEmail('')
    alert(`✅ ${prof.full_name || prof.email} ko ${shops.find((s: any) => s.id === staffShop)?.shop_name} ka ${staffRole === 'manager' ? 'Manager 👔' : 'Staff 👷'} bana diya!`)
    load()
  }

  async function removeStaff(memberId: string, staffName: string) {
    if (!confirm(`Are you sure? ${staffName} ko is dukaan se hatana hai?`)) return
    await supabase.from('shop_members').delete().eq('id', memberId)
    alert('✅ Staff hat gaya')
    load()
  }

  const currentId = typeof window !== 'undefined' ? getCurrentShopId() : ''

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: 16, fontFamily: 'system-ui' }}>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ fontSize: 26 }}>🏪 My Shops - Multi Shop</h1>
      <p style={{ color: '#64748b', fontSize: 13 }}>Jitni Dukaan hai, sab yaha se chalao. Ek click me Switch karo.</p>

      <div style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, border: editingId ? '2px solid #0f172a' : '1px solid #e2e8f0' }}>
        <h3 style={{ margin: '0 0 12px' }}>{editingId ? '✏️ Dukaan Edit Karo' : '➕ Nayi Dukaan Add Karo'}</h3>
        <input placeholder="Dukaan ka Naam - Jaise Sharma Kirana, Gupta Medical" value={name} onChange={e => setName(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <select value={type} onChange={e => setType(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }}>
          <option>Kirana</option><option>Medical</option><option>Kapda / Cloth</option><option>Mobile</option><option>Hardware</option><option>Cosmetic</option><option>Bakery</option><option>General Store</option><option>Other</option>
        </select>
        <input placeholder="Owner ka Naam" value={owner} onChange={e => setOwner(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <input placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <input placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={createShop} style={{ flex: 1, background: editingId ? '#0f172a' : '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>{editingId ? '✅ Save Changes' : '✅ Dukaan Banao'}</button>
          {editingId && <button onClick={resetForm} style={{ background: '#e2e8f0', padding: '14px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ Cancel</button>}
        </div>
      </div>

      {/* STAFF / MANAGER ADD KARO */}
      <div style={{ background: '#fef3c7', padding: 16, borderRadius: 14, marginTop: 12, border: '1px solid #f59e0b' }}>
        <h3 style={{ margin: '0 0 4px' }}>👔 Staff / Manager Add Karo</h3>
        <p style={{ margin: '0 0 12px', fontSize: 12, color: '#92400e' }}>Step 1: Staff ko bolo - Signup kare apne Email se • Step 2: Yaha uska Email daal ke Dukaan chuno • Step 3: Add dabao - Uske baad wo sirf wahi Dukaan dekhega</p>
        <select value={staffShop} onChange={e => setStaffShop(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }}>
          <option value="">-- Kis Dukaan ka Manager banana hai? --</option>
          {shops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name}</option>)}
        </select>
        <input placeholder="Staff ka Email - Jaise ramesh@gmail.com" value={staffEmail} onChange={e => setStaffEmail(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <select value={staffRole} onChange={e => setStaffRole(e.target.value)} style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid #ddd' }}>
            <option value="manager">👔 Manager - Dukaan Sambhalega</option>
            <option value="staff">👷 Staff - Sirf Bill / Kaam Karega</option>
          </select>
          <button onClick={addStaff} style={{ flex: 1, background: '#0f172a', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Add Staff</button>
        </div>
        {staffMsg && <p style={{ fontSize: 12, margin: '8px 0 0' }}>{staffMsg}</p>}
      </div>

      <h3 style={{ margin: '16px 0 8px' }}>Meri Dukaane ({shops.length})</h3>
      {shops.map((s: any) => (
        <div key={s.id} style={{ background: currentId === s.id ? '#f0fdf4' : '#fff', border: currentId === s.id ? '2px solid #16a34a' : '1px solid #e2e8f0', padding: 14, borderRadius: 12, marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ flex: 1 }}><b>🏪 {s.shop_name}</b> {currentId === s.id && <span style={{ background: '#16a34a', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 20 }}>● ACTIVE</span>}<br /><small style={{ color: '#64748b' }}>{s.shop_type} • {s.phone || 'No Phone'} • {s.address || ''}</small></div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              {currentId !== s.id && <button onClick={() => setCurrentShop(s.shop_name, s.id)} style={{ background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>Switch →</button>}
              <button onClick={() => startEdit(s)} style={{ background: '#fef3c7', color: '#92400e', padding: '8px 12px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✏️ Edit</button>
              <button onClick={() => setDeleteTarget(s)} style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>🗑️</button>
            </div>
          </div>
          <div style={{ marginTop: 10, borderTop: '1px dashed #e2e8f0', paddingTop: 8 }}>
            <small style={{ fontWeight: 'bold', color: '#64748b' }}>👔 Manager / Staff:</small>
            {(members[s.id] || []).length === 0 && <div style={{ fontSize: 12, color: '#94a3b8' }}>Koi Staff nahi hai - Upar se Add karo</div>}
            {(members[s.id] || []).map((m: any) => (
              <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '6px 10px', borderRadius: 8, marginTop: 4 }}>
                <span style={{ fontSize: 13 }}><b>{m.role === 'manager' ? '👔 Manager:' : '👷 Staff:'}</b> {m.profiles?.full_name || m.profiles?.email} <small style={{ color: '#64748b' }}>({m.profiles?.email})</small></span>
                <button onClick={() => removeStaff(m.id, m.profiles?.full_name || m.profiles?.email)} style={{ background: '#fee2e2', color: '#dc2626', padding: '4px 8px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12 }}>Remove ❌</button>
              </div>
            ))}
          </div>
        </div>
      ))}

      {deleteTarget && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 16 }}>
          <div style={{ background: '#fff', padding: 22, borderRadius: 16, maxWidth: 380, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 40 }}>⚠️</div>
            <h3 style={{ margin: '10px 0 6px' }}>Are you sure to delete?</h3>
            <p style={{ margin: '0 0 4px', fontSize: 14 }}>🏪 <b>{deleteTarget.shop_name}</b> ko delete kar de?</p>
            <p style={{ margin: '0 0 16px', fontSize: 12, color: '#dc2626', fontWeight: 'bold' }}>⚠️ Iska saara Data - Stock, Customer, Bill, Pending - Sab Delete ho jayega! Ye wapas nahi aayega!</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setDeleteTarget(null)} style={{ flex: 1, background: '#e2e8f0', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ NO - Cancel</button>
              <button onClick={confirmDelete} style={{ flex: 1, background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ YES - Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
