/**
 * 物理の土台(Rapier)。STEP 3-5a では「世界を作って、一定間隔で進める」ことだけを行う。
 * 判定体の登録(地面・建物)は 3-5b、プレイヤーの移動は 3-5c で追加する。
 *
 * - Three.js には依存しない(見た目と物理を分けるため)。
 * - Rapier は動的 import で読み込む。読み込みや初期化に失敗しても、ゲームは判定なしで動き続ける
 *   (createPhysics は失敗時に null を返す)。
 * - 固定ステップ: 画面のフレーム間隔に関係なく、物理は 1/60 秒ずつ進める(端末が違っても同じ結果にするため)。
 */

export const PHYSICS_CONFIG = {
  gravity: { x: 0, y: -28, z: 0 }, // Player.js の gravity と同じ値(m/s^2)
  fixedStep: 1 / 60, // 物理を進める間隔(秒)
  maxSubSteps: 5, // 1フレームで進める最大回数(遅い端末で処理が雪だるま式に増えるのを防ぐ)
}

export class Physics {
  /**
   * @param {object} RAPIER 初期化済みの Rapier モジュール
   * @param {typeof PHYSICS_CONFIG} [config]
   */
  constructor(RAPIER, config = PHYSICS_CONFIG) {
    this.RAPIER = RAPIER
    this.config = config
    this.world = new RAPIER.World(config.gravity)
    this.world.timestep = config.fixedStep
    this._acc = 0
    this.steps = 0 // 直近の update で進めた回数(確認用)
    this.alpha = 0 // 次のステップまでの進み具合 0..1(将来の見た目の補間用)
  }

  /**
   * 毎フレーム呼ぶ。経過時間を貯めて、固定ステップ単位で物理を進める。
   * @param {number} dt 秒
   * @returns {number} 今回進めたステップ数
   */
  update(dt) {
    const { fixedStep, maxSubSteps } = this.config
    this._acc += Math.max(0, dt)
    let n = 0
    while (this._acc >= fixedStep && n < maxSubSteps) {
      this.world.step()
      this._acc -= fixedStep
      n++
    }
    if (n === maxSubSteps && this._acc >= fixedStep) this._acc = 0 // 遅れは捨てる
    this.steps = n
    this.alpha = this._acc / fixedStep
    return n
  }

  dispose() {
    this.world.free()
    this.world = null
  }
}

/**
 * Rapier を読み込んで Physics を作る。失敗したら null(ゲームは物理なしで続行する)。
 * @param {() => Promise<any>} [loader] テスト用に差し替え可能
 */
export async function createPhysics(loader = () => import('@dimforge/rapier3d-compat')) {
  try {
    const mod = await loader()
    const RAPIER = mod.default ?? mod
    await RAPIER.init()
    return new Physics(RAPIER)
  } catch (err) {
    console.warn('[Physics] Rapier を開始できませんでした。当たり判定なしで続行します。', err)
    return null
  }
}
