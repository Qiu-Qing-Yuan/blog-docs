/** WebGL2 的薄薄一层：编译程序、装顶点、算矩阵。首页的水和群岛共用 */

export type Uniform = number | readonly number[] | Float32Array | WebGLTexture
export interface Program { use(values: Record<string, Uniform>): void; ready(): void; done(): boolean }

/** 编译和链接交给显卡驱动在后台做；第一次用到，或调用 ready() 时才等结果，出错在这时抛出 */
export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const build = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n${type === gl.FRAGMENT_SHADER ? '#define FRAGMENT' : ''}\n${source}`)
    gl.compileShader(shader)
    return shader
  }
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const id = gl.createProgram()!
  const parts = [build(gl.VERTEX_SHADER, vertex), build(gl.FRAGMENT_SHADER, fragment)]
  for (const part of parts) gl.attachShader(id, part)
  gl.linkProgram(id)
  const slots = new Map<string, { place: WebGLUniformLocation; type: number; unit: number }>()
  let checked = false
  function ready() {
    if (checked) return
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(parts.map((p) => gl.getShaderInfoLog(p)).join('\n') || gl.getProgramInfoLog(id) || 'link')
    checked = true
    parts.forEach((p) => gl.deleteShader(p))
    let units = 0
    for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(id, i)!
      slots.set(name.replace('[0]', ''), { place: gl.getUniformLocation(id, name)!, type, unit: type === gl.SAMPLER_2D ? units++ : 0 })
    }
  }
  return {
    ready,
    done: () => checked || !parallel || gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR) !== false,
    use(values) {
      ready()
      gl.useProgram(id)
      for (const [name, { place, type, unit }] of slots) {
        const value = values[name]
        if (value === undefined) continue
        if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, value as WebGLTexture); gl.uniform1i(place, unit) }
        else if (type === gl.FLOAT) typeof value === 'number' ? gl.uniform1f(place, value) : gl.uniform1fv(place, value as number[])
        else if (type === gl.FLOAT_VEC2) gl.uniform2fv(place, value as number[])
        else if (type === gl.FLOAT_VEC3) gl.uniform3fv(place, value as number[])
        else if (type === gl.FLOAT_VEC4) gl.uniform4fv(place, value as number[])
        else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(place, false, value as Float32Array)
        else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(place, false, value as Float32Array)
        else if (type === gl.INT) gl.uniform1i(place, value as number)
      }
    }
  }
}

/** 等驱动在后台编译完再继续，这期间页面照常滚动；出错时抛出 */
export async function settled(...passes: Program[]) {
  while (!passes.every((pass) => pass.done())) await new Promise((next) => setTimeout(next, 24))
  for (const pass of passes) pass.ready()
}

export interface Mesh { draw(mode?: number, count?: number): void; update(data: Float32Array): void }
/** 一块交错排列的顶点数据；layout 按着色器里 location 的顺序写每个属性占几个数 */
export function mesh(gl: WebGL2RenderingContext, data: Float32Array, layout: number[], index?: Uint32Array, usage: number = gl.STATIC_DRAW): Mesh {
  const array = gl.createVertexArray()!, buffer = gl.createBuffer()!
  gl.bindVertexArray(array)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data, usage)
  const stride = layout.reduce((a, b) => a + b, 0)
  layout.reduce((offset, size, slot) => {
    gl.enableVertexAttribArray(slot)
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride * 4, offset * 4)
    return offset + size
  }, 0)
  if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW) }
  gl.bindVertexArray(null)
  let total = index ? index.length : data.length / stride
  return {
    draw(mode = gl.TRIANGLES, count = total) {
      if (!count) return
      gl.bindVertexArray(array)
      if (index) gl.drawElements(mode, count, gl.UNSIGNED_INT, 0)
      else gl.drawArrays(mode, 0, count)
    },
    update(next) {
      total = next.length / stride
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, next, gl.DYNAMIC_DRAW)
    }
  }
}

/** 同一个形状画很多份：shape 是形状的顶点，each 是每一份各自的数据，属性接在形状的后面 */
export function copies(gl: WebGL2RenderingContext, shape: Float32Array, shapeLayout: number[], each: Float32Array, eachLayout: number[]): { draw(mode: number, count?: number): void } {
  const array = gl.createVertexArray()!
  gl.bindVertexArray(array)
  let slot = 0
  const attach = (data: Float32Array, layout: number[], step: number) => {
    const stride = layout.reduce((a, b) => a + b, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    let offset = 0
    for (const size of layout) {
      gl.enableVertexAttribArray(slot)
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride * 4, offset * 4)
      gl.vertexAttribDivisor(slot++, step)
      offset += size
    }
    return data.length / stride
  }
  const points = attach(shape, shapeLayout, 0), total = attach(each, eachLayout, 1)
  gl.bindVertexArray(null)
  return { draw(mode, count = total) { gl.bindVertexArray(array); gl.drawArraysInstanced(mode, 0, points, Math.min(count, total)) } }
}

interface TextureOptions { width: number; height: number; data?: ArrayBufferView | null; internal?: number; format?: number; type?: number; repeat?: boolean; mipmap?: boolean; nearest?: boolean }
export function texture(gl: WebGL2RenderingContext, { width, height, data = null, internal = gl.RGBA8, format = gl.RGBA, type = gl.UNSIGNED_BYTE, repeat, mipmap, nearest }: TextureOptions) {
  const id = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, id)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, type, data)
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nearest ? gl.NEAREST : mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
  if (mipmap) gl.generateMipmap(gl.TEXTURE_2D)
  return id
}

/** 画到纹理上，带深度 */
export function target(gl: WebGL2RenderingContext, width: number, height: number) {
  const color = texture(gl, { width, height }), frame = gl.createFramebuffer()!, depth = gl.createRenderbuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0)
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return { color, frame, width, height, drop() { gl.deleteTexture(color); gl.deleteRenderbuffer(depth); gl.deleteFramebuffer(frame) } }
}

/** 四方连续的噪声：r 是几层叠加的起伏，gb 是它的坡向，a 是另一份细噪声 */
export function noiseTexture(gl: WebGL2RenderingContext, size = 256) {
  const field = (seed: number, first: number, octaves: number) => {
    const out = new Float32Array(size * size)
    let total = 0
    for (let o = 0, cells = first, amp = 1; o < octaves; o++, cells *= 2, amp *= 0.5) {
      const at = (x: number, y: number) => { const v = Math.sin(((x % cells) * 127.1 + (y % cells) * 311.7 + (seed + o) * 74.7)) * 43758.5453; return v - Math.floor(v) }
      total += amp
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells, fy = (y / size) * cells, ix = Math.floor(fx), iy = Math.floor(fy)
        let u = fx - ix, v = fy - iy
        u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
        out[y * size + x] += amp * ((at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v)
      }
    }
    return out.map((v) => v / total)
  }
  const a = field(3, 8, 5), b = field(11, 32, 3), data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, right = a[y * size + ((x + 1) % size)], down = a[((y + 1) % size) * size + x]
    data.set([a[i] * 255, 127.5 + (right - a[i]) * 1900, 127.5 + (down - a[i]) * 1900, b[i] * 255], i * 4)
  }
  return texture(gl, { width: size, height: size, data, repeat: true, mipmap: true })
}

/** 画不动就降一档清晰度；降了也不见快，说明慢在别处，就恢复原样不再试 */
export function pacer(apply: (quality: number) => void) {
  let quality = 1, sum = 0, count = 0, last = 0, done = false
  return (gap: number) => {
    if (done || gap > 400) return
    sum += gap
    if (++count < 50) return
    const mean = sum / count
    sum = count = 0
    if (last && mean > last * 0.9) { done = true; apply(quality /= 0.8); return }
    if (mean < 24 || quality < 0.5) { last = 0; done = quality < 0.5; return }
    last = mean
    apply(quality *= 0.8)
  }
}

/* ── 矩阵（按列存） ── */
export type Vec3 = [number, number, number]
export function multiply(a: Float32Array, b: Float32Array) {
  const out = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return out
}
/** shift 把整幅画面往上挪，1 是半个画面高 */
export function perspective(fov: number, aspect: number, near: number, far: number, shift = 0) {
  const f = 1 / Math.tan(fov / 2)
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, -shift, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0])
}
/** 由朝向的三根轴和眼睛的位置得到观察矩阵 */
export function view(right: Vec3, up: Vec3, back: Vec3, eye: Vec3) {
  const dot = (a: Vec3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2])
  return new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, dot(right), dot(up), dot(back), 1])
}

/** 把 CSS 颜色换成着色器用的 0–1 三个数；oklch 之类的写法交给画布去认 */
const chip = document.createElement('canvas')
chip.width = chip.height = 1
const pen = chip.getContext('2d', { willReadFrequently: true })!
export function rgb(color: string): Vec3 {
  pen.clearRect(0, 0, 1, 1)
  pen.fillStyle = color
  pen.fillRect(0, 0, 1, 1)
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}
export const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
