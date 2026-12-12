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
    <div style={{maxWidth:600,margin:'0 auto',padding:16}}>
      <div style={{background:'#0f172a',color:'#fff',padding:16,borderRadius:14}}><h1 style={{margin:0}}>📒 Bahi-Khata ERP</h1><p style={{margin:'4px 0 0',opacity:0.8}}>Rav Kirana Store - Complete Dukaan ERP</p></div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:12}}>
        <div style={{background:'#fff',padding:14,borderRadius:12}}><small>Stock Items</small><h2>{stats.products}</h2></div>
        <div style={{background:'#fff',padding:14,borderRadius:12}}><small>Grahak</small><h2>{stats.customers}</h2></div>
        <div style={{background:'#fff',padding:14,borderRadius:12}}><small>Total Udhaar</small><h2 style={{color:'red'}}>₹{stats.udhaar}</h2></div>
        <div style={{background:'#fff',padding:14,borderRadius:12}}><small>Total Jama</small><h2 style={{color:'green'}}>₹{stats.jama}</h2></div>
      </div>
      <div style={{background:'#fff',padding:14,borderRadius:12,marginTop:12}}>
        <h3>🚀 Aage kya banega?</h3>
        <p>✅ Dashboard - Ho gaya<br/>🔜 POS Billing - Agla<br/>🔜 Stock - Uske baad<br/>🔜 Udhaar Bahi - Uske baad</p>
        <p>Supabase se Live Data aa raha hai, iska matlab Connection sahi hai!</p>
      </div>
    </div>
  )
}
