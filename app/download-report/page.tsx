'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, checkFeature } from '../../lib/shop'

export default function DownloadReport() {
  const [ledger, setLedger] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [mode, setMode] = useState<'today' | 'yesterday' | 'month' | 'custom' | 'all'>('month')
  const [fromDate, setFromDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10))
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [shopName, setShopName] = useState('Rav Kirana Store')
  // ⭐ NAYA - Band Screen ke liye
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState<any>(null)

  async function load() {
    // ⭐ LEVEL 3 - Maintenance + Download Feature Check - URL se ghusne pe bhi band
    // ⭐ Band hai toh sirf Band wali screen, page nahi dikhega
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

  function getDateStr(offset: number) {
    const d = new Date(); d.setDate(d.getDate() + offset)
    return d.toISOString().slice(0, 10)
  }

  function isCashBill(r: any) { return r.type === 'jama' && (r.note || '').toLowerCase().includes('bill') }
  function isCreditBill(r: any) { return r.type === 'udhaar' && (r.note || '').toLowerCase().includes('bill') }
  function isBill(r: any) { return (r.note || '').toLowerCase().includes('bill') }
  function getTypeLabel(r: any) {
    if (isCashBill(r)) return 'Cash Sale'
    if (isCreditBill(r)) return 'Credit Sale'
    if (r.type === 'udhaar') return 'Other Udhaar'
    return 'Old Collection'
  }

  let start = fromDate, end = toDate
  if (mode === 'today') { start = getDateStr(0); end = getDateStr(0) }
  if (mode === 'yesterday') { start = getDateStr(-1); end = getDateStr(-1) }
  if (mode === 'month') { start = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10); end = getDateStr(0) }
  if (mode === 'all') { start = '2000-01-01'; end = '2999-12-31' }

  const rows = ledger.filter((x: any) => {
    const d = (x.created_at || '').slice(0, 10)
    return d >= start && d <= end
  })

  const cashSales = rows.filter((x: any) => isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const creditSales = rows.filter((x: any) => isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const otherUdhaar = rows.filter((x: any) => x.type === 'udhaar' && !isCreditBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const oldCollection = rows.filter((x: any) => x.type === 'jama' && !isCashBill(x)).reduce((a: number, b: any) => a + Number(b.amount), 0)
  const totalSales = cashSales + creditSales
  const totalUdhaar = creditSales + otherUdhaar
  const totalJama = cashSales + oldCollection
  const cashInHand = cashSales + oldCollection
  const billsCount = rows.filter((x: any) => isBill(x)).length

  const getCust = (id: string) => customers.find((c: any) => c.id === id)?.name || 'Walk-in Customer'

  function downloadCSV() {
    const header = ['Date', 'Time', 'Customer', 'Type', 'Amount', 'Note']
    const lines = rows.map((r: any) => {
      const d = new Date(r.created_at)
      return [d.toLocaleDateString('en-IN'), d.toLocaleTimeString('en-IN'), `"${getCust(r.customer_id)}"`, getTypeLabel(r), r.amount, `"${(r.note || '').replace(/"/g, '')}"`].join(',')
    })
    const summary = ['', '', '', '', '', '', `Cash Sales,${cashSales}`, `Credit Sales,${creditSales}`, `Total Sales,${totalSales}`, `Old Collection,${oldCollection}`, `Cash In Hand,${cashInHand}`, `Total Udhaar,${totalUdhaar}`, `Total Jama (Cash Sale + Old),${totalJama}`, `Bills,${billsCount}`]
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
    const text = `🧾 *${shopName.toUpperCase()} - REPORT*\n📅 ${start} to ${end}\n----------------------\n💵 Cash Sales: ₹${cashSales}\n🔴 Credit Sales: ₹${creditSales}\n*Total Sales: ₹${totalSales}*\n🟢 Old Collection: ₹${oldCollection} (Sale nahi)\n💰 Cash In Hand: ₹${cashInHand}\n🧾 Bills: ${billsCount} • Entries: ${rows.length}\n----------------------\nThank You 🙏`
    if (navigator.share) {
      try { await navigator.share({ title: `${shopName} Report`, text }); return } catch (e) { }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  async function shareCSVFile() {
    const header = ['Date', 'Customer', 'Type', 'Amount', 'Note']
    const lines = rows.map((r: any) => [new Date(r.created_at).toLocaleDateString('en-IN'), getCust(r.customer_id), getTypeLabel(r), r.amount, (r.note || '')].join(','))
    const csv = [header.join(','), ...lines].join('\n')
    const file = new File([csv], `Report-${start}-to-${end}.csv`, { type: 'text/csv' })
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ title: 'Report CSV', files: [file] }); return } catch (e) { }
    }
    downloadCSV()
  }

  const label = mode === 'all' ? 'All Time' : mode === 'month' ? 'This Month' : `${start} to ${end}`

  // ⭐ Check pura hone tak page mat dikhao
  if (checking) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: 44 }}>⏳</div><p>Check kar raha hu...</p></div>
      </div>
    )
  }

  // ⭐ Band hai toh sirf ye screen, page bilkul nahi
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
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .action-grid { grid-template-columns: repeat(4,1fr); } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } }
        @media print { body * { visibility: hidden; } .print-area, .print-area * { visibility: visible; } .print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; background: #fff; } .no-print { display: none !important; } }
      `}</style>

      <div className="no-print">
        <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
        <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📥 Download / Share Report - {shopName}</h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Sale vs Collection alag - CSV / PDF me bhi sahi aayega</p>

        <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={() => setMode('today')} className={`tab ${mode === 'today' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📅 Today</button>
          <button onClick={() => setMode('yesterday')} className={`tab ${mode === 'yesterday' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>⏪ Yesterday</button>
          <button onClick={() => setMode('month')} className={`tab ${mode === 'month' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>📆 This Month</button>
          <button onClick={() => setMode('custom')} className={`tab ${mode === 'custom' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>🗓️ Custom Range</button>
          <button onClick={() => setMode('all')} className={`tab ${mode === 'all' ? 'active' : ''}`} style={{ padding: '11px 16px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>♾️ All Time</button>
        </div>

        {mode === 'custom' && (
          <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>From: <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="input" /></label>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>To: <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="input" /></label>
          </div>
        )}

        <h2 style={{ margin: '16px 0 0', fontSize: 18 }}>🗓️ {label}</h2>

        <div className="top-stats">
          <div className="anim" style={{ background: '#fff', padding: 16, borderRadius: 14 }}><small style={{ color: '#64748b' }}>💵 Cash Sales</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{cashSales}</h2></div>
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
          <p style={{ margin: '4px 0', fontSize: 13 }}>Cash Sale ₹{cashSales} | Credit Sale ₹{creditSales} | Total Sales ₹{totalSales} | Old Collection ₹{oldCollection} | Cash In Hand ₹{cashInHand} | Bills {billsCount}</p>
        </div>
        <hr />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr style={{ background: '#f8fafc' }}><th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd' }}>Date</th><th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd' }}>Customer</th><th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd' }}>Type</th><th style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd' }}>Note</th><th style={{ textAlign: 'right', padding: 8, borderBottom: '1px solid #ddd' }}>Amount</th></tr></thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id}>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9' }}>{new Date(r.created_at).toLocaleDateString('en-IN')} {new Date(r.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9' }}>{getCust(r.customer_id)}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9', color: r.type === 'udhaar' ? '#dc2626' : isCashBill(r) ? '#16a34a' : '#0284c7', fontWeight: 'bold' }}>{getTypeLabel(r)}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9' }}>{r.note || ''}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #f1f5f9', textAlign: 'right' }}><b>₹{r.amount}</b></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} style={{ padding: 20, textAlign: 'center', color: '#94a3b8' }}>No entries in this date range</td></tr>}
          </tbody>
        </table>
        <p style={{ textAlign: 'center', fontSize: 11, color: '#94a3b8', marginTop: 10 }}>Generated from Bahi-Khata ERP • {shopName} • Cash Sale + Credit Sale = Total Sales, Old Collection is NOT Sale</p>
      </div>
    </div>
  )
}
