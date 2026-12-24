/** 星星的声音：拨弦、磬和低音，全部现场合成，没有音频文件。音高只取宫商角徵羽，怎么弹都和谐 */
const DEGREES = [0, 2, 4, 7, 9]
/** 第 n 个音，0 是低音的宫（D） */
const pitch = (n: number) => 73.42 * 2 ** (Math.floor(n / 5) + DEGREES[((n % 5) + 5) % 5] / 12)

let ctx: AudioContext | undefined, out: GainNode, room: GainNode
let on = false
const cache = new Map<number, { buffer: AudioBuffer; speed: number }>()

/** 一根弦：一小段噪声在长度等于一个周期的环路里打转，每转一圈磨掉一点高音 */
function string(n: number) {
  const known = cache.get(n)
  if (known) return known
  const rate = ctx!.sampleRate, hertz = pitch(n)
  // 高音弦磨得轻一些，不然一响就没了。磨的那一步自己慢 dull / (1 - dull) 拍，算在一圈的长度里
  const dull = Math.max(0.07, 0.4 - hertz / 4500), lag = dull / (1 - dull), size = Math.round(rate / hertz - lag)
  const seconds = Math.min(4.2, 1.7 + 320 / hertz), total = Math.floor(rate * seconds)
  const buffer = ctx!.createBuffer(1, total, rate), data = buffer.getChannelData(0)
  let loop = new Float32Array(size), soft = 0, last = 0, peak = 0
  for (let i = 0; i < size; i++) { soft += ((Math.random() * 2 - 1) - soft) * 0.62; loop[i] = soft }
  // 在离岳山五分之一处拨弦，抵消一部分泛音，声音更圆；再去掉直流
  loop = loop.map((v, i) => v - loop[(i + Math.floor(size / 5)) % size] * 0.7)
  const mean = loop.reduce((sum, v) => sum + v, 0) / size
  loop = loop.map((v) => v - mean)
  const keep = 1 - Math.min(0.0024, 1.5 / hertz)
  for (let i = 0; i < total; i++) {
    const at = i % size
    data[i] = loop[at]
    last = loop[at] * (1 - dull) + last * dull
    loop[at] = last * keep
    peak = Math.max(peak, Math.abs(data[i]))
  }
  const fade = Math.floor(rate * 0.25)
  for (let i = 0; i < total; i++) data[i] *= Math.min(1, (total - i) / fade) / peak
  // 一圈只能是整数拍，差的那一点靠播放速度补上
  const made = { buffer, speed: hertz / (rate / (size + lag)) }
  cache.set(n, made)
  return made
}

function build() {
  ctx = new AudioContext()
  out = ctx.createGain(); out.gain.value = 0
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 5
  out.connect(limit).connect(ctx.destination)
  // 空旷的回声：一段慢慢衰减的噪声
  const rate = ctx.sampleRate, length = Math.floor(rate * 3.6), impulse = ctx.createBuffer(2, length, rate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let low = 0
    for (let i = 0; i < length; i++) { const t = i / length; low += ((Math.random() * 2 - 1) - low) * (0.55 - 0.45 * t); data[i] = low * (1 - t) ** 3.2 }
  }
  const echo = ctx.createConvolver(); echo.buffer = impulse
  room = ctx.createGain(); room.gain.value = 0.55
  room.connect(echo).connect(out)
}

function send(source: AudioNode, loud: number, side: number, wet: number, when: number, hold: number) {
  const gain = ctx!.createGain(), pan = ctx!.createStereoPanner(), away = ctx!.createGain()
  gain.gain.setValueAtTime(loud, when)
  pan.pan.value = Math.max(-0.85, Math.min(0.85, side)); away.gain.value = wet
  source.connect(gain).connect(pan)
  pan.connect(out); pan.connect(away).connect(room)
  setTimeout(() => { gain.disconnect(); pan.disconnect(); away.disconnect() }, hold * 1000 + 4500)
}

/** 拨一下；n 是第几个音，loud 0 到 1，side 是左右 */
export function pluck(n: number, loud: number, side = 0, delay = 0) {
  if (!on || !ctx || document.hidden) return
  const when = ctx.currentTime + delay, source = ctx.createBufferSource(), tone = ctx.createBiquadFilter()
  const { buffer, speed } = string(n)
  source.buffer = buffer; source.playbackRate.value = speed
  // 吟：余音里轻轻揉弦
  const sway = ctx.createOscillator(), depth = ctx.createGain()
  sway.frequency.value = 4.6; depth.gain.setValueAtTime(0, when); depth.gain.linearRampToValueAtTime(0.0022, when + 0.7)
  sway.connect(depth).connect(source.playbackRate)
  tone.type = 'lowpass'; tone.frequency.value = 1500 + loud * 5200
  source.connect(tone)
  send(tone, 0.16 + loud * 0.36, side, 0.7, when, 4)
  source.start(when); sway.start(when)
  source.onended = () => { sway.stop(); sway.disconnect() }
}

/** 磬：客星过中天时敲一下 */
export function strike(n: number, loud: number, side = 0, delay = 0) {
  if (!on || !ctx || document.hidden) return
  const when = ctx.currentTime + delay, mixed = ctx.createGain(), hertz = pitch(n)
  for (const [ratio, level, length] of [[1, 1, 4.2], [2.01, 0.42, 2.6], [2.98, 0.3, 1.8], [5.43, 0.14, 0.8]]) {
    const tone = ctx.createOscillator(), gain = ctx.createGain()
    tone.frequency.value = hertz * ratio
    gain.gain.setValueAtTime(0, when); gain.gain.linearRampToValueAtTime(level, when + 0.006); gain.gain.exponentialRampToValueAtTime(0.0001, when + length)
    tone.connect(gain).connect(mixed); tone.start(when); tone.stop(when + length + 0.05)
  }
  send(mixed, loud * 0.17, side, 0.9, when, 4.5)
}

/** 时光倒流时的一片泛音，像风穿过琴弦 */
export function rush(seconds: number, down: boolean) {
  if (!on) return
  const count = 26
  for (let i = 0; i < count; i++) { const t = i / count; pluck(Math.round((down ? 1 - t : t) * 14) + 6 + (i % 3), 0.1 + 0.22 * Math.sin(Math.PI * t), Math.sin(i * 1.7) * 0.7, seconds * (0.05 + 0.8 * t)) }
}

export const playing = () => on
export async function sound(next: boolean) {
  on = next
  if (!ctx && !next) return
  if (!ctx) build()
  if (next) { try { await ctx!.resume() } catch { on = false; return } }
  out.gain.setTargetAtTime(next ? 0.9 : 0, ctx!.currentTime, next ? 0.05 : 0.15)
}
document.addEventListener('visibilitychange', () => { if (ctx && on) out.gain.setTargetAtTime(document.hidden ? 0 : 0.9, ctx.currentTime, 0.2) })
