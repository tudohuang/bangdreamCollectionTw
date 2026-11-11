import { useMemo } from 'react'
import { leadTimes, leadSummary, leadBy } from '../utils/announce.js'
import { announceMaps } from '../utils/announceData.js'
import { organizersOf } from '../utils/organizers.js'

// 宣布到開演隔多久。整體一個數字，再按主辦分。
//
// 宣布日大多是「站上收錄的日子」（見 utils/announce.js），比真正的宣布晚 ——
// 所以天數是偏短的估計，畫面上照講。手寫或有公告日期的才是準的。
export default function AnnounceLead({ events }) {
  const rows = useMemo(() => leadTimes(events, announceMaps()), [events])
  const all = useMemo(() => leadSummary(rows), [rows])
  const byOrg = useMemo(() => leadBy(rows, e => organizersOf(e)).filter(g => g.count >= 2), [rows])
  if (!all) return null

  const max = Math.max(...byOrg.map(g => g.median), all.median, 1)

  return (
    <div>
      <h2 className="section-h">宣布到開演</h2>
      <p className="mt-2 text-[16px] text-dream-sub leading-relaxed">
        有宣布日的 {all.count} 場裡，從宣布到開演中間是 <b className="text-dream-ink tabular-nums">{all.median}</b> 天
        （最短 {all.min} 天、最長 {all.max} 天）。
      </p>
      <p className="mt-1 text-[14px] text-dream-faint">
        {all.exact > 0 ? `其中 ${all.exact} 場有公告日期，其他` : '目前'}用的是站上收錄的日子，實際宣布可能更早，天數只會更長。
      </p>

      {byOrg.length > 0 && (
        <ul className="mt-5 space-y-3">
          {byOrg.map(g => (
            <li key={g.key}>
              <div className="flex items-baseline justify-between gap-3 text-[15px]">
                <a href={`#/org/${encodeURIComponent(g.key)}`} className="min-w-0 truncate font-semibold text-dream-ink hover:text-bloom-violet">
                  {g.key}
                </a>
                <span className="shrink-0 text-dream-sub tabular-nums">
                  <b className="text-dream-ink">{g.median}</b> 天 · {g.count} 場
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-dream-line dark:bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-bloom-sky to-bloom-indigo"
                  style={{ width: `${(g.median / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
