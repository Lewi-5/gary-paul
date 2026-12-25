import {smooth} from './math.js';

// Only URLs enter the JS bundle. The mixer fetches recordings within earshot.
const samples = /** @type {Record<string, string>} */ (
  import.meta.glob('./audio/*.mp3', {eager:true, import:'default'})
);

export function makeSoundscape({ctx,edge,river,entrance,centre,portraits,signal}){
  const {max,hypot,sin,cos,abs}=Math;
  const near=(d,range)=>smooth(1-d/range);
  const button=document.getElementById('mute');
  const master=ctx.createGain(),tracks=new Map();
  master.gain.value=0;
  master.connect(ctx.destination);
  let muted=false,next=0,suspendTimer,nextOwl=0;
  try {muted=localStorage.getItem('headland-muted')==='true'} catch {}

  function volume(){
    const quiet=muted || document.hidden;
    clearTimeout(suspendTimer);
    master.gain.setTargetAtTime(quiet ? 0 : 1,ctx.currentTime,quiet ? .012 : .12);
    if(document.hidden)ctx.suspend().catch(()=>{});
    else if(muted){
      // Finish the short fade before letting the device stop the audio graph.
      suspendTimer=setTimeout(()=>ctx.suspend().catch(()=>{}),110);
    }else ctx.resume().catch(()=>{});
    button.setAttribute('aria-pressed',String(muted));
    button.title=muted?'Unmute sound':'Mute sound';
  }
  button.hidden=false;
  button.addEventListener('click',()=>{
    muted=!muted;
    try {localStorage.setItem('headland-muted',String(muted))} catch {}
    volume();
  },{signal});
  document.addEventListener('visibilitychange',volume,{signal});
  signal.addEventListener('abort',()=>clearTimeout(suspendTimer),{once:true});
  volume();

  async function decode(name,track){
    const response=await fetch(samples['./audio/'+name+'.mp3'],{signal});
    if(!response.ok)throw Error('Missing recording: '+name);
    const buffer=await ctx.decodeAudioData(await response.arrayBuffer());
    if(signal.aborted)return;
    const gain=ctx.createGain();
    gain.gain.value=0;
    if(ctx.createStereoPanner){
      const stereo=ctx.createStereoPanner();
      gain.connect(stereo).connect(master);
      track.output=stereo;
      track.pan=stereo.pan;
    }else{
      gain.connect(master);
      track.output=gain;
    }
    track.gain=gain.gain;
    if(name==='owl'){
      track.buffer=buffer;
      track.input=gain;
      return;
    }
    // Some mobile decoders leave a little MP3 encoder padding. Loop inside
    // that silence, on the steady part of the pre-crossfaded recording.
    const pcm=buffer.getChannelData(0);
    let first=0,last=pcm.length-1;
    while(first<last && abs(pcm[first])<.0002)first++;
    while(last>first && abs(pcm[last])<.0002)last--;
    const source=ctx.createBufferSource();
    source.buffer=buffer;source.loop=true;
    source.loopStart=first/buffer.sampleRate;
    source.loopEnd=(last+1)/buffer.sampleRate;
    source.connect(gain);
    track.source=source;
    source.start(0,source.loopStart);
  }
  function layer(name,level,pan=0){
    const track=tracks.get(name);
    if(!track){
      if(level<.0005)return;
      const state={};
      tracks.set(name,state);
      decode(name,state).catch(()=>{if(!signal.aborted)console.warn('Missing ambient layer',name)});
      return;
    }
    if(!track.gain)return;
    const time=ctx.currentTime;
    // Let brief absences fade smoothly, then release silent loops and their PCM.
    if(level>0)track.lastHeard=time;
    else if(track.source && time-(track.lastHeard??0)>20){
      track.source.stop();
      track.output.disconnect();
      tracks.delete(name);
      return;
    }
    if(track.level!==level){
      track.level=level;
      track.gain.setTargetAtTime(level,time,name==='bike' ? .068 : .32);
    }
    if(track.pan && level>0)track.pan.setTargetAtTime(pan,time,.095);
  }
  return function mix(t,{x,z},yaw,night,rider,rain){
    if(t<next || muted || document.hidden)return;
    next=t+.065;
    const rightX=cos(yaw),rightZ=-sin(yaw);
    const pan=(a,b)=>.76*(a*rightX+b*rightZ)/max(1.6,hypot(a,b));
    const main=smooth((entrance+1.7-x)/4)*smooth((9-abs(z-centre))/2);
    const wing=smooth((portraits.half+.25-abs(x-entrance+portraits.mid))/.6);
    const inside=max(main,wing);
    const outside=1-.96*inside;
    const coast=near(max(0,edge(z)-x),16);
    const water=near(max(0,river.bank(x,z)),14);
    const fallsX=14-x,fallsZ=-70.3-z;
    const falls=near(hypot(fallsX,fallsZ),26);
    const trees=outside*(1-.82*coast)*(1-.45*rain);
    layer('forest',night ? 0 : .235*trees);
    layer('crickets',night ? .135*trees : 0);
    // Schedule a single distant call at a time, on the same clock as the walk.
    const owl=tracks.get('owl');
    if(!night){
      nextOwl=0;
      layer('owl',0);
      if(owl?.call){
        owl.call.stop(ctx.currentTime+.4);
        owl.call=null;
      }
    }else{
      if(!nextOwl)nextOwl=t+9+Math.random()*14;
      if(owl || (t>=nextOwl-3 && inside<.25))layer('owl',.17*trees,owl?.direction||0);
      if(t>=nextOwl && owl?.buffer && inside<.25){
        const call=ctx.createBufferSource();
        call.buffer=owl.buffer;
        call.connect(owl.input);
        owl.direction=Math.random()*1.2-.6;
        owl.call=call;
        call.start();
        nextOwl=t+55+Math.random()*60;
      }
    }
    layer('waves',outside*.36*coast*(1-.5*falls),.36*rightX);
    layer('river',outside*.31*water*(1-.55*falls),pan(0,(river.near(x)+river.far(x))*.5-z)*.65);
    layer('falls',outside*.49*falls,pan(fallsX,fallsZ));
    layer('rain',rain*(.145-.118*inside));
    layer('museum',inside*.082);
    const dx=rider?rider.x-x:0,dz=rider?rider.z-z:0;
    layer('bike',rider ? .57*near(hypot(dx,dz),12)**2*outside : 0,pan(dx,dz));
  };
}
