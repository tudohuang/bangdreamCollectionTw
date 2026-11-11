import guides from '../data/venueGuides.json' with { type: 'json' }
import { guideFor, guideRows, GUIDE_LABEL } from '../utils/venueGuide.js'
import { renderMarkdown } from '../utils/markdown.js'
import { Section } from './DetailParts.jsx'

// 場館攻略：交通、寄物、入場、場販、附近。資料在 content/venues/，沒寫的場館整塊不出現。
export default function VenueGuide({ venue, big = false, title, color }) {
  const guide = guideFor(guides, venue)
  const rows = guideRows(guide)
  if (!guide || (!rows.length && !guide.intro)) return null
  const text = big ? 'text-[16px] leading-7' : 'text-[15px] leading-7'

  const body = (
    <div>
      {guide.intro && (
        <div className={`prose-note ${text} text-dream-sub mb-3`}
          dangerouslySetInnerHTML={{ __html: renderMarkdown(guide.intro) }} />
      )}
      <dl className="border-t border-dream-line dark:border-white/10">
        {rows.map(([field, value]) => (
          <div key={field} className="grid grid-cols-[3.5rem_1fr] gap-3 py-2.5 border-b border-dream-line dark:border-white/10">
            <dt className="text-[14px] font-bold text-dream-faint pt-0.5">{GUIDE_LABEL[field]}</dt>
            <dd className={`min-w-0 prose-note ${text} text-dream-ink`}
              dangerouslySetInnerHTML={{ __html: renderMarkdown(value) }} />
          </div>
        ))}
      </dl>
      {guide.updated && <p className="mt-2 text-[14px] text-dream-faint">資料更新：{guide.updated}</p>}
    </div>
  )
  return title ? <Section title={title} color={color}>{body}</Section> : body
}

export const hasVenueGuide = (venue) => {
  const g = guideFor(guides, venue)
  return !!(g && (guideRows(g).length || g.intro))
}
