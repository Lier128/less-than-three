import { sound } from '../audio/soundEngine';
import { DOCTRINE_MAP } from '../data/buildTree';
import { COMPANIONS, KEEPSAKE_MAP } from '../data/roguelikeData';
import {
  STAGE_DEFS,
  findSafeArenaPoint,
  getStageBounds,
  getStageForWave,
  resolvePillarCollisions,
} from '../data/stages';
import { detectSelfLoop, dist } from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import {
  BossFrostWave,
  BoundKnot,
  BuildDoctrineId,
  CampfireProp,
  CompanionId,
  Enemy,
  EnemyProjectile,
  FinaleP2SubPhase,
  FinaleP3SubPhase,
  FinaleReturnComet,
  FlyingFlower,
  FlyingThread,
  GamePhase,
  GiftedRecord,
  HeartGuideNode,
  IceCrackHazard,
  IceSilkWall,
  KeepsakeId,
  LightningBoltVfx,
  MeleeArcVfx,
  PaintedLoopZone,
  Particle,
  Projectile,
  ScorePopup,
  ShockwaveRing,
  SkateTrack,
  SpawnTelegraph,
  StageDef,
  SystemLogEntry,
  TrappedVillager,
  TutorialStep,
  Vec2,
} from '../types';
import {
  createEnemyFromSpec,
  getWaveBalanceConfig,
  pickEnemyKindForWave,
  spawnMiniBoss,
  updateEnemiesAndHazards,
} from './enemyBehaviors';
import {
  beginFinalePhase3Return,
  checkPlayerHeartLoopClose,
  enterFinalePhase2Director,
  enterFinaleUninstallRitual,
  updateFinalePhase1Boss,
  updateFinalePhase2Director,
  updateFinalePhase3Director,
} from './finaleDirector';
import {
  addPopup,
  addSparkStacks,
  applyBurn,
  applyDamageToEnemy,
  resolveClosedLoop,
  resolveIronFistStrike,
  spawnParticles,
} from './loopResolver';
import {
  castBodyKeepsakeActive,
  castLightningCloseOrFlashPunch,
  updateAutonomousDoctrines,
} from './playerSkills';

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
const MAX_KILL_LENGTH_BONUS = 150;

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
  public stage: StageDef = STAGE_DEFS.village;
  public waveTimer = 46;
  public waveDuration = 46;
  public tutorialStep: TutorialStep = 0;

  // v4.0 流派机芯技能树
  public doctrine: BuildDoctrineId = 'weaver';
  public doctrineLevels: Record<BuildDoctrineId, number> = {
    weaver: 1,
    iron_fist: 0,
    ember_chain: 0,
    prism_canvas: 0,
    volt_cutter: 0,
    clockwork_turret: 0,
  };
  public ironFistCombo = 0;
  public ironFistAutoCd = 0;
  public turretOrbitAngle = 0;
  public turretOverdriveTimer = 0;
  public turretFireCd = 0;

  public player: Vec2 = { x: 640, y: 505 };
  public playerAngle = -Math.PI / 2;
  public playerVel: Vec2 = { x: 0, y: -1 };
  public hearts = 3;
  public maxHearts = 3;
  public invulnTimer = 0;
  public dashTimer = 0;
  public dashCd = 0;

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
  public chargeRamHitIds: Set<number> = new Set();

  public yarnBrokenTimer = 0;
  public yarnCutImmunityTimer = 0;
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
  public flyingFlowers: FlyingFlower[] = [];
  public spawnTelegraphs: SpawnTelegraph[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public meleeArcs: MeleeArcVfx[] = [];
  public lightningBolts: LightningBoltVfx[] = [];
  public systemLogs: SystemLogEntry[] = [];
  public bodyKeepsakes: Set<KeepsakeId> = new Set(ALL_KEEPSAKE_IDS);
  public hoverPreviewKeepsake: KeepsakeId | null = null;
  public knots: BoundKnot[] = [];
  public giftedHistory: GiftedRecord[] = [];
  public driedFlowers = 1;
  public openingWhisperTimer = 0;
  public hasDashedInWave1 = false;

  public enemies: Enemy[] = [];
  public enemyProjectiles: EnemyProjectile[] = [];
  public iceSilkWalls: IceSilkWall[] = [];
  public iceCracks: IceCrackHazard[] = [];
  public iceSilkSlowTimer = 0;
  public iceSilkYarnStress = 0;
  public overtimeBossLock = false;
  public playerAnimPhase = 0;
  private iceCrackAccum = 0;
  private surgeTriggeredCount = 0;
  public bossFrostWaves: BossFrostWave[] = [];
  public bossWaveTimer = 3.5;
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

  // 终局三幕状态
  public isFinale = false;
  public herPos: Vec2 = { x: 640, y: 375 };
  public herWarmth = 100;
  public bossHp = 1000;
  public bossMaxHp = 1000;
  public playerFrozenStatue = false;
  public heartSupernovaAnim = 0;
  public finaleP2Sub: FinaleP2SubPhase = 'shrinking';
  public finaleP3Sub: FinaleP3SubPhase = 'returning_senses';
  public finaleShrinkFromLen = 425;
  public finaleShrinkElapsed = 0;
  public readonly finaleShrinkDuration = 2.6;
  public finaleFrostTickAccum = 0;
  public finaleUninstallHold = 0;
  public readonly finaleUninstallRequired = 1.5;
  public finaleSilenceTimer = 0;
  public finaleHeartDimTimer = 0;
  public finaleReturnQueue: Array<{ keepsakeId: KeepsakeId; companionId: CompanionId | null }> = [];
  public finaleReturnTotal = 0;
  public finaleReturnDone = 0;
  public finaleReturnTimer = 0;
  public finaleReturnComets: FinaleReturnComet[] = [];
  public finaleReturnSpeaker: { name: string; line: string; color: string } | null = null;
  public finaleHeartNodes: HeartGuideNode[] = [];
  public finaleHeartWeaveStarted = false;
  public finaleHeartWeaveProgress = 0;
  public finaleDecodeTimer = 0;

  public mousePos: Vec2 = { x: 640, y: 240 };
  public mouseRightDown = false;
  public isConfirmHeld = false;
  public keys: Set<string> = new Set();
  public nextEntityId = 1;
  private spawnAccum = 0;
  private villagerSpawnedInWave = 0;
  private miniBossSpawnedInWave = false;
  public onHudDirty: (() => void) | null = null;

  public get doctrineTier(): number {
    return Math.max(1, this.doctrineLevels[this.doctrine] || 1);
  }

  /** 是否启用红毛线：铁拳流战斗期完全舍弃红线，但终局 P2/P3 会抽出机舱内藏着的最后红围巾！ */
  public get usesScarf(): boolean {
    if (this.phase === 'finale_p2_knot' || this.phase === 'finale_p3_heart') return true;
    return DOCTRINE_MAP[this.doctrine].usesScarf;
  }

  public hasSenseActive(id: KeepsakeId): boolean {
    if (this.hoverPreviewKeepsake === id) return false;
    return this.bodyKeepsakes.has(id);
  }

  public get isChargeDashUnlocked(): boolean {
    return (
      this.chargeDashTalentUnlocked ||
      this.doctrine === 'iron_fist' ||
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

  public getWaveBalanceConfig(waveNum: number) {
    return getWaveBalanceConfig(waveNum);
  }

  public pushSystemLog(
    codeLine: string,
    overrideLine?: string,
    tone: SystemLogEntry['tone'] = 'boot'
  ): void {
    if (this.systemLogs.length >= 2) this.systemLogs.shift();
    this.systemLogs.push({
      id: this.nextEntityId++,
      codeLine,
      overrideLine,
      tone,
      life: 5.4,
      maxLife: 5.4,
    });
  }

  public selectOrUpgradeDoctrine(id: BuildDoctrineId): void {
    if (this.doctrine === id) {
      this.doctrineLevels[id] = Math.min(3, Math.max(1, this.doctrineLevels[id]) + 1);
    } else {
      this.doctrine = id;
      if (this.doctrineLevels[id] <= 0) this.doctrineLevels[id] = 1;
    }
    if (!this.usesScarf) {
      this.trail = [];
    } else if (this.trail.length === 0) {
      this.trail = [getPlayerSpoolAnchor(this.player, this.playerVel)];
    }
    const def = DOCTRINE_MAP[id];
    this.pushSystemLog(
      `[CORE] 机芯重构完成：${def.name} Lv.${this.doctrineTier}`,
      def.usesScarf ? '> 红线缠绕校准完毕。' : '> 已收起红毛线，双臂切换为重装破冰铁拳！',
      'boot'
    );
    sound.playRescueChime();
    this.onHudDirty?.();
  }

  public getMaxScarfLength(): number {
    if (this.phase === 'finale_p2_knot') {
      const t = Math.min(1, this.finaleShrinkElapsed / this.finaleShrinkDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      return Math.round(this.finaleShrinkFromLen + (275 - this.finaleShrinkFromLen) * eased);
    }
    if (this.phase === 'finale_p3_heart') return 880;
    const emptyCount = 8 - this.bodyKeepsakes.size;
    const diaryBonus = this.knots.some((k) => k.keepsakeId === 'diary') ? 120 : 0;
    const cappedKillLen = Math.min(MAX_KILL_LENGTH_BONUS, this.killLengthBonus);
    const comboExtend = this.comboTimer > 0 ? Math.min(110, this.comboCount * 28) : 0;
    const voltOffset = this.doctrine === 'volt_cutter' ? -110 : 0;
    return Math.max(
      270,
      Math.round(385 + emptyCount * 68 + diaryBonus + cappedKillLen + comboExtend + this.tempLengthBonus + voltOffset)
    );
  }

  public isVillagerEmbraced(v: TrappedVillager): boolean {
    if (v.saved || v.frozenLost) return false;
    if (dist(this.player, v) < 108) return true;
    for (let i = Math.max(0, this.trail.length - 48); i < this.trail.length; i += 2) {
      if (dist(this.trail[i], v) < 98) return true;
    }
    return false;
  }

  public giftKeepsakeToCompanion(companionId: CompanionId, ksId: KeepsakeId): boolean {
    if (!this.bodyKeepsakes.has(ksId)) return false;
    this.bodyKeepsakes.delete(ksId);
    this.hoverPreviewKeepsake = null;
    this.giftedHistory.push({ keepsakeId: ksId, companionId, wave: this.wave });

    const existing = this.knots.find((k) => k.companionId === companionId);
    if (existing) {
      existing.keepsakeId = ksId;
      existing.pulseTimer = 0.72;
    } else {
      const newKnot: BoundKnot = {
        uid: `${companionId}_${ksId}_${Date.now()}`,
        companionId,
        keepsakeId: ksId,
        stars: 1,
        pulseTimer: 0.72,
        autoFireCd: 0.4,
      };
      if (this.knots.length >= 5) this.knots[this.knots.length - 1] = newKnot;
      else this.knots.push(newKnot);
    }

    const ksDef = KEEPSAKE_MAP[ksId];
    this.pushSystemLog(ksDef.robotWarnLog, ksDef.robotOverrideLog, 'warn');
    this.syncAudioSense();
    return true;
  }

  public spendFlowerHeal(): boolean {
    if (this.driedFlowers < 1 || this.hearts >= this.maxHearts) return false;
    this.driedFlowers -= 1;
    this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  public spendFlowerUpgradeKnot(knotIdx: number): boolean {
    const target = this.knots[knotIdx];
    if (!target || target.stars >= 3 || this.driedFlowers < 2) return false;
    this.driedFlowers -= 2;
    target.stars = Math.min(3, target.stars + 1);
    target.pulseTimer = 0.8;
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  public spendFlowerUpgradeDoctrine(): boolean {
    if (this.driedFlowers < 2 || this.doctrineTier >= 3) return false;
    this.driedFlowers -= 2;
    this.doctrineLevels[this.doctrine] = Math.min(3, this.doctrineTier + 1);
    const def = DOCTRINE_MAP[this.doctrine];
    this.pushSystemLog(
      `[WORKSHOP] 干花淬炼机芯：${def.name} 升至 Lv.${this.doctrineTier}`,
      '> 发条齿槽渗进了暖春花香，出力显著增强。',
      'boot'
    );
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  public spendFlowerExpandHeart(): boolean {
    if (this.driedFlowers < 3 || this.maxHearts >= 5) return false;
    this.driedFlowers -= 3;
    this.maxHearts = Math.min(5, this.maxHearts + 1);
    this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  public getCurrentSpeedMultiplier(): number {
    const voltSpd = this.doctrine === 'volt_cutter' ? 0.22 : 0;
    const fistSpd = this.doctrine === 'iron_fist' ? 0.14 : 0;
    return 1 + Math.min(0.36, this.killSpeedPct / 100) + voltSpd + fistSpd;
  }

  public startNewRun(quickMode: boolean): void {
    sound.unlock();
    this.quickJudgeMode = quickMode;
    this.maxWaves = quickMode ? 3 : 5;
    this.wave = 1;
    this.hearts = 3;
    this.maxHearts = 3;
    this.doctrine = 'weaver';
    this.doctrineLevels = {
      weaver: 1,
      iron_fist: 0,
      ember_chain: 0,
      prism_canvas: 0,
      volt_cutter: 0,
      clockwork_turret: 0,
    };
    this.bodyKeepsakes = new Set(ALL_KEEPSAKE_IDS);
    this.hoverPreviewKeepsake = null;
    this.knots = [];
    this.giftedHistory = [];
    this.systemLogs = [];
    this.chargeDashTalentUnlocked = false;
    this.driedFlowers = quickMode ? 2 : 1;
    this.openingWhisperTimer = 4.2;
    this.hasDashedInWave1 = false;
    this.totalDamageDealt = 0;
    this.maxSingleLoopDamage = 0;
    this.totalKills = 0;
    this.killLengthBonus = 0;
    this.killSpeedPct = 0;
    this.tutorialStep = 0;
    this.isFinale = false;
    this.playerFrozenStatue = false;
    this.heartSupernovaAnim = 0;
    this.finaleReturnQueue = [];
    this.finaleReturnComets = [];
    this.finaleReturnSpeaker = null;
    this.finaleHeartNodes = [];
    this.shakeMag = 0;
    for (const k of ALL_KEEPSAKE_IDS) this.activeCds[k] = 0;
    sound.setMuffled(false);
    sound.setCompanionLayers(0);
    this.pushSystemLog(
      '[UNIT-143 启动] 顶层指令：保全全部 8 项模块抵达山顶 · ERROR: 无法解析字段 <3',
      '> 她把光、色与旋律装进我胸口，自己沉睡在山顶——出发。',
      'boot'
    );
    this.beginWave(1);
  }

  public beginWave(waveNum: number): void {
    this.wave = waveNum;
    if (waveNum > 1) this.tutorialStep = 3;
    this.isFinale = waveNum > this.maxWaves;
    this.stage = getStageForWave(waveNum, this.maxWaves, this.quickJudgeMode);
    this.waveDuration = this.isFinale ? 38 : this.quickJudgeMode ? 42 : 46;
    this.waveTimer = this.waveDuration;
    this.player = { x: 640, y: 505 };
    this.playerAngle = -Math.PI / 2;
    this.playerVel = { x: 0, y: -1 };
    this.trail = this.usesScarf ? [getPlayerSpoolAnchor(this.player, this.playerVel)] : [];
    this.skateTracks = [];
    this.flyingThreads = [];
    this.flyingFlowers = [];
    this.spawnTelegraphs = [];
    this.shockwaves = [];
    this.meleeArcs = [];
    this.lightningBolts = [];
    this.enemies = [];
    this.enemyProjectiles = [];
    this.iceSilkWalls = [];
    this.iceCracks = [];
    this.iceSilkSlowTimer = 0;
    this.iceSilkYarnStress = 0;
    this.overtimeBossLock = false;
    this.iceCrackAccum = 2.4;
    this.surgeTriggeredCount = 0;
    this.bossFrostWaves = [];
    this.bossWaveTimer = 3.4;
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
    this.miniBossSpawnedInWave = false;
    this.spawnAccum = 0;

    if (this.isFinale) {
      this.phase = 'finale_p1';
      this.herPos = { x: 640, y: 375 };
      this.herWarmth = 100;
      this.bossHp = 1000;
      this.bossMaxHp = 1000;
      this.campfires = [];
      addPopup(this, 640, 245, '山顶星穹 · 守护沉睡的她，迎风抵挡寒潮！', '#ffd166', 1.3);
      this.pushSystemLog(
        '[ARRIVED] 抵达山顶星穹天文台 · 检测到剧烈极寒风暴',
        '> 主程序覆写：绝不能让风雪吹灭她身边的温度。',
        'override'
      );
    } else {
      this.phase = 'playing';
      // 随机位置 + 有限燃料（3 次）篝火！
      this.campfires = [];
      const avoid: Vec2[] = [this.player, { x: 640, y: 360 }];
      for (let i = 0; i < this.stage.campfireCount; i++) {
        const pos = findSafeArenaPoint(this.stage, avoid, 240, 210, 175);
        avoid.push(pos);
        this.campfires.push({
          id: this.nextEntityId++,
          x: pos.x,
          y: pos.y,
          radius: 26,
          flareTimer: 0,
          cooldown: 0,
          maxCooldown: 3.2,
          usesLeft: 3,
          maxUses: 3,
          extinguished: false,
          respawnTimer: 0,
        });
      }

      if (waveNum === 1) {
        this.spawnDirectTeachingPack();
      } else {
        this.spawnVillager();
        const cfg = getWaveBalanceConfig(waveNum);
        for (let i = 0; i < cfg.initialEnemies; i++) this.queueEnemySpawn();
        addPopup(this, 640, 210, `${this.stage.subtitle} · ${this.stage.name}`, '#ffd166', 1.24, this.stage.mechanicHint);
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
      this.enemies.push(createEnemyFromSpec(this.nextEntityId++, 'slime', s.x, s.y, 0.78, 0.78));
    }
    this.spawnVillager({ x: 805, y: 335 });
  }

  public syncAudioSense(): void {
    sound.setMuffled(!this.hasSenseActive('musicbox'));
    sound.setCompanionLayers(this.knots.length);
  }

  public useBodyKeepsakeBySlot(slotNum: number): boolean {
    const id = ALL_KEEPSAKE_IDS[slotNum - 1];
    return id ? castBodyKeepsakeActive(this, id) : false;
  }

  public useBodyKeepsakeActive(id: KeepsakeId): boolean {
    return castBodyKeepsakeActive(this, id);
  }

  public triggerLightningClose(): boolean {
    return castLightningCloseOrFlashPunch(this);
  }

  public triggerDash(): void {
    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    if (this.wave === 1) this.hasDashedInWave1 = true;

    // 铁拳燃芯：轻按左键/空格立刻向前滑步挥出一记高爽感重拳！
    if (!this.usesScarf && (this.phase === 'playing' || this.phase === 'finale_p1')) {
      this.dashTimer = 0.22;
      this.dashCd = this.doctrineTier >= 2 ? 0.36 : 0.48;
      this.ironFistCombo++;
      const heavyEvery = this.doctrineTier >= 3 ? 2 : 3;
      resolveIronFistStrike(this, this.ironFistCombo % heavyEvery === 0, false);
      return;
    }

    const hasPostman = this.knots.some((k) => k.companionId === 'postman');
    const isVolt = this.doctrine === 'volt_cutter';
    this.dashTimer = 0.28;
    this.dashCd = isVolt ? 0.58 : hasPostman ? 0.72 : 1.12;
    sound.playDash();
    spawnParticles(this, this.player.x, this.player.y, '#ffffff', 9, 145, 4);
  }

  public startDashCharge(): void {
    if (this.phase === 'finale_p2_knot') {
      this.isConfirmHeld = true;
      if (this.finaleP2Sub === 'silence_shutdown' && this.finaleSilenceTimer >= 1.2) {
        beginFinalePhase3Return(this);
      }
      return;
    }
    if (this.phase !== 'playing' && this.phase !== 'finale_p1') return;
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
    this.isConfirmHeld = false;
    if (!this.isChargingDash) return;
    const held = this.chargeTime;
    const ratio = this.chargeRatio;
    this.isChargingDash = false;
    this.chargeTime = 0;
    this.chargeFullNotified = false;

    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    if (!this.isChargeDashUnlocked || held < this.chargeMinHold) this.triggerDash();
    else this.triggerChargedDash(Math.max(0.18, ratio));
  }

  public cancelDashCharge(): void {
    this.isConfirmHeld = false;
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
    const duration = 0.42 + p * 0.34;
    this.chargeDashPower = p;
    this.chargeDashDuration = duration;
    this.chargeDashTimer = duration;
    this.invulnTimer = Math.max(this.invulnTimer, duration + 0.16);
    this.dashCd = this.doctrine === 'iron_fist' ? 0.85 : hasPostman ? 1.0 + p * 0.45 : 1.5 + p * 0.6;
    this.chargeRamHitIds.clear();
    this.shakeMag = Math.max(this.shakeMag, 4 + p * 5);

    sound.playChargeRush(p);
    spawnParticles(this, this.player.x, this.player.y, '#ffd166', Math.round(12 + p * 12), 200, 5);
    if (this.doctrine === 'iron_fist' && p >= 0.75) {
      resolveIronFistStrike(this, true, false);
    } else {
      addPopup(this, this.player.x, this.player.y - 26, p >= 0.92 ? '满蓄破阵冲锋！' : '蓄力破阵冲锋！', '#ffd166', 1.12);
    }
  }

  private updateChargeAimDirection(): void {
    const dx = this.mousePos.x - this.player.x;
    const dy = this.mousePos.y - this.player.y;
    this.chargeAimAngle = Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : this.playerAngle;
  }

  public enterFinalePhase2(): void {
    enterFinalePhase2Director(this);
  }

  public triggerFinaleHeartSupernova(): void {
    beginFinalePhase3Return(this);
  }

  public update(rawDt: number): void {
    this.shakeMag = Math.max(0, this.shakeMag - rawDt * 36);
    for (const log of this.systemLogs) log.life -= rawDt;
    this.systemLogs = this.systemLogs.filter((l) => l.life > 0);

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
    if (this.yarnCutImmunityTimer > 0) this.yarnCutImmunityTimer = Math.max(0, this.yarnCutImmunityTimer - rawDt);
    if (this.tempLengthTimer > 0) {
      this.tempLengthTimer -= dt;
      if (this.tempLengthTimer <= 0) this.tempLengthBonus = 0;
    }
    for (const k of ALL_KEEPSAKE_IDS) {
      if (this.activeCds[k] > 0) this.activeCds[k] = Math.max(0, this.activeCds[k] - rawDt);
    }
    if (this.chargeDashTimer > 0) {
      this.chargeDashTimer = Math.max(0, this.chargeDashTimer - rawDt);
      if (this.chargeDashTimer === 0) this.chargeRamHitIds.clear();
    }
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - rawDt);
    if (this.isChargingDash) {
      if (!this.isChargeDashUnlocked || this.playerFrozenStatue || this.dashCd > 0) this.cancelDashCharge();
      else {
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
    if (this.openingWhisperTimer > 0) this.openingWhisperTimer = Math.max(0, this.openingWhisperTimer - rawDt);

    // 终局第 3 幕（包含：旅人归还感官 → 玩家亲手滑行织就 <3 → ERROR <3 解码）
    if (this.phase === 'finale_p3_heart') {
      if (this.finaleP3Sub === 'player_weave_heart') {
        this.updatePlayerSkating(dt);
      }
      updateFinalePhase3Director(this, rawDt);
      this.updateVfxOnly(rawDt);
      return;
    }

    // 终局第 2 幕（冻短 → 沉重绕圈 → 长按 1.5s 卸载核心 → 2.2s 寂静关机）
    if (this.phase === 'finale_p2_knot') {
      updateFinalePhase2Director(this, rawDt, this.isConfirmHeld);
      if (this.finaleP2Sub === 'shrinking') {
        this.updatePlayerSkating(dt);
      }
      this.updateVfxOnly(rawDt);
      return;
    }

    this.updateCampfires(dt);
    this.updatePlayerSkating(dt);
    this.updateFlyingThreads(dt);
    this.updateFlyingFlowers(dt);
    this.updateIceCracks(dt);
    this.updateSpawnTelegraphs(dt);
    updateAutonomousDoctrines(this, dt);
    updateEnemiesAndHazards(this, dt);
    if (this.phase === 'finale_p1') updateFinalePhase1Boss(this, dt);
    this.updateProjectilesAndZones(dt);
    this.updateVfxOnly(rawDt);
    this.updateWaveProgression(dt);
  }

  private updateCampfires(dt: number): void {
    for (const c of this.campfires) {
      if (c.flareTimer > 0) c.flareTimer = Math.max(0, c.flareTimer - dt);
      if (c.extinguished) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          const avoid = [this.player, ...this.campfires.filter((o) => o.id !== c.id)];
          const nextPos = findSafeArenaPoint(this.stage, avoid, 240, 210, 175);
          c.x = nextPos.x;
          c.y = nextPos.y;
          c.usesLeft = c.maxUses;
          c.extinguished = false;
          c.cooldown = 0;
          c.flareTimer = 0.7;
          spawnParticles(this, c.x, c.y, '#ff9f1c', 16, 150, 4.8);
          addPopup(this, c.x, c.y - 26, '新篝火于别处燃起！', '#ffd166', 0.96);
        }
      } else if (c.cooldown > 0) {
        c.cooldown = Math.max(0, c.cooldown - dt);
      }
    }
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

    if (kx !== 0 || ky !== 0) desiredAngle = Math.atan2(ky, kx);
    else {
      const dx = this.mousePos.x - this.player.x;
      const dy = this.mousePos.y - this.player.y;
      cursorDist = Math.hypot(dx, dy);
      if (cursorDist > 6) desiredAngle = Math.atan2(dy, dx);
    }

    const diff = normalizeAngleDiff(desiredAngle, this.playerAngle);
    const baseTurnSpeed =
      this.chargeDashTimer > 0 ? 7.2 : this.hasSenseActive('diary') ? 28.5 : 18.5;
    const maxStep = baseTurnSpeed * (Math.abs(diff) > 1.0 ? 1.35 : 1.0) * dt;
    if (Math.abs(diff) <= maxStep) this.playerAngle = desiredAngle;
    else this.playerAngle += Math.sign(diff) * maxStep;

    this.playerVel.x = Math.cos(this.playerAngle);
    this.playerVel.y = Math.sin(this.playerAngle);

    let speed = (this.hasSenseActive('musicbox') ? 288 : 256) * this.getCurrentSpeedMultiplier();
    if (this.phase === 'finale_p2_knot') {
      // 终局 P2 能源耗尽的沉重阻力感！
      const drain = Math.min(1, this.finaleShrinkElapsed / this.finaleShrinkDuration);
      speed *= 0.85 - drain * 0.36;
    } else if (this.phase === 'finale_p3_heart') {
      speed = 355; // 满血全彩极速画爱心！
    } else if (this.chargeDashTimer > 0) speed *= 2.05 + this.chargeDashPower * 0.72;
    else if (this.dashTimer > 0) speed *= 1.82;
    else if (this.isChargingDash && this.chargeTime >= this.chargeMinHold) speed *= 0.56;
    else if (cursorDist < 32 && kx === 0 && ky === 0) speed *= Math.max(0.35, cursorDist / 32);
    else if (Math.abs(diff) > 1.15) speed *= 0.84;
    if (this.ghostSpeedTimer > 0) speed *= 1.32;
    if (this.iceSilkSlowTimer > 0) {
      this.iceSilkSlowTimer = Math.max(0, this.iceSilkSlowTimer - dt);
      speed *= 0.52;
    }

    // 暗裂冰湖 / 绝岭前哨强极寒风带：顺风 +45% 疾驰，逆风 -35% 明显受阻！
    let windPushX = 0;
    let windPushY = 0;
    for (const wz of this.stage.windZones) {
      if (
        this.player.x >= wz.x &&
        this.player.x <= wz.x + wz.w &&
        this.player.y >= wz.y &&
        this.player.y <= wz.y + wz.h
      ) {
        const align = this.playerVel.x * wz.fx + this.playerVel.y * wz.fy;
        speed *= align >= 0 ? 1 + 0.45 * align : 1 + 0.35 * align;
        windPushX += wz.fx * 68;
        windPushY += wz.fy * 68;
      }
    }

    const prevX = this.player.x;
    const prevY = this.player.y;
    const bounds = getStageBounds(this.stage);
    this.player.x = Math.max(
      bounds.minX,
      Math.min(bounds.maxX, this.player.x + (this.playerVel.x * speed + windPushX) * dt)
    );
    this.player.y = Math.max(
      bounds.minY,
      Math.min(bounds.maxY, this.player.y + (this.playerVel.y * speed + windPushY) * dt)
    );
    resolvePillarCollisions(this.player, 15, this.stage);

    const movedStep = Math.hypot(this.player.x - prevX, this.player.y - prevY);
    if (movedStep > 0.4) {
      this.playerAnimPhase += Math.max(4 * dt, movedStep * 0.14);
    }
    if (movedStep > 2.5) {
      if (this.skateTracks.length >= MAX_SKATE_TRACKS) this.skateTracks.shift();
      this.skateTracks.push({ x1: prevX, y1: prevY + 9, x2: this.player.x, y2: this.player.y + 9, life: 1.0 });
    }

    if (!this.usesScarf) return;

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
        if (this.phase === 'finale_p2_knot' && dist(closed.centroid, this.herPos) < 105) {
          enterFinaleUninstallRitual(this, closed);
          return;
        }
        if (checkPlayerHeartLoopClose(this, closed)) {
          this.trail = [getPlayerSpoolAnchor(this.player, this.playerVel)];
          return;
        }
        if (this.phase !== 'finale_p3_heart') {
          resolveClosedLoop(this, closed, false);
        }
        this.trail = [getPlayerSpoolAnchor(this.player, this.playerVel)];
      }
    }
  }

  public trimTrailToMaxLength(): void {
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
      const blastDmg = 210 * watchKnot.stars;
      for (const foe of this.enemies) {
        if (foe.hp > 0) applyDamageToEnemy(this, foe, blastDmg, { armorPierce: 1, tag: 'chill' });
      }
      addPopup(this, this.player.x, this.player.y - 30, `时停反爆 ${Math.round(blastDmg)}`, '#72efdd', 1.25);
    } else {
      addPopup(this, cutter.x, cutter.y - 18, '红线断落 · 获 5.0s 金丝免剪', '#ffd166', 1.05);
    }
    this.trail = [];
    this.onHudDirty?.();
  }

  public damagePlayerHeart(): void {
    if (this.phase === 'finale_p2_knot' || this.phase === 'finale_p3_heart') return;
    this.hearts--;
    this.invulnTimer = 1.15;
    this.cancelDashCharge();
    for (const foe of this.enemies) {
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 195) {
        foe.vx += (dx / d) * 320;
        foe.vy += (dy / d) * 320;
      }
    }
    sound.playSnapBreak(true);
    spawnParticles(this, this.player.x, this.player.y, '#e84855', 18, 210, 5.5);

    if (this.hearts <= 0) {
      this.shakeMag = 0;
      this.phase = 'gameover';
    } else {
      this.shakeMag = 9;
      addPopup(this, this.player.x, this.player.y - 26, '-1 颗心', '#e84855', 1.22);
    }
    this.onHudDirty?.();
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
        this.killSpeedPct = Math.min(36, this.killSpeedPct + ft.gainSpeedPct);
        spawnParticles(this, spool.x, spool.y, ft.color, 4, 85, 3.5);
      } else {
        ft.x += (dx / d) * 690 * dt;
        ft.y += (dy / d) * 690 * dt;
        remaining.push(ft);
      }
    }
    this.flyingThreads = remaining;
  }

  private updateFlyingFlowers(dt: number): void {
    const remaining: FlyingFlower[] = [];
    for (const fl of this.flyingFlowers) {
      if (fl.popTimer > 0) {
        fl.popTimer -= dt;
        fl.x += fl.vx * dt;
        fl.y += fl.vy * dt;
        fl.vx *= 0.92;
        fl.vy = fl.vy * 0.92 + 120 * dt;
        remaining.push(fl);
      } else {
        const dx = this.player.x - fl.x;
        const dy = this.player.y - fl.y;
        const d = Math.hypot(dx, dy);
        if (d < 26) {
          this.driedFlowers += fl.amount;
          sound.playGraze();
          spawnParticles(this, this.player.x, this.player.y - 8, '#ffd166', 6, 110, 3.8);
          addPopup(this, this.player.x, this.player.y - 32, `+${fl.amount} 冬日干花`, '#ffd166', 0.96);
          this.onHudDirty?.();
        } else {
          fl.x += (dx / d) * 610 * dt;
          fl.y += (dy / d) * 610 * dt;
          remaining.push(fl);
        }
      }
    }
    this.flyingFlowers = remaining;
  }

  private updateIceCracks(dt: number): void {
    if (this.stage.hasIceCracks && this.phase === 'playing') {
      this.iceCrackAccum -= dt;
      if (this.iceCrackAccum <= 0 && this.iceCracks.length < 3) {
        this.iceCrackAccum = this.wave >= 5 ? 2.8 : 3.9;
        const b = getStageBounds(this.stage);
        const cx = Math.max(
          b.minX + 65,
          Math.min(b.maxX - 65, this.player.x + (Math.random() - 0.5) * 210)
        );
        const cy = Math.max(
          b.minY + 60,
          Math.min(b.maxY - 60, this.player.y + (Math.random() - 0.5) * 170)
        );
        this.iceCracks.push({
          id: this.nextEntityId++,
          x: cx,
          y: cy,
          radius: 62,
          timer: 1.75,
          maxTimer: 1.75,
          erupted: false,
          afterglowTimer: 0.55,
        });
        sound.playFrostShrinkTick();
      }
    }

    const active: IceCrackHazard[] = [];
    for (const cr of this.iceCracks) {
      if (!cr.erupted) {
        cr.timer -= dt;
        if (cr.timer <= 0) {
          cr.erupted = true;
          sound.playSnapBreak(false);
          spawnParticles(this, cr.x, cr.y, '#90e0ef', 16, 200, 4.8);
          this.shakeMag = Math.max(this.shakeMag, 4.5);
          if (
            this.invulnTimer <= 0 &&
            this.dashTimer <= 0 &&
            this.chargeDashTimer <= 0 &&
            this.ghostSpeedTimer <= 0 &&
            dist(this.player, cr) < cr.radius - 6
          ) {
            this.damagePlayerHeart();
          }
        }
        active.push(cr);
      } else {
        cr.afterglowTimer -= dt;
        if (cr.afterglowTimer > 0) active.push(cr);
      }
    }
    this.iceCracks = active;
  }

  private updateSpawnTelegraphs(dt: number): void {
    const active: SpawnTelegraph[] = [];
    for (const tg of this.spawnTelegraphs) {
      tg.timer -= dt;
      if (tg.timer <= 0) {
        const cfg = getWaveBalanceConfig(this.wave);
        spawnParticles(this, tg.x, tg.y, tg.kind === 'scissor_crab' ? '#ff4d6d' : '#caf0f8', 7, 120, 4);
        this.enemies.push(createEnemyFromSpec(tg.id, tg.kind, tg.x, tg.y, cfg.hpScale, cfg.speedScale));
      } else active.push(tg);
    }
    this.spawnTelegraphs = active;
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
          if (p.burnSec) applyBurn(e, p.burnSec, 22);
          if (p.paintApply) e.paintMarked = true;
          if (p.freezeSec > 0) e.frozenTimer = Math.max(e.frozenTimer, p.freezeSec);
          applyDamageToEnemy(this, e, p.damage, {
            armorPierce: p.sparkApply ? 1 : 0,
            tag: p.burnSec ? 'burn' : p.freezeSec > 0 ? 'chill' : p.sparkApply ? 'spark' : 'loop',
          });
          if (p.sparkApply && e.hp > 0) addSparkStacks(this, e, 1, 52);
          if (p.pierce && p.pierce > 1) p.pierce--;
          else {
            p.life = 0;
            break;
          }
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);

    const now = performance.now();
    for (const z of this.paintedZones) {
      const elapsed = (now - z.createdAt) / 1000;
      z.alpha = Math.max(0, 1 - elapsed / z.duration);
      const zoneRadius = this.doctrine === 'ember_chain' && this.doctrineTier >= 2 ? 175 : 135;
      if (z.isFireZone) {
        for (const e of this.enemies) {
          if (e.hp > 0 && dist(e, z.centroid) < zoneRadius) applyBurn(e, 1.5, 42);
        }
      }
      if (this.doctrine === 'prism_canvas') {
        for (const e of this.enemies) {
          if (e.hp > 0 && dist(e, z.centroid) < 135) e.paintMarked = true;
        }
      }
    }
    this.paintedZones = this.paintedZones.filter((z) => (now - z.createdAt) / 1000 < z.duration);

    for (const v of this.villagers) {
      if (v.saved || v.frozenLost) continue;
      const nearLantern = this.hasSenseActive('lantern') && dist(this.player, v) < 115;
      const embraced = this.isVillagerEmbraced(v);
      const delta = nearLantern ? 14 : embraced ? 4.5 : -2.4;
      v.warmth = Math.min(100, v.warmth + delta * dt);
      if (v.warmth <= 0) {
        v.frozenLost = true;
        addPopup(this, v.x, v.y - 20, '旅人冰晶失温…', '#90e0ef', 1.0);
      }
    }
  }

  private updateVfxOnly(dt: number): void {
    for (const sw of this.shockwaves) {
      sw.life -= dt;
      sw.radius = 18 + (1 - Math.max(0, sw.life / sw.maxLife)) * (sw.maxRadius - 18);
    }
    this.shockwaves = this.shockwaves.filter((s) => s.life > 0);
    for (const ma of this.meleeArcs) ma.life -= dt;
    this.meleeArcs = this.meleeArcs.filter((m) => m.life > 0);
    for (const lb of this.lightningBolts) lb.life -= dt;
    this.lightningBolts = this.lightningBolts.filter((b) => b.life > 0);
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
    this.waveTimer = Math.max(0, this.waveTimer - dt);
    this.spawnAccum += dt;
    const cfg = getWaveBalanceConfig(this.wave);

    // 场景小 Boss 在波次中段登场！（第 2 夜吞火霜兽、第 4 夜永冬裁缝蛛王、第 5 夜绝岭巨兽）
    if (
      !this.isFinale &&
      !this.miniBossSpawnedInWave &&
      this.stage.miniBossKind &&
      this.waveTimer <= this.waveDuration * 0.65
    ) {
      this.miniBossSpawnedInWave = true;
      spawnMiniBoss(this, this.stage.miniBossKind);
    }

    // 第 2 夜起新增【寒潮涌动】成群夹击节拍（波次 72% / 36% 剩余时间点触发！）
    if (!this.isFinale && this.wave >= 2) {
      const wantSurge1 = this.surgeTriggeredCount === 0 && this.waveTimer <= this.waveDuration * 0.72;
      const wantSurge2 =
        this.wave >= 3 && this.surgeTriggeredCount === 1 && this.waveTimer <= this.waveDuration * 0.34;
      if (wantSurge1 || wantSurge2) {
        this.surgeTriggeredCount++;
        const surgeCount = Math.min(5, 2 + Math.floor(this.wave * 0.7));
        for (let s = 0; s < surgeCount; s++) {
          if (this.enemies.length + this.spawnTelegraphs.length < cfg.maxEnemies + 3) {
            this.queueEnemySpawn();
          }
        }
        addPopup(this, 640, 155, '寒潮涌动 · 敌群夹击！', '#90e0ef', 1.15);
      }
    }

    const effectiveInterval = this.overtimeBossLock ? cfg.spawnInterval * 0.85 : cfg.spawnInterval;
    if (
      this.spawnAccum >= effectiveInterval &&
      this.enemies.length + this.spawnTelegraphs.length < cfg.maxEnemies
    ) {
      this.spawnAccum = 0;
      this.queueEnemySpawn();
      if (cfg.doubleSpawnChance > 0 && Math.random() < cfg.doubleSpawnChance) this.queueEnemySpawn();
    }

    if (!this.isFinale && this.villagerSpawnedInWave < 2 && this.waveTimer < this.waveDuration * 0.52) {
      this.spawnVillager();
    }

    // 守门小 Boss 检查：倒计时归零若仍有小 Boss 存活，进入【极夜加时】直到击杀方可破晓！
    const aliveMiniBoss = this.enemies.some((e) => e.isMiniBoss && e.hp > 0);
    if (!this.isFinale && this.waveTimer <= 0 && aliveMiniBoss) {
      if (!this.overtimeBossLock) {
        this.overtimeBossLock = true;
        addPopup(this, 640, 165, '极夜加时 · 击败守门巨兽方可破晓！', '#ffd166', 1.24);
        this.onHudDirty?.();
      }
      return;
    }

    if (this.waveTimer <= 0 || (this.isFinale && this.bossHp <= 20)) {
      // 将场上尚未飞到的干花全部自动入账，防止换场丢失
      for (const fl of this.flyingFlowers) this.driedFlowers += fl.amount;
      this.flyingFlowers = [];
      this.overtimeBossLock = false;
      this.shakeMag = 0;
      if (this.phase === 'finale_p1') {
        this.enterFinalePhase2();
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

  private spawnVillager(fixedPos?: Vec2): void {
    this.villagerSpawnedInWave++;
    const owned = new Set(this.knots.map((k) => k.companionId));
    const candidates = COMPANIONS.filter((c) => !owned.has(c.id));
    const pick =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : COMPANIONS[Math.floor(Math.random() * COMPANIONS.length)];
    const pos = fixedPos ?? findSafeArenaPoint(this.stage, [this.player, ...this.campfires], 180, 240, 195);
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
    const pos = findSafeArenaPoint(this.stage, [this.player], 245, 145, 140);
    const kind = pickEnemyKindForWave(this);
    this.spawnTelegraphs.push({
      id: this.nextEntityId++,
      x: pos.x,
      y: pos.y,
      kind,
      timer: 1.25,
      maxTimer: 1.25,
    });
  }
}
