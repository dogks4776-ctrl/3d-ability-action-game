import './style.css'
import { Engine } from './core/Engine.js'
import { FollowCamera } from './core/FollowCamera.js'
import { Input } from './core/Input.js'
import { createPhysics } from './core/Physics.js'
import { Player } from './player/Player.js'
import { Stage } from './world/Stage.js'

const container = document.querySelector('#app')

// ?orbit を付けて開くと、STEP 3-3 の周回カメラで表示する
const params = new URLSearchParams(location.search)
const orbitMode = params.has('orbit')
// タッチ端末ではスティックとボタンを出す。PCで試すときは ?touch を付ける(マウスでもタッチ操作の確認ができる)
const forceTouch = params.has('touch')
const isTouchDevice = forceTouch || (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches)

function showFatal(message) {
  const el = document.createElement('div')
  el.className = 'fatal'
  el.textContent = message
  container.appendChild(el)
}

/** 操作の案内(マウスで視点を動かせる端末向け)。カーソルを固定している間は隠す。 */
function createHint() {
  const el = document.createElement('div')
  el.className = 'hint'
  el.textContent = 'クリックで視点操作(Escで解除) / WASD 移動 / Shift ダッシュ / Space ジャンプ / R リセット'
  container.appendChild(el)
  return el
}

/**
 * 周回カメラ(STEP 3-3 の動きそのまま): ステージをゆっくり回って、描画ループとライトの確認ができる。
 * ?orbit のときだけ使う。
 */
function setupIdleCamera(engine) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const radius = 24
  const height = 8
  const speed = reduce ? 0 : 0.07 // rad/秒
  engine.onUpdate((dt, elapsed) => {
    const a = 0.6 + elapsed * speed
    engine.camera.position.set(Math.sin(a) * radius, height, Math.cos(a) * radius)
    engine.camera.lookAt(0, 3, 0)
  })
}

try {
  const engine = new Engine(container)
  const stage = new Stage(engine.scene, {
    maxAnisotropy: engine.renderer.capabilities.getMaxAnisotropy(),
  })
  engine.onUpdate((dt, elapsed) => stage.update(dt, elapsed))

  // 視点操作(マウス・タッチのスワイプ)は追従カメラのときだけ有効(?orbit では、3-3 と同じく視点に反応しない)
  const input = new Input({
    canvas: engine.renderer.domElement,
    mouseLook: !orbitMode,
    touch: isTouchDevice,
    forceTouch,
    uiParent: container,
  })
  const player = new Player()
  engine.scene.add(player.object)

  const followCam = orbitMode ? null : new FollowCamera(engine.camera)
  const hint = followCam && !isTouchDevice ? createHint() : null // 案内はマウス向け(タッチ端末では出さない)
  // 移動の基準になるカメラの向き。周回カメラのときは、カメラの位置から求める。
  const cameraYaw = () =>
    followCam ? followCam.yaw : Math.atan2(engine.camera.position.x, engine.camera.position.z)

  engine.onUpdate((dt) => {
    input.update()
    if (followCam) {
      const look = input.consumeLook()
      followCam.rotate(look.x, look.y)
    }
    if (input.consumeReset()) {
      player.reset()
      if (followCam) followCam.resetView()
    }
    player.update(dt, input, cameraYaw())
    if (followCam) followCam.update(dt, player.position)
    if (hint && hint.hidden !== input.locked) hint.hidden = input.locked // 視点操作中は案内を隠す
  })

  if (orbitMode) setupIdleCamera(engine)
  engine.start()

  // 開発中のみ: ブラウザのコンソールから触れるようにする
  if (import.meta.env.DEV) window.game = { engine, stage, player, input, followCam }

  // 物理(Rapier)。読み込みを待たずにゲームを始め、準備できたら毎フレーム進める。
  // 失敗したら null になり、判定なしで今までどおり動く。(3-5a では物理を使うものはまだない)
  createPhysics().then((physics) => {
    if (!physics) return
    engine.onUpdate((dt) => physics.update(dt))
    if (import.meta.env.DEV) window.game.physics = physics
  })
} catch (err) {
  console.error(err)
  showFatal('3D表示を開始できませんでした。WebGLに対応したブラウザで開いてください。')
}
