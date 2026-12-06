import * as THREE from 'three'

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
    this._buildHUD()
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
      <div class="battle-status"><div class="battle-bar-label">HP <b class="hp-value">100</b></div><div class="battle-bar"><i class="hp-fill"></i></div><div class="battle-bar-label mana-label">MP <b class="mp-value">100</b></div><div class="battle-bar mana"><i class="mp-fill"></i></div></div>
      <div class="battle-center"><span class="battle-crosshair">✦</span><span class="battle-target"></span></div>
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
    hud.querySelector('.melee-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.melee() })
    hud.querySelector('.spell-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.castSpell() })
    hud.querySelector('.view-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onToggleView?.() })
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
    this.enemies.push({ root, torso, arms, healthGroup, healthFill, emissiveMaterials, hitFlash: 0, knockback: new THREE.Vector3(), stun: 0, hp: 100, maxHp: 100, hitCooldown: 0, attackClock: 0, phase: Math.random() * 6, alive: true })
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
    const comboDamage = [38, 46, 62][this.comboStep - 1]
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
    slash.position.copy(this.player.position).add(new THREE.Vector3(0, 1.35, 0))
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
    this.mana -= 22
    const direction = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw)).normalize()
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.34, 2),
      new THREE.MeshStandardMaterial({ color: 0xffa34a, emissive: 0xff4b12, emissiveIntensity: 3.5, roughness: 0.22 })
    )
    mesh.position.copy(this.player.position).add(new THREE.Vector3(0, 1.55, 0)).addScaledVector(direction, 1.1)
    this.scene.add(mesh)
    const light = new THREE.PointLight(0xff722d, 4, 7)
    mesh.add(light)
    this.projectiles.push({ mesh, direction, speed: 24, life: 2.2, damage: 55 })
    this._burst(this.player.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xff8b42, 0.55)
    this._say('ファイアボール！')
    this._updateBars()
  }

  _damageEnemy(enemy, amount) {
    enemy.hp = Math.max(0, enemy.hp - amount)
    enemy.hitFlash = 0.16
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
      if (this.enemies.every((e) => !e.alive)) this._say('1Fの魔物をすべて撃破！')
    }
    this.enemyCount.textContent = String(this.enemies.filter((e) => e.alive).length)
  }

  _burst(position, color, size) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, wireframe: true }))
    mesh.position.copy(position)
    this.scene.add(mesh)
    this.effects.push({ mesh, life: 0.38, max: 0.38, kind: 'burst' })
  }

  _updateBars() {
    this.hpFill.style.width = this.hp + '%'
    this.mpFill.style.width = this.mana + '%'
    this.hpValue.textContent = String(Math.ceil(this.hp))
    this.mpValue.textContent = String(Math.ceil(this.mana))
  }

  update(dt) {
    this.elapsed += dt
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
      } else if (enemy.attackClock > 1.15 && enemy.hitCooldown <= 0) {
        enemy.attackClock = 0
        enemy.hitCooldown = 0.8
        this.hp = Math.max(0, this.hp - 8)
        this._updateBars()
        this._say('攻撃を受けた！')
        if (this.hp <= 0) {
          this.hp = 100
          this.player.reset()
          this._say('力尽きた… 回廊の入口に戻された')
          this._updateBars()
        }
      }
      const walkWave = moving ? Math.sin(this.elapsed * 10 + enemy.phase) : Math.sin(this.elapsed * 2 + enemy.phase) * 0.12
      enemy.root.position.y = Math.sin(this.elapsed * 2.2 + enemy.phase) * 0.035
      enemy.torso.rotation.x = moving ? Math.sin(this.elapsed * 10 + enemy.phase) * 0.055 : 0
      enemy.arms[0].rotation.x = walkWave * 0.42
      enemy.arms[1].rotation.x = -walkWave * 0.42
      if (!moving && enemy.attackClock < 0.22) {
        const strike = Math.sin((enemy.attackClock / 0.22) * Math.PI)
        enemy.arms[0].rotation.x -= strike * 0.95
        enemy.arms[1].rotation.x -= strike * 0.95
      }
      enemy.healthGroup.quaternion.copy(this.player.object.quaternion)
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]
      p.mesh.position.addScaledVector(p.direction, p.speed * dt)
      p.mesh.rotation.x += dt * 5
      p.mesh.rotation.y += dt * 7
      p.life -= dt
      let hit = false
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue
        if (p.mesh.position.distanceTo(enemy.root.position.clone().add(new THREE.Vector3(0, 1.4, 0))) < 1.15) {
          this._damageEnemy(enemy, p.damage)
          this._burst(p.mesh.position, 0xff9b45, 1.1)
          hit = true
          break
        }
      }
      if (hit || p.life <= 0) {
        this.scene.remove(p.mesh)
        p.mesh.geometry.dispose()
        p.mesh.material.dispose()
        this.projectiles.splice(i, 1)
      }
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i]
      fx.life -= dt
      const t = 1 - clamp(fx.life / fx.max, 0, 1)
      fx.mesh.scale.setScalar(fx.kind === 'slash' ? 0.8 + t * 0.9 : 0.5 + t * 2.2)
      fx.mesh.material.opacity = Math.max(0, 1 - t)
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh)
        fx.mesh.geometry.dispose()
        fx.mesh.material.dispose()
        this.effects.splice(i, 1)
      }
    }
    this._updateBars()
  }

  dispose() {
    window.removeEventListener('keydown', this._onKey)
    this.canvas.removeEventListener('pointerdown', this._onPointer)
    clearTimeout(this._messageTimer)
    this.hud?.remove()
    for (const enemy of this.enemies) this.scene.remove(enemy.root)
    for (const p of this.projectiles) this.scene.remove(p.mesh)
    for (const fx of this.effects) this.scene.remove(fx.mesh)
  }
}
