import { getCurrentShopType, getCurrentShopName } from './shop'

const DATA: any = {
  'Kirana': { item: 'Aata 5kg', item2: 'Daal 1kg', customer: 'Ramesh Bhaiya', unit: 'kg', search: 'Aata, Daal, Chawal', offer: 'Diwali par sab saaman par 10% chhoot' },
  'Medical': { item: 'Paracetamol 650', item2: 'Cough Syrup 100ml', customer: 'Sharma Ji', unit: 'strip', search: 'Paracetamol, Syrup, Tablet', offer: 'BP aur Sugar check bilkul muft' },
  'Kapda / Cloth': { item: 'Shirt L Size', item2: 'Saree Cotton', customer: 'Priya Didi', unit: 'pcs', search: 'Shirt, Saree, Kurta', offer: 'Naya collection aaya hai, 20% chhoot' },
  'Mobile': { item: 'Cover Samsung M14', item2: 'Charger 25W', customer: 'Rohit', unit: 'pcs', search: 'Cover, Charger, Earphone', offer: 'Cover aur glass par khaas chhoot' },
  'Hardware': { item: 'Keel 2 inch', item2: 'Paint 1 litre', customer: 'Mistri Ji', unit: 'kg', search: 'Keel, Paint, Pipe', offer: 'Paint par khaas daam, aaj hi le jaiye' },
  'Cosmetic': { item: 'Lipstick Red', item2: 'Face Wash 100ml', customer: 'Neha', unit: 'pcs', search: 'Lipstick, Cream, Shampoo', offer: 'Naya makeup stock aaya hai' },
  'Bakery': { item: 'Cake 500g', item2: 'Bread Badi', customer: 'Birthday Order', unit: 'pcs', search: 'Cake, Bread, Biscuit', offer: 'Birthday cake par 10% chhoot' },
  'General Store': { item: 'Sabun', item2: 'Notebook 200 page', customer: 'Ramesh', unit: 'pcs', search: 'Sabun, Notebook, Pen', offer: 'Sab saaman par khaas chhoot' },
  'Other': { item: 'Saaman ka Naam', item2: 'Dusra Saaman', customer: 'Customer ka Naam', unit: 'pcs', search: 'Saaman dhoondo', offer: 'Khaas offer, jaldi aaiye' },
}

function pehchano(type: string) {
  const t = String(type || '').trim().toLowerCase()
  if (t.includes('medical') || t.includes('pharma') || t.includes('dawai')) return 'Medical'
  if (t.includes('kapda') || t.includes('cloth') || t.includes('garment')) return 'Kapda / Cloth'
  if (t.includes('mobile') || t.includes('phone')) return 'Mobile'
  if (t.includes('hardware') || t.includes('paint')) return 'Hardware'
  if (t.includes('cosmetic') || t.includes('beauty')) return 'Cosmetic'
  if (t.includes('bakery') || t.includes('cake')) return 'Bakery'
  if (t.includes('general')) return 'General Store'
  if (t.includes('kirana') || t.includes('grocery')) return 'Kirana'
  return ''
}

export function shopTypeData(type?: string, shopName?: string) {
  const category = pehchano(type || getCurrentShopType())
  // ⭐ Category General Store aaye par dukaan ke naam me kuch aur ho, toh naam wala lo
  if (!category || category === 'General Store') {
    const naamWali = pehchano(shopName || getCurrentShopName())
    if (naamWali && naamWali !== 'General Store') return DATA[naamWali]
  }
  return DATA[category || 'General Store']
}
export function itemExample() { return shopTypeData().item }
export function customerExample() { return shopTypeData().customer }
export function searchExample() { return shopTypeData().search }
export function defaultUnit() { return shopTypeData().unit }
