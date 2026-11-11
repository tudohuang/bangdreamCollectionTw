import { useMemo } from 'react'
import { primaryMeta, isPersonal } from '../utils/bands.js'
import { eventStatus, countdownLabel, weekday } from '../utils/datetime.js'
import { formatDateRangeCompact } from '../utils/share.js'
import { venueKey } from '../utils/venues.js'
import { cartOf } from '../utils/shopping.js'
import { pricesOf, goodsOf } from '../utils/archive.js'
import { previewSongs } from '../utils/preview.js'
import { EMPTY_PLANS } from '../hooks/usePlans.js'
import Icon from './Icon.jsx'
import GoodsList from './GoodsList.jsx'
import VenueGuide, { hasVenueGuide } from './VenueGuide.jsx'
import PreviewSongs from './PreviewSongs.jsx'
import LedgerRow from './LedgerRow.jsx'

// 現場模式：活動當天會用到的東西，一頁全部攤開。
//
// 排隊時單手滑、可能沒訊號 —— 所以字大、一個區塊一件事、不靠任何要連網才有的東西
// （網站加到主畫面後，看過的頁面離線也打得開，見 public/sw.js）。
// 順序照當天的時間走：到場（攻略）→ 排場販（清單）→ 開演前（預習）→ 散場（記帳）。
export default function LivePage({ id, events, attended, onToggleAttended, plans = EMPTY_PLANS, songMeta, onSelect, onClose }) {
  const event = useMemo(() => events.find(e => e.id === id), [events, id])
  const hasPreview = useMemo(() => !!previewSongs(event, events)?.songs.length, [event, events])

  if (!event) {
    return (
      <section className="glass px-6 py-20 text-center">
        <div className="font-display font-bold text-xl text-dream-ink">找不到這一場</div>
        <button onClick={onClose} className="btn-primary mt-6">回首頁</button>
      </section>
    )
  }

  const m = primaryMeta(event)
  const status = eventStatus(event)
  const countdown = countdownLabel(event, { style: 'long' })
  const cart = cartOf(event, plans.shopping)
  const price = pricesOf(event)
  const hasGoods = goodsOf(event).length > 0
  const isAttended = attended?.has(event.id)
  // 帳本的建議值：票價只有一種時直接給，場販用購物清單的合計
  const suggest = {
    ticket: price?.tiers?.length === 1 ? price.low : undefined,
    goods: cart.total || undefined,
  }

  return (
    <section className="max-w-2xl mx-auto">
      <div className="rounded-3xl px-5 py-6 sm:px-7 text-white"
        style={{ background: `linear-gradient(150deg, ${m.color}, rgba(${m.glow},0.7))` }}>
        <div className="flex items-center gap-2 text-[14px] font-bold text-white/90">
          <Icon n="ticket" className="text-[12px]" /> 現場模式
          {countdown && <span className="ml-auto rounded-full bg-white/20 px-2.5 py-0.5">{countdown}</span>}
          {status === 'past' && <span className="ml-auto rounded-full bg-black/25 px-2.5 py-0.5">已結束</span>}
        </div>
        <h1 className="mt-3 font-display font-bold text-[24px] sm:text-[28px] leading-snug">{event.title}</h1>
        <p className="mt-2 text-[16px] text-white/90">
          {formatDateRangeCompact(event.startDate, event.endDate) || '日期未定'}
          {weekday(event.startDate) && ` ・ ${weekday(event.startDate)}`}
        </p>
        {event.venue && (
          <a href={`#/venue/${encodeURIComponent(venueKey(event.venue))}`}
            className="mt-1 inline-flex items-center gap-1.5 text-[16px] font-semibold text-white underline-offset-4 hover:underline">
            <Icon n="location-dot" className="text-[13px]" /> {event.venue}
          </a>
        )}
        <p className="mt-1 text-[14px] text-white/80">{isPersonal(event) ? `個人 · ${m.name}` : m.name}</p>

        <div className="mt-5 flex flex-wrap gap-2.5">
          {event.ticketUrl && (
            <a href={event.ticketUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-white text-[15px] font-bold" style={{ color: m.color }}>
              <Icon n="ticket" className="text-[12px]" /> 購票頁
            </a>
          )}
          {status !== 'upcoming' && (
            <button onClick={() => onToggleAttended(event.id)} aria-pressed={isAttended}
              className={`inline-flex items-center gap-1.5 h-11 px-4 rounded-full text-[15px] font-bold ${isAttended ? 'bg-white' : 'bg-white/20 text-white'}`}
              style={isAttended ? { color: m.color } : undefined}>
              <Icon n="circle-check" className="text-[12px]" /> {isAttended ? '我有去' : '標記我有去'}
            </button>
          )}
          <button onClick={() => onSelect(event.id)}
            className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-white/20 text-[15px] font-bold text-white">
            活動頁 <Icon n="chevron-right" className="text-[11px]" />
          </button>
        </div>
      </div>

      <Block title="場館攻略" icon="train-subway" color={m.color} has={hasVenueGuide(event.venue)}
        empty="這個場館還沒有攻略。">
        <VenueGuide venue={event.venue} big />
      </Block>

      {hasGoods && (
        <Block title="購物清單" icon="bag-shopping" color={m.color}>
          <GoodsList event={event} shopping={plans.shopping} onToggle={plans.toggleShop}
            color={m.color} glow={m.glow} big />
        </Block>
      )}

      <Block title="預習歌單" icon="music" color={m.color} has={hasPreview}
        empty="還沒有這組人在台灣的曲目可以參考。">
        <PreviewSongs event={event} allEvents={events} songMeta={songMeta} color={m.color} big />
      </Block>

      <Block title="這場花了多少" icon="wallet" color={m.color}>
        <LedgerRow eventId={event.id} row={plans.ledger[event.id]} onChange={plans.setSpend} suggest={suggest} />
        <p className="mt-2 text-[14px] text-dream-faint">只存在這台裝置。年底在「我的」看全年合計。</p>
      </Block>
    </section>
  )
}

// 一個區塊。has=false（沒資料）就顯示 empty；連 empty 都沒給就整塊不出現
function Block({ title, icon, color, children, empty, has = true }) {
  const isEmpty = !has
  if (isEmpty && !empty) return null
  return (
    <section className="mt-8">
      <h2 className="flex items-center gap-2.5 mb-3 font-display font-bold text-[20px] text-dream-ink">
        <Icon n={icon} className="text-[15px]" style={{ color }} /> {title}
      </h2>
      {isEmpty ? <p className="text-[16px] text-dream-sub leading-relaxed">{empty}</p> : children}
    </section>
  )
}
