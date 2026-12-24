import{a as e,c as t,f as n,l as r,n as i,u as a}from"./gl.BIjGTa0o.js";var o=9,s=3,c=28,l=`layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = vec2(aAt.x * .5 + .5, .5 - aAt.y * .5); gl_Position = vec4(aAt, 0., 1.); }`,u=`in vec2 vAt; out vec4 color;
uniform sampler2D uLevels, uLines, uNoise;
uniform vec2 uSize, uFull, uLean, uHeart; uniform vec4 uLamp, uPing[${s}]; uniform vec3 uInk[10], uGold, uFoam;
uniform float uPad, uRatio, uStep, uRise, uReach;
vec2 on(vec2 p) { return (p + uPad) / uFull; }
float deep(vec2 p, float blur) { return textureLod(uLevels, on(p), blur).r * ${(255/c).toFixed(4)}; }
vec3 dice(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
void main() {
  vec2 p = vAt * uSize;
  float below = deep(p, 4.);
  // 声波在深处走得慢，波前会顺着地形弯过去
  float raise = smoothstep(0., 230. * uRatio, uRise - distance(p, uHeart) * (.86 + .045 * below));
  float ring = 0.; vec2 push = vec2(0.);
  for (int i = 0; i < ${s}; i++) {
    if (uPing[i].w <= 0.) continue;
    vec2 away = p - uPing[i].xy; float d = length(away), x = (d * (.86 + .045 * below) - uPing[i].z) / uRatio;
    float wave = (exp(-x * x / 60.) + .3 * exp(x / 70.) * step(x, 0.)) * uPing[i].w;
    ring += wave; push += away / max(d, 1.) * wave;
  }
  float lift = uStep * raise;
  vec3 c = vec3(0.); float clear = 1.;
  for (int i = 0; i <= ${o}; i++) {
    float n = float(i);
    vec2 q = p + uLean * n * lift - push * 2.4 * uRatio;
    vec3 L = vec3(uLamp.xy - q, uLamp.z); float far = length(L.xy); L = normalize(L);
    vec3 H = normalize(L + vec3(0., 0., 1.));
    float glow = uLamp.w / (1. + far * far / (uReach * uReach));

    // 纸边的金线：迎着灯的一侧亮，金粉一粒粒地闪
    if (i < ${o}) {
      vec4 s = texture(uLines, on(q));
      float own = s.g * (1. - step(.5, abs(s.r * ${(255/c).toFixed(4)} / max(s.g, .02) - n - 1.)));
      if (own > .01) {
        float e = 3. * uRatio;
        vec2 fall = vec2(deep(q + vec2(e, 0.), 1.5) - deep(q - vec2(e, 0.), 1.5), deep(q + vec2(0., e), 1.5) - deep(q - vec2(0., e), 1.5));
        vec3 grain = texture(uNoise, q / (uRatio * 74.)).gba - vec3(.498, .498, .5);
        vec3 N = normalize(vec3(fall / max(length(fall), .001) * .62 + grain.xy * 1.5, 1.));
        float glint = pow(max(dot(N, H), 0.), 30.) * raise;
        float major = s.b / max(s.g, .02);
        float a = own * clamp(mix(.27, .64, major) * (1. + grain.z * .5 * raise) + glint * (.22 + glow * 1.05) + ring, 0., 1.);
        c += clear * a * (uGold * (.96 + glint * .3) + uFoam * (glint * glow * .34 + ring * .12));
        clear *= 1. - a;
      }
    }
    float solid = i == ${o} ? 1. : 1. - smoothstep(n + .28, n + .72, deep(q, 0.));
    if (solid * clear < .004) continue;

    // 上面几层纸落下来的影子
    float shade = 0.;
    vec2 slant = -L.xy / max(L.z, .22);
    slant *= min(1., 1.9 / max(length(slant), .001)) * lift;
    for (int j = 1; j <= 3; j++) {
      float k = n - float(j);
      if (k < 0.) break;
      shade += (1. - smoothstep(k + .1, k + 1., deep(q - slant * float(j) * 1.25, .6 + float(j) * .75))) * (j == 1 ? .5 : .3);
    }
    vec3 fibre = texture(uNoise, q / (uRatio * vec2(330., 150.)) + n * .37).rga;
    vec3 ink = uInk[i];
    ink *= 1. + raise * ((fibre.x - .5) * .16 + (fibre.z - .5) * .1 - .09 + glow * .62 + max(0., .5 - n * .08) * .1);
    ink *= 1. - raise * .56 * min(shade, 1.);
    // 洒金：零星的金箔碎片，各朝各的方向
    vec2 cell = q / (uRatio * 31.) + n * 7.3, id = floor(cell), spot = fract(cell);
    vec3 h = dice(id), k = dice(id + 91.7);
    if (h.x > .72) {
      vec2 o = spot - (.2 + .6 * h.yz); float t = k.x * 6.283, r = mix(.012, .046, k.y * k.y);
      o = vec2(o.x * cos(t) - o.y * sin(t), o.x * sin(t) + o.y * cos(t));
      float leaf = 1. - smoothstep(r, r + .02, max(abs(o.x) + o.y * .4, abs(o.y) * 1.5));
      vec3 N = normalize(vec3((k.yz - .5) * 1.7, 1.));
      float flash = pow(max(dot(N, H), 0.), 70.);
      ink = mix(ink, uGold * (.8 + flash * .7), leaf * raise * clamp(.2 + flash * (.5 + glow) + ring * .6, 0., 1.));
    }
    ink += uGold * ring * .17;
    c += clear * solid * ink;
    clear *= 1. - solid;
    if (clear < .004) break;
  }
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.;
  color = vec4(c, 1.);
}`,d=matchMedia(`(prefers-reduced-motion: reduce)`),f=(e,t,n)=>Math.min(n,Math.max(t,e)),p=null,m,h=new Set,g=(e,t)=>Math.min(devicePixelRatio||1,2,Math.sqrt(17e5/Math.max(1,e*t))),_=()=>m??=v();async function v(){let n=document.createElement(`canvas`),r=n.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1});if(!r)return;let o=[...document.querySelectorAll(`.plate[data-gilt]`)].map(({clientWidth:e,clientHeight:t})=>[Math.round(e*g(e,t)),Math.round(t*g(e,t))]);n.width=Math.max(1,...o.map(([e])=>e)),n.height=Math.max(1,...o.map(([,e])=>e));try{let o=t(r,l,u);await a(o);let s=i(r,new Float32Array([-1,-1,3,-1,-1,3]),[2]),c=e(r);r.viewport(0,0,1,1),o.use({uLevels:c,uLines:c,uNoise:c}),s.draw(),r.flush(),p={canvas:n,gl:r,pass:o,quad:s,noise:c}}catch{return}n.addEventListener(`webglcontextlost`,()=>{p=null;for(let e of h)e.drop()})}var y=class{el;canvas=document.createElement(`canvas`);pen=this.canvas.getContext(`2d`,{alpha:!1});paths;box;heart;label;inks=[];gold=r(`gold`);foam=r(`white`);maps;wide=0;high=0;ratio=1;pad=0;step=1;lean=[0,0];lamp=[0,0,1,0];pings=[];rise=0;risen=!1;clock=0;last=0;queued=!1;pointer;labelDepth=o;live=!1;constructor(e){this.el=e;let t=e.querySelector(`svg`);this.box=[t.viewBox.baseVal.width,t.viewBox.baseVal.height],this.paths=[...t.querySelectorAll(`path`)].map(e=>({path:new Path2D(e.getAttribute(`d`)),major:e.classList.contains(`major`)})),this.heart=e.dataset.gilt.split(` `).map(Number),this.label=e.querySelector(`.depth`)}asked=!1;async start(){if(this.asked||(this.asked=!0,await _(),!p))return;this.live=!0,h.add(this),this.canvas.className=`gilt`,this.el.querySelector(`svg`).after(this.canvas),this.colour(),this.fit(),this.rest(1),addEventListener(`look`,()=>{this.colour(),this.wake()}),new MutationObserver(()=>{this.colour(),this.wake()}).observe(document.documentElement,{attributeFilter:[`data-theme`]});let e=0;new ResizeObserver(()=>{clearTimeout(e),e=window.setTimeout(()=>{this.live&&this.fit()&&this.wake()},120)}).observe(this.el),this.draw(),requestAnimationFrame(()=>this.canvas.setAttribute(`data-on`,``)),this.ping(this.heart[0]*this.wide,this.heart[1]*this.high,1)}drop(){this.live=!1,this.canvas.remove(),h.delete(this)}colour(){let e=getComputedStyle(this.el);for(this.inks=[e.backgroundColor,...[...this.el.querySelectorAll(`path`)].map(e=>getComputedStyle(e).fill)].flatMap(e=>r(e));this.inks.length<30;)this.inks.push(...this.inks.slice(-3));this.gold=r(getComputedStyle(this.el.querySelector(`path`)).stroke),this.foam=r(e.color)}fit(){let{gl:e}=p,t=this.el.clientWidth,r=this.el.clientHeight;if(!t||!r||t===this.wide&&r===this.high)return!1;this.wide=t,this.high=r,this.ratio=g(t,r),this.step=f(Math.min(t,r*1.6)/210,1.5,3.3),this.pad=Math.ceil(this.step*o+4);let i=this.ratio,a=Math.max(t/this.box[0],r/this.box[1]);this.canvas.width=Math.round(t*i),this.canvas.height=Math.round(r*i);let s=document.createElement(`canvas`),l=s.getContext(`2d`,{willReadFrequently:!1});s.width=Math.round((t+this.pad*2)*i),s.height=Math.round((r+this.pad*2)*i);let u=e=>(l.setTransform(1,0,0,1,0,0),l.globalCompositeOperation=`source-over`,l.fillStyle=`#000`,l.fillRect(0,0,s.width,s.height),l.setTransform(i*a,0,0,i*a,i*(this.pad+(t-this.box[0]*a)/2),i*(this.pad+(r-this.box[1]*a)/2)),e(),s),d=t=>{e.bindTexture(e.TEXTURE_2D,t),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,e.RGBA,e.UNSIGNED_BYTE,s),e.generateMipmap(e.TEXTURE_2D)};return this.maps??=[n(e,{width:1,height:1,mipmap:!0}),n(e,{width:1,height:1,mipmap:!0})],u(()=>this.paths.forEach(({path:e},t)=>{let n=(t+1)*c;l.fillStyle=`rgb(${n} ${n} ${n})`,l.fill(e,`evenodd`)})),d(this.maps[0]),u(()=>{l.lineWidth=1.05/a,l.lineJoin=`round`,this.paths.forEach(({path:e,major:t},n)=>{l.strokeStyle=`rgb(${(n+1)*c} 255 ${t?255:0})`,l.stroke(e)})}),d(this.maps[1]),this.labelDepth=this.levelAt(this.heart[0]*t,this.heart[1]*r),!0}levelAt(e,t){let n=Math.max(this.wide/this.box[0],this.high/this.box[1]),r=document.createElement(`canvas`).getContext(`2d`),i=(e-this.wide/2)/n+this.box[0]/2,a=(t-this.high/2)/n+this.box[1]/2;return this.paths.reduce((e,{path:t})=>e+ +!!r.isPointInPath(t,i,a,`evenodd`),0)}ping(e,t,n){this.live&&(this.pings.length===s&&this.pings.splice(1,1),this.pings.push({x:e,y:t,born:this.clock,speed:Math.max(340,Math.hypot(this.wide,this.high)*.42),loud:n}),this.wake())}point(e,t){this.pointer={x:e,y:t},this.wake()}leave(){this.pointer=void 0,this.wake()}wake(){!this.queued&&this.live&&(this.queued=!0,this.last=performance.now(),requestAnimationFrame(this.frame))}rest(e){let{pointer:t,wide:n,high:r}=this,i=f(-this.el.getBoundingClientRect().top/Math.max(r,1),-1,1),a=t?[(t.x/n-.5)*1.5,(t.y/r-.5)*1.3+i*.5]:[0,i*.9-.12],o=t?[t.x,t.y,Math.min(150,r*.42),1]:[n*.3,-r*.55,r*.75,.42],s=0;for(let t of[0,1]){let n=f(a[t],-1,1)-this.lean[t];this.lean[t]+=n*e,s+=Math.abs(n)}for(let t of[0,1,2,3]){let n=o[t]-this.lamp[t];this.lamp[t]+=n*e,s+=Math.abs(n)/(t<3?300:1)}return s}frame=e=>{if(this.queued=!1,!this.live)return;let t=Math.min(.05,Math.max(0,e-this.last)/1e3);this.last=e,this.clock+=t;let n=this.rest(1-Math.exp(-7*t)),r=Math.hypot(this.wide,this.high)*1.25;if(!this.risen){let[e]=this.pings;this.rise=e?(this.clock-e.born)*e.speed:9e3,this.rise>r+300&&(this.risen=!0,this.rise=9e3)}this.pings=this.pings.filter(e=>(this.clock-e.born)*e.speed<r),this.draw(),(n>.004||this.pings.length||!this.risen)&&(this.queued=!0,requestAnimationFrame(this.frame))};draw(){if(!p||!this.maps)return;let{canvas:e,gl:t,pass:n,quad:r,noise:i}=p,a=this.canvas.width,o=this.canvas.height,c=this.ratio;(e.width<a||e.height<o)&&(e.width=Math.max(e.width,a),e.height=Math.max(e.height,o));let l=[],u=Math.hypot(this.wide,this.high);for(let e=0;e<s;e++){let t=this.pings[e],n=t?(this.clock-t.born)*t.speed:0;l.push(t?t.x*c:0,t?t.y*c:0,n*c,t?t.loud*f(1.15-n/u,0,1)*Math.min(1,n/26):0)}t.viewport(0,0,a,o),n.use({uLevels:this.maps[0],uLines:this.maps[1],uNoise:i,uSize:[a,o],uFull:[a+this.pad*2*c,o+this.pad*2*c],uPad:this.pad*c,uRatio:c,uLean:this.lean,uHeart:[this.heart[0]*a,this.heart[1]*o],uStep:this.step*c,uRise:this.rise*c,uReach:f(Math.min(this.wide,this.high)*.62,110,290)*c,uLamp:[this.lamp[0]*c,this.lamp[1]*c,this.lamp[2]*c,this.lamp[3]],uPing:l,uInk:this.inks,uGold:this.gold,uFoam:this.foam}),r.draw(),this.pen.drawImage(e,0,e.height-o,a,o,0,0,a,o);let d=this.risen?1:f(this.rise/260,0,1),m=-this.labelDepth*this.step*d;this.label&&(this.label.style.transform=`translate(${(this.lean[0]*m).toFixed(1)}px, ${(this.lean[1]*m).toFixed(1)}px)`)}};function b(e,t,n,r){e.ping(n,r,.95);let i=Number(t.dataset.depth);if(!i)return;let a=document.createElement(`span`);a.className=`echo`,a.textContent=(i*(e.levelAt(n,r)+.5)/9.5).toFixed(1),a.style.left=`${n}px`,a.style.top=`${r}px`,a.addEventListener(`animationend`,()=>a.remove()),t.append(a)}var x=window.requestIdleCallback??(e=>setTimeout(e,200));function S(e){let t=e.closest(`.page-head`),n=t??e.closest(`a, article`)??e,r=e.closest(`.volume.large`),i,a=()=>((i??=new y(e)).start(),i),o=t=>{let n=e.getBoundingClientRect();return[(t.clientX-n.left)/n.width*e.clientWidth,(t.clientY-n.top)/n.height*e.clientHeight]};n.addEventListener(`pointermove`,t=>{if(t.pointerType!==`mouse`||d.matches)return;let[n,i]=o(t);a().point(n,i),r&&(r.style.setProperty(`--turn`,`${((n/e.clientWidth-.5)*15).toFixed(2)}deg`),r.style.setProperty(`--nod`,`${((.5-i/e.clientHeight)*11).toFixed(2)}deg`))}),n.addEventListener(`pointerleave`,()=>{i?.leave(),r?.style.removeProperty(`--turn`),r?.style.removeProperty(`--nod`)}),t&&t.addEventListener(`click`,t=>{!i?.live||t.target.closest(`a, button, input, h1, p, dl, ul`)||getSelection()?.toString()||b(i,e,...o(t))}),(t||r)&&(r&&x(()=>void _(),{timeout:2e3}),new IntersectionObserver(([e],t)=>{e.isIntersecting&&(t.disconnect(),x(()=>{d.matches||a()},{timeout:900}))}).observe(e),addEventListener(`scroll`,()=>{i?.live&&e.getBoundingClientRect().bottom>0&&i.wake()},{passive:!0}))}if(!d.matches)for(let e of document.querySelectorAll(`.plate[data-gilt]`))S(e);