const SAVE_KEY = 'magicTower.save.v1'

export class SaveSystem {
  load() {
    try {
      const value = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')
      if (!value || value.version !== 1) return null
      return value
    } catch (_) {
      return null
    }
  }

  save(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, version: 1, savedAt: Date.now() }))
      return true
    } catch (_) {
      return false
    }
  }

  clear() {
    try { localStorage.removeItem(SAVE_KEY); return true } catch (_) { return false }
  }
}
