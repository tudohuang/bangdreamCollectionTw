// 打卡紀錄的可攜備份碼。
//
// 這站刻意不做帳號：登入、個資、密碼重設的維護成本遠高於它能換到的東西。
// 代價是紀錄只活在這台裝置的 localStorage 裡，換手機就沒了。
// 折衷做法是把整份紀錄壓成一段可以複製貼上的短字串 ——
// 使用者自己保管，換裝置貼回去就好，不需要伺服器也不需要交出任何資料。
//
// 編碼：版本位元組 + 位元圖（第 n 個 bit = 編號 n 有沒有打卡）+ 校驗位元組，
// 再轉 base64url。59 場只要 12 個字元左右，短到可以塞進聊天訊息。

const PREFIX = 'BDTW'
const VERSION = 2

const numberOf = (id) => {
  const n = Number(String(id).replace(/^evt-/, ''))
  return Number.isInteger(n) && n > 0 ? n : null
}
const idOf = (n) => `evt-${String(n).padStart(3, '0')}`

const toBase64Url = (bytes) => {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromBase64Url = (text) => {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/')
    .padEnd(Math.ceil(text.length / 4) * 4, '=')
  const bin = atob(padded)
  return Uint8Array.from(bin, c => c.charCodeAt(0))
}

const checksum = (bytes) => bytes.reduce((a, b) => (a + b) % 256, 0)

// Set<'evt-042'> → 'BDTW:v2:AwBI'
export function exportCode(attended) {
  const numbers = [...(attended || [])].map(numberOf).filter(Boolean)
  if (!numbers.length) return ''

  const bitmap = new Uint8Array(Math.ceil(Math.max(...numbers) / 8))
  for (const n of numbers) bitmap[(n - 1) >> 3] |= 1 << ((n - 1) & 7)

  const body = Uint8Array.from([VERSION, ...bitmap])
  return `${PREFIX}:v${VERSION}:${toBase64Url(Uint8Array.from([...body, checksum(body)]))}`
}

// ------------------------------------------------------------------ v3：整份搬家
//
// v2 只裝得下「我有去」。後來多了我要去、花費帳本、購物清單，
// 換手機時這些一樣會不見，所以 v3 把整份打包。
//
// 格式是 JSON 轉 UTF-8 再 base64url（購物清單的品名是中文，不能直接 btoa）。
// 比 v2 長很多，所以主要的搬法是 QR code：舊手機秀出來、新手機的相機一掃，
// 打開的網址就帶著這段，確認後還原。
//
// v2 的碼照樣認得 —— 已經存在別人備忘錄裡的舊碼不能失效。
const FULL_VERSION = 3

const utf8 = (s) => new TextEncoder().encode(s)
const fromUtf8 = (bytes) => new TextDecoder().decode(bytes)
const nums = (set) => [...(set || [])].map(numberOf).filter(Boolean).sort((a, b) => a - b)
const remapKeys = (obj, fn) => Object.fromEntries(
  Object.entries(obj || {}).map(([k, v]) => [fn(k), v]).filter(([k]) => k != null))

// { attended, going, ledger, shopping } → 'BDTW:v3:…'
export function exportFull({ attended, going, ledger, shopping } = {}) {
  const data = {
    a: nums(attended),
    g: nums(going),
    l: remapKeys(ledger, numberOf),
    s: remapKeys(shopping, numberOf),
  }
  if (!data.a.length && !data.g.length && !Object.keys(data.l).length && !Object.keys(data.s).length) return ''
  const body = utf8(JSON.stringify(data))
  return `${PREFIX}:v${FULL_VERSION}:${toBase64Url(Uint8Array.from([...body, checksum(body)]))}`
}

// 任何版本的碼 → { attended, going, ledger, shopping, version }；認不得回 null。
// v2 只有 attended，其他欄位是 null（代表「這段碼沒帶」，不是「清空」）
export function importAny(code) {
  const text = String(code || '').trim().replace(/\s+/g, '')
  const m = text.match(/^BDTW:v(\d+):([A-Za-z0-9_-]+)$/)
  if (!m) return null
  if (Number(m[1]) === VERSION) {
    const r = importCode(text)
    return r && { version: 2, attended: r.ids, going: null, ledger: null, shopping: null }
  }
  if (Number(m[1]) !== FULL_VERSION) return null

  let bytes
  try { bytes = fromBase64Url(m[2]) } catch { return null }
  if (bytes.length < 2) return null
  const body = bytes.slice(0, -1)
  if (checksum(body) !== bytes[bytes.length - 1]) return null

  let data
  try { data = JSON.parse(fromUtf8(body)) } catch { return null }
  if (!data || typeof data !== 'object') return null
  const ids = (arr) => new Set((Array.isArray(arr) ? arr : [])
    .filter(n => Number.isInteger(n) && n > 0).map(idOf))
  const byId = (obj) => remapKeys(obj, (k) => (Number.isInteger(Number(k)) && Number(k) > 0 ? idOf(Number(k)) : null))
  return {
    version: 3,
    attended: ids(data.a),
    going: ids(data.g),
    ledger: byId(data.l),
    shopping: byId(data.s),
  }
}

// 掃 QR 打開的網址。放在 #/me 底下，進來的人會看到確認框，不會靜靜覆蓋
export const restoreUrl = (origin, code) =>
  code ? `${origin}/#/me?restore=${encodeURIComponent(code)}` : ''

// 'BDTW:v2:AwBI' → { ids: Set, numbers: [] }；認不得就回 null，不要吃掉錯誤
export function importCode(code) {
  const text = String(code || '').trim().replace(/\s+/g, '')
  const m = text.match(/^BDTW:v(\d+):([A-Za-z0-9_-]+)$/)
  if (!m || Number(m[1]) !== VERSION) return null

  let bytes
  try { bytes = fromBase64Url(m[2]) } catch { return null }
  if (bytes.length < 3 || bytes[0] !== VERSION) return null

  const body = bytes.slice(0, -1)
  if (checksum(body) !== bytes[bytes.length - 1]) return null

  const numbers = []
  for (let i = 1; i < body.length; i++) {
    for (let bit = 0; bit < 8; bit++) {
      if (body[i] & (1 << bit)) numbers.push((i - 1) * 8 + bit + 1)
    }
  }
  return { numbers, ids: new Set(numbers.map(idOf)) }
}
