// 場館攻略的形狀與查詢。資料由 scripts/build-venue-guides.mjs 產生。
import { venueKey } from './venues.js'

// [欄位, 認得的小標]。順序就是畫面上的順序：怎麼去 → 到了先做什麼 → 排隊 → 買東西 → 散場
export const GUIDE_SECTIONS = [
  ['transit', ['交通', '怎麼去']],
  ['locker', ['寄物', '寄物櫃']],
  ['entry', ['入場', '排隊', '入場動線']],
  ['goods', ['場販', '周邊']],
  ['nearby', ['附近', '散場', '吃飯']],
]

export const GUIDE_LABEL = {
  transit: '交通',
  locker: '寄物',
  entry: '入場',
  goods: '場販',
  nearby: '附近',
}

export function guideFor(guides, venue) {
  const k = venueKey(venue)
  return (k && guides?.[k]) || null
}

// 有寫的段落，照固定順序
export const guideRows = (guide) =>
  guide ? GUIDE_SECTIONS.map(([f]) => [f, guide[f]]).filter(([, v]) => v) : []
