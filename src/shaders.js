export const screenVertex = `
varying vec2 vUv;
void main() { vUv=uv; gl_Position=vec4(position.xy, 0.99999, 1.0); }
`;

export const waterFragment = `
precision highp float;
varying vec2 vUv;
uniform float uTime, uAspect;
uniform vec2 uLook;
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p) {
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float layers(vec2 p) { return .58*noise2(p)+.28*noise2(p*2.07+11.4)+.14*noise2(p*4.19-4.8); }
void main() {
  vec2 uv=vUv;
  float y=uv.y, time=uTime*.11;
  float sun=.67+.12*sin(uLook.x*.8);
  float dx=(uv.x-sun)*uAspect;
  float cone=dx/(1.32-y+.045*uLook.y)+.022*sin(uv.y*4.1+dx*2.6+time*.14);
  float cloud=layers(vec2(uv.x*uAspect*3.8+sin(uLook.x)*.5-time*.13,y*2.3+time*.09));
  vec3 water=mix(vec3(.015,.058,.081),vec3(.050,.239,.279),pow(y,.80));
  float sky=exp(-dx*dx*.98)*(.23+.77*y*y);
  water+=sky*vec3(.035,.163,.163);
  float broad=layers(vec2(cone*4.5+time*.06,1.9+time*.08));
  float middle=noise2(vec2(cone*16.+2.5+time*.1,time*.10));
  float fine=noise2(vec2(cone*44.+time*.17,time*.18+5.));
  float beams=pow(broad,2.)*.98+pow(middle,4.)*.27+pow(fine,6.)*.085;
  float lit=beams*exp(-abs(cone)*.43)*(.12+.88*pow(y,.90))*(.66+.6*cloud);
  water+=lit*vec3(.27,.40,.37);
  water+=(cloud-.50)*vec3(.033,.077,.081);
  // Refracted light on the underside of the distant surface.
  float horizon=.76+.032*sin(uv.x*3.+uLook.x);
  float surface=smoothstep(horizon,1.06,y);
  vec2 sheet=vec2(dx*4.2/(.19+abs(y-horizon)),(y-horizon)*61.);
  float wave=noise2(sheet*vec2(.82,.64)+vec2(time*.19,time*.26));
  float ripple=pow(max(0.,1.-abs(wave-.53)*5.3),3.);
  water+=surface*(.16+.84*sky)*(ripple*.076+wave*.050)*vec3(.60,.71,.65);
  // Distant submerged ridges disappear into the water column.
  float coast=uv.x*3.5*uAspect+sin(uLook.x)*.72;
  float ridge=.055+.100*noise2(vec2(coast*.78,8.))+.026*noise2(vec2(coast*3.7,4.));
  water=mix(water,vec3(.017,.090,.108),.43*(1.-smoothstep(ridge-.028,ridge+.026,y)));
  float bank=.018+.064*noise2(vec2(coast*1.3+7.,3.))+.011*noise2(vec2(coast*7.,1.));
  water=mix(water,vec3(.011,.058,.075),.55*(1.-smoothstep(bank-.016,bank+.017,y)));
  float vignette=1.-.24*pow(abs(uv.x-.5)*1.65,2.)-.11*pow(1.-y,3.);
  water*=vignette;
  water+=(hash(gl_FragCoord.xy)-.5)*.012;
  gl_FragColor=vec4(water,1.);
}
`;

export const fishVertex = `
precision highp float;
attribute vec3 pWhale, pManta, pNettle;
attribute vec4 nWhale, nManta, nNettle, traits;
attribute float scaleTone;
uniform vec3 uWeights;
uniform float uTime, uSwim, uImmersion;
uniform vec4 uPulses[3];
varying vec3 vColor, vFish;
varying float vDetail;
const float TAU=6.28318530718;
vec3 safeUnit(vec3 a) {return a*inversesqrt(max(dot(a,a),.00001));}
void main() {
  float t=uTime, phase=traits.x*TAU;
  vec3 w=pWhale, m=pManta, j=pNettle;
  float tail=1.-smoothstep(-6.50,.6,w.x);
  w.y+=tail*tail*.64*sin(t*1.08+w.x*.43)+.08*sin(t*.46);
  w.z+=tail*.27*sin(t*.83+w.x*.48)+.07*sin(t*.58+w.x*.49);
  w.y+=.18*smoothstep(1.45,3.65,abs(w.z))*sin(t*.87-w.x*.28);
  float wing=pow(clamp(abs(m.x)/7.05,0.,1.),1.55);
  m.y+=wing*1.13*sin(t*.99-abs(m.x)*.25)+.09*sin(t*.58);
  m.x+=smoothstep(2.,7.,-m.z)*.43*sin(t*.97+m.z*.83);
  float dangling=1.-smoothstep(-4.7,.83,j.y);
  float bell=1.-dangling;
  j.xz*=1.+bell*.050*sin(t*1.43);
  j.y+=bell*.16*cos(t*1.43)+.09*sin(t*.62);
  j.x+=dangling*(.40*sin(t*.88+j.y*.74)+.14*sin(t*1.27+j.z));
  j.z+=dangling*.31*sin(t*.72+j.y*.86+j.x*.31);
  vec3 p=w*uWeights.x+m*uWeights.y+j*uWeights.z;
  vec4 shell=nWhale*uWeights.x+nManta*uWeights.y+nNettle*uWeights.z;
  vec3 n=safeUnit(shell.xyz);
  vec3 lane=vec3(sin(p.y*1.24+p.z*.72+t*.48),cos(p.x*.62+p.z*.88-t*.36),sin(p.x*.51-p.y*.86+t*.43));
  p+=lane*(.035+.035*traits.w)+n*.035*sin(t*.94+phase);
  p+=uSwim*(lane*(.52+1.52*traits.z)+vec3(.16*sin(phase),.57*sin(phase+t*.42),.52*cos(phase)));
  vec3 flow=vec3(1.,.05+.085*cos(p.x*.65+t),.14*sin(p.y*1.2+t*.32))*uWeights.x
    +vec3(.66*sin(p.x*.38)+.13,.08+wing*.24*cos(t-abs(m.x)*.25),.91)*uWeights.y
    +mix(safeUnit(vec3(-j.z,.24,j.x+.01)),safeUnit(vec3(.36*sin(j.y*1.35+j.x),-1.,.27*cos(j.y*1.2+j.z))),1.-smoothstep(.15,.96,j.y))*uWeights.z;
  flow-=n*dot(n,flow)*.86;
  // Nearby swimmers share a current while tracing their own small circuits.
  vec3 along=safeUnit(flow), around=safeUnit(cross(n,along));
  float circuit=t*.87+p.x*.53+p.z*.46+phase*.19;
  float range=(.21+.26*traits.z)*(1.-uWeights.z*.46);
  p+=range*(along*sin(circuit)+around*.51*cos(circuit));
  flow+=around*.29*cos(circuit);
  flow+=lane*(.11+.25*uSwim)+vec3(0.,.075*sin(phase+t*.72),.055*cos(phase));
  float flash=0.;
  for(int i=0;i<3;i++){
    float age=t-uPulses[i].w;
    if(age>=0. && age<8.) {
      vec3 d=p-uPulses[i].xyz;
      float dist=length(d), since=age-dist*.115;
      float wake=max(since,0.);
      float kick=(1.-exp(-wake*5.8))*exp(-wake*.79)*exp(-dist*.137);
      vec3 dir=safeUnit(d+lane*.21+vec3(.001));
      vec3 eddy=safeUnit(cross(dir,vec3(.17,1.,.30)));
      p+=kick*((3.2+3.4*traits.z)*dir+eddy*(.42+1.15*traits.w)+lane*.68);
      flow+=kick*(dir*3.6+eddy);
      flash+=exp(-abs(since-.16)*5.1)*exp(-dist*.15);
    }
  }
  vec3 forward=safeUnit(flow+vec3(.0001,0.,0.));
  vec3 side=safeUnit(cross(forward,abs(forward.y)>.96?vec3(0,0,1):vec3(0,1,0)));
  vec3 up=safeUnit(cross(side,forward));
  float bank=(traits.y-.5)*1.38+.45*sin(p.x*.93+p.z*.42-t*1.23+phase*.34)+n.z*.23;
  mat3 basis=mat3(forward,up*cos(bank)+side*sin(bank),side*cos(bank)-up*sin(bank));
  float scale=(.188+.128*traits.y+.054*traits.w)*(1.+.20*uWeights.z);
  vec3 local=position*vec3(.93+.14*traits.z,.84+.30*traits.w,.89+.20*traits.x);
  float beat=t*(6.4+3.1*traits.w)+phase*4.;
  local.z+=max(-local.x,0.)*max(-local.x,0.)*.40*sin(beat+local.x*3.);
  vec3 pos=p+basis*local*scale;
  vec3 fishN=safeUnit(basis*normal);
  vec3 eye=safeUnit(cameraPosition-p);
  vec3 sun=normalize(vec3(-.20,.82,.52));
  vec3 halfWay=safeUnit(sun+eye);
  float shellLight=max(dot(n,sun),0.);
  float shellFacing=dot(n,eye);
  float faceLight=.40+.60*max(dot(fishN,sun),0.);
  float caustic=.5+.5*sin(p.x*2.56+p.z*2.1+sin(p.x*.73-p.y*1.05+t*.38)*2.35+t*.62);
  float causticLight=pow(caustic,5.)*(.23+.77*shellLight);
  float pigment=clamp(shell.w+.25*(traits.z-.5),0.,1.);
  vec3 deep=mix(vec3(.077,.207,.250),vec3(.235,.135,.135),uWeights.z);
  vec3 scaleColor=mix(vec3(.77,.87,.82),vec3(.97,.70,.50),uWeights.z);
  vec3 ink=mix(deep,scaleColor,.16+.76*pigment);
  float exposure=(.63+.40*shellLight+.13*max(shellFacing,0.))*(.58+.51*faceLight);
  exposure*=mix(.64,1.,smoothstep(-.42,.15,shellFacing));
  float glint=pow(max(dot(fishN,halfWay),0.),16.)*(.33+.67*traits.w);
  float shimmer=pow(max(0.,sin(p.x*2.7-p.y*.94+t*.87+phase*.5)),7.);
  float rim=pow(1.-clamp(abs(shellFacing),0.,1.),3.)*(.22+.78*shellLight);
  vColor=ink*exposure*(.67+.64*scaleTone)+causticLight*vec3(.16,.205,.17);
  vColor+=glint*vec3(.69,.76,.65)+rim*vec3(.22,.32,.31)+shimmer*shellLight*.065;
  float countershade=mix(.54,1.23,smoothstep(.18,.80,pigment));
  vColor*=mix(countershade,1.,uWeights.z*.63);
  vec2 eyeMark=(pWhale.xy-vec2(3.46,.18))/vec2(.245,.15);
  float eyeSpot=exp(-dot(eyeMark,eyeMark));
  float jawY=.11+(pWhale.x-3.5)*.145;
  float lip=exp(-pow(abs(pWhale.y-jawY)/.092,2.))*smoothstep(3.45,4.16,pWhale.x);
  float marking=clamp(uWeights.x*(eyeSpot*.93+lip*.64),0.,.91);
  vColor=mix(vColor,vec3(.033,.083,.102),marking);
  vColor+=flash*vec3(.34,.45,.33)+uSwim*.047;
  vColor=mix(vColor,vec3(.058,.193,.222),clamp((length(cameraPosition-p)-12.)*.003,0.,.14));
  vColor=mix(vColor,vec3(.090,.243,.263),uImmersion*.60*(1.-exp(-length(cameraPosition-p)*.092)));
  vFish=position;vDetail=1.-smoothstep(4.,11.5,length(cameraPosition-p));
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}
`;
export const fishFragment = `
varying vec3 vColor,vFish;
varying float vDetail;
void main(){
  vec3 col=vColor;
  if(vDetail>.012 && vFish.x>-.49){
    vec2 p=vFish.xy;
    float body=smoothstep(.012,.047,abs(vFish.z));
    float lateral=.005+.017*sin((p.x+.41)*3.8);
    float stripe=exp(-abs(p.y-lateral)*167.)*body;
    vec3 close=col+stripe*vec3(.138,.102,.026);
    vec2 scales=vec2(p.x*25.,p.y*55.);
    scales.x+=.5*mod(floor(scales.y),2.);
    vec2 cell=fract(scales)-.5;
    float scaleArc=abs(length(vec2(cell.x+.34,cell.y))-.55);
    float plates=(1.-smoothstep(.012,.12,scaleArc))*body*(1.-smoothstep(.17,.29,p.x));
    close+=plates*vec3(.039,.050,.053);
    float gill=exp(-abs(p.x-(.228+.031*cos(p.y*24.)-.12*p.y))*178.)*body*(1.-smoothstep(.066,.113,abs(p.y)));
    close*=1.-.23*gill;
    vec2 eye=p-vec2(.354,.028);
    float d=length(eye), aa=max(.0012,fwidth(d));
    close=mix(close,vec3(.70,.65,.39),(1.-smoothstep(.021-aa,.021+aa,d))*body);
    close=mix(close,vec3(.024,.046,.054),(1.-smoothstep(.014-aa,.014+aa,d))*body);
    close+=vec3(.76,.87,.84)*exp(-dot(eye-vec2(.005,.006),eye-vec2(.005,.006))*48000.)*body;
    col=mix(col,close,vDetail);
  }
  gl_FragColor=vec4(col,1.);
}
`;

export const dustVertex = `
attribute float speck;
uniform float uTime,uDpr;
varying float vAlpha,vWarm;
void main(){
  vec3 p=position;
  p.y+=.29*sin(uTime*.15+p.x*.13+speck*7.);
  p.x+=.37*sin(uTime*.13+p.z*.27+speck*13.);
  p.z+=.21*cos(uTime*.18+p.x*.31);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float distance=max(-mv.z,1.);
  gl_Position=projectionMatrix*mv;
  float defocus=clamp((9.-distance)/7.,0.,1.);
  gl_PointSize=clamp((.55+speck*2.5)*uDpr*11./distance+defocus*defocus*5.5*uDpr,1.,10.*uDpr);
  vAlpha=(.10+.43*speck)*(.72+.28*sin(uTime*.60+p.x))*smoothstep(.8,3.,distance)*(1.-.64*defocus)*clamp(1.35-distance/73.,0.,1.);
  vWarm=step(.94,speck);
}
`;
export const dustFragment = `
varying float vAlpha,vWarm;
void main(){
  vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p);
  if(r>1.)discard;
  vec3 tint=mix(vec3(.56,.78,.77),vec3(.87,.76,.52),vWarm);
  gl_FragColor=vec4(tint,vAlpha*pow(1.-r,1.9));
}
`;

export const rippleVertex = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
export const rippleFragment = `
varying vec2 vUv;
uniform float uAge;
void main(){
  vec2 p=2.*vUv-1.;float d=length(p);
  float a=atan(p.y,p.x);
  float w=.003+.0015*sin(7.*a-uAge);
  float edge=d-.91-.006*sin(5.*a+uAge)-.0025*cos(13.*a-uAge);
  float ring=exp(-abs(edge)/w)+.27*exp(-abs(edge+.042)/.009);
  float haze=exp(-abs(edge)*29.)*.23;
  float opacity=(ring+haze)*exp(-uAge*1.68)*(.66+.34*sin(3.*a+.4));
  gl_FragColor=vec4(.74,.91,.83,min(.78,opacity));
}
`;

export const lensFragment = `
varying vec2 vUv;
uniform sampler2D uBeauty,uDepth;
uniform vec2 uTexel,uClip;
uniform float uFocus,uStrength;
float meter(float z){return uClip.x*uClip.y/(uClip.y-z*(uClip.y-uClip.x));}
void main(){
  vec3 sharp=texture2D(uBeauty,vUv).rgb;
  float depth=meter(texture2D(uDepth,vUv).r);
  float radius=clamp(abs(1.-uFocus/depth)*13.5,0.,8.)*uStrength;
  if(radius<.40){gl_FragColor=vec4(sharp,1.);return;}
  vec3 color=sharp;float total=1.;
  for(int i=0;i<18;i++){
    float j=float(i)+.5,a=j*2.39996;
    vec2 pos=clamp(vUv+vec2(cos(a),sin(a))*sqrt(j/18.)*radius*uTexel,0.,1.);
    vec3 sampleColor=texture2D(uBeauty,pos).rgb;
    float sampleDepth=meter(texture2D(uDepth,pos).r);
    // Keep a sharply focused foreground swimmer from bleeding into distant water.
    float weight=sampleDepth<depth ? mix(.15,1.,smoothstep(.06,.62,abs(1.-uFocus/sampleDepth))) : 1.;
    weight*=1.+.48*max(0.,max(sampleColor.r,max(sampleColor.g,sampleColor.b))-.55);
    color+=sampleColor*weight;total+=weight;
  }
  gl_FragColor=vec4(mix(sharp,color/total,smoothstep(.38,1.40,radius)),1.);
}
`;
