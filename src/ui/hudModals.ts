import { DOCTRINES, DOCTRINE_MAP } from '../data/buildTree';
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

export type DraftTabId = 'gift' | 'doctrine' | 'workshop';

function mask(world: GameWorld, text: string): string {
  return maskTextWithLovePreserved(text, world.hasSenseActive('pen'));
}

function buildPersonalMemorySentence(world: GameWorld): string {
  if (world.giftedHistory.length > 0) {
    const uniqueKsNames = Array.from(
      new Set(world.giftedHistory.map((g) => `【${KEEPSAKE_MAP[g.keepsakeId].name}】`))
    );
    const uniqueTravelers = new Set(world.giftedHistory.map((g) => g.companionId)).size;
    const shown =
      uniqueKsNames.length <= 4
        ? uniqueKsNames.join('')
        : `${uniqueKsNames.slice(0, 4).join('')}等 ${uniqueKsNames.length} 件信物`;
    return `这一夜，你把 ${shown} 留给了风雪里的 ${uniqueTravelers} 位旅人，最后把仅剩 275px 的红围巾留给了她。`;
  }
  return '这一夜，你紧握她留下的全部信物独自穿行风雪，在山顶把最后 275px 的红围巾留给了她。';
}

export function buildDraftPreviewRibbonContent(
  world: GameWorld,
  ksId: KeepsakeId | null
): string {
  if (!ksId) {
    return `<span>悬停下方信物或底栏 <b>[1]~[8]</b>，外部雪镇会<b>实时试穿失去该感官后的世界</b>；点击赠出唤醒伙伴并拉长红线。</span>`;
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
  // 1. 主标题页：克制 2 行童话引言 + 3 枚轻盈键帽 + 舒展留白
  if (world.phase === 'title') {
    return `
      <div class="modal-backdrop">
        <div class="banana-modal banana-title-modal" style="background-image:url('./assets/ui/modal_title_frame.png');">
          <div class="title-header-block">
            <h1 class="logo-title">Less Than Three <span class="logo-heart">&lt;3</span></h1>
            <div class="title-subtitle">《小于三》 · 致长夜尽头的星光</div>
          </div>

          <p class="poetic-quote">
            你是铜壳发条机器人 <b>UNIT-143</b>——她把光、色彩与旋律装进你胸口，沉睡在雪山之巅。<br/>
            越过五座冬夜险境，每把零件留给风雪旅人，你便残缺一分，却离「&lt;3」的真意更近一步。
          </p>

          <div class="controls-keycaps">
            <span class="keycap-pill"><b>指针 / WASD</b> 滑行画圈</span>
            <span class="keycap-pill"><b>左键 / 空格</b> 轻跃或重拳</span>
            <span class="keycap-pill"><b>[1]~[8]</b> 轻触随身信物</span>
          </div>

          <div class="title-cta-row">
            <button class="oak-btn primary lg" id="btn-start-standard">踏入雪夜远征（五夜）</button>
            <button class="oak-btn secondary" id="btn-start-quick">三夜速览终局</button>
          </div>
        </div>
      </div>`;
  }

  // 2. 林间篝火整备弹窗：3 短页签（赠出信物 | 重构机芯 | 干花工坊）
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

    const doctrineCardsHtml = DOCTRINES.map((d) => {
      const curLv = world.doctrineLevels[d.id] || 0;
      const isEquipped = world.doctrine === d.id;
      const nextLv = isEquipped ? Math.min(3, curLv + 1) : Math.max(1, curLv);
      const actionLabel = isEquipped
        ? curLv >= 3
          ? '已满级 Lv.3'
          : `升级至 Lv.${nextLv}`
        : curLv > 0
        ? `切回 Lv.${curLv}`
        : '重构机芯 Lv.1';
      return `
        <button type="button" class="doctrine-card ${isEquipped ? 'equipped' : ''}" data-doctrine-id="${d.id}">
          <div class="doctrine-card-head">
            <span class="doctrine-card-title">${pxImg(d.icon, 18)} ${d.name.split('·')[0]}</span>
            <span class="doctrine-tag">${d.badge}</span>
          </div>
          <div class="doctrine-card-desc">${d.shortSummary}</div>
          <div class="doctrine-card-foot">
            <span class="doctrine-lv-dots">${'★'.repeat(curLv)}${'☆'.repeat(3 - curLv)}</span>
            <span class="doctrine-action">${actionLabel}</span>
          </div>
        </button>`;
    }).join('');

    const curDoc = DOCTRINE_MAP[world.doctrine];
    const canHeal = world.driedFlowers >= 1 && world.hearts < world.maxHearts;
    const canDocUp = world.driedFlowers >= 2 && world.doctrineTier < 3;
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
        <span class="workshop-source">击杀精英 +1 · 小Boss +3 · 高温救人 +1（工坊强化不占用本夜主选）</span>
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
            <span>${pxImg(curDoc.icon, 18)} 机芯精调</span>
            <span class="price-pill">${pxImg('flower', 12)} ×2</span>
          </div>
          <div class="workshop-item-desc">当前【${curDoc.name.split('·')[0]}】立即升至 Lv.${Math.min(3, world.doctrineTier + 1)}</div>
          <button type="button" class="oak-btn sm" id="btn-ws-doctrine" ${canDocUp ? '' : 'disabled'}>
            ${world.doctrineTier >= 3 ? '已满级 Lv.3' : world.driedFlowers < 2 ? '还差 ' + (2 - world.driedFlowers) + ' 朵' : '消耗淬炼 (+1 Lv)'}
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
    if (draftTab === 'gift') {
      bodyHtml = `
        <div class="draft-memory-ribbon" id="draft-memory-ribbon">
          ${buildDraftPreviewRibbonContent(world, hoveredKeepsake)}
        </div>
        <div class="awaken-grid">
          ${
            giftCardsHtml ||
            '<div class="empty-gift-note">全部 8 件信物均已赠出！可切换「重构机芯」或「干花工坊」，或直接整装出发。</div>'
          }
        </div>`;
    } else if (draftTab === 'doctrine') {
      bodyHtml = `<div class="doctrine-grid">${doctrineCardsHtml}</div>`;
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
              <button type="button" class="draft-tab-btn ${draftTab === 'gift' ? 'active' : ''}" id="tab-draft-gift">赠出信物</button>
              <button type="button" class="draft-tab-btn ${draftTab === 'doctrine' ? 'active' : ''}" id="tab-draft-doctrine">重构机芯</button>
              <button type="button" class="draft-tab-btn ${draftTab === 'workshop' ? 'active' : ''}" id="tab-draft-workshop">
                ${pxImg('flower', 13)} 干花工坊 (${world.driedFlowers})
              </button>
            </div>
          </div>

          <div class="campfire-body">${bodyHtml}</div>

          <div class="campfire-footer">
            <span class="campfire-hint">提示：点击左上角护符可调整触发顺序 · 干花工坊购买不消耗本夜主选</span>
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
              <div class="stat-tile-val">${win ? `${world.giftedHistory.length} 件` : `${world.driedFlowers} 朵`}</div>
              <div class="stat-tile-lbl">${win ? '倾心赠出' : '携行干花'}</div>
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
                : '<b>检修手记：</b>轻跃无敌帧可劈碎裁缝蛛的冰丝墙；篝火干花工坊可兑换热可可回血、伙伴升星与永久心灯扩容！'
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
            <button class="oak-btn" id="btn-back-title">回到雪夜路牌</button>
          </div>
        </div>
      </div>`;
  }

  return '';
}
