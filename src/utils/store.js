// 本機存的個人資料：我要去、購物清單、花費帳本。
//
// 跟「我有去」同一個原則：沒有帳號，資料只活在這台裝置的瀏覽器裡。
// 所以每一次讀寫都包 try —— 無痕視窗、被清掉的網站資料、Safari 的配額，
// 任何一種都不該讓頁面壞掉，最多就是記不住。

export function readJson(key, fallback) {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
    if (raw == null) return fallback
    const v = JSON.parse(raw)
    return v ?? fallback
  } catch {
    return fallback
  }
}

export function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}

