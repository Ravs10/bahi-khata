import type { Metadata, Viewport } from 'next'
import ImpersonateBanner from './ImpersonateBanner'
import AppHeader from './AppHeader'

export const metadata: Metadata = {
  title: 'Bahi-Khata ERP - Apni Dukaan ka Hisaab',
  description: 'Complete Shop ERP - Billing, Udhaar, Stock, Customer, Profit - Har Owner ka Data 100% Private',
  manifest: '/manifest.json',
}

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
          input, select, textarea, button { font-size: 16px; font-family: inherit; max-width: 100%; }
          input[type="date"] { min-height: 44px; }
          button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
          a { -webkit-tap-highlight-color: transparent; }
          table { max-width: 100%; }
          ::-webkit-scrollbar { width: 6px; height: 6px; }
          ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }

          /* ⭐ RESPONSIVE - Har screen ke hisaab se */
          /* Mobile - chhota phone */
          @media (max-width: 480px) {
            h1 { font-size: 24px !important; }
            h2 { font-size: 20px !important; }
          }
          /* Tablet aur Laptop - page beech me patla na rahe, fail jaye */
          @media (min-width: 768px) {
            body > div > div[style*="max-width"],
            body > div > div[style*="maxWidth"] {
              max-width: 1280px !important;
              width: 100% !important;
            }
          }
          /* Badi screen - kinare se chipka na rahe */
          @media (min-width: 1400px) {
            body > div > div[style*="max-width"] { max-width: 1400px !important; }
          }

          /* ⭐ NAYA - Footer sirf Tablet aur Desktop par, Mobile par nahi */
          .app-footer { display: none; }
          @media (min-width: 768px) {
            .app-footer {
              display: flex;
              align-items: center;
              justify-content: center;
              flex-wrap: wrap;
              gap: 10px 14px;
              background: linear-gradient(135deg,#0f172a,#1e293b);
              color: #e2e8f0;
              padding: 20px 24px;
              margin-top: 28px;
              font-size: 13.5px;
              text-align: center;
              animation: footerFade 0.6s ease;
            }
            .app-footer .foot-dot { opacity: 0.4; }
            .app-footer .foot-brand { display: inline-flex; align-items: center; gap: 8px; }
            .app-footer img {
              height: 26px;
              width: auto;
              object-fit: contain;
              transition: transform 0.25s ease;
            }
            .app-footer img:hover { transform: scale(1.12); }
            .app-footer .foot-founder { font-weight: 900; letter-spacing: 1.5px; color: #fff; }
          }
          @keyframes footerFade { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        `}</style>

        <ImpersonateBanner />
        <AppHeader />

        <div style={{ paddingBottom: 76 }}>
          {children}

          {/* ⭐ NAYA - Footer, har page ke neeche */}
          <footer className="app-footer">
            <span style={{ fontWeight: 'bold', color: '#fff' }}>📒 Bahi-Khata ERP</span>
            <span className="foot-dot">•</span>
            <span className="foot-brand">
              Developed by
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/velora-white-text-logo.png" alt="Velora" />
            </span>
            <span className="foot-dot">•</span>
            <span>Founded by <span className="foot-founder">YADAV RAVISH</span></span>
          </footer>
        </div>
      </body>
    </html>
  )
}
