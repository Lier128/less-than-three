import { sound } from '../audio/soundEngine';
import { COMPANIONS, COMPANION_MAP, KEEPSAKE_MAP } from '../data/roguelikeData';
import {
  computePolygonMetrics,
  detectSelfLoop,
  dist,
  distToSegment,
  generateHeartPolygon,
} from '../math/loopGeometry';
import {
  BoundKnot,
  CampfireProp,
  CompanionId,
  Enemy,
  GamePhase,
  KeepsakeId,
  PaintedLoopZone,
  Particle,
  Projectile,
  ScorePopup,
  TrappedVillager,
  Vec2,
} from '../types';
import { addPopup, fireRadialStarBolts, resolveClosedLoop, spawnParticles } from './loopResolver';

const ALL_KEEPSAKE_IDS: KeepsakeId[] = [
  'lantern',
  'palette',
  'musicbox',
  'mirror',
  'watch',
  'diary',
  'map',
  'pen',
];

export class GameWorld {
  public phase: GamePhase = 'title';
  public quickJudgeMode = false;
  public wave = 1;
  public maxWaves = 5;
  public waveTimer = 48;
  public waveDuration = 48;

  // 主角 UNIT-143 状态
  public player: Vec2 = { x: 640, y: 420 };
  public playerAngle = 0;
  public playerVel: Vec2 = { x: 0, y: -1 };
  public hearts = 3;
  public maxHearts = 3;
  public invulnTimer = 0;
  public dashTimer = 0;
  public dashCd = 0;
  // 长按左键/空格：蓄力无敌冲锋状态
  public isChargingDash = false;
  public chargeTime = 0;
  public readonly chargeMinHold = 0.16;
  public readonly chargeMaxHold = 0.78;
  public chargeDashTimer = 0;
  public chargeDashDuration = 0;
  public chargeDashPower = 0;
  public chargeAimAngle = 0;
  public chargeFullNotified = false;
  private chargeRamHitIds: Set<number> = new Set();

  public lightningCutCd = 0;
  public freePenUsedThisWave = false;
  public watchFreeSnapLeft = 1;
  public yarnBrokenTimer = 0;
  public yarnFrostLoad = 0; // 0..1 霜冻过载条

  // 红毛线与构筑状态
  public trail: Vec2[] = [];
  public bodyKeepsakes: Set<KeepsakeId> = new Set(ALL_KEEPSAKE_IDS);
  public hoverPreviewKeepsake: KeepsakeId | null = null; // 悬停1秒实时试穿残缺感官！
  public knots: BoundKnot[] = [];
  public driedFlowers = 1;

  // 场上实体
  public enemies: Enemy[] = [];
  public villagers: TrappedVillager[] = [];
  public campfires: CampfireProp[] = [];
  public paintedZones: PaintedLoopZone[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public popups: ScorePopup[] = [];
  public rescuedQueue: CompanionId[] = [];
  public currentDraftCompanion: CompanionId | null = null;

  // 连击、顿帧与终局状态
  public grazeBonusChips = 0;
  public comboCount = 0;
  public comboTimer = 0;
  public ghostSpeedTimer = 0;
  public hitstopTimer = 0;
  public shakeMag = 0;
  public totalDamageDealt = 0;

  public isFinale = false;
  public herPos: Vec2 = { x: 640, y: 375 };
  public herWarmth = 100;
  public bossHp = 1000;
  public bossMaxHp = 1000;
  public finaleKnotProgress = 0;
  public playerFrozenStatue = false;
  public heartSupernovaAnim = 0;

  // 输入状态
  public mousePos: Vec2 = { x: 640, y: 260 };
  public mouseRightDown = false;
  public keys: Set<string> = new Set();
  private nextEntityId = 1;
  private spawnAccum = 0;
  private villagerSpawnedInWave = 0;
  public onHudDirty: (() => void) | null = null;

  /** 是否应当呈现某种感官还在身上（兼顾真实拆件与底部鼠标悬停实时试穿！） */
  public hasSenseActive(id: KeepsakeId): boolean {
    if (this.hoverPreviewKeepsake === id) return false;
    return this.bodyKeepsakes.has(id);
  }

  /** 蓄力进度 0..1（超过轻点阈值后平滑增长至 1.0 满蓄） */
  public get chargeRatio(): number {
    if (!this.isChargingDash || this.chargeTime < this.chargeMinHold) return 0;
    return Math.min(
      1,
      (this.chargeTime - this.chargeMinHold) / (this.chargeMaxHold - this.chargeMinHold)
    );
  }

  /** 是否处于任意无敌冲刺态（普通冲刺或蓄力无敌冲锋） */
  public get isInvincibleDashing(): boolean {
    return this.dashTimer > 0 || this.chargeDashTimer > 0;
  }

  /** 按波次平滑缩放的怪物数值与刷怪曲线（确保第 1 关上手舒爽，后续平稳递增） */
  public getWaveBalanceConfig(waveNum: number): {
    initialEnemies: number;
    spawnInterval: number;
    maxEnemies: number;
    doubleSpawnChance: number;
    hpScale: number;
    speedScale: number;
    wispChance: number;
    crabChance: number;
  } {
    if (waveNum <= 1) {
      return {
        initialEnemies: 3,
        spawnInterval: 2.65,
        maxEnemies: 11,
        doubleSpawnChance: 0,
        hpScale: 1.0,
        speedScale: 0.88,
        wispChance: 0.22,
        crabChance: 0,
      };
    }
    return {
      initialEnemies: Math.min(8, 2 + waveNum),
      spawnInterval: Math.max(1.05, 2.65 - (waveNum - 1) * 0.38),
      maxEnemies: Math.min(26, 8 + waveNum * 3),
      doubleSpawnChance: waveNum >= 3 ? Math.min(0.4, 0.2 + (waveNum - 3) * 0.1) : 0,
      hpScale: 1 + (waveNum - 1) * 0.25,
      speedScale: Math.min(1.12, 0.92 + (waveNum - 1) * 0.05),
      wispChance: 0.34,
      crabChance: 0.16,
    };
  }

  public getMaxScarfLength(): number {
    if (this.phase === 'finale_p2_knot') return 275; // 终局寒潮冻短：刚好只够圈住她一人！
    const emptyCount = 8 - this.bodyKeepsakes.size;
    return 430 + emptyCount * 135;
  }

  public startNewRun(quickMode: boolean): void {
    sound.unlock();
    this.quickJudgeMode = quickMode;
    this.maxWaves = quickMode ? 3 : 5;
    this.wave = 1;
    this.hearts = 3;
    this.maxHearts = 3;
    this.bodyKeepsakes = new Set(ALL_KEEPSAKE_IDS);
    this.hoverPreviewKeepsake = null;
    this.knots = [];
    this.driedFlowers = quickMode ? 2 : 1;
    this.totalDamageDealt = 0;
    this.isFinale = false;
    this.playerFrozenStatue = false;
    this.heartSupernovaAnim = 0;
    sound.setMuffled(false);
    sound.setCompanionLayers(0);
    this.beginWave(1);
  }

  public beginWave(waveNum: number): void {
    this.wave = waveNum;
    this.isFinale = waveNum > this.maxWaves;
    this.waveDuration = this.isFinale ? 38 : this.quickJudgeMode ? 40 : 45;
    this.waveTimer = this.waveDuration;
    this.player = { x: 640, y: 490 };
    this.trail = [{ ...this.player }];
    this.enemies = [];
    this.villagers = [];
    this.paintedZones = [];
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
    this.rescuedQueue = [];
    this.freePenUsedThisWave = false;
    this.watchFreeSnapLeft = this.bodyKeepsakes.has('watch') ? 1 : 0;
    this.yarnBrokenTimer = 0;
    this.yarnFrostLoad = 0;
    this.isChargingDash = false;
    this.chargeTime = 0;
    this.chargeDashTimer = 0;
    this.chargeDashDuration = 0;
    this.chargeDashPower = 0;
    this.chargeFullNotified = false;
    this.chargeRamHitIds.clear();
    this.villagerSpawnedInWave = 0;
    this.spawnAccum = 0;

    if (this.isFinale) {
      this.phase = 'finale_p1';
      this.herPos = { x: 640, y: 375 };
      this.herWarmth = 100;
      this.bossHp = 1000;
      this.bossMaxHp = 1000;
      this.campfires = [];
      addPopup(this, 640, 260, '山顶天文台 · 绕她画圈死守寒潮！', '#ffd166', 1.35);
    } else {
      this.phase = 'playing';
      this.campfires = [
        { x: 370, y: 350, radius: 26, flareTimer: 0 },
        { x: 910, y: 370, radius: 26, flareTimer: 0 },
      ];
      this.spawnVillager();
      const cfg = this.getWaveBalanceConfig(waveNum);
      for (let i = 0; i < cfg.initialEnemies; i++) this.spawnEnemy();
    }
    this.syncAudioSense();
    this.onHudDirty?.();
  }

  public syncAudioSense(): void {
    sound.setMuffled(!this.hasSenseActive('musicbox'));
    sound.setCompanionLayers(this.knots.length);
  }

  public triggerDash(): void {
    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    const hasPostman = this.knots.some((k) => k.companionId === 'postman');
    this.dashTimer = 0.28;
    this.dashCd = hasPostman ? 0.85 : 1.3;
    sound.playDash();
    spawnParticles(this, this.player.x, this.player.y, '#ffffff', 10, 140, 4);
  }

  /** 按下左键或空格：开始判定轻点冲刺 / 长按蓄力无敌冲锋 */
  public startDashCharge(): void {
    if (
      this.phase !== 'playing' &&
      this.phase !== 'finale_p1' &&
      this.phase !== 'finale_p2_knot'
    ) {
      return;
    }
    if (this.playerFrozenStatue || this.dashCd > 0 || this.chargeDashTimer > 0) return;
    this.isChargingDash = true;
    this.chargeTime = 0;
    this.chargeFullNotified = false;
    this.updateChargeAimDirection();
  }

  /** 松开左键或空格：轻点触发普通冲刺，长按触发蓄力无敌冲锋 */
  public releaseDashCharge(): void {
    if (!this.isChargingDash) return;
    const held = this.chargeTime;
    const ratio = this.chargeRatio;
    this.isChargingDash = false;
    this.chargeTime = 0;
    this.chargeFullNotified = false;

    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    if (held < this.chargeMinHold) {
      this.triggerDash();
    } else {
      this.triggerChargedDash(Math.max(0.18, ratio));
    }
  }

  /** 切界面或窗口失焦时安全取消蓄力 */
  public cancelDashCharge(): void {
    this.isChargingDash = false;
    this.chargeTime = 0;
    this.chargeFullNotified = false;
  }

  /** 释放蓄力无敌冲锋：全程无敌、高速突进、撞飞沿途怪物并叠加擦线底分 */
  public triggerChargedDash(power: number): void {
    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    const p = Math.max(0.18, Math.min(1, power));
    this.updateChargeAimDirection();
    this.playerVel.x = Math.cos(this.chargeAimAngle);
    this.playerVel.y = Math.sin(this.chargeAimAngle);
    this.playerAngle = this.chargeAimAngle;

    const hasPostman = this.knots.some((k) => k.companionId === 'postman');
    const duration = 0.42 + p * 0.36; // 0.48s ~ 0.78s 全程无敌
    this.chargeDashPower = p;
    this.chargeDashDuration = duration;
    this.chargeDashTimer = duration;
    this.invulnTimer = Math.max(this.invulnTimer, duration + 0.14);
    this.dashCd = hasPostman ? 1.15 + p * 0.55 : 1.65 + p * 0.75;
    this.chargeRamHitIds.clear();
    this.shakeMag = Math.max(this.shakeMag, 4 + p * 6);

    sound.playChargeRush(p);
    spawnParticles(this, this.player.x, this.player.y, '#ffd166', Math.round(14 + p * 14), 210, 5);
    spawnParticles(this, this.player.x, this.player.y, '#ff4d6d', Math.round(8 + p * 10), 170, 4);
    addPopup(
      this,
      this.player.x,
      this.player.y - 26,
      p >= 0.92 ? '⚡ 满蓄无敌冲锋！' : '🔥 蓄力无敌冲锋！',
      '#ffd166',
      p >= 0.92 ? 1.25 : 1.05
    );
  }

  private updateChargeAimDirection(): void {
    const dx = this.mousePos.x - this.player.x;
    const dy = this.mousePos.y - this.player.y;
    if (Math.hypot(dx, dy) > 8) {
      this.chargeAimAngle = Math.atan2(dy, dx);
    } else {
      this.chargeAimAngle = Math.atan2(this.playerVel.y, this.playerVel.x);
    }
  }

  /** 按 [E] 键触发白羽钢笔：头尾闪电直线强行封口成大圈！ */
  public triggerLightningClose(): void {
    if (this.trail.length < 10 || this.yarnBrokenTimer > 0) return;
    const knotHasPen = this.knots.some((k) => k.keepsakeId === 'pen');
    const bodyFreePen = this.bodyKeepsakes.has('pen') && !this.freePenUsedThisWave;
    if (!knotHasPen && !bodyFreePen) return;
    if (knotHasPen && this.lightningCutCd > 0) return;

    if (bodyFreePen && !knotHasPen) {
      this.freePenUsedThisWave = true;
    } else {
      this.lightningCutCd = 4.5;
    }

    const poly = [...this.trail, { ...this.trail[0] }];
    const metrics = computePolygonMetrics(poly);
    if (metrics.area > 900) {
      resolveClosedLoop(
        this,
        {
          polygon: poly,
          intersection: { ...this.trail[0] },
          cutIndex: 0,
          ...metrics,
        },
        true
      );
      this.trail = [{ ...this.player }];
      this.onHudDirty?.();
    }
  }

  public update(rawDt: number): void {
    if (
      this.phase !== 'playing' &&
      this.phase !== 'finale_p1' &&
      this.phase !== 'finale_p2_knot' &&
      this.phase !== 'finale_p3_heart'
    ) {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      return;
    }

    // [5] 金色怀表在身时，按住鼠标右键进入子弹时间精细微操！
    const slowMo =
      this.mouseRightDown && this.hasSenseActive('watch') && this.phase !== 'finale_p3_heart'
        ? 0.45
        : 1.0;
    const dt = Math.min(0.05, rawDt) * slowMo;

    this.shakeMag = Math.max(0, this.shakeMag - rawDt * 28);
    if (this.invulnTimer > 0) this.invulnTimer -= rawDt;
    if (this.dashTimer > 0) this.dashTimer -= rawDt;
    if (this.chargeDashTimer > 0) {
      this.chargeDashTimer = Math.max(0, this.chargeDashTimer - rawDt);
      if (this.chargeDashTimer === 0) {
        this.chargeRamHitIds.clear();
      }
    }
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - rawDt);
    if (this.isChargingDash) {
      if (this.playerFrozenStatue || this.dashCd > 0) {
        this.cancelDashCharge();
      } else {
        this.chargeTime += rawDt;
        this.updateChargeAimDirection();
        if (this.chargeRatio >= 1 && !this.chargeFullNotified) {
          this.chargeFullNotified = true;
          sound.playChargeFull();
          spawnParticles(this, this.player.x, this.player.y, '#ffd166', 14, 150, 5);
        }
      }
    }
    if (this.lightningCutCd > 0) this.lightningCutCd -= rawDt;
    if (this.ghostSpeedTimer > 0) this.ghostSpeedTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // 终局第 3 阶段：巨型 <3 爱心织网破晓演出
    if (this.phase === 'finale_p3_heart') {
      this.heartSupernovaAnim += rawDt * 0.65;
      if (this.heartSupernovaAnim >= 1.8) {
        this.phase = 'victory';
        this.onHudDirty?.();
      }
      this.updateVfxOnly(rawDt);
      return;
    }

    this.updatePlayerSkating(dt);
    this.updateKnotsTrailingFire(dt);
    this.updateEnemiesAndLineTension(dt);
    this.updateProjectilesAndZones(dt);
    this.updateVfxOnly(rawDt);
    this.updateWaveProgression(dt);
  }

  private updatePlayerSkating(dt: number): void {
    if (this.playerFrozenStatue) return;

    // 支持 WASD 与鼠标光标牵引双模操控
    let tx = 0;
    let ty = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ty -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ty += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) tx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) tx += 1;

    if (tx === 0 && ty === 0) {
      const dx = this.mousePos.x - this.player.x;
      const dy = this.mousePos.y - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        tx = dx / d;
        ty = dy / d;
      } else {
        tx = this.playerVel.x;
        ty = this.playerVel.y;
      }
    } else {
      const len = Math.hypot(tx, ty);
      tx /= len;
      ty /= len;
    }

    // [6] 羽毛日记本决定转向灵巧度 vs 冰面甩尾大漂移惯性
    const turnRate =
      this.chargeDashTimer > 0
        ? 5.8
        : this.hasSenseActive('diary')
        ? 13.5
        : 4.6;
    this.playerVel.x += (tx - this.playerVel.x) * Math.min(1, turnRate * dt);
    this.playerVel.y += (ty - this.playerVel.y) * Math.min(1, turnRate * dt);
    const vLen = Math.hypot(this.playerVel.x, this.playerVel.y) || 1;
    this.playerVel.x /= vLen;
    this.playerVel.y /= vLen;
    this.playerAngle = Math.atan2(this.playerVel.y, this.playerVel.x);

    let speed = this.hasSenseActive('musicbox') ? 278 : 242;
    if (this.chargeDashTimer > 0) {
      speed *= 2.05 + this.chargeDashPower * 0.75;
      if (Math.random() < 0.7) {
        spawnParticles(
          this,
          this.player.x - this.playerVel.x * 12,
          this.player.y - this.playerVel.y * 12,
          '#ffd166',
          1,
          70,
          4
        );
      }
    } else if (this.dashTimer > 0) {
      speed *= 1.82;
    } else if (this.isChargingDash && this.chargeTime >= this.chargeMinHold) {
      // 长按蓄力时略微减速稳住身位，方便精准瞄准破围方向
      speed *= 0.56;
    }
    if (this.ghostSpeedTimer > 0) speed *= 1.32;

    this.player.x += this.playerVel.x * speed * dt;
    this.player.y += this.playerVel.y * speed * dt;

    // 限制在宽阔雪镇溜冰场椭圆边界内 (115..1165, 118..602)
    this.player.x = Math.max(115, Math.min(1165, this.player.x));
    this.player.y = Math.max(118, Math.min(602, this.player.y));

    if (this.yarnBrokenTimer > 0) {
      this.yarnBrokenTimer -= dt;
      if (this.yarnBrokenTimer <= 0) {
        this.trail = [{ ...this.player }];
      }
      return;
    }

    // 采样红毛线轨迹队列 (间距 8px)
    const last = this.trail[this.trail.length - 1];
    if (!last || dist(last, this.player) >= 8) {
      this.trail.push({ ...this.player });
      this.trimTrailToMaxLength();

      const snapRadius = this.hasSenseActive('mirror') ? 46 : 0;
      const closed = detectSelfLoop(this.trail, 128, snapRadius);
      if (closed) {
        // 终局第2阶段：检测是否将中央的「她」圈入了最后的温暖死结！
        if (this.phase === 'finale_p2_knot') {
          const dHer = dist(closed.centroid, this.herPos);
          if (dHer < 95) {
            this.completeFinaleSacrificeKnot(closed);
            return;
          }
        }
        resolveClosedLoop(this, closed, false);
        this.trail = [{ ...this.player }];
        this.yarnFrostLoad = 0;
      }
    }
  }

  private trimTrailToMaxLength(): void {
    const maxLen = this.getMaxScarfLength();
    let acc = 0;
    for (let i = this.trail.length - 1; i > 0; i--) {
      acc += dist(this.trail[i], this.trail[i - 1]);
      if (acc > maxLen) {
        this.trail.splice(0, i - 1);
        break;
      }
    }
  }

  /** [3] 发条八音盒改装：无需成圈，滑行时绳结自动按节拍向周围怪群开火！ */
  private updateKnotsTrailingFire(dt: number): void {
    for (let idx = 0; idx < this.knots.length; idx++) {
      const knot = this.knots[idx];
      if (knot.pulseTimer > 0) knot.pulseTimer = Math.max(0, knot.pulseTimer - dt);
      if (knot.keepsakeId !== 'musicbox') continue;

      knot.autoFireCd -= dt;
      if (knot.autoFireCd <= 0 && this.enemies.length > 0 && this.trail.length > 3) {
        knot.autoFireCd = 1.05;
        knot.pulseTimer = 0.35;
        const anchorIdx = Math.max(
          0,
          Math.floor(this.trail.length * (1 - (idx + 1) / (this.knots.length + 1)))
        );
        const pos = this.trail[anchorIdx] ?? this.player;
        fireRadialStarBolts(this, pos, 4 + knot.stars, 22 * knot.stars);
      }
    }
  }

  private updateEnemiesAndLineTension(dt: number): void {
    const hasSculptor = this.knots.some((k) => k.companionId === 'sculptor');
    const hasForester = this.knots.some((k) => k.companionId === 'forester');

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (e.grazeCd > 0) e.grazeCd -= dt;

      if (e.frozenTimer > 0) {
        e.frozenTimer -= dt;
        continue;
      }

      const target = this.isFinale ? this.herPos : this.player;
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const d = Math.hypot(dx, dy) || 1;

      if (e.kind === 'scissor_crab') {
        e.chargeTimer -= dt;
        if (e.chargeTimer <= -0.5) {
          e.chargeTimer = 3.1;
        } else if (e.chargeTimer <= 0) {
          // 猛烈红光剪线冲锋！
          e.x += e.chargeDirX * 295 * dt;
          e.y += e.chargeDirY * 295 * dt;
        } else if (e.chargeTimer < 0.95) {
          // 蓄力锁定方向（拉长前摇，给玩家更公平的反应窗口）
          e.chargeDirX = dx / d;
          e.chargeDirY = dy / d;
        } else {
          e.x += (dx / d) * e.speed * dt + e.vx * dt;
          e.y += (dy / d) * e.speed * dt + e.vy * dt;
        }
      } else {
        e.x += (dx / d) * e.speed * dt + e.vx * dt;
        e.y += (dy / d) * e.speed * dt + e.vy * dt;
      }
      e.vx *= 0.88;
      e.vy *= 0.88;

      // 终局碰触中央的她扣体温
      if (this.phase === 'finale_p1' && dist(e, this.herPos) < e.radius + 22) {
        this.herWarmth = Math.max(15, this.herWarmth - 18 * dt);
      }

      // 蓄力无敌冲锋撞击破围：全程无敌 + 撞飞打断怪物 + 伤害 + 偷加擦线底分！
      if (this.chargeDashTimer > 0 && dist(e, this.player) < e.radius + 26) {
        if (!this.chargeRamHitIds.has(e.id)) {
          this.chargeRamHitIds.add(e.id);
          const ramDmg = Math.round(24 + this.chargeDashPower * 36);
          e.hp -= ramDmg;
          e.flashTimer = 0.22;
          const knockMag = 320 + this.chargeDashPower * 180;
          const outX = e.x - this.player.x;
          const outY = e.y - this.player.y;
          const outLen = Math.hypot(outX, outY) || 1;
          e.vx = this.playerVel.x * knockMag * 0.7 + (outX / outLen) * knockMag * 0.55;
          e.vy = this.playerVel.y * knockMag * 0.7 + (outY / outLen) * knockMag * 0.55;
          if (e.kind === 'scissor_crab') {
            e.chargeTimer = Math.max(e.chargeTimer, 2.3);
          }
          this.grazeBonusChips += 6;
          this.totalDamageDealt += ramDmg;
          this.shakeMag = Math.max(this.shakeMag, 4.5);
          sound.playChargeImpact();
          spawnParticles(this, e.x, e.y, '#ffd166', 10, 180, 4);
          addPopup(this, e.x, e.y - 16, `💥 冲撞 -${ramDmg}`, '#ffd166', 0.95);
        }
        continue;
      }

      // 撞击小木偶车头 -> 扣 1 颗红心 <3（收紧碰撞箱，手感更友好）
      if (
        this.invulnTimer <= 0 &&
        this.dashTimer <= 0 &&
        this.chargeDashTimer <= 0 &&
        this.ghostSpeedTimer <= 0 &&
        dist(e, this.player) < e.radius + 11
      ) {
        this.damagePlayerHeart();
      }

      // 检测与未闭合红毛线的交互（普通杂兵擦线叠底分 vs 剪刀冰蟹剪断红线！）
      if (this.yarnBrokenTimer <= 0 && this.trail.length > 5) {
        for (let i = 0; i < this.trail.length - 4; i += 2) {
          const segD = distToSegment(e, this.trail[i], this.trail[i + 1]);
          if (segD < e.radius + 7) {
            if (hasSculptor) {
              e.x -= (dx / d) * e.speed * 0.65 * dt;
              e.y -= (dy / d) * e.speed * 0.65 * dt;
            }
            if (e.kind === 'scissor_crab' && e.chargeTimer <= 0.15 && this.chargeDashTimer <= 0) {
              if (hasForester) {
                // 守林人荆棘韧线：崩飞剪刀蟹并反伤！
                e.hp -= 85;
                e.vx = -(dx / d) * 340;
                e.vy = -(dy / d) * 340;
                e.chargeTimer = 2.5;
                addPopup(this, e.x, e.y - 16, '🛡️荆棘崩刃 -85!', '#90be6d', 1.0);
              } else {
                this.handleYarnSnapped(e);
              }
              break;
            } else if (e.grazeCd <= 0) {
              // 普通怪碰红线绝不断线！擦出火星叠底分！
              e.grazeCd = 0.45;
              this.grazeBonusChips += 4;
              spawnParticles(this, e.x, e.y, '#ffb703', 3, 85, 3);
            }
          }
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private handleYarnSnapped(cutter: Enemy): void {
    if (this.watchFreeSnapLeft > 0) {
      this.watchFreeSnapLeft--;
      cutter.vx = -cutter.chargeDirX * 260;
      cutter.vy = -cutter.chargeDirY * 260;
      cutter.chargeTimer = 2.4;
      addPopup(this, cutter.x, cutter.y - 20, '⏱️怀表护线豁免！', '#ffd166', 1.05);
      return;
    }

    sound.playSnapBreak(false);
    this.yarnBrokenTimer = 0.65;
    this.shakeMag = 9;
    spawnParticles(this, cutter.x, cutter.y, '#ff4d6d', 22, 220, 5);

    // [5] 金色怀表改装词条：断线非但不亏，整条红线直接炸出 ×3.0 全屏荆棘核爆！
    const watchKnot = this.knots.find((k) => k.keepsakeId === 'watch');
    if (watchKnot) {
      const blastDmg = 140 * watchKnot.stars * (1 + (8 - this.bodyKeepsakes.size) * 0.4);
      for (const foe of this.enemies) {
        foe.hp -= blastDmg;
        foe.flashTimer = 0.2;
      }
      addPopup(this, this.player.x, this.player.y - 30, `💥断线荆棘核爆 ${Math.round(blastDmg)}!`, '#ff4d6d', 1.45);
    } else {
      addPopup(this, cutter.x, cutter.y - 18, '✂️ 红线被剪断！', '#ff758f', 1.05);
    }
    this.trail = [];
  }

  private damagePlayerHeart(): void {
    if (this.phase === 'finale_p2_knot') return; // 终局最后打结阶段剧情锁血防卡关
    this.hearts--;
    this.invulnTimer = 1.6;
    this.shakeMag = 14;
    this.cancelDashCharge();
    // 受伤瞬间震退周围贴脸怪物，避免被怪群连撞秒杀！
    for (const foe of this.enemies) {
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 190) {
        foe.vx += (dx / d) * 340;
        foe.vy += (dy / d) * 340;
      }
    }
    sound.playSnapBreak(true);
    spawnParticles(this, this.player.x, this.player.y, '#e84855', 24, 230, 6);
    addPopup(this, this.player.x, this.player.y - 26, '💔 -1 心', '#e84855', 1.3);
    this.onHudDirty?.();

    if (this.hearts <= 0) {
      this.phase = 'gameover';
      this.onHudDirty?.();
    }
  }

  private updateProjectilesAndZones(dt: number): void {
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      for (const e of this.enemies) {
        if (e.hp > 0 && dist(p, e) < p.radius + e.radius) {
          e.hp -= p.damage;
          e.flashTimer = 0.12;
          if (p.freezeSec > 0) e.frozenTimer = Math.max(e.frozenTimer, p.freezeSec);
          p.life = 0;
          if (e.hp <= 0) spawnParticles(this, e.x, e.y, p.color, 10, 150, 4);
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);

    // 驻留暖火区持续灼烧与回温
    const now = performance.now();
    for (const z of this.paintedZones) {
      const elapsed = (now - z.createdAt) / 1000;
      z.alpha = Math.max(0, 1 - elapsed / z.duration);
      if (z.isFireZone) {
        for (const e of this.enemies) {
          if (dist(e, z.centroid) < 115) {
            e.hp -= 26 * dt;
          }
        }
      }
    }
    this.paintedZones = this.paintedZones.filter(
      (z) => (now - z.createdAt) / 1000 < z.duration
    );

    // 受困居民体温衰减（若煤油灯在身且主角靠近则回温）
    for (const v of this.villagers) {
      if (v.saved || v.frozenLost) continue;
      const nearLantern = this.hasSenseActive('lantern') && dist(this.player, v) < 115;
      v.warmth += (nearLantern ? 14 : -3.4) * dt;
      v.warmth = Math.min(100, v.warmth);
      if (v.warmth <= 0) {
        v.frozenLost = true;
        addPopup(this, v.x, v.y - 20, '❄️ 居民失温冻僵…', '#90e0ef', 1.0);
      }
    }
  }

  private updateVfxOnly(dt: number): void {
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const pop of this.popups) {
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
      pop.life -= dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  private updateWaveProgression(dt: number): void {
    if (this.phase === 'finale_p2_knot') return;

    this.waveTimer -= dt;
    this.spawnAccum += dt;
    const cfg = this.getWaveBalanceConfig(this.wave);
    if (this.spawnAccum >= cfg.spawnInterval && this.enemies.length < cfg.maxEnemies) {
      this.spawnAccum = 0;
      this.spawnEnemy();
      if (cfg.doubleSpawnChance > 0 && Math.random() < cfg.doubleSpawnChance) {
        this.spawnEnemy();
      }
    }

    if (!this.isFinale && this.villagerSpawnedInWave < 2 && this.waveTimer < this.waveDuration * 0.55) {
      this.spawnVillager();
    }

    if (this.waveTimer <= 0 || (this.isFinale && this.bossHp <= 20)) {
      this.cancelDashCharge();
      if (this.phase === 'finale_p1') {
        // 进入终局最催泪第2阶段：红毛线冻短到只够圈住她一人！
        this.phase = 'finale_p2_knot';
        this.enemies = [];
        this.trail = [{ ...this.player }];
        addPopup(
          this,
          640,
          230,
          '极寒降临！红围巾已被冻短——绕着她画完最后一个守护圆圈！',
          '#ffd166',
          1.32
        );
        this.onHudDirty?.();
      } else {
        // 波次完成，进入篝火拆件结绳选秀！
        if (this.rescuedQueue.length === 0) {
          const pool = COMPANIONS.map((c) => c.id);
          this.rescuedQueue.push(pool[this.wave % pool.length]);
        }
        this.currentDraftCompanion = this.rescuedQueue.shift() ?? 'match_girl';
        this.phase = 'draft';
        this.hoverPreviewKeepsake = null;
        this.onHudDirty?.();
      }
    }
  }

  private completeFinaleSacrificeKnot(closed: { polygon: Vec2[]; centroid: Vec2 }): void {
    this.playerFrozenStatue = true;
    this.paintedZones.push({
      polygon: closed.polygon,
      centroid: closed.centroid,
      createdAt: performance.now(),
      duration: 30,
      isFireZone: true,
      isFullColor: true,
      alpha: 1,
    });
    sound.playRescueChime();
    spawnParticles(this, this.herPos.x, this.herPos.y, '#ffd166', 45, 220, 6);
    addPopup(this, this.player.x, this.player.y - 28, '已将最后的温暖死结留给她…', '#90e0ef', 1.25);
    this.onHudDirty?.();
  }

  /** 终局第3阶段：玩家点击屏幕，她拉动红毛线在全屏飞织出巨型 <3 爱心闭合巨环反杀长夜！ */
  public triggerFinaleHeartSupernova(): void {
    if (!this.playerFrozenStatue || this.phase !== 'finale_p2_knot') return;
    this.phase = 'finale_p3_heart';
    this.heartSupernovaAnim = 0.01;
    // 瞬间恢复全部色彩与多轨八音盒交响！
    this.bodyKeepsakes = new Set(ALL_KEEPSAKE_IDS);
    this.syncAudioSense();
    const heartPoly = generateHeartPolygon(640, 355, 19.5);
    this.paintedZones.push({
      polygon: heartPoly,
      centroid: { x: 640, y: 355 },
      createdAt: performance.now(),
      duration: 20,
      isFireZone: true,
      isFullColor: true,
      alpha: 1,
    });
    sound.playLoopSnap(7, true);
    this.shakeMag = 18;
    spawnParticles(this, 640, 360, '#ff5d8f', 90, 360, 8);
    spawnParticles(this, 640, 360, '#ffd166', 70, 320, 7);
    addPopup(this, 640, 330, '♥ LESS THAN THREE <3 ♥', '#ffd166', 2.0, '万众归还 · 黎明破晓！');
    this.onHudDirty?.();
  }

  private spawnVillager(): void {
    this.villagerSpawnedInWave++;
    const owned = new Set(this.knots.map((k) => k.companionId));
    const candidates = COMPANIONS.filter((c) => !owned.has(c.id));
    const pick =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : COMPANIONS[Math.floor(Math.random() * COMPANIONS.length)];

    const ang = Math.random() * Math.PI * 2;
    const rx = 180 + Math.random() * 190;
    const ry = 95 + Math.random() * 95;
    this.villagers.push({
      id: this.nextEntityId++,
      companionId: pick.id,
      x: 640 + Math.cos(ang) * rx,
      y: 360 + Math.sin(ang) * ry,
      warmth: 100,
      saved: false,
      frozenLost: false,
      saveAnim: 0,
    });
  }

  private spawnEnemy(): void {
    const cfg = this.getWaveBalanceConfig(this.wave);
    // 选取远离主角的安全边界出生点（避免贴脸刷怪）
    let x = 640;
    let y = 135;
    for (let attempt = 0; attempt < 8; attempt++) {
      const edge = Math.random() * Math.PI * 2;
      const cx = Math.max(120, Math.min(1160, 640 + Math.cos(edge) * 510));
      const cy = Math.max(122, Math.min(598, 360 + Math.sin(edge) * 235));
      x = cx;
      y = cy;
      if (dist({ x: cx, y: cy }, this.player) >= 270) break;
    }

    const roll = Math.random();
    let kind: Enemy['kind'] = 'slime';
    if (cfg.crabChance > 0 && roll < cfg.crabChance) {
      kind = 'scissor_crab';
    } else if (roll < cfg.crabChance + cfg.wispChance) {
      kind = 'wisp';
    }

    const baseHp = kind === 'scissor_crab' ? 72 : kind === 'wisp' ? 26 : 36;
    const baseSpeed = kind === 'wisp' ? 74 : kind === 'scissor_crab' ? 56 : 58;
    const finalHp = Math.round(baseHp * cfg.hpScale);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: kind === 'scissor_crab' ? 22 : 16,
      hp: finalHp,
      maxHp: finalHp,
      speed: Math.round(baseSpeed * cfg.speedScale),
      frozenTimer: 0,
      paintMarked: false,
      flashTimer: 0,
      chargeTimer: 2.8,
      chargeDirX: 0,
      chargeDirY: 0,
      grazeCd: 0,
    });
  }
}
