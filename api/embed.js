// Vercel serverless function：/api/embed —— 可以嵌進別的網站的「近期場次」小卡。
//
//   <iframe src="https://站/api/embed?limit=3" width="100%" height="230"
//     style="border:0" loading="lazy" title="邦邦來台 · 近期場次"></iframe>
//
// 參數：limit（1–8，預設 3）、theme（auto｜light｜dark，預設跟著系統）
import { fetchEvents, renderEmbed } from '../src/server/publicFeed.js'

export default async function handler(req, res) {
  const q = req.query || {}
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const origin = `${proto}://${req.headers.host}`
  const theme = ['light', 'dark'].includes(String(q.theme)) ? String(q.theme) : 'auto'
  const html = renderEmbed(await fetchEvents(), { origin, limit: q.limit, theme })

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  // 本來就是要被別人嵌的，明講允許任何網站框起來
  res.setHeader('Content-Security-Policy', "frame-ancestors *")
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=86400')
  res.status(200).send(html)
}
