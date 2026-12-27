// ⭐ Poori app ka ek hi niyam: ginna aur dikhana hamesha India ke time se
// Database me time UTC me rehta hai, use seedha kaat ke din ya mahina mat nikaalo

const TZ = 'Asia/Kolkata'

// Kisi bhi time ki India wali tareekh, jaise 2026-12-27
export function istDate(d: any) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d))
}

// Kisi bhi time ka India wala mahina, jaise 2026-12
export function istMonth(d: any) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit' }).format(new Date(d))
}

// Aaj ki tareekh India ke hisaab se
export function aajIST() {
  return istDate(new Date())
}

// Chal raha mahina India ke hisaab se
export function mahinaIST() {
  return istMonth(new Date())
}

// Pichhla mahina, jaise 2026-12 ka 2026-11
export function prevMonthOf(m: string) {
  const d = new Date(m + '-01T00:00:00')
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// User ne jo tareekh chuni, use din ke beech me save karo
// Taaki wo idhar udhar ke din me na khisak jaye
export function tareekhSave(d: string) {
  return d ? new Date(`${d}T12:00:00+05:30`).toISOString() : new Date().toISOString()
}

// Dikhane ke liye tareekh, India ke hisaab se
export function dikhaoTareekh(d: any) {
  return new Date(d).toLocaleDateString('en-IN', { timeZone: TZ })
}

// Dikhane ke liye tareekh aur time, India ke hisaab se
export function dikhaoTime(d: any) {
  return new Date(d).toLocaleString('en-IN', { timeZone: TZ })
}
