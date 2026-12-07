const SKILLS = [
  { id: 'sword', name: '剣技強化', branch: 'SWORD', description: '近接攻撃ダメージ +12%', icon: '⚔', max: 5 },
  { id: 'magic', name: '魔力増幅', branch: 'MAGIC', description: '魔法ダメージ +15%', icon: '✧', max: 5 },
  { id: 'guard', name: '守護の心得', branch: 'GUARD', description: '被ダメージ -8%', icon: '⬡', max: 5 },
]

export class SkillSystem {
  constructor({ container, onChange = () => {} }) {
    this.onChange = onChange
    this.skillPoints = 0
    this.levels = { sword: 0, magic: 0, guard: 0 }
    this.button = document.createElement('button')
    this.button.className = 'skill-toggle'
    this.button.type = 'button'
    this.button.textContent = 'スキル'
    this.panel = document.createElement('div')
    this.panel.className = 'skill-panel'
    this.card = document.createElement('section')
    this.card.className = 'skill-card'
    this.card.setAttribute('role', 'dialog')
    this.card.setAttribute('aria-modal', 'true')
    this.panel.append(this.card)
    container.append(this.button, this.panel)
    this.button.addEventListener('click', () => this.toggle())
    this.panel.addEventListener('pointerdown', (event) => { if (event.target === this.panel) this.close() })
    this.render()
  }

  get attackMultiplier() { return 1 + this.levels.sword * 0.12 }
  get magicMultiplier() { return 1 + this.levels.magic * 0.15 }
  get damageTakenMultiplier() { return Math.max(0.55, 1 - this.levels.guard * 0.08) }

  addPoints(amount = 1) {
    this.skillPoints += amount
    this.render()
    this.onChange()
  }

  load(data = {}) {
    this.skillPoints = Number.isFinite(data.skillPoints) ? Math.max(0, Math.floor(data.skillPoints)) : 0
    for (const id of ['sword', 'magic', 'guard']) this.levels[id] = Number.isFinite(data.levels?.[id]) ? Math.max(0, Math.min(5, Math.floor(data.levels[id]))) : 0
    this.render()
  }
  getSaveData() { return { skillPoints: this.skillPoints, levels: { ...this.levels } } }
  toggle() { this.panel.classList.toggle('open') }
  close() { this.panel.classList.remove('open') }

  learn(id) {
    const skill = SKILLS.find((entry) => entry.id === id)
    if (!skill || this.skillPoints < 1 || this.levels[id] >= skill.max) return
    this.skillPoints -= 1
    this.levels[id] += 1
    this.render()
    this.onChange()
  }

  render() {
    this.card.replaceChildren()
    const head = document.createElement('header')
    head.className = 'skill-head'
    const title = document.createElement('span')
    title.textContent = 'SKILL TREE / スキルツリー'
    const close = document.createElement('button')
    close.className = 'skill-close'
    close.type = 'button'
    close.textContent = '閉じる'
    close.addEventListener('click', () => this.close())
    head.append(title, close)

    const points = document.createElement('div')
    points.className = 'skill-points'
    points.textContent = '未使用スキルポイント：' + this.skillPoints

    const list = document.createElement('div')
    list.className = 'skill-list'
    for (const skill of SKILLS) {
      const level = this.levels[skill.id]
      const row = document.createElement('article')
      row.className = 'skill-entry'
      const icon = document.createElement('span')
      icon.className = 'skill-icon'
      icon.textContent = skill.icon
      const info = document.createElement('div')
      info.className = 'skill-info'
      const branch = document.createElement('small')
      branch.textContent = skill.branch
      const name = document.createElement('b')
      name.textContent = skill.name + '  Lv.' + level + '/' + skill.max
      const desc = document.createElement('p')
      desc.textContent = skill.description
      const track = document.createElement('div')
      track.className = 'skill-track'
      const fill = document.createElement('i')
      fill.style.width = (level / skill.max * 100) + '%'
      track.append(fill)
      info.append(branch, name, desc, track)
      const learn = document.createElement('button')
      learn.type = 'button'
      learn.textContent = level >= skill.max ? 'MAX' : '強化'
      learn.disabled = this.skillPoints < 1 || level >= skill.max
      learn.addEventListener('click', () => this.learn(skill.id))
      row.append(icon, info, learn)
      list.append(row)
    }
    const note = document.createElement('p')
    note.className = 'skill-note'
    note.textContent = 'レベルアップするたびにスキルポイントを1獲得。ポイントを使って能力を強化しよう。'
    this.card.append(head, points, list, note)
  }

  dispose() {
    this.button.remove()
    this.panel.remove()
  }
}
