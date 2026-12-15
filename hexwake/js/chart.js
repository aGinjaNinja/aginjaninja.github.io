'use strict';
// Space chart renderer: painted galaxy, star fields, orbits and procedural worlds, with the hex grid and fog of war laid over the top.
G.chart = (() => {
  if (!G.gl) return null;
  const { gl, prog, V, FSQ, NOISE, empty, CF, CT, tex } = G.gl.core, S = 2, SC = G.SECT, { sin, cos, PI, hypot, abs, max, min } = Math;
  const X = s => s.x * S, Z = s => s.y * S, rgb = h => G.col(h);

  // ---- Landmarks: what the map shows at each sector ----
  // Body types: 0 star 1 rock 2 lava 3 ocean 4 gas 5 ice 6 crystal 8 black hole 9 shattered 10 cloud 11 tear. Fields are 3D mesh swarms.
  const LM = {
    belt: { star: ['Amber sun', 0, 1.2, '#ffc061', '#f0641a'], list: [['Cratered world', 1, '#b98a66', '#ffc98a'], ['Asteroid swarm', 'rocks'], ['Ringed rubble world', 1, '#a56a48', '#ffb054', 1], ['Shattered world', 9, '#8a5a44', '#ff8a3c'], ['Copper world', 4, '#c87b45', '#ffdcae']] },
    reef: { star: ['Violet sun', 0, 1.1, '#d59aff', '#7a2cf0'], list: [['Crystal world', 6, '#9a6bff', '#ff9be8'], ['Ringed ice giant', 4, '#5a8fd0', '#d8b8f0', 1], ['Prism cluster', 'spires'], ['Frozen world', 5, '#6f86c8', '#7fe9ff'], ['Opal giant', 4, '#7d5bd8', '#ffb6f0']] },
    storm: { star: ['Blue giant', 0, 1.3, '#7cc8ff', '#1458e0'], list: [['Storm giant', 4, '#2c69c8', '#bff4ff'], ['Ion cloud', 10, '#2fb4ff', '#dff4ff'], ['Ringed storm giant', 4, '#2a8fa8', '#c8fff4', 1], ['Ocean world', 3, '#1b62c4', '#4f8f7a'], ['Ice world', 5, '#5fa0d8', '#46cfff']] },
    grave: { star: ['Dying star', 0, .8, '#d4f59a', '#5f9a1c'], list: [['Toxic world', 4, '#5f7a2a', '#dcff8a'], ['Ship graveyard', 'wrecks'], ['Dead world', 1, '#7c8068', '#c8d898'], ['Shattered world', 9, '#5d6450', '#a9e34b'], ['Ringed husk', 1, '#6b6f52', '#d8e890', 1]] },
    forge: { star: ['Red supergiant', 0, 1.5, '#ff8a4a', '#ff2a12'], list: [['Lava world', 2, '#3a1812', '#ff6a1f'], ['Molten giant', 4, '#b8321a', '#ffc06a'], ['Ember star', 0, '#ffcf8a', '#ff7a2a'], ['Ringed lava world', 2, '#2a1210', '#ff8a30', 1], ['Scorched world', 1, '#8a4a34', '#ff7a4a']] },
    rift: { star: ['Black hole', 8, 1, '#ffb0f0', '#ff4fc3'], list: [['Void giant', 4, '#3a1d6c', '#ff7ae0'], ['Spatial tear', 11, '#ff4fc3', '#8a5cff'], ['Shattered world', 9, '#4a3560', '#ff4fc3'], ['Rogue world', 1, '#6a5488', '#c8a0ff'], ['Ringed void world', 4, '#2a1a52', '#b06cff', 1]] },
  };
  const bodies = [], fields = [], STAR = G.BIOMES.map((b, i) => { const a = i * PI / 3, s = SC[2 * G.DIRS[i][0] + ',' + 2 * G.DIRS[i][1]]; return { x: X(s), z: Z(s), key: s.key, a }; });
  const body = (s, type, x, z, r, a, b, o = {}) => { const e = { s, type, x, y: -.7, z, r, a: rgb(a), b: rgb(b), seed: o.seed || 0, ring: o.ring ? 1 : 0, spin: o.spin === undefined ? .12 : o.spin, ext: type === 0 ? 2.5 : type === 8 ? 2.8 : type === 10 || type === 11 ? 1 : o.ring ? 2.4 : 1.28, l: o.l || [-.4, .6, .5], ...o.moon && { moon: o.moon } }; bodies.push(e); return e; };
  G.BIOMES.forEach((b, i) => {
    const L = LM[b.id], own = G.SECTORS.filter(s => s.biome === b).sort((p, q) => p.ring - q.ring || p.seed - q.seed), off = i * 2;
    own.forEach((s, j) => {
      const rn = G.rng(G.hash(s.q + 31, s.r + 17, 5)), x = X(s) + rn.r(-.18, .18), z = Z(s) - .45 + rn.r(-.12, .12), st = STAR[i];
      if (s.key === st.key) { const [name, t, r, A, B] = L.star; s.mark = name; body(s, t, X(s), Z(s) - .4, r, A, B, { seed: i * .137 + .1, spin: .05 }); return; }
      const M = s.beacon ? L.list.find(m => m[4]) : L.list[(j + off) % L.list.length], [name, t, A, B, ring] = M; s.mark = name;
      const dx = st.x - x, dz = st.z - z, d = hypot(dx, dz) || 1, l = [dx / d * .9, .42, dz / d * .9 + .12], R = t === 10 || t === 11 ? 1.5 : t === 0 ? .62 : (ring ? .66 : t === 4 ? rn.r(.82, .98) : rn.r(.6, .84)) * (s.beacon ? 1.2 : 1);
      if (typeof t === 'string') {
        const f = { s, kind: t, x, z, it: [] }; for (let k = 0, n = t === 'rocks' ? 20 : t === 'spires' ? 11 : 7; k < n; k++) { const a = rn() * 6.283, q = Math.sqrt(rn()) * 1.15; f.it.push({ x: cos(a) * q, y: rn.r(-1, -.5), z: sin(a) * q * .9, r: t === 'rocks' ? rn.r(.07, .3) * (k ? 1 : 1.5) : t === 'spires' ? rn.r(.16, .42) : rn.r(.13, .3), v: rn.i(0, 3), ax: [rn() - .5, rn() - .5, rn() - .5], an: rn() * 6, av: rn.r(-.5, .5), w: rn.r(.7, 1.6) }); }
        fields.push(f); return;
      }
      body(s, t, x, z, R, A, B, { seed: rn(), ring, l, spin: t === 4 ? .2 : .1 });
      const moons = t === 10 || t === 11 || t === 0 ? 0 : ring ? rn.i(0, 1) : rn.i(0, 2);
      for (let k = 0; k < moons; k++) body(s, rn.chance(.3) ? 5 : 1, x, z, rn.r(.1, .17), rn.pick(['#b8aea0', '#8f97a8', A]), B, { seed: rn(), l, moon: { x, z, d: R * (ring ? 2.1 : 1.35) + k * .3, v: rn.r(.25, .6) * (rn.chance(.5) ? 1 : -1), p: rn() * 6, y: rn.r(-.25, .25) } });
    });
  });
  { const h = SC['0,0']; h.mark = 'Home world'; body(h, 3, 0, -.35, .86, '#1f78d8', '#3f9a58', { seed: .62, l: [-.5, .7, .55], spin: .1 }); body(h, 1, 0, -.35, .15, '#c9c4b8', '#ffffff', { seed: .2, l: [-.5, .7, .55], moon: { x: 0, z: -.35, d: 1.3, v: .4, p: 1, y: 0 } }); }
  // Cinder Belt's great ring of rubble, riding the orbit around its sun.
  const ringRocks = []; { const rn = G.rng(991); for (let i = 0; i < 150; i++) ringRocks.push({ a: rn() * 6.283, d: 4.75 + (rn() - .5) * 1.1, y: rn.r(-1.2, -.5), r: rn.r(.04, .15), v: rn.i(0, 3), ax: [rn() - .5, rn() - .5, rn() - .5], an: rn() * 6, av: rn.r(-.8, .8) }); }

  // ---- Shaders ----
  const N3 = 'precision highp sampler3D;uniform sampler3D uN;\nfloat vt(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/32.).r;}\nfloat fb(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vt(p);p=p*2.03+vec3(7.1,3.7,5.3);a*=.5;}return s*1.0667;}\n';
  const HEX = `uniform sampler2D uSt,uFog;
vec2 hexR(vec2 p){vec3 c=vec3(p.x*.57735027-p.y/3.,p.y*.6666667,0.);c.z=-c.x-c.y;vec3 k=round(c),d=abs(k-c);if(d.x>d.y&&d.x>d.z)k.x=-k.y-k.z;else if(d.y>d.z)k.y=-k.x-k.z;return k.xy;}
vec2 hexC(vec2 a){return vec2(1.7320508*(a.x+a.y*.5),1.5*a.y);}
vec4 cell(vec2 a){ivec2 i=ivec2(a)+4;if(i.x<0||i.y<0||i.x>8||i.y>8)return vec4(0.);return texelFetch(uSt,i,0);}
float fogAt(vec2 w){return texture(uFog,w/40.+.5).r;}
`;
  const pBake = prog(FSQ, V + NOISE + `in vec2 vUv;out vec4 o;uniform vec3 uPal[24];
void main(){vec2 p=(vUv-.5)*72.;float r=length(p);vec3 w=vec3(fbm(vec3(p*.09,1.)),fbm(vec3(p*.09,4.7)),fbm(vec3(p*.13,9.1)))-.5;vec2 q=p+w.xy*13.;vec2 dq=q/max(length(q),.5);
vec3 n0=vec3(0.),n1=n0,n2=n0,n3=n0;float sum=0.;for(int i=0;i<6;i++){float a=float(i)*1.0471976;float k=exp((dot(dq,vec2(cos(a),sin(a)))-1.)*6.5);sum+=k;n0+=k*uPal[i*4];n1+=k*uPal[i*4+1];n2+=k*uPal[i*4+2];n3+=k*uPal[i*4+3];}n0/=sum;n1/=sum;n2/=sum;n3/=sum;
float f=fbm(vec3(q*.15,2.)+w*1.6),g=fbm(vec3(q*.27,6.)-w),k=fbm(vec3(q*.62,3.)+w*3.);
vec3 c=mix(n0*.55,n1*1.1,smoothstep(.36,.76,f));c+=n2*pow(smoothstep(.4,.8,g),2.)*1.1;c+=n3*pow(smoothstep(.4,.78,k*f*1.95),2.4)*.85;
float arm=.5+.5*cos(2.*atan(p.y,p.x)-log(r+1.5)*3.6+w.x*5.);c*=.42+.95*arm;
float lane=smoothstep(.11,.0,abs(fbm(vec3(p*.17+w.xy*6.,11.))-.5));c*=1.-.8*lane*smoothstep(2.,9.,r);
c+=vec3(1.,.8,.58)*(exp(-r*r*.016)*.16+exp(-r*r*.1)*.2)*(.45+1.1*f);c*=mix(.16,1.,smoothstep(38.,15.,r));o=vec4(c,1.);}`);

  const pBack = prog(FSQ, V + NOISE + N3 + HEX + `in vec2 vUv;out vec4 o;uniform sampler2D uBk;uniform vec3 uEye,uR,uU,uF,uAcc[8];uniform vec2 uTan,uRes;uniform float uT;uniform vec4 uStar[6];
vec3 D;vec2 at(float y){return uEye.xz+D.xz*(y-uEye.y)/D.y;}float px(float y){return (y-uEye.y)/D.y*2.*uTan.y/uRes.y*length(D);}
vec3 stars(float y,float cs,float den,float sz,float mn){vec2 p=at(y);float pw=px(y);vec3 h=h33(vec3(floor(p/cs),cs*17.+y));if(h.x>den)return vec3(0.);vec2 c=(floor(p/cs)+.5+(h.yz-.5)*.7)*cs;float m=pow(fract(h.x*97.3+h.z*13.),5.);float r=length(p-c),R=max(sz*(.35+m),pw*.8);
float tw=.72+.28*sin(uT*(1.+h.y*3.)+h.z*50.);vec3 k=mix(vec3(.62,.78,1.25),vec3(1.3,.86,.58),smoothstep(.25,.85,fract(h.y*37.7)));vec2 q=abs(p-c);float fl=m>.55?exp(-min(q.x,q.y)/(pw*1.1))*exp(-max(q.x,q.y)*5./cs)*.6:0.;
return k*(exp(-r*r/(R*R))*(mn+m*2.6)+fl*m+m*.05*exp(-r*7./cs))*tw;}
void main(){vec2 q=vUv*2.-1.;D=normalize(uF+uR*q.x*uTan.x+uU*q.y*uTan.y);D.y=min(D.y,-.06);
vec3 c=texture(uBk,at(-10.)/72.+.5).rgb*.9*mix(.55,1.,smoothstep(26.,13.,length(at(-.2))));vec2 h=at(-.2);float edge=smoothstep(46.,17.,length(h));
c+=(stars(-16.,.62,.6,.02,.16)+stars(-9.,1.3,.5,.035,.22)+stars(-4.,3.1,.34,.05,.35))*(.4+.6*edge);
vec2 w=at(-.7);float pw=px(-.7);
for(int i=0;i<6;i++){vec2 d=w-uStar[i].xy;float l=length(d),me=1e9;for(int j=0;j<6;j++)if(j!=i)me=min(me,length(w-uStar[j].xy));float own=smoothstep(-.8,1.6,min(me,length(w)+1.8)-l);if(own<=0.)continue;float an=atan(d.y,d.x);
for(int k=0;k<4;k++){float R=k==0?1.9:k==1?3.4641:k==2?6.:6.9282;float e=abs(l-R);float ds=k==2?.35+.65*step(.45,fract(an*9.549)):1.;float ln=smoothstep(pw*1.4+.018,pw*.3,e)*ds;
float ph=mod(uT*(k==0?.5:.22/float(k))*(float(i&1)*2.-1.)+float(i+k)*1.7,6.28318);float da=abs(mod(an-ph+3.14159,6.28318)-3.14159)*R;float dt=exp(-(da*da+e*e)*26.)*1.6+exp(-e*e*160.)*exp(-mod((an-ph)*(float(i&1)*-2.+1.)+6.28318,6.28318)*1.6)*.35;
c+=mix(uAcc[i+1],vec3(1.),.25)*(ln*(k==0?.16:.3)+dt*.8)*own;}}
float m=fogAt(h);float lum=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(.8,.84,1.)*lum*.4,smoothstep(.1,1.,m)*.88);o=vec4(c,1.);}`);

  const pBody = prog(V + `layout(location=0)in vec2 aQ;layout(location=1)in vec4 iP;layout(location=2)in vec4 iA;layout(location=3)in vec4 iB;layout(location=4)in vec4 iL;layout(location=5)in vec4 iK;
uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vQ;flat out vec4 vA,vB,vL,vK;void main(){vQ=aQ*iK.w;vA=iA;vB=iB;vL=iL;vK=iK;gl_Position=uVP*vec4(iP.xyz+(uR*vQ.x+uU*vQ.y)*iP.w,1.);}`, V + N3 + `
in vec2 vQ;flat in vec4 vA,vB,vL,vK;out vec4 o;uniform vec3 uR,uU,uF;uniform float uT;
float crat(vec3 p){vec3 i=floor(p),f=fract(p)-.5;float h=fract(sin(dot(i,vec3(12.99,78.23,37.72)))*43758.5);float d=length(f-(vec3(fract(h*7.),fract(h*13.),fract(h*29.))-.5)*.5),R=.16+.2*fract(h*51.);return h>.45?smoothstep(R,R*.75,d)*-.5+smoothstep(.07,.0,abs(d-R))*.45:0.;}
void main(){float r=length(vQ),ext=vK.w;if(r>ext){o=vec4(0.);return;}int ty=int(vA.w+.5);vec3 A=vA.rgb,B=vB.rgb,add=vec3(0.);vec4 c=vec4(0.);float sd=vB.w;
float aa=max(fwidth(r)*1.3,.004),disc=smoothstep(1.+aa*.5,1.-aa*.5,r),z=sqrt(max(0.,1.-r*r));vec3 N=uR*vQ.x+uU*vQ.y-uF*z,L=normalize(vL.xyz);
float ti=.3+.5*fract(sd*7.3),ca=cos(ti),sa=sin(ti);vec3 p=vec3(ca*N.x+sa*N.y,ca*N.y-sa*N.x,N.z);float sp=uT*vK.y+sd*6.283,cs=cos(sp),sn=sin(sp);p=vec3(cs*p.x+sn*p.z,p.y,cs*p.z-sn*p.x);vec3 P=p+sd*17.;
float nl=dot(N,L),df=smoothstep(-.1,.95,nl),rim=pow(1.-z,2.6);float fade=smoothstep(ext,ext*.55,r);
if(ty==0){if(r<1.+aa){float g=fb(P*4.+uT*.12),s2=fb(P*9.-uT*.2);vec3 s=mix(B,A,smoothstep(.3,.75,g+s2*.35-.15));s*=.5+.75*pow(z,.5)+pow(s2,3.)*2.2+.35*smoothstep(.5,.8,g);s=mix(s,s*s*1.3,.35);c=vec4(s*disc,disc);}
if(r>=.96){float an=atan(vQ.y,vQ.x),ray=fb(vec3(cos(an)*2.2,sin(an)*2.2,uT*.18+sd*9.))*1.3+.15*sin(an*9.+uT*.6);add+=mix(A,B,smoothstep(1.,1.7,r))*(exp(-(r-1.)*5.5)*.75+exp(-(r-1.)*2.2)*.34*ray)*fade;}}
else if(ty==8){float hole=smoothstep(.66,.62,r);c=vec4(0.,0.,0.,hole);add+=A*2.4*exp(-pow(abs((r-.7)/.035),2.))+B*exp(-max(0.,r-.6)*1.7)*.3*fade*(1.-hole);
vec2 q=mat2(.94,.34,-.34,.94)*vQ;q.y*=3.1;float d=length(q),an=atan(q.y,q.x);float da=smoothstep(.85,1.1,d)*smoothstep(2.7,1.2,d);if(da>0.){float n=fb(vec3(cos(an+log(d+.2)*2.6-uT*.9)*2.,sin(an+log(d+.2)*2.6-uT*.9)*2.,d*4.));da*=.25+1.5*n*n;}float ft=smoothstep(.06,-.06,q.y);vec3 dc=mix(A*1.8,B,smoothstep(1.,2.3,d))*(1.-.65*q.x/max(d,.1));
add+=dc*da*mix(smoothstep(.62,.7,r),1.,ft)*1.25;add+=A*exp(-pow(abs((r-.92)/.1),2.))*smoothstep(-.1,.7,vQ.y)*.7;c.a*=1.-ft*da*.8;}
else if(ty==10){float n=fb(vec3(vQ*1.5,sd*9.+uT*.05)+fb(vec3(vQ*2.2,uT*.07))*1.2),d=smoothstep(1.,.15,r)*smoothstep(.28,.72,n);vec3 s=mix(A*.3,A*.9+B*.5,smoothstep(.45,.95,n));c=vec4(s*d*1.15,d*.6);float fl=pow(max(0.,sin(uT*2.1+sd*40.)*sin(uT*5.3+sd*9.)*sin(uT*.7)),6.);if(fl>.0005){float bo=smoothstep(.05,0.,abs(fb(vec3(vQ*2.6,floor(uT*6.)))-.5));add+=B*(fl*d*.7+fl*bo*smoothstep(.8,.2,r)*3.);}}
else if(ty==11){float an=atan(vQ.y,vQ.x),lr=log(max(r,.03));float n=fb(vec3(cos(an+lr*1.3)*1.6,sin(an+lr*1.3)*1.6,lr*2.2-uT*.5))*1.35+.3*sin(an*5.+lr*6.-uT*1.6);float d=smoothstep(1.,.5,r);c=vec4(vec3(.01,.0,.03)*d,smoothstep(.75,.2,r)*.75);add+=mix(A,B,smoothstep(.2,.8,r))*smoothstep(.3,1.1,n)*d*1.2+A*exp(-r*r*26.)*1.5;}
else if(r<1.+aa){vec3 s=A;float em=0.;
if(ty==1){float h=fb(P*2.6),h2=fb((P+L*.12)*2.6),cr=crat(p*3.1+sd*9.)+crat(p*6.3+sd*5.)*.6;s=mix(A*.35,A*1.05,smoothstep(.25,.75,h))+B*.12*smoothstep(.6,.8,h);s*=1.+clamp((h-h2)*5.,-.5,.6)+cr*.7;}
else if(ty==2){float h=fb(P*2.2),v=abs(fb(P*2.9+4.)-.5),v2=abs(fb(P*6.+2.)-.5);em=smoothstep(.05,.0,v)*1.6+smoothstep(.035,.0,v2)*.7+smoothstep(.62,.8,h)*.8;s=A*(.4+h);c.rgb=B*em*(1.5+.4*sin(uT*1.5+h*20.));}
else if(ty==3){float h=fb(P*1.9),lm=smoothstep(.5,.54,h),cl=smoothstep(.5,.75,fb(P*2.6+vec3(uT*.03,0.,3.)+fb(P*4.)*.6));s=mix(A*(.5+.6*h),mix(B,vec3(.75,.62,.42),smoothstep(.56,.72,h))*(.6+.6*h),lm);s=mix(s,vec3(.92,.96,1.),smoothstep(.78,.9,abs(p.y)+h*.12));s=mix(s,vec3(.8,.84,.9),cl*.55)*.72;em=0.;add+=vec3(1.)*pow(max(0.,dot(reflect(-L,N),-uF)),40.)*(1.-lm)*(1.-cl)*disc*.35;}
else if(ty==4){float tb=fb(P*vec3(2.,5.,2.)+vec3(uT*.04,0.,0.)),y=p.y*5.5+tb*1.7;float b=.5+.5*sin(y*2.3),b2=.5+.5*sin(y*5.1+1.7);s=mix(A*.55,mix(A,B,.75),b*.7+b2*.25);s*=.8+.45*fb(P*vec3(3.,14.,3.));vec2 gs=vec2(atan(p.x,p.z)-1.2,(p.y+.28)*2.6);float sp2=length(gs*vec2(1.6,2.));s=mix(s,B*1.1,smoothstep(.5,.2,sp2)*(.6+.4*sin(sp2*26.-uT)));}
else if(ty==5){float h=fb(P*3.),v=abs(fb(P*3.4+7.)-.5);s=mix(A*.5,vec3(.66,.74,.86),smoothstep(.38,.75,h));s=mix(s,B*.6,smoothstep(.03,.0,v)*.8);rim*=1.2;}
else if(ty==6){vec3 q=p*2.6+sd*5.,i0=floor(q);float f1=9.,f2=9.;vec3 id=vec3(0.);for(int k=0;k<27;k++){vec3 g=i0+vec3(k%3-1,(k/3)%3-1,k/9-1),h=fract(sin(vec3(dot(g,vec3(127.1,311.7,74.7)),dot(g,vec3(269.5,183.3,246.1)),dot(g,vec3(113.5,271.9,124.6))))*43758.5);float d=length(g+h-q);if(d<f1){f2=f1;f1=d;id=h;}else f2=min(f2,d);}
vec3 fn=normalize(p+(id-.5)*1.5),wn=fn.x*vec3(cs*ca-0.,0.,0.)+N+(id-.5)*1.1;float fl=max(0.,dot(normalize(wn),L));s=mix(A*.3,mix(A,B,id.x),.25+.75*fl)*(.45+fl*1.1);em=smoothstep(.09,.0,f2-f1);c.rgb=mix(A,B,.7)*em*.55+vec3(1.)*pow(fl,9.)*step(.55,id.y)*1.1;}
else if(ty==9){float h=fb(P*2.4),cut=dot(p,normalize(vec3(.6,.5,.62)))+(fb(P*3.2)-.5)*.9;float hole=smoothstep(.3,.36,cut);float gl2=smoothstep(.2,.0,abs(cut-.3));s=mix(A*.4,A*1.1,h);c.rgb=B*(gl2*1.6+smoothstep(.04,.0,abs(fb(P*3.+3.)-.5))*.5);disc*=1.-hole*.96;add+=B*hole*exp(-r*r*3.)*.9*step(r,1.);}
vec3 lit=s*(df*1.5+.07)+mix(B,vec3(1.),.25)*rim*(.08+.75*df);c=vec4((lit+c.rgb)*disc,disc);}
if(ty>=1&&ty<=6&&ty!=2&&r>.98){vec3 o3=normalize(uR*vQ.x+uU*vQ.y);add+=mix(A,B,.6)*exp(-(r-1.)*(ty==1?26.:11.))*(ty==1?.16:.42)*(.12+smoothstep(-.5,.8,dot(o3,L)))*smoothstep(ext,1.,r);}
if(vL.w>.5){vec3 Rn=normalize(vec3(sd>.5?.5:-.55,.95,-.5));vec3 n=vec3(dot(Rn,uR),dot(Rn,uU),-dot(Rn,uF));float zr=-(n.x*vQ.x+n.y*vQ.y)/n.z,rr=length(vec3(vQ,zr));float ra=smoothstep(1.32,1.4,rr)*smoothstep(2.28,2.12,rr);if(ra>0.){float bn=(.35+.75*vt(vec3(rr*15.,sd*9.,0.)))*(.5+.6*vt(vec3(rr*41.,1.,0.)));ra*=(1.-.75*smoothstep(.04,.0,abs(rr-1.86)))*bn;
vec3 Pw=uR*vQ.x+uU*vQ.y-uF*zr;float pl=dot(Pw,L);float sh=pl<0.?smoothstep(.85,1.1,length(Pw-L*pl)):1.;vec4 rg=vec4(mix(A,B,.6)*(.16+.75*sh)*ra,ra*.9);c=zr>0.?rg+c*(1.-rg.a):c+rg*(1.-c.a);}}
float un=vK.x;float lm=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(c.rgb,vec3(.82,.86,1.)*min(lm,1.2)*.5,un*.9);float la=dot(add,vec3(.3,.59,.11));add=mix(add,vec3(.82,.86,1.)*min(la,1.)*.35,un*.9);o=vec4(c.rgb+add,c.a)*vK.z;}`);

  const pOver = prog(V + `uniform mat4 uVP;out vec2 vP;void main(){vec2 q=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);vP=q*90.;gl_Position=uVP*vec4(vP.x,0.,vP.y,1.);}`, V + N3 + HEX + `
in vec2 vP;out vec4 o;uniform vec3 uAcc[8];uniform float uT,uShip;uniform vec2 uAt,uSel;uniform float uAim;
void main(){vec2 p=vP/2.,a=hexR(p),l=p-hexC(a),n=vec2(0.),da=n;float pr=-1.;for(int i=0;i<6;i++){float g=float(i)*1.0471976;vec2 m=vec2(cos(g),sin(g));float k=dot(l,m);if(k>pr){pr=k;n=m;da=i==0?vec2(1.,0.):i==1?vec2(0.,1.):i==2?vec2(-1.,1.):i==3?vec2(-1.,0.):i==4?vec2(0.,-1.):vec2(1.,-1.);}}
vec4 st=cell(a),sn=cell(a+da);int id=int(st.a*255.+.5),ni=int(sn.a*255.+.5);float inG=step(.5,float(id)),d=(.8660254-pr)*2.,fw=length(fwidth(vP))*.62;vec3 ac=uAcc[id];float kn=st.r,fr=st.g,pop=st.b;
float m=fogAt(vP);vec3 fp=vec3(vP*.27+vec2(uT*.045,uT*.015),uT*.03);float wq=vt(fp*1.7+9.);float n1=fb(fp+wq*.5),n2=fb(vec3(vP*.72-vec2(uT*.07,0.),uT*.05+3.)+n1*1.5),dn=n1*.62+n2*.38;
m=clamp(m+(dn-.5)*.55*smoothstep(0.,.2,m)*smoothstep(1.2,.6,m),0.,1.);float th=m*(.2+2.3*smoothstep(.38,.66,dn)),al=1.-exp(-th*1.6);float sh=clamp((dn-fb(fp+vec3(.1,.16,.0)+wq*.5)*.62-n2*.38)*5.+.5,0.,1.);
vec3 fc=mix(vec3(.008,.009,.02),vec3(.1,.108,.15),smoothstep(.36,.72,dn)*.45+sh*.6*smoothstep(.3,.62,dn));fc+=ac*.012*inG;al*=.92;
vec3 add=vec3(0.);float lw=max(.028,fw*1.1);float ln=smoothstep(lw+fw,lw,d),gl0=exp(-d*3.2);
if(inG>.5){float nk=ni>0?sn.r:0.,border=1.-min(nk,1.);float sw=exp(-pow(abs((vP.x*.8+vP.y*.6-mod(uT*9.,130.)+65.)*.3),2.));
add+=ac*kn*(.018+gl0*(.07+.2*border)+exp(-d*1.1)*.03+ln*(.3+1.1*border)+sw*(.04+ln*.8));
float uk=(1.-kn)*(1.-fr);add+=vec3(.52,.56,.72)*uk*ln*(.1+sw*.3);
float pu=.5+.5*sin(uT*3.-length(hexC(a))*.8);float ed=step(.42,fract((dot(l,vec2(-n.y,n.x)))*5.+uT*.35));add+=ac*fr*(1.-kn)*(ln*(.35+.9*pu)*ed+gl0*(.02+.07*pu));
add+=mix(ac,vec3(1.),.55)*pop*(ln*2.4+gl0*.8+.07);
if(a==uAt){add+=vec3(1.)*uShip*(ln*.6+exp(-d*5.)*.09);float v=dot(l,vec2(-n.y,n.x)),u=pr-.045*sin(uT*4.);float cv=smoothstep(.03+fw*.5,.03-fw*.3,abs(u-(.715-abs(v)*.95)))*smoothstep(.2,.17,abs(v));if(ni>0)add+=mix(vec3(1.,.8,.36)*(.8+.4*sin(uT*4.)),uAcc[ni]*1.1,step(.5,sn.r))*cv*uShip*(a+da==uSel&&uAim>.5?2.:1.);}
if(a==uSel&&uAim>.5){float v=dot(l,vec2(-n.y,n.x));float ds=step(.5,fract(v*4.+uT*1.6));float in2=smoothstep(lw*1.6+fw,lw*1.6,abs(d-.2));add+=vec3(1.)*(ln*1.1+in2*ds*.9)+ac*(exp(-d*2.2)*.24+.02);al*=.8;}}
else if(ni>0){float nk=sn.r;add+=uAcc[ni]*(nk*(ln*1.2+gl0*.2));}
o=vec4(fc*al+add*(1.-al*.25),al);}`);

  // ---- Textures and buffers ----
  const mk = (tgt, par) => { const t = gl.createTexture(); gl.bindTexture(tgt, t); for (const [k, v] of Object.entries(par)) gl.texParameteri(tgt, gl['TEXTURE_' + k], gl[v]); return t; };
  gl.activeTexture(gl.TEXTURE2); const tN = mk(gl.TEXTURE_3D, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', WRAP_S: 'REPEAT', WRAP_T: 'REPEAT', WRAP_R: 'REPEAT' });
  { const r = G.rng(4242), a = new Uint8Array(32768); for (let i = 0; i < a.length; i++) a[i] = r() * 256; gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 32, 32, 32, 0, gl.RED, gl.UNSIGNED_BYTE, a); }
  const BK = G.isTouch ? 768 : 1280; gl.activeTexture(gl.TEXTURE3); const tB = mk(gl.TEXTURE_2D, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', WRAP_S: 'MIRRORED_REPEAT', WRAP_T: 'MIRRORED_REPEAT' }); gl.texImage2D(gl.TEXTURE_2D, 0, CF, BK, BK, 0, gl.RGBA, CT, null);
  let baked = false; // paint the galaxy once, after the title is up or on first use
  function warm() { if (baked) return; baked = true; [pBack, pBody, pOver].forEach(p => p.u); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tB, 0); gl.viewport(0, 0, BK, BK); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(pBake.p); gl.uniform3fv(pBake.u.uPal, G.BIOMES.flatMap(b => b.neb.flatMap(c => [c[0], c[1], c[2]]))); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteFramebuffer(f); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  gl.activeTexture(gl.TEXTURE4); const tS = mk(gl.TEXTURE_2D, { MIN_FILTER: 'NEAREST', MAG_FILTER: 'NEAREST', WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE' }), st = new Uint8Array(324); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 9, 9, 0, gl.RGBA, gl.UNSIGNED_BYTE, st);
  const FN = 128; gl.activeTexture(gl.TEXTURE5); const tF = mk(gl.TEXTURE_2D, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE' }), fa = new Uint8Array(FN * FN); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, FN, FN, 0, gl.RED, gl.UNSIGNED_BYTE, fa); gl.activeTexture(gl.TEXTURE0);
  // Fog mask: each texel blends its hex with the neighbour across the nearest edge. Slots 61+ are the empty space beyond the galaxy.
  const hexAt = (x, z) => { let q = x / Math.sqrt(3) - z / 3, r = 2 / 3 * z, s = -q - r, rq = Math.round(q), rr = Math.round(r), rs = Math.round(s); const a = abs(rq - q), b = abs(rr - r), c = abs(rs - s); if (a > b && a > c) rq = -rr - rs; else if (b > c) rr = -rq - rs; return [rq + 0, rr + 0]; };
  const IDX = {}; G.SECTORS.forEach((s, i) => IDX[s.key] = i); const FV = new Float32Array(70), OUT = [.7, .42, .2, .07, 0, 0, 0, 0, 0];
  const slot = (q, r) => { const i = IDX[q + ',' + r]; return i !== undefined ? i : 61 + min(8, max(abs(q), abs(r), abs(q + r)) - 5); };
  const fA = new Uint8Array(FN * FN), fB = new Uint8Array(FN * FN), fW = new Float32Array(FN * FN);
  for (let i = 0; i < FN * FN; i++) {
    const x = ((i % FN + .5) / FN * 40 - 20) / S, z = ((Math.floor(i / FN) + .5) / FN * 40 - 20) / S, [q, r] = hexAt(x, z), lx = x - Math.sqrt(3) * (q + r / 2), lz = z - 1.5 * r; let pr = -1, k = 0; for (let j = 0; j < 6; j++) { const v = lx * cos(j * PI / 3) + lz * sin(j * PI / 3); if (v > pr) { pr = v; k = j; } }
    fA[i] = slot(q, r); fB[i] = slot(q + G.DIRS[k][0], r + G.DIRS[k][1]); fW[i] = .5 * (1 - G.smooth(0, .8, (.866 - pr) * S));
  }

  const BN = 160, ba = new Float32Array(BN * 20), bv = gl.createVertexArray(), bb = gl.createBuffer(); gl.bindVertexArray(bv);
  { const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindBuffer(gl.ARRAY_BUFFER, bb); for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(1 + i, 1); } }
  gl.bindVertexArray(null);

  // ---- Per-frame state from the map: tile = { known, front, fog, pop } per sector ----
  const ACC = new Float32Array(24); G.BIOMES.forEach((b, i) => ACC.set(b.cAcc.slice(0, 3), (i + 1) * 3)); ACC.set([.4, .55, .85], 21);
  const REG = {}; G.SECTORS.forEach(s => REG[s.key] = s.home ? 7 : G.BIOMES.indexOf(s.biome) + 1);
  const V4 = new Float32Array(24); STAR.forEach((s, i) => V4.set([s.x, s.z, 0, 0], i * 4));
  let tile = {}, at = SC['0,0'], sel = at, aim = 0, shipA = 1;
  const b8 = v => v <= 0 ? 0 : v >= 1 ? 255 : v * 255 | 0;
  function sync(t, a, s, o) {
    tile = t; at = a; sel = s; aim = o.aim; shipA = o.ship; let ch = false, unk = 0; for (const s2 of G.SECTORS) unk += t[s2.key].fog; unk = min(1, unk / 30); OUT.forEach((v, i) => { if (abs(FV[61 + i] - v * unk) > .004) { FV[61 + i] = v * unk; ch = true; } });
    for (const s2 of G.SECTORS) { const e = t[s2.key], i = ((s2.r + 4) * 9 + s2.q + 4) * 4; st[i] = b8(e.known); st[i + 1] = b8(e.front); st[i + 2] = b8(e.pop); st[i + 3] = REG[s2.key]; const k = IDX[s2.key]; if (abs(FV[k] - e.fog) > .002) { FV[k] = e.fog; ch = true; } }
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tS); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 9, 9, gl.RGBA, gl.UNSIGNED_BYTE, st);
    if (ch) { for (let i = 0; i < FN * FN; i++) { const p = FV[fA[i]]; fa[i] = b8(p + (FV[fB[i]] - p) * fW[i]); } gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tF); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FN, FN, gl.RED, gl.UNSIGNED_BYTE, fa); }
    gl.activeTexture(gl.TEXTURE0);
  }
  const bind = u => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, tN); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tB); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tS); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tF); gl.activeTexture(gl.TEXTURE0); for (const [n, i] of [['uN', 2], ['uBk', 3], ['uSt', 4], ['uFog', 5]]) if (u[n]) gl.uniform1i(u[n], i); };

  let lay = null; const pLay = prog(FSQ, V + 'in vec2 vUv;out vec4 o;uniform sampler2D uL;void main(){o=texture(uL,vUv);}');
  // Called by the renderer in place of the flight backdrop.
  function back(C, t, W, H) {
    let u = pBack.u; gl.useProgram(pBack.p); bind(u); const th = Math.tan(C.fov / 2);
    gl.uniform3fv(u.uEye, C.eye); gl.uniform3fv(u.uR, C.R); gl.uniform3fv(u.uU, C.U); gl.uniform3fv(u.uF, C.F); gl.uniform2f(u.uTan, th * C.asp, th); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uT, t); gl.uniform4fv(u.uStar, V4); gl.uniform3fv(u.uAcc, ACC);
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (const b of bodies) if (b.moon) { const m = b.moon, a = t * m.v + m.p; b.x = m.x + cos(a) * m.d; b.z = m.z + sin(a) * m.d * .8; b.y = -.7 + sin(a) * m.y - sin(a) * m.d * .28; b.o = m.z + sin(a) * .05; } else b.o = b.z;
    bodies.sort((p, q) => p.o - q.o); let n = 0;
    for (const b of bodies) { const e = tile[b.s.key], un = e ? G.clamp(e.fog * 1.1 - .08) : 0; ba.set([b.x, b.y, b.z, b.r * (1 + (e ? e.pop : 0) * .12), b.a[0], b.a[1], b.a[2], b.type, b.b[0], b.b[1], b.b[2], b.seed, b.l[0], b.l[1], b.l[2], b.ring, un, b.spin, 1, b.ext], n++ * 20); }
    const ps = G.gl.env.ps, f0 = ps < 1 ? gl.getParameter(gl.FRAMEBUFFER_BINDING) : null; // planets drawn smaller when the GPU is short of time, on a layer of their own
    if (ps < 1) { const w = Math.max(2, Math.round(W * ps)), h = Math.max(2, Math.round(H * ps)); if (!lay || lay.w !== w || lay.h !== h) { if (lay) { gl.deleteFramebuffer(lay.f); gl.deleteTexture(lay.t); } lay = tex(w, h); } gl.bindFramebuffer(gl.FRAMEBUFFER, lay.f); gl.viewport(0, 0, w, h); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); }
    u = pBody.u; gl.useProgram(pBody.p); bind(u); gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform3fv(u.uR, C.R); gl.uniform3fv(u.uU, C.U); gl.uniform3fv(u.uF, C.F); gl.uniform1f(u.uT, t % 2000);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(bv); gl.bindBuffer(gl.ARRAY_BUFFER, bb); gl.bufferData(gl.ARRAY_BUFFER, ba.subarray(0, n * 20), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    if (ps < 1) { gl.bindFramebuffer(gl.FRAMEBUFFER, f0); gl.viewport(0, 0, W, H); gl.useProgram(pLay.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lay.t); gl.uniform1i(pLay.u.uL, 0); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND);
  }
  // Called after opaque meshes, with depth testing on, so the ship and beacons stand above the grid.
  function over(C, t) {
    const u = pOver.u; gl.useProgram(pOver.p); bind(u); gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform1f(u.uT, t % 2000); gl.uniform3fv(u.uAcc, ACC); gl.uniform2f(u.uAt, at.q, at.r); gl.uniform2f(u.uSel, sel.q, sel.r); gl.uniform1f(u.uAim, aim); gl.uniform1f(u.uShip, shipA);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return { warm, sync, back, over, fields, ringRocks, STAR, hexAt, flat: true };
})();
