import{a as e,c as t,f as n,l as r,n as i,o as a,u as o}from"./gl.BIjGTa0o.js";import{r as s}from"./paint.V7YrALzW.js";import{i as c}from"./sound.tu1brESY.js";var{look:l}=window,u=[6,3],d=14,f=`layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = vec2(aAt.x * .5 + .5, .5 - aAt.y * .5); gl_Position = vec4(aAt, 0., 1.); }`,p=`layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = aAt * .5 + .5; gl_Position = vec4(aAt, 0., 1.); }`,m=`in vec2 vAt; out vec4 color;
uniform sampler2D uField; uniform vec2 uGrid; uniform vec4 uDrop[${d}]; uniform float uGlow[${d}];
void main() {
  vec2 e = 1. / uGrid;
  vec4 at = texture(uField, vAt), l = texture(uField, vAt - vec2(e.x, 0.)), r = texture(uField, vAt + vec2(e.x, 0.)), u = texture(uField, vAt - vec2(0., e.y)), d = texture(uField, vAt + vec2(0., e.y));
  float near = (l.r + r.r + u.r + d.r) * .25;
  at.g = (at.g + (near - at.r) * 1.7) * .986;
  at.r = (at.r + at.g) * .9975;
  at.b = mix(at.b, (l.b + r.b + u.b + d.b) * .25, .22) * .985;
  for (int i = 0; i < ${d}; i++) {
    float k = max(0., 1. - length((vAt * uGrid - uDrop[i].xy)) / uDrop[i].z);
    k = .5 - cos(k * 3.14159) * .5;
    at.r += k * uDrop[i].w;
    at.b += k * uGlow[i];
  }
  // 靠边的地方慢慢收住，不从边上弹回来
  vec2 edge = smoothstep(vec2(0.), vec2(.04), vAt) * smoothstep(vec2(0.), vec2(.04), 1. - vAt);
  at.rg *= mix(.94, 1., edge.x * edge.y);
  color = vec4(at.r, at.g, min(at.b, 1.4), 1.);
}`,h=`in vec2 vAt; out vec4 color;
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
  vec2 e = 1. / uGrid, at = px / vec2(${u[0].toFixed(1)}, ${u[1].toFixed(1)}) / uGrid;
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
}`;async function g(g,_){let v=g.querySelector(`[data-hero-pin]`),y=g.querySelector(`[data-pool]`),b=y?.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,powerPreference:`high-performance`});if(!y||!b||!b.getExtension(`EXT_color_buffer_float`))return;let x;try{x={ripple:t(b,p,m),water:t(b,f,h)},await o(x.water,x.ripple)}catch{return}let S=i(b,new Float32Array([-1,-1,3,-1,-1,3]),[2]),C=e(b),w=document.createElement(`canvas`),T,E=0,D=0,O=1;function k(){let e=Math.min(devicePixelRatio||1,1.5),t=w.getContext(`2d`);w.width=Math.round(E*e),w.height=Math.round(D*e),t.fillStyle=`#000`,t.fillRect(0,0,w.width,w.height),t.setTransform(e,0,0,e,0,0),t.globalCompositeOperation=`lighter`;let n=g.querySelector(`[data-hero-sea] .contours`);if(n){let{width:e,height:r}=n.viewBox.baseVal,i=Math.max(E/e,D/r);t.save(),t.translate((E-e*i)/2,(D-r*i)/2),t.scale(i,i),t.lineWidth=1.15/i;for(let e of n.querySelectorAll(`path`)){let n=new Path2D(e.getAttribute(`d`));t.fillStyle=`rgb(0 0 18)`,t.fill(n,`evenodd`),t.strokeStyle=e.classList.contains(`major`)?`rgb(0 200 0)`:`rgb(0 92 0)`,t.stroke(n)}t.restore()}let r=v.getBoundingClientRect();t.fillStyle=`rgb(255 0 0)`;for(let e of g.querySelectorAll(`.sky .title span:not(.sr)`)){let n=e.getBoundingClientRect(),{font:i,fontSize:a}=getComputedStyle(e);t.font=i;let{fontBoundingBoxAscent:o,fontBoundingBoxDescent:s}=t.measureText(e.textContent);t.fillText(e.textContent,n.left-r.left,n.top-r.top+(parseFloat(a)-o-s)/2+o)}T&&b.deleteTexture(T),T=b.createTexture(),b.bindTexture(b.TEXTURE_2D,T),b.texImage2D(b.TEXTURE_2D,0,b.RGBA8,b.RGBA,b.UNSIGNED_BYTE,w),b.generateMipmap(b.TEXTURE_2D);for(let[e,t]of[[b.TEXTURE_MIN_FILTER,b.LINEAR_MIPMAP_LINEAR],[b.TEXTURE_MAG_FILTER,b.LINEAR],[b.TEXTURE_WRAP_S,b.CLAMP_TO_EDGE],[b.TEXTURE_WRAP_T,b.CLAMP_TO_EDGE]])b.texParameteri(b.TEXTURE_2D,e,t)}let A=[1,1],j=[];function M(){A=[Math.ceil(E/u[0]),Math.ceil(D/u[1])];for(let{id:e,frame:t}of j)b.deleteTexture(e),b.deleteFramebuffer(t);j=[0,1].map(()=>{let e=n(b,{width:A[0],height:A[1],internal:b.RGBA16F,type:b.HALF_FLOAT}),t=b.createFramebuffer();return b.bindFramebuffer(b.FRAMEBUFFER,t),b.framebufferTexture2D(b.FRAMEBUFFER,b.COLOR_ATTACHMENT0,b.TEXTURE_2D,e,0),b.clearColor(0,0,0,1),b.clear(b.COLOR_BUFFER_BIT),{id:e,frame:t}})}let N=[],P=(e,t,n,r,i=0)=>{t>I.level-6&&N.length<90&&N.push([e/u[0],t/u[1],n/u[0],r,i])};function F(){let e=N.splice(0,d),t=new Float32Array(56),n=new Float32Array(d);t.fill(-99);for(let r=0;r<d;r++)t.set(e[r]?.slice(0,4)??[-99,-99,1,0],r*4),n[r]=e[r]?.[4]??0;b.bindFramebuffer(b.FRAMEBUFFER,j[1].frame),b.viewport(0,0,...A),x.ripple.use({uField:j[0].id,uGrid:A,uDrop:t,uGlow:n}),S.draw(),j.reverse()}let I={level:0,dive:0,x:0,y:0,scale:1},L=[`sea-1`,`sea-2`,`sea-3`,`sea-5`,`foam`,`gold`,`sky-low`,`lumen`],R={},z=0,B=1,V=()=>{let e=s(y,L);R=Object.fromEntries(L.map(t=>[t,r(e[t])]));let t=document.documentElement.dataset.theme===`dark`,{time:n,lat:i,lon:a}=l.view(),o=l.state.light===`off`&&l.scrub===null?t?-20:40:l.sun(n,i,a).alt;z=t?Math.min(1,Math.max(.25,(4-o)/12)):0,B=Math.min(1,Math.max(0,(o+6)/16))*(1-.6*c.rain)},H=()=>{let e=v.clientWidth,t=v.clientHeight;if(!e||!t)return;let n=Math.min(devicePixelRatio||1,1.5)*O;y.width=Math.round(e*n),y.height=Math.round(t*n),(e!==E||t!==D)&&(E=e,D=t,k(),M())};function U(e){let{x:t,strength:n,color:i}=_(),a=n*(1-.85*Math.max(c.rain,c.fog,c.cloud*.6)),o={uSheet:T,uField:j[0].id,uNoise:C,uSize:[E,D],uGrid:A,uLevel:I.level,uTime:e/1e3,uNight:z,uDive:I.dive,uWind:Math.min(1,c.wind/14),uDay:B,uSea1:R[`sea-1`],uSea2:R[`sea-2`],uSea3:R[`sea-3`],uSea5:R[`sea-5`],uFoam:R.foam,uGold:R.gold,uSky:R[`sky-low`],uLumen:R.lumen,uGladeInk:a>.02?r(i):R.gold,uGlade:[t,a]};b.bindFramebuffer(b.FRAMEBUFFER,null),b.viewport(0,0,y.width,y.height),x.water.use(o),S.draw()}let W,G=e=>{let t=v.getBoundingClientRect();return{x:e.clientX-t.left,y:e.clientY-t.top}};v.addEventListener(`pointermove`,e=>{let t=G(e),n=W??t,r=Math.hypot(t.x-n.x,t.y-n.y);if(W=t,!r)return;let i=Math.min(8,Math.ceil(r/14)),a=Math.min(.12,.025+r*.002);for(let e=1;e<=i;e++)P(n.x+(t.x-n.x)*e/i,n.y+(t.y-n.y)*e/i,21,-a/Math.sqrt(i),.34/i+.05)},{passive:!0}),v.addEventListener(`pointerleave`,()=>{W=void 0}),v.addEventListener(`pointerdown`,e=>{let{x:t,y:n}=W=G(e);P(t,n,42,-.7,.9)},{passive:!0});let K=a(e=>{O=e,H()}),q=!0,J=0,Y=0,X=0,Z=0;function Q(e){if(!q||document.hidden||b.isContextLost())return;requestAnimationFrame(Q);let t=e-J;J=e,K(t);let n=Math.min(t,50);if(I.scale&&(X+=n)>420){X=0;for(let e of[-1,1])P(I.x+e*74*I.scale,I.level+5,16,-.03-Math.random()*.03)}if((Z-=n)<0&&(Z=3800+Math.random()*5200,P(E*(.08+Math.random()*.86),I.level+(D-I.level)*(.18+Math.random()*.66),17,-.24,.55)),c.rain>.02)for(let e=0;e<5;e++)Math.random()<c.rain*.8&&P(Math.random()*E,I.level+Math.random()*(D-I.level),11,-.12,.12);for(Y+=n;Y>8;Y-=16.7)F();U(e)}let $=()=>{J=performance.now(),requestAnimationFrame(Q)};return V(),H(),addEventListener(`look`,V),new MutationObserver(V).observe(document.documentElement,{attributeFilter:[`data-theme`]}),new ResizeObserver(H).observe(v),new IntersectionObserver(([e])=>{let t=q;(q=e.isIntersecting)&&!t&&$()}).observe(g),document.addEventListener(`visibilitychange`,()=>{!document.hidden&&q&&$()}),y.addEventListener(`webglcontextlost`,()=>g.removeAttribute(`data-wet`)),document.fonts.load(getComputedStyle(g.querySelector(`.sky .title`)).font,g.querySelector(`.sky .title`).textContent).then(()=>{E&&k(),g.setAttribute(`data-wet`,``),$(),setTimeout(()=>P(E*.3,I.level+(D-I.level)*.3,60,-.55,.9),500)}),e=>{Object.assign(I,e)}}export{g as fillPool};