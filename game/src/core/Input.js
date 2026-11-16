/**
 * 入力。キーボード(STEP 3-4a)とマウス視点(STEP 3-4b)。
 * ゲーム側は、キーやマウスの種類ではなく下の共通の状態だけを読む。
 * タッチ(STEP 3-4c以降)も、この状態に値を入れる形で拡張する。
 *
 *   move.x : 右が+、move.y : 前が+(長さは最大1)
 *   dashHeld : ダッシュ入力を押し続けている
 *   consumeJump() / consumeReset() : 押された瞬間だけ true(読むと消える)
 *   consumeLook() : 前回から動いた視点の量 { x:右が+, y:下が+ } (ピクセル単位。読むと0に戻る)
 *   locked : マウスカーソルが固定されている(ポインターロック中)
 *
 * マウス視点: 画面をクリックするとカーソルが固定され、マウスの動きで視点が動く。Escで解除。
 * ポインターロックが使えない環境では、ボタンを押したままドラッグして視点を動かす。
 */
const MAX_LOOK_DELTA = 250 // ブラウザの不具合による急な飛びを抑える(1回の動きの上限・px)
const clampDelta = (v) => Math.max(-MAX_LOOK_DELTA, Math.min(MAX_LOOK_DELTA, v || 0))

export class Input {
  /**
   * @param {{ target?: EventTarget, canvas?: HTMLElement|null, mouseLook?: boolean }} [options]
   *   canvas: ポインターロックの対象(3Dの描画面)。mouseLook が true のときだけ使う。
   */
  constructor({ target = window, canvas = null, mouseLook = false } = {}) {
    this.target = target
    this.canvas = canvas
    this.mouseLook = mouseLook && !!canvas
    this.keys = new Set()
    this.move = { x: 0, y: 0 }
    this.dashHeld = false
    this.locked = false
    this._look = { x: 0, y: 0 }
    this._lookOut = { x: 0, y: 0 }
    this._dragging = false
    this._jump = false
    this._reset = false

    this._onKeyDown = (e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault() // ページのスクロールを防ぐ
      if (e.repeat) return
      this.keys.add(e.code)
      if (e.code === 'Space') this._jump = true
      // Ctrl/Cmd+R はブラウザの再読み込みなので、リセットとして扱わない
      if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !e.altKey) this._reset = true
    }
    this._onKeyUp = (e) => this.keys.delete(e.code)
    // 画面を離れたとき、キーが押しっぱなしになったり、ドラッグが続いたりしないようにする
    this._clear = () => { this.keys.clear(); this._dragging = false }
    this._onVisibility = () => { if (document.hidden) this._clear() }

    target.addEventListener('keydown', this._onKeyDown)
    target.addEventListener('keyup', this._onKeyUp)
    window.addEventListener('blur', this._clear)
    document.addEventListener('visibilitychange', this._onVisibility)

    if (this.mouseLook) this._bindMouse()
  }

  _bindMouse() {
    this._onPointerDown = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return // マウスの左ボタンだけ(タッチは対象外)
      this._dragging = true // ロックできない場合のドラッグ操作用
      this.requestLock()
    }
    this._onLockChange = () => {
      this.locked = document.pointerLockElement === this.canvas
      if (!this.locked) this._dragging = false
    }
    this._onMouseMove = (e) => {
      if (!this.locked && !this._dragging) return
      this._look.x += clampDelta(e.movementX)
      this._look.y += clampDelta(e.movementY)
    }
    this._onMouseUp = () => { this._dragging = false }

    this.canvas.addEventListener('pointerdown', this._onPointerDown)
    document.addEventListener('pointerlockchange', this._onLockChange)
    document.addEventListener('mousemove', this._onMouseMove)
    window.addEventListener('mouseup', this._onMouseUp)
  }

  /** マウスカーソルを固定する(使えない環境では何もしない。その場合はドラッグで視点を動かす)。 */
  requestLock() {
    if (!this.mouseLook || this.locked || !this.canvas.requestPointerLock) return
    try {
      const p = this.canvas.requestPointerLock()
      if (p && p.catch) p.catch(() => {}) // すぐEscで解除された場合などの失敗は無視する
    } catch (_) { /* ロック不可でもドラッグで操作できる */ }
  }

  /** 毎フレームの最初に呼ぶ。移動ベクトルなどを更新する。 */
  update() {
    const k = this.keys
    let x = 0
    let y = 0
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1
    const len = Math.hypot(x, y)
    if (len > 1) { x /= len; y /= len } // 斜めでも速くならないようにする
    this.move.x = x
    this.move.y = y
    this.dashHeld = k.has('ShiftLeft') || k.has('ShiftRight')
  }

  consumeJump() { const v = this._jump; this._jump = false; return v }
  consumeReset() { const v = this._reset; this._reset = false; return v }

  /** 前回から動いた視点の量を返して、0に戻す。返す値は毎回同じオブジェクトを使い回す。 */
  consumeLook() {
    this._lookOut.x = this._look.x
    this._lookOut.y = this._look.y
    this._look.x = 0
    this._look.y = 0
    return this._lookOut
  }

  dispose() {
    this.target.removeEventListener('keydown', this._onKeyDown)
    this.target.removeEventListener('keyup', this._onKeyUp)
    window.removeEventListener('blur', this._clear)
    document.removeEventListener('visibilitychange', this._onVisibility)
    if (this.mouseLook) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown)
      document.removeEventListener('pointerlockchange', this._onLockChange)
      document.removeEventListener('mousemove', this._onMouseMove)
      window.removeEventListener('mouseup', this._onMouseUp)
      if (this.locked && document.exitPointerLock) document.exitPointerLock()
    }
  }
}
