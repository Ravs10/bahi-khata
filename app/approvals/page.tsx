'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Approvals() {
  const [shops, setShops] = useState<any[]>([])
  const [approvals, setApprovals] = useState<any[]>([])
  const [staffRequests, setStaffRequests] = useState<any[]>([])
  const [people, setPeople] = useState<any>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [showGuide, setShowGuide] = useState(false)

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    const { data: myShops } = await supabase.from('shops').select('*').eq('owner_id', user.id).order('created_at')
    if (!myShops || myShops.length === 0) {
      alert('❌ Approval sirf Owner dekh sakta hai')
      window.location.href = '/'
      return
    }
    setShops(myShops)
    const ids = myShops.map((s: any) => s.id)
    const { data: appr } = await supabase.from('approval_requests').select('*').in('shop_id', ids).eq('status', 'pending').order('created_at', { ascending: false })
    const { data: req } = await supabase.from('staff_requests').select('*').in('shop_id', ids).eq('status', 'pending').order('created_at', { ascending: false })
    setApprovals(appr || [])
    setStaffRequests(req || [])
    const userIds = [...new Set([...(appr || []), ...(req || [])].map((r: any) => r.requested_by).filter(Boolean))]
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from('profiles').select('id, email, full_name').in('id', userIds)
      const map: any = {}
      ;(profs || []).forEach((p: any) => { map[p.id] = p })
      setPeople(map)
    }
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const shopName = (id: string) => shops.find((s: any) => s.id === id)?.shop_name || 'Dukaan'
  const who = (id: string) => people[id]?.full_name || people[id]?.email || 'Manager'
  const when = (d: string) => d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

  function actionLabel(a: any) {
    if (a.action_type === 'delete_shop') return `🗑️ Dukaan Delete Karo - ${a.action_data?.shop_name || shopName(a.shop_id)}`
    if (a.action_type === 'remove_staff') return `👔 Staff Hatao - ${a.action_data?.staff_name || ''}`
    return `❓ ${a.action_type}`
  }

  async function approveAction(req: any) {
    if (busy) return
    // ⭐ NAYA - Anjaan request bina kaam kiye Approve nahi hogi
    if (req.action_type !== 'delete_shop' && req.action_type !== 'remove_staff') {
      return alert(`⚠️ Ye request app samajh nahi pa raha: ${req.action_type}\n\nApprove karne se kuch hoga nahi, isliye rok diya hai. Manager se poochho wo kya karna chahta tha, phir Reject kar do.`)
    }
    if (req.action_type === 'delete_shop') {
      if (!confirm(`Pakka? ${req.action_data?.shop_name || shopName(req.shop_id)} delete ho jayegi, saara data chala jayega!`)) return
      if (!confirm(`⚠️ Aakhri baar poochh raha hu.\n\n"${req.action_data?.shop_name || shopName(req.shop_id)}" ka bill, udhaar, stock sab chala jayega aur wapas nahi aayega.\n\nPakka delete kar du?`)) return
    }
    if (req.action_type === 'remove_staff') {
      if (!req.action_data?.member_id) return alert('⚠️ Is request me Staff ki pehchan hi nahi hai, isliye hataya nahi ja sakta. Reject karke Manager ko dobara bhejne bolo.')
      if (!confirm(`Pakka? ${req.action_data?.staff_name || 'Ye Staff'} ko ${shopName(req.shop_id)} se hata du?\n\nUske baad use ye dukaan dikhegi nahi.`)) return
    }
    setBusy(true)
    try {
      if (req.action_type === 'delete_shop') {
        const { error } = await supabase.from('shops').delete().eq('id', req.action_data?.shop_id || req.shop_id)
        if (error) return alert(error.message)
        alert('✅ Delete Approve - Dukaan Delete ho gayi')
      }
      if (req.action_type === 'remove_staff') {
        const { error } = await supabase.from('shop_members').delete().eq('id', req.action_data.member_id)
        if (error) return alert(error.message)
        alert('✅ Remove Approve - Staff Hat gaya')
      }
      await supabase.from('approval_requests').update({ status: 'approved' }).eq('id', req.id)
      load()
    } finally { setBusy(false) }
  }
  async function rejectAction(id: string) {
    if (busy) return
    if (!confirm('Ye request Reject kar du?')) return
    setBusy(true)
    try {
      const { error } = await supabase.from('approval_requests').update({ status: 'rejected' }).eq('id', id)
      if (error) return alert(error.message)
      alert('❌ Request Reject kar di')
      load()
    } finally { setBusy(false) }
  }

  async function approveStaff(req: any) {
    if (busy) return
    const role = req.requested_role === 'manager' ? 'manager' : 'staff'
    if (!confirm(`Pakka? ${req.requested_email} ko ${shopName(req.shop_id)} ka ${role === 'manager' ? 'Manager' : 'Staff'} bana du?\n\nUske baad use is dukaan ka hisaab dikhne lagega.`)) return
    setBusy(true)
    try {
      const email = String(req.requested_email || '').trim().toLowerCase()
      const { data: prof } = await supabase.from('profiles').select('*').ilike('email', email).single()
      if (!prof) return alert('Pehle usko Signup karne bolo - ' + req.requested_email)
      const { data: pehleSe } = await supabase.from('shop_members').select('*').eq('shop_id', req.shop_id).eq('user_id', prof.id).single()
      if (pehleSe) {
        if (pehleSe.role !== role) {
          const { error } = await supabase.from('shop_members').update({ role }).eq('id', pehleSe.id)
          if (error) return alert(error.message)
        }
      } else {
        const { error } = await supabase.from('shop_members').insert([{ shop_id: req.shop_id, user_id: prof.id, role }])
        if (error && !error.message.includes('duplicate')) return alert(error.message)
      }
      await supabase.from('staff_requests').update({ status: 'approved' }).eq('id', req.id)
      alert('✅ Staff Approve ho gaya!')
      load()
    } finally { setBusy(false) }
  }
  async function rejectStaff(id: string) {
    if (busy) return
    if (!confirm('Ye request Reject kar du?')) return
    setBusy(true)
    try {
      const { error } = await supabase.from('staff_requests').update({ status: 'rejected' }).eq('id', id)
      if (error) return alert(error.message)
      alert('❌ Request Reject kar di')
      load()
    } finally { setBusy(false) }
  }

  const total = approvals.length + staffRequests.length

  const guide = [
    'Ye page sirf Owner ko dikhega. Manager ya Staff kholega toh app use Dashboard par wapas bhej dega.',
    'Upar laal dabba batata hai kitni request ruki hai. Hara dabba aaye toh koi request pending nahi hai.',
    'Manager bada kaam khud nahi kar sakta. Dukaan delete karna ho, Staff hatana ho ya naya Manager Staff jodna ho, wo request bhejega aur wo yaha aayegi.',
    'Har request me likha hoga kaunsi dukaan hai, kisne bheji hai, kab bheji hai aur Reason kya hai. Reason padh ke hi faisla karo.',
    '✅ Approve Karo dabate hi wo kaam ho jayega. Dukaan delete aur Staff hatane par app pehle poochhega, kyunki ye wapas nahi hota.',
    '❌ Reject Karo dabane se request khatam ho jayegi aur wo kaam nahi hoga. Manager ko bata dena ki kyu mana kiya.',
    'Naya Manager ya Staff jodne wali request me uska email likha hoga. Us bande ne pehle app me Signup kiya hona chahiye, warna app bolega pehle Signup karne bolo.',
    'Wo banda pehle se dukaan me hai aur role badalna hai, toh Approve karte hi role badal jayega, do baar nahi judega.',
    'Dashboard par 🔔 Approval Pending dikhe toh wahi se yaha aa sakte ho.',
  ]

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh', boxSizing: 'border-box' }}>
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes slideUp { from {opacity:0; transform:translateY(24px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease both; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .card-hover { transition: all 0.25s ease; }
        .card-hover:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.13); }
        .btn-hover { transition: all 0.2s ease; cursor: pointer; }
        .btn-hover:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(0,0,0,0.22); }
        .btn-hover:active { transform: scale(0.96); }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition:all 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition:all 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>✅ Approval - Pending Request</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Manager jo bhi bada kaam karna chahta hai, wo pehle yaha aayega. Approve karoge tabhi hoga.</p>

      <div className="anim" style={{ background: total > 0 ? '#dc2626' : '#16a34a', color: '#fff', padding: 16, borderRadius: 14, marginTop: 14, textAlign: 'center' }}>
        <h2 style={{ margin: 0 }}>{total > 0 ? `🔔 ${total} Request Approval ke liye Ruki Hai` : '🎉 Koi Approval Pending nahi hai'}</h2>
      </div>

      {loading && <p style={{ textAlign: 'center', color: '#64748b', marginTop: 20 }}>⏳ Load ho raha hai...</p>}

      {approvals.map((a: any) => (
        <div key={a.id} className="anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, borderLeft: '6px solid #dc2626' }}>
          <b style={{ fontSize: 16 }}>{actionLabel(a)}</b>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 6, lineHeight: 1.7 }}>
            🏪 Dukaan: <b>{shopName(a.shop_id)}</b><br />
            👔 Request Bhejne Wala: <b>{who(a.requested_by)}</b>{people[a.requested_by]?.email ? ` (${people[a.requested_by].email})` : ''}<br />
            🕐 Kab Bheji: {when(a.created_at)}
          </div>
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '10px 12px', borderRadius: 10, marginTop: 10, fontSize: 14 }}>
            <b>📝 Reason:</b> {a.action_data?.reason || 'Reason nahi likha gaya'}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={() => approveAction(a)} disabled={busy} className="btn-hover" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : '✅ Approve Karo'}</button>
            <button onClick={() => rejectAction(a.id)} disabled={busy} className="btn-hover" style={{ flex: 1, background: '#fee2e2', color: '#dc2626', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>❌ Reject Karo</button>
          </div>
        </div>
      ))}

      {staffRequests.map((r: any) => (
        <div key={r.id} className="anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, borderLeft: '6px solid #f59e0b' }}>
          <b style={{ fontSize: 16 }}>👔 Naya {r.requested_role === 'manager' ? 'Manager' : 'Staff'} Add Karo - {r.requested_email}</b>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 6, lineHeight: 1.7 }}>
            🏪 Dukaan: <b>{shopName(r.shop_id)}</b><br />
            👔 Request Bhejne Wala: <b>{who(r.requested_by)}</b>{people[r.requested_by]?.email ? ` (${people[r.requested_by].email})` : ''}<br />
            🕐 Kab Bheji: {when(r.created_at)}
          </div>
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '10px 12px', borderRadius: 10, marginTop: 10, fontSize: 14 }}>
            <b>📝 Reason:</b> {r.reason || 'Reason nahi likha gaya'}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={() => approveStaff(r)} disabled={busy} className="btn-hover" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : '✅ Approve Karo'}</button>
            <button onClick={() => rejectStaff(r.id)} disabled={busy} className="btn-hover" style={{ flex: 1, background: '#fee2e2', color: '#dc2626', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>❌ Reject Karo</button>
          </div>
        </div>
      ))}

      {!loading && total === 0 && (
        <div className="anim card-hover" style={{ background: '#fff', padding: 30, borderRadius: 14, textAlign: 'center', marginTop: 14 }}>
          <div style={{ fontSize: 40 }}>✅</div>
          <h3 style={{ margin: '8px 0 4px' }}>Sab Clear Hai</h3>
          <p style={{ color: '#64748b', margin: 0, fontSize: 13 }}>Manager koi request bhejega toh yaha Reason ke saath dikhegi.</p>
        </div>
      )}

      <div className="anim card-hover" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Approval Ka User Guide</b>
          <button onClick={() => setShowGuide(!showGuide)} className="btn-hover" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12 }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>
            {guide.map((t, i) => (
              <div key={i} className="guide-step">
                <div className="guide-num">{i + 1}</div>
                <div style={{ fontSize: 13.5, lineHeight: 1.65 }}>{t}</div>
              </div>
            ))}
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Teen baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Reason padhe bina Approve mat karo.<br />
                2. Dukaan delete wapas nahi hota, do baar soch ke haan karo.<br />
                3. Naya Manager ya Staff jodne se pehle pakka kar lo ki email usi bande ka hai.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
