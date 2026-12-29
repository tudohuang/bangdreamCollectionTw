// 對外的三種格式：RSS、公開 JSON、嵌入小卡。給 api/feed.js、api/upcoming.js、api/embed.js 用。
//
// 跟分享頁、訂閱行事曆同一個原則：即時抓 Sheet，抓不到退回內建資料，永遠不 500。
// 這些網址一旦被別人的 RSS 閱讀器、別的網站嵌進去，就是長期合約。
import bundled from '../data/events.json' with { type: 'json' }
import log from '../data/changelog.json' with { type: 'json' }
import gitMap from '../data/announced.json' with { type: 'json' }
import { SHEET_CSV_URL } from '../config.js'
import { parseCsvToEvents, mergeWithBundled, reconcileStableIds, sheetHasIdColumn } from '../utils/parseEvents.js'
import { announcedMap } from '../utils/changelog.js'
import { announcedOf } from '../utils/announce.js'
import { eventStatus } from '../utils/datetime.js'
import { isPersonal } from '../utils/bands.js'
import { urgentEvents, urgentNote } from '../utils/urgency.js'

export async function fetchEvents() {
  if (!SHEET_CSV_URL) return bundled
  try {
    const r = await fetch(SHEET_CSV_URL)
    if (!r.ok) return bundled
    const text = await r.text()
    const parsed = parseCsvToEvents(text)
    if (!parsed.length) return bundled
    // 跟前端（useEvents）同一套：Sheet 插列／重排時用「標題＋日期」把永久鍵接回來。
    // 少了這步，列一動 RSS 的 guid 就全換 —— MonitoRSS 會把每一場當新的再推一次。
    const keyed = reconcileStableIds(parsed, bundled, { hasIdColumn: sheetHasIdColumn(text) })
    return mergeWithBundled(keyed, bundled)
  } catch {
    return bundled
  }
}

// 伺服器在 UTC，但「今天」要用台灣的日子算 —— 不然晚上八點以後的場次會提早變成「已結束」
export const taipeiToday = (now = Date.now()) =>
  new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10)

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const dex = (e) => `#${String(e.number ?? 0).padStart(3, '0')}`
const groupsOf = (e) => [...new Set((e.relatedGroups || []).map(g => String(g).split('／')[0].trim()).filter(Boolean))]

// ------------------------------------------------------------------ 公開 JSON
//
// 只放公開資料。心得、一句話、照片這些手寫的東西不放 —— 那是站長的文字，
// 要引用請連回條目頁，不是整段搬走。
export function toPublicEvent(e, origin) {
  return {
    id: e.id,
    number: e.number,
    title: e.title || '',
    startDate: e.startDate || null,
    endDate: e.endDate || e.startDate || null,
    type: e.type || '',
    venue: e.venue || '',
    city: e.city || '',
    people: e.people || [],
    groups: groupsOf(e),
    personal: isPersonal(e),
    organizer: e.organizer || '',
    ticketUrl: e.ticketUrl || '',
    url: `${origin}/e/${encodeURIComponent(e.id)}`,
  }
}

// 還沒結束的（含日期未定），近的在前
export function upcomingEvents(events = [], today = taipeiToday()) {
  return events
    .filter(e => eventStatus(e, today) !== 'past')
    .sort((a, b) => String(a.startDate || '9999').localeCompare(String(b.startDate || '9999')))
}

// ------------------------------------------------------------------ RSS
//
// 一場一則，照「宣布日」新到舊。宣布日的來源跟統計頁同一套（見 utils/announce.js）；
// Sheet 上已經有、但還沒進任何紀錄的新場次排最前面，沒有 pubDate ——
// RSS 閱讀器靠 guid 判斷新舊，不靠日期，所以缺日期不會漏推。
const rfc822 = (ymd) => {
  const d = new Date(`${ymd}T09:00:00+08:00`)
  return Number.isNaN(d.getTime()) ? '' : d.toUTCString()
}

export function feedItems(events = [], limit = 30) {
  const maps = { logMap: announcedMap(log), gitMap }
  const known = new Set(bundled.map(e => e.id))
  return events
    .map(e => {
      const a = announcedOf(e, maps)
      return { event: e, date: a.date || (known.has(e.id) ? '' : '9999-99-99') }
    })
    .filter(x => x.date)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.event.number ?? 0) - (a.event.number ?? 0))
    .slice(0, limit)
}

// 每則附一張圖（<enclosure>），閱讀器／Discord 轉發才有縮圖。
// build 過的場次用自家的 /og/<id>.jpg（每場都有、1200×630、不會失效）；
// Sheet 上剛加、還沒 build 的新場次才退回原始封面網址。
// length 規格上是位元組數，但我們不知道 —— 寫 0 是各家閱讀器都吃的慣例。
const IMG_TYPE = { webp: 'image/webp', png: 'image/png', gif: 'image/gif', avif: 'image/avif' }
export function enclosureOf(e, origin, built = new Set(bundled.map(x => x.id))) {
  if (built.has(e.id)) return { url: `${origin}/og/${encodeURIComponent(e.id)}.jpg`, type: 'image/jpeg' }
  const cover = String(e.cover || '')
  if (!/^https?:\/\//i.test(cover)) return null
  let path = ''
  try { path = new URL(cover).pathname } catch { return null }
  const ext = (/\.([a-z0-9]+)$/i.exec(path) || [])[1]?.toLowerCase()
  return { url: cover, type: IMG_TYPE[ext] || 'image/jpeg' }
}

// 緊急：Sheet 的「緊急性」設成「非常」、還沒結束的場次。
// 每一場另外出一則、guid 跟一般那則不同 —— RSS 閱讀器（MonitoRSS）只看 guid 判斷新舊，
// 已經推過的場次改成緊急，不另出一則就永遠不會再推。排在最前面。
// only: 'urgent' → 只出緊急那幾則，給另一個要 @everyone 的頻道訂。
export function buildRss(events, { origin, today = taipeiToday(), only = '' } = {}) {
  const built = new Set(bundled.map(x => x.id))
  const urgent = urgentEvents(events, today).map(event => ({ event, date: '', urgent: true }))
  const list = only === 'urgent' ? urgent : [...urgent, ...feedItems(events)]
  const items = list.map(({ event: e, date, urgent: isU }) => {
    const img = enclosureOf(e, origin, built)
    const when = e.startDate ? `${e.startDate}${e.endDate && e.endDate !== e.startDate ? ` – ${e.endDate}` : ''}` : '日期未定'
    const lines = [
      isU && urgentNote(e),            // 緊急那則開頭先講為什麼緊急（Sheet「緊急說明」欄）
      `${when}${e.venue ? ` · ${e.venue}` : ''}`,
      [...groupsOf(e), ...(e.people || [])].filter(Boolean).join('、'),
      e.organizer && `主辦：${e.organizer}`,
      e.ticketUrl && `購票：${e.ticketUrl}`,
      eventStatus(e, today) === 'past' ? '（已結束）' : '',
    ].filter(Boolean)
    const link = `${origin}/e/${encodeURIComponent(e.id)}`
    return [
      '<item>',
      `<title>${esc(`${isU ? '【緊急】' : ''}${dex(e)} ${e.title || '未命名活動'}`)}</title>`,
      `<link>${esc(link)}</link>`,
      `<guid isPermaLink="false">${esc(e.id)}${isU ? '-urgent' : ''}@bangdream-tw-collection</guid>`,
      isU ? '<category>緊急</category>' : '',
      /^\d{4}-\d{2}-\d{2}$/.test(date) && rfc822(date) ? `<pubDate>${rfc822(date)}</pubDate>` : '',
      // description 是 HTML（包 CDATA）：MonitoRSS 這類 Discord bot 會把 <img> 抽成圖、<br> 換成換行；
      // 只吃純文字的閱讀器也看得懂。內文一律先跳脫，CDATA 裡不能出現 ]]>。
      `<description><![CDATA[${[
        img && `<img src="${esc(img.url)}" alt="${esc(e.title || '')}"/>`,
        lines.map(esc).join('<br/>'),
      ].filter(Boolean).join('<br/>').replaceAll(']]>', ']]&gt;')}]]></description>`,
      // 圖片三種寫法都給：enclosure（RSS 2.0 標準）、media:content／media:thumbnail（Media RSS）。
      // 不同閱讀器各認各的，多寫不會壞。
      img ? `<enclosure url="${esc(img.url)}" type="${img.type}" length="0"/>` : '',
      img ? `<media:content url="${esc(img.url)}" type="${img.type}" medium="image"/>` : '',
      img ? `<media:thumbnail url="${esc(img.url)}"/>` : '',
      '</item>',
    ].filter(Boolean).join('')
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">',
    '<channel>',
    `<title>邦邦來台圖鑑 · ${only === 'urgent' ? '緊急情報' : '新宣布'}</title>`,
    `<link>${esc(origin)}/</link>`,
    `<atom:link href="${esc(origin)}/api/feed${only === 'urgent' ? '?only=urgent' : ''}" rel="self" type="application/rss+xml"/>`,
    '<description>BanG Dream! 相關聲優與樂團在台灣的活動，新宣布的場次。</description>',
    '<language>zh-TW</language>',
    '<ttl>60</ttl>',
    ...items,
    '</channel>',
    '</rss>',
  ].join('\n') + '\n'
}

// ------------------------------------------------------------------ 嵌入小卡
//
// <iframe src="https://站/api/embed?limit=3"> 就能放進別的網站。
// 整頁自帶樣式、不載字型、不載 JS，別人的網站嵌進去不會被拖慢。
const md = (ymd) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || '')
  return m ? `${Number(m[2])}/${Number(m[3])}` : '未定'
}

export function renderEmbed(events, { origin, limit = 3, theme = 'auto', today = taipeiToday() } = {}) {
  const n = Math.min(8, Math.max(1, Number(limit) || 3))
  const list = upcomingEvents(events, today).slice(0, n)
  const rows = list.map(e => `<a class="row" href="${esc(origin)}/e/${encodeURIComponent(e.id)}" target="_blank" rel="noopener">
<span class="d">${esc(md(e.startDate))}</span>
<span class="t">${esc(e.title || '未命名活動')}</span>
<span class="v">${esc(e.venue || '')}</span>
</a>`).join('\n')
  const scheme = theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : 'light dark'
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="color-scheme" content="${scheme}"/>
<title>邦邦來台 · 近期場次</title>
<style>
:root{--bg:#fdfaff;--ink:#1f1a33;--sub:#6b6385;--line:#e9e3f5;--accent:#8b5cf6}
${theme === 'dark' ? ':root{--bg:#0b0a24;--ink:#f3f0ff;--sub:#a59fc2;--line:#2a2645}' : ''}
${theme === 'auto' ? '@media (prefers-color-scheme: dark){:root{--bg:#0b0a24;--ink:#f3f0ff;--sub:#a59fc2;--line:#2a2645}}' : ''}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif}
.wrap{padding:12px 14px}
.h{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px}
.h b{font-size:15px}.h a{font-size:14px;color:var(--accent);text-decoration:none}
.row{display:grid;grid-template-columns:44px 1fr;gap:0 10px;padding:9px 0;border-top:1px solid var(--line);color:inherit;text-decoration:none}
.row:hover .t{color:var(--accent)}
.d{grid-row:span 2;font-weight:700;color:var(--accent);font-variant-numeric:tabular-nums}
.t{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v{color:var(--sub);font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.empty{padding:10px 0;color:var(--sub);border-top:1px solid var(--line)}
</style></head><body><div class="wrap">
<div class="h"><b>邦邦來台 · 近期場次</b><a href="${esc(origin)}/" target="_blank" rel="noopener">邦邦來台圖鑑 →</a></div>
${rows || '<div class="empty">目前沒有已公布、還沒辦的場次。</div>'}
</div></body></html>`
}
