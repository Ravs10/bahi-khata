'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getMyRole, ownerDashboardTitle } from '../../lib/shop'

export default function OwnerControl() {
  const [shops, setShops] = useState<any[]>([])
  const [people, setPeople] = useState<any>({})
  const [pending, setPending] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [logs, setLogs] = useState<any[]>([])

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    const my: any = await getMyRole(supabase)
    if (my.role !== 'owner' && my.role !== 'super_admin') {
      alert('🚫 Ye page sirf Owner ke liye hai')
      window.location.href = '/'
      return
    }
    setOwnerName(my.name || ''); setOwnerEmail(my.email || user.email || '')
    const { data: s } = await supabase.from('shops').select('*').eq('owner_id', user.id).is('deleted_at', null).order('created_at')
    setShops(s || [])
    const ids = (s || []).map((x: any) => x.id)
    for (const shop of (s || [])) {
      const { data: ppl } = await supabase.rpc('get_shop_people', { p_shop: shop.id })
      const { data: mem } = await supabase.from('shop_members').select('id, is_blocked').eq('shop_id', shop.id)
      const blockMap: any = {}
      ;(mem || []).forEach((m: any) => { blockMap[m.id] = m.is_blocked })
      setPeople((prev: any) => ({ ...prev, [shop.id]: (ppl || []).map((p: any) => ({ ...p, is_blocked: !!blockMap[p.member_id] })) }))
    }
    if (ids.length > 0) {
      const [a, b, c] = await Promise.all([
        supabase.from('approval_requests').select('id').eq('status', 'pending').in('shop_id', ids),
        supabase.from('staff_requests').select('id').eq('status', 'pending').in('shop_id', ids),
        supabase.from('stock_transfers').select('id').eq('status', 'pending').in('from_shop_id', ids),
      ])
      setPending((a.data?.length || 0) + (b.data?.length || 0) + (c.data?.length || 0))
      const { data: lg } = await supabase.from('activity_logs').select('*')
        .in('shop_id', ids).order('created_at', { ascending: false }).limit(100)
      setLogs(lg || [])
    }
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function blockBadlo(p: any, shop: any) {
    const blockKarna = !p.is_blocked
    const naam = p.full_name || p.email || 'Ye aadmi'
    if (!confirm(blockKarna
      ? `🚫 ${naam} ko BLOCK kar du?\n\nWo ${shop.shop_name} me ghus nahi payega aur data nahi dekhega.\nUska purana kaam aur naam billon par rahega.\nBlock kabhi bhi hata sakte ho.`
      : `✅ ${naam} ka block hata du?\n\nWo phir se ${shop.shop_name} me ghus payega.`)) return
    setBusy(p.member_id)
    const { error } = await supabase.from('shop_members')
      .update({ is_blocked: blockKarna, blocked_at: blockKarna ? new Date().toISOString() : null })
      .eq('id', p.member_id)
    setBusy('')
    if (error) return alert('❌ Nahi hua: ' + error.message)
    alert(blockKarna ? `🚫 ${naam} block ho gaya` : `✅ ${naam} ka block hat gaya`)
    load()
  }

  async function hatao(p: any, shop: any) {
    const naam = p.full_name || p.email || 'Ye aadmi'
    if (!confirm(`❌ ${naam} ko ${shop.shop_name} se hamesha ke liye hata du?\n\nHat-te hi wo kisi aur dukaan me jud sakega.\nPurana kaam record me rahega, par ye wapas nahi hoga.\n\nSirf rokna hai toh Block karo, hatao mat.`)) return
    setBusy(p.member_id)
    const { error } = await supabase.from('shop_members').delete().eq('id', p.member_id)
    setBusy('')
    if (error) return alert('❌ Hata nahi: ' + error.message)
    alert(`✅ ${naam} hat gaya`)
    load()
  }

  const kulStaff = shops.reduce((a: number, s: any) => a + (people[s.id] || []).filter((p: any) => p.role !== 'owner').length, 0)
  const kulBlock = shops.reduce((a: number, s: any) => a + (people[s.id] || []).filter((p: any) => p.is_blocked).length, 0)

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: 16, paddingBottom: 96, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh', boxSizing: 'border-box' }}>
      <style>{`
        * { box-sizing: border-box; }
        @keyframes fadeUp { from {opacity:0;transform:translateY(14px)} to {opacity:1;transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease both; }
        .card { transition: all 0.25s ease; }
        .card:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.13); }
        .btn { transition: all 0.18s ease; cursor: pointer; font-family: inherit; }
        .btn:hover { transform: translateY(-2px); filter: brightness(1.08); }
        .btn:active { transform: scale(0.95); }
        .btn:disabled { opacity: 0.6; transform: none; }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>👑 Control Panel</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>{ownerDashboardTitle(ownerName, ownerEmail)} • Saari dukaan aur staff ka control ek jagah. Sale udhaar yaha nahi hai, wo Dashboard par hai.</p>

      <div className="anim" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginTop: 14 }}>
        <div className="card" style={{ background: '#0f172a', color: '#fff', padding: 14, borderRadius: 14, textAlign: 'center' }}>
          <div style={{ fontSize: 26, fontWeight: 900 }}>{shops.length}</div><small>🏪 Dukaan</small>
        </div>
        <div className="card" style={{ background: '#fff', padding: 14, borderRadius: 14, textAlign: 'center' }}>
          <div style={{ fontSize: 26, fontWeight: 900 }}>{kulStaff}</div><small style={{ color: '#64748b' }}>👥 Staff{kulBlock > 0 ? ` • 🚫 ${kulBlock} Block` : ''}</small>
        </div>
        <a href="/approvals" className="card" style={{ background: pending > 0 ? '#dc2626' : '#16a34a', color: '#fff', padding: 14, borderRadius: 14, textAlign: 'center', textDecoration: 'none' }}>
          <div style={{ fontSize: 26, fontWeight: 900 }}>{pending}</div><small>🔔 Pending Request</small>
        </a>
      </div>

      {loading && <p style={{ textAlign: 'center', color: '#64748b', marginTop: 24 }}>⏳ Load ho raha hai...</p>}

      {shops.map((s: any) => {
        const list = (people[s.id] || []).filter((p: any) => p.role !== 'owner')
        return (
          <div key={s.id} className="anim card" style={{ background: '#fff', padding: 16, borderRadius: 16, marginTop: 14 }}>
            <b style={{ fontSize: 17 }}>🏪 {s.shop_name}</b>
            <span style={{ color: '#64748b', fontSize: 12 }}> • {s.shop_type} • {list.length} staff</span>
            {list.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13, margin: '10px 0 0' }}>Is dukaan me koi Manager / Staff nahi hai. My Shops se jodo.</p>}
            {list.map((p: any) => (
              <div key={p.member_id} style={{ background: p.is_blocked ? '#fef2f2' : p.role === 'manager' ? '#eff6ff' : '#f8fafc', border: `1px solid ${p.is_blocked ? '#fecaca' : '#e2e8f0'}`, padding: 12, borderRadius: 12, marginTop: 10, opacity: p.is_blocked ? 0.85 : 1 }}>
                <div style={{ fontSize: 14 }}>
                  <b>{p.role === 'manager' ? '👔 Manager:' : '👷 Staff:'}</b> {p.full_name || 'Naam nahi bhara'}
                  {p.is_blocked && <span style={{ background: '#dc2626', color: '#fff', fontSize: 11, fontWeight: 'bold', padding: '2px 8px', borderRadius: 20, marginLeft: 8 }}>🚫 BLOCK</span>}
                </div>
                <div style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.7, marginTop: 3 }}>
                  {p.phone ? `📱 ${p.phone}` : '📱 Number nahi bhara'}{p.email ? ` • 📧 ${p.email}` : ''}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
                  <button onClick={() => blockBadlo(p, s)} disabled={busy === p.member_id} className="btn" style={{ background: p.is_blocked ? '#16a34a' : '#dc2626', color: '#fff', padding: '9px 13px', borderRadius: 9, border: 'none', fontWeight: 'bold', fontSize: 12.5 }}>
                    {busy === p.member_id ? '⏳ Ruko...' : p.is_blocked ? '✅ Block Hatao' : '🚫 Block Karo'}
                  </button>
                  <button onClick={() => hatao(p, s)} disabled={busy === p.member_id} className="btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '9px 13px', borderRadius: 9, border: 'none', fontWeight: 'bold', fontSize: 12.5 }}>
                    ❌ Dukaan Se Hatao
                  </button>
                  {p.phone && <a href={`https://wa.me/91${p.phone}`} target="_blank" rel="noreferrer" className="btn" style={{ background: '#25D366', color: '#fff', padding: '9px 13px', borderRadius: 9, textDecoration: 'none', fontWeight: 'bold', fontSize: 12.5 }}>💬 WhatsApp</a>}
                </div>
              </div>
            ))}
          </div>
        )
      })}

      <div className="anim card" style={{ background: '#fff', padding: 16, borderRadius: 16, marginTop: 14 }}>
        <b style={{ fontSize: 17 }}>📜 Kisne Kya Kiya</b>
        <span style={{ color: '#64748b', fontSize: 12 }}> • Aakhri {logs.length} kaam</span>
        {logs.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13, margin: '10px 0 0' }}>Abhi koi record nahi hai. Koi app kholega toh yaha dikhega.</p>}
        {logs.map((l: any) => {
          const shop = shops.find((s: any) => s.id === l.shop_id)
          return (
            <div key={l.id} style={{ borderBottom: '1px dashed #e2e8f0', padding: '10px 0', fontSize: 13.5, lineHeight: 1.65 }}>
              <b>{l.action}</b>{l.detail ? ` - ${l.detail}` : ''}
              <br /><small style={{ color: '#64748b' }}>
                {l.user_email} • 🏪 {shop?.shop_name || ''} • {new Date(l.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </small>
            </div>
          )
        })}
      </div>

      <div className="anim" style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 14, marginTop: 16, fontSize: 13, lineHeight: 1.75 }}>
        <b>⚠️ Block aur Hatane me farak</b><br />
        🚫 <b>Block</b> matlab aadmi dukaan me ghus nahi payega, par uska naam aur purana kaam rahega. Block kabhi bhi hata sakte ho.<br />
        ❌ <b>Hatana</b> matlab dukaan se bahar hamesha ke liye. Fir wo kisi aur dukaan me jud sakega. Ye wapas nahi hota.
      </div>
    </div>
  )
}
