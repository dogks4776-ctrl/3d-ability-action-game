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
  tex.repeat.set(6, 7)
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

    this.time = 0
    this._buildLights(shadowMapSize)
    this._buildGround(maxAnisotropy)
    this._buildLandmarks()
    this._buildAtmosphere()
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
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(48, 56), mat)
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true
    this.ground.name = 'Ground'
    this.group.add(this.ground)
  }

  _buildLandmarks() {
    // 1F: enclosed stone corridor with walls, vault ceiling, pillars and magic seal.
    const stone = new THREE.MeshStandardMaterial({ color: 0x393744, roughness: 0.88, metalness: 0.08 })
    const darkStone = new THREE.MeshStandardMaterial({ color: 0x242532, roughness: 0.92 })
    const trim = new THREE.MeshStandardMaterial({ color: 0x89745b, roughness: 0.62, metalness: 0.28 })
    const crystal = new THREE.MeshStandardMaterial({ color: 0x4ac7e8, emissive: 0x147b9c, emissiveIntensity: 1.8, roughness: 0.25 })
    const addBox = (name, size, pos, material, cast = true) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material)
      mesh.name = name
      mesh.position.set(...pos)
      mesh.castShadow = cast
      mesh.receiveShadow = true
      this.group.add(mesh)
      return mesh
    }
    addBox('FloorFoundation', [48.5, 0.7, 56.5], [0, -0.48, -2], darkStone, false)
    addBox('VaultCeiling', [48, 1.2, 56], [0, 11.8, -2], darkStone, false)
    addBox('RearWall', [48, 12, 1.2], [0, 5.5, -29.5], stone)
    addBox('FrontWall', [48, 12, 1.2], [0, 5.5, 25.5], stone)
    addBox('LeftWall', [1.2, 12, 56], [-24, 5.5, -2], stone)
    addBox('RightWall', [1.2, 12, 56], [24, 5.5, -2], stone)
    for (const y of [0.35, 3.2, 8.9, 11.1]) {
      addBox('LeftWallTrim', [0.22, 0.22, 55], [-23.35, y, -2], trim, false)
      addBox('RightWallTrim', [0.22, 0.22, 55], [23.35, y, -2], trim, false)
      addBox('RearWallTrim', [47, 0.22, 0.22], [0, y, -28.8], trim, false)
      addBox('FrontWallTrim', [47, 0.22, 0.22], [0, y, 24.8], trim, false)
    }
    for (const z of [-20, -8, 4, 16]) for (const x of [-19.5, 19.5]) {
      addBox('PillarBase', [2.1, 0.65, 2.1], [x, 0.32, z], darkStone)
      addBox('Pillar', [1.35, 8.8, 1.35], [x, 4.9, z], stone)
      addBox('PillarCapital', [2.0, 0.65, 2.0], [x, 9.35, z], trim)
    }
    for (const z of [-20, -8, 4, 16]) for (const x of [-23.25, 23.25]) {
      addBox('WallRune', [0.12, 2.4, 1.0], [x, 5.5, z], crystal, false)
      const lamp = new THREE.PointLight(0x48c9f4, 2.2, 11)
      lamp.position.set(x * 0.94, 6.0, z)
      this.group.add(lamp)
    }
    for (const z of [-22, -10, 2, 14, 22]) addBox('CeilingBeam', [46, 0.55, 0.75], [0, 10.95, z], stone)
    addBox('GateFrameLeft', [1.2, 7.5, 1.1], [-4.2, 3.75, -28.55], trim)
    addBox('GateFrameRight', [1.2, 7.5, 1.1], [4.2, 3.75, -28.55], trim)
    addBox('GateLintel', [9.5, 1.2, 1.1], [0, 7.5, -28.55], trim)
    addBox('GateDarkness', [7.6, 6.3, 0.25], [0, 3.5, -28.0], darkStone, false)
    const seal = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.12, 12, 48), crystal)
    seal.position.set(0, 4.0, -27.75)
    this.seal = seal
    this.crystalMaterial = crystal
    this.group.add(seal)
    const sealLight = new THREE.PointLight(0x35bce9, 3.5, 16)
    sealLight.position.set(0, 4.0, -25)
    this.group.add(sealLight)
  }

  _buildAtmosphere() {
    // Low-cost drifting motes add depth to the enclosed stone corridor.
    const count = 42
    const positions = new Float32Array(count * 3)
    this.dustBase = new Float32Array(count * 3)
    this.dustPhase = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 42
      const y = 0.8 + Math.random() * 8.4
      const z = -26 + Math.random() * 48
      this.dustBase[i * 3] = positions[i * 3] = x
      this.dustBase[i * 3 + 1] = positions[i * 3 + 1] = y
      this.dustBase[i * 3 + 2] = positions[i * 3 + 2] = z
      this.dustPhase[i] = Math.random() * Math.PI * 2
    }
    this.dustGeometry = new THREE.BufferGeometry()
    this.dustGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.dustMaterial = new THREE.PointsMaterial({
      color: 0xb8eaff, size: 0.075, transparent: true, opacity: 0.42,
      depthWrite: false, sizeAttenuation: true,
    })
    this.dust = new THREE.Points(this.dustGeometry, this.dustMaterial)
    this.dust.name = 'FloatingArcaneDust'
    this.group.add(this.dust)
    this.torchLights = []
    for (const child of this.group.children) {
      if (child.isPointLight && child !== this.sealLight) this.torchLights.push({ light: child, base: child.intensity })
    }
  }

  update(dt) {
    this.time += Math.min(dt, 0.05)
    if (this.seal) {
      this.seal.rotation.z = Math.sin(this.time * 0.45) * 0.08
      this.seal.rotation.y = this.time * 0.12
    }
    if (this.crystalMaterial) this.crystalMaterial.emissiveIntensity = 1.55 + Math.sin(this.time * 1.8) * 0.28
    if (this.dust) {
      const attr = this.dustGeometry.attributes.position
      for (let i = 0; i < this.dustPhase.length; i++) {
        const k = i * 3
        const phase = this.dustPhase[i]
        attr.array[k] = this.dustBase[k] + Math.sin(this.time * 0.22 + phase) * 0.32
        attr.array[k + 1] = this.dustBase[k + 1] + Math.sin(this.time * 0.55 + phase) * 0.22
        attr.array[k + 2] = this.dustBase[k + 2] + Math.cos(this.time * 0.18 + phase) * 0.28
      }
      attr.needsUpdate = true
    }
    for (const entry of this.torchLights || []) {
      entry.light.intensity = entry.base * (0.91 + Math.sin(this.time * 3.1 + entry.light.position.z) * 0.045)
    }
  }

  dispose() {
    this.scene.remove(this.group)
    this.ground.geometry.dispose()
    this.ground.material.dispose()
    this._groundTexture.dispose()
    this.dustGeometry?.dispose()
    this.dustMaterial?.dispose()
    this.sun.shadow.map?.dispose()
    this.scene.background = null
    this.scene.fog = null
  }
}
