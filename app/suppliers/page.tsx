'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature, getEffectiveOwnerId } from '../../lib/shop'

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [purchases, setPurchases] = useState<any[]>([])
  const [payments, setPayments] = useState<any[]>([])
  const [shopName, setShopName] = useState('My Shop')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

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
    setSuppliers(s || []); setPurchases(p || []); setPayments(pay || [])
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

  // ⭐ Purchase dalo - Profit page me apne aap jayega
  async function addPurchase(s: any) {
    if (!amount) return alert('Maal ki keemat daalo')
    const shopId = getCurrentShopId()
    const ownerId = await getEffectiveOwnerId()
    const { error } = await supabase.from('purchases').insert([{
      shop_id: shopId, owner_id: ownerId, supplier_id: s.id,
      bill_no: billNo, note, amount: Number(amount), paid: Number(paidNow) || 0,
    }])
    if (error) return alert(error.message)

    // ⭐ Yahi line Profit ko sach banati hai
    const title = `${s.name}${billNo ? ` - Bill ${billNo}` : ''}${note ? ` - ${note}` : ''}`
    const { error: e2 } = await supabase.from('expenses').insert([{
      title, category: 'Purchase - Stock (Maal Kharida)',
      amount: Number(amount), shop_id: shopId, owner_id: ownerId,
    }])
    if (e2) alert('Purchase save ho gaya, lekin Profit me nahi gaya: ' + e2.message)

    setBillNo(''); setNote(''); setAmount(''); setPaidNow('')
    alert('✅ Purchase save ho gaya - Profit me bhi chala gaya')
    load()
  }

  async function addPayment(s: any) {
    if (!payAmount) return alert('Kitna paisa diya, wo daalo')
    const ownerId = await getEffectiveOwnerId()
    const { error } = await supabase.from('supplier_payments').insert([{
      shop_id: getCurrentShopId(), owner_id: ownerId, supplier_id: s.id, amount: Number(payAmount), note: 'Payment diya',
    }])
    if (error) return alert(error.message)
    setPayAmount('')
    alert('✅ Payment save ho gaya')
    load()
  }

  async function delPurchase(p: any) {
    if (!confirm('Ye Purchase delete kar de? Profit se bhi hat jayega.')) return
    await supabase.from('purchases').delete().eq('id', p.id).eq('shop_id', getCurrentShopId())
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
        .sup-page { width: 100%; max-width: 1280px; margin: 0 auto; padding: 16px; font-family: system-ui; }
        .sup-input { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #ddd; background: #fff; }
        .sup-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
        .sup-grid { display: grid; grid-template-columns: 1fr; gap: 12px; margin-top: 14px; align-items: start; }
        .form-2 { display: grid; grid-template-columns: 1fr; gap: 8px; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        .anim { animation: fadeUp 0.35s ease; }
        @media (min-width: 600px) { .form-2 { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 768px) { .sup-page { padding: 24px; } .sup-stats { grid-template-columns: repeat(3, 1fr); } .sup-grid { grid-template-columns: 1fr 1fr; } }
        @media (min-width: 1200px) { .sup-page { padding: 28px 32px; } .sup-grid { grid-template-columns: 1fr 1fr 1fr; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>🚚 Supplier / Purchase - {shopName}</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Kis se kitna maal liya, kitna paisa dena bacha hai</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} style={{ background: showAdd ? '#64748b' : '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>
          {showAdd ? '❌ Band Karo' : '➕ Naya Supplier'}
        </button>
      </div>

      <div className="sup-stats">
        <div className="anim" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>🔴 Supplier ko Dena Hai</small>
          <h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{totalDue.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Sab Supplier mila ke</small>
        </div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>📦 Is Mahine Maal Liya</small>
          <h2 style={{ margin: '4px 0 0', color: '#7c3aed' }}>₹{monthPurchase.toLocaleString('en-IN')}</h2>
          <small style={{ color: '#64748b' }}>Profit me apne aap gaya</small>
        </div>
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <small style={{ color: '#64748b' }}>🚚 Kul Supplier</small>
          <h2 style={{ margin: '4px 0 0' }}>{suppliers.length}</h2>
          <small style={{ color: '#64748b' }}>Jin se maal aata hai</small>
        </div>
      </div>

      {showAdd && (
        <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ margin: 0 }}>➕ Naya Supplier</h3>
          <div className="form-2">
            <input className="sup-input" placeholder="Supplier ka Naam - Ex: Sharma Traders" value={name} onChange={e => setName(e.target.value)} />
            <input className="sup-input" placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>
          <input className="sup-input" placeholder="Address / Shahar" value={address} onChange={e => setAddress(e.target.value)} />
          <button onClick={addSupplier} style={{ background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Supplier Banao</button>
        </div>
      )}

      <input className="sup-input" style={{ marginTop: 12 }} placeholder="🔍 Supplier dhoondho - Naam ya Phone" value={search} onChange={e => setSearch(e.target.value)} />

      {filtered.length === 0 && (
        <div style={{ background: '#fff', padding: 26, borderRadius: 14, marginTop: 12, textAlign: 'center' }}>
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
          return (
            <div key={s.id} className="anim" style={{ background: '#fff', border: b.due > 0 ? '1px solid #fecaca' : '1px solid #e2e8f0', padding: 16, borderRadius: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <b style={{ fontSize: 16 }}>🚚 {s.name}</b>
                  <br /><small style={{ color: '#64748b' }}>{s.phone || 'No Phone'}{s.address ? ` • ${s.address}` : ''}</small>
                </div>
                <button onClick={() => delSupplier(s)} style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 9px', borderRadius: 8, border: 'none', cursor: 'pointer', flexShrink: 0 }}>🗑️</button>
              </div>

              <div style={{ background: b.due > 0 ? '#fef2f2' : '#f0fdf4', borderRadius: 10, padding: '10px 12px', marginTop: 10 }}>
                <small style={{ color: '#64748b' }}>{b.due > 0 ? '🔴 Dena Bacha Hai' : '✅ Hisaab Saaf Hai'}</small>
                <div style={{ fontSize: 24, fontWeight: 'bold', color: b.due > 0 ? '#dc2626' : '#16a34a' }}>₹{b.due.toLocaleString('en-IN')}</div>
                <small style={{ color: '#64748b' }}>Maal liya ₹{b.totalPurchase.toLocaleString('en-IN')} • Diya ₹{b.totalPaid.toLocaleString('en-IN')}</small>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                {s.phone && <a href={`tel:${s.phone}`} style={{ flex: 1, minWidth: 90, textAlign: 'center', background: '#f1f5f9', color: '#0f172a', padding: 10, borderRadius: 10, textDecoration: 'none', fontWeight: 'bold', fontSize: 13 }}>📞 Call</a>}
                {s.phone && <a href={`https://wa.me/91${String(s.phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Namaste ${s.name}, ${shopName} se. Hamara hisaab: ₹${b.due} dena bacha hai.`)}`} target="_blank" rel="noreferrer" style={{ flex: 1, minWidth: 90, textAlign: 'center', background: '#25D366', color: '#fff', padding: 10, borderRadius: 10, textDecoration: 'none', fontWeight: 'bold', fontSize: 13 }}>💬 WhatsApp</a>}
                <button onClick={() => setOpenId(open ? null : s.id)} style={{ flex: 1, minWidth: 110, background: '#0f172a', color: '#fff', padding: 10, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: 13 }}>
                  {open ? '❌ Band Karo' : '📦 Maal / Payment'}
                </button>
              </div>

              {open && (
                <div style={{ marginTop: 12, borderTop: '1px dashed #e2e8f0', paddingTop: 12, display: 'grid', gap: 8 }}>
                  <b style={{ fontSize: 14 }}>📦 Naya Maal Liya (Purchase)</b>
                  <div className="form-2">
                    <input className="sup-input" placeholder="Bill No (agar hai)" value={billNo} onChange={e => setBillNo(e.target.value)} />
                    <input className="sup-input" placeholder="Kya liya? Ex: Aata 50kg" value={note} onChange={e => setNote(e.target.value)} />
                  </div>
                  <div className="form-2">
                    <input className="sup-input" type="number" placeholder="Maal ki Keemat ₹" value={amount} onChange={e => setAmount(e.target.value)} />
                    <input className="sup-input" type="number" placeholder="Abhi kitna diya ₹ (0 bhi chalega)" value={paidNow} onChange={e => setPaidNow(e.target.value)} />
                  </div>
                  <button onClick={() => addPurchase(s)} style={{ background: '#7c3aed', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Purchase Save Karo</button>

                  <b style={{ fontSize: 14, marginTop: 6 }}>💵 Paisa Diya (Payment)</b>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input className="sup-input" type="number" placeholder="Kitna diya ₹" value={payAmount} onChange={e => setPayAmount(e.target.value)} />
                    <button onClick={() => addPayment(s)} style={{ background: '#16a34a', color: '#fff', padding: '12px 18px', borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer', flexShrink: 0 }}>✅ Diya</button>
                  </div>

                  <b style={{ fontSize: 14, marginTop: 6 }}>🧾 Hisaab</b>
                  {myPurchases.length === 0 && myPayments.length === 0 && <small style={{ color: '#94a3b8' }}>Abhi kuch nahi dala</small>}
                  {myPurchases.map((p: any) => (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#f5f3ff', padding: '8px 10px', borderRadius: 8 }}>
                      <span style={{ fontSize: 13 }}>📦 {p.note || 'Maal'}{p.bill_no ? ` • Bill ${p.bill_no}` : ''}<br /><small style={{ color: '#64748b' }}>{new Date(p.created_at).toLocaleDateString('en-IN')} • Diya ₹{Number(p.paid || 0).toLocaleString('en-IN')}</small></span>
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                        <b style={{ color: '#7c3aed' }}>₹{Number(p.amount).toLocaleString('en-IN')}</b>
                        <button onClick={() => delPurchase(p)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🗑️</button>
                      </span>
                    </div>
                  ))}
                  {myPayments.map((p: any) => (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', background: '#f0fdf4', padding: '8px 10px', borderRadius: 8 }}>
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
    </div>
  )
}
