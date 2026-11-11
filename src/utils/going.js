// 「我要去」：還沒辦的場次，打算去的那幾場。
//
// 跟「我有去」分開存，因為意思不一樣 —— 一個是紀錄，一個是計畫。
// 活動辦完之後「我要去」不會自動變成「我有去」：有沒有真的去，只有本人知道。
import { readJson, writeJson } from './store.js'
import { eventStatus, daysUntil, todayStr } from './datetime.js'

const KEY = 'bdtw-going'

export function getGoing() {
  const v = readJson(KEY, [])
  return new Set(Array.isArray(v) ? v : [])
}

export function saveGoing(set) {
  writeJson(KEY, [...set])
}

// 能不能標「我要去」：還沒結束的才行（日期未定的也算 —— 剛宣布的常常這樣）
export const canPlan = (event, today = todayStr()) =>
  !!event && eventStatus(event, today) !== 'past'

// 首頁置頂那一排：我要去、而且還沒結束的，近的排前面，日期未定的墊底
export function upcomingGoing(events = [], going = new Set(), today = todayStr()) {
  return events
    .filter(e => going.has(e.id) && canPlan(e, today))
    .map(e => ({ event: e, days: e.startDate ? daysUntil(e.startDate, today) : null }))
    .sort((a, b) => (a.days ?? 1e9) - (b.days ?? 1e9))
}

// 訂閱網址裡的場次清單。用 ID 的數字部分，逗號隔開：/api/calendar?ids=57,59
export const idsParam = (going) =>
  [...going].map(id => Number(String(id).replace(/^evt-/, '')))
    .filter(n => Number.isInteger(n) && n > 0)
    .sort((a, b) => a - b)
    .join(',')

// 伺服器端反過來解析。亂打的值丟掉，最多收 200 個，防止有人塞一個超長網址
export function parseIdsParam(raw) {
  return new Set(String(raw || '').split(',')
    .map(s => Number(s.trim()))
    .filter(n => Number.isInteger(n) && n > 0)
    .slice(0, 200)
    .map(n => `evt-${String(n).padStart(3, '0')}`))
}
