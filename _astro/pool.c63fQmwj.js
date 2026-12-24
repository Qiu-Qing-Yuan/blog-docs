import{a as e,c as t,i as n,s as r,t as i,u as a}from"./gl.CDDCUScf.js";import{r as o}from"./paint.DtE3h2rS.js";import{i as s}from"./sound.BCfB41dA.js";var{look:c}=window,l=[6,3],u=14,d=`layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = vec2(aAt.x * .5 + .5, .5 - aAt.y * .5); gl_Position = vec4(aAt, 0., 1.); }`,f=`layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = aAt * .5 + .5; gl_Position = vec4(aAt, 0., 1.); }`,p=`in vec2 vAt; out vec4 color;
uniform sampler2D uField; uniform vec2 uGrid; uniform vec4 uDrop[${u}]; uniform float uGlow[${u}];
void main() {
  vec2 e = 1. / uGrid;
  vec4 at = texture(uField, vAt), l = texture(uField, vAt - vec2(e.x, 0.)), r = texture(uField, vAt + vec2(e.x, 0.)), u = texture(uField, vAt - vec2(0., e.y)), d = texture(uField, vAt + vec2(0., e.y));
  float near = (l.r + r.r + u.r + d.r) * .25;
  at.g = (at.g + (near - at.r) * 1.7) * .986;
  at.r = (at.r + at.g) * .9975;
  at.b = mix(at.b, (l.b + r.b + u.b + d.b) * .25, .22) * .985;
  for (int i = 0; i < ${u}; i++) {
    float k = max(0., 1. - length((vAt * uGrid - uDrop[i].xy)) / uDrop[i].z);
    k = .5 - cos(k * 3.14159) * .5;
    at.r += k * uDrop[i].w;
    at.b += k * uGlow[i];
  }
  // 靠边的地方慢慢收住，不从边上弹回来
  vec2 edge = smoothstep(vec2(0.), vec2(.04), vAt) * smoothstep(vec2(0.), vec2(.04), 1. - vAt);
  at.rg *= mix(.94, 1., edge.x * edge.y);
  color = vec4(at.r, at.g, min(at.b, 1.4), 1.);
}`,m=`in vec2 vAt; out vec4 color;
uniform sampler2D uSheet, uField, uNoise;
uniform vec2 uSize, uGrid; uniform float uLevel, uTime, uNight, uDive, uWind, uDay;
uniform vec3 uSea1, uSea2, uSea3, uSea5, uFoam, uGold, uSky, uLumen, uGladeInk; uniform vec2 uGlade;
void main() {
  vec2 px = vAt * uSize;
  float v = max(px.y - uLevel, 0.) / uSize.y;
  // 近大远小：越靠水线看得越远，浪也越密
  float far = 1. / (v * 1.25 + .3);
  vec2 p = vec2((px.x / uSize.x - .5) * uSize.x / uSize.y * far, far * 2.1) * 1.55;
  p += (texture(uNoise, p * .035 + uTime * .004).gb - .5) * .5;
  vec2 g = p, slope = vec2(0.); vec3 bend = vec3(0.);
  p *= 2.6;
  ${[[.9,2.3,.7,1.1],[.72,-1.7,2.6,1.37],[.5,3.9,-2.1,1.7],[.42,-4.3,-2.9,1.95],[.3,1.2,5.9,2.2],[.24,6.7,3.1,2.6],[.17,-7.6,4.4,2.9],[.12,5.2,-9.1,3.3]].map(([e,t,n,r],i)=>`{ float s = dot(p, vec2(${t.toFixed(2)}, ${n.toFixed(2)})) + uTime * ${r.toFixed(2)} + ${(i*1.7).toFixed(2)}; vec2 k = vec2(${t.toFixed(2)}, ${n.toFixed(2)}); slope += ${(e/3).toFixed(4)} * k * cos(s); bend -= ${(e/3).toFixed(4)} * vec3(k * k, k.x * k.y) * sin(s); }`).join(`
  `)}
  float calm = .1 + .1 * uWind;
  slope *= calm;

  // 手指、船和雨点激起的涟漪
  vec2 e = 1. / uGrid, at = px / vec2(${l[0].toFixed(1)}, ${l[1].toFixed(1)}) / uGrid;
  vec4 here = texture(uField, at);
  float l = texture(uField, at - vec2(e.x, 0.)).r, r = texture(uField, at + vec2(e.x, 0.)).r, u = texture(uField, at - vec2(0., e.y)).r, d = texture(uField, at + vec2(0., e.y)).r;
  vec2 ring = vec2(r - l, d - u);
  float pinch = (l + r + u + d) * .25 - here.r;

  // 焦散：水面像一片高低不平的透镜，光线挤到一起的地方就亮
  float depth = .3 + .55 * smoothstep(0., .4, v);
  vec3 h = bend * .15 * depth;
  float folded = (1. - h.x) * (1. - h.y) - h.z * h.z;
  float light = .34 / (abs(folded) + .13) + clamp(pinch * 30., -.6, 1.8);
  float net = smoothstep(.45, 1.9, light);

  float sunk = smoothstep(0., .22, v);
  vec2 shift = (slope * vec2(1., .7) * mix(5., 22., sunk) + ring * mix(30., 62., sunk));
  vec2 to = (px + shift) / uSize, split = shift / uSize * .07;
  vec4 ink = texture(uSheet, to);
  vec3 word = vec3(texture(uSheet, to - split).r, ink.r, texture(uSheet, to + split).r);
  float shade = textureLod(uSheet, to - vec2(7., 15.) / uSize, 4.2).r;

  // 底色和页面上的渐变一致，往下接得住后面的区块
  float y = to.y;
  vec3 base = mix(mix(uSea1, uSea2, smoothstep(.4, .66, y)), uSea3, smoothstep(.66, 1., y));
  vec2 spot = (to - vec2(.74, .5)) / vec2(.6, .34);
  base = mix(mix(uSea1, uFoam, .2), base, clamp(length(spot), 0., 1.) * .55 + .45);
  float fade = 1. - smoothstep(.7, 1., y), lit = mix(.42, 1., uDay);
  vec3 c = mix(base, uSea5, ink.b * fade);
  c *= 1. - shade * .3 * (1. - word.g);
  // 亮纹在浅处清楚，往深处散开；写小字的地方最暗，到画面底边完全收住，接得上后面的区块
  float gleam = (net - .14) * lit * (1. - smoothstep(.06, .44, v) * .78) * smoothstep(0., .03, v) * (1. - smoothstep(.84, .99, vAt.y));
  c += base * gleam * 1.25 + mix(uFoam, uSky, .3) * gleam * .1;
  // 泥金的线，光扫过时一闪
  c = mix(c, uGold, clamp(ink.g * fade * (.8 + net * 1.1), 0., 1.));
  c = mix(c, uGold * 1.25, clamp(ink.g * fade * net * .5, 0., 1.));
  // 题名往水里沉，越深越被海水染上颜色，光纹在字上游动
  vec3 paper = mix(uFoam, uSea1, .1 + smoothstep(.0, .3, v) * .26) * (.82 + net * .3 * lit + .04);
  c = mix(c, min(paper, vec3(1.)), word);

  // 水面本身：远处映着天，涟漪的迎光面发亮
  float mirror = (.5 * exp(-v * 17.) + .05) * (1. - uDive) * (1. + slope.y * 1.6);
  c = mix(c, mix(uSky, uSea1, .3), clamp(mirror, 0., .62));
  float facet = dot(ring, vec2(-.52, -.85));
  c += mix(uFoam, uSky, .4) * min(.34, max(facet, 0.) * mix(9., 3.2, uNight));
  c *= 1. - min(.5, max(-facet, 0.) * 8.);

  // 太阳或月亮在水面上铺的路
  if (uGlade.y > .02) {
    vec3 sight = normalize(vec3((px.x - uSize.x * .5) / uSize.y * 1.3, -(v + .012) * 1.1, 1.)), sun = normalize(vec3((uGlade.x - uSize.x * .5) / uSize.y * 1.3, .2, 1.));
    // 细浪分三层，粗的走得慢，细的闪得快
    vec2 chop = slope * .9 + ring * 1.5;
    chop += (texture(uNoise, g * vec2(.34, .42) + uTime * vec2(.012, .03)).gb - .5) * .75;
    chop += (texture(uNoise, g * vec2(.9, 1.15) + uTime * vec2(-.03, .055)).gb - .5) * .7;
    chop += (textureLod(uNoise, g * vec2(2.2, 2.7) + uTime * vec2(.05, .09), 0.).gb - .5) * .55;
    vec3 n = normalize(vec3(-chop.x * .5, 1., -chop.y * .5)), back = reflect(sight, n);
    float spark = pow(max(dot(back, sun), 0.), 420.) * 2.2 + pow(max(dot(back, sun), 0.), 26.) * .12;
    c = mix(c, min(uGladeInk * 1.22, vec3(1.)), clamp(spark * uGlade.y * (1. - uDive) * exp(-v * 3.6), 0., .94));
  }

  // 夜光：被搅动的水里一粒粒亮起来
  float dust = texture(uNoise, px / 160. + slope * .02).a;
  float glow = here.b * (.34 + 2.6 * smoothstep(.5, .74, dust)) + abs(here.g) * 5.;
  c += uLumen * glow * mix(.05, .95, uNight);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 150.;
  color = vec4(c, 1.);
}`;function h(h,g){let _=h.querySelector(`[data-hero-pin]`),v=h.querySelector(`[data-pool]`),y=v?.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,powerPreference:`high-performance`});if(!v||!y||!y.getExtension(`EXT_color_buffer_float`))return;let b;try{(b={ripple:r(y,f,p),water:r(y,d,m)}).water.ready(),b.ripple.ready()}catch{return}let x=i(y,new Float32Array([-1,-1,3,-1,-1,3]),[2]),S=n(y),C=document.createElement(`canvas`),w,T=0,E=0,D=1;function O(){let e=Math.min(devicePixelRatio||1,1.5),t=C.getContext(`2d`);C.width=Math.round(T*e),C.height=Math.round(E*e),t.fillStyle=`#000`,t.fillRect(0,0,C.width,C.height),t.setTransform(e,0,0,e,0,0),t.globalCompositeOperation=`lighter`;let n=h.querySelector(`[data-hero-sea] .contours`);if(n){let{width:e,height:r}=n.viewBox.baseVal,i=Math.max(T/e,E/r);t.save(),t.translate((T-e*i)/2,(E-r*i)/2),t.scale(i,i),t.lineWidth=1.15/i;for(let e of n.querySelectorAll(`path`)){let n=new Path2D(e.getAttribute(`d`));t.fillStyle=`rgb(0 0 18)`,t.fill(n,`evenodd`),t.strokeStyle=e.classList.contains(`major`)?`rgb(0 200 0)`:`rgb(0 92 0)`,t.stroke(n)}t.restore()}let r=_.getBoundingClientRect();t.fillStyle=`rgb(255 0 0)`;for(let e of h.querySelectorAll(`.sky .title span:not(.sr)`)){let n=e.getBoundingClientRect(),{font:i,fontSize:a}=getComputedStyle(e);t.font=i;let{fontBoundingBoxAscent:o,fontBoundingBoxDescent:s}=t.measureText(e.textContent);t.fillText(e.textContent,n.left-r.left,n.top-r.top+(parseFloat(a)-o-s)/2+o)}w&&y.deleteTexture(w),w=y.createTexture(),y.bindTexture(y.TEXTURE_2D,w),y.texImage2D(y.TEXTURE_2D,0,y.RGBA8,y.RGBA,y.UNSIGNED_BYTE,C),y.generateMipmap(y.TEXTURE_2D);for(let[e,t]of[[y.TEXTURE_MIN_FILTER,y.LINEAR_MIPMAP_LINEAR],[y.TEXTURE_MAG_FILTER,y.LINEAR],[y.TEXTURE_WRAP_S,y.CLAMP_TO_EDGE],[y.TEXTURE_WRAP_T,y.CLAMP_TO_EDGE]])y.texParameteri(y.TEXTURE_2D,e,t)}let k=[1,1],A=[];function j(){k=[Math.ceil(T/l[0]),Math.ceil(E/l[1])];for(let{id:e,frame:t}of A)y.deleteTexture(e),y.deleteFramebuffer(t);A=[0,1].map(()=>{let e=a(y,{width:k[0],height:k[1],internal:y.RGBA16F,type:y.HALF_FLOAT}),t=y.createFramebuffer();return y.bindFramebuffer(y.FRAMEBUFFER,t),y.framebufferTexture2D(y.FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_2D,e,0),y.clearColor(0,0,0,1),y.clear(y.COLOR_BUFFER_BIT),{id:e,frame:t}})}let M=[],N=(e,t,n,r,i=0)=>{t>F.level-6&&M.length<90&&M.push([e/l[0],t/l[1],n/l[0],r,i])};function P(){let e=M.splice(0,u),t=new Float32Array(56),n=new Float32Array(u);t.fill(-99);for(let r=0;r<u;r++)t.set(e[r]?.slice(0,4)??[-99,-99,1,0],r*4),n[r]=e[r]?.[4]??0;y.bindFramebuffer(y.FRAMEBUFFER,A[1].frame),y.viewport(0,0,...k),b.ripple.use({uField:A[0].id,uGrid:k,uDrop:t,uGlow:n}),x.draw(),A.reverse()}let F={level:0,dive:0,x:0,y:0,scale:1},I=[`sea-1`,`sea-2`,`sea-3`,`sea-5`,`foam`,`gold`,`sky-low`,`lumen`],L={},R=0,z=1,B=()=>{let e=o(v,I);L=Object.fromEntries(I.map(n=>[n,t(e[n])]));let n=document.documentElement.dataset.theme===`dark`,{time:r,lat:i,lon:a}=c.view(),l=c.state.light===`off`&&c.scrub===null?n?-20:40:c.sun(r,i,a).alt;R=n?Math.min(1,Math.max(.25,(4-l)/12)):0,z=Math.min(1,Math.max(0,(l+6)/16))*(1-.6*s.rain)},V=()=>{let e=_.clientWidth,t=_.clientHeight;if(!e||!t)return;let n=Math.min(devicePixelRatio||1,1.5)*D;v.width=Math.round(e*n),v.height=Math.round(t*n),(e!==T||t!==E)&&(T=e,E=t,O(),j())};function H(e){let{x:n,strength:r,color:i}=g(),a=r*(1-.85*Math.max(s.rain,s.fog,s.cloud*.6)),o={uSheet:w,uField:A[0].id,uNoise:S,uSize:[T,E],uGrid:k,uLevel:F.level,uTime:e/1e3,uNight:R,uDive:F.dive,uWind:Math.min(1,s.wind/14),uDay:z,uSea1:L[`sea-1`],uSea2:L[`sea-2`],uSea3:L[`sea-3`],uSea5:L[`sea-5`],uFoam:L.foam,uGold:L.gold,uSky:L[`sky-low`],uLumen:L.lumen,uGladeInk:a>.02?t(i):L.gold,uGlade:[n,a]};y.bindFramebuffer(y.FRAMEBUFFER,null),y.viewport(0,0,v.width,v.height),b.water.use(o),x.draw()}let U,W=e=>{let t=_.getBoundingClientRect();return{x:e.clientX-t.left,y:e.clientY-t.top}};_.addEventListener(`pointermove`,e=>{let t=W(e),n=U??t,r=Math.hypot(t.x-n.x,t.y-n.y);if(U=t,!r)return;let i=Math.min(8,Math.ceil(r/14)),a=Math.min(.12,.025+r*.002);for(let e=1;e<=i;e++)N(n.x+(t.x-n.x)*e/i,n.y+(t.y-n.y)*e/i,21,-a/Math.sqrt(i),.34/i+.05)},{passive:!0}),_.addEventListener(`pointerleave`,()=>{U=void 0}),_.addEventListener(`pointerdown`,e=>{let{x:t,y:n}=U=W(e);N(t,n,42,-.7,.9)},{passive:!0});let G=e(e=>{D=e,V()}),K=!0,q=0,J=0,Y=0,X=0;function Z(e){if(!K||document.hidden||y.isContextLost())return;requestAnimationFrame(Z);let t=e-q;q=e,G(t);let n=Math.min(t,50);if(F.scale&&(Y+=n)>420){Y=0;for(let e of[-1,1])N(F.x+e*74*F.scale,F.level+5,16,-.03-Math.random()*.03)}if((X-=n)<0&&(X=3800+Math.random()*5200,N(T*(.08+Math.random()*.86),F.level+(E-F.level)*(.18+Math.random()*.66),17,-.24,.55)),s.rain>.02)for(let e=0;e<5;e++)Math.random()<s.rain*.8&&N(Math.random()*T,F.level+Math.random()*(E-F.level),11,-.12,.12);for(J+=n;J>8;J-=16.7)P();H(e)}let Q=()=>{q=performance.now(),requestAnimationFrame(Z)};return B(),V(),addEventListener(`look`,B),new MutationObserver(B).observe(document.documentElement,{attributeFilter:[`data-theme`]}),new ResizeObserver(V).observe(_),new IntersectionObserver(([e])=>{let t=K;(K=e.isIntersecting)&&!t&&Q()}).observe(h),document.addEventListener(`visibilitychange`,()=>{!document.hidden&&K&&Q()}),v.addEventListener(`webglcontextlost`,()=>h.removeAttribute(`data-wet`)),document.fonts.load(getComputedStyle(h.querySelector(`.sky .title`)).font,h.querySelector(`.sky .title`).textContent).then(()=>{T&&O(),h.setAttribute(`data-wet`,``),Q(),setTimeout(()=>N(T*.3,F.level+(E-F.level)*.3,60,-.55,.9),500)}),e=>{Object.assign(F,e)}}export{h as fillPool};