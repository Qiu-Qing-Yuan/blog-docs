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

/** 太阳在星空里的位置 */
export const sunAt = (time: number) => equatorial(sunLongitude(days(time)), 0)

/** 五星的轨道根数：半长轴、偏心率、倾角、平黄经、近日点黄经、升交点黄经，各跟一个每百年的变化；出自 JPL，1800 到 2050 年间误差不到 0.2 度 */
const orbits = {
  mercury: [0.38709927, 3.7e-7, 0.20563593, 1.906e-5, 7.00497902, -0.00594749, 252.2503235, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  venus: [0.72333566, 3.9e-6, 0.00677672, -4.107e-5, 3.39467605, -0.0007889, 181.9790995, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  earth: [1.00000261, 5.62e-6, 0.01671123, -4.392e-5, -1.531e-5, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
  mars: [1.52371034, 1.847e-5, 0.0933941, 7.882e-5, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  jupiter: [5.202887, -1.1607e-4, 0.04838624, -1.3253e-4, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  saturn: [9.53667594, -0.0012506, 0.05386179, -5.0991e-4, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794]
} as const
export type Planet = Exclude<keyof typeof orbits, 'earth'>
/** 绕太阳的位置，黄道坐标，单位天文单位 */
function around(name: keyof typeof orbits, centuries: number) {
  const o = orbits[name], at = (i: number) => o[i] + o[i + 1] * centuries
  const [a, e, tilt, mean, peri, node] = [at(0), at(2), at(4), at(6), at(8), at(10)]
  const anomaly = turn(mean - peri) * RAD
  let bow = anomaly
  for (let i = 0; i < 6; i++) bow -= (bow - e * Math.sin(bow) - anomaly) / (1 - e * Math.cos(bow))
  const x = a * (Math.cos(bow) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(bow), w = peri - node
  const along = x * cos(w) - y * sin(w), across = x * sin(w) + y * cos(w)
  return [along * cos(node) - across * cos(tilt) * sin(node), along * sin(node) + across * cos(tilt) * cos(node), across * sin(tilt)]
}
/** 行星在星空里的位置 */
export function planetAt(name: Planet, time: number) {
  const centuries = days(time) / 36_525, [x, y, z] = around(name, centuries), [ex, ey, ez] = around('earth', centuries)
  const dx = x - ex, dy = y - ey, dz = z - ez
  return equatorial(Math.atan2(dy, dx) / RAD, Math.atan2(dz, Math.hypot(dx, dy)) / RAD)
}

/** 二十八宿，从角宿起，每宿记它距星的赤经；一颗星从哪颗距星往东数起，就算在哪一宿 */
export const MANSIONS = [
  ['角', 201.3], ['亢', 213.2], ['氐', 222.7], ['房', 239.7], ['心', 245.3], ['尾', 253], ['箕', 271.5],
  ['斗', 281.4], ['牛', 305.3], ['女', 311.9], ['虚', 322.9], ['危', 331.4], ['室', 346.2], ['壁', 3.3],
  ['奎', 11.8], ['娄', 28.7], ['胃', 40.9], ['昴', 56.2], ['毕', 67.2], ['觜', 83.8], ['参', 85.2],
  ['井', 95.7], ['鬼', 127.9], ['柳', 129.4], ['星', 141.9], ['张', 147.9], ['翼', 164.9], ['轸', 184]
] as const
const mansionsEn = ['Horn', 'Neck', 'Root', 'Room', 'Heart', 'Tail', 'Winnowing Basket', 'Dipper', 'Ox', 'Girl', 'Emptiness', 'Rooftop', 'Encampment', 'Wall', 'Legs', 'Bond', 'Stomach', 'Hairy Head', 'Net', 'Turtle Beak', 'Three Stars', 'Well', 'Ghosts', 'Willow', 'Star', 'Extended Net', 'Wings', 'Chariot']
export function mansionOf(ra: number) {
  let best = 0, least = 360
  MANSIONS.forEach(([, from], i) => { const past = turn(ra - from); if (past < least) { least = past; best = i } })
  return { index: best, zh: MANSIONS[best][0] as string, en: mansionsEn[best] }
}

/** 格林尼治此刻的恒星时，单位度，不取余数；加上经度就是当地正南方的赤经 */
export const greenwich = (time: number) => 280.46061837 + 360.98564736629 * days(time)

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
