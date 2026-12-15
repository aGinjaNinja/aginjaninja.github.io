'use strict';
// Draws ships: metal and paint shading, animated camo patterns, holograms, paint and swap wipes, card thumbnails.
G.hull = (() => {
  if (!G.gl) return null;
  const { gl, prog, V, NOISE, neb } = G.gl.core, { hypot, max, min, random: rnd } = Math, WHITE = G.col('#ffffff');

  // ---- Camo patterns. In: p object position, n object normal, q surface uv. Out: c colour, e glow, me metal, ro roughness (and N, to bend the surface). ----
  const PAT = {
    solid: 'c=mix(uC0,uC0*.62,aa(.35,-n.y));',
    blobs: 'vec3 s=p*uK*1.5;float a=vn(s+3.)*.68+vn(s*2.6)*.32,b=vn(s+17.)*.68+vn(s*2.6+5.)*.32,d=vn(s*1.2+31.)*.68+vn(s*2.9+9.)*.32;c=mix(uC0,uC1,aa(.52,a));c=mix(c,uC2,aa(.57,b));c=mix(c,uC3,aa(.61,d));',
    digital: 'vec3 s=floor(p*uK*9.+.01)/9.;float j=(h13(s*7.+2.)-.5)*.2,a=vn(s*1.7+3.)+j,b=vn(s*1.7+17.)-j,d=vn(s*2.+31.)+j*.8;c=uC0;if(a>.54)c=uC1;if(b>.6)c=uC2;if(d>.68)c=uC3;',
    tiger: 'float w=fbm(p*1.9);float s=sin((p.z+abs(p.x)*.55-p.y*.5)*uK*7.+w*7.);c=mix(uC2,uC0,smoothstep(-.6,.1,n.y+.25*vn(p*4.)));c=mix(c,uC1,aa(.18+.75*vn(p*1.6+7.),s));',
    splinter: 'vec2 g=q*uK*1.7;g.x+=g.y*.55;vec4 v=vor(g);float h=h12(v.zw+4.);c=h<.34?uC0:h<.58?uC1:h<.8?uC2:uC3;c*=.94+.12*h12(v.zw+9.);',
    dazzle: 'vec4 v=vor(q*uK*1.05+2.);float a=h12(v.zw)*6.283;float s=fract(dot(q,vec2(cos(a),sin(a)))*uK*2.6+h12(v.zw+3.));c=mix(uC0,uC1,aa(.5,abs(s-.5)*2.));',
    rosette: 'vec4 v=vor(q*uK*3.4);float a=atan(fract(v.z*.7)+q.x*9.,q.y*9.);float nz=vn(vec3(q*9.,v.w));c=mix(uC0,uC3,smoothstep(.1,-.5,n.y));c=mix(c,uC1,aa(-.3,-v.x));c=mix(c,uC2,aa(-.36,-v.x)*aa(.19,v.x)*aa(.36,nz));',
    honey: 'vec2 g=q*uK*4.2;vec2 sz=vec2(1.,1.7320508);vec4 hc=floor(vec4(g,g-vec2(.5,1.))/sz.xyxy)+.5;vec4 h4=vec4(g-hc.xy*sz,g-(hc.zw+.5)*sz);vec4 h=dot(h4.xy,h4.xy)<dot(h4.zw,h4.zw)?vec4(h4.xy,hc.xy):vec4(h4.zw,hc.zw+.5);vec2 a=abs(h.xy);float ed=max(dot(a,vec2(.5,.8660254)),a.x),id=h12(h.zw+5.);c=id<.5?uC0:id<.8?uC2:uC1;c*=.85+.3*(.5-ed);float l=aa(.435,ed);c=mix(c,uC1*.4,l);e=uC3*step(.86,id)*(1.-l)*(.18+.14*sin(uT*2.+id*40.));',
    carbon: 'vec2 g=q*uK*15.;vec2 f=fract(g);float k=mod(floor(g.x)+floor(g.y),2.);float w=k>.5?sin(f.x*3.1416):sin(f.y*3.1416);float fd=smoothstep(.9,.25,max(fwidth(g.x),fwidth(g.y)));w=mix(.64,w,fd);c=uC0*(.35+1.1*w);me=.55;ro=mix(.5,.26,w);N=normalize(N+(k-.5)*.1*fd*normalize(vec3(.6,.2,.8)));',
    speed: 'float x=abs(p.x);c=mix(uC0,uC3,aa(.3,-n.y));float s=aa(-.17,-x)*aa(.055,x)+aa(-.235,-x)*aa(.205,x);float d=fract((p.z-x*.62)*.9+.1);float w=aa(.62,d)*aa(-.74,-d)+aa(.8,d)*aa(-.85,-d);c=mix(c,uC1,clamp(s,0.,1.)*step(-.2,n.y));c=mix(c,d<.77?uC1:uC2,w*step(.42,x)*step(-.2,n.y));',
    hazard: 'float s=fract((q.x+q.y)*uK*1.25);c=mix(uC0,uC1,aa(.5,s));float gr=fbm(p*5.);c*=.62+.55*gr;float ch=vn(p*8.)*vn(p*19.);c=mix(c,uC2,aa(.5,ch));ro=mix(ro,.3,aa(.5,ch));',
    flames: 'float f=(p.z+2.1-abs(p.x)*.75)/3.7;float s=abs(p.x)*2.2+p.y*2.4;s+=.32*sin(p.z*2.7+s*1.5+.5*sin(uT*1.4));float t=abs(fract(s*.85)-.5)*2.;float v=f-.4*t*t+.04*sin(s*5.+p.z*8.);c=mix(uC0,uC1,aa(-.34,-v));c=mix(c,uC2,aa(-.25,-v));c=mix(c,uC3,aa(-.11,-v));',
    contour: 'float h=(vn(p*uK*1.1+4.)*.7+vn(p*uK*2.4)*.3)*9.;float f=abs(fract(h)-.5),w=fwidth(h);float l=smoothstep(.5-.07-w,.5-.02,f),b=step(.5,fract(floor(h+.5)*.25));c=mix(uC0*(.75+.5*fract(floor(h)*.37)),uC1*.8,l*(.45+.55*b));e=uC1*l*(.1+.18*b);',
    scales: 'vec2 g=q*uK*vec2(7.,9.);float rw=floor(g.y);g.x+=mod(rw,2.)*.5;vec2 f=fract(g)-vec2(.5,0.);float d=length(f*vec2(1.,.82));float k=step(d,.5);vec2 f2=fract(g+vec2(.5,1.))-vec2(.5,1.);d=k>.5?d:length(f2*vec2(1.,.82));float id=h12(floor(g)+k*7.);c=mix(mix(uC0,uC2,.4),uC0*.75,smoothstep(.0,.4,d));c=mix(c,uC1,smoothstep(.36,.5,d));c*=.8+.4*id;me=.35;ro=.32;N=normalize(N+vec3(f.x,0.,f.y)*.35);',
    circuit: 'vec2 g=q*uK*4.6;vec2 i=floor(g),f=fract(g)-.5;float h=h12(i+3.);float l=9.;if(h<.4)l=min(abs(f.x+f.y*step(0.,f.y)*step(.2,h)),9.);else if(h<.75)l=abs(f.y);else l=abs(length(f-vec2(.5))-.5);float w=fwidth(g.x)+fwidth(g.y);float sm=smoothstep(1.,.4,w),tr=sm*smoothstep(.07+w,.04,l),pd=sm*smoothstep(.17+w,.14,length(f))*step(.62,h12(i+11.)),ho=smoothstep(.06,.08+w,length(f));c=uC0*(.8+.5*vn(p*6.));float m=max(tr,pd*ho);c=mix(c,uC1,m);me=mix(me,.9,m);ro=mix(.6,.3,m);float pu=fract(dot(i,vec2(.083,.061))-uT*.45);e=uC2*tr*smoothstep(.86,1.,pu)*2.2+uC2*pd*.25;',
    galaxy: 'vec3 d=normalize(vW-uEye)*2.2+p*.55;vec3 w=d+vec3(0.,uT*.03,uT*.05);float f=fbm(w*1.5),g=fbm(w*2.6+7.+f*1.5);c=uC0;e=uC1*pow(smoothstep(.3,.8,f),2.)*.9+uC2*pow(smoothstep(.45,.85,g),2.)*1.1;for(int k=0;k<2;k++){vec3 s=d*(k>0?22.:40.);vec3 i=floor(s),r=fract(s)-.5,h=h33(i+float(k)*9.);e+=vec3(1.,.95,1.1)*step(.82,h.x)*smoothstep(.2,.0,length(r-(h-.5)*.5))*(1.2+sin(uT*(1.+h.y*3.)+h.z*40.));}e+=uC3*fr*.9;ro=.2;',
    magma: 'float w=fbm(p*1.6+3.);float r=1.-abs(2.*vn(p*uK*2.1+w*1.5+vec3(0.,0.,uT*.06))-1.),r2=1.-abs(2.*vn(p*uK*4.3+w*2.)-1.);float k=smoothstep(.86,.99,r)+smoothstep(.9,1.,r2)*.45;c=uC0*(.45+.9*vn(p*7.));e=mix(uC1,uC2,clamp(k,0.,1.))*k*(1.1+.5*sin(uT*1.8+w*14.));ro=.82;me=0.;',
    storm: 'vec3 s=p*uK*1.7;float r=1.-abs(2.*vn(s+vec3(uT*.9,uT*.5,-uT*1.6))-1.),r2=1.-abs(2.*vn(s*2.1+vec3(-uT*1.3,uT,uT*2.1))-1.);float fl=.35+.65*step(.45,vn(vec3(uT*7.,floor(p.z*1.4),3.)));c=mix(uC0,uC2,fbm(p*1.8+vec3(0.,0.,uT*.1))*.8);e=uC1*(pow(r,22.)*2.6+pow(r2,30.)*1.6)*fl+uC1*pow(r,5.)*.1;ro=.28;me=.3;',
    irid: 'float h=nv*1.25+vn(p*1.1)*.55+uT*.025;c=.5+.5*cos(6.28318*(h+vec3(0.,.33,.67)));c=mix(c*c,uC0,.18);me=1.;ro=.2;',
    facet: 'vec4 v=vor(q*uK*3.2);vec3 h=h33(vec3(v.zw,3.));N=normalize(N+(h-.5)*.75);c=mix(uC0*.3,uC1,h.x*h.x*h.x);me=.9;ro=.08;float tw=pow(h12(v.zw+floor(uT*2.5+h.y*7.)),30.);e=uC2*tw*.8+uC0*.04+c*pow(1.-nv,2.)*.2;c*=1.-.5*smoothstep(.06,.0,v.y);',
    plasma: 'float v=sin(p.x*3.+uT)+sin(p.z*2.6-uT*1.3)+sin((p.x+p.z+p.y)*2.4+uT*.8)+sin(length(p.xz)*4.-uT*1.9);v=.5+.5*sin(v*1.5);c=mix(uC0,uC1,smoothstep(.0,.45,v));vec3 k=mix(uC1,uC2,smoothstep(.35,.75,v));k=mix(k,uC3,smoothstep(.75,1.,v));e=k*smoothstep(.3,1.,v)*.85;ro=.3;',
    patch: 'vec2 g=q*uK*vec2(2.1,1.7);g.x+=h12(vec2(floor(g.y),2.))*.8;vec2 i=floor(g),f=fract(g);float h=h12(i+6.);c=h<.4?uC0:h<.62?uC1:h<.82?uC2:uC3;float ru=fbm(p*3.4+h*9.);c=mix(c,vec3(.14,.055,.02),smoothstep(.52,.68,ru)*.85);c*=.7+.5*vn(p*11.);vec2 rv=abs(fract(f*vec2(4.,3.))-.5);vec2 b=min(f,1.-f);float rd=smoothstep(.2,.14,length(fract(f*vec2(6.,5.))-.5))*step(min(b.x*1.2,b.y),.14);c=mix(c,vec3(.3,.29,.27),rd*.8);me=.35;ro=.62;',
    nova: 'float an=atan(p.x,p.z),r=length(p.xz)+abs(p.y);float ry=fbm(vec3(cos(an)*3.2,sin(an)*3.2,r*1.1-uT*.9));c=mix(uC0,uC1,smoothstep(.42,.75,ry));float rg=exp(-sq((fract(uT*.3)*4.6-r)*2.6));e=uC2*pow(smoothstep(.38,.8,ry),2.)*.5+uC3*rg*.5+uC2*exp(-r*1.8)*.3;me=.5;ro=.22;',
    signal: 'float d=length(p-vec3(0.,.1,-1.9));float w=fract(d*1.55*uK-uT*.4);float l=smoothstep(.0,.05,w)*smoothstep(.36,.2,w);c=mix(uC0*(.75+.5*vn(p*5.)),uC2,aa(.35,-n.y));c=mix(c,uC1*.5,l*.6);e=uC1*smoothstep(.0,.04,w)*smoothstep(.2,.04,w)*(.25+.75*exp(-d*.5));ro=.3;',
    confetti: 'c=uC0*(.92+.1*vn(p*3.));for(int k=0;k<3;k++){vec2 g=q*uK*(k==0?3.1:k==1?4.4:6.3)+float(k)*7.3;vec2 i=floor(g);float h=h12(i+float(k)*3.1),a=h12(i+9.)*6.283;vec2 f=fract(g)-.5-(vec2(h12(i+2.),h12(i+5.))-.5)*.34;f=mat2(cos(a),sin(a),-sin(a),cos(a))*f;float d=max(abs(f.x)-.2,abs(f.y)-.085),w=fwidth(g.x)+fwidth(g.y);vec3 j=.5+.5*cos(6.283*(h+vec3(0.,.33,.67)));c=mix(c,j*j,step(.38,h12(i+17.))*smoothstep(w*.5,-w*.5,d)*smoothstep(.9,.4,w));}',
    grid: 'vec2 g=q*uK*2.7;vec2 f=abs(fract(g)-.5);float w=(fwidth(g.x)+fwidth(g.y))*.5,l=smoothstep(.5-.05-w,.5-.015,max(f.x,f.y))*smoothstep(.45,.2,w);float sw=exp(-sq((fract(p.z*.22-uT*.22)-.5)*9.));vec3 k=mix(uC1,uC2,smoothstep(-1.8,1.6,p.z));c=uC0+k*.03;e=k*(l*(.38+1.5*sw)+sw*.06);ro=.22;',
    starmap: 'vec2 g=q*uK*2.5;vec2 i=floor(g);float d=9.,l=9.,tw=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 s=i+vec2(x,y);vec2 a=s+.2+.6*vec2(h12(s),h12(s+31.));float m=length(g-a)/(.5+.9*h12(s+7.));if(m<d){d=m;tw=h12(s+3.);}for(int k=0;k<2;k++){vec2 t=s+(k>0?vec2(1.,0.):vec2(0.,1.));if(h12(s+float(k)*13.+3.)>.48){vec2 b=t+.2+.6*vec2(h12(t),h12(t+31.));vec2 u=b-a,o2=g-a;l=min(l,length(o2-u*clamp(dot(o2,u)/dot(u,u),.14,.86)));}}}float w=fwidth(g.x)+fwidth(g.y),sm=smoothstep(.8,.3,w);c=mix(uC0,uC3,.5*smoothstep(.35,.8,fbm(p*1.5+4.)));e=uC1*smoothstep(.025+w,.01,l)*.34*sm+uC2*(smoothstep(.1+w,.02,d)*1.2*sm+exp(-d*13.)*.3)*(.7+.3*sin(uT*2.2+tw*40.));ro=.26;',
    spectrum: 'float h=p.z*.34+abs(p.x)*.27+.2*sin(p.x*2.2+uT*.7)+.12*sin(p.z*4.+uT)-uT*.1;vec3 k=.5+.5*cos(6.283*(h+vec3(0.,.33,.67)));float b=abs(fract(h*5.)-.5);c=mix(uC0,k*k*.75,.85);e=k*smoothstep(.1,.0,b)*.55;me=.35;ro=.2;',
    chevron: 'float v=fract((p.z-abs(p.x)*.85)*uK*.95);float k=aa(.5,v);c=mix(uC0,uC3,k);float ed=min(abs(v-.5),min(v,1.-v));c=mix(c,uC1,smoothstep(.07,.05,abs(v-.5)));e=uC1*smoothstep(.035,.0,abs(v-.5))*(.35+.25*sin(uT*2.-p.z*2.));c=mix(c,c*.6,aa(.35,-n.y));',
    marble: 'float v=fbm(p*1.5+fbm(p*2.1+5.)*1.9);float k=1.-abs(2.*vn(p*1.25+v*2.3)-1.),k2=1.-abs(2.*vn(p*2.8+v*3.1+7.)-1.);float m=smoothstep(.9,.975,k)+smoothstep(.93,.99,k2)*.6;m=clamp(m,0.,1.);c=mix(uC0*(.74+.34*v),uC1,m);me=m;ro=mix(.26,.2,m);',
    glitch: 'float rw=floor(p.z*11.),tk=floor(uT*7.);float sh=(h12(vec2(rw,tk))-.5)*step(.78,h12(vec2(rw,tk+5.)))*.9;vec2 g=q+vec2(sh,0.);vec2 i=floor(g*uK*vec2(6.,9.));float h=h12(i+floor(uT*1.5)*.0);float a=h12(i+tk*.0+3.);c=uC0*(.7+.6*h);vec3 k=a<.5?uC1:a<.8?uC2:uC3;e=k*step(.74,h)*(.35+.65*step(.4,h12(i+tk)))*.8+k*step(.02,abs(sh))*.35;ro=.35;',
  };
  const VS = V + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aM;
uniform mat4 uVP;uniform vec4 uQ;uniform vec3 uPos;uniform float uS,uSpin;uniform vec2 uMir;out vec3 vW,vN,vL,vO;flat out float vM;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 p=aP,n=aN;if(aM>7.5){float c=cos(uSpin),s=sin(uSpin);mat2 m=mat2(c,s,-s,c);p.xy=m*p.xy;n.xy=m*n.xy;}
vW=uPos+qr(uQ,p*uS);vN=qr(uQ,n);vL=aP;vO=aN;vM=aM;vec3 w=vW;if(uMir.x>.5)w.y=2.*uMir.y-w.y;gl_Position=uVP*vec4(w,1.);}`;
  const FS = pat => V + NOISE + `
in vec3 vW,vN,vL,vO;flat in float vM;out vec4 o;uniform vec3 uEye,uSun,uSunC,uAmb,uRim,uFog,uGlow,uC0,uC1,uC2,uC3,uSw;uniform vec4 uMat;uniform vec2 uMir;uniform float uK,uFogD,uT,uHeat,uFl,uRoom,uMode;uniform sampler2D uNeb;
float aa(float e,float x){float w=fwidth(x)*.7+1e-4;return smoothstep(e-w,e+w,x);}
vec2 puv(vec3 p,vec3 n){vec3 a=abs(n);return a.y>max(a.x,a.z)*.85?p.xz:a.x>a.z?p.zy:p.xy;}
vec4 vor(vec2 p){vec2 i=floor(p),f=fract(p),id=i;float d=9.,k=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 r=g+vec2(h12(i+g),h12(i+g+57.3))-f;float m=dot(r,r);if(m<d){k=d;d=m;id=i+g;}else if(m<k)k=m;}return vec4(sqrt(d),sqrt(k)-sqrt(d),id);}
vec3 sky(vec3 d){return texture(uNeb,vec2(atan(d.x,-d.z)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5)).rgb;}
vec3 around(vec3 d,float r){
vec3 a=mix(uFog*.6+uRim*.05,uAmb*.9+uRim*.12,smoothstep(-.6,.8,d.y));float sn=pow(max(dot(d,uSun),0.),mix(90.,8.,r));
vec3 op=mix(sky(d)*1.5+a*.35,a*1.15,r*.75)+uSunC*sn*mix(1.4,.35,r);
float b=mix(.015,.4,r),lx=length(d.xz)+1e-4,el=d.y/lx;vec3 c=mix(vec3(.016,.018,.03),vec3(.1,.11,.155),smoothstep(-.3,.9,d.y));
if(d.y>.05){vec2 q=abs(d.xz/d.y);float h=max(dot(q,vec2(.8660254,.5)),q.y);c+=vec3(1.,.96,.9)*(smoothstep(.16+b,.05,abs(h-.5))*2.6+smoothstep(.5+b,.2,h)*.35+smoothstep(.1+b,.03,abs(h-1.25))*.9);}
float an=abs(fract(atan(d.x,d.z)/1.0471976)-.5);c+=vec3(.5,.72,1.)*smoothstep(.055+b*.4,.0,abs(an-.47))*smoothstep(.95,.1,abs(el-.28))*1.3;
c+=mix(uGlow,vec3(1.),.25)*smoothstep(.035+b*.5,.005,abs(el+.02))*.75;
float wn=smoothstep(.6,.82,abs(d.z)/lx)*smoothstep(-.1,.0,el)*smoothstep(.5+b,.36,el);c+=(sky(d)*1.6+vec3(.04,.06,.1))*wn;
c=mix(c,uGlow*(.07+.4*smoothstep(-.45,-.95,d.y))+vec3(.014,.016,.022),smoothstep(-.05,-.4,d.y));return mix(op,c,uRoom);}
vec3 tm(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 p=vL,n=normalize(vO),Vw=normalize(uEye-vW),N=normalize(vN);if(gl_FrontFacing==(uMir.x>.5))N=-N;float edge=0.;
if(uSw.x!=0.){float s=vL.z+(vn(vL*5.)-.5)*.5,d=(uSw.y-s)*uSw.x;if(d<0.)discard;edge=exp(-d*9.);}
float nv=clamp(dot(N,Vw),0.,1.);
if(uMode>1.5){float f=pow(1.-nv,1.6),sl=.5+.5*sin(vW.y*46.-uT*5.),fk=.9+.1*sin(uT*31.)*sin(uT*17.);vec2 g=abs(fract(puv(p,n)*3.)-.5);float l=smoothstep(.46,.49,max(g.x,g.y));o=vec4((uGlow*(f*.42+.015+sl*.03+l*.07+(vM>.5&&vM<1.5?.3:0.))+vec3(.5,.8,1.)*f*f*.07)*fk+mix(uGlow,vec3(1.),.4)*edge,1.);return;}
vec3 c=uC0,e=vec3(0.);float me=uMat.x,ro=uMat.y,coat=0.,ao=.72+.28*smoothstep(-.6,.5,N.y);
bool paint=vM<.5||vM>9.5;float fr=pow(1.-nv,3.);
if(paint){vec2 q=puv(p,n);{${PAT[pat]}}
coat=uMat.w;vec2 g=q*vec2(1.9,1.45);float w=fwidth(g.x)+fwidth(g.y),rw=floor(g.y);g.x+=h12(vec2(rw,1.7))*.83;vec2 f=fract(g);float id=h12(vec2(floor(g.x),rw)+2.);vec2 b=min(f,1.-f)/vec2(1.9,1.45);float ln=smoothstep(.012+w*.4,.003,min(b.x,b.y))*smoothstep(.5,.1,w);
c*=1.+(id-.5)*.16*uMat.z;ro=clamp(ro+(id-.5)*.1*uMat.z,.04,1.);c*=1.-ln*.6*uMat.z;ao*=1.-ln*.35*uMat.z;nv=clamp(dot(N,Vw),0.,1.);}
else if(vM<1.5||(vM>8.5&&vM<9.5)){c=vec3(.02);e=uGlow*(1.+uHeat*1.1)+vec3(.12);}
else if(vM<2.5){float s=vn(p*9.);c=vec3(.05,.053,.066)*(.8+.4*s);me=.8;ro=.4+.12*s;}
else if(vM<3.5){vec3 R=reflect(-Vw,N);vec3 g=vec3(.004,.012,.022)+uGlow*.05*smoothstep(.6,-.3,N.y)+around(R,.03)*(.06+.8*pow(1.-nv,4.));vec3 H=normalize(uSun+Vw);g+=uSunC*pow(max(dot(N,H),0.),260.)*2.5;c=g;me=-1.;}
else if(vM<5.5){c=uC1;coat=uMat.w;ro=mix(uMat.y,.35,.5);me=uMat.x;}
else if(vM<6.5){c=vec3(0.);e=mix(uGlow,vec3(1.),.3)*(1.25+uHeat*1.5)*(.86+.14*sin(uT*37.+p.x*11.+p.y*7.));me=0.;}
else{c=vM>7.5?vec3(.36,.37,.41):vec3(.56,.58,.63);me=.95;ro=vM>7.5?.42:.27;}
if(me>=0.){vec3 F0=mix(vec3(.045),c,me),R=reflect(-Vw,N);float f5=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*f5;vec3 H=normalize(uSun+Vw);float nl=max(dot(N,uSun),0.),nh=clamp(dot(N,H),0.,1.),a2=ro*ro;a2*=a2;float dd=nh*nh*(a2-1.)+1.,D=a2/(3.1416*dd*dd+1e-5),he=.5+.5*N.y;
vec3 df=c*(1.-me)*((uAmb*(.35+he*.9)+uSunC*nl*1.2)*ao+uRoom*max(-N.y,0.)*(uGlow*.3+.07));vec3 sp=around(R,ro)*F*ao+uSunC*nl*(F0+.02)*min(D,14.)*.3;
sp+=around(R,.06)*coat*(.035+.6*f5)+uSunC*pow(nh,220.)*coat*1.1;c=df+sp+uRim*fr*.3*(1.-.5*me);}
c+=e;c+=mix(uGlow,vec3(1.),.4)*edge*3.2;c=mix(c,vec3(1.8),uFl);
if(uMode>.5){o=vec4(pow(tm(c*1.1),vec3(1./2.2)),1.);return;}
float f=1.-exp(-pow(length(uEye-vW)*uFogD,2.));o=vec4(mix(c,uFog,f),1.);}`;

  const PAR = gl.getExtension('KHR_parallel_shader_compile'), P = {}, VA = {};
  const get = id => P[id] || (P[id] = prog(VS, FS(id)));
  // Never stall a frame on a compile; a pattern the driver rejects falls back to plain paint.
  const ready = pr => { if (pr.ok || pr.bad) return !pr.bad; if (PAR && !gl.getProgramParameter(pr.p, PAR.COMPLETION_STATUS_KHR)) return false; try { pr.ok = !!pr.u; } catch (e) { pr.bad = true; console.warn('Camo shader:', e.message); } return !pr.bad; };
  const prep = c => { get(c.pat); };
  function mesh(id) {
    if (VA[id]) return VA[id]; const d = G.shipMesh(id), vao = gl.createVertexArray(), b = gl.createBuffer(); let lo = [9, 9, 9], hi = [-9, -9, -9];
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([l, n, off]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 28, off); }); gl.bindVertexArray(null);
    for (let i = 0; i < d.length; i += 7) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], d[i + k]); hi[k] = max(hi[k], d[i + k]); }
    const mid = lo.map((v, k) => (v + hi[k]) / 2); let r = 0; for (let i = 0; i < d.length; i += 7) r = max(r, hypot(d[i] - mid[0], d[i + 1] - mid[1], d[i + 2] - mid[2]));
    return VA[id] = { id, vao, n: d.length / 7, lo, hi, mid, r };
  }
  const THUMB = { lit: [-.42, .82, -.38], sunC: [.92, .88, .82], amb: [.26, .275, .34], rim: [.3, .36, .55], fog: [0, 0, 0], fogD: 0, room: 1 };
  function one(o, C, t, mir, mode, E = G.gl.env) {
    const c = o.camo, want = get(o.holo ? 'solid' : c.pat); let pr = ready(want) ? want : get('solid'); const u = pr.u, m = mesh(o.mesh), v3 = (n, v) => gl.uniform3fv(u[n], v.length > 3 ? v.slice(0, 3) : v);
    gl.useProgram(pr.p); gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform4fv(u.uQ, o.q); gl.uniform3f(u.uPos, o.x, o.y, o.z); gl.uniform1f(u.uS, o.s); gl.uniform1f(u.uSpin, o.spin || 0); gl.uniform2f(u.uMir, mir === null ? 0 : 1, mir || 0);
    gl.uniform3f(u.uEye, C.eye[0], mir === null ? C.eye[1] : 2 * mir - C.eye[1], C.eye[2]); v3('uSun', E.lit); v3('uSunC', E.sunC); v3('uAmb', E.amb); v3('uRim', E.rim); v3('uFog', E.fog); v3('uGlow', o.glow || c.glow); for (let i = 0; i < 4; i++) v3('uC' + i, c.c[i] || c.c[c.c.length - 1]);
    gl.uniform3f(u.uSw, o.sweep ? o.sweep[0] : 0, o.sweep ? o.sweep[1] : 0, 0); gl.uniform4f(u.uMat, c.metal, c.rough, c.panel, c.coat); gl.uniform1f(u.uK, c.k); gl.uniform1f(u.uFogD, E.fogD); gl.uniform1f(u.uT, t % 1000); gl.uniform1f(u.uHeat, o.heat || 0); gl.uniform1f(u.uFl, o.fl || 0); gl.uniform1f(u.uRoom, E.room || 0); gl.uniform1f(u.uMode, mode);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, neb.t); gl.uniform1i(u.uNeb, 0); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }

  // ---- queue, filled each frame ----
  const Q = [];
  const draw = (C, t, mir) => { for (const o of Q) if (!o.holo) one(o, C, t, mir, 0); };
  const holo = (C, t) => { for (const o of Q) if (o.holo) one(o, C, t, null, 2); };
  // A whole ship: hull, weapon mounts and engine flames.
  function ship(x, y, z, q, s, o = {}) {
    const id = o.ship || G.shipId(), S = G.SHIPS[id], camo = o.camo || G.camo(), glow = o.glow || camo.glow, t = performance.now() / 1000, base = { x, y, z, q, s, camo, glow, heat: o.heat || 0, fl: o.fl || 0, holo: o.holo, sweep: o.sweep, spin: t * (o.heat > .5 ? 5 : 1.6) };
    Q.push({ ...base, mesh: id }); if (o.camo2) Q.push({ ...base, mesh: id, camo: o.camo2, sweep: [-o.sweep[0], o.sweep[1]] });
    const at = (a, b, c) => { const v = G.qRot(q, [a * s, b * s, c * s]); return [x + v[0], y + v[1], z + v[2]]; };
    if (o.weapon && !o.holo) { const w = G.WEAPONS[o.weapon], [a, b, c, k] = S.hp; for (const sd of [-1, 1]) { const p = at(sd * a, b, c); Q.push({ ...base, x: p[0], y: p[1], z: p[2], s: s * k, mesh: 'w_' + o.weapon, camo: G.CAMO.ember, glow: w.col, heat: .3, spin: 0 }); } }
    if (o.flame) { const f = G.qRot(q, [0, 0, -1]); for (const [a, b, c, r] of S.eng) for (const sd of a ? [-1, 1] : [1]) { const p = at(sd * a, b, c), k = r / .25 * s, L = o.flame * (.85 + rnd() * .3) * k * .9, g = (w, d, col, al) => G.gl.spr(2, p[0] - f[0] * d, p[1] - f[1] * d, p[2] - f[2] * d, w, col, al, 0, 1, 0, f[0], f[1], f[2], d * 1.1); g(.34 * k, L * .8, glow, 1.8); g(.16 * k, L * .46, WHITE, 1.5); G.gl.spr(0, p[0], p[1], p[2], (o.heat > .5 ? 1.15 : .8) * k, glow, .85); } }
  }
  const engines = (q, s, fn, id = G.shipId()) => { for (const [a, b, c, r] of G.SHIPS[id].eng) for (const sd of a ? [-1, 1] : [1]) { const v = G.qRot(q, [sd * a * s, b * s, c * s]); fn(v[0], v[1], v[2], r); } };

  // ---- card thumbnails: rendered off screen a few per frame, kept as small canvases ----
  const TW0 = 320, TH0 = 200, jobs = [], kept = new Map(); const bufs = {};
  const cam = Object.assign(Object.create(G.cam), { vp: new Float32Array(16), fov: .5, asp: TW0 / TH0, roll: 0, shift: [0, 0] });
  function thumb(cv, shipId, camoId) {
    const key = shipId + '|' + camoId, hit = kept.get(key); cv.width = TW0; cv.height = TH0;
    if (hit) { kept.delete(key); kept.set(key, hit); cv.getContext('2d').drawImage(hit, 0, 0); cv.classList.add('in'); return; }
    jobs.push({ cv, key, shipId, camo: G.CAMO[camoId] });
  }
  function pump() {
    idle();
    let wait = 0; for (const k in P) if (!P[k].ok && !P[k].bad && !ready(P[k])) wait++; // build a few shaders at a time
    for (let n = 0, i = 0; i < jobs.length && n < 2;) {
      const j = jobs[i], pr = P[j.camo.pat]; if (!j.cv.isConnected) { jobs.splice(i, 1); continue; } if (!pr) { if (wait < 3) { wait++; get(j.camo.pat); } i++; continue; } if (!pr.ok && !pr.bad || !ready(get('solid'))) { i++; continue; } n += VA[j.shipId] ? 1 : 2; jobs.splice(i, 1);
      let c = kept.get(j.key); if (!c) { c = shoot(j.shipId, j.camo); kept.set(j.key, c); if (kept.size > 70) kept.delete(kept.keys().next().value); } j.cv.getContext('2d').drawImage(c, 0, 0); j.cv.classList.add('in');
    }
  }
  // Fit the camera to the ship's silhouette, whatever its shape.
  function frame(m) {
    const k = [-.56, .52, -.72], l = hypot(...k), set = () => { cam.eye = k.map((v, i) => m.mid[i] + v / l * m.td); cam.tgt = [...m.mid]; cam.shift = m.ts || [0, 0]; cam.update(); };
    if (!m.td) { m.td = m.r * 3; for (let n = 0; n < 3; n++) { set(); const d = G.shipMesh(m.id), v = cam.vp; let a = 9, b = 9, e = -9, f = -9; for (let i = 0; i < d.length; i += 7) { const w = v[3] * d[i] + v[7] * d[i + 1] + v[11] * d[i + 2] + v[15], x = (v[0] * d[i] + v[4] * d[i + 1] + v[8] * d[i + 2] + v[12]) / w, y = (v[1] * d[i] + v[5] * d[i + 1] + v[9] * d[i + 2] + v[13]) / w; a = min(a, x); e = max(e, x); b = min(b, y); f = max(f, y); } const q = m.ts || [0, 0]; m.td *= max(e - a, f - b) / 1.86; m.ts = [q[0] - (a + e) / 2, q[1] - (b + f) / 2]; } }
    set();
  }
  // While the garage is open, get the remaining patterns and models ready between frames.
  let tick = 0; const idle = () => { if (!PAR || !G.garage.on || jobs.length || ++tick % 5) return; const k = Object.keys(PAT).find(q => !P[q]); if (k) { if (!Object.keys(P).some(q => !P[q].ok && !P[q].bad && !ready(P[q]))) get(k); } else { const m = Object.keys(G.SHIPS).find(q => !VA[q]); if (m) mesh(m); } };
  function shoot(id, camo, w = TW0, h = TH0) {
    const TW = w, TH = h; let buf = bufs[w]; if (!buf) { const s = min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = (fmt, k) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, k, fmt, TW, TH); return r; }, fb = list => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); list.forEach(([a, r]) => gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r)); return f; }; buf = bufs[w] = { a: fb([[gl.COLOR_ATTACHMENT0, rb(gl.RGBA8, s)], [gl.DEPTH_ATTACHMENT, rb(gl.DEPTH_COMPONENT24, s)]]), b: fb([[gl.COLOR_ATTACHMENT0, rb(gl.RGBA8, 0)]]), px: new Uint8Array(TW * TH * 4) }; }
    const m = mesh(id); frame(m);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buf.a); gl.viewport(0, 0, TW, TH); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    one({ mesh: id, x: 0, y: 0, z: 0, q: G.Q0, s: 1, camo, spin: .4 }, cam, 2.4, null, 1, THUMB);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, buf.a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, buf.b); gl.blitFramebuffer(0, 0, TW, TH, 0, 0, TW, TH, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, buf.b); gl.readPixels(0, 0, TW, TH, gl.RGBA, gl.UNSIGNED_BYTE, buf.px); gl.disable(gl.DEPTH_TEST);
    const c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d'), im = x.createImageData(TW, TH); for (let y = 0; y < TH; y++) im.data.set(buf.px.subarray((TH - 1 - y) * TW * 4, (TH - y) * TW * 4), y * TW * 4); x.putImageData(im, 0, 0); return c;
  }
  get('solid'); prep(G.camo());
  return { ship, put: o => Q.push(o), engines, draw, holo, pump, thumb, photo: shoot, prep, mesh, end() { Q.length = 0; } };
})();
