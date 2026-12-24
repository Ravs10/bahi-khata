'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName } from '../../lib/shop'

export default function Products() {
  const [list, setList] = useState<any[]>([])
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'low' | 'out' | 'ok'>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editPrice, setEditPrice] = useState('')
  const [editStock, setEditStock] = useState('')
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [barcode, setBarcode] = useState('')
  const [editBarcode, setEditBarcode] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanFor, setScanFor] = useState<'new' | 'edit'>('new')
  const [scanMsg, setScanMsg] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const videoRef = useRef<any>(null)
  const streamRef = useRef<any>(null)
  const rafRef = useRef<any>(null)

  async function load() {
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data } = await supabase.from('products').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  function stopScan() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    if (streamRef.current) streamRef.current.getTracks().forEach((t: any) => t.stop())
    streamRef.current = null
    setScanning(false)
  }

  async function startScan(target: 'new' | 'edit') {
    setScanFor(target)
    setScanMsg('Camera khul raha hai...')
    setScanning(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setTimeout(async () => {
        if (!videoRef.current) return
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
        const BD = (window as any).BarcodeDetector
        if (!BD) { setScanMsg('Is browser me scan nahi chalega. Barcode number haath se likh do.'); return }
        const detector = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'] })
        setScanMsg('Barcode ko camera ke saamne rakho...')
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return
          try {
            const codes = await detector.detect(videoRef.current)
            if (codes && codes.length > 0) {
              const code = String(codes[0].rawValue || '').trim()
              if (code) {
                if (target === 'new') setBarcode(code); else setEditBarcode(code)
                if (navigator.vibrate) navigator.vibrate(120)
                stopScan()
                alert(`✅ Barcode mil gaya: ${code}`)
                return
              }
            }
          } catch (e) {}
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      }, 300)
    } catch (e: any) {
      setScanning(false)
      alert('Camera nahi khula. Browser me camera ki permission do, phir dobara try karo.')
    }
  }

  useEffect(() => { return () => stopScan() }, [])

  function barcodeTaken(code: string, exceptId?: string) {
    if (!code) return null
    return list.find((p: any) => String(p.barcode || '').trim() === code && p.id !== exceptId)
  }

  async function add() {
    if (!name.trim() || !price) return alert('Enter Name and Price')
    const code = barcode.trim()
    const taken = barcodeTaken(code)
    if (taken) return alert(`⚠️ Ye barcode pehle se "${taken.name}" me laga hai. Ek barcode do saaman ko nahi mil sakta.`)
    const shopId = getCurrentShopId()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('products').insert([{ name: name.trim(), price: Number(price), stock: Number(stock || 0), barcode: code || null, shop_id: shopId, owner_id: user?.id }])
    if (error) return alert(error.message)
    setName(''); setPrice(''); setStock(''); setBarcode(''); load()
  }

  async function changeStock(p: any, delta: number) {
    const newStock = Math.max(0, Number(p.stock) + delta)
    await supabase.from('products').update({ stock: newStock }).eq('id', p.id).eq('shop_id', getCurrentShopId())
    setList(list.map((x: any) => x.id === p.id ? { ...x, stock: newStock } : x))
  }

  async function setStockDirect(p: any, val: string) {
    const v = Number(val)
    if (isNaN(v) || v < 0) return
    await supabase.from('products').update({ stock: v }).eq('id', p.id).eq('shop_id', getCurrentShopId())
    setList(list.map((x: any) => x.id === p.id ? { ...x, stock: v } : x))
  }

  async function del(id: string, itemName: string) {
    if (!confirm(`Delete ${itemName}?`)) return
    await supabase.from('products').delete().eq('id', id).eq('shop_id', getCurrentShopId())
    load()
  }

  function startEdit(p: any) {
    setEditingId(p.id); setEditName(p.name); setEditPrice(String(p.price)); setEditStock(String(p.stock)); setEditBarcode(p.barcode || '')
  }

  async function saveEdit(id: string) {
    if (!editName.trim() || !editPrice) return alert('Enter Name and Price')
    const code = editBarcode.trim()
    const taken = barcodeTaken(code, id)
    if (taken) return alert(`⚠️ Ye barcode pehle se "${taken.name}" me laga hai. Ek barcode do saaman ko nahi mil sakta.`)
    const { error } = await supabase.from('products').update({ name: editName.trim(), price: Number(editPrice), stock: Number(editStock), barcode: code || null }).eq('id', id).eq('shop_id', getCurrentShopId())
    if (error) return alert(error.message)
    setEditingId(null); load()
  }

  function shareLowStock() {
    const lows = list.filter((p: any) => Number(p.stock) <= 5)
    if (lows.length === 0) return alert('No Low Stock items!')
    const text = lows.map((p: any) => `${Number(p.stock) <= 0 ? '❌ OUT' : '⚠️ LOW'} - ${p.name} (${p.stock} left)`).join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(`📦 *${shopName.toUpperCase()} - LOW STOCK*\n----------------------\n${text}\n----------------------\nPlease arrange stock. 🙏`)}`, '_blank')
  }

  const totalValue = list.reduce((a: number, b: any) => a + Number(b.price) * Number(b.stock), 0)
  const lowList = list.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  const outList = list.filter((p: any) => Number(p.stock) <= 0)
  const okList = list.filter((p: any) => Number(p.stock) > 5)
  const barcodeWale = list.filter((p: any) => String(p.barcode || '').trim()).length

  let filtered = list.filter((p: any) => p.name.toLowerCase().includes(search.toLowerCase()) || String(p.barcode || '').includes(search.trim()))
  if (filter === 'low') filtered = filtered.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  if (filter === 'out') filtered = filtered.filter((p: any) => Number(p.stock) <= 0)
  if (filter === 'ok') filtered = filtered.filter((p: any) => Number(p.stock) > 5)
  filtered = [...filtered].sort((a: any, b: any) => Number(a.stock) - Number(b.stock))

  function getStatus(p: any) {
    if (Number(p.stock) <= 0) return { label: '❌ OUT OF STOCK', bg: '#dc2626', cardBg: '#fef2f2', border: '#dc2626', text: '#dc2626' }
    if (Number(p.stock) <= 5) return { label: `⚠️ LOW - Only ${p.stock} Left`, bg: '#f59e0b', cardBg: '#fffbeb', border: '#f59e0b', text: '#d97706' }
    if (Number(p.stock) <= 10) return { label: `🟡 Medium - ${p.stock} Left`, bg: '#eab308', cardBg: '#fefce8', border: '#eab308', text: '#a16207' }
    return { label: `✅ In Stock - ${p.stock}`, bg: '#16a34a', cardBg: '#ffffff', border: '#16a34a', text: '#16a34a' }
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.45} }
        @keyframes pulseRed { 0%{box-shadow:0 0 0 0 rgba(220,38,38,0.4)} 100%{box-shadow:0 0 0 8px rgba(220,38,38,0)} }
        @keyframes scanLine { 0%{top:8%} 50%{top:88%} 100%{top:8%} }
        @keyframes popIn { from {opacity:0; transform:scale(0.94)} to {opacity:1; transform:scale(1)} }
        .anim { animation: fadeUp 0.4s ease; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .card-low { animation: pulseRed 1.5s ease-out infinite; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; transition:border-color 0.15s, box-shadow 0.15s; }
        .input:focus { border-color:#0f172a; box-shadow:0 0 0 3px rgba(15,23,42,0.12); }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition:all 0.15s; }
        .small-btn:hover { filter:brightness(1.12); transform:translateY(-1px); }
        .small-btn:active { transform: scale(0.92); }
        .btn-hover { transition:all 0.15s; cursor:pointer; }
        .btn-hover:hover { filter:brightness(1.15); transform:translateY(-1px); box-shadow:0 6px 16px rgba(0,0,0,0.18); }
        .btn-hover:active { transform:scale(0.97); }
        .item-card { transition:transform 0.15s, box-shadow 0.15s; }
        .item-card:hover { transform:translateY(-2px); box-shadow:0 10px 24px rgba(0,0,0,0.12); }
        .filter-btn { cursor:pointer; transition:all 0.15s; }
        .filter-btn:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(0,0,0,0.12); }
        .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .qty-btn { width:36px; height:36px; font-size:18px; display:flex; align-items:center; justify-content:center; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:10px; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .guide-head { font-weight:bold; font-size:16px; margin:18px 0 8px; }
        .guide-step { display:flex; gap:10px; padding:8px 0; border-bottom:1px solid #f1f5f9; }
        .guide-num { background:#0f172a; color:#fff; width:26px; height:26px; min-width:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:bold; }
        .scan-frame { position:relative; overflow:hidden; border-radius:14px; background:#000; }
        .scan-line { position:absolute; left:6%; right:6%; height:3px; background:#22c55e; box-shadow:0 0 12px #22c55e; animation:scanLine 1.6s ease-in-out infinite; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .list-grid { grid-template-columns: repeat(2,1fr); } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1.8fr; align-items:start; } .form-box { position: sticky; top: 20px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📦 Stock Manager - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Edit, +/-, Delete - All Direct From List</p>

      <div className="top-stats">
        <div className="anim" style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Items</small><h2 style={{ margin: '4px 0 0' }}>{list.length}</h2></div>
        <div className="anim" style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Stock Value</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalValue}</h2></div>
        <div className="anim" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 14, borderRadius: 12 }}><small style={{ color: '#dc2626' }}>🔴 Low + Out</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>{lowList.length + outList.length}</h2></div>
        <div className="anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 14, borderRadius: 12 }}><small style={{ color: '#16a34a' }}>✅ OK Stock</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>{okList.length}</h2><small style={{ color: '#64748b' }}>🏷️ Barcode wale: {barcodeWale} / {list.length}</small></div>
      </div>

      {(lowList.length + outList.length) > 0 && (
        <div className="anim" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 14, borderRadius: 14, marginTop: 12 }}>
          <b className="blink" style={{ color: '#dc2626' }}>🔴 LOW STOCK ALERT - {lowList.length + outList.length} Items Need Restocking!</b>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{[...outList, ...lowList].map((p: any) => `${p.name} (${p.stock})`).join(', ')}</div>
          <button onClick={shareLowStock} className="btn-hover" style={{ background: '#25D366', color: '#fff', padding: '9px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', marginTop: 8 }}>💬 Share Low List on WhatsApp</button>
        </div>
      )}

      <div className="layout">
        <div className="form-box anim" style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'grid', gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: 0 }}>➕ New Item</h3>
          <input className="input" placeholder="Item Name - Ex: Aata 5kg" value={name} onChange={e => setName(e.target.value)} />
          <input className="input" placeholder="Price ₹" type="number" value={price} onChange={e => setPrice(e.target.value)} />
          <input className="input" placeholder="Stock Qty" type="number" value={stock} onChange={e => setStock(e.target.value)} />
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" placeholder="🏷️ Barcode (packet wala saaman)" value={barcode} onChange={e => setBarcode(e.target.value)} style={{ flex: 1 }} />
            <button onClick={() => startScan('new')} className="btn-hover" style={{ background: '#16a34a', color: '#fff', padding: '0 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', whiteSpace: 'nowrap' }}>📷 Scan</button>
          </div>
          {barcode.trim() && <small style={{ color: '#16a34a', fontWeight: 'bold' }}>🏷️ Barcode: {barcode.trim()}</small>}
          <button onClick={add} className="btn-hover" style={{ background: '#0f172a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>+ Add to Stock</button>
          <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>🟢 Green = OK (6+) • 🟡 Yellow = Medium (6-10) • 🟠 Orange = Low (1-5) • 🔴 Red = Out (0)</p>
          <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>🏷️ Barcode khaali chhod sakte ho. Khule saaman (aata, daal) par barcode hota hi nahi.</p>
        </div>

        <div>
          <input className="input" placeholder="🔍 Search Item ya Barcode number..." value={search} onChange={e => setSearch(e.target.value)} style={{ background: '#fff' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All ({list.length})</button>
            <button onClick={() => setFilter('low')} className={`filter-btn ${filter === 'low' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🟠 Low ({lowList.length})</button>
            <button onClick={() => setFilter('out')} className={`filter-btn ${filter === 'out' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#dc2626', color: '#fff', fontWeight: 'bold' }}>🔴 Out ({outList.length})</button>
            <button onClick={() => setFilter('ok')} className={`filter-btn ${filter === 'ok' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #bbf7d0', background: '#f0fdf4', fontWeight: 'bold', color: '#16a34a' }}>✅ OK ({okList.length})</button>
          </div>

          <h3 style={{ margin: '14px 0 10px' }}>Stock List ({filtered.length}) - Tap + / - to Update</h3>
          <div className="list-grid">
            {filtered.map((p: any) => {
              const s = getStatus(p)
              const isEditing = editingId === p.id
              return (
                <div key={p.id} className={`anim item-card ${Number(p.stock) <= 0 ? 'card-low' : ''}`} style={{ background: s.cardBg, padding: 14, borderRadius: 12, border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
                  {isEditing ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <input className="input" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Name" />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <input className="input" type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)} placeholder="Price" />
                        <input className="input" type="number" value={editStock} onChange={e => setEditStock(e.target.value)} placeholder="Stock" />
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input className="input" value={editBarcode} onChange={e => setEditBarcode(e.target.value)} placeholder="🏷️ Barcode" style={{ flex: 1 }} />
                        <button onClick={() => startScan('edit')} className="small-btn" style={{ background: '#16a34a', color: '#fff', padding: '0 14px', whiteSpace: 'nowrap' }}>📷 Scan</button>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => saveEdit(p.id)} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 10 }}>✅ Save</button>
                        <button onClick={() => setEditingId(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 10 }}>❌ Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <div><b style={{ fontSize: 16 }}>📦 {p.name}</b><div style={{ fontSize: 13, color: '#dc2626', fontWeight: 'bold' }}>₹{p.price} • Value ₹{Number(p.price) * Number(p.stock)}</div><div style={{ fontSize: 11, color: p.barcode ? '#16a34a' : '#94a3b8', marginTop: 2 }}>{p.barcode ? `🏷️ Barcode: ${p.barcode}` : '🏷️ Barcode nahi hai'}</div></div>
                        <span style={{ fontSize: 11, background: s.bg, color: '#fff', padding: '4px 8px', borderRadius: 10, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{s.label}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, background: '#fff', padding: 8, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                        <button onClick={() => changeStock(p, -1)} className="small-btn qty-btn" style={{ background: '#fee2e2', color: '#dc2626' }}>−</button>
                        <button onClick={() => changeStock(p, -5)} className="small-btn" style={{ background: '#fff7ed', color: '#ea580c', padding: '8px 10px', fontSize: 12 }}>-5</button>
                        <div style={{ flex: 1, textAlign: 'center' }}>
                          <div style={{ fontSize: 10, color: '#64748b' }}>STOCK</div>
                          <input type="number" value={p.stock} onChange={e => setStockDirect(p, e.target.value)} style={{ width: 60, textAlign: 'center', fontSize: 20, fontWeight: 'bold', border: '1px solid #ddd', borderRadius: 8, padding: '2px 4px', color: s.text }} />
                        </div>
                        <button onClick={() => changeStock(p, 5)} className="small-btn" style={{ background: '#dcfce7', color: '#16a34a', padding: '8px 10px', fontSize: 12 }}>+5</button>
                        <button onClick={() => changeStock(p, 1)} className="small-btn qty-btn" style={{ background: '#dcfce7', color: '#16a34a' }}>+</button>
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <button onClick={() => startEdit(p)} className="small-btn" style={{ flex: 1, background: '#0f172a', color: '#fff', padding: '9px 6px', fontSize: 12 }}>✏️ Edit Name / Price / Stock / Barcode</button>
                        <button onClick={() => del(p.id, p.name)} className="small-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '9px 12px', fontSize: 12 }}>🗑️ Remove</button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
            {filtered.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>No item found.</p>}
          </div>
        </div>
      </div>

      <button onClick={() => setShowGuide(!showGuide)} className="btn-hover" style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15 }}>{showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Stock aur Barcode ka Poora Tareeka ▼'}</button>

      {showGuide && (
        <div className="anim" style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Stock Manager - Complete User Guide</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Ye page dukaan ka godam hai. Yaha jo bharoge, uska asar Billing, Stock Report aur Dashboard par padega. Har step me likha hai asar kaha padega.</p>

          <div className="guide-head">➕ Naya Saaman Jodna</div>
          <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>New Item</b> me saaman ka naam likho, jaise <b>Aata 5kg</b>. Naam saaf likho, kyunki yahi naam <b>Billing</b> me search hoga, bill par chhapega aur <b>WhatsApp bill</b> me jayega.</div></div>
          <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Price ₹</b> me bechne wala daam likho. Yahi daam <b>Billing</b> me cart me apne aap aayega. Daam badalna hai toh yahi se badlo, Billing me har baar haath se nahi likhna padega.</div></div>
          <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Stock Qty</b> me abhi dukaan me kitna hai wo likho. Bill kat-te hi <b>Billing</b> page is stock ko apne aap ghatayega. Stock 0 ho gaya toh saaman <b>🔴 OUT</b> me chala jayega.</div></div>
          <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>+ Add to Stock</b> dabao. Saaman neeche list me aa jayega aur upar <b>Total Items</b> aur <b>Stock Value</b> badh jayegi.</div></div>

          <div className="guide-head">🏷️ Barcode Bharna (Naya)</div>
          <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Packet wale saaman par peeche kaalee dhariyon wala <b>barcode</b> chhapa hota hai. New Item me <b>📷 Scan</b> dabao, camera khulega, barcode ko hari line ke saamne rakho. Number apne aap bhar jayega aur phone halka sa kaanpega.</div></div>
          <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Pehli baar camera ki <b>permission</b> maangega, <b>Allow</b> karna. Camera nahi khula toh barcode ke neeche likha number <b>haath se</b> bhi likh sakte ho, kaam wahi hoga.</div></div>
          <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Purane saaman me barcode jodna hai toh uske card par <b>✏️ Edit</b> dabao, waha bhi barcode ka khana aur <b>📷 Scan</b> button hai. Scan karke <b>✅ Save</b> dabao.</div></div>
          <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Ek barcode sirf ek saaman ka hoga.</b> Wahi barcode dusre saaman me bharoge toh app rok dega aur batayega ki ye kis saaman me pehle se laga hai. Ye isliye hai taaki Billing me scan karne par galat saaman cart me na aaye.</div></div>
          <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Khule saaman jaise aata, daal, cheeni par barcode hota hi nahi. Unka barcode <b>khaali chhod do</b>, koi dikkat nahi. Wo Billing me naam likh ke hi judenge, pehle ki tarah.</div></div>
          <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>List me har card par dikhega <b>🏷️ Barcode: number</b> ya <b>🏷️ Barcode nahi hai</b>. Upar <b>✅ OK Stock</b> wale dabbe me ginti bhi dikhti hai ki kitne saaman ke barcode bhar gaye. <b>Search</b> me barcode number likhne se bhi saaman mil jayega.</div></div>
          <div className="guide-step"><div className="guide-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Iska asar Billing page par padega:</b> waha scan karne se yahi saaman cart me aayega, yahi wala daam lagega aur bill katne par yahi wala stock ghat-ega. Matlab barcode yaha bharna ek baar ka kaam hai, fayda har bill par milega.</div></div>

          <div className="guide-head">🔢 Stock Badhana / Ghatana</div>
          <div className="guide-step"><div className="guide-num">12</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Card par <b>+</b> dabane se stock 1 badhega, <b>+5</b> se 5 badhega. Naya maal aaye toh yahi se badhao. <b>−</b> aur <b>-5</b> se ghat-ega, jaise saaman kharab ho gaya ho.</div></div>
          <div className="guide-step"><div className="guide-num">13</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Beech wale dabbe me seedha number bhi likh sakte ho. Jaise gin ke pata chala 37 packet hai, toh 37 likh do. Stock 0 se neeche nahi jayega.</div></div>
          <div className="guide-step"><div className="guide-num">14</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Rang se haal samjho: <b>🟢 Green</b> matlab stock theek hai, <b>🟡 Yellow</b> matlab 6 se 10 bacha hai, <b>🟠 Orange</b> matlab 1 se 5 bacha hai, <b>🔴 Red</b> matlab khatam. List me sabse kam stock wala saaman sabse upar dikhta hai.</div></div>

          <div className="guide-head">🔴 Low Stock Alert</div>
          <div className="guide-step"><div className="guide-num">15</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Koi saaman 5 ya usse kam bacha toh upar <b>laal patti</b> aa jayegi, saaman ke naam ke saath. <b>💬 Share Low List on WhatsApp</b> dabane se poori list WhatsApp par bhej sakte ho, jaise supplier ko bhejni ho.</div></div>
          <div className="guide-step"><div className="guide-num">16</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar <b>All / Low / Out / OK</b> wale button se list chhant sakte ho. <b>Out</b> dabao toh sirf khatam wala saaman dikhega.</div></div>

          <div className="guide-head">✏️ Edit aur 🗑️ Remove</div>
          <div className="guide-step"><div className="guide-num">17</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>✏️ Edit</b> se naam, daam, stock aur barcode badal sakte ho. Daam badla toh <b>aage ke bill</b> naye daam se katega, purane bill nahi badlenge.</div></div>
          <div className="guide-step"><div className="guide-num">18</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Naam badalne me dhyaan rakho: <b>Stock Report</b> purane bill ke naam se saaman pehchanta hai. Naam bilkul badal diya toh purani bikri alag naam se dikhegi. Chhoti galti theek karna theek hai, poora naam badalna nahi.</div></div>
          <div className="guide-step"><div className="guide-num">19</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🗑️ Remove</b> dabane se saaman hamesha ke liye hat jayega aur <b>Billing</b> me bhi nahi milega. Purane bill aur hisaab par koi asar nahi padega. Jo saaman ab bechna band kar diya, sirf usi ko hatao.</div></div>

          <div className="guide-head">🔗 Is Page ka Asar Kaha Kaha Padta Hai</div>
          <div className="guide-step"><div className="guide-num">20</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Billing page:</b> yaha ka naam, daam, stock aur barcode waha kaam aata hai. Bill kat-te hi yaha ka stock ghat-ta hai.</div></div>
          <div className="guide-step"><div className="guide-num">21</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Stock Report page:</b> waha dikhta hai kaunsa saaman kitna bika aur kitna bacha. Bacha hua stock yahi se aata hai.</div></div>
          <div className="guide-step"><div className="guide-num">22</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Dashboard:</b> low aur out of stock ki ginti waha bhi dikhti hai, taaki page khole bina pata chal jaye maal mangana hai.</div></div>
          <div className="guide-step"><div className="guide-num">23</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Graahak ke hisaab par koi asar nahi.</b> Stock badalna ya saaman hatana kisi ke udhaar ko nahi chhoota.</div></div>
        </div>
      )}

      {scanning && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 420, background: '#fff', borderRadius: 16, padding: 16, animation: 'popIn 0.25s ease' }}>
            <h3 style={{ margin: '0 0 10px', textAlign: 'center' }}>📷 Barcode Scan Karo</h3>
            <div className="scan-frame">
              <video ref={videoRef} playsInline muted style={{ width: '100%', display: 'block', minHeight: 240, objectFit: 'cover' }} />
              <div className="scan-line" />
            </div>
            <p style={{ textAlign: 'center', fontSize: 13, color: '#64748b', margin: '12px 0' }}>{scanMsg}</p>
            <button onClick={stopScan} className="btn-hover" style={{ width: '100%', background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>❌ Band Karo</button>
          </div>
        </div>
      )}
    </div>
  )
}
