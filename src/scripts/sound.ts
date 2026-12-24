/** 海浪声：全部由浏览器现场合成，没有音频文件。风大浪就响，下雨有雨声，潜到水下就闷下来 */
const { look } = window

interface Rig { ctx: AudioContext; out: GainNode; water: BiquadFilterNode; waves: GainNode; foam: GainNode; rain: GainNode; wind: GainNode; deep: GainNode }
let rig: Rig | undefined
let playing = false
let mood = { dive: 0, wind: 3, rain: 0 }

/** 一段可以无缝循环的噪声；brown 越大，低频越重 */
function noise(ctx: AudioContext, seconds: number, brown: number) {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let last = 0
    for (let i = 0; i < data.length; i++) { const white = Math.random() * 2 - 1; last = last * brown + white * (1 - brown); data[i] = last * (1 + brown * 9) }
    // 首尾交叠，循环处听不出接缝
    const lap = Math.floor(ctx.sampleRate * 0.4)
    for (let i = 0; i < lap; i++) { const t = i / lap; data[i] = data[i] * t + data[data.length - lap + i] * (1 - t) }
  }
  return buffer
}

function build(): Rig {
  const ctx = new AudioContext()
  const out = ctx.createGain(); out.gain.value = 0
  const water = ctx.createBiquadFilter(); water.type = 'lowpass'; water.frequency.value = 16_000; water.Q.value = 0.3
  water.connect(out).connect(ctx.destination)
  const layer = (buffer: AudioBuffer, type: BiquadFilterType, frequency: number, rate = 1, q = 0.5) => {
    const source = ctx.createBufferSource(); source.buffer = buffer; source.loop = true; source.loopEnd = buffer.duration - 0.4; source.playbackRate.value = rate
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = frequency; filter.Q.value = q
    const gain = ctx.createGain(); gain.gain.value = 0
    source.connect(filter).connect(gain)
    source.start(0, Math.random() * buffer.duration)
    return { filter, gain }
  }
  /** 让某个参数缓缓起落 */
  const sway = (param: AudioParam, hertz: number, amount: number) => {
    const wave = ctx.createOscillator(), depth = ctx.createGain()
    wave.frequency.value = hertz; depth.gain.value = amount
    wave.connect(depth).connect(param); wave.start(0)
  }
  const brown = noise(ctx, 7, 0.985), white = noise(ctx, 5, 0.1)
  const swell = ctx.createGain(); swell.gain.value = 0.62
  sway(swell.gain, 0.085, 0.24); sway(swell.gain, 0.132, 0.14)
  const low = layer(brown, 'lowpass', 620); low.gain.connect(swell).connect(water)
  const wash = ctx.createGain(); wash.gain.value = 0.36
  sway(wash.gain, 0.085, 0.26); sway(wash.gain, 0.21, 0.1)
  const high = layer(white, 'bandpass', 2600, 0.8, 0.4); high.gain.connect(wash).connect(water)
  const drops = layer(white, 'highpass', 3400); drops.gain.connect(water)
  const air = layer(brown, 'bandpass', 520, 1.4, 1.6); air.gain.connect(water)
  sway(air.filter.frequency, 0.07, 190); sway(air.filter.frequency, 0.19, 80)
  const deep = layer(brown, 'lowpass', 130, 0.6); deep.gain.connect(out)
  return { ctx, out, water, waves: low.gain, foam: high.gain, rain: drops.gain, wind: air.gain, deep: deep.gain }
}

function tuneNow(slow = 0.6) {
  if (!rig) return
  const { ctx, water, waves, foam, rain, wind, deep } = rig
  const to = (param: AudioParam, value: number) => param.setTargetAtTime(value, ctx.currentTime, slow)
  const blow = Math.min(1, mood.wind / 16)
  to(waves.gain, 0.5 + blow * 0.7)
  to(foam.gain, 0.035 + blow * 0.09)
  to(rain.gain, mood.rain * 0.075)
  to(wind.gain, blow ** 1.4 * 0.75)
  to(water.frequency, 16_000 * (320 / 16_000) ** Math.min(1, mood.dive * 1.5))
  to(deep.gain, mood.dive * 0.8)
}

/** 船上的钟，隔一阵轻轻响两下 */
let bells = 0
function ring() {
  bells = window.setTimeout(ring, 24_000 + Math.random() * 40_000)
  chime()
}
/** 现在就响两下；没开声音时什么也不做 */
export function chime() {
  if (!rig || !playing || document.hidden) return
  const { ctx, water } = rig
  for (const [n, delay] of [0, 0.42].entries()) for (const [ratio, loud] of [[1, 1], [2.76, 0.42], [5.4, 0.16]]) {
    const tone = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + delay
    tone.frequency.value = 587 * ratio
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(0.022 * loud * (n ? 0.7 : 1), at + 0.008); gain.gain.exponentialRampToValueAtTime(0.0001, at + 3.4 / Math.sqrt(ratio))
    tone.connect(gain).connect(water); tone.start(at); tone.stop(at + 3.6)
  }
}

export function tune(next: Partial<typeof mood>) {
  const before = mood
  mood = { ...mood, ...next }
  if (playing && (Math.abs(before.dive - mood.dive) > 0.01 || Math.abs(before.wind - mood.wind) > 0.4 || Math.abs(before.rain - mood.rain) > 0.03)) tuneNow(0.25)
}

async function play() {
  rig ??= build()
  try { await rig.ctx.resume() } catch { return }
  if (!look.state.sound) return
  playing = true
  rig.out.gain.setTargetAtTime(document.hidden ? 0 : 0.5, rig.ctx.currentTime, 0.9)
  tuneNow(0.1)
  clearTimeout(bells)
  bells = window.setTimeout(ring, 9000)
}
function hush() {
  playing = false
  clearTimeout(bells)
  if (!rig) return
  const { ctx, out } = rig
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.25)
  setTimeout(() => { if (!playing) void ctx.suspend() }, 1200)
}

/** 上次开着的话，这次等访客第一次点按再响：浏览器不允许网页自己出声 */
export function listen() {
  const sync = () => (look.state.sound ? void play() : hush())
  addEventListener('look', (e) => { if ('sound' in e.detail) sync() })
  document.addEventListener('visibilitychange', () => { if (playing && rig) rig.out.gain.setTargetAtTime(document.hidden ? 0 : 0.5, rig.ctx.currentTime, 0.4) })
  if (look.state.sound) for (const kind of ['pointerdown', 'keydown'] as const) addEventListener(kind, sync, { once: true })
}
