import { supabase } from './supabase'

// 💾 BACKUP / RESTORE / TRASH - Version 4
// Super admin aur owner dono ka backup ek hi dhanche ka hoga
// Staff aur transfers sahit pura restore hoga
// Har bade kaam ki entry activity_logs me jayegi, super admin ko ghanti me dikhegi

const TABLE_KEYS: Record<string, string> = {
  products: 'products',
  customers: 'customers',
  suppliers: 'suppliers',
  sales: 'sales',
  ledger: 'ledger',
  expenses: 'expenses',
  purchases: 'purchases',
  supplier_payments: 'supplierPayments',
  day_close: 'dayClose',
  stock_valuations: 'valuations',
  shop_members: 'shop_members',
}

function padho(backup: any, ...naam: string[]) {
  for (const n of naam) if (Array.isArray(backup[n])) return backup[n]
  return []
}

// 🔔 Super admin ke liye khabar - fail ho toh asli kaam nahi rukega
async function logActivity(action: string, detail: string, shopId?: string | null) {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('activity_logs').insert({
      user_id: user.id,
      user_email: user.email,
      shop_id: shopId || null,
      action,
      detail,
    })
  } catch (e) {}
}

async function fetchAll(table: string, col: string, val: string) {
  const all: any[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase.from(table).select('*').eq(col, val).range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    if (!data || data.length === 0) break
    all.push(...data)
    if (data.length < 1000) break
    from += 1000
  }
  return all
}

async function fetchAllIn(table: string, col: string, vals: string[]) {
  const all: any[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase.from(table).select('*').in(col, vals).range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    if (!data || data.length === 0) break
    all.push(...data)
    if (data.length < 1000) break
    from += 1000
  }
  return all
}

async function insertAll(table: string, rows: any[]) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from(table).insert(rows.slice(i, i + 500))
    if (error) throw new Error(`${table}: ${error.message}`)
  }
}

export async function downloadShopBackup(shopId: string) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Pehle login karo')

  const { data: shop, error } = await supabase.from('shops').select('*')
    .eq('id', shopId).eq('owner_id', user.id).single()
  if (error || !shop) throw new Error('Dukaan nahi mili')

  const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()

  const backup: any = {
    app: 'Bahi-Khata',
    version: 4,
    date: new Date().toISOString(),
    owner: p ? {
      id: p.id, email: p.email, full_name: p.full_name, phone: p.phone,
      address: p.address, city: p.city, state: p.state, pincode: p.pincode,
      role: p.role, plan: p.plan, status: p.status, plan_expiry: p.plan_expiry,
    } : { id: user.id, email: user.email },
    shops: [shop],
    payments: [],
  }

  for (const table of Object.keys(TABLE_KEYS)) {
    backup[TABLE_KEYS[table]] = await fetchAll(table, 'shop_id', shopId)
  }

  const saleIds = backup.sales.map((s: any) => s.id)
  const items: any[] = []
  for (let i = 0; i < saleIds.length; i += 50) {
    items.push(...await fetchAllIn('sale_items', 'sale_id', saleIds.slice(i, i + 50)))
  }
  backup.saleItems = items

  // ⭐ Transfers - is dukaan se gaya ya is dukaan me aaya, dono
  const [trF, trT] = await Promise.all([
    supabase.from('stock_transfers').select('*').eq('from_shop_id', shopId),
    supabase.from('stock_transfers').select('*').eq('to_shop_id', shopId),
  ])
  const trMap: any = {}
  ;[...(trF.data || []), ...(trT.data || [])].forEach((t: any) => { trMap[t.id] = t })
  backup.transfers = Object.values(trMap)
  const trIds = backup.transfers.map((t: any) => t.id)
  backup.transferItems = []
  for (let i = 0; i < trIds.length; i += 50) {
    backup.transferItems.push(...await fetchAllIn('stock_transfer_items', 'transfer_id', trIds.slice(i, i + 50)))
  }

  const safeName = (shop.shop_name || 'dukaan').replace(/[^\w\- ]/g, '').trim().replace(/\s+/g, '-')
  const date = new Date().toISOString().slice(0, 10)
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `backup-${safeName}-${date}.json`
  a.click()
  URL.revokeObjectURL(url)

  await logActivity('Backup Liya', `${shop.shop_name} ka backup download kiya`, shopId)
  return backup
}

export async function restoreShopBackup(file: File) {
  const text = await file.text()
  let backup: any
  try { backup = JSON.parse(text) } catch (e) { throw new Error('Ye backup wali file nahi hai') }
  if (backup?.app !== 'Bahi-Khata' || !Array.isArray(backup.shops) || backup.shops.length === 0) {
    throw new Error('Ye Bahi-Khata ki backup file nahi hai')
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Pehle login karo')

  const data: Record<string, any[]> = {
    products: padho(backup, 'products'),
    customers: padho(backup, 'customers'),
    suppliers: padho(backup, 'suppliers'),
    sales: padho(backup, 'sales'),
    ledger: padho(backup, 'ledger'),
    expenses: padho(backup, 'expenses'),
    purchases: padho(backup, 'purchases'),
    supplier_payments: padho(backup, 'supplier_payments', 'supplierPayments'),
    day_close: padho(backup, 'day_close', 'dayClose'),
    stock_valuations: padho(backup, 'stock_valuations', 'valuations'),
    shop_members: padho(backup, 'shop_members'),
    sale_items: padho(backup, 'sale_items', 'saleItems'),
    transfers: padho(backup, 'transfers'),
    transfer_items: padho(backup, 'transferItems', 'transfer_items'),
  }

  const createdShopIds: string[] = []
  const createdNames: string[] = []
  const shopMap: Record<string, string> = {}
  const map: Record<string, Record<string, string>> = {}
  const remap = (table: string, oldId: any) => (oldId ? (map[table]?.[oldId] || null) : null)
  let staffAdded = 0
  const staffErrors: string[] = []

  try {
    const { data: existing } = await supabase.from('shops').select('shop_name')
      .eq('owner_id', user.id).is('deleted_at', null)
    const taken = new Set((existing || []).map((x: any) => String(x.shop_name || '').trim().toLowerCase()))

    for (const s of backup.shops) {
      let baseName = (s.shop_name || 'Restored Dukaan').trim()
      while (/\(restored( \d+)?\)$/i.test(baseName)) {
        baseName = baseName.replace(/\s*\(restored( \d+)?\)$/i, '').trim()
      }
      if (!baseName) baseName = 'Restored Dukaan'

      let shopName = baseName
      if (taken.has(shopName.toLowerCase())) shopName = `${baseName} (Restored)`
      let n = 2
      while (taken.has(shopName.toLowerCase())) {
        shopName = `${baseName} (Restored ${n})`
        n++
      }
      taken.add(shopName.toLowerCase())

      const { data: newShop, error } = await supabase.from('shops').insert({
        shop_name: shopName,
        owner_name: s.owner_name,
        phone: s.phone,
        address: s.address,
        shop_type: s.shop_type,
        gst_no: s.gst_no,
        logo_url: s.logo_url,
        upi_id: s.upi_id,
        owner_id: user.id,
      }).select().single()
      if (error || !newShop) throw new Error('Dukaan nahi bani: ' + (error?.message || ''))
      shopMap[s.id] = newShop.id
      createdShopIds.push(newShop.id)
      createdNames.push(shopName)
    }

    const inBackup = (r: any) => !!shopMap[r.shop_id]

    for (const table of ['products', 'customers', 'suppliers']) {
      map[table] = {}
      const rows = data[table].filter(inBackup).map((r: any) => {
        const id = crypto.randomUUID()
        map[table][r.id] = id
        return { ...r, id, shop_id: shopMap[r.shop_id], owner_id: user.id, deleted_by: r.deleted_at ? user.id : null }
      })
      await insertAll(table, rows)
    }

    map.sales = {}
    const saleRows = data.sales.filter(inBackup).map((r: any) => {
      const id = crypto.randomUUID()
      map.sales[r.id] = id
      return { ...r, id, shop_id: shopMap[r.shop_id], customer_id: remap('customers', r.customer_id) }
    })
    await insertAll('sales', saleRows)

    const itemRows = data.sale_items
      .map((r: any) => ({
        ...r,
        id: crypto.randomUUID(),
        sale_id: remap('sales', r.sale_id),
        product_id: remap('products', r.product_id),
      }))
      .filter((r: any) => r.sale_id && r.product_id)
    await insertAll('sale_items', itemRows)

    const rest: Record<string, (r: any) => any> = {
      ledger: r => ({ ...r, customer_id: remap('customers', r.customer_id), deleted_by: r.deleted_at ? user.id : null }),
      expenses: r => ({ ...r }),
      purchases: r => ({ ...r, supplier_id: remap('suppliers', r.supplier_id) }),
      supplier_payments: r => ({ ...r, supplier_id: remap('suppliers', r.supplier_id) }),
      day_close: r => ({ ...r }),
      stock_valuations: r => ({ ...r }),
    }
    for (const table of Object.keys(rest)) {
      const rows = data[table].filter(inBackup).map((r: any) => {
        const { updated_at, ...saaf } = rest[table](r)
        return {
          ...saaf,
          id: crypto.randomUUID(),
          shop_id: shopMap[r.shop_id],
          owner_id: user.id,
        }
      })
      await insertAll(table, rows)
    }

    // ⭐ Transfers - dono dukaan backup me ho tabhi wapas aayega
    map.transfers = {}
    const trRows = data.transfers
      .filter((t: any) => shopMap[t.from_shop_id] && shopMap[t.to_shop_id])
      .map((t: any) => {
        const id = crypto.randomUUID()
        map.transfers[t.id] = id
        return { ...t, id, owner_id: user.id, from_shop_id: shopMap[t.from_shop_id], to_shop_id: shopMap[t.to_shop_id] }
      })
    await insertAll('stock_transfers', trRows)

    const trItemRows = data.transfer_items
      .map((r: any) => ({
        ...r,
        id: crypto.randomUUID(),
        transfer_id: remap('transfers', r.transfer_id),
        product_id: remap('products', r.product_id),
      }))
      .filter((r: any) => r.transfer_id && r.product_id)
    await insertAll('stock_transfer_items', trItemRows)

    // ⭐ Staff wapas jodo
    for (const m of data.shop_members.filter(inBackup)) {
      if (!m.user_id || m.user_id === user.id) continue

      const { data: purana } = await supabase.from('shop_members')
        .select('id, shop_id').eq('user_id', m.user_id).maybeSingle()

      if (purana) {
        const { data: puraniDukaan } = await supabase.from('shops')
          .select('id, deleted_at, shop_name').eq('id', purana.shop_id).maybeSingle()

        if (puraniDukaan && !puraniDukaan.deleted_at) {
          staffErrors.push(`Staff abhi "${puraniDukaan.shop_name}" me hai, wahi chhod diya`)
          continue
        }
        await supabase.from('shop_members').delete().eq('id', purana.id)
      }

      const { error } = await supabase.from('shop_members').insert({
        id: crypto.randomUUID(),
        shop_id: shopMap[m.shop_id],
        user_id: m.user_id,
        role: m.role,
        created_at: m.created_at,
      })
      if (error) staffErrors.push(error.message)
      else staffAdded++
    }
  } catch (e: any) {
    for (const id of createdShopIds) await deleteShopData(id).catch(() => {})
    throw new Error('Restore aadha reh gaya, dukaan saaf kar di. ' + e.message)
  }

  await logActivity(
    'Dukaan Restore Ki',
    `${createdNames.join(', ')} backup file se wapas laayi, staff ${staffAdded} jud gaye`,
    createdShopIds[0]
  )

  const result: any = createdShopIds
  result.staffAdded = staffAdded
  result.staffErrors = staffErrors
  result.staffInFile = data.shop_members.length
  return result
}

export async function trashShop(shopId: string) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Pehle login karo')
  const { data: shop } = await supabase.from('shops').select('shop_name')
    .eq('id', shopId).eq('owner_id', user.id).single()
  const { error } = await supabase.from('shops')
    .update({ deleted_at: new Date().toISOString(), deleted_by: user.id })
    .eq('id', shopId).eq('owner_id', user.id)
  if (error) throw new Error(error.message)
  await logActivity('Dukaan Trash Me Bheji', `${shop?.shop_name || 'Dukaan'} Trash me bheji`, shopId)
}

export async function untrashShop(shopId: string) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Pehle login karo')
  const { data: shop } = await supabase.from('shops').select('shop_name')
    .eq('id', shopId).eq('owner_id', user.id).single()
  const { error } = await supabase.from('shops')
    .update({ deleted_at: null, deleted_by: null })
    .eq('id', shopId).eq('owner_id', user.id)
  if (error) throw new Error(error.message)
  await logActivity('Dukaan Trash Se Wapas Laayi', `${shop?.shop_name || 'Dukaan'} Trash se wapas laayi`, shopId)
}

export async function getTrashedShops() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []
  const { data } = await supabase.from('shops').select('*')
    .eq('owner_id', user.id).not('deleted_at', 'is', null)
    .order('deleted_at', { ascending: false })
  return data || []
}

async function deleteShopData(shopId: string) {
  const sales = await fetchAll('sales', 'shop_id', shopId)
  const saleIds = sales.map((s: any) => s.id)
  for (let i = 0; i < saleIds.length; i += 50) {
    await supabase.from('sale_items').delete().in('sale_id', saleIds.slice(i, i + 50))
  }
  const { data: trs } = await supabase.from('stock_transfers').select('id')
    .or(`from_shop_id.eq.${shopId},to_shop_id.eq.${shopId}`)
  const trIds = (trs || []).map((t: any) => t.id)
  for (let i = 0; i < trIds.length; i += 50) {
    await supabase.from('stock_transfer_items').delete().in('transfer_id', trIds.slice(i, i + 50))
  }
  await supabase.from('stock_transfers').delete().or(`from_shop_id.eq.${shopId},to_shop_id.eq.${shopId}`)
  for (const t of ['ledger', 'sales', 'purchases', 'supplier_payments', 'expenses', 'day_close', 'stock_valuations', 'products', 'customers', 'suppliers', 'approval_requests', 'staff_requests', 'shop_members']) {
    await supabase.from(t).delete().eq('shop_id', shopId)
  }
  await supabase.from('shops').delete().eq('id', shopId)
}

export async function deleteShopForever(shopId: string) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Pehle login karo')
  const { data: shop } = await supabase.from('shops').select('id, deleted_at, shop_name')
    .eq('id', shopId).eq('owner_id', user.id).single()
  if (!shop) throw new Error('Dukaan nahi mili')
  if (!shop.deleted_at) throw new Error('Pehle Trash me bhejo, seedha delete nahi hoga')
  await deleteShopData(shopId)
  await logActivity('Dukaan Hamesha Ke Liye Delete', `${shop.shop_name} hamesha ke liye delete kar di`, shopId)
}
export async function deleteShopForeverSuper(shopId: string) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Pehle login karo')
  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (me?.role !== 'super_admin') throw new Error('Ye sirf Super Admin kar sakta hai')
  const { data: shop } = await supabase.from('shops').select('id, deleted_at, shop_name, owner_id').eq('id', shopId).single()
  if (!shop) throw new Error('Dukaan nahi mili')
  if (!shop.deleted_at) throw new Error('Pehle Trash me bhejo, seedha delete nahi hoga')
  await deleteShopData(shopId)
  await logActivity('Dukaan Hamesha Ke Liye Delete', `Super Admin ne ${shop.shop_name} hamesha ke liye delete kar di`, shopId)
}
