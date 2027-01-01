// Rack uses named SVG anchors rather than the legacy layout coordinates.
async function createPelagicPanel(change,tapTempo,layoutUrl) {
  const response = await fetch(layoutUrl);
  if (!response.ok) throw Error('Panel artwork unavailable');
  const layout = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  const svg = document.querySelector('#voice-svg');
  const readout = document.querySelector('#voice-readout');
  const wiring = svg.querySelector('#voice-wiring');
  const names = ['PGM_A','PGM_B','MATH_ATTENUVERTER','PITCH','FINE','LIN_FM_AMOUNT',
    'OVERTONE','OVERTONE_CV_AMOUNT','MULTIPLY','MULTIPLY_CV_AMOUNT','SLOPE_CYCLE',
    'SLOPE_RISE','SLOPE_FALL','SLOPE_RESPONSE','CONTOUR_ONSET','CONTOUR_SUSTAIN',
    'CONTOUR_DECAY','CONTOUR_RESPONSE','BALANCE','DYNAMICS','LINE_LEVEL'];
  const inputs = ['TEMPO','MATH_CH1','MATH_CH2','PITCH','LIN_FM','OVERTONE_CV',
    'MULTIPLY_CV','SLOPE_TIME','SLOPE_TRIGGER','CONTOUR_DECAY','CONTOUR_GATE',
    'BALANCE_EXT','BALANCE_CV','DYNAMICS_CV'];
  const outputs = ['MIDI_B_CV','MIDI_B_GATE','CLOCK','RANDOM','MATH_SUM1',null,
    'TRIANGLE','SQUARE','SLOPE_EOC','SLOPE','CONTOUR_EON','CONTOUR','LINE','DYNAMICS'];
  const original = [0,0,0,11/24,0,0,.35,.4,.15,.65,0,.47,.74,.50,.1,.7,.28,.95,.85,.95,.8,.5];
  // PelagicVoiceConstants.hpp defaults with PelagicModule.hpp's Rack overrides.
  // These are individual knob reset positions, independent of the demo patches.
  const rackDefaults = {
    MATH_ATTENUVERTER:0, PITCH:11/24, FINE:0, LIN_FM_AMOUNT:0,
    OVERTONE:.05, OVERTONE_CV_AMOUNT:0, MULTIPLY:.1, MULTIPLY_CV_AMOUNT:0,
    SLOPE_RISE:.65, SLOPE_FALL:.65, SLOPE_RESPONSE:.33,
    CONTOUR_ONSET:.1, CONTOUR_SUSTAIN:.6, CONTOUR_DECAY:.42, CONTOUR_RESPONSE:.5,
    BALANCE:.5, DYNAMICS:.9, LINE_LEVEL:.7
  };
  const controlKey = id => names[id]==='FINE' ? 'FINE_CENTS' : names[id];
  const params = original.slice();
  const options = ['model','quality','monitor','retrigger'].map(id => document.querySelector('#voice-' + id));
  const optionValues = () => options.map(select=>Number(select.value));
  for (const select of options) select.onchange = change;
  const seaGlass = '#65d9c3', glacierBlue = '#78b9ff', gold = '#ffbc58';
  const attr = (el, props) => {
    for (const [key, value] of Object.entries(props)) el.setAttribute(key, value);
    return el;
  };
  function add(parent, tag, props, text) {
    const el = attr(document.createElementNS(svg.namespaceURI, tag), props);
    if (text) el.textContent = text;
    return parent.appendChild(el);
  }
  const anchor = id => layout.getElementById(id);
  function rect(id) {
    const el = anchor(id);
    return ['x','y','width','height'].map(key => Number(el.getAttribute(key)));
  }
  function circle(id) {
    const el = anchor(id);
    return ['cx','cy','r'].map(key => Number(el.getAttribute(key)));
  }
  function title(key) {
    return ({PGM_B:'Tap tempo', RANDOM:'RAND', LINE_LEVEL:'Phones level', LINE:'Phones', DYNAMICS_OUTPUT:'Line',
      BALANCE_EXT:'Balance FUND', PITCH_INPUT:'1V/OCT', SLOPE_OUTPUT:'Slope ENV OUT',
      CONTOUR_OUTPUT:'Contour ENV OUT', MATH_SUM1:'Math SUM'})[key] ||
      key.replace('RESPONSE','CURVE').replaceAll('_',' ');
  }
  function button(g, label, action) {
    attr(g, {role:'button',tabindex:0,'aria-label':label});
    g.onclick = action;
    g.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) action(e); }
    };
  }
  // Inlays sit below the printed legends. Size them from the two end jacks.
  const bayJacks=new Set();
  function bay(a,b,side,extra=0) {
    bayJacks.add(a).add(b);
    const [x1,y1]=circle(a), [x2,y2]=circle(b);
    const fill=a.endsWith('_OUTPUT')?'url(#output-bay)':'url(#input-bay)';
    add(wiring,'rect',{x:Math.min(x1,x2)-side,y:Math.min(y1,y2)-14,rx:7,
      width:Math.abs(x2-x1)+2*side+extra,height:Math.abs(y2-y1)+(a===b?38:40),
      fill,stroke:'url(#glass-edge)','stroke-width':.9,class:'inlay'});
  }
  bay('SLOPE_TRIGGER_INPUT','SLOPE_TIME_INPUT',18);
  bay('CONTOUR_GATE_INPUT','CONTOUR_DECAY_INPUT',18.5);
  bay('TRIANGLE_OUTPUT','SQUARE_OUTPUT',17);
  bay('LINE_OUTPUT','DYNAMICS_OUTPUT',21);
  bay('MIDI_B_GATE_OUTPUT','MIDI_B_CV_OUTPUT',18.5);
  bay('CLOCK_OUTPUT','CLOCK_OUTPUT',18.5,12);
  bay('SLOPE_OUTPUT','SLOPE_EOC_OUTPUT',20.5,10);
  bay('CONTOUR_OUTPUT','CONTOUR_EON_OUTPUT',20.5,10);
  const plasma=Array.from(anchor('plasma_conduit_anchors').querySelectorAll('path'),p=>p.getAttribute('d')).join(' ');
  for (const [stroke,width,opacity] of [['#01060a',4,.8],['#fb8925',2.7,.5],['#fb8925',1.6,1],['#ffe6a1',.65,1]])
    add(wiring,'path',{d:plasma,fill:'none',stroke,'stroke-width':width,opacity,'stroke-linejoin':'round'});

  // The panel's normalled routes use absolute M/L/H/V segments. Round each
  // junction once, trimming 6 px on each side as in NormalledConduit.
  function roundedRoute(id,split,along) {
    const points=[];
    let x=0,y=0;
    for (const command of anchor(id).getAttribute('d').match(/[MLHV][^MLHV]*/g)) {
      const [a,b]=command.slice(1).trim().split(/[ ,]+/).map(Number);
      if (command[0]==='V') y=a;
      else if (command[0]==='H') x=a;
      else { x=a; y=b; }
      points.push({x,y});
    }
    let d='M'+points[0].x+' '+points[0].y, length=0, cut, previousTrim=0;
    for (let i=1;i<points.length;i++) {
      const a=points[i-1], b=points[i], c=points[i+1];
      const dx=b.x-a.x, dy=b.y-a.y, distance=Math.hypot(dx,dy);
      // The split is specified on the original straight segment, before trimming.
      if (i===split) cut=length+distance*along-previousTrim;
      length+=distance-previousTrim;
      if (!c) { d+=' L'+b.x+' '+b.y; break; }
      const ex=c.x-b.x, ey=c.y-b.y, next=Math.hypot(ex,ey);
      const turn=Math.atan2(dx*ey-dy*ex,dx*ex+dy*ey);
      const tangent=Math.tan(Math.abs(turn)/2);
      const trim=tangent ? Math.min(6,distance/2,next/2) : 0;
      const radius=tangent ? trim/tangent : 0;
      d+=' L'+(b.x-dx*trim/distance)+' '+(b.y-dy*trim/distance);
      if (trim) d+=' A'+radius+' '+radius+' 0 0 '+Number(turn>0)+' '+
        (b.x+ex*trim/next)+' '+(b.y+ey*trim/next);
      length+=radius*Math.abs(turn)-trim;
      previousTrim=trim;
    }
    return {d, length, cut:cut ?? length/2};
  }

  // Only a patch at the destination interrupts a normalled connection.
  function conduit(id,input,{split,along=.5,source=20,destination=20}={}) {
    const {d,length,cut}=roundedRoute(id,split,along);
    const left=Math.min(source,cut*.75), right=Math.min(destination,(length-cut)*.75);
    const group=add(wiring,'g',{class:'conduit','data-input':input,fill:'none',
      'stroke-linejoin':'round','stroke-linecap':'round'});
    const tube=add(group,'g',{class:'tube'});
    for (const [stroke,width] of [['#070c12',5.5],['#3e4e5a',3.8],['#101f2a',2.5]])
      add(tube,'path',{d,stroke,'stroke-width':width});
    const light=add(tube,'g',{class:'flow'});
    add(light,'path',{d,stroke:'#2bd9ff','stroke-width':5,opacity:.12});
    add(light,'path',{d,stroke:'#2bd9ff','stroke-width':1.4});
    add(light,'path',{d,stroke:'#bfffff','stroke-width':.45,opacity:.85});
    group.style.setProperty('--cut',cut+'px');
    group.style.setProperty('--length',length+'px');
    tube.style.setProperty('--stubs',left+'px '+(length-left-right)+'px '+right+'px 0');
    // Follow the same path as the stroke so the caps rotate through the bends.
    for (const stop of [left,length-right]) {
      const cap=add(group,'path',{class:'ferrule',d:'M0 -2.2V2.2',stroke:'#87b8d9','stroke-width':1.1});
      cap.style.offsetPath='path("'+d+'")';
      cap.style.setProperty('--stop',stop+'px');
    }
    const pulse=add(group,'path',{class:'pulse',d,stroke:'#d9ffff','stroke-width':1.1,opacity:.7});
    pulse.style.setProperty('--travel',(length+8)/60+'s');
    return ()=>group.classList.toggle('broken',patched(input));
  }
  const conduits=[
    conduit('NORMAL_TRIANGLE_TO_FUND','BALANCE_EXT',{split:3,destination:17}),
    conduit('NORMAL_SLOPE_TO_MULTIPLY','MULTIPLY_CV'),
    conduit('NORMAL_CONTOUR_TO_DYNAMICS','DYNAMICS_CV'),
    conduit('NORMAL_MIDI_A_TO_PITCH_INPUT','PITCH',{split:2,source:15,destination:7}),
    conduit('NORMAL_MIDI_A_TO_GATE','CONTOUR_GATE',{split:3,along:.425,source:15})
  ];
  // Avoid continuous pulse repaints while reading other parts of the manual.
  new IntersectionObserver(entries=>{
    wiring.classList.toggle('in-view',entries[entries.length-1].isIntersecting);
  }).observe(svg);

  function artwork(g,file,r) {
    return add(g,'image',{href:new URL('controls/'+file,layoutUrl),x:-r,y:-r,width:2*r,height:2*r});
  }
  // Keep the original circular hit area even where the artwork has a transparent shadow.
  function control(x,y,r,name,kind) {
    const g=add(svg,'g',{transform:'translate('+x+' '+y+')',class:kind});
    add(g,'title',{},name);
    add(g,'circle',{class:'hit',r,fill:'transparent'});
    return g;
  }
  const rings={}, ports=[], links=[];
  const patched=key=>links.some(link=>inputs[link.input.id]===key);
  const referenceHz=10.300862439707764, pitchOctaves=8;
  // BathyalHaloKnob.hpp and PelagicPanelView.hpp override the generic Halo palette.
  // Rotate a single segment so its highlight follows the arc, as it does in Rack.
  function haloPaint(name,base,highlight,opacity) {
    const gradient=add(svg.querySelector('defs'),'linearGradient',{id:name,x2:0,y2:1});
    add(gradient,'stop',{offset:0,'stop-color':base});
    add(gradient,'stop',{offset:1,'stop-color':highlight,'stop-opacity':opacity});
    return 'url(#'+name+')';
  }
  const unlit=haloPaint('halo-off','#2c4d6e','#3a6692',.90);
  const pitchLight=haloPaint('halo-pitch',seaGlass,'#b2f4e3',.93);
  const dynamicsLight=haloPaint('halo-dynamics',glacierBlue,'#cfe9ff',.93);
  function haloRing(g,r,travel,paint) {
    const count=16, step=travel/count, gap=travel*.009;
    const radius=18.15-.95/2, angle=(step-gap)*Math.PI/360;
    const x=radius*Math.cos(angle), y=radius*Math.sin(angle);
    const d=['M',x,-y,'A',radius,radius,0,0,1,x,y].join(' ');
    const ring=add(g,'g',{transform:'scale('+r/23+')',fill:'none','stroke-width':2.8});
    const segments=Array.from({length:count},(_,i)=>{
      const transform='rotate('+(270-travel/2+(i+.5)*step)+')';
      add(ring,'path',{d,transform,stroke:unlit});
      return add(ring,'path',{d,transform,stroke:paint});
    });
    return unit=>segments.forEach((segment,i)=>{
      const level=Math.max(0,Math.min(1,(unit*travel-i*step-gap/2)/(step-gap)));
      if (segment.getAttribute('opacity')!==String(level)) segment.setAttribute('opacity',level);
    });
  }
  function dial(g,key,r) {
    const pitch=key==='PITCH', halo=pitch || key==='DYNAMICS', gear=r===12;
    const bipolar=['FINE','MULTIPLY_CV_AMOUNT','MATH_ATTENUVERTER'].includes(key);
    const travel=gear ? 288 : 298.8;
    if (halo) {
      artwork(g,'halo-back-sea-glass.svg',r);
      rings[key]=haloRing(g,r,travel,pitch ? pitchLight : dynamicsLight);
      const cap=artwork(g,'HaloKnobCenter.svg',r);
      return unit=>{
        cap.setAttribute('transform','rotate('+((unit-.5)*travel)+')');
        rings[key](unit);
      };
    }
    const radius=r*(gear ? .586 : .75);
    const angle=travel*Math.PI/180, length=radius*angle;
    const start=270-travel/2;
    const width=gear ? 2.1 : 1.4;
    const cap=artwork(g,gear ? 'gear_knob_tiny_dark.svg' : 'Eclipse2Knob.svg',gear ? r : r*.7);
    const track=add(g,'g',{transform:'rotate('+start+')',fill:'none'});
    const d=['M',radius,0,'A',radius,radius,0,1,1,radius*Math.cos(angle),radius*Math.sin(angle)].join(' ');
    function arc(stroke,width) {
      return add(track,'path',{d,stroke,'stroke-width':width});
    }
    arc('#0b090a',width+1.8);
    arc('#493219',width);
    const active=arc(gear ? '#ff9e37' : '#ffe287',width);
    if (!gear) {
      const step=length/24;
      const ticks=arc('#0d0d11',width+.7);
      ticks.setAttribute('stroke-dasharray',(step-1.35)+' 1.35');
      ticks.setAttribute('stroke-dashoffset',-.675);
    }
    function light(unit) {
      const centered=bipolar || (key==='BALANCE' && !patched('BALANCE_CV'));
      const origin=centered ? .5 : 0;
      const offset=length*Math.min(origin,unit);
      attr(active,{'stroke-dashoffset':-offset,'stroke-dasharray':length*Math.abs(unit-origin)+' '+length});
    }
    if (key==='BALANCE') rings[key]=light;
    return unit=>{
      cap.setAttribute('transform','rotate('+((unit-.5)*travel)+')');
      light(unit);
    };
  }
  const refresh = [];
  names.forEach((key,id) => {
    const [x,y,r] = circle(key+'_PARAM');
    const name = title(key);
    const g = control(x,y,r,name,'dial');
    if (id < 2 || id === 10) {
      artwork(g,'crystal-bezel.svg',r);
      artwork(g,'crystal-idle.svg',r);
      if (!id) { g.setAttribute('opacity',.65); return; }
      const cap=artwork(g,'crystal-amber.svg',r);
      cap.setAttribute('opacity',0);
      if (id===1) {
        const press=e=>{
          readout.textContent=tapTempo(e.timeStamp);
          cap.animate([{opacity:1},{opacity:0}],180);
        };
        // Measure the press, independent of how long the player holds it.
        button(g,name,press);
        g.onpointerdown=e=>{ if (e.button===0 && e.isPrimary) press(e); };
        g.onclick=e=>{ if (e.detail===0) press(e); };
        return;
      }
      const paint = () => {
        cap.setAttribute('opacity',params[id]);
        g.setAttribute('aria-pressed',!!params[id]);
      };
      button(g,'Cycle Slope',()=>{ params[id]=1-params[id]; paint(); change(); });
      refresh.push(paint);
      return;
    }
    const min = id===4 ? -100 : [2,9].includes(id) ? -1 : 0;
    const max = id===4 ? 100 : 1;
    const fmt = () => id===4 ? Math.round(params[id])+' cents' : (params[id]*100).toFixed(1)+'%';
    const describe = () => { readout.textContent = name+' · '+fmt(); };
    attr(g,{class:'dial knob',role:'slider',tabindex:0,'aria-label':name,'aria-valuemin':min,'aria-valuemax':max});
    const turn=dial(g,key,r);
    const paint = () => {
      const unit = (params[id]-min)/(max-min);
      attr(g,{'aria-valuenow':params[id],'aria-valuetext':fmt()});
      turn(unit);
    };
    refresh.push(paint);
    function set(value) {
      params[id]=Math.min(max,Math.max(min,value));
      paint(); describe(); change();
    }
    g.onfocus = g.onpointerenter = describe;
    g.onpointerdown = e => {
      if (e.button !== 0) return;
      e.preventDefault(); g.focus({preventScroll:true}); g.setPointerCapture(e.pointerId);
      let y0=e.clientY;
      g.onpointermove = move => {
        const dy=y0-move.clientY;
        y0=move.clientY;
        set(params[id]+dy*(max-min)/(move.shiftKey ? 1600 : 160));
      };
    };
    g.onlostpointercapture = () => { g.onpointermove=null; };
    const resetKnob = () => set(rackDefaults[key]);
    g.ondblclick = resetKnob;
    g.onkeydown = e => {
      const delta = {ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
      if (delta) set(params[id]+delta*(max-min)/(e.shiftKey?1000:100));
      else if (e.key==='Home') set(min);
      else if (e.key==='End') set(max);
      else if (e.key==='Enter') resetKnob();
      else return;
      e.preventDefault();
    };
  });

  const colors = [gold, '#62e7c4', '#ff7995', '#b493ff', '#59bfff'];
  // Append last so plugs and dangling leads sit above the scope graphics.
  const cables = add(svg,'g',{'pointer-events':'none'});
  const pending = add(svg,'g',{'pointer-events':'none'});
  let selected = null, drag = null, nextColor = 0;
  const other = (link, port) => port.out ? link.input : link.output;
  const touches = (link, port) => link.input === port || link.output === port;
  const top = port => links.findLast(link => touches(link,port));
  const valid = (a,b,moving) => a.out !== b.out &&
    !links.some(link => link !== moving && touches(link,a) && touches(link,b));
  function cable(layer, a, b, color) {
    const sag = Math.min(372,Math.max(a.y,b.y)+20+Math.abs(a.x-b.x)*.18);
    const d = 'M'+a.x+' '+a.y+' C'+a.x+' '+sag+' '+b.x+' '+sag+' '+b.x+' '+b.y;
    for (const [stroke,width] of [['#050912',5],[color,2.8]])
      add(layer,'path',{d,stroke,fill:'none','stroke-width':width,'stroke-linecap':'round'});
    for (const p of [a,b]) {
      add(layer,'circle',{cx:p.x,cy:p.y,r:6.5,fill:color,stroke:'#0b111b','stroke-width':1.4});
      add(layer,'circle',{cx:p.x,cy:p.y,r:3.3,fill:'#1c2530',stroke:'#fff','stroke-opacity':.45});
    }
  }
  function drawCables() {
    for (const update of conduits) update();
    rings.BALANCE(params[names.indexOf('BALANCE')]);
    cables.replaceChildren();
    pending.replaceChildren();
    for (const link of links) {
      if (link !== drag?.moving) cable(cables,link.output,link.input,link.color);
    }
    for (const port of ports) {
      const stack = links.filter(link => touches(link,port) && link !== drag?.moving);
      const names = stack.map(link => other(link,port).label);
      const label = port.label + (names.length ? ' · '+names.join(', ') : '');
      attr(port.g,{'aria-label':label,'aria-pressed':selected===port});
      port.g.querySelector('title').textContent = label;
      port.g.classList.toggle('selected',selected===port);
      port.g.classList.toggle('dragging',drag?.start===port);
      port.g.classList.toggle('incompatible',!!drag && port!==drag.fixed &&
        !valid(drag.fixed,port,drag.moving));
      if (stack.length>1) {
        add(cables,'circle',{cx:port.x+8,cy:port.y-8,r:5,fill:'#131d2f',stroke:'#a2b8cc'});
        add(cables,'text',{x:port.x+8,y:port.y-8},stack.length);
      }
    }
  }
  function commit(a,b,moving,color) {
    if (!valid(a,b,moving)) return 'Already patched';
    if (moving) links.splice(links.indexOf(moving),1);
    if (!color) color = colors[nextColor++ % colors.length];
    const link = {output:a.out?a:b, input:a.out?b:a, color};
    links.push(link);
    change();
    return link.output.label+' → '+link.input.label;
  }
  function remove(link) {
    if (!link) return;
    links.splice(links.indexOf(link),1);
    change();
    readout.textContent='Removed '+link.output.label+' → '+link.input.label;
  }
  function cancel() {
    const previous = drag;
    selected = drag = null;
    if (previous?.start.g.hasPointerCapture(previous.id))
      previous.start.g.releasePointerCapture(previous.id);
    drawCables();
    if (previous) readout.textContent='Patch unchanged';
  }
  function clear() {
    links.length=0; nextColor=0; cancel(); change();
    readout.textContent='Cables cleared';
  }
  document.querySelector('#voice-unpatch').onclick = clear;
  window.addEventListener('blur',cancel);
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && (drag || selected)) { cancel(); readout.textContent='Selection cleared'; }
  });
  function tap(port,erase) {
    if (erase) {
      selected=null;
      remove(top(port));
    } else if (selected && selected.out!==port.out) {
      readout.textContent=commit(selected,port);
      selected=null;
    } else if (selected===port) {
      selected=null;
      readout.textContent='Selection cleared';
    } else if (!port.out && top(port)) {
      remove(top(port));
    } else {
      selected=port;
      readout.textContent=port.label+' → choose an '+(port.out?'input':'output');
    }
    drawCables();
  }
  function move(e) {
    if (!drag || drag.id!==e.pointerId) return;
    if (!drag.fixed) {
      if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4) return;
      selected=null;
      const link=top(drag.start);
      drag.moving = drag.newLead ? null : link;
      drag.fixed = drag.moving ? other(link,drag.start) : drag.start;
      if (drag.clone && link) {
        drag.fixed=other(link,drag.start);
        drag.moving=null;
        drag.color=link.color;
      }
      drawCables();
    }
    const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const hit=ports.find(p=>Math.hypot(p.x-point.x,p.y-point.y)<=p.r+2);
    const target=hit && valid(drag.fixed,hit,drag.moving) ? hit : null;
    drag.target?.g.classList.remove('selected');
    drag.target=target;
    drag.hit=hit;
    target?.g.classList.add('selected');
    pending.replaceChildren();
    cable(pending,drag.fixed,target||point,drag.moving?.color||drag.color||colors[nextColor%colors.length]);
    readout.textContent=target ? drag.fixed.label+' → '+target.label :
      hit ? 'Choose a compatible jack' : drag.moving ? 'Drop to unplug · Esc to cancel' :
      'Drag to a '+(drag.fixed.out?'purple input':'cyan output');
  }
  function finish(e) {
    if (!drag || drag.id!==e.pointerId) return;
    move(e);
    const {fixed,start,target,moving,hit,color}=drag;
    drag=null;
    if (!fixed) return tap(start,false);
    if (target) readout.textContent=commit(fixed,target,moving,color);
    else if (moving && !hit) remove(moving);
    else readout.textContent='Patch unchanged';
    drawCables();
  }
  [inputs,outputs].forEach((list,out) => list.forEach((key,id) => {
    if (!key) return;
    const full = key+(out?'_OUTPUT':'_INPUT');
    const [x,y,r] = circle(full);
    const label = title(['DYNAMICS_OUTPUT','PITCH_INPUT','SLOPE_OUTPUT','CONTOUR_OUTPUT'].includes(full)?full:key)
      + (out ? (id===9 || id===11 ? '' : ' output') : ' input');
    const g = control(x,y,r,label,'jack');
    if (!bayJacks.has(full))
      add(g,'circle',{r:r+1.3,fill:'url(#socket)',stroke:'url(#glass-edge)','stroke-width':.65});
    artwork(g,out?'magitek2_output_shadow_340.png':'magitek2_input_shadow_340.png',r+4);
    g.append(g.querySelector('.hit'));
    const port={x,y,r,g,out,id,label};
    ports.push(port);
    attr(g,{role:'button',tabindex:0,'aria-label':label});
    g.onfocus = g.onpointerenter = () => { if (!drag) readout.textContent=g.getAttribute('aria-label'); };
    g.onpointerdown=e=>{
      if (e.button!==0 || drag) return;
      e.preventDefault();
      g.focus({preventScroll:true});
      const ctrl=e.ctrlKey||e.metaKey;
      if (e.shiftKey && !ctrl) return tap(port,true);
      g.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,start:port,x:e.clientX,y:e.clientY,newLead:ctrl,clone:ctrl&&e.shiftKey};
    };
    g.onpointermove=move;
    g.onpointerup=finish;
    g.onpointercancel=g.onlostpointercapture=e=>{ if (drag?.id===e.pointerId) cancel(); };
    // Assistive technologies can dispatch a click without a pointer sequence.
    g.onclick=e=>{ if (e.detail===0) tap(port,e.shiftKey); };
    g.onkeydown=e=>{
      if (['Enter',' ','Delete','Backspace'].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) tap(port,e.shiftKey||e.key==='Delete'||e.key==='Backspace');
      }
    };
  }));
  const lamps = {};
  for (const [id,key] of Object.entries({0:'MIDI_A',1:'MIDI_B',2:'TEMPO',3:'MATH_RED',5:'MULTIPLY',6:'SLOPE',7:'SLOPE_EOC',
      8:'CONTOUR',9:'CONTOUR_EON',12:'OVERLOAD'})) {
    const [cx,cy]=circle(key+'_LIGHT');
    if (key==='OVERLOAD') {
      lamps[id]=add(svg,'path',{d:'M-6 3V0a6 6 0 0 1 12 0v3 M-5.5 1v5 M5.5 1v5',
        transform:'translate('+cx+' '+cy+')',fill:'none',stroke:'#ff6574','stroke-width':2.3,
        'stroke-linecap':'round','data-light':key});
      continue;
    }
    const r=id<2 ? 8 : id==='3' ? 11 : 5;
    const color=id<2 ? '#ff5240' : id==='3' ? '#cc83ff' : id==='6'||id==='8' ? '#73f758' : gold;
    add(svg,'circle',{cx,cy,r,fill:'url(#socket)',stroke:'#000'});
    lamps[id]=add(svg,'circle',{cx,cy,r:r*.65,fill:color,'data-light':key});
    lamps[id].style.filter='drop-shadow(0 0 2px '+color+')';
  }
  function glass(parent,x,y,width,height) {
    add(parent,'rect',{x,y,width,height,rx:4,fill:'url(#scope-glass)',stroke:'url(#glass-edge)','stroke-width':1.5});
    add(parent,'rect',{x,y,width,height,rx:4,fill:'url(#scope-grid)'});
  }
  // Anchor colors to voltage, including flat lines and the unipolar RAND display.
  function tracePaint(id,top,bottom,colors) {
    const gradient=add(svg.querySelector('defs'),'linearGradient',{
      id,gradientUnits:'userSpaceOnUse',x1:0,x2:0,y1:top,y2:bottom
    });
    colors.forEach((color,i)=>add(gradient,'stop',{offset:i/(colors.length-1),'stop-color':color}));
    return 'url(#'+id+')';
  }
  function screen(id,colors) {
    const [x,y,w,h]=rect(id);
    glass(svg,x,y,w,h);
    const stepped=id==='RANDOM_VIEW', pad=stepped ? 2 : 3;
    const top=y+1.25, bottom=y+h-1.25;
    const stroke=tracePaint(id+'-trace',top,bottom,colors);
    const line=add(svg,'path',{stroke,fill:'none','stroke-width':stepped ? 1.2 : 1.45,'stroke-linejoin':'round'});
    return values=>{
      const peak=stepped?1:Math.max(.001,...values.map(Math.abs));
      let path='M';
      for (let i=0;i<values.length;i++) {
        const u=stepped?values[i]:.5+.5*values[i]/peak;
        const step=stepped && i>0;
        path+=(step?'H':'')+(x+pad+i*(w-2*pad)/(values.length-1)).toFixed(2)+(step?'V':' ')+(bottom-u*(bottom-top)).toFixed(2)+' ';
      }
      line.setAttribute('d',path);
    };
  }
  const timbre=screen('TIMBRE_VIEW',['#79ead5f5','#b2d4f6ee','#619fe8f5']);
  const mix=screen('BALANCE_VIEW',['#e2fffaf5','#91eddfee','#559ec9f5']);
  const random=screen('RANDOM_VIEW',['#93f5d5f5','#48b9aeee']);
  // A separate instance builds preview geometry without touching the audio voice.
  let api;
  function graph(id,color,count) {
    const [x,y,w,h]=rect(id);
    const g=add(svg,'g',{transform:'translate('+x+' '+y+')','data-graph':id});
    glass(g,0,0,w,h);
    const line=add(g,'polyline',{stroke:color,fill:'none','stroke-width':1.4,'stroke-linejoin':'round'});
    let previous;
    function draw(fn,args) {
      if (previous && args.every((v,i)=>v===previous[i])) return;
      const ptr=fn(...args,w,h);
      const points=new Float32Array(api.memory.buffer,ptr,count*2);
      line.setAttribute('points',Array.from(points,n=>n.toFixed(2)).join(' '));
      previous=args;
    }
    return {g,line,w,h,draw};
  }
  const slope=graph('SLOPE_VIEW','#e6e6dc',128);
  const contourColor=tracePaint('contour-color',1.7,rect('CONTOUR_VIEW')[3]-1.7,['#b9faff','#14c8eb']);
  const contour=graph('CONTOUR_VIEW',contourColor,192);
  const dot=add(slope.g,'circle',{r:2.1,stroke:'#000d',fill:'#ffe848',visibility:'hidden'});
  const progress=add(contour.g,'rect',{x:1.7,y:1.7,width:0,height:contour.h-3.4,fill:'#c8a5ff',opacity:.25});
  const guide=add(contour.g,'g',{visibility:'hidden'});
  for (const [width,stroke,opacity] of [[7.68,'#ff8414',.047],[5.46,'#ff9117',.078],
      [3.69,'#ff9e1c',.137],[2.6,'#ffab24',.227],[1.83,'#432003',.57],
      [1.45,'#ffb333',.91],[.86,'#ffda7d',.965],[.38,'#fffce1',1]]) {
    add(guide,'line',{y1:1.7,y2:contour.h-1.7,stroke,'stroke-width':width,opacity});
  }
  contour.g.append(contour.line);
  let showDot=false;
  function drawGraphs(m,live) {
    rise.textContent=format(m[18]); fall.textContent=format(m[19]);
    const rate=1/(m[18]+m[19]);
    period.textContent=format(m[18]+m[19])+' · '+rate.toFixed(2)+' Hz';
    contourTimes.textContent=format(m[20])+' / '+format(m[21]);
    slope.draw(api.drawSlope,[m[18],m[19],m[23]]);
    showDot=live && m[24]>=0 && (rate<=2 || (showDot && rate<2.4));
    attr(dot,{visibility:showDot?'visible':'hidden',
      cx:1.7+m[24]*(slope.w-3.4),cy:1.7+(1-m[25])*(slope.h-3.4)});
    contour.draw(api.drawContour,[m[20],m[21],m[26],m[27],m[28]]);
    const x=1.7+m[29]*(contour.w-3.4);
    attr(guide,{transform:'translate('+x+' 0)',visibility:'visible'});
    progress.setAttribute('width',live?Math.max(0,m[30])*(contour.w-3.4):0);
  }
  function setGraphs(exports) {
    api=exports;
    api._initialize();
    api.setup(48000);
    preview();
  }
  function preview() {
    if (!api) return;
    api.settings(...optionValues());
    params.forEach((v,i)=>api.parameter(i,v));
    // Use the 0 V carrier for the idle readout. This preview has no cable signals.
    const zeroPitch=Math.log2(referenceHz/220)+pitchOctaves*rackDefaults.PITCH;
    api.render(1,zeroPitch,0,0,1,0);
    const m=new Float32Array(api.memory.buffer,api.meters(),31);
    drawGraphs(m,false);
    hz.textContent=patched('PITCH') ? '' : m[16].toFixed(2)+' Hz';
    drawBalance(patched('BALANCE_CV') ? null : m[17]);
  }
  function label(id) {
    const [x,y,w,h]=rect(id);
    if (id==='MIDI_IN_TRANSPORT')
      add(svg,'rect',{x,y,width:w,height:h,rx:4,fill:'#06272c',stroke:'#528186'});
    const label=add(svg,'text',{x:x+w/2,y:y+h/2});
    if (id!=='MIDI_IN_TRANSPORT') label.style.fill=id==='OSC_FREQUENCY' ? '#fff' : '#70c6eb';
    return label;
  }
  const hz=label('OSC_FREQUENCY'), rise=label('SLOPE_RISE_TIME'), fall=label('SLOPE_FALL_TIME');
  const period=label('SLOPE_CYCLE_TIME'), transport=label('MIDI_IN_TRANSPORT');
  const contourTimes=label('CONTOUR_TIMING');
  const shares=['BALANCE_FUNDAMENTAL_LIGHT','BALANCE_OVERTONE_LIGHT'].map(id=>{
    const [x,y]=circle(id); return add(svg,'text',{x,y,style:'fill:white'});
  });
  const [bx,by,bw,bh]=rect('BALANCE_BAR');
  const middle=bx+bw/2, half=bw/2-2;
  add(svg,'rect',{x:bx,y:by,width:bw,height:bh,rx:2.5,fill:'#04060aeb',stroke:'#1cccd9aa'});
  add(svg,'rect',{x:bx+2,y:by+2,width:half,height:bh-4,fill:'#397ac433'});
  add(svg,'rect',{x:middle,y:by+2,width:half,height:bh-4,fill:'#168e8333'});
  const fund=add(svg,'rect',{y:by+2,height:bh-4,fill:glacierBlue});
  const overtone=add(svg,'rect',{x:middle,y:by+2,height:bh-4,fill:seaGlass});
  add(svg,'rect',{x:middle-.5,y:by+2,width:1,height:bh-4,fill:'#c8eee9'});
  function drawBalance(share) {
    const left=share===null ? 0 : half*(1-share);
    attr(fund,{x:middle-left,width:left});
    overtone.setAttribute('width',half*(share ?? 0));
    shares[0].textContent=share===null ? '' : (100*(1-share)).toFixed(1)+'%';
    shares[1].textContent=share===null ? '' : (100*share).toFixed(1)+'%';
  }
  const format=t=>t<1 ? Math.round(t*1000)+'ms' : t.toFixed(2)+'s';
  function update(data) {
    const m=data.meters;
    if (!m) return;
    if (transport.textContent !== 'PELAGIC VOICE') transport.textContent='PELAGIC VOICE';
    hz.textContent=m[16].toFixed(1)+' Hz';
    // Rack's pitch range spans eight octaves starting at the voice reference frequency.
    rings.PITCH(Math.min(1,Math.max(0,Math.log2(m[16]/referenceHz)/pitchOctaves)));
    rings.DYNAMICS(m[10]);
    drawGraphs(m,true);
    drawBalance(m[17]);
    for (const id in lamps) lamps[id].setAttribute('opacity',.06+.94*Math.max(m[id],id==='3'?m[4]:0));
    timbre(data.wave); mix(data.mix);
    random(data.random);
  }
  function stop() {
    transport.textContent='VOICE READY';
    for (const lamp of Object.values(lamps)) lamp.setAttribute('opacity',.06);
    rings.PITCH(params[names.indexOf('PITCH')]);
    rings.DYNAMICS(params[names.indexOf('DYNAMICS')]);
    random([0,0]);
    for (const screen of [timbre,mix]) screen([0,0]);
    preview();
  }
  function loadPatch(patch) {
    original.forEach((value,id)=>{ params[id]=patch.controls?.[controlKey(id)] ?? value; });
    for (const select of options) {
      const setting=patch.settings?.[select.id.slice('voice-'.length)];
      select.selectedIndex=Math.max(0,Array.from(select.options).findIndex(o=>o.textContent===setting));
    }
    links.length=0;
    for (const {from,to,color} of patch.cables ?? []) {
      const output=ports.find(p=>p.out && outputs[p.id]===from);
      const input=ports.find(p=>!p.out && inputs[p.id]===to);
      links.push({output,input,color});
    }
    nextColor=links.length;
    refresh.forEach(fn=>fn());
    cancel(); stop();
    readout.textContent='Drag a knob vertically or use the arrow keys.';
  }
  svg.append(cables,pending);
  function exportPatch() {
    // Preserve exact values and cable stacking order. The first two buttons
    // are momentary controller actions, not stored patch parameters.
    const controls = {};
    for (let i=2; i<names.length; i++) {
      controls[controlKey(i)] = params[i];
    }
    const settings = Object.fromEntries(options.map(select =>
      [select.id.slice('voice-'.length),select.selectedOptions[0].textContent]));
    const cables = links.map(({output,input,color}) =>
      ({from:outputs[output.id],to:inputs[input.id],color}));
    return {controls,settings,cables};
  }
  return {loadPatch,update,stop,setGraphs,preview,exportPatch,
    get externalClock() { return patched('TEMPO'); },
    state() {
      const [model,quality,monitor,analog]=optionValues();
      const routes = inputs.map(()=>[]);
      for (const link of links) routes[link.input.id].push(link.output.id);
      return {params,routes,model,quality,monitor,analog};
    }
  };
}
