import * as THREE from 'three'

/**
 * Procedural fantasy combat character.
 * Every limb is a separate pivot so attacks, locomotion and casting can blend.
 * The root origin is at the feet and +Z is forward.
 */
export class PlaceholderModel {
  constructor() {
    this.root = new THREE.Group()
    this.root.name = 'MagicKnightModel'
    this.rig = new THREE.Group()
    this.root.add(this.rig)

    this.clock = 0
    this.attackTime = 0
    this.attackDuration = 0.54
    this.attackCombo = 1
    this.castTime = 0
    this.castDuration = 0.72
    this.hitTime = 0
    this.wallKickTime = 0
    this.wallKickDuration = 0.38
    this.wallKickNormal = new THREE.Vector3()
    this._parts = []

    this.materials = {
      armor: new THREE.MeshStandardMaterial({ color: 0x9f201b, roughness: 0.38, metalness: 0.38, emissive: 0x260403 }),
      armorLight: new THREE.MeshStandardMaterial({ color: 0xe0442d, roughness: 0.32, metalness: 0.3, emissive: 0x3a0803 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x171b28, roughness: 0.52, metalness: 0.62 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xd59a45, roughness: 0.3, metalness: 0.75, emissive: 0x281303 }),
      glow: new THREE.MeshStandardMaterial({ color: 0xff9a42, emissive: 0xff4b16, emissiveIntensity: 2.6, roughness: 0.24 }),
      visor: new THREE.MeshStandardMaterial({ color: 0x101522, emissive: 0x2b8fff, emissiveIntensity: 1.7, metalness: 0.4, roughness: 0.25 }),
    }

    this.body = new THREE.Group()
    this.rig.add(this.body)
    this._box(this.body, [0.72, 0.78, 0.42], [0, 1.35, 0], this.materials.armor)
    this._box(this.body, [0.78, 0.18, 0.46], [0, 1.02, 0], this.materials.dark)
    this._box(this.body, [0.5, 0.22, 0.12], [0, 1.52, 0.235], this.materials.armorLight)
    this._sphere(this.body, 0.13, [0, 1.39, 0.255], this.materials.glow, [1, 1, 0.5])
    this._box(this.body, [0.76, 0.12, 0.48], [0, 1.77, 0], this.materials.gold)

    this.head = new THREE.Group()
    this.head.position.set(0, 1.98, 0)
    this.body.add(this.head)
    this._sphere(this.head, 0.27, [0, 0.12, 0], this.materials.dark, [0.92, 1.08, 0.86])
    this._box(this.head, [0.38, 0.13, 0.13], [0, 0.1, 0.22], this.materials.armorLight)
    this._box(this.head, [0.31, 0.055, 0.035], [0, 0.13, 0.267], this.materials.visor)
    this._box(this.head, [0.1, 0.2, 0.1], [0, 0.37, -0.015], this.materials.gold)

    this.leftShoulder = this._joint(this.body, [-0.49, 1.72, 0])
    this.rightShoulder = this._joint(this.body, [0.49, 1.72, 0])
    this._makeArm(this.leftShoulder, -1)
    this._makeArm(this.rightShoulder, 1)

    this.leftHip = this._joint(this.rig, [-0.22, 0.98, 0])
    this.rightHip = this._joint(this.rig, [0.22, 0.98, 0])
    this._makeLeg(this.leftHip, -1)
    this._makeLeg(this.rightHip, 1)

    this.weapon = new THREE.Group()
    this.rightShoulder.userData.wrist.add(this.weapon)
    this.weapon.position.set(0, -0.02, 0.015)
    this._box(this.weapon, [0.105, 0.25, 0.11], [0, -0.06, 0], this.materials.gold)
    this._box(this.weapon, [0.075, 0.2, 0.075], [0, -0.22, 0], this.materials.dark)
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.88, 0.055), this.materials.glow)
    blade.position.set(0, 0.31, 0)
    blade.rotation.x = Math.PI / 2
    blade.castShadow = true
    this.weapon.add(blade)
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.82, 0.025), this.materials.gold)
    edge.position.set(0.055, 0.31, 0.035)
    edge.rotation.x = Math.PI / 2
    this.weapon.add(edge)

    this._box(this.rig, [0.5, 0.12, 0.34], [0, 0.94, -0.015], this.materials.dark)
    this.aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.49, 0.018, 6, 36),
      new THREE.MeshBasicMaterial({ color: 0xff7437, transparent: true, opacity: 0.42 })
    )
    this.aura.rotation.x = Math.PI / 2
    this.aura.position.y = 0.06
    this.rig.add(this.aura)
  }

  _mesh(parent, geometry, material, position) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...position)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    this._parts.push(mesh)
    return mesh
  }

  _box(parent, size, position, material) {
    return this._mesh(parent, new THREE.BoxGeometry(...size), material, position)
  }

  _sphere(parent, radius, position, material, scale = [1, 1, 1]) {
    const mesh = this._mesh(parent, new THREE.IcosahedronGeometry(radius, 1), material, position)
    mesh.scale.set(...scale)
    return mesh
  }

  _joint(parent, position) {
    const joint = new THREE.Group()
    joint.position.set(...position)
    parent.add(joint)
    return joint
  }

  _makeArm(pivot, side) {
    this._sphere(pivot, 0.2, [0, -0.02, 0], this.materials.gold, [1, 1, 0.9])
    this._box(pivot, [0.28, 0.42, 0.3], [0, -0.25, 0], this.materials.armorLight)
    const elbow = this._joint(pivot, [0, -0.48, 0])
    pivot.userData.elbow = elbow
    this._box(elbow, [0.23, 0.38, 0.25], [0, -0.19, 0], this.materials.dark)
    this._sphere(elbow, 0.13, [0, -0.4, 0.015], this.materials.armor)
    const wrist = this._joint(elbow, [0, -0.42, 0.02])
    pivot.userData.wrist = wrist
    this._sphere(wrist, 0.105, [0, 0, 0], this.materials.gold)
    this._box(wrist, [0.18, 0.16, 0.18], [0, -0.08, 0.015], this.materials.dark)
    const hand = this._joint(wrist, [0, -0.15, 0.015])
    wrist.userData.hand = hand
    this._box(hand, [0.16, 0.17, 0.15], [0, -0.04, 0.02], this.materials.armorLight)
  }

  _makeLeg(pivot, side) {
    this._box(pivot, [0.29, 0.48, 0.31], [0, -0.24, 0], this.materials.armor)
    const knee = this._joint(pivot, [0, -0.47, 0])
    pivot.userData.knee = knee
    this._sphere(knee, 0.13, [0, 0, 0.035], this.materials.gold)
    this._box(knee, [0.25, 0.38, 0.27], [0, -0.19, 0], this.materials.dark)
    const ankle = this._joint(knee, [0, -0.39, 0.035])
    pivot.userData.ankle = ankle
    this._sphere(ankle, 0.105, [0, 0, 0], this.materials.gold)
    this._box(ankle, [0.32, 0.17, 0.43], [0, -0.025, 0.075], this.materials.armorLight)
  }

  playAttack(combo = 1) {
    this.attackCombo = Math.max(1, Math.min(3, combo))
    this.attackTime = this.attackDuration
    this.castTime = 0
  }

  playCast() {
    this.castTime = this.castDuration
    this.attackTime = 0
  }

  playHit() {
    this.hitTime = 0.22
  }

  playWallKick(normal) {
    this.wallKickTime = this.wallKickDuration
    if (normal) this.wallKickNormal.copy(normal)
  }

  update(dt, player) {
    this.clock += dt
    // Capture the current pose, then ease every joint toward the newly calculated pose.
    // This removes hard snaps when starting/stopping, jumping, landing and chaining attacks.
    const poseNodes = [
      this.body, this.head, this.leftHip, this.rightHip,
      this.leftHip.userData.knee, this.rightHip.userData.knee,
      this.leftHip.userData.ankle, this.rightHip.userData.ankle,
      this.leftShoulder, this.rightShoulder,
      this.leftShoulder.userData.elbow, this.rightShoulder.userData.elbow,
      this.leftShoulder.userData.wrist, this.rightShoulder.userData.wrist,
      this.leftShoulder.userData.wrist.userData.hand, this.rightShoulder.userData.wrist.userData.hand,
      this.weapon,
    ]
    const previousPose = poseNodes.map((node) => node.rotation.clone())
    this.locomotionBlend = THREE.MathUtils.damp(this.locomotionBlend ?? 0, player.speed > 0.35 ? 1 : 0, 10, dt)
    this.airBlend = THREE.MathUtils.damp(this.airBlend ?? 0, player.grounded ? 0 : 1, 14, dt)
    this.dashBlend = THREE.MathUtils.damp(this.dashBlend ?? 0, player.state === 'dash' ? 1 : 0, 12, dt)
    this.attackTime = Math.max(0, this.attackTime - dt)
    this.castTime = Math.max(0, this.castTime - dt)
    this.hitTime = Math.max(0, this.hitTime - dt)
    this.wallKickTime = Math.max(0, this.wallKickTime - dt)

    const moving = this.locomotionBlend > 0.015
    const dash = this.dashBlend > 0.015
    const airborne = this.airBlend > 0.015
    const runPhase = this.clock * (10.5 + this.dashBlend * 4.5)
    const wave = Math.sin(runPhase)
    const blend = (a, b, t) => a + (b - a) * t
    const smooth = (a, b, x) => {
      const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
      return t * t * (3 - 2 * t)
    }

    // Idle breathing and stride blend smoothly instead of snapping between poses.
    const locomotion = this.locomotionBlend
    const breath = Math.sin(this.clock * 2.2)
    this.body.position.y = breath * 0.018 + Math.abs(wave) * locomotion * 0.025
    this.body.rotation.x = (0.035 + this.dashBlend * 0.285) * locomotion + Math.sin(this.clock * 1.4) * 0.012
    this.body.rotation.z = moving ? Math.sin(runPhase * 0.5) * 0.045 : Math.sin(this.clock * 1.1) * 0.012
    this.body.rotation.y = moving ? Math.sin(runPhase * 0.5) * 0.045 : 0
    this.head.rotation.x = Math.sin(this.clock * 1.7) * 0.025
    this.head.rotation.y = Math.sin(this.clock * 0.8) * 0.035
    this.leftHip.rotation.x = moving ? wave * (dash ? 0.72 : 0.52) : 0
    this.rightHip.rotation.x = moving ? -wave * (dash ? 0.72 : 0.52) : 0
    this.leftHip.userData.knee.rotation.x = moving ? Math.max(0, -wave) * 0.72 : 0
    this.rightHip.userData.knee.rotation.x = moving ? Math.max(0, wave) * 0.72 : 0
    this.leftHip.userData.ankle.rotation.x = moving ? Math.max(0, wave) * -0.22 : 0
    this.rightHip.userData.ankle.rotation.x = moving ? Math.max(0, -wave) * -0.22 : 0
    this.leftShoulder.rotation.x = moving ? -wave * 0.48 : 0.08 + breath * 0.025
    this.leftShoulder.rotation.z = moving ? -0.08 : -0.12
    this.leftShoulder.userData.elbow.rotation.x = moving ? 0.18 : -0.12
    this.rightShoulder.rotation.x = moving ? wave * 0.48 : -0.12
    this.rightShoulder.rotation.z = moving ? 0.08 : 0.16
    this.rightShoulder.userData.elbow.rotation.x = moving ? 0.12 : -0.18
    this.rig.position.y = airborne ? Math.sin(this.clock * 12) * 0.012 : Math.abs(wave) * locomotion * 0.035
    this.rig.rotation.z = -this.dashBlend * 0.045
    this.aura.material.opacity = 0.34 + Math.sin(this.clock * 3.4) * 0.1
    this.aura.scale.setScalar(1 + Math.sin(this.clock * 2.6) * 0.035)

    if (airborne) {
      const rising = player.vy > 0
      const air = this.airBlend
      this.body.rotation.x = blend(this.body.rotation.x, rising ? -0.12 : 0.2, air)
      this.leftHip.rotation.x = blend(this.leftHip.rotation.x, -0.28, air)
      this.rightHip.rotation.x = blend(this.rightHip.rotation.x, -0.42, air)
      this.leftShoulder.rotation.x = blend(this.leftShoulder.rotation.x, -0.72, air)
      this.rightShoulder.rotation.x = blend(this.rightShoulder.rotation.x, -0.82, air)
      this.leftHip.userData.knee.rotation.x = blend(this.leftHip.userData.knee.rotation.x, 0.48, air)
      this.rightHip.userData.knee.rotation.x = blend(this.rightHip.userData.knee.rotation.x, 0.62, air)
    }

    // Wall traversal uses a compact, three-point climbing pose with both knees tucked.
    if (player.state === 'climb' || player.state === 'wallrun') {
      const climbing = player.state === 'climb'
      const cycle = Math.sin(this.clock * (climbing ? 5.2 : 10.5))
      this.body.rotation.x = -0.16
      this.body.rotation.z = player.wallNormal?.x ? player.wallNormal.x * -0.12 : 0
      this.head.rotation.x = -0.12
      this.leftShoulder.rotation.x = -1.45 + cycle * 0.16
      this.rightShoulder.rotation.x = -1.25 - cycle * 0.16
      this.leftShoulder.rotation.z = -0.3
      this.rightShoulder.rotation.z = 0.3
      this.leftShoulder.userData.elbow.rotation.x = -0.72
      this.rightShoulder.userData.elbow.rotation.x = -0.78
      this.leftShoulder.userData.wrist.rotation.x = 0.12
      this.rightShoulder.userData.wrist.rotation.x = -0.12
      this.leftHip.rotation.x = -0.58 + cycle * 0.2
      this.rightHip.rotation.x = -0.42 - cycle * 0.2
      this.leftHip.userData.knee.rotation.x = 0.92 + Math.max(0, cycle) * 0.18
      this.rightHip.userData.knee.rotation.x = 0.82 + Math.max(0, -cycle) * 0.18
      this.leftHip.userData.ankle.rotation.x = -0.22
      this.rightHip.userData.ankle.rotation.x = -0.18
      this.weapon.rotation.z = 0.16
    }

    // A wall kick has a readable push-off pose: the torso recoils, arms open and legs extend.
    if (this.wallKickTime > 0) {
      const progress = 1 - this.wallKickTime / this.wallKickDuration
      const kick = Math.sin(Math.PI * THREE.MathUtils.clamp(progress, 0, 1))
      const side = this.wallKickNormal.x || 0
      this.body.rotation.x += kick * 0.3
      this.body.rotation.z += side * kick * 0.22
      this.leftShoulder.rotation.x -= kick * 0.72
      this.rightShoulder.rotation.x -= kick * 0.72
      this.leftShoulder.rotation.z -= side * kick * 0.22
      this.rightShoulder.rotation.z -= side * kick * 0.22
      this.leftHip.rotation.x += kick * 0.62
      this.rightHip.rotation.x += kick * 0.62
      this.leftHip.userData.knee.rotation.x -= kick * 0.32
      this.rightHip.userData.knee.rotation.x -= kick * 0.32
      this.aura.material.opacity = Math.max(this.aura.material.opacity, 0.72 * kick)
      this.aura.scale.setScalar(1 + kick * 0.2)
    }

    // Three-hit combo: wind-up, directional cut, follow-through and recovery.
    if (this.attackTime > 0) {
      const t = 1 - this.attackTime / this.attackDuration
      const wind = 1 - smooth(0, 0.22, t)
      const cut = smooth(0.2, 0.43, t) * (1 - smooth(0.55, 0.88, t))
      const follow = smooth(0.48, 0.72, t) * (1 - smooth(0.78, 1, t))
      const sign = this.attackCombo === 2 ? -1 : 1
      this.body.rotation.y += sign * (wind * -0.24 + cut * (this.attackCombo === 3 ? 0.58 : 0.36) + follow * -0.18)
      this.body.rotation.x += wind * -0.08 + cut * 0.12
      this.rightShoulder.rotation.x = blend(this.rightShoulder.rotation.x, -1.35 + cut * 2.35, Math.min(1, wind + cut + follow))
      this.rightShoulder.rotation.z = sign * (-0.78 * wind + 0.92 * cut) + (this.attackCombo === 3 ? 0.35 * cut : 0)
      this.rightShoulder.userData.elbow.rotation.x = -0.35 + cut * 0.9
      this.rightShoulder.userData.wrist.rotation.x = -0.18 + cut * 0.38
      this.rightShoulder.userData.wrist.userData.hand.rotation.x = cut * -0.12
      this.leftShoulder.rotation.x = -0.55 + cut * 0.9
      this.leftShoulder.rotation.z = 0.3 + cut * 0.22
      this.leftHip.rotation.x = -0.18 - cut * 0.2
      this.rightHip.rotation.x = 0.12 + cut * 0.12
      this.leftHip.userData.knee.rotation.x += cut * 0.12
      this.rightHip.userData.knee.rotation.x -= cut * 0.08
      this.leftHip.userData.ankle.rotation.x -= cut * 0.08
      this.rightHip.userData.ankle.rotation.x += cut * 0.08
      this.weapon.rotation.z = -sign * (wind * 0.45 + cut * 0.85)
      this.weapon.rotation.x = 0.18 + cut * 0.22
    } else {
      this.weapon.rotation.x = 0
      this.weapon.rotation.z = 0
    }

    // Casting raises the weapon arm and gathers magic near the chest.
    if (this.castTime > 0) {
      const t = 1 - this.castTime / this.castDuration
      const gather = Math.sin(Math.PI * smooth(0.05, 0.9, t))
      this.rightShoulder.rotation.x = blend(this.rightShoulder.rotation.x, -1.55, 0.82)
      this.rightShoulder.rotation.z = blend(this.rightShoulder.rotation.z, 0.45, 0.82)
      this.leftShoulder.rotation.x = blend(this.leftShoulder.rotation.x, -1.15, 0.72)
      this.leftShoulder.rotation.z = blend(this.leftShoulder.rotation.z, -0.45, 0.72)
      this.body.rotation.x -= gather * 0.08
      this.head.rotation.x -= gather * 0.12
      this.aura.material.opacity = 0.42 + gather * 0.48
      this.aura.scale.setScalar(1 + gather * 0.28)
    }

    if (this.hitTime > 0) {
      const hit = this.hitTime / 0.22
      this.body.rotation.z += Math.sin(hit * Math.PI) * 0.22
      this.body.rotation.x -= Math.sin(hit * Math.PI) * 0.16
      this.leftShoulder.rotation.x -= hit * 0.35
      this.rightShoulder.rotation.x -= hit * 0.35
    }

    // Frame-rate-independent pose easing keeps attacks responsive but avoids robotic snapping.
    const poseEase = 1 - Math.exp(-25 * Math.min(dt, 0.05))
    poseNodes.forEach((node, index) => {
      const from = previousPose[index]
      node.rotation.x = THREE.MathUtils.lerp(from.x, node.rotation.x, poseEase)
      node.rotation.y = THREE.MathUtils.lerp(from.y, node.rotation.y, poseEase)
      node.rotation.z = THREE.MathUtils.lerp(from.z, node.rotation.z, poseEase)
    })
  }

  dispose() {
    const geometries = new Set()
    const materials = new Set()
    this.root.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry)
      if (Array.isArray(object.material)) object.material.forEach((m) => materials.add(m))
      else if (object.material) materials.add(object.material)
    })
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
  }
}
