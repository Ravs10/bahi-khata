// lib/shop.ts - Kaunsi Dukaan Active hai?
// Teri Rav Kirana wali ID - Default me ye rahegi, taaki pehli baar khali na dikhe
const DEFAULT_SHOP_ID = '88c4723e-c275-4ad2-9fc0-dfc3631afad1'
const DEFAULT_SHOP_NAME = 'Rav Kirana Store'

export function getCurrentShopId() {
  if (typeof window === 'undefined') return DEFAULT_SHOP_ID
  return localStorage.getItem('current_shop_id') || DEFAULT_SHOP_ID
}
export function getCurrentShopName() {
  if (typeof window === 'undefined') return DEFAULT_SHOP_NAME
  return localStorage.getItem('current_shop_name') || DEFAULT_SHOP_NAME
}
export function setCurrentShop(name: string, id: string) {
  localStorage.setItem('current_shop_id', id)
  localStorage.setItem('current_shop_name', name)
  window.location.reload()
}
