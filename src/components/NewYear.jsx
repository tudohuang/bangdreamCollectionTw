import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { useNewYear } from '../hooks/useNewYear.js'
import { countdownText, taipeiDate, isPreview, nyNow, finaleIndex, rotateIndex, wallRows, ROTATE_MS, FINALE_MS, WALL_MS } from '../utils/newYear.js'
import { daysUntil } from '../utils/datetime.js'
import { downloadWrapped } from '../utils/wrappedImage.js'
import { BAND_META } from '../utils/bands.js'
import { coverSrc, coverRatio, hasLocalCover } from '../utils/cover.js'
import Cover from './Cover.jsx'

const REPLAY = 'bdtw-newyear-replay'
const FULLSCREEN = 'bdtw-newyear-fullscreen'
// 關過輪播就記著（這個分頁），重新整理不會又蓋上來；最後一分鐘還是會出現
const SKIP = 'bdtw-newyear-skip'
const skipped = () => { try { return sessionStorage.getItem(SKIP) === '1' } catch { return false } }
const setSkipped = (v) => { try { v ? sessionStorage.setItem(SKIP, '1') : sessionStorage.removeItem(SKIP) } catch { /* 無痕模式存不了就算了 */ } }
const yearOf = (e) => Number((e.startDate || '').slice(0, 4))
const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`

const ymd = (d) => `${d.slice(0, 4)}/${md(d)}`

// 要送走的那一年每一場的封面，照日期排。外連的先試載：載不出來的不排進去，順便量比例
function useShow(all, year) {
  const events = useMemo(() => all.filter(e => yearOf(e) === year), [all, year])
  const [probed, setProbed] = useState({})
  useEffect(() => {
    let on = true
    for (const e of events) {
      const src = !hasLocalCover(e) && coverSrc(e)
      if (!src) continue
      const img = new Image()
      const put = (r) => on && setProbed(p => ({ ...p, [e.id]: r }))
      img.onload = () => put(img.naturalWidth / img.naturalHeight || 0.75)
      img.onerror = () => put(0)
      img.src = src
    }
    return () => { on = false }
  }, [events])
  return useMemo(() => events
    .filter(e => coverSrc(e) && probed[e.id] !== 0)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map(e => ({ event: e, ratio: coverRatio(e) || probed[e.id] || 0.75 })), [events, probed])
}

// 疊著放：這張、上一張（淡出）、接下來兩張（先載好，換的時候才不會閃白）
function Stage({ show, index, sizes, height, fade = '' }) {
  const n = show.length
  const near = [...new Set([index - 1, index, index + 1, index + 2].map(i => (i + n) % n))]
  return near.map(i => {
    const { event, ratio } = show[i]
    return (
      <span key={event.id} aria-hidden className={`absolute inset-0 grid place-items-center ${fade} ${i === index ? 'opacity-100' : 'opacity-0'}`}>
        <span className="block overflow-hidden rounded-xl" style={{ aspectRatio: ratio, width: `min(100%, calc(${height} * ${ratio}))` }}>
          <Cover event={event} size="lg" sizes={sizes} priority className="block w-full h-full" />
        </span>
      </span>
    )
  })
}

// 照時鐘輪播，輪到第幾張
function useRotation(n) {
  const [now, setNow] = useState(nyNow)
  useEffect(() => {
    const t = setTimeout(() => setNow(nyNow()), ROTATE_MS - (nyNow() % ROTATE_MS) + 20)
    return () => clearTimeout(t)
  }, [now])
  return n ? rotateIndex(now, n) : 0
}

// 首頁卡片上的輪播：關掉全螢幕之後，這裡繼續播
function Rotator({ show, onSelect }) {
  const index = useRotation(show.length)
  const { event } = show[index]
  return (
    <button onClick={() => onSelect(event.id)} aria-label={event.title} className="block w-full min-w-0 text-center">
      <span className="relative block h-[320px]">
        <Stage show={show} index={index} height="320px" sizes="(min-width: 640px) 420px, 90vw" fade="transition-opacity duration-700 motion-reduce:transition-none" />
      </span>
      <span className="mt-3 block text-[16px] font-semibold text-dream-ink truncate">{event.title}</span>
      <span className="block text-[14px] text-dream-sub tabular-nums">{ymd(event.startDate)}</span>
    </button>
  )
}

// 首頁的跨年卡。12/31：倒數＋今年每一場的封面輪播；1/1 起：新年快樂＋新的一年已經排了哪些。
export function NewYearCard({ events, attended, onSelect, onMe }) {
  const ny = useNewYear()
  const [saving, setSaving] = useState('')
  const eve = ny?.phase === 'eve'
  const year = ny ? (eve ? ny.year - 1 : ny.year) : 0
  const list = useMemo(() => events.filter(e => yearOf(e) === year)
    .sort((a, b) => a.startDate.localeCompare(b.startDate)), [events, year])
  const oldYear = ny ? ny.year - 1 : 0
  const show = useShow(events, oldYear)
  const mine = useMemo(() => events.filter(e => yearOf(e) === oldYear && attended.has(e.id)), [events, attended, oldYear])
  if (!ny) return null

  const today = taipeiDate()
  const next = list.find(e => (e.endDate || e.startDate) >= today)
  // 最忙的月份常常並列，全部列出來，不要只講第一個
  const months = Array(13).fill(0)
  for (const e of list) months[Number(e.startDate.slice(5, 7))]++
  const top = Math.max(...months)
  const busiest = months.flatMap((n, m) => (n === top && n > 1 ? [m] : []))
  const posters = list.filter(e => coverSrc(e))

  const save = async (which, from) => {
    if (saving) return
    setSaving(which)
    try { await downloadWrapped(from, oldYear) } finally { setSaving('') }
  }

  return (
    <section aria-label="跨年" className="mb-10 rounded-2xl border border-dream-line bg-white p-5 sm:p-6 dark:bg-white/[.03] dark:border-white/10">
      <div className={eve ? 'grid gap-5 sm:grid-cols-2 sm:gap-8 sm:items-center' : ''}>
      <div className="min-w-0">
      <h2 className="font-display font-bold text-[26px] sm:text-[32px] leading-tight text-dream-ink tabular-nums">
        {eve ? <>距離 {ny.year} 還有<span className="block text-bloom-rose whitespace-nowrap">{countdownText(ny.left)}</span></> : `${ny.year}，新年快樂！`}
      </h2>
      <p className="mt-2 text-[16px] leading-relaxed text-dream-sub tabular-nums">
        {eve
          ? <>{year} 年一共來了 {list.length} 場{busiest.length > 0 && busiest.length < 4 && `，最忙的是 ${busiest.join('、')} 月，${busiest.length > 1 ? '各 ' : ''}${top} 場`}。</>
          : list.length
            ? <>今年已經排了 {list.length} 場{next && <>，下一場是 {md(next.startDate)}，{daysUntil(next.startDate, today) > 0 ? `還有 ${daysUntil(next.startDate, today)} 天` : '就是今天'}</>}。</>
            : '今年的場次還沒公布，再等等。'}
      </p>

      </div>
      {eve && show.length > 0 && <Rotator show={show} onSelect={onSelect} />}
      </div>

      {!eve && posters.length > 0 && (
        <div className="mt-4 -mx-5 px-5 sm:-mx-6 sm:px-6 flex gap-2.5 overflow-x-auto scrollbar-none">
          {posters.map(e => (
            <button key={e.id} onClick={() => onSelect(e.id)} aria-label={e.title} className="shrink-0 w-[92px] text-left">
              <span className="block aspect-[3/4] rounded-xl overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
                <Cover event={e} size="sm" sizes="92px" className="block w-full h-full [&_img]:object-top" />
              </span>
              <span className="mt-1 block text-[14px] text-dream-sub tabular-nums">{md(e.startDate)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {mine.length > 0
          ? <Pill main onClick={() => save('mine', mine)}>{saving === 'mine' ? '拼圖中…' : `存我的 ${oldYear}（${mine.length} 場）`}</Pill>
          : <Pill main onClick={() => onMe(oldYear)}>勾我去過的</Pill>}
        <Pill onClick={() => save('all', events)}>{saving === 'all' ? '拼圖中…' : `存 ${oldYear} 海報牆`}</Pill>
        {eve && <Pill onClick={() => window.dispatchEvent(new Event(FULLSCREEN))}>全螢幕看海報</Pill>}
        {!eve && <Pill onClick={() => window.dispatchEvent(new Event(REPLAY))}>再放一次煙火</Pill>}
      </div>
    </section>
  )
}

function Pill({ main, ...rest }) {
  return <button {...rest} className={`rounded-full px-4 py-2.5 text-[16px] font-semibold transition ${main
    ? 'bg-bloom-indigo text-white hover:brightness-110'
    : 'bg-black/5 text-dream-ink hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15'}`} />
}

// 最後 10 秒：所有封面一起出來，鋪滿整個畫面
const Wall = memo(function Wall({ show, dim }) {
  const [box, setBox] = useState(() => [window.innerWidth, window.innerHeight])
  useEffect(() => {
    const fit = () => setBox([window.innerWidth, window.innerHeight])
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  const rows = useMemo(() => wallRows(show, ...box), [show, box])
  let k = 0
  return (
    <div aria-hidden className={`absolute inset-0 flex flex-col transition-opacity duration-1000 ${dim ? 'opacity-20' : 'opacity-100'}`}>
      {rows.map((row, r) => (
        <div key={r} className="flex min-h-0" style={{ flex: `${100 / row.reduce((s, i) => s + i.ratio, 0)} 1 0` }}>
          {row.map(({ event, ratio }) => (
            <span key={event.id} className="ny-tile block min-w-0 h-full p-px" style={{ flex: `${ratio} 1 0`, animationDelay: `${(k++ / show.length) * 0.9}s` }}>
              <Cover event={event} size="sm" sizes="200px" priority className="block w-full h-full" />
            </span>
          ))}
        </div>
      ))}
    </div>
  )
})

// 最後十分鐘先把大圖載好，最後一分鐘一張不到一秒，現場才載會來不及
const Preload = memo(function Preload({ show }) {
  return <div hidden>{show.map(({ event }) => <span key={event.id}>
    <Cover event={event} size="lg" sizes={FULL} priority /><Cover event={event} size="sm" sizes="200px" priority />
  </span>)}</div>
})
const FULL = '(min-width: 640px) 900px, 100vw'

// 跨年全螢幕：12/31 整天輪流放今年的封面；最後一分鐘用 50 秒輪完一遍、10 秒封面牆倒數，跨過去放煙火。哪一頁開著都看得到，點一下或 Esc 就關。
const SHOW_MS = 14_000
export function NewYearMoment({ events }) {
  const ny = useNewYear()
  const show = useShow(events, ny ? ny.year - 1 : 0)
  // '' 開著｜'day' 只關掉白天的輪播，最後一分鐘照樣出現｜'all' 全關
  const [closed, setClosed] = useState(() => (skipped() ? 'day' : ''))
  const [replay, setReplay] = useState(0)

  useEffect(() => {
    const on = () => { setClosed(''); setReplay(n => n + 1) }
    const full = () => { setSkipped(false); setClosed('') }
    window.addEventListener(REPLAY, on)
    window.addEventListener(FULLSCREEN, full)
    return () => { window.removeEventListener(REPLAY, on); window.removeEventListener(FULLSCREEN, full) }
  }, [])

  const left = ny?.phase === 'eve' ? ny.left : null
  const secs = left != null ? Math.ceil(left / 1000) : null
  const counting = left != null && left <= FINALE_MS
  const day = left != null && !counting
  const touring = left != null && left > WALL_MS && show.length > 0
  const rotating = useRotation(show.length)
  // 親眼看著倒數過去的人才自動放；晚點才打開的人用卡片上的按鈕看
  const sawCountdown = useRef(false)
  if (counting) sawCountdown.current = true
  const party = replay > 0 || (ny?.phase === 'new' && sawCountdown.current)

  useEffect(() => {
    if (!party) return
    const t = setTimeout(() => { setClosed('all'); setReplay(0); sawCountdown.current = false }, SHOW_MS)
    return () => clearTimeout(t)
  }, [party, replay])

  const open = day ? !closed && show.length > 0 : closed !== 'all' && (counting || party)
  const close = () => { if (day) setSkipped(true); setClosed(day ? 'day' : 'all') }
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, day])
  // 蓋住的時候底下的頁面不要跟著捲
  useEffect(() => {
    if (!open) return
    const root = document.documentElement, was = root.style.overflow
    root.style.overflow = 'hidden'
    return () => { root.style.overflow = was }
  }, [open])
  const preload = left != null && left < 10 * 60_000 && closed !== 'all' && <Preload show={show} />
  if (!open) return preload || null

  const at = day ? rotating : touring ? finaleIndex(left, show.length) : 0

  return (
    <div onClick={close} role="dialog" aria-label="跨年倒數"
      className="fixed inset-0 z-[80] grid place-items-center bg-[#07071a]/[.98] text-white text-center cursor-pointer">
      {preload}
      {touring ? (
        <div className="absolute inset-0 flex flex-col px-4 pt-6 pb-14 sm:px-10">
          {day
            ? <p className="font-display font-bold tabular-nums">
                <span className="block text-[18px] leading-tight text-white/80">距離 {ny.year} 還有</span>
                <span className="mt-1 block text-[32px] sm:text-[44px] leading-none whitespace-nowrap">{countdownText(left)}</span>
              </p>
            : <p className="font-display font-bold text-[56px] sm:text-[72px] leading-none tabular-nums">{secs}</p>}
          <div className="relative flex-1 my-5">
            <Stage show={show} index={at} sizes={FULL} height={day ? '(100dvh - 250px)' : '(100dvh - 260px)'} fade={`transition-opacity motion-reduce:transition-none ${day ? 'duration-700' : 'duration-300'}`} />
          </div>
          <p className="text-[18px] sm:text-[22px] font-semibold truncate">{show[at].event.title}</p>
          <p className="mt-1 text-[16px] text-white/70 tabular-nums">{ymd(show[at].event.startDate)}</p>
        </div>
      ) : <Wall show={show} dim={party} />}
      {counting && !touring && <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(7,7,26,.82),rgba(7,7,26,.25)_70%)]" />}
      {party && <Fireworks key={replay} />}
      {!touring && <div className="relative px-6">
        {counting
          ? <p key={secs} className="ny-pop font-display font-bold text-[42vmin] leading-none tabular-nums">{secs}</p>
          : <>
              <p className="ny-pop font-display font-bold text-[26vmin] leading-none tabular-nums">{ny?.year}</p>
              <p className="mt-4 font-display font-bold text-[28px] sm:text-[40px]">新年快樂！</p>
              <p className="mt-3 text-[16px] sm:text-[18px] text-white/80">今年也現場見</p>
            </>}
      </div>}
      {(day || isPreview) && <p className="absolute bottom-4 inset-x-0 text-[14px] text-white/70">{[isPreview && '預覽', day && '點一下進網站'].filter(Boolean).join('・')}</p>}
    </div>
  )
}

const COLORS = Object.entries(BAND_META).filter(([k]) => k !== 'other').map(([, m]) => m.color)

// 一個團一個顏色輪流放。系統設定「減少動態」的人不放，只看字。
function Fireworks() {
  const ref = useRef(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const cv = ref.current, x = cv.getContext('2d')
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let w = 0, h = 0
    const fit = () => {
      w = window.innerWidth; h = window.innerHeight
      cv.width = w * dpr; cv.height = h * dpr
      x.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()
    window.addEventListener('resize', fit)
    let sparks = [], shot = 0, nextAt = 0, raf = 0, prev = performance.now()
    const start = prev
    const burst = () => {
      const color = COLORS[shot++ % COLORS.length]
      const cx = w * (0.15 + Math.random() * 0.7), cy = h * (0.12 + Math.random() * 0.4)
      const power = Math.min(w, h) * (0.28 + Math.random() * 0.16)
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2, v = power * (0.55 + Math.random() * 0.45)
        sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color })
      }
    }
    const frame = (t) => {
      const dt = Math.min(0.05, (t - prev) / 1000); prev = t
      if (t >= nextAt && t - start < SHOW_MS - 2500) { burst(); nextAt = t + 260 + Math.random() * 380 }
      x.clearRect(0, 0, w, h)
      x.lineWidth = 2.2; x.lineCap = 'round'
      sparks = sparks.filter(s => s.life > 0)
      for (const s of sparks) {
        const drag = Math.exp(-1.7 * dt)
        s.vx *= drag; s.vy = s.vy * drag + 70 * dt
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt / 1.9
        x.globalAlpha = Math.max(0, s.life); x.strokeStyle = s.color
        x.beginPath(); x.moveTo(s.x, s.y); x.lineTo(s.x - s.vx * 0.06, s.y - s.vy * 0.06); x.stroke()
      }
      x.globalAlpha = 1
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit) }
  }, [])
  return <canvas ref={ref} aria-hidden className="absolute inset-0 w-full h-full" />
}
