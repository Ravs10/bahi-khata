import type { Metadata, Viewport } from 'next'
import ImpersonateBanner from './ImpersonateBanner'
import AppHeader from './AppHeader'

// ✅ Title + Description - Browser Tab me dikhega
export const metadata: Metadata = {
  title: 'Bahi-Khata ERP - Apni Dukaan ka Hisaab',
  description: 'Complete Shop ERP - Billing, Udhaar, Stock, Customer, Profit - Har Owner ka Data 100% Private',
  manifest: '/manifest.json',
}

// ✅ Viewport - Mobile Responsive ke liye - Sabse Jaruri
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0f172a',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" suppressHydrationWarning>
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif', background: '#f1f5f9', color: '#0f172a' }}>
        <style>{`
          * { box-sizing: border-box; }
          html { -webkit-text-size-adjust: 100%; }
          body { margin: 0; overflow-x: hidden; }
          img, video { max-width: 100%; height: auto; }
          input, select, textarea, button { font-size: 16px; font-family: inherit; }
          input[type="date"] { min-height: 44px; }
          button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
          a { -webkit-tap-highlight-color: transparent; }
          /* Scrollbar - Patli aur Sundar */
          ::-webkit-scrollbar { width: 6px; height: 6px; }
          ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        `}</style>

        {/* ✅ Impersonate Laal Patti - Sirf Super Admin ko dikhegi */}
        <ImpersonateBanner />

        {/* ⭐ NAYA - Header + Neeche wala Menu - Login/Signup par apne aap chhup jayega */}
        <AppHeader />

        {/* ⭐ NAYA - Neeche wale Menu ke peeche aakhri button na chhupe */}
        <div style={{ paddingBottom: 76 }}>
          {children}
        </div>
      </body>
    </html>
  )
}
