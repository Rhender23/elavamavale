/* ---------- 6. WebGL 2 renderer ----------
   shadow map -> low-res scene (colour + normal/id + depth) -> outline, rim, mist, posterise -> nearest upscale */
let gl = null, R = null;
const GLSL = {
  common: `precision highp float; precision highp int; precision highp sampler2DShadow;
const int BY[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
float bayer(vec2 p){ivec2 i=ivec2(p)&3;return (float(BY[i.y*4+i.x])+.5)/16.;}
float h21(vec2 p){p=fract(p*vec2(.1031,.1030)+.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13+p.y*3.7);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`,
  light: `uniform vec3 uSun,uRamp[4],uFog,uEye,uLamp;uniform vec4 uFogR;uniform float uNight,uTime,uMist;uniform sampler2D uLight;uniform sampler2DShadow uShad;uniform mat4 uSM;
float shadow(vec3 P,vec3 N){vec4 s=uSM*vec4(P+N*.09,1.);vec3 q=s.xyz*.5+.5;if(any(greaterThan(abs(q-.5),vec3(.497))))return 1.;float o=1./float(textureSize(uShad,0).x),v=0.;q.z-=.0012;v+=texture(uShad,q+vec3(-o,-o,0)*.8);v+=texture(uShad,q+vec3(o,-o,0)*.8);v+=texture(uShad,q+vec3(-o,o,0)*.8);v+=texture(uShad,q+vec3(o,o,0)*.8);return v*.25;}
vec3 shade(vec3 alb,vec3 N,vec3 P,float dith){
  float b=bayer(gl_FragCoord.xy)-.5,nl=max(dot(N,uSun),0.),sh=shadow(P,N);
  float t=nl*sh*.86+(N.y*.5+.5)*.26+.04+b*dith;
  int k=t>.62?0:t>.38?1:t>.17?2:3;vec3 c=alb*uRamp[k];
  if(uNight>.01){float WN=float(textureSize(uLight,0).x);vec2 uv=P.xz/WN;float e=1.2/WN,l=texture(uLight,uv).r;vec2 g=vec2(texture(uLight,uv+vec2(e,0)).r-texture(uLight,uv-vec2(e,0)).r,texture(uLight,uv+vec2(0,e)).r-texture(uLight,uv-vec2(0,e)).r);
    float d=clamp(.72+dot(N,normalize(vec3(g.x,.10,g.y)+1e-4))*.42,0.,1.2);l*=d*(.94+.06*sin(uTime*7.+P.x*.7+P.z*.5));l=floor(l*5.+.5+b*1.0)/5.;c+=alb*uLamp*clamp(l,0.,1.1)*uNight;}
  return c;}
vec3 fogged(vec3 c,vec3 P){float b=bayer(gl_FragCoord.xy),d=distance(P,uEye),f=smoothstep(uFogR.x,uFogR.y,d);float WN=float(textureSize(uLight,0).x),e=min(min(P.x,P.z),min(WN-P.x,WN-P.z));f=max(f,smoothstep(16.,1.,e));
  if(uMist>.01){float m=vn(P.xz*.09+vec2(uTime*.12,uTime*.05))*.65+vn(P.xz*.23-uTime*.1)*.35;m=smoothstep(.42,.8,m)*uMist*exp(-max(P.y-uFogR.z,0.)*.55);m*=1.-smoothstep(.05,.45,texture(uLight,P.xz/WN).r);f=max(f,m*.62);}
  return mix(c,uFog,floor(clamp(f,0.,1.)*4.+b)/4.);}`,
  inst: `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in float aK;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;
uniform mat4 uVP;uniform float uTime,uWind;
vec3 pose(out vec3 n){vec3 p=aP;n=aN;int k=int(aK+.5);float ph=i1.z,am=i1.w;
  if(k>=1&&k<=4){float s=(k==1||k==4)?1.:-1.,py=k<3?.55:1.,a=sin(ph)*am*s;if(am<0.){a=k==4?-1.5+sin(ph)*.95:k==3?-.9+sin(ph)*.5:0.;}float c=cos(a),q=sin(a);vec2 v=vec2(p.y-py,p.z);p.y=py+v.x*c-v.y*q;p.z=v.x*q+v.y*c;n=vec3(n.x,n.y*c-n.z*q,n.y*q+n.z*c);}
  if(am>0.&&k!=5&&k!=6)p.y+=abs(cos(ph))*.05*am;
  if(k==5){float w=sin(uTime*1.7+i0.x*.6+i0.z*.4)+.5*sin(uTime*3.1+i0.x);p.x+=w*.045*p.y*uWind;p.z+=w*.02*p.y*uWind;}
  if(k==6){float c=cos(ph),s=sin(ph);p.y-=3.5;p.xy=mat2(c,s,-s,c)*p.xy;p.y+=3.5;n.xy=mat2(c,s,-s,c)*n.xy;}
  p*=vec3(i1.y,i1.x,i1.y);float c=cos(i0.w),s=sin(i0.w);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);return p+i0.xyz;}`
};
function prog(vs, fs, outs) {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\n' + GLSL.common + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o) + s.slice(0, 200)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u };
}
const FSQ = `out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
function tex(w, h, ifmt, fmt, type, filt, data = null) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, filt); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); return t; }
const INST = 12, SHN = 1536;
function initGL(cv) {
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return false;
  R = { cv, w: 0, h: 0, q: 1, models: {}, frame: 0, shAge: 99, draws: 0 };
  R.pInst = prog(GLSL.inst + `out vec3 vP,vL;flat out vec3 vN,vC;flat out float vK;flat out vec4 vI;uniform float uId;void main(){vec3 n;vec3 p=pose(n);vP=p;vL=aP;vN=n;vK=aK;vI=i2;vC=aC;int k=int(aK+.5);if(k==9)vC=i2.xyz;if(k==5)vC*=.86+.28*h21(floor(i0.xz*7.));gl_Position=uVP*vec4(p,1.);}`,
    GLSL.light + `in vec3 vP,vL;flat in vec3 vN,vC;flat in float vK;flat in vec4 vI;layout(location=0) out vec4 oC;layout(location=1) out vec4 oN;uniform float uId,uGhost;
void main(){int k=int(vK+.5);vec3 N=normalize(vN),c;float b=bayer(gl_FragCoord.xy);
  if(uGhost>0.){vec3 g=uGhost<1.5?vec3(.45,.85,.95):vec3(1.,.36,.28);float s=.55+.45*max(dot(N,normalize(vec3(.4,.8,.5))),0.);float ln=step(.8,fract(vL.y*2.5));if(b>.62+ln*.4)discard;oC=vec4(g*(s*.8+ln*.4),1);oN=vec4(N*.5+.5,1.);return;}
  if(vI.w<1.&&vL.y>vI.w*8.)discard;
  vec3 a=vC;if(k==10){float r=fract(vP.y*3.2+h21(floor(vP.xz*2.))*.12);a*=r<.22?.78:1.;if(b<.16)a*=.9;}
  if(vI.w>1.1&&vI.w<1.5)a*=vI.xyz;
  if(k==7){float on=vI.x*uNight;c=mix(shade(a*vec3(.42,.5,.62),N,vP,.1),vec3(1.25,.82,.36),on);}
  else if(k==8)c=a*(.9+.25*sin(uTime*6.+vP.x*3.));
  else if(k==11)c=vI.xyz;
  else c=shade(a,N,vP,k==5?.22:.1);
  if(vI.w>1.5)c=mix(c,vec3(1.3,1.2,1.05),.75);
  if(k!=11&&k!=8)c=fogged(c,vP);oC=vec4(c*.5,1);oN=vec4(N*.5+.5,k==11?0.:uId);}`);
  R.pShad = prog(GLSL.inst + `out float vY;flat out float vW;void main(){vec3 n;vec3 p=pose(n);vY=aP.y;vW=i2.w;gl_Position=uVP*vec4(p,1.);}`, `in float vY;flat in float vW;void main(){if(vW<1.&&vY>vW*8.)discard;}`);
  /* terrain: no vertex buffers, corners are read straight from a height texture */
  R.pLand = prog(`uniform highp sampler2D uH;uniform mat4 uVP;uniform vec2 uC;out vec3 vP;const ivec2 Q[6]=ivec2[6](ivec2(0,0),ivec2(0,1),ivec2(1,0),ivec2(1,0),ivec2(0,1),ivec2(1,1));void main(){int c=gl_VertexID/6;ivec2 g=ivec2(uC)+ivec2(c%32,c/32)+Q[gl_VertexID%6];vP=vec3(float(g.x),texelFetch(uH,g,0).r,float(g.y));gl_Position=uVP*vec4(vP,1.);}`,
    GLSL.light + `in vec3 vP;layout(location=0) out vec4 oC;layout(location=1) out vec4 oN;uniform sampler2D uCell;uniform vec4 uGrid;uniform float uOver;
vec4 cell(vec2 p){return texelFetch(uCell,ivec2(clamp(p,vec2(0),vec2(textureSize(uCell,0)-1))),0);}
void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));if(N.y<0.)N=-N;vec2 p=vP.xz,px=floor(p*5.),j=(vec2(h21(px),h21(px+91.))-.5);
  vec4 c0=cell(p),c=cell(p+j*1.1);int m=int(c.r*255.+.5),m0=int(c0.r*255.+.5);if(m0>=6||m>=6)m=m0==7||m0==8?m0:(m0==6?(cell(p+j*.35).r*255.>5.5?6:0):(m>=6?0:m));
  float r=h21(px),r2=h21(floor(p*1.3)+7.),big=vn(p*.07);vec3 a;
  if(m==0)a=mix(vec3(.60,.56,.27),vec3(.42,.50,.27),clamp(c.g*1.25-.18+(big-.5)*.5,0.,1.));
  else if(m==1)a=mix(vec3(.40,.36,.22),vec3(.56,.36,.20),step(.62,r2*.6+r*.4));
  else if(m==2)a=vec3(.76,.66,.46);else if(m==3)a=vec3(.52,.49,.52);else if(m==4)a=mix(vec3(.47,.46,.44),vec3(.36,.45,.60),step(.8,r));
  else if(m==5)a=mix(vec3(.27,.23,.30),vec3(.36,.29,.34),r2);else if(m==6){vec2 q=p*vec2(2.,2.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);a=mix(vec3(.62,.57,.52),vec3(.52,.48,.47),h21(floor(q)));if(f.x<.13||f.y<.13)a*=.66;}
  else if(m==7)a=vec3(.40,.28,.22);else a=vec3(.55,.46,.33);
  if(m<6){if(r>.93)a*=1.2;else if(r<.09)a*=.78;}if(N.y<.72&&m!=6&&m!=7){a=mix(vec3(.50,.46,.48),vec3(.42,.38,.43),step(.5,fract(vP.y*1.1+r*.25)));}
  if(vP.y<.18)a*=.72;
  vec3 col=shade(a,N,vP,.16);
  if(uOver>.5){float q=uOver<1.5?c0.g:c0.b;if(uOver<1.5||q>.02){float s=floor(q*5.)/5.;vec3 oc=uOver<1.5?mix(vec3(.85,.35,.2),vec3(.35,.9,.4),s):vec3(.4,.7,1.);if(bayer(gl_FragCoord.xy)<.42)col=mix(col,oc,.6);}}
  if(uGrid.w>0.){float d=distance(p,uGrid.xy);vec2 f=abs(fract(p)-.5);if(d<uGrid.z&&max(f.x,f.y)>.455)col=mix(col,vec3(.8,.92,.95),.34*(1.-d/uGrid.z));}
  oC=vec4(fogged(col,vP)*.5,1);oN=vec4(N*.5+.5,0);}`);
  R.pWater = prog(`uniform mat4 uVP;uniform float uWN;out vec3 vP;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*uWN;vP=vec3(p.x,0.,p.y);gl_Position=uVP*vec4(vP,1.);}`,
    GLSL.light + `in vec3 vP;layout(location=0) out vec4 oC;layout(location=1) out vec4 oN;uniform highp sampler2D uH;
float H(vec2 p){ivec2 i=ivec2(p);vec2 f=fract(p);return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+ivec2(1,1),0).r,f.x),f.y);}
void main(){vec2 p=floor(vP.xz*6.)/6.;float d=-H(clamp(vP.xz,vec2(0),vec2(textureSize(uH,0))-1.1)),b=bayer(gl_FragCoord.xy),w=vn(p*vec2(1.1,.35)+vec2(0,-uTime*.55))+.5*vn(p*2.3+vec2(uTime*.2,-uTime*.9));
  float dd=clamp(d*.8+(b-.5)*.32+(w-.75)*.16,0.,1.);vec3 a=dd<.16?vec3(.62,.62,.46):dd<.42?vec3(.33,.50,.48):dd<.8?vec3(.22,.38,.44):vec3(.15,.28,.38);
  vec3 c=shade(a,vec3(0,1,0),vP,.12);if(w>1.17)c+=uRamp[0]*.17+uNight*uLamp*.1*texture(uLight,vP.xz/float(textureSize(uLight,0).x)).r;float fo=d+(vn(p*2.+uTime*.3)-.5)*.16;if(fo<.1)c=mix(c,uRamp[0]*.85,.6);
  oC=vec4(fogged(c,vP)*.5,1);oN=vec4(.5,1,.5,0);}`);
  R.pPart = prog(`layout(location=0) in vec4 a;layout(location=1) in vec4 c;uniform mat4 uVP;uniform float uPx;out vec4 vC;out vec3 vP;void main(){vC=c;vP=a.xyz;gl_Position=uVP*vec4(a.xyz,1.);gl_PointSize=max(1.,floor(a.w*uPx/gl_Position.w+.5));}`,
    GLSL.light + `in vec4 vC;in vec3 vP;layout(location=0) out vec4 oC;layout(location=1) out vec4 oN;void main(){if(bayer(gl_FragCoord.xy)>fract(vC.a*.999)*1.02)discard;vec3 c=vC.a>=1.?vC.rgb*1.2:fogged(vC.rgb*mix(uRamp[1],vec3(1.),0.)+vC.rgb*uLamp*uNight*texture(uLight,vP.xz/float(textureSize(uLight,0).x)).r,vP);oC=vec4(c*.5,1);oN=vec4(.5,1,.5,0);}`);
  R.pPost = prog(FSQ, `in vec2 uv;out vec4 o;uniform sampler2D uC,uN;uniform highp sampler2D uD;uniform vec4 uNF;uniform vec3 uRamp[4],uFog,uSky,uFw,uRt,uUp,uSun;uniform vec2 uRim;uniform float uNight,uTime,uRain,uDread,uTan,uAsp,uMotion;
float lin(ivec2 p){float z=texelFetch(uD,p,0).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),S=textureSize(uC,0)-1;float b=bayer(gl_FragCoord.xy);vec3 c=texelFetch(uC,p,0).rgb*2.;vec4 n=texelFetch(uN,p,0);float raw=texelFetch(uD,p,0).r,d=lin(p);
  if(raw>=.99999){vec2 q=uv*2.-1.;vec3 r=normalize(uFw+uRt*q.x*uTan*uAsp+uUp*q.y*uTan);float t=clamp(r.y*1.6+.05,0.,1.);t=floor(t*7.+b)/7.;c=mix(uFog,uSky,t);float s=dot(r,uSun);if(uNight<.5){if(s>.994)c=vec3(1.5,1.25,.8);else if(s+b*.03>.965)c=mix(c,vec3(1.3,.85,.5),.4);}else{if(s>.9965)c=vec3(.95,.97,.9);vec2 g=floor(r.xz/(abs(r.y)+.2)*46.);if(r.y>.04&&h21(g)>.985)c+=.5*h21(g+3.);}}
  else{float thr=.32+d*.012,edge=0.,crease=0.,rim=0.;vec3 N=n.xyz*2.-1.;
    for(int i=0;i<4;i++){ivec2 q=clamp(p+(i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1)),ivec2(0),S);vec4 m=texelFetch(uN,q,0);float e=lin(q);if(m.a>.1&&d-e>thr)edge=1.;if(n.a>.7&&m.a>.7&&abs(e-d)<thr&&dot(N,m.xyz*2.-1.)<.72&&(i==0||i==2))crease=1.;}
    if(n.a>.1){ivec2 q=clamp(p+ivec2(uRim),ivec2(0),S);if(lin(q)-d>thr*1.6)rim=1.;}
    if(crease>0.)c*=1.16;if(rim>0.)c=mix(c,c*1.15+uRamp[0]*.2,.8);if(edge>0.)c=mix(c,mix(c*.24,vec3(.07,.05,.10),.55),1.-.85*smoothstep(uNF.z,uNF.w,d));}
  if(uRain>.03){vec2 q=gl_FragCoord.xy;q.x+=q.y*.22;float col=floor(q.x/2.);float sp=230.+90.*h21(vec2(col,3.));float y=fract((q.y+uTime*sp)/(64.+40.*h21(vec2(col,9.)))+h21(vec2(col,1.)));if(h21(vec2(col,5.))<uRain*.34&&y<.1)c=mix(c,uFog*1.25+.1,.42);c*=1.-uRain*.1;}
  vec2 v=uv-.5;float vg=dot(v,v);c*=1.-vg*(.42+uNight*.5+uDread*.8);if(uDread>.01){float l=dot(c,vec3(.3,.5,.2));c=mix(c,vec3(l*1.05,l*.92,l*1.0),uDread*.5);}
  c=c/(1.+max(c-.85,0.)*.5);float L=26.;c=floor(pow(max(c,0.),vec3(.94))*L+b*.9)/L;o=vec4(c,1);}`);
  R.pOut = prog(FSQ, `in vec2 uv;out vec4 o;uniform sampler2D uC;uniform vec2 uS;void main(){o=texelFetch(uC,ivec2(gl_FragCoord.xy/uS),0);}`);
  for (const n in MODELS) { const m = MODELS[n], vb = gl.createBuffer(), ib = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 40, o); }); gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(4 + i, 1); } R.models[n] = { va, ib, c: m.count, d: new Float32Array(INST * 64), n: 0, cap: 0, id: .9 }; }
  for (const n of ['pine', 'oak', 'dead', 'bush', 'bare', 'crop', 'stump', 'rock', 'ore']) R.models[n].id = .45; for (const n of ['plank', 'found', 'farm']) R.models[n].id = .75;
  R.pva = gl.createVertexArray(); R.pvb = gl.createBuffer(); gl.bindVertexArray(R.pva); gl.bindBuffer(gl.ARRAY_BUFFER, R.pvb); gl.bufferData(gl.ARRAY_BUFFER, PMAX * 32, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null); R.nva = gl.createVertexArray();
  R.shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHN, SHN, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  R.shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R.shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.shT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  return true;
}
function worldTextures() {
  for (const k of ['tH', 'tCell', 'tL']) if (R[k]) gl.deleteTexture(R[k]);
  R.tH = tex(V, V, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST, W.H); R.cell = new Uint8Array(NN * 4); for (let c = 0; c < NN; c++) paintCell(c);
  for (let i = 0; i < W.nn; i++) if (nk(i) === 5) for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) if (hyp(a, b) < 7.5) R.cell[cellOf(nx(i) + a, nz(i) + b) * 4 + 2] = 255;
  R.tCell = tex(N, N, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST, R.cell); R.tL = tex(N, N, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR, W.light); R.dirty = false; R.shAge = 99;
}
function paintCell(c) { const o = W.occ[c], b = o && G && G.bm.get(o); R.cell[c * 4] = b ? (b.k === 'farm' ? 7 : BT[b.k].line || b.k === 'gate' || b.k === 'lantern' ? W.mat[c] : 8) : W.road[c] === 1 ? 6 : W.mat[c]; R.cell[c * 4 + 1] = W.fert[c]; R.cell[c * 4 + 3] = 255; }
HOOK.land = (c, w = 1, d = 1) => { if (!R || !R.cell) return; for (let j = -1; j <= d; j++) for (let i = -1; i <= w; i++) { const k = c + j * N + i; if (k >= 0 && k < NN) paintCell(k); } R.dirty = true; R.shAge = 99; };
function resize(W0, H0) {
  /* about 340 rows in landscape; portrait phones get a little more so 240 columns stay readable */
  const tgt = (W0 >= H0 ? 340 : Math.max(340, 232 * H0 / W0)) * R.q, s = Math.max(1, Math.round(H0 / tgt)), w = Math.ceil(W0 / s), h = Math.ceil(H0 / s); R.s = s;
  if (R.cv.width !== W0 || R.cv.height !== H0) { R.cv.width = W0; R.cv.height = H0; } if (w === R.w && h === R.h) return; R.w = w; R.h = h;
  for (const k of ['tC', 'tN', 'tD', 'tP']) if (R[k]) gl.deleteTexture(R[k]); if (!R.fb) { R.fb = gl.createFramebuffer(); R.fp = gl.createFramebuffer(); }
  R.tC = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); R.tN = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); R.tD = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); R.tP = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.tC, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, R.tN, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.tD, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fp); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.tP, 0);
}
/* colour script across the day: lit, mid, shadow, deep, fog, sky */
const SKY = [
  [0, [.30, .37, .56], [.20, .25, .42], [.115, .145, .28], [.06, .075, .17], [.10, .12, .22], [.05, .06, .15]],
  [5, [.34, .37, .55], [.23, .26, .42], [.13, .15, .29], [.07, .08, .18], [.17, .16, .27], [.09, .10, .22]],
  [6.8, [1.18, .86, .68], [.80, .62, .60], [.42, .38, .52], [.24, .22, .38], [.80, .60, .56], [.50, .50, .66]],
  [9, [1.24, 1.08, .82], [.86, .80, .70], [.49, .50, .60], [.29, .30, .44], [.82, .78, .68], [.52, .66, .76]],
  [15, [1.26, 1.06, .78], [.88, .79, .67], [.49, .48, .59], [.28, .29, .43], [.84, .76, .64], [.52, .64, .74]],
  [18, [1.36, .90, .54], [.92, .63, .50], [.48, .38, .50], [.26, .22, .38], [.90, .58, .42], [.58, .46, .58]],
  [19.4, [.95, .52, .44], [.60, .38, .44], [.30, .25, .40], [.16, .14, .28], [.50, .30, .36], [.26, .22, .40]],
  [20.6, [.33, .37, .56], [.22, .25, .42], [.125, .145, .28], [.065, .075, .17], [.11, .12, .22], [.06, .06, .16]],
  [24, [.30, .37, .56], [.20, .25, .42], [.115, .145, .28], [.06, .075, .17], [.10, .12, .22], [.05, .06, .15]]];
function skyAt(h, rain, big, fog) { let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] <= h) i++; const a = SKY[i], b = SKY[i + 1], t = clamp((h - a[0]) / (b[0] - a[0])), o = []; for (let k = 1; k < 7; k++) o.push([0, 1, 2].map(j => { let v = lerp(a[k][j], b[k][j], t); if (rain > 0) v = lerp(v, v * [.72, .8, .92][j], rain * (k < 3 ? 1 : .4)); if (big) v *= (G.mod === 'red' ? [2.3, .72, .7] : [1.5, .85, .85])[j]; if (fog && k > 4) v = v * 1.7 + .05; return v; })); return o; }
/* instance gathering */
function add(n, x, y, z, rot = 0, sy = 1, sx = sy, ph = 0, am = 0, r = 1, g = 1, b = 1, w = 1) { const m = R.models[n]; let k = m.n * INST; if (k + INST > m.d.length) { const d = new Float32Array(m.d.length * 2); d.set(m.d); m.d = d; } const d = m.d; d[k++] = x; d[k++] = y; d[k++] = z; d[k++] = rot; d[k++] = sy; d[k++] = sx; d[k++] = ph; d[k++] = am; d[k++] = r; d[k++] = g; d[k++] = b; d[k] = w; m.n++; }
function planes(m) { const p = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const a = m[3] + s * m[i], b = m[7] + s * m[4 + i], c = m[11] + s * m[8 + i], d = m[15] + s * m[12 + i], l = hyp(a, b, c); p.push([a / l, b / l, c / l, d / l]); } return p; }
const seen = (P, x, y, z, r) => { for (const p of P) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
const NM = ['pine', 'oak', 'dead', 'bush', 'rock', 'ore'], TINT = [1, 1, 1];
function gather(P, alpha, now, ui) {
  for (const n in R.models) R.models[n].n = 0; const far = CAM.dist > 170;
  for (let cz = 0; cz < CH; cz++) for (let cx = 0; cx < CH; cx++) { const x = cx * 16 + 8, z = cz * 16 + 8, y = W.H[z * V + x]; if (!seen(P, x, y + 1, z, 17)) continue;
    for (const i of W.chunk[cz * CH + cx]) { const k = i * 5, X = W.nodes[k], Z = W.nodes[k + 1], t = W.nodes[k + 2], s = W.nodes[k + 3], r = W.nodes[k + 4], g = W.grow[i]; if (g < 0) continue; if (CAM.fol > .3) { const ex = CAM.c.e[0], ez = CAM.c.e[2], ax = CAM.x - ex, az = CAM.z - ez, u = clamp(((X - ex) * ax + (Z - ez) * az) / (ax * ax + az * az + .01), -.2, .85); if (hyp(ex + ax * u - X, ez + az * u - Z) < (t < 3 ? 1.5 : .7)) continue; } const h = hAt(X, Z);
      if (W.amt[i] > 0) { const sh = W.res[i] && t < 3 ? Math.sin(now * 22) * .02 : 0; add(NM[t], X + sh, h, Z, r, t > 3 ? s * (.6 + .4 * Math.min(1, W.amt[i] / 20)) : s); } else if (t === 3) add('bare', X, h, Z, r, s); else if (t < 3) { if (g > .25) add(NM[t], X, h, Z, r, s * g * .8); if (g < .6) add('stump', X, h, Z, r, 1); } } }
  if (!far) for (const c of W.roads) if (W.road[c] === 2) { const x = c % N, z = c / N | 0; if (seen(P, x, 0, z, 2)) add('plank', x + .5, 0, z + .5, W.road[c + 1] || W.road[c - 1] ? Math.PI / 2 : 0); }
  for (const b of G.b) { const x = b.x + b.w / 2, z = b.z + b.d / 2, y = hAt(x, z); if (!seen(P, x, y + 2, z, 6)) continue; const D = BT[b.k], rot = b.r * Math.PI / 2, lit = isLit(b) || b.occ > 0 ? 1 : 0, fl = b.flash > 0 ? 2 : 1;
    let n = b.k; if (n === 'wall') { const L = c => { const o = W.occ[c], q = o && G.bm.get(o); return q && (q.k === 'wall' || q.k === 'gate'); }, c = b.z * N + b.x, h = L(c + 1) || L(c - 1), v = L(c + N) || L(c - N); if (b.lv > 1) { add(h && v ? 'wallx2' : 'wall2', x, y, z, v && !h ? Math.PI / 2 : 0, 1, 1, 0, 0, 0, 0, 0, fl); continue; } if (h && v) n = 'wallx'; else if (v) { add(b.done ? n : 'found', x, y, z, Math.PI / 2, 1, 1, 0, 0, lit, 0, 0, b.done ? fl : Math.max(.02, b.prog * .35)); if (!b.done) add('wall', x, y, z, Math.PI / 2, 1, 1, 0, 0, 0, 0, 0, b.prog * .3); continue; } }
    if (n === 'turret' && b.done) add('turhead', x, y, z, b.f || 0, 1, 1, 0, 0, 1, 1, 1, fl);
    if (n === 'tower' && b.lv > 1) n = b.lv > 4 ? 'tower3' : 'tower2';
    if (n === 'gate') { const c = b.z * N + b.x, o = G.bm.get(W.occ[c + N]) || G.bm.get(W.occ[c - N]); if (o && (o.k === 'wall' || o.k === 'gate')) { add('gate', x, y, z, Math.PI / 2, 1, 1, 0, 0, 0, 0, 0, b.done ? fl : b.prog * .3); continue; } }
    if (b.done) { const L = b.k === 'tower' ? 1 : lvOf(b), pop = (b.age < .35 && !RM.matches && b.k !== 'hall' ? 1 + Math.sin(b.age * 9) * .08 : 1) * (b.k === 'hall' ? 1 + .02 * (L - 1) : 1 + .045 * Math.min(3, L - 1) + .02 * Math.max(0, L - 4));
      if (L > 1) { const c = Math.cos(rot), s = Math.sin(rot), at = (m, u, v, k) => add(m, x + u * c + v * s, y, z - u * s + v * c, rot, k, 1); add('up' + Math.min(4, L), x, y, z, rot, 1, Math.min(b.w, b.d) / 3); if (b.k === 'store') for (let i = 0; i < L - 1; i++) at('silo', i & 1 ? 1.9 : -1.9, i < 2 ? -1 : .8, .8 + .1 * i); } add(n, x, y, z, rot, pop, 1, b.k === 'mill' ? (b.ph = (b.ph || 0) + ui.dt * (b.k === 'mill' ? .9 : .25) * (1 + W0wind())) : 0, 0, lit, 0, 0, fl); if (b.k === 'farm' && b.grow > .04) { const c = Math.cos(rot), s = Math.sin(rot), q = Math.min(1, b.grow) * (b.grow >= 1 ? .4 + .15 * (b.left ?? 5) : 1); for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { if (i > 3 && j < 1) continue; const u = -2.4 + i * .95, v = -2 + j; add('crop', x + u * c + v * s, y + .1, z - u * s + v * c, i * 1.7 + j, .15 + q * .95, .7 + q * .4); } } }
    else { add('found', x, y - .02, z, 0, 1, 1); const m = R.models.found, k = (m.n - 1) * INST; m.d[k + 5] = Math.max(b.w, b.d); if (b.w === b.d || 1) { m.d[k + 5] = Math.min(b.w, b.d); } if (b.k !== 'lantern' && !D.line) { const h = D.h * .62, S = R.models.scaf; add('scaf', x, y, z, 0, h, Math.min(b.w, b.d) + .15); if (b.w !== b.d) { const e = Math.abs(b.w - b.d) / 2; m.n--; S.n--; for (const o of [-e, e]) { const X = x + (b.w > b.d ? o : 0), Z = z + (b.d > b.w ? o : 0); add('found', X, y - .02, Z, 0, 1, Math.min(b.w, b.d)); add('scaf', X, y, Z, 0, h, Math.min(b.w, b.d) + .15); } } } add(n, x, y, z, rot, 1, 1, 0, 0, 0, 0, 0, Math.min(.99, b.prog * (D.h + .3) / 8)); }
  }
  for (const b of G.barrows) if (seen(P, b.x, hAt(b.x, b.z), b.z, 6)) add(b.hp > 0 ? siteModel(b) : 'ruin', b.x, hAt(b.x, b.z), b.z, 0, 1, 1, 0, 0, 1, 1, 1, b.flash > 0 ? 2 : 1); for (const b of G.barrows) if (b.flash > 0) b.flash -= ui.dt;
  if (G.bots) for (const b of G.bots) { const x = lerp(b.px, b.x, alpha), z = lerp(b.pz, b.z, alpha), y = yAt(x, z); if (!seen(P, x, y, z, 4)) continue; const fl = b.flash > 0 ? 2 : 1, sh = b.act === 'work' ? Math.sin(now * 40) * .03 : 0; add('bot', x, y, z, b.f, 2, 2, b.ph * .5, b.act === 'walk' ? .6 : 0, 1, 1, 1, fl); add('botsaw', x + Math.sin(b.f) * (1 + sh) + Math.cos(b.f) * .8, y + .15 + sh, z + Math.cos(b.f) * (1 + sh) - Math.sin(b.f) * .8, b.f, .5, .5, b.spin, 0, 1, 1, 1, fl); }
  const lamps = bestLv('watch') > 1; for (const v of G.v) { if (v.inside) continue; const x = lerp(v.px, v.x, alpha), z = lerp(v.pz, v.z, alpha), y = yAt(x, z); if (!seen(P, x, y, z, 2)) continue; const c = rgb(v.cloth); const an = v.act === 'walk' ? .75 : v.act === 'work' ? -1 : 0, wf = v.flash > 0 ? 2 : 1, hs = v.hero ? 1.22 : 1, geared = v.guard && (v.w || v.a); add((v.guard ? geared ? 'gbody' : 'guard' : 'folk') + lookOf(v), x, y, z, v.f, hs, hs, v.ph, an, c[0], c[1], c[2], wf); if (geared) { const g = (k, it) => { const q = it ? rgb(parseInt(QUAL[it.q][2].slice(1), 16)) : [.6, .5, .4], big = (it ? 1 + Math.min(.35, (it.lv - 1) * .05) : 1) * hs; add('g_' + k, x, y, z, v.f, GEAR[k].t === 'w' ? big : hs, GEAR[k].t === 'w' ? big : hs, v.ph, an, q[0], q[1], q[2], wf); }; g(v.w ? v.w.k : 'spear', v.w); if (v.a) g(v.a.k, v.a); } if (v.guard && lamps) add('glamp', x, y, z, v.f, hs, hs, v.ph, an, 1, 0, 0, wf); if (v.hero && v.guard) add('hero', x, y, z, v.f, hs, hs, v.ph, an, 1, 1, 1, wf); if (v.carry) { const k = rgb(RCOL[v.carry.k]); add('sack', x, y, z, v.f, 1, 1, 0, 0, k[0], k[1], k[2]); } if (UI.sel.has(v.id)) add('ring', x, y, z, now * .8, 1, v.guard ? .75 : .65, 0, 0, .75, 1.3, .8); }
  for (const e of G.e) { const x = lerp(e.px, e.x, alpha), z = lerp(e.pz, e.z, alpha), y = yAt(x, z), r = Math.max(0, e.rise), s = sizeOf(e) * (e.rage > 0 ? 1.18 : 1); if (!seen(P, x, y, z, 3 + s * 2)) continue; const hot = e.rage > 0 || e.elder, sear = !hot && litHarm(e) > 1 ? 1 : 0; if (e.elder || e.k === 'king' && s > 4) add('crown', x, y - r * 1.4 * s, z, e.f, s, s, e.ph, .8); add(e.k, x, y - r * 1.4 * Math.max(1, s * .9) + (e.k === 'wailer' ? Math.sin(now * 2 + e.id) * .12 + .1 : 0), z, e.f, s, s, e.ph, e.act === 'hit' ? -1 : .8, e.rage > 0 ? 2.3 : sear ? 1.9 : .8, e.rage > 0 ? .55 : sear ? 1.2 : .7, e.rage > 0 ? .6 : sear ? .6 : 1.3, e.flash > 0 ? 2 : hot || sear ? 1.3 : 1); if (UI.target === e.id) add('ring', x, y, z, now, 1, s * .9, 0, 0, 1.4, .4, .3); }
  for (const a of G.arrows) if (a.spit) add('d_spit', a.x, a.y, a.z, now * 9, .5); else add('arrow', a.x, a.y, a.z, a.a, 1, 1);
  for (const d of G.drops) { const y = yAt(d.x, d.z); if (seen(P, d.x, y, d.z, 1)) add(R.models['d_' + d.k] ? 'd_' + d.k : 'd_stone', d.x, y, d.z, d.id * 1.3, 1 + Math.min(.6, d.n * .06)); }
  const sb = UI.selB && G.bm.get(UI.selB); if (sb) add('ring', sb.x + sb.w / 2, hAt(sb.x + sb.w / 2, sb.z + sb.d / 2) + .05, sb.z + sb.d / 2, now * .3, 1, Math.max(sb.w, sb.d) * .72, 0, 0, 1.2, 1, .6); if (UI.mark && (UI.mark.t -= ui.dt) > 0) add('post', UI.mark.x, yAt(UI.mark.x, UI.mark.z), UI.mark.z, now * 2, 1, 1, 0, 0, UI.mark.bad ? 1.4 : .6, UI.mark.bad ? .4 : 1.3, .6);
}
const W0wind = () => G.weather.wind;
function drawModels(p, only) { for (const n in R.models) { const m = R.models[n]; if (!m.n) continue; gl.bindVertexArray(m.va); if (p.u.uId) gl.uniform1f(p.u.uId, m.id); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.c, m.n); R.draws++; } }
function upload() { for (const n in R.models) { const m = R.models[n]; if (!m.n) continue; gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); if (m.cap < m.d.length) { gl.bufferData(gl.ARRAY_BUFFER, m.d, gl.DYNAMIC_DRAW); m.cap = m.d.length; } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.d, 0, m.n * INST); } }
function render(alpha, now, dt, ghosts) {
  const C = CAM.calc(R.w / R.h), h = hour(), nt = darkness(), fog = G.mod === 'fog' && nt > .4, S = skyAt(h, G.weather.rain, G.big && nt > .5, fog); R.draws = 0; R.frame++;
  /* sun crosses the sky by day, a low moon takes over at night */
  const dayT = clamp((h - 5.5) / 14.5), a = nt > .6 ? 2.3 : lerp(-.35, Math.PI + .1, dayT), el = nt > .6 ? .85 : .42 + Math.sin(clamp(dayT) * Math.PI) * .5, sun = norm3([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * .55 * Math.cos(el) + .32]);
  if (R.dirty) { gl.bindTexture(gl.TEXTURE_2D, R.tH); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, V, V, gl.RED, gl.FLOAT, W.H); gl.bindTexture(gl.TEXTURE_2D, R.tCell); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, R.cell); R.dirty = false; }
  if (nt > 0 && R.frame % 3 === 0 || R.frame < 4) { gl.bindTexture(gl.TEXTURE_2D, R.tL); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RED, gl.UNSIGNED_BYTE, W.light); }
  gather(planes(C.vp), alpha, now, { dt }); upload(); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  /* shadow map: rebaked every third frame, snapped to texels */
  if (++R.shAge >= 3) {
    R.shAge = 0; const ext = clamp(CAM.dist * .62 * Math.max(1, R.w / R.h * .8), 14, 110), z = sun, x = norm3(cross([0, 1, 0], z)), y = cross(z, x), t = [CAM.x, CAM.y, CAM.z], tx = 2 * ext / SHN, px = Math.round((x[0] * t[0] + x[1] * t[1] + x[2] * t[2]) / tx) * tx, py = Math.round((y[0] * t[0] + y[1] * t[1] + y[2] * t[2]) / tx) * tx, pz = z[0] * t[0] + z[1] * t[1] + z[2] * t[2] + 120, e = [0, 1, 2].map(i => x[i] * px + y[i] * py + z[i] * pz);
    R.sm = M4.mul(M4.ortho(ext, 1, 260), M4.view(e, x, y, z)); gl.bindFramebuffer(gl.FRAMEBUFFER, R.shF); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(R.pShad.p); gl.uniformMatrix4fv(R.pShad.u.uVP, false, R.sm); gl.uniform1f(R.pShad.u.uTime, now); gl.uniform1f(R.pShad.u.uWind, RM.matches ? .2 : .4 + G.weather.wind); drawModels(R.pShad);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fb); gl.viewport(0, 0, R.w, R.h); gl.clearColor(S[4][0] * .5, S[4][1] * .5, S[4][2] * .5, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.shT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.tL); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.tH); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, R.tCell);
  const ramp = new Float32Array([...S[0], ...S[1], ...S[2], ...S[3]]), fk = fog ? .72 : 1, fogA = (CAM.fol * 26 + (1 - CAM.fol) * CAM.dist * 1.35) * fk, fogB = (CAM.fol * 75 + (1 - CAM.fol) * (CAM.dist * 2.1 + 60)) * fk;
  const use = p => { gl.useProgram(p.p); const u = p.u; gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uRamp, ramp); gl.uniform3fv(u.uFog, S[4]); gl.uniform3fv(u.uEye, C.e); gl.uniform3f(u.uLamp, 1.15, .72, .34); gl.uniform4f(u.uFogR, fogA, fogB, CAM.y, 0); gl.uniform1f(u.uNight, nt); gl.uniform1f(u.uTime, now % 1000); gl.uniform1f(u.uMist, (nt * .95 + G.weather.rain * .25) * (fog ? 1.6 : 1)); gl.uniform1i(u.uShad, 0); gl.uniform1i(u.uLight, 1); gl.uniform1i(u.uH, 2); gl.uniform1i(u.uCell, 3); gl.uniformMatrix4fv(u.uSM, false, R.sm); if (u.uWind) gl.uniform1f(u.uWind, RM.matches ? .2 : .4 + G.weather.wind); return u; };
  const P = planes(C.vp); gl.bindVertexArray(R.nva); let u = use(R.pLand); const g = UI.grid; gl.uniform4f(u.uGrid, g ? g.x : 0, g ? g.z : 0, g ? g.r : 0, g ? 1 : 0); gl.uniform1f(u.uOver, UI.build === 'farm' ? 1 : UI.build === 'mine' ? 2 : 0);
  for (let j = 0; j < CH / 2; j++) for (let i = 0; i < CH / 2; i++) if (seen(P, i * 32 + 16, 6, j * 32 + 16, 26)) { gl.uniform2f(u.uC, i * 32, j * 32); gl.drawArrays(gl.TRIANGLES, 0, 6144); R.draws++; }
  u = use(R.pWater); gl.uniform1f(u.uWN, N); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); u = use(R.pInst); gl.uniform1f(u.uGhost, 0); drawModels(R.pInst);
  if (ghosts && ghosts.length) { for (const bad of [0, 1]) { const l = ghosts.filter(q => !!q.bad === !!bad); if (!l.length) continue; for (const n in R.models) R.models[n].n = 0; for (const q of l) add(q.m, q.x, q.y, q.z, q.r, 1, q.s || 1); upload(); gl.uniform1f(u.uGhost, 1 + bad); drawModels(R.pInst); } }
  const n = FX.fill(R.w); if (n) { u = use(R.pPart); gl.uniform1f(u.uPx, R.h / (2 * Math.tan(C.fov / 2))); gl.bindVertexArray(R.pva); gl.bindBuffer(gl.ARRAY_BUFFER, R.pvb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, FX.buf, 0, n * 8); gl.drawArrays(gl.POINTS, 0, n); }
  /* post */
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fp); gl.disable(gl.DEPTH_TEST); gl.useProgram(R.pPost.p); u = R.pPost.u; [R.tC, R.tN, R.tD].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(u.uC, 0); gl.uniform1i(u.uN, 1); gl.uniform1i(u.uD, 2);
  gl.uniform4f(u.uNF, C.near, C.far, fogA * .8, fogB); gl.uniform3fv(u.uRamp, ramp); gl.uniform3fv(u.uFog, S[4]); gl.uniform3fv(u.uSky, S[5]); gl.uniform3fv(u.uFw, C.f); gl.uniform3fv(u.uRt, C.r); gl.uniform3fv(u.uUp, C.u); gl.uniform3fv(u.uSun, sun); gl.uniform1f(u.uTan, Math.tan(C.fov / 2)); gl.uniform1f(u.uAsp, R.w / R.h);
  const sx = sun[0] * C.r[0] + sun[1] * C.r[1] + sun[2] * C.r[2]; gl.uniform2f(u.uRim, sx >= 0 ? 1 : -1, 1); gl.uniform1f(u.uNight, nt); gl.uniform1f(u.uTime, now % 1000); gl.uniform1f(u.uRain, G.weather.rain); gl.uniform1f(u.uDread, UI.dread || 0); gl.bindVertexArray(R.nva); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.cv.width, R.cv.height); gl.useProgram(R.pOut.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.tP); gl.uniform1i(R.pOut.u.uC, 0); gl.uniform2f(R.pOut.u.uS, R.s, R.s); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
}
/* ---------- particles ---------- */
const PMAX = 1300;
const FX = {
  l: [], buf: new Float32Array(PMAX * 8),
  add(x, y, z, vx, vy, vz, life, size, col, g = 6, a = .99) { if (this.l.length < PMAX) this.l.push({ x, y, z, vx, vy, vz, t: life, L: life, s: size, c: typeof col === 'number' ? rgb(col) : col, g, a }); },
  burst(k, x, y, z, n = 6) {
    if (CAM && hyp(x - CAM.x, z - CAM.z) > CAM.dist * 1.6 + 25) return;
    for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(.4, 1.6), c = Math.cos(a) * s, d = Math.sin(a) * s;
      if (k === 'chip') this.add(x, y, z, c, rnd(1, 3), d, .6, .13, pick([0xd0a070, 0x9a6a42])); else if (k === 'stone') this.add(x, y, z, c, rnd(1, 3), d, .6, .13, pick([0xb8b4ba, 0x7f7a88])); else if (k === 'leaf') this.add(x + c * .5, y, z + d * .5, c, rnd(0, 1.5), d, 1.3, .15, pick([0xc8743a, 0xd8a040, 0x7c8848]), 1.6);
      else if (k === 'dust') this.add(x + c * n * .12, y + .2, z + d * n * .12, c * .7, rnd(.3, 1), d * .7, 1.1, .34, pick([0xcbb896, 0xb09a7c]), -.2, .7); else if (k === 'rubble') { this.add(x + c, y + .4, z + d, c * 1.6, rnd(2, 5), d * 1.6, 1.2, .26, pick([0x8f8a90, 0x6e4a38, 0xa8483a])); if (i & 1) this.add(x + c * 1.4, y + .3, z + d * 1.4, c, .8, d, 1.8, .5, 0xb09a7c, -.3, .7); }
      else if (k === 'smoke') this.add(x, y, z, rnd(-.1, .1) + .25, rnd(.7, 1.1), rnd(-.1, .1), 2.6, .3, pick([0xc9c0bc, 0xa9a2a8]), -.12, .62); else if (k === 'spark') this.add(x, y, z, c * 1.5, rnd(2, 4.5), d * 1.5, .8, .1, pick([0xffd87a, 0xff9a4a]), 7, 1.5); else if (k === 'fire') this.add(x + c * .7, y, z + d * .7, c * .3, rnd(1, 2.6), d * .3, .9, .3, pick([0xff9a4a, 0xf0602c, 0xffd87a]), -1, 1.6);
      else if (k === 'ash') this.add(x, y, z, c * .8, rnd(.4, 1.8), d * .8, 1.3, .16, pick([0x2a2438, 0x4a4258, 0x8a7f96]), -.4); else if (k === 'rise') this.add(x + c * .5, y + .1, z + d * .5, c * .5, rnd(1, 2.4), d * .5, .9, .22, pick([0x3a3040, 0x5c4034])); else if (k === 'taken') this.add(x + c * .6, y, z + d * .6, -c * .4, rnd(.4, 2), -d * .4, 1.6, .26, pick([0x1a1424, 0x3a3052, 0x57e0b8]), -.5);
      else if (k === 'hit') this.add(x, y, z, c, rnd(1, 2), d, .4, .13, 0xe05a48); else if (k === 'level') this.add(x + c * .3, y, z + d * .3, 0, rnd(.8, 1.6), 0, 1, .12, 0xffe08a, -.3, 1.6); else if (k === 'bubble') this.add(x + c * .4, y, z + d * .4, 0, rnd(.6, 1.4), 0, 1.1, .16, pick([0xa8f060, 0xc79aff, 0x8fd0b8]), -.3, 1.4); else if (k === 'flask') this.add(x, y, z, c * 2.5, rnd(1, 4), d * 2.5, .7, .14, pick([0xd8f0ff, 0xb8d8e8]), 8, 1.2); else if (k === 'spit') this.add(x, y, z, c, rnd(.5, 2), d, .6, .16, pick([0xb8f060, 0x7fae4a]), 6, 1.4); else if (k === 'howl') this.add(x, y, z, c * 4, .3, d * 4, .8, .2, 0xff7a6a, 0, 1.4); }
  },
  /* a cloud is a patch of slow, rising puffs in the colour of what it does */
  clouds(dt) { for (const q of G.clouds) for (const kind of q.x2 ? [q.k, q.x2] : [q.k]) { const C = { fire: [0xff9a4a, 0xf0602c, 0xffd87a], bright: [0xfff2b8, 0xffe08a, 0xffffff], glow: [0xc8ff5a, 0x8fe03a, 0xf0ffb0], frost: [0xbfe4ff, 0x7fb4f0, 0xffffff], acid: [0xa8f060, 0x7fae4a, 0xe8ff8a], sleep: [0xc79aff, 0x8a6ae0, 0xe0d0ff], might: [0xff8a5a, 0xe04a3a, 0xffc08a], stone: [0xb8b4ba, 0x8f8a98, 0xdcd8e0], heal: [0x8fe0a8, 0xb8f0c8, 0x5fc08a], rage: [0xff4a5a, 0xc02a50, 0x8a1a4a], dark: [0x1a1424, 0x2a2040, 0x3a2c5a], foes: [0xb8406a, 0x7a2a5a, 0xe07a9a] }[kind]; let n = dt * q.r * q.r * (kind === 'fire' || kind === 'glow' ? 6 : 3.6); while (n > 0) { if (n < 1 && Math.random() > n) break; n--; const a = rnd(TAU), r = Math.sqrt(Math.random()) * q.r, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, y = yAt(x, z), f = kind === 'fire'; this.add(x, y + rnd(.1, .6), z, rnd(-.3, .3), f ? rnd(1, 2.4) : rnd(.3, .9), rnd(-.3, .3), f ? .9 : 1.5, f ? rnd(.25, .4) : rnd(.35, .6), pick(C), -.1, kind === 'dark' ? .85 : f || kind === 'bright' || kind === 'glow' ? 1.6 : .8); if (kind === 'heal' && Math.random() < .12) this.add(x, y + 1, z, 0, 1, 0, 1, .16, 0xeafff0, -.2, 1.6); } } },
  /* the night 10 victory: rockets climb from the main hall and burst, and strings of firecrackers go off at its door. show = seconds left */
  show: 0, rk: [],
  party(dt) {
    const H = G && G.hall; if (!H || G.demo) { this.show = 0; this.rk = []; return; } const cx = H.x + H.w / 2, cz = H.z + H.d / 2, C = [0xffd87a, 0xff5a4a, 0x57e0b8, 0x8fc4ff, 0xe08aff, 0xffffff];
    if ((this.show -= dt) > 0) {
      if (Math.random() < dt * 2.6 || this.show > 15.6 && !this.rk.length) { const x = cx + rnd(-1.6, 1.6), z = cz + rnd(-1.6, 1.6); this.rk.push({ x, y: hAt(cx, cz) + BT.hall.h * .8, z, vx: rnd(-4, 4), vy: rnd(4.5, 8), vz: rnd(-4, 4), t: rnd(.7, 1.1), c: pick(C) }); HOOK.snd('whizz', x, z); }
      if (Math.random() < dt * 9) { const x = cx + rnd(-3.4, 3.4), z = cz + H.d / 2 + rnd(.6, 1.8), y = hAt(x, z) + .3; for (let i = 0; i < 5; i++) this.add(x, y, z, rnd(-2, 2), rnd(1.5, 4), rnd(-2, 2), .45, .13, pick([0xffd87a, 0xff5a4a]), 7, 1.7); this.add(x, y, z, .2, .7, 0, 1.1, .3, 0xc9c0bc, -.1, .6); HOOK.snd('crackle', x, z); }
    }
    for (let i = this.rk.length - 1; i >= 0; i--) { const r = this.rk[i]; r.t -= dt; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; this.add(r.x, r.y, r.z, 0, -.6, 0, .4, .16, 0xffe08a, 0, 1.6); if (r.t > 0) continue; this.rk.splice(i, 1); HOOK.snd('boom', r.x, r.z); for (let k = 0; k < 90; k++) { const a = rnd(TAU), u = rnd(-1, 1), q = Math.sqrt(1 - u * u), v = rnd(4.2, 5.4); this.add(r.x, r.y, r.z, Math.cos(a) * q * v, u * v + .8, Math.sin(a) * q * v, rnd(.9, 1.5), .3, k % 5 ? r.c : 0xffffff, 2, 1.7); } }
  },
  step(dt) { if (this.show > 0 || this.rk.length) this.party(dt); if (G && dt > 0 && G.clouds.length) this.clouds(dt); const l = this.l; for (let i = l.length - 1; i >= 0; i--) { const p = l[i]; p.t -= dt; if (p.t <= 0) { l[i] = l[l.length - 1]; l.pop(); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const h = p.g > 2 ? hAt(p.x, p.z) + .04 : -9; if (p.y < h) { p.y = h; p.vx = p.vz = p.vy = 0; } }
    if (G && dt > 0) { for (const e of G.e) if (Math.random() < dt * 5 && litHarm(e) > 1) this.burst('fire', e.x, yAt(e.x, e.z) + sizeOf(e), e.z, 1); for (const b of G.b) if (b.done && Math.random() < dt * 1.6) { const o = { cottage: [.75, 3.6, -.5], chandler: [.6, 3, -.6], hall: [-1.4, 5.1, -.6], bakery: [1.05, 3.3, -.2], smithy: [1, 3.5, -.4], alch: [1.05, 2.8, -.95] }[b.k]; if (o && (b.k === 'cottage' || b.k === 'hall' ? b.occ > 0 || darkness() > .4 : b.busy > 0)) { const a = b.r * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), x = b.x + b.w / 2, z = b.z + b.d / 2; this.burst('smoke', x + o[0] * c + o[2] * s, hAt(x, z) + o[1], z - o[0] * s + o[2] * c, 1); } if (b.hp < b.max * .4) this.burst('fire', b.x + rnd(b.w), hAt(b.x, b.z) + 1.4, b.z + rnd(b.d), 1); }
      if (darkness() > .8 && Math.random() < dt * 5) { const a = rnd(TAU), r = rnd(4, 24); this.add(CAM.x + Math.cos(a) * r, CAM.y + rnd(.6, 2.2), CAM.z + Math.sin(a) * r, rnd(-.3, .3), rnd(-.1, .3), rnd(-.3, .3), 2.5, .09, 0xd8f07a, 0, 1.5); } if (darkness() < .3 && Math.random() < dt * 2.5 * G.weather.wind) { const a = rnd(TAU), r = rnd(4, 26); this.add(CAM.x + Math.cos(a) * r, CAM.y + rnd(2, 5), CAM.z + Math.sin(a) * r, 1.4, -.5, .4, 4, .14, pick([0xc8743a, 0xd8a040]), .02); } } },
  fill() { const B = this.buf; let k = 0; for (const p of this.l) { B[k++] = p.x; B[k++] = p.y; B[k++] = p.z; B[k++] = p.s; B[k++] = p.c[0]; B[k++] = p.c[1]; B[k++] = p.c[2]; B[k++] = p.a >= 1 ? 1 + Math.min(.99, p.t / p.L * 1.6) : Math.min(.98, p.a * Math.min(1, p.t / p.L * 1.7)); } return this.l.length; }
};
HOOK.fx = (k, x, y, z, n) => { if (R) FX.burst(k, x, y, z, n); };
/* ---------- cameras ---------- */
const CAM = {
  mode: 'iso', x: 128, y: 2, z: 128, yaw: .75, pitch: .72, dist: 52, fov: .5, fol: 0, tx: 128, tz: 128, tyaw: .75, isoYaw: .75, tdist: 52, topDist: 150, fdist: 7, fyaw: 0, who: 0, shake: 0,
  set(m) { if (m === 'follow' && !G.v.some(v => v.id === this.who && !v.gone)) { const v = G.v.find(v => UI.sel.has(v.id)) || G.v.find(v => !v.inside && !v.guard) || G.v.find(v => !v.inside) || G.v[0]; if (!v) return; this.who = v.id; this.fyaw = 0; } this.mode = m; },
  next() { this.set({ iso: 'top', top: 'follow', follow: 'iso' }[this.mode]); },
  zoom(f) { if (this.mode === 'follow') this.fdist = clamp(this.fdist * f, 4, 16); else if (this.mode === 'top') this.topDist = clamp(this.topDist * f, 60, N * 1.25); else this.tdist = clamp(this.tdist * f, 16, 150); },
  rotate(a) { if (this.mode === 'follow') this.fyaw += a; else if (this.mode === 'iso') { this.isoYaw += a; } },
  pan(dx, dz) { this.tx = clamp(this.tx + dx, 6, N - 6); this.tz = clamp(this.tz + dz, 6, N - 6); if (this.mode === 'follow') this.mode = 'iso'; },
  update(dt, alpha) {
    const k = 1 - Math.exp(-dt * 7), s = 1 - Math.exp(-dt * 4.5); let yaw, pit, dis, fov, fol = 0, x = this.tx, z = this.tz, y;
    if (this.mode === 'top') { yaw = 0; pit = 1.5; dis = this.topDist; fov = .5; } else if (this.mode === 'follow') {
      const v = G.v.find(v => v.id === this.who); if (!v) { this.mode = 'iso'; return; } x = this.tx = lerp(v.px, v.x, alpha); z = this.tz = lerp(v.pz, v.z, alpha); const ins = v.inside && G.bm.get(v.inside); this.fbase = angLerp(this.fbase || 0, v.f, 1 - Math.exp(-dt * 1.6)); if (!(this.swT > LOOP.t)) { this.swT = LOOP.t + .5; const by = this.fbase + Math.PI + this.fyaw; let q = -1; if (!ins) for (const o of [0, this.sw || 0, .5, -.5, 1, -1, 1.7, -1.7, 2.5, -2.5]) { const d = this.clear(by + o, this.fdist) - Math.abs(o - (this.sw || 0)) * .3 - Math.abs(o) * .2; if (d > q + .05) { q = d; this.swW = o; } } } this.sw = lerp(this.sw || 0, this.swW || 0, s * .6); yaw = this.fbase + Math.PI + this.fyaw + this.sw; pit = ins ? .42 : .24; dis = ins ? this.fdist * 1.9 : this.fdist; fov = .95; fol = 1;
    } else { yaw = this.isoYaw; pit = this.tdist < 34 ? lerp(.56, .72, (this.tdist - 16) / 18) : .72; dis = this.tdist; fov = .5; }
    y = Math.max(0, hAt(x, z)) + (fol ? 1.2 : .6); if (!RM.matches && G.demo) yaw += 0;
    this.x += (x - this.x) * (fol ? 1 - Math.exp(-dt * 12) : k * 1.4 > 1 ? 1 : k * 1.4); this.z += (z - this.z) * (fol ? 1 - Math.exp(-dt * 12) : k * 1.4 > 1 ? 1 : k * 1.4); this.y += (y - this.y) * s; this.yaw = angLerp(this.yaw, yaw, k); this.pitch += (pit - this.pitch) * s; this.dist = Math.exp(lerp(Math.log(this.dist), Math.log(dis), k)); this.fov += (fov - this.fov) * s; this.fol += (fol - this.fol) * s; this.shake = Math.max(0, this.shake - dt * 1.4);
  },
  /* how far back the walking camera can sit before a building blocks it */
  clear(yaw, dist) { const cx = Math.cos(.24) * Math.sin(yaw), cz = Math.cos(.24) * Math.cos(yaw); for (let t = .6; t < dist; t += .25) { const X = this.x + cx * t, Z = this.z + cz * t, b = G.bm.get(W.occ[cellOf(X, Z)]); if (b && b.k !== 'farm' && b.k !== 'lantern' && this.y + .24 * t < hAt(X, Z) + BT[b.k].h * .8) return Math.max(1.8, t - .5); } return dist; },
  calc(asp) {
    let dist = this.dist; if (this.fol > .5) { const who = G.v.find(v => v.id === this.who), c = who && who.inside ? dist : this.clear(this.yaw, dist); this.clip = c < (this.clip || c) ? c : lerp(this.clip || c, c, .08); dist = this.clip; } else this.clip = 0;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), z = [cp * Math.sin(this.yaw), sp, cp * Math.cos(this.yaw)], q = RM.matches ? 0 : this.shake * .25, t = [this.x + rnd(-q, q), this.y + rnd(-q, q), this.z], e = [t[0] + z[0] * dist, t[1] + sp * dist, t[2] + z[2] * dist]; const g = hAt(e[0], e[2]) + .7; if (e[1] < g) e[1] = g;
    const f = norm3([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm3(cross([0, 1, 0], f)), u = cross(f, x), fov = asp < 1 ? 2 * Math.atan(Math.tan(this.fov / 2) * Math.min(1.35, 1 / Math.sqrt(asp))) : this.fov, near = Math.max(.3, this.dist * .08), far = this.dist * 3.4 + 220;
    return this.c = { e, f: [-f[0], -f[1], -f[2]], r: x, u, fov, near, far, asp, vp: M4.mul(M4.persp(fov, asp, near, far), M4.view(e, x, u, f)) };
  },
  ray(nx0, ny) { const c = this.c, t = Math.tan(c.fov / 2); return norm3([0, 1, 2].map(i => c.f[i] + c.r[i] * nx0 * t * c.asp + c.u[i] * ny * t)); },
  /* march the heightfield; optionally stop at buildings */
  hit(nx0, ny, solid) { const c = this.c, d = this.ray(nx0, ny), e = c.e; let t = 0; for (let i = 0; i < 2200; i++) { const x = e[0] + d[0] * t, y = e[1] + d[1] * t, z = e[2] + d[2] * t; if (x < 0 || z < 0 || x >= N || z >= N) { if (y < 0) return null; t += .8; continue; } const g = Math.max(0, hAt(x, z)); if (solid) { const o = W.occ[cellOf(x, z)]; if (o) { const b = G.bm.get(o); if (b && y < g + (b.done ? BT[b.k].h * .72 : .8)) return { x, z, b }; } } if (y <= g) return { x, z, b: solid && W.occ[cellOf(x, z)] ? G.bm.get(W.occ[cellOf(x, z)]) : null }; t += Math.max(.06, Math.min(3, (y - g) * (solid ? .18 : .4))); } return null; },
  project(x, y, z) { const m = this.c.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return w <= 0 ? null : [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w]; }
};
