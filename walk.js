import * as T from 'three';
import {approachHeight,beachFloor,buildBeach,caveFloor,oceanGrid,spur,surf} from './beach.js';
import firImage from './fir.webp';
import {icosahedronGeo,loadImage,makeInstances,ringGeo,windowWallGeo} from './instances.js';
import {clamp, makeRng, sampleGrid, smooth} from './math.js';
import {isHeadlandNight} from './daylight.js';
import {makeNature} from './nature.js';
import {makeRiver} from './river.js';
import {makeVisitors} from './visitors.js';
import {makePaintings} from './paintings.js';
import {paintingViewer} from './viewer.js';
import {makeSoundscape} from './sound.js';

// A single scene is created only after the visitor opts in.
export async function enterWalk(canvas, gl, touch, fail, audioContext, reveal) {
  let alive = true;
  const renderer = new T.WebGLRenderer({canvas, context:gl, antialias:false});
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(68,1,.05,480);
  const paintings=makePaintings(scene);
  // Decode the foliage and starting exhibition sheet while the scene builds.
  const coastReady=paintings.preload('coast');
  const firReady=loadImage(firImage).catch(()=>null);
  const small = touch || innerWidth < 760 || navigator.hardwareConcurrency <= 4;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const {sin,cos,abs,min,max,sqrt,PI,hypot} = Math, TAU=2*PI;
  let seed=21725;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const range=(a,b)=>a+rand()*(b-a), pick=a=>a[Math.floor(rand()*a.length)];
  const rgb=c=>new T.Color(c);
  const nightMix={value:0}, sunDir=new T.Vector3(), haze=rgb(0), topColor=rgb(0);
  const light=new T.DirectionalLight(), ambient=new T.HemisphereLight();
  scene.add(light,light.target,ambient);
  const fog=new T.FogExp2(0xffc583,.011);
  scene.fog=fog;
  scene.background=haze;
  const nightObjects=new T.Group();
  scene.add(nightObjects);
  const lanterns=[],perches=[];
  const dayNight=document.getElementById('day-night');
  dayNight.hidden=!touch;
  let night,manual=false,checkAt=0,viewDirty=true;
  function setNight(on) {
    if(on===night)return;
    night=on;viewDirty=true;
    if(touch){
      dayNight.classList.toggle('night',on);
      dayNight.querySelector('span').textContent=on?'Day':'Night';
      dayNight.setAttribute('aria-label',on?'Switch to day':'Switch to night');
    }
    nightObjects.visible=on;
    nightMix.value=on?1:0;
    for(const {colors,lit} of groundTiles){
      for(const [index,r,g,b,glow] of lit){
        const k=on?glow:0;
        colors.setXYZ(index,r*(1+6*k),g*(1+2.55*k),b*(1+.58*k));
      }
      if(lit.length)colors.needsUpdate=true;
    }
    haze.setHex(on?0x353657:0xffc583);
    scene.fog.color.copy(haze);
    topColor.setHex(on?0x070b28:0x425574);
    sunDir.set(on?.15:.55,on?.49:.16,-1).normalize();
    light.color.setHex(on?0x9cafff:0xffba70);light.intensity=on?1.05:3.5;
    ambient.color.setHex(on?0x929be8:0xffe1c0);
    ambient.groundColor.setHex(on?0x75607d:0xb39c84);ambient.intensity=on?.82:1.42;
    leaves.color.setHex(on?0x535575:0xffffff);
    flat.color.setHex(on?0xe4c6a2:0xffffff);
    wallLight.opacity=on?.63:.36;
    bulbs.color.setHex(on?0xffba67:0xfff3d9);
    ceiling.color.setHex(on?0x9b622f:0xfff4da);
    petals.color.setHex(on?0x59536f:0xffffff);
    flowers.color.setHex(on?0x424266:0xffffff);
    mountainMat.color.setHex(on?0x9195ce:0xffffff);
    clay.emissive.setHex(on?0x080404:0x492219);
    light.position.copy(sunDir).multiplyScalar(90).add(light.target.position);
    const slot=on?1:0;
    if(!skyCache[slot]){
      const rt=new T.WebGLCubeRenderTarget(small?512:1024);
      rt.texture.colorSpace=T.SRGBColorSpace;
      new T.CubeCamera(1,500,rt).update(renderer,skyScene);
      skyCache[slot]=rt;
    }
    scene.background=skyCache[slot].texture;
    renderer.shadowMap.needsUpdate=true;
  }
  if(!small){
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    light.castShadow=true;
    Object.assign(light.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:185});
    light.shadow.mapSize.set(1536,1536);
    light.shadow.normalBias=.035;
    light.shadow.bias=-.00032;
  }
  const clock={value:0}, obstacles=[], pads=[];
  const solid = new T.MeshLambertMaterial();
  const flat = new T.MeshBasicMaterial();
  const boxGeo=new T.BoxGeometry(), ballGeo=icosahedronGeo();
  const cylinderGeo=new T.CylinderGeometry(1,1,1,16), coneGeo=new T.CylinderGeometry(0,1,1,9);
  const quad=new T.PlaneGeometry(), batch=new Map(), dummy=new T.Object3D(), _c=new T.Color(), _c2=new T.Color();
  /** @type {T.Material} */
  const style=solid;
  const bulbs=new T.MeshBasicMaterial(), flowers=new T.MeshBasicMaterial();
  const petals=new T.MeshBasicMaterial(),ceiling=new T.MeshBasicMaterial();
  const lamplight=new T.MeshBasicMaterial({map:null,transparent:true,opacity:.66,blending:T.AdditiveBlending,depthWrite:false});
  // Collect static objects by geometry and material so forests and buildings
  // cost just a handful of draw calls.
  function part(geometry,material,x,y,z,w,h,d,color,ry=0,rx=0,rz=0){
    const key=geometry.id+':'+material.id;
    let entry=batch.get(key);
    if(!entry){entry={geometry,material,matrices:[],colors:[]};batch.set(key,entry)}
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();
    const e=dummy.matrix.elements;
    for(let k=0;k<16;k++)entry.matrices.push(e[k]);
    if(typeof color==='number')_c.setHex(color);else _c.copy(color);
    entry.colors.push(_c.r,_c.g,_c.b);
  }
  function box(x,y,z,w,h,d,c,a=0,mat=style,rx=0,rz=0){part(boxGeo,mat,x,y,z,w,h,d,c,a,rx,rz)}
  function oval(x,y,z,w,h,d,c,mat=style,ry=0,rz=0){part(ballGeo,mat,x,y,z,w,h,d,c,ry,0,rz)}
  function tube(x,y,z,r,h,c,mat=style){part(cylinderGeo,mat,x,y,z,r,h,r,c)}
  function mesh(geo,mat,parent=scene){const m=new T.Mesh(geo,mat);parent.add(m);return m}
  function flush(){
    for(const {geometry,material,matrices,colors} of batch.values()){
      const m=new T.InstancedMesh(geometry,material,colors.length/3);
      m.instanceMatrix.array.set(matrices);
      m.setColorAt(0,_c);
      m.instanceColor.array.set(colors);
      m.castShadow=m.receiveShadow=material===leaves || (!material.isMeshBasicMaterial && !material.transparent);
      (material===lamplight || material===bloom?nightObjects:scene).add(m);
    }
    batch.clear();
  }
  function texture(size,paint){
    const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d'),size);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
  }
  const fade=texture(64,(c,s)=>{
    const g=c.createRadialGradient(32,32,1,32,32,32);
    g.addColorStop(0,'#fff');g.addColorStop(.45,'#ffffff8c');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,s,s);
  });
  const wallLight=new T.MeshBasicMaterial({map:fade,transparent:true,opacity:.42,
    blending:T.AdditiveBlending,depthWrite:false});
  const soft=new T.MeshBasicMaterial({map:fade,transparent:true,opacity:.56,depthWrite:false});
  function shadow(x,y,z,w,d,a=0,c=0x1c1513){
    part(quad,soft,x,y+.015,z,w,d,1,c,a,-PI/2);
  }
  const grain=texture(256,(ctx,s)=>{
    const pixels=ctx.createImageData(s,s);
    for(let i=0;i<pixels.data.length;i+=4){
      const k=range(176,255);
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=k;
      pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    for(let i=0;i<1800;i++){
      ctx.fillStyle=pick(['#3c220b20','#ffedb431','#5232201c']);
      ctx.fillRect(rand()*s,rand()*s,range(1,6),range(1,3));
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.anisotropy=small?1:4;
  const noiseGLSL=`
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float noise(vec2 p){
      vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
    }
    float fb(vec2 p){ return .55*noise(p)+.28*noise(p*2.13)+.12*noise(p*4.29)+.05*noise(p*8.01); }
  `;
  const skyGeo=new T.SphereGeometry(100,32,20);
  const skyMat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{topColor:{value:topColor},horizon:{value:haze},dark:nightMix,sun:{value:sunDir}},
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;uniform vec3 topColor,horizon,sun;uniform float dark;
      ${noiseGLSL}
      void main(){
       vec3 d=normalize(v);float h=max(.001,d.y);
       vec3 col=mix(horizon,topColor,1.-exp(-h*3.6));
       float a=length(d-sun);
       if(h>.01){
         vec2 p=d.xz/(h+.08);
         float cloud=smoothstep(.47,.71,fb(p*vec2(1.6,3.8)+2.*fb(p)));
         col=mix(col,mix(vec3(1.,.51,.27),vec3(.069,.048,.126),dark),cloud*smoothstep(.01,.21,h)*.79);
       }
       col+=mix(vec3(1.,.64,.29),vec3(.36,.43,.78),dark)*(.44*exp(-a*4.)+.58*exp(-a*19.));
       col=mix(col,vec3(1.,.98,.85),1.-smoothstep(.030,.032,a));
       if(dark>.5 && h>.085){
         vec2 star=vec2(atan(d.z,d.x),asin(d.y))*93.;
         float b=hash(floor(star));
         col+=smoothstep(.085,.29,h)*step(.98,b)*(.45+.85*fract(b*338.))* (1.-smoothstep(.04,.21,length(fract(star)-.5)));
       }
       gl_FragColor=vec4(col,1.);
       #include <colorspace_fragment>
      }`
  });
  const skyScene=new T.Scene();
  skyScene.add(new T.Mesh(skyGeo,skyMat));
  /** @type {(T.WebGLCubeRenderTarget | null)[]} */
  const skyCache=[null,null];
  const breaker={value:new T.Vector4()};
  function water(){
    const geo=oceanGrid(small);
    mesh(geo,new T.ShaderMaterial({
      uniforms:{breaker,time:clock,sun:{value:sunDir},haze:{value:haze},dark:nightMix},
      vertexShader:`uniform vec4 breaker;uniform float time;varying vec3 v;varying float swell;
       void main(){
        v=position;
        float f=v.x*1.03+time*1.32+.54*sin(v.z*.47+time*.36);
        float q=(v.x-breaker.x-.007*(v.z+28.)*(v.z+28.))/2.21;
        float gain=breaker.y*(1.-smoothstep(7.,16.,abs(v.z+28.)));
        swell=gain/(1.+q*q*2.);
        v.y+=1.62*swell+(1.-.76*gain)*.34*(sin(f)+.38*sin(2.*f)+.21*cos(v.z*.91+time)+.18*sin(v.x*2.7+v.z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
       }`,
      fragmentShader:`uniform vec4 breaker;varying float swell;uniform float time;uniform vec3 sun,haze;uniform float dark;varying vec3 v;
       ${noiseGLSL}
       void main(){
        vec2 p=v.xz;float dist=distance(cameraPosition,v);
        vec3 c=haze;
        if(dist<148.){
          vec3 eye=normalize(cameraPosition-v);
          float rip=fb(p*vec2(2.4,4.)+vec2(time*.67,time*.24));
          float f=p.x*1.03+time*1.32+.54*sin(p.y*.47+time*.36)+rip*.65;
          float slope=cos(f)+.76*cos(f*2.)-swell*clamp(p.x-breaker.x,-1.,1.)*3.;
          vec3 n=normalize(vec3(-slope*.14+(rip-.5)*.51,1.,.26*(noise(p*6.+time)-.5)));
          vec3 refl=reflect(-eye,n);
          float fr=pow(1.-clamp(dot(n,eye),0.,1.),3.);
          c=mix(vec3(.042,.19,.23),vec3(.006,.013,.046),dark);
          c=mix(c,haze,.08+fr*.61);
          float spec=max(0.,dot(refl,sun));
          c+=mix(vec3(1.,.87,.58),vec3(.23,.29,.47),dark)*(pow(spec,220.)*3.+pow(spec,18.)*.2);
          
          if(p.x<52. && p.y<27. && p.y> -67.){
            float shore=25.7+1.12*sin(.21*p.y)+.77*sin(.43*p.y)+2.8*smoothstep(49.,59.,-p.y)-1.1*smoothstep(57.,67.,-p.y);
            float wash=1.-smoothstep(.2,1.7,abs(p.x-shore+.58*sin(time*1.32+p.y*.41)));
            float froth=smoothstep(.66,1.01,swell+.28*(rip-.5));
            vec2 wake=p-breaker.zw;
            float foam=max(wash*smoothstep(.2,.72,rip),froth);
            foam+=breaker.y*(1.-smoothstep(.14,1.04,length(wake)))*rip;
            c=mix(c,vec3(.02,.42,.41),swell*.44*(1.-.9*dark));
            c=mix(c,mix(vec3(.94,.94,.85),vec3(.21,.26,.38),dark),min(.96,foam));
          }
          // Impact foam follows the moving ocean surface beneath the falls.
          vec2 spray=(p-vec2(16.2,-70.25))*vec2(.88,1.);
          if(dot(spray,spray)<49.){
            float radius=length(spray)+1.2*(rip-.5);
            float froth=1.-smoothstep(1.7,5.6,radius);
            float ring=sin(7.*radius-3.7*time);
            c=mix(c,mix(vec3(.86,.95,.97),vec3(.11,.16,.29),dark),
                  clamp(froth*(.5+.7*rip+.2*ring),0.,1.));
          }
          c=mix(c,haze,smoothstep(32.,148.,dist));
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
       }`
    }));
  }
  water();

  // Coordinates progress north down the headland, through a 10 m bend,
  // then west up the pass. The same centre line guides bikes and ground paint.
  const summit=14, entrance=-87, centre=-66;
  const galleryBays=7,galleryDepth=7*galleryBays;
  const portraits={mid:galleryDepth/2,start:7.9,length:27,half:1.6};
  function inWing(x,z,margin){
    const {mid,start,length,half}=portraits;
    return abs(entrance-x-mid)<half+margin && z>=centre+start-1 && z<centre+start+length+margin;
  }
  const path=z=>(3.35*sin(.15*z)+1.2*sin(.33*z))*smooth((z+56)/12);
  const ridge=x=>centre+2.6*sin(.175*(x+10))*smooth((-x-10)/10)*smooth((x+74)/14);
  const edge=z=>{
    const lip=smooth((abs(z+70.3)-2.38)/3.3);
    const shelf=7.6*smooth((z+65.2)/4.3)*smooth((-z-52)/8);
    const rim=12+smooth((abs(z-11.5)-10)/3)*lip*(1.6*sin(.25*z)+.8*sin(z))+shelf;
    // Recess the cliff behind both tiled beach roofs, easing into the natural rim.
    const recess=smooth((z+49)/4)*smooth((-z-20)/4);
    return rim-recess*max(0,rim-13);
  };
  const river=makeRiver({scene,small,clock,nightMix,fade,edge});
  function trailDistance(x,z){
    if(x<=-10)return abs(z-ridge(x));
    if(z>=-56)return abs(x-path(z));
    return abs(hypot(x+10,z+56)-10);
  }
  function baseHeight(x,z){
    const t=clamp((-x-8)/67),hill=smooth(t);
    const field=1.12*sin(.145*z)+.42*cos(x*.3+z*.12)+.28*sin(.5*x-.26*z);
    const distance=abs(z-centre);
    return summit*hill + field*(1-smooth(t*1.35))+
      sin(t*PI)*(.44*sin(x*.32)+.28*cos(z*.55))+
      smooth((-x-9)/20)*max(0,distance-11)*.255 + max(0,-x-139)*.28
      -max(0,x-edge(z))*4.3;
  }
  function ground(x,z){
    let h=river.contour(x,z,baseHeight(x,z));
    // Ease the rising headwater bank down at the rear glass corner.
    if(x<entrance && abs(z-centre)<10.5){
      const blend=1-smooth((abs(z-centre)-8.55)/1.95);
      h+=blend*(min(h,summit)-h);
    }
    // Grade the courtyard down to the wing and preserve the wooded slope
    // above it. This keeps the low windows in sight from the approach.
    if(z>centre+7){
      const offset=entrance-x-portraits.mid;
      const side=smooth((abs(offset)-portraits.half-1.6)/(offset<0?15:5));
      const end=smooth((z-centre-portraits.start-portraits.length-.8)/4);
      h+=(summit-h)*(1-side)*(1-end)*smooth((z-centre-7)/.8);
    }
    if(pads.length && x>=padMinX && x<=padMaxX && z>=padMinZ && z<=padMaxZ)for(const p of pads){
      let dx=x-p.x,dz=z-p.z;
      if(abs(dx)>p.reach||abs(dz)>p.reach)continue;
      let u=dx*p.ca-dz*p.sa,v=dx*p.sa+dz*p.ca;
      // Level the ground a little beyond each corner so even the coarser
      // phone terrain meets the entire perimeter of the timber floor.
      const k=smooth(max(abs(u)-3.08-p.spread,abs(v-(p.bench?0:.77))-(p.bench?2.61:1.8+p.inset))/1.65);
      const bankBlend=z< -69?smooth((river.bank(x,z)-1.48)/1.03):1;
      const blend=(1-k)*smooth((trailDistance(x,z)-1.03)/1.19)*bankBlend;
      h=p.y*blend+h*(1-blend);
    }
    return x<=12?approachHeight(x,z,h):h;
  }
  const route=[];
  for(let z=20;z>=-56;z--)route.push([path(z),z]);
  for(let i=1;i<=16;i++)route.push([-10+10*cos(i*PI/32),-56-10*sin(i*PI/32)]);
  for(let x=-11;x>=-74;x--)route.push([x,ridge(x)]);
  const mountainMat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true});
  // Two distant snow ranges. A low saddle keeps the sun visible over the sea.
  for(let k=0;k<2;k++){
    const g=new T.PlaneGeometry(1,1,245,21),p=g.attributes.position,cols=[];
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*PI*1.25+.48,t=p.getY(i)+.5;
      const r=122+50*k+32*t+6*sin(15*a)+3*cos(40*a)+range(-1,1);
      const shape=1+.22*cos(a*8+3*k)+.17*sin(17*a)+.055*sin(92*a)+.16*cos(25*a);
      const cut=smooth((a+.42)/1.45);
      const y=-13+t*(13+(83+20*k)*shape)*cut+rand();
      p.setXYZ(i,-62-r*sin(a),y,-60-r*cos(a));
      const snow=y>max(29,55+9*k+5*sin(37*a)+range(-7,7));
      _c.setHex(snow?0xd9e6ff:k?0x707792:0x404966);
      cols.push(_c.r,_c.g,_c.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.computeVertexNormals();
    mesh(g,mountainMat);
  }
  const groundTiles=[],trailRim=[];
  let lastTile=null;
  // Sample the same diagonal used by PlaneGeometry, including its coarser
  // mobile tessellation. The continuous height function rounds off the lip.
  function surfaceAt(x,z){
    if(lastTile){
      const u=(x-lastTile.x0)*lastTile.invDx,v=(z-lastTile.z0)*lastTile.invDz;
      if(u>=0 && v>=0 && u<lastTile.cols && v<lastTile.rows)return sampleGrid(lastTile.p,lastTile.cols,u,v);
    }
    for(const tile of groundTiles){
      const u=(x-tile.x0)*tile.invDx,v=(z-tile.z0)*tile.invDz;
      if(u<0 || v<0 || u>=tile.cols || v>=tile.rows)continue;
      lastTile=tile;
      return sampleGrid(tile.p,tile.cols,u,v);
    }
    return ground(x,z);
  }
  function terrain(){
    const material=new T.MeshLambertMaterial({map:grain,vertexColors:true});
    const tint=new T.Color(),sand=rgb(0xd7ae7e),stone=rgb(0x86755b);
    const upland=rgb(0x8c8549),coast=rgb(0x938449);
    // Fine ground only where walkers can go. The large outer slopes are coarse.
    for(const [x0,x1,z0,z1,step] of [
      [-20,22,-92,26,small?.83:.55],[-140,-20,-92,-40,small?.85:.6],
      [-140,-20,-40,26,2],[-190,-140,-125,45,3],
      [-140,22,-125,-92,2],[-140,22,26,45,2],
      [-59,-22,-111,-91,small?.62:.42]
    ]){
      // Overlap tile boundaries so the sky doesn't show through behind the deer
      // where the finer trail mesh meets the lower-resolution forest floor.
      const terrainSeed=seed;
      const g=new T.PlaneGeometry(x1-x0+.45,z1-z0+.45,Math.ceil((x1-x0)/step),Math.ceil((z1-z0)/step));
      g.rotateX(-PI/2);g.translate((x0+x1)/2,0,(z0+z1)/2);
      const p=g.attributes.position,cols=new T.BufferAttribute(new Float32Array(p.count*3),3);
      const {widthSegments:columns,heightSegments:rows,width,height}=g.parameters;
      const dx=width/columns,dz=height/rows;
      const rim=Math.floor((12-p.getX(0))/dx);
      const coastal=x0===-20;
      const startRow=Math.round((2.7-p.getZ(0))/dz),endRow=Math.round((20.3-p.getZ(0))/dz);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),d=min(trailDistance(x,z),spur(x,z),river.path(x,z)+.37)+.13*sin(5*x+2*z)+range(-.16,.16);
        const inside=(x<entrance+.2&&abs(z-centre)<8.25)||inWing(x,z,.65);
        const lower=z1===-92 && x> -59 && x< -22 && z> -111;
        p.setY(i,ground(x,z)-(inside?.12:lower?1.6:0));
        if(coastal&&z>1.5&&z<21.5){
          const col=i%(columns+1);
          if(col===rim || col===rim+1){
            const row=Math.floor(i/(columns+1));
            const v=row===startRow?2.7:row===endRow?20.3:z;
            p.setXYZ(i,11.75,col===rim?ground(12,v):-10.6,v);
            if(col===rim&&row>=startRow&&row<=endRow)
              trailRim.push([p.getX(i),p.getY(i),p.getZ(i)]);
          }
          if(col>rim+1)p.setY(i,min(-10.6,p.getY(i)));
        }
        g.attributes.uv.setXY(i,(p.getX(i)+min(0,p.getY(i)+1))/4,p.getZ(i)/4);
        const c=tint.copy(sand).lerp(x< -12?upland:coast,smooth((d-1.08)/.95));
        if(z< -65)c.lerp(stone,1-smooth((river.bank(x,z)-.1)/1.35));
        if(x>edge(z)||p.getY(i)< -8)c.setHex(0x51483e);
        c.multiplyScalar(.94+.095*sin(x*.54+z*.62)+.06*cos(x*2+z*.51)+range(-.06,.08));
        cols.setXYZ(i,c.r,c.g,c.b);
      }
      if(coastal){
        // Cut only the vertical strip behind the cave mouths. Folding the
        // surface inland would overlap the trail and expose the tree roots.
        const index=g.index.array;
        let n=0;
        for(let j=0;j<rows;j++){
          const z=p.getZ(j*(columns+1));
          for(let col=0;col<columns;col++){
            if(col===rim&&z<17.5&&z+dz>6.4)continue;
            const start=6*(j*columns+col);
            for(let k=0;k<6;k++)index[n++]=index[start+k];
          }
        }
        g.setIndex(new T.BufferAttribute(index.subarray(0,n),1));
      }
      g.setAttribute('color',cols);g.computeVertexNormals();
      // Bake each lantern into the actual ground vertices. Only update their
      // colours when lighting changes, with no extra draw calls or light planes.
      const colors=g.attributes.color,lit=[],normal=g.attributes.normal;
      for(const [x,y,z] of lanterns){
        const u=(x-p.getX(0))/dx,v=(z-p.getZ(0))/dz;
        for(let j=max(0,Math.ceil(v-3/dz));j<=min(rows,v+3/dz);j++){
          for(let i=max(0,Math.ceil(u-3/dx));i<=min(columns,u+3/dx);i++){
            const n=j*(columns+1)+i;
            const a=x-p.getX(n),b=y-p.getY(n),c=z-p.getZ(n),d=hypot(a,b,c);
            if(d>=3)continue;
            const facing=max(0,(a*normal.getX(n)+b*normal.getY(n)+c*normal.getZ(n))/d);
            const glow=facing*smooth((3-d)/2);
            lit.push([n,colors.getX(n),colors.getY(n),colors.getZ(n),glow]);
          }
        }
      }
      groundTiles.push({p,cols:columns,rows,x0:p.getX(0),z0:p.getZ(0),invDx:1/dx,invDz:1/dz,colors,lit});
      const tile=mesh(g,material);
      tile.name='Terrain';tile.receiveShadow=true;
      if(z1===-91){groundTiles.unshift(groundTiles.pop());seed=terrainSeed}
    }
  }
  const leaves=new T.MeshBasicMaterial({alphaTest:.46,side:T.DoubleSide,visible:false});
  function setFir(img){
    if(!img || !alive || leaves.map)return;
    const map=new T.Texture(img);
    map.colorSpace=T.SRGBColorSpace;
    map.needsUpdate=true;
    leaves.map=map;
    leaves.visible=true;
    leaves.needsUpdate=true;
    renderer.shadowMap.needsUpdate=true;
  }
  function nearDoubleDeck(x,z,margin){
    return pads.some(p=>{
      if(!p.spread)return false;
      const dx=x-p.x,dz=z-p.z;
      return abs(dx*p.ca-dz*p.sa)<2.47+p.spread+margin &&
        abs(dx*p.sa+dz*p.ca-1.01)<1.43+margin;
    });
  }
  function grove(){
    // Cover on the far side of the rabbit crossing, on both detail levels.
    const burrowY=surfaceAt(-6.35,-24.4);
    tube(-6.35,burrowY+2.6,-24.4,.345,5.6,0x513927);
    for(let i=0;i<3;i++)part(quad,leaves,-6.35,burrowY+5.25,-24.4,6.6,10.6,1,0xffe6c6,i*PI/3);
    obstacles.push([-6.35,-24.4,.35,.35,0]);
    shadow(-6.35,burrowY,-24.4,2.4,2.4);
    perches.push({x:-6.35,y:burrowY+4.4,z:-24.4});
    // Keep tree-to-tree routes at both ends, even in the sparse mobile grove.
    for(const [x,z,h] of [[-8.3,7,10],[-9.8,-7,11],[6.4,17,9],
        [-11,-19,10],[-8,-70.9,10],[-12,-58,10],[-23,-73,12],
        [-71,-72,9],[-74,-55,10],[-84,-54,12],[-91,-55,10],[-77,-87,11],[-87,-89,13],[-25,-93,11],[-54,-103,11],[-54,-94,13],
        [-68,-76,11],[-70,-77,14],[-71.3,-75.5,12],[-35,-43,14],[-37,-39,12],[-40,-41,14],[-21,-38,11],[-22,-42,14],[-24,-39,12],[-26,-43,12],[-28,-41,10]]){
      const y=surfaceAt(x,z);
      part(coneGeo,solid,x,y+h*.42,z,.22,h*.89,.22,0x513927);
      for(let j=0;j<3;j++)part(quad,leaves,x,y+h*.49,z,h*.67,h,1,0xffe6c6,j*PI/3);
      perches.push({x,y:y+h*.42,z});
      obstacles.push([x,z,.24,.24,0]);
      shadow(x,y,z,2.1,2.1);
    }
    for(let i=0;i<(small?560:930);i++){
      const x=range(-143,12),z=range(-103,29),d=trailDistance(x,z);
      if(d<3.6 || x>edge(z)-.7 || (x< -70 && x> -140 && abs(z-centre)<14))continue;
      if(z>-14 && z<14 && x>-7)continue;
      if(pads.some(p=>(x-p.x)**2+(z-p.z)**2<(4.4+p.spread)**2))continue;
      let h=range(6,16),a=rand()*PI,r=h*.013,y=ground(x,z);
      if(x< -13&&d>15 && x> -75)h*=.76;
      if(x< -13 && x> -68 && d<8)h*=.72;
      const tint=_c2.setHex(0xffe6c6).multiplyScalar(range(.57,1.15));
      // Keep trunks clear of the two game trails beyond the walking boundary.
      const viewGap=x>entrance-portraits.mid&&x<entrance+2 &&
        z>centre+10&&z<centre+portraits.start+portraits.length-2;
      if(inWing(x,z,5.1) || viewGap || river.reserved(x,z) || (x>6 && z< -52) || (x< -6.5 && abs(z+51)<4))continue;
      if((abs(x+16)<1.9 && z< -12 && z> -55) ||
         (abs(z+81.5)<1.9 && x< -13 && x> -72))continue;
      part(coneGeo,solid,x,y+h*.42,z,r*1.5,h*.89,r*1.5,0x513927);
      if(d<16 && x>-83)perches.push({x,y:y+h*.48,z});
      const count=d<12&&!small?3:2;
      for(let j=0;j<count;j++)part(quad,leaves,x,y+h*.49,z,h*.67,h,1,tint,a+j*PI/count);
      if(d<17){obstacles.push([x,z,r+.1,r+.1,0]);shadow(x,y,z,2.1,2.1)}
    }
    const blades=[],colors=[];
    for(let i=0;i<(small?3100:6300);i++){
      const [u,v]=pick(route),x=u+range(-13,13),z=v+range(-13,13);
      const d=trailDistance(x,z);
      if(d<1.7 || x>edge(z) || x< -73 || pads.some(p=>(x-p.x)**2+(z-p.z)**2<(3.35+p.spread)**2))continue;
      const y=surfaceAt(x,z);
      if(d>3 && rand()<(x< -14?.089:.032)){
        const r=range(.14,x< -14?.96:.44),rock=pick([0x675a4b,0x8c8275,0x545353]),angle=rand()*5;
        // Keep the deer trail into the upper forest clear of boulders.
        if(!nearDoubleDeck(x,z,r*1.35+.3) && spur(x,z)>1.9 && !river.reserved(x,z) && (z> -67 || abs(x+62.3)>r+.65) && !(x< -5 && abs(z+51)<4)){
          oval(x,y,z,r,r*.79,r*1.3,rock,style,angle);
          if(r>.5)obstacles.push([x,z,r*.7,r*.95,0]);
        }
      }
      const reserved=river.reserved(x,z) || (x< -5 && abs(z+51)<4);
      const skipGrass=reserved || spur(x,z)<1.9 || nearDoubleDeck(x,z,.44);
      const h=range(.08,.47),c=_c.setHex(pick([0xbc9b52,0xa7a652,0x84903f,0x6f7636]));
      for(let j=0;j<5;j++){
        const x0=x+range(-.18,.18),z0=z+range(-.16,.16),a=rand()*PI,w=range(.015,.043);
        const height=h*range(.44,1.22);
        if(skipGrass)continue;
        const left=x0-w*cos(a),right=x0+w*cos(a),back=z0-w*sin(a),front=z0+w*sin(a);
        const tipX=x0+h*.29,tipZ=z0+h*.1;
        if(x0>edge(z0)-1.05 || tipX>edge(tipZ)-1)continue;
        const y0=surfaceAt(x0,z0);
        // Avoid the steep triangles that run down the cliff face.
        if(abs(y0-ground(x0,z0))>.12 || y0-surfaceAt(tipX,tipZ)>.16)continue;
        blades.push(left,surfaceAt(left,back)-.035,back,
                    right,surfaceAt(right,front)-.035,front,tipX,y0+height,tipZ);
        colors.push(c.r*.33,c.g*.33,c.b*.33,c.r*.5,c.g*.5,c.b*.5,c.r,c.g,c.b);
      }
      if(rand()<.13){
        const bloom=pick([0xffbc38,0xff7840,0xffedcd]);
        if(reserved)continue;
        if(x>edge(z)-1.25 || abs(y-ground(x,z))>.12)continue;
        blades.push(x-.018,surfaceAt(x-.018,z)-.035,z,x+.018,surfaceAt(x+.018,z)-.035,z,x+.06,y+h*.82,z);
        colors.push(.06,.08,.02,.08,.12,.02,.26,.34,.08);
        oval(x+.06,y+h*.82,z,.05,.04,.05,bloom,petals);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(blades,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));flowers.vertexColors=true;flowers.side=T.DoubleSide;
    const meadow=mesh(g,flowers);
    meadow.name='Meadow grass';
    return meadow;
  }

  // Build two reusable, folded-leaf meshes in local coordinates. Fern
  // pinnae follow the curve of each frond, shrubs grow on woody branches.
  function understory(){
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const random=makeRng(714);
    function plant(fern){
      const vertices=[],colors=[],index=[];
      function point(x,y,z,c,k=1){
        vertices.push(x,y,z);colors.push(c.r*k,c.g*k,c.b*k);
      }
      function leaf(a,b,w,yaw,c,arch){
        const i=vertices.length/3,dx=w*cos(yaw),dz=-w*sin(yaw);
        const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2+arch,z=(a[2]+b[2])/2;
        point(...a,c,.44);point(x-dx,y-w*.24,z-dz,c,.81);point(x,y,z,c,1.21);
        point(x+dx,y-w*.24,z+dz,c,.72);point(...b,c,1.18);
        index.push(i,i+1,i+2,i,i+2,i+3,i+1,i+4,i+2,i+2,i+4,i+3);
      }
      for(let j=0;j<(fern?9:13);j++){
        const yaw=2.4*j,reach=(fern?.79:.52)*(.55+random()*.56);
        const h=fern?.45+.3*random():.48+.65*random();
        const pos=t=>[sin(yaw)*reach*t,h*(fern?sin(t*2.35):t)-.025,cos(yaw)*reach*t];
        const stem=_c.setHex(fern?0x789040:0x684731);
        const n=fern?(small?7:10):6;
        for(let k=1;k<=n;k++){
          const t=k/n,p=pos(t);
          leaf(pos(t-1/n),p,fern?.009:.019,yaw,stem,0);
          if(t<.27)continue;
          for(const s of [-1,1]){
            const a=yaw+s*(fern?1.06:.68+random());
            const d=fern?.241*(1.42-t):.17+random()*.21;
            const y=p[1]+(fern?.042:.13*(random()-.24));
            const c=_c.setHex(fern?[0x668435,0x829e3c,0x4e772c][j%3]:
              [0x416638,0x62813b,0x384f2d,0x718639][Math.floor(random()*4)]);
            leaf(p,[p[0]+d*sin(a),y,p[2]+d*cos(a)],fern?.039:.094,a,c,.026);
          }
          stem.setHex(fern?0x789040:0x684731);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);
      g.computeVertexNormals();return g;
    }
    const batches=makeInstances(scene,mat),plants=[],count=small?120:195;
    const fern=batches.pool('Ferns',plant(true),count),bush=batches.pool('Bushes',plant(false),count);
    fern.castShadow=bush.castShadow=fern.receiveShadow=bush.receiveShadow=!small;
    for(let i=0;i<count;i++){
      const high=i%3!==0;
      const x=high?-9-68*random():-3-10*random();
      const z=high?ridge(x)+(random()<.5?1:-1)*(2.38+random()*10):10-random()*64;
      if(x> -3 || (!high && x>path(z)-2.65) || trailDistance(x,z)<2.33 ||
        river.reserved(x,z) || (x< -70 && z< -68) ||
        pads.some(p=>hypot(x-p.x,z-p.z)<3.89+p.spread) || lanterns.some(([u,,v])=>hypot(x-u,z-v)<1.17))continue;
      const size=.87+.61*random(),g=random()<.62?fern:bush;
      plants.push({g,x,y:surfaceAt(x,z)-.06,z,size,angle:random()*TAU});
    }
    // Keep fine leaves near the walker. Shrink the most distant plants
    // into the ground gradually, without per-frame work while looking around.
    let lastX=Infinity,lastZ=Infinity,lastYaw=Infinity;
    const far=small?35:48;
    return function refreshPlants({x,z}){
      if((x-lastX)**2+(z-lastZ)**2<.16 && abs(yaw-lastYaw)<.04)return;
      lastX=x;lastZ=z;lastYaw=yaw;
      batches.begin();
      if(x>14){batches.finish();return}
      for(const p of plants){
        const distance=(x-p.x)**2+(z-p.z)**2;
        if(distance>=far*far || !shore.inView(p.x,p.y,p.z,2.4+sqrt(distance)*.055))continue;
        const h=p.size*smooth((far-sqrt(distance))/12);
        batches.part(p.g,p.x,p.y,p.z,p.size,h,p.size,0xffffff,0,p.angle);
      }
      batches.finish();
    };
  }
  const wood=0x815439,metal=0x303536;
  const clay=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // One shared mesh for the pass shelters. Each course rises slightly over
  // the one below it, with a folded clay lip at the downslope edge.
  function tileRoof(){
    const vertices=[],colors=[],indices=[];
    const palette=[0xd78460,0xe29b77,0xc97455,0xd78f6e,0xd3805e,0xe49a72];
    const pitch=Math.tan(.44),peak=3.951,span=1.76;
    const steps=small?5:8,columns=18,rows=6;
    function strip(samples,point,tint,reverse=false){
      const start=vertices.length/3,colour=rgb(tint);
      for(let j=0;j<=samples;j++)for(let end=0;end<2;end++){
        const [u,v,w,light]=point(j/samples,end);
        vertices.push(u,v,w);
        colors.push(colour.r*light,colour.g*light,colour.b*light);
      }
      for(let i=start;i<start+samples*2;i+=2){
        if(reverse)indices.push(i,i+2,i+1,i+1,i+2,i+3);
        else indices.push(i,i+1,i+2,i+1,i+3,i+2);
      }
    }
    for(const side of [-1,1]){
      for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
        const shade=palette[(col*17+row*7+col*row*3)%palette.length];
        function surface(t,end){
          const x=(col+t)*.3-2.7,d=(row+end)*span/rows;
          const wave=.5+.5*cos(TAU*t);
          return [x,peak-d*pitch+.079*wave+.038*end,.77+side*d,
            (.72+.29*wave)*(.82+.18*end)];
        }
        strip(steps,surface,shade,side<0);
        strip(steps,(t,lower)=>{
          const [x,y,z]=surface(t,1);
          return [x,y-lower*(row===rows-1?.085:.042),z,lower?.28:.91];
        },shade,side<0);
      }
    }
    // Rounded ridge caps and matching verge tiles along the two gables.
    for(let i=0;i<14;i++){
      strip(steps,(t,end)=>{
        const radius=.145+.017*end;
        return [(i+end)*.4-2.8,peak+.049+radius*sin(t*PI),.77-radius*cos(t*PI),.72+.28*end];
      },palette[(i*5)%6]);
    }
    for(const side of [-1,1])for(const endX of [-2.7,2.7]){
      for(let i=0;i<rows;i++){
        strip(steps,(t,end)=>{
          const radius=.111+.016*end,d=(i+end)*span/rows;
          return [endX-radius*cos(t*PI),peak+.027-d*pitch+radius*sin(t*PI),.77+side*d,.71+.29*end];
        },palette[(i+2)%6],side<0);
      }
    }
    const roof=new T.BufferGeometry();
    roof.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    roof.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    roof.setIndex(indices);roof.computeVertexNormals();
    return roof;
  }
  const tiles=tileRoof(),tiledRoofs=[];
  function site(x,y,z,a){
    const c=cos(a),s=sin(a);
    function piece(u,v,w,width,height,depth,color,m=style,rx=0){
      box(x+c*u+s*w,y+v,z-s*u+c*w,width,height,depth,color,a,m,rx);
    }
    function block(u,w,width,depth){
      obstacles.push([x+c*u+s*w,z-s*u+c*w,width/2,depth/2,a]);
    }
    return {piece,block};
  }
  // Keep the original pad order for the cyclist, bench and wildlife cues.
  let padMinX=Infinity,padMaxX=-Infinity,padMinZ=Infinity,padMaxZ=-Infinity;
  function trailShelter(x,y,z,a,i){
    const alpine=i>=7,bench=i===6,extra=bench?1.64:0;
    const pair=Number([4,5,9,10].includes(i));
    const spread=pair*1.73,span=spread*2,scale=1+span/5.4,inset=pair*.48,reach=6+spread;
    const wallX=x-extra*sin(a),wallZ=z-extra*cos(a);
    const {piece:b,block}=site(wallX,y,wallZ,a);
    pads.push({x,y,z,a,ca:cos(a),sa:sin(a),bench,spread,inset,reach});
    padMinX=min(padMinX,x-reach);padMaxX=max(padMaxX,x+reach);
    padMinZ=min(padMinZ,z-reach);padMaxZ=max(padMaxZ,z+reach);
    if(bench){
      for(let j=0;j<4;j++)b(0,.485,2.52+j*.132,2.48,.085,.118,0xaa7241);
      for(const s of [-1,1]){
        b(s*.96,.26,2.72,.1,.48,.42,metal);
        b(s*.96,.66,2.99,.074,.92,.07,metal);
      }
      for(const h of [.81,1.015])b(0,h,2.979,2.48,.155,.077,0x96643d);
      block(0,2.71,2.54,.72);
    }
    if(i===1){block(.15,1.48,.54,.42);block(-2.51,1.22,.44,1.77)}
    block(0,0,4.6+span,.27);
    b(0,1.48,0,4.55+span,3,.24,0xe1d5bc);
    b(0,-.105,.77+(extra+inset)/2,4.94+span,.29,2.38+extra+inset,wood);
    b(0,.16,.13,4.6+span,.14,.08,metal);
    for(const side of [-1,1]){
      b(side*(2.25+spread),1.53,0,.19,3.15,.42,wood);
      for(let k=0;k<4;k++)b(side*(2.12+spread-.082*k),1.53,.145,.05,2.92,.1,wood);
      b(side*(2.28+spread),1.55,1.58+extra,.11,3.1,.11,metal);
      block(side*(2.28+spread),1.58+extra,.11,.11);
      b(side*(2.28+spread),2.96,.79+extra/2,.18,.16,2.42+extra,wood);
    }
    if(alpine){
      const roof=mesh(tiles,clay);
      roof.name='Terracotta pantiles';
      roof.scale.x=scale;
      roof.position.set(x,y,z);roof.rotation.y=a;
      tiledRoofs.push(roof);
      roof.castShadow=roof.receiveShadow=!small;
      for(let side of [-1,1]){
        b(0,3.47,side*.85+.77,5.43+span,.14,1.88,0x663c29,style,side*.44);
        b(0,3.074,side*1.68+.77,5.46+span,.125,.11,0x432d24);
        for(let k=-2-pair;k<=2+pair;k++)b(k*1.14,3.355,side*.84+.77,.14,.12,1.86,wood,style,side*.44);
      }
      b(0,3.786,.77,5.4+span,.15,.18,wood);
      for(let k=0;k<4;k++)b(0,3.09+k*.085,.12,4.9+span,.083,.15,wood);
    }else{
      b(0,3.16,.83+extra/2,5.25+span,.17,2.85+extra,metal,style,-.044);
      for(let k=0;k<(bench?25:15);k++)b(0,3.034,.16*k-.28,5.12+span,.06,.12,wood,style,-.044);
      if(!pair)b(0,2.95,.49,2.9,.05,.052,0xffe6be,bulbs);
    }
    if(pair)for(const side of [-1,1])b(side*1.65,2.95,.49,2.42,.05,.052,0xffe6be,bulbs);
    shadow(x+sin(a)*.96,y,z+cos(a)*.96,5.5+span,2.65,a);

    const area=alpine?'climb':'coast';
    const first=[0,1,2,3,4,6,8,0,1,2,4,6,7][i];
    if(pair){
      display(x-spread*cos(a),y,z+spread*sin(a),a,area,first);
      display(x+spread*cos(a),y,z-spread*sin(a),a,area,first+1);
    }else display(wallX,y,wallZ,a,area,first);
  }

  function display(x,y,z,a,area,index,width=2.16){
    const {piece:b}=site(x,y,z,a);
    const inside=area!=='coast'&&area!=='climb';
    const {w,h}=paintings.hang(area,index,x+sin(a)*.297,y+1.64,z+cos(a)*.297,a,width,1.79);
    const frame=inside?0x493928:0x362a21;
    if(inside){
      part(quad,wallLight,x+sin(a)*.14,y+1.98,z+cos(a)*.14,4.66,4.15,1,0xffe6bd,a);
      b(0,3.66,.25,.13,.26,.45,metal);
      b(0,3.54,.41,.13,.026,.13,0xffedad,bulbs);
    }
    b(0,1.64,.18,w+.13,h+.13,.097,frame);
    b(0,1.64,.24,w+.035,h+.035,.052,0xb18a54);
    // Only the reserved portrait frames need a canvas behind the image.
    if(index<0)b(0,1.64,.276,w,h,.036,0xfffefa,flat);
    b(w/2+.34,1.1,.15,.26,.15,.036,0xf5ebcf);
    for(let k=0;k<3;k++)b(w/2+.32,1.14-k*.03,.171,.16-k*.025,.011,.008,metal);
  }

  function sign(x,y,z,a,text,w,h,bg='#243631'){
    const c=document.createElement('canvas');c.width=768;c.height=Math.round(768*h/w);
    const ctx=c.getContext('2d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
    ctx.strokeStyle='#e2bf84';ctx.lineWidth=2;ctx.strokeRect(6,6,c.width-12,c.height-12);
    ctx.fillStyle='#ffebc9';ctx.font='500 '+Math.round(c.height*.47)+'px "Headland Baskerville", Baskerville, serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,c.width/2,c.height*.506,c.width*.91);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const m=mesh(quad,new T.MeshBasicMaterial({map}));
    m.scale.set(w,h,1);m.position.set(x,y,z);m.rotation.y=a;
  }
  lamplight.map=fade;
  // A single instanced, camera-facing glow per bulb. Expand in view space
  // so its shape stays soft even when walking right around the lantern.
  const bloom=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying vec2 offset;
      varying vec3 tint;
      void main(){
        vec4 centre=modelViewMatrix*instanceMatrix[3];
        offset=uv*2.-1.;
        tint=instanceColor*smoothstep(.22,1.15,-centre.z);
        centre.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying vec3 tint;
      void main(){
        float r2=dot(offset,offset);
        float alpha=.52*exp(-19.*r2)+.21*exp(-5.4*r2);
        gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.72,1.,r2)));
        #include <colorspace_fragment>
      }`
  });
  function halo(x,y,z,size,c){
    part(quad,bloom,x,y,z,size,size,1,c);
  }
  lamplight.side=T.DoubleSide;
  function lamp(x,z){
    const y=ground(x,z);
    tube(x,y+.43,z,.05,.89,wood);
    tube(x,y+.89,z,.119,.1,metal);tube(x,y+1.24,z,.135,.064,metal);
    tube(x,y+1.066,z,.098,.26,0xffeabe,bulbs);
    halo(x,y+1.06,z,1.85,0xffa351);
    lanterns.push([x,y+1.06,z]);
    obstacles.push([x,z,.075,.075,0]);
  }
  function trail(){
    // Lateral offsets in metres, allowing for each bend and the rotation
    // of the deck. Keep the nearest corner at least 2.65 m from centre.
    const coast=[6.8,5.95,5.3,6.42,6.2,6.23,5.12];
    const pass=[6.1,6.1,5.36,5.02,5.37,5.64];
    for(let i=0;i<coast.length;i++){
      const z=-i*8.6,side=i%2?1:-1,x=path(z)+side*coast[i];
      const y=.65*baseHeight(path(z),z)+.35*baseHeight(x,z);
      trailShelter(x,y,z,-side*1.17,i);
    }
    for(let i=0;i<pass.length;i++){
      const x=-14-10.4*i,side=i%2?1:-1,z=ridge(x)+side*pass[i];
      const y=.65*baseHeight(x,ridge(x))+.35*baseHeight(x,z);
      trailShelter(x,y,z,PI/2+side*1.13,7+i);
    }
    // A single, low lantern every ten metres, away from the riding line.
    for(let i=0;i<15;i++){
      const k=10+i*10,[x,z]=route[k],[u,v]=route[k+1],d=(i%2?1:-1)*1.95/hypot(u-x,v-z);
      let dx=(v-z)*d,dz=(x-u)*d;
      const tooClose=(u,v)=>pads.some(p=>{
        const rx=u-p.x,rz=v-p.z;
        return abs(rx*p.ca-rz*p.sa)<3.15+p.spread && abs(rx*p.sa+rz*p.ca-.77)<2.35+p.inset;
      });
      if(tooClose(x+dx,z+dz)){dx=-dx;dz=-dz}
      if(river.path(x+dx,z+dz)<1.9){dx=-dx;dz=-dz}
      if(tooClose(x+dx,z+dz))continue;
      lamp(x+dx,z+dz);
    }
    const x=.8,z=-64,y=ground(x,z),a=-.19;
    box(x,y+.92,z,.14,1.88,.14,wood);
    box(x,y+1.58,z,2.68,.64,.19,0x644024,a);
    for(const s of [-1,1]){
      sign(x+s*.1*sin(a),y+1.58,z+s*.1*cos(a),a+(s<0?PI:0),
        s>0?'\u2190  Forest Gallery':'Forest Gallery  \u2192',2.55,.53);
    }
    const cap=y+1.926,thickness=.066;
    box(x,cap,z,2.77,thickness,.26,0x392920,a);
    obstacles.push([x,z,.13,.13,0]);
    return {x,y:cap+thickness/2,z,angle:a};
  }
  // Museum coordinates are metres right of the entrance and metres inside.
  // The riverbank slopes under the court. Wheels ride on these surfaces.
  const parking={courtTop:.039,courtEdge:11.425,padTop:.0645,padLength:2.22,
    offset:5.32,lanes:Array.from({length:6},(_,i)=>3.22+i*.93)};
  function portraitWing(b,glass,bronze,oak){
    const {mid,half,start,length}=portraits;
    const end=start+length,core=start+length/2,height=3.96;
    const plaster=0xe7dec8,trim=0x284038;
    const linen=new T.MeshLambertMaterial({emissive:0x786952});
    const lightStrip=new T.MeshBasicMaterial({color:0xfff9ec});
    // The full height entrance bay replaces the centre window and its mullions.
    for(const s of [-1,1]){
      const v=mid+s*(half+.3);
      b(-start,2.65,v,.48,5.3,.6,plaster);
      b(-start,1.66,mid+s*(half+.035),.66,3.32,.14,oak);
      b(-start+.34,1.66,mid+s*(half+.05),.035,3.32,.042,0xf4c885,bulbs);
    }
    b(-start,4.31,mid,.48,2.02,2*half,plaster);
    b(-start,3.29,mid,.66,.095,2*half+.26,oak);
    sign(entrance-mid,summit+3.99,centre+start-.26,PI,'PORTRAITS',3.35,.8,'#203c36');

    // A lower ceiling, pale ash flooring and continuous dark skirting.
    // Butt the boards up to the main floor without overlapping its last 10 cm.
    const floorLength=length-(8-start);
    b(-end+floorLength/2,-.132,mid,floorLength,.24,2*half+.38,bronze);
    for(let i=0;i<8;i++){
      const depth=mid+(i-3.5)*half/4;
      b(-end+floorLength/2,-.043,depth,floorLength,.1,half/4-.006,i%2?0xbfa382:0xc9ad8b);
    }
    b(-core-.22,height+.13,mid,length+.44,.26,2*half+1.24,bronze);
    b(-core,height-.028,mid,length,.056,2*half,0xfffaeb);
    b(-end-.14,height/2,mid,.28,height,2*half+.56,plaster,linen);
    b(-end+.025,.112,mid,.06,.224,2*half,trim);
    display(entrance-mid,summit,centre+end,PI,'portraits',0);

    // Cut a circular opening through both faces of each wall. A metal
    // sleeve hides the cut edge and the two rings finish the reveal.
    const aperture=.94,eye=1.62+.007;
    const cut=windowWallGeo(3,height,.28,eye-height/2,aperture,36);
    const ring=new T.TorusGeometry(aperture,.068,8,36);
    const pane=ringGeo(0,aperture,36);
    const windowGlass=glass.clone();windowGlass.side=T.DoubleSide;
    for(const s of [-1,1]){
      const v=mid+s*half,x=entrance-v-s*.14;
      // Stop flush at the edges of the three-metre window panel.
      const run=(length-3)/2;
      for(const depth of [start+run/2,end-run/2]){
        b(-depth,height/2,v+s*.14,run,height,.28,plaster,linen);
      }
      part(cut,linen,x,summit+height/2,centre+core,1,1,1,plaster,PI/2);
      for(const offset of [-.145,.145])part(ring,solid,x+offset,summit+eye,centre+core,1,1,1,0x956039,PI/2);
      part(pane,windowGlass,x,summit+eye,centre+core,1,1,1,0xffffff,PI/2);
      b(-core,.11,v-s*.027,length,.22,.07,trim);
      b(-core,3.8,v-s*.027,length,.1,.07,oak);
      b(-end+.04,1.98,v-s*.036,.09,3.96,.09,oak);
      // Echo the main gallery's timber detailing on the exterior.
      for(const j of [0,1,2,4,5,6])
        b(-start-j*length/6,height/2,v+s*.305,.12,height,.095,oak);
      b(-core,.23,v+s*.31,length,.46,.12,bronze);
      b(-core,height-.12,v+s*.31,length,.15,.13,oak);
      for(const offset of [-1.5,1.5])b(-core+offset,1.97,v+s*.29,.13,3.94,.09,bronze);
      for(const [i,d] of [2.4,6.45,10.5,16.5,20.55,24.6].entries()){
        // Preserve the first frame on the left and the first two on the right.
        const index=s<0?(i===0?-1:i):(i<2?-1:i+4);
        display(entrance-v,summit,centre+start+d,s===1?PI/2:-PI/2,'portraits',index);
        b(-start-d,3.42,v-s*.26,1.16,.045,.045,0xfff9ec,lightStrip);
      }
    }
    for(let j=0;j<9;j++){
      const u=-start-(j+.5)*length/9;
      b(u,3.89,mid,.91,.09,2.67,trim);
      b(u,3.833,mid,.81,.032,2.5,0xfffaf0,lightStrip);
      part(quad,wallLight,entrance-mid,summit+.025,centre-u,3.5,4.2,1,0xffe6c6,0,-PI/2);
    }
  }

  function museum(){
    const stone=0xede2ce,oak=0x935f38,bronze=0x4c3826;
    const b=(u,y,v,w,h,d,c,mat=style)=>box(entrance-v,summit+y,centre-u,d,h,w,c,0,mat);
    const block=(u,v,w,d)=>obstacles.push([entrance-v,centre-u,d/2,w/2,0]);
    const glass=new T.MeshBasicMaterial({color:0xb8deee,opacity:.12,transparent:true,depthWrite:false});
    b(0,-.125,galleryDepth/2,16,.21,galleryDepth,bronze);
    const floorShade=makeRng(704);
    const rows=Math.ceil(galleryDepth/2),plank=galleryDepth/rows;
    for(let i=0;i<16;i++)for(let j=0;j<rows;j++)
      b(i-7.5,-.043,(j+.5)*plank,.992,.1,plank-.006,_c2.setHex(0xb69472).multiplyScalar(.91+.19*floorShade()));
    b(0,5.55,galleryDepth/2-.8,17.4,.36,galleryDepth+3.8,bronze);
    for(let j=0;-2+j*.55<galleryDepth+.7;j++)b(0,5.3,-2+j*.55,16.75,.14,.12,oak);
    for(let j=0;j*4<galleryDepth;j++){
      const length=min(4,galleryDepth-j*4),v=j*4+length/2;
      b(0,5.19,v,3.26,.12,length-.16,metal);
      b(0,5.1,v,3.1,.08,length-.32,0xfff2d9,ceiling);
      part(quad,wallLight,entrance-v,summit+.025,centre,6,6,1,0xc0a37b,0,-PI/2);
    }
    for(const side of [-1,1]){
      const u=side*7.9;
      const wingSide=side<0;
      const opening=wingSide?portraits.half+.6:0;
      const bayLength=galleryDepth/2-opening;
      for(const depth of wingSide?[bayLength/2,galleryDepth-bayLength/2]:[galleryDepth/2]){
        const length=wingSide?bayLength:galleryDepth;
        b(u,2.65,depth,.05,5.3,length,0xffffff,glass);
        b(u,.13,depth,.25,.26,length,bronze);
        b(u,4.52,depth,.15,.13,length,bronze);
      }
      for(let j=0;j<galleryDepth/2;j++){
        if(wingSide&&abs(j*2-portraits.mid)<opening)continue;
        b(u,2.66,j*2,.17,5.3,.092,metal);
      }
      b(u,2.66,galleryDepth,.17,5.3,.092,metal);
      b(u,2.65,galleryDepth-.55,.43,5.3,1.1,stone);
      for(let i=0;i<galleryBays;i++){
        const v=3.5+i*7;
        if(wingSide&&v===portraits.mid)continue;
        b(u,2.67,v,.43,5.35,4.34,stone);
        display(entrance-v,summit,centre-side*7.76,side===1?0:PI,'walls',wingSide?i-Number(i>3):6+i);
        shadow(entrance-v,summit+.01,centre-u,5,2);
        // Candle sconces and warm washes instead of one point light per candle.
        const x=entrance-v+1.77,z=centre-side*7.42;
        tube(x,summit+.55,z,.055,1.1,bronze);
        tube(x,summit+1.1,z,.146,.05,bronze);
        tube(x,summit+1.22,z,.082,.23,0xffdda6);
        part(ballGeo,lamplight,x,summit+1.4,z,.047,.108,.047,0xffe39e);
        halo(x,summit+1.42,z,1.15,0xff9034);
        part(quad,lamplight,x,summit+1.51,centre-side*7.659,2.6,3,1,0xd66a25,side===1?0:PI);
      }
      b(side*4.9,2.55,0,6.2,5.16,.19,0xffffff,glass);
      for(let j=0;j<4;j++)b(side*(1.79+2.03*j),2.65,0,.16,5.3,.34,bronze);
      b(side*1.79,1.7,-.19,.052,3.4,.03,0xffd092,bulbs);
      b(side*4.6,2.65,galleryDepth,6.8,5.3,.38,stone);
      for(const v of [7,14,21,35]){
        b(side*2.85,.49,v,.85,.155,2.5,oak);
        for(const t of [-1,1])b(side*2.85,.22,v+t,.64,.44,.12,metal);
        block(side*2.85,v,.86,2.51);
        shadow(entrance-v,summit+.01,centre-side*2.85,4,2);
      }
    }
    portraitWing(b,glass,bronze,oak);
    b(0,4.38,0,16,1.78,.41,bronze);
    sign(entrance+.22,summit+4.23,centre,PI/2,'F O R E S T   G A L L E R Y',6.9,.86);
    // Two freestanding gallery walls flank the exit aisle. Approach from
    // either side, with space to circle each wall at its outer end.
    for(const [side,v] of [[1,28],[-1,42]]){
      const u=side*3.65;
      b(u,2.1,v,4.96,4.2,.26,stone);
      b(u,.13,v,5.06,.26,.4,bronze);
      b(u,4.23,v,5.09,.11,.4,oak);
      block(u,v,5.06,.4);
      shadow(entrance-v,summit+.022,centre-u,2.5,6);
      const first=side>0?0:3;
      display(entrance-v+.13,summit,centre-u+1.41,PI/2,'islands',first,1.64);
      display(entrance-v+.13,summit,centre-u-.76,PI/2,'islands',first+1,1.98);
      display(entrance-v-.13,summit,centre-u,-PI/2,'islands',first+2);
    }
    for(const [i,u] of [-4.6,3.04,5.96].entries())
      display(entrance-galleryDepth+.19,summit,centre-u,PI/2,'islands',6+i);
    b(0,4.29,galleryDepth,2.4,2.2,.38,stone);
    sign(entrance-galleryDepth+.22,summit+3.68,centre,PI/2,'E X I T',1.38,.42);
    const doorMat=new T.MeshLambertMaterial({color:0x70462c});
    const doors=[-1,1].map(side=>{
      const m=mesh(boxGeo,doorMat);
      m.scale.set(.18,3.24,1.21);m.position.set(entrance-galleryDepth,summit+1.62,centre-side*.6);return m;
    });
    // Six stands alongside the paved arrival court.
    const {courtTop,courtEdge,padTop,padLength,offset,lanes}=parking;
    const overlap=.025;
    b(0,courtTop-.095,(overlap-courtEdge)/2,17.6,.19,courtEdge+overlap,0xa18b72);
    for(const u of lanes){
      b(u,padTop-.0125,-offset,.81,.025,padLength,0x806950);
      for(const v of [-4.6,-5.86])b(u+.21,.437,v,.052,.82,.052,metal);
      b(u+.21,.84,-5.23,.052,.06,1.29,metal);
    }
    block(5.56,-5.32,5.55,2.32);
    b(8.61,.84,-5.24,.13,1.72,.13,oak);
    sign(entrance+5.34,summit+1.58,centre-8.61,PI/2,'Bicycles',1.65,.43);
    return doors;
  }
  const pondDecks=[];
  function pavilion(x,y,z,a=0,count=3){
    const {piece:b,block}=site(x,y,z,a);
    const half=1.85+1.73*(count-1);
    const span=2*half;
    if(y===river.plaza)pondDecks.push({x,z,ca:cos(a),sa:sin(a),half:half+.34});
    b(0,1.86,0,span+.18,3.72,.23,0xe3d7c2);block(0,0,span+.18,.26);
    b(0,-.11,1.24,span+.68,.32,3.9,wood);
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*3.46;
      display(x+u*cos(a),y,z-u*sin(a),a,y===river.plaza?'pond':'beach',i+(count===2?3:0));
    }
    const roof=mesh(tiles,clay);
    roof.position.set(x,y+.22,z);roof.rotation.y=a;roof.scale.set((span+1.04)/5.4,1.18,1.58);
    tiledRoofs.push(roof);
    roof.castShadow=roof.receiveShadow=!small;
    for(const s of [-1,1]){
      for(const v of [0,2.78]){
        b(s*half,1.97,v,.26,3.94,.26,wood);block(s*half,v,.26,.26);
      }
      b(0,4.29,1.216+s*1.35,span+1.08,.18,2.98,0x6a3622,style,s*.33);
      b(0,3.81,1.216+s*2.64,span+1.09,.19,.19,wood);
      b(s*half,3.62,1.28,.22,.21,4.25,wood);
    }
    b(0,3.64,2.7,span+.08,.23,.23,wood);
    const rafters=count===3?4:3;
    for(let i=-rafters;i<=rafters;i++)b(i*1.14,3.79,1.16,.13,.16,5.1,wood);
  }
  const museumSign=trail();
  pavilion(-36,river.plaza,-101);
  pavilion(-49.4,river.plaza,-100.5,.28,2);
  const pond=river.build({box,tube,oval,mesh,quad,obstacles,wood,metal,lamp,sign,ground,solid});
  // Keep the entire gallery in its own batches, including the night lights.
  flush();
  const firstRoomMesh=scene.children.length,firstSconce=nightObjects.children.length;
  const exitDoors=museum();
  flush();
  const galleryObjects=[...scene.children.slice(firstRoomMesh),...nightObjects.children.slice(firstSconce)];
  terrain();
  const meadow=grove();
  const refreshPlants=understory();
  flush();
  const firstBeachBlock=obstacles.length;
  const shore=buildBeach({paintings,box,oval,tube,part,quad,clock,wallLight,mesh,flush,scene,grain,wood,flat,
    shadow,pavilion,edge,ground,trailRim,small});
  const beachBlocks=obstacles.splice(firstBeachBlock);
  paintings.finish();
  setNight(isHeadlandNight());
  const {update:visitors,bikeAtBend}=makeVisitors({scene,route,ground,parking,entrance,centre,summit,exitDoors,small,fade,quad,boxGeo,solid,pads,pond,galleryDepth,portraits,inView:shore.inView});
  const nature=makeNature({scene,shore,tiledRoofs,ground:surfaceAt,entrance,centre,summit,pads,galleryDepth,portraits,small,reduced,fade,
    quad,ballGeo,solid,ridge,perches,museumSign,river,pond,lanterns,bikeAtBend,rabbitGate:pads[2].z-1,deerGate:pads[6].z+1});

  const events=new AbortController();
  const keys=new Set(),stick=document.getElementById('stick'),puck=/** @type {HTMLElement} */ (stick.firstElementChild);
  const hint=document.getElementById('hint');
  let stickId,lookId,sx=0,sz=0,lastX=0,lastY=0,stickRect=null,frameId,viewer;
  function reset(){
    keys.clear();lookId=stickId=null;sx=sz=0;puck.style.transform='';
  }
  function dispose(){
    alive=false;cancelAnimationFrame(frameId);paintings.dispose();viewer?.close();events.abort();reset();
    const resources=new Set();
    scene.traverse(/** @param {any} m */ m=>{
      if(m.isInstancedMesh)resources.add(m);
      if(m.geometry)resources.add(m.geometry);
      if(m.material){resources.add(m.material);if(m.material.map)resources.add(m.material.map)}
    });
    resources.forEach(r=>r.dispose());
    for(const rt of skyCache)if(rt)rt.dispose();
    skyGeo.dispose();skyMat.dispose();
    light.shadow.dispose();renderer.dispose();
    if(!gl.isContextLost())renderer.forceContextLoss();
  }
  // Finish decoding the initial foliage and coastal paintings before the first
  // frame so neither pops in after the walk opens, without blocking indefinitely.
  const firDone=firReady.then(setFir);
  await Promise.race([Promise.all([firDone,coastReady]),new Promise(r=>setTimeout(r,4000))]);
  if(reveal && !reveal()){dispose();return null}

  let mix;
  if(audioContext){
    try {
      mix=makeSoundscape({ctx:audioContext,edge,river,entrance,centre,portraits,signal:events.signal});
    }catch(error){console.warn('Ambient audio unavailable',error)}
  }
  const listen=(obj,type,fn,capture=false)=>obj.addEventListener(type,fn,{capture,signal:events.signal});
  let yaw=innerWidth<innerHeight?.36:.18,pitch=-.06;
  function switchLight(){manual=true;setNight(!night)}
  if(touch)listen(dayNight,'click',switchLight);
  listen(window,'keydown',e=>{
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)switchLight()}
  });
  stick.hidden=!touch;hint.style.opacity='1';
  viewer=paintingViewer(canvas,listen,reset,touch);
  function drag(e){
    if(e.pointerId===stickId){
      const r=stickRect||(stickRect=stick.getBoundingClientRect());
      let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
      const scale=max(34,hypot(x,y));
      sx=x/scale;sz=y/scale;
      puck.style.transform='translate('+sx*31+'px,'+sz*31+'px)';
    }else if(e.pointerId===lookId){
      const speed=e.pointerType==='touch'?.006:.004;
      yaw-=(e.clientX-lastX)*speed;pitch=clamp(pitch-(e.clientY-lastY)*speed,-1.37,1.37);
      lastX=e.clientX;lastY=e.clientY;viewDirty=true;
    }
  }
  listen(stick,'pointerdown',e=>{stickId=e.pointerId;stickRect=stick.getBoundingClientRect();stick.setPointerCapture(stickId);drag(e)});
  listen(canvas,'pointerdown',e=>{
    if(lookId!=null)return;
    lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(lookId);
  });
  listen(window,'pointermove',drag);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(window,type,e=>{
    if(e.pointerId===lookId)lookId=null;
    if(e.pointerId===stickId){stickId=null;sx=sz=0;puck.style.transform=''}
  });
  listen(window,'keydown',e=>{
    if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.code)){
      e.preventDefault();keys.add(e.code);
    }
  });
  listen(window,'keyup',e=>keys.delete(e.code));listen(window,'blur',reset);
  const position=camera.position;
  position.set(1.55,0,8);
  function lowerFloor(x,z){
    if(x>=7&&z>=7&&z<=17){
      const tunnel=caveFloor(x,z,position.y-1.62);
      if(tunnel!==null)return tunnel;
    }
    return x>=12?beachFloor(x,z,edge):null;
  }
  function walkingHeight(x,z){
    const lower=lowerFloor(x,z);
    if(lower!==null)return lower;
    if(z< -96)for(const p of pondDecks){
      const dx=x-p.x,dz=z-p.z;
      if(abs(dx*p.ca-dz*p.sa)<p.half&&abs(dx*p.sa+dz*p.ca-1.24)<1.95)
        return river.plaza+.05;
    }
    if(river.bridge(x,z))return river.deck(z);
    if(x<=entrance+.2&&(abs(z-centre)<8||inWing(x,z,0)))return summit+.007;
    for(const p of pads){
      if(!p.spread)continue;
      const dx=x-p.x,dz=z-p.z;
      const u=dx*p.ca-dz*p.sa,v=dx*p.sa+dz*p.ca;
      if(abs(u)<2.47+p.spread&&v>-.42&&v<1.96+p.inset)return p.y+.04;
    }
    return ground(x,z);
  }
  function open(x,z){
    const lower=lowerFloor(x,z);
    if(lower!==null)return abs(lower-position.y+1.62)<.48 && clearOfArt(x,z,beachBlocks);
    if(z>7&&z<16&&x>7&&position.y<ground(x,z)+.75)return false;
    if(position.y< -1.1 && x>10)return false;
    if(x>=11.3&&x<12&&z>=3.55&&z<=6.68)return true;
    if(x<=entrance+.4){
      if(z>centre+7.1){
        const {mid,half,start,length}=portraits;
        return abs(entrance-x-mid)<half-.58 && z<centre+start+length-.65;
      }
      if(x<entrance-galleryDepth+.5 || z<centre-7.1)return false;
      if(abs(x-entrance)<.45 && abs(z-centre)>1.39)return false;
    }else if(z>13 || x>edge(z)-.62 || !river.permits(x,z) ||
      (x< -12 && z>centre+10.4) || (x>=-12 && x< -11 && z> -55.6))return false;
    return clearOfArt(x,z);
  }
  function clearOfArt(x,z,blocks=obstacles){
    for(const [u,v,w,d,a] of blocks){
      const dx=x-u,dz=z-v;
      if(abs(dx)>w+d+.44||abs(dz)>w+d+.44)continue;
      if(a){
        const ca=cos(a),sa=sin(a);
        if(abs(dx*ca-dz*sa)<w+.31 && abs(dx*sa+dz*ca)<d+.31)return false;
      }else if(abs(dx)<w+.31 && abs(dz)<d+.31)return false;
    }
    return true;
  }
  let shadowSet=false;
  const roofLimit2=(small?38:54)**2;
  const passFog=rgb(0xdac6c1),moonlight=rgb(0x929be8),moonGround=rgb(0x75607d),
    candlelight=rgb(0xffc079),candleGround=rgb(0xcd8050);
  function move(dt){
    const down=(a,b)=>Number(keys.has(a)||keys.has(b));
    let x=sx+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    let z=sz+down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
    let moved=false;
    if(x || z){
      const k=dt*3.65/max(1,hypot(x,z));
      const nx=position.x+k*(x*cos(yaw)+z*sin(yaw)),nz=position.z+k*(z*cos(yaw)-x*sin(yaw));
      if(nx!==position.x && open(nx,position.z)){position.x=nx;moved=true}
      if(nz!==position.z && open(position.x,nz)){position.z=nz;moved=true}
    }
    if(moved || viewDirty){
      viewDirty=false;
      position.y=walkingHeight(position.x,position.z)+1.62;
      for(const roof of tiledRoofs)roof.visible=roof.position.distanceToSquared(position)<roofLimit2;
      if(!small && (light.target.position.distanceTo(position)>24 || !shadowSet)){
        shadowSet=true;
        light.target.position.set(position.x,position.y-1.6,position.z);
        light.position.copy(sunDir).multiplyScalar(90).add(light.target.position);
        renderer.shadowMap.needsUpdate=true;
      }
      const progress=smooth((-position.z-38)/25);
      fog.density=.011-.0075*progress;
      fog.color.copy(haze);
      if(!night)fog.color.lerp(passFog,progress);
      if(night){
        const inside=smooth((entrance-position.x+2)/4);
        ambient.color.copy(moonlight).lerp(candlelight,inside);
        ambient.intensity=.82+inside*.18;
        ambient.groundColor.copy(moonGround).lerp(candleGround,inside);
      }
      camera.rotation.set(pitch,yaw,0,'YXZ');
      shore.update(camera);
      viewer.target(paintings.update(camera,night));
      // The museum sits above the coast behind the forested ridge.
      const nearMuseum=position.x< -16 && position.y>2;
      for(const object of galleryObjects)object.visible=nearMuseum;
      meadow.visible=position.y> -3;
    }
    if(night)wallLight.opacity=.38+.05*sin(clock.value*3.2)*sin(clock.value*1.7);
  }
  let budget=small?470000:1650000;
  function resize(){
    const w=max(1,canvas.clientWidth),h=max(1,canvas.clientHeight);
    const ratio=min(devicePixelRatio,small?1:1.5,sqrt(budget/(w*h)));
    renderer.setSize(Math.floor(w*ratio),Math.floor(h*ratio),false);
    camera.aspect=w/h;camera.fov=w<h?84:68;camera.updateProjectionMatrix();
    stickRect=null;viewDirty=true;
  }
  listen(window,'resize',resize);resize();
  let elapsed=0,prev=0,windowTime=0,frames=0;
  const interval=small?32:15;
  function renderStep(dt){
    move(dt);clock.value=reduced?0:elapsed;
    if(elapsed>4 && hint.style.opacity!=='0')hint.style.opacity='0';
    refreshPlants(camera.position);
    pond.spray(elapsed,camera,night,shore.inView);
    const ride=surf(elapsed);
    breaker.value.set(ride.crest,ride.force,ride.x,ride.z);
    const rider=visitors(elapsed,camera.position,ride,clock.value);
    const rain=nature(elapsed,camera.position,night,yaw);
    if(mix){
      try {mix(elapsed,camera.position,yaw,night,rider,rain)}
      catch(error){mix=null;console.warn('Ambient audio unavailable',error)}
    }
    renderer.render(scene,camera);
  }
  function loop(now){
    if(!alive || document.hidden)return;
    frameId=requestAnimationFrame(loop);
    if(viewer.active()){prev=now;return}
    if(now-prev<interval)return;
    const elapsedMs=prev?now-prev:16;prev=now;
    const dt=min(.08,elapsedMs/1000);elapsed+=elapsedMs/1000;
    if(!manual && elapsed>=checkAt){checkAt=elapsed+60;setNight(isHeadlandNight())}
    try{renderStep(dt)}catch(error){fail(error);return}
    if(elapsed>1){
      windowTime+=elapsedMs;frames++;
      if(windowTime>=2500){
        const fps=1000*frames/windowTime;
        const pixels=canvas.width*canvas.height;
        if(fps<22 && pixels>190000){budget=max(180000,pixels*.59);resize()}
        else if(fps<7 && pixels<=190000){fail(Error('Slow rendering'));return}
        frames=0;windowTime=0;
      }
    }
  }
  listen(document,'visibilitychange',()=>{
    cancelAnimationFrame(frameId);reset();prev=0;
    if(!document.hidden)frameId=requestAnimationFrame(loop);
  });
  listen(canvas,'webglcontextlost',e=>{e.preventDefault();if(alive)fail(Error('Context lost'))});
  try{renderStep(0)}catch(error){dispose();throw error}
  frameId=requestAnimationFrame(loop);
  return dispose;
}
