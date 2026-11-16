import './style.css'
import { Engine } from './core/Engine.js'
import { Stage } from './world/Stage.js'

const container = document.querySelector('#app')

function showFatal(message) {
  const el = document.createElement('div')
  el.className = 'fatal'
  el.textContent = message
  container.appendChild(el)
}

/**
 * 仮のカメラ演出: ステージをゆっくり周回して、描画ループとライトの確認ができるようにする。
 * プレイヤー用のカメラを作るときに、この関数ごと置き換える。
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
  setupIdleCamera(engine)
  engine.start()

  // 開発中のみ: ブラウザのコンソールから触れるようにする
  if (import.meta.env.DEV) window.game = { engine, stage }
} catch (err) {
  console.error(err)
  showFatal('3D表示を開始できませんでした。WebGLに対応したブラウザで開いてください。')
}
