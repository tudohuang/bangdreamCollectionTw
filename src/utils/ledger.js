// 花費帳本：每一場花了多少。
//
// 只記數字，分五類。刻意不做更細（餐費、伴手禮…）——
// 分得越細越沒人會記，而年底想知道的通常只有「今年追星花了多少、錢都花在哪」。
import { readJson, writeJson } from './store.js'

const KEY = 'bdtw-ledger'

export const LEDGER_FIELDS = [
  ['ticket', '票'],
  ['goods', '周邊'],
  ['travel', '交通'],
  ['stay', '住宿'],
  ['other', '其他'],
]
const FIELD_KEYS = LEDGER_FIELDS.map(([k]) => k)

export function getLedger() {
  const v = readJson(KEY, {})
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
}

export function saveLedger(all) {
  writeJson(KEY, all)
}

// 「1,200」「NT$1200」「1200元」都收；空白或亂打的回 null
export function parseAmount(raw) {
  const s = String(raw ?? '').replace(/[,，\s]|NT\$?|\$|元/gi, '')
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null
}

// 改一格；回傳新的整份。整場都清空了就把那場拿掉，備份碼才不會越來越長
export function setAmount(all, eventId, field, raw) {
  if (!FIELD_KEYS.includes(field)) return all
  const amount = parseAmount(raw)
  const row = { ...(all[eventId] || {}) }
  if (amount == null || amount === 0) delete row[field]
  else row[field] = amount
  const next = { ...all }
  if (Object.keys(row).length) next[eventId] = row
  else delete next[eventId]
  return next
}

export const rowTotal = (row) =>
  FIELD_KEYS.reduce((s, k) => s + (Number(row?.[k]) || 0), 0)

// 一年（或全部）的合計：總額、各類、場次數、每場平均
export function ledgerSummary(all, events = [], year = null) {
  const byId = new Map(events.map(e => [e.id, e]))
  const byField = Object.fromEntries(FIELD_KEYS.map(k => [k, 0]))
  let total = 0, shows = 0
  const rows = []
  for (const [id, row] of Object.entries(all || {})) {
    const e = byId.get(id)
    if (!e) continue
    if (year != null && Number(e.year) !== Number(year)) continue
    const t = rowTotal(row)
    if (!t) continue
    shows++
    total += t
    for (const k of FIELD_KEYS) byField[k] += Number(row[k]) || 0
    rows.push({ event: e, row, total: t })
  }
  rows.sort((a, b) => String(b.event.startDate).localeCompare(String(a.event.startDate)))
  return { total, shows, byField, avg: shows ? Math.round(total / shows) : 0, rows }
}

// 有記帳的年份，新到舊
export function ledgerYears(all, events = []) {
  const byId = new Map(events.map(e => [e.id, e]))
  return [...new Set(Object.keys(all || {})
    .map(id => byId.get(id)?.year).filter(Boolean))].sort((a, b) => b - a)
}
