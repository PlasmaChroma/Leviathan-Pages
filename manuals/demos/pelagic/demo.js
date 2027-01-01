(() => {
  const base = document.currentScript.src;
  const asset = name => new URL(name, base);
  const demo = document.querySelector('#timbre-demo');
  let panel;
  const reset = demo.querySelector('#demo-reset');
  const exportButton = demo.querySelector('#demo-export');
  const play = demo.querySelector('#demo-play');
  const status = demo.querySelector('[role=status]');
  const mode = demo.querySelector('#demo-mode');
  const roll = demo.querySelector('#demo-phrase');
  const keyboard = demo.querySelector('#demo-keys');
  // Four bars. Each event gives eighth-note offset, semitones from A3,
  // gate length in eighths and accent. Leave space after each answer.
  const original = [
    [0, -12, 1.8, 1], [2, -5, .75, .8], [3, 0, 2.6, .95], [6, 3, .9, .75],
    [8, 2, 1.5, .9], [10, -5, .7, .74], [11, -2, .9, .8], [12, 0, 3.3, 1],
    [16, -12, 1.8, 1], [18, -5, .75, .8], [19, 0, 1.8, .95], [21, 5, 1.6, .85],
    [23, 3, .8, .75], [24, 2, 2.5, .95], [27, -2, .8, .8], [28, -5, 3, .95]
  ];
  // Low D, a late fifth and a soft octave reply. Let the last E decay into the downbeat.
  const dub = [
    [0,-7,1.62,1], [3.08,0,.36,.69], [5.58,-7,.92,.91],
    [8,-7,.74,.94], [9.58,-4,.32,.61], [11.08,0,1.32,.86], [14.58,5,.28,.53],
    [16,-7,1.62,1], [19.08,0,.36,.69], [21.58,-9,1.18,.89],
    [24,-12,1.94,.98], [27.08,-4,.56,.77], [30.58,-5,.38,.66]
  ];
  // Sixteenth-note pulse. Repeat the upper voice over changing bass notes,
  // leaving a breath at the end of each two-bar phrase.
  const trance = [
    [-12,0,7,3, 0,7,3,0, -12,0,7,3, 0,10,7,3],
    [-8,0,7,3, 0,7,3,0, -8,0,8,3, 0,7,null,null],
    [-5,0,7,3, 0,7,3,0, -5,0,7,3, 0,10,12,7],
    [-10,2,7,5, 2,7,5,2, -10,2,10,7, 5,2,null,null]
  ].flat().flatMap((note,i) => note === null ? [] :
    [[i/2,note,i%8===0 ? .41 : .31,[1,.62,.88,.72,.8,.67,.91,.69][i%8]]]);
  const patterns = {loop:original,dub,trance};
  // Keep the exported patch values at full precision, separate from session edits.
  const presets = {
    // Omitted controls use the panel's original demo values.
    keys: {
      playback: {bpm: 100, baseMidiNote: 60},
      settings: {model: "OTA", quality: "High", monitor: "Line", retrigger: "Analog"},
      cables: []
    },
    loop: {
      playback: {bpm: 100, octaveFromDefault: 0},
      controls: {
        MATH_ATTENUVERTER: -0.802083587646485,
        PITCH: 0.4583333333333333,
        FINE_CENTS: 0,
        LIN_FM_AMOUNT: 0,
        OVERTONE: 0.35,
        OVERTONE_CV_AMOUNT: 0.4,
        MULTIPLY: 0.3062500000000002,
        MULTIPLY_CV_AMOUNT: 0.5979164123535153,
        SLOPE_CYCLE: 1,
        SLOPE_RISE: 0.6106249999999992,
        SLOPE_FALL: 0.74,
        SLOPE_RESPONSE: 0.6197917938232416,
        CONTOUR_ONSET: 0.1,
        CONTOUR_SUSTAIN: 0.7,
        CONTOUR_DECAY: 0.28,
        CONTOUR_RESPONSE: 0.95,
        BALANCE: 0.7244554784992943, // 20% FUND, 80% OVR
        DYNAMICS: 0.95,
        LINE_LEVEL: 0.8
      },
      settings: {model: "OTA", quality: "High", monitor: "Line", retrigger: "Analog"},
      cables: [
        {from: "MATH_SUM1", to: "SLOPE_TIME", color: "#b493ff"},
        {from: "RANDOM", to: "MATH_CH2", color: "#59bfff"}
      ]
    },
    dub: {
      playback: {bpm: 74, octaveFromDefault: 0},
      controls: {
        MATH_ATTENUVERTER: 0,
        PITCH: 0.4583333333333333,
        FINE_CENTS: 0,
        LIN_FM_AMOUNT: 0,
        OVERTONE: 0.329166793823242,
        OVERTONE_CV_AMOUNT: 0.4,
        MULTIPLY: 0.2135416030883788,
        MULTIPLY_CV_AMOUNT: 0.9000000000000009,
        SLOPE_CYCLE: 1,
        SLOPE_RISE: 0.8033332061767559,
        SLOPE_FALL: 0.7972914123535163,
        SLOPE_RESPONSE: 0.6718749999999992,
        CONTOUR_ONSET: 0.3135417938232423,
        CONTOUR_SUSTAIN: 0.45,
        CONTOUR_DECAY: 0.49,
        CONTOUR_RESPONSE: 0.74,
        BALANCE: 0.5375001907348631,
        DYNAMICS: 1,
        LINE_LEVEL: 1
      },
      settings: {model: "OTA", quality: "High", monitor: "Line", retrigger: "Analog"},
      cables: [
        {from: "CONTOUR", to: "MULTIPLY_CV", color: "#59bfff"},
        {from: "SLOPE", to: "OVERTONE_CV", color: "#ffbc58"}
      ]
    },
    trance: {
      playback: {bpm: 136, clockBpm: 123, octaveFromDefault: 0},
      controls: {
        MATH_ATTENUVERTER: -0.635416412353516,
        PITCH: 0.343749936421712,
        FINE_CENTS: 0,
        LIN_FM_AMOUNT: 0,
        OVERTONE: 0.21979160308837856,
        OVERTONE_CV_AMOUNT: 0.441666603088379,
        MULTIPLY: 0.3999998092651372,
        MULTIPLY_CV_AMOUNT: 0.4416664123535155,
        SLOPE_CYCLE: 0,
        SLOPE_RISE: 0.35541679382324204,
        SLOPE_FALL: 0.536875000000001,
        SLOPE_RESPONSE: 0.5,
        CONTOUR_ONSET: 0.2406246185302736,
        CONTOUR_SUSTAIN: 0.49687499999999996,
        CONTOUR_DECAY: 0.03125,
        CONTOUR_RESPONSE: 0.95,
        BALANCE: 0.5895833969116211,
        DYNAMICS: 1,
        LINE_LEVEL: 0.8
      },
      settings: {model: "OTA", quality: "High", monitor: "Line", retrigger: "Analog"},
      cables: [
        {from: "SQUARE", to: "BALANCE_EXT", color: "#b493ff"},
        {from: "RANDOM", to: "CONTOUR_DECAY", color: "#59bfff"},
        {from: "CONTOUR", to: "OVERTONE_CV", color: "#ffbc58"}
      ]
    }
  };
  const edits = {};
  let currentMode;
  let phrase, activeBar;
  function showPhrase(notes) {
    phrase = notes.map(([at,pitch,length,accent]) => ({at,pitch,length,accent}));
    const pitches = phrase.map(note=>note.pitch);
    const low = Math.min(...pitches), range = Math.max(...pitches)-low;
    activeBar = null;
    roll.replaceChildren(...phrase.map(({at,pitch,length}) => {
      const bar = document.createElement('span');
      bar.style.left = (100 * at / 32) + '%';
      bar.style.width = (100 * length / 32) + '%';
      bar.style.bottom = (2 + (pitch-low)*39/range) + 'px';
      return bar;
    }));
  }
  function highlight(index) {
    const next = roll.children[index];
    if (next === activeBar) return;
    activeBar?.classList.remove('active');
    next?.classList.add('active');
    activeBar = next;
  }

  const octave = demo.querySelector('#demo-octave');
  const tempo = demo.querySelector('#demo-bpm');
  const clock = demo.querySelector('#clock-bpm');
  const externalClock = demo.querySelector('#external-clock');
  let bpm, clockBpm, lastTap, tapInterval;
  function clearTaps() {
    lastTap = tapInterval = undefined;
  }
  function setClock(value) {
    if (Number.isFinite(value)) clockBpm = Math.max(Number(clock.min), Math.min(Number(clock.max),value));
    clock.value = Number(clockBpm.toFixed(2));
  }
  tempo.onchange = () => {
    const value = tempo.valueAsNumber;
    if (Number.isFinite(value)) bpm = Math.max(40, Math.min(240, Math.round(value)));
    tempo.value = bpm;
    updateControls();
  };
  clock.onchange = () => {
    clearTaps();
    setClock(clock.valueAsNumber);
    updateControls();
  };
  function showClockSource() {
    const external = !!panel?.externalClock;
    if (external) clearTaps();
    clock.parentElement.hidden = external;
    externalClock.hidden = !external;
  }
  function tapTempo(now) {
    if (panel.externalClock) return 'External clock · Unplug TEMPO to tap';
    const interval = now - lastTap;
    if (interval < 60000 / clock.max) return 'Tap again to set CLOCK and RAND';
    lastTap = now;
    // Rack ends a tap sequence after three half-periods without a press.
    if (!Number.isFinite(interval) || interval > 60000 / clock.min || interval > 1.5 * tapInterval) {
      tapInterval = undefined;
      return 'Tap again to set CLOCK and RAND';
    }
    tapInterval = interval;
    setClock(60000 / interval);
    if (voiceStarted) processor.port.postMessage({type:'tap',clockBpm});
    return 'CLOCK and RAND · '+clock.value+' BPM';
  }
  let context, processor, loading, playing = false;
  let request = 0;
  let queuedNote = null, voiceStarted = false;
  const keys = createPelagicKeys(keyboard,note=>{
    if (mode.value !== 'keys' || !panel) return;
    if (voiceStarted) {
      processor.port.postMessage({type:'note',note});
    } else if (note!==null) {
      // Keep even a short first tap while the audio context is starting.
      queuedNote = note;
      if (!playing) start();
    }
  });
  const engine = demo.querySelector('#demo-engine');
  const canRun = window.isSecureContext && location.protocol !== 'file:' &&
    window.AudioWorkletNode && window.WebAssembly;

  let compiled;
  async function compileVoice() {
    const response = await fetch(asset('voice.wasm'));
    if (!response.ok) throw new Error('Voice download failed: ' + response.status);
    const module = await WebAssembly.compile(await response.arrayBuffer());
    panel.setGraphs(new WebAssembly.Instance(module).exports);
    return module;
  }
  function getModule() {
    return compiled ??= compileVoice().catch(error => {
      compiled = null;
      throw error;
    });
  }
  async function loadVoice() {
    const module = await getModule();
    await context.audioWorklet.addModule(asset('worklet.js'));
    const node = new AudioWorkletNode(context, 'pelagic-voice', {
      numberOfInputs: 0, outputChannelCount: [1],
      processorOptions: {module}
    });
    node.port.onmessage = ({data}) => {
      if (!playing || node !== processor || data.mode !== mode.value) return;
      highlight(data.index);
      panel.update(data);
    };
    node.onprocessorerror = () => {
      node.disconnect();
      processor = loading = null;
      stop();
      status.textContent = 'The voice stopped. Press Play to retry.';
    };
    node.connect(context.destination);
    return node;
  }

  function send(type) {
    processor.port.postMessage({type, mode:mode.value, phrase:type==='start' ? phrase : undefined,
      bpm, clockBpm, panel: panel.state(), octave: mode.value==='keys' ? 0 : Math.log2(Number(octave.value))});
    if (type==='start' && mode.value==='keys' && queuedNote!==null) {
      processor.port.postMessage({type:'note',note:queuedNote});
      if (keys.note===null) processor.port.postMessage({type:'note',note:null});
      queuedNote = null;
    }
  }

  function updateControls() {
    showClockSource();
    if (voiceStarted) send('controls');
    else panel?.preview();
  }
  function stop() {
    ++request;
    clearTaps();
    playing = voiceStarted = false;
    queuedNote = null;
    keys.clear();
    status.textContent = '';
    processor?.port.postMessage({type: 'stop'});
    highlight(-1);
    panel?.stop();
    play.textContent = mode.value==='keys' ? 'Enable audio' : 'Play';
  }

  function loadMode(key) {
    const patch = edits[key] ?? presets[key];
    currentMode = key;
    tempo.value = bpm = patch.playback.bpm;
    setClock(patch.playback.clockBpm ?? bpm);
    clearTaps();
    if (key==='keys') keys.setBase(patch.playback.baseMidiNote);
    else octave.value = String(.5 * 2 ** patch.playback.octaveFromDefault);
    panel?.loadPatch(patch);
    showClockSource();
  }
  function playbackSettings() {
    if (currentMode==='keys') return {bpm:clockBpm, baseMidiNote:keys.base};
    return {bpm, clockBpm, octaveFromDefault: Math.log2(Number(octave.value) / .5)};
  }
  mode.onchange = () => {
    if (currentMode===mode.value) return;
    if (panel && currentMode) {
      edits[currentMode] = {playback:playbackSettings(), ...panel.exportPatch()};
    }
    queuedNote = null;
    keys.clear();
    keyboard.hidden = mode.value!=='keys';
    if (!playing) play.textContent = keyboard.hidden ? 'Play' : 'Enable audio';
    loadMode(mode.value);
    roll.hidden = octave.hidden = tempo.parentElement.hidden = mode.value==='keys';
    if (!roll.hidden) showPhrase(patterns[mode.value]);
    else phrase = undefined;
    if (voiceStarted) send('start');
  };
  octave.onchange = updateControls;

  async function start() {
    const id = ++request;
    playing = true;
    play.textContent = 'Stop';
    status.textContent = processor ? '' : 'Loading PelagicVoice…';
    try {
      context ??= new AudioContext();
      await context.resume();
      if (id !== request) return;
      loading ??= loadVoice();
      const voice = await loading;
      if (id !== request) return;
      processor = voice;
      status.textContent = '';
      engine.textContent = 'PelagicVoice · WebAssembly';
      send('start');
      voiceStarted = true;
    } catch (error) {
      if (id !== request) return;
      console.warn('PelagicVoice unavailable', error);
      loading = null;
      stop();
      status.textContent = 'Could not start PelagicVoice. Check your connection and press Play to retry.';
    }
  }
  play.onclick = () => playing ? stop() : start();
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  reset.onclick = () => {
    queuedNote = null;
    keys.clear();
    delete edits[currentMode];
    loadMode(currentMode);
    if (voiceStarted) send('reset');
  };
  exportButton.onclick = () => {
    const playback = {mode:mode.value, name:mode.selectedOptions[0].textContent, ...playbackSettings()};
    const patch = {format:'pelagic-demo', version:1, playback, ...panel.exportPatch()};
    const file = new Blob([JSON.stringify(patch,null,2)+'\n'], {type:'application/json'});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'pelagic-' + mode.value + '-' + playback.bpm + 'bpm.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  if (!canRun) {
    engine.textContent = location.protocol === 'file:' || !window.isSecureContext
      ? 'Open this manual over HTTPS or localhost to play PelagicVoice.'
      : 'Playback requires a browser with WebAssembly and AudioWorklet support.';
  } else {
    createPelagicPanel(updateControls,tapTempo,asset('panel.svg')).then(result => {
      panel = result;
      panel.loadPatch(presets[currentMode]);
      showClockSource();
      demo.querySelector('#voice-view').hidden = false;
      play.disabled = reset.disabled = exportButton.disabled = false;
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        getModule().catch(() => { engine.textContent = 'Could not load previews. Press Play to retry.'; });
      }, {rootMargin:'200px'});
      observer.observe(demo);
    }).catch(error => {
      console.warn('Voice panel unavailable', error);
      engine.textContent = 'The Pelagic panel could not load. Reload the page to retry.';
    });
  }
  const requestedMode = new URLSearchParams(location.search).get('mode');
  if (Array.from(mode.options).some(option => option.value === requestedMode)) mode.value = requestedMode;
  mode.onchange();
  demo.hidden = false;
})();
