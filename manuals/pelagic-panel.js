// Rack uses named SVG anchors rather than the legacy layout coordinates.
async function createPelagicPanel(change) {
  const response = await fetch('img/pelagic-panel.svg');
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
  const defaults = [0,0,0,11/24,0,0,.35,.4,.15,.65,0,.47,.74,.50,.1,.7,.28,.95,.85,.95,.8,.5];
  const params = defaults.slice();
  const options = ['model','quality','monitor','retrigger'].map(id => document.querySelector('#voice-' + id));
  for (const select of options) select.onchange = change;
  const cyan = '#48e7f6', gold = '#ffbc58', purple = '#be96ff';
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
    return ({LINE_LEVEL:'Phones level', LINE:'Phones', DYNAMICS_OUTPUT:'Line',
      BALANCE_EXT:'Balance FUND', PITCH_INPUT:'1V/OCT', SLOPE_OUTPUT:'Slope ENV OUT',
      CONTOUR_OUTPUT:'Contour ENV OUT', MATH_SUM1:'Math SUM'})[key] ||
      key.replace('RESPONSE','CURVE').replaceAll('_',' ');
  }
  function button(g, label, action) {
    attr(g, {role:'button',tabindex:0,'aria-label':label});
    g.onclick = action;
    g.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); action(); }
    };
  }
  for (const [group,stroke,width] of [['section_div_lines','#41516a',.65],
      ['plasma_conduit_anchors','#996c36',1.3],['normalled_conduit_anchors','#247991',1.45]]) {
    for (const path of anchor(group).querySelectorAll('path'))
      add(wiring,'path',{d:path.getAttribute('d'),fill:'none',stroke,'stroke-width':width});
  }
  const refresh = [];
  names.forEach((key,id) => {
    const [x,y,r] = circle(key+'_PARAM');
    const g = add(svg,'g',{transform:'translate('+x+' '+y+')'});
    const name = title(key);
    add(g,'title',{},name);
    add(g,'circle',{r,fill:'url(#rim)',stroke:'#03070e','stroke-width':1.4});
    if (id < 2 || id === 10) {
      const cap = add(g,'circle',{r:r-2,fill:'#32313a',stroke:'#bd905b'});
      if (id < 2) { g.setAttribute('opacity',.4); return; }
      const paint = () => {
        cap.setAttribute('fill',params[id] ? gold : '#503822');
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
    attr(g,{class:'knob',role:'slider',tabindex:0,'aria-label':name,'aria-valuemin':min,'aria-valuemax':max});
    add(g,'circle',{r:r*.88,fill:'url(#knob-face)',stroke:'#090f1a'});
    const arc = add(g,'circle',{r:r*.94,fill:'none',stroke:id===19?cyan:gold,
      'stroke-width':r*.09,transform:'rotate(120)'});
    const pointer = add(g,'path',{d:'M0 '+(-r*.79)+'V'+(-r*.36),stroke:'#fff5de',
      'stroke-width':r*.13,'stroke-linecap':'round'});
    const paint = () => {
      const unit = (params[id]-min)/(max-min);
      attr(g,{'aria-valuenow':params[id],'aria-valuetext':fmt()});
      attr(pointer,{transform:'rotate('+(unit*300-150)+')'});
      attr(arc,{'stroke-dasharray':(unit*r*.94*Math.PI*5/3)+' 300'});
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
    g.ondblclick = () => set(defaults[id]);
    g.onkeydown = e => {
      const delta = {ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
      if (delta) set(params[id]+delta*(max-min)/(e.shiftKey?1000:100));
      else if (e.key==='Home') set(min);
      else if (e.key==='End') set(max);
      else if (e.key==='Enter') set(defaults[id]);
      else return;
      e.preventDefault();
    };
  });

  const ports = [], links = [];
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
    const g = add(svg,'g',{class:'jack',transform:'translate('+x+' '+y+')'});
    add(g,'title',{},label);
    add(g,'circle',{r,fill:'url(#rim)',stroke:'#010307'});
    add(g,'circle',{r:r*.76,fill:'#121923',stroke:out?cyan:purple,'stroke-width':2});
    add(g,'circle',{r:r*.52,fill:'#01050b',stroke:'#4a5261'});
    if (out ? id<4 : !id) { g.setAttribute('opacity',.38); return; }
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
  for (const [id,key] of Object.entries({3:'MATH_RED',5:'MULTIPLY',6:'SLOPE',7:'SLOPE_EOC',
      8:'CONTOUR',9:'CONTOUR_EON',12:'OVERLOAD'})) {
    const [cx,cy,r]=circle(key+'_LIGHT');
    lamps[id]=add(svg,'circle',{cx,cy,r,fill:id==='12'?'#ff5566':gold,opacity:.2});
  }
  function screen(id,color) {
    const [x,y,w,h]=rect(id);
    add(svg,'rect',{x,y,width:w,height:h,rx:3,fill:'#040910',stroke:'#33485e'});
    for (let i=1;i<4;i++) add(svg,'path',{d:'M'+(x+1)+' '+(y+i*h/4)+'h'+(w-2),stroke:'#14202e','stroke-width':.65});
    const line=add(svg,'path',{stroke:color,fill:'none','stroke-width':1.15,'stroke-linejoin':'round'});
    return (values,env=false)=>{
      const peak=env?1:Math.max(.001,...values.map(Math.abs));
      let path='M';
      for (let i=0;i<values.length;i++) {
        const u=env?values[i]:.5+.5*values[i]/peak;
        path+=(x+2+i*(w-4)/(values.length-1)).toFixed(2)+' '+(y+h-3-u*(h-6)).toFixed(2)+' ';
      }
      line.setAttribute('d',path);
    };
  }
  const timbre=screen('TIMBRE_VIEW',cyan), mix=screen('BALANCE_VIEW',gold);
  const slope=screen('SLOPE_VIEW',gold), contour=screen('CONTOUR_VIEW','#d6afff');
  const histories=[new Float32Array(48),new Float32Array(48)];
  function label(id) {
    const [x,y,w,h]=rect(id);
    return add(svg,'text',{x:x+w/2,y:y+h/2});
  }
  const hz=label('OSC_FREQUENCY'), rise=label('SLOPE_RISE_TIME'), fall=label('SLOPE_FALL_TIME');
  const period=label('SLOPE_CYCLE_TIME'), transport=label('MIDI_IN_TRANSPORT');
  const contourTimes=label('CONTOUR_TIMING');
  const shares=['BALANCE_FUNDAMENTAL_LIGHT','BALANCE_OVERTONE_LIGHT'].map(id=>{
    const [x,y]=circle(id); return add(svg,'text',{x,y});
  });
  const format=t=>t<1 ? Math.round(t*1000)+'ms' : t.toFixed(2)+'s';
  function update(data) {
    const m=data.meters;
    if (!m) return;
    transport.textContent=data.index<0?'PELAGIC VOICE':'STEP '+(data.index+1);
    hz.textContent=m[16].toFixed(1)+' Hz';
    rise.textContent=format(m[18]); fall.textContent=format(m[19]);
    period.textContent=format(m[18]+m[19])+' · '+(1/(m[18]+m[19])).toFixed(2)+' Hz';
    contourTimes.textContent=format(m[20])+' / '+format(m[21]);
    shares[0].textContent=Math.round(100*(1-m[17]))+'%';
    shares[1].textContent=Math.round(100*m[17])+'%';
    for (const id in lamps) lamps[id].setAttribute('opacity',.2+.8*Math.max(m[id],id==='3'?m[4]:0));
    timbre(data.wave); mix(data.mix);
    histories.forEach((h,i)=>{ h.copyWithin(0,1); h[h.length-1]=m[i?8:6]; });
    slope(histories[0],true); contour(histories[1],true);
  }
  function stop() {
    transport.textContent='VOICE READY';
    for (const lamp of Object.values(lamps)) lamp.setAttribute('opacity',.2);
    for (const h of histories) h.fill(0);
    for (const screen of [timbre,mix,slope,contour]) screen([0,0]);
  }
  function reset() {
    params.splice(0,params.length,...defaults);
    for (const option of options) option.selectedIndex=0;
    refresh.forEach(fn=>fn());
    clear(); stop();
    readout.textContent='Drag a knob vertically or use the arrow keys.';
  }
  svg.append(cables,pending);
  reset();
  return {reset,update,stop,state() {
    const [model,quality,monitor,analog]=options.map(s=>Number(s.value));
    const routes = inputs.map(()=>[]);
    for (const link of links) routes[link.input.id].push(link.output.id);
    return {params,routes,model,quality,monitor,analog};
  }};
}
