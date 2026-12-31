// Rack's US keyboard driver maps Z to MIDI 60, with a second row starting at Q.
function createPelagicKeys(root, noteChanged) {
  const piano = root.querySelector('#keys-piano');
  const readout = root.querySelector('#keys-note');
  const down = root.querySelector('#keys-down'), up = root.querySelector('#keys-up');
  const letters = 'ZSXDCVGBHNJMQ2W3ER5T6Y7UI9O0P[=]';
  const punctuation = {'[':'BracketLeft', '=':'Equal', ']':'BracketRight'};
  const offsets = new Map([...letters].map((c,i) =>
    [punctuation[c] ?? (/[0-9]/.test(c) ? 'Digit' : 'Key') + c, i]));
  // The right end of the lower row overlaps Q through E.
  ['Comma','KeyL','Period','Semicolon','Slash'].forEach((code,i)=>offsets.set(code,12+i));
  const names = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const label = n => names[n%12] + (Math.floor(n/12)-1) + ' · MIDI ' + n;
  const held = new Map();
  let base = 60, current = null;

  function paint() {
    const notes = [...held.values()];
    const next = notes.at(-1) ?? null;
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-pressed',notes.includes(base+i));
      button.classList.toggle('current',base+i===next);
    });
    readout.value = next===null ? 'Z = '+label(base) : label(next);
    if (current===next) return;
    current = next;
    noteChanged(current);
  }
  function press(source,offset) {
    if (base+offset>127 || held.has(source)) return;
    held.set(source,base+offset);
    paint();
  }
  function release(source) {
    if (held.delete(source)) paint();
  }
  function clear() {
    held.clear();
    paint();
  }
  function setBase(note) {
    base = Math.max(0,Math.min(108,note));
    down.disabled = base===0;
    up.disabled = base===108;
    buttons.forEach((button,i)=>{
      button.disabled = base+i>127;
      button.setAttribute('aria-label',letters[i]+' · '+(button.disabled ? 'Out of range' : label(base+i)));
    });
    paint();
  }
  down.onclick = ()=>setBase(base-12);
  up.onclick = ()=>setBase(base+12);

  let whites = 0;
  const buttons = [...letters].map((letter,i)=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = letter;
    if (names[i%12].includes('♯')) {
      button.className = 'sharp';
      button.style.left = (100*whites/19)+'%';
    } else whites++;
    button.onpointerdown = e=>{
      if (e.button!==0) return;
      button.setPointerCapture(e.pointerId);
      press(e.pointerId,i);
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = e=>release(e.pointerId);
    button.onkeydown = e=>{
      if (e.code==='Space' || e.code==='Enter') {
        e.preventDefault();
        if (!e.repeat) press(e.code,i);
      }
    };
    // Screen readers may activate a button without a pointer or key sequence.
    button.onclick = e=>{
      if (e.detail!==0) return;
      const source = Symbol();
      press(source,i);
      setTimeout(()=>release(source),180);
    };
    return piano.appendChild(button);
  });
  setBase(base);
  window.addEventListener('keydown',e=>{
    if (root.hidden || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing ||
        e.target.isContentEditable || e.target.closest('input,textarea,select:not(#demo-mode)')) return;
    const offset = offsets.get(e.code);
    const delta = e.code==='Backquote' ? -1 : e.code==='Digit1' ? 1 : 0;
    if (!delta && offset===undefined) return;
    e.preventDefault();
    if (e.repeat) return;
    if (delta) setBase(base+12*delta);
    else press(e.code,offset);
  });
  window.addEventListener('keyup',e=>release(e.code));
  window.addEventListener('blur',clear);
  return {clear, setBase, get base(){return base;}, get note(){return current;}};
}
