import { useMemo } from 'react'
import { primaryMeta, isPersonal } from '../utils/bands.js'
import { formatMonthDay } from '../utils/share.js'
import { downloadPassCard, passStats } from '../utils/passImage.js'
import { upcomingGoing, idsParam } from '../utils/going.js'
import { EMPTY_PLANS } from '../hooks/usePlans.js'
import InstallCard from './InstallCard.jsx'
import Icon from './Icon.jsx'
import GoingSection from './GoingSection.jsx'
import SubscribeCalendar from './SubscribeCalendar.jsx'
import LedgerCard from './LedgerCard.jsx'
import TransferCard, { RestorePrompt } from './TransferCard.jsx'
import { todayStr } from '../utils/datetime.js'

// 我的收藏：把「我去過」的標記整理成個人紀錄。
export default function MePage({ events, attended, onToggleAttended, onReplaceAttended, onSelect, onBrowse,
  plans = EMPTY_PLANS, restoreCode = '', onRestoreDone = () => {} }) {
  const today = todayStr()
  const goingList = useMemo(() => upcomingGoing(events, plans.going, today), [events, plans.going, today])
  const hasLedger = Object.keys(plans.ledger || {}).length > 0
  const restore = restoreCode
    ? <RestorePrompt code={restoreCode} plans={plans} onReplaceAttended={onReplaceAttended} onDone={onRestoreDone} />
    : null

  const mine = useMemo(() =>
    events
      .filter(e => attended.has(e.id))
      .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '')),
    [events, attended])

  const stats = useMemo(() => {
    const years = [...new Set(mine.map(e => e.year).filter(Boolean))].sort()
    const count = {}
    for (const e of mine) for (const p of (e.people || [])) count[p] = (count[p] || 0) + 1
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0]
    const first = [...mine].reverse().find(e => e.startDate)
    return {
      total: mine.length,
      yearSpan: years.length ? (years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : `${years[0]}`) : '—',
      topPerson: top ? `${top[0]}` : '—',
      topCount: top ? top[1] : 0,
      firstTitle: first?.title || '',
      firstYear: first?.year || '',
    }
  }, [mine])

  if (!mine.length && !goingList.length && !hasLedger) {
    return (
      <>
      {restore}
      <section className="glass px-6 py-24 text-center">
        <div className="mx-auto mb-5 grid place-items-center w-16 h-16 rounded-full bg-bloom-indigo/10 text-bloom-indigo text-2xl">
          <Icon n="circle-check" />
        </div>
        <div className="font-display font-bold text-xl text-dream-ink">還沒有打卡紀錄</div>
        <p className="text-[16px] text-dream-sub mt-2 max-w-sm mx-auto">
          去圖鑑把你去過的場次打勾，這裡就是你的參戰紀錄。
        </p>
        <button onClick={onBrowse} className="btn-primary mt-6">
          去圖鑑打卡 <Icon n="arrow-right" className="text-[12px]" />
        </button>
        <div className="max-w-md mx-auto mt-10 text-left">
          <TransferCard attended={attended} plans={plans} onReplaceAttended={onReplaceAttended} />
        </div>
      </section>
      </>
    )
  }

  return (
    <section>
      {restore}
      <div className="mb-6">
        <div className="eyebrow"><Icon n="circle-check" className="text-[10px]" /> My Collection</div>
        <h2 className="section-h mt-1.5">我的收藏</h2>
      </div>

      {/* 我要去：倒數，加上只訂這幾場的行事曆 */}
      {goingList.length > 0 && (
        <div className="mb-2">
          <GoingSection events={events} going={plans.going} today={today} onSelect={onSelect} />
          <div className="-mt-7 mb-10 px-1">
            <SubscribeCalendar compact ids={idsParam(new Set(goingList.map(x => x.event.id)))} label="把這幾場加進行事曆" />
          </div>
        </div>
      )}

      {mine.length > 0 && (<>

      {/* 個人數據磚 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-10">
        <StatTile value={stats.total} label="去過場次" sub="attended" />
        <StatTile value={stats.yearSpan} label="橫跨年份" sub="span" />
        <StatTile value={stats.topPerson} label={stats.topCount ? `見最多次 · ${stats.topCount} 場` : '見最多次'} sub="most seen" />
        <StatTile value={stats.firstYear || '—'} label={stats.firstTitle ? `第一場 · ${stats.firstTitle}` : '第一場'} sub="first show" />
      </div>

      {/* 季票是玩票性質，排在真正的紀錄後面 */}
      <PassProgress events={events} attended={attended} />

      {/* 去過的場次（新到舊） */}
      <ul className="space-y-2.5">
        {mine.map(e => {
          const m = primaryMeta(e)
          const md = e.startDate ? formatMonthDay(e.startDate).replace(/^\d{4}\./, '') : '未定'
          return (
            <li key={e.id}>
              <div className="event-card group w-full flex items-center gap-3 p-3.5" style={{ '--band': m.glow }}>
                <button onClick={() => onSelect(e.id)} className="flex items-center gap-3 min-w-0 flex-1 text-left">
                  <span className="shrink-0 text-center w-14">
                    <span className="block font-round font-bold text-[14px]" style={{ color: m.color }}>{e.year}</span>
                    <span className="block text-[14px] text-dream-faint">{md}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display font-semibold text-[16px] text-dream-ink line-clamp-1 group-hover:text-bloom-violet transition-colors">
                      {e.title}
                    </span>
                    <span className="flex items-center gap-1.5 text-[14px] text-dream-sub">
                      <Icon n={isPersonal(e) ? 'user' : m.icon} className="text-[9px]" style={{ color: m.color }} />
                      {isPersonal(e) ? '個人' : m.name}
                      {e.venue && <span className="text-dream-faint truncate hidden sm:inline">· {e.venue}</span>}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => onToggleAttended(e.id)}
                  aria-label="取消打卡"
                  title="取消打卡"
                  className="shrink-0 grid place-items-center w-8 h-8 rounded-full bg-bloom-indigo text-white hover:bg-bloom-rose transition-colors"
                ><Icon n="circle-check" className="text-[12px]" /></button>
              </div>
            </li>
          )
        })}
      </ul>
      </>)}

      <div className="mt-10">
        <LedgerCard events={events} attended={attended} plans={plans} />
      </div>

      <div className="mt-5 grid lg:grid-cols-2 gap-5 items-start">
        <TransferCard attended={attended} plans={plans} onReplaceAttended={onReplaceAttended} />
        <InstallCard />
      </div>
    </section>
  )
}

// 季票等級與進度；數字由 passImage 的 passStats 算好
function PassProgress({ events, attended }) {
  const s = useMemo(() => passStats(events, attended), [events, attended])
  const tiers = [['紙票', 0], ['銀票', 15], ['金票', 35], ['黑卡', 60]]
  const nextTier = tiers.find(([, min]) => s.percent < min)
  const needed = nextTier ? Math.max(1, Math.ceil((nextTier[1] / 100) * s.all) - s.total) : 0

  return (
    <div className="glass p-5 sm:p-6 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5">
            <span className="font-display font-extrabold text-[26px] text-dream-ink leading-none">{s.tier.name}</span>
            <span className="text-[14px] font-bold tracking-[0.22em] uppercase text-dream-faint">{s.tier.en}</span>
          </div>
          <div className="mt-1.5 text-[14px] text-dream-sub">
            走過 <span className="font-bold text-dream-ink">{s.total}</span> / {s.all} 筆 · {s.percent}%
            {nextTier && <span className="text-dream-faint"> · 再 {needed} 場升{nextTier[0]}</span>}
          </div>
        </div>
        <button className="btn-primary shrink-0" onClick={() => downloadPassCard(events, attended)}>
          <Icon n="star" /> 存成季票
        </button>
      </div>

      {/* 進度條：整條就是全站場次，亮起來的是你走過的 */}
      <div className="mt-4 h-2.5 rounded-full bg-dream-line dark:bg-white/10 overflow-hidden">
        <div className="h-full rounded-full transition-[width] duration-700"
          style={{ width: `${Math.max(2, s.percent)}%`, background: 'linear-gradient(90deg,#ec4899,#8b5cf6)' }} />
      </div>
      <div className="mt-2 flex justify-between text-[14px] text-dream-faint">
        {tiers.map(([name, min]) => (
          <span key={name} className={s.percent >= min ? 'text-bloom-indigo font-bold' : ''}>{name}</span>
        ))}
      </div>

      {(s.streak > 1 || s.bestYear) && (
        <div className="mt-4 pt-4 border-t border-dashed border-dream-line dark:border-white/10 flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-dream-sub">
          {s.streak > 1 && <span>連續參戰 <b className="text-dream-ink">{s.streak}</b> 年</span>}
          {s.bestYear && <span>最猛的一年 <b className="text-dream-ink">{s.bestYear.year}</b>（{s.bestYear.count} 場）</span>}
          {s.topBand && <span>最常見 <b className="text-dream-ink">{s.topBand.name}</b></span>}
        </div>
      )}
    </div>
  )
}

const StatTile = ({ value, label, sub }) => (
  <div className="glass p-4 sm:p-5">
    <div className="font-display text-[22px] sm:text-[26px] font-extrabold text-dream-ink leading-none truncate">{value}</div>
    <div className="mt-2 text-[14px] text-dream-sub line-clamp-1">{label}</div>
    <div className="mt-0.5 text-[14px] font-bold tracking-[0.18em] uppercase text-dream-faint">{sub}</div>
  </div>
)
