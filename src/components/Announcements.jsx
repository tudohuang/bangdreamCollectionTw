import { announcementsOf, announcedOf, SOURCE_LABEL } from '../utils/announce.js'
import { announceMaps } from '../utils/announceData.js'
import { linkLabel } from '../utils/links.js'
import { daysUntil } from '../utils/datetime.js'
import Icon from './Icon.jsx'
import { Section } from './DetailParts.jsx'

// 官方公告：當初怎麼公布的。原文會刪、活動頁會下架，所以每則旁邊都給存檔。
// 沒有公告資料的，只要知道宣布日就講一句「宣布到開演隔了幾天」。
export default function Announcements({ event, color, title }) {
  const list = announcementsOf(event)
  const a = announcedOf(event, announceMaps())
  const lead = a.date && event.startDate ? daysUntil(event.startDate, a.date) : null
  if (!list.length && (lead == null || lead < 0)) return null

  const body = (
    <div>
      {lead != null && lead >= 0 && (
        <p className="text-[15px] text-dream-sub mb-2">
          {a.date.replace(/-/g, '.')} 宣布，距離開演 <b className="text-dream-ink tabular-nums">{lead}</b> 天
          <span className="text-dream-faint">
            {a.source === 'log' || a.source === 'git' ? `（${SOURCE_LABEL[a.source]}：站上收錄的日子，實際宣布可能更早）` : ''}
          </span>
        </p>
      )}
      {list.length > 0 && (
        <ul className="border-t border-dream-line dark:border-white/10">
          {list.map((n, i) => (
            <li key={i} className="py-2.5 border-b border-dream-line dark:border-white/10">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="shrink-0 text-[14px] font-semibold tabular-nums text-dream-faint">
                  {n.date ? n.date.replace(/-/g, '.') : '日期未記'}
                </span>
                {n.url && (
                  <a href={n.url} target="_blank" rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-dream-ink hover:text-bloom-violet">
                    <Icon n="bullhorn" className="text-[11px]" style={{ color }} /> {linkLabel(n.url)} 原文
                  </a>
                )}
                {(n.archive || n.lookup) && (
                  <a href={n.archive || n.lookup} target="_blank" rel="noopener noreferrer nofollow"
                    className="text-[14px] text-bloom-indigo hover:underline">
                    {n.archive ? '存檔' : '找存檔'}
                  </a>
                )}
              </div>
              {n.note && <p className="mt-1 text-[14px] text-dream-sub">{n.note}</p>}
              {n.image && (
                <a href={n.image} target="_blank" rel="noopener noreferrer" className="mt-2 block max-w-xs">
                  <img src={n.image} alt={`公告截圖 ${n.date || ''}`} loading="lazy"
                    className="rounded-lg ring-1 ring-black/5 dark:ring-white/10" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
  return title ? <Section title={title} color={color}>{body}</Section> : body
}
