import { cartOf } from '../utils/shopping.js'
import Icon from './Icon.jsx'

// 場販周邊清單。給了 onToggle 就變成購物清單：點一項就勾「想買」，底下加總。
// 活動頁與現場模式共用 —— 在活動頁先勾好，排隊時打開現場模式看同一份。
export default function GoodsList({ event, shopping, onToggle, color, glow, big = false }) {
  const { goods, picked, total, unpriced, items } = cartOf(event, shopping)
  if (!goods.length) return null
  const interactive = typeof onToggle === 'function'
  const text = big ? 'text-[16px]' : 'text-[14px]'

  return (
    <>
      <ul className="border-t" style={{ borderColor: `rgba(${glow},0.35)` }}>
        {goods.map(g => {
          const on = picked.has(g.name)
          const body = (
            <>
              {interactive && (
                <span aria-hidden className={`shrink-0 grid place-items-center w-5 h-5 rounded-full border-2 transition-colors ${on ? 'text-white' : 'border-dream-line dark:border-white/25'}`}
                  style={on ? { background: color, borderColor: color } : undefined}>
                  {on && <Icon n="circle-check" className="text-[11px]" />}
                </span>
              )}
              <span className={`min-w-0 flex-1 ${text} text-dream-ink`}>
                {g.name}
                {g.taiwanOnly && (
                  <span className="ml-2 text-[14px] font-bold px-1.5 py-0.5 rounded"
                    style={{ background: `rgba(${glow},0.16)`, color }}>台版限定</span>
                )}
              </span>
              {g.price != null && (
                <span className={`shrink-0 font-round font-bold ${text} tabular-nums text-dream-sub`}>
                  {g.price.toLocaleString('zh-TW')}
                </span>
              )}
            </>
          )
          return (
            <li key={g.name} className="border-b" style={{ borderColor: `rgba(${glow},0.18)` }}>
              {interactive ? (
                <button onClick={() => onToggle(event.id, g.name)} aria-pressed={on}
                  className={`w-full flex items-center gap-3 text-left ${big ? 'py-3' : 'py-2'}`}>
                  {body}
                </button>
              ) : (
                <div className={`flex items-baseline justify-between gap-3 ${big ? 'py-3' : 'py-2'}`}>{body}</div>
              )}
            </li>
          )
        })}
      </ul>
      {interactive && (
        <p className={`mt-2.5 ${text} text-dream-sub`} aria-live="polite">
          {items.length
            ? <>想買 <b className="text-dream-ink">{items.length}</b> 項 · 合計 <b className="text-dream-ink tabular-nums">NT$ {total.toLocaleString('zh-TW')}</b>
                {unpriced > 0 && <span className="text-dream-faint">（另有 {unpriced} 項沒標價）</span>}</>
            : <span className="text-dream-faint">點品項勾「想買」，會幫你加總，現場模式也看得到。</span>}
        </p>
      )}
    </>
  )
}
