const $ = id => document.getElementById('ex-'+id);
// Keep the worker, worklet and WASM on the same revision as the player.
const revision = new URL(import.meta.url).search;
const asset = name => new URL(name+(name.startsWith('audio/')?'':revision),import.meta.url);
const tracks = [
  ["Strat DI", 27.0423, "strat-di-613906.mp3"],
  ["Ska rhythm", 11.2941, "ska-rhythm-813537.mp3"],
  ["P90 arpeggio", 10.75, "p90-arpeggio-453384.mp3"],
  ["Slow picking", 38.4, "slow-picking-721687.mp3"],
  ["Bright picking", 37.7778, "bright-picking-697993.mp3"],
  ["P90 sustain", 4.6016, "p90-sustain-452847.flac"]
];
// Last field raises the input RMS target in dB, subject to the shared peak ceiling.
const bassTracks = [
  ["P-Bass", 10.6667, "p-bass-716623.mp3", 3.7],
  ["Fretless", 19.2, "fretless.flac", 3],
  ["Slow bass", 19.2, "slow-bass-721684.flac", 5.1],
  ["Direct bass", 16.695, "direct-bass-734950.mp3", 3],
  ["Slap bass", 9.6, "slap-bass-413890.mp3", 2.3],
  ["Electric bass", 8.7273, "electric-bass-483130.mp3", 2.8],
  ["C minor groove", 19.2, "c-minor-groove-412838.mp3", 2.8]
];
let group=0;
const presets=[
  {amp:1,cab:1}, // Guitar: Lead with GB30
  {amp:0,cab:0}  // Bass: Bass with GB25
];
const defaults=[presets[group].amp,2,presets[group].cab,95.25,95.25,64,64,64,64,48,0,0,1,95.25,63.5,0,64,32,64,80,Number($('neural').defaultChecked)];
const names=['Amp','Input mode','Cabinet','Volume I','Volume II','Bass','Middle','Treble','Presence','Boost amount','Boost','Bright','Ghost','Output','Room','Host gate','Threshold','Hold','Release','Depth'];
const menus=[['Bass','Lead','Brown'],['Low','High','Jumped'],['GB25','GB30','JB / GB','EV12','D65','Vee30','Direct']];
const values=defaults.slice();
let bypass=false, player=null, context, ready, playing=false, serial=0;
// Normalized peaks for the first loop in each tab before audio loads.
const preview=[91,72,74,81,79,78,60,65,42,42,33,57,56,49,42,38,40,37,45,42,41,53,51,47,52,41,39,66,71,57,60,56,52,53,56,50,57,41,42,77,70,54,49,53,52,60,54,53,62,67,68,59,56,49,47,46,98,74,75,80,78,78,67,71,49,46,37,81,68,60,51,65,65,58,63,58,48,55,50,47,51,42,39,36,70,65,60,54,56,53,55,50,53,40,40,78,67,44,56,58,62,61,61,55,52,68,67,60,55,52,47,44,100,85,72,81,79,79,71,65,49,48,79,79,58,49,55,58,51,55,55,47,47,53,52,47,52,41,39,39,67,71,60,52,56,53,56,52,57,42,42,77,70,64,67,50,55,52,60,54,53,67,61,68,59,51,47,41,98,92,72,79,80,78,78,71,55,45,37,81,78,65,57,54,65,65,63,60,52,55,53,51,47,51,38,39,67,70,60,54,55,52,55,54,53,46,45,78,66,49,59,55,62,60,61,55,55,68,66,67,59,55,52,47,38].map(v=>v/100);
const bassPreview=[59,51,48,44,41,40,37,36,34,32,31,29,28,28,80,100,21,5,2,2,1,1,17,5,5,24,11,11,60,52,49,45,41,41,37,68,55,46,6,3,2,15,47,45,42,12,7,4,25,63,59,56,53,49,47,45,44,42,40,39,38,36,34,33,32,30,29,28,27,25,24,23,23,21,20,20,19,18,17,17,16,15,15,15,49,40,4,1,1,0,1,1,8,5,54,46,38,8,1,0,1,16,11,9,32,55,48,46,11,5,2,16,67,56,47,44,40,38,36,35,33,31,29,28,27,26,71,38,15,4,3,3,2,42,21,15,19,17,9,10,63,52,49,43,40,38,36,65,58,37,4,3,3,19,90,74,61,14,8,6,4,49,68,56,51,47,43,42,41,40,39,38,37,36,35,33,32,31,29,28,27,26,24,23,22,21,20,19,19,18,17,17,16,16,15,15,14,14,13,13,13,12,12,11,11,10,10,10,10,9,9,9,9,9,8,8,8,7,7,7,7,7,6,5,3].map(v=>v/100);
const waveforms=new Map([[tracks[0][2],preview],[bassTracks[0][2],bassPreview]]);
let position=0, duration=tracks[0][1], peaks=preview;
const face=document.querySelector('.ex-face');
const controls=[];
const limit=(x,min,max)=>Math.min(max,Math.max(min,x));
function settings(){
  return {values,bypass};
}
function update(){
  player?.worker.postMessage({type:'controls',...settings()});
}
function create(tag,id,x,y){
  const el=document.createElement(tag);
  controls[id]=el;
  el.style.left=x/360*100+'%';
  el.style.top=y/332*100+'%';
  el.setAttribute('aria-label',names[id]);
  face.append(el);
  return el;
}
function display(id,read=true){
  const el=controls[id],v=values[id];
  let text;
  if(id<3){
    text=menus[id][v];
    el.textContent=text;
    const list=document.getElementById(el.getAttribute('aria-controls'));
    Array.from(list.children).forEach((item,i)=>item.setAttribute('aria-selected',i===v));
  } else if(el.className==='ex-knob'){
    text=(100*v/127).toFixed(1)+'%';
    el.setAttribute('aria-valuenow',v.toFixed(2));
    el.setAttribute('aria-valuetext',text);
    el.style.setProperty('--turn',(v/127-.5)*270+'deg');
  } else {
    const on=id===12?!v:!!v;
    el.setAttribute('aria-pressed',on);
    el.style.setProperty('--sprite',on?'100%':'80%');
    text=on?'On':'Off';
  }
  el.title=names[id]+' · '+text;
  if(read) $('readout').textContent=el.title;
}
function set(id,value){
  values[id]=value;
  display(id);
  update();
}
function place(id,x,y,sprite){
  const el=create('button',id,x,y);
  el.type='button';
  if(sprite===undefined) {
    el.onclick=()=>set(id,1-values[id]);
    return;
  }
  el.className='ex-knob';
  el.style.setProperty('--sprite',sprite*20+'%');
  el.setAttribute('role','slider');
  el.setAttribute('aria-valuemin',0);
  el.setAttribute('aria-valuemax',127);
  el.setAttribute('aria-orientation','vertical');
  el.onfocus=()=>display(id);
  el.onpointerdown=e=>{
    if(e.button!==0)return;
    el.setPointerCapture(e.pointerId);
    const start=values[id],y=e.clientY;
    display(id);
    el.onpointermove=ev=>{
      if(ev.pointerId===e.pointerId)set(id,limit(start+(y-ev.clientY)*(ev.shiftKey ? .1 :.8),0,127));
    };
  };
  el.onlostpointercapture=()=>el.onpointermove=null;
  el.ondblclick=()=>set(id,defaults[id]);
  el.onkeydown=e=>{
    const step=e.shiftKey ? .1 :1;
    const v={ArrowUp:values[id]+step,ArrowRight:values[id]+step,ArrowDown:values[id]-step,
      ArrowLeft:values[id]-step,Home:0,End:127,Enter:defaults[id]}[e.key];
    if(v!==undefined){e.preventDefault();set(id,limit(v,0,127));}
  };
}
[5,6,7,8,3,4].forEach((id,i)=>place(id,40+56*i,100,i>=4?1:0));
let openMenu=null;
function closeMenu(){
  if(!openMenu)return;
  const {button,list}=openMenu;
  button.setAttribute('aria-expanded','false');
  button.removeAttribute('aria-activedescendant');
  list.hidden=true;
  openMenu=null;
}
document.addEventListener('pointerdown',e=>{
  if(openMenu && !openMenu.button.contains(e.target) && !openMenu.list.contains(e.target))closeMenu();
});
menus.forEach((options,id)=>{
  const button=create('button',id,81+99*id,189);
  button.type='button';
  button.className='ex-selector';
  button.setAttribute('role','combobox');
  button.setAttribute('aria-expanded','false');
  const list=document.createElement('div');
  list.id='ex-options-'+id;
  list.className='ex-options';
  list.hidden=true;
  list.setAttribute('role','listbox');
  list.setAttribute('aria-label',names[id]);
  button.setAttribute('aria-controls',list.id);
  face.append(list);
  let active;
  function highlight(i){
    active=i;
    for(const item of list.children)item.classList.toggle('active',item===list.children[i]);
    button.setAttribute('aria-activedescendant',list.children[i].id);
    const item=list.children[i];
    if(item.offsetTop<list.scrollTop)list.scrollTop=item.offsetTop;
    else if(item.offsetTop+item.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=item.offsetTop+item.offsetHeight-list.clientHeight;
  }
  function open(){
    closeMenu();
    openMenu={button,list};
    button.setAttribute('aria-expanded','true');
    list.hidden=false;
    const box=button.getBoundingClientRect();
    const below=innerHeight-box.bottom-8,above=box.top-8;
    const up=below<list.scrollHeight+4 && above>below;
    list.style.left=button.style.left;
    list.style.top=button.style.top;
    list.style.setProperty('--offset',(box.height/2+2)+'px');
    list.style.maxHeight=Math.max(44,up?above:below)+'px';
    list.classList.toggle('above',up);
    highlight(values[id]);
  }
  function choose(i){
    closeMenu();
    set(id,i);
    button.focus({preventScroll:true});
  }
  options.forEach((label,i)=>{
    const item=document.createElement('div');
    item.id=list.id+'-'+i;
    item.setAttribute('role','option');
    item.textContent=label;
    item.onpointermove=e=>{if(e.pointerType==='mouse' && active!==i)highlight(i);};
    item.onclick=()=>choose(i);
    list.append(item);
  });
  list.onmousedown=e=>e.preventDefault();
  button.onclick=()=>list.hidden?open():closeMenu();
  button.onblur=()=>{if(!list.hidden)closeMenu();};
  button.onkeydown=e=>{
    if(e.key==='Tab')return closeMenu();
    if(e.key==='Escape' && !list.hidden){e.preventDefault();return closeMenu();}
    if(e.key==='Enter' || e.key===' '){
      e.preventDefault();
      if(!e.repeat)list.hidden?open():choose(active);
      return;
    }
    const current=list.hidden?values[id]:active;
    const n=options.length;
    let next={ArrowUp:(current+n-1)%n,ArrowDown:(current+1)%n,Home:0,End:n-1}[e.key];
    if(next===undefined && !e.ctrlKey && !e.metaKey && e.key.length===1){
      for(let j=1;j<=n;j++){
        const i=(current+j)%n;
        if(options[i].toLowerCase().startsWith(e.key.toLowerCase())){next=i;break;}
      }
    }
    if(next===undefined)return;
    e.preventDefault();
    if(list.hidden)open();
    highlight(next);
  };
});
[11,12,10,9,14,13].forEach((id,i)=>place(id,55+50*i,232,i>=3?2:undefined));
[15,16,17,18,19].forEach((id,i)=>place(id,60+60*i,285,i?3:undefined));
function displaySettings(){
  controls.forEach((_,i)=>display(i,false));
  $('neural').checked=Boolean(values[20]);
}
displaySettings();
$('reset').onclick=()=>{
  values.splice(0,values.length,...defaults);
  values[0]=presets[group].amp;
  values[2]=presets[group].cab;
  displaySettings();
  $('readout').textContent='Amp reset';
  update();
};
$('neural').onchange=()=>{values[20]=Number($('neural').checked);update();};
$('dry').onclick=()=>{
  bypass=!bypass;
  $('dry').setAttribute('aria-pressed',bypass);
  update();
};
const time=s=>'0:'+String(Math.floor(s)).padStart(2,'0');
const canvas=document.querySelector('.ex-wave canvas'), pen=canvas.getContext('2d');
function draw(){
  $('now').textContent=time(duration*position);
  $('seek').value=Math.round(position*1000);
  $('seek').setAttribute('aria-valuetext',time(duration*position));
  pen.clearRect(0,0,900,120);
  for(let i=0;i<225;i++){
    const h=peaks?Math.max(2,peaks[i]*106):2;
    pen.fillStyle=i<position*225?'#edc883':'#53657e';
    pen.fillRect(i*4,60-h/2,3,h);
  }
  pen.fillStyle='#fff2d6';
  pen.fillRect(position*898,0,2,120);
}
$('seek').oninput=()=>{
  position=$('seek').value/1000;
  player?.worker.postMessage({type:'seek',position});
  draw();
};
function waveform(channels){
  const bars=new Float32Array(225);
  for(const ch of channels)for(let j=0;j<ch.length;j++){
    const i=Math.floor(j*225/ch.length);
    bars[i]=Math.max(bars[i],Math.abs(ch[j]));
  }
  const peak=Math.max(.001,...bars);
  return bars.map(x=>x/peak);
}
async function bytes(path,signal){
  const response=await fetch(asset(path),{signal});
  if(!response.ok)throw Error(path+' '+response.status);
  return response.arrayBuffer();
}
let pending;
function stop(){
  ++serial;
  pending?.abort();
  if(player){
    const {gain,node,worker}=player;
    player=null;
    gain.gain.setTargetAtTime(0,context.currentTime,.004);
    setTimeout(()=>{
      node.port.postMessage('stop');
      node.port.onmessage=null;
      node.port.close();
      node.disconnect();
      gain.disconnect();
      worker.terminate();
    },40);
  }
  playing=false;
  $('play').textContent='Play';
  $('state').textContent='Stereo loop';
}
function failed(error){
  console.error(error);
  stop();
  $('state').textContent='Playback failed. Check your connection and try again.';
}
async function start(){
  stop();
  const request=serial;
  const [,,file,inputDb=0]=groups[group][last[group]];
  playing=true;
  $('play').textContent='Pause';
  $('state').textContent='Loading…';
  pending=new AbortController();
  try {
    if(!context)context=new AudioContext({sampleRate:48000,latencyHint:'interactive'});
    if(context.sampleRate!==48000 || !context.audioWorklet)throw Error('48 kHz AudioWorklet required');
    const resume=context.resume();
    if(!ready)ready=Promise.all([
      bytes('amp.wasm').then(b=>WebAssembly.compile(b)),
      context.audioWorklet.addModule(asset('output.js'))
    ]).catch(e=>{ready=null;throw e;});
    const [[module],audio]=await Promise.all([ready,
      bytes('audio/'+file,pending.signal).then(b=>context.decodeAudioData(b)),resume]);
    if(request!==serial)return;
    const channels=[audio.getChannelData(0).slice(),audio.getChannelData(audio.numberOfChannels-1).slice()];
    // Apply the clip trim before the amp and bypass split.
    // Both channels share one gain so dynamics and stereo balance survive bypass.
    let energy=0,peak=0;
    for(const samples of channels)for(const value of samples){
      energy+=value*value;
      peak=Math.max(peak,Math.abs(value));
    }
    const rms=Math.sqrt(energy/(audio.length*2));
    const targetRms=.1*10**(inputDb/20);
    const gainMatch=Math.min(targetRms/Math.max(.001,rms),.85/Math.max(.001,peak));
    for(const samples of channels)for(let i=0;i<samples.length;i++)samples[i]*=gainMatch;
    // Taper 1.5 ms on either side of the loop boundary without changing tempo.
    for(const samples of channels)for(let i=0;i<72;i++){
      const gain=.5-.5*Math.cos(Math.PI*i/72);
      samples[i]*=gain;
      samples[samples.length-1-i]*=gain;
    }
    duration=audio.duration;
    peaks=waveform(channels);
    waveforms.set(file,peaks);
    draw();
    const node=new AudioWorkletNode(context,'excession-output',{numberOfInputs:0,outputChannelCount:[2]});
    const gain=context.createGain();
    const worker=new Worker(asset('engine.js'));
    player={node,gain,worker};
    gain.gain.value=0;
    gain.gain.setTargetAtTime(1,context.currentTime,.01);
    node.connect(gain).connect(context.destination);
    const {port1,port2}=new MessageChannel();
    node.port.postMessage(port1,[port1]);
    worker.onerror=node.onprocessorerror=e=>{if(request===serial)failed(e);};
    let misses=0;
    node.port.onmessage=({data})=>{
      if(request!==serial)return;
      if(data.underrun){
        if(++misses>=3)$('state').textContent='Audio overload · Try disabling neural mode';
        return;
      }
      if(misses<3 && $('state').textContent!=='Playing · stereo')$('state').textContent='Playing · stereo';
      position=(data.frame%audio.length)/audio.length;
      draw();
    };
    worker.postMessage({module,channels,sink:port2,position,...settings()},[port2,...channels.map(c=>c.buffer)]);
  } catch(error){if(request===serial)failed(error);}
}
const tabs=[$('tab-guitar'),$('tab-bass')];
const panels=[$('guitar'),$('bass')];
const groups=[tracks,bassTracks];
const last=[0,0];
const rows=groups.map((list,g)=>list.map(([name,length],i)=>{
  const row=document.createElement('button');
  row.type='button';
  row.innerHTML='<small>0'+(i+1)+'</small><span>'+name+'</span><small>'+time(length)+'</small>';
  row.setAttribute('aria-pressed',i===last[g]);
  row.onclick=()=>selectTrack(i,true);
  panels[g].append(row);
  return row;
}));
function selectTrack(i,play){
  rows[group][last[group]].setAttribute('aria-pressed',false);
  last[group]=i;
  rows[group][i].setAttribute('aria-pressed',true);
  const [name,length,file]=groups[group][i];
  $('title').textContent=name;
  $('duration').textContent=time(length);
  position=0;
  duration=length;
  peaks=waveforms.get(file);
  draw();
  if(play)start();
}
function selectGroup(g){
  if(group===g)return;
  group=g;
  tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',i===g);
    tab.tabIndex=i===g?0:-1;
    panels[i].hidden=i!==g;
  });
  // The next loop starts a new worker. Leave the outgoing amp alone as it fades.
  values[0]=presets[group].amp;
  values[2]=presets[group].cab;
  display(0);
  display(2);
  selectTrack(last[g],playing);
}
tabs.forEach((tab,i)=>{
  tab.onclick=()=>selectGroup(i);
  tab.onkeydown=e=>{
    const target={ArrowLeft:1-i,ArrowRight:1-i,Home:0,End:1}[e.key];
    if(target===undefined)return;
    e.preventDefault();
    selectGroup(target);
    tabs[target].focus();
  };
});
$('play').disabled=false;
$('play').onclick=()=>playing?stop():start();
window.addEventListener('pagehide',stop);
draw();
