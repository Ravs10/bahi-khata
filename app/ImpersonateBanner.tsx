'use client'
import { useEffect, useState } from 'react'

export default function ImpersonateBanner() {
  const [imp, setImp] = useState<any>(null)

  useEffect(() => {
    // localStorage se Check karo - Kya Super Admin kisi ki Dukaan me ghusa hai?
    try {
      const shopId = localStorage.getItem('impersonate_shop_id')
      const shopName = localStorage.getItem('impersonate_shop_name')
      const owner = localStorage.getItem('impersonate_owner')
      if (shopId && shopName) {
        setImp({ shopId, shopName, owner })
      }
    } catch (e) { }
  }, [])

  // Agar Impersonate nahi hai toh Kuch mat dikhao
  if (!imp) return null

  function exitImpersonate() {
    if (!confirm('Wapas Apne Super Admin Panel pe Jana hai?')) return
    localStorage.removeItem('impersonate_shop_id')
    localStorage.removeItem('impersonate_shop_name')
    localStorage.removeItem('impersonate_owner')
    localStorage.removeItem('current_shop_id')
    localStorage.removeItem('current_shop_name')
    window.location.href = '/super-admin'
  }

  return (
    <div style={{
      position: 'sticky', top: 0, zIndex: 9999,
      background: '#dc2626', color: '#fff',
      padding: '10px 12px', display: 'flex',
      justifyContent: 'space-between', alignItems: 'center',
      gap: 8, flexWrap: 'wrap', fontSize: 13, fontWeight: 'bold',
      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
      wordBreak: 'break-word',
    }}>
      <span style={{ flex: 1, minWidth: 200 }}>
        👁️ Tu dekh raha hai: {imp.shopName} {imp.owner ? `(${imp.owner})` : ''} - Sirf Dekh raha hai, Bill mat kaatna!
      </span>
      <button
        onClick={exitImpersonate}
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
