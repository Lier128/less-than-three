import {
  AUGMENT_TIER_META,
  DUO_RESONANCE_MAP,
  SYNERGY_TAG_LABEL,
  WEAPON_FORMS,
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
import { GameWorld } from '../game/gameWorld';
import { getPixelIconUrl } from '../render/pixelIcons';
import { KeepsakeId } from '../types';

export function pxImg(key: string, size = 24): string {
  return `<img class="px-icon" src="${getPixelIconUrl(key, 3)}" width="${size}" height="${size}" alt="${key}" />`;
}

export type DraftTabId = 'gift' | 'workshop';

function mask(world: GameWorld, text: string): string {
  return maskTextWithLovePreserved(text, world.hasSenseActive('pen'));
}

function buildPersonalMemorySentence(world: GameWorld): string {
  const weaponName = WEAPON_FORM_MAP[world.weapon].name;
  if (world.giftedHistory.length > 0) {
    const uniqueKsNames = Array.from(
      new Set(world.giftedHistory.map((g) => `【${KEEPSAKE_MAP[g.keepsakeId].name}】`))
    );
    const uniqueTravelers = new Set(world.giftedHistory.map((g) => g.companionId)).size;
    const shown =
      uniqueKsNames.length <= 4
        ? uniqueKsNames.join('')
        : `${uniqueKsNames.slice(0, 4).join('')}等 ${uniqueKsNames.length} 件信物`;
    return `这一夜，你以【${weaponName}】穿行风雪，把 ${shown} 留给了 ${uniqueTravelers} 位旅人，最后把仅剩 275px 的红围巾留给了她。`;
  }
  return `这一夜，你以【${weaponName}】紧握全部信物穿行风雪，在山顶把最后 275px 的红围巾留给了她。`;
}

export function buildDraftPreviewRibbonContent(
  world: GameWorld,
  ksId: KeepsakeId | null
): string {
  if (!ksId) {
    return `<span>悬停下方信物或底栏 <b>[1]~[8]</b>，外部雪镇会<b>实时试穿失去该感官后的世界</b>；点击赠出定元素底色并唤醒伙伴。</span>`;
  }
  const ks = KEEPSAKE_MAP[ksId];
  return `
    <div class="draft-preview-detail">
      <div class="draft-preview-head">
        ${pxImg(ks.icon, 16)}
        <b>${mask(world, ks.name)}</b>
        <span class="draft-preview-mod">${ks.knotModTitle}</span>
        <span class="draft-preview-cost">代价：${mask(world, ks.lossShortTag ?? '卸载模块')}</span>
      </div>
      <div class="draft-preview-body">
        <div>${mask(world, ks.knotModDesc)}</div>
        ${ks.memoryNote ? `<div class="draft-preview-quote">${mask(world, ks.memoryNote)}</div>` : ''}
      </div>
    </div>`;
}

/**
 * 第 1 幕：海克斯三选一全屏抽卡仪式（按夜数固定 白银 → 鎏金 → 棱彩 节奏 + 单卡独立重随 + 4 段极简可读布局）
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
      : `<span class="hex-duo-hint">凑齐 火+彩墨 / 冰+雷 / 火+冰 / 画布+回响 自动觉醒双元素共鸣</span>`;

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
          <span class="hex-step-hint">挑选 1 张卡片编入海克斯，随后进入篝火赠礼与补给</span>
        </div>
      </div>
    </div>`;
}

export function buildModalHtml(
  world: GameWorld,
  draftTab: DraftTabId,
  hoveredKeepsake: KeepsakeId | null
): string {
  // 1. 主标题页：开局 3 选 1「纯红毛线武器形态」
  if (world.phase === 'title') {
    const selectedForm = WEAPON_FORM_MAP[world.weapon];
    const weaponCardsHtml = WEAPON_FORMS.map((wf) => {
      const isSelected = world.weapon === wf.id;
      return `
        <button type="button" class="weapon-pick-card ${isSelected ? 'selected' : ''}" data-weapon-id="${wf.id}">
          <div class="weapon-pick-head">
            <span class="weapon-pick-title">${pxImg(wf.icon, 18)} ${wf.name.split('·')[0].trim()}</span>
            <span class="weapon-pick-badge">${wf.badge}</span>
          </div>
          <div class="weapon-pick-desc">${wf.strengthNote}</div>
        </button>`;
    }).join('');

    return `
      <div class="modal-backdrop">
        <div class="banana-modal banana-title-modal" style="background-image:url('./assets/ui/modal_title_frame.png');">
          <div class="title-header-block">
            <h1 class="logo-title">Less Than Three <span class="logo-heart">&lt;3</span></h1>
            <div class="title-subtitle">《小于三》 · 选择你的红毛线武器形态，在通关中自由拼装海克斯流派</div>
          </div>

          <div class="weapon-picker-grid">
            ${weaponCardsHtml}
          </div>

          <div class="controls-keycaps">
            <span class="keycap-pill"><b>${selectedForm.name}：</b>${selectedForm.controlHint}</span>
          </div>

          <div class="title-cta-row">
            <button class="oak-btn primary lg" id="btn-start-standard">踏入雪夜远征（五夜）</button>
            <button class="oak-btn secondary" id="btn-start-quick">三夜速览终局</button>
          </div>
        </div>
      </div>`;
  }

  // 2A. 整备第 1 幕：全屏海克斯三选一抽卡仪式
  if (world.phase === 'draft' && world.draftStep === 'augment' && world.draftRelicPicksLeft > 0) {
    return buildHexAugmentCeremonyHtml(world);
  }

  // 2B. 整备第 2 幕：林间篝火围炉夜话（精简 2 页签：赠出信物 | 干花补给）
  if (world.phase === 'draft' && world.currentDraftCompanion) {
    const comp = COMPANION_MAP[world.currentDraftCompanion];
    const intactList = KEEPSAKES.filter((k) => world.bodyKeepsakes.has(k.id));

    const giftCardsHtml = intactList
      .map((k) => {
        const shortMod = k.knotModTitle.replace(/[【】]/g, '').split('·')[0];
        return `
          <button type="button" class="awaken-option-card" data-gift-ks="${k.id}">
            <div class="awaken-card-top">
              ${pxImg(k.icon, 20)}
              <span class="awaken-card-name">[${k.slotKey}] ${mask(world, k.name)}</span>
            </div>
            <div class="awaken-card-mod">觉醒 · ${shortMod}</div>
            <div class="awaken-card-loss">${mask(world, k.lossShortTag ?? '卸载模块')}</div>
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
        ? `<div class="workshop-muted">尚未装配海克斯天赋</div>`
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
            ? '✓ 本夜补给限额已用完（剩余干花留待下夜海克斯单卡重随）'
            : '破晓 +1 · 衔花精英 +1/夜 · 小Boss +2 · 高温救人 +1（每夜限购 1 项补给）'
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
            <span>${pxImg('flower', 17)} 天赋淬炼升阶（银 ➔ 金 ×3 · 金 ➔ 棱彩 ×5）</span>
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
            <div class="campfire-avatar">${pxImg(comp.icon, 26)}</div>
            <div class="campfire-title-wrap">
              <div class="campfire-title">与【${comp.name}】围炉夜话 · 下一夜：第 ${world.wave + 1} 夜</div>
              <div class="campfire-quote">“${mask(world, comp.quoteSaved)}”</div>
            </div>
            <div class="draft-tabs">
              <button type="button" class="draft-tab-btn ${draftTab === 'gift' ? 'active' : ''}" id="tab-draft-gift">赠出信物</button>
              <button type="button" class="draft-tab-btn ${draftTab === 'workshop' ? 'active' : ''}" id="tab-draft-workshop">
                ${pxImg('flower', 13)} 干花补给 (${world.driedFlowers})
              </button>
            </div>
          </div>

          <div class="campfire-body">${bodyHtml}</div>

          <div class="campfire-footer">
            <span class="campfire-hint">已装配 ${world.relics.size} 枚海克斯（悬停左上徽章查看详情） · 点击左上角护符可调序</span>
            <button type="button" class="oak-btn sm secondary" id="btn-leave-campfire">
              整装出发 ➔ 第 ${world.wave + 1} 夜
            </button>
          </div>
        </div>
      </div>`;
  }

  // 3. 终局第 2/3 幕轻盈底部引导条
  if (world.phase === 'finale_p2_knot' && world.finaleP2Sub === 'await_uninstall_hold') {
    return `
      <div class="oak-panel finale-whisper-bar">
        <div class="finale-whisper-title warn">红线长度不足以打结 · 唯一可用锚点：胸口核心 &lt;3</div>
        <div class="finale-whisper-sub"><b>长按 [空格] 或 [鼠标左键] 1.5 秒</b>，亲手摘下心灯扣上最后的守护死结……</div>
      </div>`;
  }

  if (world.phase === 'finale_p2_knot' && world.finaleP2Sub === 'silence_shutdown') {
    return `
      <div class="oak-panel finale-whisper-bar" id="btn-finale-awaken">
        <div class="finale-whisper-title">[UNIT-143 关机] 核心读数：0（&lt; 3）—— 自保协议失败……</div>
        <div class="finale-whisper-sub">“……但我好像，解析出 &lt;3 的意思了。”</div>
      </div>`;
  }

  if (
    world.phase === 'finale_p3_heart' &&
    world.finaleReturnSpeaker &&
    world.finaleP3Sub !== 'heart_decode'
  ) {
    return `
      <div class="oak-panel finale-whisper-bar">
        <div class="finale-whisper-title">${world.finaleReturnSpeaker.name}</div>
        <div class="finale-whisper-sub">${world.finaleReturnSpeaker.line}</div>
      </div>`;
  }

  // 4. 破晓凯旋 / 战败熄灯结算框
  if (world.phase === 'victory' || world.phase === 'gameover') {
    const win = world.phase === 'victory';
    const bondCount = world.knots.length;
    const headline = win
      ? bondCount >= 2
        ? '黎明归还 · 我 爱 你 &lt;3'
        : '微光破晓 · 我 _ 你 &lt;3'
      : '长夜微寒 · 心灯暂熄';
    const subline = `第 ${world.wave} 夜（${world.stage.name}）的风雪吹凉了发条，可冰面还留着你的暖痕`;

    return `
      <div class="modal-backdrop">
        <div class="banana-modal ${win ? 'banana-victory-modal' : 'banana-defeat-modal'}" style="background-image:url('./assets/ui/${win ? 'modal_victory_frame.png' : 'modal_defeat_frame.png'}');">
          <div>
            ${
              win
                ? `<div class="decode-143">
                     <span class="decode-code">UNIT - 1 · 4 · 3</span>
                     <span class="decode-arrow">⟶</span>
                     <span class="decode-love">I · LOVE · YOU</span>
                   </div>`
                : ''
            }
            <h2 class="settlement-heading ${win ? 'win' : 'loss'}">${headline}</h2>
            ${win ? '' : `<div class="settlement-sub">${subline}</div>`}
          </div>

          <div class="stat-ledger-grid">
            <div class="stat-tile">
              <div class="stat-tile-val">${world.totalKills}</div>
              <div class="stat-tile-lbl">驱散寒影</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile-val">${win ? `${world.giftedHistory.length} 件` : `${world.relics.size} 枚`}</div>
              <div class="stat-tile-lbl">${win ? '倾心赠出' : '海克斯天赋'}</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile-val">${world.maxSingleLoopDamage.toLocaleString()}</div>
              <div class="stat-tile-lbl">最炽暖光</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile-val">${bondCount} / 5</div>
              <div class="stat-tile-lbl">同行旅人</div>
            </div>
          </div>

          <div class="controls-ribbon settlement-note">
            ${
              win
                ? `<b>破晓手记：</b>${buildPersonalMemorySentence(world)}`
                : '<b>检修手记：</b>绕柱/顺风/借火命中敌人可触发限时【织绒护盾】抵挡掉血；破晓善用干花单卡重随追出双元素共鸣，或在篝火将核心天赋淬炼升阶！'
            }
          </div>

          <div class="title-cta-row">
            ${
              !win && world.isFinale
                ? `<button class="oak-btn secondary" id="btn-retry-finale">回到山顶重守</button>`
                : ''
            }
            <button class="oak-btn primary" id="btn-retry-same">
              ${win ? '再织一程雪夜' : '重新点亮心灯'}
            </button>
            <button class="oak-btn" id="btn-back-title">切换红毛线武器</button>
          </div>
        </div>
      </div>`;
  }

  return '';
}
