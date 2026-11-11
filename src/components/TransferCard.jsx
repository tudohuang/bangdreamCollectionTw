import { useEffect, useMemo, useState } from 'react'
import { exportFull, importAny, restoreUrl } from '../utils/backup.js'
import { copyText } from '../utils/share.js'
import Icon from './Icon.jsx'

// 換手機搬家：我有去、我要去、帳本、購物清單整份帶走。
//
// 主要的路是 QR：舊手機秀出來，新手機用相機掃，打開的網址就帶著整份資料，
// 進來會先問一次才覆蓋。電腦或掃不了的時候，還是可以複製一段碼貼過去。
export default function TransferCard({ attended, plans, onReplaceAttended }) {
  const code = useMemo(() => exportFull({
    attended, going: plans.going, ledger: plans.ledger, shopping: plans.shopping,
  }), [attended, plans.going, plans.ledger, plans.shopping])
  const link = typeof location !== 'undefined' ? restoreUrl(location.origin, code) : ''

  const [showQr, setShowQr] = useState(false)
  const [svg, setSvg] = useState('')
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState(null)

  // QR 的套件只在按下去之後才載，不要讓每個人都下載一份
  useEffect(() => {
    if (!showQr || !link) return
    let alive = true
    import('qrcode')
      .then(({ default: QR }) => QR.toString(link, { type: 'svg', errorCorrectionLevel: 'L', margin: 1 }))
      .then(s => { if (alive) setSvg(s) })
      .catch(() => { if (alive) setStatus({ ok: false, text: '資料太多，QR 裝不下。改用下面的「複製搬家碼」。' }) })
    return () => { alive = false }
  }, [showQr, link])

  const copy = async (text, ok) => setStatus((await copyText(text))
    ? { ok: true, text: ok } : { ok: false, text: '複製失敗，請手動選取' })

  const restore = () => {
    const parsed = importAny(draft)
    if (!parsed) return setStatus({ ok: false, text: '這段不是有效的搬家碼' })
    onReplaceAttended(parsed.attended)
    plans.replaceAll(parsed)
    setDraft('')
    setStatus({ ok: true, text: `已還原 ${parsed.attended.size} 場紀錄` })
  }

  return (
    <div className="glass p-5 sm:p-6">
      <h3 className="flex items-center gap-2.5 font-display font-bold text-[18px] text-dream-ink">
        <Icon n="qrcode" className="text-bloom-sky" /> 換手機搬家
      </h3>
      <p className="text-[15px] text-dream-sub mt-1.5 leading-relaxed">
        這站沒有帳號，紀錄只存在這台裝置。用新手機的相機掃這個 QR，
        我有去、我要去、花費、購物清單會整份搬過去。
      </p>

      {code ? (
        <>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button onClick={() => setShowQr(v => !v)} className="btn-primary !h-11">
              <Icon n="qrcode" /> {showQr ? '收起 QR' : '顯示 QR'}
            </button>
            <button onClick={() => copy(link, '搬家連結已複製，在新手機打開')} className="btn-ghost !h-11">複製搬家連結</button>
            <button onClick={() => copy(code, '搬家碼已複製')} className="btn-ghost !h-11">複製搬家碼</button>
          </div>
          {showQr && svg && (
            <div className="mt-4 mx-auto w-full max-w-[280px] rounded-xl bg-white p-3"
              role="img" aria-label="搬家用的 QR code"
              dangerouslySetInnerHTML={{ __html: svg }} />
          )}
        </>
      ) : (
        <p className="mt-4 text-[15px] text-dream-faint">還沒有任何紀錄可以搬。</p>
      )}

      <label className="block mt-5 text-[14px] font-semibold text-dream-sub">貼上搬家碼還原（舊的備份碼也可以）</label>
      <div className="flex flex-col sm:flex-row gap-2 mt-1.5">
        <input value={draft} onChange={(e) => { setDraft(e.target.value); setStatus(null) }}
          placeholder="BDTW:v3:…" spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-dream-line bg-white/70 px-3 py-2 font-mono text-[16px] text-dream-ink placeholder:text-dream-faint dark:bg-white/[.06] dark:border-white/15" />
        <button onClick={restore} disabled={!draft.trim()} className="btn-primary shrink-0 !h-11 disabled:opacity-40">還原</button>
      </div>

      <p aria-live="polite" className={`text-[14px] mt-2.5 ${status ? (status.ok ? 'text-bloom-indigo' : 'text-bloom-rose') : 'text-dream-faint'}`}>
        {status ? status.text : '還原會整份取代這台裝置上的紀錄，不會合併。'}
      </p>
    </div>
  )
}

// 掃 QR 進來的人看到的確認框。不確認就不動任何東西
export function RestorePrompt({ code, plans, onReplaceAttended, onDone }) {
  const parsed = useMemo(() => importAny(code), [code])
  const [done, setDone] = useState(false)

  if (!parsed) {
    return (
      <div className="mb-6 rounded-2xl border border-bloom-rose/40 bg-bloom-rose/10 px-5 py-4 text-[15px] text-dream-ink">
        這個搬家連結看起來不完整，可能是複製時少了一段。
        <button onClick={onDone} className="ml-2 font-semibold text-bloom-indigo hover:underline">關閉</button>
      </div>
    )
  }
  if (done) {
    return (
      <div className="mb-6 rounded-2xl border border-bloom-indigo/30 bg-bloom-indigo/10 px-5 py-4 text-[15px] text-dream-ink">
        搬好了。<button onClick={onDone} className="ml-2 font-semibold text-bloom-indigo hover:underline">好</button>
      </div>
    )
  }

  const parts = [
    `${parsed.attended.size} 場我有去`,
    parsed.going && `${parsed.going.size} 場我要去`,
    parsed.ledger && Object.keys(parsed.ledger).length && `${Object.keys(parsed.ledger).length} 場的花費`,
    parsed.shopping && Object.keys(parsed.shopping).length && `${Object.keys(parsed.shopping).length} 場的購物清單`,
  ].filter(Boolean)

  return (
    <div className="mb-6 rounded-2xl border border-bloom-indigo/30 bg-bloom-indigo/10 px-5 py-4">
      <p className="text-[16px] text-dream-ink">
        要把這份紀錄搬進這台裝置嗎？裡面有 {parts.join('、')}。
      </p>
      <p className="mt-1 text-[14px] text-dream-sub">會整份取代這台裝置上現有的紀錄。</p>
      <div className="mt-3 flex gap-2.5">
        <button className="btn-primary !h-11" onClick={() => {
          onReplaceAttended(parsed.attended)
          plans.replaceAll(parsed)
          setDone(true)
        }}>搬進來</button>
        <button className="btn-ghost !h-11" onClick={onDone}>不要</button>
      </div>
    </div>
  )
}
