/* Money Trail: the road picture, "painted". One classic script, raw WebGL2, no libraries.
   window.MTTrail.create(canvas,{dark,date,reduce}) -> t | null

   World units are CSS pixels at the road: x to the right, y up from the bottom of the canvas, z away from the viewer.
   The lens is shifted, not turned (like a view camera): the plane z=0, where the road lies, is always drawn 1:1, so the
   chart stays exact and labels never drift, while everything before and behind it moves with true parallax. */
(function(){'use strict';
const {PI,min,max,abs,sqrt,floor,ceil,sin,cos,exp,round}=Math,F32=Float32Array,hypot=(a,b,c=0)=>sqrt(a*a+b*b+c*c);
const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,ease=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);};
const rng=s=>()=>(s=s*16807%2147483647)/2147483647;
const PM=new Uint8Array(512),GX=new F32(256),GY=new F32(256);
{const r=rng(90210);for(let i=0;i<256;i++){PM[i]=i;const a=r()*PI*2;GX[i]=cos(a)*1.55;GY[i]=sin(a)*1.55;}for(let i=255;i>0;i--){const j=floor(r()*(i+1)),q=PM[i];PM[i]=PM[j];PM[j]=q;}for(let i=0;i<256;i++)PM[i+256]=PM[i];}
function noise(x,y){const xi=floor(x),yi=floor(y),a=x-xi,b=y-yi,X=xi&255,Y=yi&255,u=a*a*a*(a*(a*6-15)+10),v=b*b*b*(b*(b*6-15)+10),A=PM[X],B=PM[X+1],p=PM[A+Y],q=PM[B+Y],r=PM[A+Y+1],s=PM[B+Y+1],
n0=GX[p]*a+GY[p]*b,n1=GX[q]*(a-1)+GY[q]*b,n2=GX[r]*a+GY[r]*(b-1),n3=GX[s]*(a-1)+GY[s]*(b-1),h=n0+(n1-n0)*u;return h+(n2+(n3-n2)*u-h)*v;}
const hx=h=>[0,2,4].map(i=>(parseInt(h.substr(i,2),16)/255)**2),mx=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),mu=(a,k)=>a.map(v=>v*k);
const DARK=[[0,'0a1a28 153642 2f5f61 24504f 1b4343 15362f 9cc9bf a4cbc6'],[4.9,'0a1a28 153642 2f5f61 24504f 1b4343 15362f 9cc9bf a4cbc6'],[5.6,'0f2036 274468 5a5f8c 3a4c6c 26425a 16332f a9b4d8 b0bbd8'],[6.1,'142548 3f4f7c a87692 4a5674 2e4659 173330 dcb0c0 d8bcc8'],[6.6,'172a49 4a5a7c d3907a 48596e 2f4b59 173330 ffc3a0 ffcdb4'],[7.5,'18304e 4c6690 c49a98 4a6480 2f5264 17342f ffd2b4 ffdcc8'],[8.4,'143049 35648a 7c93b0 3a6480 28545f 17362f dcdcd8 d4dce0'],[9.3,'0f2a40 1f5570 4c8594 2c5f6c 20505a 163832 bcdcd8 bcd8d8'],[15,'0f2a40 1f5570 4c8594 2c5f6c 20505a 163832 bcdcd8 bcd8d8'],[15.9,'122c48 345a84 8093b0 3c5f7c 28505f 17352f dcd8d8 d4d8e0'],[16.6,'18284a 4e5888 b68898 4c5874 30495c 183330 f4c4b4 f0ccc4'],[17.2,'1b2347 5c4f7c d98a74 545870 34475b 18322f ffb890 ffc8aa'],[17.8,'1c2145 5d4a74 e08d68 56556f 36465a 19312f ffb084 ffc3a2'],[18.7,'18204a 4e4679 c07a7c 4a4e70 2f4358 18312f f0b4a4 ecc0b4'],[19.4,'121f44 36427a 83698f 3c4a6c 284255 17322f c8b4c8 c8bccc'],[20.1,'0e1e38 234066 4a6288 2f4f66 21454f 16342f b0c0d4 b8c8d8'],[20.8,'0b1c2b 18404b 356866 275555 1d4747 16362f a4cfc3 b4d8cf'],[24,'0a1a28 153642 2f5f61 24504f 1b4343 15362f 9cc9bf a4cbc6']],
LIGHT=[[0,'b3bfd9 d3d3e4 efe3e2 c3c9d8 a4b4c2 d3dfcc f3ecf4 ffffff'],[5.5,'b9c6df e7d2d8 fbe3cf c8c7d3 a7b2bd d6dec4 ffe3d2 fff3ec'],[8,'a9cadd dfe4e2 fdebd0 b9ced2 93b5b4 d2e2bd fff0d2 fffaf0'],[12,'82bbd3 b9dde2 edf1de a4cacd 82b1a8 cbe2b1 fffbe6 ffffff'],[16,'aecbda e6e0d3 fbe2b9 c5cfc9 a0b8ad d6e1ba ffedc8 fffaf0'],[18,'a9b4d3 eec7bd fcd5a4 c9bcc3 a2acb0 dcdcb6 ffdca8 fff0dc'],[20,'b1b9d6 dccfdd f5dcd1 c6c4d3 a5b0bd d6dec9 fbe3dc fff7f4'],[24,'b3bfd9 d3d3e4 efe3e2 c3c9d8 a4b4c2 d3dfcc f3ecf4 ffffff']];
function sky(hour,dark){const T=dark?DARK:LIGHT;let i=0;while(i<T.length-2&&T[i+1][0]<=hour)i++;const a=T[i],b=T[i+1],t=clamp((hour-a[0])/(b[0]-a[0]),0,1),p=a[1].split(' '),q=b[1].split(' ');return p.map((c,k)=>mx(hx(c),hx(q[k]),t));}
function moonPhase(d){const p=((d.getTime()/864e5-10962.7597)/29.530588853)%1;return p<0?p+1:p;}
const NC=64,SKY=0,BG=3,ORB=4,LAND=5,ROAD=10,LINE=12,HEAD=13,TREE=14,R0=18,THING=42,CLOUD=54,LC=56,FOG=57,NUM=60;
let SE=[0,0];
function season(d){const y=d.getFullYear(),so=new Date(y,0,1).getTimezoneOffset()<new Date(y,6,1).getTimezoneOffset(),n=(round((new Date(y,d.getMonth(),d.getDate())-new Date(y,0,1))/864e5)+(so?182:0))%365,m=(n+182)%365;return [ease(140,158,m)*(1-ease(245,268,m)),ease(250,273,n)*(1-ease(309,325,n))];}
function palette(hour,dark,out){
let [st,sm,hz,far,mid,nr,li,sn]=sky(hour,dark);const [w,au]=SE,yr=(g,s,a)=>mx(mx(hx(g),hx(s),w),hx(a),au);
if(dark){nr=mx(mx(nr,mx(hx('6f8fab'),sm,.26),w*.66),hx('5a4a2c'),au*.5);mid=mx(mid,mx(hx('54748c'),sm,.35),w*.5);}
else{nr=mx(mx(nr,hx('eff4f7'),w*.92),hx('ead196'),au*.66);mid=mx(mx(mid,hx('b2c7d5'),w*.62),hx('c9bd8c'),au*.35);far=mx(far,hx('d3dee7'),w*.35);}
const put=(k,...c)=>c.forEach((v,i)=>out.set(v,(k+i)*3)),W=[1,1,1];
put(SKY,st,sm,hz);put(BG,hx(dark?'0b1411':'f4f7f3'));put(ORB,hx(dark?'f6eed8':'fffcf2'));put(LC,li);out.set([dark?1:0,0,0],NUM*3);
if(dark){
const md=mx(nr,sm,.3),q=(li[0]+li[1]+li[2])/3,v=1.1+clamp((li[2]-li[0])*4,0,.65),ll=mx(li.map(c=>max(0,q+(c-q)*v)),sm,.3);
put(LAND,mx(mu(nr,.40),st,.42),mx(mu(nr,.78),sm,.13),md,mx(md,ll,.18+.1*w),mx(md,ll,.46+.16*w));
put(ROAD,mx(hx('0a1216'),st,.45),mx(hx('2b3539'),sm,.25));put(LINE,hx('ffb673'));put(HEAD,hx('ffdfa6'));
put(TREE,mx(mu(nr,.2),st,.28),mx(mu(nr,.55),st,.12),mx(mx(nr,sm,.2),li,.24+.3*w),md);
put(R0,mx(far,hz,.5),mx(far,hz,.58),mx(mx(far,hz,.45),li,.25),mx(far,hz,.4),mx(far,li,.3),hz);
put(R0+6,mu(far,.74),far,mx(far,li,.26),mx(far,sn,.2),mx(sn,hz,.06),mx(hz,far,.22));
put(R0+12,mx(mid,sm,.12),mx(mid,sm,.22),mx(mx(mid,sm,.2),li,.10),mid,mid,mx(hz,far,.34));
put(R0+18,mx(mu(mid,.55),nr,.45),mx(mu(mid,.8),nr,.35),mx(mx(mid,nr,.3),li,.10),mid,mid,mx(hz,mid,.42));
put(THING,hx('f4f6f1'),hx('0d1a24'),hx('080d10'),hx('aab6b6'),hx('fff6df'),hx('ff4433'),hx('5a4030'),hx('2a2430'),hx('ffcb7d'),hx('f7efdc'),hx('76857f'),hx('ff9a5c'));
put(CLOUD,mx(sm,hz,.55),mx(hz,li,.35));put(FOG,mx(mx(hz,sm,.56),mid,.25));
}else{
const ink=yr('255448','2a4f55','3a4b34');
put(LAND,mx(yr('6a9c88','8ea8c0','8f9168'),st,.2),mx(yr('93ba9a','b3c7d8','bcae78'),st,.12),mx(nr,yr('a4c79b','ccdae5','d0b978'),.55),nr,mx(nr,li,.62));
put(ROAD,mx(hx('7f9296'),st,.15),hx('b9c2bd'));put(LINE,hx('d9572b'));put(HEAD,[0,0,0]);
put(TREE,ink,yr('417a62','4b7a78','8a7038'),mx(yr('86b27c','f0f5f8','dca04a'),li,.18),mid);
put(R0,mx(far,hz,.5),mx(far,hz,.62),mx(hz,W,.2),mx(far,hz,.4),W,hz);
put(R0+6,mu(far,.80),mx(far,hz,.02),mx(far,li,.5),mx(sn,st,.62),sn,mx(hz,W,.15));
put(R0+12,mx(mid,ink,.06),mx(mid,far,.16),mx(mid,li,.24),mid,mid,mx(hz,far,.22));
put(R0+18,mx(mid,ink,.36),mx(mid,ink,.2),mx(mid,nr,.36),mid,mid,mx(hz,far,.42));
put(THING,hx('ffffff'),hx('1d333b'),hx('16221f'),hx('dfe6e3'),hx('ffffff'),hx('d8402a'),hx('a8744c'),hx('5a4a46'),hx('ffd894'),hx('ffffff'),hx('2f4a41'),hx('d9572b'));
put(CLOUD,mx(sm,W,.55),W);
}
}
const XP=170;
const COMMON=`#version 300 es
#define ss smoothstep
#define U uniform
#define FC gl_FragCoord
#define AT(n) layout(location=n)in
#define v2 vec2
#define v3 vec3
#define v4 vec4
#define fl float
precision highp fl;precision highp int;U v4 V;U v4 C;U v4 K;U v3 G;U fl HL;v4 view(v3 p){fl w=1.+p.z/V.z;return v4((C.x*w+p.x-C.x)*2./V.x-w,(C.y*w+p.y-C.y)*2./V.y-w,1.133333*w-1.0666667,w);}fl h12(v2 p){v3 q=fract(v3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}fl vn(v2 p){v2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+v2(1,0)),f.x),mix(h12(i+v2(0,1)),h12(i+v2(1,1)),f.x),f.y);}fl beam(v3 p){v3 d=p-v3(K.xy,0);fl a=d.x*K.z+d.y*K.w,b=d.y*K.z-d.x*K.w,s=6.+max(a,0.)*.32;return HL*ss(-3.,14.,a)*exp(-max(a,0.)/72.)*exp(-(b*b*.6+d.z*d.z)/(s*s));}`,FRAG=`out v4 o;fl q1(fl v,fl e){fl w=fwidth(v)*.75+.006;return ss(e-w,e+w,v);}void fin(v3 c,fl m){o=v4(c+(h12(FC.xy)-.5)*(1.-m)/150.,1);}void put(v3 c,fl m){fin(sqrt(max(mix(c,G,m),0.)),m);}`,
SKYV=`void main(){v2 v=v2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=v4(v*2.-1.,.9999,1);}`,
SNOWF=`U fl A;void main(){v2 p=FC.xy/V.w;fl a=0.;for(int k=0;k<3;k++){fl f=fl(k),z=30.+25.*f;v2 q=p+v2(sin(C.z*(.55+.2*f)+p.y*.014+f*2.1)*(5.+4.*f)-C.z*(3.+2.*f),C.z*(14.+12.*f)),c=floor(q/z),u=q-c*z;fl r=h12(c+f*19.7),R=(.62+.6*f)*(.65+.7*fract(r*7.3));a+=step(r,.4)*ss(R+.7,R-.5,distance(u,z*(.22+.56*v2(h12(c+3.1+f),h12(c+8.7-f)))))*(.86-.18*f);}a=min(a,1.)*A*max(ss(.40,.54,1.-p.y/V.y),step(700.,V.x)*ss(V.x*.5,V.x*.62,p.x));o=v4(v3(a),a);}`,
SKYF=`U v3 S[5];U v3 CL[2];U v4 O;U fl DK;void main(){v2 q=FC.xy/V.w;fl y=1.-q.y/V.y;v3 c=mix(mix(S[0],S[1],ss(0.,.36+.04*DK,y)),S[2],ss(.26+.11*DK,.58+.03*DK,y+DK*.09*ss(V.x*.5,V.x*.95,q.x)));v2 d=(q-O.xy)/O.z;fl r=length(d),aa=.75/(O.z*V.w),R=max(r-1.,0.);v3 gc=mix(S[4],S[2],.12);fl ga=exp(-R*.95)*.55+exp(-R*.28)*.42;c=mix(c,gc,clamp(ga,0.,.9)*(1.-DK));c+=(S[4]*exp(-R*1.5)*.10+mix(S[1],S[2],.6)*(exp(-R*.55)*.34+exp(-R*.2)*.22))*DK;if(DK>.01){v2 g=q/21.,i=floor(g);fl s=h12(i+3.);v2 e=v2(h12(i+11.),h12(i+27.))*.8+.1;fl rr=.42+.62*pow(h12(i+41.),3.),a=ss(rr+.45,rr-.35,length((g-i-e)*21.));fl tw=.78+.22*sin(C.z*1.7+s*60.),tx=ss(min(V.x*.66,430.),min(V.x*.86,640.),q.x);c+=v3(1,.97,.9)*a*step(.5,s)*(.12+.88*h12(i+5.))*tw*DK*ss(.5,.2,y)*ss(1.6,2.6,r)*tx*.8;}for(int i=0;i<3;i++){fl f=fl(i),yc=V.y*(.63-f*.052)+(C.y-V.y*.32-.42*V.z)*.8,x=q.x-(C.x-V.x*.5)*.8+C.z*(.5+f*.3),n=vn(v2(x/(110.-f*18.)+f*17.3+2.,f*5.))*.72+vn(v2(x/31.+f*9.,f))*.28,h=(n-.47)*(40.-f*7.),dy=q.y-yc,e=dy/max(h,1.),up=ss(1.06,.82,e)*ss(-.42,.05,e)*ss(2.,7.,h)*mix(ss(min(V.x*.64,450.),min(V.x*.8,600.),q.x),1.,step(1.5,f));c=mix(c,mix(CL[0],CL[1],ss(.1,.9,e)),up*mix(.8,.5,DK));}fl ph=O.w,xt=cos(6.2832*ph)*sqrt(max(1.-d.y*d.y,0.)),l=ph<.5?d.x-xt:-xt-d.x,disc=ss(1.+aa,1.-aa,r);fl lit=mix(1.,ss(-.05,.05,l),DK),mar=ss(.5,.6,vn(d*2.3+v2(9.3,3.1))*.75+vn(d*5.+2.)*.25);c=mix(c,mix(mix(c,S[4],.14),S[4]*(1.-mar*.10*DK),lit),disc);put(c,ss(V.y*.12,4.,q.y));}`,
LANDV=`AT(0) v4 a;AT(1) v4 b;AT(2) v4 c;out v3 p;centroid out v2 t;out v3 r;void main(){v4 m=mix(b,c,C.w);p=v3(a.x,m.x,a.y);t=a.zw;r=m.yzw;gl_Position=view(p);}`,
FARF=`in v3 p;centroid in v2 t;in v3 r;U sampler2D A;U v3 R[6];U v4 M;void main(){v4 m=texture(A,t);fl l=q1(m.r,.16)*(1.-ss(.35,.65,m.g)),s=q1(m.b,.5)*M.w;v3 c=mix(mix(R[0],R[1],q1(m.r,-.16)),mix(mix(R[1],R[2],1.-.45*M.w),R[2],q1(m.r,.5)),l),w=mix(mix(R[3],mix(R[3],R[4],.28),q1(m.r,-.16)),R[4],l);c=mix(c,w,s);fl e=m.a+(vn(v2(p.x*M.z+C.z*.02,p.y*M.z*2.))-.5)*.2+(h12(floor(FC.xy))-.5)*.07,f=1.-ss(M.x,M.y,e);c=mix(c,R[5],f);put(c,ss(V.y*.12,4.,FC.y/V.w));}`,
HILLF=`in v3 p;centroid in v2 t;in v3 r;U sampler2D A,B;U highp sampler2D Y;U v3 R[5];U v3 Q[4];U v4 X;U v4 T;U v4 S;U fl RG;U v3 F;fl box(v2 q,v2 b,fl e){v2 d=abs(q)-b;return length(max(d,0.))+min(max(d.x,d.y),0.)-e;}const int O[17]=int[17](-30,-19,-12,-8,-5,-3,-2,-1,0,1,2,3,4,6,9,13,20);v2 way(v2 g){int i=int(floor(g.x))+${XP};fl m=1e9,l=0.;v3 a=v3(0);for(int j=0;j<17;j++){int e=clamp(i+O[j],0,int(S.w)-1);v3 b=v3(fl(e-${XP}),texelFetch(Y,ivec2(e,0),0).rg);if(j>0){v2 u=b.xy-a.xy,v=g-a.xy;fl h=clamp(dot(u,v)/max(dot(u,u),1e-6),0.,1.),d=length(v-u*h);if(d<m){m=d;l=mix(a.z,b.z,h);}}a=b;}return v2(m,l);}void main(){v4 m=mix(texture(A,t),texture(B,t),C.w);v2 g=FC.xy/V.w,wy=way(g);fl f=(C.y-p.y)/V.z,q=wy.x,al=wy.y,rw=T.x*f,aa=.55/V.w,road=ss(aa,-aa,q-rw);v2 cp=v2(p.x-X.w,p.z);cp.x/=K.z;fl L=T.w;v2 cb=v2(13.5,4.4)*L;fl cs=max(ss(2.2*L,-1.2*L,box(cp,cb,1.4*L)),max(ss(3.5*L,-2.*L,box(cp-S.xy*4.*L,cb*.95,2.*L))*.8,ss(5.*L,-3.*L,box(cp-S.xy*9.*L,cb*.78,2.*L))*.55));fl gr=(h12(floor(FC.xy))-.5),sh=max(m.g,cs),li=1.-ss(.3,.7,sh+gr*.18),v=m.r+gr*.075;v3 sd=mix(R[0],R[1],ss(-.42,.02,v)),c=mix(mix(sd,R[2],ss(.06,.22,v)),mix(R[3],R[4],q1(m.r,.66)),ss(.34,.47,v));c=mix(sd,c,li);v3 rc=mix(Q[0],Q[1],li);rc=mix(rc,Q[1]*1.9+.02,ss(aa,-aa,abs(q-rw+1.)-.3)*.55*(.4+.6*li));c*=1.-.42*exp(-max(q-rw,0.)/(1.5*L));c=mix(c,rc,road);fl bm=beam(p);c+=Q[3]*bm*(.20+c*4.)*(1.-cs);fl d1=length(v2(max(max(X.x-al,al-X.y),0.),q))-T.y*.5,ln=ss(aa,-aa,d1);fl per=T.z*2.75,ph=mod(al,per)-per*.5,d2=length(v2(max(abs(ph)-T.z*.28,0.),q))-T.z*.5,dt=ss(aa,-aa,d2)*step(X.y+S.z,al-ph)*step(al-ph,X.z-T.z*.4);d1=max(d1,0.);c+=Q[2]*(exp(-d1/2.6)*.26+exp(-d1/10.)*(.02+c*.8))*HL;c=mix(c,Q[2],dt*.80);c=mix(c,Q[2]*(1.+.14*HL),ln);fl rg=length(v2(al,q));c=mix(c,mix(G,Q[2],ss(aa,-aa,rg-T.y*.62)),ss(aa,-aa,rg-T.y*1.1)*RG);fl y=g.y/max(r.x,30.),e=y+(vn(v2(p.x*.014+C.z*.03,p.z*.02))-.5)*.24*ss(1.,.6,y);c=mix(c,F,m.b*ss(1.,.45,e+gr*.12)*(.45+.55*vn(v2(p.x*.011+C.z*.05,p.z*.016)))*.62*HL);put(c,max(1.-ss(.08,.70,e),ss(26.,3.,g.y)));}`,
VEILF=`in v3 p;centroid in v2 t;in v3 r;U v3 R[6];U fl M;out v4 o;void main(){fl n=vn(v2(p.x*.012+C.z*.05,2.))*.6+vn(v2(p.x*.035-C.z*.03,7.))*.4,a=ss(1.05,.12,t.y+(.5-n)*.5)*M*ss(4.,V.y*.13,FC.y/V.w);o=v4(sqrt(R[5])*a,a);}`,
TREEV=`AT(0) v4 a;AT(1) v3 n;AT(2) v4 i;AT(3) v4 b;AT(4) v4 c;U v3 L;U v3 R[12];out fl v;out v3 w;flat out v3 c0,c1,c2;out fl e;out fl bm;void main(){v4 d=mix(b,c,C.w);fl s=d.y,q=i.z*6.2832,k=s*(.86+.34*fract(i.z*7.3));mat2 m=mat2(cos(q),sin(q),-sin(q),cos(q));v3 u=a.xyz;u.xz=m*u.xz;v3 N=n;N.xz=m*N.xz;w=v3(i.x+u.x*k,d.x+u.y*s,i.y+u.z*k);gl_Position=view(w);v=(dot(normalize(N),L)*.62+.3)*(.5+.5*a.w)*mix(.62,1.,d.z);int o=int(i.w)*4;c0=R[o];c1=R[o+1];c2=R[o+2];e=d.w;bm=beam(w);}`,
TREEF=`in fl v;in v3 w;flat in v3 c0,c1,c2;in fl e;in fl bm;U v3 Q[4];void main(){v3 c=mix(mix(c0,c1,q1(v,.24)),c2,q1(v,.5));c+=Q[3]*bm*(.05+c*4.);fl y=FC.y/V.w,m=e>0.?max(1.-ss(.05,.66,y/max(e,30.)),ss(26.,3.,y)):0.;fin(mix(sqrt(max(c,0.)),sqrt(G),pow(m,.8)),m);}`,
THINGV=`AT(0) v4 a;AT(1) v3 n;AT(2) v4 i;AT(3) v4 j;out v3 N;out v3 w;flat out int id;out fl bm;void main(){v3 u=a.xyz;id=int(a.w+.5);if(id==11){fl z=sin(u.x*13.-C.z*3.2);u.z+=z*.08*u.x;u.y+=z*.05*u.x;}u*=i.w;fl x=u.x*j.x-u.y*j.y,y=u.x*j.y+u.y*j.x;N=v3(n.x*j.x-n.y*j.y,n.x*j.y+n.y*j.x,n.z);w=i.xyz+v3(x,y,u.z);gl_Position=view(w);bm=j.z>0.?beam(w):0.;}`,
THINGF=`in v3 N;in v3 w;flat in int id;in fl bm;U v3 M[12];U v3 S[3];U v3 L;U v3 LC;U v3 Q[4];U fl DK;void main(){v3 n=normalize(N),b=M[id],c;fl v=dot(n,L);if(id==4||id==5||id==8)c=b*mix(1.,1.3,DK);else if(id==9)c=b*mix(1.,.72,DK);else{v3 am=mix(mix(S[1],S[0],.35),v3(dot(S[1],v3(.4))),.4)*mix(.55,1.3,DK)+mix(.16,.05,DK);c=b*(am*(.75+.35*n.y)+LC*(q1(v,.08)*.34+q1(v,.52)*.36)+mix(.05,.10,DK)*max(-n.z,0.));if(id==1)c=mix(c,mix(S[1],S[2],.6),.08+.55*q1(n.y+n.x*.3,.66));}if(id==11)c=mix(c,b,.45*DK);c+=Q[3]*bm*b*2.;put(c,0.);}`,
GLOWV=`AT(0) v2 a;AT(1) v4 i;AT(2) v4 j;AT(3) v4 l;out v2 u;out v4 c;flat out fl k;out v3 w;void main(){u=a;c=l;k=j.w;fl cs=1.,sn=0.;v2 q=a*v2(i.w,j.x);if(k>1.5){cs=K.z;sn=K.w;q.x+=i.w;}w=i.xyz+v3(q.x*cs-q.y*sn,q.x*sn+q.y*cs,0);gl_Position=view(w);}`,
GLOWF=`in v2 u;in v4 c;flat in fl k;in v3 w;out v4 o;void main(){fl a;if(k<.5){fl r=length(u);a=pow(max(1.-r,0.),2.4);}else if(k<1.5){fl n=vn(v2(w.x*.011+C.z*.05,w.z*.01))*.6+vn(v2(w.x*.03-C.z*.04,u.y*1.5+w.z))*.4;a=ss(1.,-.2,abs(u.y)+(.55-n)*.9)*ss(1.,.8,abs(u.x));}else{fl x=u.x*.5+.5,s=.05+x*.95;a=pow(max(1.-abs(u.y)/s,0.),1.5)*pow(1.-x,1.5)*ss(0.,.04,x);}a*=c.a;o=v4(sqrt(c.rgb)*a,k>.5&&k<1.5?a:0.);}`;
function meshTree(n,m,trunk){const v=[],R=.185;
for(let j=0;j<n;j++){const f=j/n,yb=.07+.8*Math.pow(f,.94),yt=j===n-1?1:min(1,yb+(.36-.16*f)*6/n),r=R*Math.pow(1-f,.82)+.012;
const rim=k=>{const a=k/m*PI*2+j*.55,o=k%2&&m>5,q=r*(o?.62:1);return [cos(a)*q,yb+(o?.045:-.012)*(1-f*.5),sin(a)*q,o?.55:1,cos(a),.42,sin(a)];};
for(let k=0;k<m;k++){const p=rim(k),q=rim(k+1),a=(k+.5)/m*PI*2+j*.55;v.push(0,yt,0,.2,cos(a),.7,sin(a),...p,...q);}}
for(let k=0;k<trunk;k++){const p=(q,y)=>{const a=q/3*PI*2;return [cos(a)*.022,y,sin(a)*.022,.1,cos(a),0,sin(a)];};v.push(...p(k,0),...p(k+1,0),...p(k+1,.16));}
return new F32(v);}
function builder(){const v=[],B={v,
tri(a,b,c,m){const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],p=c[0]-a[0],q=c[1]-a[1],r=c[2]-a[2];let i=y*r-z*q,j=z*p-x*r,k=x*q-y*p;const l=hypot(i,j,k)||1;i/=l;j/=l;k/=l;for(const e of [a,b,c])v.push(e[0],e[1],e[2],m,i,j,k);return B;},
quad(a,b,c,d,m){return B.tri(a,b,c,m).tri(a,c,d,m);},
box(x0,x1,y0,y1,z0,z1,m){const p=(x,y,z)=>[x?x1:x0,y?y1:y0,z?z1:z0];B.quad(p(0,0,0),p(0,1,0),p(1,1,0),p(1,0,0),m);B.quad(p(1,0,1),p(1,1,1),p(0,1,1),p(0,0,1),m);B.quad(p(0,0,1),p(0,1,1),p(0,1,0),p(0,0,0),m);B.quad(p(1,0,0),p(1,1,0),p(1,1,1),p(1,0,1),m);return B.quad(p(0,1,0),p(0,1,1),p(1,1,1),p(1,1,0),m);},
disc(x,y,z,r,n,m,s){for(let k=0;k<n;k++){const a=k/n*PI*2,b=(k+1)/n*PI*2,p=[x+cos(a)*r,y+sin(a)*r,z],q=[x+cos(b)*r,y+sin(b)*r,z];s<0?B.tri([x,y,z],q,p,m):B.tri([x,y,z],p,q,m);}return B;}};return B;}
function meshCar(){const B=builder(),I=(T,x)=>{let i=0;while(i<T.length-2&&T[i+1][0]<x)i++;const a=T[i],b=T[i+1],t=clamp((x-a[0])/(b[0]-a[0]),0,1);return a.slice(1).map((v,k)=>mix(v,b[k+1],t));};
const S=[[-50,9,15,14],[-48,7,19,16.6],[-42,5.4,20.8,18.4],[-32,4.8,20.4,19.4],[-10,4.6,19.4,19.8],[14,4.6,18.8,19.8],[26,4.8,17.8,19.4],[36,5,16,18.6],[44,5.4,13.6,16.6],[48.5,6.2,11.2,13],[50,7,9.4,10]];
const X=[-50,-48,-45,-42,-37,-32,-26,-20,-10,0,8,14,20,26,31,36,40,44,46.5,48.5,50],sec=x=>{const [a,b,w]=I(S,x);return [[x,a,-w*.9],[x,(a+b)*.52,-w*1.02],[x,b,-w*.95],[x,b+.9,-w*.7],[x,b+.9,w*.7],[x,b,w*.95],[x,(a+b)*.52,w*1.02],[x,a,w*.9]].map(q=>q.map(e=>e/100));};
for(let i=0;i<X.length-1;i++){const p=sec(X[i]),q=sec(X[i+1]);for(let k=0;k<7;k++)B.quad(p[k],p[k+1],q[k+1],q[k],0);}
{const p=sec(-50),q=sec(50);for(let k=1;k<7;k++){B.tri(p[0],p[k+1],p[k],0);B.tri(q[0],q[k],q[k+1],0);}}
const Gx=[[-43,20.9,14.5],[-35,24.4,13.6],[-26,28,13],[-16,30.4,12.8],[-6,31.2,12.8],[3,30.9,12.8],[10,29,12.6],[17,25.2,12.8],[24,20.6,13.6],[28,18,14.4]],gs=i=>{const [x,t,w]=Gx[i],[,b,bw]=I(S,x);const y=max(t,b+.6);return [[x,b+.2,-bw*.93],[x,y,-w],[x,y+.5,0],[x,y,w],[x,b+.2,bw*.93]].map(q=>q.map(e=>e/100));};
for(let i=0;i<Gx.length-1;i++){const p=gs(i),q=gs(i+1),roof=i>=2&&i<=5;for(let k=0;k<4;k++)B.quad(p[k],p[k+1],q[k+1],q[k],k===0||k===3?1:roof?0:1);}
for(const s of [-1,1])for(const x of [-30,31.5]){const z=s*.186;B.disc(x/100,.084,s*.203,.098,14,2,s);B.disc(x/100,.079,s*.208,.079,14,2,s);B.disc(x/100,.079,s*.211,.052,12,3,s);B.disc(x/100,.079,s*.213,.016,6,2,s);
for(let k=0;k<14;k++){const a=k/14*PI*2,b=(k+1)/14*PI*2,p=(t,q)=>[x/100+cos(t)*.079,.079+sin(t)*.079,q];s<0?B.quad(p(a,z+.05),p(a,z-.022),p(b,z-.022),p(b,z+.05),2):B.quad(p(a,z+.022),p(a,z-.05),p(b,z-.05),p(b,z+.022),2);}}
for(const s of [-1,1]){B.quad([.43,.118,s*.176],[.43,.136,s*.172],[.492,.112,s*.124],[.492,.096,s*.128],4);B.quad([-.44,.175,s*.186],[-.44,.2,s*.18],[-.489,.186,s*.166],[-.489,.166,s*.17],5);}
B.quad([.505,.088,-.1],[.503,.1,-.1],[.503,.1,.1],[.505,.088,.1],4);B.quad([-.503,.15,-.13],[-.503,.168,-.13],[-.503,.168,.13],[-.503,.15,.13],5);
return new F32(B.v);}
function meshCabin(){const B=builder(),a=-.5,c=cos(a),s=sin(a),R=(x,y,z)=>[x*c-z*s,y,x*s+z*c],w=11,d=11,h=23;
B.tri(R(-w,0,-d),R(0,h,-d),R(w,0,-d),6);B.tri(R(w,0,d),R(0,h,d),R(-w,0,d),6);
B.quad(R(-6.2,2,-d-.15),R(-3.6,11.4,-d-.15),R(3.6,11.4,-d-.15),R(6.2,2,-d-.15),8);B.tri(R(-3,12.6,-d-.15),R(0,18.4,-d-.15),R(3,12.6,-d-.15),8);
B.quad(R(-.4,2,-d-.3),R(-.4,18,-d-.3),R(.4,18,-d-.3),R(.4,2,-d-.3),6);
const e=2.2;for(const q of [-1,1]){const lo=[q*(w+1.8),-1.6],hi=[0,h+1.8];const A=R(lo[0],lo[1],-d-e),Bb=R(hi[0],hi[1],-d-e),Cc=R(hi[0],hi[1],d+e),D=R(lo[0],lo[1],d+e);q<0?B.quad(D,Cc,Bb,A,7):B.quad(A,Bb,Cc,D,7);
const A2=R(lo[0]-q*2,lo[1],-d-e),B2=R(0,hi[1]-3.4,-d-e);q<0?B.quad(A,Bb,B2,A2,7):B.quad(A2,B2,Bb,A,7);}
B.box(5,8,12,25,2,5,7);
return new F32(B.v);}
function meshFlag(){const B=builder();B.box(-.013,.013,0,1,-.013,.013,10);const n=8;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,p=(t,s)=>[.013+t*.42,.885+s*.105*(1-t*.94),0];B.quad(p(a,-1),p(a,1),p(b,1),p(b,-1),11);B.quad(p(b,-1),p(b,1),p(a,1),p(a,-1),11);}return new F32(B.v);}
function meshSign(){const B=builder();B.box(-.65,.65,0,13,-.65,.65,10);const y=16.6,z=-1,D=(r,z,m)=>B.quad([-r,y,z],[0,y+r,z],[r,y,z],[0,y-r,z],m);D(5.6,z,10);D(4.4,z-.2,9);B.box(-2,2,y-.55,y+.55,z-.5,z-.3,11);return new F32(B.v);}
function create(cv,opt){try{return make(cv,opt||{});}catch(e){if(window.console)console.warn('trail3d',e);return null;}}
function make(cv,opt){
const gl=cv.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'low-power'});if(!gl||gl.isContextLost())return null;
let W=0,H=0,DPR=1,S=1,D=1,cx0=0,cy0=0,top=0,base=0,X0=0,X1=1,hw=14,dead=false,paused=false,lost=false,reduce=!!opt.reduce;
let dark=!!opt.dark,date=opt.date||new Date(),hour=0,phase=.6;const Ld=[0,1,0];
let P=null,G=null;
let days=30,today=0,vals=new F32(31),tans=new F32(31),bills=[],have=false;
let k=1,k0=0,kd=900,car=0,line=0,scrub=null,playT=-1,tx=0,ty=0,txT=0,tyT=0,time=0,last=0,wake=0,raf=0,ms=0,draws=0,tris=0,dirty=true;
const PA=new F32(NC*3),PB=new F32(NC*3),PC=new F32(NC*3),pv=(a,n)=>PC.subarray(a*3,(a+n)*3),VW={sky:pv(SKY,5),sky3:pv(SKY,3),bg:pv(BG,1),land:pv(LAND,5),road:pv(ROAD,4),tree:new F32(36),near:pv(TREE,4),t3:pv(R0+18,4),t2:pv(R0+12,4),r:[0,1,2,3].map(i=>pv(R0+i*6,6)),thing:pv(THING,12),cloud:pv(CLOUD,2),lc:pv(LC,1),fog:pv(FOG,1)};
const sh=(ty,s)=>{const o=gl.createShader(ty);gl.shaderSource(o,s);gl.compileShader(o);return o;};
let link=null;
function programs(){const X=gl.getExtension('KHR_parallel_shader_compile'),R=P={},L={sky:[SKYV,SKYF],far:[LANDV,FARF],hill:[LANDV,HILLF],veil:[LANDV,VEILF],tree:[TREEV,TREEF],thing:[THINGV,THINGF],glow:[GLOWV,GLOWF],snow:[SKYV,SNOWF]};
for(const n in L){const p=gl.createProgram(),a=sh(gl.VERTEX_SHADER,COMMON+L[n][0]),b=sh(gl.FRAGMENT_SHADER,COMMON+(n==='glow'||n==='veil'?'':FRAG)+L[n][1]);gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);R[n]={p,a,b,u:{}};}
link=()=>{if(X)for(const n in R)if(!gl.getProgramParameter(R[n].p,X.COMPLETION_STATUS_KHR))return false;
for(const n in R){const q=R[n];if(!gl.getProgramParameter(q.p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(n+': '+(gl.getShaderInfoLog(q.a)||'')+(gl.getShaderInfoLog(q.b)||'')+gl.getProgramInfoLog(q.p));
const c=gl.getProgramParameter(q.p,gl.ACTIVE_UNIFORMS);for(let i=0;i<c;i++){const s=gl.getActiveUniform(q.p,i).name;q.u[s.replace('[0]','')]=gl.getUniformLocation(q.p,s);}gl.deleteShader(q.a);gl.deleteShader(q.b);}
link=null;return true;};if(!X)link();}
const buf=(d,u)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,u||gl.STATIC_DRAW);return b;};
const vao=f=>{const v=gl.createVertexArray();gl.bindVertexArray(v);f();gl.bindVertexArray(null);return v;};
const at=(l,b,n,st,of,dv)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,st*4,of*4);if(dv)gl.vertexAttribDivisor(l,dv);};
function tex(w,h,f,l){const x=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,x);gl.texStorage2D(gl.TEXTURE_2D,1,f||gl.RGBA16F,w,h);for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,l||gl.LINEAR],[gl.TEXTURE_MAG_FILTER,l||gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return x;}
const fill=(x,w,h,d)=>{gl.bindTexture(gl.TEXTURE_2D,x);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.FLOAT,d);};
function patch(nu,nv,cs,rs,u0,du,Z,two){const p={nu,nv,u0,du,Z,cs,rs,H:new F32(nu*nv),M:new F32(nu*nv*4),mu:floor((nu-1)/cs)+1,mv:floor((nv-1)/rs)+1};
p.V=new F32(p.mu*p.mv*4);if(two){p.MA=new F32(p.M.length);p.VA=new F32(p.V.length);}
p.q=new F32(nv+1);p.jj=new Int32Array(nv);p.jf=new F32(nv);return p;}
function patchGL(p,two){const {mu,mv,cs,rs,nu,nv}=p,a=new F32(mu*mv*4),ix=new Uint16Array((mu-1)*(mv-1)*6);let o=0;
for(let j=0;j<mv;j++){const J=j*rs,z=p.Z[J],w=1+z/D;for(let i=0;i<mu;i++){const I=i*cs;a[o++]=cx0+(p.u0+I*p.du-cx0)*w;a[o++]=z;a[o++]=(I+.5)/nu;a[o++]=p.veil?j:(J+.5)/nv;}}
o=0;for(let j=0;j<mv-1;j++)for(let i=0;i<mu-1;i++){const q=j*mu+i;ix[o++]=q;ix[o++]=q+1;ix[o++]=q+mu;ix[o++]=q+1;ix[o++]=q+mu+1;ix[o++]=q+mu;}
p.n=ix.length;const sb=buf(a);p.b=[buf(p.V,gl.DYNAMIC_DRAW)];if(two)p.b.push(buf(p.V,gl.DYNAMIC_DRAW));
p.ib=gl.createBuffer();const mk=(x,y)=>vao(()=>{at(0,sb,4,4,0);at(1,x,4,4,0);at(2,y,4,4,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ib);});
p.va=two?[mk(p.b[0],p.b[1]),mk(p.b[1],p.b[0])]:[mk(p.b[0],p.b[0])];gl.bindVertexArray(p.va[0]);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);gl.bindVertexArray(null);
p.sb=sb;p.t=[];if(!p.veil){p.t=[tex(nu,nv)];if(two)p.t.push(tex(nu,nv));}}
function light(p,soft){const {nu,nv,u0,du,Z,H:h,M,q,jj,jf}=p,[lx,ly,lz]=Ld;
for(let j=0;j<nv;j++){const w=1+Z[j]/D,ix=1/(2*du*w),a=max(j-1,0)*nu,b=min(j+1,nv-1)*nu,iz=1/(Z[min(j+1,nv-1)]-Z[max(j-1,0)]),r=j*nu;
for(let i=0;i<nu;i++){const l=i?i-1:0,g=i<nu-1?i+1:i,hx=(h[r+g]-h[r+l])*ix*(g-l===2?1:2),hz=(h[b+i]-h[a+i])*iz-hx*(u0+i*du-cx0)/D;M[(r+i)*4]=(ly-hx*lx-hz*lz)/sqrt(1+hx*hx+hz*hz);}
const z=Z[j]+du*w*lz/lx;let s=j;while(s<nv-1&&Z[s+1]<=z)s++;jj[j]=min(s,nv-2);jf[j]=s>=nv-1?1:clamp((z-Z[s])/(Z[s+1]-Z[s]),0,1);q[j]=-1e4;}
for(let i=nu-1;i>=0;i--)for(let j=0;j<nv;j++){const s=q[jj[j]]*(1-jf[j])+q[jj[j]+1]*jf[j]-du*(1+Z[j]/D)*ly/lx,e=j*nu+i,g=h[e],d=clamp((s-g)/soft-.35,0,1);M[e*4+1]=d;q[j]=s>g?s:g;}
for(let i=0;i<nu;i++){let a=M[i*4+1];for(let j=1;j<nv-1;j++){const o=(j*nu+i)*4+1,b=M[o];M[o]=(a+2*b+M[o+nu*4])*.25;a=b;}}}
const fold=(x,d,o=0)=>1.2-2*hypot(.42-.32*ease(10,130,d),sin((x+o-d*.78+noise(x/260+5,d/230)*96)/196*PI));
let far=[],hill=null,veil=null,LN=null,trees=null;
const sy2w=(sy,z)=>cy0-(cy0-sy)*(1+z/D);
function ranges(){const U=W+150,wide=clamp((W-402)/780,0,1),big=W<402?S*S:1+.28*wide,R=rng(4711);far=[];
const E=[
{z:3300,foot:.40,dep:46,pk:[],amp:18,cell:70,s:1.0,seed:3},
{z:2100,foot:.33,dep:120,pk:[],amp:30,cell:52,s:1.12,seed:11},
{z:900,foot:.22,dep:120,pk:[],amp:11,cell:62,s:.55,seed:23},
{z:420,foot:.12,dep:90,pk:[],amp:10,cell:54,s:.5,seed:31}];
for(let x=-60;x<W+80;x+=(58+R()*40)*big){const g=x/W;E[0].pk.push([x,26+R()*30+14*ease(.3,.8,g)]);}
for(const [g,a] of [[.745,142],[.905,96],[.585,80],[1.09,84],[.42,54],[.27,40],[.1,50],[-.06,58]])E[1].pk.push([g*W,a]);
if(wide>.3)for(const [g,a] of [[.665,100],[.84,112],[.5,66],[1.02,90],[.35,44]])E[1].pk.push([g*W,a*.95]);
for(let x=-50;x<W+90;x+=78+R()*56){const g=x/W;E[2].pk.push([x,54+R()*28+52*ease(.3,1,g)]);}
for(let x=-40;x<W+90;x+=88+R()*64){const g=x/W;E[3].pk.push([x,52+R()*26+62*ease(.4,.95,g)]);}
E.forEach((e,q)=>{const sm=q>1,g=sm?1:big,nu=min(760,ceil(U/1.35)|1),nv=57,du=U/(nu-1),w=1+e.z/D,Z=new F32(nv);e.dep*=g;for(let j=0;j<nv;j++)Z[j]=e.z+(-e.dep+(e.dep+26)*Math.pow(j/(nv-1),.9))*w;
const cs=max(1,round(nu/(sm?110:190))),p=patch(floor((nu-1)/cs)*cs+1,nv,cs,4,-75,du,Z),foot=sy2w(e.foot*H,e.z);
if(!sm)for(const c of e.pk){c[0]=(round((c[0]+75)/cs/du)*cs*du-75)/g;c[2]=(Z[40+4*floor(R()*3)]-e.z)/w/g;}
const sky=new F32(p.nu);if(sm)for(let i=0;i<p.nu;i++){const x=i*du-75;let a=0;for(const c of e.pk)a+=exp((c[1]-e.s*sqrt((x-c[0])*(x-c[0])+200))/8);sky[i]=Math.log(a)*8+noise(x/19,e.seed)*2.6;}
for(let j=0;j<nv;j++){const zz=(Z[j]-e.z)/w/g,d=max(0,-zz);for(let i=0;i<p.nu;i++){const x=(i*du-75)/g,o=(j*p.nu+i)*4;let h=-1e3,hn=0,horn=0;
if(sm)h=sky[i]-d*.42-d*d*.0016-max(0,zz)*1.2+fold(x*1.7+e.seed*31,d*1.5)*e.amp*ease(0,46,d);
else{const t=x-e.pk[0][0]+299,
wx=noise(zz/38+e.seed,t/150)*22+noise(zz/15,t/60+e.seed)*7,wz=noise(t/44,zz/60+e.seed)*16;
for(const c of e.pk){const a=x-c[0],b=zz-c[2],q=abs(a);if(q>70&&c[1]-e.s*(q-30)*.78<h)continue;const n=exp(-hypot(a,b)/16),f=(1-n)*min(1,c[1]*c[1]/9e3),dx=a+wx*f,dz=b+wz*f;h=max(h,c[1]-e.s*(abs(dx)*.78+abs(dz)*.62+hypot(dx,dz)*.18));hn=max(hn,n);horn=max(horn,n*c[1]*.1);}
const r2=1-abs(noise(t/e.cell*2.3,zz/e.cell*2.1+e.seed))*1.7-.55;
h+=clamp(h/70+.35,.1,1)*e.amp*((.45-abs(noise(t/e.cell+e.seed,zz/(e.cell*.9)))*1.7)*.75+r2*.36+noise(t/9,zz/9)*.1)*(1-hn)+horn;p.M[o+2]=.5+(h-74+r2*20+noise(t/12,j/6)*13+noise(t/5,j/3)*4)/60;}
p.H[j*p.nu+i]=foot+h*w*g;p.M[o+3]=h/100;}}
for(let j=0;j<p.mv;j++)for(let i=0;i<p.mu;i++)p.V[(j*p.mu+i)*4]=p.H[j*4*p.nu+i*cs];
p.w=w;p.foot=foot;p.e=e;far.push(p);});}
let RB=null,RA=null,B1=null,B2=null,RD=null,tmp=null,LX=0,Zf=0,Zb=0,rdT=null;
function blur(src,dst,r){const n=src.length;let s=0;for(let i=-r;i<=r;i++)s+=src[clamp(i,0,n-1)];for(let i=0;i<n;i++){dst[i]=s/(2*r+1);s+=src[min(i+r+1,n-1)]-src[max(i-r,0)];}}
function hillGrid(){const F=112,R=12,K=52,nv=F+R+K+1,Z=new F32(nv),q=s=>s*(.55+.45*s);Zf=300*sqrt(S);Zb=170*S;
for(let j=0;j<nv;j++)Z[j]=j<F?-hw-Zf*q((F-j)/F):j<=F+R?-hw+2*hw*(j-F)/R:hw+Zb*q((j-F-R)/K);
const cs=W>620?4:2,U=W+96;let nu=min(1001,ceil(U/1.2));nu=floor((nu-1)/cs)*cs+1;hill=patch(nu,nv,cs,4,-48,U/(nu-1),Z,true);LN=new F32(nu*nv);
for(let j=0;j<nv;j++){const z=Z[j],w=1+z/D,df=max(0,-hw-z)/S,db=max(0,z-hw)/S;for(let i=0;i<nu;i++){const x=(cx0+(hill.u0+i*hill.du-cx0)*w)/S;let h=0;
if(df>0){const f=fold(x,df,120);hill.M[(j*nu+i)*4+2]=ease(.55,-.75,f)*ease(24,120,df);h=-(df*.36+df*df*.0011)+f*24*ease(-6,100,df+30*noise(x/88,6.5))*(.85+.4*noise(x/210,df/260+4));}
else if(db>0){const c=33+noise(x/80,2.5)*18,b=ease(0,15,db);h=b*(8+noise(x/110,.5)*7+noise(x/240,8.5)*6)-max(0,db-c)*(.55+.006*max(0,db-c));}
LN[j*nu+i]=h*S;}}
LX=ceil(W+2*XP)+2;RB=new F32(LX);RA=new F32(LX);B1=new F32(LX);B2=new F32(LX);RD=new F32(LX*2);tmp=new F32(LX);
const zv=hw+Zb*1.25;veil=patch(floor((nu-1)/(cs*2))+1,2,1,1,-48,hill.du*cs*2,[zv,zv+1],true);veil.veil=true;}
const Xd=i=>X0+(X1-X0)*i/days,yv=v=>base+(top-base)*v;
function roadAt(i){if(i<=0)return vals[0]+tans[0]*(exp(i/.9)-1)*.9;if(i>=days)return vals[days]+tans[days]*(1-exp((days-i)/.9))*.9;const a=floor(i),t=i-a,u=1-t;return vals[a]*(1+2*t)*u*u+tans[a]*t*u*u+vals[a+1]*t*t*(3-2*t)-tans[a+1]*t*t*u;}
const samp=(A,x)=>{x=clamp(x+XP,0,LX-1.001);const i=x|0;return A[i]+(A[i+1]-A[i])*(x-i);};
function buildHill(){const {nu,nv,Z,u0,du,H:h}=hill,nx=LX;
for(let i=0;i<nx;i++)RB[i]=yv(roadAt((i-XP-X0)/(X1-X0)*days));
blur(RB,tmp,round(9*S));blur(tmp,B1,round(9*S));blur(RB,tmp,round(34*S));blur(tmp,B2,round(34*S));
for(let j=0;j<nv;j++){const z=Z[j],w=1+z/D,e=max(0,abs(z)-hw)/S,a=ease(0,26,e),b=ease(16,90,e),x0=cx0+(u0-cx0)*w+XP,dx=du*w;
for(let i=0;i<nu;i++){let x=x0+i*dx;x=x<0?0:x>nx-1.01?nx-1.01:x;const g=x|0,t=x-g,r=RB[g]+(RB[g+1]-RB[g])*t,m=B1[g]+(B1[g+1]-B1[g])*t,l=B2[g]+(B2[g+1]-B2[g])*t;h[j*nu+i]=r+(m-r)*a+(l-m)*b+LN[j*nu+i];}}
const {mu,mv,cs,rs,V}=hill;for(let j=0;j<mv;j++)for(let i=0;i<mu;i++){const o=(j*mu+i)*4;V[o]=h[j*rs*nu+i*cs];V[o+1]=samp(B1,u0+i*cs*du);}
{const p=veil,w=1+p.Z[0]/D;for(let i=0;i<p.nu;i++){const y=samp(B2,p.u0+i*p.du);p.V[i*4]=sy2w(y+2*S,p.Z[0]);p.V[(p.nu+i)*4]=sy2w(y+(74+noise(i/9,.5)*16)*S,p.Z[0]);}}}
function roadNow(){const n=LX,c=round(Xd(today)+XP);for(let i=0;i<n;i++)RD[i*2]=kNow<1?mix(RA[i],RB[i],kNow):RB[i];RD[c*2+1]=0;
for(let i=c+1;i<n;i++)RD[i*2+1]=RD[i*2-1]+hypot(1,RD[i*2]-RD[i*2-2]);for(let i=c-1;i>=0;i--)RD[i*2+1]=RD[i*2+3]-hypot(1,RD[i*2+2]-RD[i*2]);
gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,rdT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,n,1,gl.RG,gl.FLOAT,RD);}
const roadS=(x,q)=>{x=clamp(x+XP,0,LX-1.001);const i=x|0;return mix(RD[i*2+q],RD[i*2+2+q],x-i);},roadY=x=>roadS(x,0);
const hAt=(p,x,z)=>{const {nu,nv,u0,du,Z,H:h}=p;let j=0,b=nv-1;while(b-j>1){const m=(j+b)>>1;Z[m]<=z?j=m:b=m;}const f=clamp((z-Z[j])/(Z[b]-Z[j]),0,1),c=clamp((cx0+(x-cx0)/(1+z/D)-u0)/du,0,nu-1.001),i=c|0,t=c-i,e=j*nu+i,g=b*nu+i;return mix(h[e]+(h[e+1]-h[e])*t,h[g]+(h[g+1]-h[g])*t,f);};
function bakeHill(){const {nu,nv,Z,u0,du,H:h,M}=hill,[lx,ly,lz]=Ld;light(hill,3.2*S);
for(let i=0;i<LX;i++){const s=(B2[min(i+1,LX-1)]-B2[max(i-1,0)])/2;tmp[i]=((ly-s*lx-.45*lz)/sqrt(1.2+s*s)-.36)*.72;}
for(let j=0;j<nv;j++){const z=Z[j],w=1+z/D,d=max(0,abs(z)-hw)/S,f=z<0?ease(6,58,d):.3,c=z<0?.33:.27+.32*ease(13,34,d);for(let i=0;i<nu;i++){const o=(j*nu+i)*4;M[o]=mix(c,M[o]-samp(tmp,cx0+(u0+i*du-cx0)*w),f);}}
const T=trees,rz=lz/lx,tn=ly/lx;for(let q=0;q<T.n;q++){const s=T.B[q*4+1];if(T.st[q*4+3]>0||s<3)continue;const x=T.st[q*4],z=T.st[q*4+1],y=T.B[q*4],w0=s*.2,wz=1+z/D;let j=0;while(j<nv-1&&Z[j]<z)j++;
for(let i=min(nu-1,floor((cx0+(x-cx0)/wz-u0)/du)+1);i>=0;i--){const U=u0+i*du-cx0,d=(x-cx0-U*wz)/(1-U*rz/D),zz=z-d*rz;if(d>s*3.4||zz<Z[2])break;while(j>0&&Z[j]>zz)j--;
const up=(hAt(hill,x-d,zz)-y+max(d,0)*tn)/s;if(up>1)break;const u=max(up,0),wd=w0*(1-u)*(u<.08?.4:1)+.4,so=1.1+max(d,0)*.045,J=clamp(j,1,nv-2),
st=(1-ease(.6,1.05,u)*.5)*(1-ease(1.5,3.4,d/s))*ease(.1,.42,(h[J*nu+nu+i]-h[J*nu-nu+i])/(Z[J+1]-Z[J-1])+(cy0-h[J*nu+i])/D);
for(const dir of [1,-1])for(let a=dir>0?j+1:j;a>=0&&a<nv;a+=dir){const v=(wd+so-abs(Z[a]-zz)*.92)/(2*so);if(v<=0)break;const m=(a*nu+i)*4+1,f=min(v,1)*st;if(f>M[m])M[m]=f;}}}}
function plant(){const r=rng(20261),L=[],put=(x,z,s,l,gap)=>{for(const t of L)if(t[3]===l&&hypot(t[0]-x,(t[1]-z)*1.2)<gap)return;L.push([x,z,s,l,r()]);};
const N=W/402;
for(let i=0;i<150*N;i++){const x=-24+r()*(W+48),z=hw+(9+r()*34)*S,c=noise(x/46/S+3,1.5)+.35*noise(x/15,9);if(c<.02+r()*.2)continue;put(x,z,(14+r()*r()*24)*S*(.8+.5*clamp(c,0,.6)),0,6.5*S);}
for(let i=0;i<1100*N;i++){const x=-30+r()*(W+60),d=24+r()*Zf*.92/S,z=-hw-d*S,c=noise(x/76/S+37,z/64/S)*.8+.2*noise(x/20,z/20)+.34*fold(x/S,d,120);if(c<.08+r()*.28)continue;put(x,z,(17+r()*r()*26)*S,0,9.5*S);}
const n0=min(L.length,round(230+90*(N-1)),400);L.length=n0;
for(const [q,l,a,lo,hi,g] of [[3,1,340,8,15,5],[2,2,420,4.5,9,4]]){const p=far[q];const jc=round(Math.pow(p.e.dep/(p.e.dep+26),1/.9)*56);for(let i=0;i<a*N;i++){const x=-70+r()*(W+140),crest=r()<.6,j=crest?jc-floor(r()*4):floor(r()*jc);
if(crest?noise(x/34+q*7,.5)<-.25+r()*.3:fold(x*1.7+p.e.seed*31,(p.e.z-p.Z[j])/p.w*1.5)<.35+r()*.5)continue;const X=cx0+(x-cx0)*(1+p.Z[j]/D);put(X,p.Z[j],mix(lo,hi,r()*r()+.1)*p.w*S,l,g*p.w);}}
const n=min(L.length,n0+round(240*min(N,1.5))),st=new F32(n*4),B=new F32(n*4);for(let i=0;i<n;i++){const t=L[i];st[i*4]=t[0];st[i*4+1]=t[1];st[i*4+2]=t[4];st[i*4+3]=t[3];if(t[3]>0){const p=far[t[3]===1?3:2];B[i*4]=hAt(p,t[0],t[1])-t[2]*.05;B[i*4+1]=t[2];B[i*4+2]=1;B[i*4+3]=-1;}}
trees={n,n0,st,B,A:new F32(n*4),L};}
function growTrees(){const {n0,st,B,L}=trees,xt=Xd(today),lp=min(W-34,X1),big=W>700;for(let i=0;i<n0;i++){const x=st[i*4],z=st[i*4+1],w=1+z/D,y=hAt(hill,x,z)-.6*S,sx=cx0+(x-cx0)/w,sb=cy0+(y-cy0)/w,rd=samp(RB,sx);let s=L[i][2];
if(z<0)s=min(s,max(0,rd-sb-(abs(sx-xt)<38*S||abs(sx-lp)<36*S?42:9)*S)*w*.94);
else{const roof=H-(big?(sx<270?240:sx<440?216:0):sx<128?214:sx<256?192:0)-3;s=min(s,max(0,(roof>H-9?H*.64:roof)-sb)*w);s*=ease(17*S,30*S,abs(sx-xt));for(const b of bills)s*=ease(5*S,12*S,abs(sx-Xd(b)));s*=ease(22*S,34*S,abs(sx-X1-8*S));}
if(s<(z<0?13:9)*S)s=0;B[i*4]=y;B[i*4+1]=s;B[i*4+3]=samp(B1,sx);}}
function litTrees(){const {n0,st,B}=trees,{nu,nv,u0,du,Z,M}=hill;for(let i=0;i<n0;i++){const x=st[i*4],z=st[i*4+1];let j=0;while(j<nv-1&&Z[j]<z)j++;const c=clamp(round((cx0+(x-cx0)/(1+z/D)-u0)/du)+4,0,nu-1);B[i*4+2]=1-M[(j*nu+c)*4+1];}}
function gpu(){gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);G={};
const mk=(n,m)=>{G[n]={b:buf(m),n:m.length/7};};mk('t0',meshTree(6,8,3));mk('t1',meshTree(4,5,0));mk('car',meshCar());mk('cabin',meshCabin());mk('flag',meshFlag());mk('sign',meshSign());
G.sg=buf(new F32(8*64),gl.DYNAMIC_DRAW);for(const n of ['car','cabin','flag','sign'])G[n].v=vao(()=>{at(0,G[n].b,4,7,0);at(1,G[n].b,3,7,4);if(n==='sign'){at(2,G.sg,4,8,0,1);at(3,G.sg,4,8,4,1);}});
G.qb=buf(new F32([-1,-1,1,-1,-1,1,1,1]));G.gb=buf(new F32(12*24),gl.DYNAMIC_DRAW);G.gv=vao(()=>{at(0,G.qb,2,2,0);at(1,G.gb,4,12,0,1);at(2,G.gb,4,12,4,1);at(3,G.gb,4,12,8,1);});G.none=gl.createVertexArray();sized();}
function sized(){
for(const p of far)patchGL(p,false);patchGL(hill,true);patchGL(veil,true);rdT=tex(LX,1,gl.RG32F,gl.NEAREST);dirtyRoad=true;
const T=trees;G.ts=buf(T.st);G.tA=buf(T.B,gl.DYNAMIC_DRAW);G.tB=buf(T.B,gl.DYNAMIC_DRAW);const mk=(t,f,a,b)=>vao(()=>{at(0,t.b,4,7,0);at(1,t.b,3,7,4);at(2,G.ts,4,4,f*4,1);at(3,a,4,4,f*4,1);at(4,b,4,4,f*4,1);});G.tv=[mk(G.t0,0,G.tA,G.tB),mk(G.t0,0,G.tB,G.tA),mk(G.t1,T.n0,G.tA,G.tA)];}
function unsized(){for(const p of far.concat(hill||[],veil||[])){if(!p.b)continue;for(const b of p.b)gl.deleteBuffer(b);gl.deleteBuffer(p.sb);gl.deleteBuffer(p.ib);for(const v of p.va)gl.deleteVertexArray(v);for(const x of p.t)gl.deleteTexture(x);p.b=null;}gl.deleteTexture(rdT);if(G&&G.ts){gl.deleteBuffer(G.ts);gl.deleteBuffer(G.tA);gl.deleteBuffer(G.tB);for(const v of G.tv)gl.deleteVertexArray(v);G.ts=null;}}
let dirtyRoad=true;
let flip=0;
function upload(){const b=1-flip;for(const p of [hill,veil]){gl.bindBuffer(gl.ARRAY_BUFFER,p.b[b]);gl.bufferSubData(gl.ARRAY_BUFFER,0,p.V);if(!p.veil)fill(p.t[b],p.nu,p.nv,p.M);}gl.bindBuffer(gl.ARRAY_BUFFER,b?G.tB:G.tA);gl.bufferSubData(gl.ARRAY_BUFFER,0,trees.B);}
function uploadFar(){for(const p of far){light(p,5*p.w);gl.bindBuffer(gl.ARRAY_BUFFER,p.b[0]);gl.bufferSubData(gl.ARRAY_BUFFER,0,p.V);fill(p.t[0],p.nu,p.nv,p.M);}}
function sun(){SE=season(date);hour=date.getHours()+date.getMinutes()/60;phase=moonPhase(date);const el=dark?.47:mix(.42,.72,ease(5,11.5,hour)*(1-ease(13,19,hour))),az=.42,c=cos(el);Ld[0]=c*cos(az);Ld[1]=sin(el);Ld[2]=c*sin(az);}
const pairs=()=>[[PA,PB],[RA,RB],[hill.MA,hill.M],[hill.VA,hill.V],[veil.VA,veil.V],[trees.A,trees.B]],keep=()=>{for(const [a,b] of pairs())a.set(b);};
const curK=now=>{const t=clamp((now-k0)/kd,0,1);return k>=1?1:t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
function change(now,smooth,f){
if(smooth&&!lost){const e=curK(now);if(e<1){for(const [a,b] of pairs())for(let i=0;i<a.length;i++)b[i]=a[i]+(b[i]-a[i])*e;upload();}flip=1-flip;keep();}
f();if(!smooth)keep();
if(!lost){upload();if(!smooth){flip=1-flip;upload();}}k=smooth?0:1;k0=now;dirtyRoad=true;if(!smooth)PC.set(PB);poke();}
function money(){buildHill();growTrees();bakeHill();litTrees();}
function measure(){const w=max(200,round(cv.clientWidth||402)),h=max(160,round(cv.clientHeight||500)),d=max(1,min(window.devicePixelRatio||1,cap,sqrt((w>700?4.4e6:2.25e6)/(w*h)))),same=w===W&&h===H&&d===DPR;W=w;H=h;DPR=d;return !same;}
function layout(){cv.width=round(W*DPR);cv.height=round(H*DPR);const wd=clamp((W-402)/780,0,1);S=W<402?mix(.86,1,clamp((W-320)/82,0,1)):1+.42*wd;hw=13*S;D=1150*(1+.75*wd);base=max(H*.145,foot+16);top=min(H*(W>700?.47:.5),base+H*.335);X0=32;X1=W-32;cx0=W*.5;cy0=H*.32+.42*D;
ranges();hillGrid();plant();}
let cap=3,beat=0,beats=[];
let foot=+opt.foot||0,orb=opt.orb||null;
function refit(){if(!lost)unsized();layout();sun();palette(hour,dark,PB);if(!lost){sized();uploadFar();}}
function resize(){if(dead||!measure())return;refit();change(performance.now(),false,money);}
const sig=new F32(8*64),gw=new F32(12*24);let gn=0,sn=0,kNow=1,cx=0,cy=0,hl=0;const cN=[0,0,1,0];
function use(p){gl.useProgram(p.p);const u=p.u;gl.uniform4f(u.V,W,H,D,DPR);gl.uniform4f(u.C,cx,cy,time,kNow);if(u.K)gl.uniform4f(u.K,cN[0],cN[1],cN[2],cN[3]);if(u.G)gl.uniform3fv(u.G,VW.bg);if(u.HL)gl.uniform1f(u.HL,hl);if(u.L)gl.uniform3f(u.L,Ld[0],Ld[1],Ld[2]);return u;}
const bindT=(u,x,n)=>{gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,x);gl.uniform1i(u,n);};
function glow(x,y,z,a,b,ty,c,al){const o=gn++*12;gw[o]=x;gw[o+1]=y;gw[o+2]=z;gw[o+3]=a;gw[o+4]=b;gw[o+5]=0;gw[o+6]=0;gw[o+7]=ty;gw[o+8]=PC[c*3];gw[o+9]=PC[c*3+1];gw[o+10]=PC[c*3+2];gw[o+11]=al;}
function one(n,a,b,z,sc,co,si,f){gl.bindVertexArray(G[n].v);gl.vertexAttrib4f(2,a,b,z,sc);gl.vertexAttrib4f(3,co,si,f,0);gl.drawArrays(gl.TRIANGLES,0,G[n].n);draws++;tris+=G[n].n/3;}
const MIST=[[.05,.5,.02,0],[.12,.80,.016,1],[.30,1.02,.014,0],[.24,.95,.014,0]],VEIL=[0,.40,.31,.2],VA=[0,.8,.75,.6];
function draw(now){const t0=performance.now();draws=tris=0;kNow=curK(now);if(k<1){for(let i=0;i<PC.length;i++)PC[i]=mix(PA[i],PB[i],kNow);dirtyRoad=true;if(kNow>=1)k=1;}
if(dirtyRoad){roadNow();dirtyRoad=false;}
const DK=PC[NUM*3],b=1-flip;hl=DK;cx=cx0+tx*W*.10*(W>700?.6:1);cy=cy0+ty*H*.055;
const len=33*S,x=clamp(Xd(car),len*.56,W-len*.56),y0=roadY(x-len*.31),y1=roadY(x+len*.31),y=(y0+y1)/2,an=clamp(Math.atan2(y1-y0,len*.62),-.95,.95),c=cos(an),s=sin(an);
cN[0]=x+c*len*.5;cN[1]=y+s*len*.5+len*.11*c;cN[2]=c;cN[3]=s;
gl.viewport(0,0,cv.width,cv.height);gl.disable(gl.BLEND);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
let u=use(P.sky);gl.depthMask(false);gl.bindVertexArray(G.none);gl.uniform3fv(u.S,VW.sky);gl.uniform3fv(u.CL,VW.cloud);gl.uniform4f(u.O,(orb?orb.x:W-78)+(cx-cx0)*.9,H-(orb?orb.y:max(74,H*.215))+(cy-cy0)*.9,19*(1+(S-1)*.6),phase);gl.uniform1f(u.DK,DK);gl.drawArrays(gl.TRIANGLES,0,3);draws++;tris++;gl.depthMask(true);
u=use(P.far);for(let i=0;i<4;i++){const p=far[i],m=MIST[i];gl.bindVertexArray(p.va[0]);bindT(u.A,p.t[0],0);gl.uniform3fv(u.R,VW.r[i]);gl.uniform4f(u.M,m[0],m[1],m[2]/p.w,m[3]);gl.drawElements(gl.TRIANGLES,p.n,gl.UNSIGNED_SHORT,0);draws++;tris+=p.n/3;}
const at=abs(line-x)<len,le=roadS(at?min(line,x-len*.36*c):line,1);
u=use(P.hill);gl.bindVertexArray(hill.va[b?0:1]);bindT(u.A,hill.t[1-b],0);bindT(u.B,hill.t[b],1);bindT(u.Y,rdT,2);gl.uniform3fv(u.R,VW.land);gl.uniform3fv(u.Q,VW.road);gl.uniform4f(u.X,roadS(X0,1),le,roadS(X1,1),x);gl.uniform3fv(u.F,VW.fog);gl.uniform1f(u.RG,ease(16,30,abs(x-Xd(today))));gl.uniform4f(u.T,hw,4.2*S,3*S,len/31);gl.uniform4f(u.S,-Ld[0]/Ld[1]*.62,-Ld[2]/Ld[1]*.62,at?len*.95:5*S,LX);gl.drawElements(gl.TRIANGLES,hill.n,gl.UNSIGNED_SHORT,0);draws++;tris+=hill.n/3;
u=use(P.tree);const TR=VW.tree;TR.set(VW.near);TR.set(VW.t3,12);TR.set(VW.t2,24);for(let i=12;i<36;i++)TR[i]*=.78;gl.uniform3fv(u.R,TR);gl.uniform3fv(u.Q,VW.road);
gl.bindVertexArray(G.tv[b?0:1]);gl.drawArraysInstanced(gl.TRIANGLES,0,G.t0.n,trees.n0);gl.bindVertexArray(G.tv[2]);gl.drawArraysInstanced(gl.TRIANGLES,0,G.t1.n,trees.n-trees.n0);draws+=2;tris+=G.t0.n/3*trees.n0+G.t1.n/3*(trees.n-trees.n0);
u=use(P.thing);gl.uniform3fv(u.M,VW.thing);gl.uniform3fv(u.S,VW.sky3);gl.uniform3fv(u.LC,VW.lc);gl.uniform3fv(u.Q,VW.road);gl.uniform1f(u.DK,DK);
one('car',x,y,0,len,c,s,0);
const zc=hw+27*S,xc=X1+14*S,yc=hAt(hill,xc,zc);one('cabin',xc,yc-1,zc,S*.95,1,0,1);one('flag',X1-3*S,roadY(X1)-1,hw+4*S,56*S,1,0,1);
sn=0;for(let i=0;i<bills.length&&sn<64;i++){const bx=min(Xd(bills[i]),X1-13*S),o=sn++*8;sig[o]=bx;sig[o+1]=roadY(bx)-1;sig[o+2]=hw+3.5*S;sig[o+3]=S;sig[o+4]=1;sig[o+5]=0;sig[o+6]=1;}
if(sn){gl.bindBuffer(gl.ARRAY_BUFFER,G.sg);gl.bufferSubData(gl.ARRAY_BUFFER,0,sig);gl.bindVertexArray(G.sign.v);gl.drawArraysInstanced(gl.TRIANGLES,0,G.sign.n,sn);draws++;tris+=G.sign.n/3*sn;}
gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
gn=0;for(let i=1;i<4;i++){const p=far[i],z=p.e.z-p.e.dep*p.w*1.1,w=1+z/D;glow(cx0,sy2w(VEIL[i]*H,z),z,(W*.5+90)*w,[0,34,34,30][i]*S*w,1,R0+i*6+5,VA[i]);}
const flush=()=>{use(P.glow);gl.bindBuffer(gl.ARRAY_BUFFER,G.gb);gl.bufferSubData(gl.ARRAY_BUFFER,0,gw);gl.bindVertexArray(G.gv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,gn);draws++;tris+=gn*2;gn=0;};flush();
u=use(P.veil);gl.uniform3fv(u.R,VW.r[3]);gl.uniform1f(u.M,.92);gl.bindVertexArray(veil.va[b?0:1]);gl.drawElements(gl.TRIANGLES,veil.n,gl.UNSIGNED_SHORT,0);draws++;tris+=veil.n/3;
if(DK>.01){glow(cN[0]-c*2,cN[1]-s*2,-len*.1,62*S,24*S,2,HEAD,.42*DK);glow(cN[0]-c*1.5,cN[1],-len*.16,11*S,11*S,0,HEAD,.9*DK);glow(x-c*len*.49-s*len*.17,y-s*len*.49+c*len*.17,-len*.18,8*S,8*S,0,THING+5,.7*DK);glow(xc-3*S,yc+8*S,zc-12*S,34*S,28*S,0,THING+8,.42*DK);flush();}
if(flakes>.01){gl.disable(gl.DEPTH_TEST);u=use(P.snow);gl.uniform1f(u.A,flakes*(DK>.5?.8:.95));gl.bindVertexArray(G.none);gl.drawArrays(gl.TRIANGLES,0,3);draws++;tris++;gl.enable(gl.DEPTH_TEST);}
gl.depthMask(true);gl.bindVertexArray(null);ms=performance.now()-t0;}
function poke(){wake=performance.now();dirty=true;if(!raf&&!dead&&!lost)raf=requestAnimationFrame(tick);}
let lastDraw=0,flakes=0;
function tick(now){raf=0;if(dead||lost||!have)return;
if(link){let ok=0;try{ok=link();}catch(e){lost=true;console.warn('trail3d',e);gone(0);return;}if(playT>=0)playT=now;wake=now;if(!ok){raf=requestAnimationFrame(tick);return;}}
const dt=min(.05,max(0,(now-last)/1000));last=now;let live=k<1;
if(playT>=0){const p=clamp((now-playT)/1600,0,1),q=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;car=today*q;line=Xd(car);live=true;if(p>=1)playT=-1;}
else{const to=scrub===null?today:scrub,d=to-car;if(abs(d)>1e-4*days&&!reduce){car+=d*(1-exp(-dt*(scrub===null?7:16)));live=true;}else car=to;const lt=Xd(today);if(abs(lt-line)>.05&&!reduce){line+=(lt-line)*(1-exp(-dt*7));live=true;}else line=lt;}
const ax=reduce?0:txT,ay=reduce?0:tyT;if(abs(ax-tx)+abs(ay-ty)>.0008){const f=1-exp(-dt*7);tx+=(ax-tx)*f;ty+=(ay-ty)*f;live=true;}else{tx=ax;ty=ay;}
if(live&&DPR>1.6){if(beat&&now-beat<200)beats.push(now-beat);beat=now;if(beats.length>35){beats.sort((a,b)=>a-b);const m=beats[18];beats=[];if(m>25){cap=max(1.5,DPR*.7);resize();}}}else beat=0;
const idle=!reduce&&now-wake<12000;flakes+=((idle&&now-wake<9300?SE[0]:0)-flakes)*(1-exp(-dt*2.2));
if(live||dirty||(idle&&now-lastDraw>=31)){if(!reduce)time+=min(.1,(now-lastDraw)/1000);lastDraw=now;dirty=false;draw(now);}
if((live||idle)&&!paused)raf=requestAnimationFrame(tick);}
const num=v=>{v=+v;return isFinite(v)?v:0;};
const api={
set(o){if(dead)return;o=o||{};if(o.orb)orb=o.orb;let again=false;if(o.foot!==undefined&&abs(num(o.foot)-foot)>1){foot=num(o.foot);refit();again=true;}let past=Array.from(o.past||[],num),next=Array.from(o.next||[],num);if(!past.length)past=[next.length?next[0]:0];let dn=max(1,round(num(o.days))||past.length+next.length-2||1);const td=past.length-1;if(td>dn)dn=td;
const now=performance.now(),v=new F32(dn+1);for(let i=0;i<=dn;i++)v[i]=i<=td?past[i]:next.length?next[min(i-td,next.length-1)]:past[td];
let mv=num(o.max);if(!(mv>0)){mv=0;for(const a of v)mv=max(mv,a);}for(let i=0;i<=dn;i++)v[i]=mv>0?clamp(v[i]/mv,-.06,1.06):0;
{const L=1.45*(X1-X0)/dn/(top-base);for(let n=0;n<80;n++)for(let i=0;i<dn;i++){const e=v[i+1]-v[i],x=(abs(e)-L)*.5;if(x>0){const q=e>0?x:-x;if(i&&i!==td)v[i]+=q;if(i+1!==td&&i+1!==dn)v[i+1]-=q;}}}
const m=new F32(dn+1);for(let i=0;i<=dn;i++){const a=i?v[i]-v[i-1]:v[1]-v[0],b=i<dn?v[i+1]-v[i]:a;m[i]=a*b<=0?0:2*a*b/(a+b);}
const xo=have?Xd(car):0;days=dn;today=td;vals=v;tans=m;bills=Array.from(o.bills||[],b=>num(b&&typeof b==='object'?b.i:b)).filter(i=>i>=0&&i<=dn);
const first=!have||again;have=true;if(first||reduce){car=today;line=Xd(today);}else car=clamp((xo-X0)/(X1-X0)*days,0,days);
change(now,!first&&!reduce,money);},
light(o){if(dead)return;o=o||{};const a=dark,h=hour;if(o.dark!==undefined)dark=!!o.dark;if(o.date)date=o.date;sun();if(a===dark&&abs(h-hour)<.02)return poke();
if(!have){palette(hour,dark,PB);PC.set(PB);if(!lost)uploadFar();return;}change(performance.now(),!reduce,()=>{palette(hour,dark,PB);if(!lost)uploadFar();bakeHill();litTrees();});},
scrub(i){if(dead)return;scrub=i===null||i===undefined||!isFinite(i)?null:clamp(+i,0,days);if(playT>=0){playT=-1;line=Xd(today);}poke();},
tilt(x,y){if(dead)return;txT=clamp(num(x),-1,1);tyT=clamp(num(y),-1,1);if(!reduce)poke();},
project(i){i=num(i);return {x:Xd(i),y:H-yv(roadAt(i))};},
dayAt(x){return clamp((num(x)-X0)/(X1-X0)*days,0,days);},
play(){if(dead||reduce||!have)return;playT=performance.now();car=0;line=Xd(0);poke();},
resize,pause(){paused=true;if(raf)cancelAnimationFrame(raf);raf=0;},resume(){if(dead)return;paused=false;last=performance.now();poke();},
destroy(){if(dead)return;dead=true;if(raf)cancelAnimationFrame(raf);raf=0;cv.removeEventListener('webglcontextlost',onLost);cv.removeEventListener('webglcontextrestored',onBack);if(!lost)free();},
stats(){return {draws,tris,ms:+ms.toFixed(2),dpr:DPR,lost};}};
function free(){unsized();for(const n in P)gl.deleteProgram(P[n].p);for(const n of ['t0','t1','car','cabin','flag','sign']){gl.deleteBuffer(G[n].b);if(G[n].v)gl.deleteVertexArray(G[n].v);}for(const b of [G.sg,G.qb,G.gb])gl.deleteBuffer(b);gl.deleteVertexArray(G.gv);gl.deleteVertexArray(G.none);}
const gone=ms=>setTimeout(()=>{if(lost&&!dead&&opt.gone)opt.gone();},ms);
const onLost=e=>{e.preventDefault();lost=true;if(raf)cancelAnimationFrame(raf);raf=0;gone(1500);},onBack=()=>{if(dead)return;lost=false;try{for(const p of far.concat(hill,veil))p.b=null;programs();gpu();uploadFar();k=1;if(have){upload();flip=1-flip;upload();}poke();}catch(e){lost=true;}};
cv.addEventListener('webglcontextlost',onLost);cv.addEventListener('webglcontextrestored',onBack);
programs();measure();layout();sun();palette(hour,dark,PB);PA.set(PB);PC.set(PB);gpu();uploadFar();return api;}
window.MTTrail={create};})();
/* version 20261229a */
