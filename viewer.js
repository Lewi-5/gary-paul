import {clamp} from './math.js';
import roomUrl from './art/room.webp';

// The original image is requested only for the open work. Both views share it.
export const viewer=createViewer();

function createViewer(){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const listen=(element,type,handler,capture=false)=>element.addEventListener(type,handler,capture);
  const dialog=/** @type {HTMLDialogElement} */(document.getElementById('inspection'));
  const closeButton=/** @type {HTMLButtonElement} */(dialog.querySelector('.dismiss'));
  const card=/** @type {HTMLElement} */(dialog.querySelector('.art-card'));
  const picture=card.querySelector('img');
  const detail=/** @type {HTMLElement} */(dialog.querySelector('.detail-window'));
  const crop=detail.querySelector('img');
  picture.decoding=crop.decoding='async';
  const title=dialog.querySelector('h2');
  const contextButton=document.getElementById('show-room');
  const room=/** @type {HTMLDialogElement} */(document.getElementById('context-view'));
  const backdrop=room.querySelector('img');
  const frame=/** @type {HTMLElement} */(room.querySelector('.room-frame'));
  const hanging=frame.querySelector('img');
  const status=room.querySelector('[role=status]');
  let work,pan,tilt,focusX,focusY,width,height,cardW=1,cardH=1,detailW=1,detailH=1;
  const hint=document.getElementById('dismiss-hint');
  const [previous,next]=/** @type {NodeListOf<HTMLButtonElement>} */(dialog.querySelectorAll('.turn-page button'));
  let list=[],returnCanvas;
  if(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0)hint.textContent='Tap × to exit painting view';

  function position(x,y){
    focusX=clamp(x,detailW/2,width-detailW/2);
    focusY=clamp(y,detailH/2,height-detailH/2);
    crop.style.transform='translate3d('+(detailW/2-focusX)+'px,'+(detailH/2-focusY)+'px,0)';
  }
  function size(){
    if(!dialog.open)return;
    const [, ,w,h,x,y]=work;
    const ratio=w/h,stage=card.parentElement;
    cardW=Math.min(stage.clientWidth,stage.clientHeight*ratio);
    cardH=cardW/ratio;
    card.style.width=cardW+'px';
    card.style.height=cardH+'px';
    detailW=detail.clientWidth;detailH=detail.clientHeight;
    const scale=3.25*Math.max(detailW/w,detailH/h);
    width=w*scale;height=h*scale;
    crop.style.width=width+'px';crop.style.height=height+'px';
    position(width*x/100,height*y/100);
  }
  // Reuse the image already painted in the grid until the original is decoded.
  const original=new Image();
  function display(src){
    picture.src=crop.src=src;
    if(room.open)hanging.src=src;
  }
  function show(item,group=[],canvas=null,preview=''){
    if(!item)return;
    settle();
    work=item;
    list=group;
    returnCanvas=canvas;
    previous.hidden=next.hidden=list.length<2;
    hint.hidden=!!list.length;
    const [file,name]=work;
    title.textContent=name;
    dialog.style.setProperty('--ratio',String(work[2]/work[3]));
    picture.alt=name;
    display(preview||'previews/'+file+'.webp');
    original.src='paintings/'+file;
    original.decode().then(()=>{
      if(dialog.open&&work===item)display(original.src);
    }).catch(()=>{}); // A cancelled or failed request leaves the preview in place.
    if(!dialog.open)dialog.showModal();
    size();
  }
  function openRoom(){
    const [,name,w,h]=work;
    // Estimate a relative size from the source resolution, softened for small
    // scans. Keep the whole canvas inside the clear wall above the chair.
    const scale=Math.min(1000/w,710/h,.33*Math.sqrt(2150/Math.max(w,h)));
    frame.style.width=(w*scale/2304*100)+'%';
    frame.style.aspectRatio=w+' / '+h;
    hanging.alt=name+' on the living room wall';
    hanging.src=picture.src;
    if(!backdrop.naturalWidth){
      status.textContent='Loading room…';
      backdrop.src=roomUrl;
    }
    room.showModal();
  }
  function closeRoom(){
    room.close();
    hanging.removeAttribute('src');
    if(returnCanvas)closeButton.focus({preventScroll:true});
  }
  listen(backdrop,'load',()=>{
    status.textContent='';
    room.classList.add('ready');
  });
  listen(backdrop,'error',()=>{status.textContent='The room could not load. Please try again.'});
  listen(contextButton,'click',openRoom);
  listen(room.querySelector('.dismiss'),'click',closeRoom);
  listen(room,'click',event=>{if(event.target===room)closeRoom()});
  listen(room,'cancel',event=>{event.preventDefault();closeRoom()});
  function settle(){
    tilt=pan=null;
    card.style.transform='';
    card.classList.remove('held');
    card.style.removeProperty('--shine');
  }
  function close(){
    if(!dialog.open)return;
    if(room.open)closeRoom();
    dialog.close();
    settle();
    original.removeAttribute('src');
    picture.removeAttribute('src');crop.removeAttribute('src');
    returnCanvas?.focus({preventScroll:true});
    returnCanvas=null;list=[];
  }
  listen(window,'resize',size);
  function browse(step){
    show(list[(list.indexOf(work)+step+list.length)%list.length],list);
  }
  listen(previous,'click',()=>browse(-1));
  listen(next,'click',()=>browse(1));
  listen(closeButton,'click',close);
  listen(dialog,'click',event=>{if(event.target===dialog)close()});
  listen(dialog,'cancel',event=>{event.preventDefault();close()});
  // Capture before the walk's Escape handler and prevent movement while reading.
  listen(window,'keydown',event=>{
    const enter=event.key==='Enter';
    if(!dialog.open||event.key==='Tab')return;
    if(room.open){
      event.stopImmediatePropagation();
      if(enter||event.key==='Escape'){
        event.preventDefault();
        if(!event.repeat)closeRoom();
      }
      return;
    }
    if((event.code==='Space'||enter)&&event.target===contextButton){
      event.stopImmediatePropagation();
      return;
    }
    if((event.code==='Space'||enter)&&event.target.closest?.('.turn-page'))return;
    if(event.code==='Space'&&event.target===closeButton)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(enter||event.key==='Escape'){
      if(!event.repeat)close();
      return;
    }
    if(list.length&&event.target!==detail&&['ArrowLeft','ArrowRight'].includes(event.key)){
      browse(event.key==='ArrowLeft'?-1:1);
      return;
    }
    const step=detail.clientWidth*.11;
    if(event.key==='ArrowLeft')position(focusX-step,focusY);
    if(event.key==='ArrowRight')position(focusX+step,focusY);
    if(event.key==='ArrowUp')position(focusX,focusY-step);
    if(event.key==='ArrowDown')position(focusX,focusY+step);
  },true);
  listen(detail,'pointerdown',e=>{
    if(pan||e.button!==0)return;
    detail.setPointerCapture(e.pointerId);
    pan={id:e.pointerId,x:e.clientX+focusX,y:e.clientY+focusY};
  });
  listen(detail,'pointermove',e=>{
    if(pan?.id===e.pointerId)position(pan.x-e.clientX,pan.y-e.clientY);
  });
  listen(detail,'lostpointercapture',()=>{pan=null});
  if(!reduced){
    listen(card,'pointerdown',e=>{
      if(tilt||e.button!==0)return;
      card.setPointerCapture(e.pointerId);
      tilt={id:e.pointerId,x:e.clientX,y:e.clientY};
      card.classList.add('held');
    });
    listen(card,'pointermove',e=>{
      if(tilt?.id!==e.pointerId)return;
      const x=clamp((e.clientX-tilt.x)/cardW,-.5,.5);
      const y=clamp((e.clientY-tilt.y)/cardH,-.5,.5);
      card.style.transform='rotateX('+(-y*26)+'deg) rotateY('+(x*26)+'deg)';
      card.style.setProperty('--shine',(50+70*x+26*y)+'%');
    });
    listen(card,'lostpointercapture',settle);
  }
  return {show,active:()=>dialog.open,close};
}

// Only install walk-specific controls for the lifetime of the scene.
export function paintingViewer(canvas,listen,reset,touch){
  const button=document.getElementById('inspect');
  button.querySelector('kbd').hidden=touch;
  let work;
  function open(){
    if(!work||viewer.active())return;
    reset();viewer.show(work,[],canvas);
  }
  listen(button,'click',open);
  listen(window,'keydown',event=>{
    if(event.key!=='Enter'||!work||viewer.active()||event.target.closest?.('.walk-tools'))return;
    event.preventDefault();
    if(!event.repeat)open();
  },true);
  return {
    active:viewer.active,close:viewer.close,
    target(next){
      if(next===work)return;
      work=next;
      button.hidden=!work;
      if(work)button.setAttribute('aria-label','View '+work[1]);
    }
  };
}
