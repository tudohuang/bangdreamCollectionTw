// 公告存檔：把「公告」欄裡還沒有存檔連結的原文網址，送去 Internet Archive 存一份。
//   npm run archive:notices          只列出哪些還沒存（不送出任何東西）
//   npm run archive:notices -- --go  真的送去 web.archive.org 存
//
// 送出去之後會印出存檔網址，貼回 content/impressions/<ID>.md 的「公告」那一則後面就好：
//   2026-08-20 https://x.com/… https://web.archive.org/web/20260820…/https://x.com/…
//
// 注意：X（Twitter）和 Facebook 常常擋 Wayback，存下來可能是登入頁。
// 這兩家最可靠的還是自己截圖，放 public/announcements/<ID>-<n>.webp。
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { announcementsOf } from '../src/utils/announce.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const events = JSON.parse(readFileSync(join(root, 'src', 'data', 'events.json'), 'utf8'))
const go = process.argv.includes('--go')

const todo = events.flatMap(e => announcementsOf(e)
  .filter(a => a.url && !a.archive)
  .map(a => ({ event: e, ...a })))

if (!todo.length) {
  console.log('所有公告都有存檔連結了（或還沒有人填「公告」）。')
  process.exit(0)
}

console.log(`${todo.length} 則公告還沒有存檔連結：`)
for (const t of todo) console.log(`  #${String(t.event.number).padStart(3, '0')} ${t.date || '????-??-??'} ${t.url}`)
if (!go) {
  console.log('\n加 -- --go 才會真的送去 web.archive.org。')
  process.exit(0)
}

for (const t of todo) {
  try {
    const r = await fetch(`https://web.archive.org/save/${t.url}`, { redirect: 'manual' })
    // 成功時 Wayback 會回 302 到存檔網址；有些情況是 200 + Content-Location
    const loc = r.headers.get('location') || r.headers.get('content-location') || ''
    const archived = loc ? new URL(loc, 'https://web.archive.org').href : ''
    console.log(archived
      ? `✓ #${String(t.event.number).padStart(3, '0')} ${archived}`
      : `? #${String(t.event.number).padStart(3, '0')} 送出了但沒拿到存檔網址（HTTP ${r.status}），晚點到 https://web.archive.org/web/*/${t.url} 看`)
  } catch (err) {
    console.log(`✗ #${String(t.event.number).padStart(3, '0')} ${t.url}：${err.message}`)
  }
  // Wayback 對匿名請求有頻率限制，慢慢來
  await new Promise(r => setTimeout(r, 6000))
}
