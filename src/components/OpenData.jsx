import { useState } from 'react'
import { copyText } from '../utils/share.js'
import Icon from './Icon.jsx'

// 給同好的站、bot、自己寫的小工具：RSS、嵌入小卡、公開 JSON。
// 放在好站連結頁的最後 —— 會想用這些的人，多半就是在這頁的那些人。
export default function OpenData() {
  const [copied, setCopied] = useState('')
  if (typeof location === 'undefined') return null
  const o = location.origin
  const embed = `<iframe src="${o}/api/embed?limit=3" width="100%" height="240" style="border:0" loading="lazy" title="邦邦來台 · 近期場次"></iframe>`

  const items = [
    ['rss', 'RSS · 新宣布', `${o}/api/feed`, '丟進 RSS 閱讀器，或接 IFTTT、Zapier 轉到 Discord、LINE。新場次一出現就會跳出來。'],
    ['code', '嵌入小卡 · 近期場次', embed, '把這段貼進你的網站。會自己跟著深色模式，limit 可以改成 1 到 8。'],
    ['table', '公開 JSON', `${o}/api/upcoming`, '還沒辦的場次，近的在前；加 ?scope=all 是全部。只有公開資料，不用 key。'],
  ]

  const copy = async (key, text) => {
    if (await copyText(text)) {
      setCopied(key)
      setTimeout(() => setCopied(''), 1600)
    }
  }

  return (
    <div className="glass p-5 sm:p-6">
      <h3 className="font-display font-bold text-[20px] text-dream-ink">拿去用</h3>
      <p className="mt-1.5 text-[16px] text-dream-sub leading-relaxed">
        場次資料可以直接接到你的站或 bot，資料跟這裡同步。
      </p>
      <ul className="mt-4 divide-y divide-dream-line dark:divide-white/10">
        {items.map(([icon, title, value, note]) => (
          <li key={title} className="py-4">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[16px] font-bold text-dream-ink">
                <Icon n={icon} className="text-[13px] text-bloom-indigo" /> {title}
              </span>
              <button onClick={() => copy(title, value)} className="pill shrink-0">
                {copied === title ? '已複製' : '複製'}
              </button>
            </div>
            <p className="mt-1.5 text-[15px] text-dream-sub leading-relaxed">{note}</p>
            <code className="mt-2 block rounded-lg bg-dream-line/50 dark:bg-white/[.06] px-3 py-2 text-[14px] text-dream-ink break-all">
              {value}
            </code>
          </li>
        ))}
      </ul>
    </div>
  )
}
