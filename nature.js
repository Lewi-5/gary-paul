import * as T from 'three';
import {sand} from './beach.js';
import {clamp, makeRng, smooth} from './math.js';
import {icosahedronGeo,makeInstances,makeSpline2D,ringGeo} from './instances.js';

// All clocks and the rain latch belong to one walk. No timers run in the background.
export function makeNature({scene,shore,tiledRoofs,ground,entrance,centre,summit,pads,galleryDepth,portraits,small,reduced,fade,
  ridge,perches,museumSign,river,pond,lanterns,bikeAtBend,rabbitGate,deerGate}){
  const {sin,cos,abs,min,max,PI,hypot,atan2}=Math, TAU=2*PI;
  const color=new T.Color();
  const {pool,pose,part,segment,begin,finish}=makeInstances(scene,new T.MeshLambertMaterial());
  const shapes=pool('Wildlife',new T.SphereGeometry(1,small?8:12,small?6:8),388);
  const legs=pool('Legs',new T.CylinderGeometry(.76,1,1,7),56);
  const shadows=pool('Animal shadows',new T.PlaneGeometry(),10,new T.MeshBasicMaterial({
    map:fade,transparent:true,opacity:.59,depthWrite:false
  }));
  function oval(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
    part(shapes,x,y,z,w,h,d,c,rx,ry,rz);
  }
  function leg(x,y,z,v,w,r,c){
    segment(legs,x,y,z,x,v,w,r,c);
  }
  // Fold each wing at the wrist. The outer feathers lag behind the shoulder.
  function panel(vertices){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    return g;
  }
  const wings=pool('Flying birds',panel([
    0,0,.24, 0,0,-.17, 1,0,.29, 1,0,.29, 0,0,-.17, 1,0,-.06
  ]),72,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const primaries=pool('Wing tips',panel([
    0,0,.29, 0,0,-.06, .85,0,-.18, 0,0,.29, .85,0,-.18, 1,0,-.26
  ]),72,wings.material);
  function gull(x,y,z,heading,size,phase,bank,night,near=false){
    const flap=sin(phase),amount=.22+.56*smooth(sin(phase*.103)+.25);
    const angle=.13+flap*amount,tip=angle-.12-.25*cos(phase);
    const tint=near?(night?0x858ea5:0xc2c8ce):night?0xd4daf5:0x564738;
    pose(x,y,z,heading,size,0,bank);
    oval(0,0,0,.083,.086,.315,0xe6dcc7);
    oval(0,.044,.23,.076,.073,.098,near?0xfff9ec:tint);
    if(near){
      oval(0,.032,.354,.025,.021,.081,0xffac31);
      oval(0,.023,-.32,.109,.019,.138,0xffffff);
      for(const s of [-1,1])oval(s*.061,.058,.274,.012,.013,.013,0x211c19);
    }
    for(const s of [-1,1]){
      // Mirror around Z to keep both leading edges facing forward.
      const turn=s<0?PI:0;
      part(wings,0,0,0,.49,1,1,tint,0,0,turn+s*angle);
      part(primaries,s*.49*cos(angle),.49*sin(angle),0,.54,1,1,night?0x858eb6:0x2a2730,
        0,0,turn+s*tip);
    }
  }
  const walkers=[-5,-21,-42].map((z,i)=>({
    x:22.3+.18*i,z,phase:2*i,last:0,launch:null,fromX:0,fromY:0,fromZ:0,loopEnd:0,returning:false
  }));
  function shoreBirds(t,camera,night){
    if(camera.x< -5)return;
    // Broad, low passes along the breakers. Stay clear of the board.
    for(let i=0;i<3;i++){
      const a=t*(.127+i*.009)+i*2.15;
      const x=31+1.86*cos(a),z=-22+37*sin(a);
      if(hypot(x-camera.x,z-camera.z)>57||!shore.inView(x,-7,z,2.4))continue;
      const h=atan2(-1.86*sin(a),37*cos(a));
      gull(x,-7.75+.48*sin(1.7*t+i)+.72*i,z,h,.83+.05*i,t*9+i,-.39*sin(a),night,true);
    }
    for(let i=0;i<walkers.length;i++){
      const b=walkers[i];
      const dir=i===1?-1:1;
      if(b.launch===null){
        b.phase+=(t-b.last)*.42;b.last=t;
        const x=b.x+.21*sin(b.phase*.5),z=b.z+1.24*sin(b.phase);
        const distance=hypot(camera.x-x,camera.z-z);
        if(camera.y< -5 && distance<3.6){
          b.launch=t;b.fromX=x;b.fromZ=z;b.loopEnd=10;b.returning=false;
          b.fromY=shore.sandSurface(x,z)+.244;
        }else{
          if(distance>24||!shore.inView(x,-9,z,1))continue;
          const phase=b.phase,step=t*10+2*i;
          const stride=abs(cos(phase)),yaw=atan2(.105*cos(phase*.5),1.24*cos(phase));
          const head=.14+.015*sin(phase*3)+.014*stride*sin(step*2);
          pose(x,shore.sandSurface(x,z)+.244,z,yaw,1);
          part(shadows,0,-.222,0,.49,.79,1,0x352619,-PI/2);
          oval(0,0,0,.116,.11,.223,0xfff9ec);
          oval(0,.025,-.235,.073,.031,.13,0x2d3440,-.18);
          oval(0,head*.57,.129,.072,.089,.076,0xfff9ec);
          oval(0,head,.172,.074,.078,.086,0xfffcf4);
          oval(0,head-.015,.274,.027,.02,.082,0xf6a428,.08);
          for(const s of [-1,1]){
            oval(s*.071,.027,-.062,.062,.083,.192,0xa0abb2,.08);
            oval(s*.057,head+.012,.216,.013,.014,.013,0x251d1a);
            const lift=.059*max(0,s*sin(step))*stride,foot=s*.084*cos(step)*stride;
            leg(s*.047,-.053,0,-.226+lift,foot,.012,0xf2a544);
            oval(s*.047,-.229+lift,foot+.031,.026,.014,.055,0xf2a544);
          }
          continue;
        }
      }
      // Take off over the sea, circle until the walker leaves, then return.
      const u=t-b.launch;
      if(u>=b.loopEnd&&!b.returning){
        if(hypot(camera.x-b.fromX,camera.z-b.fromZ)<5)b.loopEnd+=8;
        else b.returning=true;
      }
      if(u>=b.loopEnd+2){b.launch=null;b.last=t;continue}
      const a=(u-2)*TAU/8,legTime=min(u,b.loopEnd+2-u);
      const water=legTime>=2,progress=clamp(legTime/2);
      const x=b.fromX+(water?10+6*sin(a):10*progress);
      const z=b.fromZ+dir*(water?5*cos(a):5*smooth(progress));
      const y=b.fromY+3.46*progress*(2-progress)+.31*sin(2*a)*progress;
      const heading=water?atan2(6*cos(a),-dir*5*sin(a)):
        atan2(10,dir*30*progress*(1-progress))+(u>2?PI:0);
      if(hypot(camera.x-x,camera.z-z)<47&&shore.inView(x,y,z,1.3))
        gull(x,y,z,heading,.89,u*13+i,water?.38*dir:0,night,true);
    }
  }
  const random=(a,b)=>a+(b-a)*Math.random();
  // Launch the next flight before its predecessor leaves. The first two
  // groups keep the trailhead fly-by, then headings and distances vary.
  const flocks=[
    {start:0,duration:34,x:23,z:-36,y:13.1,size:1.04,count:8,first:true,direction:1,drift:0,phase:0},
    {start:6,duration:35,x:43,z:-49,y:10,size:.72,count:5,first:true,direction:1,drift:0,phase:0}
  ];
  let nextFlight=36;
  function seabirds(t,camera,night){
    while(flocks.length && t>=flocks[0].start+flocks[0].duration)flocks.shift();
    if(t>=nextFlight){
      const duration=random(24,37),direction=Math.random()<.5?1:-1;
      // Centre a new pass near the occupied stretch of coastline. Once
      // launched its position in the world is independent of the camera.
      const x=random(35,63),z=max(-59,min(5,camera.z))+random(-6,6);
      const start=flocks.length?t:t-duration*.42;
      flocks.push({start,duration,x,direction,y:random(5,16),
        z,size:random(.96,1.24),count:Math.floor(random(5,10)),
        drift:random(-.48,.48),phase:random(0,TAU),first:false});
      nextFlight=start+duration-random(4,10);
    }
    for(const f of flocks){
      const u=t-f.start;
      if(u<0)continue;
      const scale=f.size*smooth((f.duration-u)/2.5)*(f.start?smooth(u/2.5):1);
      const age=u-f.duration*.5,speed=(f.direction||1)*min(2.7,(f.x-13)*1.75/f.duration);
      const straight=f.first && f.start?min(u,11):u;
      const bank=(u-straight)*.143;
      const heading=f.first?.29+bank:atan2(f.drift,speed);
      const x0=f.first?f.x+straight*1.04+21*(1-cos(bank)):f.x+age*f.drift+2*sin(.24*u+f.phase);
      const z0=f.first?f.z+straight*3.23+21*sin(bank):f.z+age*speed;
      if(!shore.inView(x0,f.y,z0,26))continue;
      for(let i=0;i<f.count;i++){
        const s=i%2?1:-1,k=Math.ceil(i/2);
        const x=x0+k*(s*2.22*cos(bank)-2.45*sin(bank))+sin(.54*u+i);
        const z=z0-(f.direction||1)*k*(2.45*cos(bank)+s*2.22*sin(bank))+1.6*sin(i+u*.36);
        const y=f.y+1.22*sin(i+u*.54)+2.4*sin(u*.19);
        gull(x,y,z,heading+.15*sin(u*.39),scale,10.4*u+i*4,.14*sin(u+i),night);
      }
    }
  }
  // Rounded primary feathers for the woodland birds. The same geometry
  // is scaled to short sparrow wings and long gliding wings.
  const featherTips=pool('Woodland feathers',panel([
    0,0,.29, 0,0,-.06, .65,0,-.23,
    0,0,.29, .65,0,-.23, .95,0,.04,
    0,0,.29, .95,0,.04, .74,0,.2,
    .95,0,.04, .5,0,-.12, 1,0,-.08,
    .8,0,-.06, .45,0,-.15, .95,0,-.19,
    .65,0,-.12, .33,0,-.13, .78,0,-.27
  ]),16,wings.material);
  const whitePlumage=pool('Owl plumage',shapes.geometry,6,
    new T.MeshLambertMaterial({emissive:0xacaec6}));
  function woodlandBird(kind,x,y,z,yaw,size,v,i,night){
    const owl=kind==='owl',smallBird=kind==='sparrow';
    const bodyParts=owl?whitePlumage:shapes;
    const plumage=owl?0xfff9e4:smallBird?0x885134:0x354962;
    const breast=owl?0xfffff8:smallBird?0xe4c49d:0xc2c9be;
    const wing=owl?0xe2e1e9:smallBird?(night?0xab8b7b:0x693e2d):(night?0x7384a4:0x394659);
    const tips=owl?0xb2b1bc:smallBird?0x382a25:0x222836;
    const hawk=kind==='hawk';
    const phase=v*(hawk?8:owl?10:smallBird?37:16)+i*2;
    const glide=hawk?.87:smooth(.98*sin(4*v+i)+.36);
    const angle=.13+sin(phase)*(smallBird?.94:.67)*(1-.86*glide);
    const wrist=angle-.16-.29*cos(phase)*(1-glide);
    const span=smallBird?.38:.50,chord=owl?1.32:smallBird?.87:1;
    pose(x,y,z,yaw,size,hawk?.59*sin((v-14-i*2)*.7)*smooth((v-14)/2):.08*sin(4*v+i),
      hawk?.44+.19*sin(v):.26*sin(v*2+i));
    part(bodyParts,0,0,0,.112,.113,.29,plumage);
    part(bodyParts,0,-.041,.048,.099,.085,.224,breast);
    part(bodyParts,0,.018,-.29,.108,.031,smallBird?.18:.23,tips,-.09);
    const head=owl?.151:.092;
    part(bodyParts,0,.069,.214,head,head,head,plumage);
    oval(0,.045,owl?.36:.33,.034,.035,owl?.048:.081,owl?0x343235:0xd9a25c,.18);
    for(const s of [-1,1]){
      if(owl){
        part(bodyParts,s*.057,.074,.322,.081,.099,.038,0xfffffb);
        oval(s*.061,.091,.36,.032,.034,.015,0xffbc41);
        oval(s*.061,.091,.372,.019,.022,.01,0x211d1c);
        for(let j=0;j<3;j++)oval(.103*s,.036,-.1+j*.088,.013,.018,.022,0x766f64);
      }else{
        oval(.069*s,.085,.257,.018,.019,.02,0x171415);
        oval(.08*s,.045,.211,.018,.032,.058,breast);
      }
      const turn=s<0?PI:0;
      part(wings,0,0,0,span,1,chord,wing,0,0,turn+s*angle);
      part(featherTips,s*span*cos(angle),span*sin(angle),0,span,1,chord,tips,0,0,turn+s*wrist);
    }
  }
  // Score short flights against the view, including when walking back down
  // the pass. Choose a new pair only when it is time for another flight.
  function perchPair(camera,yaw){
    const nearby=perches.filter(p=>hypot(p.x-camera.x,p.z-camera.z)<26);
    const dx=-sin(yaw),dz=-cos(yaw);
    let best=-Infinity,from,to;
    for(let i=0;i<nearby.length;i++)for(let j=i+1;j<nearby.length;j++){
      const a=nearby[i],b=nearby[j],length=hypot(b.x-a.x,b.z-a.z);
      if(length<7 || length>19 || abs(b.y-a.y)>6)continue;
      const x=(a.x+b.x)*.5-camera.x,z=(a.z+b.z)*.5-camera.z;
      const depth=x*dx+z*dz,side=abs(x*dz-z*dx);
      const across=abs((a.x-b.x)*dz-(a.z-b.z)*dx)/length;
      let score=3*across-.28*abs(depth-12)-.4*side+random(0,4)
        -(depth<4?5:0)-(a===lastTree || b===lastTree?3:0);
      if(score<=best)continue;
      // Prefer a gap in the foliage between the eye and mid-flight.
      for(const tree of nearby){
        const tx=tree.x-camera.x,tz=tree.z-camera.z;
        const f=(tx*x+tz*z)/max(.01,x*x+z*z);
        if(f>.08 && f<1.04 && hypot(tx-x*f,tz-z*f)<2.1)score-=3;
      }
      if(score>best){best=score;from=a;to=b}
    }
    if(!from)return null;
    return Math.random()<.5?[from,to]:[to,from];
  }
  // Two hinged membranes per wing. The tips trail the wrist on each upstroke.
  const membrane=pool('Bat wings',panel([
    0,0,.065, 0,0,-.139, .102,0,-.068,
    0,0,.065, .102,0,-.068, .185,0,.132,
    .185,0,.132, .102,0,-.068, .185,0,-.157
  ]),10,wings.material);
  const fingers=pool('Bat wingtips',panel([
    0,0,.132, 0,0,-.157, .076,0,-.068,
    0,0,.132, .076,0,-.068, .141,0,-.097,
    0,0,.132, .141,0,-.097, .169,0,-.021,
    0,0,.132, .169,0,-.021, .264,0,.002
  ]),10,wings.material);
  function bat(x,y,z,heading,size,age,i){
    const phase=age*(reduced?18:32+i)+i*2.39;
    const angle=.13+.87*sin(phase),tip=angle-.2-.45*cos(phase);
    const moonlit=color.setHex(0x706882).multiplyScalar(.69+.31*sin(phase)).getHex();
    pose(x,y,z,heading,size,.16*sin(5*age+i),.46*sin(4*age+i*2));
    oval(0,0,0,.059,.057,.127,0x443746);
    oval(0,.026,.097,.058,.052,.059,0x543d3a);
    for(const s of [-1,1]){
      oval(.03*s,.084,.093,.017,.041,.018,0x382934,-.28,0,-.3*s);
      const turn=s<0?PI:0;
      part(membrane,0,0,0,1,1,1,moonlit,0,0,turn+s*angle);
      part(fingers,s*.185*cos(angle),.185*sin(angle),0,1,1,1,0x282438,0,0,turn+s*tip);
    }
  }
  let flight=null,lastTree=null,nextHop=2.4,owlAfter=0,batsAt=null;
  function woodlandBirds(t,camera,night,yaw){
    if(!night){
      batsAt=null;
      if(flight?.kind==='owl' || flight?.kind==='bat')flight=null;
    }else if(batsAt===null)batsAt=t+random(5,8);
    if(t>=nextHop){
      const pair=perchPair(camera,yaw);
      if(!pair){nextHop=t+1.5;return}
      const [a,b]=pair;
      lastTree=b;
      const bats=night && t>=batsAt && camera.x>entrance && hypot(camera.x-museumSign.x,camera.z-museumSign.z)>13;
      if(bats)batsAt=t+random(28,48);
      const owl=night && !bats && t>=owlAfter && Math.random()<.065;
      if(owl)owlAfter=t+75;
      const kind=bats?'bat':owl?'owl':Math.random()<.64?'sparrow':'jay';
      const little=kind==='sparrow';
      const count=bats?Math.floor(random(3,6)):little && Math.random()<.62?2:1;
      const speed=bats?6.6:owl?4.6:little?5.8:5.2;
      const duration=hypot(b.x-a.x,b.z-a.z)/speed;
      flight={a,b,start:t,heading:atan2(b.x-a.x,b.z-a.z),duration,count,kind,delay:bats?.22:.34,
        size:bats?random(.82,1.02):owl?1.03:little?random(.30,.39):random(.65,.82)};
      nextHop=t+random(5.5,9.3);
    }
    if(!flight)return;
    const {a,b,start,heading,duration,count,kind,size,delay}=flight;
    const bats=kind==='bat';
    if(t>start+duration+delay*(count-1)){flight=null;return}
    for(let i=0;i<count;i++){
      const v=t-start-i*delay,f=v/duration;
      if(f<=0||f>=1)continue;
      const arc=sin(PI*f);
      const drift=arc*(bats?1.1*sin(3.4*v+2*i):.8*sin(1.7*v+i)+.48*i);
      const x=a.x+(b.x-a.x)*f+cos(heading)*drift;
      const z=a.z+(b.z-a.z)*f-sin(heading)*drift;
      const hop=bats?arc*(.76*sin(5.2*v+i*2)+.48*i+.45):kind==='sparrow'?.23*sin(v*8+i):.12*sin(v*4);
      let y=max(ground(x,z)+2.65,a.y+(b.y-a.y)*f-arc*(1.55+.24*i)+hop);
      for(const p of pads){
        const clearance=1-smooth((hypot(x-p.x,z-p.z)-3.4-p.spread)/2.6);
        y+=max(0,p.y+4.5-y)*clearance;
      }
      const scale=size*smooth(v/.18)*smooth((duration-v)/.18);
      if(bats)bat(x,y,z,heading+.45*arc*cos(3.4*v+2*i),scale,v,i);
      else woodlandBird(kind,x,y,z,heading,scale,v,i,night);
    }
  }
  const cream=0xffefd3,ink=0x271c19;
  function deer(x,z,heading,phase,fawn,scale,bound=.36){
    const fur=fawn?0xd28240:0xae6133;
    const spring=max(0,sin(phase)),lift=bound*spring*spring;
    const y=ground(x,z),dx=sin(heading)*.48,dz=cos(heading)*.48;
    const incline=atan2(ground(x+dx,z+dz)-ground(x-dx,z-dz),.96);
    pose(x,y+.045,z,heading,scale,-incline);
    part(shadows,0,0,0,.98-lift,1.88-lift,1,0x231810,-PI/2);
    pose(x,y+(.87+lift)*scale,z,heading,scale,-incline-.13*cos(phase));
    oval(0,0,0,.243,.277,.674,fur);
    oval(0,-.115,.04,.203,.18,.51,0xefbf86);
    oval(0,.245,.556,.157,.444,.157,fur,.51);
    oval(0,.222,.64,.102,.382,.096,0xe8b178,.51);
    oval(0,.618,.769,.154,.172,.242,fur,.14);
    oval(0,.569,.955,.111,.102,.157,0xbf8458,.24);
    oval(0,.559,1.083,.082,.062,.047,ink);
    oval(0,.127,-.665,.082,.083,.174,cream,.79);
    for(const s of [-1,1]){
      oval(.13*s,.641,.853,.03,.037,.036,ink);
      oval(.145*s,.81,.682,.064,.175,.064,fur,-.4,0,-s*.54);
      oval(.145*s,.811,.715,.041,.14,.037,cream,-.4,0,-s*.54);
      if(fawn)for(let k=0;k<8;k++){
        const b=(k-3.5)*.11,a=.08+(k%2)*.071;
        oval(.241*s*Math.sqrt(1-(b/.674)**2-(a/.277)**2),a,b,.015,.025,.036,cream);
      }
      for(const end of [-1,1]){
        const u=.144*s,v=phase+.32*s,hip=end*.43;
        const fold=max(0,sin(v)),reach=cos(v)*.23;
        const knee=hip+end*(.08-.25*fold)+.55*reach;
        const hock=knee-end*(.14+.09*fold);
        const foot=hip+end*(.085-.28*fold)+reach;
        const bottom=-.847+.23*fold+.055*abs(cos(v));
        oval(u,-.108,hip,.117,.218,end===1?.121:.172,fur,-end*.21);
        leg(u,-.13,hip,-.389,knee,.078,fur);
        leg(u,-.389,knee,-.59+.157*fold,hock,.048,fur);
        leg(u,-.59+.157*fold,hock,bottom,foot,.031,0x855333);
        oval(u,bottom,foot,.043,.037,.066,ink);
      }
    }
  }
  // Both distant runs carry on into the woods at full size.
  const forestRuns=[
    run([[-16,-12],[-16,-28],[-16.4,-35],[-19.8,-39],[-24,-40],[-31,-44],[-45,-42]]),
    run([[-15,-52],[-26,-51],[-39,-50],[-45,-48],[-51,-42],[-58,-34],[-70,-27]])
  ];
  function deerPair(t,camera){
    const high=t%180>=29,age=t%180-(high?29:9);
    const route=forestRuns[high?1:0];
    if(age<0 || age>15)return;
    for(let i=0;i<2;i++){
      const u=age-i*.76,d=u*5.08;
      if(u<=0 || d>=route.length)continue;
      const p=route.point(d);
      if(hypot(p.x-camera.x,p.z-camera.z)>70||!shore.inView(p.x,ground(p.x,p.z)+1,p.z,2.5))continue;
      deer(p.x,p.z,p.yaw,u*(i?13.5:10.7),i,i?.64:1);
    }
  }
  function rabbit(t){
    // Reserve the first crossing for the walker, then keep the three-minute visits.
    if(t<180)return;
    const u=(t+173)%180;
    if(u>3.9)return;
    const alpine=Math.floor((t+173)/180)%2===0;
    const x=alpine?-48.35+.22*sin(u*3):-8.25+3.89*u;
    const z=alpine?-72.5+3.89*u:-21.42+.21*sin(u*3);
    drawRabbit(x,z,alpine?0:PI/2,u,smooth(u/.4)*smooth((3.9-u)/.4));
  }
  function drawRabbit(x,z,yaw,u,scale){
    const phase=TAU*u*2.64,jump=max(0,sin(phase)),h=.217*jump;
    const y=ground(x,z),fur=0x967154;
    pose(x,y+.045,z,yaw,scale);
    part(shadows,0,0,0,.51,1.0,1,0x412914,-PI/2);
    pose(x,y+.238+h,z,yaw,scale,-.25*cos(phase));
    oval(0,0,0,.154,.169,.294,fur);
    oval(0,.021,-.131,.174,.19,.19,fur);
    oval(0,.008,-.338,.077,.081,.085,cream);
    oval(0,.14,.224,.128,.125,.129,fur);
    oval(0,.117,.332,.078,.073,.069,cream);
    oval(0,.124,.39,.027,.02,.02,ink);
    for(const s of [-1,1]){
      oval(s*.105,.177,.28,.022,.023,.025,ink);
      const tilt=-.67-.29*jump;
      oval(s*.064,.31,.114,.046,.169,.046,fur,tilt,0,-s*.16);
      oval(s*.064,.317,.143,.029,.132,.029,0xd39883,tilt,0,-s*.16);
      oval(s*.102,-.106,-.112,.078,.125,.114,fur,.45);
      oval(s*.098,-.18,-.082-.20*jump,.049,.043,.122,0xba9270,.37*jump);
      oval(s*.084,-.139,.176+.082*jump,.038,.115,.043,fur,-jump);
    }
  }
  // Distances on the walking route, not time since entry, start these two
  // encounters. The state belongs to this walk and survives backtracking.
  let rabbitAt=null,deerAt=null,chase=null;
  const _pt={x:0,z:0},_tan={x:0,z:0};
  function run(points){
    const curve=makeSpline2D(points,360);
    const length=curve.getLength();
    return {length,point(distance){
      const u=clamp(distance/length);
      const {x,z}=curve.getPointAt(u,_pt),tangent=curve.getTangentAt(u,_tan);
      return {x,z,yaw:atan2(tangent.x,tangent.z)};
    }};
  }
  // Start on the hidden side of each wall. Local u follows the wall,
  // negative v is behind it. Round the end clear of the platform and posts.
  function shelterPoint(index,u,v){
    const {x,z,ca,sa}=pads[index];
    return [x+ca*u+sa*v,z-sa*u+ca*v];
  }
  const dash=run([shelterPoint(3,0,-.8),shelterPoint(3,-2.46,-.91),
    shelterPoint(3,-3.23,-.27),[4.52,-28.76],[3.17,-27.63],[1,-26.78],
    [-2.7,-25.34],[-4.22,-24.68],[-5.34,-24.26],[-5.64,-25.06],
    [-6.47,-25.32],[-7.06,-25.12],[-7.24,-24.51]]);
  function uphillRun(){
    // The negative end of this wall is on the walker's left. Stay on
    // that side of the posts and merge directly into the uphill trail.
    const points=[shelterPoint(7,0,-1.1),shelterPoint(7,-2.65,-1.05),
      shelterPoint(7,-3.65,.3),[-17.38,-69.1],[-18.65,-67.76],[-20.55,ridge(-20.55)+.65]];
    for(let x=-22;x>=-58;x-=2)points.push([x,ridge(x)+.55]);
    points.push([-61,ridge(-61)],[-62.2,-67.8],[-62.3,-72],[-64,-76.7],[-68,-77.3],[-74,-77.5]);
    return run(points);
  }
  let bendReady=null;
  function encounters(t,camera){
    const {x,z}=camera;
    if(rabbitAt===null && z<=rabbitGate && z>rabbitGate-5 && abs(x)<6)rabbitAt=t;
    // Allow the cyclist to pass while the walker rounds the bend. Wait
    // for a sightline up the pass before sending the pair past the wall.
    if(deerAt===null && z<=deerGate && abs(x)<10){
      if((bendReady===null || t-bendReady>10) && bikeAtBend(t,5))bendReady=t+5;
      if(x<=-6.1 && z< -60)deerAt=max(t,bendReady??0);
    }
    if(rabbitAt!==null && t-rabbitAt<dash.length/5.75){
      const age=t-rabbitAt,distance=age*5.75;
      const p=dash.point(distance);
      // The final hop lands on the far side of the trunk even if the viewer
      // has stopped to watch, rather than vanishing in the open.
      const behind=-24.4+.89*max(-1,min(1,(-24.4-z)/max(1,x+6.35)));
      const cover=smooth((distance-dash.length+.68)/.62);
      drawRabbit(p.x,p.z+(behind+24.51)*cover,p.yaw,age,1.08*smooth(distance/.6));
    }else if(rabbitAt===null || t-rabbitAt>12)rabbit(t);

    if(deerAt!==null && t>=deerAt){
      if(!chase)chase=uphillRun();
      const speed=7.85;
      for(let i=0;i<2;i++){
        const age=t-deerAt-i*.48,distance=age*speed;
        if(distance<=0 || distance>=chase.length)continue;
        const p=chase.point(distance);
        const scale=(i?.65:1)*smooth(distance/1.1);
        deer(p.x,p.z,p.yaw,age*(i?13.1:10.4),i,scale,.51);
      }
    }
    // Keep the periodic forest sightings, with room for the foreground pair.
    if(deerAt===null || t-deerAt>23)deerPair(t,camera);
  }
  function fanIndices(indices,offset,count){
    for(let j=1;j<count-1;j++)indices.push(offset,offset+j,offset+j+1);
  }
  // A whale exhales at the surface, arches its back and lifts its flukes.
  // The actual wave mesh hides the submerged parts of the animal.
  function whaleModel(){
    const geo=new T.BufferGeometry(),positions=[],indices=[];
    const sections=[[-6,.06,.12],[-5,.34,.3],[-3.4,.61,.62],[-2,.99,.97],
      [0,1.3,1.24],[2,1.37,1.2],[3.6,1.19,.97],[4.9,.85,.66],[5.72,.38,.31],[5.85,.02,.02]];
    const count=16;
    for(const [i,[z,w,h]] of sections.entries())for(let j=0;j<count;j++){
      const a=TAU*j/count;
      positions.push(cos(a)*w,sin(a)*h,z);
      if(i){
        const k=i*count+j,next=i*count+(j+1)%count;
        indices.push(k-count,next-count,k,k,next-count,next);
      }
    }
    function fin(points){
      const offset=positions.length/3;
      for(const p of points)positions.push(...p);
      fanIndices(indices,offset,points.length);
    }
    for(const s of [-1,1]){
      fin([[0,0,-5.7],[s*1.95,.07,-5.66],[s*2.85,.18,-6.29],[s*1.35,.03,-6.85],[s*.39,.04,-6.79],[0,0,-6.51]]);
      fin([[s*.9,0,2.52],[s*2.26,-.32,1.57],[s*3.1,-.66,-1.45],[s*1.24,-.05,.47]]);
    }
    fin([[0,.83,-2.36],[0,1.69,-2.47],[0,1.61,-2.1],[0,1.07,-1.11]]);
    geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.computeVertexNormals();
    const m=new T.Mesh(geo,new T.MeshLambertMaterial({color:0x273945,side:T.DoubleSide}));
    m.name='Humpback';m.visible=false;scene.add(m);return m;
  }
  const whale=whaleModel();
  const mist=pool('Breath and wake',new T.PlaneGeometry(),72,
    new T.MeshBasicMaterial({transparent:true,map:fade,opacity:.65,depthWrite:false,side:T.DoubleSide}));
  const foam=pool('Surface ripples',ringGeo(.94,1,44),18,
    new T.MeshBasicMaterial({transparent:true,opacity:.56,side:T.DoubleSide,depthWrite:false}));
  // A single instanced mesh for the pod, with a pale underside, narrow
  // beak, swept dorsal fin, paired flippers and horizontal flukes.
  function dolphinModel(){
    const geo=new T.BufferGeometry(),vertices=[],colors=[],indices=[];
    const back=0x304c64,flank=0x7796a7,belly=0xd6e0df;
    function vertex(x,y,z,c){
      vertices.push(x,y,z);
      color.setHex(c);colors.push(color.r,color.g,color.b);
    }
    const rings=[[-1.45,.055,.04,-.11],[-1.15,.077,.089,-.04],[-.7,.14,.16,.03],
      [-.17,.23,.265,.06],[.37,.263,.277,.04],[.76,.203,.222,.015],
      [.93,.16,.174,.015],[1.04,.105,.112,-.021],[1.08,.087,.052,-.066],[1.36,.044,.032,-.082],[1.4,0,0,-.08]];
    const n=12;
    for(const [i,[z,w,h,y]] of rings.entries())for(let j=0;j<n;j++){
      const a=j*TAU/n,k=i*n+j,l=i*n+(j+1)%n;
      vertex(cos(a)*w,y+sin(a)*h,z,sin(a)<-.45?belly:sin(a)>.15?back:flank);
      if(i)indices.push(k-n,l-n,k,k,l-n,l);
    }
    function fin(points){
      const offset=vertices.length/3;
      for(const p of points)vertex(...p,back);
      fanIndices(indices,offset,points.length);
    }
    fin([[0,.26,.17],[0,.46,-.08],[0,.56,-.31],[0,.38,-.24],[0,.24,-.4]]);
    for(const s of [-1,1]){
      fin([[.16*s,-.09,.65],[.42*s,-.22,.43],[.58*s,-.32,.08],[.36*s,-.19,.25],[.18*s,-.12,.33]]);
      fin([[0,-.07,-1.25],[.35*s,-.07,-1.37],[.54*s,-.04,-1.58],[.18*s,-.13,-1.51],[0,-.11,-1.46]]);
    }
    geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    return pool('Dolphins',geo,6,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  }
  const pod=dolphinModel();
  let nextPod=42,school=null;
  function dolphins(t,camera){
    if(t>=nextPod){
      nextPod=t+random(78,116);
      // Offshore of the surf break (x <= 46), inside the whale's route.
      school={start:t,x:random(52,55),z:max(-61,min(2,camera.z))-5,
        sign:Math.random()<.5?1:-1,count:Math.floor(random(4,7))};
    }
    if(!school || camera.x< -32)return;
    const {start,x,z,sign,count}=school;
    if(t-start>19){school=null;return}
    const heading=sign===1?0:PI;
    for(let i=0;i<count;i++){
      const age=t-start-i*.56,period=3.12+.11*(i%3);
      if(age<0 || age>=period*4)continue;
      const u=age%period,launch=1.48;
      const px=x+(i%3)*3.2+sin(age*.65+i),pz=z+sign*(age-6.5)*5.35;
      if(!shore.inView(px,-9,pz,5))continue;
      // Ballistic centre of mass, nose tangent to the arc on re-entry.
      const rise=7.25*u-4.9*u*u;
      if(u<launch+.3){
        pose(px,-10.55+rise,pz,heading,i%3===1?.84:1.04,-atan2(7.25-9.8*u,5.35),.12*sin(age+i));
        part(pod,0,0,0,1,1,1,0xffffff);
        for(const s of [-1,1])oval(s*.183,.013,.82,.024,.024,.025,ink);
      }
      for(const hit of [.08,launch-.08]){
        const v=u-hit;
        if(v<0 || v>=1.35)continue;
        const wz=pz-sign*v*5.35,r=.26+1.03*v;
        pose(px,-9.86,wz,heading);
        part(foam,0,0,0,r,r*1.52,1,0xd3f5ff,-PI/2);
        for(let j=-2;j<=2;j++){
          const size=(.12+.13*cos(j*2.8))*smooth(1-v/1.35);
          const wx=px+j*(.14+.27*v),wy=-9.96+v*(3.46-.38*abs(j))-3.2*v*v;
          pose(wx,wy,wz+sign*v,atan2(camera.x-wx,camera.z-wz));
          part(mist,0,0,0,size*2.7,size*4.4,1,0xe6fcff);
        }
      }
    }
  }
  let nextWhale=14,whaleStart=-20,whaleX,whaleZ;
  function surfaceWhale(t,camera){
    if(t>=nextWhale){
      const first=nextWhale===14;
      whaleStart=t;
      nextWhale=t+random(140,193);
      whaleX=first?71:random(70,78);
      whaleZ=first?-6:max(-61,min(2,camera.z))+random(3,14);
    }
    const u=t-whaleStart;
    if(u>=14 || camera.x<=-32){whale.visible=false;return}
    // Follow a circular arc away from the headland before sounding.
    const turn=max(0,u-5)*.216,course=PI-.12-min(turn,1.46);
    const x=whaleX+.28*min(5,u)+10.6*(cos(.12)-cos(.12+turn));
    const z=whaleZ-2.29*min(5,u)-10.6*(sin(.12+turn)-sin(.12));
    whale.visible=shore.inView(x,-10,z,14);
    if(!whale.visible)return;
    const rise=smooth(u/3),dive=smooth((u-7)/7);
    whale.position.set(x,-13.1+rise*2.69-dive*4.2-3*smooth((u-11)/3),z);
    whale.rotation.set(-.12*(1-rise)+1.18*smooth((u-7)/4.5),course,.04,'YXZ');
    pose(x,-9.88,z,course);
    for(let i=0;i<5;i++){
      const a=((u+i*.68)%3.4)/3.4;
      const r=(.55+2.7*a)*rise*smooth((14-u)/3);
      part(foam,0,.025*i,-a*5,1.38*r,r,1,0xeeeeee,-PI/2);
    }
    if(u<3||u>7.5)return;
    for(let i=0;i<32;i++){
      const age=u-3-i*.043;if(age<=0||age>=3)continue;
      const r=(.19+.57*age)*smooth((3-age)/1.2);
      const wx=x+.31+age*.98+sin(i*13.4)*age*.46,wz=z-2.7+age*2.22;
      const y=-9.04+age*(4.4+.68*sin(i))-.99*age*age;
      pose(wx,y,wz,atan2(camera.x-wx,camera.z-wz));
      part(mist,0,0,0,r,r*1.78,1,0xfffcf4);
    }
  }

  // A trout's body and forked tail share one low-cost batch each.
  const trout=pool('Trout',shapes.geometry,84);
  const tails=pool('Fins',panel([0,.04,0, 0,.13,-.17, 0,0,-.12,
    0,.04,0, 0,0,-.12, 0,-.045,0, 0,-.045,0, 0,0,-.12, 0,-.135,-.17]),16,wings.material);
  const sparkle=pool('Fireflies and droplets',new T.PlaneGeometry(),110,
    new T.MeshBasicMaterial({map:fade,transparent:true,opacity:.91,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
  sparkle.renderOrder=3;
  function pondLife(t,camera){
    if(hypot(camera.x+36,camera.z+88)>25||!shore.inView(-36,river.level(-36),-88,7))return;
    for(let i=0;i<13;i++){
      const dir=i%2?1:-1,u=dir*t*(.21+.014*i)+i*2.83;
      const radius=1.6+i%4*.85;
      const x=-36+radius*cos(u)+.22*sin(4*u),z=-88.2+radius*1.14*sin(u)+.31*cos(3*u);
      const yaw=atan2(-radius*sin(u)+.88*cos(4*u),radius*1.14*cos(u)-.93*sin(3*u))+(dir<0?PI:0);
      const flick=.48*sin(10*t+i);
      pose(x,river.level(x)-.27-.13*sin(t*.9+i),z,yaw,.86+.18*(i%3),0,.1*cos(u));
      part(trout,0,0,0,.089,.111,.323,i%3?0xe68833:0xffe6be);
      part(trout,0,.076,.052,.072,.054,.184,i%3?0xffd376:0xab5132);
      part(trout,.034*sin(flick),0,-.231,.058,.068,.168,0xa54e2b,0,-flick*.4);
      part(tails,.077*sin(flick),0,-.34,1,1,1,0xc9793a,0,-flick);
      for(const s of [-1,1])part(trout,s*.057,.04,.205,.016,.018,.02,ink);
    }
    for(const s of [-1,1])for(const k of [-1,1]){
      const phase=t*3.1+s*1.71+k*.78,beat=sin(phase);
      const x=-36+s*.685+k*.143,z=pond.seatZ+.33+.465*sin(.13+beat*.55);
      const y=river.level(x)+.036;
      pose(x,y,z,0);
      const r=.18+.115*cos(phase);
      part(foam,0,0,0,r,r*.79,1,0xf4ffff,-PI/2);
      for(let j=0;j<7;j++){
        const f=(phase/TAU+1+j*.019)%1;
        if(f>.31)continue;
        const age=f/.31;
        pose(x+sin(j*3.71)*age*.23,y+(1.01+.25*sin(j))*age*(1-age),z+age*.34,0);
        part(sparkle,0,0,0,.049,.081,1,0xd1faff,0,atan2(camera.x-x,camera.z-z));
      }
    }
  }
  const butterfly=pool('Butterflies',panel([0,0,0, .8,0,.78, 1,0,.48,
      0,0,0, 1,0,.48,.78,0,-.04, 0,0,0, .78,0,-.04,.69,0,-.51,
      0,0,0, .69,0,-.51,.23,0,-.62]),64,wings.material);
  const motes=pool('Lantern moths',icosahedronGeo(),58,wings.material);
  function insects(t,camera,night){
    if(camera.x<entrance)return;
    for(let j=0;j<lanterns.length;j++){
      const [x,y,z]=lanterns[j];
      if(hypot(camera.x-x,camera.z-z)>16||!shore.inView(x,y,z,4))continue;
      if(night){
        for(let i=0;i<5;i++){
          const a=t*(1.9+i*.51)+i*3+j;
          if(sin(a*.17+i)<-.27)continue;
          const d=.27+.14*sin(a*1.62);
          pose(x+cos(a)*d,y+.19*sin(2.42*a)+.11*cos(a),z+sin(a)*d,a);
          part(motes,0,0,0,.011,.007,.023,i%2?0x3e2918:0xffecb2);
        }
        for(let i=0;i<6;i++){
          const u=t*.83+i*5.16+j*1.24;
          const pulse=smooth(sin(u*2.64)+.08)*smooth(sin(u*.31+j)+.45);
          if(pulse<.02)continue;
          const wx=x+2.55*sin(u*.48)+i*.73-2,wz=z+1.9*cos(u*.92)+sin(i*3);
          if(wx>8)continue;
          pose(wx,ground(wx,wz)+1.08+.43*cos(u*1.72),wz,atan2(camera.x-wx,camera.z-wz));
          part(sparkle,0,0,0,.184*pulse,.184*pulse,1,0x646421);
          part(sparkle,0,0,0,.066*pulse,.066*pulse,1,0xeaff75);
        }
      }else{
        const age=(t+17*j+4)%28;
        if(age>10)continue;
        const scale=smooth(age)*smooth(10-age);
        for(let i=0;i<=j%3;i++){
          const a=age*1.27+i*3.67;
          const wx=x+1.48*cos(a*.82)+.61*i,wz=z+sin(a*1.26);
          pose(wx,ground(wx,wz)+.92+.32*sin(a*2.24)+.066*cos(a*8),wz,-a,scale,.17,.22*sin(a));
          part(motes,0,0,0,.008,.008,.057,0x332427);
          for(const s of [-1,1]){
            const angle=(s<0?PI:0)+s*(.47+.71*sin(34*age+i));
            part(butterfly,0,0,0,.085,1,.082,0x33251e,0,0,angle);
            part(butterfly,0,.002,0,.069,1,.065,[0xffb133,0xffef94,0x89c5ef][i],0,0,angle);
          }
        }
      }
    }
  }
  // Distant soaring birds bank around the thermal before a steep dive.
  let thermal=null,nextCircle=8,landing=null,nextLanding=5;
  function highBirds(t,camera,night){
    if(t>=nextCircle){
      nextCircle=t+random(32,49);
      thermal={x:camera.x+random(-13,13),z:camera.z+random(-14,14),
        y:camera.y+random(25,34),start:t,count:Math.random()<.7?2:1};
    }
    if(!thermal || t-thermal.start>=28)return;
    for(let i=0;i<thermal.count;i++){
      const u=t-thermal.start,angle=u*.41+i*2.7;
      const down=smooth((u-14-i*2)/3.2)-smooth((u-18-i*2)/6);
      const x=thermal.x+cos(angle)*21+down*7,z=thermal.z+sin(angle)*23;
      const y=thermal.y+sin(u*.52)-down*14;
      if(!shore.inView(x,y,z,2.5))continue;
      const size=(1.34+.1*i)*smooth(u/2.5)*smooth((28-u)/2.4);
      woodlandBird('hawk',x,y,z,-angle,size,u,i,night);
    }
  }
  // Locations run along the front lip, allowing a pair to share one arrival.
  const roosts=[];
  for(const roof of tiledRoofs){
    roof.updateMatrixWorld(true);
    for(const u of [-2.4,-1.2,0,1.2,2.4]){
      const {x,y,z}=new T.Vector3(u,3.3,2.438).applyMatrix4(roof.matrixWorld);
      roosts.push({x,y,z,roof,angle:roof.rotation.y,u});
    }
  }
  for(const u of [-8.33,-5.7,-2.8,0,2.8,5.7,8.33])
    roosts.push({x:entrance+2.61,y:summit+5.73,z:centre-u,museum:true,angle:PI/2,u});

  // Sample the actual tile below each foot once, when an approach starts.
  // Keep the feet fixed and animate the neck separately from the legs.
  function roofHeightAt(roof,wx,wyTop,wz){
    const dx=wx-roof.position.x,dz=wz-roof.position.z;
    const ca=cos(roof.rotation.y),sa=sin(roof.rotation.y);
    const lx=(ca*dx-sa*dz)/roof.scale.x,lz=(sa*dx+ca*dz)/roof.scale.z;
    const pos=roof.geometry.attributes.position.array;
    const idx=roof.geometry.index.array;
    let best=-Infinity;
    for(let k=0;k<idx.length;k+=3){
      const ia=idx[k]*3,ib=idx[k+1]*3,ic=idx[k+2]*3;
      const ax=pos[ia],az=pos[ia+2];
      const v0x=pos[ic]-ax,v0z=pos[ic+2]-az;
      const v1x=pos[ib]-ax,v1z=pos[ib+2]-az;
      const den=v0x*v1z-v1x*v0z;
      if(abs(den)<1e-10)continue;
      const v2x=lx-ax,v2z=lz-az;
      const u=(v2x*v1z-v1x*v2z)/den;
      if(u<-1e-6||u>1+1e-6)continue;
      const v=(v0x*v2z-v2x*v0z)/den;
      if(v<-1e-6||u+v>1+1e-6)continue;
      const ay=pos[ia+1];
      const wy=roof.position.y+(ay+u*(pos[ic+1]-ay)+v*(pos[ib+1]-ay))*roof.scale.y;
      if(wy<=wyTop&&wy>best)best=wy;
    }
    return best===-Infinity?NaN:best;
  }
  function perch(site,offset,side,delay,size){
    const {angle,roof}=site;
    const x=site.x+offset*cos(angle),z=site.z-offset*sin(angle);
    const heading=angle+side*1.28;
    const feet=[-1,1].map(s=>{
      if(!roof)return site.y;
      const dx=s*.052*size;
      return roofHeightAt(roof,x+dx*cos(heading),site.y+1,z-dx*sin(heading));
    });
    if(!feet.every(Number.isFinite))return null;
    const y=max(...feet)+.24*size;
    return {x,y,z,side,heading,size,feet,delay};
  }
  function perchedBird(bird,u,night){
    const {x,y,z,heading,size,feet,side}=bird;
    const phase=u*2.7+side,bob=.016*sin(phase*2);
    const head=.55*sin(phase*.55)+.18*sin(phase*1.71);
    pose(x,y,z,heading,size);
    oval(0,0,0,.112,.129,.232,0x354962,-.22);
    oval(0,-.015,.082,.107,.116,.174,0xd4d7ca,-.25);
    oval(0,-.055,-.256,.08,.019,.17,0x18283a,-.25);
    const gold=0xcb8036;
    for(const s of [-1,1]){
      oval(s*.094,0,-.015,.042,.083,.167,0x6786a8,-.25);
      oval(s*.11,.012,-.056,.034,.023,.118,0xe7e6d3,-.25);
      const h=(feet[s<0?0:1]-y)/size,dx=.052*s;
      leg(dx,-.059,0,-.157,-.032,.021,0x895728);
      leg(dx,-.157,-.032,h+.012,0,.016,gold);
      oval(dx,h+.009,-.018,.016,.014,.042,gold);
      for(const toe of [-1,0,1])
        oval(dx+.016*toe,h+.008,.037,.011,.012,.048,gold,.04,toe*.42);
    }
    pose(x+sin(heading)*.156*size,y+(.155+bob)*size,z+cos(heading)*.156*size,heading+head,size,bob*6);
    oval(0,0,0,.10,.098,.107,night?0x7890a9:0x354c68);
    oval(0,-.008,.118,.028,.022,.072,0xe6a13d);
    for(const s of [-1,1])oval(s*.082,.017,.052,.016,.018,.019,ink);
  }
  // A single encounter at the coastal turn. The jay flies in from the
  // seaward side, settles on the timber cap, then heads towards the pass.
  const jay=perch(museumSign,-.56,-1,0,1.08);
  let approach=null,depart=null;
  function signBird(t,camera,night){
    if(depart!==null && t-depart>=2.2)return;
    const {x,y,z,heading,size}=jay;
    const distance=hypot(camera.x-x,camera.z-z);
    if(approach===null){
      if(distance>17 || camera.z<z)return;
      approach=t;
    }
    const age=t-approach;
    if(age<1.55){
      const f=1-age/1.55,d=f*(.34+.66*f);
      woodlandBird('jay',x+7.6*d,y+3.1*d+.23*sin(TAU*f),z+2.25*d,
        heading-.43*f,size*smooth(age/.23),age,0,night);
      return;
    }
    if(depart===null){
      if(age<3.25 || (distance>4.9 && distance<21)){
        perchedBird(jay,age,night);
        return;
      }
      depart=t;
    }
    const u=t-depart,f=u/2.2,d=f*(.45+.55*f);
    woodlandBird('jay',x-11*d,y+4.1*f+.69*sin(PI*f),z-3*d*d,
      heading-.57*f,size*smooth((2.2-u)/.3),u,1,night);
  }
  let lastRoost=null,nextTileLanding=0;
  function roofBirds(t,camera,night,view){
    if(camera.x<entrance)return;
    const atMuseum=camera.x< -68;
    if(landing){
      const dx=landing.x-camera.x,dz=landing.z-camera.z;
      const passed=dx*sin(view)+dz*cos(view)>3.5;
      if(passed || t-landing.start>17 || hypot(dx,dz)>29 || (atMuseum && !landing.museum)){
        if(passed && landing.museum)nextLanding=Math.min(nextLanding,t+random(1.7,3.8));
        landing=null;
      }
    }
    if(!landing && (t>=nextLanding || (atMuseum && !lastRoost?.museum))){
      let site,score=Infinity;
      for(const p of roosts){
        // Passing a shelter or visiting the museum cannot reset the tile timer.
        if(!p.museum && (atMuseum || t<nextTileLanding))continue;
        const dx=p.x-camera.x,dz=p.z-camera.z,dist=hypot(dx,dz);
        const facing=(-sin(view)*dx-cos(view)*dz)/max(.1,dist);
        if(dist>(p.museum?19:17) || dist<4 || facing<.55)continue;
        const repeated=lastRoost && lastRoost.u===p.u;
        const rank=abs(dist-11)*.65-facing*10+random(0,5)+(repeated?9:0);
        if(rank<score){score=rank;site=p}
      }
      if(!site){nextLanding=t+.42;return}
      lastRoost=site;
      const side=site.u===0?(Math.random()<.5?1:-1):-Math.sign(site.u);
      const size=site.museum?1.27:1.06;
      const first=perch(site,0,side,0,size);
      if(!first){nextLanding=t+1;return}
      const birds=[first];
      if(Math.random()<.36){
        const mate=perch(site,side*random(.83,1.04),-side,random(.72,1.54),size*.88);
        if(mate)birds.push(mate);
      }
      landing={x:site.x,z:site.z,museum:site.museum,start:t,birds};
      nextLanding=t+random(20,25);
      if(!site.museum)nextTileLanding=t+random(55,85);
    }
    if(!landing)return;
    for(const bird of landing.birds){
      const {x,y,z,side,heading,size,delay}=bird;
      const u=t-landing.start-delay,depart=14.45-delay*1.4;
      if(u<0 || u>depart+2.55)continue;
      if(u<2.35 || u>depart){
        const arriving=u<2.35;
        const f=arriving?1-u/2.35:(u-depart)/2.55;
        const d=f*(.32+.68*f),angle=heading-side*(arriving?2.36:.35);
        woodlandBird('jay',x+sin(angle)*d*10,y+3.45*d+.27*sin(f*PI),
          z+cos(angle)*d*10,angle+(arriving?PI:0),size*smooth((1-f)*4),u,1,night);
      }else perchedBird(bird,u,night);
    }
  }
  // Recycle a field of world-space drops around the eye. Each drop occupies
  // a fixed cell, so moving the camera doesn't drag the rain along with it.
  function drizzle(){
    const count=small?1650:3450;
    const positions=new Float32Array(count*6),ends=new Float32Array(count*2);
    const random=makeRng(814);
    for(let i=0;i<count;i++){
      const x=random(),y=random(),z=random();
      positions.set([x,y,z,x,y,z],i*6);ends[i*2+1]=1;
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    geo.setAttribute('endPoint',new T.BufferAttribute(ends,1));
    const roofs=pads.map(p=>new T.Vector4(p.x,p.z,p.ca,p.sa));
    const widths=pads.map(p=>2.64+p.spread);
    const material=new T.ShaderMaterial({
      depthWrite:false,transparent:true,
      uniforms:{widths:{value:widths},time:{value:0},strength:{value:0},roofs:{value:roofs},
        museum:{value:new T.Vector3(entrance,summit,centre)}},
      vertexShader:`
        uniform float time;
        uniform vec4 roofs[${roofs.length}];
        uniform float widths[${roofs.length}];
        uniform vec3 museum;
        attribute float endPoint;
        varying float alpha;
        bool sheltered(vec3 w){
          vec3 rel=w-museum;
          if(rel.x<2.72 && rel.x> -${galleryDepth+1.2} && abs(rel.z)<8.78 && rel.y<5.7)return true;
          if(abs(rel.x+${portraits.mid})<${portraits.half+.53} && rel.z< -7.5 &&
             rel.z> -${portraits.start+portraits.length+.53} && rel.y<4.2)return true;
          if(abs(w.x+36.)<5.84 && abs(w.z+99.78)<2.78)return true;
          if(w.y< -4. && abs(w.x-18.22)<2.78 && abs(w.z+30.)<5.84)return true;
          if(abs(w.x+49.06)<4.61 && abs(w.z+99.33)<3.64)return true;
          if(w.y< -4. && abs(w.x-18.22)<2.78 && abs(w.z+40.5)<4.11)return true;
          if(abs(w.z-13.5)<2. && w.x<12.2 && w.y<1.78)return true;
          if(abs(w.z-14.25)<2.75 && w.x<17.2 && w.y< -4.4)return true;
          if(abs(w.z-9.5)<2. && w.x<14.7 && w.y< -1.5)return true;
          for(int i=0;i<${roofs.length};i++){
            vec4 r=roofs[i];
            vec2 d=w.xz-r.xy;
            if(dot(d,d)>23.)continue;
            vec2 local=vec2(d.x*r.z-d.y*r.w,d.x*r.w+d.y*r.z);
            if(abs(local.x)<widths[i] && (i==6?abs(local.y)<2.35:abs(local.y-.81)<1.50))return true;
          }
          return false;
        }
        void main(){
          float speed=4.8+position.x*1.8;
          vec3 size=vec3(30.,14.,30.);
          vec3 p=position*size+time*vec3(.54,-speed,.13);
          p=mod(p-cameraPosition+size*.5,size)-size*.5;
          float d=length(p);
          alpha=smoothstep(.86,2.,d)*(1.-smoothstep(8.,15.,d))*(.62+.38*position.z);
          vec3 base=cameraPosition+p;
          if(alpha<.01 || sheltered(base)){
            alpha=0.;
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          vec3 world=base+vec3(-.011,.092+.066*position.y,-.003)*endPoint;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:`
        uniform float strength;
        varying float alpha;
        void main(){
          if(alpha<.01)discard;
          gl_FragColor=vec4(.76,.87,1.,alpha*strength);
          #include <colorspace_fragment>
        }`
    });
    const drops=new T.LineSegments(geo,material);
    drops.name='Summit drizzle';drops.frustumCulled=false;drops.visible=false;
    scene.add(drops);
    let started=null;
    return function rain(t,camera,night){
      if(started===null && camera.x<=entrance+23 && abs(camera.z-centre)<12)started=t;
      if(started===null)return 0;
      const age=t-started;
      drops.visible=true;
      material.uniforms.time.value=age*(reduced?.55:1);
      material.uniforms.strength.value=smooth(age/2.5)*(small?.56:.4)*(night?.76:1)*(reduced?.64:1);
      return smooth(age/2.5);
    };
  }
  // This clock starts only at beach level. A return visit finds the same
  // three seals resting, even if their detail was culled while away.
  let sealsAt=null;
  function seals(t,camera){
    if(sealsAt===null){
      if(camera.y> -5.8||camera.z> -55||camera.x<17)return;
      sealsAt=t;
    }
    const distance=hypot(camera.x-22,camera.z+63);
    if(distance>39)return;
    for(let i=0;i<3;i++){
      const u=t-sealsAt-i*1.35;
      if(u<=0)continue;
      const swim=smooth(u/4.7),crawl=smooth((u-3.1)/5.5);
      const pulse=sin(5*u+i),slow=.68*u+2.6*i;
      const x=33-5.22*swim-(3.47+(i%2)*1.12)*crawl+.114*pulse*crawl*(1-crawl)*4;
      const z=-61.94-i*1.36+.37*sin(u*2+i)*(1-crawl)+.087*sin(slow);
      const floor=sand(x,z),afloat=smooth((-floor-9.78)/.58);
      const size=i===2?.76:i===1?1.09:1;
      const stroke=(1-crawl)*swim;
      const bob=.19*pulse*stroke;
      const y=max(floor+.256*size,-10.29+.12*sin(3*u))-.73*(1-smooth(u/1.49));
      const look=.24*sin(slow*.68)+.17*stroke;
      const yaw=-1.52+.37*sin(i*3.8+1.3)*crawl+.14*sin(3*u)*stroke;
      const raise=.23*smooth((sin(slow)-.36)/.64)+.21*afloat+.13*stroke;
      const lift=.21*smooth((cos(.72*slow)-.48)/.52);
      const coat=[0x797976,0x535658,0x978c7a][i],belly=0xc6b69f,flipper=0x393e40;
      pose(x,y,z,yaw,size,-bob,.041*sin(slow));
      if(!afloat&&crawl>.64)part(shadows,0,-.224,0,1.35,2.52,1,0x271e16,-PI/2);
      oval(0,0,.03,.35,.291,.713,coat);
      oval(0,-.065,.307,.309,.235,.421,belly);
      oval(0,.01+lift*.36,-.48,.232,.199,.46,coat,lift*.93);
      oval(0,.113+raise*.55,.513,.249,.232,.316+raise*.31,coat,-.27-raise);
      for(const s of [-1,1]){
        oval(s*.321,-.145,.237,.105,.061,.274,flipper,.16,s*(.63+.32*bob));
        oval(s*.108,lift,-.942,.089,.056,.25,flipper,lift*1.7,-s*.3);
        if(distance<18)for(let k=0;k<4;k++)
          oval(s*(.154+.018*(k%2)),.232-.022*(k%2),.284-.166*k,.036,.027,.049,flipper,0,s*.29);
      }
      pose(x+sin(yaw)*.733*size,y+(.213+raise+.71*bob)*size,z+cos(yaw)*.733*size,yaw+look,size,-.32*raise);
      oval(0,0,0,.203,.18,.216,coat);
      for(const s of [-1,1]){
        oval(.105*s,.026,.162,.026,.031,.023,0x151617);
        oval(.061*s,-.045,.185,.082,.061,.08,belly);
        if(distance<15){
          oval(.109*s,.037,.181,.009,.009,.008,0xfffcf4);
          for(let k=-1;k<=1;k++)oval(s*.135,-.045+.023*k,.233,.091,.004,.004,0xe3dbc8,0,s*.29,s*.13*k);
        }
      }
      oval(0,-.011,.252,.045,.029,.026,0x231e21);
    }
  }
  const rain=drizzle();
  return function update(t,camera,night,yaw=0){
    begin();
    if(camera.x> -40)seabirds(t,camera,night);
    shoreBirds(t,camera,night);
    woodlandBirds(t,camera,night,yaw);
    highBirds(t,camera,night);
    signBird(t,camera,night);
    roofBirds(t,camera,night,yaw);
    insects(t,camera,night);
    pondLife(t,camera);
    encounters(t,camera);
    surfaceWhale(t,camera);
    dolphins(t,camera);
    seals(t,camera);
    const rainLevel=rain(t,camera,night);
    finish();
    return rainLevel;
  };
}
