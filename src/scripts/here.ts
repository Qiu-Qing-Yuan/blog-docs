/** “你在这里”的标记叠在地图画布上，跟着画布里的位置走；波纹动画交给 CSS */
export function followHere(box: HTMLElement, canvas = box.querySelector('canvas')!) {
  const mark = box.querySelector<HTMLElement>('[data-here]')!
  return (x: number, y: number, shown: boolean) => {
    mark.hidden = !shown
    // 右边放不下文字就翻到左边
    mark.toggleAttribute('data-left', shown && x + mark.offsetWidth + 8 > canvas.clientWidth)
    mark.style.translate = `${(x + canvas.offsetLeft).toFixed(1)}px ${(y + canvas.offsetTop).toFixed(1)}px`
  }
}
