'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName } from '../../lib/shop'

export default function Customers() {
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'pending' | 'clear' | 'nophone'>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [showPay, setShowPay] = useState<string | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payType, setPayType] = useState<'jama' | 'udhaar'>('jama')
  const [shopName, setShopName] = useState('Rav Kirana Store')

  async function load() {
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  // ✅ FIX - shop.ts / billing wala Rule - Cash Bill ko Jama me mat gino
  function isCashBill(r: any) {
    const n = (r.note || '').toLowerCase()
    return r.type === 'jama' && n.includes('bill')
  }

  function balance(cid: string) {
    const rows = ledger.filter((x: any) => x.customer_id === cid)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    // ✅ Sahi Jama = Sirf Purana Wasool - Cash Bill Hata diya
    const jama = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
    return { udhaar, jama, baki: udhaar - jama, total: rows.length, last: rows[0]?.created_at }
  }

  async function addCustomer() {
    if (!name.trim()) return alert('Enter Customer Name')
    const shopId = getCurrentShopId()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('customers').insert([{ name: name.trim(), phone: phone.trim(), shop_id: shopId, owner_id: user?.id }])
    if (error) return alert(error.message)
    setName(''); setPhone(''); load()
  }

  async function del(id: string, cname: string) {
    if (!confirm(`Delete ${cname}? His ledger will remain.`)) return
    await supabase.from('customers').delete().eq('id', id).eq('shop_id', getCurrentShopId())
    load()
  }

  function startEdit(c: any) {
    setEditingId(c.id); setEditName(c.name); setEditPhone(c.phone || '')
  }

  async function saveEdit(id: string) {
    if (!editName.trim()) return alert('Enter Name')
    const { error } = await supabase.from('customers').update({ name: editName.trim(), phone: editPhone.trim() }).eq('id', id).eq('shop_id', getCurrentShopId())
    if (error) return alert(error.message)
    setEditingId(null); load()
  }

  async function savePay(c: any) {
    if (!payAmount || Number(payAmount) <= 0) return alert('Enter Amount')
    const shopId = getCurrentShopId()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('ledger').insert([{
      customer_id: c.id,
      shop_id: shopId,
      owner_id: user?.id,
      type: payType,
      amount: Number(payAmount),
      note: payType === 'jama' ? `Payment Received - ${c.name}` : `Credit Given - ${c.name}`
    }])
    if (error) return alert(error.message)
    setShowPay(null); setPayAmount(''); load()
    alert(payType === 'jama' ? '✅ Payment Received!' : '🔴 Credit Added!')
  }

  function callCustomer(phone: string) {
    if (!phone) return alert('No phone number')
    window.open(`tel:${phone}`, '_self')
  }

  function whatsapp(c: any) {
    if (!c.phone) return alert('No phone number')
    const b = balance(c.id)
    const msg = b.baki > 0
      ? `🙏 *Namaste ${c.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nAapka *₹${b.baki}* ka hisab baki hai.\nUdhaar: ₹${b.udhaar} | Jama: ₹${b.jama}\n\nKripya jama kar dijiyega. 🙏`
      : `🙏 *Namaste ${c.name} Ji*\n\n*${shopName.toUpperCase()}* se bol raha hu.\n\nAapka hisab *Clear* hai. Dhanyavaad! 🙏\nVisit Again!`
    const ph = String(c.phone).replace(/\D/g, '')
    const final = ph.length === 10 ? '91' + ph : ph
    window.open(`https://wa.me/${final}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  const enriched = customers.map((c: any) => ({ ...c, ...balance(c.id) }))
  const totalPending = enriched.reduce((a: number, b: any) => a + Math.max(0, b.baki), 0)
  const pendingCount = enriched.filter((c: any) => c.baki > 0).length
  const clearCount = enriched.filter((c: any) => c.baki <= 0).length
  const noPhoneCount = enriched.filter((c: any) => !c.phone).length

  let filtered = enriched.filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()) || (c.phone || '').includes(search))
  if (filter === 'pending') filtered = filtered.filter((c: any) => c.baki > 0)
  if (filter === 'clear') filtered = filtered.filter((c: any) => c.baki <= 0)
  if (filter === 'nophone') filtered = filtered.filter((c: any) => !c.phone)
  filtered = [...filtered].sort((a: any, b: any) => b.baki - a.baki)

  function getStatus(c: any) {
    if (c.baki > 1000) return { label: `🔴 HIGH PENDING ₹${c.baki}`, bg: '#dc2626', cardBg: '#fef2f2', border: '#dc2626', text: '#dc2626' }
    if (c.baki > 0) return { label: `🟠 PENDING ₹${c.baki}`, bg: '#f59e0b', cardBg: '#fffbeb', border: '#f59e0b', text: '#d97706' }
    if (c.baki < 0) return { label: `🔵 ADVANCE ₹${Math.abs(c.baki)}`, bg: '#0284c7', cardBg: '#f0f9ff', border: '#0284c7', text: '#0284c7' }
    return { label: `✅ CLEAR - No Dues`, bg: '#16a34a', cardBg: '#ffffff', border: '#16a34a', text: '#16a34a' }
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
        .anim { animation: fadeUp 0.4s ease; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .card-high { animation: pulseRed 1.5s ease-out infinite; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition:all 0.15s; }
        .small-btn:active { transform: scale(0.92); }
        .filter-btn { cursor:pointer; }
        .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:10px; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .list-grid { grid-template-columns: repeat(2,1fr); } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1.8fr; align-items:start; } .form-box { position: sticky; top: 20px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>👥 Customer Manager - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Add Payment, Edit, Call, WhatsApp - All Direct From List</p>

      <div className="top-stats">
        <div className="anim" style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Customers</small><h2 style={{ margin: '4px 0 0' }}>{customers.length}</h2></div>
        <div className="anim" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 14, borderRadius: 12 }}><small style={{ color: '#dc2626' }}>🔴 Total Pending</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{totalPending}</h2></div>
        <div className="anim" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12 }}><small style={{ color: '#d97706' }}>🟠 Pending Customers</small><h2 style={{ margin: '4px 0 0', color: '#d97706' }}>{pendingCount}</h2></div>
        <div className="anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 14, borderRadius: 12 }}><small style={{ color: '#16a34a' }}>✅ Clear</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>{clearCount}</h2></div>
      </div>

      {pendingCount > 0 && (
        <div className="anim" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 14, borderRadius: 14, marginTop: 12 }}>
          <b className="blink" style={{ color: '#dc2626' }}>🔴 {pendingCount} Customers Have Pending - Total ₹{totalPending} To Collect!</b>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Sabse zyada baki wala sabse upar dikhega.</div>
        </div>
      )}

      <div className="layout">
        <div className="form-box anim" style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'grid', gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: 0 }}>➕ New Customer</h3>
          <input className="input" placeholder="Customer Name - Ex: Ramesh" value={name} onChange={e => setName(e.target.value)} />
          <input className="input" placeholder="Phone - Ex: 9876543210" type="tel" value={phone} onChange={e => setPhone(e.target.value)} />
          <button onClick={addCustomer} style={{ background: '#0f172a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>+ Add Customer</button>
          <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>🔴 Red = High Pending (1000+) • 🟠 Orange = Pending • ✅ Green/White = Clear • 🔵 Blue = Advance</p>
        </div>

        <div>
          <input className="input" placeholder="🔍 Search Name or Phone..." value={search} onChange={e => setSearch(e.target.value)} style={{ background: '#fff' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All ({customers.length})</button>
            <button onClick={() => setFilter('pending')} className={`filter-btn ${filter === 'pending' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🔴 Pending ({pendingCount})</button>
            <button onClick={() => setFilter('clear')} className={`filter-btn ${filter === 'clear' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #bbf7d0', background: '#f0fdf4', fontWeight: 'bold', color: '#16a34a' }}>✅ Clear ({clearCount})</button>
            <button onClick={() => setFilter('nophone')} className={`filter-btn ${filter === 'nophone' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📵 No Phone ({noPhoneCount})</button>
          </div>

          <h3 style={{ margin: '14px 0 10px' }}>Customer List ({filtered.length}) - Highest Pending on Top</h3>
          <div className="list-grid">
            {filtered.map((c: any) => {
              const s = getStatus(c)
              const isEditing = editingId === c.id
              const isPayOpen = showPay === c.id
              return (
                <div key={c.id} className={`anim ${c.baki > 1000 ? 'card-high' : ''}`} style={{ background: s.cardBg, padding: 14, borderRadius: 12, border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
                  {isEditing ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <input className="input" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Name" />
                      <input className="input" value={editPhone} onChange={e => setEditPhone(e.target.value)} placeholder="Phone" />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => saveEdit(c.id)} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 10 }}>✅ Save</button>
                        <button onClick={() => setEditingId(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 10 }}>❌ Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <div><b style={{ fontSize: 16 }}>👤 {c.name}</b><div style={{ fontSize: 12, color: '#64748b' }}>{c.phone ? `📞 ${c.phone}` : '📵 No Phone - Add to send WhatsApp'}<br />{c.total} entries • Last: {c.last ? new Date(c.last).toLocaleDateString('en-IN') : 'No Entry'}</div></div>
                        <span style={{ fontSize: 11, background: s.bg, color: '#fff', padding: '4px 8px', borderRadius: 10, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{s.label}</span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, fontSize: 12, color: '#64748b', marginTop: 8, background: '#fff', padding: '8px 10px', borderRadius: 8 }}>
                        <span>Credit <b style={{ color: '#dc2626' }}>₹{c.udhaar}</b></span><span>|</span><span>Received <b style={{ color: '#16a34a' }}>₹{c.jama}</b></span><span>|</span><span>Balance <b style={{ color: s.text }}>₹{c.baki}</b></span>
                      </div>
                      {isPayOpen ? (
                        <div style={{ background: '#fff', padding: 10, borderRadius: 10, marginTop: 8, display: 'grid', gap: 8, border: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => setPayType('jama')} className="small-btn" style={{ flex: 1, background: payType === 'jama' ? '#16a34a' : '#f1f5f9', color: payType === 'jama' ? '#fff' : '#000', padding: 10 }}>🟢 Jama (Received)</button>
                            <button onClick={() => setPayType('udhaar')} className="small-btn" style={{ flex: 1, background: payType === 'udhaar' ? '#dc2626' : '#f1f5f9', color: payType === 'udhaar' ? '#fff' : '#000', padding: 10 }}>🔴 Udhaar (Credit)</button>
                          </div>
                          <input className="input" type="number" placeholder="Amount ₹" value={payAmount} onChange={e => setPayAmount(e.target.value)} />
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => savePay(c)} className="small-btn" style={{ flex: 1, background: '#0f172a', color: '#fff', padding: 10 }}>✅ Save</button>
                            <button onClick={() => setShowPay(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 10 }}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                          <button onClick={() => { setShowPay(c.id); setPayType('jama'); setPayAmount('') }} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: '9px 6px', fontSize: 12 }}>💵 + Jama</button>
                          <button onClick={() => { setShowPay(c.id); setPayType('udhaar'); setPayAmount('') }} className="small-btn" style={{ flex: 1, background: '#dc2626', color: '#fff', padding: '9px 6px', fontSize: 12 }}>🔴 + Udhaar</button>
                          <button onClick={() => whatsapp(c)} className="small-btn" style={{ flex: 1, background: '#25D366', color: '#fff', padding: '9px 6px', fontSize: 12 }}>💬 WhatsApp</button>
                          <button onClick={() => callCustomer(c.phone)} className="small-btn" style={{ background: '#0ea5e9', color: '#fff', padding: '9px 10px', fontSize: 12 }}>📞</button>
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                        <button onClick={() => startEdit(c)} className="small-btn" style={{ flex: 1, background: '#0f172a', color: '#fff', padding: '8px 6px', fontSize: 12 }}>✏️ Edit Name / Phone</button>
                        <button onClick={() => del(c.id, c.name)} className="small-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 12px', fontSize: 12 }}>🗑️ Remove</button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
            {filtered.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>No customer found.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
