import * as THREE from 'three'

/**
 * 舞台(地面・空気感・ライト)。プレイヤー・敵・魔法・物理はここに含めない。
 * 将来: 物理ボディは別のシステムが追加し、Stageは見た目と環境だけを持つ。
 *
 * 目印の箱(landmarks)は、広さ・影・ライトの確認用の仮オブジェクト。
 * 本番のステージを作るときに差し替えてよい。
 */

const HAZE = 0xb9cde8 // 背景と霧の色(地平線を自然につなぐ)
const GROUND_SIZE = 1000
const TILE_METERS = 8 // 地面テクスチャ1枚が表す長さ(m)

// 再現性のある簡易乱数(同じ配置になる)
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function makeGridTexture(maxAnisotropy) {
  const px = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = px
  const g = canvas.getContext('2d')
  g.fillStyle = '#9b99a6'
  g.fillRect(0, 0, px, px)

  const cell = px / TILE_METERS // 1mごとの線
  g.strokeStyle = 'rgba(70, 68, 82, 0.28)'
  g.lineWidth = 2
  g.beginPath()
  for (let i = 1; i < TILE_METERS; i++) {
    g.moveTo(i * cell, 0); g.lineTo(i * cell, px)
    g.moveTo(0, i * cell); g.lineTo(px, i * cell)
  }
  g.stroke()
  // タイルの境目(8mごと)は少し濃く
  g.strokeStyle = 'rgba(50, 48, 62, 0.55)'
  g.lineWidth = 4
  g.strokeRect(0, 0, px, px)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(GROUND_SIZE / TILE_METERS, GROUND_SIZE / TILE_METERS)
  tex.anisotropy = Math.min(8, maxAnisotropy)
  return tex
}

export class Stage {
  /**
   * @param {THREE.Scene} scene
   * @param {{ shadowMapSize?: number, maxAnisotropy?: number }} [options]
   *   shadowMapSize: 影の解像度(端末性能に応じて切り替える想定)
   */
  constructor(scene, { shadowMapSize = 2048, maxAnisotropy = 4 } = {}) {
    this.scene = scene
    this.group = new THREE.Group()
    this.group.name = 'Stage'
    scene.add(this.group)

    scene.background = new THREE.Color(HAZE)
    scene.fog = new THREE.Fog(HAZE, 80, 420)

    this._buildLights(shadowMapSize)
    this._buildGround(maxAnisotropy)
    this._buildLandmarks()
  }

  _buildLights(shadowMapSize) {
    // 空と地面からの環境光
    this.hemi = new THREE.HemisphereLight(0xcfe2ff, 0x77727f, 1.1)
    this.group.add(this.hemi)

    // 太陽光(影あり)。将来はtargetを動かして、プレイヤー周辺だけ影を描く
    this.sun = new THREE.DirectionalLight(0xfff2dc, 2.6)
    this.sun.position.set(34, 56, 24)
    this.sun.castShadow = true
    const sh = this.sun.shadow
    sh.mapSize.set(shadowMapSize, shadowMapSize)
    sh.camera.left = -50
    sh.camera.right = 50
    sh.camera.top = 50
    sh.camera.bottom = -50
    sh.camera.near = 1
    sh.camera.far = 200
    sh.bias = -0.0005
    sh.normalBias = 0.05
    this.group.add(this.sun)
    this.group.add(this.sun.target)
  }

  _buildGround(maxAnisotropy) {
    this._groundTexture = makeGridTexture(maxAnisotropy)
    const mat = new THREE.MeshStandardMaterial({
      map: this._groundTexture,
      roughness: 0.95,
      metalness: 0,
    })
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE), mat)
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true
    this.ground.name = 'Ground'
    this.group.add(this.ground)
  }

  _buildLandmarks() {
    const r = rng(20261116)
    const tones = [0x5d5a68, 0x6a6776, 0x777483, 0x504e5b]
    this.landmarks = new THREE.Group()
    this.landmarks.name = 'Landmarks'
    const geo = new THREE.BoxGeometry(1, 1, 1)
    this._landmarkMats = tones.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }))

    for (let i = 0; i < 14; i++) {
      const w = 2 + r() * 4
      const d = 2 + r() * 4
      const h = 3 + r() * 11
      const angle = r() * Math.PI * 2
      const dist = 14 + r() * 30 // 中央(将来のスポーン位置)は空けておく
      const m = new THREE.Mesh(geo, this._landmarkMats[i % this._landmarkMats.length])
      m.scale.set(w, h, d)
      m.position.set(Math.cos(angle) * dist, h / 2, Math.sin(angle) * dist)
      m.rotation.y = r() * Math.PI
      m.castShadow = true
      m.receiveShadow = true
      this.landmarks.add(m)
    }
    this.group.add(this.landmarks)
  }

  /** 毎フレーム呼ばれる。今は動くものがないので何もしない。 */
  update(/* dt, elapsed */) {}

  dispose() {
    this.scene.remove(this.group)
    this.ground.geometry.dispose()
    this.ground.material.dispose()
    this._groundTexture.dispose()
    this.landmarks.children[0]?.geometry.dispose()
    this._landmarkMats.forEach((m) => m.dispose())
    this.sun.shadow.map?.dispose()
    this.scene.background = null
    this.scene.fog = null
  }
}
