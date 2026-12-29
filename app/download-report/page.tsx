'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'
import { istDate, aajIST, mahinaIST, dikhaoTareekh, dikhaoTime } from '../../lib/ist'

export default function DownloadReport() {
  const [ledger, setLedger] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'month' | 'custom' | 'all'>('month')
  const [fromDate, setFromDate] = useState(() => mahinaIST() + '-01')
  const [toDate, setToDate] = useState(() => aajIST())
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

  async function load() {
    const chk: any = await checkFeature('download')
    if (!chk.allowed) {
      if (chk.reason === 'maintenance') { setBlocked({ title: '🛠️ Maintenance Mode', msg: chk.maintenance_msg || 'Abhi Update chal raha hai - 10 Min baad aao' }); setChecking(false); return }
      if (chk.reason === 'feature_off') { setBlocked({ title: '🔒 Download Band Hai', msg: 'Ye feature tumhare plan me band hai. Paid Plan me ye khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'expired') { setBlocked({ title: '⏰ Plan Khatam', msg: 'Tumhara plan khatam ho gaya hai. Renew karo toh sab khul jayega.' }); setChecking(false); return }
      if (chk.reason === 'blocked') { setBlocked({ title: '🚫 Account Block Hai', msg: 'Admin se contact karo.' }); setChecking(false); return }
      window.location.href = '/login'; return
    }
    setChecking(false)
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    const { data: l } = await supabase.from('ledger').select('*').eq('shop_id', shopId).order('created_at', { ascending: false })
    const { data: c } = await supabase.from('customers').select('*').eq('shop_id', shopId)
    const { data: p } = await supabase.from('products').select('*').eq('shop_id', shopId).order('name')
    setLedger(l || []); setCustomers(c || []); setProducts(p || [])
  }
  useEffect(() => { load() }, [])

  // ⭐ BADLA - Tareekh India ke hisaab se, angrezi time se nahi
  function getDateStr(offset: number) {
    const d = new Date(aajIST() + 'T12:00:00+05:30')
    d.setDate(d.getDate() + offset)
    return istDate(d)
  }

  const noteOf = (r: any) => String(r.note || '').toLowerCase()
  // ⭐ BADLA - Cash Bill se shuru ho toh cash, aage UPI likha ho tab bhi
  function isCashBill(r: any) { return r.type === 'jama' && noteOf(r).includes('cash bill') }
  function isUpiBill(r: any) { return r.type === 'jama' && noteOf(r).startsWith('upi bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && noteOf(r).includes('bill') }
  function isUpiJama(r: any) { return noteOf(r).startsWith('upi jama') }
  function isCancelReturn(r: any) { return noteOf(r).startsWith('cancel') || noteOf(r).startsWith('return') }
  function getTypeLabel(r: any) {
    if (noteOf(r).startsWith('return')) return 'Return'
    if (noteOf(r).startsWith('cancel')) return 'Cancel'
    if (isCashBill(r)) return 'Cash Sale'
    if (isUpiBill(r)) return 'UPI Sale'
    if (isCreditBill(r)) return 'Credit Sale'
    if (isUpiJama(r)) return 'UPI Jama'
    if (r.type === 'udhaar') return 'Other Udhaar'
    return 'Old Collection'
  }

  let start = fromDate, end = toDate
  if (mode === 'today') { start = getDateStr(0); end = getDateStr(0) }
  if (mode === 'yesterday') { start = getDateStr(-1); end = getDateStr(-1) }
  if (mode === 'month') { start = mahinaIST() + '-01'; end = getDateStr(0) }
  if (mode === 'all') { start = '2000-01-01'; end = '2999-12-31' }

  const rows = ledger.filter((x: any) => {
    const d = x.created_at ? istDate(x.created_at) : ''
    return d >= start && d <= end
  })

  const jod = (list: any[]) => list.reduce((a: number, b: any) => a + Number(b.amount), 0)
  const cashSales = jod(rows.filter(isCashBill))
  const upiSales = jod(rows.filter(isUpiBill))
  const creditSales = jod(rows.filter(isCreditBill))
  const ultaUdhaar = jod(rows.filter((x: any) => noteOf(x).startsWith('cancel jama') || noteOf(x).startsWith('return jama')))
  const otherUdhaar = jod(rows.filter((x: any) => x.type === 'udhaar' && !isCreditBill(x) && !isCancelReturn(x)))
  const jamaRows = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x) && !isUpiBill(x) && !isCancelReturn(x))
  const oldCollection = jod(jamaRows)
  // ⭐ BADLA - Galle me sirf Cash, UPI bank me jata hai
  const cashWasooli = jod(jamaRows.filter((x: any) => !noteOf(x).includes('upi')))
  const upiWasooli = jod(jamaRows.filter((x: any) => noteOf(x).includes('upi')))
    - jod(rows.filter((x: any) => noteOf(x).startsWith('cancel upi')))
  const totalSales = cashSales + upiSales + creditSales - ultaUdhaar
  const totalUdhaar = creditSales + otherUdhaar
  const totalJama = cashSales + oldCollection
  const cashInHand = cashSales + cashWasooli
  // ⭐ BADLA - Bill number se gino, Cash+UPI wala ek bill do baar nahi
  const billNoOf = (r: any) => { const m = String(r.note || '').match(/#?([A-Za-z]\d{4,})/); return m ? m[1].toLowerCase() : '' }
  const billSet = new Set<string>()
  let binaNumber = 0
  rows.filter((x: any) => isCashBill(x) || isUpiBill(x) || isCreditBill(x)).forEach((x: any) => {
    const b = billNoOf(x)
    if (b) billSet.add(b); else binaNumber++
  })
  const billsCount = billSet.size + binaNumber

  const getCust = (id: string) => customers.find((c: any) => c.id === id)?.name || 'Walk-in Customer'

  function downloadCSV() {
    const header = ['Date', 'Time', 'Customer', 'Type', 'Amount', 'Note']
    const lines = rows.map((r: any) => {
      return [dikhaoTareekh(r.created_at), dikhaoTime(r.created_at), `"${getCust(r.customer_id).replace(/"/g, '')}"`, getTypeLabel(r), r.amount, `"${(r.note || '').replace(/"/g, '')}"`].join(',')
    })
    const summary = ['', '', '', '', '', '', `Cash Sales,${cashSales}`, `UPI Sales,${upiSales}`, `Credit Sales,${creditSales}`, `Cancel/Return Udhaar,${-ultaUdhaar}`, `Total Sales,${totalSales}`, `Old Collection,${oldCollection}`, `UPI Wasooli,${upiWasooli}`, `Cash In Hand,${cashInHand}`, `Total Udhaar,${totalUdhaar}`, `Total Jama (Cash Sale + Old),${totalJama}`, `Bills,${billsCount}`]
    const csv = [header.join(','), ...lines, '', ...summary].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${shopName.replace(/\s+/g, '-')}-Report-${start}-to-${end}.csv`
    a.click(); URL.revokeObjectURL(url)
    alert('✅ CSV Downloaded!')
  }

  function printReport() { window.print() }

  async function shareReport() {
    const text = `🧾 *${shopName.toUpperCase()} - REPORT*\n📅 ${start} to ${end}\n----------------------\n💵 Cash Sales: ₹${cashSales}\n📱 UPI Sales: ₹${upiSales}\n🔴 Credit Sales: ₹${creditSales}${ultaUdhaar > 0 ? `\n↩️ Cancel/Return: -₹${ultaUdhaar}` : ''}\n*Total Sales: ₹${totalSales}*\n🟢 Old Collection: ₹${oldCollection} (Sale nahi)\n📱 UPI se Wasool: ₹${upiWasooli} (Bank me)\n💰 Cash In Hand: ₹${cashInHand}\n🧾 Bills: ${billsCount} • Entries: ${rows.length}\n----------------------\nThank You 🙏`
    if (navigator.share) {
      try { await navigator.share({ title: `${shopName} Report`, text }); return } catch (e) { }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  async function shareCSVFile() {
    const header = ['Date', 'Customer', 'Type', 'Amount', 'Note']
    const lines = rows.map((r: any) => [dikhaoTareekh(r.created_at), `"${getCust(r.customer_id).replace(/"/g, '')}"`, getTypeLabel(r), r.amount, `"${(r.note || '').replace(/"/g, '')}"`].join(','))
    const csv = [header.join(','), ...lines].join('\n')
    const file = new File([csv], `Report-${start}-to-${end}.csv`, { type: 'text/csv' })
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ title: 'Report CSV', files: [file] }); return } catch (e) { }
    }
    downloadCSV()
  }

  const label = mode === 'all' ? 'All Time' : mode === 'month' ? 'This Month' : `${start} to ${end}`

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
      </div>
    )
  }

  if (blocked) {
    return (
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
  }

  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        .anim { animation: fadeUp 0.4s ease; }
        .tab { transition: all 0.2s ease; cursor:pointer; } .tab.active { background:#0f172a !important; color:#fff !important; transform: scale(1.03); }
        .input { padding:11px; border-radius:10px; border:1px solid #ddd; font-size:14px; background:#fff; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .action-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:14px; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .action-grid { grid-template-columns: repeat(4,1fr); } .top-stats { grid-template-columns: repeat(5,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } }
        @media print { body * { visibility: hidden; } .print-area, .print-area * { visibility: visible; } .print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; } .no-print { display: none !important; } }
      `}</style>

      <div className="no-print">
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📥 Download / Share Report - {shopName}</h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Sale vs Collection alag - CSV / PDF me bhi sahi aayega. Din India ke time se gina jata hai.</p>

        <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={() => setMode('today')} className={`tab ${mode === 'today' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📅 Today</button>
          <button onClick={() => setMode('yesterday')} className={`tab ${mode === 'yesterday' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>⏪ Yesterday</button>
          <button onClick={() => setMode('month')} className={`tab ${mode === 'month' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📆 This Month</button>
          <button onClick={() => setMode('custom')} className={`tab ${mode === 'custom' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>🗓️ Custom Range</button>
          <button onClick={() => setMode('all')} className={`tab ${mode === 'all' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>♾️ All Time</button>
        </div>

        {mode === 'custom' && (
          <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>From: <input type="date" value={fromDate} max={aajIST()} onChange={e => setFromDate(e.target.value)} className="input" /></label>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>To: <input type="date" value={toDate} max={aajIST()} onChange={e => setToDate(e.target.value)} className="input" /></label>
            {fromDate > toDate && <small style={{ color: '#dc2626', fontWeight: 'bold' }}>⚠️ From wali tareekh To se aage hai, kuch nahi milega</small>}
          </div>
        )}

        <h2 style={{ margin: '16px 0 0', fontSize: 18 }}>🗓️ {label}</h2>

        <div className="top-stats">
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>💵 Cash Sales</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{cashSales}</h2></div>
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>📱 UPI Sales</small><h2 style={{ margin: '4px 0 0', color: '#0284c7' }}>₹{upiSales}</h2><small style={{ color: '#64748b' }}>UPI wasooli ₹{upiWasooli}</small></div>
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>🔴 Credit Sales</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>₹{creditSales}</h2></div>
          <div className="anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 16, borderRadius: 14 }}><small style={{ color: '#16a34a' }}>🟢 Old Collection</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{oldCollection}</h2><small style={{ color: '#64748b' }}>Sale nahi hai</small></div>
          <div className="anim" style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', color: '#fff', padding: 16, borderRadius: 14 }}><small style={{ opacity: 0.8 }}>Total Sales</small><h2 style={{ margin: '4px 0 0' }}>₹{totalSales}</h2><small style={{ opacity: 0.8 }}>Bills {billsCount} • Cash In Hand ₹{cashInHand}</small></div>
        </div>

        <div className="action-grid">
          <button onClick={downloadCSV} style={{ background: '#16a34a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>📥 Download CSV<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Excel me kholega</small></button>
          <button onClick={printReport} style={{ background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>🖨️ Print / PDF<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Save as PDF</small></button>
          <button onClick={shareReport} style={{ background: '#25D366', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>💬 Share Summary<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>WhatsApp / Any App</small></button>
          <button onClick={shareCSVFile} style={{ background: '#7c3aed', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>📤 Share CSV File<br /><small style={{ fontWeight: 'normal', opacity: 0.9 }}>Direct File Share</small></button>
        </div>
      </div>

      <div className="print-area" style={{ background: '#fff', padding: 16, borderRadius: 14, marginTop: 14 }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ margin: 0 }}>{shopName.toUpperCase()}</h2>
          <p style={{ margin: '4px 0', fontSize: 13, color: '#64748b' }}>Report: {label} ({start} to {end})</p>
          <p style={{ margin: '4px 0', fontSize: 13 }}>Cash Sale ₹{cashSales} | UPI Sale ₹{upiSales} | Credit Sale ₹{creditSales} | Total Sales ₹{totalSales} | Old Collection ₹{oldCollection} | UPI Wasooli ₹{upiWasooli} | Cash In Hand ₹{cashInHand} | Bills {billsCount}</p>
        </div>
        <hr />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ background: '#f8fafc' }}><th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd' }}>Date</th><th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd' }}>Customer</th><th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd' }}>Type</th><th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd' }}>Note</th><th style={{ textAlign: 'right', padding: 8, borderBottom: '1px solid #ddd' }}>Amount</th></tr></thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id}>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9' }}>{dikhaoTime(r.created_at)}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9' }}>{getCust(r.customer_id)}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9', color: r.type === 'udhaar' ? '#dc2626' : isCashBill(r) ? '#16a34a' : '#0284c7', fontWeight: 'bold' }}>{getTypeLabel(r)}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9' }}>{r.note || ''}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9', textAlign: 'right' }}><b>₹{r.amount}</b></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} style={{ padding: 20, textAlign: 'center', color: '#94a3b8' }}>No entries in this date range</td></tr>}
          </tbody>
        </table>
        <p style={{ textAlign: 'center', fontSize: 11, color: '#94a3b8', marginTop: 10 }}>Generated from Bahi-Khata ERP • {shopName} • Cash + UPI + Credit Sale = Total Sales, Old Collection is NOT Sale, UPI ka paisa Cash In Hand me nahi</p>
      </div>
    </div>
  )
}
