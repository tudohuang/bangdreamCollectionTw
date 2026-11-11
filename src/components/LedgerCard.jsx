import { useMemo, useState } from 'react'
import { ledgerSummary, ledgerYears, LEDGER_FIELDS, rowTotal } from '../utils/ledger.js'
import { cartOf } from '../utils/shopping.js'
import { pricesOf } from '../utils/archive.js'
import { formatMonthDay } from '../utils/share.js'
import { todayStr } from '../utils/datetime.js'
import LedgerRow from './LedgerRow.jsx'
import Icon from './Icon.jsx'

// 花費帳本：一年花了多少、花在哪。可以記的場次＝我有去 ∪ 我要去 ∪ 已經記過的。
export default function LedgerCard({ events, attended, plans }) {
  const thisYear = Number(todayStr().slice(0, 4))
  const years = useMemo(() => {
    const ys = new Set([thisYear, ...ledgerYears(plans.ledger, events)])
    for (const e of events) if ((attended.has(e.id) || plans.going.has(e.id)) && e.year) ys.add(Number(e.year))
    return [...ys].sort((a, b) => b - a)
  }, [events, attended, plans.ledger, plans.going, thisYear])
  const [year, setYear] = useState(thisYear)
  const [open, setOpen] = useState(null)

  const sum = useMemo(() => ledgerSummary(plans.ledger, events, year), [plans.ledger, events, year])
  const rows = useMemo(() => events
    .filter(e => Number(e.year) === year && (attended.has(e.id) || plans.going.has(e.id) || plans.ledger[e.id]))
    .sort((a, b) => String(b.startDate).localeCompare(String(a.startDate))),
  [events, year, attended, plans.going, plans.ledger])

  return (
    <div className="glass p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2.5 font-display font-bold text-[18px] text-dream-ink">
          <Icon n="wallet" className="text-bloom-rose" /> 花費帳本
        </h3>
        {years.length > 1 && (
          <select value={year} onChange={(e) => { setYear(Number(e.target.value)); setOpen(null) }}
            className="rounded-lg border border-dream-line bg-white/70 px-3 py-1.5 text-[16px] text-dream-ink dark:bg-white/[.06] dark:border-white/15">
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
      </div>

      <div className="mt-4 flex items-baseline gap-3">
        <span className="font-display font-extrabold text-[32px] leading-none text-dream-ink tabular-nums">
          NT$ {sum.total.toLocaleString('zh-TW')}
        </span>
        <span className="text-[15px] text-dream-sub">
          {year} 年{sum.shows ? ` · ${sum.shows} 場 · 平均 ${sum.avg.toLocaleString('zh-TW')}` : ''}
        </span>
      </div>

      {sum.total > 0 && (
        <ul className="mt-4 space-y-2">
          {LEDGER_FIELDS.filter(([k]) => sum.byField[k]).map(([k, label]) => (
            <li key={k} className="flex items-center gap-3 text-[15px]">
              <span className="w-10 shrink-0 text-dream-sub">{label}</span>
              <span className="flex-1 h-2.5 rounded-full bg-dream-line dark:bg-white/10 overflow-hidden">
                <span className="block h-full rounded-full bg-gradient-to-r from-bloom-pink to-bloom-violet"
                  style={{ width: `${(sum.byField[k] / sum.total) * 100}%` }} />
              </span>
              <span className="w-24 shrink-0 text-right tabular-nums text-dream-ink">{sum.byField[k].toLocaleString('zh-TW')}</span>
            </li>
          ))}
        </ul>
      )}

      {rows.length ? (
        <ul className="mt-5 border-t border-dream-line dark:border-white/10">
          {rows.map(e => {
            const row = plans.ledger[e.id]
            const t = rowTotal(row)
            const isOpen = open === e.id
            const price = pricesOf(e)
            const cart = cartOf(e, plans.shopping)
            return (
              <li key={e.id} className="border-b border-dream-line dark:border-white/10">
                <button onClick={() => setOpen(isOpen ? null : e.id)} aria-expanded={isOpen}
                  className="w-full flex items-center gap-3 py-3 text-left">
                  <span className="shrink-0 w-12 text-[14px] text-dream-faint tabular-nums">
                    {e.startDate ? formatMonthDay(e.startDate).replace(/^\d{4}\./, '') : '未定'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[16px] text-dream-ink">{e.title}</span>
                  <span className={`shrink-0 text-[15px] tabular-nums ${t ? 'font-bold text-dream-ink' : 'text-dream-faint'}`}>
                    {t ? t.toLocaleString('zh-TW') : '記一筆'}
                  </span>
                  <Icon n="chevron-down" className={`shrink-0 text-[11px] text-dream-faint transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="pb-4">
                    <LedgerRow eventId={e.id} row={row} onChange={plans.setSpend}
                      suggest={{
                        ticket: price?.tiers?.length === 1 ? price.low : undefined,
                        goods: cart.total || undefined,
                      }} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-4 text-[15px] text-dream-sub">
          {year} 年還沒有可以記帳的場次。標了「我有去」或「我要去」的場次會出現在這裡。
        </p>
      )}
      <p className="mt-3 text-[14px] text-dream-faint">只存在這台裝置，搬家時會一起帶走。</p>
    </div>
  )
}
