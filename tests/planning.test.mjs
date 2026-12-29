// 這一批：我要去、購物清單、花費帳本、整份搬家、宣布日、公告、預習歌單、推播、對外格式。
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { canPlan, upcomingGoing, idsParam, parseIdsParam } from '../src/utils/going.js'
import { toggleItem, cartOf } from '../src/utils/shopping.js'
import { parseAmount, setAmount, ledgerSummary, ledgerYears, rowTotal } from '../src/utils/ledger.js'
import { exportCode, exportFull, importAny, restoreUrl } from '../src/utils/backup.js'
import { announcementsOf, announcedOf, leadTimes, leadSummary, leadBy, normalizeDate } from '../src/utils/announce.js'
import { previewSongs, listenLink } from '../src/utils/preview.js'
import { diffForNotify, formatNotice } from '../src/utils/notify.js'
import { ticketPlatform, ticketRecord } from '../src/utils/organizers.js'
import { guideFor, guideRows } from '../src/utils/venueGuide.js'
import { buildRss, renderEmbed, toPublicEvent, upcomingEvents, taipeiToday } from '../src/server/publicFeed.js'
import { readHash } from '../src/utils/url.js'

const ev = (n, extra = {}) => ({
  id: `evt-${String(n).padStart(3, '0')}`, number: n, stableId: n,
  title: `場次 ${n}`, startDate: '', endDate: '', relatedGroups: [], people: [], ...extra,
})

// ------------------------------------------------------------------ 我要去

test('我要去：結束的場次不能標，日期未定的可以', () => {
  assert.equal(canPlan(ev(1, { startDate: '2026-01-01' }), '2026-11-10'), false)
  assert.equal(canPlan(ev(2, { startDate: '2026-12-01' }), '2026-11-10'), true)
  assert.equal(canPlan(ev(3), '2026-11-10'), true)
})

test('我要去：近的在前，日期未定墊底，結束的拿掉', () => {
  const list = [ev(1, { startDate: '2026-12-05' }), ev(2), ev(3, { startDate: '2026-11-14' }), ev(4, { startDate: '2026-01-01' })]
  const going = new Set(list.map(e => e.id))
  const out = upcomingGoing(list, going, '2026-11-10')
  assert.deepEqual(out.map(x => x.event.number), [3, 1, 2])
  assert.equal(out[0].days, 4)
  assert.equal(out[2].days, null)
})

test('訂閱網址的場次清單：來回一致，亂打的丟掉', () => {
  const going = new Set(['evt-059', 'evt-057', 'evt-1000'])
  assert.equal(idsParam(going), '57,59,1000')
  assert.deepEqual([...parseIdsParam('57,59,1000')], ['evt-057', 'evt-059', 'evt-1000'])
  assert.deepEqual([...parseIdsParam('abc,-1,0,1.5,3')], ['evt-003'])
  assert.equal(parseIdsParam('').size, 0)
})

// ------------------------------------------------------------------ 購物清單

test('購物清單：勾、取消、合計只算有價格的', () => {
  const e = ev(5, { goods: '場刊 400\n毛巾 1200\n神秘小卡' })
  let all = {}
  all = toggleItem(all, e.id, '場刊')
  all = toggleItem(all, e.id, '神秘小卡')
  let c = cartOf(e, all)
  assert.equal(c.total, 400)
  assert.equal(c.unpriced, 1)
  assert.equal(c.items.length, 2)
  all = toggleItem(all, e.id, '場刊')
  all = toggleItem(all, e.id, '神秘小卡')
  assert.deepEqual(all, {}, '全部取消就把那場拿掉')
  c = cartOf(e, { [e.id]: ['已經改名的品項'] })
  assert.equal(c.items.length, 0, '品名對不上的不算')
})

// ------------------------------------------------------------------ 帳本

test('帳本：金額的各種寫法', () => {
  assert.equal(parseAmount('1,200'), 1200)
  assert.equal(parseAmount('NT$3800'), 3800)
  assert.equal(parseAmount('500元'), 500)
  assert.equal(parseAmount(''), null)
  assert.equal(parseAmount('abc'), null)
  assert.equal(parseAmount('-5'), null)
})

test('帳本：清成 0 就拿掉，合計照年份', () => {
  const events = [ev(1, { year: 2026, startDate: '2026-03-01' }), ev(2, { year: 2025, startDate: '2025-05-01' })]
  let all = {}
  all = setAmount(all, 'evt-001', 'ticket', '3800')
  all = setAmount(all, 'evt-001', 'goods', '1200')
  all = setAmount(all, 'evt-002', 'travel', '600')
  all = setAmount(all, 'evt-002', 'nope', '999')
  assert.equal(rowTotal(all['evt-001']), 5000)
  const y26 = ledgerSummary(all, events, 2026)
  assert.equal(y26.total, 5000)
  assert.equal(y26.byField.goods, 1200)
  assert.equal(ledgerSummary(all, events).total, 5600)
  assert.deepEqual(ledgerYears(all, events), [2026, 2025])
  all = setAmount(all, 'evt-002', 'travel', '')
  assert.equal(all['evt-002'], undefined)
})

// ------------------------------------------------------------------ 整份搬家

test('v3 整份：來回一致，中文品名沒壞', () => {
  const data = {
    attended: new Set(['evt-001', 'evt-043']),
    going: new Set(['evt-059']),
    ledger: { 'evt-043': { ticket: 3800, goods: 1200 } },
    shopping: { 'evt-059': ['台版限定壓克力立牌', '毛巾'] },
  }
  const code = exportFull(data)
  assert.match(code, /^BDTW:v3:[A-Za-z0-9_-]+$/)
  const back = importAny(code)
  assert.equal(back.version, 3)
  assert.deepEqual([...back.attended].sort(), ['evt-001', 'evt-043'])
  assert.deepEqual([...back.going], ['evt-059'])
  assert.deepEqual(back.ledger, data.ledger)
  assert.deepEqual(back.shopping, data.shopping)
})

test('v3：舊的 v2 碼照樣認得；被改過的碼回 null', () => {
  const v2 = exportCode(new Set(['evt-003', 'evt-010']))
  const r = importAny(v2)
  assert.equal(r.version, 2)
  assert.deepEqual([...r.attended].sort(), ['evt-003', 'evt-010'])
  assert.equal(r.going, null)
  const code = exportFull({ attended: new Set(['evt-001']) })
  const broken = code.slice(0, -2) + (code.endsWith('AA') ? 'BB' : 'AA')
  assert.equal(importAny(broken), null)
  assert.equal(importAny('BDTW:v9:abc'), null)
  assert.equal(importAny('隨便打'), null)
  assert.equal(exportFull({}), '')
})

test('搬家網址：掃了會進 #/me 並帶著碼', () => {
  const code = exportFull({ going: new Set(['evt-059']) })
  const url = restoreUrl('https://x.tw', code)
  assert.ok(url.startsWith('https://x.tw/#/me?restore='))
  globalThis.window = { location: { hash: url.slice(url.indexOf('#')) } }
  const h = readHash()
  assert.equal(h.route, 'me')
  assert.equal(h.params.restore, code)
  delete globalThis.window
})

test('現場模式的網址', () => {
  globalThis.window = { location: { hash: '#/live/evt-059' } }
  assert.deepEqual(readHash(), { route: 'live', value: 'evt-059', params: {} })
  delete globalThis.window
})

// ------------------------------------------------------------------ 宣布、公告

test('公告：日期、原文、存檔、截圖各自認得', () => {
  const e = ev(9, { extras: { 公告: '2026-08-20 https://x.com/a/status/1 /announcements/009-1.webp ; 2026/8/1 https://www.facebook.com/p https://web.archive.org/web/2026/https://www.facebook.com/p' } })
  const list = announcementsOf(e)
  assert.equal(list.length, 2)
  assert.equal(list[0].date, '2026-08-01', '照日期排')
  assert.equal(list[0].archive.startsWith('https://web.archive.org/'), true)
  assert.equal(list[0].lookup, '', '有存檔就不用查詢連結')
  assert.equal(list[1].image, '/announcements/009-1.webp')
  assert.equal(list[1].url, 'https://x.com/a/status/1')
  assert.match(list[1].lookup, /^https:\/\/web\.archive\.org\/web\/\*\//)
  assert.deepEqual(announcementsOf(ev(10)), [])
})

test('宣布日：手寫 > 公告 > 日誌與收錄紀錄取早的', () => {
  const logMap = new Map([[1, '2026-08-25']])
  const gitMap = { 1: '2026-08-20', 2: '2026-07-04' }
  assert.deepEqual(announcedOf(ev(1, { announced: '2026/8/1' }), { logMap, gitMap }), { date: '2026-08-01', source: 'manual' })
  assert.deepEqual(announcedOf(ev(1, { extras: { 公告: '2026-08-10 https://x.com/1' } }), { logMap, gitMap }), { date: '2026-08-10', source: 'notice' })
  assert.deepEqual(announcedOf(ev(1), { logMap, gitMap }), { date: '2026-08-20', source: 'git' })
  assert.deepEqual(announcedOf(ev(3), { logMap, gitMap }), { date: '', source: '' })
  assert.equal(normalizeDate('2026-02-30'), '', '不存在的日子不收')
})

test('宣布到開演：回填的不算，摘要與分組', () => {
  const gitMap = { 1: '2026-01-01', 2: '2026-03-01', 3: '2026-12-01' }
  const events = [
    ev(1, { startDate: '2026-03-02', organizer: 'A' }),
    ev(2, { startDate: '2026-03-11', organizer: 'A' }),
    ev(3, { startDate: '2026-05-01', organizer: 'B' }),
  ]
  const rows = leadTimes(events, { gitMap })
  assert.deepEqual(rows.map(r => r.days), [60, 10])
  const s = leadSummary(rows)
  assert.equal(s.median, 35)
  assert.equal(s.exact, 0)
  const by = leadBy(rows, e => e.organizer)
  assert.equal(by[0].key, 'A')
  assert.equal(by[0].count, 2)
  assert.equal(leadSummary([]), null)
})

// ------------------------------------------------------------------ 預習歌單

test('預習：同團過去場次的歌，雙團場只收這團的', () => {
  const past1 = ev(1, { startDate: '2025-01-01', relatedGroups: ['Roselia'], setlist: 'BLACK SHOUT\nFIRE BIRD\n安可\nBLACK SHOUT' })
  const past2 = ev(2, { startDate: '2025-06-01', relatedGroups: ["Poppin'Party", 'Roselia'], setlist: "▍Poppin'Party\nキズナミュージック♪\n▍Roselia\nFIRE BIRD" })
  const other = ev(3, { startDate: '2025-02-01', relatedGroups: ['MyGO!!!!!'], setlist: '春日影' })
  const target = ev(4, { startDate: '2027-01-01', relatedGroups: ['Roselia'] })
  const p = previewSongs(target, [past1, past2, other, target], '2026-11-10')
  assert.deepEqual(p.songs.map(s => s.title), ['FIRE BIRD', 'BLACK SHOUT'])
  assert.equal(p.songs[0].count, 2)
  assert.equal(p.songs[1].count, 1, '同一場唱兩次還是算一場')
  assert.equal(p.sources.length, 2)
  assert.equal(previewSongs(ev(5, { relatedGroups: ['Morfonica'] }), [past1], '2026-11-10'), null)
})

test('預習：個人場只看同一個人的個人場', () => {
  const solo = ev(1, { startDate: '2025-01-01', category: '擦邊', people: ['愛美'], setlist: 'カザニア' })
  const band = ev(2, { startDate: '2025-02-01', people: ['愛美'], relatedGroups: ["Poppin'Party"], setlist: 'STAR BEAT!' })
  const target = ev(3, { startDate: '2026-12-05', category: '擦邊', people: ['愛美'] })
  assert.deepEqual(previewSongs(target, [solo, band, target], '2026-11-10').songs.map(s => s.title), ['カザニア'])
})

test('去哪裡聽：跳過歌詞站', () => {
  const isLyric = (u) => u.includes('uta-net')
  assert.equal(listenLink({ links: ['https://www.uta-net.com/1', 'https://open.spotify.com/x'] }, isLyric), 'https://open.spotify.com/x')
  assert.equal(listenLink(null, isLyric), '')
})

// ------------------------------------------------------------------ 推播

test('推播：第一次只記現況；之後推新場次與新的購票連結', () => {
  const a = ev(1, { startDate: '2026-12-01' })
  const b = ev(2, { startDate: '2026-12-05' })
  const first = diffForNotify(null, [a])
  assert.equal(first.notices.length, 0)
  const next = diffForNotify(first.state, [{ ...a, ticketUrl: 'https://kktix.cc/x' }, b])
  assert.deepEqual(next.notices.map(n => [n.kind, n.event.number]), [['new', 2], ['ticket', 1]])
  const text = formatNotice(next.notices[0], 'https://x.tw')
  assert.match(text, /^【新宣布】場次 2/)
  assert.match(text, /https:\/\/x\.tw\/e\/evt-002$/)
  const again = diffForNotify(next.state, [{ ...a, ticketUrl: 'https://kktix.cc/x' }, b])
  assert.equal(again.notices.length, 0)
})

// ------------------------------------------------------------------ 主辦、場館

test('售票平台與完售紀錄', () => {
  assert.equal(ticketPlatform('https://baodaorecords.kktix.cc/events/1'), 'KKTIX')
  assert.equal(ticketPlatform('https://tixcraft.com/activity/1'), '拓元')
  assert.equal(ticketPlatform('https://expo.acgncc.com/x'), 'expo.acgncc.com')
  assert.equal(ticketPlatform(''), '')
  const r = ticketRecord([
    ev(1, { ticketUrl: 'https://a.kktix.cc/1', soldOut: '開賣 3 分鐘完售' }),
    ev(2, { ticketUrl: 'https://b.kktix.cc/2', soldOut: '當日仍有餘票' }),
    ev(3),
  ])
  assert.deepEqual(r.platforms, [['KKTIX', 2]])
  assert.equal(r.salesKnown, 2)
  assert.equal(r.soldOut, 1)
})

test('場館攻略：用 Sheet 上的任何一種寫法都查得到', () => {
  const guides = { ticc: { names: ['TICC'], transit: '捷運' } }
  assert.equal(guideFor(guides, 'TICC')?.transit, '捷運')
  assert.equal(guideFor(guides, '不存在'), null)
  assert.deepEqual(guideRows(guides.ticc), [['transit', '捷運']])
  assert.deepEqual(guideRows(null), [])
})

// ------------------------------------------------------------------ 對外格式

test('公開 JSON 不帶心得與照片', () => {
  const e = ev(7, { startDate: '2026-12-01', impression: '私人心得', photos: ['a.jpg'], relatedGroups: ['Roselia／湊友希那'] })
  const p = toPublicEvent(e, 'https://x.tw')
  assert.equal(p.url, 'https://x.tw/e/evt-007')
  assert.deepEqual(p.groups, ['Roselia'])
  assert.equal('impression' in p, false)
  assert.equal('photos' in p, false)
})

test('近期場次與台灣日期', () => {
  assert.equal(taipeiToday(Date.UTC(2026, 10, 10, 17, 0)), '2026-11-11', 'UTC 17:00 已經是台灣隔天')
  const list = upcomingEvents([ev(1, { startDate: '2026-01-01' }), ev(2), ev(3, { startDate: '2026-12-01' })], '2026-11-10')
  assert.deepEqual(list.map(e => e.number), [3, 2])
})

test('RSS 與嵌入小卡：跳脫、空狀態', () => {
  const e = ev(8, { title: '<script>x</script> & 朋友', startDate: '2026-12-01', announced: '2026-10-01' })
  const rss = buildRss([e], { origin: 'https://x.tw', today: '2026-11-10' })
  assert.match(rss, /^<\?xml/)
  assert.ok(!rss.includes('<script>'))
  assert.ok(rss.includes('&amp; 朋友'))
  const html = renderEmbed([e], { origin: 'https://x.tw', today: '2026-11-10' })
  assert.ok(html.includes('12/1'))
  assert.ok(!html.includes('<script>x'))
  assert.ok(renderEmbed([], { origin: 'https://x.tw' }).includes('目前沒有'))
})

test('RSS：每則附 enclosure 圖；已 build 的用 /og，新場次退回封面，沒封面就不放', async () => {
  const { enclosureOf } = await import('../src/server/publicFeed.js')
  const built = new Set(['evt-001'])
  assert.deepEqual(enclosureOf(ev(1), 'https://x.tw', built), { url: 'https://x.tw/og/evt-001.jpg', type: 'image/jpeg' })
  assert.deepEqual(enclosureOf(ev(900, { cover: 'https://img.test/a/b.webp?x=1' }), 'https://x.tw', built), { url: 'https://img.test/a/b.webp?x=1', type: 'image/webp' })
  assert.equal(enclosureOf(ev(901, { cover: '' }), 'https://x.tw', built), null)
  const rss = buildRss([ev(902, { cover: 'https://img.test/c.jpg?a=1&b=2', startDate: '2027-01-01' })], { origin: 'https://x.tw', today: '2026-11-10' })
  assert.match(rss, /<enclosure url="https:\/\/img\.test\/c\.jpg\?a=1&amp;b=2" type="image\/jpeg" length="0"\/>/)
})

test('RSS：MonitoRSS 讀得到圖——description 開頭有 <img>、有 media:content，CDATA 不會被內文撐破', () => {
  const rss = buildRss([ev(903, { title: 'a ]]> b', cover: 'https://img.test/d.png', startDate: '2027-01-01' })], { origin: 'https://x.tw', today: '2026-11-10' })
  assert.match(rss, /xmlns:media="http:\/\/search\.yahoo\.com\/mrss\/"/)
  assert.match(rss, /<description><!\[CDATA\[<img src="https:\/\/img\.test\/d\.png"/)
  assert.match(rss, /<media:content url="https:\/\/img\.test\/d\.png" type="image\/png" medium="image"\/>/)
  const cdata = rss.match(/<!\[CDATA\[([\s\S]*?)\]\]>/)[1]
  assert.ok(!cdata.includes(']]>'))
})

test('伺服器抓 Sheet：最上面插一列，既有場次的 id 不能跟著位移（RSS guid 一換 MonitoRSS 就整批重推）', async () => {
  const { fetchEvents } = await import('../src/server/publicFeed.js')
  const { default: bundled } = await import('../src/data/events.json', { with: { type: 'json' } })
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['年份', '開始日期', '結束日期', '月份', '地點', '封面', '主辦', '活動名稱'].map(q).join(',')
  const row = (e) => [e.year, e.startDate, e.endDate, e.month, e.venue, '', '', e.title].map(q).join(',')
  const [a, b] = bundled
  const csv = [head, row({ year: 2017, startDate: '2017-01-01', endDate: '2017-01-01', month: 1, title: '插進來的新場次' }), row(a), row(b)].join('\n')
  const orig = globalThis.fetch
  globalThis.fetch = async () => new Response(csv, { status: 200 })
  try {
    const events = await fetchEvents()
    const got = (t) => events.find(e => e.title === t)?.id
    assert.equal(got(a.title), a.id)
    assert.equal(got(b.title), b.id)
    assert.ok(!bundled.some(e => e.id === got('插進來的新場次')), '新場次要拿新的永久鍵，不能搶舊的')
  } finally { globalThis.fetch = orig }
})

test('緊急：RSS 另出一則（guid 不同、排最前、標【緊急】），?only=urgent 只有緊急；結束了就不出', () => {
  const base = ev(904, { startDate: '2027-02-01', title: '普通場' })
  const hot = ev(905, { startDate: '2027-03-01', title: '要搶票', urgency: '非常', isUrgent: true })
  const done = ev(906, { startDate: '2026-01-01', title: '辦完了', urgency: '非常', isUrgent: true })
  const rss = buildRss([base, hot, done], { origin: 'https://x.tw', today: '2026-12-29' })
  const titles = [...rss.matchAll(/<title>([^<]*)<\/title>/g)].map(m => m[1]).slice(1)
  assert.equal(titles[0], '【緊急】#905 要搶票')
  assert.ok(rss.includes('evt-905-urgent@'))
  assert.ok(!rss.includes('evt-906-urgent@'), '結束的不算緊急')
  const only = buildRss([base, hot, done], { origin: 'https://x.tw', today: '2026-12-29', only: 'urgent' })
  assert.equal((only.match(/<item>/g) || []).length, 1)
  assert.match(only, /邦邦來台圖鑑 · 緊急情報/)
})

test('推播：已經推過的場次改成緊急要再推一次「緊急」；新場次一出來就緊急只推一則', () => {
  const a = ev(907, { startDate: '2099-01-01' })
  const first = diffForNotify(null, [a])
  const hot = { ...a, urgency: '非常', isUrgent: true }
  const fresh = ev(908, { startDate: '2099-02-01', urgency: '非常', isUrgent: true })
  const next = diffForNotify(first.state, [hot, fresh])
  assert.deepEqual(next.notices.map(n => [n.kind, n.event.id]), [['urgent', 'evt-907'], ['urgent', 'evt-908']])
  assert.match(formatNotice(next.notices[0]), /^【緊急】/)
  assert.deepEqual(diffForNotify(next.state, [hot, fresh]).notices, [], '同一場不會一直推')
})

test('緊急說明：Sheet 多一欄「緊急說明」會進 extras，RSS 緊急那則開頭就是這句', async () => {
  const { urgentNote } = await import('../src/utils/urgency.js')
  const { parseCsvToEvents } = await import('../src/utils/parseEvents.js')
  const [e] = parseCsvToEvents('活動名稱,開始日期,緊急性,緊急說明\n要搶票,2027-03-01,非常, 今晚 20:00 抽選 \n')
  assert.equal(urgentNote(e), '今晚 20:00 抽選')
  assert.equal(urgentNote({}), '')
  const rss = buildRss([e], { origin: 'https://x.tw', today: '2026-12-29', only: 'urgent' })
  assert.match(rss, /CDATA\[(?:<img[^>]*\/><br\/>)?今晚 20:00 抽選<br\/>/)
})
