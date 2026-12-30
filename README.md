# 📒 Bahi-Khata
### Tumhari Dukaan Ki Nayi Bahi

**Full Dukaan Software** — Billing, Udhaar, Stock aur Profit, sab ek hi app me.

Dukaan wala roz ka hisaab phone se chala sakta hai. Cash, UPI QR aur Udhaar, teeno ka bill katega. Kaun kitna lena hai, supplier ko kitna dena hai, mahine me kitna munafa hua, sab apne aap niklega. Kuch bharna nahi hai, bas bill kaato aur kharcha likho.

> Designed and developed by **Velora Cloud** — founded by **Yadav Ravish**
> 🌐 velora-cloud.run4ravish.workers.dev

---

## 📚 3 Bahi

1. **Udhaar Bahi** — Udhaar / Jama, graahak aur supplier dono ka
2. **Stock Bahi** — Stock / Product, kharid daam aur bechne ka daam
3. **Rokad Bahi** — Cash / UPI / Kharcha, galla aur munafa

---

## ✨ Kya Kya Hai

### 🏪 Multi Shop
- Ek Owner ki kitni bhi dukaan, ek click me Switch
- Ek se zyada dukaan wale Owner ko apna alag Dashboard, sab dukaan ka kul hisaab ek jagah
- Har dukaan ka data alag, ek ka hisaab dusri me nahi milta
- Dukaan ki category ke hisaab se placeholder badalte hai: Medical me Paracetamol, Hardware me Keel
- Category: Kirana, Medical, Kapda / Cloth, Mobile, Hardware, Cosmetic, Bakery, General Store, Other

### 🧾 Billing
- Cash, UPI QR aur Credit (Udhaar) bill
- Dukaan ki UPI ID daal do toh bill par QR apne aap banega, rakam aur dukaan ka naam bhara milega
- Cash + UPI mila ke bhi bill kat sakta hai
- Paise aaye toh PAID, na aaye toh udhaar me jayega aur QR wala bill WhatsApp par bhej sakte ho
- Udhaar wale bill par QR kul baki ka banta hai

### 📒 Credit Ledger
- Har graahak ka udhaar aur jama alag alag
- Pending kitna hai, kitne graahak se lena hai
- Purana udhaar vasool hona bikri nahi gina jata

### 📦 Stock
- Saaman jodo, kharid daam aur bechne ka daam bharo
- Bill kat-te hi stock apne aap ghat-ta hai
- 🔴 Low Stock Alert: 5 ya usse kam bacha toh chetaavni
- 🟠 Faltu Stock: 30 din se zyada ka pada saaman aur usme fasa paisa

### 🚚 Supplier / Purchase
- Maal kaha se aaya, kitne ka aaya, kitna diya, kitna dena bacha
- Cash ya UPI, paisa kaise diya wo bhi likha jata hai
- Purchase yahi se daalo, Profit page se nahi, warna ek kharid do jagah pad jayegi

### 💸 Kharcha
- Kiraya, bijli, tankhwah, transport, packing aur 18 category
- Cash ya UPI chunna hota hai, UPI wala galle me kam nahi dikhega
- Purana kharcha usi din ki tareekh se daal sakte ho
- Ghar ke liye nikala paisa (Owner Drawing) munafe me nahi kat-ta

### 💰 Monthly Profit
- **Sab automatic hai, kuch bharna nahi hai**
- Pada maal app stock aur kharid daam se khud nikaalta hai aur khud save bhi karta hai
- Formula: `Munafa = Bikri - Laagat - Kharcha`
- Formula: `Laagat = Shuruaat ka maal + Kharida maal - Bacha maal`
- Pehle mahine me shuruaat ka maal app khud nikaal lega
- Bikri teen hisso me: Cash, UPI, Udhaar. Cancel aur Return ghata ke
- Galla (Cash in Hand) alag dikhta hai, usme sirf Cash gina jata hai, UPI bank me jata hai
- Pichhle 6 mahine ka graph
- CSV Download, Print / PDF aur WhatsApp Share

### 💵 Cash Milan
- Raat ko dukaan band karte time kholo
- App batayega galle me kitna hona chahiye, tum gin ke likho kitna nikla
- UPI se diya kharcha aur supplier ka paisa app apne aap gin lega

### 👔 Manager aur Staff
- Teen role: 👑 Owner, 👔 Manager, 👷 Staff
- **Owner kisi ke neeche nahi hota**, use Manager ya Staff nahi bana sakte
- **Ek aadmi sirf ek dukaan ka** Manager ya Staff ho sakta hai. Ye rok database me hai
- Manager bada kaam khud nahi kar sakta: dukaan Trash karna, Staff hatana, naya Staff jodna, sab Owner Approval se hoga
- Har request me Reason likhna padega, Owner ko wahi dikhega
- 🔄 Transfer: Staff ko dusri dukaan bhejo, role bhi badal sakte ho
- Har dukaan ke log ki list: naam, number, email, poora address, 📞 Call aur 💬 WhatsApp button
- Number aur address sirf Owner ko dikhta hai, Manager Staff ko sirf apna

### 🚚 Stock Transfer
- Ek dukaan se dusri dukaan maal bhejne ki request
- Owner approve kare tabhi maal hilega, quantity ghata bhi sakte ho
- Poora record Transfer History me

### 💾 Backup, Trash aur Restore
- Har dukaan ka poora backup ek file me: product, customer, bill, udhaar, kharcha, supplier, sales, sab
- Trash me dukaan kahin nahi dikhti, staff bhi nahi ghus sakta, par data nahi udta
- ↩️ Wapas Lao dabate hi jaise thi waisi aa jayegi
- ☠️ Hamesha ke liye Delete sirf Trash ke andar se, dukaan ka naam type karke
- Backup se dukaan wapas khadi ho jayegi. Staff dobara jodna padega, data saara aa jayega
- Purani backup file (version 1) bhi restore hogi

### 📊 Reports
- Daily Report, Stock Report, Download Report
- All Shops Report: sab dukaan ek saath, chaar graph ke saath
- Shop Profit Graph

### 🔔 Reminder
- Kis graahak se kitna lena hai, WhatsApp par yaad dilao

---

## 👑 Super Admin Panel

Poora control ek jagah, sirf Super Admin ko dikhta hai.

- **📊 Dashboard:** Total kamai, aaj ki kamai, kul Owner, Trial wale, Paid wale, Blocked, Payment Pending, kiska number aur address khaali hai
- **🏆 Top 10 Dukaan** sabse zyada sale wali, aur naye 10 Owner
- **⚠️ Plan khatam hone wale** 3 din pehle dikh jayenge, Notify, +30 Din aur 🎁 Grace wahi se
- **💰 Payments:** Receipt ki photo yahi dikhegi. Approve karte hi plan on, bache hue din bhi bachenge. Manual Payment bhi add kar sakte ho
- **💳 Meri UPI aur Plan ke Daam:** Yaha jo daaloge wahi sab dukaan walon ke Payment page par dikhega, QR bhi isi UPI ka banega
- **👥 Users:** Naam, email, number, sheher, rajya ya PIN code se search. Block, Role badlo, +30 Din, Grace, Number daalo, Backup, Delete
- **📢 Notice:** Sab ko ya ek Owner ko, offer aur timer ke saath
- **📜 Activity Log:** Kaun kab kya kiya, last 100
- **🛠️ Control:** Sabki ya ek Owner ki app band karo (Maintenance), Feature On/Off karo, Free ya Paid plan lagao, Backup lo aur Restore karo
- **📲 WhatsApp Broadcast:** Sab ko, sirf Trial walo ko, sirf Paid walo ko ya plan khatam hone walo ko
- **👁️ Dukaan Dekho:** Kisi bhi Owner ki dukaan me ghus ke dekho, password nahi chahiye. Upar laal patti aayegi taaki galti se kuch badal na jaye

---

## 💳 Plan aur Feature

- Free Trial, fir Paid Plan
- Plan khatam hone se 30 din pehle yaad dilayega, 3 din bache toh laal dabba band nahi hoga
- 🎁 Grace: kuch din ki mohlat, dukaan wale ko pata nahi chalega
- Feature alag alag band kar sakte ho: 🧾 Billing, 🔔 Reminder, 💰 Profit, 📊 Reports, 📥 Download Report
- Maintenance Mode: sabki app band, sirf Super Admin ki chalegi

---

## 🛠️ Tech

| Cheez | Kya use hua |
| --- | --- |
| Frontend | Next.js (App Router), React, TypeScript |
| Database aur Login | Supabase |
| Style | Inline style aur CSS animation, koi library nahi |
| Time | Hamesha India ka time (Asia/Kolkata), database me UTC |
| Language | Hinglish, dukaan wale ki apni bhasha me |

### Ek niyam yaad rakho
Ginna aur dikhana hamesha India ke time se hoga. Database me time UTC me rehta hai, use seedha kaat ke din ya mahina mat nikaalo. Iske liye `lib/ist.ts` hai.

---

## 📁 Folder

```
app/
  page.tsx              Dashboard
  all-shops/            Owner ka apna dashboard, sab dukaan ek saath
  shop-setup/           Dukaan banao, UPI daalo, Manager Staff jodo
  approvals/            Manager ki request, haan ya na
  billing/              Bill kaato, Cash UPI Udhaar
  products/             Stock
  customers/            Graahak
  ledger/               Udhaar khata
  suppliers/            Supplier aur Purchase
  kharcha/              Roz ka kharcha
  profit/               Mahine ka munafa, sab automatic
  cash-milan/           Raat ko galla milao
  reports/              Daily Report
  stock-report/         Stock Report
  download-report/      File me report utaaro
  shop-profit-graph/    Munafa tasveer me
  reminders/            Udhaar ki yaad
  pay/                  Plan lo, Renew karo
  profile/              Naam, number, address, password
  super-admin/          Poora control
  login/ signup/
components/
  AppHeader.tsx         Upar wali patti, neeche wala menu, Developer page
lib/
  supabase.ts
  shop.ts               Plan check, role, dukaan badalna, impersonate
  placeholders.ts       Category ke hisaab se example
  ist.ts                India ka time
  backup.ts             Backup, Restore, Trash
  auth.ts
  activity.ts           Kaun kab kya kiya
```

---

## 🚀 Chalao Kaise

```bash
npm install
npm run dev
```

`.env.local` me Supabase ki key daalo:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

---

## ⚠️ Kuch Pakke Niyam

1. Ek Owner ki ek naam ki ek hi dukaan hogi. Ram Store aur ram store ek hi naam hai.
2. Ek number poore app me sirf ek aadmi ka hoga, aur poora 10 ank ka hoga. Owner apna wahi number apni saari dukaanon par de sakta hai.
3. Owner kisi ke neeche nahi hota aur ek aadmi sirf ek dukaan ka hota hai.
4. Maal kharidna Supplier page se, kharcha Kharcha page ya Profit page se. Ek hi cheez do jagah mat daalo.
5. Har saaman ka kharid daam Stock page par bharo, bina iske munafa andaza hai.
6. UPI ID daalne ke baad apne phone se QR scan karke naam zaroor dekh lo. Galat UPI matlab paise kisi aur ke khaate me.
7. Bill kaatne se pehle dukaan ka naam dekh lo, sahi dukaan me ho ya nahi.
8. Backup file jiske haath lagi, woh poora hisaab dekh sakta hai. Sambhal kar rakho.

---

## 🔮 Aage Ka Plan

- 🌍 Global Support: Language Hindi / English, Currency INR / USD / AED / GBP / EUR, Country IN / US / AE / GB

---

## 👨‍💻 Developer

**Velora Cloud** — founded by **Yadav Ravish**

Hum banate hai: 🌐 Websites, 📱 Apps, 🧾 ERP, ☁️ SaaS, 🧩 Boilerplates

✨ **We are open for new projects.** Have an idea for your business? Let us build it for you.

- 🌐 velora-cloud.run4ravish.workers.dev
- 📞 +91 8299746179

Made with ❤️ in India by Velora Cloud
