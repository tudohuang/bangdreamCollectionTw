// 推播要推什麼：跟上次的狀態比。純函式，scripts/notify.mjs 負責抓資料和送出去。
//
// 只推兩種，都是「錯過會後悔」的：
//   new     新宣布的場次
//   ticket  原本沒有購票連結、現在有了（通常代表開賣資訊出來了）
// 改場館、改日期這類異動不推 —— 那種事一天會改好幾次，推了就變噪音。

const snapshot = (e) => ({ title: e.title || '', start: e.startDate || '', ticket: e.ticketUrl || '' })

export function diffForNotify(prev, events = []) {
  const state = { updated: new Date().toISOString(), events: {} }
  for (const e of events) if (e?.id) state.events[e.id] = snapshot(e)
  if (!prev?.events) return { notices: [], state }

  const notices = []
  for (const e of events) {
    const before = prev.events[e.id]
    if (!before) notices.push({ kind: 'new', event: e })
    else if (!before.ticket && e.ticketUrl) notices.push({ kind: 'ticket', event: e })
  }
  // 新宣布先、購票連結後；同類照日期
  notices.sort((a, b) => (a.kind === b.kind
    ? String(a.event.startDate || '9999').localeCompare(String(b.event.startDate || '9999'))
    : a.kind === 'new' ? -1 : 1))
  return { notices, state }
}

const dateText = (e) => {
  if (!e.startDate) return '日期未定'
  return e.endDate && e.endDate !== e.startDate ? `${e.startDate} – ${e.endDate}` : e.startDate
}

export function formatNotice({ kind, event: e }, origin = '') {
  const head = kind === 'new' ? '新宣布' : '購票連結出來了'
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
