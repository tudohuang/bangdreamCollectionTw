// CSV → 活動陣列（純函式，瀏覽器與 Node 共用）
// 前端即時抓 Google Sheet、以及 scripts/import-csv.mjs 都用這支。
import { URGENT_VALUE } from './urgency.js'

// ---- 極簡 CSV 解析（支援雙引號、引號內逗號、"" 轉義） ----
export function parseCSV(text) {
  const rows = []
  let row = [], field = '', inQuotes = false
  const s = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++ }
        else inQuotes = false
      } else field += c
    } else {
      if (c === '"') inQuotes = true
      else if (c === ',') { row.push(field); field = '' }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = '' }
      else field += c
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim() !== ''))
}

// 只用全形頓號／逗號當清單分隔（半形逗號是「Hello, Happy World!」的一部分）
const splitList = (v) =>
  (v || '').split(/[、，]/).map(x => x.trim()).filter(x => x && x !== '—' && x !== '-')

// 照片欄：用換行 / 空白 / 直線 / 頓號分隔（檔名與網址都不含空白）
const splitMedia = (v) =>
  (v || '').split(/[\s,、|]+/).map(x => x.trim()).filter(Boolean)

// 樂團字串正規化：ASCII 斜線 → 全形「／」
const normGroup = (g) => g.trim().replace(/\s*\/\s*/g, '／')

// 已知的人名錯字修正（Sheet 端常打成異體字，這裡統一成正確漢字）
const NAME_FIX = { '上坂堇': '上坂菫' }
const fixName = (p) => NAME_FIX[p] || p

// 程式認得的表頭（含中英別名）。不在這清單裡的欄一律進 extras，
// 表頭名稱直接當網站上的顯示名稱 —— Sheet 加欄免改程式。
const KNOWN_HEADERS = new Set([
  '編號', 'number', 'ID', 'id', '年份', '開始日期', '結束日期', '月份',
  '活動名稱', '類型', '人物', '團體／關聯', '本體／擦邊', '全團', '人次',
  '緊急性', 'urgency',
  '備註', 'notes', '地點', 'venue', '城市', 'city', '照片', 'photos',
  '封面', 'cover', '購票連結', '購票', '主辦', '主辦單位',
  '簡介', 'description', '心得', 'impression', '一句話', 'oneLine',
  '場次', 'sessions', '關聯', 'relation', '開賣', 'ticketDate', '來源', 'sources',
  // 史料層：別的地方查不到的四樣東西
  '曲目', 'setlist', '票價', 'price', '周邊', '場販', 'goods', '主視覺', '繪師', 'keyVisual',
  '系列', 'series', '售票狀況', '完售', 'soldOut', '場刊', '目次', 'programme',
])

// rows（含表頭）→ 活動陣列（不含手動欄位的合併，交給呼叫端）
export function parseCsvToEvents(text) {
  const rows = parseCSV(text)
  if (rows.length < 2) return []
  const header = rows[0].map(h => h.trim())
  const col = (name) => header.indexOf(name)
  const idx = {
    number: col('編號') >= 0 ? col('編號') : col('number'),
    stableId: col('ID') >= 0 ? col('ID') : col('id'),
    year: col('年份'), start: col('開始日期'), end: col('結束日期'), month: col('月份'),
    title: col('活動名稱'), type: col('類型'), people: col('人物'),
    groups: col('團體／關聯'), category: col('本體／擦邊'), full: col('全團'),
    count: col('人次'),
    urgency: col('緊急性') >= 0 ? col('緊急性') : col('urgency'),
    notes: col('備註') >= 0 ? col('備註') : col('notes'),
    venue: col('地點') >= 0 ? col('地點') : col('venue'),
    city: col('城市') >= 0 ? col('城市') : col('city'),
    photos: col('照片') >= 0 ? col('照片') : col('photos'),
    cover: col('封面') >= 0 ? col('封面') : col('cover'),
    ticketUrl: col('購票連結') >= 0 ? col('購票連結') : col('購票'),
    organizer: col('主辦') >= 0 ? col('主辦') : col('主辦單位'),
    description: col('簡介') >= 0 ? col('簡介') : col('description'),
    impression: col('心得') >= 0 ? col('心得') : col('impression'),
    oneLine: col('一句話') >= 0 ? col('一句話') : col('oneLine'),
    sessions: col('場次') >= 0 ? col('場次') : col('sessions'),
    relation: col('關聯') >= 0 ? col('關聯') : col('relation'),
    ticketDate: col('開賣') >= 0 ? col('開賣') : col('ticketDate'),
    sources: col('來源') >= 0 ? col('來源') : col('sources'),
    setlist: col('曲目') >= 0 ? col('曲目') : col('setlist'),
    price: col('票價') >= 0 ? col('票價') : col('price'),
    goods: col('周邊') >= 0 ? col('周邊') : (col('場販') >= 0 ? col('場販') : col('goods')),
    keyVisual: col('主視覺') >= 0 ? col('主視覺') : (col('繪師') >= 0 ? col('繪師') : col('keyVisual')),
    series: col('系列') >= 0 ? col('系列') : col('series'),
    soldOut: col('售票狀況') >= 0 ? col('售票狀況') : (col('完售') >= 0 ? col('完售') : col('soldOut')),
    programme: col('場刊') >= 0 ? col('場刊') : (col('目次') >= 0 ? col('目次') : col('programme')),
  }
  const extraCols = header
    .map((h, i) => ({ name: h, i }))
    .filter(({ name }) => name && !KNOWN_HEADERS.has(name))

  return rows.slice(1).map((r, i) => {
    const get = (k) => (idx[k] >= 0 ? (r[idx[k]] || '').trim() : '')
    const extras = {}
    for (const { name, i: ci } of extraCols) {
      const v = (r[ci] || '').trim()
      if (v) extras[name] = v
    }
    // 「編號」是圖鑑上看到的 #042，可以隨你高興重排。
    const explicit = Number(get('number'))
    const number = Number.isFinite(explicit) && explicit > 0 ? explicit : i + 1

    // 「ID」是永久鍵：照片、心得檔名、打卡備份碼、分享網址全都綁它，一旦給就不能再動。
    // Sheet 還沒有這一欄時退回用編號 —— 行為跟以前完全一樣，只是從此可以把兩者拆開。
    // 有 ID 欄、但這列的 ID 空著（新加的、忘了填）→ 先留 null，交給 reconcileStableIds 補，
    // 不能退回列數：那會撞到另一場的永久鍵。
    const sid = Number(get('stableId'))
    const stableId = sid > 0 ? sid : (idx.stableId >= 0 ? null : number)
    return {
      id: stableId ? `evt-${String(stableId).padStart(3, '0')}` : `evt-new-${number}`,
      stableId,
      number,
      year: Number(get('year')) || null,
      startDate: get('start'),
      endDate: get('end') || get('start'),
      month: Number(get('month')) || null,
      title: get('title'),
      type: get('type'),
      people: splitList(get('people')).map(fixName),
      relatedGroups: splitList(get('groups')).map(normGroup),
      category: get('category') || '本體',
      isFullBand: get('full') === '是',
      attendanceCount: Number(get('count')) || 0,
      // 緊急性：留空／「普通」＝一般；「非常」＝全站進緊急狀態（見 utils/urgency.js）
      urgency: get('urgency'),
      isUrgent: get('urgency') === URGENT_VALUE,
      venue: get('venue'),
      city: get('city'),
      photos: splitMedia(get('photos')),
      cover: get('cover'),
      ticketUrl: get('ticketUrl'),
      organizer: get('organizer'),
      description: get('description'),
      impression: get('impression'),
      // 站長一句話：比完整心得低很多的門檻，先有這個也算有人味
      oneLine: get('oneLine'),
      // 場次：一筆紀錄實際有幾場演出。留空時由 utils/counting.js 用天數推
      sessions: Number(get('sessions')) || 0,
      // 關聯程度：留空時由 utils/relation.js 依規則推（見那支的說明）
      relation: get('relation'),
      // 開賣日：有填才畫得出「公布 → 開賣 → 演出」那條線
      ticketDate: get('ticketDate'),
      sources: splitMedia(get('sources')),
      // 史料層：原樣存字串，拆解的規則放在 utils/archive.js。
      // 這裡不拆是因為每一欄的寫法都會演進，改解析規則不該動到解析器。
      setlist: get('setlist'),
      price: get('price'),
      goods: get('goods'),
      keyVisual: get('keyVisual'),
      // 系列：留空時由 utils/series.js 依標題判斷（Bushiroad EXPO 那種）
      series: get('series'),
      // 售票狀況：「完售」「開賣 3 分鐘完售」這種。事後查不到，所以要記
      soldOut: get('soldOut'),
      programme: get('programme'),
      notes: get('notes'),
      extras,
    }
  })
}

// Sheet 有沒有「ID」欄。沒有的時候永久鍵只能退回編號，插列就會整批位移 ——
// 那種情況交給 reconcileStableIds 用標題把舊的永久鍵接回來。
export function sheetHasIdColumn(text) {
  const header = (parseCSV(text)[0] || []).map(h => h.trim())
  return header.includes('ID') || header.includes('id')
}

// 比對用的標題：全半形統一、去空白、不分大小寫
const titleKey = (s) => String(s || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase()

// 把內建資料的永久鍵接到 Sheet 的列上。
//
// 為什麼需要：Sheet 沒有 ID 欄時，永久鍵＝編號＝列數。2026-09 在第 54 列插了一場，
// 後面每一場都往後推一號，而本機封面檔、心得檔、打卡紀錄全綁舊的永久鍵，
// 結果 #55 顯示 #54 的封面、#58 顯示 #59 的。這一步用「標題＋日期」找回
// 同一場活動原本的永久鍵，插列、重排都不會再錯位。
//
// 規則：
//   1. Sheet 有 ID 欄 → 有填的完全尊重；空著的才照下面 2–4 補（而且不能搶 Sheet 上已經填掉的號）
//   2. 標題＋開始日期完全相同 → 沿用內建的 stableId
//   3. 只有標題相同、而且內建裡只有一場叫這個名字 → 也沿用（日期被改過的情況）
//   4. 對不到的（新公布的場次）→ 接在最大的永久鍵後面，照列的順序編下去
// 每一個內建的永久鍵只會被認領一次，兩場同名不同日的活動不會互相搶。
export function reconcileStableIds(sheetEvents, bundled, { hasIdColumn = false } = {}) {
  // 有 ID 欄：只處理空著的列。沒有 ID 欄：每一列都要接。
  const needs = (x) => hasIdColumn ? x.stableId == null : true
  if (!sheetEvents.some(needs)) return sheetEvents
  if (!hasIdColumn && !bundled?.length) return sheetEvents   // 沒東西可以接，永久鍵＝編號，原樣回傳
  bundled = bundled || []
  const taken = new Set(hasIdColumn ? sheetEvents.map(x => x.stableId).filter(x => x != null) : [])

  const byTitleDate = new Map()
  const byTitle = new Map()
  for (const b of bundled) {
    const t = titleKey(b.title)
    if (!t) continue
    byTitleDate.set(`${t}|${b.startDate || ''}`, b)
    byTitle.set(t, byTitle.has(t) ? null : b)     // 同名兩場以上 → null，不能只靠標題認
  }

  const claimed = new Set(taken)
  let next = Math.max(0, ...bundled.map(b => Number(b.stableId ?? b.number) || 0), ...taken)
  const idOf = (sid) => `evt-${String(sid).padStart(3, '0')}`

  return sheetEvents.map(e => {
    if (!needs(e)) return e
    const t = titleKey(e.title)
    let hit = byTitleDate.get(`${t}|${e.startDate || ''}`) || byTitle.get(t) || null
    if (hit && claimed.has(hit.stableId ?? hit.number)) hit = null
    let stableId
    if (hit) {
      stableId = hit.stableId ?? hit.number
      claimed.add(stableId)
    } else {
      stableId = ++next
    }
    return stableId === e.stableId ? e : { ...e, stableId, id: idOf(stableId) }
  })
}

// 這些欄位「以 JSON / 手動為準」，即時抓 Sheet 時用內建資料補回來，避免被洗掉
const MANUAL_FIELDS = ['venue', 'city', 'description', 'impression', 'oneLine', 'photos', 'sources', 'notes', 'cover', 'ticketUrl', 'organizer',
  'setlist', 'price', 'goods', 'keyVisual', 'series', 'soldOut', 'programme', 'announced', 'announcements']

// 把 Sheet 解析結果與內建資料合併：核心欄位用 Sheet 的，手動欄位用內建的（Sheet 有填則優先）
export function mergeWithBundled(sheetEvents, bundled) {
  const byId = new Map(bundled.map(e => [e.stableId ?? e.number, e]))
  return sheetEvents.map(e => {
    const prev = byId.get(e.stableId ?? e.number)
    if (!prev) return e
    const merged = { ...e }
    for (const f of MANUAL_FIELDS) {
      const sheetVal = e[f]
      const hasSheetVal = Array.isArray(sheetVal) ? sheetVal.length > 0 : !!sheetVal
      if (!hasSheetVal && prev[f] != null) merged[f] = prev[f]
    }
    // 額外欄位逐鍵合併：Sheet 有填優先，沒填用內建補
    merged.extras = { ...(prev.extras || {}), ...(e.extras || {}) }
    return merged
  })
}
