import { isUrgentLive, isUrgent } from './urgency.js'
// 推播要推什麼：跟上次的狀態比。純函式，scripts/notify.mjs 負責抓資料和送出去。
//
// 只推兩種，都是「錯過會後悔」的：
//   new     新宣布的場次
//   ticket  原本沒有購票連結、現在有了（通常代表開賣資訊出來了）
//   urgent  Sheet 的「緊急性」剛被改成「非常」（還沒結束的場次）
// 改場館、改日期這類異動不推 —— 那種事一天會改好幾次，推了就變噪音。

const snapshot = (e) => ({ title: e.title || '', start: e.startDate || '', ticket: e.ticketUrl || '', urgent: isUrgent(e) })
const ORDER = { urgent: 0, new: 1, ticket: 2 }

export function diffForNotify(prev, events = []) {
  const state = { updated: new Date().toISOString(), events: {} }
  for (const e of events) if (e?.id) state.events[e.id] = snapshot(e)
  if (!prev?.events) return { notices: [], state }

  const notices = []
  for (const e of events) {
    const before = prev.events[e.id]
    // 緊急最優先，而且一場只推一次：新場次一宣布就是緊急的，推「緊急」就好，不再另推「新宣布」
    if (!before?.urgent && isUrgentLive(e)) notices.push({ kind: 'urgent', event: e })
    else if (!before) notices.push({ kind: 'new', event: e })
    else if (!before.ticket && e.ticketUrl) notices.push({ kind: 'ticket', event: e })
  }
  // 緊急 → 新宣布 → 購票連結；同類照日期
  notices.sort((a, b) => (ORDER[a.kind] - ORDER[b.kind]) ||
    String(a.event.startDate || '9999').localeCompare(String(b.event.startDate || '9999')))
  return { notices, state }
}

const dateText = (e) => {
  if (!e.startDate) return '日期未定'
  return e.endDate && e.endDate !== e.startDate ? `${e.startDate} – ${e.endDate}` : e.startDate
}

export function formatNotice({ kind, event: e }, origin = '') {
  const head = kind === 'urgent' ? '緊急' : kind === 'new' ? '新宣布' : '購票連結出來了'
  const who = [...new Set([
    ...(e.relatedGroups || []).map(g => String(g).split('／')[0].trim()),
    ...(e.people || []),
  ])].filter(Boolean).join('、')
  return [
    `【${head}】${e.title || '未命名活動'}`,
    `${dateText(e)}${e.venue ? ` · ${e.venue}` : ''}`,
    who,
    e.ticketUrl && `購票：${e.ticketUrl}`,
    origin && `${origin}/e/${encodeURIComponent(e.id)}`,
  ].filter(Boolean).join('\n')
}
