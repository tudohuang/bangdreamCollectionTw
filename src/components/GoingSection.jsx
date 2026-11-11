import { useMemo } from 'react'
import { upcomingGoing } from '../utils/going.js'
import { eventStatus } from '../utils/datetime.js'
import AgendaRow, { AgendaList } from './AgendaRow.jsx'
import Icon from './Icon.jsx'

// 首頁最上面：我要去的場次，倒數。
//
// 當天（或多日場的期間）那一場會變成一張大卡，直接進現場模式 ——
// 那天打開網站的人要的不是月曆，是「我待會要用的東西」。
export default function GoingSection({ events, going, today, onSelect }) {
  const list = useMemo(() => upcomingGoing(events, going, today), [events, going, today])
  if (!list.length) return null

  const live = list.filter(x => eventStatus(x.event, today) === 'ongoing' || x.days === 0)
  const rest = list.filter(x => !live.includes(x))

  return (
    <section className="mb-10">
      <h2 className="mb-3 px-1 font-display font-bold text-[18px] text-dream-ink">我要去</h2>

      {live.map(({ event: e }) => (
        <a key={e.id} href={`#/live/${encodeURIComponent(e.id)}`}
          className="mb-3 flex items-center gap-4 rounded-2xl px-5 py-4 text-white bg-gradient-to-r from-bloom-rose to-bloom-violet shadow-glassHover">
          <Icon n="ticket" className="text-[22px] shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-semibold text-white/85">就是今天</span>
            <span className="block font-display font-bold text-[18px] leading-snug line-clamp-2">{e.title}</span>
          </span>
          <span className="shrink-0 inline-flex items-center gap-1 text-[16px] font-bold">
            現場模式 <Icon n="chevron-right" className="text-[12px]" />
          </span>
        </a>
      ))}

      {rest.length > 0 && (
        <AgendaList>
          {rest.map(({ event: e, days }) => (
            <AgendaRow key={e.id} event={e} onSelect={onSelect} today={today} showYear
              right={days == null
                ? <span className="text-dream-faint">日期未定</span>
                : <span className="font-display font-bold text-[18px] text-bloom-indigo">{days}<span className="ml-0.5 text-[14px] font-semibold">天</span></span>} />
          ))}
        </AgendaList>
      )}
    </section>
  )
}
