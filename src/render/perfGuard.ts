/**
 * 运行时帧耗时自平衡护栏（Spec 022）：
 * - 实时平滑监测 Canvas 渲染与模拟耗时 EMA；
 * - 若设备较弱出现连续超预算帧（EMA > 13.5ms），自动切入 liteVfx 轻量渲染档位（减少次级装饰叠绘与柔光印章），
 *   耗时回落至 < 9.5ms 后自动平滑恢复满特效，彻底杜绝掉帧成幻灯片。
 */
export class FramePerfGovernor {
  public emaRenderMs = 4.0;
  public liteVfx = false;
  public frameSamples = 0;
  private overBudgetStreak = 0;
  private underBudgetStreak = 0;

  public recordFrame(renderMs: number): void {
    if (!Number.isFinite(renderMs) || renderMs < 0) return;
    const clamped = Math.min(60, renderMs);
    this.emaRenderMs = this.emaRenderMs * 0.9 + clamped * 0.1;
    this.frameSamples++;

    if (!this.liteVfx) {
      if (this.emaRenderMs > 13.5) {
        this.overBudgetStreak++;
        if (this.overBudgetStreak >= 18) {
          this.liteVfx = true;
          this.overBudgetStreak = 0;
          this.underBudgetStreak = 0;
        }
      } else {
        this.overBudgetStreak = 0;
      }
    } else if (this.emaRenderMs < 9.2) {
      this.underBudgetStreak++;
      if (this.underBudgetStreak >= 60) {
        this.liteVfx = false;
        this.underBudgetStreak = 0;
      }
    } else {
      this.underBudgetStreak = 0;
    }
  }

  public reset(): void {
    this.emaRenderMs = 4.0;
    this.liteVfx = false;
    this.overBudgetStreak = 0;
    this.underBudgetStreak = 0;
  }
}

export const perfGovernor = new FramePerfGovernor();
