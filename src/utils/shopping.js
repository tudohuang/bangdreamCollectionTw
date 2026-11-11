// 場販購物清單：周邊那一欄已經有品項和價格，勾「想買」就幫你加總。
//
// 存的是品名，不是第幾項 —— 周邊清單常常事後補、順序會變，
// 存索引的話補一項就整份對錯。品名改了的那一項會自己消失，那是對的：
// 舊名字已經不在清單上了。
import { readJson, writeJson } from './store.js'
import { goodsOf } from './archive.js'

const KEY = 'bdtw-shopping'

export function getShopping() {
  const v = readJson(KEY, {})
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
}

export function saveShopping(all) {
  writeJson(KEY, all)
}

// 切換一項；回傳新的整份（不改原物件）
export function toggleItem(all, eventId, name) {
  const cur = new Set(all[eventId] || [])
  cur.has(name) ? cur.delete(name) : cur.add(name)
  const next = { ...all }
  if (cur.size) next[eventId] = [...cur]
  else delete next[eventId]
  return next
}

// 這場勾了哪些、合計多少。沒標價格的照樣列，但不算進總額，並且講出來有幾項沒價格
export function cartOf(event, all) {
  const picked = new Set(all?.[event?.id] || [])
  const goods = goodsOf(event)
  const items = goods.filter(g => picked.has(g.name))
  const priced = items.filter(g => Number.isFinite(g.price))
  return {
    goods,
    items,
    picked,
    total: priced.reduce((s, g) => s + g.price, 0),
    unpriced: items.length - priced.length,
  }
}
