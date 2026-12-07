import * as THREE from 'three'
import { InventorySystem } from './InventorySystem.js'
import { EquipmentSystem } from './EquipmentSystem.js'
import { SkillSystem } from './SkillSystem.js'
import { SaveSystem } from './SaveSystem.js'
import { QuestSystem } from './QuestSystem.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const mat = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })

export class BattleSystem {
  constructor({ scene, player, container, canvas }) {
    this.scene = scene
    this.player = player
    this.container = container
    this.canvas = canvas
    this.hp = 100
    this.maxHp = 100
    this.mana = 100
    this.maxMana = 100
    this.enemies = []
    this.projectiles = []
    this.effects = []
    this.attackCooldown = 0
    this.comboStep = 0
    this.comboTimer = 0
    this.spellCooldown = 0
    this.damageFlash = 0
    this.elapsed = 0
    this.boss = null
    this.bossSpawned = false
    this.level = 1
    this.xp = 0
    this.xpToNext = 100
    this.gold = 0
    this.floorCleared = false
    this.respawnInvulnerability = 0
    this.saveSystem = new SaveSystem()
    this.saveClock = 0
    const saveAfterChange = () => this._saveProgress()
    this.inventory = new InventorySystem({ container, onUse: (name) => this.useItem(name), onChange: saveAfterChange })
    this.equipment = new EquipmentSystem({ container, onChange: saveAfterChange })
    this.skills = new SkillSystem({ container, onChange: saveAfterChange })
    this.quests = new QuestSystem({
      container,
      onChange: saveAfterChange,
      onClaim: ({ gold, xp, title }) => {
        this._grantRewards(xp, gold)
        this._say('依頼達成：' + title + '！報酬を獲得')
      },
    })
    const saved = this.saveSystem.load()
    if (saved) {
      this.level = Math.max(1, Math.floor(Number(saved.level) || 1))
      this.xp = Math.max(0, Number(saved.xp) || 0)
      this.xpToNext = Math.max(100, Number(saved.xpToNext) || Math.floor(100 * Math.pow(this.level, 1.35)))
      this.gold = Math.max(0, Math.floor(Number(saved.gold) || 0))
      this.maxHp = Math.max(100, Number(saved.maxHp) || 100)
      this.maxMana = Math.max(100, Number(saved.maxMana) || 100)
      this.hp = clamp(Number(saved.hp) || this.maxHp, 1, this.maxHp)
      this.mana = clamp(Number(saved.mana) || this.maxMana, 0, this.maxMana)
      this.inventory.load(saved.inventory)
      this.equipment.load(saved.equipment)
      this.skills.load(saved.skills)
      this.quests.load(saved.quests)
    }
    this._buildHUD()
    this._updateBars()
    this._onPageHide = () => this._saveProgress()
    window.addEventListener('pagehide', this._onPageHide)
    this._spawnEnemy(new THREE.Vector3(0, 0, -11))
    this._spawnEnemy(new THREE.Vector3(7, 0, -16))
    this._spawnEnemy(new THREE.Vector3(-8, 0, -19))
    this._onKey = (e) => {
      if (e.repeat) return
      if (e.code === 'KeyJ') this.melee()
      if (e.code === 'KeyK') this.castSpell()
    }
    this._onPointer = (e) => {
      if (e.button === 0 && e.pointerType === 'mouse') this.melee()
    }
    window.addEventListener('keydown', this._onKey)
    this.canvas.addEventListener('pointerdown', this._onPointer)
  }

  _buildHUD() {
    const hud = document.createElement('div')
    hud.className = 'battle-hud'
    hud.innerHTML = `
      <div class="battle-top"><div class="battle-floor">魔法の塔 <b>1F</b><small>忘れられた石造回廊</small></div><div class="battle-enemy-count">魔物 <b class="enemy-count">3</b></div></div>
      <div class="progress-panel"><div class="progress-line"><b class="level-value">Lv.1</b><span class="gold-value">0 G</span></div><div class="xp-track"><i class="xp-fill"></i></div><div class="xp-label"><span>EXP</span><span class="xp-value">0 / 100</span></div></div>
      <div class="clear-overlay"><div class="clear-card"><div class="clear-kicker">FLOOR 1 COMPLETE</div><h2>階層クリア！</h2><p>石守の巨兵を撃破した！</p><div class="clear-rewards"><span>獲得 EXP <b class="clear-xp">+250</b></span><span>獲得 GOLD <b class="clear-gold">+100 G</b></span></div><button class="clear-continue">報酬を受け取る</button></div></div>
      <div class="boss-status"><div class="boss-title">FLOOR GUARDIAN <b>石守の巨兵</b></div><div class="boss-bar"><i class="boss-fill"></i></div></div>
      <div class="battle-status"><div class="battle-bar-label">HP <b class="hp-value">100</b></div><div class="battle-bar"><i class="hp-fill"></i></div><div class="battle-bar-label mana-label">MP <b class="mp-value">100</b></div><div class="battle-bar mana"><i class="mp-fill"></i></div></div>
      <div class="battle-center"><span class="battle-crosshair">✦</span><span class="battle-target"></span></div><div class="hit-confirm" aria-hidden="true">✦</div>
      <div class="battle-combo" aria-live="polite"></div><div class="battle-controls"><button class="battle-action melee-btn">連撃 <small>J</small></button><button class="battle-action spell-btn">火球 <small>K</small></button><button class="battle-action view-btn">TPS / FPS <small>V</small></button></div>
      <div class="battle-message" aria-live="polite">魔物をすべて倒せ！</div>
    `
    this.container.appendChild(hud)
    this.hud = hud
    this.hpFill = hud.querySelector('.hp-fill')
    this.mpFill = hud.querySelector('.mp-fill')
    this.hpValue = hud.querySelector('.hp-value')
    this.mpValue = hud.querySelector('.mp-value')
    this.enemyCount = hud.querySelector('.enemy-count')
    this.message = hud.querySelector('.battle-message')
    this.bossStatus = hud.querySelector('.boss-status')
    this.bossFill = hud.querySelector('.boss-fill')
    this.levelValue = hud.querySelector('.level-value')
    this.goldValue = hud.querySelector('.gold-value')
    this.xpFill = hud.querySelector('.xp-fill')
    this.xpValue = hud.querySelector('.xp-value')
    this.clearOverlay = hud.querySelector('.clear-overlay')
    hud.querySelector('.clear-continue').addEventListener('click', () => {
      this.clearOverlay.classList.remove('show')
      this._say('報酬を受け取った！次の階層は開発中')
    })
    this._updateProgress()
    const bindTouchAction = (selector, action) => {
      const button = hud.querySelector(selector)
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        e.stopPropagation()
        try { button.setPointerCapture(e.pointerId) } catch (_) {}
        button.classList.add('pressed')
        action()
      })
      const release = () => button.classList.remove('pressed')
      button.addEventListener('pointerup', release)
      button.addEventListener('pointercancel', release)
      button.addEventListener('lostpointercapture', release)
    }
    bindTouchAction('.melee-btn', () => this.melee())
    bindTouchAction('.spell-btn', () => this.castSpell())
    bindTouchAction('.view-btn', () => this.onToggleView?.())
  }

  _spawnEnemy(position) {
    const root = new THREE.Group()
    root.position.copy(position)
    const stone = mat(0x333846, 0.82, 0.12)
    const dark = mat(0x171c2a, 0.9)
    const glow = new THREE.MeshStandardMaterial({ color: 0x75eaff, emissive: 0x28bce8, emissiveIntensity: 3, roughness: 0.25 })
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.62), stone)
    torso.position.y = 1.55
    torso.castShadow = true
    root.add(torso)
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), dark)
    head.position.y = 2.55
    head.castShadow = true
    root.add(head)
    for (const x of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), glow)
      eye.position.set(x, 2.59, -0.405)
      root.add(eye)
    }
    const arms = []
    for (const x of [-0.72, 0.72]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.05, 0.38), stone)
      arm.position.set(x, 1.58, 0)
      arm.rotation.z = x < 0 ? -0.12 : 0.12
      arm.castShadow = true
      root.add(arm)
      arms.push(arm)
      const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), dark)
      hand.position.set(x, 0.98, 0)
      root.add(hand)
    }
    for (const x of [-0.3, 0.3]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.8, 0.42), dark)
      leg.position.set(x, 0.42, 0)
      leg.castShadow = true
      root.add(leg)
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.035, 8, 32), glow)
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.06
    root.add(ring)

    // 頭上に浮かぶ敵HPゲージ。カメラ方向へ向ける。
    const healthGroup = new THREE.Group()
    healthGroup.position.set(0, 3.25, 0)
    const barBack = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.13), new THREE.MeshBasicMaterial({ color: 0x171923, side: THREE.DoubleSide }))
    healthGroup.add(barBack)
    const healthFill = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.065), new THREE.MeshBasicMaterial({ color: 0xff6878, side: THREE.DoubleSide }))
    healthFill.position.z = 0.012
    healthGroup.add(healthFill)
    root.add(healthGroup)

    this.scene.add(root)
    const emissiveMaterials = []
    root.traverse((o) => {
      if (o.isMesh && o.material?.emissive) emissiveMaterials.push({ material: o.material, color: o.material.emissive.getHex(), intensity: o.material.emissiveIntensity })
    })
    this.enemies.push({ root, torso, arms, healthGroup, healthFill, emissiveMaterials, hitFlash: 0, hitReact: 0, knockback: new THREE.Vector3(), stun: 0, hp: 100, maxHp: 100, hitCooldown: 0, attackClock: 0, attackPhase: 'idle', phase: Math.random() * 6, alive: true })
  }

  _saveProgress() {
    if (!this.saveSystem) return
    this.saveSystem.save({
      level: this.level, xp: this.xp, xpToNext: this.xpToNext, gold: this.gold,
      hp: this.hp, maxHp: this.maxHp, mana: this.mana, maxMana: this.maxMana,
      inventory: this.inventory?.getSaveData(), equipment: this.equipment?.getSaveData(),
      skills: this.skills?.getSaveData(), quests: this.quests?.getSaveData(),
    })
  }

  useItem(name) {
    if (name === '回廊の薬草') {
      if (this.hp >= this.maxHp) { this._say('HPは満タンだ！'); return false }
      this.hp = Math.min(this.maxHp, this.hp + 45)
      this.inventory.consume(name)
      this._say('薬草を使った！ HP回復')
    } else if (name === '魔力の結晶') {
      if (this.mana >= this.maxMana) { this._say('MPは満タンだ！'); return false }
      this.mana = Math.min(this.maxMana, this.mana + 45)
      this.inventory.consume(name)
      this._say('魔力の結晶を使った！ MP回復')
    } else {
      return false
    }
    this._updateBars()
    this._saveProgress()
    return true
  }

  _say(text) {
    this.message.textContent = text
    this.message.classList.add('show')
    clearTimeout(this._messageTimer)
    this._messageTimer = setTimeout(() => this.message?.classList.remove('show'), 1500)
  }

  melee() {
    if (this.attackCooldown > 0) return
    this.attackCooldown = 0.34
    this.comboStep = this.comboTimer > 0 ? (this.comboStep % 3) + 1 : 1
    this.comboTimer = 0.82
    this.player.playAttack?.(this.comboStep)
    const comboDamage = [38, 46, 62][this.comboStep - 1] * this.equipment.attackMultiplier * this.skills.attackMultiplier
    const forward = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw))
    let hits = 0
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue
      const delta = enemy.root.position.clone().sub(this.player.position)
      const distance = delta.length()
      delta.y = 0
      if (distance <= 3.5 && delta.lengthSq() > 0 && forward.dot(delta.normalize()) > 0.25) {
        this._damageEnemy(enemy, comboDamage)
        enemy.knockback.addScaledVector(delta.normalize(), 3.8 + this.comboStep * 1.5)
        enemy.stun = 0.22 + this.comboStep * 0.06
        hits++
      }
    }
    if (this.boss?.alive) {
      const delta = this.boss.root.position.clone().sub(this.player.position)
      const distance = delta.length()
      delta.y = 0
      if (distance <= 5.0 && delta.lengthSq() > 0 && forward.dot(delta.normalize()) > 0.05) {
        this._damageBoss(comboDamage)
        hits++
      }
    }
    this._slashEffect(this.comboStep)
    const comboLabel = this.hud.querySelector('.battle-combo')
    comboLabel.textContent = this.comboStep > 1 ? `COMBO x${this.comboStep}` : ' '
    comboLabel.classList.toggle('show', this.comboStep > 1)
    this._say(hits ? `連撃 ${this.comboStep}！` : '斬撃！')
  }

  _slashEffect(combo = 1) {
    const colors = [0x83eaff, 0xc7a0ff, 0xffd27a]
    const slash = new THREE.Mesh(
      new THREE.TorusGeometry(1.25 + combo * 0.12, 0.055 + combo * 0.012, 8, 36, Math.PI * (0.9 + combo * 0.12)),
      new THREE.MeshBasicMaterial({ color: colors[combo - 1], transparent: true, opacity: 0.98 })
    )
    this.player.object.updateMatrixWorld(true)
    const swordPoint = new THREE.Vector3()
    if (this.player.model?.weapon) this.player.model.weapon.getWorldPosition(swordPoint)
    else swordPoint.copy(this.player.position).add(new THREE.Vector3(0, 1.35, 0))
    swordPoint.add(new THREE.Vector3(Math.sin(this.player.yaw) * 0.42, 0.12, Math.cos(this.player.yaw) * 0.42))
    slash.position.copy(swordPoint)
    slash.rotation.set(Math.PI / 2, this.player.yaw + (combo - 2) * 0.22, -0.5 + combo * 0.18)
    this.scene.add(slash)
    this.effects.push({ mesh: slash, life: 0.28, max: 0.28, kind: 'slash' })
    if (combo === 3) this._burst(this.player.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffd27a, 0.8)
  }

  castSpell() {
    if (this.spellCooldown > 0 || this.mana < 22) {
      this._say(this.mana < 22 ? 'MPが足りない！' : '詠唱中…')
      return
    }
    this.spellCooldown = 0.72
    this.player.playCast?.()
    this.mana -= 22
    const direction = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw)).normalize()
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.34, 2),
      new THREE.MeshStandardMaterial({ color: 0xffc36b, emissive: 0xff4b12, emissiveIntensity: 4.8, roughness: 0.18, metalness: 0.12 })
    )
    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xff7b32, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    )
    mesh.add(aura)
    const orbitA = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.035, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 })
    )
    orbitA.rotation.x = Math.PI / 2.5
    mesh.add(orbitA)
    const orbitB = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.022, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xff5b24, transparent: true, opacity: 0.78 })
    )
    orbitB.rotation.y = Math.PI / 2.2
    mesh.add(orbitB)
    mesh.position.copy(this.player.position).add(new THREE.Vector3(0, 1.55, 0)).addScaledVector(direction, 1.1)
    this.scene.add(mesh)
    const light = new THREE.PointLight(0xff722d, 6, 9)
    mesh.add(light)
    this.projectiles.push({ mesh, aura, orbitA, orbitB, light, direction, speed: 27, life: 2.2, damage: 55 * this.equipment.attackMultiplier * this.skills.magicMultiplier, trailClock: 0 })
    this.quests.advance('apprentice')
    this._burst(this.player.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xff8b42, 0.72)
    this._say('ファイアボール！')
    this._updateBars()
  }

  _damageEnemy(enemy, amount) {
    enemy.hp = Math.max(0, enemy.hp - amount)
    this._confirmHit()
    enemy.hitFlash = 0.16
    enemy.hitReact = 0.28
    const recoil = enemy.root.position.clone().sub(this.player.position)
    recoil.y = 0
    if (recoil.lengthSq() > 0.001) enemy.root.rotation.y = Math.atan2(recoil.x, recoil.z)
    enemy.emissiveMaterials.forEach(({ material }) => { material.emissive.setHex(0x8b301c); material.emissiveIntensity = 2.2 })
    enemy.healthFill.scale.x = Math.max(0.001, enemy.hp / enemy.maxHp)
    enemy.healthFill.position.x = -0.625 * (1 - enemy.hp / enemy.maxHp)
    enemy.root.traverse((o) => {
      if (o.isMesh && o.material?.emissive) {
        o.material.emissive.setHex(0x8b301c)
        o.material.emissiveIntensity = 1.5
      }
    })
    this._burst(enemy.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x69dcff, 0.75)
    if (enemy.hp <= 0) {
      enemy.alive = false
      this._burst(enemy.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x8beaff, 1.5)
      this.scene.remove(enemy.root)
      this._say('魔物を撃破！')
      this._grantRewards(25, 5)
      this.inventory.addDrop('enemy')
      this.quests.advance('slayer')
      if (this.enemies.every((e) => !e.alive)) {
        this._say('1Fの守護者が目覚めた…！')
        this._spawnBoss()
      }
    }
    this.enemyCount.textContent = String(this.enemies.filter((e) => e.alive).length)
  }

  _spawnBoss() {
    if (this.bossSpawned) return
    this.bossSpawned = true
    const root = new THREE.Group()
    root.position.set(0, 0, -17)
    const armor = mat(0x45404f, 0.62, 0.38)
    const dark = mat(0x201f2b, 0.8, 0.2)
    const gold = new THREE.MeshStandardMaterial({ color: 0xc69a52, metalness: 0.72, roughness: 0.3, emissive: 0x5c3512, emissiveIntensity: 0.45 })
    const core = new THREE.MeshStandardMaterial({ color: 0x7ceaff, emissive: 0x21b9ed, emissiveIntensity: 3.2, metalness: 0.2, roughness: 0.2 })
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.25, 1.65), armor)
    body.position.y = 3.25
    body.castShadow = true
    root.add(body)
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 1), dark)
    head.position.y = 5.55
    head.castShadow = true
    root.add(head)
    const eye = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 0.12), core)
    eye.position.set(0, 5.62, -0.91)
    root.add(eye)
    const chest = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 1), core)
    chest.position.set(0, 3.45, -0.91)
    root.add(chest)
    const arms = []
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.9, 1.0), armor)
      arm.position.set(side * 1.85, 3.25, 0)
      arm.rotation.z = side * -0.12
      arm.castShadow = true
      root.add(arm)
      arms.push(arm)
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), gold)
      fist.position.set(side * 1.9, 1.65, -0.05)
      root.add(fist)
    }
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 1.15), dark)
      leg.position.set(side * 0.78, 0.85, 0)
      leg.castShadow = true
      root.add(leg)
    }
    const crown = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.09, 10, 40), gold)
    crown.position.y = 6.3
    crown.rotation.x = Math.PI / 2
    root.add(crown)
    this.scene.add(root)
    this.boss = { root, body, arms, hp: 900, maxHp: 900, attackClock: 0, attackPhase: 'approach', windup: 0, hitFlash: 0, hitReact: 0, alive: true }
    this.bossStatus.classList.add('show')
    this.bossFill.style.width = '100%'
    this._burst(root.position.clone().add(new THREE.Vector3(0, 2.5, 0)), 0x73ddff, 3.2)
  }

  _damageBoss(amount) {
    const boss = this.boss
    if (!boss?.alive) return
    boss.hp = Math.max(0, boss.hp - amount)
    if (!boss.enraged && boss.hp <= boss.maxHp * 0.45) {
      boss.enraged = true
      boss.root.traverse((part) => {
        if (part.isMesh && part.material?.emissive) {
          part.material.emissive.setHex(0x9a321c)
          part.material.emissiveIntensity = 1.25
        }
      })
      this._burst(boss.root.position.clone().add(new THREE.Vector3(0, 3.2, 0)), 0xff713e, 3.4)
      this._say('石守の巨兵が暴走状態に入った！')
    }
    this._confirmHit()
    boss.hitFlash = 0.13
    boss.hitReact = 0.32
    boss.body.material.emissive.setHex(0x8b301c)
    boss.body.material.emissiveIntensity = 1.8
    this.bossFill.style.width = (boss.hp / boss.maxHp * 100) + '%'
    this._burst(boss.root.position.clone().add(new THREE.Vector3(0, 3.3, -0.8)), 0x8beaff, 1.0)
    if (boss.hp <= 0) {
      boss.alive = false
      this.scene.remove(boss.root)
      this._burst(boss.root.position.clone().add(new THREE.Vector3(0, 3, 0)), 0xffd27a, 4.2)
      this.bossStatus.classList.remove('show')
      this.floorCleared = true
      this._grantRewards(250, 100)
      this.inventory.addDrop('boss')
      this.quests.advance('guardian')
      this.hud.querySelector('.clear-xp').textContent = '+250'
      this.hud.querySelector('.clear-gold').textContent = '+100 G'
      this.clearOverlay.classList.add('show')
      this._say('1F CLEAR！守護者を撃破！')
    }
  }

  _updateBoss(dt) {
    const boss = this.boss
    if (!boss?.alive) return
    boss.attackClock += dt
    boss.hitReact = Math.max(0, (boss.hitReact || 0) - dt)
    boss.hitFlash = Math.max(0, boss.hitFlash - dt)
    if (boss.hitFlash <= 0) {
      boss.body.material.emissive.setHex(boss.enraged ? 0x5a160d : 0x000000)
      boss.body.material.emissiveIntensity = boss.enraged ? 0.55 : 0
    }
    const dx = this.player.position.x - boss.root.position.x
    const dz = this.player.position.z - boss.root.position.z
    const distance = Math.hypot(dx, dz)
    boss.root.rotation.y = Math.atan2(dx, dz)
    if (boss.attackPhase === 'approach') {
      if (distance > 5.1) {
        boss.root.position.x += dx / Math.max(distance, 0.001) * 1.15 * (boss.enraged ? 1.7 : 1) * dt
        boss.root.position.z += dz / Math.max(distance, 0.001) * 1.15 * (boss.enraged ? 1.7 : 1) * dt
      } else {
        boss.attackPhase = 'windup'
        boss.attackClock = 0
        this._say('守護者の大技！距離を取れ！')
      }
    } else if (boss.attackPhase === 'windup') {
      const windupTime = boss.enraged ? 0.62 : 0.85
      const lift = Math.min(1, boss.attackClock / windupTime)
      boss.body.rotation.x = -lift * 0.16
      boss.body.position.y = 3.05 + lift * 0.24
      boss.arms[0].rotation.x = -lift * 1.45
      boss.arms[1].rotation.x = -lift * 1.45
      boss.arms[0].rotation.z = -lift * 0.12
      boss.arms[1].rotation.z = lift * 0.12
      if (boss.attackClock >= windupTime) {
        boss.attackPhase = 'slam'
        boss.attackClock = 0
        boss.body.rotation.x = 0.24
        boss.body.position.y = 2.82
        boss.arms.forEach((arm) => { arm.rotation.x = 0.72 })
        const shockRadius = boss.enraged ? 3.1 : 2.2
        const shock = new THREE.Mesh(new THREE.TorusGeometry(shockRadius, 0.14, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffb45e, transparent: true, opacity: 0.95 }))
        shock.rotation.x = Math.PI / 2
        shock.position.copy(boss.root.position).add(new THREE.Vector3(0, 0.18, 0))
        this.scene.add(shock)
        this.effects.push({ mesh: shock, life: 0.65, max: 0.65, kind: 'slash' })
        if (distance < (boss.enraged ? 7.2 : 6.2) && this.respawnInvulnerability <= 0) {
          const slamDamage = boss.enraged ? 30 : 22
          this.player.playHit?.()
          this.hp = Math.max(0, this.hp - Math.max(1, Math.round(slamDamage * this.equipment.damageTakenMultiplier * this.skills.damageTakenMultiplier)))
          this._updateBars()
          this._say('守護者の衝撃波を受けた！')
          if (this.hp <= 0) this._handleDefeat()
        }
      }
    } else if (boss.attackPhase === 'slam' && boss.attackClock > 1.25) {
      boss.attackPhase = 'approach'
      boss.attackClock = 0
      boss.arms.forEach((arm) => { arm.rotation.x = 0; arm.rotation.z = 0 })
      boss.body.rotation.x = 0
      boss.body.position.y = 3.05
    }
    if (boss.hitReact > 0) {
      const recoil = Math.sin((boss.hitReact / 0.32) * Math.PI)
      boss.body.rotation.z = Math.sin(this.elapsed * 38) * 0.055 * recoil
      boss.body.rotation.x -= 0.22 * recoil
      boss.arms[0].rotation.x -= 0.38 * recoil
      boss.arms[1].rotation.x -= 0.38 * recoil
    } else {
      boss.body.rotation.z *= 0.72
    }
    boss.root.position.y = Math.sin(this.elapsed * 1.8) * 0.045
  }

  _handleDefeat() {
    this.hp = this.maxHp
    this.mana = this.maxMana
    this.respawnInvulnerability = 3
    this.player.reset()
    this._updateBars()
    this._saveProgress()
    this._say('力尽きた… HP・MPを回復して入口から再挑戦！')
  }

  _confirmHit() {
    const marker = this.hud?.querySelector('.hit-confirm')
    if (!marker) return
    marker.classList.remove('show')
    // Reflow restarts the short hit-confirm animation for rapid combo hits.
    void marker.offsetWidth
    marker.classList.add('show')
    clearTimeout(this._hitConfirmTimer)
    this._hitConfirmTimer = setTimeout(() => marker.classList.remove('show'), 190)
  }

  _burst(position, color, size) {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(size * 0.42, 12, 10),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.82, wireframe: true })
    )
    core.position.copy(position)
    this.scene.add(core)
    this.effects.push({ mesh: core, life: 0.34, max: 0.34, kind: 'burst' })

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(size * 0.62, Math.max(0.025, size * 0.035), 6, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
    )
    ring.position.copy(position)
    ring.rotation.x = Math.PI / 2
    this.scene.add(ring)
    this.effects.push({ mesh: ring, life: 0.32, max: 0.32, kind: 'ring' })

    // A small radial spray gives every hit a readable direction and impact.
    for (let i = 0; i < 7; i++) {
      const angle = (Math.PI * 2 * i) / 7 + this.elapsed * 2
      const velocity = new THREE.Vector3(Math.cos(angle), 0.28 + (i % 3) * 0.16, Math.sin(angle))
        .normalize().multiplyScalar(size * (2.2 + (i % 2) * 0.8))
      const spark = new THREE.Mesh(
        new THREE.OctahedronGeometry(Math.max(0.045, size * 0.075), 0),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
      )
      spark.position.copy(position)
      spark.rotation.set(angle, angle * 0.7, 0)
      this.scene.add(spark)
      this.effects.push({ mesh: spark, velocity, life: 0.24, max: 0.24, kind: 'spark' })
    }
  }

  _spellImpact(position, size = 1) {
    const shockwave = new THREE.Mesh(
      new THREE.TorusGeometry(size * 0.48, size * 0.045, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xffc36b, transparent: true, opacity: 0.95 })
    )
    shockwave.position.copy(position)
    shockwave.rotation.x = Math.PI / 2
    this.scene.add(shockwave)
    this.effects.push({ mesh: shockwave, life: 0.42, max: 0.42, kind: 'shockwave' })

    const flare = new THREE.Mesh(
      new THREE.SphereGeometry(size * 0.28, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe0a1, transparent: true, opacity: 0.88, wireframe: true })
    )
    flare.position.copy(position)
    this.scene.add(flare)
    this.effects.push({ mesh: flare, life: 0.24, max: 0.24, kind: 'burst' })
  }

  _grantRewards(exp, gold) {
    this.xp += exp
    this.gold += gold
    let leveled = false
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext
      this.level += 1
      this.skills.addPoints(1)
      this.xpToNext = Math.floor(100 * Math.pow(this.level, 1.35))
      this.maxHp += 12
      this.maxMana += 8
      this.hp = this.maxHp
      this.mana = this.maxMana
      leveled = true
    }
    this._updateProgress()
    this._saveProgress()
    if (leveled) this._say(`レベルアップ！ Lv.${this.level} / スキルポイント +${this.skills.skillPoints}`)
  }

  _updateProgress() {
    if (!this.xpFill) return
    this.levelValue.textContent = `Lv.${this.level}`
    this.goldValue.textContent = `${this.gold} G`
    this.xpFill.style.width = `${Math.min(100, this.xp / this.xpToNext * 100)}%`
    this.xpValue.textContent = `${this.xp} / ${this.xpToNext}`
  }

  _updateBars() {
    this.hpFill.style.width = this.hp + '%'
    this.mpFill.style.width = this.mana + '%'
    this.hpValue.textContent = String(Math.ceil(this.hp))
    this.mpValue.textContent = String(Math.ceil(this.mana))
  }

  update(dt) {
    this.elapsed += dt
    this.respawnInvulnerability = Math.max(0, this.respawnInvulnerability - dt)
    this.saveClock += dt
    if (this.saveClock >= 8) { this.saveClock = 0; this._saveProgress() }
    this.attackCooldown = Math.max(0, this.attackCooldown - dt)
    this.comboTimer = Math.max(0, this.comboTimer - dt)
    if (this.comboTimer <= 0 && this.comboStep !== 0) {
      this.comboStep = 0
      const comboLabel = this.hud.querySelector('.battle-combo')
      comboLabel?.classList.remove('show')
    }
    this.spellCooldown = Math.max(0, this.spellCooldown - dt)
    this.mana = Math.min(this.maxMana, this.mana + dt * 5)
    this.damageFlash = Math.max(0, this.damageFlash - dt)
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue
      enemy.hitCooldown = Math.max(0, enemy.hitCooldown - dt)
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt)
      enemy.hitReact = Math.max(0, enemy.hitReact - dt)
      if (enemy.hitFlash <= 0) enemy.emissiveMaterials.forEach(({ material, color, intensity }) => { material.emissive.setHex(color); material.emissiveIntensity = intensity })
      enemy.stun = Math.max(0, enemy.stun - dt)
      enemy.root.position.addScaledVector(enemy.knockback, dt)
      enemy.knockback.multiplyScalar(Math.exp(-7 * dt))
      enemy.attackClock += dt
      const dx = this.player.position.x - enemy.root.position.x
      const dz = this.player.position.z - enemy.root.position.z
      const distance = Math.hypot(dx, dz)
      const moving = distance > 1.8
      if (enemy.stun > 0) {
        enemy.torso.rotation.x = -0.18
      } else if (moving) {
        const speed = distance > 5 ? 2.4 : 1.35
        enemy.root.position.x += dx / Math.max(distance, 0.001) * speed * dt
        enemy.root.position.z += dz / Math.max(distance, 0.001) * speed * dt
        enemy.root.rotation.y = Math.atan2(dx, dz)
      } else if (enemy.attackPhase === 'idle' && enemy.attackClock > 1.05 && enemy.hitCooldown <= 0) {
        enemy.attackPhase = 'windup'
        enemy.attackClock = 0
      }
      if (enemy.attackPhase === 'windup' && enemy.attackClock >= 0.34) {
        enemy.attackPhase = 'strike'
        enemy.attackClock = 0
        enemy.hitCooldown = 0.85
        if (distance < 2.35 && this.respawnInvulnerability <= 0) {
          this.player.playHit?.()
          this.hp = Math.max(0, this.hp - Math.max(1, Math.round(8 * this.equipment.damageTakenMultiplier)))
          this._updateBars()
          this._say('攻撃を受けた！')
          if (this.hp <= 0) this._handleDefeat()
        }
      } else if (enemy.attackPhase === 'strike' && enemy.attackClock >= 0.18) {
        enemy.attackPhase = 'recovery'
        enemy.attackClock = 0
      } else if (enemy.attackPhase === 'recovery' && enemy.attackClock >= 0.42) {
        enemy.attackPhase = 'idle'
        enemy.attackClock = 0
      }
      const walkWave = moving ? Math.sin(this.elapsed * 10 + enemy.phase) : Math.sin(this.elapsed * 2 + enemy.phase) * 0.12
      enemy.root.position.y = Math.sin(this.elapsed * 2.2 + enemy.phase) * 0.035
      enemy.torso.rotation.x = moving ? Math.sin(this.elapsed * 10 + enemy.phase) * 0.055 : 0
      enemy.arms[0].rotation.x = walkWave * 0.42
      enemy.arms[1].rotation.x = -walkWave * 0.42
      if (enemy.hitReact > 0) {
        const recoil = Math.sin((enemy.hitReact / 0.28) * Math.PI)
        enemy.torso.rotation.x = -0.42 * recoil
        enemy.torso.rotation.z = Math.sin(this.elapsed * 34) * 0.045 * recoil
        enemy.arms[0].rotation.x -= 0.72 * recoil
        enemy.arms[1].rotation.x -= 0.72 * recoil
        enemy.root.position.y += 0.06 * recoil
      }
      if (enemy.attackPhase === 'windup') {
        const wind = Math.min(1, enemy.attackClock / 0.34)
        enemy.torso.rotation.x -= wind * 0.22
        enemy.arms[0].rotation.x -= wind * 1.15
        enemy.arms[1].rotation.x -= wind * 0.72
      } else if (enemy.attackPhase === 'strike') {
        const snap = Math.sin(Math.min(1, enemy.attackClock / 0.18) * Math.PI)
        enemy.torso.rotation.x += 0.24 * snap
        enemy.arms[0].rotation.x += 1.35 * (1 - Math.min(1, enemy.attackClock / 0.18))
        enemy.arms[1].rotation.x += 0.45 * snap
      } else if (enemy.attackPhase === 'recovery') {
        const settle = Math.max(0, 1 - enemy.attackClock / 0.42)
        enemy.torso.rotation.x -= settle * 0.12
        enemy.arms[0].rotation.x -= settle * 0.25
      }
      enemy.healthGroup.quaternion.copy(this.player.object.quaternion)
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]
      p.mesh.position.addScaledVector(p.direction, p.speed * dt)
      p.mesh.rotation.x += dt * 5
      p.mesh.rotation.y += dt * 7
      p.orbitA.rotation.z += dt * 8
      p.orbitB.rotation.x -= dt * 6
      const pulse = 1 + Math.sin(this.elapsed * 24) * 0.1
      p.aura.scale.setScalar(pulse)
      p.light.intensity = 5.5 + Math.sin(this.elapsed * 28) * 1.2
      p.trailClock -= dt
      if (p.trailClock <= 0) {
        const trail = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xffb15c, transparent: true, opacity: 0.86 })
        )
        trail.position.copy(p.mesh.position)
        this.scene.add(trail)
        this.effects.push({
          mesh: trail,
          velocity: p.direction.clone().multiplyScalar(-1.05).add(new THREE.Vector3(0, 0.32, 0)),
          life: 0.22, max: 0.22, kind: 'trail',
        })
        p.trailClock = 0.045
      }
      p.life -= dt
      let hit = false
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue
        if (p.mesh.position.distanceTo(enemy.root.position.clone().add(new THREE.Vector3(0, 1.4, 0))) < 1.15) {
          this._damageEnemy(enemy, p.damage)
          this._burst(p.mesh.position, 0xff9b45, 1.45)
          this._spellImpact(p.mesh.position, 1.35)
          hit = true
          break
        }
      }
      if (!hit && this.boss?.alive && p.mesh.position.distanceTo(this.boss.root.position.clone().add(new THREE.Vector3(0, 3.2, 0))) < 2.1) {
        this._damageBoss(p.damage)
        this._burst(p.mesh.position, 0xff9b45, 1.8)
        this._spellImpact(p.mesh.position, 1.7)
        hit = true
      }
      if (hit || p.life <= 0) {
        this.scene.remove(p.mesh)
        p.mesh.traverse((child) => {
          if (child.geometry) child.geometry.dispose()
          if (child.material) {
            const materials = Array.isArray(child.material) ? child.material : [child.material]
            materials.forEach((material) => material.dispose())
          }
        })
        this.projectiles.splice(i, 1)
      }
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i]
      fx.life -= dt
      const t = 1 - clamp(fx.life / fx.max, 0, 1)
      if (fx.velocity) {
        fx.mesh.position.addScaledVector(fx.velocity, dt)
        fx.velocity.multiplyScalar(Math.exp(-2.8 * dt))
      }
      const scale = fx.kind === 'slash' ? 0.8 + t * 0.9
        : fx.kind === 'ring' ? 0.55 + t * 2.0
        : fx.kind === 'shockwave' ? 0.35 + t * 3.1
        : fx.kind === 'spark' ? 1 - t * 0.72
        : fx.kind === 'trail' ? 0.35 + t * 0.9
        : 0.5 + t * 2.2
      fx.mesh.scale.setScalar(scale)
      fx.mesh.material.opacity = Math.max(0, 1 - t)
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh)
        fx.mesh.geometry.dispose()
        fx.mesh.material.dispose()
        this.effects.splice(i, 1)
      }
    }
    this._updateBoss(dt)
    this._updateBars()
  }

  dispose() {
    window.removeEventListener('keydown', this._onKey)
    window.removeEventListener('pagehide', this._onPageHide)
    this._saveProgress()
    this.canvas.removeEventListener('pointerdown', this._onPointer)
    clearTimeout(this._messageTimer)
    clearTimeout(this._hitConfirmTimer)
    this.hud?.remove()
    this.inventory?.dispose()
    this.equipment?.dispose()
    this.skills?.dispose()
    this.quests?.dispose()
    for (const enemy of this.enemies) this.scene.remove(enemy.root)
    if (this.boss) this.scene.remove(this.boss.root)
    for (const p of this.projectiles) this.scene.remove(p.mesh)
    for (const fx of this.effects) this.scene.remove(fx.mesh)
  }
}
