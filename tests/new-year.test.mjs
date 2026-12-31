import test from 'node:test'
import assert from 'node:assert/strict'
import { newYearState, countdownText, previewOffset, taipeiDate, finaleIndex, rotateIndex, wallRows, ROTATE_MS } from '../src/utils/newYear.js'

const at = (s) => Date.parse(s + '+08:00')

test('跨年只在 12/31 到 1/3 出現，照台灣時間', () => {
  assert.equal(newYearState(at('2026-12-30T23:59:59')), null)
  assert.equal(newYearState(at('2026-12-31T00:00:00')).phase, 'eve')
  const last = newYearState(at('2026-12-31T23:59:59'))
  assert.deepEqual([last.phase, last.year, last.left], ['eve', 2027, 1000])
  const first = newYearState(at('2027-01-01T00:00:00'))
  assert.deepEqual([first.phase, first.year], ['new', 2027])
  assert.equal(newYearState(at('2027-01-03T23:59:59')).phase, 'new')
  assert.equal(newYearState(at('2027-01-04T00:00:00')), null)
  assert.equal(newYearState(at('2027-12-31T12:00:00')).year, 2028)
})

test('倒數文字', () => {
  assert.equal(countdownText(6 * 3600_000 + 49 * 60_000), '6 小時 49 分 00 秒')
  assert.equal(countdownText(3600_000), '1 小時 00 分 00 秒')
  assert.equal(countdownText(49 * 60_000), '49 分 00 秒')
  assert.equal(countdownText(65_000), '1 分 05 秒')
  assert.equal(countdownText(2 * 3600_000 + 7000), '2 小時 00 分 07 秒')
  assert.equal(countdownText(9000), '9 秒')
})

test('預覽模式跳到對的時間，沒帶參數就是現在', () => {
  const now = at('2026-08-01T00:00:00')
  assert.equal(previewOffset('', now), 0)
  assert.equal(newYearState(now + previewOffset('?ny=last', now)).left, 65_000)
  assert.equal(taipeiDate(now + previewOffset('?ny=new', now)), '2027-01-01')
})

test('最後一分鐘：50 秒內每張封面都輪到，時間平均', () => {
  const n = 71, count = Array(n).fill(0)
  for (let left = 60_000; left > 10_000; left -= 10) count[finaleIndex(left, n)]++
  assert.ok(Math.min(...count) >= 70 && Math.max(...count) <= 71, `${Math.min(...count)}–${Math.max(...count)}`)
  assert.equal(finaleIndex(10_000, n), n - 1)
})

test('平常的輪播每張都會輪到', () => {
  const seen = new Set(Array.from({ length: 71 }, (_, i) => rotateIndex(1_798_000_000_000 + i * ROTATE_MS, 71)))
  assert.equal(seen.size, 71)
})

test('封面牆每張都在、照順序、排滿畫面不會裁太多', () => {
  const items = Array.from({ length: 71 }, (_, i) => ({ id: i, ratio: [0.7, 1.77, 0.75, 1][i % 4] }))
  for (const [w, h] of [[390, 844], [1400, 900], [1920, 1080]]) {
    const rows = wallRows(items, w, h)
    assert.deepEqual(rows.flat().map(i => i.id), items.map(i => i.id))
    const total = rows.reduce((s, r) => s + w / r.reduce((a, i) => a + i.ratio, 0), 0)
    assert.ok(total / h > 0.8 && total / h < 1.25, `${w}x${h} ${total / h}`)
  }
})
