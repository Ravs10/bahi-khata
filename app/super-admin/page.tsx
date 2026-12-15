'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function SuperAdmin() {
  const [owners, setOwners] = useState<any[]>([])
  const [me, setMe] = useState<any>(null)

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    const { data: myProfile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    if (myProfile?.role !== 'super_admin') { alert('Sirf Super Admin dekh sakta hai!'); window.location.href = '/'; return }
    setMe(myProfile)
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    setOwners(data || [])
  }
  useEffect(() => { load() }, [])

  async function updateOwner(id: string, patch: any) {
    await supabase.from('profiles').update(patch).eq('id', id)
    load()
  }

  // Plan Badhao - 1 Mahina / 1 Saal
  async function extendPlan(id: string, days: number, plan: string) {
    const expiry = new Date()
    expiry.setDate(expiry.getDate() + days)
    await supabase.from('profiles').update({ status: 'active', plan, plan_expiry: expiry.toISOString().slice(0, 10) }).eq('id', id)
    load()
  }

  const total = owners.length
  const active = owners.filter(o => o.status === 'active').length
  const trial = owners.filter(o => o.status === 'trial').length
  const blocked = owners.filter(o => o.status === 'blocked' || o.status === 'expired').length
  const expired = owners.filter(o => o.plan_expiry && new Date(o.plan_expiry) < new Date() && o.role !== 'super_admin').length

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh' }}>
      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold' }}>← Dashboard</a>
      <h1 style={{ fontSize: 28, margin: '8px 0 4px' }}>👑 Super Admin Panel</h1>
      <p style={{ color: '#64748b', margin: 0 }}>Sab Owner ka Control - Yahi se Paise wala Kaam Hoga</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, marginTop: 14 }}>
        <div style={{ background: '#fff', padding: 16, borderRadius: 12, textAlign: 'center' }}><b style={{ fontSize: 28 }}>{total}</b><br /><small>Total Owners</small></div>
        <div style={{ background: '#dcfce7', padding: 16, borderRadius: 12, textAlign: 'center' }}><b style={{ fontSize: 28 }}>{active}</b><br /><small>Active / Paid</small></div>
        <div style={{ background: '#fef9c3', padding: 16, borderRadius: 12, textAlign: 'center' }}><b style={{ fontSize: 28 }}>{trial}</b><br /><small>Trial me</small></div>
        <div style={{ background: '#fee2e2', padding: 16, borderRadius: 12, textAlign: 'center' }}><b style={{ fontSize: 28 }}>{blocked + expired}</b><br /><small>Blocked / Expired</small></div>
      </div>

      <div style={{ background: '#fff', borderRadius: 12, marginTop: 14, overflow: 'hidden' }}>
        {owners.map((o: any) => {
          const isExpired = o.plan_expiry && new Date(o.plan_expiry) < new Date() && o.role !== 'super_admin'
          return (
            <div key={o.id} style={{ padding: 14, borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <b>{o.email}</b> {o.role === 'super_admin' && <span style={{ background: '#0f172a', color: '#fff', fontSize: 10, padding: '2px 8px', borderRadius: 20 }}>SUPER ADMIN - TU</span>}<br />
                <small style={{ color: '#64748b' }}>Plan: {o.plan} | Expiry: {o.plan_expiry} | Status: </small>
                <span style={{ fontSize: 12, fontWeight: 'bold', color: o.status === 'active' ? '#16a34a' : isExpired ? '#dc2626' : '#ca8a04' }}>{isExpired ? 'EXPIRED' : o.status.toUpperCase()}</span>
                <br /><small style={{ color: '#64748b' }}>Total Paid: ₹{o.total_paid || 0}</small>
              </div>
              {o.role !== 'super_admin' && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button onClick={() => extendPlan(o.id, 30, 'monthly')} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '8px 10px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>₹199 - 1 Mahina</button>
                  <button onClick={() => extendPlan(o.id, 365, 'yearly')} style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '8px 10px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>₹1999 - 1 Saal</button>
                  <button onClick={() => updateOwner(o.id, { status: 'trial', plan: 'trial', plan_expiry: new Date(Date.now() + 7*24*60*60*1000).toISOString().slice(0,10) })} style={{ background: '#eab308', color: '#000', border: 'none', padding: '8px 10px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>7 Din Trial</button>
                  <button onClick={() => updateOwner(o.id, { status: 'blocked' })} style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '8px 10px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>Block</button>
                  <button onClick={() => updateOwner(o.id, { status: 'active' })} style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '8px 10px', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}>Unblock</button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p style={{ fontSize: 12, color: '#64748b', marginTop: 10 }}>💡 Kaise Chalega: Naya Owner Signup karega → 7 Din Trial Auto → 7 Din baad Expired → Paise dega → Tu yaha se ₹199 / ₹1999 dabayega → Fir chalega. Koi bhi Free me lifetime nahi chala payega!</p>
    </div>
  )
}
