'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function Approvals() {
  const [shops, setShops] = useState<any[]>([])
  const [approvals, setApprovals] = useState<any[]>([])
  const [staffRequests, setStaffRequests] = useState<any[]>([])
  const [people, setPeople] = useState<any>({})
  const [loading, setLoading] = useState(true)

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
    // Request bhejne wale ka naam / email laao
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
  const when = (d: string) => d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

  function actionLabel(a: any) {
    if (a.action_type === 'delete_shop') return `🗑️ Dukaan Delete Karo - ${a.action_data?.shop_name || shopName(a.shop_id)}`
    if (a.action_type === 'remove_staff') return `👔 Staff Hatao - ${a.action_data?.staff_name || ''}`
    return a.action_type
  }

  async function approveAction(req: any) {
    if (req.action_type === 'delete_shop') {
      if (!confirm(`Pakka? ${req.action_data?.shop_name || shopName(req.shop_id)} delete ho jayegi, saara data chala jayega!`)) return
      const { error } = await supabase.from('shops').delete().eq('id', req.action_data?.shop_id || req.shop_id)
      if (error) return alert(error.message)
      alert('✅ Delete Approve - Dukaan Delete ho gayi')
    }
    if (req.action_type === 'remove_staff') {
      if (req.action_data?.member_id) {
        const { error } = await supabase.from('shop_members').delete().eq('id', req.action_data.member_id)
        if (error) return alert(error.message)
      }
      alert('✅ Remove Approve - Staff Hat gaya')
    }
    await supabase.from('approval_requests').update({ status: 'approved' }).eq('id', req.id)
    load()
  }
  async function rejectAction(id: string) {
    if (!confirm('Ye request Reject kar du?')) return
    await supabase.from('approval_requests').update({ status: 'rejected' }).eq('id', id)
    alert('❌ Request Reject kar di')
    load()
  }

  async function approveStaff(req: any) {
    const { data: prof } = await supabase.from('profiles').select('*').eq('email', req.requested_email).single()
    if (!prof) return alert('Pehle usko Signup karne bolo - ' + req.requested_email)
    const { error } = await supabase.from('shop_members').insert([{ shop_id: req.shop_id, user_id: prof.id, role: req.requested_role }])
    if (error && !error.message.includes('duplicate')) return alert(error.message)
    await supabase.from('staff_requests').update({ status: 'approved' }).eq('id', req.id)
    alert('✅ Staff Approve ho gaya!')
    load()
  }
  async function rejectStaff(id: string) {
    if (!confirm('Ye request Reject kar du?')) return
    await supabase.from('staff_requests').update({ status: 'rejected' }).eq('id', id)
    alert('❌ Request Reject kar di')
    load()
  }

  const total = approvals.length + staffRequests.length

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh' }}>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>✅ Approval - Pending Request</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Manager jo bhi bada kaam karna chahta hai, wo pehle yaha aayega. Approve karoge tabhi hoga.</p>

      <div style={{ background: total > 0 ? '#dc2626' : '#16a34a', color: '#fff', padding: 16, borderRadius: 14, marginTop: 14, textAlign: 'center' }}>
        <h2 style={{ margin: 0 }}>{total > 0 ? `🔔 ${total} Request Approval ke liye Ruki Hai` : '🎉 Koi Approval Pending nahi hai'}</h2>
      </div>

      {loading && <p style={{ textAlign: 'center', color: '#64748b', marginTop: 20 }}>⏳ Load ho raha hai...</p>}

      {approvals.map((a: any) => (
        <div key={a.id} style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, borderLeft: '6px solid #dc2626' }}>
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
            <button onClick={() => approveAction(a)} style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve Karo</button>
            <button onClick={() => rejectAction(a.id)} style={{ flex: 1, background: '#fee2e2', color: '#dc2626', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ Reject Karo</button>
          </div>
        </div>
      ))}

      {staffRequests.map((r: any) => (
        <div key={r.id} style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, borderLeft: '6px solid #f59e0b' }}>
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
            <button onClick={() => approveStaff(r)} style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>✅ Approve Karo</button>
            <button onClick={() => rejectStaff(r.id)} style={{ flex: 1, background: '#fee2e2', color: '#dc2626', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>❌ Reject Karo</button>
          </div>
        </div>
      ))}

      {!loading && total === 0 && (
        <div style={{ background: '#fff', padding: 30, borderRadius: 14, textAlign: 'center', marginTop: 14 }}>
          <div style={{ fontSize: 40 }}>✅</div>
          <h3 style={{ margin: '8px 0 4px' }}>Sab Clear Hai</h3>
          <p style={{ color: '#64748b', margin: 0, fontSize: 13 }}>Manager koi request bhejega toh yaha Reason ke saath dikhegi.</p>
        </div>
      )}
    </div>
  )
}
