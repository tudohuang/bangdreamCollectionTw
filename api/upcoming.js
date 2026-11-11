// Vercel serverless function：/api/upcoming —— 公開的場次 JSON。
//
//   /api/upcoming           還沒結束的場次（含日期未定），近的在前
//   /api/upcoming?scope=all 全部場次，編號順
//
// 給同好的站、Discord bot、自己寫的小工具用。CORS 全開，不用 key。
// 只放公開資料（見 src/server/publicFeed.js 的 toPublicEvent）。
import { fetchEvents, toPublicEvent, upcomingEvents, taipeiToday } from '../src/server/publicFeed.js'

export default async function handler(req, res) {
  const q = req.query || {}
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const origin = `${proto}://${req.headers.host}`
  const events = await fetchEvents()
  const all = String(q.scope || '') === 'all'
  const list = all
    ? [...events].sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
    : upcomingEvents(events)

  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=86400')
  res.status(200).send(JSON.stringify({
    generated: new Date().toISOString(),
    today: taipeiToday(),
    scope: all ? 'all' : 'upcoming',
    count: list.length,
    events: list.map(e => toPublicEvent(e, origin)),
  }))
}
