'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Home() {
  const [stats, setStats] = useState({ products: 0, customers: 0, udhaar: 0, jama: 0 })
  const [lowCount, setLowCount] = useState(0)
  const [lowNames, setLowNames] = useState<string[]>([])
  useEffect(() => {
    async function load() {
      const { data: pro } = await supabase.from('products').select('*')
      const { data: cus } = await supabase.from('customers').select('*')
      const { data: led } = await supabase.from('ledger').select('*')
      const udhaar = led?.filter((x:any)=>x.type==='udhaar').reduce((a:number,b:any)=>a+Number(b.amount),0) || 0
      const jama = led?.filter((x:any)=>x.type==='jama').reduce((a:number,b:any)=>a+Number(b.amount),0) || 0
      setStats({ products: pro?.length||0, customers: cus?.length||0, udhaar, jama })
      // Low Stock Count for Dashboard
      const lows = (pro || []).filter((p:any)=>Number(p.stock) <= 5)
      setLowCount(lows.length)
      setLowNames(lows.map((p:any)=>`${p.name} (${p.stock})`))
    }
    load()
  }, [])
  return (
    <div className="page-wrap">
      <style>{`
        * { box-sizing: border-box; }
        body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1200px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes slideDown { from {opacity:0; transform: translateY(-20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes fadeUp { from {opacity:0; transform: translateY(20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes pop { 0%{transform:scale(0.9)} 100%{transform:scale(1)} }
        @keyframes shine { 0%{background-position: -200% center} 100%{background-position: 200% center} }
        @keyframes floatBadge { 0%,100%{transform: translateY(0)} 50%{transform: translateY(-3px)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.5} }
        .header { animation: slideDown 0.6s ease; }
        .card { animation: fadeUp 0.6s ease; transition: all 0.25s ease; cursor:pointer; }
        .card:hover { transform: translateY(-4px) scale(1.02); box-shadow: 0 10px 25px rgba(0,0,0,0.15); }
        .btn { transition: all 0.2s ease; display:block; text-align:center; text-decoration:none; }
        .btn:hover { transform: translateY(-2px) scale(1.03); box-shadow: 0 8px 20px rgba(15,23,42,0.35); }
        .btn:active { transform: scale(0.97); }
        .menu-card { animation: pop 0.4s ease; transition: all 0.2s ease; }
        .menu-card:hover { transform: scale(1.01); }
        .dash-title { font-size: 22px; font-weight: 900; letter-spacing: 3px; margin: 14px 0 2px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a,#0f172a); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: shine 3s linear infinite; display: inline-block; }
        .dash-badge { display:inline-block; background:#16a34a; color:#fff; font-size:11px; font-weight:bold; padding:4px 10px; border-radius:20px; margin-left:8px; vertical-align:middle; animation: floatBadge 2s ease-in-out infinite; }
        .dash-line { height:3px; border-radius:10px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a); margin: 4px 0 12px; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .stats-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:6px; }
        .btn-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        @media (min-width: 768px) {
          .page-wrap { padding: 24px; }
          .header h1 { font-size: 34px !important; }
          .dash-title { font-size: 28px !important; letter-spacing: 5px; }
          .stats-grid { grid-template-columns: repeat(4, 1fr); gap: 14px; }
          .btn-grid { grid-template-columns: repeat(3, 1fr); gap: 14px; }
          .card h2 { font-size: 28px; }
          .btn { padding: 20px 6px !important; font-size: 15px !important; }
        }
        @media (min-width: 1024px) {
          .page-wrap { max-width: 1280px; padding: 32px; }
          .header { padding: 28px !important; }
          .stats-grid { gap: 16px; }
          .btn-grid { grid-template-columns: repeat(5, 1fr); gap: 14px; }
          .card { padding: 20px !important; }
          .menu-card { padding: 22px !important; }
        }
        @media (max-width: 360px) {
          .page-wrap { padding: 10px; }
          .dash-title { font-size: 18px !important; letter-spacing: 1px; }
          .stats-grid, .btn-grid { gap: 8px; }
        }
      `}</style>

      <div className="header" style={{background:'linear-gradient(135deg,#0f172a,#1e293b)',color:'#fff',padding:20,borderRadius:16,boxShadow:'0 10px 30px rgba(0,0,0,0.2)'}}>
        <h1 style={{margin:0,fontSize:26}}>📒 Bahi-Khata ERP</h1>
        <p style={{margin:'6px 0 0',opacity:0.8}}>Rav Kirana Store - Complete Shop ERP</p>
      </div>

      <div style={{textAlign:'center'}}>
        <span className="dash-title">✨ DASHBOARD ✨</span>
        <span className="dash-badge">● LIVE</span>
        <div className="dash-line"></div>
        <p style={{margin:'0 0 4px',fontSize:12,color:'#64748b',letterSpacing:1}}>👆 FULL SHOP ACCOUNT - IN ONE PLACE</p>
      </div>

      <div className="stats-grid">
        <a href="/products" style={{textDecoration:'none',color:'inherit'}}><div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>📦 Stock Items</small><h2 style={{margin:'4px 0 0'}}>{stats.products}</h2><small style={{color:'#0f172a',fontWeight:'bold'}}>Tap to View →</small></div></a>
        <a href="/customers" style={{textDecoration:'none',color:'inherit'}}><div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>👥 Customers</small><h2 style={{margin:'4px 0 0'}}>{stats.customers}</h2><small style={{color:'#0f172a',fontWeight:'bold'}}>Tap to View →</small></div></a>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>🔴 Total Credit</small><h2 style={{color:'red',margin:'4px 0 0'}}>₹{stats.udhaar}</h2></div>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>🟢 Total Received</small><h2 style={{color:'green',margin:'4px 0 0'}}>₹{stats.jama}</h2></div>
      </div>

      {/* LOW STOCK ALERT ON DASHBOARD - NEW */}
      {lowCount > 0 ? (
        <a href="/products" style={{textDecoration:'none'}}>
          <div className="menu-card" style={{background:'#fef2f2',border:'2px solid #dc2626',padding:14,borderRadius:12,marginTop:12}}>
            <b className="blink" style={{color:'#dc2626'}}>🔴 LOW STOCK ALERT - {lowCount} Items Need Restocking! Tap to View →</b>
            <div style={{fontSize:12,color:'#64748b',marginTop:4}}>{lowNames.slice(0,4).join(', ')}{lowNames.length>4?` +${lowNames.length-4} more`:''}</div>
          </div>
        </a>
      ) : (
        <div className="menu-card" style={{background:'#f0fdf4',border:'1px solid #bbf7d0',padding:12,borderRadius:12,marginTop:12}}>
          <b style={{color:'#16a34a'}}>✅ All Stock OK - No Low Stock</b>
        </div>
      )}

      {/* ALL BUTTONS - View Stock Added */}
      <div className="btn-grid">
        <a href="/products" className="btn" style={{background:'#0f172a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📦<br/>Add Stock</a>
        <a href="/products" className="btn" style={{background:'#0284c7',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📋<br/>View Stock List {lowCount>0?`(${lowCount} Low)`:''}</a>
        <a href="/customers" className="btn" style={{background:'#0f172a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>👥<br/>Add Customer</a>
        <a href="/billing" className="btn" style={{background:'#dc2626',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>🧾<br/>Billing</a>
        <a href="/ledger" className="btn" style={{background:'#16a34a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📒<br/>Credit Ledger</a>
        <a href="/reports" className="btn" style={{background:'#7c3aed',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📊<br/>Daily Report</a>
        <a href="/stock-report" className="btn" style={{background:'#ea580c',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📦<br/>Stock Report</a>
        <a href="/reminders" className="btn" style={{background:'#f59e0b',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>🔔<br/>Reminder</a>
        <a href="/download-report" className="btn" style={{background:'#0284c7',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📥<br/>Download Report</a>
        <a href="/profit" className="btn" style={{background:'#16a34a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>💰<br/>Monthly Profit</a>
      </div>

      <div className="menu-card" style={{background:'#fff',padding:14,borderRadius:12,marginTop:12}}>
        <h3 style={{margin:'0 0 8px'}}>🚀 Status</h3>
        <p style={{margin:0,lineHeight:1.8}}>✅ Dashboard - Done<br/>✅ Stock & Customers - Done<br/>✅ POS Billing - Done<br/>✅ Credit Ledger - Done<br/>✅ Daily Report - Done<br/>✅ Stock Report - Done<br/>✅ Reminder - Done<br/>✅ Download Report - Done<br/>✅ Monthly Profit - Done</p>
        <p style={{margin:'8px 0 0',fontSize:13,color:'#64748b'}}>Live Data is coming from Supabase, means Connection is OK!</p>
      </div>
    </div>
  )
}
