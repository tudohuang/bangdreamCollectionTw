// Vercel serverless function：/api/calendar —— 可訂閱的行事曆。
//
// 「匯出 .ics」是一次性的：存進去之後新公布的場次不會自己出現，
// 使用者也不會記得回來重新匯出。訂閱把方向反過來 —— 行事曆 App
// 每半天回來拉一次這個網址，之後每一場新公布的活動、每一個開賣日
// 都自動出現在使用者的手機裡，連提醒一起。
//
// 這是這站沒有後端、做不了推播的情況下，最接近推播的東西。
//
//   /api/calendar          全部場次
//   /api/calendar?ids=57,59 只有這幾場（「我要去」的訂閱網址）
//
// 「我要去」存在使用者的瀏覽器裡，伺服器不知道 —— 所以清單直接寫在網址上。
// 代價是加了新的「我要去」要重新訂閱一次，畫面上有講。
//
// 資料即時抓 Sheet（跟 /e/<id> 分享頁同一套），抓不到退回內建 ——
// 訂閱網址一旦被存進別人的行事曆就是永久合約，這個端點永遠不能 500。
import { buildIcs } from '../src/utils/ics.js'
import { parseIdsParam } from '../src/utils/going.js'
import { fetchEvents } from '../src/server/publicFeed.js'

export default async function handler(req, res) {
  const q = req.query || {}
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const origin = `${proto}://${req.headers.host}`

  const all = await fetchEvents()
  const ids = parseIdsParam(q.ids)
  const events = ids.size ? all.filter(e => ids.has(e.id)) : all
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const name = ids.size ? '我要去 · 邦邦來台圖鑑' : '邦邦來台圖鑑'
  const ics = buildIcs(events, stamp, { origin, name })

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  // inline 不是 attachment：webcal:// 訂閱要能直接讀，不是跳下載
  res.setHeader('Content-Disposition', 'inline; filename="bangdream-tw.ics"')
  // CDN 快取一小時。行事曆 App 半天才回來一次，一小時的新鮮度綽綽有餘，
  // 而且 Sheet 掛掉的那個小時裡大家拿到的還是好的版本。
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400')
  res.status(200).send(ics)
}
