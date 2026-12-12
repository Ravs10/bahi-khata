'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Customers() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [list, setList] = useState<any[]>([])

  async function load() {
    const { data } = await supabase.from('customers').select('*').order('created_at', { ascending: false })
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function add() {
    if (!name) return alert('Grahak ka naam daalo')
    const { error } = await supabase.from('customers').insert([{ name, phone }])
    if (error) alert(error.message)
    else { setName(''); setPhone(''); load() }
  }

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: 16, fontFamily: 'system-ui' }}>
      <a href="/">← Dashboard</a>
      <h1>👥 Grahak Add Karo</h1>
      <div style={{ background: '#fff', padding: 14, borderRadius: 12, display: 'grid', gap: 8 }}>
        <input placeholder="Grahak ka naam - jaise Ramesh" value={name} onChange={e => setName(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder="Mobile No - jaise 98765..." value={phone} onChange={e => setPhone(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
        <button onClick={add} style={{ background: '#0f172a', color: '#fff', padding: 12, borderRadius: 8, border: 'none', fontWeight: 'bold' }}>+ Grahak Jodo</button>
      </div>
      <h3>Grahak List ({list.length})</h3>
      {list.map((c: any) => (
        <div key={c.id} style={{ background: '#fff', padding: 12, borderRadius: 10, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
          <b>{c.name}</b><span>{c.phone}</span>
        </div>
      ))}
    </div>
  )
}
