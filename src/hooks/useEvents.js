import { useCallback, useEffect, useState, startTransition } from 'react'
import bundled from '../data/events.json' with { type: 'json' }
import { SHEET_CSV_URL } from '../config.js'
import { parseCsvToEvents, mergeWithBundled, reconcileStableIds, sheetHasIdColumn } from '../utils/parseEvents.js'

const CACHE_KEY = 'bdtw-events-cache'
const CACHE_VERSION = 4          // 解析邏輯改了就 +1（Sheet 加欄免動：extras 走背景更新自動補上）
const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000  // 7 天，超過視為過期

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const { v, events, ts } = JSON.parse(raw)
    if (v !== CACHE_VERSION) return null
    if (!ts || Date.now() - ts > CACHE_MAX_AGE) return null
    if (Array.isArray(events) && events.length) return { events, ts }
  } catch {}
  return null
}

// 即時抓 Google Sheet（若有設定）：先用快取/內建秒開，背景再更新（stale-while-revalidate）。
export function useEvents() {
  const cached = SHEET_CSV_URL ? readCache() : null
  const [events, setEvents] = useState(cached?.events || bundled)
  // bundled | loading | sheet | cached | error
  const [source, setSource] = useState(
    !SHEET_CSV_URL ? 'bundled' : cached ? 'cached' : 'loading')
  const [updatedAt, setUpdatedAt] = useState(cached?.ts || null)

  // 回傳 Promise，下拉重新整理才知道什麼時候轉完。
  // alive 由呼叫端傳進來，元件卸載後就不要再 setState。
  const fetchSheet = useCallback((isAlive = () => true) => {
    if (!SHEET_CSV_URL) return Promise.resolve()
    setSource(prev => (prev === 'bundled' || prev === 'error' ? 'loading' : prev))
    return fetch(SHEET_CSV_URL, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text() })
      .then(text => {
        const parsed = parseCsvToEvents(text)
        if (!parsed.length) throw new Error('empty sheet')
        // Sheet 沒有 ID 欄時，先用標題把內建的永久鍵接回來，封面／心得／打卡才對得到同一場
        const keyed = reconcileStableIds(parsed, bundled, { hasIdColumn: sheetHasIdColumn(text) })
        const merged = mergeWithBundled(keyed, bundled)
        const ts = Date.now()
        if (!isAlive()) return
        // 背景更新不急：包成 transition，React 會切成小段慢慢換，不會卡住剛畫好的首屏。
        // 整棵樹沒有 memo，一次 setEvents 等於全站重畫，手機上是一格 200 ms 起跳的長任務。
        startTransition(() => { setEvents(merged); setSource('sheet'); setUpdatedAt(ts) })
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ v: CACHE_VERSION, events: merged, ts })) } catch {}
      })
      .catch((e) => {
        console.warn('[useEvents] 即時抓取失敗：', e.message)
        if (isAlive()) setSource(prev => (prev === 'cached' ? 'cached' : 'error'))
      })
  }, [])

  useEffect(() => {
    let alive = true
    fetchSheet(() => alive)
    // 頁面一直開著也要跟上 Sheet：緊急情報不能等使用者自己重新整理。
    // 只在看得到的時候抓（背景分頁不浪費流量），切回來時若超過 1 分鐘沒抓就馬上補一次。
    let last = Date.now()
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 60_000) return
      last = Date.now()
      fetchSheet(() => alive)
    }
    const timer = setInterval(refresh, 5 * 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [fetchSheet])

  return { events, source, updatedAt, retry: () => fetchSheet() }
}
