'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature, getEffectiveOwnerId } from '../../lib/shop'
import { logActivity } from '../../lib/activity'

const isDrawing = (c: string) => (c || '').toLowerCase().includes('drawing')
const isPurchase = (c: string) => (c || '').toLowerCase().includes('purchase')
// ⭐ NAYA - UPI se diya paisa naam/note ke nishan se pehchano
const upiSeDiyaKharcha = (t: string) => /\(upi\)\s*$/i.test((t || '').trim()) || /\bupi\b/i.test(t || '')
const upiSeDiyaSupplier = (n: string) => /\[pay:upi\]/i.test(n || '') || /\(upi\)/i.test(n || '')

function aajIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
function dinIST(x: any) {
  if (!x?.created_at) return ''
  const d = new Date(x.created_at)
  if (isNaN(d.getTime())) return String(x.created_at).slice(0, 10)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export default function CashMilan() {
  const [shopName, setShopName] = useState('My Shop')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)
  const [date, setDate] = useState(() => aajIST())
  const [ledger, setLedger] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [purchases, setPurchases] = useState<any[]>([])
  const [payments, setPayments] = useState<any[]>([])
  const [past, setPast] = useState<any[]>([])
  const [opening, setOpening] = useState('')
  const openingHaathSe = useRef(false)
  const [counted, setCounted] = useState('')
  const [upiDiya, setUpiDiya] = useState('')
  const [note, setNote] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const [busy, setBusy] = useState(false)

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
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: e } = await supabase.from('expenses').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: p } = await supabase.from('purchases').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: pay } = await supabase.from('supplier_payments').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: dc } = await supabase.from('day_close').select('*').eq('shop_id', shopId).order('close_date', { ascending: false })
    setLedger(l || []); setExpenses(e || []); setPurchases(p || []); setPayments(pay || []); setPast(dc || [])
  }
  useEffect(() => { load() }, [])

  useEffect(() => {
    if (openingHaathSe.current) return
    const aajSaveWala = past.find((x: any) => x.close_date === date)
    if (aajSaveWala) { setOpening(String(aajSaveWala.opening_cash ?? '')); return }
    const pichhla = past.filter((x: any) => x.close_date < date).sort((a: any, b: any) => String(b.close_date).localeCompare(String(a.close_date)))[0]
    if (pichhla) setOpening(String(pichhla.counted_cash ?? ''))
  }, [date, past])

  const din = (x: any) => dinIST(x) === date
  const noteOf = (x: any) => (x.note || '').toLowerCase()
  const isUpiBill = (x: any) => x.type === 'jama' && noteOf(x).startsWith('upi bill')
  const isCashBill = (x: any) => x.type === 'jama' && noteOf(x).includes('cash bill')
  const isCreditBill = (x: any) => x.type === 'udhaar' && noteOf(x).includes('bill')
  const isUpi = (x: any) => noteOf(x).startsWith('upi jama')
  const isReturn = (x: any) => noteOf(x).startsWith('return')
  const isCancel = (x: any) => noteOf(x).startsWith('cancel')
  const isManualUpi = (x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x) && !isUpi(x) && !isReturn(x) && !isCancel(x) && noteOf(x).includes('upi')

  const aajLedger = ledger.filter(din)
  const cashBikri = aajLedger.filter(isCashBill).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const upiBillBikri = aajLedger.filter(isUpiBill).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const creditBikri = aajLedger.filter(isCreditBill).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const cancelCredit = aajLedger.filter((x: any) => noteOf(x).startsWith('cancel jama')).reduce((a: number, b: any) => a + Number(b.amount), 0)
  // ⭐ BADLA - Return aur Cancel me wapas gaya cash galle se ghatega.
  // Pehle ye ghat hi nahi raha tha, galla zyada dikhta tha.
  const ultaCash = aajLedger.filter((x: any) => (isReturn(x) || isCancel(x)) && Number(x.amount) < 0).reduce((a: number, b: any) => a + Math.abs(Number(b.amount)), 0)
  const returnUdhaar = aajLedger.filter((x: any) => noteOf(x).startsWith('return jama')).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const udhaarJama = aajLedger.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x) && !isUpi(x) && !isReturn(x) && !isCancel(x) && !isManualUpi(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const cancelUpi = aajLedger.filter((x: any) => noteOf(x).startsWith('cancel upi')).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const upiAaya = aajLedger.filter(isUpi).reduce((a: number, b: any) => a + Number(b.amount), 0)
    + upiBillBikri
    + aajLedger.filter(isManualUpi).reduce((a: number, b: any) => a + Number(b.amount), 0)
    - cancelUpi
  const udhaarGaya = aajLedger.filter((x: any) => x.type === 'udhaar' && !isCancel(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const kulBikri = cashBikri + creditBikri + upiBillBikri - cancelCredit - returnUdhaar

  const aajExp = expenses.filter(din)
  const kharcha = aajExp.filter((x: any) => !isPurchase(x.category) && !isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const drawing = aajExp.filter((x: any) => isDrawing(x.category)).reduce((a: number, b: any) => a + Number(b.amount), 0)

  const supplierDiya =
    purchases.filter(din).reduce((a: number, b: any) => a + Number(b.paid || 0), 0) +
    payments.filter(din).reduce((a: number, b: any) => a + Number(b.amount), 0)

  // ⭐ NAYA - UPI se diya paisa apne aap, haath se likhna nahi padega
  const upiKharchaAuto = aajExp.filter((x: any) => !isPurchase(x.category) && upiSeDiyaKharcha(x.title)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const upiSupplierAuto =
    purchases.filter((x: any) => din(x) && upiSeDiyaSupplier(x.note)).reduce((a: number, b: any) => a + Number(b.paid || 0), 0) +
    payments.filter((x: any) => din(x) && upiSeDiyaSupplier(x.note)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const upiAuto = upiKharchaAuto + upiSupplierAuto

  const openingCash = Number(opening) || 0
  const upiHaathSe = Number(upiDiya) || 0
  const upiSeDiya = upiAuto + upiHaathSe
  const expected = openingCash + cashBikri - ultaCash + udhaarJama - kharcha - drawing - supplierDiya + upiSeDiya
  const countedCash = counted === '' ? null : Number(counted) || 0
  const diff = countedCash === null ? null : countedCash - expected

  const aajSave = past.find((x: any) => x.close_date === date)

  async function saveCashMilan() {
    if (busy) return
    if (counted === '') return alert('Pehle galla gin ke likho kitna nikla')
    if (date > aajIST()) return alert('⚠️ Tareekh aane wale din ki hai, us din ka galla abhi kaise milega')
    if (openingCash < 0 || (countedCash || 0) < 0 || upiHaathSe < 0) return alert('⚠️ Rakam 0 se kam mat likho')
    if (upiSeDiya > kharcha + drawing + supplierDiya) return alert(`⚠️ UPI se diya ₹${upiSeDiya.toLocaleString('en-IN')} likha hai, par aaj kharcha, drawing aur supplier milake hi ₹${(kharcha + drawing + supplierDiya).toLocaleString('en-IN')} hai.\n\nUPI wali rakam isse zyada nahi ho sakti, warna galla galat milega.`)
    setBusy(true)
    try {
      const shopId = getCurrentShopId()
      const ownerId = await getEffectiveOwnerId()
      const { error } = await supabase.from('day_close').upsert([{
        shop_id: shopId, owner_id: ownerId, close_date: date,
        opening_cash: openingCash, expected_cash: expected,
        counted_cash: countedCash, diff, note: note.trim() || null,
      }], { onConflict: 'shop_id,close_date' })
      if (error) return alert(error.message)
      await logActivity('Cash Milan Kiya', `${date} - Hona chahiye ₹${expected} - Nikla ₹${countedCash} - Fark ₹${diff}`)
      alert(diff === 0 ? '✅ Galla mil gaya, ek rupaye ka fark nahi' : diff! > 0 ? `🟢 ₹${diff} zyada nikla` : `🔴 ₹${Math.abs(diff!)} kam nikla`)
      load()
    } finally { setBusy(false) }
  }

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

  const line = (label: string, amt: number, rang = '#0f172a', nishan = '') => (
    <div className="row-hover" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '9px 8px', borderBottom: '1px solid #f1f5f9', fontSize: 14, borderRadius: 8 }}>
      <span>{label}</span>
      <b style={{ color: rang, flexShrink: 0 }}>{nishan}₹{Math.abs(amt).toLocaleString('en-IN')}</b>
    </div>
  )

  return (
    <div className="d-page">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .d-page { width:100%; max-width:1280px; margin:0 auto; padding:16px; padding-bottom:90px; font-family:system-ui; }
        .d-input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; background:#fff; transition:all 0.2s ease; }
        .d-input:hover { border-color:#94a3b8; }
        .d-input:focus { outline:none; border-color:#16a34a; box-shadow:0 0 0 3px rgba(22,163,74,0.18); transform:translateY(-1px); }
        .d-layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:14px; align-items:start; }
        .form-2 { display:grid; grid-template-columns:1fr; gap:8px; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes slideUp { from {opacity:0; transform:translateY(24px)} to {opacity:1; transform:translateY(0)} }
        @keyframes floaty { 0%,100% {transform:translateY(0)} 50% {transform:translateY(-6px)} }
        @keyframes popIn { 0% {opacity:0; transform:scale(0.92)} 100% {opacity:1; transform:scale(1)} }
        .anim { animation:fadeUp 0.4s ease both; }
        .anim-1 { animation-delay:0.05s } .anim-2 { animation-delay:0.12s } .anim-3 { animation-delay:0.19s }
        .slide-up { animation:slideUp 0.35s ease both; }
        .pop-in { animation:popIn 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }
        .floaty { display:inline-block; animation:floaty 3s ease-in-out infinite; }
        .btn-hover { transition:all 0.2s ease; cursor:pointer; }
        .btn-hover:hover { transform:translateY(-3px); filter:brightness(1.08); box-shadow:0 12px 26px rgba(0,0,0,0.22); }
        .btn-hover:active { transform:scale(0.96); }
        .card-hover { transition:all 0.25s ease; }
        .card-hover:hover { transform:translateY(-3px); box-shadow:0 14px 30px rgba(15,23,42,0.13); }
        .row-hover { transition:all 0.2s ease; }
        .row-hover:hover { background:#f8fafc; transform:translateX(3px); }
        .back-link { transition:all 0.2s ease; display:inline-block; }
        .back-link:hover { transform:translateX(-3px); color:#16a34a !important; }
        .guide-step { display:flex; gap:12px; padding:12px 0; border-bottom:1px dashed #e2e8f0; transition:all 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { flex-shrink:0; width:30px; height:30px; border-radius:50%; background:#0f172a; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:14px; transition:all 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
        @media (min-width:600px){ .form-2{grid-template-columns:1fr 1fr} }
        @media (min-width:768px){ .d-page{padding:24px;padding-bottom:90px} }
        @media (min-width:1024px){ .d-page{padding:28px 32px} .d-layout{grid-template-columns:1fr 420px;gap:20px} }
      `}</style>

      <div className="anim">
        <a href="/" className="back-link" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}><span className="floaty">💵</span> Cash Milan - {shopName}</h1>
            <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Raat ko galla gin ke milao. Kam nikla toh yahi pakda jayega.</p>
          </div>
          <input type="date" value={date} max={aajIST()} onChange={e => { openingHaathSe.current = false; setDate(e.target.value) }} className="d-input" style={{ width: 'auto' }} />
        </div>
      </div>

      {aajSave && (
        <div className="anim anim-1" style={{ background: Number(aajSave.diff) === 0 ? '#f0fdf4' : Number(aajSave.diff) > 0 ? '#fffbeb' : '#fef2f2', border: `1px solid ${Number(aajSave.diff) === 0 ? '#bbf7d0' : Number(aajSave.diff) > 0 ? '#fde68a' : '#fecaca'}`, padding: 12, borderRadius: 12, marginTop: 12, fontSize: 13.5, lineHeight: 1.7 }}>
          ✅ Is din ka Cash Milan pehle se save hai. Hona chahiye tha <b>₹{Number(aajSave.expected_cash).toLocaleString('en-IN')}</b>, nikla <b>₹{Number(aajSave.counted_cash).toLocaleString('en-IN')}</b>, fark <b style={{ color: Number(aajSave.diff) < 0 ? '#dc2626' : '#16a34a' }}>₹{Number(aajSave.diff).toLocaleString('en-IN')}</b>
          {aajSave.note ? <><br />📝 {aajSave.note}</> : null}
          <br /><small style={{ color: '#64748b' }}>Dobara save karoge toh purana badal jayega.</small>
        </div>
      )}

      <div className="d-layout">
        <div className="anim anim-2 card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
          <h3 style={{ margin: '0 0 6px' }}>🧮 Aaj Ka Hisaab</h3>
          <p style={{ margin: '0 0 10px', fontSize: 12, color: '#64748b' }}>{new Date(date + 'T12:00:00+05:30').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>

          {line('🌅 Subah galle me tha', openingCash, '#64748b', '+ ')}
          {line('💵 Cash bill se aaya', cashBikri, '#16a34a', '+ ')}
          {ultaCash > 0 && line('↩️ Return / Cancel me cash wapas gaya', ultaCash, '#ea580c', '- ')}
          {line('🟢 Purana udhaar cash me aaya', udhaarJama, '#16a34a', '+ ')}
          {line('💸 Kharcha gaya', kharcha, '#dc2626', '- ')}
          {line('🚚 Supplier ko diya', supplierDiya, '#dc2626', '- ')}
          {line('🏠 Ghar ke liye nikala', drawing, '#92400e', '- ')}
          {upiSeDiya > 0 && line('📷 Inme se UPI se diya (galle se nahi gaya)', upiSeDiya, '#7c3aed', '+ ')}

          <div className="pop-in" style={{ background: '#0f172a', color: '#fff', padding: 16, borderRadius: 12, marginTop: 14, textAlign: 'center' }}>
            <small style={{ opacity: 0.8 }}>Galle me hona chahiye</small>
            <div style={{ fontSize: 32, fontWeight: 'bold' }}>₹{expected.toLocaleString('en-IN')}</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10, marginTop: 12 }}>
            <div className="card-hover" style={{ background: '#f5f3ff', padding: 12, borderRadius: 12 }}>
              <small style={{ color: '#64748b' }}>📷 UPI se aaya (bank me)</small>
              <div style={{ fontSize: 18, fontWeight: 'bold', color: '#7c3aed' }}>₹{upiAaya.toLocaleString('en-IN')}</div>
            </div>
            <div className="card-hover" style={{ background: '#fef2f2', padding: 12, borderRadius: 12 }}>
              <small style={{ color: '#64748b' }}>🔴 Aaj udhaar gaya</small>
              <div style={{ fontSize: 18, fontWeight: 'bold', color: '#dc2626' }}>₹{udhaarGaya.toLocaleString('en-IN')}</div>
            </div>
            <div className="card-hover" style={{ background: '#f0fdf4', padding: 12, borderRadius: 12 }}>
              <small style={{ color: '#64748b' }}>🧾 Kul bikri cash + udhaar + UPI</small>
              <div style={{ fontSize: 18, fontWeight: 'bold', color: '#16a34a' }}>₹{kulBikri.toLocaleString('en-IN')}</div>
            </div>
          </div>
        </div>

        <div>
          <div className="anim anim-3 card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14 }}>
            <h3 style={{ margin: '0 0 12px' }}>💵 Cash Milan Karo</h3>
            <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', marginBottom: 6 }}>🌅 Subah galle me kitna tha?</label>
            <input type="number" placeholder="Ex: 1000" value={opening} onChange={e => { openingHaathSe.current = true; setOpening(e.target.value) }} className="d-input" />
            <small style={{ color: '#64748b', fontSize: 12, lineHeight: 1.6, display: 'block', marginTop: 6 }}>Pichhle milaan me jitna gina tha, wo apne aap aa jayega. Alag rakha tha toh badal do.</small>

            <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: 12, borderRadius: 10, marginTop: 12 }}>
              <b style={{ fontSize: 13, color: '#5b21b6' }}>📷 UPI se diya: ₹{upiAuto.toLocaleString('en-IN')} (apne aap)</b>
              <small style={{ color: '#64748b', fontSize: 12, lineHeight: 1.6, display: 'block', marginTop: 4 }}>
                Kharcha ₹{upiKharchaAuto.toLocaleString('en-IN')} + Supplier ₹{upiSupplierAuto.toLocaleString('en-IN')}. Ye app ne khud gin liya hai, galla kam nahi dikhega.
              </small>
            </div>
            <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', margin: '12px 0 6px' }}>📷 Iske alawa UPI se aur diya tha?</label>
            <input type="number" placeholder="Khaali chhodo, sirf purani entry ke liye" value={upiDiya} onChange={e => setUpiDiya(e.target.value)} className="d-input" />
            <small style={{ color: '#64748b', fontSize: 12, lineHeight: 1.6, display: 'block', marginTop: 6 }}>Sirf tab likho jab kharcha ya supplier ka paisa UPI se diya ho par app me Cash likha gaya ho.</small>

            <label style={{ fontSize: 13, fontWeight: 'bold', display: 'block', margin: '14px 0 6px' }}>💰 Gin ke batao, galle me kitna nikla?</label>
            <input type="number" placeholder="Gin ke likho" value={counted} onChange={e => setCounted(e.target.value)} className="d-input" style={{ fontSize: 18, fontWeight: 'bold', textAlign: 'center' }} />

            {diff !== null && (
              <div className="slide-up" style={{ background: diff === 0 ? '#f0fdf4' : diff > 0 ? '#fffbeb' : '#fef2f2', border: `1px solid ${diff === 0 ? '#bbf7d0' : diff > 0 ? '#fde68a' : '#fecaca'}`, padding: 14, borderRadius: 12, marginTop: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 26 }}>{diff === 0 ? '✅' : diff > 0 ? '🟢' : '🔴'}</div>
                <b style={{ fontSize: 17, color: diff === 0 ? '#166534' : diff > 0 ? '#92400e' : '#dc2626' }}>
                  {diff === 0 ? 'Galla mil gaya, ek rupaye ka fark nahi' : diff > 0 ? `₹${diff.toLocaleString('en-IN')} zyada nikla` : `₹${Math.abs(diff).toLocaleString('en-IN')} kam nikla`}
                </b>
                <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 4, lineHeight: 1.6 }}>
                  {diff === 0 ? 'Hisaab bilkul sahi hai' : diff > 0 ? 'Koi bill kaatna reh gaya hoga, ya kharcha likhna bhool gaye' : 'Koi kharcha likhna reh gaya, ya bill galat kata, ya paisa idhar udhar hua'}
                </div>
              </div>
            )}

            <input placeholder="Note - Fark kyu aaya? (agar pata hai)" value={note} onChange={e => setNote(e.target.value)} className="d-input" style={{ marginTop: 12 }} />
            <button onClick={saveCashMilan} disabled={busy} className="btn-hover" style={{ width: '100%', marginTop: 12, background: '#0f172a', color: '#fff', padding: 15, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15, opacity: busy ? 0.6 : 1 }}>
              {busy ? '⏳ Ruko, save ho raha hai...' : '💵 Cash Milan Save Karo'}
            </button>
          </div>

          <div className="anim anim-3 card-hover" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 12 }}>
            <h3 style={{ margin: '0 0 10px' }}>📜 Pichhle Dinon Ka Cash Milan</h3>
            {past.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>Abhi ek bhi din ka Cash Milan nahi kiya.</p>}
            {past.slice(0, 30).map((p: any) => (
              <div key={p.id} className="row-hover" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '9px 8px', borderBottom: '1px solid #f1f5f9', borderRadius: 8, fontSize: 13 }}>
                <span>
                  <b>{new Date(p.close_date + 'T12:00:00+05:30').toLocaleDateString('en-IN')}</b>
                  <br /><small style={{ color: '#64748b' }}>Hona chahiye ₹{Number(p.expected_cash).toLocaleString('en-IN')} • Nikla ₹{Number(p.counted_cash).toLocaleString('en-IN')}{p.note ? ` • ${p.note}` : ''}</small>
                </span>
                <b style={{ color: Number(p.diff) === 0 ? '#16a34a' : Number(p.diff) > 0 ? '#92400e' : '#dc2626', flexShrink: 0 }}>
                  {Number(p.diff) === 0 ? '✅ Mila' : Number(p.diff) > 0 ? `+₹${Number(p.diff).toLocaleString('en-IN')}` : `-₹${Math.abs(Number(p.diff)).toLocaleString('en-IN')}`}
                </b>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="anim anim-3 card-hover" style={{ background: '#fff', border: '1px solid #e2e8f0', padding: 16, borderRadius: 14, marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}>📖 Cash Milan Ka User Guide</b>
          <button onClick={() => setShowGuide(!showGuide)} className="btn-hover" style={{ padding: '8px 14px', borderRadius: 20, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12 }}>
            {showGuide ? '🙈 Guide Band Karo' : '👁️ Guide Padho'}
          </button>
        </div>
        {showGuide && (
          <div className="slide-up" style={{ marginTop: 4 }}>
            <div className="guide-step"><div className="guide-num">1</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Raat ko dukaan band karte time ye page kholo. Upar tareekh aaj ki hogi, purana din dekhna hai toh tareekh badal do. Din India ke time se gina jata hai, raat 12 baje ke baad ka bill naye din me jayega.</div></div>
            <div className="guide-step"><div className="guide-num">2</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>🌅 Subah galle me kitna tha</b> wo pichhle milaan se apne aap aa jayega. Alag rakha tha toh badal do.</div></div>
            <div className="guide-step"><div className="guide-num">3</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Baaki hisaab app khud nikaal dega: cash bikri, purana udhaar jo cash me aaya, kharcha, supplier ko diya, ghar ke liye nikala. Neeche kaale dabbe me likha aayega <b>galle me kitna hona chahiye</b>.</div></div>
            <div className="guide-step"><div className="guide-num">4</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Ab galla <b>gin ke</b> likho kitna nikla. Turant bata dega mila, zyada nikla ya kam nikla.</div></div>
            <div className="guide-step"><div className="guide-num">5</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>Zyada nikla</b> matlab koi bill kaatna reh gaya ya kharcha likhna bhool gaye. <b>Kam nikla</b> matlab kharcha likhna reh gaya, bill galat kata, ya paisa idhar udhar hua. Roz kam nikle toh wahi se pakda jayega.</div></div>
            <div className="guide-step"><div className="guide-num">6</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>UPI wala paisa galle me nahi aata</b>, wo bank me jata hai, isliye hisaab me nahi gina gaya. Cash+UPI wale bill ka cash hissa galle me gina jayega, UPI hissa bank me. Ledger se purana udhaar UPI me liya hai toh note me <b>UPI</b> likh dena, warna app use cash maan lega.</div></div>
            <div className="guide-step"><div className="guide-num">7</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Kharcha ya supplier ko <b>UPI se</b> diya hai toh wo app <b>apne aap gin lega</b>, baingani dabbe me dikh jayega. Haath se likhne wala khana sirf purani entry ke liye hai jisme Cash galti se likha gaya ho.</div></div>
            <div className="guide-step"><div className="guide-num">8</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}><b>💵 Cash Milan Save Karo</b> dabane se us din ka milaan save ho jayega. Neeche pichhle dinon ki list dikhegi, kis din kitna fark aaya tha.</div></div>
            <div className="guide-step"><div className="guide-num">9</div><div style={{ fontSize: 13.5, lineHeight: 1.65 }}>Bill <b>cancel</b> hua hai ya maal <b>return</b> me cash wapas gaya hai toh wo apne aap ghat jayega. Cancel wale udhaar bill ka paisa cash aaya nahi mana jayega, kyunki haath me kuch aaya hi nahi tha.</div></div>
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
              <b style={{ fontSize: 14 }}>⚠️ Do baat yaad rakho</b>
              <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
                1. Galla tabhi milega jab har bill, har kharcha aur supplier ko diya paisa likha ho. Ek bhi reh gaya toh fark aayega.<br />
                2. Fark aana buri baat nahi hai, fark chhupana buri baat hai. Note me likh do kyu aaya.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
