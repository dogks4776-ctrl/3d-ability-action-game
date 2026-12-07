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

    // カメラ基準の方向: 前=(-sin,-cos)、右=(cos,-sin)
    const s = Math.sin(camYaw)
    const co = Math.cos(camYaw)
    let dx = co * input.move.x - s * input.move.y
    let dz = -s * input.move.x - co * input.move.y
    const len = Math.hypot(dx, dz)
    const hasInput = len > 0.001
    if (hasInput) { dx /= len; dz /= len }
    const mag = Math.min(1, len)

    // 水平方向: 目標の速度へ近づける
    const dashing = input.dashHeld && hasInput
    const target = hasInput ? (dashing ? c.dashSpeed : c.walkSpeed) * mag : 0
    const rate = (hasInput ? c.accel : c.decel) * (this.grounded ? 1 : c.airControl) * dt
    const ex = dx * target - this.vx
    const ez = dz * target - this.vz
    const el = Math.hypot(ex, ez)
    if (el > rate) {
      this.vx += (ex / el) * rate
      this.vz += (ez / el) * rate
    } else {
      this.vx = dx * target
      this.vz = dz * target
    }
    if (hasInput) this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-c.turnRate * dt))

    // ジャンプ(地面にいるときだけ)
    if (input.consumeJump() && this.grounded) {
      this.vy = c.jumpSpeed
      this.grounded = false
    }

    // 位置の更新
    this.vy -= c.gravity * dt
    this.position.x += this.vx * dt
    this.position.z += this.vz * dt

    // 1F石造回廊の壁・柱との簡易キャラクター衝突。
    // 壁の内側で移動を止め、柱は押し戻して通り抜けを防ぐ。
    const room = { minX: -22.65, maxX: 22.65, minZ: -27.0, maxZ: 23.0 }
    this.position.x = Math.max(room.minX, Math.min(room.maxX, this.position.x))
    this.position.z = Math.max(room.minZ, Math.min(room.maxZ, this.position.z))
    const pillarRadius = 1.28
    for (const px of [-19.5, 19.5]) {
      for (const pz of [-20, -8, 4, 16]) {
        const ox = this.position.x - px
        const oz = this.position.z - pz
        const distance = Math.hypot(ox, oz)
        if (distance < pillarRadius) {
          if (distance > 0.0001) {
            const push = (pillarRadius - distance) / distance
            this.position.x += ox * push
            this.position.z += oz * push
          } else {
            this.position.x += pillarRadius
          }
        }
      }
    }
    this.position.x = Math.max(room.minX, Math.min(room.maxX, this.position.x))
    this.position.z = Math.max(room.minZ, Math.min(room.maxZ, this.position.z))

    this.position.y += this.vy * dt
    if (this.position.y <= 0) {
      this.position.y = 0
      this.vy = 0
      this.grounded = true
    }
    const b = c.bounds
    this.position.x = Math.max(-b, Math.min(b, this.position.x))
    this.position.z = Math.max(-b, Math.min(b, this.position.z))

    // 状態
    this.speed = Math.hypot(this.vx, this.vz)
    if (!this.grounded) this.state = this.vy > 0 ? 'jump' : 'fall'
    else if (this.speed > 0.5) this.state = dashing ? 'dash' : 'run'
    else this.state = 'idle'

    this._sync()
    this.model.update(dt, this)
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
