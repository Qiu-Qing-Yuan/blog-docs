const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["_astro/sky.DUoOrKSK.js","_astro/rolldown-runtime.DRW34idl.js"])))=>i.map(i=>d[i]);
import{i as e,n as t,r as n}from"./lang.DSK32m2-.js";import{i as r,r as i}from"./paint.BDk3hJ_y.js";import{a,n as o,s}from"./look.C0ZrQ8_e.js";import{a as c,i as l,n as u,r as d,t as f}from"./sound.DKn5I5y6.js";import{i as p,o as m,s as h}from"./geo.BoUMWYed.js";import{a as g,c as _,d as v,f as y,i as b,l as x,n as S,o as ee,p as te,r as ne,s as re,u as C}from"./gl.BIjGTa0o.js";import{t as ie}from"./preload-helper.DFv9xIut.js";function ae(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return(((e=e+Math.imul(e^e>>>7,61|e)^e)^e>>>14)>>>0)/4294967296}}function oe(e){let t=new Uint8Array(512),n=new Float32Array(256),r=new Float32Array(256);for(let i=0;i<256;i++){t[i]=i;let a=e()*Math.PI*2;n[i]=Math.cos(a),r[i]=Math.sin(a)}for(let n=255;n>0;n--){let r=Math.floor(e()*(n+1));[t[n],t[r]]=[t[r],t[n]]}return t.copyWithin(256,0,256),(e,i)=>{let a=Math.floor(e),o=Math.floor(i),s=e-a,c=i-o,l=a&255,u=o&255,d=t[t[l]+u],f=t[t[l+1]+u],p=t[t[l]+u+1],m=t[t[l+1]+u+1],h=s*s*s*(s*(s*6-15)+10),g=c*c*c*(c*(c*6-15)+10),_=n[d]*s+r[d]*c,v=n[f]*(s-1)+r[f]*c,y=n[p]*s+r[p]*(c-1),b=n[m]*(s-1)+r[m]*(c-1),x=_+(v-_)*h;return(x+(y+(b-y)*h-x)*g)*1.5}}var se=(e,t,n)=>{let r=Math.min(1,Math.max(0,(e-t)/(n-t)));return r*r*(3-2*r)},ce=15;function le(e){let t=ae(e.seed),n=oe(t),{r,h:i}=e,a=Math.round(2+r/11+t()*1.5),o=t()*Math.PI*2,s=[{x:Math.cos(o)*r*.1,z:Math.sin(o)*r*.1,h:1,w:r*.62}];for(let e=1;e<a;e++){let n=o+1.2+e*2.2+t()*.9,i=r*(.3+t()*.32),c=.3+.5*t()*(1-e/a/2);s.push({x:Math.cos(n)*i,z:Math.sin(n)*i,h:c,w:r*(.26+c*.3)})}let c=t()*Math.PI,l=Math.cos(c),u=Math.sin(c),d=.86+t()*.16,f=(e,t)=>1-Math.hypot((e*l+t*u)*d,(t*l-e*u)/d)+.3*n(e*1.5+9,t*1.5)+.12*n(e*4+3,t*4);return{peaks:s,coast:(t,n)=>f((t-e.x)/r,(n-e.z)/r)*r,height(t,a){let o=t-e.x,c=a-e.z,l=o/r,u=c/r,d=f(l,u),p=d>0?Math.min(d*r*.3,1.7):-40*(1-Math.exp(d*r/ce));if(d<=-.02)return p;let m=0;for(let e of s){let t=o-e.x,r=c-e.z,i=Math.hypot(t,r)/e.w;if(i>1.5)continue;let a=t/(i*e.w+.001),s=r/(i*e.w+.001),l=1-i*(1+.42*(n(a*2.6+e.x,s*2.6+i*.8)+.5*n(a*6+e.z,s*6+i*1.6)+.26*n(a*13+e.x,s*13+i*3)));l>0&&(m+=(e.h*l**1.35)**3)}m=Math.cbrt(m);let h=0;for(let e=0,t=2.6+r*.035,i=.5;e<4;e++,t*=2.05,i*=.5)h+=i*(1-2*Math.abs(n(l*t,u*t)));return p+se(d,0,.3)*i*m*(.93+.27*h)}}}var ue=[3,3,1,2],w={hull:0,deck:1,sail:2,mast:3,roof:4,wall:5,tree:6,stone:7,flag:8,lamp:9},de=class{data=[];tri(e,t,n,r,i=[0,0],a=[0,0],o=[0,0],s){let[c,l,u]=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],[d,f,p]=[n[0]-e[0],n[1]-e[1],n[2]-e[2]],m=l*p-u*f,h=u*d-c*p,g=c*f-l*d,_=Math.hypot(m,h,g)||1;m/=_,h/=_,g/=_;for(let[c,[l,u]]of[[e,i],[t,a],[n,o]].entries())this.data.push(l[0],l[1],l[2],...s?.[c]??[m,h,g],r,u[0],u[1])}quad(e,t,n,r,i,a=[[0,0],[1,0],[1,1],[0,1]]){this.tri(e,t,n,i,a[0],a[1],a[2]),this.tri(e,n,r,i,a[0],a[2],a[3])}ring(e,t,n,r,i,a,o,s,c=0){for(let l=0;l<o;l++){let u=c+l/o*Math.PI*2,d=c+(l+1)/o*Math.PI*2;this.quad([e+Math.cos(d)*i,t,n+Math.sin(d)*i],[e+Math.cos(u)*i,t,n+Math.sin(u)*i],[e+Math.cos(u)*a,r,n+Math.sin(u)*a],[e+Math.cos(d)*a,r,n+Math.sin(d)*a],s,[[(l+1)/o,0],[l/o,0],[l/o,1],[(l+1)/o,1]])}}};function et(e,t,n,r,i,a){e.ring(t,n-a*2.4,r,n+a*.16,a*1.5,a*1.36,8,w.stone);let o=n+a*.16;for(let n=0;n<i;n++){let s=1-n/i*.5,c=a*s,l=a*.92*(.8+.2*s);e.ring(t,o,r,o+l,c*.86,c*.82,8,w.wall),e.ring(t,o+l,r,o+l+a*.36,c*1.12,c*.7,8,w.roof),e.ring(t,o+l+a*.05,r,o+l,c*1.42,c*1.1,8,w.roof),o+=l+a*.3}return e.ring(t,o,r,o+a*.7,a*.42,a*.05,8,w.roof),e.ring(t,o+a*.5,r,o+a*1.9,a*.07,a*.02,5,w.mast),o+a*.4}function tt(e,t,n,r,i,a){let o=Math.cos(i),s=Math.sin(i),c=(e,i,c)=>[t+(e*o-c*s)*a,n+i*a,r+(e*s+c*o)*a],[l,u,d]=[1.25,.72,.85];for(let t of[1,-1])e.quad(c(-l*t,-1.5,u*t),c(l*t,-1.5,u*t),c(l*t,d,u*t),c(-l*t,d,u*t),w.wall,[[0,-.6],[.75,-.6],[.75,1],[0,1]]),e.quad(c(l*t,-1.5,u*t),c(l*t,-1.5,-u*t),c(l*t,d,-u*t),c(l*t,d,u*t),w.wall,[[0,-.6],[.375,-.6],[.375,1],[0,1]]),e.tri(c(l*t,d,u*t),c(l*t,d,-u*t),c(l*t,d+.62,0),w.wall),e.quad(c(-(l+.24)*t,d-.14,(u+.26)*t),c((l+.24)*t,d-.14,(u+.26)*t),c((l+.24)*t,d+.74,0),c(-(l+.24)*t,d+.74,0),w.roof,[[0,0],[2,0],[2,1],[0,1]])}function nt(e,t,n,r,i,a){let o=a()*6,s=(a()-.5)*.3*i;e.ring(t+s,n-.2*i,r,n+1.15*i,.62*i,.06,5,w.tree,o),i>.75&&e.ring(t+s,n+.7*i,r,n+1.75*i,.44*i,.03,5,w.tree,o+.5)}function rt(e,t){let{x:n,z:r,angle:i}=t.port,a=Math.cos(i),o=Math.sin(i),s=(e,t,i)=>[n+e*a-i*o,t,r+e*o+i*a],[c,l,u,d]=[-3.4,4.6,.62,.95];e.quad(s(c,d,u),s(l,d,u),s(l,d,-u),s(c,d,-u),w.deck,[[0,0],[8,0],[8,1],[0,1]]);for(let t of[1,-1])e.quad(s(c*t,d-.2,u*t),s(l*t,d-.2,u*t),s(l*t,d,u*t),s(c*t,d,u*t),w.deck);for(let t=c+1;t<=l;t+=1.8)for(let n of[u*.9,-u*.9])e.ring(...s(t,-2,n),d+(t>l-1.8?.9:.1),.1,.09,5,w.mast)}var it=()=>new Promise(e=>{let t=new MessageChannel;t.port1.onmessage=()=>e(),t.port2.postMessage(0)});async function at(e,t){let n=Math.max(t[0],t[1])*2+240,r=-n/2,i=-n/2,a=1024,o=n/a,s=new Float32Array(a*a),c=[],l=new de,u=[],d=performance.now();for(let[t,n]of e.entries()){let e={...n,...le(n),top:0,tiers:1},l=n.r*1.42,f=Math.ceil(l*2/Math.max(.95,n.r/38)),p=l*2/f,m=f+1,h=n.x-l,g=n.z-l,_=new Float32Array(m*m);for(let t=0;t<m;t++)for(let n=0;n<m;n++){let r=_[t*m+n]=e.height(h+n*p,g+t*p);r>e.top&&(e.top=r)}let v=(e,t)=>_[Math.min(f,Math.max(0,t))*m+Math.min(f,Math.max(0,e))],y=new Int32Array(m*m).fill(-1),b=[],x=[],S=(n,r)=>{let i=r*m+n;if(y[i]<0){y[i]=b.length/7;let a=(v(n-1,r)-v(n+1,r))/(2*p),o=(v(n,r-1)-v(n,r+1))/(2*p),s=Math.hypot(a,1,o);b.push(h+n*p,_[i],g+r*p,a/s,o/s,_[i]/e.top,t)}return y[i]};for(let e=0;e<f;e++)for(let t=0;t<f;t++){if(Math.max(v(t,e),v(t+1,e),v(t,e+1),v(t+1,e+1))<-.8)continue;let n=Math.abs(v(t,e)-v(t+1,e+1))<Math.abs(v(t+1,e)-v(t,e+1)),[r,i,a,o]=[S(t,e),S(t+1,e),S(t+1,e+1),S(t,e+1)];x.push(...n?[r,o,a,r,a,i]:[r,o,i,i,o,a])}c.push({data:new Float32Array(b),index:new Uint32Array(x)});for(let e=Math.max(0,Math.ceil((g-i)/o));e<a&&i+e*o<g+l*2;e++)for(let t=Math.max(0,Math.ceil((h-r)/o));t<a&&r+t*o<h+l*2;t++){let n=(r+t*o-h)/p,c=(i+e*o-g)/p,l=Math.floor(n),u=Math.floor(c),d=n-l,f=c-u,m=(v(l,u)*(1-d)+v(l+1,u)*d)*(1-f)+(v(l,u+1)*(1-d)+v(l+1,u+1)*d)*f,_=e*a+t;m>-2.5&&(!s[_]||m>s[_])&&(s[_]=m)}u.push(e),performance.now()-d>12&&(await it(),d=performance.now())}ot(s,a,r,i,o,u);let f=(e,t)=>{let n=Math.min(1022.999,Math.max(0,(e-r)/o)),c=Math.min(1022.999,Math.max(0,(t-i)/o)),l=Math.floor(n),u=Math.floor(c),d=n-l,f=c-u,p=u*a+l;return(s[p]*(1-d)+s[p+1]*d)*(1-f)+(s[p+a]*(1-d)+s[p+a+1]*d)*f};for(let e of u)T(e,l,f,u),performance.now()-d>12&&(await it(),d=performance.now());let p=c.reduce((e,t)=>[e[0]+t.data.length,e[1]+t.index.length],[0,0]),m=new Float32Array(p[0]),h=new Uint32Array(p[1]),g=0,_=0;for(let e of c){m.set(e.data,g);for(let t=0;t<e.index.length;t++)h[_+t]=e.index[t]+g/7;g+=e.data.length,_+=e.index.length}return{lands:u,terrain:{data:m,index:h},props:new Float32Array(l.data),chart:{size:a,data:s,left:r,top:i,span:n},heightAt:f,route:E(s,a,r,i,o)}}function ot(e,t,n,r,i,a){let o=t/4+1,s=new Float32Array(o*o).fill(1);for(let e of a){let t=e.r*1.4+ce*4.5,a=Math.max(0,Math.floor((e.x-t-n)/i/4)),c=Math.min(o-1,Math.ceil((e.x+t-n)/i/4)),l=Math.max(0,Math.floor((e.z-t-r)/i/4)),u=Math.min(o-1,Math.ceil((e.z+t-r)/i/4));for(let t=l;t<=u;t++)for(let l=a;l<=c;l++){let a=n+l*4*i,c=r+t*4*i,u=1-Math.min(1,Math.max(0,(Math.hypot(a-e.x,c-e.z)-e.r*1.4)/(ce*4.5)));s[t*o+l]*=1-Math.exp(Math.min(0,e.coast(a,c))/ce)*Math.min(1,u*4)}}for(let n=0;n<t;n++)for(let r=0;r<t;r++){let i=n*t+r;if(e[i])continue;let a=r/4,c=n/4,l=Math.floor(a),u=Math.floor(c),d=a-l,f=c-u,p=u*o+l;e[i]=Math.min(-.01,-40*((s[p]*(1-d)+s[p+1]*d)*(1-f)+(s[p+o]*(1-d)+s[p+o+1]*d)*f))}}function T(e,t,n,r){let i=ae(e.seed^0x5bd1e995),{x:a,z:o,r:s}=e,c={score:1/0,angle:0,shore:s,deep:s};for(let t=0;t<24;t++){let i=t/24*Math.PI*2,l=Math.cos(i),u=Math.sin(i),d=s*1.4;for(;d>2&&e.height(a+l*d,o+u*d)<.4;)d-=.5;let f=d;for(;f<d+30&&n(a+l*f,o+u*f)>-8;)f+=.5;let p=Math.min(...r.map(t=>t===e?1/0:Math.hypot(t.x-a-l*(f+9),t.z-o-u*(f+9))-t.r)),m=d/s+(f-d)*.05+Math.max(0,26-p)*.2-u*.16;m<c.score&&(c={score:m,angle:i,shore:d,deep:f})}let{angle:l,shore:u,deep:d}=c,f=Math.cos(l),p=Math.sin(l),m=Math.max(d+5,u+12);e.port={x:a+f*(u+1.4),z:o+p*(u+1.4),sx:a+f*m,sz:o+p*m,angle:l},rt(t,e),e.tiers=Math.min(13,Math.max(1,Math.round(e.minutes/5))*2+1);let h=e.peaks[+(e.peaks.length>2)],[g,_]=[a+h.x,o+h.z];for(let t=0;t<40;t++){let n=t/40*Math.PI*2*5,r=t/40*s*.16,i=a+h.x+Math.cos(n)*r,c=o+h.z+Math.sin(n)*r;e.height(i,c)>e.height(g,_)&&([g,_]=[i,c])}let v=.95+s*.011,y=Math.min(...[0,1,2,3].map(t=>e.height(g+Math.cos(t*1.57)*v,_+Math.sin(t*1.57)*v)));e.lamp=[g,et(t,g,Math.max(y+v*.7,e.height(g,_)-v*.35),_,e.tiers,v),_];let b=(t,n)=>Math.hypot(e.height(t+.7,n)-e.height(t-.7,n),e.height(t,n+.7)-e.height(t,n-.7))/1.4,x=[];for(let n=0;n<160&&x.length<3+s/9;n++){let n=l+(i()-.5)*1.7,r=u*(.99-i()*.42),s=a+Math.cos(n)*r,c=o+Math.sin(n)*r,d=e.height(s,c);d<1||d>7||b(s,c)>.75||x.some(([e,t])=>Math.hypot(e-s,t-c)<2.9)||(x.push([s,c]),tt(t,s,d,c,n+Math.PI/2+(i()-.5)*.5,.78+i()*.3))}let S=Math.round(9+s*.62);for(let n=0;n<S;n++){let n=i()*Math.PI*2,r=Math.sqrt(i())*s*.95,c=a+Math.cos(n)*r,l=o+Math.sin(n)*r;for(let n=0,r=3+i()*6;n<r;n++){let n=c+(i()-.5)*6,r=l+(i()-.5)*6,a=e.height(n,r);a<1.3||a>e.top*.8||b(n,r)>1.7||Math.hypot(n-g,r-_)<v*2||x.some(([e,t])=>Math.hypot(e-n,t-r)<1.7)||nt(t,n,a,r,.55+i()*.75,i)}}}function E(e,t,n,r,i){let a=t*i/160,o=t/160,s=new Float32Array(25600);for(let n=0;n<160;n++)for(let r=0;r<160;r++){let a=-40,c=Math.round((r+.5)*o),l=Math.round((n+.5)*o),u=Math.ceil(7/i);for(let n=-u;n<=u;n+=2)for(let r=-u;r<=u;r+=2){let i=e[Math.min(t-1,Math.max(0,l+n))*t+Math.min(t-1,Math.max(0,c+r))];i>a&&(a=i)}s[n*160+r]=a>-3?1/0:a>-14?1.7:1}let c=(e,t)=>[Math.min(159,Math.max(0,Math.floor((e-n)/a))),Math.min(159,Math.max(0,Math.floor((t-r)/a)))],l=(e,t)=>{let[n,r]=c(e,t);for(let e=0;e<14;e++)for(let t=-e;t<=e;t++)for(let i=-e;i<=e;i++){if(Math.max(Math.abs(i),Math.abs(t))!==e)continue;let a=n+i,o=r+t;if(a>=0&&o>=0&&a<160&&o<160&&s[o*160+a]<1/0)return o*160+a}return r*160+n},u=e=>[n+(e%160+.5)*a,r+(Math.floor(e/160)+.5)*a],d=(e,t)=>{let n=Math.ceil(Math.hypot(t[0]-e[0],t[1]-e[1])/(a*.5));for(let r=1;r<n;r++){let[i,a]=c(e[0]+(t[0]-e[0])*r/n,e[1]+(t[1]-e[1])*r/n);if(s[a*160+i]>1.8)return!1}return!0};return(e,t)=>{let n=l(...e),r=l(...t),i=new Float32Array(25600).fill(1/0),a=new Int32Array(25600).fill(-1),o=r%160,c=Math.floor(r/160),f=e=>Math.hypot(e%160-o,Math.floor(e/160)-c),p=[n],m=new Float32Array(25600).fill(1/0);i[n]=0,m[n]=f(n);let h=(e,t)=>{[p[e],p[t]]=[p[t],p[e]]};for(;p.length;){let e=p[0],t=p.pop();if(p.length){p[0]=t;for(let e=0;;){let t=e;for(let n of[e*2+1,e*2+2])n<p.length&&m[p[n]]<m[p[t]]&&(t=n);if(t===e)break;h(e,t),e=t}}if(e===r)break;let n=e%160,o=Math.floor(e/160);for(let t=-1;t<=1;t++)for(let r=-1;r<=1;r++){let c=n+r,l=o+t;if(!r&&!t||c<0||l<0||c>=160||l>=160)continue;let u=l*160+c;if(s[u]===1/0)continue;let d=i[e]+s[u]*(r&&t?1.414:1);if(!(d>=i[u])){i[u]=d,a[u]=e,m[u]=d+f(u),p.push(u);for(let e=p.length-1;e>0;){let t=e-1>>1;if(m[p[t]]<=m[p[e]])break;h(e,t),e=t}}}}if(a[r]<0&&r!==n)return[e,t];let g=[t];for(let e=a[r];e>=0&&e!==n;e=a[e])g.unshift(u(e));g.unshift(e);let _=[g[0]];for(let e=0;e<g.length-1;){let t=g.length-1;for(;t>e+1&&!d(g[e],g[t]);)t--;_.push(g[t]),e=t}let v=_;for(let e=0;e<3;e++)v=v.flatMap((e,t)=>{let n=v[t+1];if(!n)return[e];let r=[e[0]*.75+n[0]*.25,e[1]*.75+n[1]*.25],i=[e[0]*.25+n[0]*.75,e[1]*.25+n[1]*.75];return t===0?[e,i]:t===v.length-2?[r,n]:[r,i]});return[...v.slice(0,-1),t]}}var st=(e,t,n)=>e+(t-e)*n,ct=(e,t)=>{let n=e.length-1,r=Math.min(n-1,Math.floor(t*n)),i=t*n-r,a=t=>e[Math.min(n,Math.max(0,t))],[o,s,c,l]=[a(r-1),a(r),a(r+1),a(r+2)];return .5*(2*s+(c-o)*i+(2*o-5*s+4*c-l)*i*i+(3*s-o-3*c+l)*i**3)},lt=[3.35,2.3,1.75,1.62,1.85,2.6],ut=[1.45,1.9,2.1,2.05,1.62,.52],dt=[-.1,-.95,-1.15,-1.1,-.8,.95],en=e=>({x:st(-6.4,6.6,e),y:ct(lt,e),w:ct(ut,e),k:ct(dt,e)}),D=(e,t,n)=>{let{x:r,y:i,w:a,k:o}=en(e);return[r+(t-1)*(e>.8?(e-.8)*5.4:e<.12?(.12-e)*-5:0),st(o,i,t),n*a*t**.46*(.9+.1*t)]},O=[{x:4.3,top:7.6,w:2.9,h:4.5,foot:2.9,peak:.95},{x:.5,top:12.4,w:5.1,h:8,foot:2.9,peak:1.4},{x:-4.3,top:8.6,w:3.1,h:4.6,foot:3.9,peak:.95}],tn=[[[-6.9,4.7,0],4.2],[[.5,12.6,0],3.2],[[6.7,3.4,0],2.8]];function nn(){let e=new de;for(let t of[1,-1])for(let n=0;n<26;n++)for(let r=0;r<9;r++){let[i,a,o,s]=[n/26,(n+1)/26,r/9,(r+1)/9],[c,l,u,d]=[D(i,o,t),D(a,o,t),D(a,s,t),D(i,s,t)],f=[[i,o],[a,o],[a,s],[i,s]];t>0?e.quad(c,l,u,d,w.hull,f):e.quad(l,c,d,u,w.hull,[f[1],f[0],f[3],f[2]])}for(let t=0;t<26;t++){let n=(e,t)=>{let n=D(e,.8,t);return[n[0],n[1],n[2]*.97]};e.quad(n(t/26,1),n((t+1)/26,1),n((t+1)/26,-1),n(t/26,-1),w.deck,[[t,0],[t+1,0],[t+1,1],[t,1]])}for(let[t,n]of[[0,1],[1,-1]])for(let r=0;r<9;r++){let[i,a]=[r/9,(r+1)/9];e.quad(D(t,i,-n),D(t,i,n),D(t,a,n),D(t,a,-n),w.hull,[[.45,i],[.55,i],[.55,a],[.45,a]])}let t=(t,n,[r,i],a,o)=>{e.quad([t,r,o],[n,i,o],[n,a,o],[t,a,o],w.wall,[[0,0],[.5,0],[.5,1],[0,1]]),e.quad([n,i,-o],[t,r,-o],[t,a,-o],[n,a,-o],w.wall,[[0,0],[.5,0],[.5,1],[0,1]]),e.quad([n,i,o],[n,i,-o],[n,a,-o],[n,a,o],w.wall,[[0,0],[.38,0],[.38,1],[0,1]]),e.quad([t,r,-o],[t,r,o],[t,a,o],[t,a,-o],w.wall,[[0,0],[.38,0],[.38,1],[0,1]])},n=(t,n,r,i,a)=>{for(let o=0;o<8;o++){let s=(e,t)=>{let n=st(-1,1,e/8);return[t,r+a*(1-n*n)+(Math.abs(n)>.99?.1:0),n*i]};e.quad(s(o,t),s(o+1,t),s(o+1,n),s(o,n),w.roof,[[0,o/8],[0,(o+1)/8],[.3,(o+1)/8],[.3,o/8]])}};t(-5.9,-3.1,[2.5,1.4],3.75,1.06),n(-6.5,-2.8,3.7,1.44,.6),t(-2.1,-.5,[1.1,1],2.25,.8),n(-2.4,-.2,2.2,1.06,.4);for(let t of O)e.ring(t.x,.6,0,t.top,.15,.06,6,w.mast);e.quad([-6.8,1.9,.05],[-7.7,1.7,.05],[-8,-.9,.05],[-6.6,-.9,.05],w.hull,[[.4,.4],[.5,.4],[.5,.8],[.4,.8]]),e.ring(-6.9,3.4,0,4.4,.04,.04,4,w.mast);for(let[[t,n,r],i]of tn){let a=i*.075;e.ring(t,n-a*1.5,r,n,a*.7,a,8,w.lamp),e.ring(t,n,r,n+a*1.5,a,a*.7,8,w.lamp)}for(let t=0;t<9;t++)for(let n of[1,-1]){let r=D(.2+t*.08,1,n);e.ring(r[0],r[1]-.1,r[2]*.97,r[1]+.22,.07,.07,4,w.mast)}return new Float32Array(e.data)}function rn(e,t,n,r){let i=new de;for(let[a,o]of O.entries()){let s=t*(1-a*.06),c=Math.cos(s),l=Math.sin(s),u=o.h*st(1,.16,r),d=(t,i)=>{let s=o.w*(.86+.2*Math.sin(Math.PI*Math.min(1,i*.8+.16))),d=-(t-.27)*s,f=n*o.w*.26*Math.sin(Math.PI*Math.min(1,t*.94+.03))*(.55+.45*Math.sin(Math.PI*Math.min(1,i*.86+.07))),p=.03*o.w*t*Math.sin(e*3.1+i*5+a)*(1-n*.6),m=o.foot+i*u+t*i*o.peak*st(1,.3,r)+.12*Math.sin(Math.PI*t);return[o.x+d*c+(f+p)*l,m,-d*l+(f+p)*c]};for(let e=0;e<7;e++)for(let t=0;t<10;t++){let[n,r,a,o]=[e/7,(e+1)/7,t/10,(t+1)/10];i.quad(d(n,a),d(r,a),d(r,o),d(n,o),w.sail,[[n,a],[r,a],[r,o],[n,o]])}let f=o.w*.62,p=t+.5;for(let t=0;t<8;t++){let r=(t,r)=>{let i=t*f,s=Math.sin(e*5.2-t*5+a)*.22*t*(.4+n);return[o.x-Math.cos(p)*i+Math.sin(p)*s,o.top-.1+r*(1-t*.86)-t*(1-n)*.5,Math.sin(p)*i+Math.cos(p)*s]};i.quad(r(t/8,-.34),r((t+1)/8,-.34),r((t+1)/8,.1),r(t/8,.1),w.flag)}}return new Float32Array(i.data)}var k=[[.42,.055,.021,.75],[.3,-.032,.085,1.02],[.16,.148,.09,1.55],[.1,-.21,.17,2.1]],A=`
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
`,an=`layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = aAt; gl_Position = vec4(aAt, .9999, 1.); }`,j=`${A}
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
}`,on=`${A}
layout(location=0) in vec3 aDir; layout(location=1) in float aSize;
uniform mat4 uTurn; uniform float uScale;
out float vShine;
void main() {
  vec3 d = (uTurn * vec4(aDir, 0.)).xyz;
  vShine = smoothstep(-.01, .16, d.y) * (aSize > 0. ? .75 + .25 * sin(uTime * (1.3 + fract(aSize * 7.31) * 2.) + aSize * 91.) : 1.);
  gl_Position = uCamera * vec4(uEye + d * 1500., 1.);
  gl_Position.z = gl_Position.w * .9998;
  gl_PointSize = max(2.4, aSize * uScale * 1.7);
}`,sn=`${A}
in float vShine; out vec4 color; uniform float uLine, uCloud;
void main() {
  float a = uLine > 0. ? uLine : 1. - smoothstep(.08, .5, length(gl_PointCoord - .5));
  color = vec4(mix(uFoam, uGold, uLine > 0. ? 1. : .2) , 1.) * a * vShine * uNight * (1. - uCloud * .7) * (1. - uFlat);
}`,cn=`${A}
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
}`,ln=`${A}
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
}`,un=`${A}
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
}`,dn=`${A}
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
}`,er=`
/** 高度和坡度 */
vec3 swell(vec2 p) { float h = 0.; vec2 g = vec2(0.);
${k.map(([e,t,n,r],i)=>`{ float a${i} = p.x * ${t.toFixed(4)} + p.y * ${n.toFixed(4)} + uTime * ${r.toFixed(3)}; h += ${e.toFixed(3)} * sin(a${i}); g += ${e.toFixed(3)} * cos(a${i}) * vec2(${t.toFixed(4)}, ${n.toFixed(4)}); }`).join(`
`)}
return vec3(h, g); }
`,tr=`${A}${er}
layout(location=0) in vec2 aAt;
uniform vec2 uCenter; uniform float uSpread;
out vec3 vAt; out vec2 vSlope;
void main() {
  vec2 p = uCenter + aAt * uSpread;
  float fade = exp(-distance(p, uEye.xz) / 420.) * uSea * (1. - uFlat);
  vec3 s = swell(p);
  vAt = vec3(p.x, s.x * fade, p.y); vSlope = s.yz * fade;
  gl_Position = uCamera * vec4(vAt, 1.);
}`,nr=`${A}${er}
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
}`,rr=`${A}${er}
layout(location=0) in vec2 aAt; layout(location=1) in float aSide; layout(location=2) in float aAlong; layout(location=3) in float aFade;
out float vSide, vAlong, vFade; out vec3 vAt;
void main() {
  float fade = exp(-distance(aAt, uEye.xz) / 420.) * uSea * (1. - uFlat);
  vAt = vec3(aAt.x, swell(aAt).x * fade + .06 + distance(aAt, uEye.xz) * .0009, aAt.y);
  vSide = aSide; vAlong = aAlong; vFade = aFade;
  gl_Position = uCamera * vec4(vAt, 1.);
}`,ir=`${A}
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
}`,ar=`${A}
layout(location=0) in vec3 aAt; layout(location=1) in float aSize; layout(location=2) in float aOwn;
uniform float uFlip, uScale; out float vBeat;
void main() {
  vec3 p = vec3(aAt.x, aAt.y * (aOwn > .5 ? 1. : rise(aAt.xz)), aAt.z);
  gl_Position = uCamera * vec4(p.x, p.y * uFlip, p.z, 1.);
  gl_Position.z -= .0006 * gl_Position.w;
  float far = distance(uEye, p);
  vBeat = (.86 + .14 * sin(uTime * 2.1 + aAt.x * 3.)) * exp(-far * uFog * .55) * (aOwn > .5 ? 1. : smoothstep(.6, 1., rise(aAt.xz)));
  gl_PointSize = clamp(aSize * uScale / gl_Position.w, 3., 420.);
}`,or=`${A}
in float vBeat; out vec4 color; uniform vec3 uLampColor;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = exp(-r * r * 10.) * .42 + exp(-r * r * 130.) * .9 + max(0., 1. - r) * .08;
  color = vec4(mix(uLampColor, vec3(1., .96, .86), exp(-r * r * 60.)) * a * vBeat * uNight * (1. - uFlat), a * vBeat * uNight * .9 * (1. - uFlat));
}`,sr=`${A}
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
}`,cr=`${A}
in float vFade; out vec4 color; uniform float uFlake;
void main() {
  float a = uFlake > .5 ? 1. - smoothstep(.2, .5, length(gl_PointCoord - .5)) : 1.;
  color = vec4(mix(uFoam, uInk, (1. - uNight) * (uFlake > .5 ? .0 : .35)), 1.) * a * vFade * (1. - uFlat);
}`,lr=`${A}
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
}`,ur=`${A}
in float vShade; in vec3 vAt; out vec4 color; uniform float uLight;
void main() { if (uRise < .7) discard; color = vec4(haze(uFoam * vShade * mix(.5, 1., uLight), vAt), 1.) * (1. - uFlat); }`,{look:dr}=window,M=Math.PI/180,ei=(e,t,n)=>{let r=Math.min(1,Math.max(0,(e-t)/(n-t)));return r*r*(3-2*r)},ti=e=>{let t=Math.hypot(...e)||1;return[e[0]/t,e[1]/t,e[2]/t]},ni=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],ri=(e,t)=>[Math.sin(e*M)*Math.cos(t*M),Math.sin(t*M),-Math.cos(e*M)*Math.cos(t*M)];function ii(e,t,n,r){let i=0,a=0,o=0;for(let[r,s,c,l]of k){let u=e*s+t*c+n*l;i+=r*Math.sin(u),a+=r*s*Math.cos(u),o+=r*c*Math.cos(u)}return{y:i*r,dx:a*r,dz:o*r}}var ai=[`w-deep`,`w-shallow`,`w-ochre`,`w-green`,`w-blue`,`w-paper`,`w-glow`,`w-lamp`,`w-hull`,`w-sail`,`sky-high`,`sky-low`,`gold`,`mark`,`foam`,`sea-5`];async function oi(e,{isles:t,half:n,rose:i}){let a=e.getContext(`webgl2`,{antialias:!0,alpha:!1,powerPreference:`high-performance`});if(!a)throw Error(`webgl2`);let o=g(a),s={sky:_(a,an,j),star:_(a,on,sn),land:_(a,cn,ln),solid:_(a,un,dn),sea:_(a,tr,nr),ribbon:_(a,rr,ir),glow:_(a,ar,or),fall:_(a,sr,cr),crane:_(a,lr,ur)},c=await at(t,n);await C(...Object.values(s));let{chart:u}=c,d=y(a,{width:u.size,height:u.size,data:di(u.data),internal:a.R16F,format:a.RED,type:a.HALF_FLOAT}),f=S(a,c.terrain.data,[3,2,1,1],c.terrain.index),ee=S(a,c.props,ue),ae=S(a,nn(),ue),oe=S(a,rn(0,.5,.5,0),ue,void 0,a.DYNAMIC_DRAW),se=S(a,new Float32Array([-1,-1,3,-1,-1,3]),[2]),ce=S(a,...li()),le=S(a,new Float32Array,[2,1,1,1],void 0,a.DYNAMIC_DRAW),w=S(a,new Float32Array,[2,1,1,1],void 0,a.DYNAMIC_DRAW),de=S(a,new Float32Array(c.lands.flatMap(e=>[...e.lamp,e.paper?13:7+e.tiers*.35,0,e.port.x+Math.cos(e.port.angle)*3,2.1,e.port.z+Math.sin(e.port.angle)*3,3.2,0])),[3,1,1]),et=S(a,new Float32Array(15),[3,1,1],void 0,a.DYNAMIC_DRAW),tt=S(a,ui(13),[3,1,1]),nt=c.lands.reduce((e,t)=>t.top>e.top?t:e),rt,it,ot=!1,T={},E={sun:[0,1,0],light:[0,1,0],moon:[0,-1,0],moonRight:[1,0,0],phase:0,night:0,glow:[0,0,0],west:[1,0,0],pole:[0,1,0],turn:new Float32Array(16),bright:1};function st(){let t=r(e,ai);T=Object.fromEntries(ai.map(e=>[e,x(t[e])]));let n=dr.state.light===`off`&&dr.scrub===null,i=document.documentElement.dataset.theme===`dark`,{time:o,lat:s,lon:c}=dr.view(),l=p(o,s,c),u=m(o),d=n?{alt:i?-30:34,az:128}:dr.sun(o,s,c),[f,g]=l(u.ra,u.dec),_=h(o)*M,v=i?1-.5*ei(d.alt,-9,-2):0,y=ri(d.az,d.alt),b=ri(f,g),ee=ei(d.alt,-8,-3),te=g>4?b:ti([.45,.62,.5]),re=ti([y[0],Math.max(y[1],.1),y[2]]),C=ti([0,1,2].map(e=>re[e]*ee+te[e]*(1-ee))),ae=(1-Math.cos(_))/2*ei(g,0,10),oe=Math.exp(-((d.alt-2)**2)/130),se=ne(ne([0,0,0],T[`w-glow`],ee*(.2+.85*oe)),T.foam.map(e=>e*.3*ae),1-ee),ce=(e,t)=>ri(...l(e,t)),[le,ue,w]=[ce(0,0),ce(90,0),ce(0,90)];E={sun:y,light:C,moon:b,west:[y[0]/(Math.hypot(y[0],y[2])||1),y[2]/(Math.hypot(y[0],y[2])||1),n?0:Math.exp(-((d.alt+2)**2)/90)],pole:ce(192.86,27.13),phase:_,night:v,glow:se,bright:1-v*(.66-.26*ae),moonRight:ti(ni(ti(ni(b,y)),b)).map(e=>_<Math.PI?e:-e),turn:new Float32Array([...le,0,...ue,0,...w,0,0,0,0,1])},v>0&&!ot&&(ot=!0,ie(async()=>{let{default:e}=await import(`./sky.DUoOrKSK.js`).then(e=>e.n);return{default:e}},__vite__mapDeps([0,1])).then(({default:e})=>{let t=(e,t)=>[Math.cos(t*M)*Math.cos(e*M),Math.cos(t*M)*Math.sin(e*M),Math.sin(t*M)],n=[],r=[];for(let r=0;r<e.stars.length;r+=3)n.push(...t(e.stars[r]/10,e.stars[r+1]/10),Math.max(1.3,5.4-e.stars[r+2]*.085));for(let n of e.lines)for(let e=0;e+3<n.length;e+=2)r.push(...t(n[e]/10,n[e+1]/10),0,...t(n[e+2]/10,n[e+3]/10),0);rt=S(a,new Float32Array(n),[3,1]),it=S(a,new Float32Array(r),[3,1])}))}let ct=0,lt=0,ut=1,dt,en=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),D=en,O=en,k={right:[1,0,0],up:[0,1,0],back:[0,0,1],eye:[0,0,0],lens:[1,1],shift:0};return st(),{world:c,light:st,resize:function(t){ut=Math.min(devicePixelRatio||1,2)*t;let n=Math.max(1,Math.round(e.clientWidth*ut)),r=Math.max(1,Math.round(e.clientHeight*ut));(n!==ct||r!==lt)&&(e.width=ct=n,e.height=lt=r,dt?.drop(),dt=v(a,Math.ceil(n/2),Math.ceil(r/2)))},draw:function(e){let{ship:t}=e,{eye:r,yaw:c,pitch:p,fov:m,shift:h}=e.camera,g=Math.cos(p),_=Math.sin(p),v=ct/lt,y=[Math.cos(c)*g,-_,Math.sin(c)*g],x=[-Math.sin(c),0,Math.cos(c)],S=ni(x,y),C=y.map(e=>-e),ie=Math.tan(m/2);D=re(m,v,Math.max(.6,r[1]*.12),3400+r[1]*1.5,h),O=b(D,te(x,S,C,r)),k={right:x,up:S,back:C,eye:r,lens:[ie*v,ie],shift:h};let ue=E.night,at=.55+Math.min(1,l.wind/16)*1.5,ot=Math.max(l.rain,l.cloud*.35),st=(e,t)=>e.map(e=>e*(1-ot*t)),nn=st(T[`sky-low`],.2),A=ne(T[`sky-high`],nn,ot*.4).map(e=>e*(1-ot*.18)),an=si(t),j={uCamera:O,uEye:r,uSun:E.light,uGlow:E.glow.map(e=>e*(1-ot*.7)),uSkyHigh:A,uSkyLow:nn,uGold:T.gold,uFoam:T.foam,uInk:T[`sea-5`],uShip:[t.x,t.y,t.z],uTime:e.time,uFlat:e.flat,uRise:e.rise,uReveal:e.reveal,uReach:Math.hypot(...n),uNight:ue,uSea:at,uFog:1/(560-430*l.fog-150*l.rain),uMist:.62+.38*l.fog,uNoise:o,uOchre:T[`w-ochre`],uGreen:T[`w-green`],uBlue:T[`w-blue`],uPaper:T[`w-paper`],uSnow:l.snow,uLight:E.bright,uPick:0,uHull:T[`w-hull`],uSail:T[`w-sail`],uLampColor:T[`w-lamp`],uFlip:1,uModel:en,uOwn:0,uRight:x,uUp:S,uAhead:y,uLens:[...k.lens,h],uMoon:E.moon,uWest:E.west,uPole:E.pole,uMoonRight:E.moonRight,uPhase:E.phase,uCloud:Math.max(l.cloud,.16),uSunSize:.052,uTurn:E.turn,uScale:lt/(2*ie),uCenter:[0,1].map(t=>{let n=r[t*2];return n+(e.focus[t]-n)*Math.min(1,e.back/200)}),uSpread:1900,uDepth:d,uField:[u.left,u.top,u.span,0],uSize:[ct,lt],uDeep:st(T[`w-deep`],.24),uShallow:T[`w-shallow`],uRain:l.rain,uRose:i,uBack:e.back,uFish:[e.fish.x,e.fish.z,e.fish.yaw,0],uFishShow:e.fish.shown,uMirror:dt.color,uRoost:[nt.x,nt.top*.72,nt.z,nt.r*.95]};oe.update(rn(e.time,t.swing,t.full,t.drop)),et.update(new Float32Array(tn.flatMap(([e,t])=>[...ci(an,e),t,1]))),le.update(e.trail),w.update(e.route);let on=t=>{let n={...j,uFlip:t};s.land.use(n),f.draw(),s.solid.use(n),ee.draw(),s.solid.use({...n,uModel:an,uOwn:1}),ae.draw(),oe.draw(),e.rise>.7&&(s.crane.use(n),tt.draw())},sn=t=>{ue<.02||e.flat>.98||(a.enable(a.BLEND),a.blendFunc(a.ONE,a.ONE),a.depthMask(!1),s.glow.use({...j,uFlip:t,uScale:(t<0?lt/2:lt)/(2*ie)*1.9}),de.draw(a.POINTS),et.draw(a.POINTS),a.depthMask(!0),a.disable(a.BLEND))};if(a.enable(a.DEPTH_TEST),a.depthFunc(a.LEQUAL),a.disable(a.BLEND),a.disable(a.CULL_FACE),e.flat<.98&&(a.bindFramebuffer(a.FRAMEBUFFER,dt.frame),a.viewport(0,0,dt.width,dt.height),a.clearColor(0,0,0,0),a.clear(a.COLOR_BUFFER_BIT|a.DEPTH_BUFFER_BIT),on(-1),sn(-1),a.bindFramebuffer(a.FRAMEBUFFER,null)),a.viewport(0,0,ct,lt),a.clear(a.COLOR_BUFFER_BIT|a.DEPTH_BUFFER_BIT),on(1),s.sea.use(j),ce.draw(),e.flat<.98){let e=ue>.4?T.gold:T.mark;s.sky.use({...j,uGold:e,uDisc:E.sun}),se.draw(),a.enable(a.BLEND),a.blendFunc(a.ONE,a.ONE),a.depthMask(!1),ue>.05&&rt&&it&&(s.star.use({...j,uLine:0,uScale:ut}),rt.draw(a.POINTS),s.star.use({...j,uLine:.2}),it.draw(a.LINES))}if(a.enable(a.BLEND),a.depthMask(!1),a.blendFunc(a.ONE,a.ONE_MINUS_SRC_ALPHA),s.ribbon.use({...j,uKind:1}),w.draw(a.TRIANGLE_STRIP),s.ribbon.use({...j,uKind:0}),le.draw(a.TRIANGLE_STRIP),sn(1),Math.max(l.rain,l.snow)>.02&&e.flat<.9){let e=(l.from+180)*M;a.enable(a.BLEND),a.blendFunc(a.ONE,a.ONE_MINUS_SRC_ALPHA),a.depthMask(!1),a.bindVertexArray(null);let t={...j,uDrift:[Math.sin(e)*l.wind,0,-Math.cos(e)*l.wind]};l.rain>.02&&(s.fall.use({...t,uAmount:l.rain,uFlake:0}),a.drawArrays(a.LINES,0,7600)),l.snow>.02&&(s.fall.use({...t,uAmount:l.snow,uFlake:1}),a.drawArrays(a.POINTS,0,5600))}a.depthMask(!0),a.disable(a.BLEND)},project:function(t,n,r){let i=O[3]*t+O[7]*n+O[11]*r+O[15];return{x:((O[0]*t+O[4]*n+O[8]*r+O[12])/i*.5+.5)*e.clientWidth,y:(.5-(O[1]*t+O[5]*n+O[9]*r+O[13])/i*.5)*e.clientHeight,w:i}},pick:function(t,n){let r=(t/e.clientWidth*2-1)*k.lens[0],i=(1-n/e.clientHeight*2-k.shift)*k.lens[1],a=[0,1,2].map(e=>k.right[e]*r+k.up[e]*i-k.back[e]);if(a[1]>-.004)return;let o=-k.eye[1]/a[1];return[k.eye[0]+a[0]*o,k.eye[2]+a[2]*o]},sea:()=>.55+Math.min(1,l.wind/16)*1.5,night:()=>E.night,lost:()=>a.isContextLost()}}function si({x:e,y:t,z:n,yaw:r,pitch:i,roll:a,scale:o}){let s=[Math.cos(r)*Math.cos(i),Math.sin(i),Math.sin(r)*Math.cos(i)],c=[-Math.sin(r),0,Math.cos(r)],l=ni(c,s),u=c.map((e,t)=>e*Math.cos(a)+l[t]*Math.sin(a)),d=ni(u,s);return new Float32Array([...s.map(e=>e*o),0,...d.map(e=>e*o),0,...u.map(e=>e*o),0,e,t,n,1])}var ci=(e,t)=>[0,1,2].map(n=>e[n]*t[0]+e[4+n]*t[1]+e[8+n]*t[2]+e[12+n]);function li(){let e=[0,0],t=[];for(let t=1;t<=120;t++)for(let n=0;n<168;n++){let r=(t/120)**3.1,i=(n+t%2*.5)/168*Math.PI*2;e.push(Math.cos(i)*r,Math.sin(i)*r)}let n=(e,t)=>e===0?0:1+(e-1)*168+t%168;for(let e=0;e<120;e++)for(let r=0;r<168;r++)t.push(n(e,r),n(e+1,r),n(e+1,r+1)),e&&t.push(n(e,r),n(e+1,r+1),n(e,r+1));return[new Float32Array(e),[2],new Uint32Array(t)]}function ui(e){let t=[];for(let n=0;n<e;n++){let e=(e,...r)=>r.forEach(([r,i,a])=>t.push(r,i,a,e,n));e(0,[1.5,.06,0],[.35,.06,.07],[.35,.06,-.07]),e(0,[.45,.02,.13],[.45,.02,-.13],[-.55,0,0]),e(0,[-.4,0,.05],[-.4,0,-.05],[-1.35,-.03,0]);for(let t of[1,-1])e(1,[.32,0,.08*t],[-.36,0,.08*t],[.4,0,.95*t]),e(1,[.4,0,.95*t],[-.36,0,.08*t],[-.3,0,.9*t]),e(1,[.4,0,.95*t],[-.3,0,.9*t],[-.12,0,1.85*t])}return new Float32Array(t)}function di(e){let t=new Uint32Array(1),n=new Float32Array(t.buffer),r=new Uint16Array(e.length);for(let i=0;i<e.length;i++){n[0]=e[i];let a=t[0],o=a>>>16&32768,s=(a>>>23&255)-112;r[i]=s<=0?o:o|s<<10|a>>>13&1023}return r}var{look:ea}=window,ta=document.querySelector(`[data-isles]`),N=e=>ta.querySelector(`[data-${e}]`),P=N(`world`),na=JSON.parse(N(`source`).textContent),{isles:F,groups:ra,half:ia}=na,aa=matchMedia(`(prefers-reduced-motion: reduce)`),I=Math.PI,L=(e,t,n)=>Math.min(n,Math.max(t,e)),R=(e,t,n)=>e+(t-e)*n,z=(e,t,n)=>{let r=L((e-t)/(n-t),0,1);return r*r*(3-2*r)},B=(e,t)=>((t-e+I)%(2*I)+2*I)%(2*I)-I,V=(e,t)=>1-Math.exp(-e*t),oa=`chenqian.isles`,sa=`chenqian.berth`,ca=new Set((()=>{try{return JSON.parse(localStorage.getItem(oa)??`[]`)}catch{return[]}})()),la=()=>{for(let e of document.querySelectorAll(`[data-row]`))e.toggleAttribute(`data-seen`,ca.has(F[Number(e.dataset.row)].id));da.forEach((e,t)=>e.el.toggleAttribute(`data-seen`,ca.has(F[t].id)));let t=F.filter(e=>ca.has(e.id)).length,n=document.querySelector(`[data-tally]`);n&&t&&n.replaceChildren(...e(`${F.length} 座岛，${ra.length} 片水域，你到过 ${t} 座。`,`${F.length} islands in ${ra.length} waters. You have landed on ${t}.`))},ua=N(`tags`),da=F.map((t,n)=>{let r=document.createElement(`button`);r.type=`button`,r.tabIndex=-1,r.dataset.go=String(n);let i=document.createElement(`span`),a=document.createElement(`b`);return i.append(...e(t.title,t.en)),a.textContent=String(t.depth<100?t.depth:Math.round(t.depth)),r.append(a,i,document.createElement(`i`)),{el:r,name:i,w:0,h:0}}),eo=e=>{let{name:t,en:n,count:r}=ra[e];return[`${t}${r>1?`群岛`:`岛`}`,`${n} ${r>1?`Isles`:`Island`}`]},to=ra.map((t,n)=>{let r=document.createElement(`span`);return r.className=`sea`,r.append(...e(...eo(n))),{el:r,w:0,h:0}});ua.append(...da.map(e=>e.el),...to.map(e=>e.el));var no=()=>{for(let e of[...da,...to])e.w=(e.name??e.el).offsetWidth,e.h=e.el.offsetHeight,e.line=e.name?.offsetHeight??e.h},H={x:0,z:0,yaw:0,v:0,rudder:0,heel:0,swing:.5,full:.4,drop:0,y:0,pitch:0,roll:0},U=[],ro=0,io=[],ao=-1,W=-1,oo=``,G=new Set,K=[],q={yaw:0,pitch:0,zoom:1,touched:-99},J=0,Y,so=1/0,co=0,lo=0,uo=0,X={yaw:0,pitch:.2,far:40,x:0,y:5,z:0,shift:0},Z={x:0,z:0,yaw:0,shown:0,next:24,until:0,side:1,bend:0},Q,$=()=>Q.world.lands,es=()=>P.clientWidth<P.clientHeight;function ts(e,t){let{x:n,z:r}=e,i=Math.atan2(e.port.sz-r,e.port.sx-n),a={score:-1/0,x:e.port.sx,z:e.port.sz};for(let o=t;o>48;o-=17)for(let s=-22;s<=22;s++){let c=i+s/22*I,l=e.r+o,u=n+Math.cos(c)*l,d=r+Math.sin(c)*l;if(Math.abs(u)>ia[0]*.9||Math.abs(d)>ia[1]*.86)continue;let f=-40;for(let e=0;e<12;e++)f=Math.max(f,Q.world.heightAt(u+Math.cos(e/2)*20,d+Math.sin(e/2)*20),e<9?Q.world.heightAt(R(u,n,e/14),R(d,r,e/14))+(e>6?-30:0):-40);let p=!es()&&u<-ia[0]*.28&&d<-ia[1]*.4,m=-Math.max(f,-14)-Math.abs(s)*(t>100?.4:1.6)-(t-o)*.08-(p?60:0);m>a.score&&(a={score:m,x:u,z:d})}Object.assign(H,{x:a.x,z:a.z,yaw:Math.atan2(r-a.z,n-a.x),v:0})}var ns=[...`子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬`],rs=[`N`,`NNE`,`NE`,`ENE`,`E`,`ESE`,`SE`,`SSE`,`S`,`SSW`,`SW`,`WSW`,`W`,`WNW`,`NW`,`NNW`],is=e=>((e*180/I+90)%360+360)%360;function as(e){let t=is(e),n=Math.round(t/7.5)%48;return[n%2?`${ns[(n-1)/2]}${ns[(n+1)/2%24]}`:`单${ns[n/2]}`,rs[Math.round(t/22.5)%16]]}var os=[``,`一`,`二`,`三`,`四`,`五`,`六`,`七`,`八`,`九`,`十`],ss=55,cs=e=>{let t=Math.max(1,Math.round(e/ss*2))/2,n=Math.floor(t),r=t%1>0;return[n?`${os[Math.min(10,n)]}更${r?`半`:``}`:`半更`,`${t} ${t<=1?`watch`:`watches`}`]};function ls(){let e=[];for(let t=1;t<U.length;t++){let n=U[t][0]-U[t-1][0],r=U[t][1]-U[t-1][1],i=Math.hypot(n,r),a=Math.atan2(r,n),o=e.at(-1);o&&Math.abs(B(o.yaw,a))<.3?(o.yaw+=B(o.yaw,a)*(i/(o.far+i)),o.far+=i):e.push({yaw:a,far:i})}let t=e.filter(e=>e.far>ss*.3).sort((e,t)=>t.far-e.far).slice(0,3),n=e.filter(e=>t.includes(e)),r=F[ao];if(!n.length)return r?[`船取《${r.title}》`,`Making ${r.en}`]:[``,``];let i=n.map((e,t)=>`${t?`又用`:`用`}${as(e.yaw)[0]}针，${cs(e.far)[0]}`).join(`，`),a=n.map((e,t)=>`${t?`then `:`steer `}${as(e.yaw)[1]} for ${cs(e.far)[1]}`).join(`, `);return r?[`${oo?`自《${oo}》开船，`:``}${i}，船取《${r.title}》`,`${a[0].toUpperCase()}${a.slice(1)}, to ${r.en}`]:[i,`${a[0].toUpperCase()}${a.slice(1)}`]}var us=(t,n)=>N(`course`).replaceChildren(...e(t,n));function ds(e,t,n=-1){let r=W>=0?F[W].title:``;U=Q.world.route([H.x,H.z],[e,t]),io=[0];for(let e=1;e<U.length;e++)io.push(io[e-1]+Math.hypot(U[e][0]-U[e-1][0],U[e][1]-U[e-1][1]));ro=0,ao=n,oo=r,ac(),us(...ls())}function ec(e){if(!Q)return;if(W===e)return rc(e);let{port:t}=$()[e];if(aa.matches)return Object.assign(H,{x:t.sx,z:t.sz,yaw:t.angle+I/2,v:0}),K=[],X.yaw=H.yaw,J<1&&cc(1),rc(e);ds(t.sx,t.sz,e),(J<.5||Y?.to===0)&&cc(1)}var tc=e=>{let t=1;for(;t<U.length-1&&io[t]<e;)t++;let n=L((e-io[t-1])/Math.max(.001,io[t]-io[t-1]),0,1);return[R(U[t-1][0],U[t][0],n),R(U[t-1][1],U[t][1],n)]},nc=N(`landfall`);function rc(t){let{title:n,en:r,text:i,textEn:a,date:o,depth:s,minutes:c,url:l,group:u,id:d}=F[t],p=!ca.has(d);W=t,ao=-1,U=[],ca.add(d);try{localStorage.setItem(oa,JSON.stringify([...ca]))}catch{}N(`chain`).replaceChildren(...e(...eo(u))),N(`title`).replaceChildren(...e(n,r)),N(`text`).replaceChildren(...i||a?e(i,a):[]),N(`facts`).replaceChildren(...[[o,o],[`水深 ${s} 米`,`${s} m deep`],[`读 ${c} 分钟`,`${c} min read`],[`塔高 ${$()[t].tiers} 层`,`${$()[t].tiers}-storey pagoda`]].map(([t,n])=>{let r=document.createElement(`span`);return r.append(...e(t,n)),r})),N(`ashore`).href=l,nc.hidden=!1;let m=F.filter(e=>ca.has(e.id)).length;m===F.length?us(`${F.length} 座岛都到过了。`,`You have landed on all ${F.length} islands.`):p?us(`抛锚。这是你到过的第 ${m} 座岛，还有 ${F.length-m} 座。`,`At anchor. Your ${ic(m)} island, with ${F.length-m} to go.`):us(`抛锚。这座岛你来过。`,`At anchor. You have been here before.`),la(),oc(),f()}var ic=e=>`${e}${e%100>10&&e%100<14?`th`:[`th`,`st`,`nd`,`rd`][e%10]??`th`}`;function ac(){nc.hidden=!0,W=-1}var oc=()=>{try{sessionStorage.setItem(sa,JSON.stringify({x:H.x,z:H.z,yaw:H.yaw,isle:W}))}catch{}};function sc(){let e=$().map((e,t)=>({i:t,far:Math.hypot(e.port.sx-H.x,e.port.sz-H.z)})).filter(({i:e})=>e!==W),t=e.filter(({i:e})=>!ca.has(F[e].id));return(t.length?t:e).reduce((e,t)=>t.far<e.far?t:e).i}function cc(t,n=t?5600:3400){aa.matches&&(n=1),Y={from:J,to:t,start:performance.now(),length:Math.max(1,n*Math.abs(t-J))},N(`chart-word`).replaceChildren(...t?e(`看海图`,`See the chart`):e(`出海`,`Set sail`)),N(`chart`).setAttribute(`aria-pressed`,String(!t)),aa.matches&&(J=t,Y=void 0,uc())}var lc=``;function uc(){let e=J>.26?`sail`:`chart`;e!==lc&&(lc=ta.dataset.mode=e,ta.dataset.tone=e===`chart`?`sea`:`paper`,dispatchEvent(new Event(`scroll`)),requestAnimationFrame(no),e===`sail`&&(dc||(dc=!0,setTimeout(()=>N(`hint`).toggleAttribute(`data-on`,!0),2600),setTimeout(()=>N(`hint`).removeAttribute(`data-on`),11e3))))}var dc=!1;function el(e,t){let n=0,r=0,i=G.has(`ArrowLeft`)||G.has(`a`),a=G.has(`ArrowRight`)||G.has(`d`),o=G.has(`ArrowUp`)||G.has(`w`),s=G.has(`ArrowDown`)||G.has(`s`);if(i||a||o||s)U.length&&(U=[],ao=-1,us(``,``)),W>=0&&(o||s)&&ac(),n=!!a-+!!i,r=o?19:s?-4:H.v*.985;else if(U.length){let e=io.at(-1),t=e-ro,i=1/0;for(let t=ro;t<Math.min(e,ro+26);t+=1.5){let[e,n]=tc(t),r=Math.hypot(e-H.x,n-H.z);r<i&&(i=r,ro=t)}let[a,o]=tc(Math.min(e,ro+9+H.v*.75)),s=B(H.yaw,Math.atan2(o-H.z,a-H.x));if(n=L(s*2.6,-1,1),r=Math.min(17+Math.min(15,e*.045),3+t*.62)*(1-.6*Math.min(1,Math.abs(s)/1.3)),t<5||t<14&&Math.hypot(U.at(-1)[0]-H.x,U.at(-1)[1]-H.z)<5){let e=ao;U=[],ao=-1,e>=0?rc(e):(us(``,``),oc())}}if(H.v+=(r-H.v)*V(r>H.v?.85:1.1,e),H.rudder+=(n-H.rudder)*V(3,e),H.yaw+=H.rudder*e*.95*L(Math.abs(H.v)/7,W>=0?0:.12,1)*Math.sign(H.v||1),W>=0&&H.v<3){let{port:t}=$()[W],n=t.angle+I/2,r=t.angle-I/2;H.yaw+=B(H.yaw,Math.abs(B(H.yaw,n))<Math.abs(B(H.yaw,r))?n:r)*V(.5,e)}H.x+=Math.cos(H.yaw)*H.v*e,H.z+=Math.sin(H.yaw)*H.v*e;for(let t of[6.5,0,-6]){let n=H.x+Math.cos(H.yaw)*t,r=H.z+Math.sin(H.yaw)*t;if(Q.world.heightAt(n,r)<-1.6)continue;let i=Q.world.heightAt(n+1.5,r)-Q.world.heightAt(n-1.5,r),a=Q.world.heightAt(n,r+1.5)-Q.world.heightAt(n,r-1.5),o=Math.hypot(i,a)||1;H.x-=i/o*e*(4+H.v),H.z-=a/o*e*(4+H.v),H.v*=1-V(2.4,e)}let c=Q.world.chart.span/2-14;if((Math.abs(H.x)>c||Math.abs(H.z)>c)&&(H.x=L(H.x,-c,c),H.z=L(H.z,-c,c),H.v*=1-V(2,e)),W<0&&!U.length&&J===1&&H.v<6){let e=$().findIndex(e=>Math.hypot(e.port.sx-H.x,e.port.sz-H.z)<13);e>=0&&!(o&&H.v>4)&&rc(e)}if(W>=0){let{port:e}=$()[W];Math.hypot(e.sx-H.x,e.sz-H.z)>26&&(ac(),us(``,``))}let u=Q.sea(),d=ii(H.x,H.z,t,u),f=Math.cos(H.yaw),p=Math.sin(H.yaw),m=V(3.4,e);H.y+=(d.y*.85-H.y)*m,H.pitch+=((d.dx*f+d.dz*p)*1.15+H.v*.0016-H.pitch)*m;let h=Math.min(1,l.wind/14);H.heel+=(H.rudder*H.v*.0062-H.heel)*V(1.6,e),H.roll+=((-d.dx*p+d.dz*f)*-1.1+H.heel+Math.sin(t*.7)*.012-H.roll)*m;let g=(l.from+90)*I/180,_=Math.sin(B(H.yaw,g))>=0?1:-1;H.swing+=(_*(.78+.36*Math.abs(Math.cos(B(H.yaw,g))))-H.swing)*V(1.1,e),H.full+=((.34+.36*L(H.v/16,0,1)+.4*h)*_-H.full)*V(1.3,e),H.drop+=((W>=0&&H.v<4?.82:0)-H.drop)*V(.9,e);let v=K.at(-1);for((!v||Math.hypot(v.x-H.x,v.z-H.z)>1.3)&&K.push({x:H.x,z:H.z,a:H.yaw,t});K.length&&t-K[0].t>15;)K.shift()}function tl(e,t){if(!Z.until){if(t<Z.next||J<1||W>=0||H.v<7||Q.world.heightAt(H.x,H.z)>-20)return;Object.assign(Z,{until:t+18,side:Math.random()<.5?1:-1,bend:H.yaw})}let n=1-(Z.until-t)/18;if(n>=1){Object.assign(Z,{until:0,shown:0,next:t+80+Math.random()*60});return}Z.bend+=B(Z.bend,H.yaw)*V(.7,e);let r=R(-86,128,n),i=R(-46,40,n)*Z.side,a=Math.cos(Z.bend),o=Math.sin(Z.bend),s=H.x+a*r-o*i,c=H.z+o*r+a*i;n>.01?Z.yaw+=B(Z.yaw,Math.atan2(c-Z.z,s-Z.x))*V(5,e):Z.yaw=Z.bend+.38*Z.side,Z.x=s,Z.z=c,Z.shown=Math.min(1,n*6,(1-n)*5)}function nl(e,t){let n=es();t-q.touched>2.4&&H.v>3&&(q.yaw+=-q.yaw*V(.9,e),q.pitch+=-q.pitch*V(.9,e));let r=H.yaw+.42*L(H.swing/.7,-1,1)+.08*Math.sin(t*.13),i=.15+.03*Math.sin(t*.17),a=(n?47:37)-Math.min(6,H.v*.2),o=6.4;if(W>=0){let e=$()[W];r=Math.atan2(e.z-H.z,e.x-H.x)+(n?.1:-.36)+Math.sin(t*.07)*.14,i=.11-e.top*(n?.0012:.0025),a=(n?58:44)+e.r*.24,o=6+e.top*(n?.1:.16)}X.yaw+=B(X.yaw,r)*V(W>=0?.55:1.15,e),X.pitch+=(i-X.pitch)*V(.8,e),X.far+=(a*q.zoom-X.far)*V(.9,e),X.y+=(o-X.y)*V(.8,e),X.shift+=((W>=0&&!nc.hidden&&P.clientWidth<=900?Math.min(.62,nc.offsetHeight/P.clientHeight+.06):0)-X.shift)*V(1.4,e),X.x=H.x,X.z=H.z;let s=X.yaw+q.yaw,c=L(X.pitch+q.pitch,W>=0?-.12:.035,1.35),l=n?1.02:.86,u=P.clientWidth/P.clientHeight,d=n?0:-I/2,[f,p]=n?[ia[1],ia[0]]:[ia[0],ia[1]],m=L(1-(n?290:150)/P.clientHeight,.6,.9),h=Math.max(p/m,f/u/(n?.88:.94))+6,g=J,_=z(g,.34,1),v=z(g,0,.74),y=R(.2,l,z(g,.36,1)),b=Math.exp(R(Math.log(h),Math.log(X.far*Math.tan(l/2)),_))/Math.tan(y/2),x=R(I/2-5e-4,c,v),S=d+B(d,s)*z(g,.06,.94),ee=z(g,.24,.86),te=R(0,H.x,ee),ne=R(n?0:-h*(1-m)*.4,H.z,ee),re=X.y*ee,C=[te-Math.cos(S)*Math.cos(x)*b,re+Math.sin(x)*b,ne-Math.sin(S)*Math.cos(x)*b];return g>.6&&(C[1]=Math.max(C[1],(Q.world.heightAt(C[0],C[2])+2.6)*z(g,.6,.9),ii(C[0],C[2],t,Q.sea()).y+1.3)),{camera:{eye:C,yaw:S,pitch:x,fov:y,shift:X.shift*z(g,.5,1)-(n?130/P.clientHeight:0)*(1-z(g,0,.5))},back:Math.max(0,b-90)*(1-z(g,.8,1)),focus:[te,ne]}}function rl(e){let t=[],n=Math.cos(H.yaw),r=Math.sin(H.yaw),i=(e,n,r,i,a,o)=>{for(let s of[1,-1])t.push(e-Math.sin(r)*i*s,n+Math.cos(r)*i*s,s,a,o)},a=L(H.v/9,0,1);if(K.length<2)return new Float32Array;let o=0,s=H.x+n*6,c=H.z+r*6;i(s,c,H.yaw,.4,0,a),i(H.x,H.z,H.yaw,2.5,o-=6,a),s=H.x,c=H.z;for(let t=K.length-1;t>=0;t--){let n=K[t],r=e-n.t,a=K[Math.min(K.length-1,t+1)],l=K[Math.max(0,t-1)],u=Math.hypot(n.x-s,n.z-c);o-=u,s=n.x,c=n.z;let d=Math.hypot(a.x-l.x,a.z-l.z)/Math.max(.02,a.t-l.t);i(n.x,n.z,n.a,2.5+Math.min(15,r*1.15),o,Math.exp(-r/4.6)*L(d/9,0,1)*L((15-r)/3,0,1))}return new Float32Array(t)}function il(e){if(!U.length)return new Float32Array;let t=[],n=io.at(-1),r=Math.max(2.5,n/150),i=Math.max(.3,e*.0042);for(let a=ro+9;a<=n;a+=r){let[r,o]=tc(a),[s,c]=tc(Math.min(n,a+1)),[l,u]=tc(Math.max(0,a-1)),d=Math.atan2(c-u,s-l),f=L((a-ro-9)/10,0,1);for(let n of[1,-1])t.push(r-Math.sin(d)*i*n,o+Math.cos(d)*i*n,n,a*9/Math.max(9,e*.12),f)}return new Float32Array(t)}function al(e,t){let[n,r,i]=t.lamp;for(let t=1;t<26;t++){let a=t/26.5;if(Q.world.heightAt(R(e[0],n,a),R(e[2],i,a))>R(e[1],r,a)+.6)return!0}return!1}function ol(e){let t=lc===`chart`,n=[],r=P.clientWidth,i=P.clientHeight,a=t?J<.06&&lo>.72:J>.86,o=P.getBoundingClientRect();for(let e of t?[N(`cartouche`),N(`helm`)]:nc.hidden?[]:[nc]){let t=e.getBoundingClientRect();n.push([t.left-o.left-8,t.top-o.top-8,t.right-o.left+8,t.bottom-o.top+8])}let s=$().map((e,n)=>{let r=t?Q.project(e.x,0,e.z):Q.project(e.lamp[0],e.lamp[1]+1.2,e.lamp[2]),i=Math.hypot(e.x-H.x,e.z-H.z);return{i:n,p:r,far:i,rank:(n===ao||n===W?-1e4:0)+(t?-e.r:i)}}).sort((e,t)=>e.rank-t.rank),c=0,l=t?99:r<760?3:6,u=Q.project(0,0,0),d=es()?Q.project(0,0,100):Q.project(100,0,0),f=Math.hypot(d.x-u.x,d.y-u.y)/100;for(let{i:o,p:u,far:d}of s){let s=da[o],{w:p,h:m,line:h=0}=s,g=$()[o],_=t?g.r*f*.86:0,v=L(u.x-p/2,6,r-p-6),y=t?u.y+_:u.y-m,b=t?[v-4,y,v+p+4,y+h]:[v-5,y-2,v+p+5,y+m+2],x=u.w>0&&Math.abs(u.x-r/2)<r/2-(t?0:p/2)&&y>70&&y+(t?h:m)<i-20,S=a&&x&&(t||d<330&&o!==W)&&c<l&&!n.some(e=>e[0]<b[2]&&e[2]>b[0]&&e[1]<b[3]&&e[3]>b[1])&&(t||!al(e,g));s.el.toggleAttribute(`data-on`,t?a&&x:S),s.el.toggleAttribute(`data-named`,S),u.w>0&&(s.el.style.transform=`translate(${(t?u.x:v+p/2).toFixed(1)}px,${(t?u.y:y).toFixed(1)}px)`,t&&(s.el.style.setProperty(`--drop`,`${_.toFixed(1)}px`),s.el.style.setProperty(`--shift`,`${(v+p/2-u.x).toFixed(1)}px`))),S&&(c++,n.push(b),s.el.style.setProperty(`--near`,t?`1`:(1-z(d,130,330)*.66).toFixed(2)))}if(!t||!a)for(let{el:e}of to)e.removeAttribute(`data-on`);else for(let[e,t]of to.entries()){let{x:a,z:o,count:c}=ra[e],l=Q.project(a,0,o),u=!1;for(let e=0;c>1&&e<60&&!u;e++){let a=e*2.4,o=Math.sqrt(e)*15*f,c=l.x+Math.cos(a)*o*1.4,d=l.y+Math.sin(a)*o,p=[c-t.w/2-4,d-t.h/2-3,c+t.w/2+4,d+t.h/2+3];p[0]<8||p[2]>r-8||p[1]<74||p[3]>i-20||n.some(e=>e[0]<p[2]&&e[2]>p[0]&&e[1]<p[3]&&e[3]>p[1])||s.some(({i:e,p:t})=>{let n=$()[e].r*f*.92;return Math.hypot(L(t.x,p[0],p[2])-t.x,L(t.y,p[1],p[3])-t.y)<n})||(n.push(p),t.el.style.transform=`translate(${(c-t.w/2).toFixed(1)}px,${(d-t.h/2).toFixed(1)}px)`,u=!0)}t.el.toggleAttribute(`data-on`,u)}ta.toggleAttribute(`data-named`,a&&t)}var sl=0,cl=!0,ll=1,ul=0,dl=ee(e=>{ll=e,Q.resize(e)});function eu(e){if(requestAnimationFrame(eu),document.hidden||!cl||Q.lost()){sl=e;return}let t=e-sl,n=L(t/1e3,.001,.05);sl=e,aa.matches||(uo+=n);let r=uo;if(dl(t),c(e,0),(so-=n)<0&&(so=1/0,!Y&&J===0&&ec(co)),Y){let t=L((e-Y.start)/Y.length,0,1);J=R(Y.from,Y.to,t<.5?2*t*t:1-(-2*t+2)**2/2),t===1&&(J=Y.to,Y=void 0),uc()}lo=aa.matches?1:Math.min(1,lo+n/2.6),J>.5&&!aa.matches&&(el(n,r),tl(n,r));let i=nl(n,r),{camera:a}=i,o=Math.hypot(a.eye[0]-H.x,a.eye[1],a.eye[2]-H.z)*Math.tan(a.fov/2),s=1-z(J,.06,.4),l=z(J,.02,.44),u=es()?0:-I/2,d=Math.cos(B(u+I/2,H.yaw))>=0?1:-1,f=u+d*I/2,p=Math.max(1,o*.0112);Q.draw({time:r,...i,flat:s,rise:z(J,.05,.72),reveal:lo,ship:{x:H.x,y:H.y*l+p*2.4*(1-l),z:H.z,yaw:f+B(f,H.yaw)*l,pitch:H.pitch*l,roll:R(d*1.45,-H.roll,l),scale:p,swing:R(.12*d,H.swing,l),full:H.full*l,drop:H.drop*l},trail:rl(r),route:il(o),fish:Z}),ol(a.eye),++ul%6==0&&nu()}var tu=N(`card`);function nu(){let e=is(H.yaw);tu.setAttribute(`transform`,`rotate(${(-e).toFixed(1)})`);let[t,r]=as(H.yaw);N(`needle`).textContent=n(`${t}针`,r),N(`speed`).textContent=n(`${(Math.abs(H.v)*.55).toFixed(1)} 节`,`${(Math.abs(H.v)*.55).toFixed(1)} knots`),d({dive:0,wind:l.wind+H.v*.12,rain:l.rain})}function ru(){let e;P.addEventListener(`pointerdown`,t=>{t.button===0&&(e={x:t.clientX,y:t.clientY,moved:!1,id:t.pointerId,yaw:q.yaw,pitch:q.pitch})}),P.addEventListener(`pointermove`,t=>{if(!e||t.pointerId!==e.id)return;let n=t.clientX-e.x,r=t.clientY-e.y;!e.moved&&Math.hypot(n,r)<6||(e.moved||(e.moved=!0,P.setPointerCapture(t.pointerId)),J<1||(q.yaw=e.yaw+n*-.0052,t.pointerType===`mouse`&&(q.pitch=L(e.pitch+r*.0036,-.4,1.1)),q.touched=uo))});let t=t=>{if(!e||t.pointerId!==e.id)return;let n=!e.moved&&t.type===`pointerup`;if(e=void 0,!n||Y)return;let r=P.getBoundingClientRect(),i=Q.pick(t.clientX-r.left,t.clientY-r.top);if(P.focus({preventScroll:!0}),N(`hint`).removeAttribute(`data-on`),!i)return;let a=$().findIndex(e=>Math.hypot(e.x-i[0],e.z-i[1])<e.r*1.08);if(a>=0)return ec(a);let o=Q.world.chart.span/2-24,s=Math.hypot(i[0]-H.x,i[1]-H.z),c=Math.min(1,420/s),l=L(H.x+(i[0]-H.x)*c,-o,o),u=L(H.z+(i[1]-H.z)*c,-o,o);aa.matches?Q.world.heightAt(l,u)<-6&&(Object.assign(H,{x:l,z:u}),ac()):(s>12&&ds(l,u),J<.5&&cc(1))};P.addEventListener(`pointerup`,t),P.addEventListener(`pointercancel`,t);let n=e=>e.key.length===1?e.key.toLowerCase():e.key,r=e=>e.ctrlKey||e.metaKey||e.altKey||!cl||document.querySelector(`dialog[open], [popover]:popover-open`)!==null||e.target!==P&&e.target!==document.body&&!ta.contains(e.target);addEventListener(`keydown`,e=>{if(r(e))return;let t=n(e);t===`m`?(e.preventDefault(),N(`chart`).click()):t===`n`&&J===1?ec(sc()):t===`Enter`&&W>=0&&(e.target===P||e.target===document.body)?(e.preventDefault(),N(`ashore`).click()):(t===`+`||t===`=`||t===`-`)&&J===1?q.zoom=L(q.zoom*(t===`-`?1.15:.87),.55,2.2):!/^(Arrow(Up|Down|Left|Right)|[wasd])$/.test(t)||J<1||aa.matches||(e.preventDefault(),G.add(t),N(`hint`).removeAttribute(`data-on`))}),addEventListener(`keyup`,e=>G.delete(n(e))),addEventListener(`blur`,()=>G.clear()),N(`chart`).addEventListener(`click`,()=>{let e=Y?1-Y.to:J>.5?0:1;e&&lo<1&&(lo=1),cc(e)}),N(`next`).addEventListener(`click`,()=>ec(sc())),N(`ashore`).addEventListener(`click`,oc);let i=N(`day`);i.addEventListener(`click`,()=>{o()?s():a(()=>i.removeAttribute(`data-on`)),i.toggleAttribute(`data-on`,o())});let c=N(`hear`),l=()=>c.setAttribute(`aria-pressed`,String(ea.state.sound));c.addEventListener(`click`,()=>ea.set({sound:!ea.state.sound})),addEventListener(`look`,e=>{`sound`in e.detail&&l()}),l(),ua.addEventListener(`click`,e=>{let t=e.target.closest(`[data-go]`)?.dataset.go;t&&ec(Number(t))}),document.querySelector(`#roster`).addEventListener(`click`,e=>{let t=e.target.closest(`[data-to]`)?.dataset.to;t&&(ta.scrollIntoView({behavior:aa.matches?`auto`:`smooth`}),P.focus({preventScroll:!0}),ec(Number(t)))}),addEventListener(`pagehide`,oc)}(async function(){try{Q=await oi(P,na)}catch{ta.setAttribute(`data-off`,``);return}let e=()=>Q.light();addEventListener(`look`,e),new MutationObserver(e).observe(document.documentElement,{attributeFilter:[`data-theme`]}),new ResizeObserver(()=>{Q.resize(ll),no()}).observe(P),new IntersectionObserver(([e])=>{cl=e.isIntersecting}).observe(ta),P.addEventListener(`webglcontextlost`,()=>ta.setAttribute(`data-off`,``)),i(no),t(()=>{no(),nu()});let n=F.findIndex(e=>encodeURIComponent(e.id)===location.hash.slice(1)),r=(()=>{try{return JSON.parse(sessionStorage.getItem(sa)??`null`)}catch{return null}})(),a=$().reduce((e,t)=>t.top>e.top?t:e);Q.resize(ll),n<0&&r&&Math.abs(r.x)<2e3?(Object.assign(H,{x:r.x,z:r.z,yaw:r.yaw}),J=lo=1,uc(),cc(1),X.yaw=H.yaw,r.isle>=0&&F[r.isle]&&rc(r.isle)):(co=n>=0?n:$().indexOf(a),ts($()[co],n>=0?84:150),X.yaw=H.yaw,uc(),aa.matches?lo=1:so=4.3),la(),no(),ru(),u(),nu(),sl=performance.now(),eu(sl),ta.setAttribute(`data-live`,``)})();