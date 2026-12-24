/**
 * 群岛的着色器。画法取自青绿山水：山脚赭石，山腰石绿，山顶石青，轮廓和等高线勾泥金。
 * uFlat 是 1 时整个世界是一张摊平的海图，是 0 时是立体的山海；uRise 让岛从纸面上长起来。
 */

/** 海浪：处理器端的 swellAt() 用同一组数，船才能贴着浪走 */
export const SWELL = [[0.42, 0.055, 0.021, 0.75], [0.3, -0.032, 0.085, 1.02], [0.16, 0.148, 0.09, 1.55], [0.1, -0.21, 0.17, 2.1]] as const

const shared = /* glsl */ `
uniform mat4 uCamera;
uniform vec3 uEye, uSun, uGlow, uSkyHigh, uSkyLow, uGold, uFoam, uInk, uShip, uWest;
uniform float uTime, uFlat, uRise, uNight, uFog, uSea, uMist, uReveal, uReach, uBack;
uniform sampler2D uNoise;

float rise(vec2 p) {
  float far = distance(p, uShip.xz) / uReach;
  float t = clamp(uRise * 2.1 - far * 1.1, 0., 1.);
  // 立起来时冲过头一点再落回来
  float s = 1. - t;
  return 1. - s * s * s * (1. + 2.4 * t);
}
vec3 skyAt(vec3 d) {
  float h = max(d.y, 0.);
  // 日出日落时只有太阳那一侧是暖的
  float side = dot(normalize(d.xz + 1e-5), uWest.xy) * .5 + .5;
  vec3 low = mix(uSkyLow, uSkyHigh, uWest.z * (1. - side * side) * .62);
  vec3 c = mix(low, uSkyHigh, pow(smoothstep(0., .62, h), .62));
  float s = max(dot(d, uSun), 0.);
  return c + uGlow * (pow(s, 5.) * .2 + pow(s, 40.) * .3) * (1. - .5 * h);
}
/** 远处化进天色；山脚积着一层雾 */
vec3 haze(vec3 c, vec3 p) {
  vec3 v = p - uEye;
  float d = max(0., length(v) - uBack);
  float f = 1. - exp(-pow(d * uFog, 1.5));
  float low = exp(-max(p.y, 0.) / (5. + d * .02)) * smoothstep(50., 260., d) * uMist * (1. - smoothstep(20., 400., uBack)) * (.7 + .6 * texture(uNoise, p.xz * .004 + uTime * .002).r);
  vec3 air = skyAt(normalize(vec3(v.x, max(v.y, 0.) * .3, v.z)));
  return mix(c, air, clamp(1. - (1. - f) * (1. - low), 0., 1.) * (1. - uFlat));
}
/** 屏幕上粗细不变的线：k 每过一个整数画一条 */
#ifdef FRAGMENT
float rule(float k, float wide) {
  float w = fwidth(k);
  return (1. - smoothstep(wide - .5, wide + .5, abs(fract(k - .5) - .5) / max(w, 1e-5))) * (1. - smoothstep(.22, .5, w));
}
#endif
/** 墨从起航的地方往外洇开 */
float inked(vec2 p) {
  float edge = distance(p, uShip.xz) + (texture(uNoise, p * .006).r - .5) * 90.;
  return smoothstep(0., 60., uReveal * (uReach * 1.9 + 120.) - edge);
}
`

/* ── 天空 ── */
export const skyVertex = `layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = aAt; gl_Position = vec4(aAt, .9999, 1.); }`
export const skyFragment = `${shared}
in vec2 vAt; out vec4 color;
uniform vec3 uRight, uUp, uAhead, uDisc, uMoon, uMoonRight, uPole;
uniform vec3 uLens;
uniform float uPhase, uCloud, uSunSize;
void main() {
  vec3 d = normalize(uAhead + uRight * vAt.x * uLens.x + uUp * (vAt.y - uLens.z) * uLens.y);
  vec3 c = skyAt(d);
  // 银河
  if (uNight > .3) {
    float off = dot(d, uPole);
    vec3 a = normalize(cross(uPole, vec3(.31, .2, .93))), b = cross(uPole, a);
    vec2 q = vec2(dot(d, b), dot(d, a));
    float dust = texture(uNoise, q * .5 + off * .3).r * .6 + texture(uNoise, q * 1.3 - off).r * .4;
    float river = exp(-off * off * 26.) * smoothstep(.34, .8, dust) + exp(-off * off * 9.) * .16;
    c += mix(uFoam, uGold, .3) * river * .3 * smoothstep(.3, 1., uNight) * smoothstep(0., .22, d.y) * (1. - uCloud * .8);
  }
  // 云：横着拉长的几层，边上勾一道金线
  if (uCloud > .01 && d.y > .0) {
    vec2 q = d.xz / (d.y + .16);
    float n = texture(uNoise, q * vec2(.045, .045) + uTime * .0011).r * .68 + texture(uNoise, q * .16 - uTime * .0014).r * .32;
    float edge = .74 - uCloud * .3;
    float body = smoothstep(edge, edge + .13, n) * smoothstep(.015, .16, d.y);
    vec3 lit = mix(mix(uSkyLow, uFoam, .45 * (1. - uNight)), uSkyHigh * .82, uNight * .5 + smoothstep(edge + .06, edge + .3, n) * .34) + uGlow * .12;
    c = mix(c, lit, body * .78);
    float w = fwidth(n);
    float line = 0.;
    for (int i = 0; i < 3; i++) line += (1. - smoothstep(.4, 1.5, abs(n - edge - .03 - float(i) * .045) / w)) * (1. - float(i) * .3);
    c = mix(c, uGold, line * smoothstep(.02, .2, d.y) * (.34 + .2 * uNight) * (1. - smoothstep(.004, .02, w)));
  }
  // 太阳：泥金圆面，外面一圈长短相间的刻线
  float s = acos(clamp(dot(d, uDisc), -1., 1.)) / uSunSize;
  if (s < 2.2 && uNight < .9) {
    vec3 u = normalize(cross(vec3(0., 1., 0.), uDisc)), v = cross(uDisc, u);
    float a = atan(dot(d, v), dot(d, u)) / 6.28318 * 48.;
    float px = fwidth(s);
    float shown = 1. - uNight;
    c = mix(c, mix(uGold, uFoam, .35) + uGlow * .3, (1. - smoothstep(1. - px, 1. + px, s)) * shown);
    float tick = (1. - smoothstep(.6, 1.6, abs(fract(a) - .5) / max(fwidth(a), 1e-4))) * step(1.18, s) * step(s, mod(floor(a), 4.) < 1. ? 1.62 : 1.38);
    c = mix(c, uGold, tick * .8 * shown * (1. - smoothstep(.3, 1., fwidth(a))));
  }
  // 月亮带着今天的月相
  float m = dot(d, uMoon);
  if (m > .92) {
    vec3 up = cross(uMoonRight, uMoon);
    vec2 q = vec2(dot(d, uMoonRight), dot(d, up)) / .032;
    float r = length(q), px = fwidth(r);
    float disc = 1. - smoothstep(1. - px, 1. + px, r);
    float bend = cos(uPhase) * sqrt(max(0., 1. - q.y * q.y));
    float lit = uPhase < 3.14159 ? smoothstep(-.04, .04, q.x - bend) : smoothstep(-.04, .04, -q.x - bend);
    float seas = texture(uNoise, q * .11 + .3).r;
    float glow = (1. - cos(uPhase)) * .5;
    c += uFoam * glow * uNight * (exp(-r * .55) * .2);
    c = mix(c, mix(uSkyHigh * 1.3, uFoam * (.86 + .28 * (seas - .5)), lit), disc * mix(.25 * lit, 1., uNight));
  }
  color = vec4(c, 1.);
}`

/* ── 星星和连线 ── */
export const starVertex = `${shared}
layout(location=0) in vec3 aDir; layout(location=1) in float aSize;
uniform mat4 uTurn; uniform float uScale;
out float vShine;
void main() {
  vec3 d = (uTurn * vec4(aDir, 0.)).xyz;
  vShine = smoothstep(-.01, .16, d.y) * (aSize > 0. ? .75 + .25 * sin(uTime * (1.3 + fract(aSize * 7.31) * 2.) + aSize * 91.) : 1.);
  gl_Position = uCamera * vec4(uEye + d * 1500., 1.);
  gl_Position.z = gl_Position.w * .9998;
  gl_PointSize = max(2.4, aSize * uScale * 1.7);
}`
export const starFragment = `${shared}
in float vShine; out vec4 color; uniform float uLine, uCloud;
void main() {
  float a = uLine > 0. ? uLine : 1. - smoothstep(.08, .5, length(gl_PointCoord - .5));
  color = vec4(mix(uFoam, uGold, uLine > 0. ? 1. : .2) , 1.) * a * vShine * uNight * (1. - uCloud * .7) * (1. - uFlat);
}`

/* ── 山 ── */
export const landVertex = `${shared}
layout(location=0) in vec3 aAt; layout(location=1) in vec2 aTilt; layout(location=2) in float aPart; layout(location=3) in float aId;
uniform float uFlip;
out vec3 vAt; out vec3 vNormal; out float vPart; out float vHigh; flat out float vId;
void main() {
  float k = rise(aAt.xz);
  vec3 p = vec3(aAt.x, aAt.y * k, aAt.z);
  vAt = p; vPart = aPart; vHigh = aAt.y; vId = aId;
  vNormal = normalize(vec3(aTilt.x * k, sqrt(max(0., 1. - dot(aTilt, aTilt))), aTilt.y * k));
  gl_Position = uCamera * vec4(p.x, p.y * uFlip, p.z, 1.);
  gl_Position.z -= max(uFlat, 1. - k) * .002 * gl_Position.w;
}`
export const landFragment = `${shared}
in vec3 vAt; in vec3 vNormal; in float vPart; in float vHigh; flat in float vId; out vec4 color;
uniform vec3 uOchre, uGreen, uBlue, uPaper; uniform float uSnow, uFlip, uPick, uLight;
void main() {
  if (vAt.y < -.35 && uFlat < .5 || uFlip < 0. && vAt.y < 0.) discard;
  vec3 n = normalize(vNormal), v = normalize(uEye - vAt);
  vec4 grain = texture(uNoise, vAt.xz * .021);
  vec4 fine = texture(uNoise, vAt.xz * .09);
  n = normalize(n + vec3(fine.g - .5, 0., fine.b - .5) * .7);
  float t = vPart + (grain.r - .5) * .3;
  vec3 c = mix(uOchre, uGreen, smoothstep(.02, .3, t));
  c = mix(c, uBlue, smoothstep(.36, .86, t));
  // 皴：顺着坡往下拉的短笔触
  vec2 along = normalize(vec2(-vNormal.z, vNormal.x) + 1e-4);
  float run = dot(vAt.xz, along);
  float brush = texture(uNoise, vec2(run * .11, vHigh * .016 + grain.r * .1)).a * .62 + texture(uNoise, vec2(run * .037 + 4., vHigh * .009 + grain.g * .06)).r * .38;
  float light = dot(n, uSun) * .5 + .5;
  c *= mix(.36, 1.22, smoothstep(.1, .96, light + (brush - .5) * .95 * smoothstep(.02, .2, vPart)));
  c = c * mix(.44, 1., uLight) + uGlow * max(dot(n, uSun), 0.) * .2;
  // 沙岸
  c = mix(c, mix(uOchre, uFoam, .42) * mix(.5, 1., uLight), (1. - smoothstep(.5, 1.5, vHigh + fine.r * .6)) * .8);
  c = mix(c, uFoam * mix(.62, 1., light), min(1., uSnow * 1.5) * smoothstep(.34, .62, n.y + (grain.r - .5) * .5 + vPart * .12));
  float each = rule(vHigh / 2., .5), main = rule(vHigh / 10., .95);
  float near = 1. - smoothstep(60., 420., distance(uEye, vAt));
  float line = max(each * .42, main * .95) * mix(.62, 1., uNight * .5 + near * .5);
  c = mix(c, uGold, line * step(1., vHigh));
  // 轮廓勾一道金边
  float edge = pow(1. - max(dot(normalize(vNormal), v), 0.), 4.);
  c = mix(c, uGold, edge * .5 * (1. - uFlat));
  // 摊平时是一张图：纸上只有线
  if (uFlat > .5 && vHigh < 0.) discard;
  vec3 paper = mix(mix(uPaper, uGold, .09), uBlue, smoothstep(.05, 1., vPart) * .5);
  float shore = 1. - smoothstep(.9, 2.2, abs(vHigh - .1) / max(fwidth(vHigh), 1e-4));
  float five = rule(vHigh / 5., .5) * smoothstep(1.5, 3., vHigh);
  vec3 plan = mix(paper, uGold, clamp(max(five * .32, main * .62) * inked(vAt.xz) + shore * inked(vAt.xz), 0., 1.));
  plan = mix(uPaper, plan, inked(vAt.xz));
  c = mix(haze(c, vAt), plan, uFlat);
  color = vec4(c, 1.);
}`

/* ── 塔、屋、树和船 ── */
export const solidVertex = `${shared}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aNormal; layout(location=2) in float aMat; layout(location=3) in vec2 aUv;
uniform mat4 uModel; uniform float uFlip, uOwn;
out vec3 vAt; out vec3 vNormal; flat out float vMat; out vec2 vUv; out float vK;
void main() {
  vec4 p = uModel * vec4(aAt, 1.);
  // 岛上的东西随岛升起；船自己的 vK 记船身上的高度
  vK = uOwn > .5 ? aAt.y : rise(p.xz);
  if (uOwn < .5) p.y *= vK;
  vAt = p.xyz; vMat = aMat; vUv = aUv;
  vNormal = mat3(uModel) * aNormal;
  gl_Position = uCamera * vec4(p.x, p.y * uFlip, p.z, 1.);
}`
export const solidFragment = `${shared}
in vec3 vAt; in vec3 vNormal; flat in float vMat; in vec2 vUv; in float vK; out vec4 color;
uniform vec3 uHull, uSail, uGreen, uBlue, uOchre, uPaper; uniform float uFlip, uOwn, uSnow, uLight;
void main() {
  if (vAt.y < 0. && (uFlip < 0. || uOwn < .5)) discard;
  vec3 n = normalize(vNormal), v = normalize(uEye - vAt);
  if (dot(n, v) < 0.) n = -n;
  int m = int(vMat + .5);
  float light = dot(n, uSun) * .5 + .5, wet = 0.;
  vec3 c; float line = 0.;
  if (m == 0) { // 船身：一道道船板，水线刷白，船头画眼
    c = mix(uHull, uFoam * .8, smoothstep(.3, .22, vK) * .8);
    c = mix(c, uOchre * .8, smoothstep(.93, .95, vUv.y) * .5);
    line = max(rule(vUv.y * 9., .5) * .5, 1. - smoothstep(.6, 1.6, abs(vUv.y - .86) / fwidth(vUv.y)));
    vec2 e = (vUv - vec2(.885, .68)) * vec2(7.4, 1.9);
    float r = length(e), px = fwidth(r);
    c = mix(c, uFoam, 1. - smoothstep(.3 - px, .3 + px, r));
    c = mix(c, uInk * .4, 1. - smoothstep(.15 - px, .15 + px, r));
    line = max(line * step(.33, r), 1. - smoothstep(.6, 1.6, abs(r - .32) / px));
  } else if (m == 1) { c = mix(uOchre, uHull, .35) * 1.12; line = rule(vUv.x * 2., .5) * .4; }
  else if (m == 2) { // 帆：竹条、接缝，迎光时透亮
    c = uSail;
    float through = pow(max(dot(-v, uSun), 0.), 3.) * (1. - uNight) * .35;
    c += uGlow * through + uGold * through * .4;
    line = max(rule(vUv.y * 7., .7), rule(vUv.x * 5., .4) * .3);
    line = max(line, step(.985, max(vUv.x, 1. - vUv.x)) + step(.99, max(vUv.y, 1. - vUv.y)));
  } else if (m == 3) c = mix(uHull, uOchre, .55);
  else if (m == 4) { c = mix(uBlue, uInk, .3) * .8; line = rule(vUv.x * 40., .5) * .3 + step(.93, vUv.y) * .7; }
  else if (m == 5) { // 粉墙；夜里窗纸透出灯光
    c = mix(uFoam, uOchre, .22);
    float window = step(.3, fract(vUv.x * 8.)) * step(fract(vUv.x * 8.), .7) * step(.28, vUv.y) * step(vUv.y, .82);
    c = mix(c, mix(uInk, vec3(1., .74, .36), uNight), window * mix(.6, .95, uNight));
    wet = window * uNight;
  } else if (m == 6) { c = mix(uGreen, uInk, .52) * (.72 + .5 * vUv.y); c = mix(c, uFoam, uSnow * smoothstep(.3, .9, n.y) * .8); }
  else if (m == 7) { c = mix(uFoam, uOchre, .5) * .8; line = rule(vUv.y * 4., .5) * .4; }
  else if (m == 8) c = mix(uGold, uOchre, .3);
  else { c = mix(uGold, vec3(1., .78, .42), uNight) * (1. + uNight * .5); wet = uNight; }
  c *= mix(mix(.42, 1.12, smoothstep(.1, .95, light)), 1.15, wet);
  if (uSnow > .01 && (m == 4 || m == 1)) c = mix(c, uFoam, uSnow * smoothstep(.4, .8, n.y) * .85);
  c = mix(c, uGold, clamp(line, 0., 1.) * (.62 + .3 * uNight) * (1. - wet));
  c += uGold * pow(1. - max(dot(n, v), 0.), 3.) * .16;
  c = haze(c, vAt);
  // 海图上船和塔都用金线描
  c = mix(c, mix(uPaper, uGold, clamp(line + .35 + .5 * light, 0., 1.)), uFlat * .85);
  color = vec4(c, uOwn > .5 ? 1. : 1.);
  if (uOwn < .5 && vK < .02) discard;
}`

/* ── 海 ── */
const waves = SWELL.map(([amp, x, z, speed], i) => `{ float a${i} = p.x * ${x.toFixed(4)} + p.y * ${z.toFixed(4)} + uTime * ${speed.toFixed(3)}; h += ${amp.toFixed(3)} * sin(a${i}); g += ${amp.toFixed(3)} * cos(a${i}) * vec2(${x.toFixed(4)}, ${z.toFixed(4)}); }`).join('\n')
const swell = /* glsl */ `
/** 高度和坡度 */
vec3 swell(vec2 p) { float h = 0.; vec2 g = vec2(0.);
${waves}
return vec3(h, g); }
`
export const seaVertex = `${shared}${swell}
layout(location=0) in vec2 aAt;
uniform vec2 uCenter; uniform float uSpread;
out vec3 vAt; out vec2 vSlope;
void main() {
  vec2 p = uCenter + aAt * uSpread;
  float fade = exp(-distance(p, uEye.xz) / 420.) * uSea * (1. - uFlat);
  vec3 s = swell(p);
  vAt = vec3(p.x, s.x * fade, p.y); vSlope = s.yz * fade;
  gl_Position = uCamera * vec4(vAt, 1.);
}`
export const seaFragment = `${shared}${swell}
in vec3 vAt; in vec2 vSlope; out vec4 color;
uniform sampler2D uDepth, uMirror;
uniform vec4 uField; uniform vec2 uSize, uRose, uHeading;
uniform vec3 uDeep, uShallow, uPaper, uLampColor; uniform vec4 uFish; uniform float uFishShow, uCloud, uRain;
void main() {
  vec2 p = vAt.xz;
  vec3 v = uEye - vAt; float far = length(v); v /= far;
  float bed = texture(uDepth, (p - uField.xy) / uField.z).r;
  bed = mix(-40., bed, step(0., 1. - max(abs(p.x - uField.x - uField.z * .5), abs(p.y - uField.y - uField.z * .5)) / (uField.z * .5)));

  // 近处的细浪用两层噪声错开流动，远处抹平
  float calm = exp(-far / 170.);
  vec2 ripple = (texture(uNoise, p * .034 + uTime * vec2(.011, .006)).gb + texture(uNoise, p * .091 - uTime * vec2(.013, .017)).gb - 1.) * (.34 + .5 * uSea * .5);
  vec2 slope = vSlope + ripple * (.24 + .76 * calm);
  // 雨点砸出的圈
  if (uRain > .02) {
    vec2 q = p * .8, id = floor(q); float r1 = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5);
    float beat = fract(uTime * 1.3 + r1); vec2 e = fract(q) - .5 - (vec2(r1, fract(r1 * 57.)) - .5) * .5; float d = length(e);
    slope += normalize(e + 1e-4) * sin((d - beat * .5) * 40.) * exp(-abs(d - beat * .5) * 18.) * (1. - beat) * step(r1, uRain) * calm * .7;
  }
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y));

  float shoal = smoothstep(-15., -.4, bed);
  vec3 c = mix(uDeep, uShallow, shoal * .85);
  c *= .84 + .32 * smoothstep(-.7, .9, vAt.y);
  // 浪尖薄，光从背后透过来
  c += uShallow * max(0., dot(-v, uSun)) * smoothstep(.2, 1., vAt.y) * .35 * (1. - uNight);

  // 倒影
  vec3 bounce = reflect(-v, n); bounce.y = abs(bounce.y) + .02;
  vec3 glass = skyAt(normalize(bounce));
  vec4 twin = texture(uMirror, gl_FragCoord.xy / uSize + vec2(slope.x, slope.y) * vec2(.055, .09) * (1. - .5 * exp(-far / 40.)));
  glass = glass * (1. - clamp(twin.a, 0., 1.)) + twin.rgb;
  float fresnel = .05 + .95 * pow(1. - max(dot(n, v), 0.), 4.5);
  c = mix(c, glass, clamp(fresnel, 0., .82));

  // 马远《水图》的写法：浪线顺着水纹一根根勾出来，时断时续
  float tone = texture(uNoise, p * .012 + 3.).r;
  float phase = dot(p, vec2(.1, .42)) + 1.5 * sin(p.x * .083 + tone * 2.6 + uTime * .16) + .6 * sin(p.x * .24 - p.y * .06 + uTime * .3) + vAt.y * 1.5 - uTime * .22;
  float broken = smoothstep(.4, .6, texture(uNoise, p * vec2(.009, .034) - uTime * .004).r);
  float stroke = rule(phase * .62, .55) * broken * exp(-far / 150.);
  c = mix(c, uGold, stroke * (.3 + .26 * uNight) * (1. - shoal * .6));

  // 光路：太阳或月亮在水面上碎成一片
  vec3 half1 = normalize(uSun + v);
  vec3 sharp = normalize(vec3(-slope.x * 1.5, 1., -slope.y * 1.5) + vec3(texture(uNoise, p * .31 + uTime * .05).g - .5, 0., texture(uNoise, p * .27 - uTime * .04).b - .5) * .5 * calm);
  float spark = pow(max(dot(sharp, half1), 0.), 210.);
  float path = pow(max(dot(normalize(vec3(-slope.x * .8, 1., -slope.y * .8)), half1), 0.), 46.);
  c += (uGlow * 1.2 + uGold * .25) * (spark * 1.05 + path * .42) * smoothstep(-.06, .05, uSun.y) * (1. - uCloud * .7);

  // 岸边一圈圈外推的水线，旧海图就是这样画海岸的
  float surf = (sin(uTime * .5 + tone * 9.) * .5 + .5) * .9;
  float rings = rule(-bed * .46 + uTime * .11, .6) * smoothstep(-9.5, -1.5, bed) * step(bed, .3);
  c = mix(c, uGold, rings * .5 * exp(-far / 260.));
  float froth = smoothstep(-1.5 - surf, -.2, bed) * smoothstep(.36, .7, texture(uNoise, p * .09 + uTime * .02).r + smoothstep(-1.1, .2, bed) * .4);
  c = mix(c, uFoam * mix(.55, 1., 1. - uNight), froth * .72);

  // 船灯照亮的一小片水
  float lamp = exp(-distance(p, uShip.xz) / 9.);
  c += uLampColor * lamp * uNight * (.22 + .5 * smoothstep(.1, .6, slope.y + .3));

  // 鲲：从船底下游过去的一条大鱼
  if (uFishShow > .01) {
    vec2 q = p - uFish.xy; float cs = cos(uFish.z), sn = sin(uFish.z);
    q = vec2(q.x * cs + q.y * sn, -q.x * sn + q.y * cs) / 34. + vSlope * .05;
    float back = clamp(.5 - q.x * .5, 0., 1.);
    q.y += sin(uTime * 1.5 + back * 4.2) * .13 * back * back;
    float girth = .235 * pow(max(0., 1. - pow(abs(q.x + .1) / 1.06, 2.2)), .62) * mix(1., .34, smoothstep(.45, .95, back));
    float side = abs(q.y), shape = side - girth;
    // 尾鳍和胸鳍都是往后弯的镰刀形
    float k = clamp(side / .5, 0., 1.), tail = max(abs(q.x + 1.1 + .1 * k + .34 * k * k) - .13 * pow(1. - k, .55), side - .5);
    float j = clamp((side - girth + .06) / .5, 0., 1.), fin = max(abs(q.x - .3 + .2 * j + .36 * j * j) - .13 * pow(1. - j, .5), -shape - .06);
    float d = min(shape, min(tail, fin)), px = fwidth(d);
    float inside = 1. - smoothstep(-.02, .035, d);
    float ribs = rule(q.y * 26., .5) * step(abs(q.y), girth * .92) * step(-.35, q.x) * (1. - step(.7, q.x)) * .5;
    float mark = max(1. - smoothstep(.5, 1.7, abs(d) / px), ribs), shown = uFishShow * smoothstep(-5., -15., bed);
    // 眼睛和背上一溜星点
    mark = max(mark, 1. - smoothstep(.6, 1.6, abs(length(vec2(q.x - .72, abs(q.y) - .12)) - .022) / px));
    mark = max(mark, (1. - smoothstep(.01, .02, length(vec2(fract(q.x * 7.) / 7. - .07, q.y)))) * step(-.8, q.x) * step(q.x, .6));
    c = mix(c, uDeep * .4, (.62 + .2 * smoothstep(0., -.16, d)) * inside * shown);
    c = mix(c, mix(uGold, uFoam, uNight * .3), mark * shown * (.45 + .3 * uNight));
  }

  c = haze(c, vAt);
  if (uFlat > .001) {
    // 海图：等深线、经纬线、罗经花放出去的方位线
    float ink = inked(p);
    float contour = rule(-bed / 6. + .5, .5) * smoothstep(-39.4, -37.5, bed) * mix(.34, .7, smoothstep(-30., -3., bed));
    vec2 rose = p - uRose; float r = length(rose), a = atan(rose.y, rose.x) / 6.283185;
    float rays = max(1. - smoothstep(.3, 1.3, abs(fract(a * 16. + .5) - .5) * r * .3927 / fwidth(r)), 0.) * step(27., r);
    float grid = max(rule(p.x / 100., .4), rule(p.y / 100., .4));
    float circle = 0.;
    for (int i = 0; i < 2; i++) circle += 1. - smoothstep(.4, 1.4, abs(r - 23. - float(i) * 3.) / fwidth(r));
    // 星芒：四长四短，每一芒半明半暗
    vec2 e = abs(rose), g = abs(vec2(rose.x + rose.y, rose.x - rose.y)) * .7071;
    float w1 = fwidth(r), longs = min(e.x, e.y) - (21. - max(e.x, e.y)) * .17, shorts = min(g.x, g.y) - (14.5 - max(g.x, g.y)) * .2;
    float dim = step(0., rose.x * rose.y * (e.x - e.y)), dim2 = step(0., (rose.x + rose.y) * (rose.x - rose.y) * (g.x - g.y));
    float star = max((1. - smoothstep(0., w1, longs)) * mix(.95, .3, dim), (1. - smoothstep(0., w1, shorts)) * step(0., longs) * mix(.7, .2, dim2));
    circle = max(circle * .7, star);
    vec3 plan = mix(uPaper, uShallow, smoothstep(-34., -1., bed) * .22);
    plan = mix(plan, uGold, clamp(contour + rays * .16 + grid * .14 + circle, 0., 1.) * ink);
    c = mix(c, plan * (.97 + .06 * texture(uNoise, p * .05).a), uFlat);
  }
  color = vec4(c, 1.);
}`

/* ── 航迹和航线：贴在水面上的带子 ── */
export const ribbonVertex = `${shared}${swell}
layout(location=0) in vec2 aAt; layout(location=1) in float aSide; layout(location=2) in float aAlong; layout(location=3) in float aFade;
out float vSide, vAlong, vFade; out vec3 vAt;
void main() {
  float fade = exp(-distance(aAt, uEye.xz) / 420.) * uSea * (1. - uFlat);
  vAt = vec3(aAt.x, swell(aAt).x * fade + .06 + distance(aAt, uEye.xz) * .0009, aAt.y);
  vSide = aSide; vAlong = aAlong; vFade = aFade;
  gl_Position = uCamera * vec4(vAt, 1.);
}`
export const ribbonFragment = `${shared}
in float vSide, vAlong, vFade; in vec3 vAt; out vec4 color; uniform float uKind;
void main() {
  float a; vec3 c;
  if (uKind < .5) { // 航迹：两道往外散开的浪线，中间一片碎沫，夜里发荧光
    float s = abs(vSide);
    float arms = exp(-pow((s - .9) * 11., 2.)) * .7;
    float inner = exp(-pow((s - .58) * 13., 2.)) * .3;
    float froth = smoothstep(.46, .84, texture(uNoise, vec2(vSide * .3, vAlong * .034)).r + (1. - s) * .22 * vFade) * vFade;
    float bars = rule(vAlong * .32 - s * s * 1.8, .6) * (1. - s) * .8;
    a = (arms * (.45 + .55 * froth) + inner + bars * .34) * vFade + froth * .5 * vFade;
    a *= smoothstep(1., .94, s);
    c = mix(mix(uFoam, uGold, .4), mix(uFoam, vec3(.4, .86, .86), .55) * .7, uNight);
  } else { // 航线：一段一段的金线
    float dash = smoothstep(.0, .06, fract(vAlong * .12 - uTime * .16) - .42) * (1. - smoothstep(.94, 1., fract(vAlong * .12 - uTime * .16)));
    a = dash * (1. - smoothstep(.5, 1., abs(vSide))) * vFade * .85;
    c = uGold;
  }
  color = vec4(haze(c, vAt), 1.) * clamp(a, 0., 1.) * (1. - (uKind < .5 ? uFlat : 0.));
}`

/* ── 灯火、雨雪 ── */
export const glowVertex = `${shared}
layout(location=0) in vec3 aAt; layout(location=1) in float aSize; layout(location=2) in float aOwn;
uniform float uFlip, uScale; out float vBeat;
void main() {
  vec3 p = vec3(aAt.x, aAt.y * (aOwn > .5 ? 1. : rise(aAt.xz)), aAt.z);
  gl_Position = uCamera * vec4(p.x, p.y * uFlip, p.z, 1.);
  gl_Position.z -= .0006 * gl_Position.w;
  float far = distance(uEye, p);
  vBeat = (.86 + .14 * sin(uTime * 2.1 + aAt.x * 3.)) * exp(-far * uFog * .55) * (aOwn > .5 ? 1. : smoothstep(.6, 1., rise(aAt.xz)));
  gl_PointSize = clamp(aSize * uScale / gl_Position.w, 3., 420.);
}`
export const glowFragment = `${shared}
in float vBeat; out vec4 color; uniform vec3 uLampColor;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = exp(-r * r * 10.) * .42 + exp(-r * r * 130.) * .9 + max(0., 1. - r) * .08;
  color = vec4(mix(uLampColor, vec3(1., .96, .86), exp(-r * r * 60.)) * a * vBeat * uNight * (1. - uFlat), a * vBeat * uNight * .9 * (1. - uFlat));
}`
export const fallVertex = `${shared}
uniform vec3 uDrift; uniform float uAmount, uFlake, uScale;
out float vFade;
void main() {
  int k = gl_VertexID / 2; float id = float(k), end = float(gl_VertexID % 2);
  vec3 seed = fract(vec3(id * .754877, id * .569840, id * .618034));
  float speed = uFlake > .5 ? 2.2 + seed.x * 1.6 : 26. + seed.x * 14.;
  vec3 box = vec3(44., 28., 44.);
  vec3 p = seed * box + uDrift * uTime * (uFlake > .5 ? .35 : 1.) - vec3(0., uTime * speed, 0.);
  if (uFlake > .5) p.xz += sin(uTime * (.6 + seed.y) + id) * .8;
  p = mod(p - uEye, box) - vec3(22., 10., 22.) + uEye;
  if (uFlake < .5) p += normalize(vec3(uDrift.x, -speed, uDrift.z)) * end * (.7 + seed.z * .9);
  vFade = step(seed.z, uAmount) * step(0., p.y) * smoothstep(22., 9., distance(p, uEye)) * (uFlake > .5 ? .95 : .62);
  gl_Position = uCamera * vec4(p, 1.);
  gl_PointSize = clamp((.11 + seed.y * .15) * uScale / gl_Position.w, 1.5, 26.);
}`
export const fallFragment = `${shared}
in float vFade; out vec4 color; uniform float uFlake;
void main() {
  float a = uFlake > .5 ? 1. - smoothstep(.2, .5, length(gl_PointCoord - .5)) : 1.;
  color = vec4(mix(uFoam, uInk, (1. - uNight) * (uFlake > .5 ? .0 : .35)), 1.) * a * vFade * (1. - uFlat);
}`

/* ── 鹤：绕着最高的山飞，翅膀一上一下 ── */
export const craneVertex = `${shared}
layout(location=0) in vec3 aAt; layout(location=1) in float aWing; layout(location=2) in float aId;
uniform vec4 uRoost; uniform float uFlip; out float vShade; out vec3 vAt;
void main() {
  float k = fract(aId * .618034), t = uTime * (.05 + .012 * k) + aId * .19 + floor(aId / 5.) * 2.1;
  float r = uRoost.w * (.75 + .5 * k), y = uRoost.y + 9. * sin(t * 2.1 + aId) + k * 16.;
  vec3 c = vec3(uRoost.x + cos(t) * r, y, uRoost.z + sin(t) * r * .8);
  vec3 f = normalize(vec3(-sin(t), .12 * cos(t * 2.1), cos(t) * .8)), s = normalize(cross(f, vec3(0., 1., 0.)));
  // 扇几下，滑翔一阵
  float beat = sin(uTime * 3.4 + aId * 1.7) * smoothstep(-.3, .5, sin(uTime * .5 + aId));
  float lift = abs(aAt.z) * (.28 + .75 * beat) * aWing;
  vec3 p = c + (f * aAt.x + s * aAt.z + vec3(0., 1., 0.) * (aAt.y + lift)) * 1.15;
  vShade = aWing * .4 + .6 + .2 * beat; vAt = p;
  gl_Position = uCamera * vec4(p.x, p.y * uFlip, p.z, 1.);
}`
export const craneFragment = `${shared}
in float vShade; in vec3 vAt; out vec4 color; uniform float uLight;
void main() { if (uRise < .7) discard; color = vec4(haze(uFoam * vShade * mix(.5, 1., uLight), vAt), 1.) * (1. - uFlat); }`
