import * as T from 'three';
import {smooth,makeRng} from './math.js';

// x increases downhill. The banks, river mesh, bridge deck and walking
// boundary all sample this same profile, in metres.
export function makeRiver({scene,small,clock,nightMix,fade,edge}){
  const {sin,cos,min,max,abs,hypot,sqrt,PI}=Math;
  const level=x=>.72+6.32*smooth((-x-10)/20)+5.57*smooth((-x-43)/29)+max(0,-x-119)*.39;
  const channel=x=>-81.6+1.23*sin(.223*x+.63)+11.5*smooth((x+22)/26);
  const radius=x=>1.88+.23*sin(x*.59)+.14*sin(x*.92);
  const pool=x=>sqrt(max(0,1-((x+36)/7.55)**2))*smooth((7.55-abs(x+36))/1.85);
  const far=x=>channel(x)-radius(x)-10.85*pool(x);
  const near=x=>channel(x)+radius(x)+1.08*pool(x);
  const bank=(x,z)=>max(z-near(x),far(x)-z);
  const bx=-48,bz=channel(bx),br=level(bx),plaza=level(-36)+.38;
  const bridge=(x,z)=>abs(x-bx)<1.29 && abs(z-bz)<4.4;
  const deck=z=>br+.42+.29*cos((z-bz)*PI/8.8);
  const path=(x,z)=>min(
    hypot(x-bx,max(0,z+66,-92-z)),
    hypot(max(0,bx-x,x+36),z+92+min(1,max(0,(x-bx)/9))*5.2),
    hypot(max(0,abs(x+36)-5),z+98));
  function contour(x,z,h){
    if(z> -62 || x< -149)return h;
    const d=bank(x,z),water=level(x);
    const n=.061*sin(x*2+z)+.042*sin(2*z-x*.44);
    // Flat water in the basin. A shallow gravel shelf gives way to a
    // deeper stream bed, then a soft transition to the upland terrain.
    let bed=water-.97+1.28*smooth((d+1.25)/1.98)+n;
    if(d>0){
      const blend=z<far(x)?smooth((d-3.1)/7):smooth((d-1.6)/3.85);
      bed+=(h-bed)*blend;
    }
    const shoulder=smooth((x+118)/13)*smooth((-z-72)/5);
    if(x< -70 && d>0){
      const berm=z>near(x)?.41*smooth(d/1.12)*(1-smooth((d-1.12)/1.8)):0;
      bed+=(14+berm-bed)*shoulder*smooth((-x-70)/9)*smooth(d/2.5);
    }
    // The branch climbs out of the ford on both sides of the timber span.
    const lane=1-smooth((abs(x-bx)-1.65)/2.8);
    if(lane && d>0 && z>bz){
      const ramp=br+.42+(h-br-.42)*smooth((z-bz-4.4)/10);
      bed+=(ramp-bed)*lane*smooth(d/1.35);
    }
    if(z<bz && d>0){
      const flat=(1-smooth((max(abs(x+40)-10,abs(z+96)-8))/10.5))*smooth((d-.1)/1.24);
      const arrival=plaza+(br+.42-plaza)*smooth((z+94)/6)*lane;
      bed+=(arrival-bed)*flat;
      // The angled two-work shelter sits alongside the straight plaza.
      const annex=1-smooth((max(abs(x+49)-5.1,abs(z+99.5)-4))/2.6);
      bed+=(plaza-bed)*annex;
    }
    if(lane && abs(z-bz)<5.35){
      bed+=(br+.42-bed)*lane*smooth((abs(z-bz)-3.4)/.86)*smooth((5.35-abs(z-bz))/.86);
    }
    if(x>edge(z))bed=min(bed,water-4.3*(x-edge(z)));
    return h+(bed-h)*smooth((-z-62)/2.6);
  }
  function reserved(x,z){
    return z< -64 && (bank(x,z)<3.05 || path(x,z)<2.05 ||
      (z<-89 && x> -55 && x< -27) || (x> -68 && z>near(x) && z<near(x)+4.2));
  }
  function permits(x,z){
    if(z> -65)return true;
    if(z< -104.6 || (x< -66 && z< -76.4-2.6*smooth((-x-74)/6)))return false;
    if(z<far(x)-4.5 && (x< -54 || x> -26))return false;
    if(bridge(x,z))return true;
    return bank(x,z)>.48;
  }
  function build({box,tube,oval,mesh,quad,obstacles,wood,metal,lamp,sign,ground,solid}){
    // Weathered boards, paired stringers, balusters and handrails.
    for(let i=0;i<32;i++){
      const z=bz-4.4+(i+.5)*.275;
      box(bx,deck(z)-.088,z,2.77,.176,.269,[0xa5724d,0x985e39,0xb17d53,0x96633f][i%4]);
      for(const s of [-1,1])tube(bx+s*1.03,deck(z),z,.024,.012,metal);
    }
    for(const s of [-1,1]){
      const x=bx+s*1.25;
      obstacles.push([x,bz,.055,4.38,0]);
      for(let j=0;j<=8;j++){
        const z=bz-4.4+j*1.1;
        box(x,deck(z)+.34,z,.124,1.36,.124,wood);
        box(x,deck(z)+1.04,z,.156,.068,.156,metal);
        if(j===8)break;
        const tilt=-Math.atan2(deck(z+1.1)-deck(z),1.1);
        for(const y of [-.21,.42,.94])
          box(x,deck(z+.55)+y,z+.55,.123,y<0?.21:.092,1.12,wood,0,solid,tilt);
      }
    }
    lamp(bx-1.68,bz+4.8);lamp(bx+1.68,bz-4.95);
    lamp(-42.45,-98.6);lamp(-29.5,-98.4);
    const postY=ground(bx+2.35,-69.1);
    box(bx+2.35,postY+.715,-69.1,.105,1.49,.105,wood);
    box(bx+2.35,postY+1.42,-69.1,2.18,.54,.17,wood,-.38);
    for(const s of [-1,1])sign(bx+2.35-s*.034,postY+1.42,-69.1+s*.086,
      -.38+(s<0?PI:0),s>0?'Pond Gallery   ↑':'Forest Gallery  →',2.08,.44);
    obstacles.push([bx+2.35,-69.1,.1,.1,0]);
    const seatZ=far(-36)+.67,pier=plaza+.042;
    for(let j=0;j<10;j++)box(-36,pier-.085,seatZ-2.36+.244*j,3.8,.17,.238,j%2?wood:0x9c6a45);
    for(const s of [-1,1])tube(-36+s*1.65,plaza-.49,seatZ-.19,.105,1.18,wood);
    obstacles.push([-36,seatZ-.32,1.08,.52,0]);
    // Use a separate deterministic sequence so detail settings don't alter
    // the trail's existing tree placement.
    const rand=makeRng(3411);
    // Tie the mountain-side revetment into the raised museum bank.
    const stones=[0x675e55,0x514f48,0x827667,0x666468,0x4d483f];
    for(let i=0;i<60;i++){
      const x=-126+i*.72,r=.51+.55*rand(),z=near(x)+.64+.59*rand();
      oval(x,ground(x,z)+.1,z,r*1.35,r,r*1.08,stones[i%5],solid,rand()*3);
      if(i%2===0)oval(x+.28,level(x)+.16,z-1.08,.76,.63,.89,stones[(i+2)%5],solid,rand()*4);
    }
    // A series of broken rock steps upstream, leaving gaps for the current.
    for(let step=0;step<5;step++)for(let j=0;j<5;j++){
      const x=-125+step*4.2+.63*sin(j*2.7),z=far(x)+j*.97;
      if(j===1+step%3)continue;
      const r=.54+.35*rand();
      oval(x,level(x)+.04,z,r*1.37,r*.85,r,stones[(step+j)%5],solid,rand()*PI);
    }
    const fenceX=-86.44,railStart=-73.78,railEnd=near(fenceX)-.27;
    const length=railStart-railEnd,mid=(railStart+railEnd)/2;
    for(let i=0;i<=4;i++){
      const z=railStart-length*i/4,base=ground(fenceX,z)-.13;
      box(fenceX,(15.22+base)*.5,z,.156,15.22-base,.156,wood);
      box(fenceX,15.25,z,.19,.074,.19,metal);
    }
    for(const y of [14.37,14.74,15.10])box(fenceX,y,mid,.096,.135,length,wood);
    obstacles.push([fenceX,mid,.10,length*.5,0]);
    box(fenceX+.09,14.83,mid,.1,.56,1.96,metal);
    sign(fenceX+.145,14.83,mid,PI/2,'NO ACCESS',1.88,.49,'#632f23');
    // Two partly submerged boulders on opposite margins of the river.
    oval(-55,level(-55)-.12,far(-55)+.41,1.43,1.03,.86,stones[1],solid,.24,.14);
    oval(-23,level(-23)-.16,near(-23)-.53,1.18,.92,.78,stones[0],solid,-.41,-.19);
    // Outcrops narrow the current just before it spills over the lip.
    for(const side of [-1,1])for(let i=0;i<10;i++){
      const x=8.85+i*.394,z=channel(x)+side*(radius(x)-.03+.23*sin(i*1.7));
      const r=.42+rand()*.45;
      oval(x,level(x)+.09-.13*max(0,x-11),z,r*1.38,r*.85,r,stones[i%5],solid,rand()*PI);
      if(x<12)obstacles.push([x,z,.56*r,.6*r,0]);
    }
    for(let i=0;i<(small?210:390);i++){
      const x=rand()*96-85,z=(rand()<.5?near(x):far(x))+.8*(rand()-.5);
      if(abs(x-bx)<2 || (abs(x+36)<2.3 && z< -90))continue;
      const r=.075+rand()**3*.4;
      oval(x,level(x)+.035,z,r*1.4,r*.89,r,[0x777572,0x514f48,0x625e51][i%3],solid,rand()*3);
    }
    // The last rows of the river bend down over the cliff. Shared vertices
    // and one flow coordinate keep the crest continuous from either bank.
    const width=small?20:36,rows=small?340:500,drop=36;
    const count=(width+1)*(rows+drop+1);
    const vertices=new Float32Array(count*3),uv=new Float32Array(count*2);
    const indices=new Uint16Array(width*(rows+drop)*6);
    let index=0;
    const lipX=11.6,mouth=channel(lipX),lip=level(lipX),span=radius(lipX);
    for(let i=0;i<=rows+drop;i++){
      const q=max(0,(i-rows)/drop),x0= -145+(145+lipX)*min(i/rows,1);
      const margin=.54-.51*smooth((x0-9)/2.6);
      const left=far(x0)-margin,across=near(x0)+margin-left;
      const y=level(x0)-12.3*q*q;
      for(let j=0;j<=width;j++){
        const f=j/width,s=f*2-1;
        const x=x0+q*(4.25+.13*sin(s*17)+.065*sin(s*32));
        const z=left+f*across
          +q*(.48*s+.11*sin(s*9+q*7));
        const k=i*(width+1)+j;
        vertices[k*3]=x;vertices[k*3+1]=y;vertices[k*3+2]=z;
        uv[k*2]=q;uv[k*2+1]=f;
        if(i && j){
          indices[index++]=k-width-2;indices[index++]=k-width-1;indices[index++]=k;
          indices[index++]=k-width-2;indices[index++]=k;indices[index++]=k-1;
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(vertices,3));
    g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(indices,1));
    const flow=new T.ShaderMaterial({
      uniforms:{time:clock,dark:nightMix},transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:`varying vec3 p;varying vec2 v;
        void main(){p=position;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 p;varying vec2 v;uniform float time,dark;
        void main(){
          float calm=1.-smoothstep(5.,9.,length((p.xz+vec2(36.,87.))*vec2(1.,.82)));
          float u=p.x-time*(1.55-1.32*calm);
          float w=sin(u*3.1+sin(p.z*3.+time))+.45*sin(u*8.6+p.z*5.-time);
          float b=v.y*75.+p.z*1.8+w;
          float foam=smoothstep(.86,1.,sin(b)*.54+.46*sin(b*.42+u*1.9));
          float r=sin(p.z*13.+w*1.57)+sin(p.x*4.+time+p.z*3.)*.72;
          vec3 eye=normalize(cameraPosition-p);
          float fres=pow(1.-abs(eye.y),3.);
          vec3 c=mix(vec3(.012,.103,.119),vec3(.058,.29,.232),.43+.22*r);
          c=mix(c,vec3(.94,.67,.42),fres*.52);
          c+=vec3(.94,.94,.82)*(smoothstep(1.34,1.72,r)*.43+foam*(.59-.57*calm));
          float q=v.x;
          float edge=min(v.y,1.-v.y);
          float froth=smoothstep(8.9,12.7,p.x+.23*w);
          float speed=4.25*q+min(p.x-11.6,0.)-time*2.7;
          float strand=v.y*83.+1.32*sin(17.*v.y+q*4.)+.36*sin(speed*2.9+v.y*33.);
          float aerated=.36+.23*sin(strand)+.13*sin(2.81*strand+speed*5.)
                        +.12*sin(5.2*strand-speed*3.)+.14*sin(23.*v.y+speed*6.);
          float white=smoothstep(.04,.94,aerated+.49*q+.25*foam);
          c=mix(c,mix(vec3(.045,.26,.27),vec3(.88,.96,.93),white),froth);
          c*=mix(vec3(1.),vec3(.12,.19,.34),dark);
          float opacity=mix(.76-.34*calm+.17*fres,.92+.08*white,froth);
          float fray=smoothstep(.0,.085,edge+.028*sin(strand+speed*4.)-.025);
          gl_FragColor=vec4(c,opacity*mix(1.,fray,froth));
          #include <colorspace_fragment>
        }`
    });
    flow.forceSinglePass=true;
    const surface=mesh(g,flow);surface.name='Headwater, trout pond and cascade';surface.renderOrder=1;
    const mist=new T.InstancedMesh(quad,new T.MeshBasicMaterial({
      map:fade,color:0xe3f5ff,transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide
    }),small?108:184);
    mist.material.forceSinglePass=true;
    mist.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mist.name='Sea spray';mist.frustumCulled=false;mist.renderOrder=2;scene.add(mist);
    let mistNight=null;
    function spray(t,camera,night,inView){
      const pos=camera.position;
      mist.visible=pos.x> -22 && pos.z< -20 && (!inView || inView(16.2,-5,-70.1,12.5));
      if(!mist.visible)return;
      if(mistNight!==night){mistNight=night;mist.material.color.setHex(night?0x627496:0xe3f5ff)}
      const e=camera.matrixWorld.elements,arr=mist.instanceMatrix.array;
      const r0=e[0],r1=e[1],r2=e[2],r4=e[4],r5=e[5],r6=e[6],r8=e[8],r9=e[9],r10=e[10];
      for(let i=0;i<mist.count;i++){
        const f=(t*(.33+.13*(i%4))+i*.618)%1;
        const a=sin(i*3.4),b=cos(i*24);
        let px,py,pz,sx,sy;
        if(i%5===0){
          px=lipX+4.4*f;py=lip-11.8*f*f;pz=mouth+a*(span+.56*f);
          sx=.23+.63*f;sy=.47+2*f;
        }else if(i%5===1){
          // Fine spray peels away from the core in smaller arcs.
          px=15.66+f*(3.25+1.6*b);py=-9.78+f*(7+3*b)*(1-f);pz=mouth+a*(span+1.8*f);
          sx=sy=.23+.52*sin(PI*f);
        }else{
          const drift=i%3===0?1:3.9+1.65*b;
          px=15.28+f*drift;py=-10.04+f*(13.9+5.6*b)*(1-f);pz=mouth+a*(span+1.35*f);
          sx=sy=(1.52+f*3.19)*(1-smooth((f-.52)/.48));
        }
        const k=i*16;
        arr[k]=r0*sx;arr[k+1]=r1*sx;arr[k+2]=r2*sx;arr[k+3]=0;
        arr[k+4]=r4*sy;arr[k+5]=r5*sy;arr[k+6]=r6*sy;arr[k+7]=0;
        arr[k+8]=r8;arr[k+9]=r9;arr[k+10]=r10;arr[k+11]=0;
        arr[k+12]=px;arr[k+13]=py;arr[k+14]=pz;arr[k+15]=1;
      }
      mist.instanceMatrix.needsUpdate=true;
    }
    return {spray,seatZ,pier};
  }
  return {build,level,bank,bridge,deck,path,far,near,permits,reserved,contour,plaza};
}
