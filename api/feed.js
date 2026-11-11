// Vercel serverless function：/api/feed —— 新宣布的 RSS。
//
// 這站做不了推播，RSS 是另一條「不用常回來看」的路：
// 丟進 RSS 閱讀器、或接 IFTTT／Zapier 轉到 Discord、LINE，有新場次就會跳出來。
import { fetchEvents, buildRss } from '../src/server/publicFeed.js'

export default async function handler(req, res) {
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const origin = `${proto}://${req.headers.host}`
  const xml = buildRss(await fetchEvents(), { origin })
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
  res.setHeader('Access-Control-Allow-Origin', '*')
  // 閱讀器多半 15–60 分鐘回來一次；CDN 快取 15 分鐘，Sheet 一改最慢 15 分鐘就推得出去
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=86400')
  res.status(200).send(xml)
}
