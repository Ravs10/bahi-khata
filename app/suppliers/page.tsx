'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature, getEffectiveOwnerId } from '../../lib/shop'
import { logActivity } from '../../lib/activity'

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [purchases, setPurchases] = useState<any[]>([])
  const [payments, setPayments] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [shopName, setShopName] = useState('My Shop')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [showGuide, setShowGuide] = useState(false)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [search, setSearch] = useState('')

  const [openId, setOpenId] = useState<string | null>(null)
  const [billNo, setBillNo] = useState('')
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  const [paidNow, setPaidNow] = useState('')
  const [payAmount, setPayAmount] = useState('')
  // ⭐ NAYA - Kaunsa saaman aaya aur kitna, stock badhane ke liye
  const [purProduct, setPurProduct] = useState('')
  const [purQty, setPurQty] = useState('')
  const [purSearch, setPurSearch] = useState('')

  async function load() {
    const chk: any = await checkFeature('profit')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Ye Feature Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    if (!shopId) return
    const { data: s } = await supabase.from('suppliers').select('*').eq('shop_id', shopId).order('name')
    const { data: p } = await supabase.from('purchases').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: pay } = await supabase.from('supplier_payments').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: pro } = await supabase.from('products').select('*').eq('shop_id', shopId).order('name')
    setSuppliers(s || []); setPurchases(p || []); setPayments(pay || []); setProducts(pro || [])
  }
  useEffect(() => { load() }, [])

  // ⭐ Supplier ko kitna dena bacha hai
  function balanceOf(supplierId: string) {
    const totalPurchase = purchases.filter((x: any) => x.supplier_id === supplierId).reduce((a: number, b: any) => a + Number(b.amount), 0)
    const paidInPurchase = purchases.filter((x: any) => x.supplier_id === supplierId).reduce((a: number, b: any) => a + Number(b.paid || 0), 0)
    const paidLater = payments.filter((x: any) => x.supplier_id === supplierId).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return { totalPurchase, totalPaid: paidInPurchase + paidLater, due: totalPurchase - paidInPurchase - paidLater }
  }

  const totalDue = suppliers.reduce((a: number, s: any) => a + Math.max(balanceOf(s.id).due, 0), 0)
  const monthPurchase = purchases
    .filter((x: any) => (x.created_at || '').slice(0, 7) === new Date().toISOString().slice(0, 7))
    .reduce((a: number, b: any) => a + Number(b.amount), 0)

  // ⭐ Note ke peeche chhupa nishan, taaki delete karte time stock wapas ghat sake
  // Dikhne me ye hissa hata diya jata hai
  function saafNote(n: string) {
    return (n || '').replace(/\s*\[Stock:[^\]]*\]\s*$/, '').trim()
  }
  function stockNishan(n: string) {
    const m = (n || '').match(/\[Stock:([^:]+):([\d.]+)\]/)
    return m ? { productId: m[1], qty: Number(m[2]) } : null
  }

  async function addSupplier() {
    if (!name.trim()) return alert('Supplier ka Naam daalo')
    const ownerId = await getEffectiveOwnerId()
    const { error } = await supabase.from('suppliers').insert([{ shop_id: getCurrentShopId(), owner_id: ownerId, name: name.trim(), phone, address }])
    if (error) return alert(error.message)
    setName(''); setPhone(''); setAddress(''); setShowAdd(false)
    alert('✅ Supplier ban gaya')
    load()
  }

  async function delSupplier(s: any) {
    if (!confirm(`${s.name} ko delete kar de? Uska saara Purchase hisaab bhi chala jayega!`)) return
    await supabase.from('suppliers').delete().eq('id', s.id).eq('shop_id', getCurrentShopId())
    load()
  }

  // ⭐ Purchase dalo - Profit me jayega aur stock bhi badhega
  async function addPurchase(s: any) {
    if (!amount) return alert('Maal ki keemat daalo')
    const prod = products.find((p: any) => p.id === purProduct)
    const qty = Number(purQty) || 0
    if (purProduct && qty <= 0) return alert('Saaman chuna hai toh kitna aaya wo bhi likho, ya saaman hata do')
    if (!purProduct && purQty) return alert('Ginti likhi hai lekin saaman nahi chuna. Pehle saaman chuno.')
    const shopId = getCurrentShopId()
    const ownerId = await getEffectiveOwnerId()
    const noteText = note.trim() || (prod ? `${prod.name} x${qty}` : '')
    const noteSave = prod ? `${noteText} [Stock:${prod.id}:${qty}]` : noteText

    const { data: pur, error } = await supabase.from('purchases').insert([{
      shop_id: shopId, owner_id: ownerId, supplier_id: s.id,
      bill_no: billNo, note: noteSave, amount: Number(amount), paid: Number(paidNow) || 0,
    }]).select().single()
    if (error) return alert(error.message)

    // ⭐ Yahi line Profit ko sach banati hai
    // Peeche Purchase ki pehchan chhupa di hai, taaki delete karte time ye line bhi hat jaye
    const title = `${s.name}${billNo ? ` - Bill ${billNo}` : ''}${noteText ? ` - ${noteText}` : ''} [P:${pur.id}]`
    const { error: e2 } = await supabase.from('expenses').insert([{
      title, category: 'Purchase - Stock (Maal Kharida)',
      amount: Number(amount), shop_id: shopId, owner_id: ownerId,
    }])
    if (e2) alert('Purchase save ho gaya, lekin Profit me nahi gaya: ' + e2.message)

    // ⭐ Stock badhao
    let stockMsg = ''
    if (prod && qty > 0) {
      const { error: e3 } = await supabase.from('products')
        .update({ stock: Number(prod.stock) + qty })
        .eq('id', prod.id).eq('shop_id', shopId)
      stockMsg = e3
        ? `\n⚠️ Stock nahi badha: ${e3.message}`
        : `\n📦 ${prod.name} stock ${prod.stock} → ${Number(prod.stock) + qty}`
    }

    await logActivity('Maal Kharida', `${s.name} - ₹${amount}${noteText ? ` - ${noteText}` : ''}`)
    setBillNo(''); setNote(''); setAmount(''); setPaidNow('')
    setPurProduct(''); setPurQty(''); setPurSearch('')
    alert(`✅ Purchase save ho gaya - Profit me bhi chala gaya${stockMsg}`)
    load()
  }

  async function addPayment(s: any) {
    if (!payAmount) return alert('Kitna paisa diya, wo daalo')
    const ownerId = await getEffectiveOwnerId()
    const { error } = await supabase.from('supplier_payments').insert([{
      shop_id: getCurrentShopId(), owner_id: ownerId, supplier_id: s.id, amount: Number(payAmount), note: 'Payment diya',
    }])
    if (error) return alert(error.message)
    await logActivity('Supplier Ko Paisa Diya', `${s.name} - ₹${payAmount}`)
    setPayAmount('')
    alert('✅ Payment save ho gaya')
    load()
  }

  // ⭐ THEEK KIYA - Purchase delete ho toh Profit wali line aur stock bhi wapas
  async function delPurchase(p: any) {
    const nishan = stockNishan(p.note)
    const prod = nishan ? products.find((x: any) => x.id === nishan.productId) : null
    if (!confirm(`Ye Purchase delete kar de?\n\n• Profit se ₹${Number(p.amount).toLocaleString('en-IN')} hat jayega${prod ? `\n• ${prod.name} ka stock ${nishan!.qty} ghat jayega (${prod.stock} → ${Math.max(0, Number(prod.stock) - nishan!.qty)})` : ''}`)) return
    const shopId = getCurrentShopId()

    // 1. Profit wali line hatao
    // Naye Purchase me pehchan chhupi hai, usi se pakdo
    const { data: mili } = await supabase.from('expenses')
      .select('*').eq('shop_id', shopId)
      .ilike('title', `%[P:${p.id}]%`)
    let hatayi = 0
    if (mili && mili.length > 0) {
      for (const e of mili) {
        await supabase.from('expenses').delete().eq('id', e.id).eq('shop_id', shopId)
        hatayi++
      }
    } else {
      // Purana Purchase hai, pehchan nahi hai. Naam aur rakam mila ke dhoondho.
      const s = suppliers.find((x: any) => x.id === p.supplier_id)
      const puranaTitle = `${s?.name || ''}${p.bill_no ? ` - Bill ${p.bill_no}` : ''}${saafNote(p.note) ? ` - ${saafNote(p.note)}` : ''}`
      const { data: purani } = await supabase.from('expenses')
        .select('*').eq('shop_id', shopId)
        .eq('title', puranaTitle)
        .eq('amount', Number(p.amount))
        .order('created_at', { ascending: false })
      if (purani && purani.length > 0) {
        // Sirf ek hatani hai, do Purchase ek jaise ho sakte hai
        await supabase.from('expenses').delete().eq('id', purani[0].id).eq('shop_id', shopId)
        hatayi = 1
      }
    }

    // 2. Stock wapas ghatao
    if (prod && nishan) {
      await supabase.from('products')
        .update({ stock: Math.max(0, Number(prod.stock) - nishan.qty) })
        .eq('id', prod.id).eq('shop_id', shopId)
    }

    // 3. Purchase hatao
    const { error } = await supabase.from('purchases').delete().eq('id', p.id).eq('shop_id', shopId)
    if (error) return alert(error.message)

    alert(`✅ Purchase delete ho gaya${hatayi > 0 ? '\n🧾 Profit se bhi hat gaya' : '\n⚠️ Profit wali line nahi mili, Kharcha page par dekh lena'}${prod ? `\n📦 ${prod.name} ka stock ghat gaya` : ''}`)
    load()
  }

  const filtered = suppliers.filter((s: any) =>
    (s.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.phone || '').includes(search)
  )

  if (checking) return <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}><div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div></div>

  if (blocked) return (
    <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'system-ui', boxSizing: 'border-box' }}>
      <div style={{ textAlign: 'center', maxWidth: 420, width: '100%', background: 'rgba(255,255,255,0.08)', padding: 28, borderRadius: 16 }}>
        <div style={{ fontSize: 56 }}>🔒</div>
        <h1 style={{ margin: '10px 0 8px', fontSize: 24 }}>{blocked.title}</h1>
        <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 18px', opacity: 0.9 }}>{blocked.msg}</p>
        <a href="/pay" style={{ display: 'block', background: '#16a34a', color: '#fff', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none', marginBottom: 8 }}>💰 Paid Plan Lo - Feature Khol →</a>
        <a href="/" style={{ display: 'block', background: '#fff', color: '#0f172a', padding: '12px 20px', borderRadius: 10, fontWeight: 'bold', textDecoration: 'none' }}>← Dashboard pe Wapas Jao</a>
      </div>
    </div>
  )

  return (
    <div className="sup-page">
      <style>{`
        * { box-sizing: border-box; } body { margin: 0; background: #eef2f7; }
        .sup-page { width: 100%; max-width: 1280px; margin: 0 auto; padding: 16px; padding-bottom: 90px; font-family: system-ui; }
        .sup-input { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #ddd; background: #fff; transition: all 0.2s ease; }
        .sup-input:hover { border-color: #94a3b8; }
        .sup-input:focus { outline: none; border-color: #7c3aed; box-shadow: 0 0 0 3px rgba(124,58,237,0.18); transform: translateY(-1px); }
        .sup-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
        .sup-grid { display: grid; grid-template-columns: 1fr; gap: 12px; margin-top: 14px; align-items: start; }
        .form-2 { display: grid; grid-template-columns: 1fr; gap: 8px; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes floaty { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes stockGlow { 0%,100% { box-shadow: 0 0 0 0 rgba(22,163,74,0.35); } 50% { box-shadow: 0 0 0 8px rgba(22,163,74,0); } }
        .anim { animation: fadeUp 0.35s ease both; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .floaty { display: inline-block; animation: floaty 3s ease-in-out infinite; }
        .btn-hover { transition: all 0.2s ease; cursor: pointer; }
        .btn-hover:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(0,0,0,0.22); }
        .btn-hover:active { transform: scale(0.96); }
        .card-hover { transition: all 0.25s ease; }
        .card-hover:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.13); }
        .row-hover { transition: all 0.2s ease; }
        .row-hover:hover { transform: translateX(3px); filter: brightness(0.97); }
        .back-link { transition: all 0.2s ease; display: inline-block; }
        .back-link:hover { transform: translateX(-3px); color: #16a34a !important; }
        .stock-box { animation: slideUp 0.35s ease both, stockGlow 2.4s ease-in-out infinite; }
        .pur-item { transition: all 0.2s ease; cursor: pointer; }
        .pur-item:hover { background: #f0fdf4 !important; transform: translateX(4px); border-color: #86efac !important; }
        .pur-item:active { transform: scale(0.98); }
        .guide-step { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px dashed #e2e8f0; transition: all 0.2s ease; border-radius: 8px; }
        .guide-step:hover { background: #f8fafc; padding-left: 8px; }
        .guide-num { flex-shrink: 0; width: 30px; height: 30px; border-radius: 50%; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 14px; transition: all 0.2s ease; }
        .guide-step:hover .guide-num { transform: scale(1.15) rotate(-6deg); background: #7c3aed; }
        .guide-num.green-num { background: #16a34a; }
        .guide-step:hover .guide-num.green-num { background: #15803d; }
        .guide-head { font-size: 15px; font-weight: bold; margin: 18px 0 2px; color: #0f172a; }
        @media (min-width: 600px) { .form-2 { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 768px) { .sup-page { padding: 24px; padding-bottom: 90px; } .sup-stats { grid-template-columns: repeat(3, 1fr); } .sup-grid { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 1200px) { .sup-page { padding: 28px 32px; } .sup-grid { grid-template-columns: 1fr 1fr 1fr; } }
      `}</style>

      <a href="/" className="back-link" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}><span className="floaty">🚚</span> Supplier / Purchase - {shopName}</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kis se kitna maal liya, kitna paisa dena bacha hai</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} className="btn-hover" style={{ background: showAdd ? '#64748b' : '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 12, border: 'none', fontWeight: 'bold' }}>
          {showAdd ? '❌ Band Karo' : '➕ Naya Supplier'}
        </button>
      </div>

      <div className="sup-stats">
        <div className="anim card-hover" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>🔴 Supplier ko Dena Hai</small>
          <h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{totalDue.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Sab Supplier mila ke</small>
        </div>
        <div className="anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>📦 Is Mahine Maal Liya</small>
          <h2 style={{ margin: '4px 0 0', color: '#7c3aed' }}>₹{monthPurchase.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Profit me apne aap gaya</small>
        </div>
        <div className="anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>🚚 Kul Supplier</small>
          <h2 style={{ margin: '4px 0 0' }}>{suppliers.length}</h2>
          <small style={{ color: '#64748b' }}>Jin se maal aata hai</small>
        </div>
      </div>

      {showAdd && (
        <div className="slide-up" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ margin: 0 }}>➕ Naya Supplier</h3>
          <div className="form-2">
            <input className="sup-input" placeholder="Supplier ka Naam - Ex: Sharma Traders" value={name} onChange={e => setName(e.target.value)} />
            <input className="sup-input" placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>
          <input className="sup-input" placeholder="Address / Shahar" value={address} onChange={e => setAddress(e.target.value)} />
          <button onClick={addSupplier} className="btn-hover" style={{ background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>✅ Supplier Banao</button>
        </div>
      )}

      <input className="sup-input" style={{ marginTop: 12 }} placeholder="🔍 Supplier dhoondho - Naam ya Phone" value={search} onChange={e => setSearch(e.target.value)} />

      {filtered.length === 0 && (
        <div className="anim" style={{ background: '#fff', padding: 26, borderRadius: 14, marginTop: 12, textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>🚚</div>
          <h3 style={{ margin: '10px 0 6px' }}>Abhi koi Supplier nahi hai</h3>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Upar se pehla Supplier banao, phir us se liya maal yaha dalo. Profit apne aap sahi ho jayega.</p>
        </div>
      )}

      <div className="sup-grid">
        {filtered.map((s: any) => {
          const b = balanceOf(s.id)
          const open = openId === s.id
          const myPurchases = purchases.filter((x: any) => x.supplier_id === s.id)
          const myPayments = payments.filter((x: any) => x.supplier_id === s.id)
          const chunaSaaman = products.find((p: any) => p.id === purProduct)
          return (
            <div key={s.id} className="anim card-hover" style={{ background: '#fff', border: b.due > 0 ? '1px solid #fecaca' : '1px solid #e2e8f0', padding: 16, borderRadius: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <b style={{ fontSize: 16 }}>🚚 {s.name}</b>
                  <br /><small style={{ color: '#64748b' }}>{s.phone || 'No Phone'}{s.address ? ` • ${s.address}` : ''}</small>
                </div>
                <button onClick={() => delSupplier(s)} className="btn-hover" style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 9px', borderRadius: 8, border: 'none', flexShrink: 0 }}>🗑️</button>
              </div>

              <div style={{ background: b.due > 0 ? '#fef2f2' : '#f0fdf4', borderRadius: 10, padding: '10px 12px', marginTop: 10 }}>
                <small style={{ color: '#64748b' }}>{b.due > 0 ? '🔴 Dena Bacha Hai' : '✅ Hisaab Saaf Hai'}</small>
                <div style={{ fontSize: 24, fontWeight: 'bold', color: b.due > 0 ? '#dc2626' : '#16a34a' }}>₹{b.due.toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>Maal liya ₹{b.totalPurchase.toLocaleString('en-IN')} • Diya ₹{b.totalPaid.toLocaleString('en-IN')}</small>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                {s.phone && <a href={`tel:${s.phone}`} className="btn-hover" style={{ flex: 1, minWidth: 90, textAlign: 'center', background: '#f1f5f9', color: '#0f172a', padding: 10, borderRadius: 10, textDecoration: 'none', fontWeight: 'bold', fontSize: 13 }}>📞 Call</a>}
                {s.phone && <a href={`https://wa.me/91${String(s.phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Namaste ${s.name}, ${shopName} se. Hamara hisaab: ₹${b.due} dena bacha hai.`)}`} target="_blank" rel="noreferrer" className="btn-hover" style={{ flex: 1, minWidth: 90, textAlign: 'center', background: '#25D366', color: '#fff', padding: 10, borderRadius: 10, textDecoration: 'none', fontWeight: 'bold', fontSize: 13 }}>💬 WhatsApp</a>}
                <button onClick={() => { setOpenId(open ? null : s.id); setPurProduct(''); setPurQty(''); setPurSearch('') }} className="btn-hover" style={{ flex: 1, minWidth: 110, background: '#0f172a', color: '#fff', padding: 10, borderRadius: 10, border: 'none', fontWeight: 'bold', fontSize: 13 }}>
                  {open ? '❌ Band Karo' : '📦 Maal / Payment'}
                </button>
              </div>

              {open && (
                <div className="slide-up" style={{ marginTop: 12, borderTop: '1px dashed #e2e8f0', paddingTop: 12, display: 'grid', gap: 8 }}>
                  <b style={{ fontSize: 14 }}>📦 Naya Maal Liya (Purchase)</b>
                  <div className="form-2">
                    <input className="sup-input" placeholder="Bill No (agar hai)" value={billNo} onChange={e => setBillNo(e.target.value)} />
                    <input className="sup-input" placeholder="Kya liya? Ex: Aata 50kg" value={note} onChange={e => setNote(e.target.value)} />
                  </div>
                  <div className="form-2">
                    <input className="sup-input" type="number" placeholder="Maal ki Keemat ₹" value={amount} onChange={e => setAmount(e.target.value)} />
                    <input className="sup-input" type="number" placeholder="Abhi kitna diya ₹ (0 bhi chalega)" value={paidNow} onChange={e => setPaidNow(e.target.value)} />
                  </div>

                  {/* ⭐ NAYA - Stock badhao */}
                  <div className="stock-box" style={{ background: 'linear-gradient(135deg,#f0fdf4,#dcfce7)', border: '1px solid #bbf7d0', borderRadius: 12, padding: 12 }}>
                    <b style={{ fontSize: 13.5 }}>📦 Stock bhi badhana hai? (Optional)</b>
                    <p style={{ margin: '4px 0 10px', fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
                      Ek saaman aaya hai toh chuno, stock apne aap badh jayega. Bahut saaman aaya hai toh khaali chhod do aur Stock page se badha lena.
                    </p>
                    <input className="sup-input" placeholder="🔍 Saaman dhoondho..." value={purSearch} onChange={e => setPurSearch(e.target.value)} />
                    <div style={{ display: 'grid', gap: 6, marginTop: 8, maxHeight: 190, overflowY: 'auto' }}>
                      {products
                        .filter((p: any) => p.name.toLowerCase().includes(purSearch.toLowerCase()))
                        .slice(0, 25)
                        .map((p: any) => (
                          <div
                            key={p.id}
                            onClick={() => setPurProduct(purProduct === p.id ? '' : p.id)}
                            className="pur-item"
                            style={{
                              display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center',
                              background: purProduct === p.id ? '#dcfce7' : '#fff',
                              border: `2px solid ${purProduct === p.id ? '#16a34a' : '#e2e8f0'}`,
                              padding: '9px 11px', borderRadius: 10, fontSize: 13
                            }}
                          >
                            <span><b>{purProduct === p.id ? '✅ ' : ''}{p.name}</b></span>
                            <small style={{ color: Number(p.stock) <= 5 ? '#dc2626' : '#64748b', fontWeight: 'bold', flexShrink: 0 }}>Stock {p.stock}</small>
                          </div>
                        ))}
                      {products.filter((p: any) => p.name.toLowerCase().includes(purSearch.toLowerCase())).length === 0 && (
                        <p style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', margin: '6px 0' }}>Aisa saaman nahi mila. Pehle Stock page par banao.</p>
                      )}
                    </div>
                    {chunaSaaman && (
                      <div className="slide-up" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, fontWeight: 'bold' }}>Kitna aaya?</span>
                        <input type="number" placeholder="Ex: 50" value={purQty} onChange={e => setPurQty(e.target.value)} className="sup-input" style={{ width: 110, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }} />
                        {Number(purQty) > 0 && (
                          <b style={{ color: '#16a34a', fontSize: 13.5 }}>
                            Stock {chunaSaaman.stock} → {Number(chunaSaaman.stock) + Number(purQty)}
                          </b>
                        )}
                      </div>
                    )}
                  </div>

                  <button onClick={() => addPurchase(s)} className="btn-hover" style={{ background: '#7c3aed', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>✅ Purchase Save Karo</button>

                  <b style={{ fontSize: 14, marginTop: 6 }}>💵 Paisa Diya (Payment)</b>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input className="sup-input" type="number" placeholder="Kitna diya ₹" value={payAmount} onChange={e => setPayAmount(e.target.value)} />
                    <button onClick={() => addPayment(s)} className="btn-hover" style={{ background: '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', flexShrink: 0 }}>✅ Diya</button>
                  </div>

                  <b style={{ fontSize: 14, marginTop: 6 }}>🧾 Hisaab</b>
                  {myPurchases.length === 0 && myPayments.length === 0 && <small style={{ color: '#94a3b8' }}>Abhi kuch nahi dala</small>}
                  {myPurchases.map((p: any) => {
                    const nishan = stockNishan(p.note)
                    const prod = nishan ? products.find((x: any) => x.id === nishan.productId) : null
                    return (
                      <div key={p.id} className="row-hover" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#f5f3ff', padding: '8px 10px', borderRadius: 8 }}>
                        <span style={{ fontSize: 13 }}>📦 {saafNote(p.note) || 'Maal'}{p.bill_no ? ` • Bill ${p.bill_no}` : ''}<br /><small style={{ color: '#64748b' }}>{new Date(p.created_at).toLocaleDateString('en-IN')} • Diya ₹{Number(p.paid || 0).toLocaleString('en-IN')}{prod ? ` • 📦 Stock +${nishan!.qty}` : ''}</small></span>
                        <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                          <b style={{ color: '#7c3aed' }}>₹{Number(p.amount).toLocaleString('en-IN')}</b>
                          <button onClick={() => delPurchase(p)} className="btn-hover" style={{ background: 'none', border: 'none' }}>🗑️</button>
                        </span>
                      </div>
                    )
                  })}
                  {myPayments.map((p: any) => (
                    <div key={p.id} className="row-hover" style={{ display: 'flex', justifyContent: 'space-between', background: '#f0fdf4', padding: '8px 10px', borderRadius: 8 }}>
                      <span style={{ fontSize: 13 }}>💵 Payment diya<br /><small style={{ color: '#64748b' }}>{new Date(p.created_at).toLocaleDateString('en-IN')}</small></span>
                      <b style={{ color: '#16a34a' }}>-₹{Number(p.amount).toLocaleString('en-IN')}</b>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* ⭐ NAYA - User Guide */}
      <div className="anim card-hover" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Supplier Page Ka User Guide - Sab Option Samjho</b>
          <button onClick={() => setShowGuide(!showGuide)} className="btn-hover" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12 }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>

            <div className="guide-head">📊 Upar Wale Teen Dabbe</div>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🔴 Supplier ko Dena Hai</b> matlab sab supplier ko milake kul kitna dena bacha hai. Ye wo paisa hai jo tum par udhaar hai.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📦 Is Mahine Maal Liya</b> matlab is mahine kul kitne ka maal kharida. Ye rakam Profit page me apne aap kat jati hai.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🚚 Kul Supplier</b> matlab kitne logo se maal aata hai.</div></div>

            <div className="guide-head">➕ Naya Supplier Banana</div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Upar <b>➕ Naya Supplier</b> dabao. Naam zaroor daalo, phone aur address daal do toh baad me kaam aayega. Phone daala hai toh <b>📞 Call</b> aur <b>💬 WhatsApp</b> ke button apne aap aa jayenge.</div></div>
            <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Supplier zyada hai toh upar <b>🔍</b> me naam ya phone likh ke dhoondho.</div></div>
            <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Har supplier ke dabbe me laal ya hara hisaab dikhega. <b>Laal</b> matlab dena bacha hai, <b>hara</b> matlab hisaab saaf hai. Neeche likha hoga kul maal kitna liya aur kul diya kitna.</div></div>
            <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💬 WhatsApp</b> dabane se supplier ko message taiyaar milega ki kitna dena bacha hai. Bhejna hai toh bhej do, nahi toh band kar do.</div></div>

            <div className="guide-head">📦 Maal Liya Toh (Purchase)</div>
            <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Supplier ke dabbe me <b>📦 Maal / Payment</b> dabao, neeche khul jayega.</div></div>
            <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Bill No</b> hai toh daal do, nahi hai toh khaali chhod do. <b>Kya liya</b> me likh do jaise "Aata 50kg". Baad me dekh ke yaad aayega kya aaya tha.</div></div>
            <div className="guide-step"><div className="guide-num">10</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Maal ki Keemat</b> poori likho, jitne ka bill hai. <b>Abhi kitna diya</b> me utna likho jitna usi time de diya. Kuch nahi diya toh khaali chhod do ya 0 likho, poora dena bacha dikhega.</div></div>
            <div className="guide-step"><div className="guide-num green-num">11</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>📦 Stock bhi badhana hai?</b> wala hara dabba naya hai. Ek saaman aaya hai toh use dhoondh ke <b>tap</b> karo, phir likho kitna aaya. Neeche dikh jayega stock kitne se kitna ho jayega. Save karte hi stock badh jayega, Stock page par jaane ki zaroorat nahi.</div></div>
            <div className="guide-step"><div className="guide-num green-num">12</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Bahut saaman ek saath aaya hai toh ye hara dabba <b>khaali chhod do</b>. Sirf keemat daal ke save kar do, aur stock Stock page se badha lena. Har saaman alag alag dalne ki zaroorat nahi hai.</div></div>
            <div className="guide-step"><div className="guide-num green-num">13</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Saaman list me nahi mil raha toh wo abhi Stock me bana hi nahi hai. Pehle <b>Stock page</b> par use banao, phir yaha aao.</div></div>
            <div className="guide-step"><div className="guide-num">14</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>✅ Purchase Save Karo</b> dabate hi teen kaam honge: supplier ka dena badh jayega, Profit me keemat kat jayegi, aur saaman chuna tha toh stock badh jayega.</div></div>

            <div className="guide-head">💵 Paisa Diya Toh (Payment)</div>
            <div className="guide-step"><div className="guide-num">15</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Baad me supplier ko paisa do toh <b>💵 Paisa Diya</b> wale khane me rakam likh ke <b>✅ Diya</b> dabao. Dena bacha ghat jayega.</div></div>
            <div className="guide-step"><div className="guide-num">16</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Ek baat samajh lo: <b>payment dene se Profit nahi badalta.</b> Maal ki keemat Purchase dalte hi kat gayi thi. Payment sirf dena ghatata hai. Dono jagah kata hota toh munafa do baar ghat jata.</div></div>
            <div className="guide-step"><div className="guide-num">17</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Supplier ko cash diya hai toh raat ko <b>💵 Cash Milan</b> me wo apne aap ghat jayega. UPI se diya hai toh Cash Milan me UPI wala khana bharna padega.</div></div>

            <div className="guide-head">🧾 Hisaab Aur Galti Sudharna</div>
            <div className="guide-step"><div className="guide-num">18</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Neeche <b>🧾 Hisaab</b> me saara liya diya dikhega. <b>Baingani</b> matlab maal liya, <b>hara</b> matlab paisa diya. Stock badhaya tha toh <b>📦 Stock +50</b> likha aayega.</div></div>
            <div className="guide-step"><div className="guide-num">19</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Galat Purchase dal gaya toh uske saamne <b>🗑️</b> dabao. App pehle bata dega ki Profit se kitna hatega aur stock kitna ghatega. Haan karte hi teeno jagah se hat jayega: Purchase, Profit aur stock.</div></div>
            <div className="guide-step"><div className="guide-num">20</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Supplier hi galat ban gaya toh upar <b>🗑️</b> se hata sakte ho, lekin uska saara hisaab chala jayega. Soch ke karna.</div></div>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Paanch baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Maal aate hi Purchase daal do, chahe paisa diya ho ya na diya ho. Nahi dala toh Profit zyada dikhega aur dena bhi nahi dikhega.<br />
                2. <b>Keemat poori</b> likho, diya hua alag khane me. Keemat me sirf diya hua likh diya toh hisaab bigad jayega.<br />
                3. Ek saaman aaya hai toh hara dabba bhar do, stock apne aap badh jayega. Bhool gaye toh bill kaatte time Out of Stock aayega.<br />
                4. Wahi maal <b>Kharcha page par dobara mat dalna</b>. Purchase se Profit me pehle hi chala gaya hai, dobara dala toh do baar katega.<br />
                5. Galti ho jaye toh Purchase delete kar do, Profit aur stock dono apne aap theek ho jayenge.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
