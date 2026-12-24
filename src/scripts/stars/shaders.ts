/**
 * 星图的着色器。方向一律用单位向量：恒星在赤道坐标里不动，uSky 把它转到观星者的地平坐标（x 东、y 上、z 南），
 * uView 再转到镜头。整个天穹用 k·tan(θ/k) 投影：k = 2 时星座不变形，k 越大越接近古星图的等距画法。
 */
const lens = `
uniform mat3 uSky, uView; uniform vec4 uLens; uniform vec2 uSize; uniform float uBend, uFlip, uGround, uChart, uTime, uRatio;
const float PI = 3.14159265;
`
/** 地平坐标里的方向投到屏幕；背后的点推到画面外 */
const project = `${lens}
vec4 project(vec3 local) {
  vec3 v = uView * vec3(local.x, local.y * uFlip, local.z);
  float s = length(v.xy), a = atan(s, -v.z);
  if (a > min(uBend * 1.5, 3.05)) return vec4(9., 9., 9., 1.);
  float r = uBend * tan(a / uBend);
  return vec4(v.xy / max(s, 1e-6) * r * uLens.x / vec2(uLens.y, 1.) + uLens.zw, 0., 1.);
}
/** 地平线以下的看不见；全天图里没有地平线，只裁掉南天极附近那一圈 */
float seen(vec3 local, float dec) {
  float up = smoothstep(-.004, .012, local.y);
  return mix(1., up, uGround) * mix(1., smoothstep(-.835, -.822, dec), uChart);
}
`
const hash = `float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`

export const screenVertex = `layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = aAt; gl_Position = vec4(aAt, 0., 1.); }`

/** 底色、银河、暮光；地平线以下是水，水里映着另一半画好的星空 */
export const skyFragment = `${lens}
in vec2 vAt; out vec4 color;
uniform sampler2D uMilky, uNoise, uMirror;
uniform vec3 uHigh, uLow, uDeep, uInk, uFoam, uGold, uGlow, uSun; uniform float uWater, uLift, uPass;
${hash}
vec3 toEquator(vec3 local) { return local * uSky; }
vec3 heaven(vec3 local) {
  vec3 e = toEquator(local);
  float up = max(local.y, 0.);
  vec3 low = mix(uLow, uHigh, uChart);
  vec3 base = mix(low, uHigh, 1. - exp(-up * 3.4));
  // 太阳刚落下或快升起时，那一侧的海平线留一抹暖色
  float side = max(0., dot(normalize(local.xz + 1e-5), normalize(uSun.xz + 1e-5)));
  float dusk = smoothstep(-.32, -.03, uSun.y) * (1. - smoothstep(.1, .5, uSun.y));
  base += uGlow * dusk * (.16 + .84 * pow(side, 3.)) * exp(-up * 6.5) * .62 * uGround;
  base += uInk * uLift * exp(-up * 1.2) * .35 * uGround;
  // 银河：真实的轮廓，里面的絮状明暗由噪声补上
  vec2 at = vec2(atan(e.y, e.x) / (2. * PI) + .5, .5 - asin(clamp(e.z, -1., 1.)) / PI);
  float river = texture(uMilky, at).r;
  vec3 g = vec3(dot(e, vec3(-.0548755, -.8734371, -.4838350)), dot(e, vec3(.4941094, -.4448296, .7469823)), dot(e, vec3(-.8676661, -.1980764, .4559838)));
  vec2 flow = vec2(atan(g.y, g.x) / (2. * PI), asin(clamp(g.z, -1., 1.)) / PI);
  // 先让噪声自己弯一弯，絮子才像云，不像格子
  vec2 bend = (texture(uNoise, flow * vec2(3., 3.) + .2).gb - .498) * .09 + (texture(uNoise, flow * vec2(9., 8.)).gb - .498) * .022;
  vec2 way = flow + bend;
  float wisp = texture(uNoise, way * vec2(6., 7.)).r * .56 + texture(uNoise, way * vec2(17., 19.) + .37).r * .28 + texture(uNoise, way * vec2(41., 43.) + .7).a * .16;
  // 大裂缝：沿着银河中线的一道暗云
  float rift = smoothstep(.034, .004, abs(way.y - .006 + (texture(uNoise, flow * vec2(5., 4.) + .11).r - .5) * .055)) * smoothstep(.4, .08, abs(flow.x));
  float glow = pow(river, .8) * smoothstep(.3, .74, wisp + river * .2) * (1. - rift * .72);
  float core = exp(-(flow.x * flow.x * 30. + flow.y * flow.y * 190.));
  vec3 dust = mix(uFoam, uGold, .52 + .42 * core - .3 * smoothstep(.5, .8, wisp));
  base += dust * (glow * (.36 + .4 * core) + river * river * .07) * mix(1., .8, uChart);
  return base;
}
void main() {
  vec2 p = (vAt - uLens.zw) * vec2(uLens.y, 1.) / uLens.x;
  float r = length(p), a = uBend * atan(r / uBend);
  if (a > PI - .02) { color = vec4(uDeep, 1.); return; }
  vec3 v = vec3(p / max(r, 1e-6) * sin(a), -cos(a));
  v = vec3(v.x, v.y, v.z);
  vec3 local = v * uView;
  local.y *= uFlip;
  if (uPass > .5) { color = vec4(heaven(vec3(local.x, abs(local.y), local.z)), 1.); return; }
  vec3 sky = heaven(local);
  // 全天图裁成圆形，圆外是素底
  float dec = toEquator(local).z;
  sky = mix(sky, mix(uDeep, sky, smoothstep(-.838, -.826, dec)), uChart);
  if (local.y < 0. && uGround > 0.) {
    float down = max(-local.y, 1e-4);
    vec2 sea = local.xz / down * .55;
    float far = length(sea), calm = 1. / (1. + far * .11);
    float t = uTime;
    vec2 n1 = texture(uNoise, sea * .034 + vec2(t * .008, t * .005)).gb - .498, n2 = texture(uNoise, sea * .013 - vec2(t * .0035, -t * .006)).gb - .498;
    vec2 tilt = (n1 * .7 + n2) * uWater * calm;
    tilt += uWater * .16 * calm * vec2(sin(sea.x * .9 + sea.y * .5 + t * .7), sin(sea.y * 1.3 - sea.x * .3 + t * .9)) * .2;
    vec3 normal = normalize(vec3(tilt.x, 1., tilt.y));
    vec3 back = reflect(local, normal);
    back.y = abs(back.y);
    // 倒影那张图是把天空沿水面翻下来画的，所以反射方向再翻一次就能找到它在图里的位置
    vec3 look = uView * vec3(back.x, -back.y, back.z);
    float s = length(look.xy), b = atan(s, -look.z);
    vec2 spot = look.xy / max(s, 1e-6) * uBend * tan(b / uBend) * uLens.x / vec2(uLens.y, 1.) + uLens.zw;
    vec2 uv = spot * .5 + .5;
    float inside = smoothstep(0., .03, uv.x) * smoothstep(1., .97, uv.x) * smoothstep(0., .03, uv.y) * smoothstep(1., .97, uv.y);
    vec3 image = mix(heaven(back), texture(uMirror, clamp(uv, 0., 1.)).rgb, inside);
    float fresnel = .16 + .84 * pow(1. - down, 3.2);
    vec3 water = mix(uDeep * .9, image * .96, fresnel);
    // 浪尖的细光
    float glint = pow(max(0., texture(uNoise, sea * .11 + t * .012).a * texture(uNoise, sea * .07 - t * .01).r * 2.4 - .62), 2.);
    water += uFoam * glint * .16 * calm * fresnel;
    float line = exp(-down * 90.);
    water = mix(water, mix(uLow, uFoam, .1), line * .5);
    sky = mix(sky, water, uGround);
  }
  // 纸面极轻的颗粒，也免得渐变出现色带
  sky += (hash(gl_FragCoord.xy) - .5) * .011;
  color = vec4(sky, 1.);
}`

/** 恒星：亮度和大小由星等定，颜色在月白和泥金之间；贴近海平线的会闪 */
export const starVertex = `${project}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aLook;
uniform float uLimit, uDust; out vec3 vLook; out float vTint;
void main() {
  vec3 local = uSky * aAt;
  float mag = aLook.x, show = seen(local, aAt.z);
  bool fleck = mag > 7.26;
  float bright = fleck ? uDust * (.35 + .65 * fract(aLook.z * 17.)) : clamp((uLimit - mag) * .5, 0., 1.);
  if (show <= 0. || bright <= 0.) { gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = 0.; return; }
  float low = mix(0., 1. - smoothstep(.02, .5, local.y), uGround);
  float beat = sin(uTime * (2.1 + aLook.z * 4.) + aLook.z * 80.) * sin(uTime * (1.3 + aLook.z * 2.3) + aLook.z * 31.);
  bright *= 1. + beat * (.12 + low * .5);
  bright *= mix(1., .5 + .5 * smoothstep(0., .22, local.y), uGround);
  float big = max(0., 5.2 - mag);
  float size = (fleck ? 1.1 + aLook.z * .7 : 1.3 + pow(big, 1.32) * .64) * uRatio;
  // 光晕画在同一个方块里，所以亮星的方块要大得多
  float halo = 1. + smoothstep(3.6, .2, mag) * 5.2;
  gl_Position = project(local);
  gl_PointSize = max(size * halo, uRatio * 1.2);
  vLook = vec3(bright * show * (fleck ? 1. : clamp(.44 + big * .24, .44, 1.)), halo, mag);
  vTint = fleck ? aLook.y + .45 : aLook.y;
}`
export const starFragment = `in vec3 vLook; in float vTint; out vec4 color; uniform vec3 uFoam, uGold, uGlow;
void main() {
  vec2 p = (gl_PointCoord - .5) * 2.;
  float d = length(p) * vLook.y;
  float disc = 1. - smoothstep(.62, 1.05, d);
  float halo = vLook.y > 1.2 ? (.34 / (1. + d * d * 1.5) - .34 / (1. + vLook.y * vLook.y * 1.5)) * smoothstep(1., .7, length(p)) : 0.;
  // 最亮的几颗带一点十字芒
  float ray = vLook.z < 1.1 ? max(0., 1. - abs(p.x) * 26.) * exp(-abs(p.y) * 5.) + max(0., 1. - abs(p.y) * 26.) * exp(-abs(p.x) * 5.) : 0.;
  vec3 tint = mix(uFoam, uGold, smoothstep(.25, 1.25, vTint));
  tint = mix(tint, uGlow * 1.25, smoothstep(1.35, 2., vTint) * .55);
  tint = mix(tint, vec3(.78, .87, 1.) * uFoam, smoothstep(.12, -.22, vTint) * .7);
  float a = (disc + halo + ray * .3) * vLook.x;
  color = vec4(tint * a, a * .6);
}`

/** 星轨：每颗星在它绕天极走过的圆弧上拉出一条渐淡的线 */
export const trailVertex = `${project}
layout(location=0) in vec2 aStep; layout(location=1) in vec3 aAt; layout(location=2) in vec3 aLook;
uniform float uTrail; out vec2 vFade; out float vTint;
vec3 back(float t) { float a = uTrail * t, c = cos(a), s = sin(a); return uSky * vec3(aAt.x * c - aAt.y * s, aAt.x * s + aAt.y * c, aAt.z); }
void main() {
  vec3 here = back(aStep.x);
  vec4 p = project(here), q = project(back(aStep.x + .012));
  float show = seen(here, aAt.z);
  if (p.z > 1. || q.z > 1. || show <= 0.) { gl_Position = vec4(9., 9., 9., 1.); return; }
  vec2 way = (q.xy - p.xy) * uSize, side = normalize(vec2(-way.y, way.x) + 1e-6);
  float width = (.42 + max(0., 3.4 - aLook.x) * .22) * uRatio;
  p.xy += side * aStep.y * (width + uRatio * .5) / uSize * 2.;
  gl_Position = p;
  vFade = vec2(show * pow(1. - aStep.x, .85) * clamp(1.05 - aLook.x * .155, .1, 1.), aStep.y);
  vTint = aLook.y;
}`
export const trailFragment = `in vec2 vFade; in float vTint; out vec4 color; uniform vec3 uFoam, uGold; uniform float uShow;
void main() {
  float a = vFade.x * (1. - smoothstep(.35, 1., abs(vFade.y))) * uShow;
  vec3 tint = mix(uFoam, uGold, smoothstep(.1, 1.1, vTint));
  color = vec4(tint * a, a * .5);
}`

/** 星官的连线。每一段是一根弦：两头固定，拨过之后左右振动、发亮，再慢慢停下 */
export const PLUCKS = 18
export const chordVertex = `${project}
layout(location=0) in vec3 aFrom; layout(location=1) in vec3 aTo; layout(location=2) in vec4 aWhere;
uniform vec4 uPluck[${PLUCKS}]; uniform float uLit, uWidth, uDim; out vec3 vLine;
void main() {
  vec3 at = normalize(mix(aFrom, aTo, aWhere.x)), ahead = normalize(mix(aFrom, aTo, aWhere.x + .01));
  vec3 local = uSky * at;
  vec4 p = project(local), q = project(uSky * ahead);
  float show = seen(local, at.z);
  if (p.z > 1. || q.z > 1.) { gl_Position = vec4(9., 9., 9., 1.); return; }
  float swing = 0., glow = 0.;
  for (int i = 0; i < ${PLUCKS}; i++) {
    if (abs(uPluck[i].x - aWhere.z) > .5) continue;
    float age = uPluck[i].y, fade = exp(-age * 2.1) * uPluck[i].z;
    swing += sin(aWhere.x * PI) * sin(age * uPluck[i].w) * fade + sin(aWhere.x * PI * 2.) * sin(age * uPluck[i].w * 1.9) * fade * .3;
    glow = max(glow, fade);
  }
  float lit = abs(uLit - aWhere.w) < .5 ? 1. : 0.;
  vec2 way = (q.xy - p.xy) * uSize, side = normalize(vec2(-way.y, way.x) + 1e-6);
  float width = (uWidth + glow * 1.1 + lit * .35) * uRatio;
  p.xy += side * (aWhere.y * (width + uRatio * .5) + swing * 9. * uRatio) / uSize * 2.;
  gl_Position = p;
  vLine = vec3(show * min(1., uDim * (1. + lit * 1.5) + glow * .9), aWhere.y, glow);
}`
export const chordFragment = `in vec3 vLine; out vec4 color; uniform vec3 uGold, uFoam;
void main() {
  float a = vLine.x * (1. - smoothstep(.3, 1., abs(vLine.y)));
  color = vec4(mix(uGold, uFoam, vLine.z * .45) * a, a * (1. - vLine.z * .5));
}`

/** 客星、日月五星和各种光点，画在朝着屏幕的方块上 */
export const markVertex = `${project}
layout(location=0) in vec3 aAt; layout(location=1) in vec4 aLook;
uniform float uFixed; out vec4 vLook;
void main() {
  vec3 local = uFixed > .5 ? aAt : uSky * aAt;
  float show = uFixed > .5 ? mix(1., smoothstep(-.004, .012, local.y), uGround * step(0., uFlip)) : seen(local, aAt.z);
  gl_Position = project(local);
  gl_PointSize = show <= 0. ? 0. : aLook.x * uRatio;
  if (show <= 0.) gl_Position = vec4(9., 9., 9., 1.);
  vLook = vec4(aLook.yzw, show);
}`
/** vLook：种类、亮度、另一个数（月相的朝向、是否读过） */
export const markFragment = `in vec4 vLook; out vec4 color; uniform vec3 uGold, uFoam, uGlow, uHigh; uniform float uTime, uPhase, uFlip; uniform sampler2D uNoise;
void main() {
  vec2 p = (gl_PointCoord - .5) * 2.; p.y *= -uFlip;
  float d = length(p), kind = vLook.x, a = 0.; vec3 tint = uGold;
  if (kind < .5) {
    // 客星：八道芒，四长四短，外面一圈细环慢慢呼吸
    float turn = atan(p.y, p.x), beat = .5 + .5 * sin(uTime * 1.3 + vLook.z * 9.);
    float ray4 = exp(-abs(sin(turn * 2.)) * d * 17.) * smoothstep(1., .1, d), ray8 = exp(-abs(sin(turn * 2. + 1.5708)) * d * 26.) * smoothstep(.56, .06, d);
    float core = smoothstep(.17, .1, d), halo = .2 * exp(-d * 4.6);
    float ring = smoothstep(.03, .0, abs(d - .5 - beat * .035)) * .5;
    a = max(core, max(ray4, ray8 * .8)) + halo * (1. + beat) + ring;
    tint = mix(uGold, uFoam, core * .75);
  } else if (kind < 1.5) {
    // 太阳：泥金圆面和长短相间的刻线
    float turn = atan(p.y, p.x) / 6.2831853 * 48., tick = abs(fract(turn) - .5) * 2.;
    float reach = mod(floor(turn), 4.) < .5 ? .66 : mod(floor(turn), 2.) < .5 ? .54 : .47;
    float disc = smoothstep(.35, .335, d), lines = smoothstep(.4, .1, 1. - tick) * smoothstep(.4, .415, d) * smoothstep(reach, reach - .02, d) * .8;
    float rings = (smoothstep(.02, .0, abs(d - .28)) + smoothstep(.02, .0, abs(d - .2))) * .35;
    a = disc * (1. - rings * .7) + lines + .3 * exp(-d * 4.) * smoothstep(1., .6, d);
  } else if (kind < 2.5) {
    // 月亮：按月相受光的球，暗面还看得见一点地照
    vec2 q = p / .5; float r = length(q);
    float c = cos(vLook.z), s = sin(vLook.z);
    vec2 w = vec2(q.x * c + q.y * s, -q.x * s + q.y * c);
    vec3 n = vec3(w, sqrt(max(0., 1. - r * r)));
    float light = smoothstep(-.03, .16, dot(n, vec3(sin(uPhase), 0., -cos(uPhase))));
    float maria = smoothstep(.42, .62, texture(uNoise, q * .16 + .3).r);
    float disc = smoothstep(1., .965, r);
    a = disc; tint = mix(uHigh * 1.6 + uFoam * .035, uFoam * (1. - maria * .24), light);
    float halo = .26 * exp(-max(0., r - 1.) * 2.4) * smoothstep(1., .55, d) * (1. - disc) * (.5 - .5 * cos(uPhase));
    color = vec4((tint * disc + uFoam * halo) * vLook.y * vLook.w, max(disc, halo * .4) * vLook.y * vLook.w); return;
  } else if (kind < 3.5) {
    // 行星：不闪的圆点，外面一道环
    float ring = smoothstep(.06, .0, abs(d - .62)) * .75;
    a = smoothstep(.36, .27, d) + ring + .24 * exp(-d * 4.); tint = mix(uFoam, uGold, vLook.z);
  } else {
    // 金屑
    a = exp(-d * d * 5.) * (.72 + .28 * sin(uTime * 9. + vLook.z * 40.)); tint = mix(uGold, uFoam, vLook.z);
  }
  a *= vLook.y * vLook.w;
  color = vec4(tint * a, a * .55);
}`

/** 船：一张画好的画贴在天上，停在海面时水线以下不画 */
export const raftVertex = `${project}
layout(location=0) in vec2 aAt; uniform vec3 uAt; uniform vec4 uBox; uniform float uAngle, uWide; out vec2 vAt;
void main() {
  vec4 p = project(uAt);
  vec2 q = vec2((aAt.x * .5 + .5 - uBox.x) * uBox.z, (aAt.y * .5 + .5 - uBox.y) * abs(uBox.w));
  float c = cos(uAngle), s = sin(uAngle);
  q = vec2(q.x * c - q.y * s, (q.x * s + q.y * c) * uFlip) * uWide * uRatio;
  p.xy += q / uSize * 2.;
  gl_Position = p;
  vAt = vec2(aAt.x * .5 + .5, .5 - aAt.y * .5);
}`
export const raftFragment = `in vec2 vAt; out vec4 color; uniform sampler2D uPicture; uniform float uFloat, uLine, uShow;
void main() {
  vec4 c = texture(uPicture, vAt);
  // 灯笼的光晕到了画的边上要自己淡掉
  vec2 rim = smoothstep(vec2(0.), vec2(.055), min(vAt, 1. - vAt));
  c *= mix(1., smoothstep(uLine + .012, uLine - .004, vAt.y), uFloat) * rim.x * rim.y * uShow;
  color = c;
}`
