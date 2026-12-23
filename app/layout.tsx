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

          /* ⭐ Footer sirf Tablet aur Desktop par, Mobile par nahi */
          .app-footer { display: none; }
          @media (min-width: 768px) {
            .app-footer {
              display: flex;
              align-items: center;
              justify-content: center;
              flex-wrap: wrap;
              gap: 12px 18px;
              background: linear-gradient(135deg,#0f172a,#1e293b);
              color: #e2e8f0;
              padding: 26px 28px;
              margin-top: 32px;
              font-size: 17px;
              line-height: 1.5;
              text-align: center;
              animation: footerFade 0.6s ease;
            }
            .app-footer .foot-dot { opacity: 0.4; font-size: 20px; }
            .app-footer .foot-app { font-weight: 900; font-size: 19px; color: #fff; letter-spacing: 0.3px; }
            .app-footer .foot-founder { font-weight: 900; font-size: 18px; letter-spacing: 2px; color: #fff; }

            /* ⭐ Velora wala link - click karne par site khulegi */
            .app-footer .foot-link {
              display: inline-flex;
              align-items: center;
              gap: 10px;
              color: #e2e8f0;
              text-decoration: none;
              padding: 8px 16px;
              border-radius: 30px;
              border: 1px solid rgba(255,255,255,0.22);
              background: rgba(255,255,255,0.06);
              cursor: pointer;
              transition: all 0.25s ease;
              animation: footPulse 2.6s ease-in-out infinite;
            }
            .app-footer .foot-link:hover {
              transform: translateY(-3px) scale(1.05);
              background: rgba(255,255,255,0.16);
              border-color: rgba(255,255,255,0.55);
              color: #fff;
              box-shadow: 0 12px 28px rgba(0,0,0,0.45);
              animation: none;
            }
            .app-footer .foot-link:active { transform: scale(0.96); }
            .app-footer .foot-link img {
              height: 38px;
              width: auto;
              object-fit: contain;
              transition: transform 0.25s ease;
            }
            .app-footer .foot-link:hover img { transform: scale(1.14) rotate(-2deg); }
            .app-footer .foot-arrow { font-size: 15px; opacity: 0.75; transition: all 0.25s ease; }
            .app-footer .foot-link:hover .foot-arrow { opacity: 1; transform: translate(2px,-2px); }
          }
          @media (min-width: 1200px) {
            .app-footer { font-size: 18px; padding: 30px 32px; }
            .app-footer .foot-app { font-size: 21px; }
            .app-footer .foot-founder { font-size: 20px; }
            .app-footer .foot-link img { height: 44px; }
          }
          @keyframes footerFade { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes footPulse {
            0%, 100% { box-shadow: 0 0 0 0 rgba(255,255,255,0.28); }
            50% { box-shadow: 0 0 0 8px rgba(255,255,255,0); }
          }
        `}</style>

        <ImpersonateBanner />
        <AppHeader />

        <div style={{ paddingBottom: 76 }}>
          {children}

          {/* ⭐ Footer, har page ke neeche - sirf Tablet aur Desktop par */}
          <footer className="app-footer">
            <span className="foot-app">📒 Bahi-Khata ERP</span>
            <span className="foot-dot">•</span>
            <a
              className="foot-link"
              href="https://velora-cloud.run4ravish.workers.dev"
              target="_blank"
              rel="noopener noreferrer"
              title="Velora Cloud kholo"
            >
              Developed by
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/velora-white-logo.png" alt="Velora" />
              <span className="foot-arrow">↗</span>
            </a>
            <span className="foot-dot">•</span>
            <span>Founded by <span className="foot-founder">YADAV RAVISH</span></span>
          </footer>
        </div>
      </body>
    </html>
  )
}
