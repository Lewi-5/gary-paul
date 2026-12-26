import * as T from 'three';
import {meditation,seaLevel} from './beach.js';
import {clamp, smooth} from './math.js';
import {makeInstances,makeSpline2D} from './instances.js';

// Five rotating cyclists in addition to the gallery companions. Every 120 seconds
// the oldest one exits and its slot is reused for the next rider at the trailhead.
export function makeVisitors({scene,route,ground,parking,entrance,centre,summit,exitDoors,small,fade,quad,boxGeo,solid,pads,pond,galleryDepth,portraits,inView}){
  const {sin,cos,hypot,PI,max,min,atan2,abs}=Math;
  const profiles=[
    // Jersey, frame, skin, helmet, hair, build, bike
    [0xe04c21,0x1b7975,0xd1936b,0xf5ecd8,0x4b2c19,1.02,'tour'],
    [0x268e98,0xf5cb53,0x8c5036,0xffb120,0x2d1c17,.96,'road'],
    [0xd3a02e,0xb53530,0xf1ba8c,0x273446,0xc0a276,1.06,'trail'],
    [0x3558a0,0xccdeca,0x633922,0xdce9ed,0x201c24,.98,'gravel'],
    [0xaa4267,0x354e72,0xe4ac87,0x80cec3,0x6a2c18,.93,'city'],
    [0x489762,0xef7849,0xac6742,0xf6d25c,0x33211a,1.05,'race']
  ];
  const baseRoute=route.map(([x,z],i)=>{
    const [u,v]=route[min(i+1,route.length-1)], [a,b]=route[max(i-1,0)];
    const offset=.57/hypot(u-a,v-b);
    return [x-(v-b)*offset,z+(u-a)*offset];
  });
  const schedules=profiles.map((_,slot)=>{
    const lane=centre-parking.lanes[slot];
    // Smooth only the riding line. The wheels follow the actual terrain.
    const points=[...baseRoute,[-76,centre-.95],[-78,lane+.45],[-79.65,lane],[entrance+parking.offset,lane]];
    const curve=makeSpline2D(points,600);
    return {curve,lane,length:curve.getLength(),sequence:null,offset:0,stops:[]};
  });

  // One persistent instance buffer per primitive, shared by every figure,
  // frame, spoke and moving joint. Neither meshes nor timers accumulate.
  const shade=new T.MeshBasicMaterial({
    transparent:true,opacity:.57,depthWrite:false,map:fade
  });
  const {pool,pose,part:shape,segment,begin,finish}=makeInstances(scene,solid);
  const cylinder=pool('Visitor cylinder',new T.CylinderGeometry(1,1,1,small?6:9),640);
  const ball=pool('Visitor ball',new T.SphereGeometry(1,small?8:12,small?6:9),416);
  const block=pool('Visitor block',boxGeo,110);
  // Both tread profiles have the same outer radius and a vertex at the bottom.
  const tire=pool('Visitor tire',new T.TorusGeometry(1,.073,7,small?24:36),14);
  const knobby=pool('Visitor knobby',new T.TorusGeometry(1,.115,7,small?24:36),12);
  const rim=pool('Visitor rim',new T.TorusGeometry(1,.029,5,small?22:36),24);
  const floor=pool('Visitor floor',quad,18,shade);
  function at(x,y,z,yaw,slope=0,roll=0){pose(x,y,z,yaw,1,-slope,roll)}
  function seg(x,y,z,u,v,w,r,c,depth=1){
    segment(cylinder,x,y,z,u,v,w,r,c,depth);
  }
  function line(a,b,r,c,depth=1){
    segment(cylinder,a[0],a[1],a[2],b[0],b[1],b[2],r,c,depth);
  }
  function blendArm(hand,elbow,weight,wx,wy,wz,jx,jy,jz){
    hand[0]+=weight*(wx-hand[0]);hand[1]+=weight*(wy-hand[1]);hand[2]+=weight*(wz-hand[2]);
    elbow[0]+=weight*(jx-elbow[0]);elbow[1]+=weight*(jy-elbow[1]);elbow[2]+=weight*(jz-elbow[2]);
  }
  const ink=0x20252d,rubber=0x141519,chrome=0xc2bdb2,cream=0xffefcf,navy=0x202738;
  const hairStyles=[0,1,2,0,3,2],noGesture={};
  const _hand=[0,0,0],_elbow=[0,0,0],_held=[0,0,0];
  function bicycle(profile,roll,phase,detail){
    const [,paint,,,,,type]=profile;
    const drops=type==='road'||type==='gravel'||type==='race',thick=type==='trail'||type==='gravel';
    const tread=thick?knobby:tire;
    const radius=.353/(1+tread.geometry.parameters.tube);
    const seatY=type==='city'?.595:.808,headY=drops?.804:.855;
    shape(floor,0,.026,0,.72,2.4,1,0x241a10,-PI/2);
    for(let h=0;h<2;h++){
      const hz=h?.53:-.53;
      shape(tread,0,.353,hz,radius,radius,radius,rubber,0,PI/2);
      shape(rim,0,.353,hz,.299,.299,.299,chrome,0,PI/2);
      seg(-.07,.353,hz,.07,.353,hz,.036,chrome);
      if(detail)for(let k=0;k<16;k++){
        const a=k*PI/8+roll;
        seg(k%2?.026:-.026,.353,hz,0,.353+.296*cos(a),hz+.296*sin(a),.0037,0x817e73);
      }
    }
    const tube=thick?.029:.022;
    seg(0,seatY,-.177,0,headY,.364,tube,paint);
    seg(0,.329,-.075,0,.623,.415,tube*1.25,paint);
    seg(0,headY,.364,0,.623,.415,tube*1.24,paint);
    seg(0,.329,-.075,0,seatY,-.177,tube,paint);
    seg(0,seatY,-.177,0,.955,-.208,.016,chrome);
    for(let s=-1;s<=1;s+=2){
      const ax=s*.056;
      seg(0,seatY,-.177,ax,.353,-.53,.012,paint);
      seg(0,.329,-.075,ax,.353,-.53,.014,paint);
      seg(s*.048,.353,.53,s*.036,.636,.416,thick?.026:.017,thick?chrome:paint);
      const fx=s*.108,fy=.329+s*.168*cos(phase),fz=-.075+s*.168*sin(phase);
      seg(s*.081,.329,-.075,fx,fy,fz,.013,chrome);
      shape(block,fx,fy,fz,.105,.022,.087,ink);
    }
    seg(-.09,.329,-.075,.09,.329,-.075,.081,ink);
    for(let y=-1;y<=1;y+=2)seg(.077,.353+y*.038,-.53,.077,.329+y*.078,-.075,.006,ink);
    shape(ball,0,.955,-.208,.087,.033,.136,rubber);
    const barY=drops?.915:1.027,barZ=drops?.481:.405;
    seg(0,headY,.364,0,barY-.02,.34,.017,chrome);
    seg(0,barY-.02,.34,0,barY,barZ,.021,ink);
    seg(-.273,barY,barZ,.273,barY,barZ,.015,ink);
    for(let s=-1;s<=1;s+=2){
      seg(s*.19,barY,barZ,s*.29,barY,barZ,.021,paint);
      if(drops){
        seg(s*.242,barY,barZ,s*.242,barY-.117,barZ+.042,.018,ink);
        seg(s*.242,barY-.117,barZ+.042,s*.242,barY-.134,barZ-.06,.018,ink);
      }
    }
    seg(0,.447,.006,0,.608,.092,.047,cream);
    if(type==='tour'||type==='city'){
      shape(block,0,.759,-.531,.32,.025,.365,ink);
      for(let s=-1;s<=1;s+=2){
        shape(block,s*.125,.591,-.516,.15,.304,.278,type==='tour'?0xa55225:0x493d31);
        shape(block,s*.125,.717,-.516,.166,.076,.294,ink);
        shape(block,s*.125,.585,-.663,.087,.041,.013,cream);
      }
    }
  }
  function person(profile,slot,phase,ride,step,stride,detail,gesture=noGesture){
    const [jersey,,skin,helmet,hair,size,type]=profile;
    const drops=type==='road'||type==='gravel'||type==='race';
    const breadth=.18*size;
    const {think=0,hips=0,look=0,nod=0,dest,lift,lower,grip,sit=0,speaking=0,beat=0}=gesture;
    const height=.889*size, bounce=.027*abs(step)*stride;
    const hipY=height+bounce+(1.04-height)*ride+(.666-height)*sit,hipZ=-.204*ride-.49*sit;
    const tilt=(drops?.87:.65)*ride+.038+.058*think+.1*sit+.32*sin(PI*sit)
      +(dest?grip*lower*(dest[2]>.5?.77:.43):0);
    const ct=cos(tilt),st=sin(tilt);
    const shoulderY=hipY+.486*size*ct,shoulderZ=hipZ+.486*size*st;
    const wy=hipY+.088*ct,wz=hipZ+.088*st;
    shape(ball,0,hipY,hipZ,.176*size,.119,.133,navy,tilt);
    seg(0,wy,wz,0,shoulderY,shoulderZ,.161*size,jersey,.73);
    shape(ball,0,shoulderY-.065,shoulderZ-.055*ride,breadth+.018,.125,.129,jersey,tilt);
    seg(0,wy,wz,0,wy+.045*ct,wz+.045*st,.165*size,cream,.75);
    if(type==='tour'||type==='trail'){
      shape(ball,0,(hipY+shoulderY)/2+.11,(hipZ+shoulderZ)/2-.139,.15,.22,.081,ink,tilt);
      shape(ball,0,(hipY+shoulderY)/2+.12,(hipZ+shoulderZ)/2-.18,.118,.145,.066,0x76513a,tilt);
    }
    const hy=shoulderY+.203*size,hz=shoulderZ+.11*ride;
    seg(0,shoulderY,shoulderZ,0,hy-.072,hz,.062,skin);
    if(ride>0){
      shape(ball,0,hy,hz,.103,.139,.11,skin);
      shape(ball,0,hy+.026,hz-.044,.111,.121,.092,hair);
      if(slot===1||slot===4)shape(ball,0,hy-.069,hz-.139,.057,.154,.059,hair,.32);
      if(slot===2||slot===5)shape(ball,0,hy-.079,hz+.034,.092,.078,.073,hair);
      shell([0,hy+.096,hz-.019],helmet,detail);
      if(detail){
        shape(ball,0,hy-.019,hz+.104,.017,.024,.021,skin);
        shape(ball,0,hy+.011,hz+.086,.102,.03,.039,0x202c3b);
        for(let s=-1;s<=1;s+=2){
          seg(s*.102,hy+.062,hz+.046,s*.078,hy-.112,hz+.034,.008,ink);
          shape(ball,s*.102,hy-.018,hz,.016,.029,.019,skin);
        }
      }
    }else{
      portrait(skin,hair,hy,hz,look,nod+.082*think+tilt*.46,hairStyles[slot]);
    }
    let held=null;
    if(dest){
      _held[0]=dest[0]*lower;
      _held[1]=(hy+.096+lift*.19)+(dest[1]-(hy+.096+lift*.19))*lower;
      _held[2]=(hz-.019+lift*.065)+(dest[2]-(hz-.019+lift*.065))*lower+.345*sin(lower*PI);
      held=_held;
      if(!gesture.free)shell(held,helmet,detail);
    }
    const hand=_hand,elbow=_elbow,cosStep=cos(stepAngle),cp=cos(phase),sp=sin(phase);
    const armLen2=(.409*size+.027*ride)**2;
    for(let s=-1;s<=1;s+=2){
      const sx=s*breadth,sy=shoulderY-.026,sz=shoulderZ;
      hand[0]=s*(breadth+.058);
      hand[1]=shoulderY-.586+ride*((drops?.946:1.058)-(shoulderY-.586));
      hand[2]=shoulderZ+ride*((drops?.481:.405)-shoulderZ)-step*s*.192;
      elbow[0]=s*(breadth+.065);
      elbow[1]=(sy+hand[1])*.5-.071*ride;
      elbow[2]=(sz+hand[2])*.5-.108*ride-.056;
      if(held)blendArm(hand,elbow,grip,held[0]+s*.121,held[1],held[2],
        s*.265,(shoulderY+held[1])*.5-.093,(shoulderZ+held[2])*.5+.177);
      if(hips)blendArm(hand,elbow,hips,s*.161,hipY+.091,hipZ+.078,s*.331,shoulderY-.247,shoulderZ-.049);
      if(think){
        if(s>0)blendArm(hand,elbow,think,.026+sin(look)*.117,hy-.105,hz+.108,.142,shoulderY-.24,shoulderZ+.213);
        else blendArm(hand,elbow,think,.119,shoulderY-.276,shoulderZ+.215,-.21,shoulderY-.269,shoulderZ+.11);
      }
      if(sit)blendArm(hand,elbow,sit,s*.135,hipY+.088,hipZ+.34,s*.21,shoulderY-.265,shoulderZ+.058);
      if(speaking && s===(slot%2?1:-1))blendArm(hand,elbow,speaking,s*(.24+.065*beat),shoulderY-.085+.097*beat,.392,
        s*.26,shoulderY-.239,.149);
      const ex=elbow[0],ey=elbow[1],ez=elbow[2],hx0=hand[0],hy0=hand[1],hz0=hand[2];
      const cx=sx*.38+ex*.62,cy=sy*.38+ey*.62,cz=sz*.38+ez*.62;
      seg(sx,sy,sz,cx,cy,cz,.066,jersey);
      shape(ball,sx,sy,sz,.068,.071,.071,jersey);
      seg(cx,cy,cz,ex,ey,ez,.048,skin);seg(ex,ey,ez,hx0,hy0,hz0,.043,skin);
      shape(ball,ex,ey,ez,.047,.05,.05,skin);shape(ball,hx0,hy0,hz0,.043,.053,.058,ride>.5?ink:skin);
      const footY=.329+s*.168*cp,footZ=-.075+s*.168*sp;
      const hipX=s*.088;
      const ax=s*.111,ay=.1+ride*(footY-.024)+(1-ride)*max(0,s*stride*cosStep)*.105;
      const az=(footZ-.048)*ride+s*step*.305+.018*sit;
      const dy=hipY-ay,dz=az-hipZ,dist=hypot(dy,dz);
      const bend=Math.sqrt(max(.0007,armLen2-dist*dist*.25));
      const kx=s*.115;
      let ky=(hipY+ay)*.5+dz*bend/dist,kz=(hipZ+az)*.5+dy*bend/dist;
      ky+=(hipY-.045-ky)*sit;
      kz+=(hipZ+.425*size-kz)*sit;
      if(type==='casual'){
        seg(hipX,hipY,hipZ,kx,ky,kz,.092,navy);shape(ball,kx,ky,kz,.091,.092,.092,navy);
        seg(kx,ky,kz,ax,ay,az,.076,navy);
      }else{
        const hx=hipX*.19+kx*.81,hy2=hipY*.19+ky*.81,hz2=hipZ*.19+kz*.81;
        seg(hipX,hipY,hipZ,hx,hy2,hz2,.091,navy);seg(hx,hy2,hz2,kx,ky,kz,.065,skin);
        shape(ball,kx,ky,kz,.068,.07,.07,skin);
        seg(kx,ky,kz,ax,ay,az,.053,skin);
        seg(ax,ay,az,ax*.7+kx*.3,ay*.7+ky*.3,az*.7+kz*.3,.055,cream);
      }
      shape(ball,ax,ay-.036,az+.044,.067,.049,.138,ink);
      shape(block,ax,ay-.068,az+.045,.108,.019,.212,cream);
    }
  }

  const rideSeconds=38,interval=120,population=5,lifetime=population*interval;
  const _p={x:0,z:0},_t={x:0,z:0},_p2={x:0,z:0},_riderPos={x:0,z:0};
  const copyPos=p=>{_riderPos.x=p.x;_riderPos.z=p.z;return _riderPos};
  const ramp=(t,a)=>t<=0?0:t<a?t*t/(2*a):t-a*.5;
  // Both the animation and wildlife timing use the same distance along the
  // actual bike spline, including the slowdown on the pass and at the rack.
  function rideProgress(age){
    const time=clamp(age/rideSeconds);
    return time<.9?time*(1.215-.18*time):1-.0523*((1-time)*10)**2;
  }
  function bikeAtBend(seconds,lookAhead=5){
    const cycle=Math.floor(seconds/interval),age=seconds-cycle*interval;
    if(age>=rideSeconds)return false;
    const {curve}=schedules[cycle%schedules.length];
    const here=curve.getPointAt(rideProgress(age),_p);
    const ahead=curve.getPointAt(rideProgress(age+lookAhead),_p2);
    return here.x>=-10 && ahead.z<=-59;
  }
  const offBike=rideSeconds+1.52,leaveRack=offBike+3;
  const mixAngle=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t;
  // Museum coordinates are lateral distance to the right, then depth
  // through the entrance. Make one itinerary per visit, including repeat riders.
  // Shuffle each trio so even a short run of arrivals includes the river.
  const arrivals=[];
  function itinerary(trip,sequence){
    trip.sequence=sequence;
    trip.offset=Math.random()*36;
    const stops=trip.stops=[];
    const rackU=centre-trip.lane-.425;
    let u=rackU,v=-parking.offset,yaw=-PI/2,time=leaveRack;
    function travel(waypoints,face,wait=0,pose=''){
      const path=makeSpline2D([[u,v],...waypoints],200);
      const end=time+path.getLength()/1.48+.38;
      stops.push({start:time,end,path,yaw,face,pose});
      [u,v]=waypoints[waypoints.length-1];
      yaw=face;time=end+wait;
    }
    // Pre-existing guests are already indoors and don't consume an arrival.
    if(sequence>=0&&!arrivals.length)arrivals.push('river','hill','direct');
    const choice=sequence<0?'direct':arrivals.splice(Math.floor(Math.random()*arrivals.length),1)[0];
    const pause=10+Math.random()*5;
    const clear=[rackU,-3.69];
    const door=[[0,-.54],[0,.85],[0,3.5]];
    if(choice==='river'){
      // Round the trail end of the rack, clear of the bicycle sign and bank rocks.
      travel([[rackU,-6.84],[8.95,-7.35],[11.03,-7]],-PI,pause,'river');
      travel([[9.54,-3.32],[7,-2.43],[1.72,-1.62],...door],-PI/2);
    }else if(choice==='hill'){
      travel([clear,[rackU-.68,-3.2],[1.84,-3.4],[.23,-6.7],[-2.65,-11.15]],PI/2,pause,'hill');
      travel([[-.48,-4.3],...door],-PI/2);
    }else{
      travel([clear,[rackU*.75,-2.84],...door],-PI/2);
    }
    const first=Math.floor(Math.random()*3);
    if(first===2){
      stops[stops.length-1].pose='centre';
      time+=4+Math.random()*4;
    }
    let side=first===2?(Math.random()<.5?-1:1):(first===0?-1:1);
    const restBay=Math.floor(Math.random()*4); // 0 skips the bench this visit.
    // Each viewing bay is vacated before the next arrival. Cross the
    // aisle at a painting, keeping clear of the benches between bays.
    for(let i=0;i<4;i++){
      // The last left bay is now the doorway into Portraits.
      const depth=3.5+i*7,across=i===3?side<0:i>0 && Math.random()<.5;
      const points=[];
      if(i && i===restBay){
        const resume=time;
        time=max(stops.at(-1).end+5,resume-22-Math.random()*13);
        travel([[side*4.39,depth-5.22],[side*3.61,depth-4.08]],side>0?-PI:0,0,'bench');
        time=resume;
        points.push([side*4.38,depth-1.95]);
      }
      if(across){
        points.push([side*4.86,depth-.93],[side*4.04,depth]);
        side=-side;
      }
      const target=side*(4.88+Math.random()*.69);
      points.push([target,depth]);
      travel(points,side>0?-PI:0,0,'art');
      // Stagger departures so visitors don't all change paintings together.
      time=max(time,[120,180,240,278][i]+Math.random()*4);
    }
    // Visitors keep right on the way in and out. The next visitor
    // enters during the return leg of the previous visitor's tour.
    const {mid,start,length}=portraits;
    const lane=.58;
    travel([[side*4.74,mid-.58],[0,mid-.58],[-4,mid-.58],[-start,mid-lane],
      [-start-6.45,mid-lane]],0,38,'art');
    travel([[-start-13.5,mid-lane],[-start-20.55,mid-lane]],0,39,'art');
    travel([[-start-length+2.55,mid-lane]],-PI/2,36,'art');
    travel([[-start-length+2.05,mid],[-start-length+2.55,mid+lane],
      [-start-15,mid+lane],[-start-4,mid+lane],[-start,mid+lane],
      [-3,mid+lane],[0,mid+lane]],PI/2);
    // Follow the centre aisle between the staggered walls, stopping on
    // either face before approaching the rear paintings and sliding exit.
    const facing=sequence%2===0?1:-1;
    const viewingDepth=28-facing*2.7;
    travel([[0,viewingDepth],[4,viewingDepth]],
      facing>0?-PI/2:PI/2,32,'art');
    const endView=galleryDepth-3.5;
    travel([[1,viewingDepth],[0,32],[0,38.5],[-3.65,38.5]],-PI/2,44,'art');
    travel([[-.24,39],[0,43.5],[0,endView],[-4.6,endView]],-PI/2,0,'art');
    // Leave enough time to reach the rear doors during their opening cycle.
    time=lifetime-9.1;
    travel([[-1,endView],[0,endView+.64],[0,galleryDepth+2.5]],-PI/2);
  }

  const _walkGesture={think:0,hips:0,sit:0,look:0,nod:0};
  const _walkRes={x:0,z:0,yaw:0,stride:0,gesture:_walkGesture};
  function onFoot(trip,age){
    const stops=trip.stops;
    let i=0;
    while(i+1<stops.length && stops[i+1].start<=age)i++;
    const {path,start,end,yaw,face,pose}=stops[i];
    const elapsed=age-start,remaining=end-age;
    // Ease the first and last step while keeping the walking speed steady.
    const f=ramp(elapsed,.38)/(ramp(elapsed,.38)+ramp(remaining,.38));
    const pos=path.getPointAt(f,_p),dir=path.getTangentAt(f,_t);
    const heading=atan2(-dir.z,-dir.x);
    const stride=smooth(elapsed/.38)*smooth(remaining/.38);
    const turn=mixAngle(mixAngle(yaw,heading,smooth(elapsed/.61)),face,smooth(1-remaining/.67));
    const still=smooth(-remaining/1.26)*smooth(((stops[i+1]?.start??lifetime)-age)/1.34);
    const t=age+trip.offset;
    const phase=t/12,blend=smooth((phase%1-.84)/.16);
    const current=Math.floor(phase)%3,nextState=(current+1)%3;
    const w1=still*(current===1?1-blend:nextState===1?blend:0);
    const w2=still*(current===2?1-blend:nextState===2?blend:0);
    _walkGesture.think=pose==='art'?w1:0;
    _walkGesture.hips=pose==='hill'?still:pose==='art'?w2:0;
    _walkGesture.sit=pose==='bench'?still:0;
    _walkGesture.look=still*.14*sin(.75*t);
    _walkGesture.nod=still*(.055*sin(t*.9)-.067);
    _walkRes.x=entrance-pos.z;_walkRes.z=centre-pos.x;
    _walkRes.yaw=turn+.062*still*sin(.54*t);_walkRes.stride=stride;
    return _walkRes;
  }
  // The bike and the person share a local frame until the helmet is stowed.
  /** @returns {[number, number, number]} */
  function helmetRest(type){
    if(type==='tour'||type==='city')return [0,.864,-.531];
    return type==='trail'?[.255,.786,.405]:[.255,.674,.481];
  }
  function shell([x,y,z],paint,detail){
    shape(ball,x,y,z,.134,.092,.172,paint,.097);
    if(!detail)return;
    shape(block,x,y-.032,z+.14,.19,.012,.124,ink,.12);
    for(let j=-1;j<=1;j++)shape(ball,x+j*.057,y+.086-abs(j)*.01,z+.009,.012,.01,.078,ink,.08);
  }
  function stow(profile,slot,age,phase,p,y,heading,detail){
    const target=helmetRest(profile[6]);
    const [x,h,z]=target,rack=z<0;
    if(age>=offBike+2.22){
      shell(target,profile[3],detail);
      if(!rack)for(const s of [-1,1])line([x,h+.241,z],[x+s*.094,h+.034,z],.009,ink);
      if(age>=leaveRack)return;
    }
    const t=age-offBike,reach=smooth(t/.65),lift=smooth((t-.65)/.49);
    const lower=smooth((t-1.11)/1.05),release=smooth((t-2.22)/.61);
    const turn=(rack?2.45:.52)*lower*(1-release);
    const dx=x-.425;
    const dest=[cos(turn)*dx+sin(turn)*z,h,-sin(turn)*dx+cos(turn)*z];
    at(p.x,y,p.z+.425,heading-turn);
    person(profile,slot,phase,0,0,0,detail,{dest,lift,lower,free:t>=2.22,grip:reach*(1-release)});
  }
  let stepAngle=0;
  function wheelHeight(x,z){
    const {courtEdge,courtTop,padLength,padTop,offset}=parking;
    const distance=x-entrance;
    if(distance>courtEdge+.18)return ground(x,z);
    // Ease each wheel up the leading edges as it rolls into its bay.
    const court=summit+courtTop;
    if(distance>courtEdge)return court+(ground(x,z)-court)*smooth((distance-courtEdge)/.18);
    const onPad=smooth((padLength/2+.14-abs(distance-offset))/.14);
    return court+(padTop-courtTop)*onPad;
  }
  const near=(camera,x,z,r)=>hypot(x-camera.x,z-camera.z)<r;
  function actor(sequence,age,camera){
    const slot=(sequence%6+6)%6,profile=profiles[slot];
    // Once parked, the whole itinerary stays on the museum side of the court.
    if(age>=rideSeconds && camera.x>entrance+12+(small?34:56))return;
    const trip=schedules[slot],{curve,length}=trip;
    if(trip.sequence!==sequence)itinerary(trip,sequence);
    const u=rideProgress(age);
    const p=curve.getPointAt(u,_p);
    if(age<rideSeconds && (!near(camera,p.x,p.z,small?34:53)||!inView(p.x,ground(p.x,p.z)+1,p.z,2.4)))return copyPos(p);
    const tangent=curve.getTangentAt(u,_t);
    const heading=atan2(tangent.x,tangent.z);
    const a=wheelHeight(p.x+tangent.x*.53,p.z+tangent.z*.53);
    const b=wheelHeight(p.x-tangent.x*.53,p.z-tangent.z*.53);
    const pitch=atan2(a-b,1.06);
    const dist=u*length,phase=dist*1.58;
    const dismount=smooth((age-rideSeconds)/1.52);
    if(near(camera,p.x,p.z,small?34:53)){
      at(p.x,(a+b)*.5,p.z,heading,pitch);
      bicycle(profile,dist/.353,phase,near(camera,p.x,p.z,17));
      if(age>=offBike)stow(profile,slot,age,phase,p,(a+b)*.5,heading,near(camera,p.x,p.z,16));
      else{
        at(p.x,(a+b)*.5,p.z+dismount*.425,heading,pitch);
        person(profile,slot,phase,1-dismount,0,0,near(camera,p.x,p.z,15));
      }
    }
    if(age<leaveRack)return age<rideSeconds?copyPos(p):null;
    const {x,z,yaw,stride,gesture}=onFoot(trip,age);
    // Keep the full sightline down both galleries, including on mobile.
    if(!near(camera,x,z,camera.x<=entrance+1?58:small?35:56)||!inView(x,summit+1,z,2))return;
    stepAngle=age*7.35;
    const height=z<centre-8.8?ground(x,z):summit+(x>entrance?.045:.015);
    at(x,height,z,yaw);
    shape(floor,0,.014,0,.83,1.12,1,0x271c11,-PI/2);
    person(profile,slot,0,0,stride*sin(stepAngle),stride,near(camera,x,z,13),gesture);
  }
  // The stationary visitors use the same instance buffers as the riders.
  let pC=0,pS=0,pNC=0,pNS=0,pY=0,pZ=0,pNod=0,pLook=0;
  function feature(x,h,d,w,r,l,tint,angle=0){
    const v=h*pNC-d*pNS,u=d*pNC+h*pNS;
    shape(ball,pC*x+pS*u,pY+v,pZ+pC*u-pS*x,w,r,l,tint,pNod+angle,pLook);
  }
  function portrait(skin,hair,y,z,look,nod,style,shades=false){
    pC=cos(look);pS=sin(look);pNC=cos(nod);pNS=sin(nod);
    pY=y;pZ=z;pNod=nod;pLook=look;
    feature(0,0,0,.108,.142,.111,skin);
    feature(0,.039,-.042,.118,.137,.107,hair);
    feature(0,.113,.008,.118,.057,.118,hair,.2);
    if(style===1)feature(0,.085,-.156,.084,.085,.081,hair);
    if(style===2)feature(0,-.071,.041,.103,.086,.073,hair);
    if(style===3)feature(0,-.048,-.115,.128,.198,.064,hair);
    feature(0,-.021,.106,.017,.026,.023,skin);
    feature(0,-.064,.099,.029,.005,.006,0x904533);
    if(shades)feature(0,.019,.125,.032,.006,.007,ink);
    for(let k=-1;k<=1;k+=2){
      feature(.104*k,-.007,.003,.018,.032,.018,skin);
      if(shades){
        feature(k*.051,.01,.111,.052,.04,.019,style?0x783c21:0x171518);
        feature(k*.051,.01,.119,.046,.033,.015,style?0x282133:0x162834);
        feature(k*.051-.009,.025,.132,.02,.004,.002,0x97aeb6);
        feature(k*.098,.021,.054,.008,.008,.063,ink,.05);
      }else if(style===4){
        feature(.044*k,.009,.101,.023,.003,.006,0x44332e);
        feature(.096*k,.046,-.016,.021,.062,.078,hair);
        feature(.061*k,-.079,.044,.035,.038,.057,hair);
      }else feature(.044*k,.012,.102,.008,.008,.007,ink);
      feature(.044*k,.035,.1,.023,.005,.006,hair);
    }
  }
  function arm(a,b,c,shirt,skin){
    const mx=a[0]*.38+b[0]*.62,my=a[1]*.38+b[1]*.62,mz=a[2]*.38+b[2]*.62;
    seg(a[0],a[1],a[2],mx,my,mz,.069,shirt);shape(ball,a[0],a[1],a[2],.074,.072,.077,shirt);
    seg(mx,my,mz,b[0],b[1],b[2],.048,skin);shape(ball,b[0],b[1],b[2],.048,.049,.048,skin);
    line(b,c,.041,skin);shape(ball,c[0],c[1],c[2],.046,.054,.041,skin);
  }
  function torso(h,forward,shirt,skin){
    shape(ball,0,h-.19,forward*.55,.194,.265,.133,shirt,forward*1.6);
    shape(ball,0,h-.035,forward,.218,.115,.126,shirt);
    line([0,h,forward],[0,h+.153,forward+.014],.066,skin);
  }
  function atPad(p,u,v,turn,roll=0){
    at(p.x+p.ca*u+p.sa*v,p.y+.043,p.z-p.sa*u+p.ca*v,p.a+turn,0,roll);
  }
  const reader={skin:0xd49b73,hair:0x392920,shirt:0x307b79};
  function contemplation(t){
    const pad=pads[1];
    atPad(pad,-2.53,1.14,0,-.194);
    bicycle(profiles[0],.4,.57,true);
    const hx=-.294;
    for(const side of [-1,1])line([hx,1.03,.403],[hx+side*.095,.815,.43],.009,ink);
    shape(ball,hx,.745,.44,.141,.098,.178,0xec802d,.13);
    for(let i=-1;i<=1;i++)shape(ball,hx+.059*i,.828-.012*abs(i),.445,.012,.012,.089,ink,.12);
    shape(block,hx,.705,.576,.193,.015,.11,ink);
    atPad(pad,.15,1.48,PI);
    const {skin,hair,shirt}=reader;
    const shift=smooth((t%17-11)/1.6)*(1-smooth((t%17-14)/1.9));
    const h=1.38+.008*sin(2.22*t)-.024*shift,f=.04+.039*shift;
    shape(floor,0,.008,0,.83,1.09,1,ink,-PI/2);
    shape(ball,0,.907,0,.18,.15,.13,navy);
    for(const s of [-1,1]){
      const knee=[s*.12,.51,s*.068+.038*shift],foot=[s*.16,.09,s*.086];
      line([s*.08,.92,0],knee,.085,navy);shape(ball,...knee,.073,.077,.074,navy);
      line(knee,foot,.062,skin);shape(ball,foot[0],.063,foot[2]+.057,.072,.06,.147,ink);
    }
    torso(h,f,shirt,skin);
    const look=.09*sin(.57*t)-.29*shift;
    portrait(skin,hair,h+.187,f+.047,look,.04+.18*shift,2);
    const elbow=[.138,h-.266,.216+shift*.036];
    arm([.18,h,f],elbow,[.023+sin(look)*.11,h+.075-.028*shift,f+.164],shirt,skin);
    arm([-.18,h,f],[-.21,h-.269,.169],[.11,h-.29,elbow[2]],shirt,skin);
    shape(ball,.036+sin(look)*.11,h+.11-.028*shift,f+.178,.015,.057,.016,skin,.29);
  }
  function seated(t,s,lakeside){
    const left=s<0;
    const man=lakeside && left;
    const skin=man?reader.skin:left?0xbd815c:0xedb892,hair=man?reader.hair:left?0x302320:0x834326;
    const shirt=lakeside?(man?reader.shirt:0xe6b15d):(left?0xbd5b36:0x596687);
    const trousers=left?0x354455:0x65645c;
    const time=(t+(left?0:1.04))%16.4;
    const talk=smooth((time-5.8)/1.1)*(1-smooth((time-10.3)/1.4));
    const glance=(lakeside?-s:s)*talk*1.11;
    const hip=lakeside?.104:.59,h=hip+.458+.006*sin(2.8*time),f=.048+.04*talk;
    shape(ball,0,hip,.03,.184,.128,.143,trousers);
    torso(h,f,shirt,skin);
    portrait(skin,hair,h+.192,f+.032,glance+.05*sin(time),.025+.075*talk*sin(time*4)+(lakeside?.18:0),man?0:left?1:3);
    for(const k of [-1,1]){
      const beat=sin(t*3.1+s*1.71+k*.78);
      const knee=[k*.132,hip-.035,.438],foot=[k*.143,knee[1]-.412,.49];
      if(lakeside){
        const angle=.13+beat*.55;
        knee[1]-=.078;
        foot[1]=knee[1]-.465*cos(angle);foot[2]=knee[2]+.465*sin(angle);
      }
      line([k*.093,hip,.031],knee,.092,trousers);
      shape(ball,...knee,.088,.085,.09,trousers);
      if(lakeside){
        const cx=knee[0]*.68+foot[0]*.32,cy=knee[1]*.68+foot[1]*.32,cz=knee[2]*.68+foot[2]*.32;
        line(knee,foot,.053,skin);seg(knee[0],knee[1],knee[2],cx,cy,cz,.081,trousers);
        shape(ball,cx,cy,cz,.089,.056,.084,left?0x788898:0xa7a596);
        shape(ball,foot[0],foot[1]-.019,foot[2]+.061,.059,.042,.113,skin);
      }else{
        line(knee,foot,.068,trousers);
        shape(ball,foot[0],.068,.546,.076,.064,.149,ink);
      }
      const gesture=k===s?talk*(.54+.46*sin(time*4.4)):0;
      arm([k*.179,h,f],[k*.224,h-.282,.135],[k*(.154+gesture*.13),hip+.105+.22*gesture,.36],shirt,skin);
    }
  }
  // Three companions read the paintings from the inner sides of the benches.
  // They gather between the benches and go back separately, leaving the
  // outer seats and gallery walls available to the arriving riders.
  const companions=[
    {profile:[0x994735,0,0x985e43,0,0x271c1a,1.02,'casual'],style:4,seat:[2.09,7.58],group:[0,12.99]},
    {profile:[0x3e6965,0,0xe3ad83,0,0x4c3025,.95,'casual'],style:1,seat:[-2.09,14.61],group:[-.86,14.49]},
    {profile:[0xb58a4d,0,0xc38c61,0,0x49352c,1.06,'casual'],style:2,seat:[2.09,21.58],group:[.86,14.49]}
  ];
  // These visitors are present from the start, seated on the two rear benches.
  const readers=[
    {profile:[0x657a92,0,0x985e43,0,0x211810,.99,'casual'],style:0,u:3.34,v:34.43},
    {profile:[0xb66e46,0,0xdeb18e,0,0xa69584,1.04,'casual'],style:5,u:3.34,v:35.62},
    {profile:[0x76617e,0,0xad6d4a,0,0x422a19,.97,'casual'],style:4,u:-3.34,v:35.14}
  ];
  const _readGesture={sit:1,look:0,nod:0};
  const _compGesture={sit:0,look:0,nod:0,speaking:0,beat:0,hips:0};
  function conversation(t,camera){
    if(camera.x>entrance+24)return;
    for(let r=0;r<readers.length;r++){
      const {profile,style,u,v}=readers[r];
      const x=entrance-v,z=centre-u;
      if(!inView(x,summit+.85,z,1.6))continue;
      const phase=t*.42+v*2;
      at(x,summit+.015,z,u>0?PI:0);
      shape(floor,0,.014,0,.83,1.12,1,0x271c11,-PI/2);
      _readGesture.look=.27*sin(phase);_readGesture.nod=.05*cos(phase*1.6);
      person(profile,style,0,0,0,0,true,_readGesture);
    }
    const time=t%interval,cycle=Math.floor(t/interval);
    for(let i=0;i<companions.length;i++){
      const {profile,style,seat,group}=companions[i];
      const [u,v]=seat,[a,b]=group;
      const duration=hypot(a-u,b-v)/1.24+.44;
      const meet=52+1.6*i+1.8*sin(cycle+i),leave=95+2.6*i+2*sin(2*cycle+i);
      const returning=time>(meet+leave)/2;
      const travel=returning?leave+duration-time:time-meet+duration;
      const f=ramp(travel,.44)/(ramp(travel,.44)+ramp(duration-travel,.44));
      const stride=smooth(travel/.44)*smooth((duration-travel)/.44);
      const sit=smooth((-travel-.26)/1.48);
      const talk=smooth((travel-duration)/1.16);
      const seatYaw=u>0?0:PI,groupYaw=atan2(b-14,a);
      const direction=atan2(v-b,u-a)+(returning?PI:0);
      const yaw=mixAngle(mixAngle(seatYaw,direction,smooth(travel/.65)),groupYaw,smooth(1-(duration-travel)/.74));
      const x=entrance-v-(b-v)*f,z=centre-u-(a-u)*f;
      if(!inView(x,summit+1,z,2))continue;
      const turn=(t/4.7)%3,speaker=Math.floor(turn),prev=(speaker+2)%3;
      const speaking=speaker===i?talk*sin(PI*(turn%1)):0;
      // The listeners turn towards the speaker as each person takes a turn.
      const selfGaze=.38*sin(1.09*t+i),nextPeer=(i+1)%3;
      const focus=prev===i?selfGaze:nextPeer===prev?.46:-.46;
      const target=speaker===i?selfGaze:nextPeer===speaker?.46:-.46;
      const shift=smooth((turn%1)*5);
      _compGesture.sit=sit;
      _compGesture.look=talk*(focus+(target-focus)*shift)+sit*.32*sin(.43*t+i);
      _compGesture.nod=.06*sin(t*2.1+i)*(talk+sit)+.045*sin(t*4.1)*speaking;
      _compGesture.speaking=speaking;
      _compGesture.beat=sin(t*4.2+i);
      _compGesture.hips=i===2?talk*(1-speaking):0;
      stepAngle=t*6.86+i;
      at(x,summit+.015,z,yaw);
      shape(floor,0,.014,0,.83,1.12,1,0x271c11,-PI/2);
      person(profile,style,0,0,stride*sin(stepAngle),stride,true,_compGesture);
    }
  }
  function restingVisitors(t,camera){
    const close=(x,z)=>hypot(x-camera.x,z-camera.z)<(small?23:33)&&inView(x,ground(x,z)+1,z,4);
    if(close(pads[1].x,pads[1].z))contemplation(t);
    if(close(pads[6].x,pads[6].z))for(const s of [-1,1]){
      atPad(pads[6],s*.555,1.085,PI);
      seated(t,s,false);
    }
    if(close(-36,pond.seatZ))for(const s of [-1,1]){
      at(-36+s*.685,pond.pier,pond.seatZ-.146,0);
      seated(t,s,true);
    }
  }
  // Reclining figures use the same head, limb and fabric materials as the
  // museum visitors. Their shoulders rise a little with each breath.
  function sunbathers(t,detail){
    for(const s of [-1,1]){
      const trunks=s<0,skin=trunks?0xc88961:0xe6ac82;
      const swim=trunks?0x225688:0x087576,trim=0xffe6ad;
      const hair=s<0?0x35271f:0x864126,z=-16.8+s*.58;
      at(21.3,-8.876,z,PI/2);
      const h=.172+.009*sin(2*t+s);
      shape(ball,0,.139,.02,.192,.13,.176,swim);
      shape(ball,0,h,-.23,trunks?.21:.177,.144,.289,trunks?skin:swim);
      shape(ball,0,h,-.398,trunks?.222:.192,.139,.143,skin);
      if(trunks){
        shape(ball,0,.156,-.051,.193,.137,.061,swim);
        line([-.11,.273,-.062],[.11,.273,-.062],.012,trim);
      }else{
        shape(ball,0,h+.012,-.328,.192,.156,.121,swim);
        shape(ball,0,.166,-.05,.184,.128,.03,trim);
      }
      shape(ball,0,.084,-.677,.301,.076,.228,0xffe6c6);
      if(detail){
        portrait(skin,hair,.264,-.673,s*.21+.08*sin(.63*t),-1.23,s>0?1:0,true);
        line([0,h,-.39],[0,.246,-.579],.081,skin);
      }else shape(ball,0,.25,-.667,.125,.11,.15,hair);
      for(const k of [-1,1]){
        const bend=k===s&&s>0;
        const knee=[k*.132,bend?.351:.088,.47],foot=[k*.165,.066,bend?.77:.918];
        const thigh=[k*.093,.132,.029];
        line(thigh,knee,.087,skin);
        if(trunks){
          const cx=thigh[0]+.63*(knee[0]-thigh[0]),cy=thigh[1]+.63*(knee[1]-thigh[1]),cz=thigh[2]+.63*(knee[2]-thigh[2]);
          seg(thigh[0],thigh[1],thigh[2],cx,cy,cz,.106,swim);
          seg(cx,cy,cz,cx+.12*(knee[0]-cx),cy+.12*(knee[1]-cy),cz+.12*(knee[2]-cz),.099,trim);
        }else{
          line([k*.129,h+.114,-.372],[k*.144,h+.105,-.475],.022,swim);
        }
        line(knee,foot,.061,skin);
        shape(ball,...knee,.078,.079,.081,skin);
        shape(ball,foot[0],.122,foot[2],.053,.12,.064,skin,.42);
        if(detail){
          const elbow=[k*.292,.083,-.138],wrist=k===s?[k*.094,h+.118,-.174]:[k*.286,.069,.17];
          arm([k*.175,h,-.422],elbow,wrist,skin,skin);
        }
      }
    }
  }
  function meditate(t){
    const {x,z,angle}=meditation;
    const skin=0xbc825d,hair=0xd4cfc5,shirt=0xf0d9b2,trousers=0x304355;
    const breath=.009*sin(t*1.14),h=.631+breath;
    at(x,-8.88,z,angle);
    shape(ball,0,.139,0,.217,.138,.187,trousers);
    torso(h,.012,shirt,skin);
    shape(ball,0,h-.346,0,.196,.137,.134,shirt);
    portrait(skin,hair,h+.202,.049,0,.14+.015*sin(t*1.14),4);
    shape(ball,0,h+.096,.097,.083,.05,.058,hair);
    for(const s of [-1,1]){
      const knee=[s*.34,.13,.225],ankle=[-s*.155,.116+s*.039,.376+s*.042];
      line([s*.09,.141,0],knee,.111,trousers);
      shape(ball,...knee,.101,.093,.1,trousers);
      line(knee,ankle,.079,trousers);
      shape(ball,-s*.208,ankle[1],ankle[2]-.023,.108,.051,.056,skin,0,-s*.41);
      arm([s*.173,h-.018,.015],[s*.251,h-.283,.025],[s*.325,.252,.232],shirt,skin);
      shape(ball,s*.321,.244,.268,.056,.029,.073,skin);
      shape(ball,s*.283,.273,.283,.021,.018,.036,skin,-.29);
    }
  }
  function surfer(t,ride,waterTime,detail){
    const {x,z,heading,turn,paddle,sit,stand,u}=ride;
    const dx=sin(heading),dz=cos(heading);
    const height=d=>seaLevel(x+d*dx,z+d*dz,waterTime,ride);
    const nose=height(.72),tail=height(-.72),y=height(0)*.62+(nose+tail)*.19;
    const bank=stand*.23*turn+.047*sin(t*2.7);
    const pitch=atan2(nose-tail,1.44)+.026;
    at(x,y+.045,z,heading,pitch,bank);
    const skin=0xbc7953,suit=0x16181c,foam=0xffedd0;
    shape(ball,0,0,0,.314,.078,1.27,0xeb7731);
    shape(ball,0,.031,0,.295,.064,1.25,foam);
    shape(ball,0,.09,.38,.038,.007,.81,0xcd5123);
    shape(ball,0,-.116,-.88,.022,.149,.135,suit,.32);
    // Let the board pitch down the wave while the rider stays balanced.
    at(x,y+.045,z,heading,pitch*(1-.82*stand),bank);
    // Press up through the hands, tuck the feet in, then extend the legs.
    // Reverse the same sequence when dropping back onto the board.
    const brace=smooth((u-.08)/.31)*(1-smooth((u-12.65)/.27))*(1-smooth((stand-.16)/.43));
    const plant=smooth((stand-.12)/.51),extend=smooth((stand-.38)/.62);
    const crouch=.09*sin(u*3.1)*extend;
    const hip=.208+.238*plant+.379*extend+crouch,back=-.18+.15*plant;
    const raise=sit+.46*smooth(stand/.4)+.54*extend;
    const high=hip+.098+.381*raise,front=back+.452-.386*raise;
    shape(ball,0,hip,back,.18,.138,.167,suit);
    line([0,hip,back],[0,high,front],.165,suit,.85);
    shape(ball,0,high,front,.224,.108,.122,suit);
    const hy=high+.158+.053*raise,hz=front+.15-.114*raise;
    line([0,high,front],[0,hy,hz],.065,skin);
    if(detail)portrait(skin,0x29211c,hy,hz,.38*turn,.06,0);
    else shape(ball,0,hy,hz,.12,.15,.113,skin);
    for(const s of [-1,1]){
      const phase=t*(u> -5&&u<1?5.8:4.15)+s*PI/2;
      const tuck=plant-extend;
      const knee=[s*(.109+.236*sit+.094*tuck),.181-.05*sit+.326*plant+crouch*.6,
        back-.39*(1-plant-sit)+(.205+.186*s)*plant+.127*tuck+.16*sit];
      const foot=[s*(.119+.262*sit),.15-.461*sit+.058*sin(phase)*paddle+s*.31*sin(pitch)*stand,
        back-.763*(1-plant-sit)+s*.384*plant];
      line([s*.091,hip,back],knee,.09,suit);line(knee,foot,.058,suit);
      shape(ball,...knee,.078,.078,.081,suit);
      shape(ball,...foot,.055,.05,.118,skin,.12);
      const shoulder=[s*.18,high,front];
      const elbow=[s*(.315+.142*stand),high-.137+.162*paddle*cos(phase)+stand*.05,front-.164+.297*paddle*sin(phase)];
      const hand=[s*(.277+.426*stand+.128*paddle),high-.211+.31*paddle*cos(phase)+stand*(.13+s*.18*turn),
        front+.05+.49*paddle*sin(phase)+stand*.131*s];
      if(brace>0){
        const palm=[s*.213,.14,.245],joint=[s*.29,(high+.14)*.5,front-.17];
        for(let k=0;k<3;k++){
          hand[k]+=(palm[k]-hand[k])*brace;
          elbow[k]+=(joint[k]-elbow[k])*brace;
        }
      }
      if(detail){
        line(shoulder,elbow,.062,suit);
        shape(ball,...elbow,.056,.056,.056,suit);
        line(elbow,hand,.048,suit);
        shape(ball,...hand,.046,.054,.041,skin);
      }else line(shoulder,hand,.055,suit);
      if(stand>0)for(let i=0;i<6;i++){
        const v=(t*2.2+i/6)%1,r=.063*(1-v)*stand;
        shape(ball,s*(.21+.53*v),.34*sin(v*PI)*stand-.05,-.56-v*1.37,r,r,r*2.4,0xe5faff);
      }
    }
  }
  function update(seconds,camera,ride,waterTime){
    begin();
    const cycle=Math.floor(seconds/interval),age=seconds-cycle*interval;
    const gap=smooth((age-114)/1.7)*(1-smooth((age-118.5)/1.5));
    exitDoors.forEach((door,i)=>door.position.z=centre+(i?1:-1)*(.6+gap*1.21));
    let rider=null;
    if(camera.y> -3){
      rider=actor(cycle,age,camera);
      for(let n=1;n<population;n++)actor(cycle-n,age+n*interval,camera);
      conversation(seconds,camera);
      restingVisitors(seconds,camera);
    }
    if(camera.x>0){
      if(hypot(camera.x-meditation.x,camera.z-meditation.z)<42&&
        inView(meditation.x,-8.4,meditation.z,1.1))meditate(seconds);
      const d=hypot(camera.x-21,camera.z+16.8);
      if(d<48&&inView(21,-8.7,-16.8,2))sunbathers(seconds,d<(small?13:19));
      const distance=hypot(camera.x-ride.x,camera.z-ride.z);
      if(distance<78&&inView(ride.x,-9,ride.z,3.8))surfer(seconds,ride,waterTime,distance<22);
    }
    finish();
    return rider;
  }
  return {update,bikeAtBend};
}
