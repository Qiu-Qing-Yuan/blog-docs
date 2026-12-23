/** window.look 的类型；实现在 look-boot.js */
export interface LookState {
  /** 自动：跟着当地的太阳；手动：停在选定的钟点；关闭：只跟随系统的深浅色 */
  light: 'auto' | 'manual' | 'off'
  hour: number
  hue: number
  dye: number
  gilt: number
  shine: number
  /** 空字符串表示跟随浏览器语言 */
  lang: '' | 'zh' | 'en'
  /** 是否允许按 IP 推算位置 */
  locate: boolean
  /** 首页的天气：跟随当地、不显示，或者自己挑一种 */
  weather: 'auto' | 'off' | 'clear' | 'cloud' | 'rain' | 'snow' | 'fog' | 'gale'
  /** 首页的海浪声 */
  sound: boolean
}
export interface LookPlace {
  lat: number
  lon: number
  /** 当地时间比世界时早几小时 */
  offset: number
  /** ip：按网络地址推算；zone：按系统时区估计 */
  source: 'ip' | 'zone'
  city?: { zh?: string; en?: string }
  /** 国家代码，中国细到省：JP、CN-ZJ；只知道省的英文名时是 CN:Zhejiang */
  area?: string
  at?: number
}
export interface Look {
  readonly defaults: LookState
  readonly papers: { zh: string; en: string; set: [hue: number, dye: number, gilt: number, shine: number] }[]
  state: LookState
  place: LookPlace
  scrub: number | null
  sun: (time: number, lat: number, lon: number) => { alt: number; az: number }
  view: () => { time: number; lat: number; lon: number }
  daylight: (alt: number) => { theme: 'light' | 'dark'; dim: number; warm: number }
  apply: () => void
  set: (patch: Partial<LookState>) => void
  settle: (place?: LookPlace) => void
  refresh: (detail?: object) => void
  /** 深浅切换时的过渡，由 look.ts 提供 */
  sweep?: (write: () => void) => void
}
declare global {
  interface Window { look: Look }
  interface WindowEventMap { look: CustomEvent<Partial<LookState> & { place?: LookPlace }> }
}
