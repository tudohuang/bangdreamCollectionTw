import { useCallback, useMemo, useState } from 'react'
import { getGoing, saveGoing } from '../utils/going.js'
import { getShopping, saveShopping, toggleItem } from '../utils/shopping.js'
import { getLedger, saveLedger, setAmount } from '../utils/ledger.js'
import { tap } from '../utils/haptics.js'

// 個人的計畫層：我要去、購物清單、花費帳本。
//
// 跟「我有去」一樣放在 App 最上層，因為好幾頁都要讀寫同一份
// （活動頁標我要去、首頁倒數、現場模式看清單、我的頁記帳）。
// 包成一個物件往下傳，不然每一頁要多收六個 props。
export function usePlans() {
  const [going, setGoing] = useState(getGoing)
  const [shopping, setShopping] = useState(getShopping)
  const [ledger, setLedger] = useState(getLedger)

  const toggleGoing = useCallback((id) => {
    tap()
    setGoing(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      saveGoing(next)
      return next
    })
  }, [])

  const toggleShop = useCallback((eventId, name) => {
    setShopping(prev => {
      const next = toggleItem(prev, eventId, name)
      saveShopping(next)
      return next
    })
  }, [])

  const setSpend = useCallback((eventId, field, raw) => {
    setLedger(prev => {
      const next = setAmount(prev, eventId, field, raw)
      saveLedger(next)
      return next
    })
  }, [])

  // 搬家還原：帶了哪一份就整份取代哪一份；沒帶的（null）不動
  const replaceAll = useCallback(({ going: g, shopping: s, ledger: l }) => {
    if (g) { saveGoing(g); setGoing(new Set(g)) }
    if (s) { saveShopping(s); setShopping(s) }
    if (l) { saveLedger(l); setLedger(l) }
  }, [])

  return useMemo(() => ({
    going, shopping, ledger, toggleGoing, toggleShop, setSpend, replaceAll,
  }), [going, shopping, ledger, toggleGoing, toggleShop, setSpend, replaceAll])
}

// 測試與伺服器 render 用：什麼都沒有、按了也不會壞
export const EMPTY_PLANS = {
  going: new Set(), shopping: {}, ledger: {},
  toggleGoing() {}, toggleShop() {}, setSpend() {}, replaceAll() {},
}
