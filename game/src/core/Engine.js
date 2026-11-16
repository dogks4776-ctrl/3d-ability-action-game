import * as THREE from 'three'

/**
 * 描画の土台。レンダラー・シーン・カメラ・描画ループ・リサイズだけを担当する。
 * ゲームの中身(地形・プレイヤー・魔法など)は持たない。
 *
 * 使い方:
 *   const engine = new Engine(container)
 *   engine.onUpdate((dt, elapsed) => { ... })   // 毎フレーム呼ばれる(dtは秒)
 *   engine.start()
 */
export class Engine {
  /**
   * @param {HTMLElement} container canvasを入れる要素
   * @param {{ maxPixelRatio?: number, antialias?: boolean, baseFov?: number }} [options]
   *   maxPixelRatio: 高解像度端末の描画負荷の上限(将来の品質設定で切り替える想定)
   */
  constructor(container, { maxPixelRatio = 2, antialias = true, baseFov = 55 } = {}) {
    this.container = container
    this.maxPixelRatio = maxPixelRatio
    this.baseFov = baseFov // 横長画面での縦方向の視野角(度)

    this.renderer = new THREE.WebGLRenderer({
      antialias,
      powerPreference: 'high-performance',
    })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(baseFov, 1, 0.1, 1000)
    this.camera.position.set(0, 7, 22)

    this.elapsed = 0
    this._updaters = []
    this._last = null
    this._width = 0
    this._height = 0
    this._pixelRatio = 0

    this._tick = this._tick.bind(this)
    this._resize = this._resize.bind(this)
    this._onContextLost = (e) => e.preventDefault() // 復帰できるようにする
    this._onContextRestored = () => { this._last = null; this._resize(true) }

    this.renderer.domElement.addEventListener('webglcontextlost', this._onContextLost)
    this.renderer.domElement.addEventListener('webglcontextrestored', this._onContextRestored)

    // コンテナの大きさ変化(回転・アドレスバーの出入り・ウィンドウ変更)を監視
    this._resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(this._resize) : null
    if (this._resizeObserver) this._resizeObserver.observe(container)
    window.addEventListener('resize', this._resize)
    window.addEventListener('orientationchange', this._resize)

    this._resize(true)
  }

  /** 毎フレームの更新処理を登録する。登録解除用の関数を返す。 */
  onUpdate(fn) {
    this._updaters.push(fn)
    return () => {
      const i = this._updaters.indexOf(fn)
      if (i >= 0) this._updaters.splice(i, 1)
    }
  }

  setMaxPixelRatio(value) {
    this.maxPixelRatio = value
    this._resize(true)
  }

  start() {
    this._last = null
    this.renderer.setAnimationLoop(this._tick)
  }

  stop() {
    this.renderer.setAnimationLoop(null)
  }

  _tick(timeMs) {
    const t = timeMs / 1000
    // タブ復帰などで時間が飛んでも、動きが跳ばないよう上限を設ける
    const dt = this._last === null ? 0 : Math.min(t - this._last, 0.1)
    this._last = t
    this.elapsed += dt
    for (const fn of this._updaters) fn(dt, this.elapsed)
    this.renderer.render(this.scene, this.camera)
  }

  _resize(force = false) {
    const w = Math.max(1, this.container.clientWidth)
    const h = Math.max(1, this.container.clientHeight)
    const pr = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio)
    if (force !== true && w === this._width && h === this._height && pr === this._pixelRatio) return
    this._width = w
    this._height = h
    this._pixelRatio = pr

    this.renderer.setPixelRatio(pr)
    this.renderer.setSize(w, h, false) // canvasの見た目の大きさはCSS(100%)で決める

    const aspect = w / h
    this.camera.aspect = aspect
    // 縦長画面(スマホ縦持ち)では、横幅が極端に狭く見えないよう縦の視野角を広げる
    if (aspect < 1) {
      const halfH = Math.tan(THREE.MathUtils.degToRad(this.baseFov) / 2) / aspect
      this.camera.fov = Math.min(100, THREE.MathUtils.radToDeg(2 * Math.atan(halfH)))
    } else {
      this.camera.fov = this.baseFov
    }
    this.camera.updateProjectionMatrix()
  }

  dispose() {
    this.stop()
    if (this._resizeObserver) this._resizeObserver.disconnect()
    window.removeEventListener('resize', this._resize)
    window.removeEventListener('orientationchange', this._resize)
    this.renderer.domElement.removeEventListener('webglcontextlost', this._onContextLost)
    this.renderer.domElement.removeEventListener('webglcontextrestored', this._onContextRestored)
    this._updaters.length = 0
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
