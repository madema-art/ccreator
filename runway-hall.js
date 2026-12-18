// The deck, back wall and audience risers share a world-space projection.
// Positions are measured in performer heights with the review mark at zero.
export const hall = `
float glow(float d,float k){float v=d*k;return 1./(1.+v*v);}
float randSeat(vec2 p){return fract(sin(dot(p,vec2(17.19,87.13)))*4381.23);}
vec3 runwayHall(vec3 eye,vec3 dir,float beat,float level,float mark,float power){
 float hit=exp(-4.*fract(beat));
 float lum=power*(.56+.49*level+.18*hit);
 vec3 ice=mix(vec3(.18,.65,1.),vec3(1.,.19,.32),.5+.5*cos(.31*beat));
 vec3 rose=vec3(1.,.24,.29), gold=vec3(1.,.71,.34);
 vec3 a=eye+dir*((dir.z<0.?-3.95:4.8)-eye.z)/dir.z;
 float u=abs(a.x),y=a.y;
 float r=length(vec2(a.x,y-.67));
 float arch=abs(length(vec2(u,max(y-.66,0.)))-.77);
 float curtain=.5+.5*cos(42.*u+2.*sin(19.*u));
 vec3 wall=vec3(.067,.019,.078)+rose*(.105*curtain+.071)*smoothstep(.34,1.75,u);
 wall+=lum*(gold*(glow(arch,112.)+.35*glow(arch,12.)+glow(arch-.12,142.)) +ice*.56*glow(arch-.068,100.));
 float led=abs(fract(u*4.)-.5);
 wall+=lum*step(1.,u)*(gold*.62*glow(led,44.)+.27*rose*glow(led,5.));
 wall+=lum*rose*.45*glow(r,2.);
 float side=dir.x>0.?1.:-1.;
 float td=(side*1.67-eye.x)/dir.x;
 vec3 b=eye+dir*td;
 float z=b.z;
 float x=fract(z*3.)-.5;
 float pillar=abs(fract(z*.75)-.5);
 vec3 seats=vec3(.027,.018,.058)+.18*ice*glow(pillar,12.);
 seats+=lum*(ice*.75*glow(pillar,125.)+gold*.8*glow(pillar-.035,175.))*smoothstep(.49,.66,b.y);
 float depth=fract(b.y*6.);
 vec2 section=floor(vec2(z*6.,b.y*6.));
 float chance=randSeat(section);
 float flash=step(.96,chance)*pow(max(0.,cos(beat*2.5+chance*253.+section.x)),30.);
 float point=length(vec2(fract(z*6.)-.5,depth-.5));
 seats+=lum*(gold*.8*chance*glow(point,20.)+vec3(flash*glow(point,5.)))*step(b.y,.55);
 seats+=lum*gold*(glow(b.y-.58,190.)+.43*glow(b.y-.64,180.));
 seats+=lum*(ice*.52+rose*.29)*glow(x+.44*sin(beat*.43+floor(z*3.))*(b.y-1.41),6.)*smoothstep(.36,1.4,b.y);
 seats+=lum*vec3(1.,.86,.8)*glow(length(vec2(x,b.y-1.44)),13.);
 float tz=(a.z-eye.z)/dir.z;
 vec3 col=(td>0.&&td<tz)?seats:wall;
 float ground=-eye.y/dir.y;
 if(ground>0.&&ground<tz&&(td<0.||ground<td)){
   vec3 p=eye+ground*dir;
   float w=max(abs(p.x)-.61,length(vec2(p.x,max(0.,p.z)))-.78);
   w=min(w,length(p.xz)-.78);
   float margin=abs(p.x);
   float stepLight=.38+.62*pow(.5+.5*cos(6.28*p.z-1.571*beat),3.);
   vec3 deck=vec3(.14,.079,.14)+.17*ice+.13*rose;
   deck*=.84+.16*cos(3.*p.z);
   deck+=.17*gold*glow(margin-.44,12.)+.14*ice*glow(margin-.28,8.);
   deck*=1.-.76*glow(length((p.xz-vec2(0.,mark))*vec2(.85,1.3)),4.);
   deck*=1.-.26*glow(fract(2.*p.z)-.5,140.);
   deck+=lum*(gold*glow(w+.045,233.)+stepLight*ice*(glow(w+.011,260.)+.28*glow(w+.019,32.)));
   col=mix(deck,vec3(.03,.016,.06)+.35*lum*ice*glow(w,6.),smoothstep(-.003,.003,w));
 }
 return col;
}`;
