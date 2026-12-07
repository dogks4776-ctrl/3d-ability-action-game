/**
 * 入力。キーボード(3-4a)、マウス視点(3-4b)、タッチ(3-4c)。
 * ゲーム側は、キーやマウスやタッチの種類ではなく下の共通の状態だけを読む。
 *
 *   move.x : 右が+、move.y : 前が+(長さは最大1。スティックの倒し具合で変わる)
 *   dashHeld : ダッシュ中
 *   consumeJump() / consumeReset() : 押された瞬間だけ true(読むと消える)
 *   consumeLook() : 前回から動いた視点の量 { x:右が+, y:下が+ } (ピクセル相当。読むと0に戻る)
 *   locked : マウスカーソルが固定されている(ポインターロック中)
 *
 * マウス視点: 画面をクリックするとカーソルが固定され、マウスの動きで視点が動く。Escで解除。
 *   ポインターロックが使えない環境では、ボタンを押したままドラッグして視点を動かす。
 * タッチ(touch: true のとき): 左半分=移動スティック(触った場所に出る)、右半分=スワイプで視点、
 *   右下にジャンプ/ダッシュのボタン。すべて同時に使える(マルチタッチ)。
 *   タッチではカーソルの固定は要求しない。
 */
const MAX_LOOK_DELTA = 250 // ブラウザの不具合による急な飛びを抑える(1回の動きの上限・px)
const clampDelta = (v) => Math.max(-MAX_LOOK_DELTA, Math.min(MAX_LOOK_DELTA, v || 0))

const TOUCH_LOOK_SCALE = 1.85 // 初期カメラ感度
const TOUCH_LOOK_MIN = 0.7
const TOUCH_LOOK_MAX = 3.0
const STICK_DEADZONE = 0.08 // スティックのこれ以下の傾きは無視する
// ダッシュボタンの動き: 'toggle' = 押すたびに入/切(スティックを離すと自動で切)、'hold' = 押している間だけ
const DASH_BUTTON_MODE = 'toggle'

export class Input {
  /**
   * @param {{ target?: EventTarget, canvas?: HTMLElement|null, mouseLook?: boolean,
   *           touch?: boolean, forceTouch?: boolean, uiParent?: HTMLElement|null }} [options]
   *   canvas: 3Dの描画面。mouseLook(=視点操作を受け付ける)が true のときに視点操作に使う。
   *   touch: タッチ操作(スティックとボタン)を有効にする。uiParent にその表示を追加する。
   *   forceTouch: PCのマウスでもタッチ操作を試せるようにする(?touch 用。ポインターロックは使わない)。
   */
  constructor({ target = window, canvas = null, mouseLook = false, touch = false, forceTouch = false, uiParent = null } = {}) {
    this.target = target
    this.canvas = canvas
    this.mouseLook = mouseLook && !!canvas
    this.forceTouch = forceTouch
    this.touchEnabled = touch && !!canvas && !!uiParent
    this.keys = new Set()
    this.move = { x: 0, y: 0 }
    this.dashHeld = false
    this.locked = false
    this._look = { x: 0, y: 0 }
    this._lookOut = { x: 0, y: 0 }
    this._dragging = false
    this._jump = false
    this._climbPressed = false
    this._climbId = null
    this._reset = false

    // タッチの状態(pointerId で指を区別する)
    this._stick = { id: null, ox: 0, oy: 0, left: 0, top: 0, x: 0, y: 0, r: 60 }
    this._lookTouch = { id: null, x: 0, y: 0 }
    this._jumpId = null
    this._dashId = null
    this._dashLatched = false
    this._dashPressed = false
    this._dashOn = false
    // タッチ設定は端末内に保存し、次回起動時に復元する。
    let savedTouchSettings = {}
    try {
      savedTouchSettings = JSON.parse(localStorage.getItem('magicTower.touchSettings') || '{}') || {}
    } catch (_) { /* ストレージが使えない環境では初期値を使う */ }
    this._lookScale = Number.isFinite(Number(savedTouchSettings.lookScale))
      ? Math.min(TOUCH_LOOK_MAX, Math.max(TOUCH_LOOK_MIN, Number(savedTouchSettings.lookScale)))
      : TOUCH_LOOK_SCALE
    this._leftHanded = savedTouchSettings.leftHanded === true
    this._controlSize = Number.isFinite(Number(savedTouchSettings.controlSize))
      ? Math.min(125, Math.max(80, Number(savedTouchSettings.controlSize)))
      : 100
    this._controlOpacity = Number.isFinite(Number(savedTouchSettings.controlOpacity))
      ? Math.min(100, Math.max(35, Number(savedTouchSettings.controlOpacity)))
      : 78

    this._onKeyDown = (e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault() // ページのスクロールを防ぐ
      if (e.repeat) return
      this.keys.add(e.code)
      if (e.code === 'Space') this._jump = true
      // Ctrl/Cmd+R はブラウザの再読み込みなので、リセットとして扱わない
      if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !e.altKey) this._reset = true
    }
    this._onKeyUp = (e) => this.keys.delete(e.code)
    // 画面を離れたとき、キーが押しっぱなしになったり、ドラッグ・タッチが続いたりしないようにする
    this._clear = () => { this.keys.clear(); this._dragging = false; this._resetTouch() }
    this._onVisibility = () => { if (document.hidden) this._clear() }

    target.addEventListener('keydown', this._onKeyDown)
    target.addEventListener('keyup', this._onKeyUp)
    window.addEventListener('blur', this._clear)
    document.addEventListener('visibilitychange', this._onVisibility)

    if (this.mouseLook) this._bindMouse()
    if (this.touchEnabled) this._bindTouch(uiParent)
  }

  // ---------------- マウス ----------------

  _bindMouse() {
    this._onPointerDown = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || this.forceTouch) return // マウスの左ボタンだけ(タッチは対象外)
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

  // ---------------- タッチ ----------------

  _makeEl(className, text) {
    const el = document.createElement('div')
    el.className = className
    if (text) el.textContent = text
    return el
  }

  _bindTouch(uiParent) {
    const ui = this._makeEl('touch-ui')
    const base = this._makeEl('touch-stick')
    const knob = this._makeEl('touch-stick-knob')
    base.appendChild(knob)
    const jump = this._makeEl('touch-btn touch-jump', 'ジャンプ')
    const dash = this._makeEl('touch-btn touch-dash', 'ダッシュ')
    const climb = this._makeEl('touch-btn touch-climb', '壁登り')
    const settingsButton = this._makeEl('touch-settings-button', '操作設定')
    settingsButton.setAttribute('role', 'button')
    settingsButton.tabIndex = 0
    const settings = this._makeEl('touch-settings')
    const settingsCard = this._makeEl('touch-settings-card')
    const settingsTitle = this._makeEl('touch-settings-title', 'TOUCH CONTROL / 操作設定')
    const sensitivityLabel = this._makeEl('touch-sensitivity-label', 'カメラ感度')
    const sensitivityValue = this._makeEl('touch-sensitivity-value', this._lookScale.toFixed(2))
    const sensitivity = document.createElement('input')
    sensitivity.type = 'range'
    sensitivity.min = String(TOUCH_LOOK_MIN)
    sensitivity.max = String(TOUCH_LOOK_MAX)
    sensitivity.step = '0.05'
    sensitivity.value = String(this._lookScale)
    sensitivity.className = 'touch-sensitivity'
    sensitivity.setAttribute('aria-label', 'カメラ感度')
    const sizeLabel = this._makeEl('touch-sensitivity-label', '操作ボタンの大きさ')
    const sizeValue = this._makeEl('touch-sensitivity-value', this._controlSize + '%')
    const sizeSlider = document.createElement('input')
    sizeSlider.type = 'range'
    sizeSlider.min = '80'
    sizeSlider.max = '125'
    sizeSlider.step = '5'
    sizeSlider.value = String(this._controlSize)
    sizeSlider.className = 'touch-sensitivity'
    sizeSlider.setAttribute('aria-label', '操作ボタンの大きさ')
    const opacityLabel = this._makeEl('touch-sensitivity-label', '操作パネルの透明度')
    const opacityValue = this._makeEl('touch-sensitivity-value', this._controlOpacity + '%')
    const opacitySlider = document.createElement('input')
    opacitySlider.type = 'range'
    opacitySlider.min = '35'
    opacitySlider.max = '100'
    opacitySlider.step = '5'
    opacitySlider.value = String(this._controlOpacity)
    opacitySlider.className = 'touch-sensitivity'
    opacitySlider.setAttribute('aria-label', '操作パネルの透明度')
    const handedButton = this._makeEl('touch-handed-button', '左手操作に切り替え')
    handedButton.setAttribute('role', 'button')
    const closeSettings = this._makeEl('touch-settings-close', '閉じる')
    closeSettings.setAttribute('role', 'button')
    settingsCard.append(settingsTitle, sensitivityLabel, sensitivityValue, sensitivity, sizeLabel, sizeValue, sizeSlider, opacityLabel, opacityValue, opacitySlider, handedButton, closeSettings)
    settings.appendChild(settingsCard)
    for (const b of [jump, dash, settingsButton, handedButton, closeSettings]) b.setAttribute('aria-label', b.textContent)
    ui.append(base, dash, jump, climb, settingsButton, settings)
    ui.style.setProperty('--control-scale', String(this._controlSize / 100))
    ui.style.setProperty('--control-opacity', String(this._controlOpacity / 100))
    ui.classList.toggle('left-handed', this._leftHanded)
    handedButton.textContent = this._leftHanded ? '右手操作に切り替え' : '左手操作に切り替え'
    uiParent.appendChild(ui)
    this._ui = { root: ui, base, knob, jump, dash, climb, settingsButton, settings, sensitivity, sensitivityValue, sizeSlider, sizeValue, opacitySlider, opacityValue, handedButton, closeSettings }

    const isTouchPointer = (e) => e.pointerType !== 'mouse' || this.forceTouch
    const s = this._stick
    const l = this._lookTouch

    // 画面(3D描画面)を触ったとき: 左半分=スティック、右半分=視点(ボタンはボタン自身が受け取る)
    this._onTouchDown = (e) => {
      if (!isTouchPointer(e)) return
      e.preventDefault()
      const rect = this.canvas.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const onStickSide = this._leftHanded ? x >= rect.width / 2 : x < rect.width / 2
      if (onStickSide) {
        if (s.id === null) {
          this._startStick(e.pointerId, x, y, rect)
          try { this.canvas.setPointerCapture(e.pointerId) } catch (_) {}
        }
      } else if (this.mouseLook && l.id === null) {
        l.id = e.pointerId; l.x = e.clientX; l.y = e.clientY
        try { this.canvas.setPointerCapture(e.pointerId) } catch (_) {}
      }
    }
    this._onTouchMove = (e) => {
      if (e.pointerId === s.id) {
        this._moveStick(e.clientX - s.left, e.clientY - s.top)
      } else if (e.pointerId === l.id) {
        this._look.x += clampDelta((e.clientX - l.x) * this._lookScale)
        this._look.y += clampDelta((e.clientY - l.y) * this._lookScale)
        l.x = e.clientX; l.y = e.clientY
      }
    }
    this._onTouchEnd = (e) => {
      if (e.pointerId === s.id) this._endStick()
      if (e.pointerId === l.id) l.id = null
      if (e.pointerId === this._jumpId) { this._jumpId = null; jump.classList.remove('down') }
      if (e.pointerId === this._climbId) { this._climbId = null; this._climbPressed = false; climb.classList.remove('down') }
      if (e.pointerId === this._dashId) {
        this._dashId = null
        dash.classList.remove('down')
        if (DASH_BUTTON_MODE === 'hold') this._dashPressed = false
      }
      // Release capture only for the finger that ended; other fingers keep their own control.
      try { if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId) } catch (_) {}
    }

    // ボタン
    this._onJumpDown = (e) => {
      e.preventDefault(); e.stopPropagation()
      this._jumpId = e.pointerId
      try { jump.setPointerCapture(e.pointerId) } catch (_) {}
      jump.classList.add('down')
      this._jump = true
    }
    this._onClimbDown = (e) => {
      e.preventDefault(); e.stopPropagation()
      this._climbId = e.pointerId
      this._climbPressed = true
      try { climb.setPointerCapture(e.pointerId) } catch (_) {}
      climb.classList.add('down')
    }
    this._onDashDown = (e) => {
      e.preventDefault(); e.stopPropagation()
      this._dashId = e.pointerId
      try { dash.setPointerCapture(e.pointerId) } catch (_) {}
      dash.classList.add('down')
      if (DASH_BUTTON_MODE === 'hold') this._dashPressed = true
      else this._dashLatched = !this._dashLatched
    }
    this._onSettingsClick = (e) => { e.preventDefault(); e.stopPropagation(); settings.classList.add('open') }
    this._onSettingsClose = (e) => { e.preventDefault(); e.stopPropagation(); settings.classList.remove('open') }
    this._onSensitivity = () => {
      this._lookScale = Number(sensitivity.value)
      sensitivityValue.textContent = this._lookScale.toFixed(2)
      this._saveTouchSettings()
    }
    this._onSize = () => {
      const scale = Number(sizeSlider.value) / 100
      ui.style.setProperty('--control-scale', String(scale))
      this._controlSize = Number(sizeSlider.value)
      sizeValue.textContent = sizeSlider.value + '%'
      this._saveTouchSettings()
    }
    this._onOpacity = () => {
      const opacity = Number(opacitySlider.value) / 100
      ui.style.setProperty('--control-opacity', String(opacity))
      this._controlOpacity = Number(opacitySlider.value)
      opacityValue.textContent = opacitySlider.value + '%'
      this._saveTouchSettings()
    }
    this._onHandedness = (e) => {
      e.preventDefault(); e.stopPropagation()
      this._leftHanded = !this._leftHanded
      ui.classList.toggle('left-handed', this._leftHanded)
      handedButton.textContent = this._leftHanded ? '右手操作に切り替え' : '左手操作に切り替え'
      this._saveTouchSettings()
    }

    // 意図しないスクロール・拡大・長押しメニューを防ぐ
    this._stop = (e) => { if (e.target === sensitivity) return; e.preventDefault() }
    this._touchOpts = { passive: false }

    this.canvas.addEventListener('pointerdown', this._onTouchDown)
    jump.addEventListener('pointerdown', this._onJumpDown)
    dash.addEventListener('pointerdown', this._onDashDown)
    climb.addEventListener('pointerdown', this._onClimbDown)
    settingsButton.addEventListener('pointerdown', this._onSettingsClick)
    closeSettings.addEventListener('pointerdown', this._onSettingsClose)
    sensitivity.addEventListener('input', this._onSensitivity)
    sizeSlider.addEventListener('input', this._onSize)
    opacitySlider.addEventListener('input', this._onOpacity)
    handedButton.addEventListener('pointerdown', this._onHandedness)
    window.addEventListener('pointermove', this._onTouchMove)
    window.addEventListener('pointerup', this._onTouchEnd)
    window.addEventListener('pointercancel', this._onTouchEnd)
    for (const el of [this.canvas, ui]) {
      el.addEventListener('touchmove', this._stop, this._touchOpts)
      el.addEventListener('contextmenu', this._stop)
    }
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, this._stop) // iOSのピンチ拡大
  }

  _saveTouchSettings() {
    try {
      localStorage.setItem('magicTower.touchSettings', JSON.stringify({
        lookScale: this._lookScale,
        leftHanded: this._leftHanded,
        controlSize: this._controlSize,
        controlOpacity: this._controlOpacity,
      }))
    } catch (_) { /* 保存できない場合もゲーム操作は継続する */ }
  }

  _startStick(id, x, y, rect) {
    const s = this._stick
    const ui = this._ui
    s.r = Math.max(40, ui.base.getBoundingClientRect().width / 2)
    // スティックは触った場所に出す(画面の外にはみ出さない範囲で)
    const m = s.r + 8
    s.ox = Math.min(Math.max(x, m), Math.max(m, rect.width - m))
    s.oy = Math.min(Math.max(y, m), Math.max(m, rect.height - m))
    s.left = rect.left
    s.top = rect.top
    s.id = id
    s.x = 0
    s.y = 0
    ui.base.style.left = s.ox - s.r + 'px'
    ui.base.style.top = s.oy - s.r + 'px'
    ui.base.style.bottom = 'auto'
    ui.base.classList.add('active')
    this._moveStick(x, y)
  }

  _moveStick(x, y) {
    const s = this._stick
    let dx = x - s.ox
    let dy = y - s.oy
    const d = Math.hypot(dx, dy)
    if (d > s.r) { dx = (dx / d) * s.r; dy = (dy / d) * s.r }
    s.x = dx / s.r
    s.y = dy / s.r
    this._ui.knob.style.transform = `translate(${dx}px, ${dy}px)`
  }

  _endStick() {
    const s = this._stick
    s.id = null
    s.x = 0
    s.y = 0
    this._dashLatched = false // 止まったらダッシュも切る
    if (!this._ui) return
    this._ui.base.classList.remove('active')
    this._ui.base.style.left = ''
    this._ui.base.style.top = ''
    this._ui.base.style.bottom = ''
    this._ui.knob.style.transform = ''
  }

  _resetTouch() {
    if (!this.touchEnabled) return
    this._endStick()
    this._lookTouch.id = null
    this._jumpId = null
    this._dashId = null
    this._dashPressed = false
    this._dashLatched = false
    this._climbPressed = false
    this._climbId = null
    this._ui.jump.classList.remove('down')
    this._ui.climb.classList.remove('down')
  }

  // ---------------- 毎フレーム ----------------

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

    // スティックを触っている間は、スティックを優先する(倒した量が速さになる)
    const s = this._stick
    if (s.id !== null) {
      const m = Math.hypot(s.x, s.y)
      if (m > STICK_DEADZONE) {
        const strength = Math.min(1, (m - STICK_DEADZONE) / (1 - STICK_DEADZONE))
        x = (s.x / m) * strength
        y = (-s.y / m) * strength // 画面の上方向が「前」
      } else {
        x = 0
        y = 0
      }
    }
    this.move.x = x
    this.move.y = y

    this.dashHeld = k.has('ShiftLeft') || k.has('ShiftRight') || this._dashPressed || this._dashLatched
    this.climbHeld = k.has('KeyE') || this._climbPressed
    if (this._ui) {
      const on = this._dashPressed || this._dashLatched
      if (on !== this._dashOn) {
        this._dashOn = on
        this._ui.dash.classList.toggle('on', on)
      }
    }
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
    if (this.touchEnabled) {
      this._resetTouch()
      this.canvas.removeEventListener('pointerdown', this._onTouchDown)
      this._ui.jump.removeEventListener('pointerdown', this._onJumpDown)
      this._ui.dash.removeEventListener('pointerdown', this._onDashDown)
      this._ui.climb.removeEventListener('pointerdown', this._onClimbDown)
      this._ui.settingsButton.removeEventListener('pointerdown', this._onSettingsClick)
      this._ui.closeSettings.removeEventListener('pointerdown', this._onSettingsClose)
      this._ui.sensitivity.removeEventListener('input', this._onSensitivity)
      this._ui.sizeSlider.removeEventListener('input', this._onSize)
      this._ui.opacitySlider.removeEventListener('input', this._onOpacity)
      this._ui.handedButton.removeEventListener('pointerdown', this._onHandedness)
      window.removeEventListener('pointermove', this._onTouchMove)
      window.removeEventListener('pointerup', this._onTouchEnd)
      window.removeEventListener('pointercancel', this._onTouchEnd)
      for (const el of [this.canvas, this._ui.root]) {
        el.removeEventListener('touchmove', this._stop, this._touchOpts)
        el.removeEventListener('contextmenu', this._stop)
      }
      for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.removeEventListener(t, this._stop)
      this._ui.root.remove()
    }
  }
}
