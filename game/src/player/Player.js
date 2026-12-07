import * as THREE from 'three'
import { PlaceholderModel } from './PlaceholderModel.js'

/**
 * プレイヤー本体(動きの計算)。見た目は model が担当し、移動・判定には影響しない。
 * 今は平らな地面(y=0)の上を動くだけ。物理(Rapier)や衝突は、後の段階で
 * 「位置を決める部分」だけ差し替える想定。
 *
 * 向きの約束: yaw=0 のとき、前は +Z。カメラのyaw=0 は +Z 側の後方からプレイヤーを見る。
 * モデルは model.root が +Z を前にして作られている。
 */

// 動きの数値はここにまとめる(動画の速さに合わせて後から調整する)
export const PLAYER_CONFIG = {
  walkSpeed: 6, // m/s
  dashSpeed: 14, // m/s
  accel: 40, // 入力中の加速 (m/s^2)
  decel: 32, // 入力なしの減速 (m/s^2)
  airControl: 0.5, // 空中での加減速の割合
  gravity: 28, // m/s^2
  jumpSpeed: 9, // m/s(頂点の高さ 約1.45m)
  turnRate: 14, // 向きを変える速さ(大きいほど素早い)
  bounds: 480, // 地面の端から出ない範囲(地面は1000m四方)
  spawn: { x: 0, y: 0, z: 0 },
  spawnYaw: Math.PI, // 開始時はカメラと同じ向き(奥)を向く
}

function lerpAngle(a, b, t) {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
  return a + d * t
}

export class Player {
  constructor(config = PLAYER_CONFIG) {
    this.config = config
    this.position = new THREE.Vector3()
    this.vx = 0
    this.vy = 0
    this.vz = 0
    this.yaw = 0
    this.grounded = true
    this.speed = 0 // 水平方向の速さ
    this.wallNormal = new THREE.Vector3()
    this.wallContact = false
    this.wallRunning = false
    this.wallClimbing = false
    this.state = 'idle' // 'idle' | 'run' | 'dash' | 'jump' | 'fall'

    // 位置と向きを持つ入れ物。見た目(model.root)はこの子として付ける。
    this.object = new THREE.Group()
    this.object.name = 'Player'
    this.model = null
    this.setModel(new PlaceholderModel())
    this.reset()
  }

  /** 見た目を差し替える(仮モデル → 将来のGLBキャラなど)。動きには影響しない。 */
  setModel(model) {
    if (this.model) {
      this.object.remove(this.model.root)
      if (this.model.dispose) this.model.dispose()
    }
    this.model = model
    this.object.add(model.root)
  }

  reset() {
    const s = this.config.spawn
    this.position.set(s.x, s.y, s.z)
    this.vx = this.vy = this.vz = 0
    this.yaw = this.config.spawnYaw
    this.grounded = true
    this.speed = 0
    this.wallNormal.set(0, 0, 0)
    this.wallContact = this.wallRunning = this.wallClimbing = false
    this.state = 'idle'
    this._sync()
  }

  /**
   * @param {number} dt 秒
   * @param {import('../core/Input.js').Input} input
   * @param {number} camYaw カメラのyaw(移動方向の基準)
   */
  update(dt, input, camYaw) {
    const c = this.config
    const step = Math.min(dt, 0.05)
    const s = Math.sin(camYaw)
    const co = Math.cos(camYaw)
    let dx = co * input.move.x - s * input.move.y
    let dz = -s * input.move.x - co * input.move.y
    const len = Math.hypot(dx, dz)
    const hasInput = len > 0.001
    if (hasInput) { dx /= len; dz /= len }
    const mag = Math.min(1, len)
    const dashing = input.dashHeld && hasInput
    const target = hasInput ? (dashing ? c.dashSpeed : c.walkSpeed) * mag : 0
    const rate = (hasInput ? c.accel : c.decel) * (this.grounded ? 1 : c.airControl) * step
    const ex = dx * target - this.vx
    const ez = dz * target - this.vz
    const el = Math.hypot(ex, ez)
    if (el > rate) { this.vx += ex / el * rate; this.vz += ez / el * rate }
    else { this.vx = dx * target; this.vz = dz * target }

    const room = { minX: -22.65, maxX: 22.65, minZ: -27.0, maxZ: 23.0 }
    const pillarRadius = 1.28
    this.position.x += this.vx * step
    this.position.z += this.vz * step
    this.position.x = Math.max(room.minX, Math.min(room.maxX, this.position.x))
    this.position.z = Math.max(room.minZ, Math.min(room.maxZ, this.position.z))
    for (const px of [-19.5, 19.5]) for (const pz of [-20, -8, 4, 16]) {
      const ox = this.position.x - px, oz = this.position.z - pz
      const distance = Math.hypot(ox, oz)
      if (distance < pillarRadius && distance > 0.0001) {
        const push = (pillarRadius - distance) / distance
        this.position.x += ox * push
        this.position.z += oz * push
      }
    }
    this.position.x = Math.max(room.minX, Math.min(room.maxX, this.position.x))
    this.position.z = Math.max(room.minZ, Math.min(room.maxZ, this.position.z))

    // Detect the actual inside faces of the four stone walls.
    const sideContact = Math.abs(this.position.x) >= 21.95
    const endContact = this.position.z <= -26.25 || this.position.z >= 22.25
    const wallContact = sideContact || endContact
    const wallNormal = new THREE.Vector3(
      sideContact ? (this.position.x > 0 ? -1 : 1) : 0,
      0,
      !sideContact && endContact ? (this.position.z < 0 ? 1 : -1) : 0
    )
    this.wallNormal.copy(wallNormal)
    this.wallContact = wallContact
    const alongWallSpeed = sideContact ? Math.abs(this.vz) : Math.abs(this.vx)
    this.wallRunning = wallContact && dashing && alongWallSpeed > 2.6 && !input.climbHeld
    this.wallClimbing = wallContact && input.climbHeld

    // Gravity is ALWAYS applied. Climbing adds a limited upward force; it never switches gravity off.
    this.vy -= c.gravity * step
    if (this.wallClimbing) {
      this.vy += (c.gravity + 19) * step
      this.vy = Math.min(this.vy, 3.6)
      this.grounded = false
    } else if (this.wallRunning) {
      // Wall-running does not cancel gravity: the character gradually drops while sprinting along the wall.
      this.vy = Math.max(this.vy, -8.5)
      this.grounded = false
    }

    if (input.consumeJump()) {
      if (wallContact && (this.wallClimbing || this.wallRunning || !this.grounded)) {
        this.vx += wallNormal.x * 5.2
        this.vz += wallNormal.z * 5.2
        this.vy = c.jumpSpeed * 0.92
        this.wallClimbing = false
        this.wallRunning = false
        this.grounded = false
      } else if (this.grounded) {
        this.vy = c.jumpSpeed
        this.grounded = false
      }
    }

    this.position.y += this.vy * step
    if (this.position.y <= 0) {
      this.position.y = 0
      this.vy = 0
      this.grounded = true
    } else {
      this.grounded = false
    }
    // The first-floor corridor walls end at the ceiling. Keep the player below the vault.
    if (this.position.y > 9.45) {
      this.position.y = 9.45
      this.vy = Math.min(0, this.vy)
      this.wallClimbing = false
    }

    if (hasInput) this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-c.turnRate * step))
    if (this.wallClimbing || this.wallRunning) {
      const tangent = sideContact ? new THREE.Vector3(0, 0, Math.sign(this.vz || dz || 1)) : new THREE.Vector3(Math.sign(this.vx || dx || 1), 0, 0)
      this.yaw = lerpAngle(this.yaw, Math.atan2(tangent.x, tangent.z), 1 - Math.exp(-8 * step))
    }

    const b = c.bounds
    this.position.x = Math.max(-b, Math.min(b, this.position.x))
    this.position.z = Math.max(-b, Math.min(b, this.position.z))
    this.speed = Math.hypot(this.vx, this.vz)
    if (this.wallClimbing) this.state = 'climb'
    else if (this.wallRunning) this.state = 'wallrun'
    else if (!this.grounded) this.state = this.vy > 0 ? 'jump' : 'fall'
    else if (this.speed > 0.5) this.state = dashing ? 'dash' : 'run'
    else this.state = 'idle'
    this._sync()
    this.model.update(step, this)
  }

  playAttack(combo = 1) {
    this.model?.playAttack?.(combo)
  }

  playCast() {
    this.model?.playCast?.()
  }

  playHit() {
    this.model?.playHit?.()
  }

  _sync() {
    this.object.position.copy(this.position)
    this.object.rotation.y = this.yaw
  }
}
