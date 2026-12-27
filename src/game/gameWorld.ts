import { MusicSceneSnapshot } from '../audio/musicDirector';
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
import { COMPANION_MAP, COMPANIONS, KEEPSAKE_MAP } from '../data/roguelikeData';
import { describeKnotBond, getCompanionDyeElement } from '../data/knotSynergy';
import {
  STAGE_DEFS,
  findSafeArenaPoint,
  getStageBounds,
  getStageForWave,
  getWaveForTestStage,
  resolvePillarCollisions,
} from '../data/stages';
import { detectSelfLoop, dist, distToSegment, normalizeAngleDiff } from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import { VFX_CAPS, spawnStyledParticles } from '../render/vfxRenderer';
import {
  AugmentTier,
  BossFrostWave,
  BoundKnot,
  CampfireProp,
  CompanionFieldActor,
  CompanionId,
  DelayedEchoBurst,
  DuoResonanceId,
  Enemy,
  EnemyProjectile,
  FinaleBossShard,
  FinaleBossState,
  FinaleGatheredWitness,
  FinaleP2SubPhase,
  FinaleP3SubPhase,
  FinaleReturnComet,
  FinaleSpringFlower,
  FlyingFlower,
  FlyingThread,
  GamePhase,
  GiftCeremonyState,
  GiftedRecord,
  HeartGuideNode,
  IceCrackHazard,
  IceSilkWall,
  ImpactLineVfx,
  KeepsakeId,
  LightningBoltVfx,
  LoveRelayPulse,
  LoveSealState,
  MeleeArcVfx,
  PaintedLoopZone,
  Particle,
  PlayerAfterimage,
  Projectile,
  ScorePopup,
  ShockwaveRing,
  SkateTrack,
  SkipFarewellState,
  SpawnTelegraph,
  StageDef,
  StageHazardState,
  StageId,
  StagePortalState,
  StarBeamVfx,
  SystemLogEntry,
  TestBlessingChoice,
  TestRelicChoice,
  TestRunConfig,
  TetheredNeedle,
  ThreadSlashVfx,
  TimeFreezePulseVfx,
  TrappedVillager,
  TutorialStep,
  Vec2,
  VictoryCurtainStage,
  WeaponFormId,
  WeaveRelicId,
  WorldSpeechBubble,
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
import {
  applyDamageToFinaleBoss,
  beginFinalePhase3Return,
  checkPlayerHeartLoopClose,
  createInitialFinaleBossState,
  enterFinalePhase2Director,
  enterFinaleUninstallRitual,
  hitFinaleEmbeddedHand,
  nudgeFinalePhase3Advance,
  updateFinalePhase1Boss,
  updateFinalePhase2Director,
  updateFinalePhase3Director,
} from './finaleDirector';
import {
  COMPANION_DIALOGUES,
  createInitialLoveSeals,
  pushSpeechBubble,
  syncFieldCompanions,
  triggerCompanionProcCheer,
  triggerCompanionWorryReaction,
  triggerMirrorSelfDialogue,
  triggerPortalCompanionFarewell,
  unlockLoveSeal,
  updateNpcNarrative,
} from './npcNarrative';
import {
  addPopup,
  addSparkStacks,
  applyBossSafeFreeze,
  applyBurn,
  applyDamageToEnemy,
  fireCrossStarBeam,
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
  getMaxShuttlePins,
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
const HOVER_STOP_RADIUS = 14;
const HOVER_BRAKE_RADIUS = 58;

export const VICTORY_TITLE_FADE_START = 3.4;
export const VICTORY_END_SCREEN_AT = 5.8;

export function getDefaultTestBuildForStage(
  stageId: StageId,
  weapon: WeaponFormId
): {
  relics: TestRelicChoice[];
  blessings: TestBlessingChoice[];
  driedFlowers: number;
  maxHearts: number;
} {
  const targetWave = getWaveForTestStage(stageId);
  if (targetWave <= 1) {
    return { relics: [], blessings: [], driedFlowers: 1, maxHearts: 3 };
  }
  const presetRelics: TestRelicChoice[] =
    weapon === 'taut_fist'
      ? [
          { id: 'spring_coil_fist', tier: 'silver' },
          { id: 'ember_thread', tier: 'gold' },
          { id: 'wall_breaker_slam', tier: 'prismatic' },
        ]
      : weapon === 'shuttle_needle'
      ? [
          { id: 'five_needle_loom', tier: 'silver' },
          { id: 'volt_spool', tier: 'gold' },
          { id: 'barbed_recall', tier: 'prismatic' },
        ]
      : [
          { id: 'shepherd_cord', tier: 'silver' },
          { id: 'ember_thread', tier: 'gold' },
          { id: 'prism_canvas', tier: 'prismatic' },
        ];
  const relicGoal = targetWave >= 6 ? 3 : targetWave >= 4 ? 2 : 1;
  const companionOrder: CompanionId[] = ['match_girl', 'painter', 'shiba'];
  const compGoal = targetWave >= 6 ? 3 : targetWave >= 4 ? 2 : 1;
  const blessings: TestBlessingChoice[] = companionOrder.slice(0, compGoal).map((cid) => ({
    companionId: cid,
    keepsakeId: null,
    stars: targetWave >= 6 ? 2 : 1,
  }));
  return {
    relics: presetRelics.slice(0, relicGoal),
    blessings,
    driedFlowers: targetWave >= 6 ? 4 : targetWave >= 4 ? 3 : 2,
    maxHearts: 3,
  };
}

export class GameWorld {
  public phase: GamePhase = 'title';
  public quickJudgeMode = false;
  public paused = false;
  public testMode = false;
  public godMode = false;
  public testStartStage: StageId = 'village';
  public testKeepSenses = true;
  public testWorkbenchOpen = false;
  public hasCustomTestBuild = false;
  public lastTestConfig: TestRunConfig | null = null;
  public victoryCurtainTimer = 0;
  public victoryCurtainStage: VictoryCurtainStage = 'title_in';
  public deathAnimTimer = 0;
  public readonly deathAnimDuration = 1.65;
  public deathFallSide: -1 | 1 = 1;
  private deathFallDustSpawned = false;
  private deathLastEmberBeat = 0;
  public defeatInputLockTimer = 0;
  public defeatFadeInTimer = 0;
  public wave = 1;
  public maxWaves = 5;
  public stage: StageDef = STAGE_DEFS.village;
  public hazards: StageHazardState = createInitialHazardState(STAGE_DEFS.village, () => 1);
  public waveTimer = 46;
  public waveDuration = 46;
  public waveElapsed = 0;
  public stageTotalBudget = 12;
  public remainingSpawns = 0;
  public stagePortal: StagePortalState = {
    active: false,
    x: 640,
    y: 215,
    radius: 42,
    openAnim: 0,
    targetLabel: '',
  };
  public watchFreezeCd = 0;
  public hitstopCooldown = 0;
  public tutorialStep: TutorialStep = 0;

  // v5.4 红线织法三阶抽卡仪式 + 红毛线三武器底盘 + 6 大双色织鸣 + 防崩坏干花经济
  public weapon: WeaponFormId = 'loop_scarf';
  public relics: Set<WeaveRelicId> = new Set();
  public relicTiers: Map<WeaveRelicId, AugmentTier> = new Map();
  public activeDuos: DuoResonanceId[] = [];
  public draftStep: 'augment' | 'campfire' | 'gift_ceremony' | 'skip_farewell' = 'augment';
  public giftCeremony: GiftCeremonyState | null = null;
  public skipFarewell: SkipFarewellState | null = null;
  public pendingNextWaveShield = 0;
  public nightMemoryBanner: { text: string; timer: number; maxTimer: number } | null = null;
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
  public perfectWeaveTimer = 0;
  public fistSweetSpotTimer = 0;
  public isChargingFist = false;
  public fistChargeTime = 0;
  public readonly fistChargeMinHold = 0.16;
  public fistAimAngle = -Math.PI / 2;
  public fistChargeFullNotified = false;
  public fistAttackCd = 0;
  public fistPunchAnimTimer = 0;
  public fistPunchDuration = 0.24;
  public fistPunchSide: -1 | 1 = 1;
  public fistPunchHeavy = false;
  public fistPunchAngle = -Math.PI / 2;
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
  public starBeams: StarBeamVfx[] = [];
  public timeFreezePulses: TimeFreezePulseVfx[] = [];
  public impactLines: ImpactLineVfx[] = [];
  public impactFlashTimer = 0;
  public impactFlashColor = '#ffd166';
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
  public playerIsMoving = false;
  // v5.2 机器人细腻动作物理态：压弯倾侧、弹性拉伸压缩、后坐力、旋转发条、短围巾物理尾迹与铜金残影
  public playerBankAngle = 0;
  public playerSquash = 0;
  public playerRecoilX = 0;
  public playerRecoilY = 0;
  public playerWindupAngle = 0;
  public playerBreathTimer = 0;
  public playerScarfTip: Vec2[] = [];
  public playerAfterimages: PlayerAfterimage[] = [];
  private afterimageAccum = 0;
  private iceCrackAccum = 0;
  private surgeTriggeredCount = 0;
  public finaleBoss: FinaleBossState = createInitialFinaleBossState();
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
  public camKickX = 0;
  public camKickY = 0;
  public camZoomPunch = 0;
  public fistJabStreak = 0;
  public loveRelayPulses: LoveRelayPulse[] = [];
  public loveEmpowerTimer = 0;
  public totalDamageDealt = 0;

  // 终局三幕状态
  public isFinale = false;
  public herPos: Vec2 = { x: 640, y: 375 };
  public herWeavePos: Vec2 = { x: 640, y: 375 };
  public herTrail: Vec2[] = [];
  public herWarmth = 100;
  public finaleSpringFlowers: FinaleSpringFlower[] = [];
  public finaleFlowersBrought = 0;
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
  public finaleUninstallThoughtStage = 0;
  public finaleSilenceTimer = 0;
  public finaleSilenceStage: 0 | 1 | 2 = 0;
  public herAwakenStep = 0;
  public finaleHeartDimTimer = 0;
  public finaleIntroTimer = 0;
  public finaleBossCollapseTimer = 0;
  public finaleBossShards: FinaleBossShard[] = [];
  public finaleGatheredWitnesses: FinaleGatheredWitness[] = [];
  public finaleWeaveSettleTimer = 0;
  public finaleLoveWordStage: 0 | 1 | 2 | 3 = 0;
  public finaleHerDreamCd = 0;
  public finaleDecodeChimePlayed = false;
  public finaleReturnQueue: Array<{ keepsakeId: KeepsakeId | null; companionId: CompanionId | null }> = [];
  public finaleReturnTotal = 0;
  public finaleReturnDone = 0;
  public finaleReturnTimer = 0;
  public finaleReturnComets: FinaleReturnComet[] = [];
  public finaleReturnSpeaker: { name: string; line: string; color: string } | null = null;
  public finaleHeartNodes: HeartGuideNode[] = [];
  public finaleHeartWeaveStarted = false;
  public finaleHeartWeaveProgress = 0;
  public finaleDecodeTimer = 0;

  // v6.1 「我·爱·你」三字心印 + 活态随行 NPC + 绘本风场内气泡系统
  public loveSeals: LoveSealState = createInitialLoveSeals();
  public fieldCompanions: CompanionFieldActor[] = [];
  public speechBubbles: WorldSpeechBubble[] = [];
  public companionBarkCd = 0;

  public mousePos: Vec2 = { x: 640, y: 240 };
  public primaryMouseDown = false;
  public mouseRightDown = false;
  public isConfirmHeld = false;
  private primaryBufferTimer = 0;
  private dashBufferTimer = 0;
  public keys: Set<string> = new Set();
  public nextEntityId = 1;
  private spawnAccum = 0;
  private villagerSpawnedInWave = 0;
  private miniBossSpawnedInWave = false;
  private secondMiniBossSpawnedInWave = false;
  public onHudDirty: (() => void) | null = null;

  /** 是否启用背部红围巾拖尾：织环形态全程开启；终局 P2/P3 无论开局武器均展开最后红围巾绕她织心！ */
  public get usesScarf(): boolean {
    if (this.phase === 'finale_p2_knot' || this.phase === 'finale_p3_heart') return true;
    return WEAPON_FORM_MAP[this.weapon].usesScarf;
  }

  public hasSenseActive(id: KeepsakeId): boolean {
    if (this.hoverPreviewKeepsake === id) return false;
    if (this.testMode && this.testKeepSenses) return true;
    return this.bodyKeepsakes.has(id);
  }

  public canOpenPauseMenu(): boolean {
    return (
      this.phase === 'playing' ||
      this.phase === 'draft' ||
      this.phase === 'finale_p1' ||
      this.phase === 'finale_p2_knot' ||
      this.phase === 'finale_p3_heart' ||
      this.phase === 'dying'
    );
  }

  public setPaused(paused: boolean): void {
    if (paused && !this.canOpenPauseMenu()) return;
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.testWorkbenchOpen = false;
      this.cancelDashCharge();
      this.mouseRightDown = false;
      this.keys.clear();
      this.shakeMag = 0;
    }
    sound.playGraze();
    this.onHudDirty?.();
  }

  public togglePauseMenu(): boolean {
    if (this.testWorkbenchOpen) {
      this.setTestWorkbenchOpen(false);
      return false;
    }
    if (!this.paused && !this.canOpenPauseMenu()) return false;
    this.setPaused(!this.paused);
    return this.paused;
  }

  public setTestWorkbenchOpen(open: boolean): void {
    if (open && (!this.testMode || !this.canOpenPauseMenu())) return;
    if (this.testWorkbenchOpen === open) return;
    this.testWorkbenchOpen = open;
    if (open) {
      this.paused = false;
      this.cancelDashCharge();
      this.mouseRightDown = false;
      this.keys.clear();
      this.shakeMag = 0;
    }
    sound.playGraze();
    this.onHudDirty?.();
  }

  public exitToTitle(): void {
    this.paused = false;
    this.testWorkbenchOpen = false;
    this.hoverPreviewKeepsake = null;
    this.shakeMag = 0;
    this.camKickX = 0;
    this.camKickY = 0;
    this.camZoomPunch = 0;
    this.cancelDashCharge();
    this.mouseRightDown = false;
    this.keys.clear();
    this.phase = 'title';
    sound.setMuffled(false);
    sound.setCompanionLayers(0);
    this.onHudDirty?.();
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
    if (springRank >= 3) return 0.34;
    if (springRank === 2) return 0.38;
    if (springRank === 1) return 0.42;
    return 0.54;
  }

  public getRemainingEnemiesCount(): number {
    const alive = this.enemies.reduce((acc, e) => acc + (e.hp > 0 ? 1 : 0), 0);
    const pendingBoss1 = !this.isFinale && this.stage.miniBossKind && !this.miniBossSpawnedInWave ? 1 : 0;
    const pendingBoss2 =
      !this.isFinale && this.stage.secondMiniBossKind && !this.secondMiniBossSpawnedInWave ? 1 : 0;
    return alive + this.spawnTelegraphs.length + Math.max(0, this.remainingSpawns) + pendingBoss1 + pendingBoss2;
  }

  public getStageClearRatio(): number {
    if (this.isFinale) {
      return Math.min(1, Math.max(0, 1 - this.bossHp / Math.max(1, this.bossMaxHp)));
    }
    if (this.stagePortal.active) return 1;
    const total = Math.max(1, this.stageTotalBudget);
    const rem = Math.min(total, this.getRemainingEnemiesCount());
    return Math.min(1, Math.max(0, (total - rem) / total));
  }

  public triggerHitstop(duration: number, force = false): void {
    if (!force && this.hitstopCooldown > 0) return;
    this.hitstopTimer = Math.max(this.hitstopTimer, duration);
    this.hitstopCooldown = force ? 0.18 : 0.32;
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

  public damageFinaleBoss(
    rawDamage: number,
    opts?: { armorPierce?: number; bypassArmor?: boolean; sourceLabel?: string }
  ): number {
    return applyDamageToFinaleBoss(this, rawDamage, opts);
  }

  public hitEmbeddedFinaleHand(
    center: Vec2,
    radius: number,
    rawDamage: number,
    polygon?: Vec2[]
  ): number {
    return hitFinaleEmbeddedHand(this, center, radius, rawDamage, polygon);
  }

  public triggerImpactFlash(color: string, duration = 0.16): void {
    this.impactFlashColor = color;
    this.impactFlashTimer = Math.max(this.impactFlashTimer, duration);
  }

  public triggerPlayerRecoil(dx: number, dy: number, squash = -0.16): void {
    this.playerRecoilX = Math.max(-14, Math.min(14, this.playerRecoilX + dx));
    this.playerRecoilY = Math.max(-14, Math.min(14, this.playerRecoilY + dy));
    this.playerSquash = Math.max(-0.3, Math.min(0.3, squash));
  }

  public triggerCameraPunch(dirX: number, dirY: number, kickMag = 6, zoomMag = 0.018): void {
    const len = Math.hypot(dirX, dirY);
    if (len > 0.001) {
      this.camKickX = Math.max(-16, Math.min(16, this.camKickX + (dirX / len) * kickMag));
      this.camKickY = Math.max(-16, Math.min(16, this.camKickY + (dirY / len) * kickMag));
    }
    this.camZoomPunch = Math.min(0.038, Math.max(this.camZoomPunch, zoomMag));
  }

  public spawnLoveRelayFromRescue(v: TrappedVillager): void {
    const def = COMPANION_MAP[v.companionId];
    const pushPulse = (
      targetX: number,
      targetY: number,
      targetKind: LoveRelayPulse['targetKind'],
      color: string,
      duration: number,
      targetId?: number
    ) => {
      if (this.loveRelayPulses.length >= 12) this.loveRelayPulses.shift();
      const midX = (v.x + targetX) * 0.5;
      const midY = (v.y + targetY) * 0.5 - 52;
      this.loveRelayPulses.push({
        id: this.nextEntityId++,
        fromX: v.x,
        fromY: v.y,
        x: v.x,
        y: v.y,
        ctrlX: midX + (Math.random() - 0.5) * 44,
        ctrlY: midY,
        targetX,
        targetY,
        targetKind,
        targetId,
        color,
        progress: 0,
        duration,
        companionId: v.companionId,
      });
    };

    // 1. 旅人回赠主角一缕「传爱炽光」：强化下一次核心爆发，并在无盾时赠予 3.8s 暖盾
    pushPulse(this.player.x, this.player.y, 'player', '#ff5d8f', 0.52);
    this.loveEmpowerTimer = Math.max(this.loveEmpowerTimer, 7.0);
    if (this.yarnShieldTimer < 3.8) {
      this.yarnShieldTimer = 3.8;
    }
    this.ghostSpeedTimer = Math.max(this.ghostSpeedTimer, 1.35);

    // 2. 爱向下传：若场上有下一位冰封旅人，立刻把暖意接力传给 TA；否则点燃最近一处熄灭火堆/未亮灯塔！
    const nextFrozen = this.villagers.find((o) => o.id !== v.id && !o.saved && !o.frozenLost);
    if (nextFrozen) {
      pushPulse(nextFrozen.x, nextFrozen.y, 'villager', '#ffd166', 0.72, nextFrozen.id);
    } else {
      const darkLantern = this.hazards.lanterns.find((l) => l.litTimer <= 0);
      if (darkLantern) {
        pushPulse(darkLantern.x, darkLantern.y, 'lantern', '#ffd166', 0.7, darkLantern.pillarIndex);
      } else {
        const outFire = this.campfires.find((c) => c.extinguished || c.cooldown > 0 || c.usesLeft < c.maxUses);
        if (outFire) {
          pushPulse(outFire.x, outFire.y, 'campfire', '#ff9f1c', 0.68, outFire.id);
        }
      }
    }

    // 3. 始终分出一缕玫瑰暖星飞往正北山顶（沉睡的她），把一路分出的爱传向终点！
    pushPulse(640, 24, 'summit', def.accentColor, 0.95);
    sound.playLoveRelay();
  }

  public onCompanionRescued(v: TrappedVillager): void {
    const def = COMPANION_MAP[v.companionId];
    syncFieldCompanions(this);
    const actor = this.fieldCompanions.find((a) => a.companionId === v.companionId);
    if (actor) {
      actor.x = v.x;
      actor.y = v.y;
      actor.hopTimer = 1.2;
      actor.emoteTimer = 2.0;
      actor.mood = 'cheer';
    }
    this.spawnLoveRelayFromRescue(v);
    pushSpeechBubble(this, {
      anchorKind: 'companion',
      anchorId: v.companionId,
      x: v.x,
      y: v.y - 46,
      speaker: def.name,
      text: def.quoteSaved,
      accentColor: def.accentColor,
      tone: 'love',
      duration: 2.6,
      priority: 3,
    });
    unlockLoveSeal(this, 'wo');
  }

  public onCompanionSynergyBurst(): void {
    triggerCompanionProcCheer(this);
  }

  public onMirrorSelfEvent(boss: Enemy, stage: 'spawn' | 'enrage' | 'defeat'): void {
    triggerMirrorSelfDialogue(this, boss, stage, this.giftedHistory.length);
  }

  public onUnlockLoveSeal(key: keyof LoveSealState): void {
    unlockLoveSeal(this, key);
  }

  public onSummitLensFocusCheer(): void {
    if (this.fieldCompanions.length > 0) {
      for (const a of this.fieldCompanions) {
        a.hopTimer = 1.1;
        a.emoteTimer = 2.2;
      }
      const c = this.fieldCompanions[Math.floor(Math.random() * this.fieldCompanions.length)];
      pushSpeechBubble(this, {
        anchorKind: 'companion',
        anchorId: c.companionId,
        speaker: COMPANION_MAP[c.companionId].name,
        text: '三镜全亮了！把永冬圣像的冰甲照穿吧！',
        accentColor: '#ffd166',
        tone: 'love',
        duration: 2.8,
        priority: 3,
      });
    }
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
      life: 3.2,
      maxLife: 3.2,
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
          `[WEAVE-DUO] 双色织鸣觉醒：【${def.name}】(${def.reqLabel})`,
          `> ${def.desc}`,
          'love'
        );
        addPopup(this, this.player.x, this.player.y - 42, `★ 双色织鸣 · ${def.name} ★`, def.accentColor, 1.28);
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
      `[WEAVE] 习得${tMeta.label}：【${def.name}】(${def.slotLabel})`,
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
   * 织法单卡独立重随：仅消耗 1 朵干花替换指定槽位卡片，且每张卡本夜限重随 1 次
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
    const diaryKnot = this.knots.find((k) => k.keepsakeId === 'diary');
    const diaryBonus = diaryKnot ? 120 + (diaryKnot.stars - 1) * 35 : 0;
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

    const compDef = COMPANION_MAP[companionId];
    const matched = compDef.preferredKeepsake === ksId;

    const existing = this.knots.find((k) => k.companionId === companionId);
    if (existing) {
      existing.keepsakeId = ksId;
      existing.pulseTimer = 0.85;
      if (matched) existing.stars = Math.min(3, existing.stars + 1);
    } else {
      const newKnot: BoundKnot = {
        uid: `${companionId}_${ksId}_${Date.now()}`,
        companionId,
        keepsakeId: ksId,
        stars: matched ? 2 : 1,
        pulseTimer: 0.85,
        autoFireCd: 0.4,
      };
      if (this.knots.length >= 5) this.knots[this.knots.length - 1] = newKnot;
      else this.knots.push(newKnot);
    }

    // 割爱即时回馈：满血赐暖心护盾带入下夜，不满血立刻回 +1 心灯（取消知音白送干花霸权，让知音专精与跨界染色真正平权！）
    if (this.hearts < this.maxHearts) {
      this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    } else {
      this.pendingNextWaveShield = Math.max(this.pendingNextWaveShield, 6.0);
    }

    const ksDef = KEEPSAKE_MAP[ksId];
    this.pushSystemLog(ksDef.robotWarnLog, ksDef.robotOverrideLog, 'warn');
    unlockLoveSeal(this, 'ai');
    this.recomputeDuos();
    this.syncAudioSense();
    return true;
  }

  /**
   * 篝火点击赠出信物：立刻剥离感官，并在当前熟悉的雪地上演 1.95s「把光/色递给 TA」的沉浸剧场后再切下一夜！
   */
  public startGiftCeremony(companionId: CompanionId, ksId: KeepsakeId): boolean {
    const healedHeart = this.hearts < this.maxHearts;
    const compDef = COMPANION_MAP[companionId];
    const ksDef = KEEPSAKE_MAP[ksId];
    const bond = describeKnotBond(companionId, ksId);
    if (!this.giftKeepsakeToCompanion(companionId, ksId)) return false;

    this.draftStep = 'gift_ceremony';
    this.giftCeremony = {
      companionId,
      keepsakeId: ksId,
      matched: bond.isSoulmate,
      elapsed: 0,
      duration: 1.95,
      thankLine: bond.thankLine,
      sensoryTag: ksDef.sensoryLossTag,
      gainTag: bond.isSoulmate
        ? `♥ 知音专精 ${bond.bondTitle} (+1★) · ${healedHeart ? '心灯 +1' : '开局暖盾 6s'} · 全伤+18%`
        : `✦ 跨界染色 ${bond.bondTitle} · ${healedHeart ? '心灯 +1' : '开局暖盾 6s'} · 全伤+18%`,
      healedHeart,
    };
    sound.playMotif143('gift');
    spawnParticles(this, 640, 360, compDef.accentColor, 24, 210, 5.2);
    this.onHudDirty?.();
    return true;
  }

  public startSkipFarewell(companionId: CompanionId): void {
    const compDef = COMPANION_MAP[companionId];
    this.hoverPreviewKeepsake = null;
    this.syncAudioSense();
    this.draftStep = 'skip_farewell';
    this.skipFarewell = {
      companionId,
      line: compDef.skipLine,
      elapsed: 0,
      duration: 1.05,
    };
    this.onHudDirty?.();
  }

  public finishDraftCeremonyNow(): void {
    if (this.phase !== 'draft') return;
    if (this.draftStep === 'gift_ceremony' && this.giftCeremony && this.giftCeremony.elapsed < 0.25) {
      return;
    }
    this.giftCeremony = null;
    this.skipFarewell = null;
    if (this.rescuedQueue.length > 0) {
      this.currentDraftCompanion = this.rescuedQueue.shift() ?? null;
      this.draftStep = 'campfire';
      this.syncAudioSense();
      this.onHudDirty?.();
    } else {
      this.currentDraftCompanion = null;
      this.beginWave(this.wave + 1);
    }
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
    const hasMatchGirlLantern = this.knots.some(
      (k) => k.companionId === 'match_girl' && k.keepsakeId === 'lantern'
    );
    const hearthBonus =
      hasMatchGirlLantern &&
      this.paintedZones.some((z) => z.isFireZone && z.alpha > 0.12 && dist(this.player, z.centroid) < 190)
        ? 0.18
        : 0;
    return 1 + Math.min(0.36, this.killSpeedPct / 100) + swiftBonus + loopFlowBonus + hearthBonus;
  }

  public startNewRun(quickMode: boolean, weapon?: WeaponFormId): void {
    this.resetRunState(quickMode, weapon, false, false);
    const wDef = WEAPON_FORM_MAP[this.weapon];
    this.pushSystemLog(
      `[UNIT-143 启动 · 出厂测试 #01] 形态：${wDef.name} · ERROR: 无法解析 <3`,
      '> 她说：“把「我爱你」藏进红围巾里了，别把胸口热能乱分出去，会冻停的。”',
      'boot'
    );
    this.beginWave(1);
    pushSpeechBubble(this, {
      anchorKind: 'player',
      speaker: 'UNIT-143',
      text: '红围巾系好了。往山顶走。',
      accentColor: '#ff5d8f',
      tone: 'love',
      duration: 2.8,
      priority: 2,
    });
  }

  public startTestRun(config: TestRunConfig): void {
    this.testStartStage = config.stageId;
    this.resetRunState(false, config.weapon, true, config.godMode);
    const targetWave = getWaveForTestStage(config.stageId);
    const hasCustom =
      config.customRelics !== undefined ||
      config.customBlessings !== undefined ||
      config.keepSensesIntact !== undefined ||
      config.maxHearts !== undefined ||
      config.driedFlowers !== undefined;
    this.hasCustomTestBuild = hasCustom;
    this.testKeepSenses = config.keepSensesIntact ?? true;

    if (config.customRelics === undefined && config.customBlessings === undefined) {
      this.seedTestLoadoutForWave(targetWave);
      if (typeof config.maxHearts === 'number') {
        this.maxHearts = Math.max(1, Math.min(5, Math.round(config.maxHearts)));
        this.hearts = this.maxHearts;
      }
      if (typeof config.driedFlowers === 'number') {
        this.driedFlowers = Math.max(0, Math.min(20, Math.round(config.driedFlowers)));
      }
    } else {
      if (config.customRelics === undefined || config.customBlessings === undefined) {
        this.seedTestLoadoutForWave(targetWave);
      }
      this.applyCustomTestBuild(
        config.customRelics,
        config.customBlessings,
        this.testKeepSenses,
        config.maxHearts,
        config.driedFlowers,
        true
      );
    }

    this.lastTestConfig = this.snapshotTestConfig();
    const stageDef = STAGE_DEFS[config.stageId];
    this.pushSystemLog(
      `[测试模式] 直入 ${stageDef.subtitle} · ${stageDef.name} · 织法 ${this.relics.size} · 祝福 ${this.knots.length} · 无敌：${config.godMode ? '开' : '关'}`,
      '> 可随时点击右上角「天赋/祝福」或按 ESC 调整构筑、切关或切换模式。',
      'boot'
    );
    this.beginWave(targetWave);
  }

  public snapshotTestConfig(): TestRunConfig {
    const customRelics: TestRelicChoice[] = Array.from(this.relics).map((id) => ({
      id,
      tier: this.getRelicTier(id) ?? 'silver',
    }));
    const customBlessings: TestBlessingChoice[] = this.knots.map((k) => ({
      companionId: k.companionId,
      keepsakeId: k.keepsakeId,
      stars: Math.max(1, Math.min(3, k.stars)) as 1 | 2 | 3,
    }));
    return {
      stageId: this.stage.id,
      godMode: this.godMode,
      weapon: this.weapon,
      customRelics,
      customBlessings,
      keepSensesIntact: this.testKeepSenses,
      maxHearts: this.maxHearts,
      driedFlowers: this.driedFlowers,
    };
  }

  private applyCustomTestBuild(
    customRelics?: TestRelicChoice[],
    customBlessings?: TestBlessingChoice[],
    keepSensesIntact?: boolean,
    maxHearts?: number,
    driedFlowers?: number,
    silent = false
  ): void {
    if (keepSensesIntact !== undefined) {
      this.testKeepSenses = keepSensesIntact;
    }

    if (customRelics !== undefined) {
      this.relics = new Set();
      this.relicTiers = new Map();
      for (const item of customRelics) {
        if (WEAVE_RELIC_MAP[item.id]) {
          this.addRelic(item.id, item.tier);
        }
      }
    }

    if (customBlessings !== undefined) {
      this.knots = [];
      this.bodyKeepsakes = new Set(ALL_KEEPSAKE_IDS);
      this.giftedHistory = [];
      const usedCompanions = new Set<CompanionId>();
      const usedKeepsakes = new Set<KeepsakeId>();
      for (let i = 0; i < customBlessings.length && this.knots.length < 5; i++) {
        const b = customBlessings[i];
        if (!COMPANION_MAP[b.companionId] || usedCompanions.has(b.companionId)) continue;
        usedCompanions.add(b.companionId);
        let ksId: KeepsakeId | null = null;
        if (b.keepsakeId && KEEPSAKE_MAP[b.keepsakeId] && !usedKeepsakes.has(b.keepsakeId)) {
          ksId = b.keepsakeId;
          usedKeepsakes.add(ksId);
          this.bodyKeepsakes.delete(ksId);
          this.giftedHistory.push({ keepsakeId: ksId, companionId: b.companionId, wave: this.wave });
        }
        const safeStars = Math.max(1, Math.min(3, Math.round(b.stars || 1))) as 1 | 2 | 3;
        this.knots.push({
          uid: `test_custom_${b.companionId}_${i}`,
          companionId: b.companionId,
          keepsakeId: ksId,
          stars: safeStars,
          pulseTimer: 0.45,
          autoFireCd: 0.4,
        });
      }
      if (this.knots.length > 0) this.loveSeals.wo = true;
      if (this.giftedHistory.length > 0) this.loveSeals.ai = true;
    }

    if (typeof maxHearts === 'number') {
      this.maxHearts = Math.max(1, Math.min(5, Math.round(maxHearts)));
      this.hearts = this.maxHearts;
    }
    if (typeof driedFlowers === 'number') {
      this.driedFlowers = Math.max(0, Math.min(20, Math.round(driedFlowers)));
    }

    if (silent) {
      this.activeDuos = computeActiveDuoResonances(this.knots, this.relics);
    } else {
      this.recomputeDuos();
    }
    syncFieldCompanions(this);
    this.syncAudioSense();
  }

  public applyTestBuildLive(opts: {
    weapon?: WeaponFormId;
    godMode?: boolean;
    customRelics?: TestRelicChoice[];
    customBlessings?: TestBlessingChoice[];
    keepSensesIntact?: boolean;
    maxHearts?: number;
    driedFlowers?: number;
    stageId?: StageId;
  }): boolean {
    if (!this.testMode) return false;
    this.hasCustomTestBuild = true;
    if (opts.weapon && opts.weapon !== this.weapon) {
      this.weapon = opts.weapon;
      this.tetheredNeedles = [];
      this.isChargingFist = false;
      this.fistChargeTime = 0;
      this.trail = this.usesScarf ? [getPlayerSpoolAnchor(this.player, this.playerVel)] : [];
    }
    if (opts.godMode !== undefined) {
      this.godMode = opts.godMode;
      if (this.godMode && this.hearts < this.maxHearts) this.hearts = this.maxHearts;
    }

    this.applyCustomTestBuild(
      opts.customRelics,
      opts.customBlessings,
      opts.keepSensesIntact,
      opts.maxHearts,
      opts.driedFlowers,
      true
    );

    if (opts.stageId && opts.stageId !== this.stage.id) {
      this.jumpToStageInTest(opts.stageId);
    } else {
      addPopup(
        this,
        this.player.x,
        this.player.y - 40,
        `✦ 测试配装已更新 · 织法 ${this.relics.size} / 祝福 ${this.knots.length}`,
        '#ffd166',
        1.08
      );
    }

    this.lastTestConfig = this.snapshotTestConfig();
    sound.playRescueChime();
    this.onHudDirty?.();
    return true;
  }

  public setGodMode(enabled: boolean): void {
    this.godMode = enabled;
    if (enabled && this.hearts < this.maxHearts && (this.phase === 'playing' || this.phase === 'finale_p1')) {
      this.hearts = this.maxHearts;
    }
    if (this.testMode) {
      this.lastTestConfig = this.snapshotTestConfig();
    }
    addPopup(
      this,
      this.player.x,
      this.player.y - 36,
      enabled ? '✦ 测试无敌已开启（免疫伤害）' : '测试无敌已关闭（恢复正常受击）',
      enabled ? '#ffd166' : '#e0fbfc',
      1.08
    );
    sound.playGraze();
    this.onHudDirty?.();
  }

  public toggleGodMode(): boolean {
    this.setGodMode(!this.godMode);
    return this.godMode;
  }

  public jumpToStageInTest(stageId: StageId): void {
    this.testMode = true;
    this.testStartStage = stageId;
    const targetWave = getWaveForTestStage(stageId);
    this.quickJudgeMode = false;
    this.maxWaves = 5;
    this.paused = false;
    this.testWorkbenchOpen = false;
    this.playerFrozenStatue = false;
    this.hearts = Math.max(this.hearts, this.maxHearts);
    this.victoryCurtainTimer = 0;
    this.victoryCurtainStage = 'title_in';
    if (!this.hasCustomTestBuild) {
      this.seedTestLoadoutForWave(targetWave);
    }
    this.beginWave(targetWave);
    this.lastTestConfig = this.snapshotTestConfig();
  }

  public defeatFinaleBossInTest(): boolean {
    if (!this.testMode || this.phase !== 'finale_p1') return false;
    this.finaleBoss.armorShells = 0;
    this.bossHp = 0;
    this.enterFinalePhase2();
    return true;
  }

  public enterVictoryCurtain(): void {
    this.shakeMag = 0;
    this.camKickX = 0;
    this.camKickY = 0;
    this.camZoomPunch = 0;
    this.loveRelayPulses = [];
    this.loveEmpowerTimer = 0;
    this.phase = 'victory';
    this.victoryCurtainTimer = 0;
    this.victoryCurtainStage = 'title_in';
    this.yarnShieldTimer = 0;
    this.popups = [];
    this.speechBubbles = [];
    this.enemies = [];
    this.enemyProjectiles = [];
    this.spawnTelegraphs = [];
    this.trail = [];
    this.herTrail = [];
    this.player = { x: 614, y: 426 };
    this.herWeavePos = { x: 666, y: 426 };
    this.playerIsMoving = false;
    sound.playMotif143('dawn');
    this.onHudDirty?.();
  }

  public skipVictoryCurtainToEnd(): boolean {
    if (this.phase !== 'victory') return false;
    if (this.victoryCurtainStage === 'ended') return false;
    if (this.victoryCurtainTimer < 1.2) return false;
    this.victoryCurtainTimer = VICTORY_END_SCREEN_AT;
    this.victoryCurtainStage = 'ended';
    this.onHudDirty?.();
    return true;
  }

  private seedTestLoadoutForWave(targetWave: number): void {
    if (targetWave <= 1) return;
    const presetRelics: Array<[WeaveRelicId, AugmentTier]> =
      this.weapon === 'taut_fist'
        ? [
            ['spring_coil_fist', 'silver'],
            ['ember_thread', 'gold'],
            ['wall_breaker_slam', 'prismatic'],
          ]
        : this.weapon === 'shuttle_needle'
        ? [
            ['five_needle_loom', 'silver'],
            ['volt_spool', 'gold'],
            ['barbed_recall', 'prismatic'],
          ]
        : [
            ['shepherd_cord', 'silver'],
            ['ember_thread', 'gold'],
            ['prism_canvas', 'prismatic'],
          ];

    const relicGoal = targetWave >= 6 ? 3 : targetWave >= 4 ? 2 : 1;
    for (let i = 0; i < relicGoal; i++) {
      const [rId, tier] = presetRelics[i];
      if (!this.relics.has(rId)) this.addRelic(rId, tier);
    }

    const companionOrder: CompanionId[] = ['match_girl', 'painter', 'shiba'];
    const compGoal = targetWave >= 6 ? 3 : targetWave >= 4 ? 2 : 1;
    for (let i = 0; i < compGoal; i++) {
      const cid = companionOrder[i];
      if (!this.knots.some((k) => k.companionId === cid)) {
        this.knots.push({
          uid: `test_${cid}_${i}`,
          companionId: cid,
          keepsakeId: null,
          stars: targetWave >= 6 ? 2 : 1,
          pulseTimer: 0,
          autoFireCd: 0.4,
        });
      }
    }
    this.driedFlowers = Math.max(this.driedFlowers, targetWave >= 6 ? 4 : targetWave >= 4 ? 3 : 2);
    if (targetWave >= 4) this.loveSeals.wo = true;
    if (targetWave >= 6) this.loveSeals.ai = true;
    this.recomputeDuos();
    syncFieldCompanions(this);
  }

  private resetRunState(
    quickMode: boolean,
    weapon: WeaponFormId | undefined,
    isTest: boolean,
    godMode: boolean
  ): void {
    sound.unlock();
    if (weapon) this.weapon = weapon;
    this.quickJudgeMode = quickMode;
    this.paused = false;
    this.testWorkbenchOpen = false;
    this.testMode = isTest;
    this.godMode = godMode;
    this.testKeepSenses = isTest;
    if (!isTest) {
      this.hasCustomTestBuild = false;
      this.lastTestConfig = null;
    }
    this.victoryCurtainTimer = 0;
    this.victoryCurtainStage = 'title_in';
    this.deathAnimTimer = 0;
    this.deathFallDustSpawned = false;
    this.deathLastEmberBeat = 0;
    this.defeatInputLockTimer = 0;
    this.defeatFadeInTimer = 0;
    this.maxWaves = quickMode ? 3 : 5;
    this.wave = 1;
    this.hearts = 3;
    this.maxHearts = 3;
    this.relics = new Set();
    this.relicTiers = new Map();
    this.activeDuos = [];
    this.draftStep = 'augment';
    this.giftCeremony = null;
    this.skipFarewell = null;
    this.pendingNextWaveShield = 0;
    this.nightMemoryBanner = null;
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
    this.perfectWeaveTimer = 0;
    this.fistSweetSpotTimer = 0;
    this.isChargingFist = false;
    this.fistChargeTime = 0;
    this.fistChargeFullNotified = false;
    this.fistAttackCd = 0;
    this.fistPunchAnimTimer = 0;
    this.fistPunchHeavy = false;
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
    this.finaleGatheredWitnesses = [];
    this.finaleBossShards = [];
    this.finaleBossCollapseTimer = 0;
    this.finaleIntroTimer = 0;
    this.finaleWeaveSettleTimer = 0;
    this.finaleLoveWordStage = 0;
    this.finaleHerDreamCd = 0;
    this.finaleSilenceStage = 0;
    this.herAwakenStep = 0;
    this.finaleUninstallThoughtStage = 0;
    this.finaleDecodeChimePlayed = false;
    this.finaleReturnSpeaker = null;
    this.finaleHeartNodes = [];
    this.loveSeals = createInitialLoveSeals();
    this.fieldCompanions = [];
    this.speechBubbles = [];
    this.companionBarkCd = 0;
    this.herWeavePos = { x: 640, y: 375 };
    this.herTrail = [];
    this.finaleSpringFlowers = [];
    this.finaleFlowersBrought = 0;
    this.starBeams = [];
    this.timeFreezePulses = [];
    this.impactLines = [];
    this.impactFlashTimer = 0;
    this.playerBankAngle = 0;
    this.playerSquash = 0;
    this.playerRecoilX = 0;
    this.playerRecoilY = 0;
    this.playerAfterimages = [];
    this.playerScarfTip = [];
    this.finaleBoss = createInitialFinaleBossState();
    this.shakeMag = 0;
    this.camKickX = 0;
    this.camKickY = 0;
    this.camZoomPunch = 0;
    this.fistJabStreak = 0;
    this.loveRelayPulses = [];
    this.loveEmpowerTimer = 0;
    for (const k of ALL_KEEPSAKE_IDS) this.activeCds[k] = 0;
    sound.setMuffled(false);
    sound.setCompanionLayers(0);
    sound.playMotif143('start');
  }

  public beginWave(waveNum: number): void {
    this.wave = waveNum;
    if (waveNum > 1) this.tutorialStep = 3;
    this.isFinale = waveNum > this.maxWaves;
    this.stage = getStageForWave(waveNum, this.maxWaves, this.quickJudgeMode);
    this.hazards = createInitialHazardState(this.stage, () => this.nextEntityId++);
    this.waveDuration = this.isFinale ? 38 : this.quickJudgeMode ? 42 : 46;
    this.waveTimer = this.waveDuration;
    this.waveElapsed = 0;
    this.deathAnimTimer = 0;
    this.deathFallDustSpawned = false;
    this.deathLastEmberBeat = 0;
    this.defeatInputLockTimer = 0;
    this.defeatFadeInTimer = 0;
    this.watchFreezeCd = 0;
    this.hitstopCooldown = 0;
    this.stagePortal = {
      active: false,
      x: 640,
      y: 215,
      radius: 42,
      openAnim: 0,
      targetLabel: '',
    };
    const stageCfg = getWaveBalanceConfig(waveNum, this.stage.id);
    const scaledRegular = this.isFinale
      ? 999
      : Math.max(
          stageCfg.initialEnemies + 4,
          Math.round(stageCfg.totalSpawnBudget * (this.quickJudgeMode ? 0.82 : 1.0))
        );
    this.remainingSpawns = scaledRegular;
    const bossCountInStage =
      (this.stage.miniBossKind ? 1 : 0) + (this.stage.secondMiniBossKind ? 1 : 0);
    this.stageTotalBudget = scaledRegular + (this.isFinale ? 0 : bossCountInStage);
    this.player = { x: 640, y: 505 };
    this.playerAngle = -Math.PI / 2;
    this.playerVel = { x: 0, y: -1 };
    this.playerIsMoving = false;
    this.trail = this.usesScarf ? [getPlayerSpoolAnchor(this.player, this.playerVel)] : [];
    this.skateTracks = [];
    this.flyingThreads = [];
    this.flyingFlowers = [];
    this.spawnTelegraphs = [];
    this.shockwaves = [];
    this.meleeArcs = [];
    this.lightningBolts = [];
    this.starBeams = [];
    this.timeFreezePulses = [];
    this.impactLines = [];
    this.impactFlashTimer = 0;
    this.playerBankAngle = 0;
    this.playerSquash = 0;
    this.playerRecoilX = 0;
    this.playerRecoilY = 0;
    this.playerAfterimages = [];
    this.playerScarfTip = [
      { x: this.player.x, y: this.player.y + 8 },
      { x: this.player.x, y: this.player.y + 15 },
      { x: this.player.x, y: this.player.y + 22 },
      { x: this.player.x, y: this.player.y + 28 },
    ];
    this.tetheredNeedles = [];
    this.threadSlashes = [];
    this.delayedEchoes = [];
    this.yarnShieldTimer = this.pendingNextWaveShield;
    this.pendingNextWaveShield = 0;
    this.yarnShieldCd = 0;
    this.nightMemoryBanner = this.stage.nightMemoryTape
      ? { text: this.stage.nightMemoryTape, timer: 4.1, maxTimer: 4.1 }
      : null;
    this.weaveSlideCd = 0;
    this.weaveSlideMaxCd = 2.2;
    this.weaveSlideDashTimer = 0;
    this.loopFlowTimer = 0;
    this.perfectWeaveTimer = 0;
    this.fistSweetSpotTimer = 0;
    this.isChargingFist = false;
    this.fistChargeTime = 0;
    this.fistChargeFullNotified = false;
    this.fistAttackCd = 0;
    this.fistPunchAnimTimer = 0;
    this.fistPunchHeavy = false;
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
    this.speechBubbles = [];
    this.rescuedQueue = [];
    this.companionBarkCd = 1.5;
    this.finaleIntroTimer = 0;
    this.finaleBossCollapseTimer = 0;
    this.finaleBossShards = [];
    this.finaleGatheredWitnesses = [];
    this.finaleHerDreamCd = 0;
    syncFieldCompanions(this);
    for (let i = 0; i < this.fieldCompanions.length; i++) {
      const a = this.fieldCompanions[i];
      if (this.isFinale) {
        const spread =
          this.fieldCompanions.length === 1
            ? 0
            : (i / (this.fieldCompanions.length - 1) - 0.5) * 1.18;
        const rimAng = Math.PI / 2 + spread;
        a.x = 640 + Math.cos(rimAng) * 440;
        a.y = 365 + Math.sin(rimAng) * 232;
        a.mood = 'summit';
      } else {
        a.x = this.player.x + (i - (this.fieldCompanions.length - 1) * 0.5) * 46;
        a.y = this.player.y + 52;
        a.mood = 'escort';
      }
      a.hopTimer = 0.65;
    }
    this.yarnBrokenTimer = 0;
    this.yarnCutImmunityTimer = 0;
    this.tempLengthBonus = 0;
    this.tempLengthTimer = 0;
    this.shakeMag = 0;
    this.camKickX = 0;
    this.camKickY = 0;
    this.camZoomPunch = 0;
    this.fistJabStreak = 0;
    this.loveRelayPulses = [];
    this.loveEmpowerTimer = 0;
    this.cancelDashCharge();
    this.chargeDashTimer = 0;
    this.chargeRamHitIds.clear();
    this.villagerSpawnedInWave = 0;
    this.miniBossSpawnedInWave = false;
    this.secondMiniBossSpawnedInWave = false;
    this.flowerEliteSpawnedInWave = false;
    this.spawnAccum = 0;

    if (this.isFinale) {
      this.phase = 'finale_p1';
      this.herPos = { x: 640, y: 404 };
      this.player = { x: 640, y: 534 };
      this.herWarmth = 100;
      this.bossMaxHp = this.quickJudgeMode ? 4400 : 5800;
      this.bossHp = this.bossMaxHp;
      this.finaleBoss = createInitialFinaleBossState();
      this.finaleBoss.actionTimer = 2.6;
      this.finaleBoss.actionDuration = 2.6;
      this.finaleIntroTimer = 2.4;
      this.campfires = [];
      for (let i = 0; i < 4; i++) this.queueEnemySpawn();
      addPopup(
        this,
        640,
        245,
        '终夜 · 山顶星穹天文台',
        '#ffd166',
        1.34,
        '她就在星盘中央沉睡 · 迎风挡寒潮，点亮三镜击碎永冬圣像'
      );
      this.pushSystemLog(
        '[抵达山顶 · 0.0 km] 星盘中央检测到熟悉的体温 · 永冬时钟圣像苏醒',
        '> 她就在身后沉睡。站稳了——替她把这阵永冬挡下来。',
        'love'
      );
      pushSpeechBubble(this, {
        anchorKind: 'her',
        speaker: '沉睡的她',
        text: '……143……外面的雪好大……',
        accentColor: '#ff8fa3',
        tone: 'love',
        duration: 4.0,
        priority: 4,
      });
      pushSpeechBubble(this, {
        anchorKind: 'player',
        speaker: 'UNIT-143',
        text: '我到了。这一次，换我挡在你身前。',
        accentColor: '#ffd166',
        tone: 'love',
        duration: 3.2,
        priority: 3,
      });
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
        this.remainingSpawns = Math.max(0, this.remainingSpawns - 3);
      } else {
        this.spawnVillager();
        const cfg = getWaveBalanceConfig(waveNum, this.stage.id);
        for (let i = 0; i < cfg.initialEnemies; i++) {
          if (this.remainingSpawns > 0) this.queueEnemySpawn();
        }
        addPopup(this, 640, 210, `${this.stage.subtitle} · ${this.stage.name}`, '#ffd166', 1.24, this.stage.mechanicHint);
        if (this.stage.id === 'blizzard_ridge') {
          pushSpeechBubble(this, {
            anchorKind: 'player',
            speaker: 'UNIT-143',
            text: '正北三百米检测到她的心跳……快到山顶了。',
            accentColor: '#ff5d8f',
            tone: 'love',
            duration: 3.5,
            priority: 3,
          });
        } else if (this.giftedHistory.some((g) => g.wave === waveNum - 1)) {
          pushSpeechBubble(this, {
            anchorKind: 'player',
            speaker: 'UNIT-143',
            text: '少了一件零件，可怀里的红线比昨夜更长了。',
            accentColor: '#ffd166',
            tone: 'love',
            duration: 3.2,
            priority: 2,
          });
        }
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
    sound.setCompanionLayers(this.knots.length);
    this.syncMusicDirector(true);
  }

  public getMusicSceneSnapshot(): MusicSceneSnapshot {
    const hasActiveMiniBoss = this.enemies.some((e) => e.isMiniBoss && e.hp > 0);
    const uninstallRatio =
      this.finaleUninstallRequired > 0
        ? Math.max(0, Math.min(1, this.finaleUninstallHold / this.finaleUninstallRequired))
        : 0;
    return {
      phase: this.phase,
      stageId: this.stage.id,
      wave: this.wave,
      quickJudgeMode: this.quickJudgeMode,
      hasActiveMiniBoss,
      stagePortalActive: this.stagePortal.active,
      draftStep: this.draftStep,
      finaleBossPhase: this.finaleBoss.phase,
      finaleP2Sub: this.finaleP2Sub,
      finaleUninstallRatio: uninstallRatio,
      finaleP3Sub: this.finaleP3Sub,
      victoryCurtainStage: this.victoryCurtainStage,
      musicboxActive: this.hasSenseActive('musicbox'),
      playerHearts: this.hearts,
      maxHearts: this.maxHearts,
    };
  }

  private lastMusicSig = '';

  public syncMusicDirector(force = false): void {
    const snap = this.getMusicSceneSnapshot();
    const holdBucket =
      snap.phase === 'finale_p2_knot' && snap.finaleP2Sub === 'await_uninstall_hold'
        ? Math.round(snap.finaleUninstallRatio * 20)
        : 0;
    const sig = `${snap.phase}|${snap.stageId}|${snap.wave}|${snap.hasActiveMiniBoss ? 1 : 0}|${snap.stagePortalActive ? 1 : 0}|${snap.draftStep}|${snap.finaleBossPhase}|${snap.finaleP2Sub}|${holdBucket}|${snap.finaleP3Sub}|${snap.victoryCurtainStage}|${snap.musicboxActive ? 1 : 0}`;
    if (!force && sig === this.lastMusicSig) return;
    this.lastMusicSig = sig;
    sound.syncMusicState(snap);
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
    if (this.paused || this.testWorkbenchOpen) return;
    if (this.phase === 'draft' && (this.draftStep === 'gift_ceremony' || this.draftStep === 'skip_farewell')) {
      this.finishDraftCeremonyNow();
      return;
    }
    if (this.phase === 'finale_p2_knot') {
      this.isConfirmHeld = true;
      if (this.finaleP2Sub === 'silence_shutdown' && this.finaleSilenceTimer >= 2.4) {
        beginFinalePhase3Return(this);
      }
      return;
    }
    if (this.phase === 'finale_p3_heart') {
      nudgeFinalePhase3Advance(this);
      return;
    }
    if (this.phase === 'victory') {
      this.skipVictoryCurtainToEnd();
      return;
    }
    if (this.phase !== 'playing' && this.phase !== 'finale_p1') return;
    if (this.playerFrozenStatue) return;

    this.primaryMouseDown = true;

    if (this.weapon === 'loop_scarf') {
      const res = triggerLoopWeaveSlide(this);
      if (res) {
        this.primaryBufferTimer = 0;
        if (this.wave === 1) this.hasDashedInWave1 = true;
      } else {
        // 织步冷却尾声 0.12s 输入缓冲，避免急战时轻微早按被吞
        this.primaryBufferTimer = 0.12;
      }
      return;
    }

    if (this.weapon === 'taut_fist') {
      if (this.fistAttackCd <= 0) {
        this.primaryBufferTimer = 0;
        this.isChargingFist = true;
        this.fistChargeTime = 0;
        this.fistChargeFullNotified = false;
        this.fistSweetSpotTimer = 0;
        this.updateFistAimDirection();
      } else {
        // 冷却中按下左键：记录 0.14s 快拳缓冲；若持续按住，冷却归零瞬间自动衔接拉弦蓄力！
        this.primaryBufferTimer = 0.14;
      }
      return;
    }
    if (this.weapon === 'shuttle_needle') {
      if (this.needleFireCd <= 0) {
        this.primaryBufferTimer = 0;
        this.needleFireCd = 0.16;
        fireShuttleNeedle(this);
      } else {
        this.primaryBufferTimer = 0.14;
      }
    }
  }

  public handlePrimaryMouseUp(): void {
    this.primaryMouseDown = false;
    this.isConfirmHeld = false;
    if (this.weapon === 'taut_fist' && this.isChargingFist) {
      const held = this.fistChargeTime;
      const ratio = this.fistChargeRatio;
      const isSweetSpot = this.fistSweetSpotTimer > 0 && ratio >= 0.99;
      this.isChargingFist = false;
      this.fistChargeTime = 0;
      this.fistChargeFullNotified = false;
      this.fistSweetSpotTimer = 0;
      this.primaryBufferTimer = 0;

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
          resolveTautFistHeavySlam(this, Math.max(0.25, ratio), false, isSweetSpot);
        }
      }
    }
  }

  /**
   * 鼠标右键分流（Spec 019）：彻底移除旧右键时停，统一触发武器专属右键技！
   * - 织环围巾：右键【闪电封口】（原 E 技能）
   * - 绷弦红拳：右键【闪现雷拳】（原 E 技能）
   * - 飞梭织针：右键【一键猛扯收线】（雷切冷却就绪时自动附带雷切超载收割！）
   */
  public handleSecondaryMouseDown(): void {
    if (this.paused || this.testWorkbenchOpen) return;
    if (this.phase !== 'playing' && this.phase !== 'finale_p1') return;
    if (this.playerFrozenStatue) return;

    if (this.weapon === 'shuttle_needle') {
      const triggered = this.triggerLightningClose();
      if (!triggered && this.tetheredNeedles.length > 0) {
        recallShuttleNeedles(this, false);
      }
      return;
    }

    const ok = this.triggerLightningClose();
    if (!ok && this.weapon === 'loop_scarf' && this.activeCds.pen <= 0 && this.trail.length < 5 && this.yarnBrokenTimer <= 0) {
      addPopup(this, this.player.x, this.player.y - 30, '先滑出一段红线再右键封口', '#ffd166', 0.92);
    }
  }

  public handleSecondaryMouseUp(): void {
    this.mouseRightDown = false;
  }

  /**
   * 织环围巾专属博弈【完美织闪】：在弹幕/冲锋/Boss贴脸攻击或终局震波临身瞬间滑闪/轻跃擦过，
   * 获得 2.8s 金红电光态，下一次闭合环无视 Boss 正面格挡且 +1 破甲，直接反切破架势！
   */
  public checkPerfectWeaveDodge(): boolean {
    if (this.weapon !== 'loop_scarf') return false;
    if (this.phase !== 'playing' && this.phase !== 'finale_p1') return false;
    if (this.perfectWeaveTimer >= 2.4) return false;

    const nearProjectile = this.enemyProjectiles.some(
      (ep) => !ep.reflected && dist(ep, this.player) <= ep.radius + 78
    );
    const nearEnemyThreat = this.enemies.some((e) => {
      if (e.hp <= 0 || e.submerged || (e.flippedTimer ?? 0) > 0) return false;
      const d = dist(e, this.player);
      if (e.isMiniBoss && d <= e.radius + 88) return true;
      const isLunging =
        e.chargeTimer <= 0.25 ||
        (e.lungeTelegraph ?? 0) > 0.35 ||
        e.kind === 'ice_skater_wraith';
      if (isLunging && d <= e.radius + 84) return true;
      return d <= e.radius + 54;
    });
    const nearFinaleThreat =
      this.hazards.delayedBombs.some(
        (b) => b.timer <= 0.5 && dist(this.player, b) <= b.radius + 36
      ) ||
      (this.phase === 'finale_p1' &&
        (this.finaleBoss.shockRings.some((sr) => Math.abs(dist(this.player, sr) - sr.radius) <= 44) ||
          this.finaleBoss.meteorWarns.some(
            (m) => m.timer <= 0.5 && dist(this.player, m) <= m.radius + 36
          )));

    if (!nearProjectile && !nearEnemyThreat && !nearFinaleThreat) return false;

    this.perfectWeaveTimer = 2.8;
    sound.playChargeFull();
    pushShockwave(this, {
      x: this.player.x,
      y: this.player.y,
      radius: 12,
      maxRadius: 72,
      color: '#ffd166',
      life: 0.28,
      maxLife: 0.28,
    });
    spawnStyledParticles(this.particles, 115, this.player.x, this.player.y, {
      color: '#ffd166',
      coreColor: '#ff4d6d',
      count: 12,
      speed: 195,
      size: 4.8,
      shape: 'spark',
    });
    addPopup(this, this.player.x, this.player.y - 34, '⚡ 完美织闪 · 下圈反切破势！', '#ffd166', 1.12);
    return true;
  }

  public triggerDash(): void {
    if (this.dashCd > 0 || this.playerFrozenStatue) return;
    if (this.wave === 1) this.hasDashedInWave1 = true;
    this.checkPerfectWeaveDodge();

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
    if (this.paused || this.testWorkbenchOpen) return;
    if (this.phase === 'draft' && (this.draftStep === 'gift_ceremony' || this.draftStep === 'skip_farewell')) {
      this.finishDraftCeremonyNow();
      return;
    }
    if (this.phase === 'finale_p2_knot') {
      this.isConfirmHeld = true;
      if (this.finaleP2Sub === 'silence_shutdown' && this.finaleSilenceTimer >= 2.4) {
        beginFinalePhase3Return(this);
      }
      return;
    }
    if (this.phase === 'finale_p3_heart') {
      nudgeFinalePhase3Advance(this);
      return;
    }
    if (this.phase === 'victory') {
      this.skipVictoryCurtainToEnd();
      return;
    }
    if (this.phase !== 'playing' && this.phase !== 'finale_p1') return;
    if (this.playerFrozenStatue) return;
    if (this.dashCd > 0 || this.chargeDashTimer > 0) {
      // 轻跃冷却尾声 0.12s 输入缓冲，避免连闪手感发涩
      if (!this.isChargeDashUnlocked) this.dashBufferTimer = 0.12;
      return;
    }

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
    this.primaryMouseDown = false;
    this.primaryBufferTimer = 0;
    this.dashBufferTimer = 0;
    this.isConfirmHeld = false;
    this.isChargingFist = false;
    this.fistChargeTime = 0;
    this.fistChargeFullNotified = false;
    this.fistSweetSpotTimer = 0;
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

  private isRunTerminated(): boolean {
    return this.phase === 'dying' || this.phase === 'gameover';
  }

  public update(rawDt: number): void {
    this.syncMusicDirector();
    const safeRawDt = Number.isFinite(rawDt) ? Math.max(0, Math.min(0.1, rawDt)) : 0;
    this.shakeMag = Math.max(0, this.shakeMag - safeRawDt * 36);
    const camDamp = Math.exp(-18 * safeRawDt);
    this.camKickX *= camDamp;
    this.camKickY *= camDamp;
    this.camZoomPunch *= Math.exp(-15 * safeRawDt);
    if (Math.abs(this.camKickX) < 0.05) this.camKickX = 0;
    if (Math.abs(this.camKickY) < 0.05) this.camKickY = 0;
    if (this.camZoomPunch < 0.0004) this.camZoomPunch = 0;
    if (this.paused || this.testWorkbenchOpen) return;
    this.compactLifeList(this.systemLogs, safeRawDt);

    // 篝火割爱剥离演出 / 旅人温柔告别剧场（留在当前熟悉的雪地舞台演完感官变化再切下一夜！）
    if (this.phase === 'draft') {
      if (this.draftStep === 'gift_ceremony' && this.giftCeremony) {
        this.giftCeremony.elapsed += safeRawDt;
        this.updateVfxOnly(safeRawDt);
        if (this.giftCeremony.elapsed >= this.giftCeremony.duration) {
          this.finishDraftCeremonyNow();
        }
      } else if (this.draftStep === 'skip_farewell' && this.skipFarewell) {
        this.skipFarewell.elapsed += safeRawDt;
        this.updateVfxOnly(safeRawDt);
        if (this.skipFarewell.elapsed >= this.skipFarewell.duration) {
          this.finishDraftCeremonyNow();
        }
      }
      return;
    }

    // 全屏破晓电影落幕：游戏标题浮现 → 缓缓逐渐消失 → 游戏结束谢幕（持续飘舞星尘花瓣）
    if (this.phase === 'victory') {
      this.victoryCurtainTimer += safeRawDt;
      const nextStage: VictoryCurtainStage =
        this.victoryCurtainTimer >= VICTORY_END_SCREEN_AT
          ? 'ended'
          : this.victoryCurtainTimer >= VICTORY_TITLE_FADE_START
          ? 'title_out'
          : 'title_in';
      if (nextStage !== this.victoryCurtainStage) {
        this.victoryCurtainStage = nextStage;
        this.onHudDirty?.();
      }
      for (const w of this.finaleGatheredWitnesses) {
        w.cheerPhase += safeRawDt * 3.8;
      }
      if (Math.random() < safeRawDt * 9) {
        spawnStyledParticles(this.particles, 160, Math.random() * 1280, -10, {
          color: Math.random() < 0.45 ? '#ffd166' : '#ff9ebb',
          coreColor: '#fff8e7',
          count: 1,
          speed: 36,
          size: 3.4,
          shape: 'ember',
          dirAngle: Math.PI * 0.56,
          spread: 0.42,
          gravity: 14,
          lifeMin: 3.2,
          lifeMax: 5.5,
        });
      }
      this.updateVfxOnly(safeRawDt);
      return;
    }

    // 战败休眠画面：推进防误触输入锁与幕布淡入计时
    if (this.phase === 'gameover') {
      if (this.defeatInputLockTimer > 0) {
        this.defeatInputLockTimer = Math.max(0, this.defeatInputLockTimer - safeRawDt);
      }
      if (this.defeatFadeInTimer > 0) {
        this.defeatFadeInTimer = Math.max(0, this.defeatFadeInTimer - safeRawDt);
      }
      return;
    }

    // 人物心灯熄灭死亡演出（1.65s：击停颤动 → 倒地雪雾 → 胸口两声余搏熄灭 → 柔和转入战败画卷）
    if (this.phase === 'dying') {
      this.updateDyingSequence(safeRawDt);
      return;
    }

    if (
      this.phase !== 'playing' &&
      this.phase !== 'finale_p1' &&
      this.phase !== 'finale_p2_knot' &&
      this.phase !== 'finale_p3_heart'
    ) {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= safeRawDt;
      return;
    }

    const dt = Math.min(0.05, safeRawDt);

    if (this.invulnTimer > 0) this.invulnTimer -= safeRawDt;
    if (this.hitstopCooldown > 0) this.hitstopCooldown = Math.max(0, this.hitstopCooldown - safeRawDt);
    if (this.watchFreezeCd > 0) this.watchFreezeCd = Math.max(0, this.watchFreezeCd - safeRawDt);
    if (this.dashTimer > 0) this.dashTimer -= safeRawDt;
    if (this.weaveSlideCd > 0) this.weaveSlideCd = Math.max(0, this.weaveSlideCd - safeRawDt);
    if (this.weaveSlideDashTimer > 0) this.weaveSlideDashTimer = Math.max(0, this.weaveSlideDashTimer - safeRawDt);
    if (this.loopFlowTimer > 0) this.loopFlowTimer = Math.max(0, this.loopFlowTimer - dt);
    if (this.perfectWeaveTimer > 0) this.perfectWeaveTimer = Math.max(0, this.perfectWeaveTimer - safeRawDt);
    if (this.fistSweetSpotTimer > 0) this.fistSweetSpotTimer = Math.max(0, this.fistSweetSpotTimer - safeRawDt);
    if (this.shuttleFullPinFlash > 0) this.shuttleFullPinFlash = Math.max(0, this.shuttleFullPinFlash - safeRawDt);
    if (this.yarnShieldTimer > 0) this.yarnShieldTimer = Math.max(0, this.yarnShieldTimer - safeRawDt);
    if (this.yarnShieldCd > 0) this.yarnShieldCd = Math.max(0, this.yarnShieldCd - safeRawDt);
    if (this.fistAttackCd > 0) this.fistAttackCd = Math.max(0, this.fistAttackCd - safeRawDt);
    if (this.fistPunchAnimTimer > 0) {
      this.fistPunchAnimTimer = Math.max(0, this.fistPunchAnimTimer - safeRawDt);
    }
    if (this.needleFireCd > 0) this.needleFireCd = Math.max(0, this.needleFireCd - safeRawDt);
    if (this.primaryBufferTimer > 0) {
      this.primaryBufferTimer = Math.max(0, this.primaryBufferTimer - safeRawDt);
    }
    if (this.dashBufferTimer > 0) {
      this.dashBufferTimer = Math.max(0, this.dashBufferTimer - safeRawDt);
    }

    // 动作输入缓冲与长按无缝衔接（消除三武器在冷却尾声与顿帧后按了没反应/吞蓄力的发涩体感）
    if ((this.phase === 'playing' || this.phase === 'finale_p1') && !this.playerFrozenStatue) {
      if (this.weapon === 'taut_fist' && this.fistAttackCd <= 0 && !this.isChargingFist) {
        if (this.primaryMouseDown) {
          this.primaryBufferTimer = 0;
          this.isChargingFist = true;
          this.fistChargeTime = 0;
          this.fistChargeFullNotified = false;
          this.fistSweetSpotTimer = 0;
          this.updateFistAimDirection();
        } else if (this.primaryBufferTimer > 0) {
          this.primaryBufferTimer = 0;
          this.fistAttackCd = 0.25;
          resolveTautFistJab(this);
        }
      } else if (this.weapon === 'shuttle_needle' && this.needleFireCd <= 0) {
        if (this.primaryBufferTimer > 0) {
          this.primaryBufferTimer = 0;
          this.needleFireCd = 0.16;
          fireShuttleNeedle(this);
        } else if (
          this.primaryMouseDown &&
          this.tetheredNeedles.length < getMaxShuttlePins(this)
        ) {
          this.needleFireCd = 0.16;
          fireShuttleNeedle(this);
        }
      } else if (this.weapon === 'loop_scarf' && this.primaryBufferTimer > 0 && this.weaveSlideCd <= 0) {
        this.primaryBufferTimer = 0;
        const res = triggerLoopWeaveSlide(this);
        if (res && this.wave === 1) this.hasDashedInWave1 = true;
      }
    }

    if (this.isChargingFist) {
      if (
        this.weapon !== 'taut_fist' ||
        this.playerFrozenStatue ||
        (this.phase !== 'playing' && this.phase !== 'finale_p1')
      ) {
        this.isChargingFist = false;
        this.fistChargeTime = 0;
        this.fistChargeFullNotified = false;
        this.fistSweetSpotTimer = 0;
      } else {
        this.fistChargeTime += safeRawDt;
        this.updateFistAimDirection();
        if (this.fistChargeRatio >= 1 && !this.fistChargeFullNotified) {
          this.fistChargeFullNotified = true;
          this.fistSweetSpotTimer = 0.34;
          sound.playChargeFull();
          spawnParticles(this, this.player.x, this.player.y, '#ffd166', 10, 130, 4.2);
        }
      }
    }
    if (this.yarnCutImmunityTimer > 0) this.yarnCutImmunityTimer = Math.max(0, this.yarnCutImmunityTimer - safeRawDt);
    if (this.tempLengthTimer > 0) {
      this.tempLengthTimer -= dt;
      if (this.tempLengthTimer <= 0) this.tempLengthBonus = 0;
    }
    const cdRate =
      (this.hasSenseActive('watch') ? 1.12 : 1.0) *
      (this.hazards.gearHasteTimer > 0 ? 1.75 : 1.0) *
      (this.hazards.pendulum.midnightMode ? 1.28 : 1.0);
    for (const k of ALL_KEEPSAKE_IDS) {
      if (this.activeCds[k] > 0) this.activeCds[k] = Math.max(0, this.activeCds[k] - safeRawDt * cdRate);
    }
    if (this.chargeDashTimer > 0) {
      this.chargeDashTimer = Math.max(0, this.chargeDashTimer - safeRawDt);
      if (this.chargeDashTimer === 0) {
        this.chargeRamHitIds.clear();
        const postmanMapKnot = this.knots.find(
          (k) => k.companionId === 'postman' && k.keepsakeId === 'map'
        );
        if (postmanMapKnot) {
          const starBonus = 1 + (postmanMapKnot.stars - 1) * 0.25;
          fireCrossStarBeam(this, this.player, Math.round(36 * starBonus), {
            dye: getCompanionDyeElement('postman'),
          });
          addPopup(this, this.player.x, this.player.y - 26, '星途急件 · 冲锋星轨！', '#ffd166', 1.05);
        }
      }
    }
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - safeRawDt * cdRate);
    if (
      this.dashBufferTimer > 0 &&
      this.dashCd <= 0 &&
      this.chargeDashTimer <= 0 &&
      !this.playerFrozenStatue &&
      (this.phase === 'playing' || this.phase === 'finale_p1')
    ) {
      this.dashBufferTimer = 0;
      this.triggerDash();
    }
    if (this.isChargingDash) {
      if (!this.isChargeDashUnlocked || this.playerFrozenStatue || this.dashCd > 0) this.cancelDashCharge();
      else {
        this.chargeTime += safeRawDt;
        this.updateChargeAimDirection();
        if (this.chargeRatio >= 1 && !this.chargeFullNotified) {
          this.chargeFullNotified = true;
          sound.playChargeFull();
          spawnParticles(this, this.player.x, this.player.y, '#ffd166', 12, 140, 4.5);
        }
      }
    }
    if (this.ghostSpeedTimer > 0) this.ghostSpeedTimer -= dt;
    if (this.loveEmpowerTimer > 0) this.loveEmpowerTimer = Math.max(0, this.loveEmpowerTimer - safeRawDt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.openingWhisperTimer > 0) this.openingWhisperTimer = Math.max(0, this.openingWhisperTimer - safeRawDt);
    if (this.nightMemoryBanner) {
      this.nightMemoryBanner.timer -= safeRawDt;
      if (this.nightMemoryBanner.timer <= 0) this.nightMemoryBanner = null;
    }

    // 终局第 3 幕（包含：旅人归还感官 → 玩家亲手滑行织就 <3 → ERROR <3 解码）
    if (this.phase === 'finale_p3_heart') {
      if (this.finaleP3Sub === 'player_weave_heart') {
        this.updatePlayerSkating(dt);
      }
      updateFinalePhase3Director(this, safeRawDt);
      updateNpcNarrative(this, safeRawDt);
      this.updateVfxOnly(safeRawDt);
      return;
    }

    // 终局第 2 幕（圣像崩解 → 冻短 → 沉重绕圈 → 长按 1.5s 卸载核心 → 4.4s 三幕关机与她苏醒）
    if (this.phase === 'finale_p2_knot') {
      updateFinalePhase2Director(this, safeRawDt, this.isConfirmHeld);
      if (this.finaleP2Sub === 'shrinking') {
        this.updatePlayerSkating(dt);
      }
      updateNpcNarrative(this, safeRawDt);
      this.updateVfxOnly(safeRawDt);
      return;
    }

    this.updateCampfires(dt);
    this.updatePlayerSkating(dt);
    updateStageHazards(this, dt);
    if (this.isRunTerminated()) return;
    this.updateFlyingThreads(dt);
    this.updateFlyingFlowers(dt);
    this.updateLoveRelayPulses(dt);
    this.updateIceCracks(dt);
    if (this.isRunTerminated()) return;
    this.updateSpawnTelegraphs(dt);
    updateAutonomousSystems(this, dt);
    updateEnemiesAndHazards(this, dt);
    if (this.isRunTerminated()) return;
    if (this.phase === 'finale_p1') {
      updateFinalePhase1Boss(this, dt);
      if (this.isRunTerminated()) return;
    }
    this.updateProjectilesAndZones(dt);
    updateNpcNarrative(this, dt);
    this.updateVfxOnly(safeRawDt);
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
    if (this.playerFrozenStatue) {
      this.playerIsMoving = false;
      return;
    }
    if (!Number.isFinite(this.player.x) || !Number.isFinite(this.player.y)) {
      this.player.x = 640;
      this.player.y = 505;
    }
    if (!Number.isFinite(this.playerAngle)) {
      this.playerAngle = -Math.PI / 2;
    }

    const prevX = this.player.x;
    const prevY = this.player.y;
    const prevAngle = this.playerAngle;
    const bounds = getStageBounds(this.stage);
    const baseSpeed = (this.hasSenseActive('musicbox') ? 288 : 256) * this.getCurrentSpeedMultiplier();

    // 分支 A：飞梭织针纯双摇杆操控（R2）——WASD/方向键 8 向冰面滑行，鼠标 100% 独立瞄准不吸人！
    // Spec 024 平衡收束：基础移速 0.86×、每钉出 1 枚牵线织针施加 4% 红线张力拖曳（上限 14%），并统一接入全图地形风雪物理
    if (this.isShuttleDualStick) {
      if (!Number.isFinite(this.shuttleMoveVel.x) || !Number.isFinite(this.shuttleMoveVel.y)) {
        this.shuttleMoveVel.x = 0;
        this.shuttleMoveVel.y = 0;
      }
      let kx = 0;
      let ky = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;

      const shuttleBaseFactor = 0.86;
      const tetherDrag = Math.min(0.14, this.tetheredNeedles.length * 0.04);
      let speed = baseSpeed * shuttleBaseFactor * (1 - tetherDrag);
      if (this.ghostSpeedTimer > 0) speed *= 1.32;
      if (this.iceSilkSlowTimer > 0) {
        this.iceSilkSlowTimer = Math.max(0, this.iceSilkSlowTimer - dt);
        speed *= 0.52;
      }

      const isShuttleDash = this.chargeDashTimer > 0 || this.dashTimer > 0;
      if (!isShuttleDash) {
        for (const sd of this.hazards.snowdrifts) {
          if (sd.cooldown <= 0 && dist(this.player, sd) < sd.radius) {
            speed *= 0.86;
            break;
          }
        }
      }
      for (const [la, lb] of getActiveLanternChains(this.hazards)) {
        if (distToSegment(this.player, la, lb) < 32) {
          speed *= 1.25;
          break;
        }
      }
      if (this.hazards.blizzard.intensity > 0.3 && !isPlayerWarmSheltered(this)) {
        speed *= 1 - 0.22 * this.hazards.blizzard.intensity;
      }

      const wind = sampleWindVectorAt(this, this.player);
      let windPushX = 0;
      let windPushY = 0;
      const windMag = Math.hypot(wind.x, wind.y);
      if (windMag > 0.05) {
        const wnX = wind.x / windMag;
        const wnY = wind.y / windMag;
        const moveDirX = kx !== 0 || ky !== 0 ? kx / (Math.hypot(kx, ky) || 1) : this.playerVel.x;
        const moveDirY = kx !== 0 || ky !== 0 ? ky / (Math.hypot(kx, ky) || 1) : this.playerVel.y;
        const align = moveDirX * wnX + moveDirY * wnY;
        speed *= align >= 0 ? 1 + 0.38 * align * Math.min(1, windMag) : 1 + 0.32 * align * Math.min(1, windMag);
        windPushX = wind.x * 68;
        windPushY = wind.y * 68;
      }

      if (this.chargeDashTimer > 0) {
        const rushSpd = speed * (1.95 + this.chargeDashPower * 0.65);
        this.shuttleMoveVel.x = this.playerVel.x * rushSpd;
        this.shuttleMoveVel.y = this.playerVel.y * rushSpd;
      } else if (this.dashTimer > 0) {
        const dashSpd = speed * 1.76;
        this.shuttleMoveVel.x = this.playerVel.x * dashSpd;
        this.shuttleMoveVel.y = this.playerVel.y * dashSpd;
      } else if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky) || 1;
        const targetVx = (kx / len) * speed;
        const targetVy = (ky / len) * speed;
        const blend = Math.min(1, 15 * dt);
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

      this.player.x = Math.max(
        bounds.minX,
        Math.min(bounds.maxX, this.player.x + (this.shuttleMoveVel.x + windPushX) * dt)
      );
      this.player.y = Math.max(
        bounds.minY,
        Math.min(bounds.maxY, this.player.y + (this.shuttleMoveVel.y + windPushY) * dt)
      );
      resolvePillarCollisions(this.player, 15, this.stage);
      if (this.phase === 'finale_p1') {
        const hdx = this.player.x - this.herPos.x;
        const hdy = this.player.y - this.herPos.y;
        const hd = Math.hypot(hdx, hdy);
        if (hd < 34) {
          const nx = hd > 0.01 ? hdx / hd : 0;
          const ny = hd > 0.01 ? hdy / hd : 1;
          this.player.x = this.herPos.x + nx * 34;
          this.player.y = this.herPos.y + ny * 34;
        }
      }

      const movedStep = Math.hypot(this.player.x - prevX, this.player.y - prevY);
      this.playerIsMoving = movedStep > 0.35;
      if (movedStep > 0.4) {
        this.playerAnimPhase += Math.max(4 * dt, movedStep * 0.14);
      }
      this.updateRobotFineMotion(dt, prevAngle, movedStep);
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

    const isActiveDash =
      this.weaveSlideDashTimer > 0 || this.chargeDashTimer > 0 || this.dashTimer > 0;
    const isMouseSteer = !isActiveDash && kx === 0 && ky === 0;
    let hoveringStopped = false;

    if (this.weaveSlideDashTimer > 0) {
      desiredAngle = this.weaveSlideAngle;
      this.playerAngle = this.weaveSlideAngle;
    } else if (kx !== 0 || ky !== 0) {
      desiredAngle = Math.atan2(ky, kx);
    } else if (!isActiveDash) {
      const dx = this.mousePos.x - this.player.x;
      const dy = this.mousePos.y - this.player.y;
      cursorDist = Number.isFinite(dx) && Number.isFinite(dy) ? Math.hypot(dx, dy) : 0;
      if (cursorDist <= HOVER_STOP_RADIUS) {
        // 鼠标悬停在角色附近时平稳停驻：锁住当前朝向，绝不原地打转或左右抖动！
        hoveringStopped = true;
      } else {
        desiredAngle = Math.atan2(dy, dx);
      }
    }

    const diff = hoveringStopped ? 0 : normalizeAngleDiff(desiredAngle, this.playerAngle);
    const lakeDriftFactor = this.stage.id === 'frozen_lake' ? 0.78 : 1.0;
    const diaryLost = !this.hasSenseActive('diary');
    const baseTurnSpeed =
      (this.chargeDashTimer > 0 ? 7.2 : diaryLost ? 11.2 : 28.5) * lakeDriftFactor;
    if (!hoveringStopped) {
      const maxStep = baseTurnSpeed * (Math.abs(diff) > 1.0 ? 1.35 : 1.0) * dt;
      if (Math.abs(diff) <= maxStep) this.playerAngle = desiredAngle;
      else this.playerAngle += Math.sign(diff) * maxStep;
    }

    // 卸载 [6] 羽毛日记本后的真实冰面甩尾漂移雪雾反馈
    if (!hoveringStopped && diaryLost && Math.abs(diff) > 0.35 && Math.random() < 0.45) {
      spawnParticles(this, this.player.x, this.player.y + 8, '#e0fbfc', 1, 85, 3.2);
    }

    this.playerVel.x = Math.cos(this.playerAngle);
    this.playerVel.y = Math.sin(this.playerAngle);

    let speed = baseSpeed;
    // 残心炽热 (<3 Overdrive)：当心灯 < 3 且朝未获救旅人滑去时，核心暖能加速奔赴！
    if (!hoveringStopped && this.hearts > 0 && this.hearts < 3 && this.phase === 'playing') {
      const rushingToVillager = this.villagers.some((v) => {
        if (v.saved || v.frozenLost) return false;
        const dx = v.x - this.player.x;
        const dy = v.y - this.player.y;
        const d = Math.hypot(dx, dy);
        if (d < 20 || d > 420) return false;
        return (dx / d) * this.playerVel.x + (dy / d) * this.playerVel.y > 0.38;
      });
      if (rushingToVillager) speed *= 1.1;
    }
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
      // 绷弦红拳拉弦蓄力：减速蓄势（超压发条拳缓和至 0.70×），首关更顺手但仍需走位！
      speed *= this.relics.has('spring_coil_fist') ? 0.7 : 0.52;
    } else if (this.isChargingDash && this.chargeTime >= this.chargeMinHold) {
      speed *= 0.56;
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
    if (!isActiveDash) {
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

    // 鼠标悬停减速与完全停驻（统一覆盖 playing / finale_p1 / finale_p2 / finale_p3）：
    // 进入 58px 线性平缓刹车并钳制步长绝不过冲，进入 14px 彻底停稳，告别绕光标无限转圈！
    if (isMouseSteer) {
      if (hoveringStopped) {
        speed = 0;
      } else if (cursorDist < HOVER_BRAKE_RADIUS) {
        const brakeT = (cursorDist - HOVER_STOP_RADIUS) / (HOVER_BRAKE_RADIUS - HOVER_STOP_RADIUS);
        speed *= Math.max(0.06, brakeT);
        if (Math.abs(diff) > 0.9) speed *= 0.65;
        const maxNoOvershoot = (cursorDist - HOVER_STOP_RADIUS + 1.5) / Math.max(dt, 0.008);
        if (speed > maxNoOvershoot) speed = Math.max(0, maxNoOvershoot);
      }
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
    // 山顶天文台 P1/P2 缩线期：与沉睡的她保持 34px 温柔身位，替她挡风但不踩叠在她的立绘上！
    if (this.phase === 'finale_p1' || (this.phase === 'finale_p2_knot' && this.finaleP2Sub === 'shrinking')) {
      const hdx = this.player.x - this.herPos.x;
      const hdy = this.player.y - this.herPos.y;
      const hd = Math.hypot(hdx, hdy);
      if (hd < 34) {
        const nx = hd > 0.01 ? hdx / hd : 0;
        const ny = hd > 0.01 ? hdy / hd : 1;
        this.player.x = this.herPos.x + nx * 34;
        this.player.y = this.herPos.y + ny * 34;
      }
    }

    const movedStep = Math.hypot(this.player.x - prevX, this.player.y - prevY);
    this.playerIsMoving = movedStep > 0.35;
    if (movedStep > 0.4) {
      this.playerAnimPhase += Math.max(4 * dt, movedStep * 0.14);
    }
    this.updateRobotFineMotion(dt, prevAngle, movedStep);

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
    if (
      this.phase === 'dying' ||
      this.phase === 'gameover' ||
      this.phase === 'victory' ||
      this.phase === 'finale_p2_knot' ||
      this.phase === 'finale_p3_heart'
    ) {
      return;
    }

    // 测试模式无敌开关：免疫一切伤害与失温反噬，绝不扣心也不消耗织绒护盾
    if (this.godMode) {
      if (this.invulnTimer <= 0) {
        this.invulnTimer = 0.35;
        pushShockwave(this, {
          x: this.player.x,
          y: this.player.y,
          radius: 14,
          maxRadius: 68,
          color: '#ffd166',
          life: 0.28,
          maxLife: 0.28,
        });
        addPopup(this, this.player.x, this.player.y - 32, '✦ 无敌免疫', '#ffd166', 0.96);
      }
      return;
    }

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
      sound.playArmorShatter();
      this.triggerPlayerRecoil(-this.playerVel.x * 8, -this.playerVel.y * 8, -0.22);
      this.triggerImpactFlash('#ffd166', 0.24);
      spawnStyledParticles(this.particles, 160, this.player.x, this.player.y, {
        color: '#ffd166',
        coreColor: '#ffffff',
        count: 22,
        speed: 260,
        size: 6.2,
        shape: 'shard',
      });
      this.shakeMag = Math.max(this.shakeMag, 6.0);
      addPopup(
        this,
        this.player.x,
        this.player.y - 34,
        thornRank >= 3
          ? '✦ 护盾反震！免伤 1 心'
          : thornRank > 0
          ? '✦ 荆棘盾抵挡！免伤 1 心'
          : '✦ 织绒护盾抵挡！免伤 1 心',
        '#ffd166',
        1.26,
        '护盾已耗尽'
      );
      this.onHudDirty?.();
      return;
    }

    this.hearts--;
    this.invulnTimer = 0.95;
    this.cancelDashCharge();
    for (const foe of this.enemies) {
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 195) {
        const kb = foe.isMiniBoss ? 120 : 320;
        foe.vx += (dx / d) * kb;
        foe.vy += (dy / d) * kb;
      }
    }
    sound.playSnapBreak(true);
    this.triggerPlayerRecoil(-this.playerVel.x * 11, -this.playerVel.y * 11, -0.28);
    this.triggerImpactFlash('#e84855', 0.26);
    pushShockwave(this, {
      x: this.player.x,
      y: this.player.y,
      radius: 14,
      maxRadius: 96,
      color: '#e84855',
      life: 0.34,
      maxLife: 0.34,
    });
    spawnStyledParticles(this.particles, 160, this.player.x, this.player.y, {
      color: '#e84855',
      coreColor: '#ffd166',
      count: 22,
      speed: 270,
      size: 6.2,
      shape: 'spark',
    });

    if (this.hearts <= 0) {
      this.enterDyingSequence();
      return;
    } else {
      this.shakeMag = 10;
      addPopup(this, this.player.x, this.player.y - 30, '♥ -1 心灯受损！', '#ff4d6d', 1.32, `剩余 ${this.hearts}/${this.maxHearts}`);
      if (this.hearts < 3) {
        unlockLoveSeal(this, 'wo');
        this.pushSystemLog(
          `[ERR: < 3] 核心完整度低于阈值 (${this.hearts}/3) · 自保协议异常发热`,
          '> 覆写：残缺也没关系，怀里的红围巾反而烧得更暖了。',
          'love'
        );
        pushSpeechBubble(this, {
          anchorKind: 'player',
          speaker: 'UNIT-143',
          text: `心灯只剩 ${this.hearts} 格，可怀里反而更烫了。`,
          accentColor: '#ff5d8f',
          tone: 'love',
          duration: 2.6,
          priority: 2,
        });
      }
      triggerCompanionWorryReaction(this);
    }
    this.onHudDirty?.();
  }

  /**
   * 人物最后一格心灯熄灭后的 1.65s 死亡演出：
   * 1) 0.00–0.08s 致命击停 + 绯红火星与线屑迸溅
   * 2) 0.08–0.44s 失衡后滑、发条反转停摆、倾斜倒地并激起雪雾环
   * 3) 0.56–1.65s 胸口心灯两声余搏渐暗、全场寒潮减速、柔和深靛幕布切入「心灯暂熄」画卷
   */
  public enterDyingSequence(): void {
    this.hearts = 0;
    this.phase = 'dying';
    this.deathAnimTimer = 0;
    this.deathFallDustSpawned = false;
    this.deathLastEmberBeat = 0;
    this.deathFallSide = this.playerVel.x < -0.15 ? -1 : 1;
    this.cancelDashCharge();
    this.dashTimer = 0;
    this.chargeDashTimer = 0;
    this.weaveSlideDashTimer = 0;
    this.invulnTimer = 0;
    this.mouseRightDown = false;
    this.isConfirmHeld = false;
    this.keys.clear();
    this.tetheredNeedles = [];
    this.shuttleMoveVel = { x: 0, y: 0 };
    this.playerIsMoving = false;
    this.hitstopTimer = 0.08;
    this.shakeMag = 11;
    this.triggerImpactFlash('#e84855', 0.34);
    this.triggerPlayerRecoil(-this.playerVel.x * 13, -this.playerVel.y * 13, -0.3);
    this.triggerCameraPunch(-this.playerVel.x, -this.playerVel.y, 10, 0.032);

    sound.playPlayerDeath();
    pushShockwave(this, {
      x: this.player.x,
      y: this.player.y,
      radius: 16,
      maxRadius: 145,
      color: '#e84855',
      life: 0.52,
      maxLife: 0.52,
    });
    spawnStyledParticles(this.particles, 140, this.player.x, this.player.y, {
      color: '#ff4d6d',
      coreColor: '#ffd166',
      count: 26,
      speed: 245,
      size: 6.0,
      shape: 'spark',
      lifeMin: 0.42,
      lifeMax: 0.85,
    });
    spawnStyledParticles(this.particles, 140, this.player.x, this.player.y - 4, {
      color: '#c98a3a',
      coreColor: '#fff3b0',
      count: 10,
      speed: 175,
      size: 4.5,
      shape: 'shard',
      lifeMin: 0.45,
      lifeMax: 0.9,
    });
    addPopup(this, this.player.x, this.player.y - 34, '心灯燃尽…', '#ff8fa3', 1.18);
    this.onHudDirty?.();
  }

  private updateDyingSequence(dt: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    const stepDt = Math.min(0.05, dt);
    this.deathAnimTimer += stepDt;
    const progress = Math.min(1, this.deathAnimTimer / Math.max(0.1, this.deathAnimDuration));

    // 倒地前 0.38s 的短暂惯性后滑与发条反转松弛
    if (this.deathAnimTimer < 0.38) {
      const slideFactor = Math.max(0, 1 - this.deathAnimTimer / 0.38);
      const slideSpd = 105 * slideFactor * slideFactor;
      const bounds = getStageBounds(this.stage);
      const nx = Number.isFinite(this.playerVel.x) ? this.playerVel.x : 0;
      const ny = Number.isFinite(this.playerVel.y) ? this.playerVel.y : -1;
      this.player.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.player.x - nx * slideSpd * stepDt));
      this.player.y = Math.max(bounds.minY, Math.min(bounds.maxY, this.player.y - ny * slideSpd * stepDt));
      resolvePillarCollisions(this.player, 15, this.stage);
      this.playerWindupAngle -= stepDt * 8.5 * slideFactor;
    }

    // 约 0.42s 机壳落雪瞬间：激起细雪尘环与飘散毛线火星
    if (!this.deathFallDustSpawned && this.deathAnimTimer >= 0.42) {
      this.deathFallDustSpawned = true;
      this.shakeMag = Math.max(this.shakeMag, 3.6);
      pushShockwave(this, {
        x: this.player.x,
        y: this.player.y + 8,
        radius: 10,
        maxRadius: 56,
        color: '#e0fbfc',
        life: 0.36,
        maxLife: 0.36,
      });
      spawnStyledParticles(this.particles, 140, this.player.x, this.player.y + 10, {
        color: '#e8f6ff',
        coreColor: '#ffffff',
        count: 14,
        speed: 115,
        size: 4.4,
        shape: 'ember',
        gravity: -28,
        lifeMin: 0.38,
        lifeMax: 0.72,
      });
    }

    // 胸口心灯最后两声微弱余搏（0.58s & 0.94s）+ 细微余烟上升
    if (this.deathLastEmberBeat === 0 && this.deathAnimTimer >= 0.58) {
      this.deathLastEmberBeat = 1;
      spawnStyledParticles(this.particles, 140, this.player.x + this.deathFallSide * 6, this.player.y + 2, {
        color: '#ff5d8f',
        coreColor: '#ffd166',
        count: 8,
        speed: 72,
        size: 3.8,
        shape: 'ember',
        gravity: -52,
        lifeMin: 0.45,
        lifeMax: 0.82,
      });
    } else if (this.deathLastEmberBeat === 1 && this.deathAnimTimer >= 0.94) {
      this.deathLastEmberBeat = 2;
      spawnStyledParticles(this.particles, 140, this.player.x + this.deathFallSide * 6, this.player.y + 2, {
        color: '#ffb4a2',
        coreColor: '#fff3b0',
        count: 5,
        speed: 48,
        size: 3.2,
        shape: 'ember',
        gravity: -44,
        lifeMin: 0.48,
        lifeMax: 0.86,
      });
    }

    // 全场怪物与敌方弹幕平滑失速定格，聚焦主角熄灯瞬间
    const worldSlow = Math.max(0.05, (1 - progress) * 0.22);
    const enemyDamp = Math.exp(-5.5 * stepDt);
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.vx *= enemyDamp;
      e.vy *= enemyDamp;
      e.x += e.vx * stepDt * worldSlow;
      e.y += e.vy * stepDt * worldSlow;
      if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - stepDt);
    }
    for (const ep of this.enemyProjectiles) {
      ep.x += ep.vx * stepDt * worldSlow;
      ep.y += ep.vy * stepDt * worldSlow;
      ep.life -= stepDt * 0.5;
    }
    this.updateVfxOnly(stepDt);

    if (this.deathAnimTimer >= this.deathAnimDuration) {
      this.phase = 'gameover';
      this.shakeMag = 0;
      this.camKickX = 0;
      this.camKickY = 0;
      this.camZoomPunch = 0;
      this.defeatInputLockTimer = 0.45;
      this.defeatFadeInTimer = 0.42;
      this.keys.clear();
      this.mouseRightDown = false;
      this.isConfirmHeld = false;
      this.onHudDirty?.();
    }
  }

  private updateFlyingThreads(dt: number): void {
    if (this.flyingThreads.length === 0) return;
    const spool = getPlayerSpoolAnchor(this.player, this.playerVel);
    let write = 0;
    for (let i = 0; i < this.flyingThreads.length; i++) {
      const ft = this.flyingThreads[i];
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
        if (write !== i) this.flyingThreads[write] = ft;
        write++;
      }
    }
    if (write < this.flyingThreads.length) this.flyingThreads.length = write;
  }

  private updateFlyingFlowers(dt: number): void {
    if (this.flyingFlowers.length === 0) return;
    let write = 0;
    for (let i = 0; i < this.flyingFlowers.length; i++) {
      const fl = this.flyingFlowers[i];
      if (fl.popTimer > 0) {
        fl.popTimer -= dt;
        fl.x += fl.vx * dt;
        fl.y += fl.vy * dt;
        fl.vx *= 0.92;
        fl.vy = fl.vy * 0.92 + 120 * dt;
        if (write !== i) this.flyingFlowers[write] = fl;
        write++;
      } else {
        const dx = this.player.x - fl.x;
        const dy = this.player.y - fl.y;
        const d = Math.hypot(dx, dy);
        if (d < 26) {
          this.driedFlowers += fl.amount;
          sound.playGraze();
          spawnParticles(this, this.player.x, this.player.y - 8, '#ffd166', 6, 110, 3.8);
          addPopup(this, this.player.x, this.player.y - 32, `+${fl.amount} 干花`, '#ffd166', 0.94);
          this.onHudDirty?.();
        } else {
          fl.x += (dx / d) * 610 * dt;
          fl.y += (dy / d) * 610 * dt;
          if (write !== i) this.flyingFlowers[write] = fl;
          write++;
        }
      }
    }
    if (write < this.flyingFlowers.length) this.flyingFlowers.length = write;
  }

  private updateLoveRelayPulses(dt: number): void {
    if (this.loveRelayPulses.length === 0) return;
    let write = 0;
    for (let i = 0; i < this.loveRelayPulses.length; i++) {
      const p = this.loveRelayPulses[i];
      if (p.targetKind === 'player') {
        p.targetX = this.player.x;
        p.targetY = this.player.y;
      }
      p.progress += dt / Math.max(0.15, p.duration);
      const u = Math.min(1, p.progress);
      const inv = 1 - u;
      p.x = inv * inv * p.fromX + 2 * inv * u * p.ctrlX + u * u * p.targetX;
      p.y = inv * inv * p.fromY + 2 * inv * u * p.ctrlY + u * u * p.targetY;

      if (p.progress >= 1) {
        if (p.targetKind === 'villager' && p.targetId !== undefined) {
          const targetV = this.villagers.find((vi) => vi.id === p.targetId && !vi.saved && !vi.frozenLost);
          if (targetV) {
            targetV.warmth = 100;
            pushShockwave(this, {
              x: targetV.x,
              y: targetV.y,
              radius: 12,
              maxRadius: 96,
              color: '#ffd166',
              life: 0.38,
              maxLife: 0.38,
            });
            spawnStyledParticles(this.particles, 115, targetV.x, targetV.y, {
              color: '#ffd166',
              coreColor: '#ffffff',
              count: 10,
              speed: 145,
              size: 4.5,
              shape: 'star',
            });
            addPopup(this, targetV.x, targetV.y - 34, '♥ 暖意接力', '#ffd166', 1.02);
          }
        } else if (p.targetKind === 'lantern' && p.targetId !== undefined) {
          const l = this.hazards.lanterns.find((la) => la.pillarIndex === p.targetId);
          if (l) {
            l.litTimer = l.maxLit;
            pushShockwave(this, {
              x: l.x,
              y: l.y,
              radius: 12,
              maxRadius: 110,
              color: '#ffd166',
              life: 0.38,
              maxLife: 0.38,
            });
            addPopup(this, l.x, l.y - 28, '♥ 传爱点灯', '#ffd166', 0.98);
          }
        } else if (p.targetKind === 'campfire' && p.targetId !== undefined) {
          const c = this.campfires.find((cf) => cf.id === p.targetId);
          if (c) {
            c.extinguished = false;
            c.cooldown = 0;
            c.usesLeft = Math.min(c.maxUses, Math.max(1, c.usesLeft + 1));
            c.flareTimer = 0.85;
            pushShockwave(this, {
              x: c.x,
              y: c.y,
              radius: 12,
              maxRadius: 110,
              color: '#ff9f1c',
              life: 0.38,
              maxLife: 0.38,
            });
            addPopup(this, c.x, c.y - 28, '♥ 传爱复燃', '#ff9f1c', 0.98);
          }
        } else if (p.targetKind === 'player') {
          spawnStyledParticles(this.particles, 115, this.player.x, this.player.y, {
            color: '#ff8fa3',
            coreColor: '#ffd166',
            count: 10,
            speed: 155,
            size: 4.8,
            shape: 'star',
          });
        } else if (p.targetKind === 'summit') {
          spawnStyledParticles(this.particles, 115, p.targetX, p.targetY + 8, {
            color: '#ffd166',
            coreColor: '#ff8fa3',
            count: 8,
            speed: 95,
            size: 4.6,
            shape: 'star',
          });
        }
        continue;
      }

      if (write !== i) this.loveRelayPulses[write] = p;
      write++;
    }
    if (write < this.loveRelayPulses.length) this.loveRelayPulses.length = write;
  }

  private updateIceCracks(dt: number): void {
    if (this.stage.hasIceCracks && this.phase === 'playing' && !this.stagePortal.active) {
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
            dist(this.player, cr) < cr.radius - 2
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
          tg.kind === 'mirror_husk' ||
          tg.kind === 'frost_bomber' ||
          tg.kind === 'prism_weaver';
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
          if (!this.isFinale && this.remainingSpawns > 0) this.remainingSpawns--;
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

      if (this.phase === 'finale_p1' && this.finaleBoss.embeddedHand && this.finaleBoss.embeddedHand.telegraphTimer <= 0) {
        if (this.hitEmbeddedFinaleHand(p, p.radius + 8, p.damage) > 0) {
          if (p.pierce && p.pierce > 1) p.pierce--;
          else {
            p.life = 0;
            continue;
          }
        }
      }

      for (const e of this.enemies) {
        if (e.hp > 0 && dist(p, e) < p.radius + e.radius) {
          if (p.burnSec) applyBurn(e, p.burnSec, 22);
          if (p.paintApply) e.paintMarked = true;
          if (p.freezeSec > 0) applyBossSafeFreeze(e, p.freezeSec);
          applyDamageToEnemy(this, e, p.damage, {
            armorPierce: p.sparkApply ? 1 : 0,
            tag: p.burnSec ? 'burn' : p.freezeSec > 0 ? 'chill' : p.sparkApply ? 'spark' : 'loop',
            sourcePos: p,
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
    let projWrite = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      if (this.projectiles[i].life > 0) {
        if (projWrite !== i) this.projectiles[projWrite] = this.projectiles[i];
        projWrite++;
      }
    }
    if (projWrite < this.projectiles.length) this.projectiles.length = projWrite;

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
    let pzWrite = 0;
    for (let i = 0; i < this.paintedZones.length; i++) {
      const z = this.paintedZones[i];
      if ((now - z.createdAt) / 1000 < z.duration) {
        if (pzWrite !== i) this.paintedZones[pzWrite] = z;
        pzWrite++;
      }
    }
    if (pzWrite < this.paintedZones.length) this.paintedZones.length = pzWrite;

    for (const v of this.villagers) {
      if (v.saved) {
        if (v.saveAnim > 0) v.saveAnim = Math.max(0, v.saveAnim - dt / 1.45);
        continue;
      }
      if (v.frozenLost) continue;
      const nearLantern = this.hasSenseActive('lantern') && dist(this.player, v) < 115;
      const embraced = this.isVillagerEmbraced(v);
      // 地图全清传送门开启后暂停旅人失温，让玩家可从容救人后再踏入传送门！
      const delta = nearLantern ? 14 : embraced ? 4.5 : this.stagePortal.active ? 0 : -2.4;
      v.warmth = Math.min(100, v.warmth + delta * dt);
      if (v.warmth <= 0) {
        v.frozenLost = true;
        addPopup(this, v.x, v.y - 20, '旅人冰晶失温…', '#90e0ef', 1.0);
      }
    }
  }

  private updateRobotFineMotion(dt: number, prevAngle: number, movedStep: number): void {
    const safeDt = Math.max(0.004, dt);
    const angDelta = normalizeAngleDiff(this.playerAngle, prevAngle);
    const angVel = angDelta / safeDt;

    // 1. 冰刀压弯倾侧（角速度 + 横向滑行组合，营造丝滑溜冰压刃质感！）
    const targetBank = this.playerIsMoving
      ? Math.max(-0.28, Math.min(0.28, angVel * 0.045 + this.playerVel.x * 0.07))
      : 0;
    this.playerBankAngle += (targetBank - this.playerBankAngle) * Math.min(1, dt * 11);

    // 急转压弯时冰刀划出晶莹弧线碎冰！
    if (this.playerIsMoving && Math.abs(angVel) > 3.2 && Math.random() < 0.55) {
      const sprayDir = this.playerAngle + Math.PI - Math.sign(angVel) * 0.55;
      spawnStyledParticles(this.particles, 160, this.player.x, this.player.y + 11, {
        color: '#caf0f8',
        coreColor: '#ffffff',
        count: 2,
        speed: 125,
        size: 3.6,
        shape: 'shard',
        dirAngle: sprayDir,
        spread: 0.6,
        lifeMin: 0.18,
        lifeMax: 0.34,
      });
    }

    // 2. 头顶黄铜发条钥匙实时旋转（冲刺/蓄力狂转，P2 耗竭渐停，静止低速滴答！）
    let keyRate = this.playerIsMoving ? 5.2 : 1.15;
    if (this.isInvincibleDashing) keyRate = 16.0;
    else if (this.isChargingFist || this.isChargingDash) keyRate = 11.5;
    if (this.phase === 'finale_p2_knot') {
      const drain = Math.min(1, this.finaleShrinkElapsed / Math.max(0.1, this.finaleShrinkDuration));
      keyRate *= Math.max(0.15, 1 - drain * 0.85);
    }
    this.playerWindupAngle += dt * keyRate;

    // 3. 停驻待机微呼吸 + 冬夜白雾暖气轻吐
    if (!this.playerIsMoving && !this.playerFrozenStatue) {
      this.playerBreathTimer -= dt;
      if (this.playerBreathTimer <= 0) {
        this.playerBreathTimer = 1.65;
        spawnStyledParticles(this.particles, 160, this.player.x + this.playerVel.x * 10, this.player.y - 8, {
          color: 'rgba(232, 246, 255, 0.72)',
          count: 2,
          speed: 28,
          size: 3.6,
          shape: 'ember',
          gravity: -32,
          lifeMin: 0.45,
          lifeMax: 0.72,
        });
      }
    }

    // 4. 颈后 4 节物理飘动短红围巾尾（全武器形态始终鲜活飘扬！）
    const neckX = this.player.x - this.playerVel.x * 7;
    const neckY = this.player.y - 3 - this.playerVel.y * 5;
    if (this.playerScarfTip.length !== 4) {
      this.playerScarfTip = [
        { x: neckX, y: neckY },
        { x: neckX - this.playerVel.x * 7, y: neckY - this.playerVel.y * 7 },
        { x: neckX - this.playerVel.x * 14, y: neckY - this.playerVel.y * 14 },
        { x: neckX - this.playerVel.x * 20, y: neckY - this.playerVel.y * 20 },
      ];
    } else {
      this.playerScarfTip[0].x = neckX;
      this.playerScarfTip[0].y = neckY;
      const flutter = Math.sin(this.playerAnimPhase * 2.2 + this.playerWindupAngle) * (this.playerIsMoving ? 2.8 : 1.4);
      const px = -this.playerVel.y;
      const py = this.playerVel.x;
      for (let i = 1; i < 4; i++) {
        const prev = this.playerScarfTip[i - 1];
        const cur = this.playerScarfTip[i];
        const targetX = prev.x - this.playerVel.x * 6.5 + px * flutter * (i * 0.45);
        const targetY = prev.y - this.playerVel.y * 6.5 + py * flutter * (i * 0.45) + 1.2;
        cur.x += (targetX - cur.x) * Math.min(1, dt * (18 - i * 2));
        cur.y += (targetY - cur.y) * Math.min(1, dt * (18 - i * 2));
      }
    }

    // 5. 冲刺 / 织步滑闪 / 破阵冲锋：留下 4 帧精致铜金-绯红像素轮廓残影！
    if (this.isInvincibleDashing && movedStep > 1.2) {
      this.afterimageAccum -= dt;
      if (this.afterimageAccum <= 0) {
        this.afterimageAccum = 0.036;
        if (this.playerAfterimages.length >= VFX_CAPS.AFTERIMAGES) this.playerAfterimages.shift();
        this.playerAfterimages.push({
          x: this.player.x,
          y: this.player.y,
          angle: this.playerAngle,
          animPhase: this.playerAnimPhase,
          bankAngle: this.playerBankAngle,
          life: 0.24,
          maxLife: 0.24,
          tint: this.chargeDashTimer > 0 ? '#ffd166' : '#ff5d8f',
        });
      }
    } else {
      this.afterimageAccum = 0;
    }
  }

  private compactLifeList<T extends { life: number }>(arr: T[], dt: number): void {
    let write = 0;
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      item.life -= dt;
      if (item.life > 0) {
        if (write !== i) arr[write] = item;
        write++;
      }
    }
    if (write < arr.length) arr.length = write;
  }

  private updateVfxOnly(dt: number): void {
    if (this.impactFlashTimer > 0) this.impactFlashTimer = Math.max(0, this.impactFlashTimer - dt);
    this.playerSquash *= Math.exp(-15 * dt);
    this.playerRecoilX *= Math.exp(-16 * dt);
    this.playerRecoilY *= Math.exp(-16 * dt);
    this.compactLifeList(this.playerAfterimages, dt);
    this.compactLifeList(this.impactLines, dt);

    let swWrite = 0;
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life > 0) {
        sw.radius = 18 + (1 - Math.max(0, sw.life / sw.maxLife)) * (sw.maxRadius - 18);
        if (swWrite !== i) this.shockwaves[swWrite] = sw;
        swWrite++;
      }
    }
    if (swWrite < this.shockwaves.length) this.shockwaves.length = swWrite;

    this.compactLifeList(this.meleeArcs, dt);
    this.compactLifeList(this.lightningBolts, dt);
    this.compactLifeList(this.starBeams, dt);
    this.compactLifeList(this.timeFreezePulses, dt);
    this.compactLifeList(this.threadSlashes, dt);
    this.compactLifeList(this.skateTracks, dt);

    let ptWrite = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life > 0) {
        if (pt.drag) {
          const damp = Math.exp(-pt.drag * dt);
          pt.vx *= damp;
          pt.vy *= damp;
        }
        if (pt.gravity) pt.vy += pt.gravity * dt;
        if (pt.vrot) pt.rot = (pt.rot ?? 0) + pt.vrot * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (ptWrite !== i) this.particles[ptWrite] = pt;
        ptWrite++;
      }
    }
    if (ptWrite < this.particles.length) this.particles.length = ptWrite;

    let popWrite = 0;
    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life > 0) {
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
        if (popWrite !== i) this.popups[popWrite] = pop;
        popWrite++;
      }
    }
    if (popWrite < this.popups.length) this.popups.length = popWrite;
  }

  public openStagePortal(): void {
    if (this.stagePortal.active || this.isFinale) return;
    const nextStage = getStageForWave(this.wave + 1, this.maxWaves, this.quickJudgeMode);
    const targetLabel =
      this.wave >= this.maxWaves
        ? '登顶 · 山顶星穹天文台'
        : `前往 · ${nextStage.name}`;

    // 优先在地图中北部开阔处开启传送门；若玩家正好站该处则择一距玩家 >= 160px 的安全坐标，防止刚杀怪瞬间误踩直接传送
    const b = getStageBounds(this.stage);
    const candidates: Vec2[] = [
      { x: 640, y: Math.max(b.minY + 84, 225) },
      { x: 640, y: Math.min(b.maxY - 84, 495) },
      { x: 350, y: 360 },
      { x: 930, y: 360 },
    ];
    let portalPos: Vec2 | null = null;
    for (const c of candidates) {
      const farFromPlayer = dist(c, this.player) >= 165;
      const clearOfPillars = !this.stage.pillars.some((p) => dist(c, p) < p.radius + 64);
      if (farFromPlayer && clearOfPillars) {
        portalPos = c;
        break;
      }
    }
    if (!portalPos) {
      portalPos = findSafeArenaPoint(this.stage, [this.player], 175, 220, 175);
    }

    this.stagePortal = {
      active: true,
      x: portalPos.x,
      y: portalPos.y,
      radius: 42,
      openAnim: 0,
      targetLabel,
    };
    this.overtimeBossLock = false;
    // 清空残留敌对弹幕与危险预警，让玩家安心走入传送门（或顺路救下未冻僵旅人）
    this.enemyProjectiles = [];
    this.iceSilkWalls = [];
    this.iceCracks = [];
    this.hazards.delayedBombs = [];
    this.hazards.blizzard.activeTimer = 0;
    this.hazards.pendulum.telegraphTimer = 0;
    this.hazards.pendulum.sweepTimer = 0;

    sound.playPortalOpen();
    this.syncMusicDirector(true);
    pushShockwave(this, {
      x: portalPos.x,
      y: portalPos.y,
      radius: 18,
      maxRadius: 230,
      color: '#ffd166',
      life: 0.55,
      maxLife: 0.55,
    });
    spawnStyledParticles(this.particles, 115, portalPos.x, portalPos.y, {
      color: '#ffd166',
      coreColor: '#ffffff',
      count: 20,
      speed: 220,
      size: 6,
      shape: 'star',
    });
    addPopup(
      this,
      portalPos.x,
      portalPos.y - 54,
      '★ 区域清空 · 破晓传送门开启！',
      '#ffd166',
      1.3,
      `滑入传送门 → ${targetLabel}`
    );
    this.pushSystemLog(
      `[CLEAR] ${this.stage.name} 寒影已尽数驱散 · 破晓传送门已展开`,
      `> 滑入传送门即可整备启程，${targetLabel}！`,
      'love'
    );
    triggerPortalCompanionFarewell(this);
    this.onHudDirty?.();
  }

  public enterStagePortal(): void {
    if (!this.stagePortal.active || this.phase !== 'playing') return;
    this.stagePortal.active = false;
    // 将场上尚未飞到的干花全部自动入账，防止换场丢失
    for (const fl of this.flyingFlowers) this.driedFlowers += fl.amount;
    this.flyingFlowers = [];
    this.overtimeBossLock = false;
    this.shakeMag = 0;
    // 清图通关保底入账 +1 干花（稳定低波动经济）
    this.driedFlowers += 1;
    sound.playMotif143('dawn');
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

  private updateWaveProgression(dt: number): void {
    this.waveElapsed += dt;
    this.waveTimer = Math.max(0, this.waveTimer - dt);
    const cfg = getWaveBalanceConfig(this.wave, this.stage.id);

    // 终局 P1 严禁倒计时逃课：必须真正击破永冬时钟圣像（bossHp <= 0）方可进入第 2 幕！
    if (this.phase === 'finale_p1') {
      this.spawnAccum += dt;
      if (
        this.spawnAccum >= cfg.spawnInterval &&
        this.enemies.length + this.spawnTelegraphs.length < cfg.maxEnemies
      ) {
        this.spawnAccum = 0;
        this.queueEnemySpawn();
        if (cfg.doubleSpawnChance > 0 && Math.random() < cfg.doubleSpawnChance) this.queueEnemySpawn();
      }
      if (this.bossHp <= 0) {
        for (const fl of this.flyingFlowers) this.driedFlowers += fl.amount;
        this.flyingFlowers = [];
        this.overtimeBossLock = false;
        this.shakeMag = 0;
        this.enterFinalePhase2();
      }
      return;
    }

    // 常规地图：清怪后传送门已开启 → 展开动画 & 等待主角滑入前往下一张地图！
    if (this.stagePortal.active) {
      this.stagePortal.openAnim = Math.min(1, this.stagePortal.openAnim + dt * 1.9);
      if (
        this.stagePortal.openAnim >= 0.45 &&
        dist(this.player, this.stagePortal) <= this.stagePortal.radius + 16
      ) {
        this.enterStagePortal();
      }
      return;
    }

    const activeCount = this.enemies.length + this.spawnTelegraphs.length;
    // 防冷场加速：若剩余待刷怪 > 0 且场上怪很少（<= 2 只），立刻加速刷新避免干等！
    const paceBoost = activeCount <= 2 ? 2.4 : activeCount <= 4 ? 1.35 : 1.0;
    this.spawnAccum += dt * paceBoost;

    const clearRatio = this.getStageClearRatio();

    // 第 1 夜雪镇尾声：剩余预算 <= 3 时刷出 1 只「雪冠滚球精英头目」（必掉 1 朵干花教破甲！）
    if (
      !this.isFinale &&
      this.stage.id === 'village' &&
      !this.hazards.wave1EliteSpawned &&
      this.remainingSpawns <= 3
    ) {
      this.hazards.wave1EliteSpawned = true;
      if (this.remainingSpawns > 0) this.remainingSpawns--;
      const epos = findSafeArenaPoint(this.stage, [this.player], 260, 200, 170);
      const elite = createEnemyFromSpec(this.nextEntityId++, 'snow_roller', epos.x, epos.y, 1.55, 0.96);
      elite.isStageElite = true;
      elite.armorShells = 1;
      elite.maxArmorShells = 1;
      elite.snowballScale = 1.4;
      elite.radius = 24;
      this.enemies.push(elite);
      addPopup(this, epos.x, epos.y - 34, '雪冠滚球头目登场！破甲掉干花！', '#ffd166', 1.18);
    }

    // 场景首只守关 Boss：清剿进度达 45% 或剩余待刷 <= 6 时登场！
    if (
      !this.isFinale &&
      !this.miniBossSpawnedInWave &&
      this.stage.miniBossKind &&
      (clearRatio >= 0.45 || (this.remainingSpawns <= 6 && activeCount <= 5))
    ) {
      this.miniBossSpawnedInWave = true;
      spawnMiniBoss(this, this.stage.miniBossKind);
    } else if (
      // 场景第二守关 Boss（第 4 夜古桥「镜影 UNIT-143Ω」在蛛王落幕后压轴单挑；第 5 夜「双镰行刑官」双 Boss 压阵！）
      !this.isFinale &&
      this.miniBossSpawnedInWave &&
      !this.secondMiniBossSpawnedInWave &&
      this.stage.secondMiniBossKind
    ) {
      const firstBossGone = !this.enemies.some((e) => e.isMiniBoss && e.hp > 0);
      const readyByProgress =
        this.stage.secondMiniBossKind === 'mirror_self'
          ? firstBossGone
          : firstBossGone || clearRatio >= 0.66 || (this.remainingSpawns <= 3 && activeCount <= 4);
      if (readyByProgress) {
        this.secondMiniBossSpawnedInWave = true;
        spawnMiniBoss(this, this.stage.secondMiniBossKind);
      }
    }

    // 第 2 夜起按清剿进度触发【寒潮涌动】成群夹击（严格从剩余预算扣减，绝不超额无限刷怪！）
    if (!this.isFinale && this.wave >= 2 && this.remainingSpawns > 0) {
      const wantSurge1 = this.surgeTriggeredCount === 0 && clearRatio >= 0.22;
      const wantSurge2 = this.wave >= 3 && this.surgeTriggeredCount === 1 && clearRatio >= 0.56;
      if (wantSurge1 || wantSurge2) {
        this.surgeTriggeredCount++;
        const surgeCount = Math.min(this.remainingSpawns, Math.min(4, 2 + Math.floor(this.wave * 0.5)));
        for (let s = 0; s < surgeCount; s++) {
          if (this.enemies.length + this.spawnTelegraphs.length < cfg.maxEnemies + 2) {
            this.queueEnemySpawn();
          }
        }
        if (surgeCount > 0) {
          addPopup(this, 640, 155, '寒潮涌动 · 敌群夹击！', '#90e0ef', 1.15);
        }
      }
    }

    // 常规预算内持续刷怪，直至 remainingSpawns === 0
    if (
      this.remainingSpawns > 0 &&
      this.spawnAccum >= cfg.spawnInterval &&
      this.enemies.length + this.spawnTelegraphs.length < cfg.maxEnemies
    ) {
      this.spawnAccum = 0;
      this.queueEnemySpawn();
      if (
        this.remainingSpawns > 0 &&
        cfg.doubleSpawnChance > 0 &&
        Math.random() < cfg.doubleSpawnChance &&
        this.enemies.length + this.spawnTelegraphs.length < cfg.maxEnemies
      ) {
        this.queueEnemySpawn();
      }
    }

    // 第 2 位旅人按清剿进度 35% 出现
    if (!this.isFinale && this.villagerSpawnedInWave < 2 && clearRatio >= 0.35) {
      this.spawnVillager();
    }

    // 常规地图唯一通关判定：所有预算刷完 + 所有预警落地 + 场上所有怪物与全部守关 Boss 全部清空 → 开启破晓传送门！
    const allCleared =
      this.remainingSpawns <= 0 &&
      this.spawnTelegraphs.length === 0 &&
      this.enemies.every((e) => e.hp <= 0) &&
      (!this.stage.miniBossKind || this.miniBossSpawnedInWave) &&
      (!this.stage.secondMiniBossKind || this.secondMiniBossSpawnedInWave);
    if (allCleared) {
      this.openStagePortal();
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
    if (!this.isFinale) {
      if (this.remainingSpawns <= 0) return;
      this.remainingSpawns--;
    }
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
