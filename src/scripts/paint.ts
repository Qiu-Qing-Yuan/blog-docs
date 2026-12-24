/** 画布上色用的小工具，不依赖其他脚本；首页天空、海图和星图共用 */

/** 画布不一定认得 CSS 里的 calc() 和 color-mix()，先让浏览器算成具体颜色。借用 fill 属性，因为页面不会给它加过渡 */
export function readInks<K extends string>(el: HTMLElement, names: readonly K[]) {
  const before = el.style.fill
  const inks = Object.fromEntries(names.map((name) => {
    el.style.fill = `var(--${name})`
    return [name, getComputedStyle(el).fill]
  })) as Record<K, string>
  el.style.fill = before
  return inks
}

/** 同一种颜色的全透明版本；渐变到 transparent 会先变灰 */
export const clearOf = (color: string) => color.replace(/\s*(\/[^)]*)?\)$/, ' / 0)')

/** 月相：亮的一侧是半圆，明暗交界是半个椭圆 */
export function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, phase: number, light: string, dark: string) {
  ctx.fillStyle = dark
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  const bend = Math.cos((phase * Math.PI) / 180)
  const right = phase < 180
  ctx.fillStyle = light
  ctx.beginPath()
  ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !right)
  ctx.ellipse(x, y, Math.abs(bend) * r, r, 0, Math.PI / 2, -Math.PI / 2, right === bend > 0)
  ctx.fill()
}

/** 字体到齐后重画。画布上的字用到新的一份字体时才开始下载，所以每次下完都要再画；返回取消的方法 */
export function onFonts(run: () => void) {
  void document.fonts.ready.then(run)
  document.fonts.addEventListener('loadingdone', run)
  return () => document.fonts.removeEventListener('loadingdone', run)
}
