const DROP_TABLE = [
  { name: '回廊の薬草', icon: '🌿', rarity: 'COMMON' },
  { name: '魔力の結晶', icon: '💎', rarity: 'RARE' },
  { name: '守護者の欠片', icon: '🔷', rarity: 'EPIC' },
  { name: '古びた護符', icon: '📜', rarity: 'RARE' },
  { name: '石守の紋章', icon: '🛡️', rarity: 'LEGEND' },
]

export class InventorySystem {
  constructor({ container, onUse = () => {}, onChange = () => {} }) {
    this.items = []
    this.onUse = onUse
    this.onChange = onChange
    this.container = container
    this.button = document.createElement('button')
    this.button.className = 'inventory-toggle'
    this.button.type = 'button'
    this.button.textContent = '所持品  I'
    this.panel = document.createElement('div')
    this.panel.className = 'inventory-panel'
    const card = document.createElement('section')
    card.className = 'inventory-card'
    card.setAttribute('role', 'dialog')
    card.setAttribute('aria-modal', 'true')
    const header = document.createElement('header')
    header.className = 'inventory-head'
    const title = document.createElement('span')
    title.textContent = 'INVENTORY'
    const close = document.createElement('button')
    close.className = 'inventory-close'
    close.type = 'button'
    close.textContent = '閉じる'
    header.append(title, close)
    this.grid = document.createElement('div')
    this.grid.className = 'inventory-grid'
    const note = document.createElement('p')
    note.className = 'inventory-note'
    note.textContent = '敵を倒すと素材やアイテムを獲得できます。Iキーでも開閉できます。'
    card.append(header, this.grid, note)
    this.panel.append(card)
    container.append(this.button, this.panel)
    this.button.addEventListener('click', () => this.toggle())
    close.addEventListener('click', () => this.close())
    this.panel.addEventListener('pointerdown', (event) => { if (event.target === this.panel) this.close() })
    this.onKey = (event) => { if (event.code === 'KeyI' && !event.repeat) this.toggle() }
    window.addEventListener('keydown', this.onKey)
    this.render()
  }

  addDrop(source = 'enemy') {
    const pool = source === 'boss' ? [DROP_TABLE[2], DROP_TABLE[4], DROP_TABLE[3]] : DROP_TABLE.slice(0, 4)
    const item = pool[Math.floor(Math.random() * pool.length)]
    const found = this.items.find((entry) => entry.name === item.name)
    if (found) found.count += 1
    else this.items.push({ ...item, count: 1 })
    this.render()
    this.onChange()
    return item
  }

  load(items = []) {
    const allowed = new Set(DROP_TABLE.map((entry) => entry.name))
    this.items = Array.isArray(items) ? items.filter((item) => allowed.has(item.name) && Number.isFinite(item.count) && item.count > 0).map((item) => ({ ...DROP_TABLE.find((entry) => entry.name === item.name), count: Math.floor(item.count) })) : []
    this.render()
  }

  getSaveData() { return this.items.map(({ name, count }) => ({ name, count })) }

  consume(name) {
    const item = this.items.find((entry) => entry.name === name)
    if (!item || item.count < 1) return false
    item.count -= 1
    if (item.count <= 0) this.items = this.items.filter((entry) => entry !== item)
    this.render()
    this.onChange()
    return true
  }

  toggle() { this.panel.classList.toggle('open') }
  close() { this.panel.classList.remove('open') }

  render() {
    this.grid.replaceChildren()
    if (!this.items.length) {
      const empty = document.createElement('div')
      empty.className = 'inventory-empty'
      empty.textContent = 'まだアイテムを持っていません'
      this.grid.append(empty)
      return
    }
    for (const item of this.items) {
      const slot = document.createElement('div')
      slot.className = 'inventory-slot'
      const icon = document.createElement('span')
      icon.className = 'item-icon'
      icon.textContent = item.icon
      const name = document.createElement('b')
      name.textContent = item.name
      const count = document.createElement('small')
      count.textContent = item.rarity + ' · ×' + item.count
      slot.append(icon, name, count)
      if (item.name === '回廊の薬草' || item.name === '魔力の結晶') {
        const use = document.createElement('button')
        use.type = 'button'
        use.className = 'inventory-use'
        use.textContent = '使う'
        use.addEventListener('click', () => this.onUse(item.name))
        slot.append(use)
      }
      this.grid.append(slot)
    }
  }

  dispose() {
    window.removeEventListener('keydown', this.onKey)
    this.button.remove()
    this.panel.remove()
  }
}
