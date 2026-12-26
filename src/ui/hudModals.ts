import {
  DUO_RESONANCE_MAP,
  WEAPON_FORMS,
  WEAPON_FORM_MAP,
  WEAVE_RELIC_MAP,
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

export type DraftTabId = 'relics' | 'gift' | 'workshop';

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

export function buildModalHtml(
  world: GameWorld,
  draftTab: DraftTabId,
  hoveredKeepsake: KeepsakeId | null
): string {
  // 1. 主标题页：开局 3 选 1「纯红毛线武器形态」（Hades 底盘范式）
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
            <div class="title-subtitle">《小于三》 · 选择你的红毛线武器形态，在通关中自由拼装流派</div>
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

  // 2. 林间篝火整备弹窗：3 短页签（编织改件 3选1 | 赠出信物 | 干花工坊）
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

    // 步骤 ①：编织改件 3 选 1（随机散件涌现流派，支持 1 朵干花重抽！）
    const duoChipsHtml =
      world.activeDuos.length > 0
        ? world.activeDuos
            .map(
              (id) =>
                `<span class="duo-badge-chip" title="${DUO_RESONANCE_MAP[id].desc}">★ ${DUO_RESONANCE_MAP[id].name}</span>`
            )
            .join('')
        : `<span class="relic-duo-hint">凑齐 火+彩墨 / 冰+雷 / 火+冰 / 画布+回响 自动觉醒隐藏双元素共鸣</span>`;

    const canReroll = world.driedFlowers >= 1 && world.draftRelicPicksLeft > 0;
    const relicCardsHtml =
      world.draftRelicPicksLeft <= 0
        ? `<div class="relic-done-banner">
             <b>✓ 本夜编织改件已收入囊中</b>（已持有 ${world.relics.size} 枚改件）<br/>
             <span>请切至「赠出信物」与旅人交换感官，或在「干花工坊」用 2 朵干花再开启一次 3 选 1！</span>
           </div>`
        : world.draftRelicChoices
            .map((rId) => {
              const r = WEAVE_RELIC_MAP[rId];
              const isWeaponHammer = !!r.weaponOnly;
              return `
                <button type="button" class="relic-choice-card ${isWeaponHammer ? 'hammer' : ''}" data-relic-id="${r.id}">
                  <div class="relic-card-head">
                    <span class="relic-card-title">${pxImg(r.icon, 20)} ${r.name}</span>
                    <span class="relic-card-badge ${isWeaponHammer ? 'hammer' : ''}">${r.badge}</span>
                  </div>
                  <div class="relic-card-desc">${r.desc}</div>
                  <div class="relic-card-syn">${r.synergyHint}</div>
                </button>`;
            })
            .join('');

    const relicsBodyHtml = `
      <div class="relic-toolbar">
        <div class="relic-toolbar-left">
          <span class="relic-pick-counter">本夜可选改件 <b>×${world.draftRelicPicksLeft}</b></span>
          ${duoChipsHtml}
        </div>
        <button type="button" class="oak-btn sm" id="btn-reroll-relics" ${canReroll ? '' : 'disabled'}>
          ${pxImg('flower', 13)} 重抽 3 选 1 (×1)
        </button>
      </div>
      <div class="relic-choice-grid">${relicCardsHtml}</div>`;

    const canHeal = world.driedFlowers >= 1 && world.hearts < world.maxHearts;
    const canExtraRelic = world.driedFlowers >= 2 && world.relics.size < 12;
    const canExpand = world.driedFlowers >= 3 && world.maxHearts < 5;

    const knotUpgradeBtns =
      world.knots.length === 0
        ? `<span class="workshop-muted">暂未救出同行伙伴</span>`
        : world.knots
            .map((k, idx) => {
              const c = COMPANION_MAP[k.companionId];
              const maxed = k.stars >= 3;
              const ok = !maxed && world.driedFlowers >= 2;
              return `
                <button type="button" class="workshop-knot-chip" data-upgrade-knot="${idx}" ${
                  ok ? '' : 'disabled'
                }>
                  ${pxImg(c.icon, 14)}
                  <span>${c.name}</span>
                  <span class="chip-stars">${maxed ? 'MAX' : `${k.stars}★→${k.stars + 1}★`}</span>
                </button>`;
            })
            .join('');

    const workshopHtml = `
      <div class="workshop-banner">
        <span class="workshop-balance">${pxImg('flower', 18)} 持有冬日干花 <b>×${world.driedFlowers}</b></span>
        <span class="workshop-source">击杀精英 +1 · 小Boss +3 · 高温救人 +1（工坊消费不占用本夜主选）</span>
      </div>
      <div class="workshop-grid">
        <div class="workshop-item">
          <div class="workshop-item-head">
            <span>${pxImg('cocoa', 18)} 热可可暖身</span>
            <span class="price-pill">${pxImg('flower', 12)} ×1</span>
          </div>
          <div class="workshop-item-desc">立即回复 +1 颗心灯（当前 ${world.hearts}/${world.maxHearts}）</div>
          <button type="button" class="oak-btn sm secondary" id="btn-ws-heal" ${canHeal ? '' : 'disabled'}>
            ${world.hearts >= world.maxHearts ? '心灯已满' : world.driedFlowers < 1 ? '干花不足' : '饮用回血 (+1)'}
          </button>
        </div>

        <div class="workshop-item">
          <div class="workshop-item-head">
            <span>${pxImg('spool', 18)} 织机淬炼 · 改件再选</span>
            <span class="price-pill">${pxImg('flower', 12)} ×2</span>
          </div>
          <div class="workshop-item-desc">本夜立刻额外获得 +1 次编织改件 3 选 1（自由拼装加速成型！）</div>
          <button type="button" class="oak-btn sm" id="btn-ws-extra-relic" ${canExtraRelic ? '' : 'disabled'}>
            ${world.relics.size >= 12 ? '改件已集齐' : world.driedFlowers < 2 ? '还差 ' + (2 - world.driedFlowers) + ' 朵' : '追加 1 次 3 选 1'}
          </button>
        </div>

        <div class="workshop-item">
          <div class="workshop-item-head">
            <span>${pxImg('heart', 18)} 暖春心灯扩容</span>
            <span class="price-pill">${pxImg('flower', 12)} ×3</span>
          </div>
          <div class="workshop-item-desc">永久最大生命上限 +1 并回满该格（上限 5 颗）</div>
          <button type="button" class="oak-btn sm primary" id="btn-ws-expand" ${canExpand ? '' : 'disabled'}>
            ${world.maxHearts >= 5 ? '已达上限 5 颗' : world.driedFlowers < 3 ? '还差 ' + (3 - world.driedFlowers) + ' 朵' : '永久扩容 (+1 上限)'}
          </button>
        </div>

        <div class="workshop-item">
          <div class="workshop-item-head">
            <span>${pxImg('flower', 18)} 伙伴干花升星</span>
            <span class="price-pill">${pxImg('flower', 12)} ×2</span>
          </div>
          <div class="workshop-knot-list">${knotUpgradeBtns}</div>
        </div>
      </div>`;

    let bodyHtml = '';
    if (draftTab === 'relics') {
      bodyHtml = relicsBodyHtml;
    } else if (draftTab === 'gift') {
      bodyHtml = `
        <div class="draft-memory-ribbon" id="draft-memory-ribbon">
          ${buildDraftPreviewRibbonContent(world, hoveredKeepsake)}
        </div>
        <div class="awaken-grid">
          ${
            giftCardsHtml ||
            '<div class="empty-gift-note">全部 8 件信物均已赠出！可在「编织改件」或「干花工坊」强化后直接出发。</div>'
          }
        </div>`;
    } else {
      bodyHtml = workshopHtml;
    }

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
              <button type="button" class="draft-tab-btn ${draftTab === 'relics' ? 'active' : ''}" id="tab-draft-relics">
                编织改件${world.draftRelicPicksLeft > 0 ? ` (${world.draftRelicPicksLeft})` : ' ✓'}
              </button>
              <button type="button" class="draft-tab-btn ${draftTab === 'gift' ? 'active' : ''}" id="tab-draft-gift">赠出信物</button>
              <button type="button" class="draft-tab-btn ${draftTab === 'workshop' ? 'active' : ''}" id="tab-draft-workshop">
                ${pxImg('flower', 13)} 干花工坊 (${world.driedFlowers})
              </button>
            </div>
          </div>

          <div class="campfire-body">${bodyHtml}</div>

          <div class="campfire-footer">
            <span class="campfire-hint">已装配 ${world.relics.size} 枚改件 · 点击左上角护符可调序 · 选完改件后赠出信物或直接出发</span>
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
              <div class="stat-tile-lbl">${win ? '倾心赠出' : '编织改件'}</div>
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
                : '<b>检修手记：</b>绕柱/顺风/借火命中敌人可触发限时【织绒护盾】抵挡掉血；过关优先搭配【编织改件】与感官赠礼激发双元素共鸣！'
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
