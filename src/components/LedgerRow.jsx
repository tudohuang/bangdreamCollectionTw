import { useEffect, useState } from 'react'
import { LEDGER_FIELDS, rowTotal } from '../utils/ledger.js'

// 一場的花費：五格數字。離開輸入框才存，打字途中不會一直改資料。
// 字級 16px：iOS 對小於 16px 的輸入框會自動放大畫面，很煩。
export default function LedgerRow({ eventId, row = {}, onChange, suggest = {} }) {
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {LEDGER_FIELDS.map(([field, label]) => (
          <AmountInput key={field} label={label} value={row[field]}
            hint={suggest[field]}
            onCommit={(raw) => onChange(eventId, field, raw)} />
        ))}
      </div>
      <p className="mt-2.5 text-[15px] text-dream-sub">
        這場合計 <b className="text-dream-ink tabular-nums">NT$ {rowTotal(row).toLocaleString('zh-TW')}</b>
      </p>
    </div>
  )
}

function AmountInput({ label, value, hint, onCommit }) {
  const [draft, setDraft] = useState(value != null ? String(value) : '')
  // 外面的值變了（例如還原備份）要跟上
  useEffect(() => { setDraft(value != null ? String(value) : '') }, [value])

  return (
    <label className="block">
      <span className="block text-[14px] font-semibold text-dream-sub mb-1">{label}</span>
      <input inputMode="numeric" value={draft}
        placeholder={hint ? String(hint) : '0'}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => onCommit(draft)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
        className="w-full rounded-lg border border-dream-line bg-white/70 px-3 py-2 text-[16px] tabular-nums text-dream-ink placeholder:text-dream-faint dark:bg-white/[.06] dark:border-white/15" />
      {hint != null && !draft && (
        <button type="button" onClick={() => { setDraft(String(hint)); onCommit(String(hint)) }}
          className="mt-1 text-[14px] text-bloom-indigo hover:underline">
          帶入 {Number(hint).toLocaleString('zh-TW')}
        </button>
      )}
    </label>
  )
}
