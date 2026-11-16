/**
 * 三人称の追従カメラ。対象の少し上を中心に、後方・上方から見る。
 * yaw=0 のとき、カメラは対象の +Z 側にいて -Z 方向を見る。
 * yaw / pitch は rotate() で動かす(マウスの視点操作)。pitch には上下の角度制限がある。
 * 画角(FOV)や画面サイズへの対応は Engine が持つので、ここでは触らない。
 */
export const PITCH_MIN = -0.3 // これ以上は下から見上げない(約-17度)
export const PITCH_MAX = 1.35 // これ以上は真上から見下ろさない(約77度)

export class FollowCamera {
  /**
   * @param {import('three').PerspectiveCamera} camera
   * @param {{ distance?: number, height?: number, pitch?: number, follow?: number }} [options]
   *   follow: 追従のなめらかさ(大きいほど素早く追う)
   */
  constructor(camera, { distance = 7, height = 1.6, pitch = 0.28, follow = 18 } = {}) {
    this.camera = camera
    this.distance = distance
    this.height = height
    this.yaw = 0
    this.pitch = pitch
    this.sensitivity = 0.0022 // マウス1pxあたりに回る角度(rad)
    this.follow = follow
    this._defaultPitch = pitch
    this._tx = 0
    this._ty = 0
    this._tz = 0
    this._ready = false
  }

  /** 次の update で、なめらかに追わずに一気に対象の位置へ合わせる(リセット時など)。 */
  snap() {
    this._ready = false
  }

  /**
   * 視点を動かす。dx>0(マウスを右へ)で右を向き、dy>0(マウスを下へ)で下を向く。
   * @param {number} dx マウスの横の移動量(px)  @param {number} dy 縦の移動量(px)
   */
  rotate(dx, dy) {
    const TAU = Math.PI * 2
    // 1回の動きが大きくても、yaw を -π〜π の範囲に収める
    this.yaw = ((((this.yaw - dx * this.sensitivity + Math.PI) % TAU) + TAU) % TAU) - Math.PI
    this.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.pitch + dy * this.sensitivity))
  }

  /** 視点を最初の向き(プレイヤーの真後ろ)に戻し、位置も一気に合わせる。 */
  resetView() {
    this.yaw = 0
    this.pitch = this._defaultPitch
    this.snap()
  }

  /** @param {number} dt 秒  @param {{x:number,y:number,z:number}} pos 追う対象の足元の位置 */
  update(dt, pos) {
    const gx = pos.x
    const gy = pos.y + this.height
    const gz = pos.z
    if (!this._ready) {
      this._tx = gx; this._ty = gy; this._tz = gz
      this._ready = true
    } else {
      const k = 1 - Math.exp(-this.follow * dt)
      this._tx += (gx - this._tx) * k
      this._ty += (gy - this._ty) * k
      this._tz += (gz - this._tz) * k
    }

    const cp = Math.cos(this.pitch)
    const x = this._tx + Math.sin(this.yaw) * cp * this.distance
    const y = Math.max(0.3, this._ty + Math.sin(this.pitch) * this.distance) // 地面にめり込まない
    const z = this._tz + Math.cos(this.yaw) * cp * this.distance
    this.camera.position.set(x, y, z)
    this.camera.lookAt(this._tx, this._ty, this._tz)
  }
}
