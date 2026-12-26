import * as T from 'three';
import {collection} from './collection.js';
import {loadImage} from './instances.js';

const previews=/** @type {Record<string,string>} */(import.meta.glob('./exhibition/*.webp',{eager:true,import:'default'}));

// One set of triangles and one texture per area. Positions and normals also
// drive the viewing prompt so the preview and the inspection always agree.
export function makePaintings(scene){
  const areas=new Map(),spots=[],prefetched=new Map();
  const {sin,cos,min,ceil,sqrt}=Math;
  let disposed=false;
  function attach(group,img){
    const mat=group.mesh.material;
    if(mat.map)return;
    const map=new T.Texture(img);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=2;
    map.needsUpdate=true;
    mat.map=map;
    mat.needsUpdate=true;
    group.mesh.visible=group.range<3025;
  }
  function preload(area){
    const url=previews['./exhibition/'+area+'.webp'];
    if(!url)return Promise.resolve();
    let entry=prefetched.get(area);
    if(!entry){
      entry={img:null,promise:null};
      entry.promise=loadImage(url).then(img=>{
        if(disposed)return;
        entry.img=img;
        const group=areas.get(area);
        if(group?.mesh)attach(group,img);
      },()=>{
        prefetched.delete(area);
      });
      prefetched.set(area,entry);
    }
    return entry.promise;
  }
  function loadArea(area,group){
    if(group.loading)return;
    const pre=prefetched.get(area);
    if(pre?.img){attach(group,pre.img);return}
    const url=previews['./exhibition/'+area+'.webp'];
    if(!url)return;
    const version=++group.version;
    group.loading=true;
    (pre?pre.promise.then(()=>pre.img):loadImage(url)).then(img=>{
      if(disposed||group.version!==version)return;
      group.loading=false;
      if(img)attach(group,img);
    },()=>{
      if(group.version===version)group.loading=false;
    });
  }
  function hang(area,index,x,y,z,yaw,maxWidth,maxHeight){
    const works=collection[area],work=works[index];
    if(!work)return {w:1.16,h:1.79};
    const ratio=work[2]/work[3];
    const w=min(maxWidth,maxHeight*ratio),h=w/ratio;
    const nx=sin(yaw),nz=cos(yaw);
    if(!areas.has(area))areas.set(area,{positions:[],uv:[],range:Infinity,loading:false,version:0});
    const group=areas.get(area);
    const cols=ceil(sqrt(works.length)),rows=ceil(works.length/cols);
    const col=index%cols,row=Math.floor(index/cols);
    // Each cell has four repeated edge pixels for filtering at a distance.
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const offset=(u-.5)*w;
      group.positions.push(x+nz*offset,y+(v-.5)*h,z-nx*offset);
      group.uv.push((col+(4+376*u)/384)/cols,1-(row+(4+376*(1-v))/384)/rows);
    }
    spots.push({work,group,x,y,z,nx,nz,w,h});
    return {w,h};
  }
  function finish(){
    for(const [area,group] of areas){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(group.positions,3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute(group.uv,2));
      group.positions=group.uv=null;
      group.mesh=new T.Mesh(geometry,new T.MeshBasicMaterial());
      group.mesh.visible=false;
      scene.add(group.mesh);
      const pre=prefetched.get(area);
      if(pre?.img)attach(group,pre.img);
    }
  }
  const direction=new T.Vector3();
  let lastNight=null;
  function update(camera,night){
    const p=camera.position;
    camera.getWorldDirection(direction);
    for(const group of areas.values())group.range=Infinity;
    let best=null,score=0;
    for(const spot of spots){
      const {x,y,z,nx,nz,group}=spot;
      const dx=x-p.x,dy=y-p.y,dz=z-p.z;
      const d2=dx*dx+dy*dy+dz*dz;
      group.range=min(group.range,d2);
      if(d2>20.25||Math.abs(dy)>1.35)continue;
      const depth=-dx*nx-dz*nz;
      if(depth<.12||depth*depth<.29*d2)continue;
      const aim=(direction.x*dx+direction.y*dy+direction.z*dz)/sqrt(d2);
      if(aim<.865)continue;
      const rank=aim-.003*d2;
      if(rank>score){best=spot.work;score=rank}
    }
    const nightChanged=night!==lastNight;
    lastNight=night;
    const tint=night?0xecd9bc:0xffffff;
    for(const [area,group] of areas){
      const {range,mesh}=group;
      const mat=mesh.material;
      if(range>4900){
        if(group.loading){group.version++;group.loading=false}
        if(mat.map){mat.map.dispose();mat.map=null}
        prefetched.delete(area);
      }
      if(range<2500&&!mat.map)loadArea(area,group);
      mesh.visible=!!mat.map&&range<3025;
      if(nightChanged)mat.color.setHex(tint);
    }
    return best;
  }
  function dispose(){
    disposed=true;
    prefetched.clear();
  }
  return {hang,finish,preload,update,dispose};
}

