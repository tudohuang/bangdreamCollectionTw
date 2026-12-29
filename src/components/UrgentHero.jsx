import { countdownLabel, weekday } from '../utils/datetime.js'
import { primaryMeta, isPersonal } from '../utils/bands.js'
import { URGENT_LABEL, urgentNote } from '../utils/urgency.js'
import Cover from './Cover.jsx'
import Icon from './Icon.jsx'

// 首頁最上面的緊急區：有緊急場次時，它就是這一頁的主角，不是只有一條細橫幅。
// 每場一張：封面、標題、日期與倒數、Sheet「緊急說明」那一句，和兩顆最常用的按鈕。
// 顏色、圓角、字級沿用 UrgentBar 與本月海報卡，沒有新的視覺語言。
export default function UrgentHero({ events, onSelect, today }) {
  if (!events?.length) return null
  return (
    <section className="mb-10" aria-label="緊急情報">
      <div className="flex flex-col gap-3">
        {events.map(e => <UrgentCard key={e.id} event={e} onSelect={onSelect} today={today} />)}
      </div>
    </section>
  )
}

function UrgentCard({ event: e, onSelect, today }) {
  const m = primaryMeta(e)
  const note = urgentNote(e)
  const countdown = countdownLabel(e, { today, style: 'long' })
  const when = e.startDate
    ? `${e.startDate.replaceAll('-', '.')}${weekday(e.startDate) ? `（${weekday(e.startDate).replace('週', '')}）` : ''}`
    : '日期未定'

  return (
    <article className="rounded-2xl overflow-hidden ring-2 ring-[rgb(var(--c-urgent))] bg-white dark:bg-white/5 shadow-[0_10px_30px_-14px_rgba(var(--c-urgent),0.8)]">
      <div className="urgent-bar px-4 py-2 flex items-center gap-2 text-[14px] font-bold">
        <Icon n="triangle-exclamation" className="text-[12px]" />
        {URGENT_LABEL}
        {countdown && <span className="ml-auto rounded-full bg-white/90 px-2 py-0.5 text-rose-700">{countdown}</span>}
      </div>
      <div className="p-4 flex gap-4">
        <button onClick={() => onSelect(e.id)} className="shrink-0 w-[88px] sm:w-[120px]" aria-label={`看 ${e.title}`}>
          <span className="relative block aspect-[3/4] rounded-xl overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
            <Cover event={e} size="sm" sizes="120px" priority className="absolute inset-0 w-full h-full [&_img]:object-top" />
          </span>
        </button>
        <div className="min-w-0 flex-1 flex flex-col">
          <button onClick={() => onSelect(e.id)} className="text-left">
            <h2 className="font-display font-bold text-[20px] sm:text-[24px] leading-snug text-dream-ink hover:underline underline-offset-2">
              {e.title || '未命名活動'}
            </h2>
          </button>
          <p className="mt-1 text-[16px] text-dream-sub tabular-nums">
            {when}{e.venue && ` · ${e.venue}`}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[14px] text-dream-sub min-w-0">
            <span className="shrink-0 w-2 h-2 rounded-full" style={{ background: m.color }} />
            <span className="truncate">{isPersonal(e) ? `個人 · ${m.name}` : m.name}</span>
          </p>
          {note && (
            <p className="mt-3 text-[16px] font-bold leading-snug" style={{ color: 'rgb(var(--c-urgent))' }}>{note}</p>
          )}
          <div className="mt-auto pt-3 flex flex-wrap gap-2">
            {e.ticketUrl && (
              <a href={e.ticketUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-bold text-white bg-[rgb(var(--c-urgent))] hover:brightness-110">
                <Icon n="ticket" className="text-[12px]" />購票／報名
              </a>
            )}
            <button onClick={() => onSelect(e.id)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-bold text-dream-ink bg-black/5 dark:bg-white/10 hover:bg-black/10">
              看詳情<Icon n="chevron-right" className="text-[11px]" />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
