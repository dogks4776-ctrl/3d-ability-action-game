const QUESTS = [
  { id: 'slayer', title: '回廊の掃討', detail: '魔物を3体倒す', goal: 3, rewardGold: 80, rewardXp: 60, unit: '体' },
  { id: 'apprentice', title: '魔力の鍛錬', detail: '火球を5回放つ', goal: 5, rewardGold: 100, rewardXp: 80, unit: '回' },
  { id: 'guardian', title: '守護者討伐', detail: '石守の巨兵を倒す', goal: 1, rewardGold: 250, rewardXp: 250, unit: '体' },
]

export class QuestSystem {
  constructor({ container, onClaim = () => {}, onChange = () => {} }) {
    this.onClaim = onClaim
    this.onChange = onChange
    this.progress = Object.fromEntries(QUESTS.map((q) => [q.id, 0]))
    this.claimed = []
    this.button = document.createElement('button')
    this.button.className = 'quest-toggle'
    this.button.type = 'button'
    this.button.textContent = 'クエスト'
    this.panel = document.createElement('div')
    this.panel.className = 'quest-panel'
    this.card = document.createElement('section')
    this.card.className = 'quest-card'
    this.card.setAttribute('role', 'dialog')
    this.card.setAttribute('aria-modal', 'true')
    this.panel.append(this.card)
    container.append(this.button, this.panel)
    this.button.addEventListener('click', () => this.toggle())
    this.panel.addEventListener('pointerdown', (event) => { if (event.target === this.panel) this.close() })
    this.render()
  }

  load(data = {}) {
    for (const quest of QUESTS) {
      const value = Number(data.progress?.[quest.id])
      this.progress[quest.id] = Number.isFinite(value) ? Math.max(0, Math.min(quest.goal, Math.floor(value))) : 0
    }
    this.claimed = Array.isArray(data.claimed) ? data.claimed.filter((id) => QUESTS.some((q) => q.id === id)) : []
    this.render()
  }

  getSaveData() { return { progress: { ...this.progress }, claimed: [...this.claimed] } }

  advance(id, amount = 1) {
    const quest = QUESTS.find((q) => q.id === id)
    if (!quest || this.claimed.includes(id)) return
    const before = this.progress[id]
    this.progress[id] = Math.min(quest.goal, before + amount)
    if (this.progress[id] !== before) {
      this.render()
      this.onChange()
    }
  }

  claim(id) {
    const quest = QUESTS.find((q) => q.id === id)
    if (!quest || this.claimed.includes(id) || this.progress[id] < quest.goal) return
    this.claimed.push(id)
    this.render()
    this.onChange()
    this.onClaim({ gold: quest.rewardGold, xp: quest.rewardXp, title: quest.title })
  }

  toggle() { this.panel.classList.toggle('open') }
  close() { this.panel.classList.remove('open') }

  render() {
    this.card.replaceChildren()
    const header = document.createElement('header')
    header.className = 'quest-head'
    const title = document.createElement('b')
    title.textContent = 'QUEST BOARD / 依頼一覧'
    const close = document.createElement('button')
    close.type = 'button'
    close.textContent = '閉じる'
    close.addEventListener('click', () => this.close())
    header.append(title, close)
    const list = document.createElement('div')
    list.className = 'quest-list'
    for (const quest of QUESTS) {
      const done = this.progress[quest.id] >= quest.goal
      const claimed = this.claimed.includes(quest.id)
      const row = document.createElement('article')
      row.className = 'quest-entry' + (claimed ? ' claimed' : done ? ' ready' : '')
      const name = document.createElement('b')
      name.textContent = quest.title
      const detail = document.createElement('p')
      detail.textContent = quest.detail
      const track = document.createElement('div')
      track.className = 'quest-track'
      const fill = document.createElement('i')
      fill.style.width = (this.progress[quest.id] / quest.goal * 100) + '%'
      track.append(fill)
      const footer = document.createElement('div')
      footer.className = 'quest-footer'
      const progress = document.createElement('span')
      progress.textContent = claimed ? '報酬受取済み' : this.progress[quest.id] + ' / ' + quest.goal + quest.unit
      const reward = document.createElement('small')
      reward.textContent = quest.rewardGold + ' G · EXP ' + quest.rewardXp
      footer.append(progress, reward)
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = claimed ? '達成済み' : done ? '報酬を受け取る' : '進行中'
      button.disabled = !done || claimed
      button.addEventListener('click', () => this.claim(quest.id))
      row.append(name, detail, track, footer, button)
      list.append(row)
    }
    const note = document.createElement('p')
    note.className = 'quest-note'
    note.textContent = '依頼の進行状況と受け取り状態は自動保存されます。'
    this.card.append(header, list, note)
  }

  dispose() { this.button.remove(); this.panel.remove() }
}
