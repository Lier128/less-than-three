import { sound } from '../audio/soundEngine';
import { COMPANIONS, KEEPSAKE_MAP } from '../data/roguelikeData';
import {
  computePolygonMetrics,
  detectSelfLoop,
  dist,
  distToSegment,
  generateHeartPolygon,
} from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import {
  BoundKnot,
  CampfireProp,
  CompanionId,
  Enemy,
  FlyingThread,
  GamePhase,
  KeepsakeId,
  PaintedLoopZone,
  Particle,
  Projectile,
  ScorePopup,
  ShockwaveRing,
  SkateTrack,
  SpawnTelegraph,
  TrappedVillager,
  TutorialStep,
  Vec2,
} from '../types';
import {
  addPopup,
  emitKillThreadGrowth,
  fireCrossStarBeam,
  fireHomingBolts,
  pushPaintedZone,
  pushShockwave,
  resolveClosedLoop,
  spawnParticles,
} from './loopResolver';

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

const MAX_SKATE_TRACKS = 72;
const MAX_KILL_LENGTH_BONUS = 560;

function normalizeAngleDiff(target: number, current: number): number {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class GameWorld {
  public phase: GamePhase = 'title';
  public quickJudgeMode = false;
  public wave = 1;
  public maxWaves = 5;
  public waveTimer = 46;
  public waveDuration = 46;
  public tutorialStep: TutorialStep = 0;

  public player: Vec2 = { x: 640, y: 505 };
  public playerAngle = -Math.PI / 2;
  public playerVel: Vec2 = { x: 0, y: -1 };
  public hearts = 3;
  public maxHearts = 3;
  public invulnTimer = 0;
  public dashTimer = 0;
  public dashCd = 0;

  // 蓄力无敌冲锋：不再开局白送！必须通过篝火流派天赋或结识【迷路老邮差】解锁！
  public chargeDashTalentUnlocked = false;
  public isChargingDash = false;
  public chargeTime = 0;
  public readonly chargeMinHold = 0.16;
  public readonly chargeMaxHold = 0.78;
  public chargeDashTimer = 0;
  public chargeDashDuration = 0;
  public chargeDashPower = 0;
  public chargeAimAngle = -Math.PI / 2;
  public chargeFullNotified = false;
  private chargeRamHitIds: Set<number> = new Set();

  public yarnBrokenTimer = 0;
  public yarnCutImmunityTimer = 0; // 被剪断一次后获得 5.0 秒金丝免剪豁免！
  public tempLengthBonus = 0;
  public tempLengthTimer = 0;

  public activeCds: Record<KeepsakeId, number> = {
    lantern: 0,
    palette: 0,
    musicbox: 0,
    mirror: 0,
    watch: 0,
    diary: 0,
    map: 0,
    pen: 0,
  };

  public totalKills = 0;
  public killLengthBonus = 0;
  public killSpeedPct = 0;
  public maxSingleLoopDamage = 0;

  public trail: Vec2[] = [];
  public skateTracks: SkateTrack[] = [];
  public flyingThreads: FlyingThread[] = [];
  public spawnTelegraphs: SpawnTelegraph[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public bodyKeepsakes: Set<KeepsakeId> = new Set(ALL_KEEPSAKE_IDS);
  public hoverPreviewKeepsake: KeepsakeId | null = null;
  public knots: BoundKnot[] = [];
  public driedFlowers = 1;

  public enemies: Enemy[] = [];
  public villagers: TrappedVillager[] = [];
  public campfires: CampfireProp[] = [];
  public paintedZones: PaintedLoopZone[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public popups: ScorePopup[] = [];
  public rescuedQueue: CompanionId[] = [];
  public currentDraftCompanion: CompanionId | null = null;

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
  public playerFrozenStatue = false;
  public heartSupernovaAnim = 0;

  public mousePos: Vec2 = { x: 640, y: 240 };
  public mouseRightDown = false;
  public keys: Set<string> = new Set();
  private nextEntityId = 1;
  private spawnAccum = 0;
  private villagerSpawnedInWave = 0;
  public onHudDirty: (() => void) | null = null;

  public hasSenseActive(id: KeepsakeId): boolean {
    if (this.hoverPreviewKeepsake === id) return false;
    return this.bodyKeepsakes.has(id);
  }

  /** 是否已解锁【发条蓄力无敌冲锋】流派（救下迷路老邮差，或在篝火主动习得流派天赋） */
  public get isChargeDashUnlocked(): boolean {
    return (
      this.chargeDashTalentUnlocked ||
      this.knots.some((k) => k.companionId === 'postman')
    );
  }

  public get chargeRatio(): number {
    if (!this.isChargeDashUnlocked || !this.isChargingDash || this.chargeTime < this.chargeMinHold) {
      return 0;
    }
    return Math.min(
      1,
      (this.chargeTime - this.chargeMinHold) / (this.chargeMaxHold - this.chargeMinHold)
    );
  }

  public get isInvincibleDashing(): boolean {
    return this.dashTimer > 0 || this.chargeDashTimer > 0;
  }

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
      spawnInterval: Math.max(1.15, 2.65 - (waveNum - 1) * 0.35),
      maxEnemies: Math.min(24, 8 + waveNum * 3),
      doubleSpawnChance: waveNum >= 3 ? Math.min(0.36, 0.18 + (waveNum - 3) * 0.09) : 0,
      hpScale: 1 + (waveNum - 1) * 0.25,
      speedScale: Math.min(1.12, 0.92 + (waveNum - 1) * 0.05),
      wispChance: 0.34,
      crabChance: 0.14,
    };
  }

  public getMaxScarfLength(): number {
    if (this.phase === 'finale_p2_knot') return 275;
    const emptyCount = 8 - this.bodyKeepsakes.size;
    const diaryKnotBonus = this.knots.some((k) => k.keepsakeId === 'diary') ? 180 : 0;
    const cappedKillLen = Math.min(MAX_KILL_LENGTH_BONUS, this.killLengthBonus);
    return Math.round(425 + emptyCount * 130 + diaryKnotBonus + cappedKillLen + this.tempLengthBonus);
  }

  public getCurrentSpeedMultiplier(): number {
    return 1 + Math.min(0.48, this.killSpeedPct / 100);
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
    this.chargeDashTalentUnlocked = false;
    this.driedFlowers = quickMode ? 2 : 1;
    this.totalDamageDealt = 0;
    this.maxSingleLoopDamage = 0;
    this.totalKills = 0;
    this.killLengthBonus = 0;
    this.killSpeedPct = 0;
    this.tutorialStep = 0;
    this.isFinale = false;
    this.playerFrozenStatue = false;
    this.heartSupernovaAnim = 0;
    this.shakeMag = 0;
    for (const k of ALL_KEEPSAKE_IDS) this.activeCds[k] = 0;
    sound.setMuffled(false);
    sound.setCompanionLayers(0);
    this.beginWave(1);
  }

  public beginWave(waveNum: number): void {
    this.wave = waveNum;
    if (waveNum > 1) this.tutorialStep = 3;
    this.isFinale = waveNum > this.maxWaves;
    this.waveDuration = this.isFinale ? 38 : this.quickJudgeMode ? 42 : 46;
    this.waveTimer = this.waveDuration;
    this.player = { x: 640, y: 505 };
    this.playerAngle = -Math.PI / 2;
    this.playerVel = { x: 0, y: -1 };
    this.trail = [getPlayerSpoolAnchor(this.player, this.playerVel)];
    this.skateTracks = [];
    this.flyingThreads = [];
    this.spawnTelegraphs = [];
    this.shockwaves = [];
    this.enemies = [];
    this.villagers = [];
    this.paintedZones = [];
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
    this.rescuedQueue = [];
    this.yarnBrokenTimer = 0;
    this.yarnCutImmunityTimer = 0;
    this.tempLengthBonus = 0;
    this.tempLengthTimer = 0;
    this.shakeMag = 0;
    this.cancelDashCharge();
    this.chargeDashTimer = 0;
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
      addPopup(this, 640, 255, '山顶星穹 · 绕她织出暖环抵御长夜！', '#ffd166', 1.32);
    } else {
      this.phase = 'playing';
      this.campfires = [
        { x: 385, y: 350, radius: 26, flareTimer: 0, cooldown: 0, maxCooldown: 5.5 },
        { x: 895, y: 360, radius: 26, flareTimer: 0, cooldown: 0, maxCooldown: 5.5 },
      ];
      if (waveNum === 1) {
        this.spawnDirectTeachingPack();
      } else {
        this.spawnVillager();
        const cfg = this.getWaveBalanceConfig(waveNum);
        for (let i = 0; i < cfg.initialEnemies; i++) this.queueEnemySpawn();
      }
    }
    this.syncAudioSense();
    this.onHudDirty?.();
  }

  private spawnDirectTeachingPack(): void {
    const spots = [
      { x: 605, y: 225 },
      { x: 675, y: 225 },
      { x: 640, y: 195 },
    ];
    for (const s of spots) {
      this.enemies.push({
        id: this.nextEntityId++,
        kind: 'slime',
        x: s.x,
        y: s.y,
        vx: 0,
        vy: 0,
        radius: 16,
        hp: 34,
        maxHp: 34,
        speed: 48,
        frozenTimer: 0,
        paintMarked: false,
        flashTimer: 0,
        chargeTimer: 2,
        chargeDirX: 0,
        chargeDirY: 0,
        grazeCd: 0,
      });
    }
    this.spawnVillager({ x: 805, y: 335 });
  }

  public syncAudioSense(): void {
    sound.setMuffled(!this.hasSenseActive('musicbox'));
    sound.setCompanionLayers(this.knots.length);
  }

  public useBodyKeepsakeBySlot(slotNum: number): boolean {
    const id = ALL_KEEPSAKE_IDS[slotNum - 1];
    if (!id) return false;
    return this.useBodyKeepsakeActive(id);
  }

  public useBodyKeepsakeActive(id: KeepsakeId): boolean {
    if (this.phase !== 'playing' && this.phase !== 'finale_p1') return false;
    if (id === 'pen') return this.triggerLightningClose();
    if (!this.bodyKeepsakes.has(id) || this.activeCds[id] > 0) return false;

    const def = KEEPSAKE_MAP[id];
    this.activeCds[id] = def.activeSkillCd;
    sound.playGadgetCast(def.slotKey);

    switch (id) {
      case 'lantern':
        pushShockwave(this, {
          x: this.player.x,
          y: this.player.y,
          radius: 18,
          maxRadius: 205,
          color: '#ff9f1c',
          life: 0.38,
          maxLife: 0.38,
        });
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const d = dist(e, this.player);
          if (d < 205) {
            e.hp -= 46;
            e.vx += ((e.x - this.player.x) / (d || 1)) * 280;
            e.vy += ((e.y - this.player.y) / (d || 1)) * 280;
            if (e.hp <= 0) emitKillThreadGrowth(this, e);
          }
        }
        for (const v of this.villagers) {
          if (!v.saved && !v.frozenLost) v.warmth = Math.min(100, v.warmth + 35);
        }
        addPopup(this, this.player.x, this.player.y - 28, '[1] 提灯暖环', '#ff9f1c', 1.12);
        break;
      case 'palette':
        pushShockwave(this, {
          x: this.player.x,
          y: this.player.y,
          radius: 18,
          maxRadius: 245,
          color: '#ff5d8f',
          life: 0.4,
          maxLife: 0.4,
        });
        for (const e of this.enemies) {
          if (dist(e, this.player) < 245) {
            e.paintMarked = true;
            e.frozenTimer = Math.max(e.frozenTimer, 1.0);
          }
        }
        addPopup(this, this.player.x, this.player.y - 28, '[2] 彩墨印染 ×1.6', '#ff5d8f', 1.12);
        break;
      case 'musicbox':
        this.ghostSpeedTimer = Math.max(this.ghostSpeedTimer, 2.2);
        pushShockwave(this, {
          x: this.player.x,
          y: this.player.y,
          radius: 18,
          maxRadius: 190,
          color: '#ffd166',
          life: 0.34,
          maxLife: 0.34,
        });
        for (const e of this.enemies) {
          const d = dist(e, this.player);
          if (d < 190) {
            e.vx += ((e.x - this.player.x) / (d || 1)) * 310;
            e.vy += ((e.y - this.player.y) / (d || 1)) * 310;
          }
        }
        addPopup(this, this.player.x, this.player.y - 28, '[3] 音浪疾行', '#ffd166', 1.12);
        break;
      case 'mirror':
        fireHomingBolts(this, this.player, 8, 40, '#c77dff', 0.45);
        addPopup(this, this.player.x, this.player.y - 28, '[4] 星芒齐射', '#c77dff', 1.12);
        break;
      case 'watch':
        pushShockwave(this, {
          x: this.player.x,
          y: this.player.y,
          radius: 24,
          maxRadius: 480,
          color: '#72efdd',
          life: 0.45,
          maxLife: 0.45,
        });
        for (const e of this.enemies) e.frozenTimer = Math.max(e.frozenTimer, 2.4);
        addPopup(this, this.player.x, this.player.y - 28, '[5] 怀表凝时 2.4s', '#72efdd', 1.18);
        break;
      case 'diary':
        this.killLengthBonus = Math.min(MAX_KILL_LENGTH_BONUS, this.killLengthBonus + 35);
        this.tempLengthBonus = 260;
        this.tempLengthTimer = 4.5;
        addPopup(this, this.player.x, this.player.y - 28, '[6] 红线舒展 +295px', '#ffd166', 1.15);
        break;
      case 'map': {
        const target = this.enemies[0] ?? this.player;
        fireCrossStarBeam(this, target, 68);
        addPopup(this, target.x, target.y - 28, '[7] 星轨十字落芒', '#ffd166', 1.16);
        break;
      }
    }
    this.onHudDirty?.();
    return true;
  }

  public triggerDash(): void {
    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    const hasPostman = this.knots.some((k) => k.companionId === 'postman');
    this.dashTimer = 0.28;
    this.dashCd = hasPostman ? 0.72 : 1.15;
    sound.playDash();
    spawnParticles(this, this.player.x, this.player.y, '#ffffff', 9, 145, 4);
  }

  /**
   * 未解锁蓄力冲锋流派前：按下左键/空格立刻触发干脆的轻跃封口；
   * 解锁【发条蓄力破阵】天赋或结识【迷路老邮差】后：支持长按蓄力无敌冲锋！
   */
  public startDashCharge(): void {
    if (
      this.phase !== 'playing' &&
      this.phase !== 'finale_p1' &&
      this.phase !== 'finale_p2_knot'
    ) {
      return;
    }
    if (this.playerFrozenStatue || this.dashCd > 0 || this.chargeDashTimer > 0) return;

    if (!this.isChargeDashUnlocked) {
      this.triggerDash();
      return;
    }

    this.isChargingDash = true;
    this.chargeTime = 0;
    this.chargeFullNotified = false;
    this.updateChargeAimDirection();
  }

  public releaseDashCharge(): void {
    if (!this.isChargingDash) return;
    const held = this.chargeTime;
    const ratio = this.chargeRatio;
    this.isChargingDash = false;
    this.chargeTime = 0;
    this.chargeFullNotified = false;

    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    if (!this.isChargeDashUnlocked || held < this.chargeMinHold) {
      this.triggerDash();
    } else {
      this.triggerChargedDash(Math.max(0.18, ratio));
    }
  }

  public cancelDashCharge(): void {
    this.isChargingDash = false;
    this.chargeTime = 0;
    this.chargeFullNotified = false;
  }

  public triggerChargedDash(power: number): void {
    if (!this.isChargeDashUnlocked || this.dashCd > 0 || this.playerFrozenStatue) return;
    const p = Math.max(0.18, Math.min(1, power));
    this.updateChargeAimDirection();
    this.playerVel.x = Math.cos(this.chargeAimAngle);
    this.playerVel.y = Math.sin(this.chargeAimAngle);
    this.playerAngle = this.chargeAimAngle;

    const hasPostman = this.knots.some((k) => k.companionId === 'postman');
    const duration = 0.42 + p * 0.36;
    this.chargeDashPower = p;
    this.chargeDashDuration = duration;
    this.chargeDashTimer = duration;
    this.invulnTimer = Math.max(this.invulnTimer, duration + 0.16);
    this.dashCd = hasPostman ? 1.0 + p * 0.45 : 1.55 + p * 0.65;
    this.chargeRamHitIds.clear();
    this.shakeMag = Math.max(this.shakeMag, 4 + p * 5);

    sound.playChargeRush(p);
    spawnParticles(this, this.player.x, this.player.y, '#ffd166', Math.round(12 + p * 12), 200, 5);
    addPopup(
      this,
      this.player.x,
      this.player.y - 26,
      p >= 0.92 ? '满蓄破阵冲锋！' : '蓄力破阵冲锋！',
      '#ffd166',
      p >= 0.92 ? 1.24 : 1.05
    );
  }

  private updateChargeAimDirection(): void {
    const dx = this.mousePos.x - this.player.x;
    const dy = this.mousePos.y - this.player.y;
    if (Math.hypot(dx, dy) > 8) this.chargeAimAngle = Math.atan2(dy, dx);
    else this.chargeAimAngle = this.playerAngle;
  }

  public triggerLightningClose(): boolean {
    if (this.trail.length < 8 || this.yarnBrokenTimer > 0) return false;
    const knotHasPen = this.knots.some((k) => k.keepsakeId === 'pen');
    const bodyHasPen = this.bodyKeepsakes.has('pen');
    if (!knotHasPen && !bodyHasPen) return false;
    if (this.activeCds.pen > 0) return false;

    this.activeCds.pen = knotHasPen ? 3.2 : 6.5;
    sound.playGadgetCast(8);

    const spool = getPlayerSpoolAnchor(this.player, this.playerVel);
    const poly = [...this.trail, spool, { ...this.trail[0] }];
    const metrics = computePolygonMetrics(poly);
    if (metrics.area > 700) {
      resolveClosedLoop(
        this,
        { polygon: poly, intersection: { ...this.trail[0] }, cutIndex: 0, ...metrics },
        true
      );
      this.trail = [spool];
      this.onHudDirty?.();
      return true;
    }
    return false;
  }

  public update(rawDt: number): void {
    this.shakeMag = Math.max(0, this.shakeMag - rawDt * 36);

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

    const slowMo =
      this.mouseRightDown && this.hasSenseActive('watch') && this.phase !== 'finale_p3_heart'
        ? 0.45
        : 1.0;
    const dt = Math.min(0.05, rawDt) * slowMo;

    if (this.invulnTimer > 0) this.invulnTimer -= rawDt;
    if (this.dashTimer > 0) this.dashTimer -= rawDt;
    if (this.yarnCutImmunityTimer > 0) {
      this.yarnCutImmunityTimer = Math.max(0, this.yarnCutImmunityTimer - rawDt);
    }
    if (this.tempLengthTimer > 0) {
      this.tempLengthTimer -= dt;
      if (this.tempLengthTimer <= 0) this.tempLengthBonus = 0;
    }
    for (const k of ALL_KEEPSAKE_IDS) {
      if (this.activeCds[k] > 0) this.activeCds[k] = Math.max(0, this.activeCds[k] - rawDt);
    }

    // 篝火 5.5 秒熄灭复燃倒计时
    for (const c of this.campfires) {
      if (c.flareTimer > 0) c.flareTimer = Math.max(0, c.flareTimer - rawDt);
      if (c.cooldown > 0) {
        c.cooldown = Math.max(0, c.cooldown - dt);
        if (c.cooldown === 0) {
          c.flareTimer = 0.55;
          spawnParticles(this, c.x, c.y, '#ff9f1c', 12, 130, 4.5);
          addPopup(this, c.x, c.y - 26, '篝火复燃！', '#ffd166', 0.96);
        }
      }
    }

    if (this.chargeDashTimer > 0) {
      this.chargeDashTimer = Math.max(0, this.chargeDashTimer - rawDt);
      if (this.chargeDashTimer === 0) this.chargeRamHitIds.clear();
    }
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - rawDt);
    if (this.isChargingDash) {
      if (!this.isChargeDashUnlocked || this.playerFrozenStatue || this.dashCd > 0) {
        this.cancelDashCharge();
      } else {
        this.chargeTime += rawDt;
        this.updateChargeAimDirection();
        if (this.chargeRatio >= 1 && !this.chargeFullNotified) {
          this.chargeFullNotified = true;
          sound.playChargeFull();
          spawnParticles(this, this.player.x, this.player.y, '#ffd166', 12, 140, 4.5);
        }
      }
    }
    if (this.ghostSpeedTimer > 0) this.ghostSpeedTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    if (this.phase === 'finale_p3_heart') {
      this.heartSupernovaAnim += rawDt * 0.65;
      if (this.heartSupernovaAnim >= 1.8) {
        this.shakeMag = 0;
        this.phase = 'victory';
        this.onHudDirty?.();
      }
      this.updateVfxOnly(rawDt);
      return;
    }

    this.updatePlayerSkating(dt);
    this.updateFlyingThreads(dt);
    this.updateSpawnTelegraphs(dt);
    this.updateKnotsTrailingFire(dt);
    this.updateEnemiesAndLineTension(dt);
    this.updateProjectilesAndZones(dt);
    this.updateVfxOnly(rawDt);
    this.updateWaveProgression(dt);
  }

  private updatePlayerSkating(dt: number): void {
    if (this.playerFrozenStatue) return;

    let desiredAngle = this.playerAngle;
    let cursorDist = 999;
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;

    if (kx !== 0 || ky !== 0) {
      desiredAngle = Math.atan2(ky, kx);
    } else {
      const dx = this.mousePos.x - this.player.x;
      const dy = this.mousePos.y - this.player.y;
      cursorDist = Math.hypot(dx, dy);
      if (cursorDist > 6) desiredAngle = Math.atan2(dy, dx);
    }

    const diff = normalizeAngleDiff(desiredAngle, this.playerAngle);
    const baseTurnSpeed =
      this.chargeDashTimer > 0 ? 7.2 : this.hasSenseActive('diary') ? 28.5 : 18.5;
    const sharpTurnBoost = Math.abs(diff) > 1.0 ? 1.35 : 1.0;
    const maxStep = baseTurnSpeed * sharpTurnBoost * dt;

    if (Math.abs(diff) <= maxStep) this.playerAngle = desiredAngle;
    else this.playerAngle += Math.sign(diff) * maxStep;

    this.playerVel.x = Math.cos(this.playerAngle);
    this.playerVel.y = Math.sin(this.playerAngle);

    let speed = (this.hasSenseActive('musicbox') ? 290 : 258) * this.getCurrentSpeedMultiplier();
    if (this.chargeDashTimer > 0) speed *= 2.05 + this.chargeDashPower * 0.75;
    else if (this.dashTimer > 0) speed *= 1.85;
    else if (this.isChargingDash && this.chargeTime >= this.chargeMinHold) speed *= 0.56;
    else if (cursorDist < 32 && kx === 0 && ky === 0) speed *= Math.max(0.35, cursorDist / 32);
    else if (Math.abs(diff) > 1.15) speed *= 0.82;
    if (this.ghostSpeedTimer > 0) speed *= 1.34;

    const prevX = this.player.x;
    const prevY = this.player.y;
    this.player.x = Math.max(115, Math.min(1165, this.player.x + this.playerVel.x * speed * dt));
    this.player.y = Math.max(118, Math.min(602, this.player.y + this.playerVel.y * speed * dt));

    if (Math.hypot(this.player.x - prevX, this.player.y - prevY) > 2.5) {
      if (this.skateTracks.length >= MAX_SKATE_TRACKS) this.skateTracks.shift();
      this.skateTracks.push({ x1: prevX, y1: prevY + 9, x2: this.player.x, y2: this.player.y + 9, life: 1.0 });
    }

    if (this.yarnBrokenTimer > 0) {
      this.yarnBrokenTimer -= dt;
      if (this.yarnBrokenTimer <= 0) this.trail = [getPlayerSpoolAnchor(this.player, this.playerVel)];
      return;
    }

    const spoolPt = getPlayerSpoolAnchor(this.player, this.playerVel);
    const last = this.trail[this.trail.length - 1];
    if (!last || dist(last, spoolPt) >= 7.5) {
      this.trail.push(spoolPt);
      this.trimTrailToMaxLength();

      const snapRadius = this.hasSenseActive('mirror') ? 48 : 24;
      const closed = detectSelfLoop(this.trail, 118, snapRadius);
      if (closed) {
        if (this.phase === 'finale_p2_knot' && dist(closed.centroid, this.herPos) < 96) {
          this.completeFinaleSacrificeKnot(closed);
          return;
        }
        resolveClosedLoop(this, closed, false);
        this.trail = [getPlayerSpoolAnchor(this.player, this.playerVel)];
      }
    }
  }

  private updateFlyingThreads(dt: number): void {
    const spool = getPlayerSpoolAnchor(this.player, this.playerVel);
    const remaining: FlyingThread[] = [];
    for (const ft of this.flyingThreads) {
      const dx = spool.x - ft.x;
      const dy = spool.y - ft.y;
      const d = Math.hypot(dx, dy);
      if (d < 22) {
        this.killLengthBonus = Math.min(MAX_KILL_LENGTH_BONUS, this.killLengthBonus + ft.gainPx);
        this.killSpeedPct = Math.min(48, this.killSpeedPct + ft.gainSpeedPct);
        spawnParticles(this, spool.x, spool.y, ft.color, 4, 85, 3.5);
      } else {
        ft.x += (dx / d) * 690 * dt;
        ft.y += (dy / d) * 690 * dt;
        remaining.push(ft);
      }
    }
    this.flyingThreads = remaining;
  }

  private updateSpawnTelegraphs(dt: number): void {
    const active: SpawnTelegraph[] = [];
    for (const tg of this.spawnTelegraphs) {
      tg.timer -= dt;
      if (tg.timer <= 0) this.materializeEnemy(tg);
      else active.push(tg);
    }
    this.spawnTelegraphs = active;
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

  private updateKnotsTrailingFire(dt: number): void {
    for (let idx = 0; idx < this.knots.length; idx++) {
      const knot = this.knots[idx];
      if (knot.pulseTimer > 0) knot.pulseTimer = Math.max(0, knot.pulseTimer - dt);
      if (knot.keepsakeId !== 'musicbox') continue;

      knot.autoFireCd -= dt;
      if (knot.autoFireCd <= 0 && this.enemies.length > 0 && this.trail.length > 3) {
        knot.autoFireCd = 0.85;
        knot.pulseTimer = 0.35;
        const anchorIdx = Math.max(
          0,
          Math.floor(this.trail.length * (1 - (idx + 1) / (this.knots.length + 1)))
        );
        const pos = this.trail[anchorIdx] ?? this.player;
        fireHomingBolts(this, pos, 3 + knot.stars, 28 * knot.stars, '#ffd166', 0.25);
      }
    }
  }

  private updateEnemiesAndLineTension(dt: number): void {
    const hasSculptor = this.knots.some((k) => k.companionId === 'sculptor');
    const hasForester = this.knots.some((k) => k.companionId === 'forester');
    const hasPainter = this.knots.some((k) => k.companionId === 'painter');
    const hasGrandpa = this.knots.some((k) => k.companionId === 'grandpa');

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
        if (e.chargeTimer <= -0.45) e.chargeTimer = 3.2;
        else if (e.chargeTimer <= 0) {
          e.x += e.chargeDirX * 265 * dt;
          e.y += e.chargeDirY * 265 * dt;
        } else if (e.chargeTimer < 1.05) {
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

      if (this.phase === 'finale_p1' && dist(e, this.herPos) < e.radius + 22) {
        this.herWarmth = Math.max(15, this.herWarmth - 16 * dt);
      }

      // 蓄力破阵流冲撞联动：可叠加画师染色 / 老人冰封！
      if (this.chargeDashTimer > 0 && dist(e, this.player) < e.radius + 26) {
        if (!this.chargeRamHitIds.has(e.id)) {
          this.chargeRamHitIds.add(e.id);
          const ramDmg = Math.round(26 + this.chargeDashPower * 38);
          e.hp -= ramDmg;
          e.flashTimer = 0.22;
          if (hasPainter) e.paintMarked = true;
          if (hasGrandpa) e.frozenTimer = Math.max(e.frozenTimer, 1.3);
          const knockMag = 320 + this.chargeDashPower * 180;
          const outX = e.x - this.player.x;
          const outY = e.y - this.player.y;
          const outLen = Math.hypot(outX, outY) || 1;
          e.vx = this.playerVel.x * knockMag * 0.7 + (outX / outLen) * knockMag * 0.55;
          e.vy = this.playerVel.y * knockMag * 0.7 + (outY / outLen) * knockMag * 0.55;
          if (e.kind === 'scissor_crab') e.chargeTimer = Math.max(e.chargeTimer, 2.5);
          this.grazeBonusChips += 6;
          this.totalDamageDealt += ramDmg;
          if (e.hp <= 0) emitKillThreadGrowth(this, e);
          sound.playChargeImpact();
          spawnParticles(this, e.x, e.y, '#ffd166', 8, 170, 4);
          addPopup(this, e.x, e.y - 16, `破阵冲撞 -${ramDmg}`, '#ffd166', 0.95);
        }
        continue;
      }

      if (
        this.invulnTimer <= 0 &&
        this.dashTimer <= 0 &&
        this.chargeDashTimer <= 0 &&
        this.ghostSpeedTimer <= 0 &&
        dist(e, this.player) < e.radius + 11
      ) {
        this.damagePlayerHeart();
      }

      if (this.yarnBrokenTimer <= 0 && this.trail.length > 5) {
        for (let i = 0; i < this.trail.length - 4; i += 2) {
          if (distToSegment(e, this.trail[i], this.trail[i + 1]) < e.radius + 7) {
            if (hasSculptor) {
              e.x -= (dx / d) * e.speed * 0.7 * dt;
              e.y -= (dy / d) * e.speed * 0.7 * dt;
              e.hp -= 16 * dt;
              if (e.hp <= 0) emitKillThreadGrowth(this, e);
            }
            if (
              e.kind === 'scissor_crab' &&
              e.chargeTimer <= 0.12 &&
              this.chargeDashTimer <= 0
            ) {
              if (hasForester) {
                e.hp -= 95;
                e.vx = -(dx / d) * 340;
                e.vy = -(dy / d) * 340;
                e.chargeTimer = 2.8;
                if (e.hp <= 0) emitKillThreadGrowth(this, e);
                addPopup(this, e.x, e.y - 16, '荆棘崩刃 -95', '#90be6d', 1.0);
              } else if (this.yarnCutImmunityTimer > 0) {
                e.vx = -(dx / d) * 290;
                e.vy = -(dy / d) * 290;
                e.chargeTimer = 2.7;
                sound.playGraze();
                addPopup(this, e.x, e.y - 18, '金丝免剪弹开', '#ffd166', 0.96);
              } else {
                this.handleYarnSnapped(e);
              }
              break;
            } else if (e.grazeCd <= 0) {
              e.grazeCd = 0.45;
              this.grazeBonusChips += 4;
              spawnParticles(this, e.x, e.y, '#ffb703', 2, 80, 3);
            }
          }
        }
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  public handleYarnSnapped(cutter: Enemy): void {
    sound.playSnapBreak(false);
    this.yarnBrokenTimer = 0.38;
    this.yarnCutImmunityTimer = 5.0;
    cutter.vx = -cutter.chargeDirX * 260;
    cutter.vy = -cutter.chargeDirY * 260;
    cutter.chargeTimer = 2.8;
    this.shakeMag = 7;
    spawnParticles(this, cutter.x, cutter.y, '#ffd166', 16, 200, 5);

    const watchKnot = this.knots.find((k) => k.keepsakeId === 'watch');
    if (watchKnot) {
      const blastDmg = 260 * watchKnot.stars;
      for (const foe of this.enemies) {
        if (foe.hp <= 0) continue;
        foe.hp -= blastDmg;
        foe.flashTimer = 0.2;
        if (foe.hp <= 0) emitKillThreadGrowth(this, foe);
      }
      addPopup(this, this.player.x, this.player.y - 30, `时停反爆 ${Math.round(blastDmg)} · 5s免剪`, '#72efdd', 1.3);
    } else {
      addPopup(this, cutter.x, cutter.y - 18, '红线断落 · 获 5.0s 金丝免剪', '#ffd166', 1.05);
    }
    this.trail = [];
    this.onHudDirty?.();
  }

  private damagePlayerHeart(): void {
    if (this.phase === 'finale_p2_knot') return;
    this.hearts--;
    this.invulnTimer = 1.65;
    this.cancelDashCharge();
    for (const foe of this.enemies) {
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 195) {
        foe.vx += (dx / d) * 340;
        foe.vy += (dy / d) * 340;
      }
    }
    sound.playSnapBreak(true);
    spawnParticles(this, this.player.x, this.player.y, '#e84855', 18, 210, 5.5);

    if (this.hearts <= 0) {
      this.shakeMag = 0;
      this.phase = 'gameover';
    } else {
      this.shakeMag = 9;
      addPopup(this, this.player.x, this.player.y - 26, '-1 颗心', '#e84855', 1.25);
    }
    this.onHudDirty?.();
  }

  private updateProjectilesAndZones(dt: number): void {
    for (const p of this.projectiles) {
      if (p.homing && this.enemies.length > 0) {
        let nearest = this.enemies[0];
        let bestD = dist(p, nearest);
        for (const foe of this.enemies) {
          if (foe.hp <= 0) continue;
          const d = dist(p, foe);
          if (d < bestD) {
            bestD = d;
            nearest = foe;
          }
        }
        if (bestD < 420 && nearest.hp > 0) {
          const spd = Math.hypot(p.vx, p.vy) || 340;
          const desired = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          const cur = Math.atan2(p.vy, p.vx);
          const next = cur + normalizeAngleDiff(desired, cur) * Math.min(1, 9 * dt);
          p.vx = Math.cos(next) * spd;
          p.vy = Math.sin(next) * spd;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      for (const e of this.enemies) {
        if (e.hp > 0 && dist(p, e) < p.radius + e.radius) {
          e.hp -= p.damage;
          e.flashTimer = 0.12;
          if (p.freezeSec > 0) e.frozenTimer = Math.max(e.frozenTimer, p.freezeSec);
          p.life = 0;
          if (e.hp <= 0) {
            emitKillThreadGrowth(this, e);
            spawnParticles(this, e.x, e.y, p.color, 7, 140, 4);
          }
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);

    const now = performance.now();
    for (const z of this.paintedZones) {
      const elapsed = (now - z.createdAt) / 1000;
      z.alpha = Math.max(0, 1 - elapsed / z.duration);
      if (z.isFireZone) {
        for (const e of this.enemies) {
          if (e.hp > 0 && dist(e, z.centroid) < 135) {
            e.hp -= 65 * dt;
            if (e.hp <= 0) emitKillThreadGrowth(this, e);
          }
        }
      }
    }
    this.paintedZones = this.paintedZones.filter((z) => (now - z.createdAt) / 1000 < z.duration);

    for (const v of this.villagers) {
      if (v.saved || v.frozenLost) continue;
      const nearLantern = this.hasSenseActive('lantern') && dist(this.player, v) < 115;
      v.warmth = Math.min(100, v.warmth + (nearLantern ? 14 : -2.4) * dt);
      if (v.warmth <= 0) {
        v.frozenLost = true;
        addPopup(this, v.x, v.y - 20, '旅人冰晶失温…', '#90e0ef', 1.0);
      }
    }
  }

  private updateVfxOnly(dt: number): void {
    for (const sw of this.shockwaves) {
      sw.life -= dt;
      const p = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = 18 + p * (sw.maxRadius - 18);
    }
    this.shockwaves = this.shockwaves.filter((s) => s.life > 0);
    for (const st of this.skateTracks) st.life -= dt;
    this.skateTracks = this.skateTracks.filter((s) => s.life > 0);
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
    if (
      this.spawnAccum >= cfg.spawnInterval &&
      this.enemies.length + this.spawnTelegraphs.length < cfg.maxEnemies
    ) {
      this.spawnAccum = 0;
      this.queueEnemySpawn();
      if (cfg.doubleSpawnChance > 0 && Math.random() < cfg.doubleSpawnChance) {
        this.queueEnemySpawn();
      }
    }

    if (!this.isFinale && this.villagerSpawnedInWave < 2 && this.waveTimer < this.waveDuration * 0.52) {
      this.spawnVillager();
    }

    if (this.waveTimer <= 0 || (this.isFinale && this.bossHp <= 20)) {
      this.shakeMag = 0;
      if (this.phase === 'finale_p1') {
        this.phase = 'finale_p2_knot';
        this.enemies = [];
        this.spawnTelegraphs = [];
        this.trail = [getPlayerSpoolAnchor(this.player, this.playerVel)];
        addPopup(this, 640, 230, '长夜压境！红围巾被冻短——绕她织完最后的守护圆环！', '#ffd166', 1.3);
        this.onHudDirty?.();
      } else {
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
    this.shakeMag = 0;
    pushPaintedZone(this, {
      polygon: closed.polygon,
      centroid: closed.centroid,
      createdAt: performance.now(),
      duration: 30,
      isFireZone: true,
      isFullColor: true,
      alpha: 1,
    });
    sound.playRescueChime();
    spawnParticles(this, this.herPos.x, this.herPos.y, '#ffd166', 32, 200, 6);
    this.onHudDirty?.();
  }

  public triggerFinaleHeartSupernova(): void {
    if (!this.playerFrozenStatue || this.phase !== 'finale_p2_knot') return;
    this.phase = 'finale_p3_heart';
    this.heartSupernovaAnim = 0.01;
    this.bodyKeepsakes = new Set(ALL_KEEPSAKE_IDS);
    this.syncAudioSense();
    const heartPoly = generateHeartPolygon(640, 355, 19.5);
    pushPaintedZone(this, {
      polygon: heartPoly,
      centroid: { x: 640, y: 355 },
      createdAt: performance.now(),
      duration: 20,
      isFireZone: true,
      isFullColor: true,
      alpha: 1,
    });
    sound.playLoopSnap(7, true);
    this.shakeMag = 12;
    spawnParticles(this, 640, 360, '#ff5d8f', 60, 320, 7);
    addPopup(this, 640, 330, 'LESS THAN THREE <3', '#ffd166', 1.9, '万众归还 · 黎明破晓');
    this.onHudDirty?.();
  }

  private spawnVillager(fixedPos?: Vec2): void {
    this.villagerSpawnedInWave++;
    const owned = new Set(this.knots.map((k) => k.companionId));
    const candidates = COMPANIONS.filter((c) => !owned.has(c.id));
    const pick =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : COMPANIONS[Math.floor(Math.random() * COMPANIONS.length)];

    const ang = Math.random() * Math.PI * 2;
    const pos = fixedPos ?? {
      x: 640 + Math.cos(ang) * (175 + Math.random() * 175),
      y: 360 + Math.sin(ang) * (90 + Math.random() * 90),
    };
    this.villagers.push({
      id: this.nextEntityId++,
      companionId: pick.id,
      x: pos.x,
      y: pos.y,
      warmth: 100,
      saved: false,
      frozenLost: false,
      saveAnim: 0,
    });
  }

  private queueEnemySpawn(): void {
    const cfg = this.getWaveBalanceConfig(this.wave);
    let x = 640;
    let y = 200;
    for (let tries = 0; tries < 10; tries++) {
      const edge = Math.random() * Math.PI * 2;
      x = Math.max(135, Math.min(1145, 640 + Math.cos(edge) * (340 + Math.random() * 155)));
      y = Math.max(135, Math.min(585, 360 + Math.sin(edge) * (160 + Math.random() * 70)));
      if (dist({ x, y }, this.player) >= 255) break;
    }

    const activeCrabs =
      this.enemies.filter((e) => e.kind === 'scissor_crab').length +
      this.spawnTelegraphs.filter((t) => t.kind === 'scissor_crab').length;
    const roll = Math.random();
    let kind: Enemy['kind'] = 'slime';
    if (activeCrabs < 2 && roll < cfg.crabChance) kind = 'scissor_crab';
    else if (roll < cfg.crabChance + cfg.wispChance) kind = 'wisp';

    this.spawnTelegraphs.push({
      id: this.nextEntityId++,
      x,
      y,
      kind,
      timer: 1.25,
      maxTimer: 1.25,
    });
  }

  private materializeEnemy(tg: SpawnTelegraph): void {
    const cfg = this.getWaveBalanceConfig(this.wave);
    spawnParticles(this, tg.x, tg.y, tg.kind === 'scissor_crab' ? '#ff4d6d' : '#caf0f8', 7, 120, 4);
    const baseHp = tg.kind === 'scissor_crab' ? 76 : tg.kind === 'wisp' ? 32 : 36;
    const baseSpd = tg.kind === 'wisp' ? 84 : tg.kind === 'scissor_crab' ? 62 : 68;
    this.enemies.push({
      id: tg.id,
      kind: tg.kind,
      x: tg.x,
      y: tg.y,
      vx: 0,
      vy: 0,
      radius: tg.kind === 'scissor_crab' ? 21 : 16,
      hp: Math.round(baseHp * cfg.hpScale),
      maxHp: Math.round(baseHp * cfg.hpScale),
      speed: Math.round(baseSpd * cfg.speedScale),
      frozenTimer: 0,
      paintMarked: false,
      flashTimer: 0,
      chargeTimer: 2.5,
      chargeDirX: 0,
      chargeDirY: 0,
      grazeCd: 0,
    });
  }
}
