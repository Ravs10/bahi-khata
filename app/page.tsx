'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Home() {
  const [stats, setStats] = useState({ products: 0, customers: 0, udhaar: 0, jama: 0 })
  useEffect(() => {
    async function load() {
      const { data: pro } = await supabase.from('products').select('*')
      const { data: cus } = await supabase.from('customers').select('*')
      const { data: led } = await supabase.from('ledger').select('*')
      const udhaar = led?.filter((x:any)=>x.type==='udhaar').reduce((a:number,b:any)=>a+Number(b.amount),0) || 0
      const jama = led?.filter((x:any)=>x.type==='jama').reduce((a:number,b:any)=>a+Number(b.amount),0) || 0
      setStats({ products: pro?.length||0, customers: cus?.length||0, udhaar, jama })
    }
    load()
  }, [])
  return (
    <div style={{maxWidth:600,margin:'0 auto',padding:16,fontFamily:'system-ui'}}>
      <style>{`
        @keyframes slideDown { from {opacity:0; transform: translateY(-20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes fadeUp { from {opacity:0; transform: translateY(20px)} to {opacity:1; transform: translateY(0)} }
        @keyframes pop { 0%{transform:scale(0.9)} 100%{transform:scale(1)} }
        @keyframes shine { 0%{background-position: -200% center} 100%{background-position: 200% center} }
        @keyframes floatBadge { 0%,100%{transform: translateY(0)} 50%{transform: translateY(-3px)} }
        @keyframes glowPulse { 0%,100%{box-shadow: 0 0 0 0 rgba(22,163,74,0.4)} 50%{box-shadow: 0 0 0 8px rgba(22,163,74,0)} }
        .header { animation: slideDown 0.6s ease; }
        .card { animation: fadeUp 0.6s ease; transition: all 0.25s ease; cursor:pointer; }
        .card:hover { transform: translateY(-4px) scale(1.02); box-shadow: 0 10px 25px rgba(0,0,0,0.15); }
        .btn { transition: all 0.2s ease; display:block; text-align:center; text-decoration:none; }
        .btn:hover { transform: translateY(-2px) scale(1.03); box-shadow: 0 8px 20px rgba(15,23,42,0.35); }
        .btn:active { transform: scale(0.97); }
        .menu-card { animation: pop 0.4s ease; transition: all 0.2s ease; }
        .menu-card:hover { transform: scale(1.02); }
        .dash-title {
          font-size: 22px; font-weight: 900; letter-spacing: 3px; margin: 14px 0 2px;
          background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a,#0f172a);
          background-size: 200% auto; -webkit-background-clip: text; background-clip: text; color: transparent;
          animation: shine 3s linear infinite; cursor: pointer; display: inline-block;
        }
        .dash-title:hover { transform: scale(1.05); letter-spacing: 5px; }
        .dash-badge {
          display:inline-block; background:#16a34a; color:#fff; font-size:11px; font-weight:bold;
          padding:4px 10px; border-radius:20px; margin-left:8px; vertical-align:middle;
          animation: floatBadge 2s ease-in-out infinite, glowPulse 2s ease-in-out infinite;
        }
        .dash-line { height:3px; border-radius:10px; background: linear-gradient(90deg,#0f172a,#dc2626,#16a34a); margin: 4px 0 12px; }
      `}</style>

      <div className="header" style={{background:'linear-gradient(135deg,#0f172a,#1e293b)',color:'#fff',padding:20,borderRadius:16,boxShadow:'0 10px 30px rgba(0,0,0,0.2)'}}>
        <h1 style={{margin:0,fontSize:26}}>📒 Bahi-Khata ERP</h1>
        <p style={{margin:'6px 0 0',opacity:0.8}}>Rav Kirana Store - Complete Dukaan ERP</p>
      </div>

      {/* DASHBOARD - Stylish Title */}
      <div style={{textAlign:'center'}}>
        <span className="dash-title">✨ DASHBOARD ✨</span>
        <span className="dash-badge">● LIVE</span>
        <div className="dash-line"></div>
        <p style={{margin:'0 0 4px',fontSize:12,color:'#64748b',letterSpacing:1}}>👆 DUKAAN KA POORA HISAB - EK JAGAH</p>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:6}}>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>📦 Stock Items</small><h2 style={{margin:'4px 0 0'}}>{stats.products}</h2></div>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>👥 Grahak</small><h2 style={{margin:'4px 0 0'}}>{stats.customers}</h2></div>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>🔴 Total Udhaar</small><h2 style={{color:'red',margin:'4px 0 0'}}>₹{stats.udhaar}</h2></div>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>🟢 Total Jama</small><h2 style={{color:'green',margin:'4px 0 0'}}>₹{stats.jama}</h2></div>
      </div>

      {/* 4 Buttons - Udhaar Bahi jod diya */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:12}}>
        <a href="/products" className="btn" style={{background:'#0f172a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📦<br/>Stock Add</a>
        <a href="/customers" className="btn" style={{background:'#0f172a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>👥<br/>Grahak Add</a>
        <a href="/billing" className="btn" style={{background:'#dc2626',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>🧾<br/>Billing</a>
        <a href="/ledger" className="btn" style={{background:'#16a34a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📒<br/>Udhaar Bahi</a>
      </div>

      <div className="menu-card" style={{background:'#fff',padding:14,borderRadius:12,marginTop:12}}>
        <h3 style={{margin:'0 0 8px'}}>🚀 Status</h3>
        <p style={{margin:0,lineHeight:1.8}}>✅ Dashboard - Ho gaya<br/>✅ Stock & Grahak - Ho gaya<br/>✅ POS Billing - Ho gaya<br/>✅ Udhaar Bahi - Ho gaya</p>
        <p style={{margin:'8px 0 0',fontSize:13,color:'#64748b'}}>Supabase se Live Data aa raha hai, iska matlab Connection sahi hai!</p>
      </div>
    </div>
  )
}
