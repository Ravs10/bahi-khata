"use client";
import { useState, useRef } from "react";

const TOOLS_BASE = "https://lorem-pro-tool.run4ravish.workers.dev";
const WHATSAPP_NUMBER = "918299746179";

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [showSeo, setShowSeo] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [theme, setTheme] = useState("dark");
  const audioCtxRef = useRef<AudioContext | null>(null);

  const isDark = theme === "dark";
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  const playSound = () => {
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 1200; gain.gain.setValueAtTime(0.15, ctx.currentTime);
      osc.start(); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3); osc.stop(ctx.currentTime + 0.3);
    } catch {}
  };

  const toolCategories = [
    {
      title: "💰 HIGH CPC - Finance Calculators",
      desc: "Most profitable tools - $10+ CPC",
      color: "from-emerald-500 to-green-600",
      tools: [
        { name: "Personal Loan EMI Calculator", url: `${TOOLS_BASE}/personal-loan-emi-calculator`, hot: true, icon: "💰", desc: "Monthly EMI + total interest breakdown" },
        { name: "FIRE Calculator", url: `${TOOLS_BASE}/fire-calculator`, hot: true, icon: "🔥", desc: "Plan your financial freedom number" },
        { name: "SIP Calculator", url: `${TOOLS_BASE}/sip-calculator`, hot: true, icon: "📈", desc: "Compound growth of mutual fund SIPs" },
        { name: "Mortgage Calculator", url: `${TOOLS_BASE}/mortgage-calculator`, hot: true, icon: "🏠", desc: "Home loan EMI + amortization chart" },
        { name: "YouTube Earnings Calculator", url: `${TOOLS_BASE}/youtube-earnings-calculator`, hot: true, icon: "▶️", desc: "Estimate YouTube income per 1000 views" },
        { name: "Income Tax Calculator Pro", url: `${TOOLS_BASE}/income-tax-calculator`, hot: true, icon: "🧾", desc: "New vs old regime slab calculator" },
        { name: "Resume Builder", url: `${TOOLS_BASE}/resume-builder`, hot: true, icon: "📄", desc: "Professional resumes in minutes" },
        { name: "FD + RD + Compound Calculator", url: `${TOOLS_BASE}/fd-rd-calculator`, hot: true, icon: "🏦", desc: "Fixed & recurring deposit maturity" },
      ]
    },
    {
      title: "🚀 Smart Creator Tools",
      desc: "Smart + Viral - High traffic",
      color: "from-red-500 to-orange-500",
      tools: [
        { name: "AI Detector", url: `${TOOLS_BASE}/ai-detector`, icon: "🤖", desc: "Spot AI-written content instantly" },
        { name: "Hashtag Generator", url: `${TOOLS_BASE}/hashtag-generator`, icon: "#️⃣", desc: "Trending hashtags for any topic" },
        { name: "YouTube Title Generator", url: `${TOOLS_BASE}/youtube-title-generator`, icon: "🎬", desc: "Click-worthy SEO video titles" },
        { name: "YouTube Thumbnail Downlodar", url: `${TOOLS_BASE}/youtube-thumbnail-downlodar`, icon: "🖼️", desc: "Download HD thumbnails free" },
      ]
    },
    {
      title: "✍️ Text & Writing Tools",
      desc: "For content writers",
      color: "from-blue-500 to-cyan-500",
      tools: [
        { name: "Word Counter", url: `${TOOLS_BASE}/word-counter`, icon: "📝", desc: "Words, chars, sentences, reading time" },
        { name: "Character Counter", url: `${TOOLS_BASE}/character-counter`, icon: "🔤", desc: "Live counter for tweets & meta" },
        { name: "Case Converter", url: `${TOOLS_BASE}/case-converter`, icon: "🔠", desc: "UPPERCASE, lowercase, Title Case" },
        { name: "Fancy Text", url: `${TOOLS_BASE}/fancy-text`, icon: "✨", desc: "Bold aesthetic fonts for bio" },
        { name: "Remove Duplicates", url: `${TOOLS_BASE}/remove-duplicates`, icon: "🧹", desc: "Clean duplicate lines instantly" },
        { name: "Slug Generator", url: `${TOOLS_BASE}/slug-generator`, icon: "🔗", desc: "SEO URL from any title" },
        { name: "Text to Handwriting", url: `${TOOLS_BASE}/text-to-handwriting`, icon: "✍️", desc: "Convert text to handwritten style" },
      ]
    },
    {
      title: "🎨 Generators & Utilities",
      desc: "Daily use tools",
      color: "from-purple-500 to-pink-500",
      tools: [
        { name: "Avatar Generator", url: `${TOOLS_BASE}/avatar`, icon: "👤", desc: "Random cool avatars for profiles" },
        { name: "Fake Data Generator", url: `${TOOLS_BASE}/fake-data-generator`, icon: "🧪", desc: "Test data for devs & designers" },
        { name: "Password Generator", url: `${TOOLS_BASE}/password-generator`, icon: "🔐", desc: "Strong secure passwords" },
        { name: "QR Generator", url: `${TOOLS_BASE}/placeholder-qr-generator`, icon: "📱", desc: "Instant QR for any URL" },
        { name: "Color Palette Generator", url: `${TOOLS_BASE}/color-palette`, icon: "🎨", desc: "Beautiful color schemes" },
        { name: "Image to Text - OCR", url: `${TOOLS_BASE}/image-to-text`, icon: "📷", desc: "Extract text from screenshots" },
      ]
    },
  ];

  const favouriteTools = [
    { name: "Lorem Ipsum Pro", url: "https://loremipsumpro.blogspot.com/", desc: "Free dummy text generator" },
    { name: "AI BG Remover", url: "https://aibg-remover.blogspot.com/", desc: "Remove backgrounds in 1 click" },
    { name: "Advance Favicon Generator", url: "https://advancefavicongenerator.blogspot.com/", desc: "All favicon sizes from logo" },
    { name: "How To Effect", url: "https://howtoeffect.blogspot.com/", desc: "Blogger tips & tricks hub" },
    { name: "Image Manipulation Tools", url: "https://imagemanipulationtools.blogspot.com/", desc: "Crop, resize, edit online" },
  ];

  const faqs = [
    { q: "What is Velora and what does it build?", a: "Velora is a Digital Product Lab founded by Ravish Chandra Yadav. We engineer fast, SEO & AdSense-ready tools, boilerplates, SaaS, websites & apps on Next.js + Cloudflare. We are creators of Lorem Pro Tool (26+ Free Tools), ImgBazar (Free Image Hosting) & Bazaru (E-commerce). From tools websites to full SaaS, AI automation & high-converting websites, we ship in 7 days, not months." },
    { q: "How can I use Lorem Pro Tool for my Blogger website?", a: "Just open any tool, paste your content, and get results instantly. For Blogger, use Word Counter for post length, Case Converter for titles, Character Counter to keep meta description under 160 chars, Fancy Text for stylish headings, Slug Generator for SEO-friendly URLs, and Password Generator for secure admin. All tools work in browser, no data saved, 100% free." },
    { q: "Are Velora tools free to use?", a: "Yes, all 26+ tools in Lorem Pro Tool suite are 100% free. No login, no watermark, no limit. We also build premium SaaS boilerplate, ImgBazar image hosting and Bazaru e-commerce for founders which will have paid plans." },
    { q: "What is ImgBazar? How to upload image and get link?", a: "ImgBazar is a free image hosting tool by Velora, built on Cloudflare R2 + Pages. Just open ImgBazar, upload your photo without login, and you get Direct Link, HTML Code & Markdown Link instantly. You can use that link in Blogger, Bazaru product images, WordPress, or anywhere. No ads on image, unlimited bandwidth, image never expires." },
    { q: "What is Bazaru?", a: "Bazaru is an online shopping e-commerce website by Velora. Sellers can add products with ImgBazar image links, manage orders, and sell directly. It is fast, mobile-friendly and built on Next.js + Supabase + Cloudflare for best speed and SEO." },
    { q: "Can I hire Velora for a custom project?", a: "Absolutely. We are available for new projects. Whether you need custom Blogger tools, a Next.js website, a tools website like Lorem Pro Tool, an image hosting site like ImgBazar, a web app, or a SaaS MVP — click WhatsApp Me or Email Me. We reply within 2 hours and keep everything confidential. Work starts with 50% advance." },
    { q: "How much does a website cost at Velora?", a: "Clear pricing: Landing Page ₹4,999 onwards, Tools Website ₹14,999 onwards (like Lorem Pro Tool - 26+ tools, AdSense Ready), Full SaaS / Web App ₹29,999 onwards, Custom / Enterprise ₹49,999+. No hidden charges. Price may vary based on requirements." },
    { q: "Who is the founder of Velora?", a: "Ravish Chandra Yadav is the founder of Velora. He is an AI Product Builder and Full-Stack Developer specializing in Next.js, Cloudflare Workers, Cloudflare Pages, R2, Vercel, Supabase, and AI automation. He built Lorem Pro Tool, ImgBazar and Bazaru." },
  ];

  return (
    <div className={`velora-theme min-h-screen selection:bg-[#FF7A1A]/30 overflow-x-hidden transition-colors duration-300 ${isDark ? "velora-theme-dark bg-[#0A0A14] text-white" : "velora-theme-light bg-[#F8F8FC] text-black"}`}>
      <style>{`
        @keyframes smallPulse { 0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(255,122,26,0.6)} 50%{transform:scale(1.08);box-shadow:0 0 0 8px rgba(255,122,26,0)} }
        @keyframes shimmer { 0%{background-position:-200% center} 100%{background-position:200% center} }
        @keyframes veloraGlow { 0%,100%{box-shadow:0 0 15px rgba(255,107,0,0.4),0 0 30px rgba(255,107,0,0.2);border-color:rgba(255,107,0,0.5)} 50%{box-shadow:0 0 30px rgba(255,107,0,0.9),0 0 60px rgba(255,107,0,0.5);border-color:rgba(255,107,0,1)} }
        @keyframes veloraFloat { 0%,100%{transform:translateY(0) scale(1)} 50%{transform:translateY(-8px) scale(1.03)} }
        @keyframes veloraBlinkDot { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.3;transform:scale(.8)} }
        @keyframes hotPulse { 0%,100%{box-shadow:0 0 10px rgba(16,185,129,0.5)} 50%{box-shadow:0 0 20px rgba(16,185,129,0.9)} }
        @keyframes writeForUsGlow { 0%,100%{ box-shadow:0 0 20px rgba(16,185,129,0.5), 0 0 40px rgba(16,185,129,0.2); transform:scale(1)} 50%{ box-shadow:0 0 35px rgba(16,185,129,0.9), 0 0 70px rgba(16,185,129,0.5); transform:scale(1.02)} }
        @keyframes writeShine { 0%{left:-100%} 100%{left:200%} }
        @keyframes writeBounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)} }
        @keyframes shimmerSlide{0%{left:-100%}100%{left:200%}}

        @keyframes imgbazarGlow {
          0%, 100% { box-shadow: 0 0 25px rgba(236, 72, 153, 0.25), inset 0 0 25px rgba(236, 72, 153, 0.05); }
          50% { box-shadow: 0 0 55px rgba(236, 72, 153, 0.6), inset 0 0 45px rgba(236, 72, 153, 0.12); }
        }
        @keyframes imgbazarCardFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        @keyframes imgbazarIconFloat {
          0%, 100% { transform: translateY(0) rotate(-4deg); }
          50% { transform: translateY(-5px) rotate(4deg); }
        }
        @keyframes imgbazarShine {
          0% { transform: translateX(-150%) skewX(-15deg); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translateX(200%) skewX(-15deg); opacity: 0; }
        }
        @keyframes imgbazarBadgePulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 10px rgba(236, 72, 153, 0.5); }
          50% { transform: scale(1.12); box-shadow: 0 0 22px rgba(236, 72, 153, 0.95); }
        }
        @keyframes imgbazarAccent {
          0%, 100% { height: 32px; opacity: 1; }
          50% { height: 38px; opacity: 0.65; }
        }
        @keyframes imgbazarDot {
          0%, 100% { transform: translateY(0) scale(1); opacity: 0.5; }
          50% { transform: translateY(-10px) scale(1.6); opacity: 1; }
        }
        @keyframes imgbazarTopShine {
          0% { left: -100%; }
          100% { left: 200%; }
        }

        @keyframes bazaruGlow {
          0%, 100% { box-shadow: 0 0 25px rgba(139, 92, 246, 0.25), inset 0 0 25px rgba(139, 92, 246, 0.05); }
          50% { box-shadow: 0 0 55px rgba(139, 92, 246, 0.6), inset 0 0 45px rgba(139, 92, 246, 0.12); }
        }
        @keyframes bazaruCardBounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        @keyframes bazaruIconBounce {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-5px) scale(1.12); }
        }
        @keyframes bazaruShine {
          0% { transform: translateX(200%) skewX(15deg); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translateX(-150%) skewX(15deg); opacity: 0; }
        }
        @keyframes bazaruBadgePulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 10px rgba(139, 92, 246, 0.5); }
          50% { transform: scale(1.12); box-shadow: 0 0 22px rgba(139, 92, 246, 0.95); }
        }
        @keyframes bazaruAccent {
          0%, 100% { height: 32px; opacity: 1; }
          50% { height: 38px; opacity: 0.65; }
        }
        @keyframes bazaruDot {
          0%, 100% { transform: translateY(0) rotate(0) scale(1); opacity: 0.5; }
          50% { transform: translateY(-12px) rotate(180deg) scale(1.5); opacity: 1; }
        }

        @keyframes popularGlowAnim {
          0%, 100% { box-shadow: 0 0 40px rgba(255, 122, 26, 0.4), 0 0 80px rgba(255, 122, 26, 0.2); }
          50% { box-shadow: 0 0 65px rgba(255, 122, 26, 0.8), 0 0 120px rgba(255, 122, 26, 0.35); }
        }
        @keyframes founderAccentPulse {
          0%, 100% { width: 3px; opacity: 1; }
          50% { width: 5px; opacity: 0.6; }
        }
        @keyframes seoBarFlow {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes contactShift {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        @keyframes toolIconWiggle {
          0%, 100% { transform: rotate(-8deg) scale(1.15); }
          50% { transform: rotate(8deg) scale(1.22); }
        }

        .animate-small-live{animation:smallPulse 2s infinite}
        .velora-glow{animation:veloraGlow 1.8s ease-in-out infinite}
        .velora-float{animation:veloraFloat 2.5s ease-in-out infinite}
        .velora-blink-dot{animation:veloraBlinkDot 1s ease-in-out infinite}
        .hot-glow{animation:hotPulse 1.5s infinite}
        .write-glow{ animation:writeForUsGlow 2s ease-in-out infinite; }
        .write-shine{ position:relative; overflow:hidden; }
        .write-shine::after{ content:''; position:absolute; top:0; left:-100%; width:50%; height:100%; background:linear-gradient(120deg,transparent,rgba(255,255,255,0.5),transparent); animation:writeShine 2.2s infinite; pointer-events:none; }
        .write-bounce{ animation:writeBounce 1.5s ease-in-out infinite; }

        .animate-big-live{background:linear-gradient(100deg,#FF7A1A 20%,#ffad66 50%,#FF7A1A 80%);background-size:200% auto;animation:shimmer 2.5s linear infinite;position:relative;overflow:hidden}
        .animate-big-live::after{content:'';position:absolute;top:0;left:-100%;width:50%;height:100%;background:linear-gradient(120deg,transparent,rgba(255,255,255,0.4),transparent);animation:shimmerSlide 2.2s infinite}

        .tool-card{transition:all .35s cubic-bezier(.4,0,.2,1);position:relative;isolation:isolate}
        .tool-card::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(135deg,rgba(255,122,26,0),rgba(255,122,26,.7),rgba(255,255,255,.2));-webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:0;transition:opacity .35s;z-index:1}
        .tool-card:hover{transform:translateY(-4px) scale(1.02);box-shadow:0 12px 30px rgba(255,122,26,.25),0 4px 12px rgba(0,0,0,.3)}
        .tool-card:hover::before{opacity:1}
        .tool-card:active{transform:scale(.97)}
        .tool-card:hover .tool-icon-wiggle{animation:toolIconWiggle 0.5s ease infinite}

        .imgbazar-section { animation: imgbazarGlow 4s ease-in-out infinite; }
        .imgbazar-glow-overlay {
          background: radial-gradient(circle at 25% 20%, rgba(236, 72, 153, 0.18), transparent 55%),
                      radial-gradient(circle at 75% 80%, rgba(244, 63, 94, 0.12), transparent 55%);
        }
        .imgbazar-card { animation: imgbazarCardFloat 3s ease-in-out infinite; }
        .imgbazar-card:hover { transform: translateY(-5px) scale(1.02); animation-play-state: paused; }
        .imgbazar-icon-float { animation: imgbazarIconFloat 2s ease-in-out infinite; display: inline-block; }
        .imgbazar-badge-pulse { animation: imgbazarBadgePulse 1.5s ease-in-out infinite; }
        .imgbazar-accent { animation: imgbazarAccent 2s ease-in-out infinite; }
        .imgbazar-dot { animation: imgbazarDot 3s ease-in-out infinite; }
        .imgbazar-shine {
          background: linear-gradient(120deg, transparent 30%, rgba(236, 72, 153, 0.3) 50%, transparent 70%);
          animation: imgbazarShine 3s ease-in-out infinite;
        }
        .imgbazar-top-line {
          background: linear-gradient(90deg, transparent, #ec4899, #f43f5e, #ec4899, transparent);
          background-size: 200% 100%;
          animation: seoBarFlow 3s linear infinite;
        }

        .bazaru-section { animation: bazaruGlow 4.5s ease-in-out infinite; }
        .bazaru-glow-overlay {
          background: radial-gradient(circle at 75% 25%, rgba(139, 92, 246, 0.18), transparent 55%),
                      radial-gradient(circle at 25% 80%, rgba(99, 102, 241, 0.12), transparent 55%);
        }
        .bazaru-card { animation: bazaruCardBounce 3.5s ease-in-out infinite; }
        .bazaru-card:hover { transform: translateY(-5px) scale(1.02); animation-play-state: paused; }
        .bazaru-icon-bounce { animation: bazaruIconBounce 2.2s ease-in-out infinite; display: inline-block; }
        .bazaru-badge-pulse { animation: bazaruBadgePulse 1.8s ease-in-out infinite; }
        .bazaru-accent { animation: bazaruAccent 2.2s ease-in-out infinite; }
        .bazaru-dot { animation: bazaruDot 4s ease-in-out infinite; }
        .bazaru-shine {
          background: linear-gradient(120deg, transparent 30%, rgba(139, 92, 246, 0.3) 50%, transparent 70%);
          animation: bazaruShine 4s ease-in-out infinite;
        }
        .bazaru-top-line {
          background: linear-gradient(90deg, transparent, #8b5cf6, #6366f1, #8b5cf6, transparent);
          background-size: 200% 100%;
          animation: seoBarFlow 3.5s linear infinite;
        }

        .pricing-card { transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1); }
        .pricing-card:hover { transform: translateY(-6px) scale(1.02); box-shadow: 0 20px 45px rgba(255, 122, 26, 0.28); }
        .popular-card { animation: popularGlowAnim 3s ease-in-out infinite; }

        .founder-accent { animation: founderAccentPulse 2.5s ease-in-out infinite; }

        .seo-bar-flow {
          background: linear-gradient(90deg, #FF7A1A, #ffad66, #FF7A1A, #ffad66);
          background-size: 200% 100%;
          animation: seoBarFlow 3s linear infinite;
        }

        .contact-section-anim {
          background-size: 200% 200%;
          animation: contactShift 8s ease-in-out infinite;
        }

        .favorite-card { position: relative; overflow: hidden; }
        .favorite-card::after {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 50%;
          height: 100%;
          background: linear-gradient(120deg, transparent, rgba(139, 92, 246, 0.3), transparent);
          transition: left 0.7s ease;
          pointer-events: none;
        }
        .favorite-card:hover::after { left: 200%; }

        @keyframes caseforgeGlow {
          0%, 100% { box-shadow: 0 0 24px rgba(34, 211, 238, .18), 0 0 50px rgba(99, 102, 241, .10); }
          50% { box-shadow: 0 0 42px rgba(34, 211, 238, .34), 0 0 75px rgba(139, 92, 246, .20); }
        }
        @keyframes caseforgeFloat {
          0%, 100% { transform: translateY(0) rotate(-3deg); }
          50% { transform: translateY(-7px) rotate(3deg); }
        }
        @keyframes caseforgeShine {
          0% { transform: translateX(-160%) skewX(-18deg); opacity: 0; }
          25% { opacity: .8; }
          75% { opacity: .8; }
          100% { transform: translateX(260%) skewX(-18deg); opacity: 0; }
        }
        @keyframes caseforgeBorder {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        @keyframes caseforgeDot {
          0%, 100% { transform: translateY(0) scale(.8); opacity: .35; }
          50% { transform: translateY(-11px) scale(1.35); opacity: 1; }
        }
        .caseforge-section { animation: caseforgeGlow 4s ease-in-out infinite; }
        .caseforge-top-line { background: linear-gradient(90deg, transparent, #22d3ee, #6366f1, #a78bfa, transparent); background-size: 220% 100%; animation: caseforgeBorder 4s linear infinite; }
        .caseforge-icon { display: inline-block; animation: caseforgeFloat 2.8s ease-in-out infinite; }
        .caseforge-dot { animation: caseforgeDot 3.2s ease-in-out infinite; }
        .caseforge-card { transition: transform .35s cubic-bezier(.2,.8,.2,1), border-color .35s, box-shadow .35s; }
        .caseforge-card:hover { transform: translateY(-7px) scale(1.012); box-shadow: 0 18px 42px rgba(34,211,238,.16), 0 8px 22px rgba(99,102,241,.14); }
        .caseforge-card::after { content: ''; position: absolute; inset: 0 auto 0 -45%; width: 35%; pointer-events: none; background: linear-gradient(110deg, transparent, rgba(255,255,255,.18), transparent); transform: skewX(-18deg); }
        .caseforge-card:hover::after { animation: caseforgeShine 1s ease; }
        @media (prefers-reduced-motion: reduce) {
          .caseforge-section, .caseforge-top-line, .caseforge-icon, .caseforge-dot { animation: none !important; }
          .caseforge-card, .caseforge-card:hover { transition: none; transform: none; }
        }


        /* VELORA CLEAN DESIGN SYSTEM — visual-only refresh; all React logic and links stay intact */
        .velora-theme {
          --v-accent: #f97316;
          --v-accent-strong: #ea580c;
          --v-radius: 20px;
          --v-motion: 220ms cubic-bezier(.2,.7,.2,1);
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          letter-spacing: -0.012em;
        }
        .velora-theme-dark {
          --v-bg: #0b1220; --v-surface: #111c2e; --v-surface-soft: #152238;
          --v-border: rgba(148,163,184,.16); --v-text: #f8fafc; --v-muted: #a8b4c7;
          background: var(--v-bg) !important; color: var(--v-text) !important;
        }
        .velora-theme-light {
          --v-bg: #f5f7fb; --v-surface: #fff; --v-surface-soft: #f8fafc;
          --v-border: #e5eaf2; --v-text: #172033; --v-muted: #64748b;
          background: var(--v-bg) !important; color: var(--v-text) !important;
        }
        .velora-theme header { border-color: var(--v-border) !important; border-radius: 16px !important; box-shadow: 0 8px 28px rgba(15,23,42,.07); }
        .velora-theme-dark header { background: rgba(17,28,46,.94) !important; }
        .velora-theme-light header { background: rgba(255,255,255,.94) !important; }
        .velora-theme section { scroll-margin-top: 24px; }
        .velora-theme h1, .velora-theme h2, .velora-theme h3 { letter-spacing: -.035em; }
        .velora-theme h1 { line-height: 1.04 !important; }
        .velora-theme a, .velora-theme button { -webkit-tap-highlight-color: transparent; }
        .velora-theme a:focus-visible, .velora-theme button:focus-visible { outline: 3px solid rgba(249,115,22,.45) !important; outline-offset: 3px; }
        .velora-theme .tool-card, .velora-theme .pricing-card, .velora-theme .favorite-card,
        .velora-theme .imgbazar-card, .velora-theme .bazaru-card, .velora-theme .caseforge-card {
          border: 1px solid var(--v-border) !important; border-radius: 18px !important;
          box-shadow: 0 5px 18px rgba(15,23,42,.06);
          transition: transform var(--v-motion), box-shadow var(--v-motion), border-color var(--v-motion) !important;
        }
        .velora-theme-dark .tool-card, .velora-theme-dark .pricing-card, .velora-theme-dark .favorite-card,
        .velora-theme-dark .imgbazar-card, .velora-theme-dark .bazaru-card, .velora-theme-dark .caseforge-card,
        .velora-theme-light .tool-card, .velora-theme-light .pricing-card, .velora-theme-light .favorite-card,
        .velora-theme-light .imgbazar-card, .velora-theme-light .bazaru-card, .velora-theme-light .caseforge-card { background: var(--v-surface) !important; }
        .velora-theme .tool-card:hover, .velora-theme .pricing-card:hover, .velora-theme .favorite-card:hover,
        .velora-theme .imgbazar-card:hover, .velora-theme .bazaru-card:hover, .velora-theme .caseforge-card:hover {
          transform: translateY(-3px) !important; box-shadow: 0 14px 30px rgba(15,23,42,.12) !important;
          border-color: rgba(249,115,22,.38) !important;
        }
        .velora-theme .tool-card::before { display: none !important; }
        .velora-theme .imgbazar-section, .velora-theme .bazaru-section, .velora-theme .caseforge-section,
        .velora-theme .popular-card { animation: none !important; }
        .velora-theme .contact-section-anim { background: linear-gradient(135deg,#f97316 0%,#fb923c 100%) !important; animation: none !important; box-shadow: 0 14px 36px rgba(234,88,12,.16) !important; }
        .velora-theme .popular-card { background: linear-gradient(160deg,#fff7ed,#ffedd5) !important; color: #431407 !important; border: 1px solid #fed7aa !important; box-shadow: 0 8px 24px rgba(249,115,22,.12) !important; }
        .velora-theme-dark .popular-card { background: linear-gradient(160deg,#382313,#241b18) !important; color: #fff7ed !important; border-color: rgba(251,146,60,.28) !important; }
        .velora-theme .popular-card h3, .velora-theme .popular-card p, .velora-theme .popular-card li { color: inherit !important; }
        .velora-theme .popular-card a { background: #172033 !important; color: #fff !important; }
        .velora-theme .popular-card > span { background: #172033 !important; color: #fff !important; }
        .velora-theme .animate-big-live { background: linear-gradient(100deg,#ea580c,#f97316,#fb923c) !important; animation: none !important; }
        .velora-theme .write-glow { animation: none !important; box-shadow: 0 8px 22px rgba(16,185,129,.12) !important; }
        .velora-theme .seo-bar-flow { background: linear-gradient(90deg,#f97316,#fdba74) !important; animation: none !important; }
        .velora-theme .caseforge-top-line { background: linear-gradient(90deg,transparent,#94a3b8,#cbd5e1,transparent) !important; animation: none !important; }
        .velora-theme .caseforge-section { animation: none !important; box-shadow: 0 8px 26px rgba(15,23,42,.08) !important; }
        .velora-theme .caseforge-card:hover { box-shadow: 0 12px 26px rgba(15,23,42,.10) !important; }
        .velora-theme input, .velora-theme textarea, .velora-theme select { border-radius: 10px; }
        .velora-theme footer { border-color: var(--v-border) !important; }
        .velora-theme .rounded-\[28px\], .velora-theme .rounded-\[24px\],
        .velora-theme .rounded-\[22px\], .velora-theme .rounded-\[32px\] { box-shadow: 0 6px 24px rgba(15,23,42,.045); }
        @media (max-width: 640px) {
          .velora-theme section { scroll-margin-top: 12px; }
          .velora-theme .pricing-card, .velora-theme .popular-card { padding: 20px !important; }
          .velora-theme header { padding-left: 12px !important; padding-right: 12px !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .velora-theme *, .velora-theme *::before, .velora-theme *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; transition-duration: .01ms !important; }
        }

      `}</style>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", "name": "Velora", "url": "https://velora.dev", "logo": "https://velora.dev/logo.png", "founder": { "@type": "Person", "name": "Ravish Chandra Yadav" }, "description": "Velora — Digital Product Lab by Ravish Chandra Yadav. We engineer fast, SEO & AdSense-ready tools, boilerplates, SaaS, websites & apps on Next.js + Cloudflare. Creators of Lorem Pro Tool (26+ Free Tools), ImgBazar & Bazaru.", "email": "hello@velora.dev" }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", "mainEntity": faqs.map(f=>({ "@type": "Question", "name": f.q, "acceptedAnswer": { "@type": "Answer", "text": f.a }})) }) }} />

      <div className="w-full pt-4 px-3 md:px-0">
        <header className={`relative z-50 max-w-[1100px] mx-auto backdrop-blur-xl border rounded-[14px] px-4 py-[10px] flex justify-between items-center transition-colors ${isDark ? "bg-[#14141F]/90 border-white/[0.07]" : "bg-white/90 border-black/[0.07] shadow-sm"}`}>
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-lg flex items-center justify-center border overflow-hidden ${isDark ? "bg-[#0A0A14] border-white/10" : "bg-white border-black/10"}`}>
              <img src={isDark ? "/logo-dark.png" : "/logo.png"} alt="VR" className="w-10 h-10 object-contain" />
            </div>
            <img src={isDark ? "/velora-text.png" : "/velora-white-text-logo.png"} alt="VELORA" className="h-[32px] md:h-[40px] object-contain" />
          </div>
          <nav className="hidden md:flex items-center gap-4 text-[13px] font-medium">
            <a href="/boilerplates" className="text-[#FF7A1A] font-black">Boilerplates</a>
            <a href="https://lorem-pro-tool.run4ravish.workers.dev/write-for-us" target="_blank" rel="noopener noreferrer" className="bg-emerald-500 text-black px-3 py-1.5 rounded-full font-black text-[12px] hover:bg-emerald-400 hover:scale-105 transition-all shadow-[0_0_15px_rgba(16,185,129,0.5)] whitespace-nowrap">✍️ Write For Us - FREE DoFollow</a>
            {["About","Contact","Disclaimer","Privacy"].map(l=>(
              <button key={l} onClick={()=>setActiveModal(l)} className={`${isDark ? "text-white/60 hover:text-[#FF7A1A]" : "text-black/60 hover:text-[#FF7A1A]"}`}>{l}</button>
            ))}
            <button onClick={toggleTheme} className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all ${isDark ? "bg-white/5 border-white/10" : "bg-black/5 border-black/10"}`}>{isDark ? "🌙" : "☀️"}</button>
            <a href="#contact" className="bg-[#FF7A1A] px-4 py-2 rounded-full font-bold text-white">Hire Me</a>
          </nav>
          <div className="flex items-center gap-2 md:hidden">
            <button onClick={toggleTheme} className={`w-8 h-8 rounded-full flex items-center justify-center ${isDark ? "bg-white/10" : "bg-black/10"}`}>{isDark ? "🌙" : "☀️"}</button>
            <button onClick={()=>setMenuOpen(!menuOpen)} className="text-[#FF7A1A] text-2xl">☰</button>
          </div>
        </header>
        {menuOpen && (
          <div className={`md:hidden max-w-[1100px] mx-auto mt-3 border rounded-xl p-4 flex flex-col gap-3 ${isDark ? "bg-[#14141F] border-white/10" : "bg-white border-black/10"}`}>
            <a href="/boilerplates" className="text-left py-2.5 text-[14px] font-black text-[#FF7A1A]">Boilerplates</a>
            <a href="https://lorem-pro-tool.run4ravish.workers.dev/write-for-us" target="_blank" rel="noopener noreferrer" className="text-left py-2.5 text-[14px] font-black bg-emerald-500 text-black px-3 rounded-lg text-center">✍️ Write For Us - FREE DoFollow Link</a>
            {["About","Contact","Disclaimer","Privacy Policy"].map(l=>(
              <button key={l} onClick={()=>{setActiveModal(l); setMenuOpen(false)}} className={`text-left py-2.5 text-[14px] ${isDark ? "text-white/70" : "text-black/70"}`}>{l}</button>
            ))}
          </div>
        )}
      </div>

      <section className="relative max-w-[1100px] mx-auto text-center pt-12 md:pt-20 pb-8 px-4">
        <h1 className="text-[36px] sm:text-[42px] md:text-[68px] font-extrabold leading-[0.95]">Got an Idea?<br/><span className="text-[#FF7A1A]">Let&apos;s Build It.</span></h1>
        <p className={`mt-5 max-w-[520px] mx-auto text-[14px] md:text-[15px] px-2 ${isDark ? "text-white/60" : "text-black/60"}`}>Velora is a Digital Product Lab by Ravish Chandra Yadav. We engineer fast, SEO & AdSense-ready tools, boilerplates, SaaS, websites & apps on Next.js + Cloudflare. Creators of Lorem Pro Tool (26+ Free Tools), ImgBazar & Bazaru.</p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <a href="#contact" className="w-[280px] max-w-[90vw] px-8 py-3.5 bg-[#FF7A1A] text-white font-bold rounded-xl">Start a Project →</a>
          <a href="#products" className={`w-[280px] max-w-[90vw] px-8 py-3 border rounded-xl ${isDark ? "border-[#FF7A1A]/40 text-[#FF7A1A]" : "border-[#FF7A1A]/40 text-[#FF7A1A] bg-white"}`}>View Our Work</a>
        </div>
      </section>

      {/* WRITE FOR US - DOFOLLOW BANNER (UNCHANGED - Green animation preserved) */}
      <section className="max-w-[1100px] mx-auto px-4 mt-2 mb-2">
        <a 
          href="https://lorem-pro-tool.run4ravish.workers.dev/write-for-us" 
          target="_blank" 
          rel="noopener noreferrer"
          className="write-glow write-shine group block relative bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 rounded-[24px] p-[2px] hover:scale-[1.02] transition-all duration-300"
        >
          <div className="bg-[#0A0A14] rounded-[22px] px-5 py-5 md:px-8 md:py-6 flex flex-col md:flex-row items-center justify-between gap-4 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 via-transparent to-teal-500/10 group-hover:from-emerald-500/20 group-hover:to-teal-500/20 transition-all duration-500" />
            <div className="relative flex items-center gap-4 text-center md:text-left">
              <div className="write-bounce hidden sm:flex w-[56px] h-[56px] bg-gradient-to-br from-emerald-400 to-teal-500 rounded-2xl items-center justify-center text-[28px] shrink-0 shadow-lg shadow-emerald-500/30">
                ✍️
              </div>
              <div>
                <div className="flex items-center gap-2 justify-center md:justify-start flex-wrap">
                  <h3 className="text-white font-black text-[18px] md:text-[22px] leading-tight">
                    Write For Us - Get FREE DoFollow Link!
                  </h3>
                  <span className="bg-emerald-500 text-black text-[10px] font-black px-2.5 py-1 rounded-full animate-pulse">100% FREE</span>
                </div>
                <p className="text-white/60 text-[12px] md:text-[13px] mt-1">
                  Are you a blogger? Write an article and get a <span className="text-emerald-400 font-bold">DoFollow Backlink + Free Traffic</span> for your blog.
                </p>
              </div>
            </div>
            <div className="relative shrink-0">
              <span className="group-hover:scale-110 group-hover:shadow-[0_0_30px_rgba(16,185,129,0.6)] transition-all duration-300 flex items-center gap-2 bg-emerald-500 text-black font-black text-[14px] md:text-[15px] px-6 py-3.5 rounded-full">
                Submit Article →
              </span>
            </div>
          </div>
        </a>
      </section>

      {/* PRICING - 4 TIERS */}
      <section className="max-w-[1100px] mx-auto px-4 mt-8">
        <div className="text-center mb-6">
          <h2 className="text-[24px] md:text-[32px] font-black">How Much Will It Cost? <span className="text-[#FF7A1A]">Clear Pricing.</span></h2>
          <p className="text-white/60 text-[13px] mt-1">No Hidden Charges. What you see is what you pay. For bigger projects, let&apos;s talk.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="pricing-card bg-[#15151F] border border-white/10 rounded-[24px] p-6 hover:border-[#FF7A1A]">
            <p className="text-[12px] font-bold tracking-widest text-white/50">LANDING PAGE</p>
            <h3 className="text-[28px] font-black mt-2">₹4,999<span className="text-[13px] text-white/50"> / onwards</span></h3>
            <ul className="mt-4 space-y-2 text-[13px] text-white/70">
              <li>✓ 1 Page - Fast + SEO Ready</li>
              <li>✓ Mobile Friendly</li>
              <li>✓ Delivery in 3 Days</li>
              <li>✓ WhatsApp Button Free</li>
            </ul>
            <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hi%20Ravish,%20I%20want%20a%20Landing%20Page%20-%20Rs.4999%20Plan`} target="_blank" rel="noopener noreferrer" className="mt-5 block text-center bg-white text-black font-black py-3 rounded-full hover:bg-[#FF7A1A] hover:text-white transition">Start - ₹4,999 →</a>
          </div>
          <div className="popular-card relative bg-gradient-to-b from-[#FF7A1A] to-[#ff3c00] rounded-[24px] p-6 lg:scale-[1.03]">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-black text-white text-[10px] font-black px-3 py-1 rounded-full whitespace-nowrap">🔥 MOST POPULAR</span>
            <p className="text-[12px] font-bold tracking-widest text-black/70">TOOLS WEBSITE</p>
            <h3 className="text-[28px] font-black mt-2 text-black">₹14,999<span className="text-[13px] text-black/70"> / onwards</span></h3>
            <ul className="mt-4 space-y-2 text-[13px] text-black font-medium">
              <li>✓ Like Lorem Pro Tool - 26+ Tools</li>
              <li>✓ AdSense Ready - Earn Money</li>
              <li>✓ Delivery in 7 Days</li>
              <li>✓ Free 1 Month Support</li>
            </ul>
            <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hi%20Ravish,%20I%20want%20a%20Tools%20Website%20-%20Rs.14999%20Plan`} target="_blank" rel="noopener noreferrer" className="mt-5 block text-center bg-black text-white font-black py-3 rounded-full hover:scale-105 transition">Start - ₹14,999 →</a>
          </div>
          <div className="pricing-card bg-[#15151F] border border-white/10 rounded-[24px] p-6 hover:border-[#FF7A1A]">
            <p className="text-[12px] font-bold tracking-widest text-white/50">FULL SAAS / WEB APP</p>
            <h3 className="text-[28px] font-black mt-2">₹29,999<span className="text-[13px] text-white/50"> / onwards</span></h3>
            <ul className="mt-4 space-y-2 text-[13px] text-white/70">
              <li>✓ Login + Dashboard + Payment</li>
              <li>✓ Next.js + Supabase</li>
              <li>✓ Delivery in 15-20 Days</li>
              <li>✓ Full Source Code Included</li>
            </ul>
            <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hi%20Ravish,%20I%20want%20to%20build%20a%20SaaS`} target="_blank" rel="noopener noreferrer" className="mt-5 block text-center bg-white text-black font-black py-3 rounded-full hover:bg-[#FF7A1A] hover:text-white transition">Let&apos;s Talk →</a>
          </div>
          <div className="pricing-card bg-[#15151F] border-2 border-purple-500/50 rounded-[24px] p-6 hover:border-purple-400 relative overflow-hidden">
            <span className="absolute -top-0 right-0 bg-purple-500 text-white text-[10px] font-black px-3 py-1 rounded-bl-xl">PREMIUM</span>
            <p className="text-[12px] font-bold tracking-widest text-purple-400">CUSTOM / ENTERPRISE</p>
            <h3 className="text-[28px] font-black mt-2">₹49,999+<span className="text-[13px] text-white/50"> / Custom</span></h3>
            <ul className="mt-4 space-y-2 text-[13px] text-white/70">
              <li>✓ AI Tool + Mobile App + SaaS</li>
              <li>✓ Complete Business System</li>
              <li>✓ Priority Support + Team</li>
              <li>✓ 1-2 Months Project</li>
            </ul>
            <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hi%20Ravish,%20I%20want%20a%20Custom%20Enterprise%20Project%20-%20Rs.49999%2B%20Plan`} target="_blank" rel="noopener noreferrer" className="mt-5 block text-center bg-purple-500 text-white font-black py-3 rounded-full hover:bg-purple-400 transition">Discuss Project →</a>
          </div>
        </div>
        <p className="text-center text-[11px] text-white/40 mt-4">⚡ Work Starts With 50% Advance • Remaining Payment After Completion • Price May Vary Based On Requirements</p>
      </section>

      <div className="px-4 md:px-6">
        <section id="contact" className="contact-section-anim w-full bg-gradient-to-br from-orange-500 via-[#ff6b00] to-[#ff3c00] relative overflow-hidden py-10 px-4 rounded-[32px] max-w-[1020px] mx-auto mt-8 shadow-[0_0_0_1px_rgba(255,122,26,0.2)]">
          <div className="relative max-w-6xl mx-auto px-2 md:px-6">
            <div className="grid md:grid-cols-2 gap-10 items-center">
              <div className="text-center md:text-left">
                <div className="inline-flex items-center justify-center gap-2 bg-black text-white px-4 py-1.5 rounded-full text-xs font-black tracking-widest mb-4"><span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>AVAILABLE FOR NEW PROJECTS</div>
                <h2 className="text-4xl md:text-5xl font-black leading-[0.9] text-black">Got an Idea? <br /><span className="text-white">Let&apos;s Build It.</span></h2>
                <p className="text-black/90 font-medium mt-4 text-[15px] leading-relaxed"><b>VELORA</b> doesn&apos;t just build apps. <b>VELORA</b> builds <b>money-making tools, high-converting websites, SaaS & automation systems</b> that save time & make you money.</p>
                <div className="flex flex-wrap gap-2 mt-5 justify-center md:justify-start">
                  {['Custom Tools', 'Websites', 'Web Apps', 'Mobile Apps', 'SaaS', 'AI Tools', 'SaaS Boilerplate'].map((t) => (<span key={t} className="bg-black text-white px-3 py-1 rounded-full text-xs font-bold border border-white/10 hover:bg-white hover:text-black hover:scale-105 transition-all cursor-default">{t}</span>))}
                </div>
              </div>
              <div className="bg-black rounded-[24px] p-7 border border-white/10 shadow-2xl">
                <h3 className="text-xl font-black text-white flex items-center gap-2">What VELORA Can Do For You 👇</h3>
                <ul className="mt-4 space-y-3 text-sm text-zinc-300">
                  <li className="flex gap-3"><span className="text-orange-500">✓</span><span><b className="text-white">Custom Business Tools</b> — Like Lorem Pro - 26+ Tools Suite</span></li>
                  <li className="flex gap-3"><span className="text-orange-500">✓</span><span><b className="text-white">Lightning Fast Websites</b> — Next.js, SEO Ready</span></li>
                  <li className="flex gap-3"><span className="text-orange-500">✓</span><span><b className="text-white">Web & Mobile Apps</b> — Idea to Play Store</span></li>
                  <li className="flex gap-3"><span className="text-orange-500">✓</span><span><b className="text-white">SaaS Boilerplate Kits</b> — Auth + Payments + Dashboard, Launch in 48H</span></li>
                </ul>
                <div className="grid grid-cols-2 gap-3 mt-6">
                  <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hi%20Ravish,%20I%20want%20to%20build%20a%20project!`} target="_blank" rel="noopener noreferrer" className="bg-[#25D366] text-black text-center py-3 rounded-full font-black text-sm hover:scale-105 transition">WhatsApp</a>
                  <a href="mailto:hello@velora.dev" className="bg-white text-black text-center py-3 rounded-full font-black text-sm hover:bg-zinc-200 transition">Email</a>
                </div>
                <p className="text-center text-[11px] text-zinc-500 mt-3">⚡ REPLY IN 2 HOURS • 100% CONFIDENTIAL</p>
                <a href="https://velora-cloud.pages.dev/" target="_blank" rel="noopener noreferrer" className="group relative mt-5 block">
                  <div className="absolute -top-3 -right-2 z-10 flex items-center gap-1.5 bg-red-600 text-white px-3 py-1 rounded-full text-[10px] font-black tracking-widest"><span className="w-2 h-2 bg-white rounded-full velora-blink-dot"></span>LIVE</div>
                  <div className="velora-glow bg-[#111] border-2 border-orange-500 rounded-[18px] p-4 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
                    <div className="flex items-center justify-center relative"><img src="/logo-dark.png" alt="VELORA" className="velora-float w-full max-w-[300px] h-auto object-contain group-hover:scale-110 transition-all duration-500" /></div>
                    <div className="flex items-center justify-center gap-2 mt-3"><span className="w-2 h-2 bg-green-400 rounded-full animate-ping"></span><p className="text-center text-[11px] font-black tracking-[0.2em] text-orange-400 group-hover:text-white transition">CLICK TO VISIT VELORA CLOUD →</p></div>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* PROFILE - FOUNDER */}
      <section className="max-w-[700px] mx-auto px-4 py-8">
        <p className="text-[#FF7A1A] font-bold tracking-[0.15em] text-[12px]">ABOUT FOUNDER</p>
        <p className={`text-[10px] tracking-[0.3em] mb-4 ${isDark ? "text-white/40" : "text-black/40"}`}>— THE BUILDER BEHIND VELORA</p>
        <div className={`border rounded-2xl p-5 md:p-6 relative overflow-hidden ${isDark ? "bg-[#15151F] border-white/[0.07]" : "bg-white border-black/[0.07] shadow-sm"}`}>
          <div className="founder-accent absolute left-0 top-0 bottom-0 bg-[#FF7A1A]" />
          <div className="flex items-start gap-4 mb-4">
            <div className={`w-[96px] h-[96px] min-w-[96px] min-h-[96px] rounded-2xl border-2 flex items-center justify-center overflow-hidden shrink-0 p-2 ${isDark ? "bg-[#0A0A14] border-[#FF7A1A]/30" : "bg-white border-[#FF7A1A]/30"}`}>
              <img src={isDark ? "/logo-dark.png" : "/logo.png"} className="w-full h-full object-contain" alt="Ravish Chandra Yadav - Velora Founder Logo" />
            </div>
            <div className="pt-1">
              <h2 className="font-extrabold text-[20px] md:text-[23px] leading-tight">Ravish Chandra Yadav</h2>
              <p className="text-[#FF7A1A] text-[11px] font-bold tracking-[0.12em] mt-1">FOUNDER @ VELORA • AI PRODUCT BUILDER</p>
              <p className={`text-[12px] md:text-[13px] mt-2 leading-relaxed ${isDark ? "text-white/60" : "text-black/60"}`}>I build <b className={isDark ? "text-white" : "text-black"}>money-making tools, websites & SaaS</b> for founders & bloggers - Fast, SEO-ready, and AdSense-ready.</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 my-4">
            <div className={`text-center rounded-xl py-3 ${isDark ? "bg-[#0A0A14]" : "bg-[#F8F8FC]"}`}>
              <p className="text-[18px] font-black text-[#FF7A1A]">26+</p>
              <p className={`text-[10px] font-bold ${isDark ? "text-white/50" : "text-black/50"}`}>TOOLS SHIPPED</p>
            </div>
            <div className={`text-center rounded-xl py-3 ${isDark ? "bg-[#0A0A14]" : "bg-[#F8F8FC]"}`}>
              <p className="text-[18px] font-black text-[#FF7A1A]">7 Days</p>
              <p className={`text-[10px] font-bold ${isDark ? "text-white/50" : "text-black/50"}`}>AVG. DELIVERY</p>
            </div>
            <div className={`text-center rounded-xl py-3 ${isDark ? "bg-[#0A0A14]" : "bg-[#F8F8FC]"}`}>
              <p className="text-[18px] font-black text-[#FF7A1A]">100%</p>
              <p className={`text-[10px] font-bold ${isDark ? "text-white/50" : "text-black/50"}`}>SOURCE CODE</p>
            </div>
          </div>

          <div className={`space-y-3 text-[12px] md:text-[13px] ${isDark ? "text-white/65" : "text-black/65"}`}>
            <p className="flex gap-2.5"><span className="text-[#FF7A1A]">✓</span><span><b className={isDark ? "text-white" : "text-black"}>Proof, Not Promise:</b> Lorem Pro Tool with 26+ tools is live. Try it yourself. I build what I use.</span></p>
            <p className="flex gap-2.5"><span className="text-[#FF7A1A]">✓</span><span><b className={isDark ? "text-white" : "text-black"}>Speed = Revenue:</b> Next.js + Cloudflare Workers + Supabase - Your site loads in 1 second and ranks on Google.</span></p>
            <p className="flex gap-2.5"><span className="text-[#FF7A1A]">✓</span><span><b className={isDark ? "text-white" : "text-black"}>Blogger Friendly:</b> AdSense Ready, SEO Ready, Mobile Ready - You just add content, the site earns for you.</span></p>
            <p className="flex gap-2.5"><span className="text-[#FF7A1A]">✓</span><span><b className={isDark ? "text-white" : "text-black"}>No Agency Delay:</b> You talk directly to me. No manager, no delay. Message on WhatsApp, reply within 2 hours.</span></p>
          </div>

          <div className="flex flex-wrap gap-2 mt-5">
            <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hi%20Ravish,%20I%20want%20to%20build%20my%20project`} target="_blank" rel="noopener noreferrer" className="bg-[#25D366] text-black text-[12px] font-black px-4 py-2.5 rounded-full hover:scale-105 transition">💬 Chat on WhatsApp</a>
            <a href="#products" className={`text-[12px] font-bold px-4 py-2.5 rounded-full border ${isDark ? "border-white/15 text-white/80" : "border-black/15 text-black/80"}`}>View My Work ↓</a>
          </div>
        </div>
      </section>

      <section id="products" className="max-w-[800px] mx-auto px-4 pb-10">
        <p className="text-[#FF7A1A] font-bold tracking-[0.15em] text-[12px]">OUR PRODUCTS</p>
        <p className={`text-[10px] tracking-[0.3em] mb-5 ${isDark ? "text-white/40" : "text-black/40"}`}>— 26+ TOOLS BY VELORA (CATEGORY WISE)</p>
        <div className="space-y-6">
          {toolCategories.map((cat, catIdx) => (
            <div key={catIdx} className={`border rounded-2xl p-4 md:p-6 ${isDark ? "bg-[#15151F] border-white/[0.07]" : "bg-white border-black/[0.07] shadow-sm"}`}>
              <div className="flex items-center gap-3 mb-4">
                <div className={`w-1.5 h-8 rounded-full bg-gradient-to-b ${cat.color}`} />
                <div><h3 className="font-extrabold text-[14px] md:text-[16px]">{cat.title}</h3><p className={`text-[10px] md:text-[11px] ${isDark ? "text-white/40" : "text-black/40"}`}>{cat.desc}</p></div>
                <div className="ml-auto"><span className={`text-[10px] font-black px-2.5 py-1 rounded-full bg-gradient-to-r ${cat.color} text-white`}>{cat.tools.length} Tools</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {cat.tools.map((t) => {
                  const isSelected = selectedTool === t.name;
                  return (
                    <a key={t.name} href={t.url} target="_blank" rel="noopener noreferrer" onClick={() => { playSound(); setSelectedTool(t.name); }}
                      className={`tool-card group relative border rounded-xl px-2.5 sm:px-3 py-2.5 sm:py-3 overflow-hidden flex items-center gap-2 ${isSelected ? "bg-[#FF7A1A] border-[#FF7A1A] text-white scale-[1.02]" : t.hot ? `bg-gradient-to-br from-emerald-500/10 to-green-600/10 border-emerald-500/30 hover:border-emerald-500 hover:bg-emerald-500/20 ${isDark ? "text-white" : "text-black"} hot-glow` : isDark ? "bg-[#1E1E2A] border-white/5 text-white/70 hover:bg-[#FF7A1A]/10 hover:text-[#FF7A1A] hover:border-[#FF7A1A]/30" : "bg-[#F2F2F6] border-black/5 text-black/70 hover:bg-[#FF7A1A]/10 hover:text-[#FF7A1A] hover:border-[#FF7A1A]/30"}`}>
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                      <span className="tool-icon-wiggle text-[16px] shrink-0 relative z-10 transition-transform duration-300">{t.icon}</span>
                      <div className="flex-1 min-w-0 relative z-10 leading-tight">
                        <div className="text-[11px] sm:text-[12px] font-bold truncate">{t.name}</div>
                        <div className={`text-[9px] sm:text-[9.5px] font-medium mt-0.5 truncate ${isSelected ? "text-white/80" : isDark ? "text-white/40" : "text-black/40"}`}>{t.desc}</div>
                      </div>
                      {t.hot && <span className="bg-[#10B981] text-black text-[8px] font-black px-1.5 py-0.5 rounded-full animate-pulse shrink-0 relative z-10 hidden sm:block">HOT</span>}
                      <span className="opacity-30 group-hover:opacity-100 group-hover:translate-x-1 transition-all shrink-0 relative z-10">↗</span>
                    </a>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
        <a href={TOOLS_BASE} target="_blank" rel="noopener noreferrer" onClick={() => playSound()} className="animate-big-live mt-6 block w-full text-center py-3.5 rounded-xl font-bold text-white hover:scale-[1.02] transition-transform tool-card">Open All 26+ Tools Live →</a>
      </section>

      {/* ===== NEW SECTION 1: FREE IMAGE HOSTING ===== */}
      <section className="max-w-[800px] mx-auto px-4 pb-5 mt-2">
        <div className={`imgbazar-section relative border-2 rounded-[24px] p-5 md:p-7 overflow-hidden ${isDark ? "bg-gradient-to-br from-[#1A0F1C] via-[#15151F] to-[#1A0F1C] border-pink-500/30" : "bg-gradient-to-br from-pink-50/70 via-white to-rose-50/50 border-pink-500/30"}`}>
          <div className="absolute top-0 left-0 right-0 h-[3px] imgbazar-top-line" />
          <div className="absolute inset-0 imgbazar-glow-overlay pointer-events-none rounded-[24px]" />
          <div className="absolute top-6 right-10 w-2 h-2 bg-pink-500 rounded-full imgbazar-dot" />
          <div className="absolute bottom-8 right-20 w-1.5 h-1.5 bg-rose-400 rounded-full imgbazar-dot" style={{animationDelay: '1.2s'}} />
          <div className="absolute top-1/2 right-6 w-1 h-1 bg-pink-300 rounded-full imgbazar-dot" style={{animationDelay: '0.6s'}} />

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-4">
              <div className="imgbazar-accent w-1.5 rounded-full bg-gradient-to-b from-pink-400 to-rose-600" />
              <div>
                <h3 className={`font-extrabold text-[15px] md:text-[17px] bg-gradient-to-r from-pink-400 to-rose-500 bg-clip-text text-transparent`}>📸 Free Image Hosting</h3>
                <p className={`text-[10px] md:text-[11px] ${isDark ? "text-white/40" : "text-black/40"}`}>By Velora — Upload Photo, Get Link, Use Anywhere</p>
              </div>
              <div className="ml-auto">
                <span className="imgbazar-badge-pulse text-[10px] font-black px-2.5 py-1 rounded-full bg-gradient-to-r from-pink-500 to-rose-600 text-white">1 Tool</span>
              </div>
            </div>

            <a href="https://imgbazar.pages.dev" target="_blank" rel="noopener noreferrer"
              className={`imgbazar-card group relative border-2 rounded-xl px-4 py-4 flex items-center gap-3 overflow-hidden transition-all duration-300 ${isDark ? "bg-[#1E1E2A]/90 border-pink-500/20 hover:border-pink-500" : "bg-white/90 border-pink-500/20 hover:border-pink-500"}`}>
              <div className="absolute inset-0 imgbazar-shine pointer-events-none" />
              <div className="relative z-10 text-[32px] imgbazar-icon-float">📸</div>
              <div className="relative z-10 flex-1 min-w-0">
                <div className={`font-black text-[13px] md:text-[14px] ${isDark ? "text-white" : "text-black"} group-hover:text-pink-400 transition-colors`}>ImgBazar — Free Image Hosting</div>
                <div className={`text-[10px] md:text-[11px] font-medium mt-0.5 leading-tight ${isDark ? "text-white/50" : "text-black/50"}`}>Upload image, get direct link instantly. No login, unlimited bandwidth, use anywhere.</div>
              </div>
              <span className="relative z-10 bg-pink-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full imgbazar-badge-pulse hidden sm:block">HOT</span>
              <span className="relative z-10 opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all text-pink-500">→</span>
            </a>
          </div>
        </div>
      </section>

      {/* ===== NEW SECTION 2: E-COMMERCE / ONLINE SHOPPING ===== */}
      <section className="max-w-[800px] mx-auto px-4 pb-10">
        <div className={`bazaru-section relative border-2 rounded-[24px] p-5 md:p-7 overflow-hidden ${isDark ? "bg-gradient-to-br from-[#0F0F1C] via-[#15151F] to-[#0F0F1C] border-purple-500/30" : "bg-gradient-to-br from-purple-50/70 via-white to-blue-50/50 border-purple-500/30"}`}>
          <div className="absolute top-0 left-0 right-0 h-[3px] bazaru-top-line" />
          <div className="absolute inset-0 bazaru-glow-overlay pointer-events-none rounded-[24px]" />
          <div className="absolute top-6 right-10 w-2 h-2 bg-purple-500 rounded-full bazaru-dot" />
          <div className="absolute bottom-8 right-20 w-1.5 h-1.5 bg-indigo-400 rounded-full bazaru-dot" style={{animationDelay: '1s'}} />
          <div className="absolute top-1/2 right-6 w-1 h-1 bg-purple-300 rounded-full bazaru-dot" style={{animationDelay: '0.4s'}} />

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-4">
              <div className="bazaru-accent w-1.5 rounded-full bg-gradient-to-b from-purple-400 to-indigo-600" />
              <div>
                <h3 className={`font-extrabold text-[15px] md:text-[17px] bg-gradient-to-r from-purple-400 to-indigo-500 bg-clip-text text-transparent`}>🛍️ E-commerce / Online Shopping</h3>
                <p className={`text-[10px] md:text-[11px] ${isDark ? "text-white/40" : "text-black/40"}`}>By Velora — Fast Shopping Website, Mobile Ready</p>
              </div>
              <div className="ml-auto">
                <span className="bazaru-badge-pulse text-[10px] font-black px-2.5 py-1 rounded-full bg-gradient-to-r from-purple-500 to-indigo-600 text-white">1 Store</span>
              </div>
            </div>

            <a href="https://bazaru.pages.dev" target="_blank" rel="noopener noreferrer"
              className={`bazaru-card group relative border-2 rounded-xl px-4 py-4 flex items-center gap-3 overflow-hidden transition-all duration-300 ${isDark ? "bg-[#1E1E2A]/90 border-purple-500/20 hover:border-purple-500" : "bg-white/90 border-purple-500/20 hover:border-purple-500"}`}>
              <div className="absolute inset-0 bazaru-shine pointer-events-none" />
              <div className="relative z-10 text-[32px] bazaru-icon-bounce">🛍️</div>
              <div className="relative z-10 flex-1 min-w-0">
                <div className={`font-black text-[13px] md:text-[14px] ${isDark ? "text-white" : "text-black"} group-hover:text-purple-400 transition-colors`}>Bazaru — Online Shopping</div>
                <div className={`text-[10px] md:text-[11px] font-medium mt-0.5 leading-tight ${isDark ? "text-white/50" : "text-black/50"}`}>Shop products, deals & offers. Fast delivery. Add to cart, wishlist & more.</div>
              </div>
              <span className="relative z-10 bg-purple-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full bazaru-badge-pulse hidden sm:block">HOT</span>
              <span className="relative z-10 opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all text-purple-500">→</span>
            </a>
          </div>
        </div>
      </section>

      {/* ===== NEW SECTION 3: CASEFORGE PRO ===== */}
      <section className="max-w-[800px] mx-auto px-4 pb-10 -mt-5">
        <div className={`caseforge-section relative border-2 rounded-[24px] p-5 md:p-7 overflow-hidden ${isDark ? "bg-gradient-to-br from-[#081923] via-[#111827] to-[#17132B] border-cyan-400/30" : "bg-gradient-to-br from-cyan-50 via-white to-violet-50 border-cyan-500/30"}`}>
          <div className="absolute top-0 left-0 right-0 h-[3px] caseforge-top-line" />
          <div className="absolute inset-0 pointer-events-none rounded-[24px]" style={{background: "radial-gradient(circle at 18% 18%, rgba(34,211,238,.15), transparent 42%), radial-gradient(circle at 88% 82%, rgba(139,92,246,.16), transparent 45%)"}} />
          <div className="absolute top-7 right-12 w-2 h-2 rounded-full bg-cyan-300 caseforge-dot" />
          <div className="absolute bottom-10 right-24 w-1.5 h-1.5 rounded-full bg-violet-400 caseforge-dot" style={{animationDelay: "1s"}} />
          <div className="absolute top-1/2 right-7 w-1 h-1 rounded-full bg-sky-300 caseforge-dot" style={{animationDelay: ".5s"}} />

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-1.5 h-10 rounded-full bg-gradient-to-b from-cyan-300 to-violet-500" />
              <div className="min-w-0">
                <h3 className="font-extrabold text-[15px] md:text-[17px] bg-gradient-to-r from-cyan-300 via-sky-400 to-violet-400 bg-clip-text text-transparent">⚡ Developer Toolkit / SaaS Product</h3>
                <p className={`text-[10px] md:text-[11px] ${isDark ? "text-white/45" : "text-black/45"}`}>Discover CaseForge Pro — Built for modern workflows</p>
              </div>
              <div className="ml-auto flex flex-col items-end gap-1.5 shrink-0">
                <span className="text-[9px] font-black tracking-wider px-2.5 py-1 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-lg shadow-cyan-500/20">NEW</span>
                <span className="text-[8px] font-bold tracking-wider px-2 py-0.5 rounded-full border border-violet-400/40 text-violet-400">PRO</span>
              </div>
            </div>

            <a href="https://caseforge-pro.vercel.app/" target="_blank" rel="noopener noreferrer"
              className={`caseforge-card group relative border-2 rounded-2xl px-4 py-4 md:px-5 md:py-5 flex items-center gap-3 md:gap-4 overflow-hidden ${isDark ? "bg-slate-950/55 border-cyan-400/20 hover:border-cyan-300/70" : "bg-white/80 border-cyan-500/20 hover:border-cyan-500/70"}`}>
              <div className="absolute inset-0 pointer-events-none" style={{background: "linear-gradient(110deg, transparent 10%, rgba(34,211,238,.055) 50%, transparent 90%)"}} />
              <div className="caseforge-icon relative z-10 shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center text-[27px] md:text-[31px] bg-gradient-to-br from-cyan-400/20 to-violet-500/25 border border-cyan-300/25 shadow-lg shadow-cyan-500/10">⌘</div>
              <div className="relative z-10 flex-1 min-w-0">
                <div className={`font-black text-[14px] md:text-[16px] ${isDark ? "text-white" : "text-slate-900"} group-hover:text-cyan-400 transition-colors`}>CaseForge Pro</div>
                <div className={`text-[10px] md:text-[11px] font-medium mt-1 leading-relaxed ${isDark ? "text-white/55" : "text-slate-600"}`}>Explore the product, discover its features, and launch the CaseForge Pro experience.</div>
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  <span className="text-[8px] font-bold px-2 py-1 rounded-full bg-cyan-400/10 text-cyan-400 border border-cyan-400/20">SMART WORKFLOW</span>
                  <span className="text-[8px] font-bold px-2 py-1 rounded-full bg-violet-400/10 text-violet-400 border border-violet-400/20">WEB APP</span>
                </div>
              </div>
              <span className="relative z-10 shrink-0 w-9 h-9 rounded-full flex items-center justify-center bg-gradient-to-br from-cyan-400 to-blue-500 text-slate-950 text-lg font-black shadow-lg shadow-cyan-500/20 group-hover:translate-x-1 transition-transform">↗</span>
            </a>
            <p className={`text-center text-[9px] mt-3 tracking-wide ${isDark ? "text-white/30" : "text-slate-500"}`}>Tap the card to visit CaseForge Pro in a new tab</p>
          </div>
        </div>
      </section>

      <section id="products-2" className="max-w-[700px] mx-auto px-4 pb-10">
        <p className="text-[#FF7A1A] font-bold tracking-[0.15em] text-[12px]">FAVOURITE PICKS</p>
        <p className={`text-[10px] tracking-[0.3em] mb-5 ${isDark ? "text-white/40" : "text-black/40"}`}>— MORE FAVOURITE TOOLS</p>
        <div className={`border rounded-2xl p-5 md:p-6 mb-5 ${isDark ? "bg-[#15151F] border-white/[0.07]" : "bg-white border-black/[0.07] shadow-sm"}`}>
          <div className="flex justify-between items-start gap-2"><div><p className="font-extrabold text-[16px]">MORE FAVOURITE TOOLS — Blogger Collection</p><p className={`text-[11px] mt-1 ${isDark ? "text-white/50" : "text-black/50"}`}>My most used tools - Live on Blogger</p></div><span className="animate-small-live bg-[#FF7A1A] text-black text-[10px] font-black px-3 py-1 rounded-full shrink-0">OPEN LIVE</span></div>
          <div className="grid grid-cols-2 gap-2.5 mt-5">
            {favouriteTools.map((t) => {
              const isSelected = selectedTool === t.name;
              return (
                <a key={t.name} href={t.url} target="_blank" rel="noopener noreferrer" onClick={() => { playSound(); setSelectedTool(t.name); }}
                  className={`favorite-card tool-card border rounded-xl px-3 py-2.5 transition-all flex flex-col gap-0.5 ${isSelected ? "bg-[#FF7A1A] border-[#FF7A1A] text-white" : isDark ? "bg-[#1E1E2A] border-white/5 text-white/70 hover:bg-[#FF7A1A]/10 hover:text-[#FF7A1A]" : "bg-[#F2F2F6] border-black/5 text-black/70 hover:bg-[#FF7A1A]/10 hover:text-[#FF7A1A]"}`}>
                  <div className="flex justify-between items-center gap-1">
                    <span className="leading-tight font-bold text-[11px] sm:text-[12px]">{t.name}</span>
                    <span className="shrink-0 opacity-40 group-hover:opacity-100 transition-all">↗</span>
                  </div>
                  <span className={`text-[9px] sm:text-[9.5px] font-medium truncate ${isSelected ? "text-white/80" : isDark ? "text-white/40" : "text-black/40"}`}>{t.desc}</span>
                </a>
              )
            })}
          </div>
          <a href="https://loremipsumpro.blogspot.com/" target="_blank" rel="noopener noreferrer" className="animate-big-live mt-5 block w-full text-center py-3.5 rounded-xl font-bold text-white hover:scale-[1.02] transition-transform">Open All Favourite Tools →</a>
        </div>
      </section>

      <section id="seo-content" className="max-w-[700px] mx-auto px-4 pb-10">
        <div className={`border rounded-[28px] overflow-hidden relative ${isDark ? "bg-[#15151F] border-white/[0.07]" : "bg-white border-black/[0.07] shadow-sm"}`}>
          <div className="seo-bar-flow absolute top-0 left-0 w-full h-[3px]" />
          <div className="p-6 md:p-8 pb-0 flex justify-between items-center gap-3"><div><p className="text-[#FF7A1A] font-bold tracking-[0.15em] text-[11px]">SEO • INFORMATION</p><h2 className="text-[20px] md:text-[24px] font-extrabold mt-1">About Velora & User Guide</h2></div><button onClick={()=>setShowSeo(!showSeo)} className="shrink-0 bg-[#FF7A1A] text-black font-black text-[12px] px-5 py-2.5 rounded-full hover:scale-105 transition-all">{showSeo ? "Hide ▲" : "Show ▼"}</button></div>
          <div className="p-6 md:p-8 pt-4"><p className={`text-[13px] leading-relaxed ${isDark ? "text-white/60" : "text-black/60"}`}><strong className={isDark ? "text-white" : "text-black"}>Velora is a leading Digital Product Lab</strong> founded by Ravish Chandra Yadav. We engineer fast tools like Lorem Pro Tool (26+ Free Tools), ImgBazar (Free Image Hosting) & Bazaru (E-commerce) for founders, bloggers, and creators. All tools are free, browser-based, and SEO optimized. Click Show to read full company profile, how to use guide, and FAQs.</p></div>
          <div className={`grid transition-all duration-500 ease-in-out ${showSeo ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <div className="overflow-hidden"><div className={`px-6 md:px-8 pb-8 space-y-8 text-[14px] leading-[1.8] border-t mt-2 pt-6 ${isDark ? "text-white/70 border-white/[0.06]" : "text-black/70 border-black/[0.06]"}`}>
              <div><h2 className={`text-[22px] md:text-[28px] font-extrabold leading-tight ${isDark ? "text-white" : "text-black"}`}>Velora - Digital Product Lab: Free Online Tools, SaaS, Websites & AI Automation</h2><h3 className={`text-[18px] md:text-[20px] font-bold mt-6 mb-3 ${isDark ? "text-white" : "text-black"}`}>Who We Are & What We Build - Velora Company Profile</h3><p>Velora is a modern Digital Product Lab based in India, founded by <strong className={isDark ? "text-white" : "text-black"}>Ravish Chandra Yadav</strong>. We are not a traditional agency. We are builders who ship. Our mission is simple — to help founders, creators, bloggers and small businesses launch tools, websites, and SaaS products in 7 days, not months. What started as a collection of small utility tools has now become <strong className={isDark ? "text-white" : "text-black"}>Lorem Pro Tool — a 26+ Free Online Tools suite</strong>, <strong className={isDark ? "text-white" : "text-black"}>ImgBazar — Free Image Hosting on Cloudflare R2</strong> and <strong className={isDark ? "text-white" : "text-black"}>Bazaru — Fast E-commerce Website</strong> used by thousands. Velora operates on three pillars: Speed, Quality, and Automation. We use Next.js, Cloudflare Workers, Cloudflare Pages, R2, Vercel, Supabase, and AI to build products that are lightning fast, SEO ready, AdSense ready, and scalable from day one.</p><h3 className={`text-[18px] md:text-[20px] font-bold mt-6 mb-3 ${isDark ? "text-white" : "text-black"}`}>Our Products - Lorem Pro Tool, ImgBazar & Bazaru</h3><p><strong>1. Lorem Pro Tool (26+ Free Tools):</strong> SIP Calculator, EMI Calculator, FIRE Calculator, Income Tax Calculator, Word Counter, AI Detector, YouTube Thumbnail Downloader, Hashtag Generator, QR Generator, Password Generator & more. Best for bloggers, students & creators.<br/><strong>2. ImgBazar (Free Image Hosting):</strong> Upload image without login, get Direct Link, HTML & Markdown link instantly. Use in Blogger, WordPress, Bazaru product images & anywhere. Built on Cloudflare R2 - Unlimited Bandwidth, No Ads on Image.<br/><strong>3. Bazaru (E-commerce):</strong> Fast online shopping website. Add product with ImgBazar link, manage orders, sell directly. Mobile-friendly, SEO-ready.<br/><strong>4. SaaS Boilerplates:</strong> Next.js + Supabase + Auth + Payments + Dashboard - Launch your SaaS in 48 hours.</p></div>
              <div><h3 className={`text-[18px] md:text-[20px] font-bold mb-3 ${isDark ? "text-white" : "text-black"}`}>User Guide: How To Use Lorem Pro Tool for Blogger</h3><p><strong>Step 1:</strong> Go to Our Products section and click on any tool. <strong>Step 2:</strong> Paste your text or upload image — processing happens in browser, data never leaves device. <strong>Step 3:</strong> Click generate and copy result for your Blogger post. <strong>Step 4:</strong> For Blogger, use Case Converter for titles, Character Counter to keep meta description under 160 chars, Fancy Text for stylish headings, Slug Generator for SEO URLs, and Remove Duplicates to clean keyword lists. No account needed, no limits.</p><h3 className={`text-[18px] md:text-[20px] font-bold mt-6 mb-3 ${isDark ? "text-white" : "text-black"}`}>User Guide: How To Use ImgBazar for Blogger & Bazaru</h3><p><strong>Step 1:</strong> Open ImgBazar. <strong>Step 2:</strong> Drag & Drop or Select Photo from gallery. <strong>Step 3:</strong> Upload hote hi Direct Link copy karo. <strong>Step 4:</strong> Blogger me Image URL me paste karo ya Bazaru me Product Add karte waqt Image URL me paste karo. Photo automatically fit ho jayegi, kabhi gayab nahi hogi.</p></div>
              <div><h3 className={`text-[20px] font-extrabold mb-4 ${isDark ? "text-white" : "text-black"}`}>Frequently Asked Questions - Velora, Lorem Pro Tool, ImgBazar & Bazaru</h3><div className="space-y-3">{faqs.map((faq, idx)=>(<div key={idx} className={`border rounded-2xl overflow-hidden ${isDark ? "bg-[#0A0A14] border-white/[0.06]" : "bg-[#F8F8FC] border-black/[0.06]"}`}><button onClick={()=>setOpenFaq(openFaq===idx?null:idx)} className="w-full text-left p-4 flex justify-between items-start gap-3"><span className={`font-bold text-[13px] md:text-[14px] ${isDark ? "text-white" : "text-black"}`}>{faq.q}</span><span className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-[12px] transition-all duration-300 ${openFaq===idx?'rotate-45 bg-[#FF7A1A] text-black': isDark ? 'bg-white/5' : 'bg-black/5'}`}>+</span></button><div className={`grid transition-all duration-300 ${openFaq===idx?'grid-rows-[1fr] opacity-100':'grid-rows-[0fr] opacity-0'}`}><div className="overflow-hidden"><p className={`px-4 pb-4 text-[12px] leading-relaxed ${isDark ? "text-white/60" : "text-black/60"}`}>{faq.a}</p></div></div></div>))}</div></div>
            </div></div>
          </div>
        </div>
      </section>

      <footer className={`max-w-[1100px] mx-auto mt-8 border-t mx-3 md:mx-auto pt-8 pb-8 ${isDark ? "border-white/[0.06]" : "border-black/[0.06]"}`}>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 px-6 md:px-2">
          <div className="pl-1"><div className="flex items-center gap-2"><img src={isDark ? "/logo-dark.png" : "/logo.png"} className="w-10 h-10 object-contain" alt="" /><img src={isDark ? "/velora-text.png" : "/velora-white-text-logo.png"} className="h-7 object-contain" alt="" /></div><p className={`text-[12px] mt-3 ${isDark ? "text-white/40" : "text-black/40"}`}>Velora - Digital Product Lab. We engineer fast, SEO & AdSense-ready products for founders.</p></div>
          <div className="pl-2 md:pl-4"><p className="font-bold text-[13px] mb-3">Quick Links</p><div className={`flex flex-col gap-2.5 text-[13px] ${isDark ? "text-white/50" : "text-black/50"}`}><a href="#products" className="hover:text-[#FF7A1A]">Our Products</a><a href="#contact" className="hover:text-[#FF7A1A]">Start a Project</a><a href="https://lorem-pro-tool.run4ravish.workers.dev/write-for-us" target="_blank" rel="noopener noreferrer" className="text-emerald-400 font-bold hover:text-emerald-300">✍️ Write For Us - FREE DoFollow</a></div></div>
          <div className="pl-2 md:pl-4"><p className="font-bold text-[13px] mb-3">Legal</p><div className={`flex flex-col gap-2.5 text-[13px] ${isDark ? "text-white/50" : "text-black/50"}`}><button onClick={()=>setActiveModal("Disclaimer")} className="text-left hover:text-[#FF7A1A]">Disclaimer</button><button onClick={()=>setActiveModal("Privacy")} className="text-left hover:text-[#FF7A1A]">Privacy Policy</button><button onClick={()=>setActiveModal("About")} className="text-left hover:text-[#FF7A1A]">About Us</button><button onClick={()=>setActiveModal("Terms")} className="text-left hover:text-[#FF7A1A]">Terms & Conditions</button></div></div>
          <div className="pl-2 md:pl-4"><p className="font-bold text-[13px] mb-3">Contact</p><p className={`text-[13px] ${isDark ? "text-white/50" : "text-black/50"}`}>hello@velora.dev</p><p className={`text-[13px] mt-1 ${isDark ? "text-white/50" : "text-black/50"}`}>WhatsApp: +91 82997 46179</p><p className={`text-[11px] mt-2 ${isDark ? "text-white/30" : "text-black/30"}`}>Founded by Yadav Ravish</p></div>
        </div>
        <p className={`text-center text-[10px] mt-8 tracking-[0.2em] ${isDark ? "text-white/20" : "text-black/20"}`}>© 2024 VELORA • hello@velora.dev • All rights reserved</p>
      </footer>

      {/* FLOATING WHATSAPP */}
      <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=Hi%20Ravish,%20I%20want%20to%20build%20a%20website!`}
        target="_blank" rel="noopener noreferrer"
        className="fixed bottom-5 right-5 z-[90] bg-[#25D366] w-[56px] h-[56px] rounded-full flex items-center justify-center text-[28px] shadow-[0_0_25px_rgba(37,211,102,0.6)] hover:scale-110 transition-all animate-bounce">
        💬
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white animate-ping"></span>
      </a>

      {activeModal && (
        <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur flex items-center justify-center p-4" onClick={()=>setActiveModal(null)}>
          <div className={`border rounded-2xl p-6 max-w-[600px] w-full max-h-[85vh] overflow-y-auto ${isDark ? "bg-[#15151F] border-white/10" : "bg-white border-black/10"}`} onClick={e=>e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-[18px]">{activeModal}</h3>
              <button onClick={()=>setActiveModal(null)} className={isDark ? "text-white/50" : "text-black/50"}>✕</button>
            </div>
            <div className="text-center mb-4">
              <a href="https://velora-cloud.run4ravish.workers.dev/" target="_blank" rel="noopener noreferrer" title="Visit Velora - Digital Product Lab, Founded by Yadav Ravish">
                <img src={isDark ? "/logo-dark.png" : "/logo.png"} alt="Velora Logo - Digital Product Lab by Yadav Ravish" className="w-[120px] h-auto rounded-xl mx-auto cursor-pointer" />
              </a>
              <p className="text-[12px] text-[#FF7A1A] font-bold mt-1">Velora — Digital Product Lab, Founded by Yadav Ravish • Click Logo To Visit Developer Website</p>
            </div>
            <div className={`text-[13px] leading-relaxed ${isDark ? "text-white/70" : "text-black/70"}`}>
              {activeModal==="About" && (
                <div>
                  <h2 className="text-[20px] font-bold text-black dark:text-white mb-2">About Velora - Digital Product Lab & Online Startup</h2>
                  <p className="mb-3"><strong>Velora is a Digital Product Lab and online startup</strong> founded by <strong>Yadav Ravish</strong>. Velora is a modern platform that engineers <strong>websites, web apps, mobile apps, SaaS products, boilerplates, AI tools, free online tools, image hosting & e-commerce</strong> for students, creators, startups, and small businesses in India and worldwide.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">What Does Velora Build?</h3>
                  <ul className="list-disc pl-5 mb-3 space-y-1">
                    <li><strong>Websites & Web Apps:</strong> Fast, SEO-friendly business websites, portfolio websites, and e-commerce websites.</li>
                    <li><strong>SaaS Tools & Platforms:</strong> Complete SaaS products like Lorem Pro Tool - 26+ free online tools in one place.</li>
                    <li><strong>AI Tools & Automation:</strong> AI Detector, AI content tools, YouTube tools, and AI automation workflows.</li>
                    <li><strong>Boilerplates & Starters:</strong> Ready-to-launch Next.js, React, and Cloudflare boilerplates for developers.</li>
                    <li><strong>ImgBazar - Free Image Hosting:</strong> Upload image, get Direct Link, use in Blogger, Bazaru & anywhere.</li>
                    <li><strong>Bazaru - E-commerce:</strong> Fast online shopping website with product management.</li>
                    <li><strong>Creator Utilities:</strong> Word Counter, SIP Calculator, FD Calculator, YouTube Thumbnail Downloader, and more.</li>
                  </ul>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">Our Projects</h3>
                  <p className="mb-3">We have already developed many projects like <strong>Lorem Pro Tool</strong> - a free all-in-one tools website with 26+ tools like Lorem Ipsum Generator, Word Counter, SIP Calculator, Income Tax Calculator, and YouTube Tools. <strong>ImgBazar</strong> - free image hosting on Cloudflare R2. <strong>Bazaru</strong> - e-commerce. And many more upcoming SaaS, AI tools, and boilerplates are coming soon under Velora.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">Our Vision</h3>
                  <p>Our vision at Velora is simple - Build fast, beautiful, and useful digital products that anyone can use for free or at low cost. Founded by Yadav Ravish, Velora believes every creator should have premium tools without paying heavy prices.</p>
                  <p className="mt-3">Want your own website, SaaS, or tool? Visit <a href="https://velora-cloud.run4ravish.workers.dev/" target="_blank" rel="noopener noreferrer" className="text-[#FF7A1A] font-bold">velora-cloud.run4ravish.workers.dev</a></p>
                </div>
              )}
              {activeModal==="Contact" && (
                <div>
                  <h2 className="text-[20px] font-bold text-black dark:text-white mb-2">Contact Velora - Get Your Website, App & SaaS Built</h2>
                  <p className="mb-3">Have a project in mind? <strong>Contact Velora</strong> for <strong>website development, web app development, SaaS development, AI tools, boilerplates, image hosting like ImgBazar, e-commerce like Bazaru, and custom online tools</strong>. Velora is founded by <strong>Yadav Ravish</strong> and we reply within 2 hours.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">Contact Details</h3>
                  <div className="bg-black/5 dark:bg-white/5 p-3 rounded-xl mb-3">
                    <p><strong>Email:</strong> hello@velora.dev</p>
                    <p><strong>WhatsApp:</strong> +91 82997 46179</p>
                    <p><strong>Website:</strong> <a href="https://velora-cloud.run4ravish.workers.dev/" target="_blank" rel="noopener noreferrer" className="text-[#FF7A1A] font-bold">velora-cloud.run4ravish.workers.dev</a></p>
                    <p><strong>Our Products:</strong> Lorem Pro Tool - 26+ Free Online Tools, ImgBazar, Bazaru</p>
                    <p><strong>Founder:</strong> Yadav Ravish</p>
                  </div>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">What Can We Build For You?</h3>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Business Website, Portfolio Website, Blog Website</li>
                    <li>SaaS Product, AI Tool Website, Tools Website like Lorem Pro Tool</li>
                    <li>Image Hosting Website like ImgBazar, E-commerce like Bazaru</li>
                    <li>Next.js Boilerplate, React App, Landing Page</li>
                    <li>YouTube Tools, Finance Calculators, SEO Tools</li>
                  </ul>
                  <p className="mt-3">Email us at <strong>hello@velora.dev</strong> for projects, collaborations, and inquiries. Or click on Velora logo above to visit our developer website.</p>
                </div>
              )}
              {activeModal==="Disclaimer" && (
                <div>
                  <h2 className="text-[20px] font-bold text-black dark:text-white mb-2">Disclaimer - Velora & Lorem Pro Tool</h2>
                  <p className="mb-3">The information and tools provided by <strong>Velora</strong> and <strong>Lorem Pro Tool</strong> are for general, educational, and informational purposes only. <strong>Velora is a Digital Product Lab founded by Yadav Ravish</strong> that engineers websites, SaaS products, AI tools, boilerplates, image hosting, e-commerce and free online tools.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">1. General Information</h3>
                  <p className="mb-3">While we try to keep all tools like SIP Calculator, FD Calculator, Income Tax Calculator, Word Counter, and YouTube Tools accurate, we make no warranties about completeness, reliability, or accuracy. Any reliance you place on such information is at your own risk.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">2. Financial Tools</h3>
                  <p className="mb-3">Our finance calculators provide only estimates. Velora is not a financial advisor, bank, or CA. Please consult a professional before taking financial decisions.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">3. Generated Content</h3>
                  <p className="mb-3">Fake data, lorem ipsum, fancy text, and other generated content should not be used for illegal or fraudulent purposes. It is only for testing, designing, and demo purposes.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">4. Liability</h3>
                  <p>Velora, Lorem Pro Tool, ImgBazar, Bazaru and founder Yadav Ravish shall not be liable for any loss or damage arising from use of this website. For questions, contact us at hello@velora.dev or visit <a href="https://velora-cloud.run4ravish.workers.dev/" target="_blank" rel="noopener noreferrer" className="text-[#FF7A1A] font-bold">Velora Website</a>.</p>
                </div>
              )}
              {(activeModal==="Privacy" || activeModal==="Privacy Policy") && (
                <div>
                  <h2 className="text-[20px] font-bold text-black dark:text-white mb-2">Privacy Policy - Velora</h2>
                  <p className="text-[12px] opacity-60 mb-3">Last Updated: November 06, 2026</p>
                  <p className="mb-3">At <strong>Velora</strong>, we respect your privacy. This policy explains how we handle information on Velora website and our products like <strong>Lorem Pro Tool</strong> - 26+ free online tools, <strong>ImgBazar</strong> & <strong>Bazaru</strong>. <strong>Velora is a Digital Product Lab founded by Yadav Ravish</strong> that builds websites, SaaS, AI tools, boilerplates, and creator utilities.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">1. Data Collection</h3>
                  <p className="mb-3">We do not collect, store, or ask for any personal data. No login, no signup, no email required. You can use all our tools directly. Your input stays in your browser only.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">2. Processing</h3>
                  <p className="mb-3">All text generation, calculations, and tool processing happens 100% inside your browser. It is not sent to or saved on our servers.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">3. Cookies & Analytics</h3>
                  <p className="mb-3">We use privacy-friendly analytics like Google Analytics to understand total visitors and improve our products. We do not track personal identity.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">4. AdSense & Third Parties</h3>
                  <p className="mb-3">Google AdSense may use cookies to show relevant ads. You can manage ad personalization in your Google Ad Settings. Google&apos;s DART cookie may be used to serve ads based on your visit.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">5. Contact Us</h3>
                  <p>If you have any questions about this Privacy Policy, contact us at <strong>hello@velora.dev</strong> or visit <a href="https://velora-cloud.run4ravish.workers.dev/" target="_blank" rel="noopener noreferrer" className="text-[#FF7A1A] font-bold">velora-cloud.run4ravish.workers.dev</a></p>
                </div>
              )}
              {(activeModal==="Terms" || activeModal==="Terms & Conditions" || activeModal==="Terms and Conditions") && (
                <div>
                  <h2 className="text-[20px] font-bold text-black dark:text-white mb-2">Terms & Conditions - Velora</h2>
                  <p className="text-[12px] opacity-60 mb-3">Last Updated: November 06, 2026</p>
                  <p className="mb-3">Welcome to <strong>Velora</strong>. By using our website <a href="https://velora-cloud.run4ravish.workers.dev/" target="_blank" rel="noopener noreferrer" className="text-[#FF7A1A] font-bold">velora-cloud.run4ravish.workers.dev</a> and our products like <strong>Lorem Pro Tool, ImgBazar & Bazaru</strong>, you agree to these Terms & Conditions. <strong>Velora is a Digital Product Lab founded by Yadav Ravish</strong> that engineers websites, web apps, SaaS products, AI tools, boilerplates, image hosting, e-commerce and free online tools. Please read these terms carefully.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">1. Acceptance of Terms</h3>
                  <p className="mb-3">By accessing Velora website or using Lorem Pro Tool, ImgBazar, Bazaru and other Velora products, you agree to follow these terms. If you do not agree, please do not use our website or services.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">2. Use of Our Services</h3>
                  <p className="mb-3">You can use our free tools like Word Counter, SIP Calculator, Lorem Ipsum Generator, YouTube Thumbnail Downloader, and AI Detector for personal, educational, and commercial purposes. You agree NOT to use our tools for any illegal, harmful, fraudulent, or abusive activity.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">3. Intellectual Property</h3>
                  <p className="mb-3">All content, design, logo, code, boilerplates, and tools on Velora website are owned by Velora. You cannot copy, resell, or claim our Velora logo, brand name, or source code as your own without written permission from Yadav Ravish.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">4. Client Projects & Services</h3>
                  <p className="mb-3">If you hire Velora for website development, SaaS development, AI tool, image hosting, e-commerce or boilerplate development, project timeline, price, and delivery will be discussed on email before starting work. Advance payment may be required for custom projects. Once delivered, client is responsible for maintaining their own website unless maintenance plan is taken.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">5. Free Tools - No Warranty</h3>
                  <p className="mb-3">All free tools are provided AS IS, without any warranty. Finance calculators like SIP, FD, Income Tax Calculator give only estimates. Velora is not responsible for any financial loss based on these estimates.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">6. Limitation of Liability</h3>
                  <p className="mb-3">Velora, Lorem Pro Tool, ImgBazar, Bazaru and founder Yadav Ravish shall not be liable for any direct, indirect, or consequential loss or damage arising from use of our website, tools, or services.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">7. Changes To Terms</h3>
                  <p className="mb-3">Velora may update these Terms & Conditions at any time to reflect new products, services, or legal requirements. Updated terms will be shown on this page with new date.</p>
                  <h3 className="text-[16px] font-bold text-black dark:text-white mt-4 mb-1">8. Contact Us</h3>
                  <p>If you have any questions about these Terms, contact us at <strong>hello@velora.dev</strong> or visit <a href="https://velora-cloud.run4ravish.workers.dev/" target="_blank" rel="noopener noreferrer" className="text-[#FF7A1A] font-bold">velora-cloud.run4ravish.workers.dev</a>. Thank you for using Velora.</p>
                </div>
              )}
            </div>
            <button onClick={()=>setActiveModal(null)} className="mt-5 w-full py-2.5 bg-[#FF7A1A] rounded-lg font-bold text-white">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
