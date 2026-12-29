// Vercel serverless function：/api/feed —— 新宣布的 RSS。
//
// 這站做不了推播，RSS 是另一條「不用常回來看」的路：
// 丟進 RSS 閱讀器、或接 IFTTT／Zapier 轉到 Discord、LINE，有新場次就會跳出來。
import { fetchEvents, buildRss } from '../src/server/publicFeed.js'

export default async function handler(req, res) {
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const origin = `${proto}://${req.headers.host}`
  const only = (req.query || {}).only === 'urgent' ? 'urgent' : ''
  const xml = buildRss(await fetchEvents(), { origin, only })
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
  res.setHeader('Access-Control-Allow-Origin', '*')
  // CDN 快取 5 分鐘：緊急情報要快，Sheet 一改最慢 5 分鐘（再加閱讀器自己的輪詢間隔）就推得出去。
  // stale-while-revalidate 只給 10 分鐘：給一天的話，冷門時段過後第一個來抓的閱讀器會拿到很舊的版本。
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600')
  res.status(200).send(xml)
}
