'use client'
import { useEffect, useState } from 'react'

export default function ImpersonateBanner() {
  const [imp, setImp] = useState<any>(null)

  function padho() {
    try {
      const shopId = localStorage.getItem('impersonate_shop_id')
      const shopName = localStorage.getItem('impersonate_shop_name')
      const owner = localStorage.getItem('impersonate_owner')
      if (shopId && shopName) setImp({ shopId, shopName, owner })
      else setImp(null)
    } catch (e) { }
  }

  useEffect(() => {
    padho()
    // ⭐ NAYA - Dusri tab me ghuse ya nikle toh yaha bhi badal jaye
    window.addEventListener('storage', padho)
    const t = setInterval(padho, 3000)
    return () => { window.removeEventListener('storage', padho); clearInterval(t) }
  }, [])

  if (!imp) return null

  function exitImpersonate() {
    if (!confirm('Wapas Apne Super Admin Panel pe Jana hai?')) return
    // ⭐ BADLA - Impersonate aur current dukaan ki saari cheez saaf karo
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith('impersonate_') || k.startsWith('current_shop_'))
        .forEach(k => localStorage.removeItem(k))
    } catch (e) { }
    window.location.href = '/super-admin'
  }

  return (
    <div style={{
      position: 'sticky', top: 0, zIndex: 9999,
      background: 'linear-gradient(90deg,#dc2626,#b91c1c,#dc2626)',
      backgroundSize: '200% 200%',
      color: '#fff',
      padding: '10px 12px', display: 'flex',
      justifyContent: 'space-between', alignItems: 'center',
      gap: 8, flexWrap: 'wrap', fontSize: 13, fontWeight: 'bold',
      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
      wordBreak: 'break-word',
      fontFamily: 'system-ui',
      animation: 'impShine 5s linear infinite',
    }}>
      <style>{`
        @keyframes impShine { from { background-position: 0% 50%; } to { background-position: 200% 50%; } }
        @keyframes impBlink { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }
        .imp-eye { display: inline-block; animation: impBlink 1.6s ease-in-out infinite; }
        .imp-btn { transition: transform 0.18s ease, box-shadow 0.18s ease; font-family: inherit; }
        .imp-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.25); }
        .imp-btn:active { transform: scale(0.94); }
      `}</style>
      <span style={{ flex: 1, minWidth: 200, lineHeight: 1.55 }}>
        <span className="imp-eye">👁️</span> Tum dekh rahe ho: {imp.shopName} {imp.owner ? `(${imp.owner})` : ''} - Sirf Dekh rahe ho, Bill mat kaatna, Stock mat badalna!
      </span>
      <button
        onClick={exitImpersonate}
        className="imp-btn"
        style={{
          background: '#fff', color: '#dc2626', border: 'none',
          padding: '8px 14px', borderRadius: 8, fontWeight: 'bold',
          cursor: 'pointer', fontSize: 13, whiteSpace: 'nowrap',
        }}
      >
        ← Wapas Jao
      </button>
    </div>
  )
}
