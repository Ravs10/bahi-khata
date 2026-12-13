'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Reminders() {
  const [customers, setCustomers] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [sent, setSent] = useState<string[]>([])

  async function load() {
    const { data: c } = await supabase.from('customers').select('*').order('name')
    const { data: l } = await supabase.from('ledger').select('*').order('created_at', { ascending: false })
    setCustomers(c || []); setLedger(l || [])
  }
  useEffect(() => { load() }, [])

  function balance(customerId: string) {
    const rows = ledger.filter((x: any) => x.customer_id === customerId)
    const udhaar = rows.filter((x: any) => x.type === 'udhaar').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const jama = rows.filter((x: any) => x.type === 'jama').reduce((a: number, b: any) => a + Number(b.amount), 0)
    const lastRow = rows[0]
    return { udhaar, jama, baki: udhaar - jama, lastDate: lastRow?.created_at }
  }

  function sendReminder(c: any, baki: number) {
    if (!c.phone) return alert('Phone number not found for ' + c.name)
    const msg = `🙏 *Namaste ${c.name} Ji*\n\n*RAV KIRANA STORE* se bol raha hu.\n\nAapka *₹${baki}* ka hisab baki hai.\n\nUdhaar: ₹${balance(c.id).udhaar}\nJama: ₹${balance(c.id).jama}\n*Baki: ₹${baki}*\n\nKripya jab time mile, dukaan pe aa kar jama kar dijiyega.\n\nDhanyavaad 🙏\n*Rav Kirana Store*`
    const phone = String(c.phone).replace(/\D/g, '')
    const finalPhone = phone.length === 10 ? '91' + phone : phone
    window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(msg)}`, '_blank')
    if (!sent.includes(c.id)) setSent([...sent, c.id])
  }

  function sendAll() {
    const withPhone = pending.filter((c: any) => c.phone)
    if (withPhone.length === 0) return alert('Kisi ka phone number nahi hai')
    if (!confirm(`Send reminder to ${withPhone.length} customers? WhatsApp will open one by one. Send first one now?`)) return
    sendReminder(withPhone[0], withPhone[0].baki)
  }

  const pending = customers.map((c: any) => ({ ...c, ...balance(c.id) }))
    .filter((c: any) => c.baki > 0)
    .filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a: any, b: any) => b.baki - a.baki)

  const totalPending = pending.reduce((a: number, b: any) => a + b.baki, 0)
  const noPhone = pending.filter((c: any) => !c.phone).length

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .card { transition: all 0.2s ease; }
        .card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.1); }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:10px; margin-top:12px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .list-grid { grid-template-columns: repeat(2,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .list-grid { grid-template-columns: repeat(3,1fr); } }
        @media (max-width: 480px) { .top-stats { grid-template-columns: 1fr; } }
        @media (max-width: 360px) { .page-wrap { padding: 10px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>🔔 Udhaar Reminder</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Send Payment Reminder on WhatsApp in 1 Click</p>

      <div className="top-stats">
        <div className="card anim" style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.9 }}>Total Pending</small><h2 style={{ margin: '4px 0 0' }}>₹{totalPending}</h2></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>Customers Pending</small><h2 style={{ margin: '4px 0 0' }}>{pending.length}</h2></div>
        <div className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>No Phone Number</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>{noPhone}</h2></div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <input className="input" placeholder="🔍 Search Customer..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {pending.length === 0 && (
        <div style={{ background: '#fff', padding: 30, borderRadius: 14, textAlign: 'center', marginTop: 14 }}>
          <div style={{ fontSize: 40 }}>🎉</div>
          <h3 style={{ margin: '8px 0 4px' }}>All Clear!</h3>
          <p style={{ color: '#64748b', margin: 0 }}>Kisi ka bhi Udhaar Baki nahi hai.</p>
        </div>
      )}

      <div className="list-grid">
        {pending.map((c: any) => (
          <div key={c.id} className="card anim" style={{ background: '#fff', padding: 16, borderRadius: 14, borderLeft: '4px solid #dc2626' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
              <div><b style={{ fontSize: 16 }}>👤 {c.name}</b><br /><small style={{ color: '#64748b' }}>{c.phone || '⚠️ No Phone - Cannot Send'}<br />Last Entry: {c.lastDate ? new Date(c.lastDate).toLocaleDateString('en-IN') : '-'}</small></div>
              <b style={{ color: '#dc2626', fontSize: 20 }}>₹{c.baki}</b>
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>Credit ₹{c.udhaar} • Received ₹{c.jama}</div>
            <button onClick={() => sendReminder(c, c.baki)} disabled={!c.phone} style={{ width: '100%', marginTop: 12, padding: 12, borderRadius: 10, border: 'none', background: c.phone ? (sent.includes(c.id) ? '#16a34a' : '#25D366') : '#ddd', color: c.phone ? '#fff' : '#888', fontWeight: 'bold', cursor: c.phone ? 'pointer' : 'not-allowed' }}>
              {sent.includes(c.id) ? '✅ Sent - Send Again' : '💬 Send Reminder on WhatsApp'}
            </button>
          </div>
        ))}
      </div>

      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 12, borderRadius: 12, marginTop: 14, fontSize: 12, color: '#92400e', lineHeight: 1.6 }}>
        <b>💡 Kaise Kaam Karega:</b><br />
        1. Button dabao - WhatsApp khulega, us Grahak ka naam + Baki amount likha hua ready milega.<br />
        2. Bas Send dabao.<br />
        3. Ek ek karke sabko bhej do. WhatsApp ek saath sabko auto nahi bhejta, isliye ek-ek karke bhej na hai - yehi safe tarika hai.
      </div>
    </div>
  )
}
