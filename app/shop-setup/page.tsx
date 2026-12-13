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

  async function load() {
    const { data } = await supabase.from('shops').select('*').order('created_at')
    setShops(data || [])
  }
  useEffect(() => { load() }, [])

  async function createShop() {
    if (!name.trim()) return alert('Dukaan ka Naam daalo')
    const { error } = await supabase.from('shops').insert([{ shop_name: name, shop_type: type, phone, address, owner_name: owner }])
    if (error) return alert(error.message)
    alert(`✅ ${name} ban gayi!`)
    setName(''); setPhone(''); setAddress(''); setOwner('')
    load()
  }

  async function deleteShop(id: string, shopName: string) {
    if (!confirm(`${shopName} ko delete kar de? Uska saara data delete ho jayega!`)) return
    await supabase.from('shops').delete().eq('id', id)
    if (getCurrentShopId() === id) { localStorage.removeItem('current_shop_id'); localStorage.removeItem('current_shop_name') }
    load()
  }

  const currentId = typeof window !== 'undefined' ? getCurrentShopId() : ''

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: 16, fontFamily: 'system-ui' }}>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ fontSize: 26 }}>🏪 My Shops - Multi Shop</h1>
      <p style={{ color: '#64748b', fontSize: 13 }}>Jitni Dukaan hai, sab yaha se chalao. Ek click me Switch karo.</p>

      <div style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12 }}>
        <h3 style={{ margin: '0 0 12px' }}>➕ Nayi Dukaan Add Karo</h3>
        <input placeholder="Dukaan ka Naam - Jaise Sharma Kirana, Gupta Medical" value={name} onChange={e => setName(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <select value={type} onChange={e => setType(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }}>
          <option>Kirana</option><option>Medical</option><option>Kapda / Cloth</option><option>Mobile</option><option>Hardware</option><option>Cosmetic</option><option>Bakery</option><option>General Store</option><option>Other</option>
        </select>
        <input placeholder="Owner ka Naam" value={owner} onChange={e => setOwner(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <input placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <input placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', marginBottom: 8 }} />
        <button onClick={createShop} style={{ width: '100%', background: '#16a34a', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Dukaan Banao</button>
      </div>

      <h3 style={{ margin: '16px 0 8px' }}>Meri Dukaane ({shops.length})</h3>
      {shops.map((s: any) => (
        <div key={s.id} style={{ background: currentId === s.id ? '#f0fdf4' : '#fff', border: currentId === s.id ? '2px solid #16a34a' : '1px solid #e2e8f0', padding: 14, borderRadius: 12, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div><b>🏪 {s.shop_name}</b> {currentId === s.id && <span style={{ background: '#16a34a', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 20 }}>● ACTIVE</span>}<br /><small style={{ color: '#64748b' }}>{s.shop_type} • {s.phone || 'No Phone'} • {s.address || ''}</small><br /><small style={{ color: '#94a3b8', fontSize: 10 }}>ID: {s.id}</small></div>
          <div style={{ display: 'flex', gap: 6 }}>
            {currentId !== s.id && <button onClick={() => setCurrentShop(s.shop_name, s.id)} style={{ background: '#0f172a', color: '#fff', padding: '8px 14px', borderRadius: 8, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>Switch →</button>}
            <button onClick={() => deleteShop(s.id, s.shop_name)} style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 10px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>🗑️</button>
          </div>
        </div>
      ))}
    </div>
  )
}
