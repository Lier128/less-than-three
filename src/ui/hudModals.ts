import {
  AUGMENT_TIER_META,
  DUO_RESONANCE_MAP,
  SYNERGY_TAG_LABEL,
  WEAPON_FORM_MAP,
  WEAVE_RELIC_MAP,
  computeCardLiveSynergyHint,
  getAugmentUpgradeCost,
  getNextAugmentTier,
} from '../data/buildTree';
import {
  COMPANION_MAP,
  KEEPSAKES,
  KEEPSAKE_MAP,
  maskTextWithLovePreserved,
} from '../data/roguelikeData';
import {
  describeKnotBond,
  evaluateCampfireKeepsakeOption,
  formatUnlockedDuoBadge,
} from '../data/knotSynergy';
import { GameWorld } from '../game/gameWorld';
import { getPixelIconUrl } from '../render/pixelIcons';
import { KeepsakeId } from '../types';
import {
  DefeatScreenState,
  buildDefeatScreenHtml,
  createInitialDefeatState,
} from './defeatScreen';
import {
  TitleScreenState,
  buildTitleScreenHtml,
  createInitialTitleState,
} from './titleScreen';

export function pxImg(key: string, size = 24): string {
  return `<img class="px-icon" src="${getPixelIconUrl(key, 3)}" width="${size}" height="${size}" alt="${key}" />`;
}

export type DraftTabId = 'gift' | 'workshop';

function mask(world: GameWorld, text: string): string {
  return maskTextWithLovePreserved(text, world.hasSenseActive('pen'));
}

function buildPersonalMemorySentence(world: GameWorld): string {
  const weaponName = WEAPON_FORM_MAP[world.weapon].name;
  const flowerTail =
    world.finaleFlowersBrought > 0
      ? `，还替她捂暖了 ${world.finaleFlowersBrought} 朵穿过风雪的春花。`
      : '。';
  if (world.giftedHistory.length > 0) {
    const uniqueKsNames = Array.from(
      new Set(world.giftedHistory.map((g) => `【${KEEPSAKE_MAP[g.keepsakeId].name}】`))
    );
    const uniqueTravelers = new Set(world.giftedHistory.map((g) => g.companionId)).size;
    const shown =
      uniqueKsNames.length <= 4
        ? uniqueKsNames.join('')
        : `${uniqueKsNames.slice(0, 4).join('')}等 ${uniqueKsNames.length} 件信物`;
    return `这一夜，你以【${weaponName}】穿行风雪，把 ${shown} 留给了 ${uniqueTravelers} 位旅人，最后把仅剩 275px 的红围巾留给了她${flowerTail}`;
  }
  return `这一夜，你以【${weaponName}】紧握全部信物穿行风雪，在山顶把最后 275px 的红围巾留给了她${flowerTail}`;
}

export function buildDraftPreviewRibbonContent(
  world: GameWorld,
  ksId: KeepsakeId | null
): string {
  const comp = world.currentDraftCompanion ? COMPANION_MAP[world.currentDraftCompanion] : null;
  if (!ksId || !comp) {
    return `
      <div class="draft-preview-detail idle">
        <div class="draft-preview-body">
          鼠标悬停信物可<b>预览感官变化</b>：<b class="love-accent">♥ 知音专精</b> 升阶 +1★ 并解锁专属效果；<b class="duo-accent">✦ 跨界赠礼</b> 也会染上旅人属性，凑出<b>双色织鸣</b>。
        </div>
      </div>`;
  }
  const ks = KEEPSAKE_MAP[ksId];
  const evalOpt = evaluateCampfireKeepsakeOption(ksId, comp.id, world.knots, world.relics);
  const duoText = formatUnlockedDuoBadge(evalOpt.unlockedDuos);
  const fedBadge =
    !duoText && evalOpt.fedWeaveNames.length > 0
      ? `<span class="draft-weave-badge">✦ 契合【${mask(world, evalOpt.fedWeaveNames[0])}】</span>`
      : '';
  return `
    <div class="draft-preview-detail">
      <div class="draft-preview-head">
        ${pxImg(ks.icon, 16)}
        <b>${mask(world, ks.name)}</b>
        <span class="draft-preview-mod">${mask(world, evalOpt.bond.bondTitle)}</span>
        ${
          evalOpt.isSoulmate
            ? `<span class="draft-match-badge">♥ 知音专精 +1★</span>`
            : `<span class="draft-dye-badge">✦ 跨界染色</span>`
        }
        ${duoText ? `<span class="draft-duo-badge">${mask(world, duoText)}</span>` : fedBadge}
      </div>
      <div class="draft-preview-trade">
        <span class="trade-lose"><b>失去：</b>${mask(world, ks.sensoryLossTag)}</span>
        <span class="trade-sep">｜</span>
        <span class="trade-gain"><b>获得：</b>${mask(world, evalOpt.bond.detailDesc)}</span>
      </div>
    </div>`;
}

/**
 * 第 1 幕：红线织法三选一全屏抽卡仪式（按夜数固定 白银织法 → 鎏金织法 → 棱彩织法 节奏 + 单卡独立重随）
 */
function buildHexAugmentCeremonyHtml(world: GameWorld): string {
  const tier = world.draftTier;
  const tMeta = AUGMENT_TIER_META[tier];

  const duoBarHtml =
    world.activeDuos.length > 0
      ? world.activeDuos
          .map(
            (id) =>
              `<span class="hex-duo-chip" title="${DUO_RESONANCE_MAP[id].desc}">★ ${DUO_RESONANCE_MAP[id].name}</span>`
          )
          .join('')
      : `<span class="hex-duo-hint">凑齐两种不同属性（灼烧/彩墨/寒霜/电弧/重击/广域），就能点亮 6 种双色织鸣</span>`;

  const cardsHtml = world.draftRelicChoices
    .map((rId, idx) => {
      const def = WEAVE_RELIC_MAP[rId];
      const spec = def.tiers[tier];
      const liveSyn = computeCardLiveSynergyHint(rId, world.knots, world.relics);
      const isRerolled = !!world.draftCardRerolled[idx];
      const canReroll = !isRerolled && world.driedFlowers >= 1;
      const isWeaponMod = !!def.weaponOnly;

      const tagsHtml = def.tags
        .map((t) => {
          const info = SYNERGY_TAG_LABEL[t];
          return `<span class="hex-el-tag" style="--tag-col:${info.color};">${info.name}</span>`;
        })
        .join('');

      return `
        <div class="hex-card-col" style="--deal-delay:${idx * 75}ms;">
          <button
            type="button"
            class="hex-card tier-${tier} ${isWeaponMod ? 'weapon-mod' : ''}"
            data-relic-id="${def.id}"
            style="background-image:url('${tMeta.frameImg}');"
          >
            <div class="hex-card-top">
              <span class="hex-slot-pill ${isWeaponMod ? 'weapon' : ''}">${tMeta.label} · ${def.slotLabel}</span>
              <div class="hex-tag-row">${tagsHtml}</div>
            </div>

            <div class="hex-emblem-block">
              <div class="hex-emblem-ring tier-${tier}">
                <img class="hex-emblem-img" src="${def.iconImg}" width="66" height="66" alt="${def.name}" />
                <span class="hex-rank-pip tier-${tier}">${tMeta.roman}</span>
              </div>
              <div class="hex-card-name">${def.name}</div>
            </div>

            <div class="hex-effect-box">
              <div class="hex-trigger-pill">触发 · ${def.triggerLabel}</div>
              <div class="hex-headline">${spec.headline}</div>
              ${spec.extraNote ? `<div class="hex-tier-perk tier-${tier}">✦ ${spec.extraNote}</div>` : ''}
            </div>

            <div class="hex-syn-footer ${liveSyn.kind}">
              ${liveSyn.text}
            </div>
          </button>

          <button
            type="button"
            class="hex-reroll-btn ${isRerolled ? 'used' : ''}"
            data-reroll-slot="${idx}"
            ${canReroll ? '' : 'disabled'}
          >
            ${
              isRerolled
                ? '✓ 本卡已重随'
                : world.driedFlowers < 1
                ? `${pxImg('flower', 13)} 干花不足 (×1)`
                : `${pxImg('flower', 13)} 重随此卡 (×1)`
            }
          </button>
        </div>`;
    })
    .join('');

  return `
    <div class="hex-draft-backdrop tier-${tier}">
      <div class="hex-ceremony-shell">
        <div class="hex-ceremony-header">
          <div class="hex-ceremony-title-group">
            <div class="hex-ceremony-kicker">
              <span class="hex-night-pill">第 ${world.wave} 夜破晓 · 固定阶位</span>
              <span class="hex-tier-pill tier-${tier}">${tMeta.label} ${tMeta.roman}</span>
            </div>
            <h2 class="hex-ceremony-title">${tMeta.ceremonyTitle}</h2>
            <div class="hex-ceremony-sub">${tMeta.ceremonySub}</div>
          </div>
          <div class="hex-ceremony-wallet">
            <div class="hex-wallet-purse">
              ${pxImg('flower', 18)}
              <span>干花 <b>×${world.driedFlowers}</b></span>
            </div>
            <div class="hex-wallet-note">破晓保底 +1 已入账</div>
          </div>
        </div>

        <div class="hex-cards-stage">
          ${cardsHtml}
        </div>

        <div class="hex-ceremony-footer">
          <div class="hex-duo-strip">${duoBarHtml}</div>
          <span class="hex-step-hint">挑选 1 张卡片习得红线织法，随后进入篝火赠礼与补给</span>
        </div>
      </div>
    </div>`;
}

export function buildModalHtml(
  world: GameWorld,
  draftTab: DraftTabId,
  hoveredKeepsake: KeepsakeId | null,
  titleState: TitleScreenState = createInitialTitleState(),
  defeatState: DefeatScreenState = createInitialDefeatState()
): string {
  // 1. 全屏冬夜开局标题页（独立模块 src/ui/titleScreen.ts）
  if (world.phase === 'title') {
    return buildTitleScreenHtml(world, titleState);
  }

  // 2A. 整备第 1 幕：全屏红线织法三选一仪式
  if (world.phase === 'draft' && world.draftStep === 'augment' && world.draftRelicPicksLeft > 0) {
    return buildHexAugmentCeremonyHtml(world);
  }

  // 2C. 割爱剥离 1.95s 沉浸剧场底部条（露出中央画布亲眼见证围炉递礼与雪地变暗/褪色/霜雾！）
  if (world.phase === 'draft' && world.draftStep === 'gift_ceremony' && world.giftCeremony) {
    const cer = world.giftCeremony;
    const comp = COMPANION_MAP[cer.companionId];
    const ks = KEEPSAKE_MAP[cer.keepsakeId];
    const bond = describeKnotBond(cer.companionId, cer.keepsakeId);
    return `
      <div class="oak-panel gift-ceremony-bar ${cer.matched ? 'matched' : ''}" id="ceremony-continue-bar">
        <div class="ceremony-head">
          <img class="ceremony-avatar" src="${comp.spriteUrl}" width="42" height="42" alt="${comp.name}" />
          <div class="ceremony-head-text">
            <div class="ceremony-title">
              ${cer.matched ? `♥ 知音专精 ${mask(world, bond.bondTitle)} · ` : `✦ 跨界染色 ${mask(world, bond.bondTitle)} · `}已将【${mask(world, ks.name)}】留给 ${mask(world, comp.name)}
            </div>
            <div class="ceremony-quote">${mask(world, cer.thankLine)}</div>
            ${ks.memoryNote ? `<div class="ceremony-memory-note">她留下的便签：${mask(world, ks.memoryNote)}</div>` : ''}
          </div>
          <span class="ceremony-skip-hint">点击继续 ▸</span>
        </div>
        <div class="ceremony-trade-strip">
          <span class="ceremony-lose">失去感官：${mask(world, cer.sensoryTag)}</span>
          <span class="ceremony-gain">获得回报：${mask(world, cer.gainTag)}</span>
        </div>
      </div>`;
  }

  // 2D. 未赠出信物时的旅人温柔体谅语（1.05s）
  if (world.phase === 'draft' && world.draftStep === 'skip_farewell' && world.skipFarewell) {
    const fw = world.skipFarewell;
    const comp = COMPANION_MAP[fw.companionId];
    return `
      <div class="oak-panel finale-whisper-bar skip-farewell-bar" id="ceremony-continue-bar">
        <div class="skip-farewell-row">
          <img class="ceremony-avatar sm" src="${comp.spriteUrl}" width="34" height="34" alt="${comp.name}" />
          <div>
            <div class="finale-whisper-title">${mask(world, comp.name)} 轻轻挥手</div>
            <div class="finale-whisper-sub">${mask(world, fw.line)}</div>
          </div>
        </div>
      </div>`;
  }

  // 2B. 整备第 2 幕：林间篝火围炉夜话（精简 2 页签：赠出信物 | 干花补给）
  if (world.phase === 'draft' && world.currentDraftCompanion) {
    const comp = COMPANION_MAP[world.currentDraftCompanion];
    // 保持 1~8 自然键位顺序（不强塞唯一标答置顶），按实时局势并列亮出【♥ 知音专精】与【★ 立亮双色织鸣】三维角标！
    const intactList = KEEPSAKES.filter((k) => world.bodyKeepsakes.has(k.id)).sort(
      (a, b) => a.slotKey - b.slotKey
    );

    const giftCardsHtml = intactList
      .map((k) => {
        const evalOpt = evaluateCampfireKeepsakeOption(
          k.id,
          comp.id,
          world.knots,
          world.relics
        );
        const isPref = evalOpt.isSoulmate;
        const hasDuo = evalOpt.unlockedDuos.length > 0;
        const firstDuoName = hasDuo ? DUO_RESONANCE_MAP[evalOpt.unlockedDuos[0]].name : '';
        let badgeHtml = '';
        if (isPref && hasDuo) {
          badgeHtml = `<span class="card-tag-pill pref">♥ 知音·★织鸣</span>`;
        } else if (isPref) {
          badgeHtml = `<span class="card-tag-pill pref">♥ 知音 +1★</span>`;
        } else if (hasDuo) {
          badgeHtml = `<span class="card-tag-pill duo">★ ${mask(world, firstDuoName)}</span>`;
        } else if (evalOpt.fedWeaveNames.length > 0) {
          badgeHtml = `<span class="card-tag-pill weave">✦ ${mask(world, evalOpt.fedWeaveNames[0])}</span>`;
        }

        const cardCls = [
          'awaken-option-card',
          isPref ? 'preferred' : '',
          hasDuo ? 'duo-unlock' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return `
          <button type="button" class="${cardCls}" data-gift-ks="${k.id}">
            <div class="awaken-card-top">
              <span class="awaken-card-ident">
                ${pxImg(k.icon, 16)}
                <span class="awaken-card-name">${mask(world, k.name)}</span>
              </span>
              ${badgeHtml}
            </div>
            <div class="awaken-card-mod">${mask(world, evalOpt.bond.cardShortLine)}</div>
            <div class="awaken-card-loss">代价 · ${mask(world, k.lossShortTag ?? '卸载模块')}</div>
          </button>`;
      })
      .join('');

    const bought = world.workshopBoughtThisNight;
    const expandCost = world.getHeartExpandCost();
    const canHeal = !bought && world.driedFlowers >= 2 && world.hearts < world.maxHearts;
    const canExpand = !bought && world.driedFlowers >= expandCost && world.maxHearts < 5;

    const ownedRelicsArr = Array.from(world.relics);
    const augmentAscendRows =
      ownedRelicsArr.length === 0
        ? `<div class="workshop-muted">尚未习得红线织法</div>`
        : ownedRelicsArr
            .map((rId) => {
              const def = WEAVE_RELIC_MAP[rId];
              const curTier = world.getRelicTier(rId) ?? 'silver';
              const curMeta = AUGMENT_TIER_META[curTier];
              const nextTier = getNextAugmentTier(curTier);
              const cost = getAugmentUpgradeCost(curTier);
              const nextMeta = nextTier ? AUGMENT_TIER_META[nextTier] : null;
              const ok = !bought && nextTier !== null && cost !== null && world.driedFlowers >= cost;
              const previewText = nextTier
                ? def.tiers[nextTier].extraNote ?? def.tiers[nextTier].headline.replace(/<[^>]+>/g, '')
                : '已臻最高棱彩阶位';

              return `
                <div class="ascend-row tier-${curTier}">
                  <img class="ascend-icon" src="${def.iconImg}" width="32" height="32" alt="${def.name}" />
                  <div class="ascend-meta">
                    <div class="ascend-head">
                      <b>${def.name}</b>
                      <span class="ascend-tier-tag tier-${curTier}">${curMeta.label}${nextMeta ? ` ➔ ${nextMeta.label}` : ' MAX'}</span>
                    </div>
                    <div class="ascend-preview">${previewText}</div>
                  </div>
                  <button
                    type="button"
                    class="oak-btn sm ${ok ? 'primary' : ''}"
                    data-upgrade-relic="${rId}"
                    ${ok ? '' : 'disabled'}
                  >
                    ${
                      !nextTier
                        ? '已满阶'
                        : bought
                        ? '本夜已购'
                        : world.driedFlowers < (cost ?? 99)
                        ? `需 ×${cost}`
                        : `淬炼 ×${cost}`
                    }
                  </button>
                </div>`;
            })
            .join('');

    const workshopHtml = `
      <div class="workshop-banner ${bought ? 'spent' : ''}">
        <span class="workshop-balance">${pxImg('flower', 18)} 持有冬日干花 <b>×${world.driedFlowers}</b></span>
        <span class="workshop-source">${
          bought
            ? '✓ 今晚补给已买过一次（余下的干花留着下夜重随织法）'
            : '破晓 +1 · 衔花精英 +1/夜 · 守关强敌 +2 · 高温救人 +1（每夜限购 1 项）'
        }</span>
      </div>
      <div class="workshop-two-col">
        <div class="workshop-left-col">
          <div class="workshop-item">
            <div class="workshop-item-head">
              <span>${pxImg('cocoa', 18)} 热可可暖身</span>
              <span class="price-pill">${pxImg('flower', 12)} ×2</span>
            </div>
            <div class="workshop-item-desc">立即回复 +1 颗心灯（当前 ${world.hearts}/${world.maxHearts}）</div>
            <button type="button" class="oak-btn sm secondary" id="btn-ws-heal" ${canHeal ? '' : 'disabled'}>
              ${bought ? '本夜已购补给' : world.hearts >= world.maxHearts ? '心灯已满' : world.driedFlowers < 2 ? '还差 ' + (2 - world.driedFlowers) + ' 朵' : '饮用回血 (+1)'}
            </button>
          </div>

          <div class="workshop-item">
            <div class="workshop-item-head">
              <span>${pxImg('heart', 18)} 暖春心灯扩容</span>
              <span class="price-pill">${pxImg('flower', 12)} ×${expandCost}</span>
            </div>
            <div class="workshop-item-desc">永久生命上限 +1 并回满（上限 5 颗 · 价格递增 4→6）</div>
            <button type="button" class="oak-btn sm primary" id="btn-ws-expand" ${canExpand ? '' : 'disabled'}>
              ${bought ? '本夜已购补给' : world.maxHearts >= 5 ? '已达上限 5 颗' : world.driedFlowers < expandCost ? '还差 ' + (expandCost - world.driedFlowers) + ' 朵' : `永久扩容 (×${expandCost})`}
            </button>
          </div>
        </div>

        <div class="workshop-ascend-panel">
          <div class="workshop-item-head">
            <span>${pxImg('flower', 17)} 织法淬炼升阶（白银 ➔ 鎏金 ×3 · 鎏金 ➔ 棱彩 ×5）</span>
          </div>
          <div class="ascend-list">${augmentAscendRows}</div>
        </div>
      </div>`;

    const bodyHtml =
      draftTab === 'gift'
        ? `
        <div class="draft-memory-ribbon" id="draft-memory-ribbon">
          ${buildDraftPreviewRibbonContent(world, hoveredKeepsake)}
        </div>
        <div class="awaken-grid">
          ${
            giftCardsHtml ||
            '<div class="empty-gift-note">全部 8 件信物均已赠出！可在「干花补给」淬炼天赋后直接出发。</div>'
          }
        </div>`
        : workshopHtml;

    return `
      <div class="modal-backdrop light-veil">
        <div class="banana-modal banana-campfire-modal" style="background-image:url('./assets/ui/modal_campfire_frame.png');">
          <div class="campfire-header">
            <div class="campfire-avatar portrait">
              <img class="campfire-portrait-img" src="${comp.spriteUrl}" width="40" height="40" alt="${comp.name}" />
            </div>
            <div class="campfire-title-wrap">
              <div class="campfire-title">与【${mask(world, comp.name)}】围炉夜话 · 第 ${world.wave + 1} 夜前</div>
              <div class="campfire-quote">${mask(world, comp.campfirePlea)}</div>
            </div>
            <div class="draft-tabs">
              <button type="button" class="draft-tab-btn ${draftTab === 'gift' ? 'active' : ''}" id="tab-draft-gift">♥ 赠出信物</button>
              <button type="button" class="draft-tab-btn ${draftTab === 'workshop' ? 'active' : ''}" id="tab-draft-workshop">
                ${pxImg('flower', 13)} 干花补给 (${world.driedFlowers})
              </button>
            </div>
          </div>

          <div class="campfire-body">${bodyHtml}</div>

          <div class="campfire-footer">
            <span class="campfire-hint">留到山顶的干花将在破晓为她盛开 · 整备时点击左上护符可调序</span>
            <button type="button" class="oak-btn sm secondary" id="btn-leave-campfire">
              ${intactList.length > 0 ? `暂留给自己 ➔ 第 ${world.wave + 1} 夜` : `整装出发 ➔ 第 ${world.wave + 1} 夜`}
            </button>
          </div>
        </div>
      </div>`;
  }

  // 3. 终局第 2/3 幕轻盈底部引导条
  if (world.phase === 'finale_p2_knot' && world.finaleP2Sub === 'shrinking') {
    return `
      <div class="oak-panel finale-whisper-bar">
        <div class="finale-whisper-title">永冬圣像碎裂 · 最后的 275px 红围巾只够圈住她一个人</div>
        <div class="finale-whisper-sub">沿着她身旁的红金虚线滑完这最后一圈，把她护进暖环里……</div>
      </div>`;
  }

  if (world.phase === 'finale_p2_knot' && world.finaleP2Sub === 'await_uninstall_hold') {
    return `
      <div class="oak-panel finale-whisper-bar">
        <div class="finale-whisper-title warn">红线差 12px 够不到打结 · 唯一可用锚点：胸口核心 &lt;3</div>
        <div class="finale-whisper-sub"><b>长按 [空格] 或 [鼠标左键] 1.5 秒</b>，亲手摘下心灯扣上最后的守护死结……</div>
      </div>`;
  }

  if (world.phase === 'finale_p2_knot' && world.finaleP2Sub === 'silence_shutdown') {
    const title =
      world.finaleSilenceStage >= 2
        ? '她跨出暖环牵住了红线 · 向漫天风雪呼唤大家借光'
        : world.finaleSilenceStage === 1
        ? '暖环里的她睁开了双眼，望见了圈外化作冰雕的你'
        : '[UNIT-143 已停机] 核心读数：0（ERROR: &lt; 3）· 自保协议失效';
    const sub =
      world.finaleSilenceStage >= 2
        ? '“大家——他一路分给你们的光，能借给我一下吗？”（点击可立刻唤醒）'
        : world.finaleSilenceStage === 1
        ? '“……143？……你把围巾和心灯全都留给我了……笨蛋……”'
        : '“……可我好像，终于读懂「我爱你」是什么意思了。”';
    return `
      <div class="oak-panel finale-whisper-bar" id="btn-finale-awaken">
        <div class="finale-whisper-title">${title}</div>
        <div class="finale-whisper-sub">${sub}</div>
      </div>`;
  }

  if (
    world.phase === 'finale_p3_heart' &&
    world.finaleReturnSpeaker &&
    world.finaleP3Sub !== 'heart_decode'
  ) {
    const tipSuffix =
      world.finaleP3Sub === 'returning_senses' ? ' <span class="finale-tap-tip">（点击可加快 ▸）</span>' : '';
    return `
      <div class="oak-panel finale-whisper-bar">
        <div class="finale-whisper-title">${world.finaleReturnSpeaker.name}${tipSuffix}</div>
        <div class="finale-whisper-sub">${world.finaleReturnSpeaker.line}</div>
      </div>`;
  }

  // 4A. 通关全屏电影落幕：游戏标题浮现全屏 → 缓缓逐渐消失 → 静谧呈现「游戏结束」（告别单卡片弹窗）
  if (world.phase === 'victory') {
    const bondCount = world.knots.length;
    const stageCls = `stage-${world.victoryCurtainStage}`;
    const witnessesHtml =
      world.knots.length > 0
        ? `<div class="vc-witness-strip">
             <span class="vc-witness-label">山顶见证者</span>
             ${world.knots
               .map((k) => {
                 const c = COMPANION_MAP[k.companionId];
                 return `<span class="vc-witness-chip"><img src="${c.spriteUrl}" width="20" height="20" alt="${c.name}" />${c.name}</span>`;
               })
               .join('')}
           </div>`
        : '';

    return `
      <div class="victory-curtain-screen ${stageCls}" id="victory-curtain-screen">
        <div class="vc-title-layer" aria-label="游戏标题落幕">
          <img
            class="vc-title-logo"
            src="./assets/ui/title_logo.png"
            alt="Less Than Three <3"
            onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"
          />
          <h1 class="vc-title-fallback" style="display:none;">
            Less Than Three <span class="vc-heart-accent">&lt;3</span>
          </h1>
          <div class="vc-cn-lockup">
            <span class="vc-gold-rule"></span>
            ${pxImg('heart', 16)}
            <span class="vc-cn-title">小 于 三</span>
            ${pxImg('heart', 16)}
            <span class="vc-gold-rule"></span>
          </div>
          <div class="vc-code-epigraph">UNIT - 1 (I) · 4 (LOVE) · 3 (YOU)</div>
        </div>

        <div class="vc-end-layer" aria-label="游戏结束">
          <div class="vc-end-kicker">
            <span class="vc-gold-rule short"></span>
            <span>T H E &nbsp; E N D</span>
            <span class="vc-gold-rule short"></span>
          </div>
          <h2 class="vc-end-heading">游 戏 结 束</h2>
          <p class="vc-end-subtitle">山顶已是春天。谢谢你把「我爱你」从漫长雪夜带回给她。</p>

          <div class="vc-ledger-line">
            <span>驱散寒影 <b>${world.totalKills}</b></span>
            <span class="vc-sep">·</span>
            <span>倾心赠出 <b>${world.giftedHistory.length}</b> 件</span>
            <span class="vc-sep">·</span>
            <span>同行旅人 <b>${bondCount} / 5</b></span>
            <span class="vc-sep">·</span>
            <span>最炽暖光 <b>${world.maxSingleLoopDamage.toLocaleString()}</b></span>
          </div>

          <p class="vc-memory-line">${buildPersonalMemorySentence(world)}</p>
          ${witnessesHtml}

          <div class="vc-end-actions">
            <button type="button" class="vc-action-btn primary" id="btn-retry-same">
              ${pxImg('heart', 15)}
              <span>${world.testMode ? '重新开始本次测试' : '再织一程雪夜'}</span>
            </button>
            <button type="button" class="vc-action-btn" id="btn-back-title">返回主画面</button>
          </div>
        </div>

        <div class="vc-skip-hint">点击屏幕或按 [空格] 跳过片尾 ▸</div>
      </div>`;
  }

  // 4B. 全屏冬夜熄灯战败界面（独立模块 src/ui/defeatScreen.ts，告别木框弹窗与四宫格卡片）
  if (world.phase === 'gameover') {
    return buildDefeatScreenHtml(world, defeatState);
  }

  return '';
}
