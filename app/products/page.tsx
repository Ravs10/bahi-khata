'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getCurrentShopId, getCurrentShopName, getMyRole, rokImpersonate, approvalBhejo, logKaam } from '../../lib/shop'
import { shopTypeData } from '../../lib/shopType'

const UNITS = ['pcs', 'packet', 'kg', 'gram', 'litre', 'ml', 'dozen', 'box', 'bottle', 'pouch', 'strip', 'pair', 'metre']

export default function Products() {
  const [ex, setEx] = useState<any>(shopTypeData())
  const [list, setList] = useState<any[]>([])
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [buyPrice, setBuyPrice] = useState('')
  const [unit, setUnit] = useState(shopTypeData().unit)
  const [stock, setStock] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'low' | 'out' | 'ok'>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editPrice, setEditPrice] = useState('')
  const [editBuyPrice, setEditBuyPrice] = useState('')
  const [editUnit, setEditUnit] = useState(shopTypeData().unit)
  const [editStock, setEditStock] = useState('')
  const [shopName, setShopName] = useState('Rav Kirana Store')
  const [barcode, setBarcode] = useState('')
  const [editBarcode, setEditBarcode] = useState('')
  const [location, setLocation] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanFor, setScanFor] = useState<'new' | 'edit'>('new')
  const [scanMsg, setScanMsg] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const videoRef = useRef<any>(null)
  const streamRef = useRef<any>(null)
  const rafRef = useRef<any>(null)
  const [showTransfer, setShowTransfer] = useState(false)
  const [myRole, setMyRole] = useState('owner')
  const [myEmail, setMyEmail] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [allShops, setAllShops] = useState<any[]>([])
  const [fromShopId, setFromShopId] = useState('')
  const [toShopId, setToShopId] = useState('')
  const [fromProducts, setFromProducts] = useState<any[]>([])
  const [transferCart, setTransferCart] = useState<any>({})
  const [transferSearch, setTransferSearch] = useState('')
  const [transfers, setTransfers] = useState<any[]>([])
  const [transferItems, setTransferItems] = useState<any[]>([])
  const [approveQty, setApproveQty] = useState<any>({})
  const [transferBusy, setTransferBusy] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [busy, setBusy] = useState(false)
  const [stockBusy, setStockBusy] = useState('')
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card')

  async function load() {
    const shopId = getCurrentShopId()
    setShopName(getCurrentShopName())
    if (shopId) {
      const { data: dukaan } = await supabase.from('shops').select('shop_name, shop_type').eq('id', shopId).single()
      if (dukaan) {
        const naya = shopTypeData(dukaan.shop_type, dukaan.shop_name)
        setEx({ ...naya })
        setUnit(naya.unit)
        setEditUnit(naya.unit)
        setShopName(dukaan.shop_name || getCurrentShopName())
        try {
          localStorage.setItem('current_shop_name', dukaan.shop_name || '')
          localStorage.setItem('current_shop_type', dukaan.shop_type || 'Kirana')
        } catch (e) { }
      }
    }
    const { data } = await supabase.from('products').select('*').eq('shop_id', shopId).is('deleted_at', null).order('created_at', { ascending: false })
    setList(data || [])
    loadTransferData(shopId)
  }

  useEffect(() => {
    load()
    try {
      const ishara = new URLSearchParams(window.location.search).get('transfer')
      if (ishara) setShowTransfer(true)
      if (ishara === 'history') setShowHistory(true)
    } catch (e) { }
  }, [])

  async function loadTransferData(currentShopId?: any) {
    try {
      const my: any = await getMyRole(supabase)
      setMyRole(my.role || 'owner'); setMyEmail(my.email || '')
      const shopIds: any[] = my.shopIds || []
      let shops: any[] = []
      if (shopIds.length > 0) {
        const { data } = await supabase.from('shops').select('*').in('id', shopIds).is('deleted_at', null)
        shops = data || []
      }
      if (shops.length === 0) {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data } = await supabase.from('shops').select('*').eq('owner_id', user.id).is('deleted_at', null)
          shops = data || []
        }
      }
      setAllShops(shops)
      const cur = currentShopId || getCurrentShopId()
      const curShop = shops.find((s: any) => s.id === cur) || shops[0]
      const oid = curShop?.owner_id || ''
      setOwnerId(oid)
      setFromShopId(prev => prev || cur || curShop?.id || '')
      setToShopId(prev => prev || (shops.find((s: any) => s.id !== (cur || curShop?.id))?.id || ''))
      const dukaanIds = shops.map((s: any) => s.id).filter(Boolean)
      if (cur && !dukaanIds.includes(cur)) dukaanIds.push(cur)
      if (dukaanIds.length > 0) {
        const { data: tr } = await supabase.from('stock_transfers').select('*')
          .or(`from_shop_id.in.(${dukaanIds.join(',')}),to_shop_id.in.(${dukaanIds.join(',')})`)
          .order('created_at', { ascending: false }).limit(30)
        setTransfers(tr || [])
        const ids = (tr || []).map((t: any) => t.id)
        if (ids.length > 0) {
          const { data: it } = await supabase.from('stock_transfer_items').select('*').in('transfer_id', ids)
          setTransferItems(it || [])
          const q: any = {}
          ;(it || []).forEach((x: any) => { q[x.id] = String(x.qty_manga) })
          setApproveQty(prev => ({ ...q, ...prev }))
        } else setTransferItems([])
      }
    } catch (e) { }
  }

  useEffect(() => {
    if (!fromShopId) return
    ;(async () => {
      const { data } = await supabase.from('products').select('*').eq('shop_id', fromShopId).is('deleted_at', null).order('name', { ascending: true })
      setFromProducts(data || [])
    })()
  }, [fromShopId, list])

  function shopNaam(id: string) {
    const s = allShops.find((x: any) => x.id === id)
    return s?.shop_name || s?.name || 'Dukaan'
  }

  // ⭐ NAYA - Transfer ka record dono dukaan me alag alag jayega
  async function recordKar(shopId: string, action: string, detail: string) {
    try {
      if (localStorage.getItem('impersonate_shop_id')) return
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !shopId) return
      await supabase.from('activity_logs').insert([{
        shop_id: shopId, user_id: user.id, user_email: user.email || '', action, detail,
      }])
    } catch (e) { }
  }

  const cartItems = Object.keys(transferCart).map(id => ({ product: fromProducts.find((p: any) => p.id === id), qty: Number(transferCart[id]) })).filter(x => x.product && x.qty > 0)
  const pendingTransfers = transfers.filter((t: any) => t.status === 'pending')

  async function maalHilao(t: any, items: any[]) {
    const { data: fromList } = await supabase.from('products').select('*').eq('shop_id', t.from_shop_id).is('deleted_at', null)
    const { data: toList } = await supabase.from('products').select('*').eq('shop_id', t.to_shop_id).is('deleted_at', null)
    const fromArr: any[] = fromList || []
    const toArr: any[] = toList || []
    for (const it of items) {
      const qty = Number(it.qty_gaya)
      if (qty <= 0) continue
      const src = fromArr.find((p: any) => p.id === it.product_id)
      if (!src) return `"${it.product_name}" bhejne wali dukaan me mila hi nahi. Shayad hata diya gaya hai.`
      if (Number(src.stock) < qty) return `"${src.name}" ka stock kam hai. Bacha hai ${src.stock}, bhej rahe ho ${qty}. Quantity ghata ke approve karo.`
    }
    const hoGaya: any[] = []
    async function wapasKaro() {
      for (const h of [...hoGaya].reverse()) {
        try {
          if (h.nayaBana) await supabase.from('products').delete().eq('id', h.dest.id)
          else await supabase.from('products').update({ stock: Number(h.dest.stock) - h.qty }).eq('id', h.dest.id)
          await supabase.from('products').update({ stock: Number(h.src.stock) + h.qty }).eq('id', h.src.id)
        } catch (e) { }
      }
    }
    for (const it of items) {
      const qty = Number(it.qty_gaya)
      if (qty <= 0) continue
      const src = fromArr.find((p: any) => p.id === it.product_id)
      const code = String(src.barcode || '').trim()
      let dest = src.serial_no ? toArr.find((p: any) => p.serial_no === src.serial_no) : null
      if (!dest) dest = code ? toArr.find((p: any) => String(p.barcode || '').trim() === code) : null
      if (!dest) dest = toArr.find((p: any) => String(p.name || '').trim().toLowerCase() === String(src.name || '').trim().toLowerCase())
      let nayaBana = false
      if (dest) {
        const { error: e2 } = await supabase.from('products').update({ stock: Number(dest.stock) + qty }).eq('id', dest.id)
        if (e2) { await wapasKaro(); return `"${src.name}" dusri dukaan me juda nahi: ${e2.message}\n\nGhabrao mat, jo stock ghata tha wo wapas kar diya hai.` }
      } else {
        const { data: naya, error: e3 } = await supabase.from('products').insert([{ name: src.name, price: src.price, buy_price: src.buy_price || null, unit: src.unit || 'pcs', stock: qty, barcode: code || null, serial_no: src.serial_no || null, location: src.location || null, shop_id: t.to_shop_id, owner_id: src.owner_id || t.owner_id }]).select().single()
        if (e3 || !naya) { await wapasKaro(); return `"${src.name}" dusri dukaan me bana nahi: ${e3?.message || 'kuch gadbad hui'}\n\nGhabrao mat, stock waisa ka waisa hai, kuch ghata nahi.` }
        dest = naya
        nayaBana = true
        toArr.push(naya)
      }
      const { error: e1 } = await supabase.from('products').update({ stock: Number(src.stock) - qty }).eq('id', src.id)
      if (e1) {
        hoGaya.push({ src: { ...src, stock: Number(src.stock) - qty }, dest, qty, nayaBana })
        await wapasKaro()
        return `"${src.name}" ka stock kam nahi hua: ${e1.message}\n\nGhabrao mat, dusri dukaan me jo juda tha wo wapas hata diya hai.`
      }
      hoGaya.push({ src: { ...src }, dest: { ...dest }, qty, nayaBana })
      src.stock = Number(src.stock) - qty
      dest.stock = Number(dest.stock) + qty
    }
    return ''
  }

  async function sendTransfer() {
    if (rokImpersonate('Maal bhejna')) return
    if (transferBusy) return
    if (!fromShopId || !toShopId) return alert('⚠️ Dono dukaan chuno: kaha se jayega aur kaha jayega.')
    if (fromShopId === toShopId) return alert('⚠️ Dono dukaan ek hi hai! Dusri dukaan chuno.')
    if (cartItems.length === 0) return alert('⚠️ Kam se kam ek saaman chuno aur quantity likho.')
    for (const c of cartItems) {
      if (c.qty > Number(c.product.stock)) return alert(`⚠️ "${c.product.name}" ka stock sirf ${c.product.stock} hai, tum ${c.qty} bhej rahe ho.`)
    }
    const isOwner = myRole === 'owner' || myRole === 'super_admin'
    const listText = cartItems.map(c => `${c.product.name}${c.product.serial_no ? ` #${c.product.serial_no}` : ''} - ${c.qty}`).join('\n')
    if (!confirm(`${shopNaam(fromShopId)} se ${shopNaam(toShopId)} me bheju?\n\n${listText}\n\n${isOwner ? 'Tum Owner ho, maal turant hil jayega.' : 'Tum Manager ho, Owner ko request jayegi. Approve hone par hi maal hilega.'}`)) return
    setTransferBusy(true)
    try {
      const { data: t, error } = await supabase.from('stock_transfers').insert([{
        owner_id: ownerId, from_shop_id: fromShopId, to_shop_id: toShopId,
        from_shop_name: shopNaam(fromShopId), to_shop_name: shopNaam(toShopId),
        status: 'pending', requested_by: myEmail, requested_role: myRole
      }]).select().single()
      if (error || !t) return alert('Transfer nahi bana: ' + (error?.message || 'SQL chalaya tha kya?'))
      const rows = cartItems.map(c => ({ transfer_id: t.id, product_id: c.product.id, product_name: c.product.serial_no ? `${c.product.name} #${c.product.serial_no}` : c.product.name, qty_manga: c.qty, qty_gaya: 0 }))
      const { data: savedItems, error: itemErr } = await supabase.from('stock_transfer_items').insert(rows).select()
      if (itemErr) return alert('Saaman save nahi hua: ' + itemErr.message)
      if (isOwner) {
        const items = (savedItems || []).map((x: any) => ({ ...x, qty_gaya: x.qty_manga }))
        const galti = await maalHilao(t, items)
        if (galti) { load(); return alert('⚠️ ' + galti) }
        for (const it of items) await supabase.from('stock_transfer_items').update({ qty_gaya: it.qty_gaya }).eq('id', it.id)
        await supabase.from('stock_transfers').update({ status: 'approved', decided_by: myEmail, decided_at: new Date().toISOString() }).eq('id', t.id)
        recordKar(fromShopId, '🚚 Maal Bheja', `${shopNaam(fromShopId)} se ${shopNaam(toShopId)} - ${listText.replace(/\n/g, ', ')}`)
        recordKar(toShopId, '📥 Maal Aaya', `${shopNaam(fromShopId)} se ${shopNaam(toShopId)} - ${listText.replace(/\n/g, ', ')}`)
        alert(`✅ Maal pahuch gaya!\n${shopNaam(fromShopId)} se ${shopNaam(toShopId)}\n\n${listText}`)
      } else {
        recordKar(fromShopId, '📩 Transfer Request Bheji', `${shopNaam(fromShopId)} se ${shopNaam(toShopId)} - ${listText.replace(/\n/g, ', ')}`)
        alert(`📨 Request bhej di!\nOwner ko 🔔 bell me dikhega.\nApprove hone par hi maal hilega, abhi stock waisa ka waisa hai.`)
      }
      setTransferCart({})
      load()
    } finally { setTransferBusy(false) }
  }

  async function approveTransfer(t: any) {
    if (rokImpersonate('Transfer approve karna')) return
    if (transferBusy) return
    const items = transferItems.filter((x: any) => x.transfer_id === t.id).map((x: any) => ({ ...x, qty_gaya: Number(approveQty[x.id] ?? x.qty_manga) }))
    for (const it of items) {
      if (isNaN(it.qty_gaya) || it.qty_gaya < 0) return alert(`⚠️ "${it.product_name}" ki quantity sahi likho.`)
      if (it.qty_gaya > Number(it.qty_manga)) return alert(`⚠️ "${it.product_name}" manga ${it.qty_manga} tha, tum ${it.qty_gaya} bhej rahe ho. Quantity sirf ghata sakte ho, badha nahi sakte.`)
    }
    if (items.every((x: any) => x.qty_gaya <= 0)) return alert('⚠️ Sab quantity 0 hai. Kuch bhejna hai toh quantity likho, nahi toh Reject dabao.')
    const listText = items.map((x: any) => `${x.product_name}: manga ${x.qty_manga}, jayega ${x.qty_gaya}`).join('\n')
    if (!confirm(`Approve karu?\n${t.from_shop_name} se ${t.to_shop_name}\n\n${listText}`)) return
    setTransferBusy(true)
    try {
      const galti = await maalHilao(t, items)
      if (galti) { load(); return alert('⚠️ ' + galti) }
      for (const it of items) await supabase.from('stock_transfer_items').update({ qty_gaya: it.qty_gaya }).eq('id', it.id)
      await supabase.from('stock_transfers').update({ status: 'approved', decided_by: myEmail, decided_at: new Date().toISOString() }).eq('id', t.id)
      recordKar(t.from_shop_id, '🚚 Transfer Approve - Maal Gaya', `${t.from_shop_name} se ${t.to_shop_name} - ${items.map((x: any) => `${x.product_name} x${x.qty_gaya}`).join(', ')} - Bhejne wala: ${t.requested_by}`)
      recordKar(t.to_shop_id, '📥 Transfer Approve - Maal Aaya', `${t.from_shop_name} se ${t.to_shop_name} - ${items.map((x: any) => `${x.product_name} x${x.qty_gaya}`).join(', ')}`)
      alert('✅ Approve ho gaya, maal pahuch gaya!')
      load()
    } finally { setTransferBusy(false) }
  }

  async function rejectTransfer(t: any) {
    if (rokImpersonate('Transfer reject karna')) return
    if (transferBusy) return
    if (!confirm(`${t.requested_by} ki request reject karu?\nMaal nahi hilega.`)) return
    setTransferBusy(true)
    try {
      const { error } = await supabase.from('stock_transfers').update({ status: 'rejected', decided_by: myEmail, decided_at: new Date().toISOString() }).eq('id', t.id)
      if (error) return alert(error.message)
      recordKar(t.from_shop_id, '❌ Transfer Reject', `${t.from_shop_name} se ${t.to_shop_name} - Bhejne wala: ${t.requested_by}`)
      alert('❌ Request reject ho gayi. Stock waisa ka waisa hai.')
      load()
    } finally { setTransferBusy(false) }
  }

  function stopScan() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    if (streamRef.current) streamRef.current.getTracks().forEach((t: any) => t.stop())
    streamRef.current = null
    setScanning(false)
  }

  async function startScan(target: 'new' | 'edit') {
    setScanFor(target)
    setScanMsg('Camera khul raha hai...')
    setScanning(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setTimeout(async () => {
        if (!videoRef.current) return
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
        const BD = (window as any).BarcodeDetector
        if (!BD) { setScanMsg('Is browser me scan nahi chalega. Barcode number haath se likh do.'); return }
        const detector = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'] })
        setScanMsg('Barcode ko camera ke saamne rakho...')
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return
          try {
            const codes = await detector.detect(videoRef.current)
            if (codes && codes.length > 0) {
              const code = String(codes[0].rawValue || '').trim()
              if (code) {
                if (target === 'new') setBarcode(code); else setEditBarcode(code)
                if (navigator.vibrate) navigator.vibrate(120)
                stopScan()
                alert(`✅ Barcode mil gaya: ${code}`)
                return
              }
            }
          } catch (e) {}
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      }, 300)
    } catch (e: any) {
      setScanning(false)
      alert('Camera nahi khula. Browser me camera ki permission do, phir dobara try karo.')
    }
  }

  useEffect(() => { return () => stopScan() }, [])

  function barcodeTaken(code: string, exceptId?: string) {
    if (!code) return null
    return list.find((p: any) => String(p.barcode || '').trim() === code && p.id !== exceptId)
  }
  const naamWala = (n: string, exceptId?: string) => list.find((p: any) => p.id !== exceptId && String(p.name || '').trim().toLowerCase() === n.trim().toLowerCase())

  async function add() {
    if (rokImpersonate('Naya saaman jodna')) return
    if (busy) return
    if (!name.trim() || !price) return alert('Enter Name and Price')
    if (Number(price) < 0 || Number(buyPrice || 0) < 0 || Number(stock || 0) < 0) return alert('⚠️ Daam aur stock minus me nahi ho sakta. Sahi number likho.')
    const pehleSe = naamWala(name)
    if (pehleSe && !confirm(`⚠️ "${pehleSe.name}" naam ka saaman pehle se hai, stock ${pehleSe.stock} ${pehleSe.unit || 'pcs'}.\n\nWahi saaman hai toh naya mat banao, usi ka stock badha do. Do jagah stock batega aur hisaab bigdega.\n\nPakka alag saaman hai, phir bhi banau?`)) return
    if (buyPrice && Number(buyPrice) > Number(price)) {
      if (!confirm(`⚠️ Kharid daam ₹${buyPrice} bechne wale daam ₹${price} se zyada hai. Har bikri par ghata hoga.\n\nPakka yahi daam hai?`)) return
    }
    const code = barcode.trim()
    const taken = barcodeTaken(code)
    if (taken) return alert(`⚠️ Ye barcode pehle se "${taken.name}" me laga hai. Ek barcode do saaman ko nahi mil sakta.`)
    setBusy(true)
    try {
      const shopId = getCurrentShopId()
      const { data: { user } } = await supabase.auth.getUser()
      const { data: naya, error } = await supabase.from('products').insert([{ name: name.trim(), price: Number(price), buy_price: buyPrice ? Number(buyPrice) : null, unit, stock: Number(stock || 0), barcode: code || null, location: location.trim() || null, shop_id: shopId, owner_id: ownerId || user?.id }]).select().single()
      if (error) return alert(error.message)
      logKaam('📦 Saaman Joda', `${name.trim()}${naya?.serial_no ? ` #${naya.serial_no}` : ''} - Bechna ₹${price}${buyPrice ? ` - Kharid ₹${buyPrice}` : ''} - Stock ${stock || 0} ${unit}`)
      setName(''); setPrice(''); setBuyPrice(''); setUnit(ex.unit); setStock(''); setBarcode(''); setLocation(''); load()
      if (naya?.serial_no) alert(`✅ Saaman jud gaya\n${naya.name} ka serial number hai #${naya.serial_no}\n\nAb search me #${naya.serial_no} likhne se yehi saaman aayega.`)
    } finally { setBusy(false) }
  }

  async function changeStock(p: any, delta: number) {
    if (rokImpersonate('Stock badalna')) return
    if (stockBusy) return
    setStockBusy(p.id)
    try {
      const { data: fresh } = await supabase.from('products').select('stock').eq('id', p.id).single()
      const abhi = Number(fresh?.stock ?? p.stock)
      const newStock = Math.max(0, abhi + delta)
      const { error } = await supabase.from('products').update({ stock: newStock }).eq('id', p.id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      if (newStock !== abhi) logKaam(delta > 0 ? '🔼 Stock Badhaya' : '🔽 Stock Ghataya', `${p.name}${p.serial_no ? ` #${p.serial_no}` : ''} - ${abhi} se ${newStock} ${p.unit || 'pcs'}`)
      setList(prev => prev.map((x: any) => x.id === p.id ? { ...x, stock: newStock } : x))
    } finally { setStockBusy('') }
  }

  async function setStockDirect(p: any, val: string) {
    if (rokImpersonate('Stock badalna')) { load(); return }
    const v = Number(val)
    if (isNaN(v) || v < 0) return
    setList(prev => prev.map((x: any) => x.id === p.id ? { ...x, stock: v } : x))
    const { error } = await supabase.from('products').update({ stock: v }).eq('id', p.id).eq('shop_id', getCurrentShopId())
    if (error) { alert(error.message); load() }
    else if (v !== Number(p.stock)) logKaam(v > Number(p.stock) ? '🔼 Stock Badhaya' : '🔽 Stock Ghataya', `${p.name}${p.serial_no ? ` #${p.serial_no}` : ''} - ${p.stock} se ${v} ${p.unit || 'pcs'} (seedha likha)`)
  }

  async function del(id: string, itemName: string) {
    if (rokImpersonate('Saaman hatana')) return
    if (busy) return
    const p = list.find((x: any) => x.id === id)
    if (myRole !== 'owner' && myRole !== 'super_admin') {
      if (!confirm(`📩 ${itemName} delete karne ke liye Owner ko request bheju?\n\nSaaman abhi hatega nahi. Owner approve karega tabhi hatega.`)) return
      const reason = prompt(`${itemName} delete karne ka Reason likho - Owner ko yehi dikhega:`)
      if (!reason || !reason.trim()) return alert('❌ Reason likhna zaroori hai - Bina Reason request nahi jayegi')
      setBusy(true)
      try {
        const jawab: any = await approvalBhejo(getCurrentShopId(), 'delete_product', {
          product_id: id,
          product_name: itemName,
          stock: Number(p?.stock ?? 0),
          sell_price: Number(p?.price ?? 0),
          reason: reason.trim(),
        })
        alert(jawab.msg)
      } finally { setBusy(false) }
      return
    }
    if (!confirm(`Delete ${itemName}?`)) return
    setBusy(true)
    try {
      const { error } = await supabase.from('products').delete().eq('id', id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      logKaam('🗑️ Saaman Hataya', `${itemName} - Bacha stock ${p?.stock ?? '?'} - Daam ₹${p?.price ?? '?'}`)
      load()
    } finally { setBusy(false) }
  }

  function startEdit(p: any) {
    setEditingId(p.id); setEditName(p.name); setEditPrice(String(p.price)); setEditBuyPrice(p.buy_price ? String(p.buy_price) : ''); setEditUnit(p.unit || ex.unit); setEditStock(String(p.stock)); setEditBarcode(p.barcode || ''); setEditLocation(p.location || '')
  }

  async function saveEdit(id: string) {
    if (rokImpersonate('Saaman badalna')) return
    if (busy) return
    if (!editName.trim() || !editPrice) return alert('Enter Name and Price')
    if (Number(editPrice) < 0 || Number(editBuyPrice || 0) < 0 || Number(editStock || 0) < 0) return alert('⚠️ Daam aur stock minus me nahi ho sakta. Sahi number likho.')
    const pehleSe = naamWala(editName, id)
    if (pehleSe && !confirm(`⚠️ "${pehleSe.name}" naam ka dusra saaman pehle se hai.\n\nDo saaman ka ek naam hoga toh Billing aur Stock Report me uljhan hogi.\n\nPakka yahi naam rakhu?`)) return
    if (editBuyPrice && Number(editBuyPrice) > Number(editPrice)) {
      if (!confirm(`⚠️ Kharid daam ₹${editBuyPrice} bechne wale daam ₹${editPrice} se zyada hai. Har bikri par ghata hoga.\n\nPakka yahi daam hai?`)) return
    }
    const code = editBarcode.trim()
    const taken = barcodeTaken(code, id)
    if (taken) return alert(`⚠️ Ye barcode pehle se "${taken.name}" me laga hai. Ek barcode do saaman ko nahi mil sakta.`)
    const purana = list.find((x: any) => x.id === id)
    const puranaBuy = purana?.buy_price ? Number(purana.buy_price) : null
    const nayaBuy = editBuyPrice ? Number(editBuyPrice) : null
    const buyBadla = puranaBuy !== nayaBuy
    const ownerHai = myRole === 'owner' || myRole === 'super_admin'
    let reason = ''
    if (buyBadla && !ownerHai) {
      if (!confirm(`💰 Kharid daam ₹${puranaBuy ?? 'nahi bhara'} se ₹${nayaBuy ?? 'khaali'} karne ke liye Owner ko request bheju?\n\nBaki badlaav abhi ho jayenge, kharid daam purana hi rahega. Owner approve karega tab badlega.`)) return
      const r = prompt('Kharid daam badalne ka Reason likho - Owner ko yehi dikhega:')
      if (!r || !r.trim()) return alert('❌ Reason likhna zaroori hai - Bina Reason request nahi jayegi')
      reason = r.trim()
    }
    setBusy(true)
    try {
      const { error } = await supabase.from('products').update({ name: editName.trim(), price: Number(editPrice), buy_price: ownerHai ? nayaBuy : puranaBuy, unit: editUnit, stock: Number(editStock), barcode: code || null, location: editLocation.trim() || null }).eq('id', id).eq('shop_id', getCurrentShopId())
      if (error) return alert(error.message)
      logKaam('✏️ Saaman Badla', `${editName.trim()}${purana?.serial_no ? ` #${purana.serial_no}` : ''} - Daam ₹${purana?.price ?? '?'} se ₹${editPrice} - Stock ${purana?.stock ?? '?'} se ${editStock}`)
      if (buyBadla && !ownerHai) {
        const jawab: any = await approvalBhejo(getCurrentShopId(), 'change_buy_price', {
          product_id: id,
          product_name: purana?.serial_no ? `${editName.trim()} #${purana.serial_no}` : editName.trim(),
          purana_buy_price: puranaBuy,
          naya_buy_price: nayaBuy,
          sell_price: Number(editPrice),
          reason,
        })
        alert(jawab.ok ? '✅ Baki badlaav ho gaye.\n\n' + jawab.msg : '✅ Baki badlaav ho gaye, par kharid daam wali ' + jawab.msg)
      }
      setEditingId(null); load()
    } finally { setBusy(false) }
  }
    function shareLowStock() {
    const lows = list.filter((p: any) => Number(p.stock) <= 5)
    if (lows.length === 0) return alert('No Low Stock items!')
    const text = lows.map((p: any) => `${Number(p.stock) <= 0 ? '❌ OUT' : '⚠️ LOW'} - ${p.name}${p.serial_no ? ` #${p.serial_no}` : ''} (${p.stock} ${p.unit || 'pcs'} left)`).join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(`📦 *${shopName.toUpperCase()} - LOW STOCK*\n----------------------\n${text}\n----------------------\nPlease arrange stock. 🙏`)}`, '_blank')
  }

  function tableRows() {
    return [...filtered].sort((a: any, b: any) => (a.serial_no ?? 999999) - (b.serial_no ?? 999999))
  }
  function downloadList() {
    const rows = tableRows()
    if (rows.length === 0) return alert('List khaali hai, download kya karu?')
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [
      ['Serial', 'Saaman', 'Jagah', 'Stock', 'Unit', 'Bechne Ka Daam', 'Kharid Daam', 'Kul Keemat'].join(','),
      ...rows.map((p: any) => [p.serial_no || '', p.name, p.location || '', p.stock, p.unit || 'pcs', p.price, p.buy_price || '', Number(p.price) * Number(p.stock)].map(esc).join(','))
    ]
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `stock-list-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  function printList() {
    const rows = tableRows()
    if (rows.length === 0) return alert('List khaali hai, print kya karu?')
    const w = window.open('', '_blank')
    if (!w) return alert('Print wali khidki nahi khuli. Browser me pop-up ki permission do.')
    const body = rows.map((p: any) => `<tr><td>#${p.serial_no || '-'}</td><td>${p.name}</td><td>${p.location || '-'}</td><td>${p.stock} ${p.unit || 'pcs'}</td><td>Rs ${p.price}</td><td>${p.buy_price ? 'Rs ' + p.buy_price : '-'}</td><td>Rs ${(Number(p.price) * Number(p.stock)).toLocaleString('en-IN')}</td></tr>`).join('')
    w.document.write(`<html><head><title>Stock List</title><style>body{font-family:system-ui;padding:20px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}th{background:#0f172a;color:#fff}</style></head><body><h2>${shopName} - Stock List</h2><p>Kul ${rows.length} saaman • ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p><table><tr><th>Serial</th><th>Saaman</th><th>Jagah</th><th>Stock</th><th>Bechna</th><th>Kharid</th><th>Kul Keemat</th></tr>${body}</table></body></html>`)
    w.document.close()
    w.focus()
    w.print()
  }
  function shareList() {
    const rows = tableRows()
    if (rows.length === 0) return alert('List khaali hai, share kya karu?')
    if (rows.length > 60 && !confirm(`List me ${rows.length} saaman hai, WhatsApp par bahut lamba message jayega.\n\nZyada saaman hai toh Download karke file bhejna sahi rahega.\n\nPhir bhi bheju?`)) return
    const text = rows.map((p: any) => `#${p.serial_no || '-'} ${p.name} - ${p.stock} ${p.unit || 'pcs'} - ₹${p.price}${p.location ? ` - 📍 ${p.location}` : ''}`).join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(`📦 *${shopName.toUpperCase()} - STOCK LIST*\nKul ${rows.length} saaman\n----------------------\n${text}`)}`, '_blank')
  }

  const totalValue = list.reduce((a: number, b: any) => a + Number(b.price) * Number(b.stock), 0)
  const buyValue = list.reduce((a: number, b: any) => a + Number(b.buy_price || 0) * Number(b.stock), 0)
  const binaBuyPrice = list.filter((p: any) => Number(p.stock) > 0 && !Number(p.buy_price)).length
  const kulStockMunafa = list.reduce((a: number, b: any) => a + (Number(b.buy_price) ? (Number(b.price) - Number(b.buy_price)) * Number(b.stock) : 0), 0)
  const lowList = list.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  const outList = list.filter((p: any) => Number(p.stock) <= 0)
  const okList = list.filter((p: any) => Number(p.stock) > 5)
  const barcodeWale = list.filter((p: any) => String(p.barcode || '').trim()).length

  const khoj = search.trim().toLowerCase().replace(/^#/, '')
  let filtered = list.filter((p: any) => p.name.toLowerCase().includes(khoj) || String(p.barcode || '').includes(search.trim()) || String(p.location || '').toLowerCase().includes(khoj) || String(p.serial_no ?? '') === khoj)
  if (filter === 'low') filtered = filtered.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 5)
  if (filter === 'out') filtered = filtered.filter((p: any) => Number(p.stock) <= 0)
  if (filter === 'ok') filtered = filtered.filter((p: any) => Number(p.stock) > 5)
  filtered = [...filtered].sort((a: any, b: any) => Number(a.stock) - Number(b.stock))

  function getStatus(p: any) {
    const u = p.unit || 'pcs'
    if (Number(p.stock) <= 0) return { label: '❌ OUT OF STOCK', bg: '#dc2626', cardBg: '#fef2f2', border: '#dc2626', text: '#dc2626' }
    if (Number(p.stock) <= 5) return { label: `⚠️ LOW - Only ${p.stock} ${u} Left`, bg: '#f59e0b', cardBg: '#fffbeb', border: '#f59e0b', text: '#d97706' }
    if (Number(p.stock) <= 10) return { label: `🟡 Medium - ${p.stock} ${u} Left`, bg: '#eab308', cardBg: '#fefce8', border: '#eab308', text: '#a16207' }
    return { label: `✅ In Stock - ${p.stock} ${u}`, bg: '#16a34a', cardBg: '#ffffff', border: '#16a34a', text: '#16a34a' }
  }
    const guide: [string, string, string[]][] = [
    ['➕ Naya Saaman Jodna', '', [
      `New Item me saaman ka naam likho, jaise ${ex.item}. Yahi naam Billing me search hoga aur bill par chhapega. Wahi naam pehle se hai toh neeche laal me likha aayega, naya mat banao, usi ka stock badha do. Dukaan ki category ke hisaab se example apne aap badal jata hai.`,
      'Bechne Ka Daam me wo daam likho jo graahak dega. Yahi daam Billing me cart me apne aap aayega.',
      'Kharid Daam me supplier wala daam ek unit ka likho. Ye sabse zaroori hai, isi se Profit page par stock ki keemat aur asal munafa niklega. Nahi bhara toh peela dabba chetaavni dega. Yaad nahi hai toh khaali chhod ke baad me Edit se bhar dena.',
      'Kharid daam bechne wale se zyada likha toh app pehle poochhega. Daam ya stock minus me likha toh rok dega.',
      `Stock Qty aur unit chuno. Tumhari dukaan ke hisaab se unit pehle se ${ex.unit} aayegi, badal sakte ho. Daam hamesha ek unit ka likhna.`,
      '+ Add to Stock dabao. Saaman list me aa jayega aur uska serial number # ke saath dikhega. Wahi number hamesha usi saaman ka rahega, sari dukaanon me ek hi. Button do baar dab jaye toh bhi ek hi saaman banega.',
    ]],
    ['🔢 Serial Number', '', [
      'Har saaman ko #1, #2, #3 jaisa number apne aap milta hai. Tumhe kuch bharna nahi hai, badal bhi nahi sakte.',
      'Search me #5 ya sirf 5 likho, wahi saaman aayega. Billing me bhi yahi chalega. Barcode nahi hai toh serial bol ke saaman nikal aayega.',
      'Saaman delete kar diya toh uska number khaali reh jayega, kisi aur ko nahi milega. Isi liye number se kul ginti mat ginna, kul saaman upar Total Items me likha hai.',
      'Transfer me dusri dukaan me bhi wahi number rahega. #5 har dukaan me ek hi saaman hai.',
    ]],
    ['📋 Table, Download, Print, Share', '', [
      'Stock List ke upar 🃏 Card aur 📋 Table do button hain. Card me stock badalta hai, Table me ek saath saara saaman serial ke kram me dikhta hai, ginti milane ke liye.',
      '⬇️ Download se Excel me khulne wali file milegi. 🖨️ Print se saaf table chhapegi. 💬 Share se WhatsApp par list jayegi.',
      'Jo screen par dikh raha hai wahi jayega. Search ya Low filter lagaya hai toh utna hi saaman jayega. Poori list chahiye toh search khaali karo aur All chuno.',
      'Saaman zyada hai toh Share ki jagah Download karke file bhejo, WhatsApp par lamba message ulajh jata hai.',
    ]],
    ['📍 Saaman Rakha Kaha Hai', '', [
      'Naya saaman jodte time jagah likh sakte ho, jaise Dukaan Rack 3, baki Godown me. Khaali bhi chhod sakte ho.',
      'Jagah me sirf jagah likho, quantity mat likho. Quantity stock wala dabba batayega, jagah wala sirf raasta.',
      'Search me godown ya rack 3 likhne se waha rakha saaman aa jayega. Billing me bhi jagah dikhegi.',
    ]],
    ['💰 Munafa Apne Aap Niklega', 'buy-num', [
      'Tumhe kuch bharna nahi hai. Munafa = Bechne ka daam - Kharid daam. Kharid ₹80 aur bechna ₹100 toh munafa ₹20.',
      'Card par ek unit ka munafa, percent aur poore bache stock par kul munafa dikhega. Percent bechne wale daam par hai, ₹100 me ₹20 matlab 20%.',
      'Upar Stock Value wale dabbe me poori dukaan ke bache maal ka kul munafa dikhega, jab poora stock bik jaye tab ka.',
      'Yaha wala munafa bina kharche ka hai. Kiraya bijli mazdoori Profit page par katega. Yaha daam sahi hai ya nahi dekho, asal bachat Profit page par.',
      'Kharid daam nahi bhara toh card par ⚠️ Kharid daam nahi bhara aayega aur wo kul munafe me nahi ginega. Munafa laal hai toh ghate me bech rahe ho.',
    ]],
    ['🏷️ Barcode Bharna', '', [
      'Packet par peeche kaalee dhariyon wala barcode hota hai. 📷 Scan dabao, camera khulega, hari line ke saamne rakho, number apne aap bhar jayega.',
      'Ek barcode sirf ek saaman ka hoga. Wahi dusre me bharoge toh app rok dega. Bina packet wale saaman ka barcode khaali chhod do, uske liye serial number hai.',
    ]],
    ['🔢 Stock Badhana / Ghatana', '', [
      'Card par + se 1, +5 se 5 badhega. Beech wale dabbe me seedha number bhi likh sakte ho. Hara theek, peela 6 se 10, narangi 1 se 5, laal khatam.',
      'Saaman 5 ya kam bacha toh upar laal patti aayegi. 💬 Share Low List se WhatsApp par supplier ko bhej sakte ho, serial number ke saath jayegi.',
    ]],
    ['✏️ Edit aur 🗑️ Remove', '', [
      '✏️ Edit se naam, bechne ka daam, kharid daam, unit, stock, barcode aur jagah sab badal sakte ho. Serial number nahi badlega. Supplier ne daam badhaya toh kharid daam yahi se badlo.',
      'Naam poora mat badlo. Stock Report purane bill ke naam se pehchanta hai, naam badla toh purani bikri alag dikhegi.',
      '🗑️ Remove Owner dabaye toh saaman hamesha ke liye hat jayega aur uska serial number khaali reh jayega. Manager ya Staff ko button par 📩 Remove Request dikhega, dabane se saaman hatega nahi, reason ke saath Owner ko request jayegi. Owner approve karega tabhi hatega. Purane bill par asar nahi padega.',
      '💰 Kharid daam bhi aisa hi hai. Owner seedha badal dega. Manager ya Staff badle toh baki badlaav ho jayenge, kharid daam purana rahega aur reason ke saath request Owner ke paas jayegi. Owner ko purana daam, naya daam aur bechne ka daam teeno dikhenge. Ek hi saaman ki request pehle se padi hai toh dusri nahi jayegi.',
    ]],
    ['🚚 Stock Transfer', 'tr-num', [
      'Baingani dabbe se ek dukaan ka maal dusri me bhejo. Owner bheje toh turant hilega, Manager bheje toh Owner ko request jayegi aur approve par hi hilega. Dashboard par ghanti 🔔 bhi bajegi, use dabate hi ye dabba khula milega.',
      'Dusri dukaan me saaman nahi hai toh naya ban jayega, serial number, jagah, bechne ka daam, kharid daam, unit aur barcode sab copy ho jayega.',
      'Maal gaya toh bhejne wali dukaan ki Stock Value utni kam ho jayegi aur dusri dukaan ki utni badh jayegi. Dono milakar keemat wahi rahegi.',
      'Beech me koi gadbad ho jaye toh jo stock ghata tha wo apne aap wapas jud jayega. Aadha transfer nahi hoga.',
      'Owner quantity ghata ke approve kar sakta hai, badha nahi sakta. 📜 Transfer History dono dukaan me dikhegi, maal gaya ho ya aaya ho. Manga kitna aur gaya kitna dono rahega. Ye bikri nahi hai, sale aur munafa nahi badhega.',
    ]],
    ['🔗 Asar Kaha Padta Hai', '', [
      'Billing: naam, serial number, jagah, bechne ka daam, stock aur barcode waha kaam aata hai. Bill kat-te hi stock ghat-ta hai.',
      'Profit: kharid daam se stock ki keemat nikalti hai. Kharid daam nahi bhara toh wo saaman keemat me nahi ginega aur chetaavni aayegi.',
      'Graahak ke udhaar par koi asar nahi. Stock badalna ya transfer karna kisi ka hisaab nahi chhoota.',
    ]],
  ]
  let guideNo = 0

  return (
    <div className="page-wrap" key={ex.item}>
      <style>{`
        * { box-sizing: border-box; } body { margin:0; background:#eef2f7; }
        .page-wrap { min-height:100vh; width:100%; max-width:1280px; margin:0 auto; padding:16px; font-family:system-ui; }
        @keyframes fadeUp { from {opacity:0; transform:translateY(15px)} to {opacity:1; transform:translateY(0)} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.45} }
        @keyframes pulseRed { 0%{box-shadow:0 0 0 0 rgba(220,38,38,0.4)} 100%{box-shadow:0 0 0 8px rgba(220,38,38,0)} }
        @keyframes scanLine { 0%{top:8%} 50%{top:88%} 100%{top:8%} }
        @keyframes popIn { from {opacity:0; transform:scale(0.94)} to {opacity:1; transform:scale(1)} }
        @keyframes slideUp { from {opacity:0; transform:translateY(20px)} to {opacity:1; transform:translateY(0)} }
        @keyframes bellRing { 0%,100%{transform:rotate(0)} 20%{transform:rotate(14deg)} 40%{transform:rotate(-12deg)} 60%{transform:rotate(8deg)} 80%{transform:rotate(-6deg)} }
        @keyframes truckMove { 0%,100%{transform:translateX(0)} 50%{transform:translateX(6px)} }
        .anim { animation: fadeUp 0.4s ease; } .slide-up { animation: slideUp 0.35s ease both; }
        .blink { animation: blink 1.2s ease-in-out infinite; }
        .bell { display:inline-block; animation: bellRing 1.4s ease-in-out infinite; }
        .truck { display:inline-block; animation: truckMove 1.6s ease-in-out infinite; }
        .card-low { animation: pulseRed 1.5s ease-out infinite; }
        .input { width:100%; padding:12px; border-radius:10px; border:1px solid #ddd; outline:none; font-size:14px; background:#fff; transition:all 0.15s; }
        .input:hover { border-color:#94a3b8; } .input:focus { border-color:#0f172a; box-shadow:0 0 0 3px rgba(15,23,42,0.12); }
        .small-btn { border:none; cursor:pointer; font-weight:bold; border-radius:8px; transition:all 0.15s; }
        .small-btn:hover { filter:brightness(1.12); transform:translateY(-1px); } .small-btn:active { transform: scale(0.92); }
        .small-btn:disabled { opacity:0.55; cursor:not-allowed; transform:none; }
        .btn-hover { transition:all 0.15s; cursor:pointer; }
        .btn-hover:hover { filter:brightness(1.15); transform:translateY(-1px); box-shadow:0 6px 16px rgba(0,0,0,0.18); }
        .btn-hover:active { transform:scale(0.97); } .btn-hover:disabled { opacity:0.55; cursor:not-allowed; transform:none; }
        .item-card { transition:transform 0.15s, box-shadow 0.15s; }
        .item-card:hover { transform:translateY(-2px); box-shadow:0 10px 24px rgba(0,0,0,0.12); }
        .filter-btn { cursor:pointer; transition:all 0.15s; }
        .filter-btn:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(0,0,0,0.12); }
        .filter-btn.active { background:#0f172a !important; color:#fff !important; }
        .qty-btn { width:36px; height:36px; font-size:18px; display:flex; align-items:center; justify-content:center; }
        .layout { display:grid; grid-template-columns:1fr; gap:14px; margin-top:12px; }
        .list-grid { display:grid; grid-template-columns:1fr; gap:10px; }
        .top-stats { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:12px; }
        .guide-head { font-weight:bold; font-size:16px; margin:18px 0 8px; }
        .guide-step { display:flex; gap:10px; padding:8px 0; border-bottom:1px solid #f1f5f9; transition:all 0.2s ease; border-radius:8px; }
        .guide-step:hover { background:#f8fafc; padding-left:8px; }
        .guide-num { background:#0f172a; color:#fff; width:26px; height:26px; min-width:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:13px; font-weight:bold; transition:all 0.2s ease; }
        .guide-step:hover .guide-num { transform:scale(1.15) rotate(-6deg); background:#16a34a; }
        .guide-num.tr-num { background:#7c3aed; } .guide-step:hover .guide-num.tr-num { background:#5b21b6; }
        .guide-num.buy-num { background:#ea580c; } .guide-step:hover .guide-num.buy-num { background:#c2410c; }
        .scan-frame { position:relative; overflow:hidden; border-radius:14px; background:#000; }
        .scan-line { position:absolute; left:6%; right:6%; height:3px; background:#22c55e; box-shadow:0 0 12px #22c55e; animation:scanLine 1.6s ease-in-out infinite; }
        .tr-row { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:9px 10px; border:1px solid #e9d5ff; border-radius:10px; background:#fff; transition:all 0.15s; }
        .tr-row:hover { transform:translateX(3px); box-shadow:0 6px 16px rgba(124,58,237,0.15); border-color:#c4b5fd; }
        .tr-row.chuna { background:#f5f3ff; border-color:#7c3aed; }
        .hist-row { transition:all 0.15s; } .hist-row:hover { transform:translateY(-2px); box-shadow:0 8px 20px rgba(0,0,0,0.1); }
        .stock-table { width:100%; border-collapse:collapse; font-size:13px; background:#fff; }
        .stock-table th { background:#0f172a; color:#fff; padding:10px 8px; text-align:left; white-space:nowrap; }
        .stock-table td { padding:9px 8px; border-bottom:1px solid #e2e8f0; vertical-align:top; }
        .stock-table tr:hover td { background:#f8fafc; }
        @media (min-width: 768px) { .page-wrap { padding: 24px; } .list-grid { grid-template-columns: repeat(2,1fr); } .top-stats { grid-template-columns: repeat(4,1fr); } }
        @media (min-width: 1024px) { .page-wrap { padding: 32px; } .layout { grid-template-columns: 1fr 1.8fr; align-items:start; } .form-box { position: sticky; top: 20px; } }
      `}</style>

      <a href="/" style={{ textDecoration: 'none', fontWeight: 'bold', color: '#0f172a' }}>← Dashboard</a>
      <h1 style={{ margin: '8px 0 4px', fontSize: 28 }}>📦 Stock Manager - {shopName}</h1>
      <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Edit, +/-, Delete - Sab Yahi Se</p>

      <div className="top-stats">
        <div className="anim" style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Total Items (Kul Saaman)</small><h2 style={{ margin: '4px 0 0' }}>{list.length}</h2><small style={{ color: '#64748b' }}>Serial number se ginti mat ginna, delete wala number khaali rehta hai</small></div>
        <div className="anim" style={{ background: '#fff', padding: 14, borderRadius: 12 }}><small style={{ color: '#64748b' }}>Stock Value (Bechne Par)</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>₹{totalValue.toLocaleString('en-IN')}</h2><small style={{ color: '#64748b' }}>Kharid par ₹{buyValue.toLocaleString('en-IN')}{binaBuyPrice > 0 ? ` • ⚠️ ${binaBuyPrice} ka kharid daam nahi bhara` : ''}</small>
          <div style={{ fontSize: 12.5, fontWeight: 'bold', marginTop: 3, color: kulStockMunafa >= 0 ? '#16a34a' : '#dc2626' }}>💰 Poora stock bikne par munafa ₹{kulStockMunafa.toLocaleString('en-IN')}</div>
        </div>
        <div className="anim" style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 14, borderRadius: 12 }}><small style={{ color: '#dc2626' }}>🔴 Low + Out</small><h2 style={{ margin: '4px 0 0', color: '#dc2626' }}>{lowList.length + outList.length}</h2></div>
        <div className="anim" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 14, borderRadius: 12 }}><small style={{ color: '#16a34a' }}>✅ OK Stock</small><h2 style={{ margin: '4px 0 0', color: '#16a34a' }}>{okList.length}</h2><small style={{ color: '#64748b' }}>🏷️ Barcode wale: {barcodeWale} / {list.length}</small></div>
      </div>

      {(lowList.length + outList.length) > 0 && (
        <div className="anim" style={{ background: '#fef2f2', border: '2px solid #dc2626', padding: 14, borderRadius: 14, marginTop: 12 }}>
          <b className="blink" style={{ color: '#dc2626' }}>🔴 LOW STOCK ALERT - {lowList.length + outList.length} Items Need Restocking!</b>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{[...outList, ...lowList].map((p: any) => `${p.name}${p.serial_no ? ` #${p.serial_no}` : ''} (${p.stock} ${p.unit || 'pcs'})`).join(', ')}</div>
          <button onClick={shareLowStock} className="btn-hover" style={{ background: '#25D366', color: '#fff', padding: '9px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', marginTop: 8 }}>💬 Share Low List on WhatsApp</button>
        </div>
      )}

      {binaBuyPrice > 0 && (
        <div className="anim" style={{ background: '#fffbeb', border: '2px solid #f59e0b', padding: 14, borderRadius: 14, marginTop: 12 }}>
          <b style={{ color: '#92400e' }}>⚠️ {binaBuyPrice} saaman ka kharid daam bhara hi nahi hai</b>
          <div style={{ fontSize: 12.5, color: '#92400e', marginTop: 4, lineHeight: 1.6 }}>Bina kharid daam ke Profit page par stock ki keemat sahi nahi niklegi aur munafa galat dikhega. Neeche jis card par <b>⚠️ Kharid daam nahi bhara</b> likha hai, us par ✏️ Edit dabake bhar do.</div>
        </div>
      )}

      {(myRole === 'owner' || myRole === 'super_admin') && pendingTransfers.length > 0 && (
        <div className="anim" style={{ background: '#fffbeb', border: '2px solid #f59e0b', padding: 14, borderRadius: 14, marginTop: 12 }}>
          <b style={{ color: '#92400e' }}><span className="bell">🔔</span> {pendingTransfers.length} Stock Transfer Request Pending Hai!</b>
          <div style={{ fontSize: 12.5, color: '#92400e', marginTop: 4 }}>Manager ne maal bhejne ki request bheji hai. Maal abhi hila nahi hai. Neeche 🔄 Stock Transfer khol ke Approve ya Reject karo.</div>
          <button onClick={() => setShowTransfer(true)} className="btn-hover" style={{ background: '#f59e0b', color: '#fff', padding: '9px 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', marginTop: 8 }}>🔔 Request Dekho →</button>
        </div>
      )}

      <div className="anim" style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: 16, borderRadius: 14, marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <b style={{ fontSize: 16 }}><span className="truck">🚚</span> 🔄 Stock Transfer - Ek Dukaan se Dusri me</b>
          <button onClick={() => setShowTransfer(!showTransfer)} className="btn-hover" style={{ padding: '8px 14px', borderRadius: 20, background: '#7c3aed', color: '#fff', border: 'none', fontWeight: 'bold', fontSize: 12 }}>
            {showTransfer ? '🙈 Band Karo' : `👁️ Khol${pendingTransfers.length > 0 ? ` (🔔 ${pendingTransfers.length} Pending)` : ''}`}
          </button>
        </div>
        {showTransfer && (
          <div className="slide-up" style={{ marginTop: 12 }}>
            {allShops.length < 2 ? (
              <p style={{ fontSize: 13.5, color: '#5b21b6', lineHeight: 1.65, margin: 0 }}>⚠️ Transfer ke liye kam se kam <b>2 dukaan</b> chahiye. Abhi {allShops.length} dukaan mili hai. <a href="/shop-setup" style={{ fontWeight: 'bold' }}>🏪 My Shops</a> me dusri dukaan banao, phir yaha transfer hoga.</p>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'end' }}>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 'bold', display: 'block', marginBottom: 4 }}>📤 Kis Dukaan Se Jayega</label>
                    <select className="input" value={fromShopId} onChange={e => { setFromShopId(e.target.value); setTransferCart({}) }}>
                      {allShops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name || s.name}</option>)}
                    </select>
                  </div>
                  <div style={{ fontSize: 20, paddingBottom: 10 }}>➡️</div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 'bold', display: 'block', marginBottom: 4 }}>📥 Kis Dukaan Me Jayega</label>
                    <select className="input" value={toShopId} onChange={e => setToShopId(e.target.value)}>
                      {allShops.map((s: any) => <option key={s.id} value={s.id}>{s.shop_name || s.name}</option>)}
                    </select>
                  </div>
                </div>
                {fromShopId === toShopId && <p style={{ fontSize: 12.5, color: '#dc2626', fontWeight: 'bold', margin: '8px 0 0' }}>⚠️ Dono dukaan ek hi hai, dusri chuno.</p>}
                <input key={'tr-' + ex.search} className="input" placeholder={`🔍 Saaman dhoondo, naam ya #serial - Ex: #5, ${ex.search}`} value={transferSearch} onChange={e => setTransferSearch(e.target.value)} style={{ marginTop: 12 }} />
                <p style={{ fontSize: 12.5, color: '#64748b', margin: '8px 0' }}>Jo saaman bhejna hai uske saamne quantity likho. Kai saaman ek saath bhej sakte ho, sab ki quantity alag alag.</p>
                <div style={{ display: 'grid', gap: 8, maxHeight: 340, overflowY: 'auto', paddingRight: 2 }}>
                  {fromProducts.filter((p: any) => p.name.toLowerCase().includes(transferSearch.trim().toLowerCase().replace(/^#/, '')) || String(p.serial_no ?? '') === transferSearch.trim().replace(/^#/, '')).map((p: any) => (
                    <div key={p.id} className={`tr-row ${Number(transferCart[p.id]) > 0 ? 'chuna' : ''}`}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ fontSize: 13.5 }}>📦 {p.name} {p.serial_no ? `#${p.serial_no}` : ''}</b>
                        <div style={{ fontSize: 11.5, color: Number(p.stock) <= 5 ? '#dc2626' : '#64748b' }}>Stock: {p.stock} {p.unit || 'pcs'} • ₹{p.price}{p.location ? ` • 📍 ${p.location}` : ''}</div>
                      </div>
                      <input type="number" className="input" placeholder="Qty" value={transferCart[p.id] || ''} onChange={e => setTransferCart({ ...transferCart, [p.id]: e.target.value })} style={{ width: 84, padding: 9, textAlign: 'center', fontWeight: 'bold' }} />
                    </div>
                  ))}
                  {fromProducts.length === 0 && <p style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center' }}>Is dukaan me koi saaman nahi hai.</p>}
                </div>
                {cartItems.length > 0 && (
                  <div className="slide-up" style={{ background: '#fff', border: '1px solid #ddd6fe', borderRadius: 10, padding: 12, marginTop: 12, fontSize: 13.5, lineHeight: 1.75 }}>
                    <b>📋 Ye jayega:</b> {shopNaam(fromShopId)} ➡️ {shopNaam(toShopId)}<br />
                    {cartItems.map(c => <span key={c.product.id}>• {c.product.name}{c.product.serial_no ? ` #${c.product.serial_no}` : ''} - <b>{c.qty}</b>{c.qty > Number(c.product.stock) ? <span style={{ color: '#dc2626', fontWeight: 'bold' }}> ⚠️ stock sirf {c.product.stock} hai</span> : ''}<br /></span>)}
                  </div>
                )}
                <button onClick={sendTransfer} disabled={transferBusy} className="btn-hover" style={{ width: '100%', background: '#7c3aed', color: '#fff', padding: 14, borderRadius: 10, border: 'none', fontWeight: 'bold', fontSize: 15, marginTop: 12, opacity: transferBusy ? 0.6 : 1 }}>
                  {transferBusy ? '⏳ Bhej raha hu...' : (myRole === 'owner' || myRole === 'super_admin') ? '🚚 Maal Bhejo - Turant Hil Jayega' : '📨 Owner Ko Request Bhejo'}
                </button>
                <p style={{ fontSize: 11.5, color: '#64748b', margin: '8px 0 0', lineHeight: 1.6 }}>
                  {(myRole === 'owner' || myRole === 'super_admin')
                    ? 'Tum Owner ho, maal turant hil jayega. Dusri dukaan me saaman pehle se hai toh usme jud jayega, nahi hai toh naya ban jayega, serial number, jagah, daam, kharid daam, unit aur barcode bhi copy ho jayega.'
                    : 'Tum Manager ho. Request Owner ke paas jayegi, 🔔 bell me dikhegi. Approve hone par hi maal hilega, tab tak stock waisa ka waisa rahega.'}
                  <br />Ye bikri nahi hai, isse sale ya munafa nahi badhega. Sirf stock idhar se udhar hoga. Beech me gadbad ho jaye toh stock apne aap wapas ho jayega.
                </p>
              </>
            )}

            {pendingTransfers.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <b style={{ fontSize: 15 }}><span className="bell">🔔</span> Pending Request ({pendingTransfers.length})</b>
                {pendingTransfers.map((t: any) => (
                  <div key={t.id} className="slide-up" style={{ background: '#fffbeb', border: '2px solid #f59e0b', borderRadius: 12, padding: 14, marginTop: 10 }}>
                    <b style={{ fontSize: 13.5 }}>📤 {t.from_shop_name} ➡️ 📥 {t.to_shop_name}</b>
                    <div style={{ fontSize: 12, color: '#92400e', marginTop: 3 }}>Bheja: {t.requested_by} ({t.requested_role}) • {new Date(t.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</div>
                    <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                      {transferItems.filter((x: any) => x.transfer_id === t.id).map((x: any) => (
                        <div key={x.id} className="tr-row">
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <b style={{ fontSize: 13.5 }}>📦 {x.product_name}</b>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>Manga: {x.qty_manga}</div>
                          </div>
                          {(myRole === 'owner' || myRole === 'super_admin') ? (
                            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 'bold' }}>
                              Bhejo
                              <input type="number" className="input" value={approveQty[x.id] ?? x.qty_manga} onChange={e => setApproveQty({ ...approveQty, [x.id]: e.target.value })} style={{ width: 76, padding: 8, textAlign: 'center', fontWeight: 'bold' }} />
                            </span>
                          ) : <b style={{ fontSize: 13 }}>{x.qty_manga}</b>}
                        </div>
                      ))}
                    </div>
                    {(myRole === 'owner' || myRole === 'super_admin') ? (
                      <>
                        <p style={{ fontSize: 11.5, color: '#92400e', margin: '8px 0 0', lineHeight: 1.6 }}>Stock kam ho gaya hai toh quantity <b>ghata ke</b> approve kar do. Kisi saaman me <b>0</b> likh diya toh wo nahi jayega, baki chale jayenge. Quantity badha nahi sakte.</p>
                        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                          <button onClick={() => approveTransfer(t)} disabled={transferBusy} className="btn-hover" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>✅ Approve - Maal Bhejo</button>
                          <button onClick={() => rejectTransfer(t)} disabled={transferBusy} className="btn-hover" style={{ flex: 1, background: '#dc2626', color: '#fff', padding: 12, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>❌ Reject</button>
                        </div>
                      </>
                    ) : <p style={{ fontSize: 12, color: '#92400e', margin: '8px 0 0' }}>⏳ Owner ke approve ka intezaar hai. Maal abhi hila nahi hai.</p>}
                  </div>
                ))}
              </div>
            )}

            <button onClick={() => setShowHistory(!showHistory)} className="btn-hover" style={{ width: '100%', marginTop: 16, background: '#fff', color: '#5b21b6', border: '1px solid #ddd6fe', padding: 12, borderRadius: 10, fontWeight: 'bold', fontSize: 13.5 }}>
              {showHistory ? '📜 Transfer History Band Karo ▲' : `📜 Transfer History Dekho (${transfers.length}) ▼`}
            </button>
            {showHistory && (
              <div className="slide-up" style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                {transfers.length === 0 && <p style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center', margin: 0 }}>Abhi koi transfer nahi hua.</p>}
                {transfers.map((t: any) => (
                  <div key={t.id} className="hist-row" style={{ background: '#fff', border: `1px solid ${t.status === 'approved' ? '#bbf7d0' : t.status === 'rejected' ? '#fecaca' : '#fde68a'}`, borderRadius: 12, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                      <b style={{ fontSize: 13.5 }}>📤 {t.from_shop_name} ➡️ 📥 {t.to_shop_name}</b>
                      <span style={{ fontSize: 11, fontWeight: 'bold', color: '#fff', background: t.status === 'approved' ? '#16a34a' : t.status === 'rejected' ? '#dc2626' : '#f59e0b', padding: '3px 9px', borderRadius: 12 }}>{t.status === 'approved' ? '✅ HO GAYA' : t.status === 'rejected' ? '❌ REJECT' : '⏳ PENDING'}</span>
                    </div>
                    <div style={{ fontSize: 12.5, lineHeight: 1.75, marginTop: 6 }}>
                      {transferItems.filter((x: any) => x.transfer_id === t.id).map((x: any) => (
                        <div key={x.id}>• {x.product_name}: manga <b>{x.qty_manga}</b>, gaya <b style={{ color: Number(x.qty_gaya) < Number(x.qty_manga) ? '#dc2626' : '#16a34a' }}>{x.qty_gaya}</b></div>
                      ))}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 6, lineHeight: 1.6 }}>
                      Bheja: {t.requested_by} ({t.requested_role}) • {new Date(t.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                      {t.decided_by && <><br />Faisla: {t.decided_by} • {t.decided_at ? new Date(t.decided_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : ''}</>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
            <div className="layout">
        <div className="form-box anim" style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'grid', gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h3 style={{ margin: 0 }}>➕ New Item</h3>
          <input key={'item-' + ex.item} className="input" placeholder={`Item Name - Ex: ${ex.item}`} value={name} onChange={e => setName(e.target.value)} />
          {name.trim() && naamWala(name) && <small style={{ color: '#dc2626', fontWeight: 'bold' }}>⚠️ Is naam ka saaman pehle se hai, stock {naamWala(name).stock} {naamWala(name).unit || 'pcs'}{naamWala(name).serial_no ? `, serial #${naamWala(name).serial_no}` : ''}. Wahi hai toh naya mat banao.</small>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input className="input" placeholder="Bechne Ka Daam ₹" type="number" value={price} onChange={e => setPrice(e.target.value)} />
            <input className="input" placeholder="Kharid Daam ₹" type="number" value={buyPrice} onChange={e => setBuyPrice(e.target.value)} style={{ borderColor: buyPrice ? '#bbf7d0' : '#fde68a', background: buyPrice ? '#f0fdf4' : '#fffbeb' }} />
          </div>
          {price && buyPrice && (
            <small style={{ color: Number(price) >= Number(buyPrice) ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>
              {Number(price) >= Number(buyPrice)
                ? `💰 Ek ${unit} par munafa ₹${Number(price) - Number(buyPrice)}${Number(price) > 0 ? ` (${Math.round(((Number(price) - Number(buyPrice)) / Number(price)) * 100)}%)` : ''}`
                : `⚠️ Ek ${unit} par ghata ₹${Number(buyPrice) - Number(price)}`}
            </small>
          )}
          {!buyPrice && <small style={{ color: '#92400e' }}>⚠️ Kharid daam bhar do, tabhi Profit sahi niklega. Nahi pata toh khaali chhod sakte ho, baad me Edit se bhar dena.</small>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input className="input" placeholder="Stock Qty" type="number" value={stock} onChange={e => setStock(e.target.value)} />
            <select className="input" value={unit} onChange={e => setUnit(e.target.value)}>
              {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" placeholder="🏷️ Barcode (packet wala saaman)" value={barcode} onChange={e => setBarcode(e.target.value)} style={{ flex: 1 }} />
            <button onClick={() => startScan('new')} className="btn-hover" style={{ background: '#16a34a', color: '#fff', padding: '0 16px', borderRadius: 10, border: 'none', fontWeight: 'bold', whiteSpace: 'nowrap' }}>📷 Scan</button>
          </div>
          {barcode.trim() && <small style={{ color: '#16a34a', fontWeight: 'bold' }}>🏷️ Barcode: {barcode.trim()}</small>}
          <input className="input" placeholder="📍 Rakha kaha hai? (Optional) - Jaise: Dukaan Rack 3, baki Godown me" value={location} onChange={e => setLocation(e.target.value)} />
          <small style={{ color: '#64748b' }}>📍 Jagah likh doge toh naye staff ko bina poochhe mil jayega. Search me godown ya rack 3 likhne se bhi ye saaman aa jayega. Khaali bhi chhod sakte ho. Serial number apne aap milega, bharna nahi hai.</small>
          <button onClick={add} disabled={busy} className="btn-hover" style={{ background: '#0f172a', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold', opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : '+ Add to Stock'}</button>
          <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>🟢 Green = OK (6+) • 🟡 Yellow = Medium (6-10) • 🟠 Orange = Low (1-5) • 🔴 Red = Out (0)</p>
          <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>🏷️ Barcode khaali chhod sakte ho. Bina packet wale saaman par barcode hota hi nahi, uske liye #serial hai. Unit dukaan ki category se pehle se aayi hai, badal sakte ho. Daam ek unit ka likho.</p>
        </div>

        <div>
          <input key={'search-' + ex.search} className="input" placeholder={`🔍 Naam, #Serial, Barcode ya Jagah - Ex: #5, ${ex.search}`} value={search} onChange={e => setSearch(e.target.value)} style={{ background: '#fff' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold' }}>All ({list.length})</button>
            <button onClick={() => setFilter('low')} className={`filter-btn ${filter === 'low' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #fecaca', background: '#fef2f2', fontWeight: 'bold', color: '#dc2626' }}>🟠 Low ({lowList.length})</button>
            <button onClick={() => setFilter('out')} className={`filter-btn ${filter === 'out' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #ddd', background: '#dc2626', color: '#fff', fontWeight: 'bold' }}>🔴 Out ({outList.length})</button>
            <button onClick={() => setFilter('ok')} className={`filter-btn ${filter === 'ok' ? 'active' : ''}`} style={{ padding: '9px 14px', borderRadius: 20, border: '1px solid #bbf7d0', background: '#f0fdf4', fontWeight: 'bold', color: '#16a34a' }}>✅ OK ({okList.length})</button>
          </div>

          <h3 style={{ margin: '14px 0 10px' }}>Stock List - Kul {filtered.length} Saaman{search.trim() || filter !== 'all' ? ` (poori list ${list.length} ki hai)` : ''}</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <button onClick={() => setViewMode('card')} className="small-btn" style={{ padding: '9px 14px', background: viewMode === 'card' ? '#0f172a' : '#fff', color: viewMode === 'card' ? '#fff' : '#0f172a', border: '1px solid #cbd5e1' }}>🃏 Card</button>
            <button onClick={() => setViewMode('table')} className="small-btn" style={{ padding: '9px 14px', background: viewMode === 'table' ? '#0f172a' : '#fff', color: viewMode === 'table' ? '#fff' : '#0f172a', border: '1px solid #cbd5e1' }}>📋 Table</button>
            <button onClick={downloadList} className="small-btn" style={{ padding: '9px 14px', background: '#16a34a', color: '#fff' }}>⬇️ Download</button>
            <button onClick={printList} className="small-btn" style={{ padding: '9px 14px', background: '#7c3aed', color: '#fff' }}>🖨️ Print</button>
            <button onClick={shareList} className="small-btn" style={{ padding: '9px 14px', background: '#25D366', color: '#fff' }}>💬 Share</button>
          </div>
          {viewMode === 'table' && (
            <div className="anim" style={{ overflowX: 'auto', borderRadius: 12, border: '1px solid #e2e8f0', marginBottom: 10 }}>
              <table className="stock-table">
                <thead><tr><th>Serial</th><th>Saaman</th><th>Jagah</th><th>Stock</th><th>Bechna</th><th>Kharid</th><th>Kul Keemat</th></tr></thead>
                <tbody>
                  {tableRows().map((p: any) => (
                    <tr key={p.id}>
                      <td><b>#{p.serial_no || '-'}</b></td>
                      <td><b>{p.name}</b>{p.barcode ? <div style={{ fontSize: 11, color: '#64748b' }}>🏷️ {p.barcode}</div> : null}</td>
                      <td style={{ color: '#7c3aed', fontWeight: p.location ? 'bold' : 'normal' }}>{p.location || '-'}</td>
                      <td style={{ fontWeight: 'bold', color: Number(p.stock) <= 0 ? '#dc2626' : Number(p.stock) <= 5 ? '#d97706' : '#16a34a', whiteSpace: 'nowrap' }}>{p.stock} {p.unit || 'pcs'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>₹{p.price}</td>
                      <td style={{ whiteSpace: 'nowrap', color: p.buy_price ? '#0f172a' : '#d97706' }}>{p.buy_price ? `₹${p.buy_price}` : '⚠️ nahi bhara'}</td>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 'bold' }}>₹{(Number(p.price) * Number(p.stock)).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={7} style={{ textAlign: 'center', color: '#94a3b8' }}>No item found.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
          <div className="list-grid" style={{ display: viewMode === 'card' ? 'grid' : 'none' }}>
            {filtered.map((p: any) => {
              const s = getStatus(p)
              const isEditing = editingId === p.id
              const munafa = Number(p.buy_price) ? Number(p.price) - Number(p.buy_price) : null
              return (
                <div key={p.id} className={`anim item-card ${Number(p.stock) <= 0 ? 'card-low' : ''}`} style={{ background: s.cardBg, padding: 14, borderRadius: 12, border: `2px solid ${s.border}`, borderLeft: `6px solid ${s.border}` }}>
                  {isEditing ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <b style={{ fontSize: 13.5 }}>✏️ {p.name} {p.serial_no && <span style={{ background: '#0f172a', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 12 }}>#{p.serial_no}</span>} <small style={{ color: '#64748b', fontWeight: 'normal' }}>serial nahi badlega</small></b>
                      <input className="input" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Name" />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <input className="input" type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)} placeholder="Bechne Ka Daam ₹" />
                        <input className="input" type="number" value={editBuyPrice} onChange={e => setEditBuyPrice(e.target.value)} placeholder="Kharid Daam ₹" style={{ borderColor: editBuyPrice ? '#bbf7d0' : '#fde68a', background: editBuyPrice ? '#f0fdf4' : '#fffbeb' }} />
                      </div>
                      {editPrice && editBuyPrice && (
                        <small style={{ color: Number(editPrice) >= Number(editBuyPrice) ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>
                          {Number(editPrice) >= Number(editBuyPrice)
                            ? `💰 Ek ${editUnit} par munafa ₹${Number(editPrice) - Number(editBuyPrice)}${Number(editPrice) > 0 ? ` (${Math.round(((Number(editPrice) - Number(editBuyPrice)) / Number(editPrice)) * 100)}%)` : ''}`
                            : `⚠️ Ek ${editUnit} par ghata ₹${Number(editBuyPrice) - Number(editPrice)}`}
                        </small>
                      )}
                      {(myRole !== 'owner' && myRole !== 'super_admin') && (
                        <small style={{ color: '#92400e', fontWeight: 'bold' }}>💰 Kharid daam badla toh Owner ko request jayegi, baki badlaav abhi ho jayenge.</small>
                      )}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <input className="input" type="number" value={editStock} onChange={e => setEditStock(e.target.value)} placeholder="Stock" />
                        <select className="input" value={editUnit} onChange={e => setEditUnit(e.target.value)}>
                          {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                        </select>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input className="input" value={editBarcode} onChange={e => setEditBarcode(e.target.value)} placeholder="🏷️ Barcode" style={{ flex: 1 }} />
                        <button onClick={() => startScan('edit')} className="small-btn" style={{ background: '#16a34a', color: '#fff', padding: '0 14px', whiteSpace: 'nowrap' }}>📷 Scan</button>
                      </div>
                      <input className="input" value={editLocation} onChange={e => setEditLocation(e.target.value)} placeholder="📍 Rakha kaha hai? (Optional) - Jaise: Dukaan Rack 3, baki Godown me" />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => saveEdit(p.id)} disabled={busy} className="small-btn" style={{ flex: 1, background: '#16a34a', color: '#fff', padding: 10, opacity: busy ? 0.6 : 1 }}>{busy ? '⏳ Ruko...' : '✅ Save'}</button>
                        <button onClick={() => setEditingId(null)} className="small-btn" style={{ flex: 1, background: '#e2e8f0', padding: 10 }}>❌ Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <div>
                          <b style={{ fontSize: 16 }}>📦 {p.name} {p.serial_no && <span style={{ background: '#0f172a', color: '#fff', fontSize: 11, padding: '2px 8px', borderRadius: 12 }}>#{p.serial_no}</span>}</b>
                          <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 'bold' }}>₹{p.price} / {p.unit || 'pcs'} • Value ₹{(Number(p.price) * Number(p.stock)).toLocaleString('en-IN')}</div>
                          <div style={{ fontSize: 11.5, marginTop: 2, color: munafa === null ? '#d97706' : munafa >= 0 ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>
                            {munafa === null
                              ? '⚠️ Kharid daam nahi bhara, munafa nahi niklega'
                              : `Kharid ₹${p.buy_price} • Munafa ₹${munafa} / ${p.unit || 'pcs'}${Number(p.price) > 0 ? ` (${Math.round((munafa / Number(p.price)) * 100)}%)` : ''} • Kul stock par ₹${(munafa * Number(p.stock)).toLocaleString('en-IN')}`}
                          </div>
                          <div style={{ fontSize: 11, color: p.barcode ? '#16a34a' : '#94a3b8', marginTop: 2 }}>{p.barcode ? `🏷️ Barcode: ${p.barcode}` : '🏷️ Barcode nahi hai'}</div>
                          {p.location && <div style={{ fontSize: 12, color: '#7c3aed', fontWeight: 'bold', marginTop: 2 }}>📍 {p.location}</div>}
                        </div>
                        <span style={{ fontSize: 11, background: s.bg, color: '#fff', padding: '4px 8px', borderRadius: 10, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{s.label}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, background: '#fff', padding: 8, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                        <button onClick={() => changeStock(p, -1)} disabled={stockBusy === p.id} className="small-btn qty-btn" style={{ background: '#fee2e2', color: '#dc2626' }}>−</button>
                        <button onClick={() => changeStock(p, -5)} disabled={stockBusy === p.id} className="small-btn" style={{ background: '#fff7ed', color: '#ea580c', padding: '8px 10px', fontSize: 12 }}>−5</button>
                        <div style={{ flex: 1, textAlign: 'center' }}>
                          <div style={{ fontSize: 10, color: '#64748b' }}>STOCK ({p.unit || 'pcs'})</div>
                          <input type="number" value={p.stock} onChange={e => setStockDirect(p, e.target.value)} style={{ width: 60, textAlign: 'center', fontSize: 20, fontWeight: 'bold', border: '1px solid #ddd', borderRadius: 8, padding: '2px 4px', color: s.text }} />
                        </div>
                        <button onClick={() => changeStock(p, 5)} disabled={stockBusy === p.id} className="small-btn" style={{ background: '#dcfce7', color: '#16a34a', padding: '8px 10px', fontSize: 12 }}>+5</button>
                        <button onClick={() => changeStock(p, 1)} disabled={stockBusy === p.id} className="small-btn qty-btn" style={{ background: '#dcfce7', color: '#16a34a' }}>+</button>
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <button onClick={() => startEdit(p)} className="small-btn" style={{ flex: 1, background: '#0f172a', color: '#fff', padding: '9px 6px', fontSize: 12 }}>✏️ Edit Naam / Daam / Kharid / Unit / Stock</button>
                        <button onClick={() => del(p.id, p.serial_no ? `${p.name} #${p.serial_no}` : p.name)} disabled={busy} className="small-btn" style={{ background: '#fee2e2', color: '#dc2626', padding: '9px 12px', fontSize: 12, opacity: busy ? 0.6 : 1 }}>{(myRole === 'owner' || myRole === 'super_admin') ? '🗑️ Remove' : '📩 Remove Request'}</button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
            {filtered.length === 0 && <p style={{ color: '#94a3b8', textAlign: 'center' }}>No item found.</p>}
          </div>
        </div>
      </div>

      <button onClick={() => setShowGuide(!showGuide)} className="btn-hover" style={{ width: '100%', marginTop: 18, background: '#0f172a', color: '#fff', padding: 14, borderRadius: 12, border: 'none', fontWeight: 'bold', fontSize: 15 }}>{showGuide ? '📖 User Guide Band Karo ▲' : '📖 User Guide Kholo - Stock, Serial, Table, Kharid Daam, Barcode aur Transfer ▼'}</button>

      {showGuide && (
        <div className="anim" style={{ background: '#fff', padding: 18, borderRadius: 14, marginTop: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <h2 style={{ margin: '0 0 4px' }}>📖 Stock Manager - Complete User Guide</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Ye page dukaan ka godam hai. Yaha jo bharoge, uska asar Billing, Profit, Stock Report aur Dashboard par padega.</p>
          {guide.map(([head, cls, steps]) => (
            <div key={head}>
              <div className="guide-head">{head}</div>
              {steps.map((t) => { guideNo++; return (
                <div key={guideNo} className="guide-step">
                  <div className={`guide-num ${cls}`}>{guideNo}</div>
                  <div style={{ fontSize: 13.5, lineHeight: 1.65 }}>{t}</div>
                </div>
              ) })}
            </div>
          ))}
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: 14, borderRadius: 12, marginTop: 14 }}>
            <b style={{ fontSize: 14 }}>⚠️ Aath baat yaad rakho</b>
            <div style={{ fontSize: 13.5, lineHeight: 1.8, marginTop: 6 }}>
              1. <b>Kharid daam</b> har saaman ka bharo, bina iske munafa andaza hai, asal nahi.<br />
              2. Daam hamesha <b>ek unit</b> ka likho, poori bori ka nahi.<br />
              3. <b>Serial number</b> pehchan hai, ginti nahi. Kul saaman Total Items me dekho.<br />
              4. Jagah me <b>quantity mat likho</b>, sirf jagah likho.<br />
              5. Download, Print, Share me <b>wahi jayega jo screen par hai</b>. Poori list ke liye search khaali aur All.<br />
              6. Transfer se pehle <b>dukaan ke naam</b> dekh lo, kaha se kaha ja raha hai.<br />
              7. Transfer se <b>keemat idhar kam, udhar zyada</b> hogi, kul wahi rahegi.<br />
              8. Yaha ka munafa <b>bina kharche</b> ka hai, asal munafa Profit page par hai.
            </div>
          </div>
        </div>
      )}

      {scanning && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 420, background: '#fff', borderRadius: 16, padding: 16, animation: 'popIn 0.25s ease' }}>
            <h3 style={{ margin: '0 0 10px', textAlign: 'center' }}>📷 Barcode Scan Karo</h3>
            <div className="scan-frame">
              <video ref={videoRef} playsInline muted style={{ width: '100%', display: 'block', minHeight: 240, objectFit: 'cover' }} />
              <div className="scan-line" />
            </div>
            <p style={{ textAlign: 'center', fontSize: 13, color: '#64748b', margin: '12px 0' }}>{scanMsg}</p>
            <button onClick={stopScan} className="btn-hover" style={{ width: '100%', background: '#dc2626', color: '#fff', padding: 13, borderRadius: 10, border: 'none', fontWeight: 'bold' }}>❌ Band Karo</button>
          </div>
        </div>
      )}
    </div>
  )
}
