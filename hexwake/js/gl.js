'use strict';
// WebGL2 renderer: nebula backdrop, hex-grid floor, instanced meshes, additive billboards, HDR bloom, post FX.
G.gl = (() => {
  const cv = G.$('gl');
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { document.body.classList.add('nogl'); return null; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 600); });
  const HDR = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const CF = HDR ? gl.RGBA16F : gl.RGBA8, CT = HDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

  const V = '#version 300 es\nprecision highp float;precision highp int;\n';
  const NOISE = `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float sq(float x){return x*x;}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
  const FSQ = V + 'out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';

  // Programs compile in the background; nothing is queried (which would block) until a program is first used.
  gl.getExtension('KHR_parallel_shader_compile');
  const prog = (vs, fs) => {
    const p = gl.createProgram(), hs = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const h = gl.createShader(t); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); return h; });
    gl.linkProgram(p); let u = null;
    return {
      p, get u() {
        if (u) return u; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + hs.map(h => gl.getShaderInfoLog(h)).join(' '));
        u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm.replace('[0]', '')] = gl.getUniformLocation(p, nm); } return u;
      },
    };
  };

  const pNeb = prog(FSQ, V + NOISE + `
in vec2 vUv;out vec4 o;uniform vec3 uA,uB,uC,uD;uniform float uSeed,uBand;
void main(){float ph=(vUv.x-.5)*6.28318,th=(vUv.y-.5)*3.14159;vec3 d=vec3(sin(ph)*cos(th),sin(th),-cos(ph)*cos(th));
vec3 p=d*1.7+uSeed;vec3 w=vec3(fbm(p),fbm(p+5.2),fbm(p+9.7));float f=fbm(p+w*2.2),g=fbm(p*1.7-w*1.6+3.),k=fbm(p*4.+w*3.);
vec3 c=mix(uA,uB,smoothstep(.34,.78,f));c+=uC*pow(smoothstep(.38,.8,g),2.)*1.1;c+=uD*pow(smoothstep(.5,.95,k*f*2.1),3.)*.8;
float b=exp(-sq((d.y-.1+(f-.5)*.4)*2.4));c*=mix(1.,.28+b*1.35,uBand);c*=.75+.5*vn(p*9.);o=vec4(c,1.);}`);

  const pBg = prog(FSQ, V + NOISE + `
in vec2 vUv;out vec4 o;uniform vec3 uCR,uCU,uCF,uSun,uLit,uSunC,uPlC,uPlD,uRn;uniform vec2 uTan,uSh;uniform sampler2D uNeb;uniform vec4 uPl;uniform float uT,uI,uRing;
float stars(vec3 d,float k,float th){vec3 p=d*k,i=floor(p),f=fract(p)-.5;vec3 h=h33(i);float r=length(f-(h-.5)*.6);return step(th,h.x)*smoothstep(.16,.0,r)*(.5+.5*sin(uT*(1.+h.y*3.)+h.z*40.));}
void main(){vec2 q=vUv*2.-1.-uSh;vec3 d=normalize(uCF+uCR*q.x*uTan.x+uCU*q.y*uTan.y);
vec2 uv=vec2(atan(d.x,-d.z)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5);
vec3 c=texture(uNeb,uv).rgb*uI;float st=stars(d,46.,.72)*1.2+stars(d,90.,.8)*.8+stars(d,24.,.9)*2.5;c+=st*vec3(.9,.95,1.1);
float sd=max(dot(d,uSun),0.);vec3 sun=uSunC*(pow(sd,4500.)*6.+pow(sd,120.)*.28+pow(sd,10.)*.06);float tS=1e9;
if(uPl.w>0.){vec3 C=uPl.xyz;float R=uPl.w,b=dot(d,C),d2=1.-b*b;
if(b>0.){float hal=exp(-max(0.,sqrt(d2)-R)/(R*.14));float lit=.35+.65*smoothstep(-.4,.7,dot(normalize(d*b-C+1e-4),uLit));c+=uPlD*hal*.16*lit*step(R*R,d2);
if(d2<R*R){float th=sqrt(R*R-d2);tS=b-th;vec3 n=(d*tS-C)/R;float bands=fbm(vec3(n.y*6.+fbm(n*3.)*1.6,n.x*.6,n.z*.6)+uPl.xyz*9.);vec3 s=mix(uPlC*.35,uPlC,smoothstep(.25,.75,bands));s=mix(s,uPlD,smoothstep(.55,.8,bands)*.5);
float df=max(0.,dot(n,uLit));float rim=pow(clamp(1.-dot(n,-d),0.,1.),3.);c=s*(df*1.9+.03)+uPlD*rim*(.1+df*1.2);sun*=0.;}}
if(uRing>0.){float t=dot(C,uRn)/dot(d,uRn);if(t>0.&&t<tS){float rr=length(d*t-C)/R;if(rr>1.35&&rr<2.35){float bn=vn(vec3(rr*22.,0.,0.))*vn(vec3(rr*7.,3.,0.));float a=bn*smoothstep(1.35,1.45,rr)*smoothstep(2.35,2.1,rr);c=mix(c,uPlD*.55,a*.85);}}}}
o=vec4(c+sun,1.);}`);

  const pFloor = prog(V + `uniform mat4 uVP;uniform float uY;out vec2 vP;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vP=vec2(-60.+q.x*120.,24.-q.y*300.);gl_Position=uVP*vec4(vP.x,uY,vP.y,1.);}`, V + NOISE + `
in vec2 vP;out vec4 o;uniform float uScroll,uW,uT,uX,uI;uniform vec3 uFC;uniform vec4 uRip[8];uniform vec3 uRipC[8];
vec4 hexC(vec2 p){vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+.5);}
void main(){if(vP.y<-240.||vP.x>60.)discard;vec2 p=vec2(vP.x,uScroll-vP.y);vec4 h=hexC(p/3.4);vec2 a=abs(h.xy);float e=max(dot(a,vec2(.5,.8660254)),a.x);float fw=fwidth(e);
float ln=smoothstep(.5-.03-fw*1.5,.5-.01,e)*smoothstep(.55,.08,fw);float far=exp(min(0.,vP.y)*.013);float inside=smoothstep(uW+10.,uW,abs(vP.x));
float near=exp(-length(vec2(vP.x-uX,vP.y*.8))*.14);float hs=h12(h.zw*1.7+3.);float tw=pow(max(0.,sin(uT*1.3+hs*60.)),16.)*step(.6,hs);
vec3 c=uFC*(ln*(.13+near*1.1)+tw*.14*smoothstep(.5,.1,e)*smoothstep(.5,.1,fw))*inside;
for(int i=0;i<8;i++){if(uRip[i].w<=0.)continue;float ag=uRip[i].z;float dd=length(p-uRip[i].xy);float w=exp(-sq((dd-ag*46.)/(1.4+ag*5.)))*uRip[i].w*max(0.,1.-ag);c+=uRipC[i]*w*(ln*2.4+.1)*inside;}
float b=abs(abs(vP.x)-uW);float bw=fwidth(vP.x);c+=uFC*(exp(-b*b*(5./(1.+bw*8.)))*(.55+.6*step(.5,fract(p.y*.06)))*.9+exp(-b*.7)*.12);
o=vec4(c*far*uI,1.);}`);

  const pMesh = prog(V + `
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aM;layout(location=3)in vec4 iA;layout(location=4)in vec4 iQ;layout(location=5)in vec4 iS;layout(location=6)in vec4 iC;
uniform mat4 uVP;uniform vec2 uMir;out vec3 vW,vN,vL,vAc,vC;out float vF,vE;flat out float vM;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vW=iA.xyz+qr(iQ,aP*iS.xyz);vN=qr(iQ,aN/max(iS.xyz,vec3(1e-4)));vL=aP;vM=aM;vF=iA.w;vC=iC.rgb;vE=iC.a;float p=iS.w;vAc=vec3(floor(p/65536.),floor(mod(p,65536.)/256.),mod(p,256.))/255.;vec3 w=vW;if(uMir.x>.5)w.y=2.*uMir.y-w.y;gl_Position=uVP*vec4(w,1.);}`, V + NOISE + `
in vec3 vW,vN,vL,vAc,vC;in float vF,vE;flat in float vM;out vec4 o;uniform vec3 uEye,uSun,uSunC,uAmb,uRim,uFog;uniform float uFogD,uT;
void main(){vec3 N=normalize(vN),Vw=normalize(uEye-vW);if(dot(N,Vw)<0.)N=-N;float df=max(dot(N,uSun),0.),he=.5+.5*N.y,fr=pow(clamp(1.-dot(N,Vw),0.,1.),3.);vec3 H=normalize(uSun+Vw);float sp=pow(max(dot(N,H),0.),40.);
vec3 lt=uAmb*(.35+he*.9)+uSunC*df*1.25;vec3 c;
if(vM>3.5){float n=vn(vL*3.+7.);c=vC*(.5+.8*n)*lt+uRim*fr*.35;float v=abs(vn(vL*2.6+3.)-.5);c+=vAc*vE*(smoothstep(.07,.0,v)*(1.6+.5*sin(uT*5.+vL.x*4.))+fr*.25);}
else if(vM>2.5){c=vAc*.12+uSunC*sp*2.+mix(vec3(.02,.03,.05),uRim,fr)*1.3;}
else if(vM>1.5){c=vC*.16*lt+vec3(.02)+uRim*fr*.4+uSunC*sp*.3;}
else if(vM>.5){c=vAc*(.35+vE*1.7);}
else{c=vC*lt+uSunC*sp*.7+uRim*fr*.5+vAc*vE*(.22+fr*1.1);}
c=mix(c,vec3(1.8),vF);float f=1.-exp(-pow(length(uEye-vW)*uFogD,2.));o=vec4(mix(c,uFog,f),1.);}`);

  const pBB = prog(V + `
layout(location=0)in vec2 aQ;layout(location=1)in vec4 iP;layout(location=2)in vec4 iC;layout(location=3)in vec4 iD;layout(location=4)in vec4 iT;
uniform mat4 uVP;uniform vec2 uMir;uniform vec3 uR,uU,uEye;out vec2 vQ;out vec4 vC;flat out vec4 vT;out float vDs;
void main(){vec3 w;float c=cos(iT.y),s=sin(iT.y);vec2 q=mat2(c,s,-s,c)*aQ;
if(iD.w>0.){vec3 d=iD.xyz;vec3 sd=cross(d,uEye-iP.xyz);sd/=max(length(sd),1e-4);w=iP.xyz+sd*aQ.x*iP.w+d*aQ.y*iD.w;}
else if(iT.w>1.5)w=iP.xyz+vec3(q.x,q.y,0.)*iP.w;else if(iT.w>.5)w=iP.xyz+vec3(q.x,0.,q.y)*iP.w;else w=iP.xyz+(uR*q.x+uU*q.y)*iP.w;
vQ=aQ;vC=iC;vT=iT;vDs=length(uEye-w);if(uMir.x>.5)w.y=2.*uMir.y-w.y;gl_Position=uVP*vec4(w,1.);}`, V + NOISE + `
in vec2 vQ;in vec4 vC;flat in vec4 vT;in float vDs;out vec4 o;uniform float uT,uFogD;
float sdStar(vec2 p,float r,float rf){const vec2 k1=vec2(.809017,-.587785);const vec2 k2=vec2(-.809017,-.587785);p.x=abs(p.x);p-=2.*max(dot(k1,p),0.)*k1;p-=2.*max(dot(k2,p),0.)*k2;p.x=abs(p.x);p.y-=r;vec2 ba=rf*vec2(.587785,.809017)-vec2(0.,1.);float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);}
void main(){float r=length(vQ),a=0.;int t=int(vT.x+.5);
if(t==0){float k=max(0.,1.-r);a=k*k*k*.8+exp(-r*r*24.)*1.1*smoothstep(1.,.7,r);}
else if(t==1){float th=vT.z,d=abs(r-(1.-th*1.6));a=smoothstep(th,0.,d);a*=a;}
else if(t==2){float tp=mix(1.,smoothstep(-1.,1.,vQ.y),vT.z);a=exp(-vQ.x*vQ.x*8.)*(1.-vQ.y*vQ.y)*tp*(1.-vQ.x*vQ.x);}
else if(t==3){vec2 q=abs(vQ);float f=max(0.,1.-r);a=f*f*(.012/(q.x*q.y*7.+.012))+exp(-r*r*30.);}
else if(t==4){vec2 q=abs(vQ);float e=max(dot(q,vec2(.8660254,.5)),q.y);float l=smoothstep(.1,0.,abs(e-.82));a=l*l+vT.z*smoothstep(.84,.6,e);}
else if(t==5){float n=fbm(vec3(vQ*1.8,vT.z+uT*.4));a=max(0.,1.-r)*smoothstep(.25,.75,n)*1.2;}
else if(t==6){float d=sdStar(vQ,.82,.45);a=smoothstep(.03,-.03,d)*(.75+.6*(1.-r))+exp(-max(d,0.)*9.)*.28*smoothstep(1.,.8,r);}
else if(t==7){float an=atan(vQ.y,vQ.x),lr=log(max(r,.02));float n=fbm(vec3(cos(an)*1.5,sin(an)*1.5,lr*2.-uT*1.6))*1.3+.35*sin(an*6.+lr*7.-uT*5.);a=smoothstep(.25,1.15,n)*smoothstep(1.,.8,r)*1.3+exp(-r*r*9.)*1.2;}
float fg=exp(-pow(vDs*uFogD*.75,2.));o=vec4(vC.rgb*vC.a*a*fg,1.);}`);

  const pDown = prog(FSQ, V + `in vec2 vUv;out vec4 o;uniform sampler2D uS;uniform vec2 uPx;uniform float uFirst;
vec3 s(float x,float y){return min(texture(uS,vUv+uPx*vec2(x,y)).rgb,vec3(24.));}float lum(vec3 c){return dot(c,vec3(.3,.6,.1));}
void main(){vec3 a=s(-2.,-2.),b=s(0.,-2.),c=s(2.,-2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,2.),h=s(0.,2.),i=s(2.,2.),j=s(-1.,-1.),k=s(1.,-1.),l=s(-1.,1.),m=s(1.,1.);
vec3 r=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;if(uFirst>.5){float L=lum(r);r*=smoothstep(.35,1.4,L)/(1.+L*.06);}o=vec4(r,1.);}`);
  const pUp = prog(FSQ, V + `in vec2 vUv;out vec4 o;uniform sampler2D uS;uniform vec2 uPx;uniform float uK;vec3 s(float x,float y){return texture(uS,vUv+uPx*vec2(x,y)).rgb;}
void main(){o=vec4((s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.*uK,1.);}`);

  const pOut = prog(FSQ, V + NOISE + `
in vec2 vUv;out vec4 o;uniform sampler2D uS,uB;uniform vec4 uLens[4],uShock[6],uFlash;uniform vec2 uRes;uniform float uCA,uRad,uVig,uT,uSat,uFade,uBloom,uExp;uniform vec2 uCtr;
vec3 tm(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 uv=vUv,as=vec2(uRes.x/uRes.y,1.);float dark=1.;
for(int i=0;i<4;i++){if(uLens[i].w==0.)continue;vec2 d=(uv-uLens[i].xy)*as;float l=length(d),R=uLens[i].z;if(l<R*4.){float k=uLens[i].w*R*R/(l*l+R*R*.12);uv-=normalize(d+1e-5)/as*k*.25*smoothstep(R*4.,R,l);dark*=smoothstep(R*.42,R*.6,l);}}
for(int i=0;i<6;i++){if(uShock[i].w<=0.)continue;vec2 d=(vUv-uShock[i].xy)*as;float l=length(d),w=(l-uShock[i].z)/.055;uv-=normalize(d+1e-5)/as*exp(-w*w)*w*uShock[i].w*.035;}
vec2 cd=uv-uCtr;float ca=uCA*(.4+dot(cd,cd)*2.2);vec3 c;
if(uRad>.004){vec3 s=vec3(0.);float jt=h12(gl_FragCoord.xy);for(int i=0;i<7;i++){float k=1.-uRad*(float(i)+jt)/7.*smoothstep(.22,.95,length(cd*as));vec2 p=uCtr+cd*k;s+=vec3(texture(uS,p+cd*ca).r,texture(uS,p).g,texture(uS,p-cd*ca).b);}c=s/7.;}
else c=vec3(texture(uS,uv+cd*ca).r,texture(uS,uv).g,texture(uS,uv-cd*ca).b);
c*=dark;c+=texture(uB,uv).rgb*uBloom;c*=uExp;float g=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(g),c,uSat),0.);c=tm(c);
vec2 v=vUv-.5;c*=1.-uVig*smoothstep(.25,.95,dot(v,v)*2.4);c+=uFlash.rgb*uFlash.a;c*=1.-uFade;c=pow(c,vec3(1./2.2));c+=(h12(gl_FragCoord.xy+fract(uT)*91.)-.5)*.018;o=vec4(c,1.);}`);

  // ---- buffers ----
  const empty = gl.createVertexArray();
  const attr = (loc, n, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(loc, 1); };
  const meshes = {};
  for (const [name, data] of Object.entries(G.buildMeshes())) {
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    attr(0, 3, 28, 0); attr(1, 3, 28, 12); attr(2, 1, 28, 24);
    gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (let i = 0; i < 4; i++) attr(3 + i, 4, 64, i * 16, 1);
    meshes[name] = { vao, ib, count: data.length / 7, a: new Float32Array(64 * 16), n: 0 };
  }
  const BBMAX = 7000, bb = { vao: gl.createVertexArray(), ib: gl.createBuffer(), a: new Float32Array(BBMAX * 16), n: 0 };
  gl.bindVertexArray(bb.vao);
  { const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); attr(0, 2, 8, 0); gl.bindBuffer(gl.ARRAY_BUFFER, bb.ib); for (let i = 0; i < 4; i++) attr(1 + i, 4, 64, i * 16, 1); }
  gl.bindVertexArray(null);

  // ---- targets ----
  const tex = (w, h, wrapS = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, CF, w, h, 0, gl.RGBA, CT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrapS], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const neb = tex(G.isTouch ? 1024 : 2048, G.isTouch ? 512 : 1024, gl.REPEAT);
  let W = 0, H = 0, scene, ms, mips = [], rbs = [];
  let scale = 1, slow = 0, lastQ = null, at = 0, lastAA = null; const scales = [1, 1]; // the garage finds its own resolution, apart from flight
  const quality = () => { const q = G.save.set.quality; return q === 'auto' ? (G.isTouch ? 'med' : 'high') : q; };
  function resize() {
    const q = quality(), k = env.view && env.view.fine ? 1 : 0, aa = q === 'high' && !(env.view && env.view.flat); if (k !== at) { scales[at] = scale; scale = scales[k]; at = k; slow = 0; } if (q !== lastQ) { scale = scales[0] = scales[1] = 1; slow = 0; lastQ = q; W = 0; } if (aa !== lastAA) { lastAA = aa; W = 0; }
    const dpr = Math.min(devicePixelRatio || 1, { low: 1, med: k ? 2 : 1.5, high: 2 }[q]) * scale * (q === 'low' ? .75 : 1);
    const w = Math.max(2, Math.round(innerWidth * dpr)), h = Math.max(2, Math.round(innerHeight * dpr));
    if (w === W && h === H) return;
    W = cv.width = w; H = cv.height = h;
    for (const x of [scene, ms, ...mips]) if (x) { gl.deleteFramebuffer(x.f); if (x.t) gl.deleteTexture(x.t); }
    rbs.forEach(r => gl.deleteRenderbuffer(r)); rbs = []; ms = null; mips = [];
    scene = tex(W, H);
    const rb = (fmt, s, at) => { const r = gl.createRenderbuffer(); rbs.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fmt, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); };
    if (aa) {
      const s = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); ms = { f: gl.createFramebuffer() };
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); rb(CF, s, gl.COLOR_ATTACHMENT0); rb(gl.DEPTH_COMPONENT24, s, gl.DEPTH_ATTACHMENT);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(ms.f); ms = null; }
    }
    if (!ms) { gl.bindFramebuffer(gl.FRAMEBUFFER, scene.f); rb(gl.DEPTH_COMPONENT24, 0, gl.DEPTH_ATTACHMENT); }
    let mw = W, mh = H; for (let i = 0; i < 6; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); mips.push(tex(mw, mh)); }
  }

  // ---- Resolution that follows the GPU ----
  // Where the browser can time the GPU (desktop Chrome and Edge): the scene is drawn as sharp as the GPU can manage at a steady pace, stepping down
  // when it falls behind and back up when it has room. Elsewhere: a step down when frames stay slow, and a careful step up again after a long quiet spell.
  const TQ = gl.getExtension('EXT_disjoint_timer_query_webgl2'), clock = { q: [], open: null, ms: 0, n: 0,
    begin() { if (!TQ || this.open || this.q.length > 4) return; this.open = gl.createQuery(); gl.beginQuery(TQ.TIME_ELAPSED_EXT, this.open); },
    end() { if (this.open) { gl.endQuery(TQ.TIME_ELAPSED_EXT); this.q.push(this.open); this.open = null; } if (!this.q.length) return; const qq = this.q[0]; if (!gl.getQueryParameter(qq, gl.QUERY_RESULT_AVAILABLE)) return; this.q.shift(); const ok = !gl.getParameter(TQ.GPU_DISJOINT_EXT), v = gl.getQueryParameter(qq, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(qq); if (ok && v > 0 && v < 200) { this.ms = this.n ? this.ms + (v - this.ms) * .08 : v; this.n++; } } };
  let calm = 0, tried = 0;
  function fit(dt) {
    const now = performance.now(), flat = !!(env.view && env.view.flat), to = s => G.clamp(Math.round(s * 20) / 20, .5, 1);
    const set = (s, p) => { if (s !== scale) { scale = s; W = 0; } env.ps = p; calm = now; clock.n = 0; slow = 0; return true; };
    // Lighter: the chart's planets first (they cost the most and lose the least drawn smaller), then the whole scene. Sharper again the other way round.
    const lighter = (f, far) => flat && env.ps > .5 ? set(scale, far || env.ps < .75 ? .5 : .7) : scale > .5 && set(to(scale * f), env.ps);
    const sharper = f => scale < 1 ? set(to(scale * f), env.ps) : env.ps < 1 && set(scale, env.ps < .6 ? .7 : 1);
    if (TQ) { if (clock.n < 30 || now - calm < 1500) return; const g = clock.ms; // GPU milliseconds a frame, smoothed
      if (g > 13.5) lighter(Math.max(.8, Math.sqrt(11 / g)), g > 20); else if (g < 8) sharper(Math.min(1.15, Math.sqrt(10 / g))); return; }
    if (dt > .022 && dt < .2) slow += dt; else slow = Math.max(0, slow - dt * .5);
    if (slow > 2.5) { lighter(.85); tried = now; } else if (slow === 0 && now - calm > 20000 && now - tried > 60000) sharper(1.12);
  }

  // ---- environment ----
  const env = { ps: 1, sun: [.3, .35, -.88], lit: [-.53, .68, .5], sunC: [1, 1, 1], amb: [.2, .2, .3], rim: [.5, .5, .8], fog: [0, 0, 0], fogD: .006, floor: [1, 1, 1], floorI: 1, floorY: -2.6, W: 13, scroll: 0, shipX: 0, bgI: 1, pl: [0, 0, 0, 0], plC: [1, 1, 1], plD: [1, 1, 1], ring: 0, rn: [0, 1, 0], room: 0, view: null };
  const post = { ca: 0, radial: 0, vig: .55, flash: [1, 1, 1, 0], fade: 0, sat: 1.12, bloom: .62, exp: 1.05, lens: [], shocks: [], ripples: [], ctr: [.5, .5] };
  function sky(colors, seed, band = 1) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, neb.f); gl.viewport(0, 0, neb.w, neb.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(pNeb.p); ['uA', 'uB', 'uC', 'uD'].forEach((n, i) => gl.uniform3fv(pNeb.u[n], colors[i])); gl.uniform1f(pNeb.u.uSeed, seed % 97 + .37); gl.uniform1f(pNeb.u.uBand, band);
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---- batching ----
  function mesh(name, x, y, z, q, sx, sy, sz, c, acc, em = 0, fl = 0) {
    const b = meshes[name]; if (b.n * 16 >= b.a.length) { const a = new Float32Array(b.a.length * 2); a.set(b.a); b.a = a; }
    const a = b.a, i = b.n++ * 16;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = fl; a[i + 4] = q[0]; a[i + 5] = q[1]; a[i + 6] = q[2]; a[i + 7] = q[3];
    a[i + 8] = sx; a[i + 9] = sy; a[i + 10] = sz; a[i + 11] = acc.p === undefined ? G.pack(acc) : acc.p; a[i + 12] = c[0]; a[i + 13] = c[1]; a[i + 14] = c[2]; a[i + 15] = em;
  }
  // type: 0 glow 1 ring 2 streak 3 flare 4 hex 5 puff 6 star 7 portal. flat: 0 billboard, 1 XZ plane, 2 XY plane
  function spr(type, x, y, z, size, c, al, rot = 0, p1 = 0, flat = 0, dx = 0, dy = 0, dz = 0, st = 0) {
    if (bb.n >= BBMAX || al <= .002) return;
    const a = bb.a, i = bb.n++ * 16;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = size; a[i + 4] = c[0]; a[i + 5] = c[1]; a[i + 6] = c[2]; a[i + 7] = al;
    a[i + 8] = dx; a[i + 9] = dy; a[i + 10] = dz; a[i + 11] = st; a[i + 12] = type; a[i + 13] = rot; a[i + 14] = p1; a[i + 15] = flat;
  }
  // Streak between two points (lasers, lightning, links)
  function line(x0, y0, z0, x1, y1, z1, w, c, al, taper = 0) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz) || 1;
    spr(2, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, c, al, 0, taper, 0, dx / l, dy / l, dz / l, l / 2);
  }

  const v4 = (arr, n) => { const f = new Float32Array(n * 4); arr.slice(-n).forEach((v, i) => f.set(v, i * 4)); return f; };
  function frame(t, dt) {
    resize(); clock.begin();
    const C = G.cam; C.asp = innerWidth / innerHeight; C.update();
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms ? ms.f : scene.f); gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    let u = pBg.u; const vw = env.view; if (vw && vw.back) vw.back(C, t, W, H); else { gl.useProgram(pBg.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, neb.t);
    const th = Math.tan(C.fov / 2);
    gl.uniform1i(u.uNeb, 0); gl.uniform3fv(u.uCR, C.R); gl.uniform3fv(u.uCU, C.U); gl.uniform3fv(u.uCF, C.F); gl.uniform2f(u.uTan, th * C.asp, th); gl.uniform2fv(u.uSh, C.shift);
    gl.uniform3fv(u.uSun, env.sun); gl.uniform3fv(u.uLit, env.lit); gl.uniform3fv(u.uSunC, env.sunC); gl.uniform4fv(u.uPl, env.pl); gl.uniform3fv(u.uPlC, env.plC); gl.uniform3fv(u.uPlD, env.plD); gl.uniform3fv(u.uRn, env.rn); gl.uniform1f(u.uRing, env.ring); gl.uniform1f(u.uT, t); gl.uniform1f(u.uI, env.bgI);
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (vw && vw.room) vw.room(C, t);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    for (const k in meshes) { const b = meshes[k]; if (b.n) { gl.bindBuffer(gl.ARRAY_BUFFER, b.ib); gl.bufferData(gl.ARRAY_BUFFER, b.a.subarray(0, b.n * 16), gl.DYNAMIC_DRAW); } }
    if (bb.n) { gl.bindBuffer(gl.ARRAY_BUFFER, bb.ib); gl.bufferData(gl.ARRAY_BUFFER, bb.a.subarray(0, bb.n * 16), gl.DYNAMIC_DRAW); }
    const eye = m => gl.uniform3f(u.uEye, C.eye[0], m === null ? C.eye[1] : 2 * m - C.eye[1], C.eye[2]), mir = m => gl.uniform2f(u.uMir, m === null ? 0 : 1, m || 0); // m = height of the mirror being drawn into, or null
    const solids = m => {
      u = pMesh.u; gl.useProgram(pMesh.p); gl.uniformMatrix4fv(u.uVP, false, C.vp); eye(m); mir(m); gl.uniform3fv(u.uSun, env.lit); gl.uniform3fv(u.uSunC, env.sunC); gl.uniform3fv(u.uAmb, env.amb); gl.uniform3fv(u.uRim, env.rim); gl.uniform3fv(u.uFog, env.fog); gl.uniform1f(u.uFogD, env.fogD); gl.uniform1f(u.uT, t);
      for (const k in meshes) { const b = meshes[k]; if (!b.n) continue; gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, b.count, b.n); }
      G.hull.draw(C, t, m);
    };
    const glows = m => {
      if (!bb.n) return; u = pBB.u; gl.useProgram(pBB.p); gl.uniformMatrix4fv(u.uVP, false, C.vp); mir(m); gl.uniform3fv(u.uR, C.R); gl.uniform3fv(u.uU, C.U); eye(m); gl.uniform1f(u.uT, t); gl.uniform1f(u.uFogD, env.fogD);
      gl.bindVertexArray(bb.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, bb.n);
    };
    if (vw && vw.floor) { solids(vw.mirror); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); glows(vw.mirror); gl.depthMask(true); vw.floor(C, t); gl.disable(gl.BLEND); } // reflections under a polished floor
    solids(null); gl.depthMask(false); gl.enable(gl.BLEND); if (vw && vw.over) vw.over(C, t); gl.blendFunc(gl.ONE, gl.ONE); G.hull.holo(C, t);
    if (env.floorI > 0) {
      u = pFloor.u; gl.useProgram(pFloor.p); gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform1f(u.uY, env.floorY); gl.uniform1f(u.uScroll, env.scroll); gl.uniform1f(u.uW, env.W); gl.uniform1f(u.uT, t); gl.uniform1f(u.uX, env.shipX); gl.uniform1f(u.uI, env.floorI); gl.uniform3fv(u.uFC, env.floor);
      const rp = post.ripples.slice(-8), ra = new Float32Array(32), rc = new Float32Array(24); rp.forEach((r, i) => { ra.set([r.x, r.z, r.age, r.s], i * 4); rc.set(r.c, i * 3); });
      gl.uniform4fv(u.uRip, ra); gl.uniform3fv(u.uRipC, rc); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    glows(null); for (const k in meshes) meshes[k].n = 0; bb.n = 0; G.hull.end();
    if (ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    // bloom
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(empty); gl.useProgram(pDown.p); gl.uniform1i(pDown.u.uS, 0);
    let src = scene;
    mips.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform2f(pDown.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(pDown.u.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pUp.p); gl.uniform1i(pUp.u.uS, 0); gl.uniform1f(pUp.u.uK, .82);
    for (let i = mips.length - 1; i > 0; i--) { const m = mips[i], d = mips[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, m.t); gl.uniform2f(pUp.u.uPx, 1 / m.w, 1 / m.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    // composite
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); u = pOut.u; gl.useProgram(pOut.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mips[0].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, scene.t); gl.uniform1i(u.uS, 0); gl.uniform1i(u.uB, 1);
    gl.uniform4fv(u.uLens, v4(post.lens, 4)); gl.uniform4fv(u.uShock, v4(post.shocks, 6)); gl.uniform4fv(u.uFlash, post.flash); gl.uniform2f(u.uRes, W, H); gl.uniform2fv(u.uCtr, post.ctr);
    gl.uniform1f(u.uCA, post.ca); gl.uniform1f(u.uRad, post.radial); gl.uniform1f(u.uVig, post.vig); gl.uniform1f(u.uT, t % 100); gl.uniform1f(u.uSat, post.sat); gl.uniform1f(u.uFade, post.fade); gl.uniform1f(u.uBloom, post.bloom); gl.uniform1f(u.uExp, post.exp);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    clock.end(); fit(dt);
    G.hull.pump();
  }
  return { mesh, spr, line, frame, sky, env, post, stats: () => ({ gpu: +clock.ms.toFixed(2), timed: !!TQ, scale, ps: env.ps, w: W, h: H, aa: !!ms }), core: { gl, prog, V, FSQ, NOISE, empty, CF, CT, neb, tex } };
})();
