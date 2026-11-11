import { useMemo, useState } from 'react'
import { previewSongs, listenLink } from '../utils/preview.js'
import { isLyricSite, linkLabel } from '../utils/links.js'
import Icon from './Icon.jsx'
import { Section } from './DetailParts.jsx'

// 預習歌單：這團（或這位的個人場）以前在台灣唱過的歌，唱越多次排越前面。
// 只用台灣的曲目，日本的巡演歌單站上沒有，不猜。
const SHOW = 10

export default function PreviewSongs({ event, allEvents, songMeta, color, big = false, title }) {
  const p = useMemo(() => previewSongs(event, allEvents), [event, allEvents])
  const [all, setAll] = useState(false)
  if (!p?.songs.length) return null

  const list = all ? p.songs : p.songs.slice(0, SHOW)
  const text = big ? 'text-[16px]' : 'text-[15px]'

  const body = (
    <div>
      <p className="text-[14px] text-dream-sub mb-2">
        從過去 {p.sources.length} 場在台灣的曲目整理，唱過越多次的排越前面。
      </p>
      <ol className="border-t border-dream-line dark:border-white/10">
        {list.map((s, i) => {
          const listen = listenLink(songMeta?.get?.(s.key), isLyricSite)
          return (
            <li key={s.key} className={`flex items-center gap-3 border-b border-dream-line dark:border-white/10 ${big ? 'py-3' : 'py-2'}`}>
              <span className="shrink-0 w-6 text-right font-round font-bold text-[14px] tabular-nums" style={{ color }}>{i + 1}</span>
              <a href={`#/song/${encodeURIComponent(s.key)}`}
                className={`min-w-0 flex-1 truncate ${text} text-dream-ink hover:text-bloom-violet transition-colors`}>
                {s.title}
              </a>
              <span className="shrink-0 text-[14px] text-dream-faint tabular-nums">
                {s.count > 1 ? `唱過 ${s.count} 次` : `${s.last.year}`}
              </span>
              {listen && (
                <a href={listen} target="_blank" rel="noopener noreferrer nofollow"
                  className="shrink-0 pill !py-1 !px-2.5 !text-[14px]" title={`去 ${linkLabel(listen)} 聽`}>
                  {linkLabel(listen)}
                </a>
              )}
            </li>
          )
        })}
      </ol>
      {p.songs.length > SHOW && (
        <button onClick={() => setAll(v => !v)}
          className="mt-2.5 inline-flex items-center gap-1 text-[14px] font-semibold text-bloom-indigo hover:underline">
          {all ? '收起來' : `看全部 ${p.songs.length} 首`}
          <Icon n="chevron-down" className={`text-[10px] transition-transform ${all ? 'rotate-180' : ''}`} />
        </button>
      )}
    </div>
  )
  return title ? <Section title={title} color={color}>{body}</Section> : body
}
