const GEAR = {
  weapon: [
    { id: 'starter-blade', name: '訓練用の剣', icon: '🗡️', attack: 0, description: '攻撃力 +0（初期装備）' },
    { id: 'rune-sword', name: '青紋の剣', icon: '⚔️', attack: 0.25, description: '攻撃力 +25%' },
    { id: 'guardian-edge', name: '守護者の大剣', icon: '🔱', attack: 0.5, description: '攻撃力 +50%' },
  ],
  armor: [
    { id: 'traveler-coat', name: '旅人の服', icon: '🥋', defense: 0, description: '防御力 +0（初期装備）' },
    { id: 'stone-armor', name: '石守の胸当て', icon: '🛡️', defense: 0.2, description: '被ダメージ -20%' },
    { id: 'guardian-plate', name: '守護者の鎧', icon: '🦾', defense: 0.35, description: '被ダメージ -35%' },
  ],
}

export class EquipmentSystem {
  constructor({ container, onChange = () => {} }) {
    this.onChange = onChange
    this.equipped = { weapon: GEAR.weapon[0], armor: GEAR.armor[0] }
    this.attackMultiplier = 1
    this.damageTakenMultiplier = 1
    this.button = document.createElement('button')
    this.button.className = 'equipment-toggle'
    this.button.type = 'button'
    this.button.textContent = '装備・能力'
    this.panel = document.createElement('div')
    this.panel.className = 'equipment-panel'
    this.card = document.createElement('section')
    this.card.className = 'equipment-card'
    this.card.setAttribute('role', 'dialog')
    this.card.setAttribute('aria-modal', 'true')
    this.panel.append(this.card)
    container.append(this.button, this.panel)
    this.button.addEventListener('click', () => this.toggle())
    this.panel.addEventListener('pointerdown', (event) => { if (event.target === this.panel) this.close() })
    this.render()
  }
  load(data = {}) {
    for (const type of ['weapon', 'armor']) {
      const found = GEAR[type].find((item) => item.id === data[type])
      if (found) this.equipped[type] = found
    }
    this.attackMultiplier = 1 + this.equipped.weapon.attack
    this.damageTakenMultiplier = 1 - this.equipped.armor.defense
    this.render()
  }
  getSaveData() { return { weapon: this.equipped.weapon.id, armor: this.equipped.armor.id } }
  toggle() { this.panel.classList.toggle('open') }
  close() { this.panel.classList.remove('open') }
  render() {
    const attack = Math.round((this.attackMultiplier - 1) * 100)
    const defense = Math.round((1 - this.damageTakenMultiplier) * 100)
    this.card.replaceChildren()
    const head = document.createElement('header'); head.className = 'equipment-head'
    const title = document.createElement('span'); title.textContent = 'EQUIPMENT & STATUS'
    const close = document.createElement('button'); close.className = 'equipment-close'; close.type = 'button'; close.textContent = '閉じる'; close.addEventListener('click', () => this.close())
    head.append(title, close)
    const stats = document.createElement('div'); stats.className = 'equipment-stats'
    for (const entry of [['攻撃力', '+' + attack + '%'], ['被ダメージ軽減', defense + '%'], ['装備枠', '2 / 2']]) {
      const box = document.createElement('div'); box.className = 'equipment-stat'
      const name = document.createElement('span'); name.textContent = entry[0]
      const value = document.createElement('b'); value.textContent = entry[1]
      box.append(name, value); stats.append(box)
    }
    const slots = document.createElement('div'); slots.className = 'equipment-slots'
    for (const type of ['weapon', 'armor']) {
      const slot = document.createElement('section'); slot.className = 'equipment-slot'
      const heading = document.createElement('h3'); heading.textContent = type === 'weapon' ? 'WEAPON / 武器' : 'ARMOR / 防具'; slot.append(heading)
      for (const item of GEAR[type]) {
        const row = document.createElement('div'); row.className = 'equipment-item'
        const icon = document.createElement('span'); icon.className = 'gear-icon'; icon.textContent = item.icon
        const info = document.createElement('span'); const name = document.createElement('b'); name.textContent = item.name
        const desc = document.createElement('small'); desc.textContent = item.description; info.append(name, desc)
        const equip = document.createElement('button'); equip.type = 'button'; equip.textContent = this.equipped[type].id === item.id ? '装備中' : '装備する'; equip.disabled = this.equipped[type].id === item.id
        equip.addEventListener('click', () => this.equip(type, item.id))
        row.append(icon, info, equip); slot.append(row)
      }
      slots.append(slot)
    }
    this.card.append(head, stats, slots)
  }
  equip(type, id) {
    const item = GEAR[type].find((entry) => entry.id === id); if (!item) return
    this.equipped[type] = item
    this.attackMultiplier = 1 + this.equipped.weapon.attack
    this.damageTakenMultiplier = 1 - this.equipped.armor.defense
    this.render()
    this.onChange()
  }
  dispose() { this.button.remove(); this.panel.remove() }
}
