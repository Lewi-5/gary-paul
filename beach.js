import * as T from 'three';
import {smooth,clamp,makeRng,sampleGrid} from './math.js';

const {sin,cos,abs,min,max,hypot,PI}=Math;
const upper=.84,beach=-8.92,drop=(upper-beach)/3,left=12,width=2.5;
// Narrow the open stretch, keeping the pinch point at the falls passable.
export const coastEnd=z=>25.7+1.12*sin(.21*z)+.77*sin(.43*z)+2.8*smooth((-z-49)/10)-1.1*smooth((-z-57)/10);
export const meditation={x:20.3,z:-46.5,angle:Math.atan2(.55,-1)};
const driftwood=[[-8.5,1,1],[-3.4,-1,1.14],[-50.7,1,.77]];
export function sand(x,z){
  const u=max(0,(x-coastEnd(z)+3.35)/3.35);
  return beach-1.08*u*u-2.8*smooth((z-24)/4)-2.9*smooth((-z-65)/4);
}
export function approachHeight(x,z,h){
  const k=smooth((x-6)/4)*(1-smooth((abs(z-5)-1.9)/2));
  const ridge=smooth((x-5)/2.5)*(1-smooth((abs(z-13.5)-2)/3.3));
  return h+(upper-h)*k+max(0,2.4-h)*ridge;
}
export function spur(x,z){
  return hypot(max(0,3-x,x-12),z-5);
}

// The same three traverses drive the gravel surface and the walking limits.
function traverse(i,z){
  const u=clamp((z-7)/9);
  return upper-drop*(i+(i===1?1-u:u));
}
const bend=z=>.16*sin(.77*z)*smooth((z-7)/2)*smooth((16-z)/2);
const caves=[13.5,9.5,14.25].map((z,i)=>({
  i,z,x:left+i*width,y:traverse(i,z),depth:[4.8,4.4,5.5][i],
  radius:i===2?2.75:2,vault:i===2?3.72:3.21
}));
function caveHeight(c,x,z){
  const blend=smooth((c.x+.15-x)/1.9);
  return traverse(c.i,z)*(1-blend)+c.y*blend;
}
// A cave can be directly below another trail. Keep the walker on the
// connected surface by testing the previous floor height at each move.
export function caveFloor(x,z,previous){
  for(const c of caves){
    if(abs(z-c.z)>c.radius-.65 || x<c.x-c.depth+.77 || x>c.x+.59)continue;
    const floor=caveHeight(c,x,z);
    if(abs(floor-previous)<.49)return floor;
  }
  return null;
}
function trailFloor(x,z){
  const lane=(x-left-bend(z))/width,i=Math.floor(lane);
  if(z>7&&z<16){
    if(i<0||i>2||abs(lane-i-.5)>.369)return null;
  }else if(z<=7){
    if(i===0)return z>3.64&&x<14.14?upper:null;
    if(x<14.88||x>19.12||hypot((x-17)*1.28,z-6.55)>3.09)return null;
  }else{
    if(i===2)return x>17.44?beach:null;
    if(x<12.39||x>16.61||hypot((x-14.5)*1.28,z-16.5)>3.02)return null;
  }
  return traverse(i,z);
}
export function beachFloor(x,z,edge){
  if(x>=left&&x<19.5&&z>=2.68&&z<=20.32)return trailFloor(x,z);
  if(z< -65.2||z>23.7||x<edge(z)+3.5||x>max(23.45,coastEnd(z)-1.28))return null;
  if(x<20 && z>2 && z<21.1 && !(z>=16&&x>=17.46))return null;
  if(abs(x-21.1)<1.56&&abs(z+16.8)<1.42)return null;
  if(hypot(x-meditation.x,z-meditation.z)<.84)return null;
  return sand(x,z)+(x<20.19&&(abs(z+30)<5.65||abs(z+40.5)<3.92)?.05:0);
}

// Independent static batches with tight bounds. The ocean stays
// continuous even when the headland occludes the lower shore.
export function buildBeach({paintings,box,oval,tube,part,quad,clock,wallLight,mesh,flush,scene,grain,wood,flat,
  shadow,pavilion,edge,ground,trailRim,small}){
  const partitions=[];
  let sandSurface;
  function area(name,bounds,build){
    const start=scene.children.length;
    build();flush();
    const group=new T.Group();
    group.name=name;
    group.add(...scene.children.slice(start));scene.add(group);
    partitions.push({group,bounds:new T.Box3(new T.Vector3(...bounds.slice(0,3)),new T.Vector3(...bounds.slice(3)))});
  }
  const rand=makeRng(3187);
  const chalk=()=>[0x706459,0x776b62,0x635956,0x907f6b][Math.floor(rand()*4)];

  // One camera-facing batch for the flames and their glow, with soft pools
  // on the cave surfaces in place of a point light per candle.
  const flames=new T.ShaderMaterial({
    uniforms:{time:clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 p;
      varying float phase;
      uniform float time;
      void main(){
        vec4 centre=modelViewMatrix*instanceMatrix[3];
        phase=time*6.+instanceMatrix[3].z*31.;
        p=position.xy;
        centre.xy+=p;
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float phase;
      void main(){
        float flicker=.88+.09*sin(phase)+.03*sin(phase*2.7);
        float h=(p.y+.043)/(.115*flicker);
        float bend=p.x-.008*sin(phase*1.7)*h;
        float body=length(vec2(bend*(35.+28.*h),2.*h-1.));
        float fire=1.-smoothstep(.72,1.08,body);
        float glow=flicker*exp(-10.*length(p))*(1.-smoothstep(.36,.5,length(p)));
        gl_FragColor=vec4(vec3(1.,.34,.045)*glow+vec3(1.,.88,.41)*fire,1.);
        #include <colorspace_fragment>
      }`
  });
  function candles(x,y,z,side){
    oval(x,y+.075,z,.37,.19,.33,0x443832);
    tube(x,y+.244,z,.237,.048,0x866138);
    for(const k of [-1,1]){
      const height=k===side?.32:.19,a=x+k*.058,b=z+k*.087,top=y+.265+height;
      tube(a,top-height/2,b,.064,height,0xffcb80,flat);
      tube(a,top+.012,b,.008,.032,0x261815);
      part(quad,flames,a,top+.068,b,1,1,1,0xffffff);
    }
    part(quad,wallLight,x-.53,y+.56,z,1.82,1.96,1,0xff8529,PI/2);
    part(quad,wallLight,x,y+.015,z,1.61,1.58,1,0xff942f,0,-PI/2);
  }

  area('Coastal trail',[6,-11,1,22,4,22],()=>{
    const points=[],colors=[],uv=[],indices=[];
    const trail=new T.Color(0xd7ae7e),rock=new T.Color(),moss=new T.Color(0x938449);
    // Each opening replaces part of the near-vertical bank. Fold the
    // surface under the upper trail, round the vault, then return to the
    // gravel along the floor. The arch closes at both ends of the cut.
    const add=(x,h,z,c,u,v,shade)=>{
      points.push(x,h,z);colors.push(c.r*shade,c.g*shade,c.b*shade);uv.push(u/4,v/4);
    };
    const connect=(n,stride)=>{
      indices.push(n-stride-1,n-1,n,n-stride-1,n,n-stride);
    };
    const wall=new T.Color();
    const rows=caves.map(()=>[]);
    const profileSize=4*5+3*7;
    const ends=[];
    for(let j=1;j<=37;j++){
      const z=clamp(2+j*.5,2.7,20.3);
      let column=0;
      const row=[];
      const vertex=(x,h,c,cliff=false,skip=false)=>{
        if(column&&j>1&&!skip)connect(points.length/3,profileSize);
        // Round the exposed ends without moving the mouths or walking lanes.
        const dz=z>17?-smooth((z-17)/4)*min(1.42,.19*(x-14.5)**2)
          :smooth((7-z)/4)*min(1.38,.19*(x-17)**2)*smooth((x-13.8)/.8);
        add(x,h,z+dz,c,x+(cliff?h:0),z+dz,.87+.18*rand());
        if(j===1||j===37)row.push([x,h,z+dz]);
        column++;
      };
      let top=ground(12,z);
      for(let i=0;i<4;i++){
        const h=i===3?beach-.25:traverse(i,z);
        const x=left+i*width+bend(z)+(i===0?.12:0),bank=abs(h-top);
        const c=caves[i],offset=c?z-c.z:99,inside=c&&abs(offset)<=c.radius;
        const arch=inside?Math.sqrt(1-(offset/c.radius)**2):0;
        const mouth=x+.22;
        const crown=h+(c?arch*(c.vault-.03+.09*rand()+c.y-h):0);
        for(let r=0;r<5;r++){
          const v=r/4,irregular=sin(PI*v)*min(1,bank);
          vertex((i===0&&r===0?12:x+(v-.5)*.44)+irregular*(.32*rand()-.11),
            top+(crown-top)*v+(.23*rand()-.12)*irregular,
            bank<.3?trail:rock.setHex(chalk()),bank>=.3);
        }
        if(inside)rows[i].push({mouth,crown,h,z,arch});
        // Duplicate the lower edge so the vault is open, with no face
        // bridging directly from its ceiling to the path.
        if(i<3){
          vertex(mouth,h,trail,false,true);
          for(let k=0;k<6;k++){
            const margin=(k===0||k===5)&&!inside;
            const tint=margin&&z>7&&z<16?moss:trail;
            vertex(x+.23+k*(i===0?.384:.408),h+(rand()-.5)*(margin?.063:.022),tint);
          }
        }
        top=h;
      }
      if(row.length)ends.push(row);
    }
    // Stitch the irregular terrain edge to the finer trail, using every
    // boundary vertex of both meshes, including at the lower phone density.
    const base=points.length/3,profiles=base/profileSize;
    for(const [x,y,z] of trailRim)add(x,y,z,abs(z-5)<1.9?trail:moss,x,z,.94);
    for(let i=0,j=0;i<trailRim.length-1||j<profiles-1;){
      const a=base+i,b=j*profileSize;
      if(j===profiles-1 || (i<trailRim.length-1&&trailRim[i+1][2]<points[(b+profileSize)*3+2])){
        indices.push(a,a+1,b);i++;
      }else{
        indices.push(a,b+profileSize,b);j++;
      }
    }
    // Continue the exact rim contour down to the sand. Side faces need
    // elevation as a texture coordinate, even where z stays constant.
    for(const [end,row] of ends.entries()){
      const face=end?1:-1;
      row.unshift(end?trailRim.at(-1):trailRim[0]);
      for(let j=0;j<=8;j++){
        const f=j/8;
        for(const [n,[x,h,z]] of row.entries()){
          const d=max(0,h-beach+.4);
          const y=h-d*f;
          const relief=f*smooth((x-11.75)/1.2)*(.32+.25*sin(2.2*x)+.13*cos(x*4.5+y)+.15*sin(1.43*y+x));
          if(j&&n)connect(points.length/3,row.length);
          const tone=.81+.12*sin(2*y+.44*x)+.08*cos(4.4*x-y);
          add(x,y,z+face*relief,wall.setHex(0x776451),x+.32*z,y,tone);
        }
      }
    }
    for(const c of caves){
      const back=c.x-c.depth;
      for(const [j,{mouth,crown,h,z,arch}] of rows[c.i].entries()){
        let n=0;
        const point=(x,y,tint,v,shade)=>{
          if(j&&n)connect(points.length/3,25);
          n++;add(x,y,z,tint,v,z,shade);
        };
        for(let k=0;k<=10;k++){
          const f=k/10,x=mouth+(back-mouth)*f;
          const y=caveHeight(c,x,z)+arch*(c.vault+sin(PI*f)*(.21+rand()*.31));
          point(x,k?y:crown,wall.setHex(chalk()),x,.74-.66*smooth(f*1.45));
        }
        for(let k=1;k<=4;k++){
          const light=1-abs(k-2)/2;
          point(back,c.y+arch*c.vault*(1-k/4),wall.setHex(0x825c43),back-.8*k,.17+light*.21);
        }
        for(let k=1;k<=10;k++){
          const f=k/10,x=back+(mouth-back)*f;
          point(x,k===10?h:caveHeight(c,x,z),trail,back-3.2-(x-back),.095+.84*smooth(f));
        }
      }
      for(const s of [-1,1])candles(back+.56,c.y,c.z+s*(c.radius-.82),s);
      for(const z of c.i===2?[c.z-1.09,c.z+1.09]:[c.z]){
        const index=c.i+Number(z>c.z);
        const {w,h}=paintings.hang('caves',index,back+.176,c.y+1.49,z,PI/2,c.i===2?1.79:2.08,1.7);
        box(back+.052,c.y+1.49,z,.13,h+.16,w+.16,0x38271c);
        box(back+.127,c.y+1.49,z,.036,h+.04,w+.04,0xb28755);
      }
      for(const s of [-1,1])for(let n=0;n<6;n++){
        const d=n*.71,sz=.22+rand()*.23;
        oval(c.x-d,c.y+.12+rand()*.41,c.z+(c.radius-.13)*s,.55,.31+rand()*.86,sz,chalk(),undefined,0,.3*rand());
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const surface=mesh(geo,new T.MeshLambertMaterial({map:grain,vertexColors:true,side:T.DoubleSide}));
    surface.receiveShadow=true;surface.castShadow=!small;

    for(let j=0;j<68;j++){
      const z=1.6+rand()*19.4,r=.22+rand()*.98;
      if(z<16)oval(19.28,beach-.36,z,r,r*(1+rand()),r*1.35,chalk(),undefined,rand());
      const i=j%3;
      if(z>7&&z<16&&abs(z-caves[i].z)>caves[i].radius){
        const h=traverse(i,z);
        oval(12+i*width+bend(z)+.09,h-.035,z,.18,.06+rand()*.19,.28,chalk(),undefined,rand());
      }
    }
  });
  area('Sand and headlands',[8,-14,-71,36,-4,29],()=>{
    const g=new T.PlaneGeometry(27,98,small?22:30,small?78:106);
    g.rotateX(-PI/2);g.translate(22.5,0,-21);
    const p=g.attributes.position,cols=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),h=sand(x,z);
      p.setY(i,h);
      g.attributes.uv.setXY(i,x/5,z/5);
      const k=(.89+.08*sin(x*1.7+z*.55)+.05*rand())*(1-.46*smooth((-h-9.16)/.8));
      cols.push(k,k*.8,k*.53);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.computeVertexNormals();
    mesh(g,new T.MeshLambertMaterial({map:grain,vertexColors:true})).receiveShadow=true;
    // Sample the rendered sand triangles, including the coarser phone grid.
    const {widthSegments:nx,heightSegments:nz}=g.parameters;
    sandSurface=(x,z)=>sampleGrid(p,nx,(x-9)*nx/27,(z+70)*nz/98);
    tideLine(mesh,sandSurface);
    for(let i=0;i<195;i++){
      const z=25-rand()*91,x=edge(z)+.7+rand()*2.2;
      if(z>2&&z<22||abs(z+30)<6.6||abs(z+40.5)<4.6||z< -59)continue;
      const r=.26+1.23*rand();
      const height=r*(.74+rand()),colour=chalk(),angle=rand(),tilt=rand()*.45;
      if(!driftwood.some(([v])=>abs(z-v)<2.7&&x+r>14.2))
        oval(x,beach-.29,z,r,height,r*1.31,colour,undefined,angle,tilt);
    }
    for(let j=0;j<20;j++){
      const z=24.4+rand()*1.7,x=14+j*.76;
      const r=1+rand()*1.6;
      oval(x,-10,z,r,r*1.75,1.54,chalk(),undefined,rand()*.58);
    }
  });
  area('Tidal stacks',[25,-15,15,42,-3,32],()=>{
    for(const [x,z,r] of [[30,22,1.7],[36,25,2.6]]){
      for(let j=0;j<9;j++){
        const s=r*(1-j*.085);
        oval(x+(rand()-.5)*j,-10.07,z+(rand()-.5)*j*1.3,s,s*(.63+rand()*.66),s*1.33,chalk(),undefined,rand()*3,.33);
      }
    }
  });
  // Leave the spray basin and the view from the beach completely open.
  // Isolated outcrops hug the far shore beyond the cascade.
  area('Beyond the falls',[10,-14,-115,24,-5,-78],()=>{
    for(const [z,offset,r] of [[-80,3.8,.87],[-83,5.1,1.52],[-88,3.3,.67],
      [-94,5.8,1.1],[-96,3.8,1.73],[-105,4.7,.76],[-110,5.3,1.32]]){
      const x=edge(z)+offset;
      oval(x,-10.16,z,r,r*1.13,r*1.47,chalk(),undefined,rand()*PI,.23);
      if(r>1)oval(x+r,-10.08,z+.63*r,r*.57,r*.46,r*.82,chalk(),undefined,rand()*PI);
    }
  });
  area('Strand gallery',[15,-10,-37,22,-3,-23],()=>pavilion(17,beach,-30,PI/2));
  area('Strand annex',[15,-10,-45,22,-3,-36],()=>pavilion(17,beach,-40.5,PI/2,2));
  area('Beach towel',[18,-10,-48,22,-8,-45],()=>{
    const {x,z,angle}=meditation;
    box(x,beach+.019,z,1.82,.032,1.34,0x35636c,angle);
    for(const s of [-1,1])for(const offset of [.72,.79,.86]){
      box(x+s*offset*cos(angle),beach+.036,z-s*offset*sin(angle),.031,.008,1.32,0xf2d6a0,angle);
    }
    shadow(x,beach+.03,z,1.6,1.3);
  });
  area('Sunshade',[18,-10,-20,24,-5,-14],()=>{
    for(const s of [-1,1]){
      const z=-16.8+s*.58;
      box(21.3,beach+.019,z,2.28,.032,.98,s>0?0xc76140:0x327678);
      for(const k of [-1,1])for(let n=0;n<3;n++)box(21.3+k*(.87+.081*n),beach+.037,z,.043,.012,.97,0xffe6b2);
    }
    box(20.24,beach+1.23,-16.8,.062,2.51,.062,wood);
    shadow(20.24,beach,-16.8,4.8,4.8);
    const vertices=[],colors=[];
    for(let i=0;i<16;i++){
      const point=(k,r,h)=>[20.24+r*cos(k*PI/8),beach+h,-16.8+r*sin(k*PI/8)];
      const a=point(i,1.73,1.91),b=point(i+1,1.73,1.91),c=point(i,.86,2.29),d=point(i+1,.86,2.29);
      vertices.push(...point(i,0,2.46),...d,...c,...c,...d,...a,...a,...d,...b,...a,...b,...point(i+.5,1.71,1.72));
      const tint=new T.Color(i%2?0xf9e8bc:0xc34228);
      for(let n=0;n<12;n++)colors.push(tint.r,tint.g,tint.b);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    oval(20.24,beach+2.46,-16.8,.066,.094,.066,wood);
  });
  const matrix=new T.Matrix4(),frustum=new T.Frustum();
  const ball=new T.Sphere();
  function inView(x,y,z,r){
    ball.center.set(x,y,z);ball.radius=r;
    return frustum.intersectsSphere(ball);
  }
  function update(camera){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const {x}=camera.position;
    for(const {group,bounds} of partitions){
      const inRange=group.name==='Tidal stacks'?x> -40:x> -6;
      group.visible=inRange&&frustum.intersectsBox(bounds);
    }
  }
  return {update,inView,sandSurface};
}

// Seaweed, shells, starfish and weathered branches share one static mesh.
function tideLine(mesh,surface){
  const points=[],colors=[],tint=new T.Color();
  function tri(a,b,c,shade=1){
    points.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
  }
  function beachFind(x,z,r,angle,star,colour){
    const point=(a,d,h)=>{
      const u=x+r*d*cos(a+angle),v=z+r*d*sin(a+angle);
      return [u,surface(u,v)+h*r+.007,v];
    };
    tint.setHex(colour);
    if(star){
      const centre=point(0,0,.26);
      for(let k=0;k<5;k++){
        const a=k*PI*.4,tip=point(a,1,.028),ridge=point(a,.57,.17);
        for(const s of [-1,1]){
          const v=point(a+s*PI*.2,.36,.025);
          tri(centre,v,ridge,s>0?.96:.74);tri(v,tip,ridge,s>0?.79:.65);
        }
      }
    }else{
      const base=point(PI,.34,.05);
      let prev,lip;
      for(let i=0;i<=18;i++){
        const a=(i-9)*.129;
        const mid=point(a,.41,i%2?.28:.39),end=point(a,i%2?.92:1,.03);
        if(i){
          const k=i%2?.77:1;
          tri(base,prev,mid,k);tri(prev,lip,end,k);tri(prev,end,mid,k);
        }
        prev=mid;lip=end;
      }
    }
  }
  for(let i=0;i<26;i++){
    const z=15-2.94*i+sin(i*4.65),x=coastEnd(z)-2.87-.98*cos(i*3.4);
    if(abs(z+16.8)<1.45&&x<22.75)continue;
    beachFind(x,z,.087+.028*sin(2*i),i*2.7,false,[0xffead0,0xd58462,0xffcf9e][i%3]);
    if(i%4===0)beachFind(x+.24,z+.15,.069,i*.82,false,0xffeed9);
  }
  for(const [z,d,r,a] of [[-54,2.38,.19,1],[-56.4,1.76,.14,.4],[-56.8,2.31,.23,2],
    [-59.7,1.5,.18,.1],[-62.6,1.27,.14,2.5],[-64.4,2.34,.19,1.6]])
    beachFind(coastEnd(z)-d,z,r,a,true,r>.18?0xdb592d:0xf28d43);

  // A few washed-up fans of ribbon weed on the wet sand. Each strip
  // follows the same triangles as the shells, even on the coarser mobile grid.
  const rand=makeRng(914);
  for(const z of [16,9.3,1.8,-5.7,-13.6,-22,-28.3,-36,-43,-51,-57.7,-63.3]){
    const x=coastEnd(z)-1.5-rand()*1.08,angle=rand()*2*PI;
    for(let i=0;i<5;i++){
      const a=angle+i*.62,length=.18+.34*rand();
      tint.setHex([0x657635,0x405e32,0x81903e][i%3]);
      let left,right;
      for(let j=0;j<=7;j++){
        const f=j/7,w=.039*sin(PI*f)**.6+.004;
        const point=s=>{
          const bend=.046*sin(f*8)*f+s*w;
          const u=x+cos(a)*length*f-sin(a)*bend,v=z+sin(a)*length*f+cos(a)*bend;
          return [u,surface(u,v)+.013+.018*sin(f*7+i)**2+s*.007,v];
        };
        const l=point(-1),r=point(1);
        if(j){tri(left,right,l,.8);tri(right,r,l);}
        left=l;right=r;
      }
    }
  }

  function limb(a,b,r,s){
    const axis=b.clone().sub(a).normalize();
    const u=new T.Vector3(0,1,0).cross(axis).normalize(),v=axis.clone().cross(u);
    let prev,tip;
    for(let i=0;i<=7;i++){
      const angle=i*2*PI/7;
      const dir=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle));
      const p=a.clone().addScaledVector(dir,r).toArray(),q=b.clone().addScaledVector(dir,s).toArray();
      if(i){
        tint.setHex(i%2?0xb59b7a:0xc9ae8c);
        tri(prev,p,q);tri(prev,q,tip);
        tri(b.toArray(),tip,q,.62);
      }
      prev=p;tip=q;
    }
  }
  for(const [z,side,size] of driftwood){
    const x=15.48+side*.21;
    const p=(u,y,v)=>new T.Vector3(x+u*size+.18*v,surface(x,z)+y*size,z+v*side*size);
    const base=p(-.35,.105,-1.62),joint=p(.02,.23,-.27),elbow=p(-.19,.16,.82);
    limb(base,joint,.203,.142);limb(joint,elbow,.15,.105);
    limb(elbow,p(.35,.03,2.02),.11,.039);
    const fork=p(.26,.65,.16);
    limb(joint,fork,.083,.061);limb(fork,p(.37,.84,.83),.06,.018);
    limb(fork,p(.72,.91,.26),.05,.012);
    limb(elbow,p(-.54,.48,1.67),.076,.023);
    for(let i=0;i<4;i++){
      const root=p(.06+.37*cos(i*2),.29+.3*sin(i*1.1),-1.96+.13*i);
      limb(base,root,.087,.047);
      limb(root,p(.35+.51*cos(i*2),.16+.63*sin(i*1.1),-2.31+.21*i),.048,.013);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})).name='Driftwood and shells';
}

// The crest and the board share a clock and the same analytic height field.
// Give each set a slightly different wait, line and turn without state per wave.
export function surf(t){
  const cycle=Math.floor(t/78),start=45+4*sin(5.1*cycle),age=t-78*cycle;
  const u=age-start,ride=clamp(u/13),out=smooth(age/23);
  // Every third set has a smaller, missed wave while the rider waits.
  const miss=cycle%3===1&&age<38;
  const run=10.52;
  const crest=miss?46-1.44*(age-29):44.75-run*u/13;
  const force=miss?.48*smooth((age-25)/3)*(1-smooth((age-34)/4))
    :smooth((u+5)/5)*(1-smooth((u-10)/4));
  const take=smooth((u+5)/5),paddle=smooth((age-1)/2)*(1-smooth((age-19)/4));
  const turn=sin(ride*PI)*sin(ride*PI*3+.4*cycle);
  const x=33.25+12.27*out-take*(1.75+run*ride+.28*turn);
  const z=-21-13*out+13*ride+turn*1.6;
  const heading=PI/2+.63-PI*smooth((u+8)/6)+.32*turn+PI*smooth((u-13)/5);
  const attempt=miss?smooth((age-25)/2)*(1-smooth((age-30)/2)):0;
  return {x,z,heading:heading-PI*attempt,turn,crest,force,u,
    paddle:paddle+take*(1-smooth(u/.46))+attempt,
    sit:smooth((age-21)/2)*(1-smooth((u+7)/2))*(1-attempt),
    stand:smooth((u-.35)/.82)*(1-smooth((u-11.78)/.94))};
}
export function seaLevel(x,z,t,{crest,force}){
  const f=x*1.03+t*1.32+.54*sin(z*.47+t*.36);
  const chop=.34*(sin(f)+.38*sin(2*f)+.21*cos(z*.91+t)+.18*sin(x*2.7+z));
  const q=(x-crest-.007*(z+28)**2)/2.21;
  const swell=force*(1-smooth((abs(z+28)-7)/9));
  return -10+chop*(1-.76*swell)+1.62*swell/(1+q*q*2);
}
export function oceanGrid(small){
  // Keep the open ocean coarse, concentrate samples in the surf break.
  const grid=stops=>{
    const a=[stops[0]];
    for(let i=1;i<stops.length;i+=2){
      const n=stops[i+1],start=a.at(-1);
      for(let j=1;j<=n;j++)a.push(start+(stops[i]-start)*j/n);
    }
    return a;
  };
  const xs=grid([0,24,7,50,small?32:52,310,small?31:65]);
  const zs=grid([-195,-47,small?19:33,-10,small?23:37,135,small?18:33]);
  const g=new T.PlaneGeometry(1,1,xs.length-1,zs.length-1);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setXYZ(i,xs[i%xs.length],-10,zs[Math.floor(i/xs.length)]);
  return g;
}
