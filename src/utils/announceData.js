// 宣布日的兩份機器資料，包成 announce.js 吃的格式。
// 分開一支是為了讓 announce.js 保持純函式（測試不用載 JSON）。
import log from '../data/changelog.json' with { type: 'json' }
import gitMap from '../data/announced.json' with { type: 'json' }
import { announcedMap } from './changelog.js'

let cached = null
export function announceMaps() {
  if (!cached) cached = { logMap: announcedMap(log), gitMap }
  return cached
}
