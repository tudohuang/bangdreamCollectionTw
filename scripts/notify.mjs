// 新宣布推播：抓 Sheet，跟上次的狀態比，有新場次（或新的購票連結）就推到 Discord／Telegram。
//   npm run notify            照設定推
//   npm run notify -- --dry   只印出來，不推、不寫狀態
//
// 設定全走環境變數，一個都沒設就只印出來：
//   DISCORD_WEBHOOK_URL                 Discord 頻道的 webhook
//   TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID  Telegram bot
//   SITE_ORIGIN                         連結用的網域（沒設就不附連結）
//   NOTIFY_STATE                        狀態檔路徑，預設 .notify-state.json
//
// 第一次跑（沒有狀態檔）只記下現況、不推任何東西 ——
// 不然一跑就把六十幾場全部當成「新宣布」轟炸整個頻道。
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchEvents } from '../src/server/publicFeed.js'
import { diffForNotify, formatNotice } from '../src/utils/notify.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dry = process.argv.includes('--dry')
const statePath = process.env.NOTIFY_STATE || join(root, '.notify-state.json')
const origin = (process.env.SITE_ORIGIN || '').replace(/\/$/, '')

const events = await fetchEvents()
const prev = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : null
const { notices, state } = diffForNotify(prev, events)

if (!prev) {
  console.log(`第一次跑：記下 ${Object.keys(state.events).length} 場的現況，這次不推。`)
  if (!dry) writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n')
  process.exit(0)
}

if (!notices.length) {
  console.log('沒有新東西。')
  if (!dry) writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n')
  process.exit(0)
}

const messages = notices.map(n => formatNotice(n, origin))
for (const m of messages) console.log('—'.repeat(20) + '\n' + m)

const discord = process.env.DISCORD_WEBHOOK_URL
const tgToken = process.env.TELEGRAM_BOT_TOKEN
const tgChat = process.env.TELEGRAM_CHAT_ID

if (dry || (!discord && !(tgToken && tgChat))) {
  console.log(dry ? '\n（--dry：沒有推、沒有寫狀態）' : '\n（沒有設定 webhook，只印出來；狀態照樣更新）')
  if (!dry) writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n')
  process.exit(0)
}

let failed = 0
for (const text of messages) {
  if (discord) {
    const r = await fetch(discord, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.slice(0, 1900) }),
    }).catch(() => null)
    if (!r?.ok) failed++
  }
  if (tgToken && tgChat) {
    const r = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: tgChat, text, disable_web_page_preview: false }),
    }).catch(() => null)
    if (!r?.ok) failed++
  }
}

// 推失敗就不更新狀態，下次再試 —— 寧可重推一次，也不要漏推
if (failed) {
  console.error(`有 ${failed} 則沒推成功，狀態不更新，下次會再試。`)
  process.exit(1)
}
writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n')
console.log(`推了 ${messages.length} 則。`)
