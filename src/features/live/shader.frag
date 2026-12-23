#version 300 es
precision highp float;
uniform vec2 uSize; uniform float uTime; uniform float uTemp; uniform float uFade; uniform float uText;
out vec4 o;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+17.17));}
float hi(vec2 i){uvec2 q=uvec2(ivec2(i))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)*2.3283064e-10;}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hi(i),hi(i+vec2(1,0)),f.x),mix(hi(i+vec2(0,1)),hi(i+vec2(1,1)),f.x),f.y);}
const mat2 R=mat2(.8,.6,-.6,.8);
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=R*p*2.03+7.1;a*=.5;}return s;}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=R*p*2.03+7.1;a*=.5;}return s/.875;}
vec3 heatRamp(float t){
  vec3 c=vec3(.040,.063,.110);
  c=mix(c,vec3(.150,.030,.022),smoothstep(.10,.30,t));
  c=mix(c,vec3(.470,.075,.020),smoothstep(.26,.48,t));
  c=mix(c,vec3(.890,.270,.040),smoothstep(.44,.66,t));
  c=mix(c,vec3(1.00,.580,.180),smoothstep(.62,.84,t));
  c=mix(c,vec3(1.00,.880,.620),smoothstep(.82,1.05,t));
  return c;}
vec3 coldRamp(float t){
  vec3 c=vec3(.040,.063,.110);
  c=mix(c,vec3(.055,.125,.230),smoothstep(.05,.30,t));
  c=mix(c,vec3(.130,.290,.480),smoothstep(.25,.52,t));
  c=mix(c,vec3(.420,.640,.830),smoothstep(.48,.78,t));
  c=mix(c,vec3(.900,.960,1.00),smoothstep(.74,1.08,t));
  return c;}
void main(){
  vec2 uv=gl_FragCoord.xy/uSize; uv.y=1.-uv.y; float asp=uSize.x/uSize.y; vec2 p=vec2(uv.x*asp,uv.y);
  float T=clamp(uTemp,-1.,1.), h=max(T,0.), c=max(-T,0.), t=uTime;
  vec3 base=vec3(.040,.063,.110);
  float en=fbm3(p*vec2(1.5,1.1)+vec2(-t*.020,11.3))-.5;
  float down=1.-smoothstep(uFade-.16+.62*en,1.-.10+.30*en,uv.y+.16*(1.-uv.x)); down*=1.-smoothstep(.90,1.,uv.y); float safe=mix(.24,1.,smoothstep(uText,uText+.36,uv.x)); float keep=down*safe;
  // spokój: ciemna mgła o małym kontraście
  float q=fbm3(p*1.1+vec2(t*.018,-t*.01)); vec3 col=base+vec3(.030,.042,.062)*smoothstep(.35,.85,q)*smoothstep(.1,.9,uv.x)*down;
  float n=1.-smoothstep(.0,.22,max(h,c));
  if(n>0.){
    vec2 w=vec2(fbm3(p*vec2(1.0,2.0)+vec2(-t*.030,t*.012)),fbm3(p*vec2(1.0,2.0)+vec2(5.2-t*.021,1.3)));
    float flow=fbm(p*vec2(.85,2.6)+2.1*(w-.5)+vec2(-t*.050,0.));
    float g=smoothstep(.40,1.05,uv.x+.34*(w.x-.5)+.16*en);
    col+=n*g*down*(vec3(.085,.105,.135)*smoothstep(.34,.72,flow)+vec3(.10,.12,.15)*smoothstep(.05,.0,abs(flow-.52)));
  }
  if(h>0.){
    // drganie gorącego powietrza
    p.y+=h*.010*sin(p.x*9.+t*1.3+4.*vn(vec2(p.x*3.,t*.5)));
    vec2 w=vec2(fbm3(p*vec2(1.0,2.0)+vec2(-t*.050,t*.020)),fbm3(p*vec2(1.0,2.0)+vec2(5.2-t*.035,1.3)));
    float flow=fbm(p*vec2(.85,2.6)+2.1*(w-.5)+vec2(-t*.085,0.));            // żar płynie wzdłuż bloku
    float reach=mix(.98,.16,pow(h,.75));                                   // jak daleko w lewo sięga
    float g=smoothstep(reach-.28,1.10,uv.x+.34*(w.x-.5)+.16*en);
    float core=mix(.72,1.,pow(max(0.,sin(3.1416*clamp(uv.y*.92+.06+.25*en,0.,1.))),.7));
    float H=g*core*(.46+.60*h)+(flow-.5)*(.62*g+.10*h);
    // zgorzelina: ciemne płaty, które powoli pękają i odsłaniają żar
    vec2 sp=p*vec2(2.3,4.6)+1.3*(w-.5)+vec2(-t*.040,t*.006);
    float crust=fbm(sp+1.2*vec2(fbm3(sp*.7+3.),fbm3(sp*.7+9.)));
    float edge=.53-.15*h*g; float pl=smoothstep(edge-.045,edge+.045,crust);
    float rim=smoothstep(.09,.0,abs(crust-edge));
    float br=.90+.10*sin(t*.55+6.*w.y);
    float lit=H*mix(.60,1.,pl)+rim*.16*g*(.4+h);
    lit*=br; lit=min(lit,.70)+max(lit-.70,0.)*.42;                            // bez białej plamy
    vec3 hot=heatRamp(lit*mix(.12,1.,keep));
    hot*=mix(.62+.30*vn(sp*6.),1.,max(pl,rim*.7));
    hot+=vec3(.40,.12,.02)*pow(g,2.)*h*.16*keep;                                  // poświata
    float a=smoothstep(.0,.16,h)*smoothstep(.02,.24,g+.18*h*flow);
    col=mix(col,hot,a);
  }
  if(c>0.){
    // ten sam materiał co żar, prawie zatrzymany, za szybą, którą coraz grubiej kryje szron
    vec2 px=gl_FragCoord.xy; vec2 g1=h22(px+.5)-.5, g2=h22(floor(px/2.)+31.)-.5;
    float reach=mix(.96,.08,pow(c,.72));
    float n0=fbm(p*vec2(1.6,2.0)+vec2(-t*.008,t*.006));
    float g=smoothstep(reach-.28,1.06,uv.x+.30*(n0-.5)+.12*en+.008*sin(t*.35));
    float frost=smoothstep(.12,.95,g+.35*(n0-.5))*smoothstep(.18,.95,c);     // grubość szronu na szybie
    vec2 s=p+(g1*.5+g2*.5)*.006*frost;
    vec2 w=vec2(fbm3(s*vec2(1.0,2.0)+vec2(-t*.016,t*.008)),fbm3(s*vec2(1.0,2.0)+vec2(5.2-t*.011,1.3)));
    float flow=fbm(s*vec2(.85,2.6)+2.1*(w-.5)+vec2(-t*.026,0.));
    vec2 sp=s*vec2(2.0,4.2)+1.4*(w-.5)+vec2(-t*.013,t*.003);
    float vein=fbm(sp+1.25*vec2(fbm3(sp*.7+3.),fbm3(sp*.7+9.)));
    float edge=.52, soft=.035+.115*frost;                                     // szron zmiękcza krawędzie
    float body=smoothstep(edge-soft,edge+soft,vein);
    float rim=smoothstep(.045+.10*frost,.0,abs(vein-edge))*(1.-.45*frost);                            // jasne załamania lodu
    float shine=.80+.20*sin(t*.25+7.*w.y);
    float K=g*(.46+.30*c)*mix(.50,1.,body)+(flow-.5)*.80*g+rim*g*(.20+.14*c)*shine;
    K+=frost*(.20+.26*flow);                                                 // mleczna biel szronu
    K=min(K,.74)+max(K-.74,0.)*.40;
    K+=(h21(px+.5)*.65+h21(floor(px/2.)+9.)*.35-.5)*(.010+.060*frost);         // drobne ziarno szkła
    vec3 cold=coldRamp(K*mix(.12,1.,keep));
    cold=mix(cold,dot(cold,vec3(.30,.55,.15))*vec3(.90,1.0,1.12),(.22+.20*frost)*smoothstep(.12,.45,K*keep));
    vec2 cell=floor(px/34.); vec2 r2=h22(cell); vec2 d=px-(cell+.2+.6*r2)*34.;
    float tw=pow(max(0.,sin(t*(.30+.4*r2.x)+r2.y*40.)),24.);
    cold+=vec3(.85,.95,1.)*exp(-dot(d,d)/2.0)*tw*step(.80,r2.y)*frost*keep;
    col=mix(col,cold,smoothstep(0.,.16,c)*smoothstep(.0,.16,g));
  }
  col=mix(base,col,mix(.55,1.,down)); col=mix(col,base,smoothstep(.93,1.,uv.y));
  col+=(h21(gl_FragCoord.xy+fract(t))-.5)/255.;
  o=vec4(col,1.);
}
