import { sound } from '../audio/soundEngine';
import {
  AUGMENT_TIER_META,
  DUO_RESONANCE_MAP,
  WEAPON_FORM_MAP,
  WEAVE_RELIC_MAP,
  computeActiveDuoResonances,
  getAugmentRank,
  getAugmentUpgradeCost,
  getDraftTierForWave,
  getNextAugmentTier,
  rollHexAugmentChoices,
  rollSingleReplacementAugment,
} from '../data/buildTree';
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
  AugmentTier,
  BossFrostWave,
  BoundKnot,
  CampfireProp,
  CompanionId,
  DelayedEchoBurst,
  DuoResonanceId,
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
  StageHazardState,
  SystemLogEntry,
  TetheredNeedle,
  ThreadSlashVfx,
  TrappedVillager,
  TutorialStep,
  Vec2,
  WeaponFormId,
  WeaveRelicId,
} from '../types';
import {
  createEnemyFromSpec,
  getWaveBalanceConfig,
  pickEnemyKindForWave,
  spawnMiniBoss,
  updateEnemiesAndHazards,
} from './enemyBehaviors';
import {
  createInitialHazardState,
  getActiveLanternChains,
  isPlayerWarmSheltered,
  sampleWindVectorAt,
  triggerTerrainAt,
  updateStageHazards,
} from './stageHazards';
import { distToSegment } from '../math/loopGeometry';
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
  pushShockwave,
  resolveClosedLoop,
  spawnParticles,
} from './loopResolver';
import {
  castBodyKeepsakeActive,
  castLightningSpecial,
  updateAutonomousSystems,
} from './playerSkills';
import {
  fireShuttleNeedle,
  recallShuttleNeedles,
  resolveTautFistHeavySlam,
  resolveTautFistJab,
  triggerLoopWeaveSlide,
} from './weaponActions';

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
  public hazards: StageHazardState = createInitialHazardState(STAGE_DEFS.village, () => 1);
  public waveTimer = 46;
  public waveDuration = 46;
  public tutorialStep: TutorialStep = 0;

  // v4.7 海克斯三阶抽卡仪式 + 红毛线三武器底盘 + 隐藏双元素共鸣 + 防崩坏干花经济
  public weapon: WeaponFormId = 'loop_scarf';
  public relics: Set<WeaveRelicId> = new Set();
  public relicTiers: Map<WeaveRelicId, AugmentTier> = new Map();
  public activeDuos: DuoResonanceId[] = [];
  public draftStep: 'augment' | 'campfire' = 'augment';
  public draftTier: AugmentTier = 'silver';
  public draftRelicChoices: WeaveRelicId[] = [];
  public draftCardRerolled: boolean[] = [false, false, false];
  public draftSeenInNight: Set<WeaveRelicId> = new Set();
  public draftRelicPicksLeft = 0;
  public workshopBoughtThisNight = false;
  public heartExpandCount = 0;
  public flowerEliteSpawnedInWave = false;

  public yarnShieldTimer = 0;
  public yarnShieldCd = 0;
  public weaveSlideCd = 0;
  public weaveSlideMaxCd = 2.2;
  public weaveSlideDashTimer = 0;
  public weaveSlideAngle = -Math.PI / 2;
  public loopFlowTimer = 0;
  public isChargingFist = false;
  public fistChargeTime = 0;
  public readonly fistChargeMinHold = 0.16;
  public fistAimAngle = -Math.PI / 2;
  public fistChargeFullNotified = false;
  public fistAttackCd = 0;
  public needleFireCd = 0;
  public shuttleFullPinFlash = 0;
  public shuttleMoveVel: Vec2 = { x: 0, y: 0 };
  public tetheredNeedles: TetheredNeedle[] = [];
  public threadSlashes: ThreadSlashVfx[] = [];
  public delayedEchoes: DelayedEchoBurst[] = [];
  public turretOrbitAngle = 0;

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

  /** 是否启用背部红围巾拖尾：织环形态全程开启；终局 P2/P3 无论开局武器均展开最后红围巾绕她织心！ */
  public get usesScarf(): boolean {
    if (this.phase === 'finale_p2_knot' || this.phase === 'finale_p3_heart') return true;
    return WEAPON_FORM_MAP[this.weapon].usesScarf;
  }

  public hasSenseActive(id: KeepsakeId): boolean {
    if (this.hoverPreviewKeepsake === id) return false;
    return this.bodyKeepsakes.has(id);
  }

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
    return this.dashTimer > 0 || this.chargeDashTimer > 0 || this.weaveSlideDashTimer > 0;
  }

  public get fistChargeMaxHold(): number {
    const springRank = this.getRelicRank('spring_coil_fist');
    if (springRank >= 3) return 0.36;
    if (springRank === 2) return 0.4;
    if (springRank === 1) return 0.45;
    return 0.62;
  }

  public get fistChargeRatio(): number {
    if (!this.isChargingFist || this.fistChargeTime < this.fistChargeMinHold) return 0;
    return Math.min(
      1,
      (this.fistChargeTime - this.fistChargeMinHold) /
        Math.max(0.05, this.fistChargeMaxHold - this.fistChargeMinHold)
    );
  }

  public get isShuttleDualStick(): boolean {
    return (
      this.weapon === 'shuttle_needle' &&
      (this.phase === 'playing' || this.phase === 'finale_p1')
    );
  }

  public getWaveBalanceConfig(waveNum: number) {
    const st =
      waveNum === this.wave
        ? this.stage
        : getStageForWave(waveNum, this.maxWaves, this.quickJudgeMode);
    return getWaveBalanceConfig(waveNum, st.id);
  }

  public triggerTerrain(opts: {
    polygon?: Vec2[];
    center: Vec2;
    radius: number;
    knockbackDir?: Vec2;
    isFire?: boolean;
    isBurst?: boolean;
    isDash?: boolean;
  }) {
    return triggerTerrainAt(this, opts);
  }

  public isWarmSheltered(): boolean {
    return isPlayerWarmSheltered(this);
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

  public selectWeaponForm(id: WeaponFormId): void {
    this.weapon = id;
    sound.playGraze();
    this.onHudDirty?.();
  }

  public recomputeDuos(): void {
    const next = computeActiveDuoResonances(this.knots, this.relics);
    for (const dId of next) {
      if (!this.activeDuos.includes(dId)) {
        const def = DUO_RESONANCE_MAP[dId];
        this.pushSystemLog(
          `[RESONANCE] 隐藏双元素共鸣觉醒：【${def.name}】(${def.reqLabel})`,
          `> ${def.desc}`,
          'love'
        );
        addPopup(this, this.player.x, this.player.y - 42, `★ 共鸣觉醒 · ${def.name} ★`, def.accentColor, 1.28);
        sound.playRescueChime();
      }
    }
    this.activeDuos = next;
  }

  public getRelicTier(id: WeaveRelicId): AugmentTier | null {
    const t = this.relicTiers.get(id);
    if (t) return t;
    return this.relics.has(id) ? 'silver' : null;
  }

  public getRelicRank(id: WeaveRelicId): 0 | 1 | 2 | 3 {
    const t = this.getRelicTier(id);
    return t ? getAugmentRank(t) : 0;
  }

  public addRelic(id: WeaveRelicId, tier: AugmentTier = 'silver'): void {
    this.relics.add(id);
    this.relicTiers.set(id, tier);
  }

  public selectWeaveRelic(id: WeaveRelicId): boolean {
    if (this.draftRelicPicksLeft <= 0 || this.relics.has(id)) return false;
    this.addRelic(id, this.draftTier);
    this.draftRelicPicksLeft = Math.max(0, this.draftRelicPicksLeft - 1);
    const def = WEAVE_RELIC_MAP[id];
    const tMeta = AUGMENT_TIER_META[this.draftTier];
    this.pushSystemLog(
      `[HEX] 编入${tMeta.label}海克斯：【${def.name}】(${def.slotLabel})`,
      `> ${def.synergyHint}`,
      'boot'
    );
    this.recomputeDuos();
    if (this.draftRelicPicksLeft <= 0) {
      this.draftStep = 'campfire';
      this.draftRelicChoices = this.draftRelicChoices.filter((c) => c !== id);
    }
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  /**
   * 海克斯单卡独立重随：仅消耗 1 朵干花替换指定槽位卡片，且每张卡本夜限重随 1 次
   */
  public rerollDraftCard(slotIdx: number): boolean {
    if (
      this.draftRelicPicksLeft <= 0 ||
      this.driedFlowers < 1 ||
      slotIdx < 0 ||
      slotIdx >= this.draftRelicChoices.length ||
      this.draftCardRerolled[slotIdx]
    ) {
      return false;
    }
    const replacement = rollSingleReplacementAugment(
      this.weapon,
      this.relics,
      this.draftRelicChoices,
      this.draftSeenInNight,
      this.draftTier
    );
    if (!replacement) return false;
    this.driedFlowers -= 1;
    this.draftRelicChoices[slotIdx] = replacement;
    this.draftCardRerolled[slotIdx] = true;
    this.draftSeenInNight.add(replacement);
    sound.playGraze();
    this.onHudDirty?.();
    return true;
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
    const shepherdRank = this.getRelicRank('shepherd_cord');
    const shepherdLen = shepherdRank >= 3 ? 120 : shepherdRank === 2 ? 75 : 0;
    const cappedKillLen = Math.min(MAX_KILL_LENGTH_BONUS, this.killLengthBonus);
    const comboExtend = this.comboTimer > 0 ? Math.min(110, this.comboCount * 28) : 0;
    return Math.max(
      270,
      Math.round(
        385 + emptyCount * 68 + diaryBonus + shepherdLen + cappedKillLen + comboExtend + this.tempLengthBonus
      )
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
    this.recomputeDuos();
    this.syncAudioSense();
    return true;
  }

  public getHeartExpandCost(): number {
    return this.heartExpandCount === 0 ? 4 : 6;
  }

  public spendFlowerHeal(): boolean {
    if (this.workshopBoughtThisNight || this.driedFlowers < 2 || this.hearts >= this.maxHearts) {
      return false;
    }
    this.driedFlowers -= 2;
    this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    this.workshopBoughtThisNight = true;
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  /**
   * 篝火天赋淬炼升阶（替代无感伙伴升星）：白银→鎏金 3 朵，鎏金→棱彩 5 朵，每夜限购 1 项补给
   */
  public spendFlowerUpgradeRelic(id: WeaveRelicId): boolean {
    if (this.workshopBoughtThisNight) return false;
    const curTier = this.getRelicTier(id);
    if (!curTier) return false;
    const nextTier = getNextAugmentTier(curTier);
    const cost = getAugmentUpgradeCost(curTier);
    if (!nextTier || cost === null || this.driedFlowers < cost) return false;

    this.driedFlowers -= cost;
    this.relicTiers.set(id, nextTier);
    this.workshopBoughtThisNight = true;
    const def = WEAVE_RELIC_MAP[id];
    const nextMeta = AUGMENT_TIER_META[nextTier];
    this.pushSystemLog(
      `[FORGE] 干花淬炼升阶：【${def.name}】晋升至 ${nextMeta.label}！`,
      `> ${def.tiers[nextTier].extraNote ?? def.synergyHint}`,
      'love'
    );
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  public spendFlowerExpandHeart(): boolean {
    const cost = this.getHeartExpandCost();
    if (this.workshopBoughtThisNight || this.driedFlowers < cost || this.maxHearts >= 5) {
      return false;
    }
    this.driedFlowers -= cost;
    this.heartExpandCount += 1;
    this.maxHearts = Math.min(5, this.maxHearts + 1);
    this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    this.workshopBoughtThisNight = true;
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  public getCurrentSpeedMultiplier(): number {
    const swiftRank = this.getRelicRank('swift_shuttle');
    const swiftBonus = swiftRank === 3 ? 0.3 : swiftRank === 2 ? 0.22 : swiftRank === 1 ? 0.15 : 0;
    const loopFlowBonus =
      this.weapon === 'loop_scarf' && this.loopFlowTimer > 0
        ? this.loopFlowTimer > 1.8
          ? 0.22
          : 0.16
        : 0;
    return 1 + Math.min(0.36, this.killSpeedPct / 100) + swiftBonus + loopFlowBonus;
  }

  public startNewRun(quickMode: boolean, weapon?: WeaponFormId): void {
    sound.unlock();
    if (weapon) this.weapon = weapon;
    this.quickJudgeMode = quickMode;
    this.maxWaves = quickMode ? 3 : 5;
    this.wave = 1;
    this.hearts = 3;
    this.maxHearts = 3;
    this.relics = new Set();
    this.relicTiers = new Map();
    this.activeDuos = [];
    this.draftStep = 'augment';
    this.draftTier = 'silver';
    this.draftRelicChoices = [];
    this.draftCardRerolled = [false, false, false];
    this.draftSeenInNight = new Set();
    this.draftRelicPicksLeft = 0;
    this.workshopBoughtThisNight = false;
    this.heartExpandCount = 0;
    this.flowerEliteSpawnedInWave = false;
    this.yarnShieldTimer = 0;
    this.yarnShieldCd = 0;
    this.weaveSlideCd = 0;
    this.weaveSlideMaxCd = 2.2;
    this.weaveSlideDashTimer = 0;
    this.loopFlowTimer = 0;
    this.isChargingFist = false;
    this.fistChargeTime = 0;
    this.fistChargeFullNotified = false;
    this.fistAttackCd = 0;
    this.needleFireCd = 0;
    this.shuttleFullPinFlash = 0;
    this.shuttleMoveVel = { x: 0, y: 0 };
    this.tetheredNeedles = [];
    this.threadSlashes = [];
    this.delayedEchoes = [];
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
    const wDef = WEAPON_FORM_MAP[this.weapon];
    this.pushSystemLog(
      `[UNIT-143 启动] 搭载红毛线形态：${wDef.name} · ERROR: 无法解析字段 <3`,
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
    this.hazards = createInitialHazardState(this.stage, () => this.nextEntityId++);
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
    this.tetheredNeedles = [];
    this.threadSlashes = [];
    this.delayedEchoes = [];
    this.yarnShieldTimer = 0;
    this.yarnShieldCd = 0;
    this.weaveSlideCd = 0;
    this.weaveSlideMaxCd = 2.2;
    this.weaveSlideDashTimer = 0;
    this.loopFlowTimer = 0;
    this.isChargingFist = false;
    this.fistChargeTime = 0;
    this.fistChargeFullNotified = false;
    this.fistAttackCd = 0;
    this.needleFireCd = 0;
    this.shuttleFullPinFlash = 0;
    this.shuttleMoveVel = { x: 0, y: 0 };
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
    this.flowerEliteSpawnedInWave = false;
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
    return castLightningSpecial(this);
  }

  /**
   * 鼠标左键主动作分流（Spec 007 按当前红毛线武器形态精准响应）：
   * - 织环围巾：发动【织步滑闪】（终点/线段与红毛线形成闭环即瞬斩闪烁，否则向该方向冲锋）
   * - 绷弦红拳：进入拉弦蓄力（短按快拳 / 按住减速拉弦 → 松手定向 110° 扇形重拳）
   * - 飞梭织针：向鼠标 360° 精准射出牵线织针（绝不强制满针收回）
   */
  public handlePrimaryMouseDown(): void {
    if (this.phase === 'finale_p2_knot') {
      this.isConfirmHeld = true;
      if (this.finaleP2Sub === 'silence_shutdown' && this.finaleSilenceTimer >= 1.2) {
        beginFinalePhase3Return(this);
      }
      return;
    }
    if (this.phase !== 'playing' && this.phase !== 'finale_p1') return;
    if (this.playerFrozenStatue) return;

    if (this.weapon === 'loop_scarf') {
      const res = triggerLoopWeaveSlide(this);
      if (res && this.wave === 1) this.hasDashedInWave1 = true;
      return;
    }

    if (this.weapon === 'taut_fist') {
      if (this.fistAttackCd <= 0) {
        this.isChargingFist = true;
        this.fistChargeTime = 0;
        this.fistChargeFullNotified = false;
        this.updateFistAimDirection();
      }
      return;
    }

    if (this.weapon === 'shuttle_needle') {
      if (this.needleFireCd <= 0) {
        this.needleFireCd = 0.16;
        fireShuttleNeedle(this);
      }
    }
  }

  public handlePrimaryMouseUp(): void {
    this.isConfirmHeld = false;
    if (this.weapon === 'taut_fist' && this.isChargingFist) {
      const held = this.fistChargeTime;
      const ratio = this.fistChargeRatio;
      this.isChargingFist = false;
      this.fistChargeTime = 0;
      this.fistChargeFullNotified = false;

      if (
        (this.phase === 'playing' || this.phase === 'finale_p1') &&
        !this.playerFrozenStatue &&
        this.fistAttackCd <= 0
      ) {
        if (held < this.fistChargeMinHold) {
          this.fistAttackCd = 0.25;
          resolveTautFistJab(this);
        } else {
          this.fistAttackCd = this.getRelicRank('spring_coil_fist') >= 3 ? 0.4 : 0.56;
          resolveTautFistHeavySlam(this, Math.max(0.25, ratio), false);
        }
      }
    }
  }

  /**
   * 鼠标右键分流（Spec 007）：
   * - 飞梭织针：专属【一键猛扯收线】，只要场上有 ≥1 根针即可随时秒收！
   * - 织环 / 红拳：按住触发怀表慢放（亦可通过 Shift 触发）
   */
  public handleSecondaryMouseDown(): void {
    if (
      this.weapon === 'shuttle_needle' &&
      (this.phase === 'playing' || this.phase === 'finale_p1') &&
      !this.playerFrozenStatue
    ) {
      recallShuttleNeedles(this, false);
      return;
    }
    this.mouseRightDown = true;
  }

  public handleSecondaryMouseUp(): void {
    this.mouseRightDown = false;
  }

  public triggerDash(): void {
    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    if (this.wave === 1) this.hasDashedInWave1 = true;

    // 飞梭双摇杆模式：空格轻跃严格沿当前 WASD 方向冲刺（静止时朝鼠标方向），绝不乱飞！
    if (this.isShuttleDualStick) {
      let kx = 0;
      let ky = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
      if (kx !== 0 || ky !== 0) {
        this.playerAngle = Math.atan2(ky, kx);
      } else {
        const dx = this.mousePos.x - this.player.x;
        const dy = this.mousePos.y - this.player.y;
        if (Math.hypot(dx, dy) > 8) this.playerAngle = Math.atan2(dy, dx);
      }
      this.playerVel.x = Math.cos(this.playerAngle);
      this.playerVel.y = Math.sin(this.playerAngle);
    }

    const hasPostman = this.knots.some((k) => k.companionId === 'postman');
    const swiftRank = this.getRelicRank('swift_shuttle');
    const swiftMult = swiftRank === 3 ? 0.55 : swiftRank === 2 ? 0.65 : swiftRank === 1 ? 0.75 : 1.0;
    this.dashTimer = swiftRank >= 2 ? 0.38 : 0.28;
    this.dashCd = (hasPostman ? 0.72 : 1.08) * swiftMult;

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
    this.isChargingFist = false;
    this.fistChargeTime = 0;
    this.fistChargeFullNotified = false;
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
    const swiftRank = this.getRelicRank('swift_shuttle');
    const swiftMult = swiftRank === 3 ? 0.55 : swiftRank === 2 ? 0.65 : swiftRank === 1 ? 0.75 : 1.0;
    const duration = 0.42 + p * 0.34;
    this.chargeDashPower = p;
    this.chargeDashDuration = duration;
    this.chargeDashTimer = duration;
    this.invulnTimer = Math.max(this.invulnTimer, duration + 0.16);
    this.dashCd = (hasPostman ? 1.0 + p * 0.45 : 1.5 + p * 0.6) * swiftMult;
    this.chargeRamHitIds.clear();
    this.shakeMag = Math.max(this.shakeMag, 4 + p * 5);

    sound.playChargeRush(p);
    spawnParticles(this, this.player.x, this.player.y, '#ffd166', Math.round(12 + p * 12), 200, 5);
    addPopup(this, this.player.x, this.player.y - 26, p >= 0.92 ? '满蓄破阵冲锋！' : '蓄力破阵冲锋！', '#ffd166', 1.12);
  }

  private updateFistAimDirection(): void {
    const dx = this.mousePos.x - this.player.x;
    const dy = this.mousePos.y - this.player.y;
    this.fistAimAngle = Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : this.playerAngle;
  }

  private updateChargeAimDirection(): void {
    if (this.isShuttleDualStick) {
      let kx = 0;
      let ky = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
      if (kx !== 0 || ky !== 0) {
        this.chargeAimAngle = Math.atan2(ky, kx);
        return;
      }
    }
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
    if (this.weaveSlideCd > 0) this.weaveSlideCd = Math.max(0, this.weaveSlideCd - rawDt);
    if (this.weaveSlideDashTimer > 0) this.weaveSlideDashTimer = Math.max(0, this.weaveSlideDashTimer - rawDt);
    if (this.loopFlowTimer > 0) this.loopFlowTimer = Math.max(0, this.loopFlowTimer - dt);
    if (this.shuttleFullPinFlash > 0) this.shuttleFullPinFlash = Math.max(0, this.shuttleFullPinFlash - rawDt);
    if (this.yarnShieldTimer > 0) this.yarnShieldTimer = Math.max(0, this.yarnShieldTimer - rawDt);
    if (this.yarnShieldCd > 0) this.yarnShieldCd = Math.max(0, this.yarnShieldCd - rawDt);
    if (this.fistAttackCd > 0) this.fistAttackCd = Math.max(0, this.fistAttackCd - rawDt);
    if (this.needleFireCd > 0) this.needleFireCd = Math.max(0, this.needleFireCd - rawDt);
    if (this.isChargingFist) {
      if (
        this.weapon !== 'taut_fist' ||
        this.playerFrozenStatue ||
        (this.phase !== 'playing' && this.phase !== 'finale_p1')
      ) {
        this.isChargingFist = false;
        this.fistChargeTime = 0;
        this.fistChargeFullNotified = false;
      } else {
        this.fistChargeTime += rawDt;
        this.updateFistAimDirection();
        if (this.fistChargeRatio >= 1 && !this.fistChargeFullNotified) {
          this.fistChargeFullNotified = true;
          sound.playChargeFull();
          spawnParticles(this, this.player.x, this.player.y, '#ffd166', 10, 130, 4.2);
        }
      }
    }
    if (this.yarnCutImmunityTimer > 0) this.yarnCutImmunityTimer = Math.max(0, this.yarnCutImmunityTimer - rawDt);
    if (this.tempLengthTimer > 0) {
      this.tempLengthTimer -= dt;
      if (this.tempLengthTimer <= 0) this.tempLengthBonus = 0;
    }
    const cdRate =
      (this.hazards.gearHasteTimer > 0 ? 1.75 : 1.0) *
      (this.hazards.pendulum.midnightMode ? 1.28 : 1.0);
    for (const k of ALL_KEEPSAKE_IDS) {
      if (this.activeCds[k] > 0) this.activeCds[k] = Math.max(0, this.activeCds[k] - rawDt * cdRate);
    }
    if (this.chargeDashTimer > 0) {
      this.chargeDashTimer = Math.max(0, this.chargeDashTimer - rawDt);
      if (this.chargeDashTimer === 0) this.chargeRamHitIds.clear();
    }
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - rawDt * cdRate);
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
    updateStageHazards(this, dt);
    this.updateFlyingThreads(dt);
    this.updateFlyingFlowers(dt);
    this.updateIceCracks(dt);
    this.updateSpawnTelegraphs(dt);
    updateAutonomousSystems(this, dt);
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

    const prevX = this.player.x;
    const prevY = this.player.y;
    const bounds = getStageBounds(this.stage);
    const baseSpeed = (this.hasSenseActive('musicbox') ? 288 : 256) * this.getCurrentSpeedMultiplier();

    // 分支 A：飞梭织针纯双摇杆操控（R2）——WASD/方向键 8 向冰面滑行，鼠标 100% 独立瞄准不吸人！
    if (this.isShuttleDualStick) {
      let kx = 0;
      let ky = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;

      let speed = baseSpeed;
      if (this.ghostSpeedTimer > 0) speed *= 1.32;
      if (this.iceSilkSlowTimer > 0) {
        this.iceSilkSlowTimer = Math.max(0, this.iceSilkSlowTimer - dt);
        speed *= 0.52;
      }

      if (this.chargeDashTimer > 0) {
        const rushSpd = speed * (2.05 + this.chargeDashPower * 0.72);
        this.shuttleMoveVel.x = this.playerVel.x * rushSpd;
        this.shuttleMoveVel.y = this.playerVel.y * rushSpd;
      } else if (this.dashTimer > 0) {
        const dashSpd = speed * 1.88;
        this.shuttleMoveVel.x = this.playerVel.x * dashSpd;
        this.shuttleMoveVel.y = this.playerVel.y * dashSpd;
      } else if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky) || 1;
        const targetVx = (kx / len) * speed;
        const targetVy = (ky / len) * speed;
        const blend = Math.min(1, 16 * dt);
        this.shuttleMoveVel.x += (targetVx - this.shuttleMoveVel.x) * blend;
        this.shuttleMoveVel.y += (targetVy - this.shuttleMoveVel.y) * blend;
        this.playerAngle = Math.atan2(ky, kx);
        this.playerVel.x = kx / len;
        this.playerVel.y = ky / len;
      } else {
        // 松开 WASD 后轻盈冰面滑停（~0.12s 停稳，不乱漂！）
        const damp = Math.exp(-14 * dt);
        this.shuttleMoveVel.x *= damp;
        this.shuttleMoveVel.y *= damp;
        if (Math.hypot(this.shuttleMoveVel.x, this.shuttleMoveVel.y) < 8) {
          this.shuttleMoveVel.x = 0;
          this.shuttleMoveVel.y = 0;
        }
      }

      let windPushX = 0;
      let windPushY = 0;
      for (const wz of this.stage.windZones) {
        if (
          this.player.x >= wz.x &&
          this.player.x <= wz.x + wz.w &&
          this.player.y >= wz.y &&
          this.player.y <= wz.y + wz.h
        ) {
          windPushX += wz.fx * 68;
          windPushY += wz.fy * 68;
        }
      }

      this.player.x = Math.max(
        bounds.minX,
        Math.min(bounds.maxX, this.player.x + (this.shuttleMoveVel.x + windPushX) * dt)
      );
      this.player.y = Math.max(
        bounds.minY,
        Math.min(bounds.maxY, this.player.y + (this.shuttleMoveVel.y + windPushY) * dt)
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
      return;
    }

    let desiredAngle = this.playerAngle;
    let cursorDist = 999;
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;

    if (this.weaveSlideDashTimer > 0) {
      desiredAngle = this.weaveSlideAngle;
      this.playerAngle = this.weaveSlideAngle;
    } else if (kx !== 0 || ky !== 0) {
      desiredAngle = Math.atan2(ky, kx);
    } else {
      const dx = this.mousePos.x - this.player.x;
      const dy = this.mousePos.y - this.player.y;
      cursorDist = Math.hypot(dx, dy);
      if (cursorDist > 6) desiredAngle = Math.atan2(dy, dx);
    }

    const diff = normalizeAngleDiff(desiredAngle, this.playerAngle);
    const lakeDriftFactor = this.stage.id === 'frozen_lake' ? 0.78 : 1.0;
    const baseTurnSpeed =
      (this.chargeDashTimer > 0 ? 7.2 : this.hasSenseActive('diary') ? 28.5 : 18.5) * lakeDriftFactor;
    const maxStep = baseTurnSpeed * (Math.abs(diff) > 1.0 ? 1.35 : 1.0) * dt;
    if (Math.abs(diff) <= maxStep) this.playerAngle = desiredAngle;
    else this.playerAngle += Math.sign(diff) * maxStep;

    this.playerVel.x = Math.cos(this.playerAngle);
    this.playerVel.y = Math.sin(this.playerAngle);

    let speed = baseSpeed;
    if (this.phase === 'finale_p2_knot') {
      // 终局 P2 能源耗尽的沉重阻力感！
      const drain = Math.min(1, this.finaleShrinkElapsed / this.finaleShrinkDuration);
      speed *= 0.85 - drain * 0.36;
    } else if (this.phase === 'finale_p3_heart') {
      speed = 355; // 满血全彩极速画爱心！
    } else if (this.weaveSlideDashTimer > 0) {
      speed *= 2.15; // 织步未闭环时的定向滑步冲锋！
    } else if (this.chargeDashTimer > 0) {
      speed *= 2.05 + this.chargeDashPower * 0.72;
    } else if (this.dashTimer > 0) {
      speed *= 1.82;
    } else if (this.isChargingFist && this.fistChargeTime >= 0.12) {
      // 绷弦红拳拉弦蓄力：显著减速暴露破绽（超压发条拳缓和至 0.66×）！
      speed *= this.relics.has('spring_coil_fist') ? 0.66 : 0.42;
    } else if (this.isChargingDash && this.chargeTime >= this.chargeMinHold) {
      speed *= 0.56;
    } else if (cursorDist < 32 && kx === 0 && ky === 0) {
      speed *= Math.max(0.35, cursorDist / 32);
    } else if (Math.abs(diff) > 1.15) {
      speed *= 0.84;
    }
    if (this.ghostSpeedTimer > 0) speed *= 1.32;
    if (this.iceSilkSlowTimer > 0) {
      this.iceSilkSlowTimer = Math.max(0, this.iceSilkSlowTimer - dt);
      speed *= 0.52;
    }

    // 织环形态专属暖区主场加成：踩入自己 3s 内刚织出的全彩暖圈获得移速加成！
    if (this.weapon === 'loop_scarf' && this.paintedZones.length > 0) {
      const nowMs = performance.now();
      const inFreshWarmZone = this.paintedZones.some(
        (z) => (nowMs - z.createdAt) / 1000 < 3.0 && dist(this.player, z.centroid) < 125
      );
      if (inFreshWarmZone) {
        const shepRank = this.getRelicRank('shepherd_cord');
        speed *= shepRank >= 2 ? 1.28 : shepRank === 1 ? 1.2 : 1.14;
      }
    }

    // 雪镇屋檐雪堆微减速（冲刺/滑步不受限）
    if (this.dashTimer <= 0 && this.chargeDashTimer <= 0 && this.weaveSlideDashTimer <= 0) {
      for (const sd of this.hazards.snowdrifts) {
        if (sd.cooldown <= 0 && dist(this.player, sd) < sd.radius) {
          speed *= 0.86;
          break;
        }
      }
    }

    // 松林暖金灯索：顺灯索滑行提速 +25%！
    for (const [la, lb] of getActiveLanternChains(this.hazards)) {
      if (distToSegment(this.player, la, lb) < 32) {
        speed *= 1.25;
        break;
      }
    }

    // 绝岭白化暴风雪：非庇护区受风雪阻力，亮塔/暖圈庇护下移速不受损！
    if (this.hazards.blizzard.intensity > 0.3 && !isPlayerWarmSheltered(this)) {
      speed *= 1 - 0.22 * this.hazards.blizzard.intensity;
    }

    // 暗裂冰湖轮转风带 & 绝岭白化暴雪统一风力（顺风 +45% / 逆风 -35%）
    const wind = sampleWindVectorAt(this, this.player);
    let windPushX = 0;
    let windPushY = 0;
    const windMag = Math.hypot(wind.x, wind.y);
    if (windMag > 0.05) {
      const wnX = wind.x / windMag;
      const wnY = wind.y / windMag;
      const align = this.playerVel.x * wnX + this.playerVel.y * wnY;
      speed *= align >= 0 ? 1 + 0.45 * align * Math.min(1, windMag) : 1 + 0.35 * align * Math.min(1, windMag);
      windPushX = wind.x * 68;
      windPushY = wind.y * 68;
    }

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

      let snapRadius = this.hasSenseActive('mirror') ? 48 : 24;
      // 织环专属【冲刺斩环】：轻跃/滑步穿回自己红线时大幅放宽封口吸附，顺滑斩合！
      if (
        this.weapon === 'loop_scarf' &&
        (this.dashTimer > 0 || this.chargeDashTimer > 0 || this.weaveSlideDashTimer > 0)
      ) {
        snapRadius = Math.max(snapRadius, 68);
      }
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

    // 地形互动限时【织绒护盾】：抵挡 1 次莫名撞击或弹幕，绝不扣心，并震退贴脸怪！
    if (this.yarnShieldTimer > 0) {
      this.yarnShieldTimer = 0;
      this.invulnTimer = 0.65;
      const thornRank = this.getRelicRank('thorn_weave');
      const shockR = thornRank >= 3 ? 245 : thornRank === 2 ? 220 : 185;
      const thornDmg = thornRank >= 3 ? 165 : thornRank === 2 ? 115 : 75;
      const thornPierce = thornRank >= 3 ? 2 : 1;
      pushShockwave(this, {
        x: this.player.x,
        y: this.player.y,
        radius: 18,
        maxRadius: shockR,
        color: thornRank >= 3 ? '#ff9f1c' : thornRank > 0 ? '#90be6d' : '#ffd166',
        life: 0.38,
        maxLife: 0.38,
      });
      for (const foe of this.enemies) {
        const dx = foe.x - this.player.x;
        const dy = foe.y - this.player.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < shockR) {
          foe.vx += (dx / d) * 340;
          foe.vy += (dy / d) * 340;
          if (thornRank > 0 && foe.hp > 0) {
            if (thornRank >= 2) foe.frozenTimer = Math.max(foe.frozenTimer, 1.2);
            if (thornRank >= 3) applyBurn(foe, 3.2, 24);
            applyDamageToEnemy(this, foe, thornDmg, { armorPierce: thornPierce, tag: 'impact' });
            if (thornRank >= 3 && foe.hp > 0) addSparkStacks(this, foe, 2, 58);
          }
        }
      }
      sound.playRescueChime();
      spawnParticles(this, this.player.x, this.player.y, '#ffd166', 16, 195, 4.8);
      this.shakeMag = Math.max(this.shakeMag, 4.5);
      addPopup(
        this,
        this.player.x,
        this.player.y - 28,
        thornRank >= 3 ? '棱彩荆棘雷火反震！' : thornRank > 0 ? '荆棘织盾反震！' : '织绒护盾抵挡！',
        '#ffd166',
        1.14
      );
      this.onHudDirty?.();
      return;
    }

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
        const cfg = getWaveBalanceConfig(this.wave, this.stage.id);
        spawnParticles(this, tg.x, tg.y, tg.kind === 'scissor_crab' ? '#ff4d6d' : '#caf0f8', 7, 120, 4);
        const created = createEnemyFromSpec(tg.id, tg.kind, tg.x, tg.y, cfg.hpScale, cfg.speedScale);
        // 防崩坏干花经济（Spec 008）：每夜（第 2 夜起）仅首只精英携带金色干花印记，覆盖全部 6 关精英物种！
        const isEliteKind =
          tg.kind === 'scissor_crab' ||
          tg.kind === 'frost_rhino' ||
          tg.kind === 'frost_priest' ||
          tg.kind === 'glacier_turtle' ||
          tg.kind === 'pendulum_golem' ||
          tg.kind === 'storm_herald' ||
          tg.kind === 'mirror_husk';
        if (this.wave >= 2 && !this.isFinale && isEliteKind && !this.flowerEliteSpawnedInWave) {
          created.carriesFlower = true;
          this.flowerEliteSpawnedInWave = true;
          addPopup(this, tg.x, tg.y - 24, '✦ 衔花精英现身 (+1 干花)', '#ffd166', 0.98);
        }
        this.enemies.push(created);
        // 第 4 夜发条双子冰犬成对刷新并绑定寒霜绊索搭档！
        if (tg.kind === 'clockwork_hound') {
          const b = getStageBounds(this.stage);
          const mateId = this.nextEntityId++;
          const mateY = Math.max(b.minY + 32, Math.min(b.maxY - 32, tg.y + (tg.y < 360 ? 96 : -96)));
          const mate = createEnemyFromSpec(mateId, 'clockwork_hound', tg.x, mateY, cfg.hpScale, cfg.speedScale);
          created.partnerId = mate.id;
          mate.partnerId = created.id;
          this.enemies.push(mate);
        }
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
    const rekindleRank = this.getRelicRank('campfire_rekindle');
    const fireRadius = rekindleRank >= 3 ? 235 : rekindleRank === 2 ? 200 : rekindleRank === 1 ? 165 : 135;
    const fireDps = rekindleRank >= 3 ? 52 : rekindleRank === 2 ? 46 : 34;
    const prismRank = this.getRelicRank('prism_canvas');
    const paintRadius = prismRank >= 3 ? 165 : prismRank === 2 ? 150 : 135;
    const hasNeonDuo = this.activeDuos.includes('neon_blaze');
    for (const z of this.paintedZones) {
      const elapsed = (now - z.createdAt) / 1000;
      z.alpha = Math.max(0, 1 - elapsed / z.duration);
      if (z.isFireZone || hasNeonDuo) {
        for (const e of this.enemies) {
          if (e.hp > 0 && dist(e, z.centroid) < fireRadius) applyBurn(e, 1.5, fireDps);
        }
      }
      if (prismRank > 0) {
        for (const e of this.enemies) {
          if (e.hp > 0 && dist(e, z.centroid) < paintRadius) e.paintMarked = true;
        }
      }
      // 织环专属暖区安全域：踩入 3s 内新圈的敌人略微减速
      if (this.weapon === 'loop_scarf' && elapsed < 3.0) {
        for (const e of this.enemies) {
          if (e.hp > 0 && dist(e, z.centroid) < 120) {
            e.vx *= 0.9;
            e.vy *= 0.9;
          }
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
    for (const ts of this.threadSlashes) ts.life -= dt;
    this.threadSlashes = this.threadSlashes.filter((s) => s.life > 0);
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
    const cfg = getWaveBalanceConfig(this.wave, this.stage.id);

    // 第 1 夜雪镇尾声：刷出 1 只「雪冠滚球精英头目」（不锁加时，必掉 1 朵干花教破甲！）
    if (
      !this.isFinale &&
      this.stage.id === 'village' &&
      !this.hazards.wave1EliteSpawned &&
      this.waveTimer <= 16
    ) {
      this.hazards.wave1EliteSpawned = true;
      const epos = findSafeArenaPoint(this.stage, [this.player], 260, 200, 170);
      const elite = createEnemyFromSpec(this.nextEntityId++, 'snow_roller', epos.x, epos.y, 1.85, 1.05);
      elite.isStageElite = true;
      elite.armorShells = 1;
      elite.maxArmorShells = 1;
      elite.snowballScale = 1.45;
      elite.radius = 24;
      this.enemies.push(elite);
      addPopup(this, epos.x, epos.y - 34, '雪冠滚球头目登场！破甲掉干花！', '#ffd166', 1.18);
    }

    // 场景小 Boss 在波次中段登场！（第 2 夜吞火霜兽、第 3 夜裂湖寒螭、第 4 夜永冬裁缝蛛王、第 5 夜永冬雪崩巨像）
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
        // 破晓通关保底入账 +1 干花（稳定低波动经济，彻底替代精英无限刷花）
        this.driedFlowers += 1;
        if (this.rescuedQueue.length === 0) {
          const pool = COMPANIONS.map((c) => c.id);
          this.rescuedQueue.push(pool[this.wave % pool.length]);
        }
        this.currentDraftCompanion = this.rescuedQueue.shift() ?? 'match_girl';
        this.draftTier = getDraftTierForWave(this.wave, this.quickJudgeMode);
        this.draftRelicChoices = rollHexAugmentChoices(
          this.weapon,
          this.relics,
          this.draftTier,
          this.knots,
          3
        );
        this.draftRelicPicksLeft = this.draftRelicChoices.length > 0 ? 1 : 0;
        this.draftCardRerolled = this.draftRelicChoices.map(() => false);
        this.draftSeenInNight = new Set(this.draftRelicChoices);
        this.draftStep = this.draftRelicPicksLeft > 0 ? 'augment' : 'campfire';
        this.workshopBoughtThisNight = false;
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
