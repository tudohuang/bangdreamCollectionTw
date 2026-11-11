// git 歷史 → src/data/announced.json：每一場第一次被收錄的日子。
//   npm run announced
//
// 用途是「宣布到開演隔多久」。Sheet 沒有宣布日欄位，但 events.json 進了 git，
// 每一場第一次出現在哪個 commit，就是站長最晚在那天知道這場 —— 是個上限估計。
//
// 兩種要排除：
//   - 第一個 commit 裡就有的：那是整批匯入，日期是匯入日不是宣布日
//   - 第一次出現時活動已經辦完的：那是回填歷史
// 寫出來的只有「辦之前就被收錄」的那些。
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const FILE = 'src/data/events.json'
const OUT = join(root, 'src', 'data', 'announced.json')

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

// 舊到新。%cs = commit 日期（YYYY-MM-DD）
const commits = git('log', '--reverse', '--format=%H %cs', '--', FILE)
  .trim().split('\n').filter(Boolean).map(l => l.split(' '))

const first = new Map()
let baseline = null
for (const [hash, date] of commits) {
  let list
  try { list = JSON.parse(git('show', `${hash}:${FILE}`)) } catch { continue }
  if (!Array.isArray(list)) continue
  const ids = list.map(e => ({ key: e.stableId ?? e.number, start: e.startDate || '' }))
  if (!baseline) { baseline = new Set(ids.map(x => x.key)); continue }
  for (const { key, start } of ids) {
    if (baseline.has(key) || first.has(key)) continue
    first.set(key, { date, start })
  }
}

const out = {}
for (const [key, { date, start }] of [...first].sort((a, b) => a[0] - b[0])) {
  // 收錄時已經辦完（或日期未定、看不出來）的不算宣布
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start < date) continue
  out[key] = date
}

writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')
console.log(`announced.json：${Object.keys(out).length} 場有收錄日（掃了 ${commits.length} 個 commit）`)
