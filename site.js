import {allWorks} from './collection.js';
import {viewer} from './viewer.js';

const $ = s => document.querySelector(s);
const each = (s, fn) => document.querySelectorAll(s).forEach(fn);
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const byTitle=name=>allWorks.find(work=>work[1]===name);
const featured=['Five Crows','One View of Rainier','Montreal Street','Crow One'].map(byTitle);
const tabs=Array.from(/** @type {NodeListOf<HTMLButtonElement>} */(document.querySelectorAll('.tabs button')));
const categories=tabs.slice(1).map(tab=>tab.id);
const groups=categories.map(category=>allWorks.filter(([path])=>String(path).startsWith(category+'/')));
// Space each category evenly across the scroll, retaining order within a folder.
const mixed=groups.flatMap(group=>group.map((work,i)=>({work,at:(i+.5)/group.length})))
  .sort((a,b)=>a.at-b.at).map(item=>item.work);
const wall=$('.wall');
let activeTab=-1;

// Fit the staggered grid to the actual frame and caption, including wrapped titles.
const sizes=new ResizeObserver(entries=>{
  const gap=Math.min(innerWidth*.046,78);
  for(const entry of entries){
    const button=/** @type {HTMLElement} */(entry.target);
    const height=entry.borderBoxSize?.[0]?.blockSize??button.offsetHeight;
    button.style.gridRowEnd='span '+Math.ceil((height+gap)/5);
  }
});
function frame(work,group){
  const [file,name,w,h]=work;
  const button=document.createElement('button'),img=new Image();
  img.loading='lazy';img.decoding='async';img.alt='';
  img.width=w;img.height=h;img.src='previews/'+file+'.webp';
  const label=document.createElement('span');
  label.textContent=name;
  button.append(img,label);
  button.onclick=()=>viewer.show(work,group,null,img.currentSrc);
  return button;
}
function home(){
  const cover=/** @type {HTMLImageElement} */($('#cover'));
  if(cover.hasAttribute('src'))return;
  const hero=featured[0];
  cover.sizes='100vw';
  cover.srcset=`previews/${hero[0]}.webp 800w, paintings/${hero[0]} ${hero[2]}w`;
  cover.src='paintings/'+hero[0];
  $('#hero-art').onclick=()=>viewer.show(hero,featured,null,cover.currentSrc);
  for(const work of featured.slice(1))$('.featured').append(frame(work,featured));
}
$('#scroll').onclick=()=>$('.featured').scrollIntoView({
  behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
});
$('.top').onclick=()=>{window.scrollTo(0,0);tabs[activeTab].focus({preventScroll:true})};
function hang(index){
  if(index===activeTab)return;
  activeTab=index;
  tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',String(index===i));
    tab.tabIndex=index===i?0:-1;
  });
  const group=index===0?mixed:groups[index-1];
  sizes.disconnect();
  wall.setAttribute('aria-labelledby',tabs[index].id);
  wall.replaceChildren(...group.map(work=>frame(work,group)));
  for(const button of wall.children)sizes.observe(button);
  window.scrollTo(0,0);
}
tabs.forEach((tab,i)=>{
  tab.onclick=()=>hang(i);
  tab.onkeydown=e=>{
    const jump={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
    if(jump===undefined)return;
    e.preventDefault();hang(jump);tabs[jump].focus({preventScroll:true});
  };
});

const inputs=touch?['Left stick','Drag','Bottom right','Tap prompt']:['WASD / Arrow keys','Drag mouse','Space','Enter'];
['Walk','Look around','Switch day and night','View painting'].forEach((label,i)=>{
  const key=document.createElement('dt'),action=document.createElement('dd');
  key.textContent=inputs[i];action.textContent=label;
  $('.instructions').append(key,action);
});
$('#hint').textContent=inputs[0]+' to walk · Drag to look';
let cleanup,request=0;
const tour = $('#tour'), start = $('#start'), notice = $('.notice');
const normal = notice.textContent;
let audioContext;
function leave() {
  request++;
  if (cleanup) cleanup();
  cleanup = null;
  if (audioContext) audioContext.close().catch(()=>{});
  audioContext = null;
  $('#mute').hidden = true;
  tour.hidden = true;
  tour.querySelector('canvas')?.remove();
  start.disabled = false;
  notice.textContent = normal;
  if (!$('#walk').hidden) start.focus({preventScroll:true});
}
function fallback(error) {
  leave();
  console.warn('Walk unavailable',error);
  notice.textContent = 'The 3D view could not run here. You can still browse the gallery.';
}
start.onclick = async () => {
  const ticket = ++request;
  start.disabled = true;
  notice.textContent = 'Preparing the walk…';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, powerPreference:'low-power'});
    if (!gl) throw Error('WebGL 2 unavailable');
    // Unlock sound during the original click, including on mobile Safari.
    // Audio support is optional and must never prevent entering the walk.
    try {
      const AudioCtx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      audioContext = new AudioCtx();
      audioContext.resume().catch(()=>{});
    } catch { audioContext = null; }
    const {enterWalk} = await import('./walk.js');
    if (ticket !== request) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return; }
    cleanup = await enterWalk(canvas, gl, touch, fallback, audioContext, () => {
      if (ticket !== request) return false;
      tour.prepend(canvas);
      tour.hidden = false;
      canvas.tabIndex = -1;
      canvas.focus({preventScroll:true});
      return true;
    });
    if (ticket !== request && cleanup) { cleanup(); cleanup = null; }
  } catch (e) { if (ticket === request) fallback(e); }
};
$('#exit').onclick = leave;
function route() {
  const page = ['#gallery','#walk'].includes(location.hash) ? location.hash.slice(1) : 'home';
  if (!tour.hidden || start.disabled) leave();
  viewer.close();
  document.body.dataset.page = page;
  each('main section', s => s.hidden = s.id !== page);
  each('nav a', a => {
    if (a.hash === '#' + page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if (page === 'home') home();
  if (page === 'gallery') hang(0);
  window.scrollTo(0,0);
}
window.addEventListener('hashchange', route);
window.addEventListener('pagehide', leave);
window.addEventListener('keydown',e=>{
  if(!tour.hidden&&!viewer.active()&&e.key==='Escape')leave();
});
route();
