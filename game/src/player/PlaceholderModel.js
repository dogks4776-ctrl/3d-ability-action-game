import * as THREE from 'three'

/**
 * 仮のプレイヤーの見た目(参考動画に合わせた、縁がオレンジに光る赤い箱)。
 * 将来のGLBキャラも同じ形 { root, update(dt, player), dispose() } で作れば、
 * player.setModel() で差し替えられる。
 *
 * root の原点は足元。+Z が前(暗い面が前側)。
 */
export class PlaceholderModel {
  constructor() {
    this.root = new THREE.Group()
    this.root.name = 'PlaceholderModel'
    this.lean = 0

    const W = 0.7
    const H = 1.7
    const D = 0.5

    this._body = new THREE.Group() // 足元を軸に前傾させるための入れ物
    this.root.add(this._body)

    this._geos = [new THREE.BoxGeometry(W, H, D), new THREE.BoxGeometry(W * 0.62, H * 0.34, 0.04)]
    this._mats = [
      new THREE.MeshStandardMaterial({ color: 0xc9241a, roughness: 0.5, metalness: 0.05, emissive: 0x3a0804 }),
      new THREE.MeshStandardMaterial({ color: 0x120a0a, roughness: 0.7 }),
      new THREE.MeshBasicMaterial({ color: 0xff7a1a, side: THREE.BackSide }), // 縁取り(裏面を少し大きく描く)
    ]

    const body = new THREE.Mesh(this._geos[0], this._mats[0])
    body.position.y = H / 2
    body.castShadow = true

    const rim = new THREE.Mesh(this._geos[0], this._mats[2])
    rim.position.y = H / 2
    rim.scale.set(1.09, 1.04, 1.09)

    const face = new THREE.Mesh(this._geos[1], this._mats[1]) // 前側の暗い面
    face.position.set(0, H * 0.72, D / 2 + 0.021)

    this._body.add(rim, body, face)
  }

  update(dt, player) {
    const target = player.state === 'dash' ? 0.28 : player.state === 'run' ? 0.1 : 0
    this.lean += (target - this.lean) * (1 - Math.exp(-12 * dt))
    this._body.rotation.x = this.lean // +で前(+Z)へ傾く
  }

  dispose() {
    this._geos.forEach((g) => g.dispose())
    this._mats.forEach((m) => m.dispose())
  }
}
