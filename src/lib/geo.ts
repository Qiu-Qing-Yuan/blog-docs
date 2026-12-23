/** 坐标、航程与天象的计算；博客、后台和浏览器脚本共用，不依赖 Astro 环境 */
const RAD = Math.PI / 180
const turn = (degrees: number) => ((degrees % 360) + 360) % 360
const sin = (degrees: number) => Math.sin(degrees * RAD)
const cos = (degrees: number) => Math.cos(degrees * RAD)

export interface Spot { city: string; country: string; lat: number; lon: number }

/** 海图上的坐标写法：30°15′N 120°12′E */
export function dms(lat: number, lon: number) {
  const part = (value: number, [plus, minus]: string) => {
    const minutes = Math.round(Math.abs(value) * 60)
    return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, '0')}′${value < 0 ? minus : plus}`
  }
  return `${part(lat, 'NS')} ${part(lon, 'EW')}`
}

/** 两地之间的大圆距离，单位海里 */
export function seaMiles(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const h = sin((b.lat - a.lat) / 2) ** 2 + cos(a.lat) * cos(b.lat) * sin((b.lon - a.lon) / 2) ** 2
  return 2 * 3440.065 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** 国家海况等级，0 到 9 */
export const seaStates = ['无浪', '微浪', '小浪', '轻浪', '中浪', '大浪', '巨浪', '狂浪', '狂涛', '怒涛']
export const seaStatesEn = ['Glassy', 'Rippled', 'Smooth', 'Slight', 'Moderate', 'Rough', 'Very rough', 'High', 'Very high', 'Phenomenal']

/* ── 天象：低精度公式，太阳误差约 0.01 度，月亮误差约 0.3 度，画图足够 ── */

const days = (time: number) => time / 86_400_000 - 10_957.5

function equatorial(lon: number, lat: number) {
  const tilt = 23.439
  const ra = Math.atan2(sin(lon) * cos(tilt) - Math.tan(lat * RAD) * sin(tilt), cos(lon)) / RAD
  return { ra: turn(ra), dec: Math.asin(sin(lat) * cos(tilt) + cos(lat) * sin(tilt) * sin(lon)) / RAD }
}
function sunLongitude(d: number) {
  const anomaly = 357.529 + 0.98560028 * d
  return 280.459 + 0.98564736 * d + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly)
}
function moonEcliptic(d: number) {
  const anomaly = 134.963 + 13.064993 * d
  const elongation = 297.85 + 12.190749 * d
  return {
    lon: 218.316 + 13.176396 * d + 6.289 * sin(anomaly) + 1.274 * sin(2 * elongation - anomaly) + 0.658 * sin(2 * elongation) + 0.214 * sin(2 * anomaly) - 0.186 * sin(357.529 + 0.98560028 * d),
    lat: 5.128 * sin(93.272 + 13.22935 * d)
  }
}

export const moonAt = (time: number) => { const { lon, lat } = moonEcliptic(days(time)); return equatorial(lon, lat) }

/** 月相：0 新月，90 上弦，180 满月，270 下弦 */
export const moonPhase = (time: number) => turn(moonEcliptic(days(time)).lon - sunLongitude(days(time)))

const greenwich = (time: number) => 280.46061837 + 360.98564736629 * days(time)

/** 太阳此刻直射的地点，用来画昼夜分界 */
export function subsolar(time: number): [lon: number, lat: number] {
  const { ra, dec } = equatorial(sunLongitude(days(time)), 0)
  return [turn(ra - greenwich(time) + 180) - 180, dec]
}

/** 某地此刻的天顶，用赤经和赤纬表示 */
export const zenith = (time: number, lat: number, lon: number) => ({ ra: turn(greenwich(time) + lon), dec: lat })

/** 天上一点在某地的高度角和方位角（从正北顺时针），单位度；同一时刻要算很多颗星，所以先算好恒星时 */
export function horizon(time: number, lat: number, lon: number) {
  const sidereal = greenwich(time) + lon
  const up = sin(lat), side = cos(lat)
  return (ra: number, dec: number): [az: number, alt: number] => {
    const t = sidereal - ra
    const alt = Math.asin(up * sin(dec) + side * cos(dec) * cos(t)) / RAD
    const az = Math.atan2(-cos(dec) * sin(t), sin(dec) * side - cos(dec) * up * cos(t)) / RAD
    return [turn(az), alt]
  }
}

/** 当地晚上九点对应的时刻；按太阳时算，不受各地时区划分影响。日期只到月份时取月中 */
export function nightOf(date: string, lon: number) {
  const [year, month, day = 15] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day, 21) - (lon / 15) * 3_600_000
}

const phases = {
  zh: ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'],
  en: ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent']
}
export function moonName(phase: number, lang: 'zh' | 'en' = 'zh') {
  const names = phases[lang]
  // 四个正相各占 12 度，大约是当天前后
  const main = Math.round(phase / 90)
  return Math.abs(phase - main * 90) <= 6.5 ? names[(main * 2) % 8] : names[Math.floor(phase / 90) * 2 + 1]
}
