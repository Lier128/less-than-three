import { sound } from '../audio/soundEngine';
import { COMPANION_MAP, KEEPSAKES, KEEPSAKE_MAP } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { KeepsakeId } from '../types';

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

  /** 每 200ms 轻量刷新顶栏倒计时与连击，不重建弹窗焦点 */
  public tickClockOnly(): void {
    const timerEl = this.root.querySelector('#clock-timer-val');
    if (timerEl) {
      if (this.world.phase === 'finale_p2_knot') {
        timerEl.textContent = this.world.playerFrozenStatue
          ? '♥ 点击中央唤醒破晓'
          : '★ 绕她闭合最后一圈';
      } else {
        timerEl.textContent = `距黎明 ${Math.max(0, Math.ceil(this.world.waveTimer))}s`;
      }
    }
    const subEl = this.root.querySelector('#clock-sub-val');
    if (subEl) {
      const scarf = this.world.getMaxScarfLength();
      const comboTxt = this.world.comboCount >= 2 ? ` · 连环结 ×${this.world.comboCount}` : '';
      subEl.textContent = `围巾 ${scarf}px${comboTxt}`;
    }

    const dashEl = this.root.querySelector('#btn-dash-hint');
    if (dashEl) {
      const w = this.world;
      dashEl.classList.remove('charging', 'invincible');
      if (w.chargeDashTimer > 0) {
        dashEl.classList.add('invincible');
        dashEl.textContent = '🛡️ 无敌冲锋中！';
      } else if (w.chargeRatio > 0) {
        dashEl.classList.add('charging');
        const pct = Math.round(w.chargeRatio * 100);
        dashEl.textContent = pct >= 100 ? '⚡ 满蓄！松开无敌冲锋' : `⚡ 蓄力无敌冲锋 ${pct}%`;
      } else if (w.dashCd > 0.05) {
        dashEl.textContent = `⏳ 冲锋冷却 ${w.dashCd.toFixed(1)}s`;
      } else {
        dashEl.textContent = '[左键/Space] 点按冲刺 · 长按蓄力无敌冲锋';
      }
    }
  }

  private maskText(text: string): string {
    // 若拆掉 [8] 白羽钢笔（或悬停试穿钢笔），部分说明文字变为神秘星象符文体验盲打！
    if (this.world.hasSenseActive('pen')) return text;
    return text.replace(/[\u4e00-\u9fa5A-Za-z]/g, (ch, i) =>
      ['✦', '✧', '☽', '⋆', '◈'][i % 5] ?? ch
    );
  }

  public render(): void {
    const w = this.world;
    const emptyCount = 8 - w.bodyKeepsakes.size;
    const heartsStr = '♥'.repeat(Math.max(0, w.hearts)) + '♡'.repeat(Math.max(0, w.maxHearts - w.hearts));

    // 1. 左上角状态与红毛线伙伴绳结栏（最多展示5~6格，点击可在整备态调序）
    const maxKnotSlots = 5;
    let knotCardsHtml = '';
    for (let i = 0; i < maxKnotSlots; i++) {
      const knot = w.knots[i];
      if (knot) {
        const comp = COMPANION_MAP[knot.companionId];
        const ks = KEEPSAKE_MAP[knot.keepsakeId];
        const isSelected = this.selectedKnotForSwap === i;
        knotCardsHtml += `
          <div class="knot-card" data-knot-idx="${i}" style="${isSelected ? 'outline: 3px solid #e84855;' : ''}"
               title="${comp.name} × ${ks.name} (点击两枚绳结可调序或绿邮筒换绑)">
            <span>${comp.icon}</span>
            <span class="knot-keepsake-mini">${ks.icon}</span>
            <span class="knot-stars">${'★'.repeat(knot.stars)}</span>
          </div>`;
      } else {
        knotCardsHtml += `<div class="knot-card empty">${i + 1}</div>`;
      }
    }

    // 2. 底部正中 1~8 原装信物木快捷栏
    const slotsHtml = KEEPSAKES.map((ks) => {
      const intact = w.bodyKeepsakes.has(ks.id);
      const isDrafting = w.phase === 'draft' && intact;
      return `
        <div class="keepsake-slot ${intact ? '' : 'gifted'}"
             data-ks-id="${ks.id}"
             style="${isDrafting ? 'outline: 2px solid #e84855;' : ''}">
          <span class="slot-num">${ks.slotKey}</span>
          <span>${intact ? ks.icon : '🌼'}</span>
        </div>`;
    }).join('');

    // 3. 悬停实时感官预览微浮窗
    let tooltipHtml = '';
    if (this.hoveredKeepsake) {
      const ks = KEEPSAKE_MAP[this.hoveredKeepsake];
      const intact = w.bodyKeepsakes.has(ks.id);
      tooltipHtml = `
        <div class="oak-panel hover-tooltip">
          <div style="font-weight:900;font-size:13px;color:#8c3b16;">
            [${ks.slotKey}] ${ks.icon} ${this.maskText(ks.name)}
            ${intact ? '<span style="color:#d94350;">（实时试穿失去该感官中…）</span>' : '（已拆出结绳 · 回赠干花）'}
          </div>
          <div><b>留在身上：</b>${this.maskText(ks.bodyPerkDesc)}</div>
          <div style="color:#8c3b16;"><b>拆给伙伴：</b>${ks.knotModTitle} ${this.maskText(ks.knotModDesc)}</div>
        </div>`;
    }

    // 4. 模态框（标题首屏 / 篝火拆件选秀 & 绿邮筒换绑 / 终局唤醒 / 胜负结算）
    const modalHtml = this.buildModalHtml();

    const waveTitle = w.isFinale
      ? '山顶破碎星穹天文台 · 终局'
      : `冬夜风雪 · 第 ${w.wave} / ${w.maxWaves} 波`;

    this.root.innerHTML = `
      <div class="hud-top-left">
        <div class="oak-panel status-badge">
          <span>No.143</span>
          <span class="hearts-row">${heartsStr}</span>
          <span title="冬日干花（用于升星）">🌼×${w.driedFlowers}</span>
        </div>
        <div class="oak-panel knot-strip">
          ${knotCardsHtml}
        </div>
      </div>

      <div class="oak-panel hud-top-right">
        <div>${waveTitle}</div>
        <div class="clock-timer" id="clock-timer-val">距黎明 ${Math.ceil(w.waveTimer)}s</div>
        <div id="clock-sub-val" style="font-size:11px;color:#7a4b2a;">围巾 ${w.getMaxScarfLength()}px</div>
      </div>

      ${tooltipHtml}
      ${modalHtml}

      <div class="hud-bottom-bar">
        <div class="keycap-hint" id="btn-dash-hint">[左键/Space] 点按冲刺 · 长按蓄力无敌冲锋</div>
        <div class="oak-panel hotbar-slots">
          ${slotsHtml}
        </div>
        <div class="empty-bonus-tag" title="每拆出一件原装信物，围巾变长+135px且全队倍率提升">
          空槽增幅 +${emptyCount}
        </div>
        <div class="keycap-hint" id="btn-pen-hint">[E] 闪电成圈</div>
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
            <div style="font-size:12px;font-weight:800;color:#8c4b20;letter-spacing:1px;">
              UNIT-143 · WINTER RED-SCARF LOOP ROGUELIKE
            </div>
            <h1 class="logo-title">Less Than Three <span class="logo-heart">&lt;3</span></h1>
            <div style="font-size:15px;font-weight:800;margin:2px 0 10px;">《小于三》· 红毛线画圈爆破肉鸽</div>
            <p style="font-size:13px;line-height:1.6;margin:0 0 14px;color:#5a321e;">
              鼠标牵引小木偶在冰原丝滑溜冰，<b>首尾相接咬住红围巾闭合即全彩绞杀爆破</b>！<br/>
              绕冻僵的居民画圈救人；<b>亲手拆下自己的感官零件系上红围巾</b>——<br/>
              圈外越残缺寂静，圈内绽放的《小丑牌》式连乘水彩火海越毁天灭地！
            </p>
            <div style="background:#e5ca96;border-radius:6px;padding:8px 12px;font-size:12px;margin-bottom:14px;text-align:left;">
              🎮 <b>3 秒上手：</b>移动鼠标溜冰拖红线 ▸ <b>左键 / 空格</b> 点按冲刺、<b>长按蓄力无敌冲锋撞飞怪群</b> ▸ <b>右键</b> 怀表慢放钻缝 ▸ <b>[E]</b> 钢笔闪电强行封口
            </div>
            <div>
              <button class="oak-btn primary" id="btn-start-standard">▸ 开始冬夜远征（5波 + 终局守护战）</button>
              <button class="oak-btn secondary" id="btn-start-quick">⚡ 极夜速通 · 评委模式（3波高倍直通终局）</button>
            </div>
          </div>
        </div>`;
    }

    if (w.phase === 'draft' && w.currentDraftCompanion) {
      const comp = COMPANION_MAP[w.currentDraftCompanion];
      const intactList = KEEPSAKES.filter((k) => w.bodyKeepsakes.has(k.id));
      const ksButtons = intactList
        .map(
          (k) => `
          <button class="oak-btn" data-gift-ks="${k.id}" style="padding:7px 11px;font-size:12px;">
            拆 [${k.slotKey}] ${k.icon}${k.name} ➔ ${k.knotModTitle}
          </button>`
        )
        .join('');

      return `
        <div class="modal-backdrop">
          <div class="oak-panel draft-card">
            <div class="draft-header">
              <div class="portrait-box">${comp.icon}</div>
              <div style="flex:1;">
                <div style="font-weight:900;font-size:16px;">
                  篝火休整 · 你用红围巾温暖救下了【${comp.name} · ${comp.title}】！
                </div>
                <div style="font-size:12px;color:#7a4b2a;margin:3px 0;">“${this.maskText(comp.quoteSaved)}”</div>
                <div style="font-size:12px;font-weight:800;color:#8c3b16;">★ 绳结效果：${this.maskText(comp.effectDesc)}</div>
              </div>
            </div>

            <div style="font-size:12px;font-weight:800;margin-bottom:6px;">
              ▼ 抉择 A【拆己结绳】：悬停按钮或底部 [1]~[8] 栏实时预览感官剥离，点选一件送出（围巾 +135px & 倍率暴涨）：
            </div>
            <div style="display:flex;flex-wrap:wrap;justify-content:center;margin-bottom:8px;">
              ${ksButtons || '<span style="font-size:12px;">你已倾尽所有原装信物！请选择干花升星或热可可。</span>'}
            </div>

            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
              <button class="oak-btn secondary" id="btn-upgrade-star" ${w.knots.length === 0 ? 'disabled' : ''}>
                🌼 不拆零件：回赠干花将最强绳结升 +1★
              </button>
              <button class="oak-btn" id="btn-heal-cocoa">
                ☕ 不拆零件：喝下热可可回复 +1 颗红心 ♥
              </button>
            </div>

            <div class="postbox-row">
              <span>📮 <b>荒野绿邮筒整备：</b>点击左上角任意两枚伙伴绳结，可一键<b>调换连乘顺序</b>或<b>互换所绑零件</b>！</span>
              ${
                this.selectedKnotForSwap !== null
                  ? `<button class="oak-btn" id="btn-swap-graft" style="padding:4px 10px;font-size:11px;">已选 #${
                      this.selectedKnotForSwap + 1
                    }，再点另一枚互换</button>`
                  : ''
              }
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
              圈内的她睁开了双眼，握紧了那条串满一路善意绳结的红毛线。
            </p>
            <button class="oak-btn primary" id="btn-finale-awaken" style="font-size:16px;padding:12px 24px;">
              ♥ 拉动红毛线 · 全屏编织破晓 &lt;3 ♥
            </button>
          </div>
        </div>`;
    }

    if (w.phase === 'victory' || w.phase === 'gameover') {
      const win = w.phase === 'victory';
      const bondCount = w.knots.length;
      const loveWord = win ? (bondCount >= 2 ? '我 · 爱 · 你 &lt;3' : '我 · _ · 你 &lt;3') : '长夜未明…';
      return `
        <div class="modal-backdrop">
          <div class="oak-panel title-card">
            <div style="font-size:12px;font-weight:900;color:#8c4b20;">
              UNIT-143 寻呼机解码：1 (I) · 4 (LOVE) · 3 (YOU)
            </div>
            <h2 style="font-size:30px;margin:6px 0;color:${win ? '#d94350' : '#422012'};">${loveWord}</h2>
            <p style="font-size:13px;line-height:1.6;">
              ${
                win
                  ? `黎明破晓！你一路结下了 <b>${bondCount}</b> 枚温暖伙伴绳结，累计绽放 <b>${w.totalDamageDealt.toLocaleString()}</b> 点绚丽星火。<br/><i>Every gift made me less — until your love made us whole.</i>`
                  : `风雪暂时掩埋了脚步（累计伤害 ${w.totalDamageDealt.toLocaleString()}），但篝火仍在等待信使。`
              }
            </p>
            <div>
              ${
                !win && w.isFinale
                  ? `<button class="oak-btn secondary" id="btn-retry-finale">↺ 从山顶天文台检查点重打</button>`
                  : ''
              }
              <button class="oak-btn primary" id="btn-back-title">▸ 再启一局新流派</button>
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
    this.root.querySelector('#btn-dash-hint')?.addEventListener('click', () => w.triggerDash());
    this.root.querySelector('#btn-pen-hint')?.addEventListener('click', () => w.triggerLightningClose());
    this.root.querySelector('#btn-finale-awaken')?.addEventListener('click', () => w.triggerFinaleHeartSupernova());
    this.root.querySelector('#btn-retry-finale')?.addEventListener('click', () => {
      w.hearts = 3;
      w.beginWave(w.maxWaves + 1);
    });
    this.root.querySelector('#btn-back-title')?.addEventListener('click', () => {
      w.phase = 'title';
      this.render();
    });

    // 悬停 1 秒实时感官剥离试穿（底部槽位 + 选秀按钮共用！）
    const previewBind = (el: Element, ksId: KeepsakeId) => {
      el.addEventListener('mouseenter', () => {
        this.hoveredKeepsake = ksId;
        if (w.bodyKeepsakes.has(ksId)) {
          w.hoverPreviewKeepsake = ksId;
          w.syncAudioSense();
        }
        this.updateTooltipInPlace();
      });
      el.addEventListener('mouseleave', () => {
        this.hoveredKeepsake = null;
        w.hoverPreviewKeepsake = null;
        w.syncAudioSense();
        this.updateTooltipInPlace();
      });
    };

    this.root.querySelectorAll('[data-ks-id]').forEach((el) => {
      const ksId = el.getAttribute('data-ks-id') as KeepsakeId;
      previewBind(el, ksId);
      el.addEventListener('click', () => {
        if (w.phase === 'draft' && w.bodyKeepsakes.has(ksId)) {
          this.confirmGiftKeepsake(ksId);
        }
      });
    });

    this.root.querySelectorAll('[data-gift-ks]').forEach((el) => {
      const ksId = el.getAttribute('data-gift-ks') as KeepsakeId;
      previewBind(el, ksId);
      el.addEventListener('click', () => this.confirmGiftKeepsake(ksId));
    });

    this.root.querySelector('#btn-upgrade-star')?.addEventListener('click', () => {
      if (w.knots.length > 0) {
        const target = w.knots[0];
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

    // 左上角绳结点击调序 & 绿邮筒互换零件（Swap Graft）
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
            // 按住 Shift 仅互换零件，否则同时调换绳结顺序（也可连点切配对）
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
      <div style="font-weight:900;font-size:13px;color:#8c3b16;">
        [${ks.slotKey}] ${ks.icon} ${this.maskText(ks.name)}
        ${intact ? '<span style="color:#d94350;">（实时试穿失去该感官中…）</span>' : '（已拆出结绳 · 回赠干花）'}
      </div>
      <div><b>留在身上：</b>${this.maskText(ks.bodyPerkDesc)}</div>
      <div style="color:#8c3b16;"><b>拆给伙伴：</b>${ks.knotModTitle} ${this.maskText(ks.knotModDesc)}</div>
    `;
    this.root.appendChild(div);
  }

  private confirmGiftKeepsake(ksId: KeepsakeId): void {
    const w = this.world;
    if (!w.currentDraftCompanion || !w.bodyKeepsakes.has(ksId)) return;
    w.bodyKeepsakes.delete(ksId);
    w.hoverPreviewKeepsake = null;

    const newKnot = {
      uid: `${w.currentDraftCompanion}_${ksId}_${Date.now()}`,
      companionId: w.currentDraftCompanion,
      keepsakeId: ksId,
      stars: 1,
      pulseTimer: 0.6,
      autoFireCd: 0.5,
    };

    if (w.knots.length >= 5) {
      w.knots[w.knots.length - 1] = newKnot;
    } else {
      w.knots.push(newKnot);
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
