/**
 * 入力。今はキーボードのみ(STEP 3-4a)。
 * ゲーム側は、キーの種類ではなく下の共通の状態だけを読む。
 * マウス・タッチを追加するときも、この状態に値を入れる形で拡張する。
 *
 *   move.x : 右が+、move.y : 前が+(長さは最大1)
 *   dashHeld : ダッシュ入力を押し続けている
 *   consumeJump() / consumeReset() : 押された瞬間だけ true(読むと消える)
 */
export class Input {
  constructor(target = window) {
    this.target = target
    this.keys = new Set()
    this.move = { x: 0, y: 0 }
    this.dashHeld = false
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
    this._clear = () => this.keys.clear() // 画面を離れたとき、押しっぱなしになるのを防ぐ
    this._onVisibility = () => { if (document.hidden) this._clear() }

    target.addEventListener('keydown', this._onKeyDown)
    target.addEventListener('keyup', this._onKeyUp)
    window.addEventListener('blur', this._clear)
    document.addEventListener('visibilitychange', this._onVisibility)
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

  dispose() {
    this.target.removeEventListener('keydown', this._onKeyDown)
    this.target.removeEventListener('keyup', this._onKeyUp)
    window.removeEventListener('blur', this._clear)
    document.removeEventListener('visibilitychange', this._onVisibility)
  }
}
