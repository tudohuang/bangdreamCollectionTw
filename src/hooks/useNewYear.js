import { useEffect, useState } from 'react'
import { newYearState, nyNow } from '../utils/newYear.js'

// 平常日子回 null，而且一分鐘才看一次；12/31 要讀秒，每 0.2 秒對一次時，最後一分鐘再密一點
export function useNewYear() {
  const [state, setState] = useState(() => newYearState(nyNow()))
  const left = state?.phase === 'eve' ? state.left : Infinity
  const every = left < 62_000 ? 50 : left < Infinity ? 200 : 20_000
  useEffect(() => {
    const tick = () => setState(newYearState(nyNow()))
    const timer = setInterval(tick, every)
    // 分頁放在背景時計時器會變慢，切回來馬上對時
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [every])
  return state
}
