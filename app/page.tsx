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
        .header { animation: slideDown 0.6s ease; }
        .card { animation: fadeUp 0.6s ease; transition: all 0.25s ease; cursor:pointer; }
        .card:hover { transform: translateY(-4px) scale(1.02); box-shadow: 0 10px 25px rgba(0,0,0,0.15); }
        .btn { transition: all 0.2s ease; display:block; text-align:center; text-decoration:none; }
        .btn:hover { transform: translateY(-2px) scale(1.03); box-shadow: 0 8px 20px rgba(15,23,42,0.35); background:#1e293b !important; }
        .btn:active { transform: scale(0.97); }
        .menu-card { animation: pop 0.4s ease; transition: all 0.2s ease; }
        .menu-card:hover { transform: scale(1.03); }
      `}</style>

      <div className="header" style={{background:'linear-gradient(135deg,#0f172a,#1e293b)',color:'#fff',padding:20,borderRadius:16,boxShadow:'0 10px 30px rgba(0,0,0,0.2)'}}>
        <h1 style={{margin:0,fontSize:26}}>📒 Bahi-Khata ERP</h1>
        <p style={{margin:'6px 0 0',opacity:0.8}}>Rav Kirana Store - Complete Dukaan ERP</p>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:12}}>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>📦 Stock Items</small><h2 style={{margin:'4px 0 0'}}>{stats.products}</h2></div>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>👥 Grahak</small><h2 style={{margin:'4px 0 0'}}>{stats.customers}</h2></div>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>🔴 Total Udhaar</small><h2 style={{color:'red',margin:'4px 0 0'}}>₹{stats.udhaar}</h2></div>
        <div className="card" style={{background:'#fff',padding:14,borderRadius:12}}><small>🟢 Total Jama</small><h2 style={{color:'green',margin:'4px 0 0'}}>₹{stats.jama}</h2></div>
      </div>

      {/* 3 Buttons - Ye wala maine add kar diya */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:10,marginTop:12}}>
        <a href="/products" className="btn" style={{background:'#0f172a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>📦<br/>Stock Add</a>
        <a href="/customers" className="btn" style={{background:'#0f172a',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>👥<br/>Grahak Add</a>
        <a href="/billing" className="btn" style={{background:'#dc2626',color:'#fff',padding:'14px 6px',borderRadius:12,fontWeight:'bold',fontSize:13}}>🧾<br/>Billing</a>
      </div>

      <div className="menu-card" style={{background:'#fff',padding:14,borderRadius:12,marginTop:12}}>
        <h3 style={{margin:'0 0 8px'}}>🚀 Aage kya banega?</h3>
        <p style={{margin:0,lineHeight:1.8}}>✅ Dashboard - Ho gaya<br/>✅ Stock & Grahak - Ho gaya<br/>🔜 POS Billing - Agla<br/>🔜 Udhaar Bahi - Uske baad</p>
        <p style={{margin:'8px 0 0',fontSize:13,color:'#64748b'}}>Supabase se Live Data aa raha hai, iska matlab Connection sahi hai!</p>
      </div>
    </div>
  )
}
