'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Products() {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [list, setList] = useState<any[]>([])

  async function load() {
    const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false })
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function add() {
    if (!name || !price) return alert('Naam aur Daam daalo')
    const { error } = await supabase.from('products').insert([{ name, price: Number(price), stock: Number(stock || 0) }])
    if (error) alert(error.message)
    else { setName(''); setPrice(''); setStock(''); load() }
  }

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: 16, fontFamily: 'system-ui' }}>
      <a href="/">← Dashboard</a>
      <h1>📦 Stock Add Karo</h1>
      <div style={{ background: '#fff', padding: 14, borderRadius: 12, display: 'grid', gap: 8 }}>
        <input placeholder="Item ka naam - jaise Aata 5kg" value={name} onChange={e => setName(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder="Daam - jaise 250" type="number" value={price} onChange={e => setPrice(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder="Stock Kitna hai - jaise 20" type="number" value={stock} onChange={e => setStock(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
        <button onClick={add} style={{ background: '#0f172a', color: '#fff', padding: 12, borderRadius: 8, border: 'none', fontWeight: 'bold' }}>+ Stock Me Jodo</button>
      </div>
      <h3>Stock List ({list.length})</h3>
      {list.map((p: any) => (
        <div key={p.id} style={{ background: '#fff', padding: 12, borderRadius: 10, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
          <b>{p.name}</b><span>₹{p.price} | Stock: {p.stock}</span>
        </div>
      ))}
    </div>
  )
}
