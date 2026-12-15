'use strict';
// The Garage: a hangar bay with the ship hovering over a landing pad. Drag to look around it, pinch or scroll to zoom.
G.garage = (() => {
  if (!G.gl) return null;
  const { gl, prog, V, FSQ, NOISE, empty, neb } = G.gl.core, E = G.gl.env, post = G.gl.post, fx = G.fx, H = G.hull, { sin, cos, tan, atan, asin, PI, hypot, sqrt, min, max, random: rnd } = Math, TAU = G.TAU;
  const FLOOR = -1.5, TOP = 10.5, APO = 15, WHITE = G.col('#ffffff'), GOLD = G.col('#ffd166'), SHLD = G.col('#5cc8ff'), HOLO = G.col('#2f9fd8'), STEEL = G.col('#7d8499'), DARK = G.col('#3a3e4c');
  const nrm = v => { const l = hypot(...v) || 1; return v.map(a => a / l); };

  // ---- The room is traced analytically: a hexagonal bay with a launch door (-z), a panorama window (+z) and four fitted walls ----
  const COM = V + NOISE + `const float A=${APO}.,F=${FLOOR},T=${TOP};uniform vec3 uEye,uAcc;uniform float uT,uWork;uniform sampler2D uNeb,uDec;
float hx(vec2 q){q=abs(q);return max(dot(q,vec2(.8660254,.5)),q.y);}
float bx(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float ln(float d,float w,float px){return smoothstep(w+px,w-px*.4,abs(d));}
vec3 sky(vec3 d){return texture(uNeb,vec2(atan(d.x,-d.z)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5)).rgb*.5;}
vec4 hexC(vec2 p){vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+.5);}`;
  const ROOM = COM + `
vec4 wall(vec2 q,float id,float px){float y=q.y-F,au=abs(q.x),HU=8.66;bool door=id>3.5&&id<4.5,win=id>.5&&id<1.5;float op=9.;
if(door)op=max(max(au-6.5,y-7.),au*.75+y-10.2);if(win)op=max(max(au-7.4,abs(y-4.3)-2.7),au*.8+abs(y-4.3)-7.4);
if(op<0.){ vec3 f=vec3(0.);float a=.06;
if(door){vec4 h=hexC(vec2(q.x,y+uT*.12)*1.1);vec2 b=abs(h.xy);float e=max(dot(b,vec2(.5,.8660254)),b.x);float n=vn(vec3(h.zw*.35,uT*.5));f=vec3(.25,.6,1.)*(smoothstep(.43,.5,e)*(.05+.22*n)+.012+.35*exp(op*2.6)+.03*pow(n,4.));a=.1;}
else{float m=min(abs(abs(q.x)-2.5),9.);float bar=ln(m,.09,px)+ln(y-2.65,.05,px);f=vec3(.03,.035,.05)*bar+vec3(.1,.16,.26)*exp(op*3.)*.3;a=clamp(bar,0.,1.)*.96+.05;}
return vec4(f,a);}
vec2 g=vec2(q.x/2.165,y/1.75);float rw=floor(g.y);g.x+=.5*mod(rw,2.);vec2 gi=floor(g),gf=fract(g);float h=h12(gi+id*7.3);vec2 e=min(gf,1.-gf)*vec2(2.165,1.75);float sm=smoothstep(.03+px,.02,min(e.x,e.y));
vec3 c=vec3(.085,.09,.115)*(.72+.5*h);if(h>.72){float v=fract(gf.y*9.);c*=.75+.4*smoothstep(.2,.3,v)*smoothstep(.9,.7,v);}c=mix(c,vec3(.01),sm*.85);c*=.85+.3*vn(vec3(q*.9,id));
vec3 em=vec3(0.);
if(y<1.3){c=vec3(.05,.052,.064)*(.8+.35*h);float st=fract((q.x+y)*.7);c=mix(c,mix(vec3(.02),vec3(.42,.27,.03),smoothstep(.5-px,.5+px,abs(st-.5)*2.)),ln(y-1.05,.17,px)*.9);}
float rib=smoothstep(HU-1.05-px,HU-1.05+px,au);c=mix(c,vec3(.04,.043,.056)*(.7+.6*smoothstep(HU,HU-.9,au)),rib);em+=vec3(.5,.7,1.)*ln(au-(HU-1.02),.04,px)*step(1.4,y)*step(y,T-F-1.2);
if(!door&&!win){
if(id<.5||(id>2.5&&id<3.5)){vec2 u=vec2(q.x*(id<.5?1.:1.)/8.+.5,(y-2.1)/4.);if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){float d=texture(uDec,vec2(u.x*.5+(id<.5?0.:.5),1.-u.y)).r;c=mix(c,mix(vec3(.62,.64,.7),uAcc,.25)*.55,d*(.6+.4*vn(vec3(q*3.,2.))));}}
else{for(int k=0;k<3;k++){vec2 s=vec2(q.x-float(k-1)*4.2,y-4.+.5*abs(float(k-1)));float d=bx(s,vec2(1.7,1.05));c=mix(c,vec3(.02),smoothstep(.16+px,.12,d));if(d<0.){vec3 sc=vec3(.01,.02,.035);float fl=float(k);if(k==1){vec4 hc=hexC(s*2.2);vec2 b=abs(hc.xy);float ed=max(dot(b,vec2(.5,.8660254)),b.x);float n=h12(hc.zw+3.);sc+=uAcc*(smoothstep(.42,.48,ed)*.25+step(.6,n)*.35*(.6+.4*sin(uT*2.+n*40.)));}
else{float cx=floor((s.x+1.7)*5.);float bh=(.35+.6*vn(vec3(cx*.7+fl*9.,uT*.8,id)))*1.7-1.;sc+=mix(vec3(.2,.7,1.),uAcc,.5)*step(s.y,bh)*step(.18,fract((s.x+1.7)*5.))*.26;sc+=vec3(.3,.6,1.)*ln(s.y-.75-.12*sin(s.x*6.+uT*3.),.02,px)*.8;}
em+=sc*(.85+.15*sin(s.y*60.));}}}
}else{float fr=smoothstep(.55+px,.5,op);c=mix(c,vec3(.13,.135,.16),fr);em+=(door?vec3(.35,.7,1.):uAcc)*ln(op-.62,.045,px)*1.15;if(door){float st=fract((q.x+y)*.8);c=mix(c,mix(vec3(.02),vec3(.5,.33,.04),smoothstep(.5-px,.5+px,abs(st-.5)*2.)),ln(op-.28,.16,px));}}
em+=uAcc*ln(y-1.5,.03,px)*(op>.8?1.:0.)*.8;if(op>.8){float sg=step(.12,fract(q.x*.28+.06));em+=vec3(1.,.95,.88)*ln(y-8.1,.09,px)*sg*(1.-rib)*1.7;}
float lit=.3+1.1*exp(-sq((y-7.6)*.24))+.35*exp(-y*.5)*dot(uAcc,vec3(.33))*2.;float ao=(.35+.65*smoothstep(0.,2.4,HU-au))*(.4+.6*smoothstep(0.,1.1,y))*(.5+.5*smoothstep(0.,2.,T-F-y));
vec3 L=vec3(.9,.95,1.1)*lit+uAcc*.3*exp(-y*.45)+vec3(1.,.7,.35)*uWork*.16;return vec4(c*L*ao+em,1.);}
vec4 ceil4(vec2 q,float px){float h=hx(q);float a=atan(q.x,q.y)/1.0471976;float be=abs(fract(a)-.5)*1.0471976*length(q);vec3 c=vec3(.035,.037,.048);vec2 g=fract(q*.55)-.5;c*=.8+.4*step(.42,max(abs(g.x),abs(g.y)));c=mix(c,vec3(.06,.063,.078),smoothstep(.5+px,.45,be));
vec3 e=vec3(1.,.97,.92)*(ln(h-3.3,.26,px)*3.4+ln(h-7.2,.1,px)*1.4)+uAcc*ln(h-10.5,.06,px)*1.4;e+=vec3(.6,.8,1.)*ln(be-.62,.03,px)*step(4.,h)*.8;float sh=smoothstep(3.,2.6,h);c=mix(c,vec3(.02),sh);e+=vec3(.2,.26,.36)*sh*(.3+.7*smoothstep(2.8,.0,h));
return vec4(c*(.4+.6*smoothstep(A,A-5.,h))+c*exp(-sq((h-3.3)*.5))*4.+e,1.);}
// rd must not run exactly parallel to a wall; returns colour and opacity, hit distance in t, face 0..5 walls, 6 floor, 7 ceiling
vec4 trace(vec3 ro,vec3 rd,float t0,float pw,out float t,out float face){t=1e9;vec2 wn=vec2(0.);face=0.;
for(int k=0;k<3;k++){float a=.5235988+1.0471976*float(k);vec2 n=vec2(cos(a),sin(a));float dn=dot(rd.xz,n);float s=dn<0.?-1.:1.;float tt=(s*A-dot(ro.xz,n))/(abs(dn)<1e-5?1e-5*s:dn);if(tt<t){t=tt;wn=n*s;face=float(k)+(s<0.?3.:0.);}}
float ty=((rd.y<0.?F:T)-ro.y)/(abs(rd.y)<1e-5?1e-5:rd.y);if(ty>0.&&ty<t){t=ty;face=rd.y<0.?6.:7.;}
vec3 p=ro+rd*t;float px=(t0+t)*pw;if(face>6.5)return ceil4(p.xz,px/max(.15,abs(rd.y)));if(face>5.5)return vec4(0.,0.,0.,1.);
vec2 tn=vec2(-wn.y,wn.x);return wall(vec2(dot(p.xz,tn),p.y),face,px/max(.2,abs(dot(rd.xz,wn))));}
in vec2 vUv;out vec4 o;uniform vec3 uCR,uCU,uCF;uniform vec2 uTan,uSh;uniform float uPw;
void main(){vec2 q=vUv*2.-1.-uSh;vec3 rd=normalize(uCF+uCR*q.x*uTan.x+uCU*q.y*uTan.y);float t,f;vec4 c=trace(uEye,rd,0.,uPw,t,f);
if(f>5.5&&f<6.5){vec3 p=uEye+rd*t;vec4 h=hexC(p.xz/1.7);vec3 n=normalize(vec3((h12(h.zw+2.)-.5)*.012,1.,(h12(h.zw+8.)-.5)*.012));vec3 r=reflect(rd,n);float t2,f2;vec4 k=trace(p+vec3(0.,.002,0.),r,t,uPw*1.6,t2,f2);c=vec4(k.rgb+(1.-k.a)*sky(r),1.);}
o=c;}`;
  const pRoom = prog(FSQ, ROOM);
  // Polished floor: tiles, landing pad and runway, laid over the reflections.
  const pFloor = prog(V + `uniform mat4 uVP;out vec3 vP;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=vec3(c.x*18.,${FLOOR},c.y*18.);gl_Position=uVP*vec4(vP,1.);}`, COM + `
in vec3 vP;out vec4 o;uniform float uPulse;
void main(){vec2 p=vP.xz;float hr=hx(p);if(hr>A)discard;vec3 d=vP-uEye;float l=length(d);vec3 Vw=-d/l;float px=fwidth(p.x)+fwidth(p.y);
vec4 h=hexC(p/1.7);vec2 b=abs(h.xy);float e=max(dot(b,vec2(.5,.8660254)),b.x),id=h12(h.zw+3.);float gr=smoothstep(.5-.022-px*.5,.5-.008,e)*smoothstep(.5,.1,px);
vec3 c=vec3(.035,.037,.046)*(.8+.5*id)*(.85+.3*vn(vec3(p*1.3,1.)));float rf=.2+.1*id;c=mix(c,vec3(.006),gr);rf*=1.-gr*.8;vec3 em=uAcc*gr*.05*exp(-hr*.16);
float pad=smoothstep(3.62+px,3.58,hr);c=mix(c,vec3(.024,.026,.034),pad);rf=mix(rf,.34,pad*(1.-ln(hr-2.5,.03,px)));
float an=atan(p.x,p.y);float seg=step(.5,fract(an*6./6.28318*6.+.0));
em+=uAcc*(ln(hr-3.6,.045,px)*1.1+ln(hr-2.5,.02,px)*.4+ln(hr-1.3,.016,px)*.35);em+=uAcc*smoothstep(.75+px,.72,hr)*(.14+.1*sin(uT*2.2));
float hz=step(3.72,hr)*step(hr,4.18);float sp=fract((hr*.5+abs(dot(p,vec2(.5,.866)))+abs(dot(p,vec2(.5,-.866))))*1.1);c=mix(c,mix(vec3(.015),vec3(.46,.3,.035),smoothstep(.5-px*2.,.5+px*2.,abs(sp-.5)*2.)),hz*.85);rf*=1.-hz*.6;
em+=uAcc*ln(hr-4.3,.03,px)*.8;float rp=fract(uT*.4);em+=uAcc*ln(hr-.7-rp*2.9,.05,px)*(1.-rp)*.8;em+=uAcc*ln(hr-uPulse*16.,.35,px)*(1.-uPulse)*1.6*step(.001,uPulse);
if(p.y<-4.6&&abs(p.x)<2.8){float k=fract((-p.y-abs(p.x)*.8)*.36-uT*.7);float ch=smoothstep(.5,.56,k)*smoothstep(.86,.8,k)*step(abs(p.x),1.5);em+=uAcc*ch*.55*smoothstep(-4.6,-6.,p.y);em+=vec3(.9,.95,1.)*ln(abs(p.x)-2.5,.04,px)*.5*step(.35,fract(p.y*.5));}
float lit=.5+1.5*exp(-hr*hr*.02);float fre=pow(clamp(1.-Vw.y,0.,1.),4.);rf=clamp(rf+fre*.62,0.,.9);c*=lit*vec3(.95,1.,1.12);c*=1.-.55*exp(-dot(p,p)*.22);c+=uAcc*.028*exp(-hr*.3)+vec3(.05,.034,.014)*uWork*exp(-hr*.2);c*=smoothstep(A+.2,A-2.5,hr)*.6+.4;
o=vec4(c*(1.-rf)+em,1.-rf);}`);

  // Stencils for two of the walls.
  let dec = null;
  function decals() {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d'), f = (s, px, cx, y, w = 700) => { x.font = `italic ${w} ${px}px "Chakra Petch",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, cx, y); };
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#fff'; f('BAY 07', 150, 256, 108); f('HAVEN STATION DOCKYARD', 30, 256, 208); x.fillRect(40, 176, 432, 6); f('HEXWAKE', 112, 768, 108); f('CHARTING DIVISION', 30, 768, 208); x.fillRect(552, 176, 432, 6);
    dec = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dec); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  const view = {
    mirror: FLOOR, fine: true,
    room(C, t) { const u = pRoom.u; gl.useProgram(pRoom.p); common(u, C, t); const th = tan(C.fov / 2); gl.uniform3fv(u.uCR, C.R); gl.uniform3fv(u.uCU, C.U); gl.uniform3fv(u.uCF, C.F); gl.uniform2f(u.uTan, th * C.asp, th); gl.uniform2fv(u.uSh, C.shift); gl.uniform1f(u.uPw, 2 * th / gl.drawingBufferHeight * .7); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); },
    floor(C, t) { const u = pFloor.u; gl.useProgram(pFloor.p); common(u, C, t); gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform1f(u.uPulse, pulse); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
  };
  function common(u, C, t) { gl.uniform3fv(u.uEye, C.eye); gl.uniform3fv(u.uAcc, acc); gl.uniform1f(u.uT, t % 1000); gl.uniform1f(u.uWork, work > 0 ? (.5 + .5 * rnd()) * min(1, work * 3) : 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, dec); gl.uniform1i(u.uDec, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, neb.t); gl.uniform1i(u.uNeb, 0); }

  // ---- State ----
  let on = false, T = 0, yaw = 2.5, pit = .26, vy = 0, vp = 0, idle = 9, zoom = 1, zT = 1, goal = null, acc = [1, .5, .2], pulse = 0, work = 0, burn = 0, bub = 0, beam = 0, mag = 0, flash = 0, seen = false, el = null;
  let cur = null, tr = null, sh = [0, 0], fv = 0, box = null; const motes = Array.from({ length: 60 }, () => [G.rand(-7, 7), G.rand(FLOOR, 6), G.rand(-7, 7), rnd() * 6]);
  const arms = [0, 1, 2].map(i => ({ a: i * TAU / 3 + .52, tip: [0, 6, 0], want: [0, 6, 0], k: 0 }));
  const equipped = () => ({ ship: G.shipId(), camo: G.save.livery, holo: false });

  function enter(id = 'd-view') {
    const s = G.SECT[G.save.at] || G.SECT['0,0'], b = s.home ? G.BIOMES[2] : s.biome; if (!dec) decals();
    G.gl.sky(b.neb, s.seed % 1000 || 41); E.view = view;
    Object.assign(E, { sun: nrm([.28, .14, -1]), lit: nrm([-.42, .84, -.34]), sunC: [.86, .82, .76], amb: [.2, .215, .275], rim: [.3, .36, .55], fog: [.012, .013, .024], fogD: .003, floorI: 0, room: 1, bgI: .62, pl: [...nrm([-.3, .13, 1]), .17], plC: b.cPl[0], plD: b.cPl[1], ring: 1, rn: nrm([.3, 1, .2]) });
    Object.assign(post, { sat: 1.12, radial: 0, lens: [], ctr: [.5, .5] }); fx.clear(); fx.oz = 0; fx.cv = 0; fx.sh = [0, 0, 0]; view2(id);
    on = true; cur = equipped(); tr = null; yaw = 2.55; pit = .24; vy = vp = 0; idle = 2; zoom = 1.25; zT = 1; goal = null; burn = bub = mag = flash = work = pulse = 0; fv = 0; acc = [...G.camo().glow.slice(0, 3)]; for (const o of arms) { o.tip = home(o, 0); o.k = 0; }
    H.prep(G.camo()); G.audio.music(1, b);
  }
  const view2 = id => { el = G.$(id); box = null; };
  function leave() { on = false; E.view = null; E.room = 0; E.lit = [-.53, .68, .5]; G.cam.shift = [0, 0]; pts.clear(); document.body.classList.remove('grab'); }

  // ---- What is on the pad. A scanner hoop sweeps nose to tail, trading the old ship or camo for the new one. ----
  function show(n) {
    n = { ...equipped(), ...n }; if (tr) cur = tr.to; if (n.ship === cur.ship && n.camo === cur.camo && n.holo === cur.holo) return;
    tr = { t: 0, to: n, big: n.ship !== cur.ship || n.holo !== cur.holo }; G.S[tr.big ? 'swap' : 'spray'](); if (tr.big) { pulse = .001; mode('front'); }
  }
  function mode(m) { if (idle < 1.2) return; goal = { y: { front: PI - .62, back: .55, side: PI * .62 }[m], p: { front: .24, back: .3, side: .2 }[m], t: 2.4 }; }
  // Feedback for a fitted upgrade or weapon.
  function fit(id) {
    work = 1.25; pulse = .001; for (const o of arms) o.k = 1.25;
    if (id === 'thrust' || id === 'boost' || id === 'handling') { burn = 1.4; mode('back'); } else if (id === 'shield' || id === 'hull') { bub = 1; if (id === 'hull') flash = .5; } else if (id === 'magnet' || id === 'mining' || id === 'scan' || id === 'cap') mag = 1.2; else mode('front');
  }
  // An invite went out: a beacon climbs from the pad.
  function signal() { beam = 1; pulse = .001; goal = null; G.S.spawn(); for (let i = 0; i < 46; i++) { const a = rnd() * TAU, R = .6 + rnd() * 2; fx.p(2, cos(a) * R, FLOOR, sin(a) * R, 0, G.rand(6, 17), 0, 1, .09, .02, rnd() < .5 ? WHITE : acc, 1.2, .07); } }
  function fire() { const w = G.WEAPONS[G.save.weapon], [a, b, c] = G.SHIPS[G.shipId()].hp; mode('front'); work = .5; for (const o of arms) o.k = .5; for (let i = 0; i < 4; i++) setTimeout(() => { if (!on) return; G.S.laser(G.save.weapon); for (const s of [-1, 1]) { fx.p(2, s * a, b, -c + 1, 0, 0, 70, .34, .16, .1, w.col, 2.2, .04); fx.p(0, s * a, b, -c + .7, 0, 0, 0, .12, .9, .2, w.col, 1); } }, 420 + i * 130); }

  // ---- Looking around ----
  const cv = G.$('gl'), pts = new Map(); let last = null, pinch = 0;
  cv.addEventListener('pointerdown', e => { if (!on) return; pts.set(e.pointerId, e); last = e; vy = vp = 0; idle = 0; goal = null; pinch = 0; document.body.classList.add('grab'); });
  cv.addEventListener('pointermove', e => {
    if (!on || !pts.has(e.pointerId)) return; pts.set(e.pointerId, e); idle = 0;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) scale((pinch - d) / 260); pinch = d; last = null; return; }
    if (last && last.pointerId === e.pointerId) { const dx = e.clientX - last.clientX, dy = e.clientY - last.clientY, dt = max(8, e.timeStamp - last.timeStamp) / 1000, k = 5.2 / min(innerWidth, innerHeight * 1.4); yaw -= dx * k; pit += dy * k * .8; vy = G.lerp(vy, -dx * k / dt, .5); vp = G.lerp(vp, dy * k * .8 / dt, .5); if (!seen && Math.abs(dx) + Math.abs(dy) > 3) { seen = true; G.$('d-tip').classList.add('off'); } }
    last = e;
  });
  const up = e => { if (!pts.delete(e.pointerId)) return; if (last && e.timeStamp - last.timeStamp > 90) vy = vp = 0; last = null; pinch = 0; if (!pts.size) document.body.classList.remove('grab'); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { if (on) { scale(Math.sign(e.deltaY) * .09); idle = 0; } }, { passive: true });
  const scale = d => { zT = G.clamp(zT * (1 + d), .55, 1.3); };

  function update(dt) {
    T += dt; idle += dt; if (pulse) { pulse += dt * .9; if (pulse >= 1) pulse = 0; } work = max(0, work - dt); beam = max(0, beam - dt * .55); burn = max(0, burn - dt); bub = max(0, bub - dt * .8); mag = max(0, mag - dt); flash = max(0, flash - dt * 2);
    if (tr) { tr.t += dt / (tr.big ? 1 : .75); if (tr.t >= 1) { cur = tr.to; tr = null; } }
    const want = G.CAMO[(tr ? tr.to : cur).camo].glow; { const k = min(1, .5 / (want[0] * .3 + want[1] * .59 + want[2] * .11)); for (let i = 0; i < 3; i++) acc[i] = G.damp(acc[i], want[i] * k, 5, dt); }
    // orbit: coast after a flick, then drift slowly once left alone
    if (!pts.size) { yaw += vy * dt; pit += vp * dt; vy = G.damp(vy, 0, 3.2, dt); vp = G.damp(vp, 0, 5, dt); if (goal) { goal.t -= dt; const d = Math.atan2(sin(goal.y - yaw), cos(goal.y - yaw)); yaw += d * (1 - Math.exp(-3.4 * dt)); pit = G.damp(pit, goal.p, 3, dt); if (goal.t <= 0) goal = null; } else { const k = G.smooth(1.6, 4.5, idle); yaw += .2 * k * dt; pit = G.damp(pit, G.clamp(pit, .02, .6), k, dt); } }
    pit = G.clamp(pit, -1.35, 1.3); zoom = G.damp(zoom, zT, 6, dt);
    // frame the ship inside the part of the screen the panel leaves free
    if (el.offsetWidth || !box) box = el.getBoundingClientRect(); const r = box, W = innerWidth, Hh = innerHeight, asp = W / Hh, fw = max(.2, r.width / W), fh = max(.2, r.height / Hh), D = asp < 1 ? 9.4 : 8.6, tv = G.clamp(max(2.75 / (D * asp * fw), 1.95 / (D * fh)), .24, .95), cx = (r.left + r.width / 2) / W * 2 - 1, cy = 1 - (r.top + r.height / 2) / Hh * 2;
    if (!fv) { fv = tv; sh = [cx, cy]; } fv = G.damp(fv, tv, 8, dt); sh = [G.damp(sh[0], cx, 8, dt), G.damp(sh[1], cy, 8, dt)];
    const C = G.cam, d = D * zoom, lo = asin(G.clamp((FLOOR + .4) / d, -1, 1)), hi = min(1.25, asin(G.clamp((TOP - 1.2) / d, -1, 1))), p = G.clamp(pit, lo, hi), s = fx.sh;
    C.fov = 2 * atan(fv); C.shift = sh; C.roll = 0; C.tgt = [s[0] * .3, .08 + s[1] * .3, 0]; C.eye = [sin(yaw) * cos(p) * d, .08 + sin(p) * d, cos(yaw) * cos(p) * d]; tilt = pit < lo ? lo - pit : 0;
    for (const o of arms) { o.k = max(0, o.k - dt); const w = o.k > 0 ? spot(o) : home(o, T); for (let i = 0; i < 3; i++) o.tip[i] = G.damp(o.tip[i], w[i], o.k > 0 ? 7 : 3, dt); if (o.k > 0 && o.k < .95) { if (rnd() < .5) fx.spark(o.tip[0], o.tip[1], -o.tip[2], rnd() < .6 ? GOLD : WHITE, 2, 5, .4); if (rnd() < .12) G.S.weld(); } }
  }
  let tilt = 0;
  const home = (o, t) => [cos(o.a) * 3.3, 4.7 + .16 * sin(t * .7 + o.a * 3), sin(o.a) * 3.3];
  const spot = o => { const j = T * 5 + o.a * 9; return [cos(o.a) * 1.25 + .3 * sin(j), .62 + .12 * sin(j * 1.7), sin(o.a) * 1.25 + .3 * cos(j * .8)]; };
  // Two-bone arm hanging from the gantry.
  const qTo = d => { const c = d[1]; return c < -.9999 ? [1, 0, 0, 0] : (q => { const l = hypot(...q); return q.map(v => v / l); })([d[2], 0, -d[0], 1 + c]); };
  function arm(o) {
    const L1 = 3.3, L2 = 3.2, m = [cos(o.a) * 3.1, 7.7, sin(o.a) * 3.1], d = o.tip.map((v, i) => v - m[i]), len = G.clamp(hypot(...d), .5, L1 + L2 - .06), n = nrm(d), x = (L1 * L1 - L2 * L2 + len * len) / (2 * len), h = sqrt(max(0, L1 * L1 - x * x)), o2 = [cos(o.a), .5, sin(o.a)], dt = o2[0] * n[0] + o2[1] * n[1] + o2[2] * n[2], pp = nrm(o2.map((v, i) => v - n[i] * dt)), e = m.map((v, i) => v + n[i] * x + pp[i] * h);
    const link = (a, b, r) => { const v = b.map((w, i) => w - a[i]), l = hypot(...v); G.gl.mesh('link', a[0], a[1], a[2], qTo(v.map(w => w / l)), r, l, r, STEEL, GOLD, .5); };
    link(m, e, .2); link(e, o.tip, .15); for (const [q, r] of [[m, .3], [e, .24]]) G.gl.mesh('orb', q[0], q[1], q[2], G.Q0, r, r, r, DARK, GOLD, .1);
    G.gl.mesh('link', o.tip[0], o.tip[1], o.tip[2], qTo(n), .07, .34, .07, DARK, o.k ? WHITE : GOLD, 1); if (o.k > 0 && o.k < .95) { G.gl.spr(3, ...o.tip, .5 + rnd() * .5, WHITE, .7, rnd() * 3); G.gl.spr(0, ...o.tip, .6, GOLD, .45); }
  }

  function draw(t) {
    const a = cur, b = tr && tr.to, hov = n => max(0, -1.05 - H.mesh(n.ship).lo[1]), y = .07 * sin(t * 1.25) + (b ? G.lerp(hov(a), hov(b), G.ease.inOut(tr.t)) : hov(a)), bank = G.qEuler(.02 * sin(t * .6), .018 * sin(t * .9 + 1), .03 * sin(t * .8)), q = tilt ? G.qMul(G.qAxis(...G.cam.R, -tilt), bank) : bank, heat = burn > 0 ? 1 : 0, base = { weapon: G.save.weapon, heat, fl: flash * .4, flame: burn > 0 ? 1.9 : .42 };
    const put = (n, o) => H.ship(0, y, 0, q, 1, { ...base, ...o, ship: n.ship, camo: G.CAMO[n.camo], holo: n.holo, glow: n.holo ? HOLO : undefined, weapon: n.holo ? null : base.weapon, flame: n.holo ? 0 : base.flame });
    if (!tr) put(a, {}); else {
      const pos = G.lerp(-3.1, 3.1, G.ease.inOut(tr.t));
      if (tr.big) { put(a, { sweep: [-1, pos], flame: tr.t < .5 ? .3 : 0, weapon: tr.t < .5 && !a.holo ? base.weapon : null }); put(b, { sweep: [1, pos], weapon: tr.t > .5 && !b.holo ? base.weapon : null }); } else put(b, { camo: G.CAMO[b.camo], camo2: G.CAMO[a.camo], sweep: [1, pos] });
      const c = G.CAMO[b.camo].glow, v = G.qRot(q, [0, 0, pos]), ring = tr.big ? 2.5 : 1.9; G.gl.spr(4, v[0], y + v[1], v[2], ring, c, 1.1 * sin(tr.t * PI), PI / 6, .08, 2); G.gl.spr(1, v[0], y + v[1], v[2], ring * 1.05, WHITE, .8 * sin(tr.t * PI), 0, .05, 2); for (let i = 0; i < 3; i++) { const g = rnd() * TAU; fx.p(0, cos(g) * ring * .6, y + sin(g) * ring * .5, -v[2], cos(g), sin(g), 0, .5, .2, 0, c, .9); }
    }
    const ac = acc;
    // pad lights, lift field and bay furniture
    for (let i = 0; i < 6; i++) { const g = i * TAU / 6 + TAU / 12, x = cos(g) * 4.5, z = sin(g) * 4.5; G.gl.spr(0, x, FLOOR + .12, z, .5, ac, .55 + .25 * sin(t * 2 + i)); G.gl.mesh('pod', x, FLOOR + .06, z, G.Q0, .2, .2, .2, DARK, ac, 1.1); }
    for (let i = 0; i < 3; i++) { const k = (t * .35 + i / 3) % 1; G.gl.spr(1, 0, FLOOR + .1 + k * 1.5, 0, 1.5 - k * .5, ac, .32 * sin(k * PI), 0, .05, 1); } G.gl.spr(0, 0, FLOOR + .05, 0, 3.4, ac, .22, 0, 0, 1); G.gl.line(0, FLOOR, 0, 0, -.2, 0, 1.2, ac, .1);
    G.gl.mesh('gate', 0, 7.8, 0, G.qMul(G.qAxis(0, 1, 0, t * .05), G.qAxis(1, 0, 0, PI / 2)), 3.1, 3.1, 1.5, STEEL, ac, .9); G.gl.mesh('gate', 0, 9.2, 0, G.qAxis(1, 0, 0, PI / 2), 2.2, 2.2, 1.2, DARK, WHITE, .5); G.gl.line(0, 10, 0, 0, .5, 0, 2.6, WHITE, .045);
    if (beam > 0) { const k = sin(beam * PI); G.gl.line(0, FLOOR, 0, 0, 11, 0, 1.6, ac, .8 * k); G.gl.line(0, FLOOR, 0, 0, 11, 0, .5, WHITE, k); for (let i = 0; i < 4; i++) { const h = ((1 - beam) * 1.6 + i * .25) % 1; G.gl.spr(4, 0, FLOOR + h * 10, 0, 2.6, ac, .8 * k * (1 - h), PI / 6, .1, 1); } }
    for (const o of arms) arm(o);
    for (const [x, z, r] of [[-9.4, 4.2, .4], [-10.2, 2.4, 1.1], [9.6, -4.6, 2.2], [10.2, -2.6, .2], [8.9, 5.4, .8], [-8.8, -5.6, 1.7]]) { G.gl.mesh('cache', x, FLOOR + .62, z, G.qAxis(0, 1, 0, r), 1, 1, 1, G.col('#8a8fa0'), ac, .8); if (r > 1) G.gl.mesh('cache', x + .3, FLOOR + 1.7, z - .2, G.qAxis(0, 1, 0, r + .5), .75, .75, .75, G.col('#6f7486'), ac, .8); }
    for (const m of motes) { const k = t * .12 + m[3]; G.gl.spr(0, m[0] + sin(k) * .8, FLOOR + ((m[1] - FLOOR + t * .06) % 8), m[2] + cos(k * .8) * .8, .035, WHITE, .5 + .3 * sin(k * 5)); }
    { const k = t * .5, x = cos(k) * 7.4, z = sin(k) * 7.4, yy = 3.4 + sin(k * 2.3) * .6; G.gl.mesh('mine', x, yy, z, G.qAxis(0, 1, 0, -k * 3), .2, .2, .2, STEEL, ac, 1.2); G.gl.spr(0, x, yy, z, .5, ac, .6); G.gl.line(x, yy - .2, z, x * .72, FLOOR, z * .72, .5, ac, .09, 1); } // inspection drone
    if (bub > 0) { const k = 1 - bub; G.gl.spr(4, 0, y, 0, 2.2 + k * 1.6, SHLD, bub * .9, PI / 6 + t * .4, .25); G.gl.spr(1, 0, y, 0, 2 + k * 2.4, SHLD, bub, 0, .08); } if (mag > 0) for (let i = 0; i < 3; i++) G.gl.spr(1, 0, y - .2, 0, (1 - (t * 1.3 + i / 3) % 1) * 4.6, GOLD, .5 * min(1, mag * 2), 0, .04, 1);
    fx.draw();
  }
  return { enter, leave, update, draw, show, fit, fire, signal, view: view2, get on() { return on; }, get yaw() { return yaw; }, get pitch() { return pit; }, get zoom() { return zT; }, get cur() { return tr ? tr.to : cur; }, look(y, p, z) { yaw = y; pit = p; if (z) zoom = zT = z; idle = -60; goal = null; vy = vp = 0; } };
})();
