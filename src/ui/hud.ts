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

  public tickClockOnly(): void {
    const w = this.world;
    const timerEl = this.root.querySelector('#clock-timer-val');
    if (timerEl) {
      if (w.phase === 'finale_p2_knot') {
        timerEl.textContent = w.playerFrozenStatue ? '轻点雪地唤醒破晓' : '绕她织完最后圆环';
      } else {
        timerEl.textContent = `距破晓 ${Math.max(0, Math.ceil(w.waveTimer))}s`;
      }
    }
    const subEl = this.root.querySelector('#clock-sub-val');
    if (subEl) {
      const comboTxt = w.comboCount >= 2 ? ` · 连环结 ×${w.comboCount}` : '';
      subEl.textContent = `已驱散 ${w.totalKills} 道寒影${comboTxt}`;
    }
    const spoolEl = this.root.querySelector('#live-spool-growth');
    if (spoolEl) {
      const spdBonus = Math.round(Math.min(48, w.killSpeedPct));
      spoolEl.textContent = `红线 ${w.getMaxScarfLength()}px · 冰刀 +${spdBonus}%`;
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
      dashEl.classList.remove('charging', 'invincible', 'unlocked');
      if (w.isChargeDashUnlocked) dashEl.classList.add('unlocked');
      if (w.chargeDashTimer > 0) {
        dashEl.classList.add('invincible');
        dashEl.textContent = '破阵无敌冲锋中！';
      } else if (w.chargeRatio > 0) {
        dashEl.classList.add('charging');
        const pct = Math.round(w.chargeRatio * 100);
        dashEl.textContent = pct >= 100 ? '满蓄！松开破阵冲锋' : `蓄力破阵 ${pct}%`;
      } else if (w.dashCd > 0.05) {
        dashEl.textContent = `轻跃冷却 ${w.dashCd.toFixed(1)}s`;
      } else if (w.isChargeDashUnlocked) {
        dashEl.textContent = '[左键/空格] 长按蓄力破阵冲锋';
      } else {
        dashEl.textContent = '[左键/空格] 轻跃封口';
      }
    }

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

  /** 白羽钢笔彩蛋「忘字不忘爱」：密文加密时永远保留「我、爱、你、她、暖、心、♥、<、3」 */
  private maskText(text: string): string {
    if (this.world.hasSenseActive('pen')) return text;
    const keep = new Set(['我', '爱', '你', '她', '暖', '心', '♥', '<', '3']);
    return text.replace(/[\u4e00-\u9fa5A-Za-z]/g, (ch, i) =>
      keep.has(ch) ? ch : (['✦', '✧', '☽', '⋆', '◈'][i % 5] ?? ch)
    );
  }

  public render(): void {
    const w = this.world;
    const emptyCount = 8 - w.bodyKeepsakes.size;
    const heartsStr =
      '♥'.repeat(Math.max(0, w.hearts)) + '♡'.repeat(Math.max(0, w.maxHearts - w.hearts));
    const spdBonus = Math.round(Math.min(48, w.killSpeedPct));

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
               title="${comp.name}：${comp.effectDesc}${ks ? ` | 已赠信物 ${ks.name}` : ''}">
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
                ? `<div class="talisman-socket-gem" title="已赠信物：${ks.name}">${pxImg(ks.icon, 14)}</div>`
                : ''
            }
            <span class="talisman-stars">${'★'.repeat(knot.stars)}</span>
          </div>`;
      } else {
        plaquesHtml += `<div class="talisman-empty">同行位 ${i + 1}</div>`;
      }
    }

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
          <span class="slot-skill-tag">${intact ? ks.activeSkillName.slice(0, 4) : '已赠出'}</span>
          <div class="slot-cd-mask" id="cd-mask-${ks.id}" style="display:${
        intact && cd > 0.05 ? 'flex' : 'none'
      };">${cd.toFixed(1)}s</div>
        </div>`;
    }).join('');

    const waveTitle = w.isFinale
      ? '山顶星穹天文台 · 终夜'
      : `冬夜风雪 · 第 ${w.wave} / ${w.maxWaves} 夜`;

    const dashLabel = w.isChargeDashUnlocked
      ? '[左键/空格] 长按蓄力破阵冲锋'
      : '[左键/空格] 轻跃封口';

    this.root.innerHTML = `
      <div class="hud-top-left">
        <div class="oak-panel status-badge">
          <div class="status-top-line">
            <span>No.143</span>
            <span class="hearts-row">${heartsStr}</span>
            <span style="display:inline-flex;align-items:center;gap:2px;" title="冬日干花">
              ${pxImg('flower', 16)}×${w.driedFlowers}
            </span>
          </div>
          <div class="growth-pill-bar">
            ${pxImg('spool', 15)}
            <span id="live-spool-growth">红线 ${w.getMaxScarfLength()}px · 冰刀 +${spdBonus}%</span>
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
        <div class="clock-timer" id="clock-timer-val">距破晓 ${Math.ceil(w.waveTimer)}s</div>
        <div id="clock-sub-val" style="font-size:11px;color:#7a4b2a;">已驱散 ${w.totalKills} 道寒影</div>
      </div>

      ${this.buildModalHtml()}

      <div class="hud-bottom-bar">
        <div class="keycap-hint ${w.isChargeDashUnlocked ? 'unlocked' : ''}" id="btn-dash-hint">${dashLabel}</div>
        <div class="oak-panel hotbar-slots" title="雪夜中按 [1]~[8] 或点击槽位可轻触随身信物">
          ${slotsHtml}
        </div>
        <div class="empty-bonus-tag" title="每赠出一件信物，红围巾便增长 130px，羁绊共鸣 +0.6×">
          ${pxImg('heart', 14)} 倾心 +${emptyCount}
        </div>
        <div class="keycap-hint" id="btn-pen-hint">[8/E] 闪电合环</div>
      </div>
    `;

    this.bindEvents();
  }

  private buildModalHtml(): string {
    const w = this.world;

    // 1. Nano Banana 主菜单雪夜信使卷轴框 + 温柔冬日童话文案
    if (w.phase === 'title') {
      return `
        <div class="modal-backdrop">
          <div class="banana-modal banana-title-modal" style="background-image:url('./assets/ui/modal_title_frame.png');">
            <div>
              <h1 class="logo-title">Less Than Three <span class="logo-heart">&lt;3</span></h1>
              <div style="font-size:13px;font-weight:900;color:#8c4b20;margin-top:2px;">
                《小于三》 · 致长夜尽头的星光
              </div>
            </div>

            <p class="poetic-quote">
              她把自己的光、色彩与旋律缝进你的胸口，自己沉睡在雪山之巅。<br/>
              <b>滑行牵引红围巾首尾合环</b>，驱散寒影、融化被冰封的旅人；<br/>
              每赠出一件随身信物，你便更残缺一分，却能织出更绵长炽热的春天。
            </p>

            <div class="controls-ribbon">
              <b>指针滑行</b>绕圈合环 · <b>左键/空格</b>轻跃封口 · <b>[1]~[8]</b>轻触随身信物 · <b>圈住火堆</b>唤起烈焰火雨
            </div>

            <div>
              <button class="oak-btn primary" id="btn-start-standard">踏入雪夜远征（五夜 · 山顶破晓）</button>
              <button class="oak-btn secondary" id="btn-start-quick">极夜微光试玩（三夜 · 速览终局）</button>
            </div>
          </div>
        </div>`;
    }

    // 2. Nano Banana 林间篝火热可可整备框（含【解锁流派：发条蓄力破阵】天赋选择！）
    if (w.phase === 'draft' && w.currentDraftCompanion) {
      const comp = COMPANION_MAP[w.currentDraftCompanion];
      const intactList = KEEPSAKES.filter((k) => w.bodyKeepsakes.has(k.id));
      const cardsHtml = intactList
        .map(
          (k) => `
          <div class="awaken-option-card" data-gift-ks="${k.id}">
            <div style="display:flex;align-items:center;gap:4px;font-weight:900;font-size:11.5px;color:#3e1f14;">
              ${pxImg(k.icon, 16)} <span>[${k.slotKey}] 赠出${k.name}</span>
            </div>
            <div style="font-size:11.5px;font-weight:900;color:#b82937;margin:2px 0;">
              ➔ ${k.knotModTitle}
            </div>
            <div style="font-size:10.5px;color:#55311c;line-height:1.3;">
              ${this.maskText(k.knotModDesc)}
            </div>
          </div>`
        )
        .join('');

      const talentBtnHtml = !w.isChargeDashUnlocked
        ? `<button class="oak-btn talent" id="btn-unlock-charge-talent" title="解锁长按左键/空格蓄力无敌冲锋流派，撞飞沿途寒影并触发同行伙伴联动！">
             ${pxImg('postman', 15)} 习得流派：发条蓄力破阵（长按无敌冲锋）
           </button>`
        : '';

      return `
        <div class="modal-backdrop light-veil">
          <div class="banana-modal banana-campfire-modal" style="background-image:url('./assets/ui/modal_campfire_frame.png');">
            <div style="display:flex;align-items:center;gap:12px;border-bottom:1.5px dashed #b57338;padding-bottom:7px;">
              <div style="width:48px;height:48px;background:#3e1f14;border:2px solid #eca95d;border-radius:6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                ${pxImg(comp.icon, 34)}
              </div>
              <div style="flex:1;">
                <div style="font-weight:900;font-size:15px;color:#3e1f14;">
                  林间篝火 · 与【${comp.name}（${comp.shortStat}）】围炉夜话
                </div>
                <div style="font-size:11.5px;color:#6e3f20;margin-top:2px;">
                  “${this.maskText(comp.quoteSaved)}” — 悬停任意信物可实时感受失去它后的冬夜，点击赠出（红线+130px · 共鸣+0.6×）
                </div>
              </div>
            </div>

            <div class="awaken-grid">
              ${cardsHtml || '<div style="grid-column:span 4;text-align:center;font-size:13px;">你已将所有随身信物留给旅人，请在下方温养羁绊或饮下热可可。</div>'}
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <span style="font-size:11px;color:#6e3f20;">
                点击左上角两枚护符可调整结算顺序（Shift+点击互换所赠信物）
              </span>
              <div style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px;">
                ${talentBtnHtml}
                <button class="oak-btn secondary" id="btn-upgrade-star" ${w.knots.length === 0 ? 'disabled' : ''}>
                  ${pxImg('flower', 15)} 留住信物 · 干花温养 (+1★)
                </button>
                <button class="oak-btn" id="btn-heal-cocoa">
                  ${pxImg('cocoa', 15)} 共饮热可可 (+1 ♥)
                </button>
              </div>
            </div>
          </div>
        </div>`;
    }

    // 终局第2阶段完成死结后：不弹大黑框挡住画面，底部浮一条轻盈唤醒提示条！
    if (w.phase === 'finale_p2_knot' && w.playerFrozenStatue) {
      return `
        <div class="oak-panel finale-whisper-bar" id="btn-finale-awaken">
          <div style="font-size:14px;font-weight:900;color:#8c2f1b;">
            你把最后的暖环系在了她身旁，自己在风雪里静静凝成冰雕……
          </div>
          <div style="font-size:12px;color:#5c3318;margin-top:3px;">
            圈内的她睁开了眼，轻握红毛线 — <b>点击此处或按空格，织出破晓 &lt;3</b>
          </div>
        </div>`;
    }

    // 3 & 4. Nano Banana 战败熄灯冰框 / 破晓凯旋花冠木框
    if (w.phase === 'victory' || w.phase === 'gameover') {
      const win = w.phase === 'victory';
      const bondCount = w.knots.length;
      const headline = win
        ? bondCount >= 2
          ? '黎明归还 · 我 爱 你 <3'
          : '微光破晓 · 我 _ 你 <3'
        : '长夜微寒 · 心灯暂熄';
      const subline = win
        ? 'No.143 寻呼机暗语已点亮：1 (I) · 4 (LOVE) · 3 (YOU)'
        : `第 ${w.wave} 夜的风雪吹凉了发条，可雪地里还留着你织出的暖痕`;

      return `
        <div class="modal-backdrop">
          <div class="banana-modal ${win ? 'banana-victory-modal' : 'banana-defeat-modal'}" style="background-image:url('./assets/ui/${win ? 'modal_victory_frame.png' : 'modal_defeat_frame.png'}');">
            <div>
              <h2 style="font-size:24px;font-weight:900;margin:0;color:${win ? '#b82937' : '#2d3a54'};">
                ${headline}
              </h2>
              <div style="font-size:12px;font-weight:700;color:#6e4628;margin-top:3px;">${subline}</div>
            </div>

            <div class="stat-ledger-grid">
              <div class="stat-tile">
                <div class="stat-tile-val">${w.totalKills}</div>
                <div class="stat-tile-lbl">驱散寒影</div>
              </div>
              <div class="stat-tile">
                <div class="stat-tile-val">${w.getMaxScarfLength()}px</div>
                <div class="stat-tile-lbl">红线绵长</div>
              </div>
              <div class="stat-tile">
                <div class="stat-tile-val">${w.maxSingleLoopDamage.toLocaleString()}</div>
                <div class="stat-tile-lbl">最炽暖光</div>
              </div>
              <div class="stat-tile">
                <div class="stat-tile-val">${bondCount} / 5</div>
                <div class="stat-tile-lbl">同行旅人</div>
              </div>
            </div>

            <div class="controls-ribbon" style="text-align:left;">
              ${
                win
                  ? '<b>破晓手记：</b><i>“Every gift made me less — until your love made us whole.”</i> 下一次远征，试试搭配不同信物与『蓄力破阵』流派！'
                  : '<b>围炉小记：</b>圈住燃烧的篝火可唤起火环与火球雨（熄灭 5.5s 后复燃）；按 <b>[1]~[8]</b> 可使用随身信物解围，在篝火习得『发条蓄力破阵』即可长按无敌冲锋！'
              }
            </div>

            <div>
              ${
                !win && w.isFinale
                  ? `<button class="oak-btn secondary" id="btn-retry-finale">回到山顶天文台重守</button>`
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

    this.root.querySelector('#btn-unlock-charge-talent')?.addEventListener('click', () => {
      w.chargeDashTalentUnlocked = true;
      sound.playRescueChime();
      this.advanceAfterDraft();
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
            ? `<span style="color:#d94350;">（按 [${ks.slotKey}] 轻触释放）</span>`
            : '（已留给旅人 · 羁绊共鸣常驻中）'
        }
      </div>
      <div><b>随身轻触 (${ks.activeSkillCd}s)：</b>${this.maskText(ks.activeSkillDesc)}</div>
      <div style="color:#8c3b16;"><b>赠予旅人觉醒：</b>${ks.knotModTitle} ${this.maskText(ks.knotModDesc)}</div>
      ${ks.memoryNote ? `<div style="margin-top:3px;font-style:italic;color:#7a4b2a;">「${this.maskText(ks.memoryNote)}」</div>` : ''}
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
