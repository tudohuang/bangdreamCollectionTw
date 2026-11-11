// 預習歌單：還沒辦的場次，同一團（或同一位聲優個人場）以前在台灣唱過什麼。
//
// 只用台灣的曲目 —— 日本那邊的巡演歌單站上沒有，硬塞進來就是在猜。
// 「在台灣唱過幾次」本身就是最好的預習排序：唱越多次的越可能再出現。
import { songsOf } from './archive.js'
import { songKey, bestTitle } from './songs.js'
import { bandKey, rootGroup, isPersonal } from './bands.js'
import { eventStatus, todayStr } from './datetime.js'

// 團名比對：認得的團用 bandKey（Poppin'Party / Poppin’Party 都算同一團），
// 認不得的退回字串比對 —— 不然所有「其他」會被當成同一團
const groupId = (g) => {
  const k = bandKey(g)
  return k === 'other' ? `other:${rootGroup(g).toLowerCase()}` : k
}

const groupsOf = (e) => new Set((e.relatedGroups || [])
  .flatMap(g => String(g).split(/[,，]/)).map(s => s.trim()).filter(Boolean).map(groupId))

export function previewSongs(event, allEvents = [], today = todayStr()) {
  if (!event) return null
  const personal = isPersonal(event)
  const people = new Set(event.people || [])
  const groups = groupsOf(event)
  const before = (e) => e.id !== event.id && eventStatus(e, today) === 'past'

  // 哪些過去場次算「同一組人」
  const sources = allEvents.filter(e => before(e) && songsOf(e).length && (personal
    ? isPersonal(e) && (e.people || []).some(p => people.has(p))
    : !isPersonal(e) && [...groupsOf(e)].some(g => groups.has(g))))
  if (!sources.length) return null

  const map = new Map()
  for (const src of sources) {
    const srcGroups = groupsOf(src)
    const solo = srcGroups.size <= 1
    for (const s of songsOf(src)) {
      // 雙團場只收這次會來的那一團唱的歌；沒標團的歌只有單團場才算得進來
      if (!personal) {
        if (s.band) { if (!groups.has(groupId(s.band))) continue }
        else if (!solo) continue
      }
      const key = songKey(s.title)
      if (!key) continue
      if (!map.has(key)) map.set(key, { key, titles: new Set(), events: [], encores: 0 })
      const rec = map.get(key)
      rec.titles.add(s.title)
      if (s.encore) rec.encores++
      if (!rec.events.includes(src)) rec.events.push(src)
    }
  }

  const songs = [...map.values()].map(r => {
    const last = r.events.reduce((a, b) => (String(b.startDate) > String(a.startDate) ? b : a))
    return { key: r.key, title: bestTitle(r.titles), count: r.events.length, encores: r.encores, last }
  }).sort((a, b) => b.count - a.count ||
    String(b.last.startDate).localeCompare(String(a.last.startDate)) || a.title.localeCompare(b.title))

  return { songs, sources: sources.sort((a, b) => String(b.startDate).localeCompare(String(a.startDate))) }
}

// 每首歌「去哪裡聽」的第一個連結（歌曲分頁的連結欄）。歌詞站不算 —— 那不是聽歌的地方
export function listenLink(meta, isLyricSite) {
  return (meta?.links || []).find(u => !isLyricSite(u)) || ''
}
