/** 星图：某地某一晚九点抬头看到的天空，连线和名字用中国传统星官 */
import { geoDistance, geoGraticule, geoPath, geoStereographic, type GeoPermissibleObjects } from 'd3-geo'
import { moonAt, moonPhase, zenith } from '../lib/geo'
import sky from '../data/sky.json'
import { drawMoon, readInks } from './paint'

/** 只标这些容易认的星官，其余只画连线 */
const FAMOUS = new Set('北斗 参宿 昴宿 毕宿 心宿 尾宿 角宿 轩辕 织女 河鼓 天津 王良 室宿 壁宿 奎宿 娄宿 井宿 鬼宿 柳宿 斗宿 箕宿 大角 天狼 老人 南河 北河 五车 贯索 勾陈 文昌 天船 轸宿 南门 十字架 水委 孔雀 虚宿 危宿 牛宿 氐宿 房宿 翼宿 张宿'.split(' '))
const pairs = (flat: number[]) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2] / 10, flat[i * 2 + 1] / 10])
const figures = { type: 'MultiLineString', coordinates: sky.lines.map(pairs) } as GeoPermissibleObjects
const grid = geoGraticule().step([30, 30])()

export function drawSky(canvas: HTMLCanvasElement, time: number, lat: number, lon: number) {
  const size = canvas.clientWidth
  const ratio = Math.min(devicePixelRatio || 1, 2)
  canvas.width = canvas.height = Math.round(size * ratio)
  const ctx = canvas.getContext('2d')!
  const inks = readInks(canvas, ['gold', 'foam', 'ink-3', 'sea-2', 'sea-3', 'sea-4', 'sea-5'])
  const { gold, foam } = inks
  const serif = getComputedStyle(canvas).getPropertyValue('--serif').trim()
  const c = size / 2, r = c - 17
  const { ra, dec } = zenith(time, lat, lon)
  const up: [number, number] = [ra, dec]
  // 仰头看天时，北在上，东在左
  const projection = geoStereographic().scale(r).translate([c, c]).rotate([-ra, -dec]).reflectX(true).clipAngle(90)
  const path = geoPath(projection, ctx)
  const above = (point: [number, number]) => geoDistance(point, up) < Math.PI / 2 - 0.02

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, size, size)
  const dome = ctx.createRadialGradient(c, c, 0, c, c, r)
  dome.addColorStop(0, inks['sea-5'])
  dome.addColorStop(0.7, inks['sea-4'])
  dome.addColorStop(1, inks['sea-2'])
  ctx.fillStyle = dome
  disc(c, c, r)
  ctx.fill()

  ctx.strokeStyle = gold
  ctx.lineWidth = 0.5
  ctx.globalAlpha = 0.13
  ctx.beginPath(); path(grid); ctx.stroke()
  ctx.globalAlpha = 0.5
  ctx.lineWidth = 0.7
  ctx.beginPath(); path(figures); ctx.stroke()

  ctx.fillStyle = foam
  for (let i = 0; i < sky.stars.length; i += 3) {
    const point: [number, number] = [sky.stars[i] / 10, sky.stars[i + 1] / 10]
    if (!above(point)) continue
    const mag = sky.stars[i + 2] / 10
    const [x, y] = projection(point)!
    ctx.globalAlpha = Math.min(1, 1.15 - mag * 0.15)
    disc(x, y, Math.max(0.45, 2.5 - mag * 0.42) * (size / 340) ** 0.5)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  const taken: number[][] = []
  const moon = moonAt(time)
  if (above([moon.ra, moon.dec])) {
    const [x, y] = projection([moon.ra, moon.dec])!
    drawMoon(ctx, x, y, size / 36, moonPhase(time), foam, inks['sea-3'])
    taken.push([x, y])
  }
  if (size > 220) {
    ctx.font = `400 12px ${serif}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = gold
    for (const [name, a, d] of sky.names as [string, number, number][]) {
      const point: [number, number] = [a / 10, d / 10]
      if (!FAMOUS.has(name) || geoDistance(point, up) > 1.42) continue
      const [x, y] = projection(point)!
      if (taken.some(([tx, ty]) => Math.abs(tx - x) < 34 && Math.abs(ty - y) < 16)) continue
      taken.push([x, y])
      ctx.fillText(name, x, y + 10)
    }
  }

  ctx.strokeStyle = gold
  ctx.globalAlpha = 0.65
  ctx.lineWidth = 0.9
  disc(c, c, r)
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.fillStyle = inks['ink-3']
  ctx.font = `600 13px ${serif}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const [text, x, y] of [['北', c, 7], ['南', c, size - 7], ['东', 7, c], ['西', size - 7, c]] as const) ctx.fillText(text, x, y)

  function disc(x: number, y: number, radius: number) { ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2) }
}
