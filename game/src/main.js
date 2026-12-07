import './style.css'
import { Engine } from './core/Engine.js'
import { FollowCamera } from './core/FollowCamera.js'
import { Input } from './core/Input.js'
import { createPhysics } from './core/Physics.js'
import { Player } from './player/Player.js'
import { Stage } from './world/Stage.js'
import { BattleSystem } from './gameplay/BattleSystem.js'

const container = document.querySelector('#app')
const params = new URLSearchParams(location.search)
const orbitMode = params.has('orbit')
const forceTouch = params.has('touch')
const isTouchDevice = forceTouch || (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches)

function showFatal(message) {
  const el = document.createElement('div')
  el.className = 'fatal'
  el.textContent = message
  container.appendChild(el)
}

function createHint() {
  const el = document.createElement('div')
  el.className = 'hint'
  el.textContent = 'クリックで視点操作 / WASD 移動 / J 斬撃 / K 火球 / V 視点切替 / Shift ダッシュ・壁走り / E 壁登り / Space ジャンプ・壁蹴り'
  container.appendChild(el)
  return el
}

try {
  const engine = new Engine(container, { baseFov: 68 })
  const stage = new Stage(engine.scene, { maxAnisotropy: engine.renderer.capabilities.getMaxAnisotropy() })
  const input = new Input({
    canvas: engine.renderer.domElement,
    mouseLook: !orbitMode,
    touch: isTouchDevice,
    forceTouch,
    uiParent: container,
  })
  const player = new Player()
  engine.scene.add(player.object)

  const followCam = orbitMode ? null : new FollowCamera(engine.camera, { distance: 6.2, height: 1.65, pitch: 0.22 })
  let viewMode = 'tps'
  let viewYaw = 0
  let viewPitch = 0.05
  let viewButton = null
  const hint = followCam && !isTouchDevice ? createHint() : null

  const battle = new BattleSystem({ scene: engine.scene, player, container, canvas: engine.renderer.domElement })
  battle.onToggleView = () => toggleView()
  viewButton = container.querySelector('.view-btn')

  function toggleView() {
    if (!followCam) return
    if (viewMode === 'tps') {
      viewYaw = followCam.yaw
      viewPitch = followCam.pitch
      viewMode = 'fps'
      player.object.visible = false
    } else {
      followCam.yaw = viewYaw
      followCam.pitch = viewPitch
      followCam.snap()
      viewMode = 'tps'
      player.object.visible = true
    }
    if (viewButton) viewButton.innerHTML = (viewMode === 'fps' ? 'FPS' : 'TPS') + ' <small>V</small>'
    battle._say(viewMode === 'fps' ? '一人称視点' : '三人称視点')
  }

  const cameraYaw = () => viewMode === 'fps' ? viewYaw : (followCam ? followCam.yaw : 0)

  engine.onUpdate((dt) => {
    input.update()
    const look = input.consumeLook()
    if (viewMode === 'tps' && followCam) {
      followCam.rotate(look.x, look.y)
      viewYaw = followCam.yaw
      viewPitch = followCam.pitch
    } else if (viewMode === 'fps') {
      viewYaw -= look.x * 0.0022
      viewPitch = Math.max(-1.15, Math.min(1.15, viewPitch + look.y * 0.0022))
    }

    if (input.consumeReset()) {
      player.reset()
      if (followCam) followCam.resetView()
      viewYaw = 0
      viewPitch = 0.05
      viewMode = 'tps'
      player.object.visible = true
      if (viewButton) viewButton.innerHTML = 'TPS <small>V</small>'
    }

    if (input.keys?.has('KeyV') && !toggleView._held) {
      toggleView._held = true
      toggleView()
    } else if (!input.keys?.has('KeyV')) {
      toggleView._held = false
    }

    stage.update(dt)
    player.update(dt, input, cameraYaw())
    if (viewMode === 'fps') player.yaw = viewYaw + Math.PI
    if (viewMode === 'tps' && followCam) {
      followCam.update(dt, player.position)
    } else if (viewMode === 'fps') {
      const eye = player.position.clone().add(new (player.position.constructor)(0, 1.62, 0))
      engine.camera.position.copy(eye)
      const cp = Math.cos(viewPitch)
      const direction = new (player.position.constructor)(Math.sin(viewYaw) * cp, Math.sin(viewPitch), -Math.cos(viewYaw) * cp)
      engine.camera.lookAt(eye.clone().add(direction))
    }
    battle.update(dt)
    if (hint && hint.hidden !== input.locked) hint.hidden = input.locked
  })

  engine.start()
  if (import.meta.env.DEV) window.game = { engine, stage, player, input, followCam, battle, get viewMode() { return viewMode } }

  createPhysics().then((physics) => {
    if (!physics) return
    engine.onUpdate((dt) => physics.update(dt))
    if (import.meta.env.DEV) window.game.physics = physics
  })
} catch (err) {
  console.error(err)
  showFatal('3D表示を開始できませんでした。WebGLに対応したブラウザで開いてください。')
}
