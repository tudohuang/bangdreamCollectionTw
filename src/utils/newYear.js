// 跨年：12/31 整天倒數，1/1–1/3 是新年。一律用台灣時間，每年自動適用。
//
// 預覽：網址加 ?ny=eve（除夕晚上）｜last（最後一分鐘，5 秒後開始）｜wall（最後 10 秒前一點）｜new（跨過去之後）
const HOUR = 3600_000
const DAY = 24 * HOUR
const TPE = 8 * HOUR
const NEW_DAYS = 3

const newYearAt = (year) => Date.UTC(year, 0, 1) - TPE

// → { phase: 'eve', year: 2027, left: 毫秒 } ｜ { phase: 'new', year: 2027, left: 0 } ｜ null（平常日子）
export function newYearState(now = Date.now()) {
  const year = new Date(now + TPE).getUTCFullYear()
  if (now < newYearAt(year) + NEW_DAYS * DAY) return { phase: 'new', year, left: 0, since: now - newYearAt(year) }
  const left = newYearAt(year + 1) - now
  return left <= DAY ? { phase: 'eve', year: year + 1, left } : null
}

export function countdownText(left) {
  const s = Math.max(0, Math.ceil(left / 1000))
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60
  // 後面的位數補零，每秒跳動時字才不會左右晃
  const pad = (n, first) => (first ? String(n) : String(n).padStart(2, '0'))
  return [h && `${h} 小時`, (h || m) && `${pad(m, !h)} 分`, `${pad(s % 60, !h && !m)} 秒`].filter(Boolean).join(' ')
}

// 最後一分鐘：前 50 秒把所有封面平均輪完一遍，最後 10 秒全部一起出來
export const FINALE_MS = 60_000
export const WALL_MS = 10_000
export function finaleIndex(left, n) {
  const p = (FINALE_MS - left) / (FINALE_MS - WALL_MS)
  return Math.min(n - 1, Math.max(0, Math.floor(p * n)))
}

// 平常的輪播照時鐘走，所以每個人同一時間看到的是同一張
export const ROTATE_MS = 4000
export const rotateIndex = (now, n) => Math.floor(now / ROTATE_MS) % n

// 封面牆：照順序分成幾排，挑「照原比例排完最接近整個畫面高」的排數，才不會裁掉太多
export function wallRows(items, w, h) {
  const sum = items.reduce((s, i) => s + i.ratio, 0)
  let best = [], bestGap = Infinity
  for (let r = 1; r <= items.length; r++) {
    const rows = Array.from({ length: r }, () => [])
    let acc = 0
    for (const i of items) {
      rows[Math.min(r - 1, Math.floor(((acc + i.ratio / 2) / sum) * r))].push(i)
      acc += i.ratio
    }
    if (rows.some(row => !row.length)) continue
    const total = rows.reduce((s, row) => s + w / row.reduce((a, i) => a + i.ratio, 0), 0)
    const gap = Math.abs(Math.log(total / h))
    if (gap < bestGap) { best = rows; bestGap = gap }
  }
  return best
}

// 預覽用的時間差，整個分頁共用同一個，倒數才會真的往前走
export function previewOffset(search, now = Date.now()) {
  const mode = new URLSearchParams(search || '').get('ny')
  if (!mode) return 0
  const y = new Date(now + TPE).getUTCFullYear()
  const target = newYearAt(now < newYearAt(y) + NEW_DAYS * DAY ? y : y + 1)
  const at = { eve: target - 3 * HOUR, last: target - 65_000, wall: target - 14_000, new: target + HOUR }[mode]
  return at == null ? 0 : at - now
}

const offset = typeof window === 'undefined' ? 0 : previewOffset(window.location.search)
export const isPreview = offset !== 0
export const nyNow = () => Date.now() + offset
export const taipeiDate = (now = nyNow()) => new Date(now + TPE).toISOString().slice(0, 10)
