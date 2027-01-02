'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { trashShop } from '../../lib/backup'
import { clearCurrentShop, getCurrentShopId } from '../../lib/shop'

export default function Approvals() {
  const [shops, setShops] = useState<any[]>([])
  const [approvals, setApprovals] = useState<any[]>([])
  const [staffRequests, setStaffRequests] = useState<any[]>([])
  const [people, setPeople] = useState<any>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [showGuide, setShowGuide] = useState(false)
  const [myRole, setMyRole] = useState('owner')
  const [meriList, setMeriList] = useState<any[]>([])

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    const { data: myShops } = await supabase.from('shops').select('*').eq('owner_id', user.id).is('deleted_at', null).order('created_at')
    if (!myShops || myShops.length === 0) {
      const { data: member } = await supabase.from('shop_members').select('*').eq('user_id', user.id).single()
      if (!member) {
        alert('❌ Tum kisi dukaan se jude nahi ho')
        window.location.href = '/'
        return
      }
      setMyRole(member.role)
      const { data: dukaan } = await supabase.from('shops').select('*').eq('id', member.shop_id).single()
      if (dukaan) setShops([dukaan])
      const [r1, r2] = await Promise.all([
        supabase.from('approval_requests').select('*').eq('requested_by', user.id).order('created_at', { ascending: false }).limit(30),
        supabase.from('staff_requests').select('*').eq('requested_by', user.id).order('created_at', { ascending: false }).limit(30),
      ])
      const saari = [...(r1.data || []), ...(r2.data || [])]
        .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      setMeriList(saari)
      setLoading(false)
      await supabase.rpc('mark_my_requests_seen')
      return
    }
    setMyRole('owner')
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

  // ⭐ NAYA - Faisle ka record usi dukaan me jayega jiski request thi
  async function recordKar(shopId: string, action: string, detail: string) {
    try {
      if (localStorage.getItem('impersonate_shop_id')) return
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !shopId) return
      await supabase.from('activity_logs').insert([{
        shop_id: shopId, user_id: user.id, user_email: user.email || '', action, detail,
      }])
    } catch (e) { }
  }

  function ghateWali(a: any) {
    return a.action_type === 'sell_below_cost' || a.action_type === 'below_cost_sale'
  }

  function actionLabel(a: any) {
    if (a.action_type === 'delete_shop') return `🗑️ Dukaan Trash Me Bhejo - ${a.action_data?.shop_name || shopName(a.shop_id)}`
    if (a.action_type === 'remove_staff') return `👔 Staff Hatao - ${a.action_data?.staff_name || ''}`
    if (a.action_type === 'delete_product') return `📦 Saaman Delete Karo - ${a.action_data?.product_name || ''}`
    if (a.action_type === 'change_buy_price') return `💰 Kharid Daam Badlo - ${a.action_data?.product_name || ''}`
    if (ghateWali(a)) return `🔴 Kharid Se Neeche Becho - Ghata ₹${a.action_data?.ghata ?? ''}`
    if (a.action_type === 'cancel_bill') return `🧾 Bill Cancel Karo - ₹${a.action_data?.amount || ''}`
    if (a.action_type === 'udhaar_maaf') return `📒 Udhaar Maaf Karo - ${a.action_data?.customer_name || ''} ₹${a.action_data?.amount || ''}`
    return `❓ ${a.action_type}`
  }

  const JAANE_WALE = ['delete_shop', 'remove_staff', 'delete_product', 'change_buy_price', 'sell_below_cost', 'below_cost_sale']
    async function approveAction(req: any) {
    if (busy) return
    if (!JAANE_WALE.includes(req.action_type)) {
      return alert(`⚠️ Ye request app samajh nahi pa raha: ${req.action_type}\n\nApprove karne se kuch hoga nahi, isliye rok diya hai. Manager se poochho wo kya karna chahta tha, phir Reject kar do.`)
    }
    if (req.action_type === 'delete_shop') {
      if (!confirm(`Pakka? ${req.action_data?.shop_name || shopName(req.shop_id)} Trash me chali jayegi.\n\nData nahi udega, Owner Dashboard ke Trash se wapas la sakte ho. Staff bhi nahi ghus payega.`)) return
    }
    if (req.action_type === 'remove_staff') {
      if (!req.action_data?.member_id) return alert('⚠️ Is request me Staff ki pehchan hi nahi hai, isliye hataya nahi ja sakta. Reject karke Manager ko dobara bhejne bolo.')
      if (!confirm(`Pakka? ${req.action_data?.staff_name || 'Ye Staff'} ko ${shopName(req.shop_id)} se hata du?\n\nUske baad use ye dukaan dikhegi nahi.`)) return
    }
    if (req.action_type === 'delete_product') {
      if (!req.action_data?.product_id) return alert('⚠️ Is request me saaman ki pehchan hi nahi hai. Reject karke dobara bhejne bolo.')
      if (!confirm(`Pakka? ${req.action_data?.product_name || 'Ye saaman'} ${shopName(req.shop_id)} se hat jayega.\n\nStock ${req.action_data?.stock ?? '?'} bacha hai. Purane bill par asar nahi padega, par serial number khaali reh jayega.`)) return
    }
    if (req.action_type === 'change_buy_price') {
      if (!req.action_data?.product_id) return alert('⚠️ Is request me saaman ki pehchan hi nahi hai. Reject karke dobara bhejne bolo.')
      if (!confirm(`Pakka? ${req.action_data?.product_name || 'Saaman'} ka kharid daam badal du?\n\nPurana: ₹${req.action_data?.purana_buy_price || 'nahi bhara'}\nNaya: ₹${req.action_data?.naya_buy_price}\nBechna: ₹${req.action_data?.sell_price || '?'}\n\nIsse Stock Value aur munafa dono badal jayenge.`)) return
    }
    if (ghateWali(req)) {
      if (!confirm(`Pakka? Ghate me bechne ki ijazat du?\n\nGraahak: ${req.action_data?.graahak || 'Walk-in Customer'}\nSaaman: ${req.action_data?.saaman || ''}\nBill: ₹${req.action_data?.bill_total ?? '?'} • Laagat: ₹${req.action_data?.kul_laagat ?? '?'} • Ghata: ₹${req.action_data?.ghata ?? '?'}\n\nApprove karte hi ${who(req.requested_by)} ko 30 minute ke andar ek baar ye bill kaatne ki ijazat mil jayegi.\n\nBill apne aap nahi katega, use dobara kaatna padega. 30 minute nikal gaye toh ijazat khatam, phir se request bhejni padegi.`)) return
    }
    setBusy(true)
    try {
      if (req.action_type === 'delete_shop') {
        const targetId = req.action_data?.shop_id || req.shop_id
        await trashShop(targetId)
        if (getCurrentShopId() === targetId) await clearCurrentShop()
        alert('✅ Approve ho gaya - Dukaan Trash me chali gayi\nWapas laani ho toh Owner Dashboard ke Trash se lao')
      }
      if (req.action_type === 'remove_staff') {
        const { error } = await supabase.from('shop_members').delete().eq('id', req.action_data.member_id)
        if (error) return alert('Staff hata nahi: ' + error.message + '\nRequest pending hi rahegi.')
        alert('✅ Remove Approve - Staff Hat gaya')
      }
      if (req.action_type === 'delete_product') {
        const { error } = await supabase.from('products').delete()
          .eq('id', req.action_data.product_id).eq('shop_id', req.shop_id)
        if (error) return alert('Saaman hata nahi: ' + error.message + '\nRequest pending hi rahegi.')
        alert(`✅ Approve ho gaya - ${req.action_data?.product_name || 'Saaman'} hat gaya`)
      }
      if (req.action_type === 'change_buy_price') {
        const { error } = await supabase.from('products')
          .update({ buy_price: Number(req.action_data?.naya_buy_price) || null })
          .eq('id', req.action_data.product_id).eq('shop_id', req.shop_id)
        if (error) return alert('Kharid daam nahi badla: ' + error.message + '\nRequest pending hi rahegi.')
        alert(`✅ Approve ho gaya - ${req.action_data?.product_name || 'Saaman'} ka kharid daam ₹${req.action_data?.naya_buy_price} ho gaya`)
      }
      if (ghateWali(req)) {
        alert(`✅ Ijazat mil gayi - Ghata ₹${req.action_data?.ghata ?? ''}\n\n${who(req.requested_by)} ki ghanti me khabar chali gayi hai. Use 30 minute ke andar wahi bill dobara kaatna hai, is baar kat jayega.\n\nYe ijazat ek hi baar chalegi.`)
      }
      const { error } = await supabase.from('approval_requests').update({ status: 'approved', requester_seen: false }).eq('id', req.id)
      if (error) return alert(error.message)
      recordKar(req.shop_id, '✅ Request Approve', `${actionLabel(req)} - Bhejne wala: ${who(req.requested_by)}`)
      load()
    } catch (e: any) {
      alert('❌ Approve nahi hua: ' + e.message + '\nRequest pending hi rahegi, dobara try karo.')
    } finally { setBusy(false) }
  }

  async function rejectAction(req: any) {
    if (busy) return
    if (!confirm('Ye request Reject kar du?\n\nManager ki ghanti me khabar chali jayegi ki mana kar diya.')) return
    setBusy(true)
    try {
      const { error } = await supabase.from('approval_requests').update({ status: 'rejected', requester_seen: false }).eq('id', req.id)
      if (error) return alert(error.message)
      recordKar(req.shop_id, '❌ Request Reject', `${actionLabel(req)} - Bhejne wala: ${who(req.requested_by)}`)
      alert('❌ Request Reject kar di')
      load()
    } finally { setBusy(false) }
  }

  async function judSaktaHai(mail: string) {
    try {
      const { data } = await supabase.rpc('get_person_status', { mail: mail.trim().toLowerCase() })
      const rows = data || []
      const ownerRow = rows.find((r: any) => r.kya_hai === 'owner')
      if (ownerRow) return `👑 ${mail} khud ek dukaan ka Owner hai.\n\nOwner kisi ke neeche nahi hota, use Manager ya Staff nahi bana sakte.`
      const memberRow = rows.find((r: any) => r.kya_hai === 'member')
      if (memberRow) return `⚠️ ${mail} pehle se kisi dukaan ka ${memberRow.role === 'manager' ? 'Manager 👔' : 'Staff 👷'} hai.\n\nEk aadmi sirf ek dukaan ka ho sakta hai. Pehle waha ka Owner use hataye, tab yaha judega.`
      return ''
    } catch (e) { return '' }
  }

  async function approveStaff(req: any) {
    if (busy) return
    const role = req.requested_role === 'manager' ? 'manager' : 'staff'
    if (!confirm(`Pakka? ${req.requested_email} ko ${shopName(req.shop_id)} ka ${role === 'manager' ? 'Manager' : 'Staff'} bana du?\n\nUske baad use is dukaan ka hisaab dikhne lagega.`)) return
    setBusy(true)
    try {
      const rok = await judSaktaHai(req.requested_email)
      if (rok) return alert(rok + '\n\nIsliye approve nahi hua. Request yahi padi rahegi, chaaho toh Reject kar do.')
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
        if (error) return alert(error.message.includes('duplicate') || error.message.includes('shop_members_one_user') ? '⚠️ Ye aadmi pehle se kisi dukaan me hai. Ek aadmi sirf ek dukaan ka ho sakta hai.' : error.message)
      }
      await supabase.from('staff_requests').update({ status: 'approved', requester_seen: false }).eq('id', req.id)
      recordKar(req.shop_id, '✅ Naya Staff Approve', `${req.requested_email} - ${role === 'manager' ? 'Manager' : 'Staff'} - Bhejne wala: ${who(req.requested_by)}`)
      alert('✅ Staff Approve ho gaya!')
      load()
    } finally { setBusy(false) }
  }

  async function rejectStaff(req: any) {
    if (busy) return
    if (!confirm('Ye request Reject kar du?\n\nBhejne wale ki ghanti me khabar chali jayegi ki mana kar diya.')) return
    setBusy(true)
    try {
      const { error } = await supabase.from('staff_requests').update({ status: 'rejected', requester_seen: false }).eq('id', req.id)
      if (error) return alert(error.message)
      recordKar(req.shop_id, '❌ Naya Staff Reject', `${req.requested_email} - Bhejne wala: ${who(req.requested_by)}`)
      alert('❌ Request Reject kar di')
      load()
    } finally { setBusy(false) }
  }

  const total = approvals.length + staffRequests.length
    const guide: [string, string[]][] = [
    ['🔔 Ye Page Kya Hai', [
      'Ye page do roop me khulta hai. Owner khole toh ✅ Approval dikhega, jaha haan ya na hota hai. Manager ya Staff khole toh ✅ Meri Request dikhega, jaha uski bheji request ka haal dikhega. Manager khud approve nahi kar sakta.',
      'Owner ke page par upar laal dabba batata hai kitni request ruki hai. Hara dabba aaye toh koi request pending nahi hai.',
      'Manager aur Staff bada kaam khud nahi kar sakte. Dukaan Trash me bhejna, Staff hatana, naya Manager Staff jodna, saaman delete karna, kharid daam badalna aur kharid se neeche bechna, ye sab request banke yaha aayega.',
      'Har request me likha hoga kaunsi dukaan hai, kisne bheji hai, kab bheji hai aur Reason kya hai. Reason padh ke hi faisla karo.',
    ]],
    ['✅ Meri Request - Manager Aur Staff Ke Liye', [
      'Manager ya Staff Dashboard par ✅ Meri Request button dabaye, ya ghanti me aayi khabar dabaye, toh yahi page khulega.',
      'Upar peela dabba batayega kitni request Owner ke paas ruki hai. Hara dabba matlab koi pending nahi.',
      'Har request par haal likha hoga. ⏳ Owner ke faisle ka intezaar hai, ✅ Owner ne manzoor kar diya, ya ❌ Owner ne mana kar diya.',
      'Faisla hote hi Manager ke Dashboard ki ghanti me khabar aa jayegi, 30 second ke andar. Yaha aake dekh lene par ghanti se wo khabar hat jayegi.',
      'Mana ho jaye toh wahi kaam dobara karne par nayi request jayegi. Pehle Owner se poochh lo mana kyu kiya, warna phir mana hoga.',
      'Yaha pichhli 30 request dikhti hai, nayi upar.',
    ]],
    ['📦 Saaman Delete Aur 💰 Kharid Daam', [
      'Saaman delete wali request me bacha hua stock bhi likha aayega. Stock zyada bacha hai toh soch lo, maal pada hai aur delete ho raha hai.',
      'Kharid daam wali request me purana daam, naya daam aur bechne ka daam teeno dikhenge. Naya kharid daam bechne wale se zyada hai toh ghata hoga, mana kar do.',
    ]],
    ['🔴 Kharid Se Neeche Bechna', [
      'Manager ya Staff daam kharid se neeche kare, ya discount zyada de de, toh bill katega hi nahi. Request yaha aayegi, laal dabbe me graahak, saaman, bill, laagat aur ghata likha hoga.',
      'Maal purana hai, kharab hone wala hai, ya graahak bahut bada hai, toh ijazat de do. Warna mana kar do, Manager daam badha ke bill kaat lega.',
      'Approve karne se bill apne aap nahi katega. Manager ko 30 minute ke andar ek baar wahi bill dobara kaatna padega, tab katega. 30 minute nikal gaye toh ijazat khatam, phir se request bhejni padegi.',
      'Ijazat ki khabar Manager ki ghanti me turant jayegi, taaki use pata chal jaye aur 30 minute barbaad na ho.',
      'Ye ijazat ek hi baar chalegi. Dusra ghate wala bill kaatna hai toh phir request aayegi.',
      'Tum khud Owner ho, tum ghate me bech sakte ho. App tumse do baar poochhega aur ghata dikhayega, request nahi bhejega.',
      'Jis saaman ka kharid daam bhara hi nahi, uska ghata pakda nahi jayega. Isliye Stock page par har saaman ka kharid daam bharo.',
    ]],
    ['✅ Approve Aur ❌ Reject', [
      '✅ Approve Karo dabate hi wo kaam ho jayega. Har kaam par app pehle poochhega. Dukaan Trash me jayegi, udegi nahi, Owner Dashboard ke Trash se wapas aa sakti hai.',
      'Ghate wali request me Approve ka matlab sirf ijazat hai, bill Manager ko dobara kaatna padega.',
      '❌ Reject Karo dabane se request khatam ho jayegi aur wo kaam nahi hoga. Bhejne wale ki ghanti me khabar chali jayegi, par wajah nahi jayegi. Isliye use bata bhi dena ki kyu mana kiya.',
      'Koi request aisi aaye jise app samajh na paaye, toh Approve dabane par app rok dega aur bolega Manager se poochho. Aisi request ko Reject kar do.',
    ]],
    ['👔 Naya Manager Ya Staff', [
      'Naya Manager ya Staff jodne wali request me uska email likha hoga. Us bande ne pehle app me Signup kiya hona chahiye, warna app bolega pehle Signup karne bolo. Wo khud Owner hai ya pehle se kisi dukaan me hai toh app approve nahi karega.',
      'Wo banda pehle se dukaan me hai aur role badalna hai, toh Approve karte hi role badal jayega, do baar nahi judega.',
    ]],
    ['🔔 Ghanti Kaha Dikhti Hai', [
      'Dashboard ke kaale dabbe me 🔔 ghanti hai, ye dukaan wali ghanti hai. Owner ko usme Approval Pending dikhega, Manager Staff ko apni request ka faisla.',
      'Ghanti har 30 second me jaanchti hai. Dashboard khula rakha hai toh aadhe minute me khabar aa jayegi, refresh nahi karna padega.',
      'Upar Header wali ghanti alag hai, wo control wali hai sirf Owner aur Super Admin ke liye. Request ki khabar waha nahi aayegi.',
      'Wahi request My Shops page par bhi dikhti hai, dono jagah se approve kar sakte ho, nateeja ek hi hoga.',
    ]],
  ]
  let guideNo = 0

  if (myRole === 'manager' || myRole === 'staff') {
    const pendingWali = meriList.filter((r: any) => r.status === 'pending').length
    return (
      <div style={{ maxWidth: 700, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh', boxSizing: 'border-box' }}>
        <style>{`
          * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
          @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
          @keyframes bellRing { 0%,100%{transform:rotate(0)} 20%{transform:rotate(14deg)} 40%{transform:rotate(-12deg)} 60%{transform:rotate(8deg)} 80%{transform:rotate(-6deg)} }
          .anim { animation: fadeUp 0.4s ease both; }
          .bell { display:inline-block; animation: bellRing 1.4s ease-in-out infinite; }
          .card-hover { transition: all 0.25s ease; }
          .card-hover:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.13); }
        `}</style>
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>✅ Meri Request</h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Tumne jo request Owner ko bheji hai, unka haal yaha dikhega. Haan ya na Owner hi karega.</p>
        <div className="anim" style={{ background: pendingWali > 0 ? '#f59e0b' : '#16a34a', color: '#fff', padding: 16, borderRadius: 14, marginTop: 14, textAlign: 'center' }}>
          <h2 style={{ margin: 0 }}>{pendingWali > 0 ? <><span className="bell">🔔</span> {pendingWali} Request Owner ke paas ruki hai</> : '🎉 Koi Request Pending nahi hai'}</h2>
        </div>
        {loading && <p style={{ textAlign: 'center', color: '#64748b', marginTop: 20 }}>⏳ Load ho raha hai...</p>}
        {!loading && meriList.length === 0 && (
          <div className="anim card-hover" style={{ background: '#fff', padding: 30, borderRadius: 14, textAlign: 'center', marginTop: 14 }}>
            <div style={{ fontSize: 40 }}>📭</div>
            <h3 style={{ margin: '8px 0 4px' }}>Abhi Koi Request Nahi Bheji</h3>
            <p style={{ color: '#64748b', margin: 0, fontSize: 13 }}>Bada kaam karoge toh request apne aap Owner ke paas jayegi aur yaha dikhegi.</p>
          </div>
        )}
        {meriList.map((r: any) => (
          <div key={r.id} className="anim card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, borderLeft: `6px solid ${r.status === 'approved' ? '#16a34a' : r.status === 'rejected' ? '#dc2626' : '#f59e0b'}` }}>
            <b style={{ fontSize: 16 }}>{r.action_type ? actionLabel(r) : `👔 Naya ${r.requested_role === 'manager' ? 'Manager' : 'Staff'} - ${r.requested_email}`}</b>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 6, lineHeight: 1.7 }}>
              🏪 Dukaan: <b>{shopName(r.shop_id)}</b><br />
              🕐 Kab Bheji: {when(r.created_at)}
            </div>
            {ghateWali(r) && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 12px', borderRadius: 10, marginTop: 10, fontSize: 14, lineHeight: 1.75 }}>
                👤 Graahak: <b>{r.action_data?.graahak || 'Walk-in Customer'}</b><br />
                📦 {r.action_data?.saaman || ''}<br />
                Bill <b>₹{r.action_data?.bill_total ?? '?'}</b> • Ghata <b style={{ color: '#dc2626' }}>₹{r.action_data?.ghata ?? '?'}</b>
              </div>
            )}
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '10px 12px', borderRadius: 10, marginTop: 10, fontSize: 14 }}>
              <b>📝 Reason:</b> {r.action_data?.reason || r.reason || 'Reason nahi likha gaya'}
            </div>
            <div style={{ marginTop: 10, fontWeight: 'bold', fontSize: 15, color: r.status === 'approved' ? '#16a34a' : r.status === 'rejected' ? '#dc2626' : '#d97706' }}>
              {r.status === 'approved' ? '✅ Owner ne manzoor kar diya' : r.status === 'rejected' ? '❌ Owner ne mana kar diya' : '⏳ Owner ke faisle ka intezaar hai'}
            </div>
            {r.status === 'approved' && ghateWali(r) && (
              <div style={{ fontSize: 13, color: '#7f1d1d', marginTop: 4 }}>Ghate wali ijazat 30 minute aur ek bill ke liye hai. Wahi bill dobara kaato, is baar kat jayega.</div>
            )}
            {r.status === 'rejected' && (
              <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>Wajah yaha nahi likhi aati. Owner se poochh lo, fir dobara bhejo.</div>
            )}
          </div>
        ))}
      </div>
    )
  } 
      return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#eef2f7', minHeight: '100vh', boxSizing: 'border-box' }}>
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes slideUp { from {opacity:0; transform:translateY(24px)} to {opacity:1; transform:translateY(0)} }
        @keyframes bellRing { 0%,100%{transform:rotate(0)} 20%{transform:rotate(14deg)} 40%{transform:rotate(-12deg)} 60%{transform:rotate(8deg)} 80%{transform:rotate(-6deg)} }
        @keyframes pulseRed { 0%{box-shadow:0 0 0 0 rgba(220,38,38,0.4)} 100%{box-shadow:0 0 0 8px rgba(220,38,38,0)} }
        .anim { animation: fadeUp 0.4s ease both; }
        .slide-up { animation: slideUp 0.35s ease both; }
        .bell { display:inline-block; animation: bellRing 1.4s ease-in-out infinite; }
        .card-ghata { animation: pulseRed 1.5s ease-out infinite; }
        .card-hover { transition: all 0.25s ease; }
        .card-hover:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.13); }
        .btn-hover { transition: all 0.2s ease; cursor: pointer; }
        .btn-hover:hover { transform: translateY(-3px); filter: brightness(1.08); box-shadow: 0 12px 26px rgba(0,0,0,0.22); }
        .btn-hover:active { transform: scale(0.96); }
        .guide-head { font-weight:bold; font-size:15px; margin:18px 0 4px; }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition:all 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition:all 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>✅ Approval - Pending Request</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Manager aur Staff jo bhi bada kaam karna chahte hai, wo pehle yaha aayega. Approve karoge tabhi hoga. Faisla hote hi unki ghanti me khabar chali jayegi.</p>

      <div className="anim" style={{ background: total > 0 ? '#dc2626' : '#16a34a', color: '#fff', padding: 16, borderRadius: 14, marginTop: 14, textAlign: 'center' }}>
        <h2 style={{ margin: 0 }}>{total > 0 ? <><span className="bell">🔔</span> {total} Request Approval ke liye Ruki Hai</> : '🎉 Koi Approval Pending nahi hai'}</h2>
        {total > 0 && <p style={{ margin: '6px 0 0', fontSize: 12.5, opacity: 0.92 }}>{approvals.length} kaam wali • {staffRequests.length} naya Manager/Staff wali</p>}
      </div>

      {loading && <p style={{ textAlign: 'center', color: '#64748b', marginTop: 20 }}>⏳ Load ho raha hai...</p>}

      {approvals.map((a: any) => (
        <div key={a.id} className={`anim card-hover ${ghateWali(a) ? 'card-ghata' : ''}`} style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12, borderLeft: '6px solid #dc2626' }}>
          <b style={{ fontSize: 16 }}>{actionLabel(a)}</b>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 6, lineHeight: 1.7 }}>
            🏪 Dukaan: <b>{shopName(a.shop_id)}</b><br />
            👔 Request Bhejne Wala: <b>{who(a.requested_by)}</b>{people[a.requested_by]?.email ? ` (${people[a.requested_by].email})` : a.action_data?.requested_email ? ` (${a.action_data.requested_email})` : ''}<br />
            🕐 Kab Bheji: {when(a.created_at)}
          </div>
          {a.action_type === 'delete_product' && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 12px', borderRadius: 10, marginTop: 10, fontSize: 14, lineHeight: 1.7 }}>
              📦 {a.action_data?.product_name} • Bacha stock: <b>{a.action_data?.stock ?? '?'}</b>
              {a.action_data?.sell_price ? <> • Bechna ₹{a.action_data.sell_price}</> : null}
              {Number(a.action_data?.stock) > 0 && <div style={{ color: '#dc2626', fontWeight: 'bold' }}>⚠️ Stock bacha hai, delete karne par ye maal hisaab se hat jayega.</div>}
            </div>
          )}
          {a.action_type === 'change_buy_price' && (
            <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: '10px 12px', borderRadius: 10, marginTop: 10, fontSize: 14, lineHeight: 1.7 }}>
              💰 Kharid daam: <b>₹{a.action_data?.purana_buy_price || 'nahi bhara'}</b> ➡️ <b>₹{a.action_data?.naya_buy_price}</b>
              {a.action_data?.sell_price ? <> • Bechna ₹{a.action_data.sell_price}</> : null}
              {Number(a.action_data?.naya_buy_price) > Number(a.action_data?.sell_price || 0) && Number(a.action_data?.sell_price) > 0 && (
                <div style={{ color: '#dc2626', fontWeight: 'bold' }}>⚠️ Naya kharid daam bechne wale se zyada hai, har bikri par ghata hoga.</div>
              )}
            </div>
          )}
          {ghateWali(a) && (
            <div style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: '10px 12px', borderRadius: 10, marginTop: 10, fontSize: 14, lineHeight: 1.75 }}>
              👤 Graahak: <b>{a.action_data?.graahak || 'Walk-in Customer'}</b><br />
              📦 {a.action_data?.saaman || 'Saaman likha nahi hai'}<br />
              Bill <b>₹{a.action_data?.bill_total ?? '?'}</b> • Laagat <b>₹{a.action_data?.kul_laagat ?? '?'}</b> • <b style={{ color: '#dc2626' }}>Ghata ₹{a.action_data?.ghata ?? '?'}</b>
              <div style={{ fontSize: 12.5, color: '#7f1d1d', marginTop: 4 }}>Approve karne par {who(a.requested_by)} ko 30 minute ke andar ek baar bill kaatne ki ijazat milegi. Uski ghanti me khabar turant jayegi. Bill apne aap nahi katega, use dobara kaatna padega.</div>
            </div>
          )}
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '10px 12px', borderRadius: 10, marginTop: 10, fontSize: 14 }}>
            <b>📝 Reason:</b> {a.action_data?.reason || 'Reason nahi likha gaya'}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={() => approveAction(a)} disabled={busy} className="btn-hover" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : ghateWali(a) ? '✅ Ijazat Do' : '✅ Approve Karo'}</button>
            <button onClick={() => rejectAction(a)} disabled={busy} className="btn-hover" style={{ flex: 1, background: '#fee2e2', color: '#dc2626', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>❌ Reject Karo</button>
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
            <button onClick={() => rejectStaff(r)} disabled={busy} className="btn-hover" style={{ flex: 1, background: '#fee2e2', color: '#dc2626', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>❌ Reject Karo</button>
          </div>
        </div>
      ))}

      {!loading && total === 0 && (
        <div className="anim card-hover" style={{ background: '#fff', padding: 30, borderRadius: 14, textAlign: 'center', marginTop: 14 }}>
          <div style={{ fontSize: 40 }}>✅</div>
          <h3 style={{ margin: '8px 0 4px' }}>Sab Clear Hai</h3>
          <p style={{ color: '#64748b', margin: 0, fontSize: 13 }}>Manager ya Staff koi request bhejega toh yaha Reason ke saath dikhegi.</p>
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
            {guide.map(([head, steps]) => (
              <div key={head}>
                <div className="guide-head">{head}</div>
                {steps.map((t) => { guideNo++; return (
                  <div key={guideNo} className="guide-step">
                    <div className="guide-num">{guideNo}</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.65 }}>{t}</div>
                  </div>
                ) })}
              </div>
            ))}
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Paanch baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Reason padhe bina Approve mat karo.<br />
                2. Dukaan Trash me jati hai, udti nahi. Hamesha ke liye delete Owner Dashboard ke Trash se hota hai.<br />
                3. Saaman delete aur Staff hatana wapas nahi hota.<br />
                4. Ghate ki ijazat 30 minute aur ek bill ke liye hai. Bill Manager ko dobara kaatna padega.<br />
                5. Naya Manager ya Staff jodne se pehle pakka kar lo ki email usi bande ka hai.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
