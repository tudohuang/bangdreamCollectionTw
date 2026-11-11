// 宣布：什麼時候公布的、公告原文在哪、宣布到開演隔多久。
//
// 「哪天宣布的」這件事 Sheet 本來就沒有欄位，所以從四個地方拼：
//   1. 手寫的「宣布」（impressions 的 front matter，或 Sheet 自己加一欄「宣布」）
//   2. 「公告」清單裡最早的那一則
//   3. changelog.json：npm run import 第一次看到這一場的日子
//   4. announced.json：從 git 歷史裡 events.json 第一次出現這一場的日子
// 越前面越準。3 和 4 是「站長發現的日子」，會比真正的宣布晚幾天 ——
// 所以畫面上要講清楚每個數字是從哪來的，不要把估計當事實。
import { parseDate } from './datetime.js'

const DATE = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/
const p2 = (n) => String(n).padStart(2, '0')

export function normalizeDate(raw) {
  const m = DATE.exec(String(raw || ''))
  if (!m) return ''
  const s = `${m[1]}-${p2(m[2])}-${p2(m[3])}`
  // 2/30 這種 Date 會自己進位成 3/2，要擋掉
  const d = parseDate(s)
  return d && d.getMonth() + 1 === Number(m[2]) && d.getDate() === Number(m[3]) ? s : ''
}

// ------------------------------------------------------------------ 公告
//
// 寫法：一則一段，分號或換行隔開。日期、原文網址、存檔網址都可有可無，順序不拘。
//   2026-08-20 https://x.com/xxx/status/1 ; 2026-09-01 https://www.facebook.com/…
// 本機截圖放 public/announcements/，寫相對路徑：
//   2026-08-20 https://x.com/… /announcements/059-1.webp
//
// 為什麼要存：官方貼文會刪、活動頁會下架。「當初怎麼公布的」事後就查不到了。
const URL_RE = /(https?:\/\/[^\s;；]+|\/announcements\/[^\s;；]+)/g
const IMG_RE = /\.(png|jpe?g|webp|avif|gif)$/i
const ARCHIVE_HOST = /(^|\.)(web\.archive\.org|archive\.(ph|today|is|li|md))$/i

const hostOf = (u) => { try { return new URL(u).hostname } catch { return '' } }

export function announcementsOf(event) {
  const raw = event?.announcements || event?.extras?.['公告'] || ''
  return String(raw).split(/[\n;；]+/).map(s => s.trim()).filter(Boolean).map(line => {
    const urls = line.match(URL_RE) || []
    const image = urls.find(u => u.startsWith('/announcements/') || IMG_RE.test(u)) || ''
    const archive = urls.find(u => ARCHIVE_HOST.test(hostOf(u))) || ''
    const url = urls.find(u => u !== image && u !== archive) || ''
    const date = normalizeDate(line)
    let note = line
    for (const u of urls) note = note.replace(u, '')
    note = note.replace(DATE, '').replace(/\s+/g, ' ').trim()
    return {
      date,
      url,
      image,
      archive,
      // 沒有存檔連結的，給一個 Wayback 的查詢連結 —— 有人存過就看得到，沒有也不會壞
      lookup: url && !archive ? `https://web.archive.org/web/*/${url}` : '',
      note,
    }
  }).filter(a => a.url || a.image || a.archive)
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))
}

// ------------------------------------------------------------------ 宣布日

const manualAnnounced = (e) =>
  normalizeDate(e?.announced || e?.extras?.['宣布'] || e?.extras?.['公布日'] || e?.extras?.['宣布日'])

// 回傳 { date, source }。source：manual | notice | log | git
// logMap / gitMap 的鍵是 stableId（數字），跟 changelog.json 一致
export function announcedOf(event, { logMap, gitMap } = {}) {
  const manual = manualAnnounced(event)
  if (manual) return { date: manual, source: 'manual' }
  const notice = announcementsOf(event).find(a => a.date)?.date
  if (notice) return { date: notice, source: 'notice' }
  const key = event?.stableId ?? event?.number
  const log = normalizeDate(logMap?.get?.(key))
  const git = normalizeDate(gitMap?.[key])
  // 兩個都有就取早的：兩個都是「被發現的日子」，早的比較接近真的
  const found = [log, git].filter(Boolean).sort()[0]
  if (found) return { date: found, source: log === found ? 'log' : 'git' }
  return { date: '', source: '' }
}

export const SOURCE_LABEL = {
  manual: '手寫',
  notice: '公告日期',
  log: '更新日誌',
  git: '收錄紀錄',
}

const dayDiff = (a, b) => {
  const x = parseDate(a), y = parseDate(b)
  return x && y ? Math.round((y - x) / 86400000) : null
}

// 每一場的「宣布 → 開演」天數。宣布日晚於開演日的（回填的歷史場次）不算
export function leadTimes(events = [], maps = {}) {
  return events.map(e => {
    const a = announcedOf(e, maps)
    const days = a.date && e.startDate ? dayDiff(a.date, e.startDate) : null
    return { event: e, announced: a.date, source: a.source, days }
  }).filter(r => r.days != null && r.days >= 0)
}

const median = (arr) => {
  if (!arr.length) return null
  const s = [...arr].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}

// 一組場次的摘要：中位數、最短、最長、幾場是手寫／公告這種準的資料
export function leadSummary(rows = []) {
  if (!rows.length) return null
  const days = rows.map(r => r.days)
  return {
    count: rows.length,
    median: median(days),
    min: Math.min(...days),
    max: Math.max(...days),
    exact: rows.filter(r => r.source === 'manual' || r.source === 'notice').length,
  }
}

// 分組：依主辦、依年份。groupFn 回傳一個或多個鍵
export function leadBy(rows = [], groupFn) {
  const map = new Map()
  for (const r of rows) {
    for (const k of [].concat(groupFn(r.event) || [])) {
      if (!k) continue
      if (!map.has(k)) map.set(k, [])
      map.get(k).push(r)
    }
  }
  return [...map].map(([key, list]) => ({ key, ...leadSummary(list), rows: list }))
    .sort((a, b) => b.count - a.count || a.median - b.median)
}
