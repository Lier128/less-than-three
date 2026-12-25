import { sound } from '../audio/soundEngine';
import { COMPANION_MAP, KEEPSAKES, KEEPSAKE_MAP } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { getPixelIconUrl } from '../render/pixelIcons';
import { KeepsakeId } from '../types';

function pxImg(key: string, size = 24): string {
  return `<img class="px-icon" src="${getPixelIconUrl(key, 3)}" width="${size}" height="${size}" alt="${key}" />`;
}

export class HudController {
  private root: HTMLElement;
  private world: GameWorld;
  private hoveredKeepsake: KeepsakeId | null = null;
  private selectedKnotForSwap: number | null = null;

  constructor(root: HTMLElement, world: GameWorld) {
    this.root = root;
    this.world = world;
    this.world.onHudDirty = () => this.render();
    this.render();
  }

  /** 高频实时刷新：倒计时、线长增速、5秒防剪金丝倒计时、蓄力冲锋状态与底部 1~8 主动冷却蒙版！ */
  public tickClockOnly(): void {
    const w = this.world;
    const timerEl = this.root.querySelector('#clock-timer-val');
    if (timerEl) {
      if (w.phase === 'finale_p2_knot') {
        timerEl.textContent = w.playerFrozenStatue ? '点击中央唤醒破晓' : '绕她闭合最后一圈';
      } else {
        timerEl.textContent = `距黎明 ${Math.max(0, Math.ceil(w.waveTimer))}s`;
      }
    }
    const subEl = this.root.querySelector('#clock-sub-val');
    if (subEl) {
      const comboTxt = w.comboCount >= 2 ? ` · 连环结 ×${w.comboCount}` : '';
      subEl.textContent = `已斩杀 ${w.totalKills} 只怪${comboTxt}`;
    }
    const spoolEl = this.root.querySelector('#live-spool-growth');
    if (spoolEl) {
      const spdBonus = Math.round(Math.min(48, w.killSpeedPct));
      spoolEl.textContent = `线长 ${w.getMaxScarfLength()}px · 冰刀 +${spdBonus}%`;
    }

    const silkEl = this.root.querySelector('#silk-immunity-box') as HTMLElement | null;
    if (silkEl) {
      if (w.yarnCutImmunityTimer > 0) {
        silkEl.style.display = 'flex';
        silkEl.textContent = `金丝免剪保护 ${w.yarnCutImmunityTimer.toFixed(1)}s`;
      } else {
        silkEl.style.display = 'none';
      }
    }

    const dashEl = this.root.querySelector('#btn-dash-hint');
    if (dashEl) {
      dashEl.classList.remove('charging', 'invincible');
      if (w.chargeDashTimer > 0) {
        dashEl.classList.add('invincible');
        dashEl.textContent = '无敌冲锋撞怪中！';
      } else if (w.chargeRatio > 0) {
        dashEl.classList.add('charging');
        const pct = Math.round(w.chargeRatio * 100);
        dashEl.textContent = pct >= 100 ? '满蓄！松开无敌冲锋' : `蓄力冲锋 ${pct}%`;
      } else if (w.dashCd > 0.05) {
        dashEl.textContent = `冲锋冷却 ${w.dashCd.toFixed(1)}s`;
      } else {
        dashEl.textContent = '[左键/空格] 点按冲刺 · 长按无敌冲锋';
      }
    }

    // 实时更新底部 1~8 主动信物道具冷却遮罩
    for (const ks of KEEPSAKES) {
      const mask = this.root.querySelector(`#cd-mask-${ks.id}`) as HTMLElement | null;
      if (!mask) continue;
      const cd = w.activeCds[ks.id];
      if (w.bodyKeepsakes.has(ks.id) && cd > 0.05) {
        mask.style.display = 'flex';
        mask.textContent = `${cd.toFixed(1)}s`;
      } else {
        mask.style.display = 'none';
      }
    }
  }

  private maskText(text: string): string {
    if (this.world.hasSenseActive('pen')) return text;
    return text.replace(/[\u4e00-\u9fa5A-Za-z]/g, (ch, i) =>
      ['✦', '✧', '☽', '⋆', '◈'][i % 5] ?? ch
    );
  }

  public render(): void {
    const w = this.world;
    const emptyCount = 8 - w.bodyKeepsakes.size;
    const heartsStr =
      '♥'.repeat(Math.max(0, w.hearts)) + '♡'.repeat(Math.max(0, w.maxHearts - w.hearts));
    const spdBonus = Math.round(Math.min(48, w.killSpeedPct));

    // 1. 左上角立体木雕黄铜护符挂牌带
    let plaquesHtml = '';
    for (let i = 0; i < 5; i++) {
      const knot = w.knots[i];
      if (knot) {
        const comp = COMPANION_MAP[knot.companionId];
        const ks = knot.keepsakeId ? KEEPSAKE_MAP[knot.keepsakeId] : null;
        const isSelected = this.selectedKnotForSwap === i;
        plaquesHtml += `
          <div class="talisman-plaque" data-knot-idx="${i}"
               style="${isSelected ? 'outline: 3px solid #e84855;' : ''}"
               title="${comp.name}：${comp.effectDesc}${ks ? ` | 已觉醒 ${ks.knotModTitle}` : ''}">
            <span class="talisman-rivet"></span>
            <div class="talisman-icon-frame">${pxImg(comp.icon, 24)}</div>
            <div class="talisman-meta">
              <div class="talisman-name">${comp.name}</div>
              <div class="talisman-stat-pill" style="background:${comp.accentColor};color:#2b160e;">
                ${ks ? ks.knotModTitle.replace(/[【】]/g, '') : comp.shortStat}
              </div>
            </div>
            ${
              ks
                ? `<div class="talisman-socket-gem" title="已镶嵌：${ks.name} ${ks.knotModTitle}">${pxImg(ks.icon, 14)}</div>`
                : ''
            }
            <span class="talisman-stars">${'★'.repeat(knot.stars)}</span>
          </div>`;
      } else {
        plaquesHtml += `<div class="talisman-empty">护符槽 ${i + 1}</div>`;
      }
    }

    // 2. 底部 1~8 主动战术道具栏（战斗中按数字键 1~8 或直接鼠标点击即可释放技能！）
    const slotsHtml = KEEPSAKES.map((ks) => {
      const intact = w.bodyKeepsakes.has(ks.id);
      const isDrafting = w.phase === 'draft' && intact;
      const cd = w.activeCds[ks.id];
      return `
        <div class="keepsake-slot ${intact ? '' : 'gifted'}"
             data-ks-id="${ks.id}"
             style="${isDrafting ? 'outline: 2px solid #e84855;' : ''}">
          <span class="slot-num">${ks.slotKey}</span>
          ${intact ? pxImg(ks.icon, 24) : pxImg('flower', 22)}
          <span class="slot-skill-tag">${intact ? ks.activeSkillName.slice(0, 4) : '已觉醒'}</span>
          <div class="slot-cd-mask" id="cd-mask-${ks.id}" style="display:${
        intact && cd > 0.05 ? 'flex' : 'none'
      };">${cd.toFixed(1)}s</div>
        </div>`;
    }).join('');

    let tooltipHtml = '';
    if (this.hoveredKeepsake) {
      const ks = KEEPSAKE_MAP[this.hoveredKeepsake];
      const intact = w.bodyKeepsakes.has(ks.id);
      tooltipHtml = `
        <div class="oak-panel hover-tooltip">
          <div style="font-weight:900;font-size:13px;color:#8c3b16;display:flex;align-items:center;gap:6px;">
            ${pxImg(ks.icon, 18)} [${ks.slotKey}] ${this.maskText(ks.name)}
            ${
              intact
                ? `<span style="color:#d94350;">（按 [${ks.slotKey}] 释放主动技 · 拆件时实时预览）</span>`
                : '（已镶嵌至护符 · 永久增幅生效中）'
            }
          </div>
          <div><b>主动道具技 (${ks.activeSkillCd}s)：</b>${this.maskText(ks.activeSkillDesc)}</div>
          <div style="color:#8c3b16;"><b>拆给伙伴觉醒：</b>${ks.knotModTitle} ${this.maskText(ks.knotModDesc)}</div>
        </div>`;
    }

    const waveTitle = w.isFinale
      ? '山顶破碎星穹天文台 · 终局'
      : `冬夜风雪 · 第 ${w.wave} / ${w.maxWaves} 波`;

    this.root.innerHTML = `
      <div class="hud-top-left">
        <div class="oak-panel status-badge">
          <div class="status-top-line">
            <span>UNIT-143</span>
            <span class="hearts-row">${heartsStr}</span>
            <span style="display:inline-flex;align-items:center;gap:2px;" title="冬日干花">
              ${pxImg('flower', 16)}×${w.driedFlowers}
            </span>
          </div>
          <div class="growth-pill-bar">
            ${pxImg('spool', 15)}
            <span id="live-spool-growth">线长 ${w.getMaxScarfLength()}px · 冰刀 +${spdBonus}%</span>
          </div>
          <div class="silk-immunity-pill" id="silk-immunity-box" style="display:${
            w.yarnCutImmunityTimer > 0 ? 'flex' : 'none'
          };">
            金丝免剪保护 ${w.yarnCutImmunityTimer.toFixed(1)}s
          </div>
        </div>
        <div class="talisman-rack">
          ${plaquesHtml}
        </div>
      </div>

      <div class="oak-panel hud-top-right">
        <div>${waveTitle}</div>
        <div class="clock-timer" id="clock-timer-val">距黎明 ${Math.ceil(w.waveTimer)}s</div>
        <div id="clock-sub-val" style="font-size:11px;color:#7a4b2a;">已斩杀 ${w.totalKills} 只怪</div>
      </div>

      ${tooltipHtml}
      ${this.buildModalHtml()}

      <div class="hud-bottom-bar">
        <div class="keycap-hint" id="btn-dash-hint">[左键/空格] 点按冲刺 · 长按无敌冲锋</div>
        <div class="oak-panel hotbar-slots" title="战斗中按数字键 1~8 或直接点击图标，释放对应信物主动技能！">
          ${slotsHtml}
        </div>
        <div class="empty-bonus-tag" title="每拆出一件信物，围巾永久+130px且全局倍率+0.6×">
          空槽增幅 +${emptyCount}
        </div>
        <div class="keycap-hint" id="btn-pen-hint">[8/E] 闪电封口</div>
      </div>
    `;

    this.bindEvents();
  }

  private buildModalHtml(): string {
    const w = this.world;

    if (w.phase === 'title') {
      return `
        <div class="modal-backdrop">
          <div class="oak-panel title-card">
            <div style="font-size:12px;font-weight:900;color:#8c4b20;letter-spacing:1px;">
              TOP-DOWN RED-YARN SPOOL ROGUELIKE · UNIT-143
            </div>
            <h1 class="logo-title">Less Than Three <span class="logo-heart">&lt;3</span></h1>
            <div style="font-size:15px;font-weight:800;margin:2px 0 10px;">《小于三》· 红毛线画圈爆破肉鸽</div>
            <p style="font-size:13px;line-height:1.6;margin:0 0 12px;color:#5a321e;">
              背着旋转毛线轴在俯视冰场极速漂移，<b>首尾相撞闭合麻花红毛线即可全彩绞杀怪群</b>！<br/>
              <b>杀怪实时吸收毛线变长提速</b>；<b>绕冰晶救伙伴当场入队</b>；<b>圈住篝火触发全场烈焰火球大喷发</b>！
            </p>
            <div style="background:#e5ca96;border-radius:6px;padding:8px 12px;font-size:12px;margin-bottom:14px;text-align:left;line-height:1.65;">
              <b>爽快操作：</b>鼠标指哪滑哪 ▸ <b>左键/空格</b> 点按冲刺、<b>长按蓄力无敌冲锋撞飞怪群</b> ▸ <b>数字键 [1]~[8]</b> 释放下方信物主动技！
            </div>
            <div>
              <button class="oak-btn primary" id="btn-start-standard">▸ 开始冬夜远征（5波 + 山顶守护战）</button>
              <button class="oak-btn secondary" id="btn-start-quick">▸ 极夜速通 · 评委模式（3波高倍直通终局）</button>
            </div>
          </div>
        </div>`;
    }

    if (w.phase === 'draft' && w.currentDraftCompanion) {
      const comp = COMPANION_MAP[w.currentDraftCompanion];
      const intactList = KEEPSAKES.filter((k) => w.bodyKeepsakes.has(k.id));
      const cardsHtml = intactList
        .map(
          (k) => `
          <div class="awaken-option-card" data-gift-ks="${k.id}">
            <div style="display:flex;align-items:center;justify-content:space-between;font-weight:900;font-size:12px;color:#3e1f14;">
              <span>${pxImg(k.icon, 18)} [${k.slotKey}] ${k.name}</span>
            </div>
            <div style="font-size:12px;font-weight:900;color:#b82937;margin:3px 0 2px;">
              ➔ ${k.knotModTitle}
            </div>
            <div style="font-size:11px;color:#4a2a18;line-height:1.35;">
              ${this.maskText(k.knotModDesc)}
            </div>
          </div>`
        )
        .join('');

      return `
        <div class="modal-backdrop">
          <div class="oak-panel draft-card">
            <div class="draft-header">
              <div class="portrait-box">${pxImg(comp.icon, 40)}</div>
              <div style="flex:1;">
                <div style="font-weight:900;font-size:16px;">
                  篝火觉醒 · 为【${comp.name}（${comp.shortStat}）】镶嵌一件信物化作常驻神技！
                </div>
                <div style="font-size:12px;color:#7a4b2a;margin:2px 0;">
                  提示：镶嵌将献祭该信物的<b>主动按键技与感官</b>，换取<b>永久自动超强觉醒 + 线长+130px + 全局倍率+0.6×</b>！
                </div>
              </div>
            </div>

            <div class="awaken-grid">
              ${cardsHtml || '<div style="grid-column:span 4;text-align:center;">已献祭全部信物！</div>'}
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <span style="font-size:11px;color:#6b3e20;">
                <b>绿邮筒调序：</b>点击左上角两块木雕护符牌可调换连乘顺序（Shift+点击互换信物）
              </span>
              <div>
                <button class="oak-btn secondary" id="btn-upgrade-star" ${w.knots.length === 0 ? 'disabled' : ''}>
                  ${pxImg('flower', 15)} 保留全部主动道具：护符直接升 +1★
                </button>
                <button class="oak-btn" id="btn-heal-cocoa">
                  ♥ 保留道具：喝热可可 +1 颗心
                </button>
              </div>
            </div>
          </div>
        </div>`;
    }

    if (w.phase === 'finale_p2_knot' && w.playerFrozenStatue) {
      return `
        <div class="modal-backdrop" style="background:rgba(10,14,26,0.28);">
          <div class="oak-panel title-card" style="width:490px;">
            <div style="font-size:15px;font-weight:900;color:#8c3b16;margin-bottom:8px;">
              你把最后一个全彩守护死结留给了她，自己在风雪中化作冰雕……
            </div>
            <p style="font-size:13px;margin:0 0 12px;">
              圈内的她睁开了双眼，握紧了那条挂满木雕护符的麻花红毛线。
            </p>
            <button class="oak-btn primary" id="btn-finale-awaken" style="font-size:16px;padding:12px 24px;">
              ♥ 拉动红毛线 · 全屏编织破晓 &lt;3 ♥
            </button>
          </div>
        </div>`;
    }

    // 精心设计的星露谷×风来之国手账风【战败熄灯 / 破晓凯旋】远征纪念牌
    if (w.phase === 'victory' || w.phase === 'gameover') {
      const win = w.phase === 'victory';
      const bondCount = w.knots.length;
      const headline = win
        ? bondCount >= 2
          ? '破晓归还 · 我 爱 你 &lt;3'
          : '微光破晓 · 我 _ 你 &lt;3'
        : '寒夜熄灯 · 发条停摆';
      const subline = win
        ? 'UNIT-143 寻呼机密码已解码：1 (I) · 4 (LOVE) · 3 (YOU)'
        : `停步于第 ${w.wave} 波风雪 · 胸口余温尚存，篝火仍在守候`;

      const forgedIcons =
        w.knots.length > 0
          ? w.knots
              .map((k) => {
                const c = COMPANION_MAP[k.companionId];
                return `<span style="display:inline-flex;align-items:center;gap:4px;background:#3e1f14;color:#ffd166;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:800;">${pxImg(
                  c.icon,
                  16
                )} ${c.name}${'★'.repeat(k.stars)}</span>`;
              })
              .join(' ')
          : '<span style="font-size:12px;color:#7a4b2a;">本局尚未结下护符羁绊</span>';

      return `
        <div class="modal-backdrop">
          <div class="oak-panel chronicle-card">
            <div class="chronicle-banner ${win ? 'victory' : 'defeat'}">
              <div class="chronicle-emblem">
                ${pxImg(win ? 'dawn_crown' : 'broken_lantern', 40)}
              </div>
              <div style="font-size:24px;font-weight:900;letter-spacing:1px;">${headline}</div>
              <div style="font-size:12px;opacity:0.9;">${subline}</div>
            </div>

            <div class="chronicle-body">
              <div class="stat-ledger-grid">
                <div class="stat-tile">
                  <div class="stat-tile-val">${w.totalKills}</div>
                  <div class="stat-tile-lbl">斩杀寒潮怪</div>
                </div>
                <div class="stat-tile">
                  <div class="stat-tile-val">${w.getMaxScarfLength()}px</div>
                  <div class="stat-tile-lbl">峰值红线长</div>
                </div>
                <div class="stat-tile">
                  <div class="stat-tile-val">${w.maxSingleLoopDamage.toLocaleString()}</div>
                  <div class="stat-tile-lbl">最高单圈爆发</div>
                </div>
                <div class="stat-tile">
                  <div class="stat-tile-val">${bondCount} / 5</div>
                  <div class="stat-tile-lbl">结下木雕护符</div>
                </div>
              </div>

              <div style="margin-bottom:12px;display:flex;justify-content:center;flex-wrap:wrap;gap:6px;">
                ${forgedIcons}
              </div>

              <div class="tip-ribbon">
                ${
                  win
                    ? '<b>远征手记：</b><i>“Every gift made me less — until your love made us whole.”</i> 尝试在下一局拆空更多感官冲击十万级单圈爆发！'
                    : '<b>破局锦囊：</b>被围困时<b>长按左键蓄力无敌冲锋</b>可直接撞飞怪群；战斗中随时按<b>数字键 [1]~[8]</b> 释放下方信物主动技（如 [5]全屏时停、[8]闪电强行成圈），把<b>篝火</b>圈入环内更能引爆全场火球雨！'
                }
              </div>

              <div>
                ${
                  !win && w.isFinale
                    ? `<button class="oak-btn secondary" id="btn-retry-finale">↺ 从山顶天文台重打终局</button>`
                    : ''
                }
                <button class="oak-btn primary" id="btn-retry-same">
                  ↺ 立即重开本模式（${w.quickJudgeMode ? '极夜速通' : '标准远征'}）
                </button>
                <button class="oak-btn" id="btn-back-title">⌂ 返回主菜单</button>
              </div>
            </div>
          </div>
        </div>`;
    }

    return '';
  }

  private bindEvents(): void {
    const w = this.world;
    this.root.querySelector('#btn-start-standard')?.addEventListener('click', () => w.startNewRun(false));
    this.root.querySelector('#btn-start-quick')?.addEventListener('click', () => w.startNewRun(true));
    this.root.querySelector('#btn-retry-same')?.addEventListener('click', () => w.startNewRun(w.quickJudgeMode));
    this.root.querySelector('#btn-dash-hint')?.addEventListener('click', () => w.triggerDash());
    this.root.querySelector('#btn-pen-hint')?.addEventListener('click', () => w.triggerLightningClose());
    this.root.querySelector('#btn-finale-awaken')?.addEventListener('click', () => w.triggerFinaleHeartSupernova());
    this.root.querySelector('#btn-retry-finale')?.addEventListener('click', () => {
      w.hearts = 3;
      w.beginWave(w.maxWaves + 1);
    });
    this.root.querySelector('#btn-back-title')?.addEventListener('click', () => {
      w.shakeMag = 0;
      w.phase = 'title';
      this.render();
    });

    const previewBind = (el: Element, ksId: KeepsakeId, triggerSensoryPreview: boolean) => {
      el.addEventListener('mouseenter', () => {
        this.hoveredKeepsake = ksId;
        if (triggerSensoryPreview && w.bodyKeepsakes.has(ksId)) {
          w.hoverPreviewKeepsake = ksId;
          w.syncAudioSense();
        }
        this.updateTooltipInPlace();
      });
      el.addEventListener('mouseleave', () => {
        this.hoveredKeepsake = null;
        if (w.hoverPreviewKeepsake === ksId) {
          w.hoverPreviewKeepsake = null;
          w.syncAudioSense();
        }
        this.updateTooltipInPlace();
      });
    };

    // 底部 1~8 快捷栏：战斗中点击直接释放主动技能；篝火整备时悬停试穿感官、点击拆件镶嵌！
    this.root.querySelectorAll('[data-ks-id]').forEach((el) => {
      const ksId = el.getAttribute('data-ks-id') as KeepsakeId;
      previewBind(el, ksId, w.phase === 'draft');
      el.addEventListener('click', () => {
        if (w.phase === 'draft' && w.bodyKeepsakes.has(ksId)) {
          this.confirmGiftKeepsake(ksId);
        } else if (w.phase === 'playing' || w.phase === 'finale_p1') {
          w.useBodyKeepsakeActive(ksId);
        }
      });
    });

    this.root.querySelectorAll('[data-gift-ks]').forEach((el) => {
      const ksId = el.getAttribute('data-gift-ks') as KeepsakeId;
      previewBind(el, ksId, true);
      el.addEventListener('click', () => this.confirmGiftKeepsake(ksId));
    });

    this.root.querySelector('#btn-upgrade-star')?.addEventListener('click', () => {
      const target =
        w.knots.find((k) => k.companionId === w.currentDraftCompanion) ?? w.knots[0];
      if (target) {
        target.stars = Math.min(3, target.stars + 1);
        sound.playRescueChime();
      }
      this.advanceAfterDraft();
    });

    this.root.querySelector('#btn-heal-cocoa')?.addEventListener('click', () => {
      w.hearts = Math.min(w.maxHearts, w.hearts + 1);
      sound.playRescueChime();
      this.advanceAfterDraft();
    });

    this.root.querySelectorAll('[data-knot-idx]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        const idx = Number(el.getAttribute('data-knot-idx'));
        if (w.phase === 'playing' || w.phase === 'finale_p1') return;
        if (this.selectedKnotForSwap === null) {
          this.selectedKnotForSwap = idx;
        } else if (this.selectedKnotForSwap === idx) {
          this.selectedKnotForSwap = null;
        } else {
          const a = w.knots[this.selectedKnotForSwap];
          const b = w.knots[idx];
          if ((ev as MouseEvent).shiftKey) {
            const tmpKs = a.keepsakeId;
            a.keepsakeId = b.keepsakeId;
            b.keepsakeId = tmpKs;
          } else {
            w.knots[this.selectedKnotForSwap] = b;
            w.knots[idx] = a;
          }
          this.selectedKnotForSwap = null;
          sound.playGraze();
        }
        this.render();
      });
    });
  }

  private updateTooltipInPlace(): void {
    const old = this.root.querySelector('.hover-tooltip');
    if (old) old.remove();
    if (!this.hoveredKeepsake) return;
    const ks = KEEPSAKE_MAP[this.hoveredKeepsake];
    const intact = this.world.bodyKeepsakes.has(ks.id);
    const div = document.createElement('div');
    div.className = 'oak-panel hover-tooltip';
    div.innerHTML = `
      <div style="font-weight:900;font-size:13px;color:#8c3b16;display:flex;align-items:center;gap:6px;">
        ${pxImg(ks.icon, 18)} [${ks.slotKey}] ${this.maskText(ks.name)}
        ${
          intact
            ? `<span style="color:#d94350;">（按 [${ks.slotKey}] 释放主动技）</span>`
            : '（已镶嵌至护符 · 永久增幅生效中）'
        }
      </div>
      <div><b>主动道具技 (${ks.activeSkillCd}s)：</b>${this.maskText(ks.activeSkillDesc)}</div>
      <div style="color:#8c3b16;"><b>拆给伙伴觉醒：</b>${ks.knotModTitle} ${this.maskText(ks.knotModDesc)}</div>
    `;
    this.root.appendChild(div);
  }

  private confirmGiftKeepsake(ksId: KeepsakeId): void {
    const w = this.world;
    if (!w.currentDraftCompanion || !w.bodyKeepsakes.has(ksId)) return;
    w.bodyKeepsakes.delete(ksId);
    w.hoverPreviewKeepsake = null;

    const existing = w.knots.find((k) => k.companionId === w.currentDraftCompanion);
    if (existing) {
      existing.keepsakeId = ksId;
      existing.pulseTimer = 0.7;
    } else {
      const newKnot = {
        uid: `${w.currentDraftCompanion}_${ksId}_${Date.now()}`,
        companionId: w.currentDraftCompanion,
        keepsakeId: ksId,
        stars: 1,
        pulseTimer: 0.7,
        autoFireCd: 0.4,
      };
      if (w.knots.length >= 5) w.knots[w.knots.length - 1] = newKnot;
      else w.knots.push(newKnot);
    }

    sound.playRescueChime();
    this.advanceAfterDraft();
  }

  private advanceAfterDraft(): void {
    const w = this.world;
    this.hoveredKeepsake = null;
    this.selectedKnotForSwap = null;
    w.hoverPreviewKeepsake = null;
    if (w.rescuedQueue.length > 0) {
      w.currentDraftCompanion = w.rescuedQueue.shift() ?? null;
      w.syncAudioSense();
      this.render();
    } else {
      w.currentDraftCompanion = null;
      w.beginWave(w.wave + 1);
    }
  }
}
