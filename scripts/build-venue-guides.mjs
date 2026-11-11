// content/venues/*.md → src/data/venueGuides.json：場館攻略。
//   npm run venues   （npm run build 也會自動跑）
//
// 攻略是「場館」的屬性不是「場次」的：TICC 的寄物櫃在哪，寫一次之後
// 每一場在 TICC 的活動都用得到。所以一個場館一個檔，不寫在 Sheet 的每一列。
//
// 檔名隨意（建議用場館名），真正對位靠 front matter 的「場館」，
// 跟 Sheet 地點欄用同一套正規化（venueKey），寫「台北國際會議中心」或「TICC」
// 只要對得上其中一種寫法就行。
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseFrontMatter, parseSections } from '../src/utils/markdown.js'
import { venueKey } from '../src/utils/venues.js'
import { GUIDE_SECTIONS } from '../src/utils/venueGuide.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = join(root, 'content', 'venues')
const out = join(root, 'src', 'data', 'venueGuides.json')

const guides = {}
const problems = []

if (existsSync(dir)) {
  for (const file of readdirSync(dir).filter(f => f.endsWith('.md')).sort()) {
    if (file.toLowerCase() === 'readme.md' || file.startsWith('_')) continue
    const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n')
    const { meta, body } = parseFrontMatter(text)
    const names = String(meta['場館'] || meta.venue || '').split(/[、,，|]/).map(s => s.trim()).filter(Boolean)
    if (!names.length) { problems.push(`${file}：沒有寫「場館」`); continue }
    const { intro, sections } = parseSections(body)
    const guide = { names, updated: meta['更新'] || meta.updated || '', intro }
    for (const [field, keys] of GUIDE_SECTIONS) {
      const v = keys.map(k => sections[k]).find(x => x && x.trim())
      if (v) guide[field] = v.trim()
    }
    const filled = GUIDE_SECTIONS.some(([f]) => guide[f]) || intro
    if (!filled) continue          // 只有標頭的空殼不要寫出去
    for (const n of names) {
      const k = venueKey(n)
      if (k) guides[k] = guide
    }
  }
}

writeFileSync(out, JSON.stringify(guides, null, 2) + '\n')
console.log(`場館攻略 ${new Set(Object.values(guides)).size} 個`)
for (const p of problems) console.log(`  ⚠ ${p}`)
