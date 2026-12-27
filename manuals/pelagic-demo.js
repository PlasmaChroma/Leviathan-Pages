(() => {
  const demo = document.querySelector('#timbre-demo');
  let panel;
  const reset = demo.querySelector('#demo-reset');
  const pitch = demo.querySelector('#demo-pitch');
  const toneOctaves = () => (pitch.valueAsNumber - 57) / 12; // A3 = 220 Hz
  function showPitch() {
    const midi = pitch.valueAsNumber;
    const name = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][midi % 12];
    const label = name + (Math.floor(midi / 12) - 1) + ' · ' + Number((220 * 2 ** toneOctaves()).toFixed(1)) + ' Hz';
    pitch.previousElementSibling.value = label;
    pitch.setAttribute('aria-valuetext', label);
  }
  const play = demo.querySelector('#demo-play');
  const status = demo.querySelector('[role=status]');
  const mode = demo.querySelector('#demo-mode');
  const roll = demo.querySelector('#demo-phrase');
  // Four bars. Each event gives eighth-note offset, semitones from A3,
  // gate length in eighths and accent. Leave space after each answer.
  const phrase = [
    [0, -12, 1.8, 1], [2, -5, .75, .8], [3, 0, 2.6, .95], [6, 3, .9, .75],
    [8, 2, 1.5, .9], [10, -5, .7, .74], [11, -2, .9, .8], [12, 0, 3.3, 1],
    [16, -12, 1.8, 1], [18, -5, .75, .8], [19, 0, 1.8, .95], [21, 5, 1.6, .85],
    [23, 3, .8, .75], [24, 2, 2.5, .95], [27, -2, .8, .8], [28, -5, 3, .95]
  ].map(([at, pitch, length, accent]) => {
    const bar = roll.appendChild(document.createElement('span'));
    bar.style.left = (100 * at / 32) + '%';
    bar.style.width = (100 * length / 32) + '%';
    bar.style.bottom = (2 + (pitch + 12) * 2.25) + 'px';
    return {at, pitch, length, accent, bar};
  });

  const octave = demo.querySelector('#demo-octave');
  let context, processor, loading, playing = false;
  let request = 0;
  const engine = demo.querySelector('#demo-engine');
  const canRun = window.isSecureContext && location.protocol !== 'file:' &&
    window.AudioWorkletNode && window.WebAssembly;

  async function loadVoice() {
    const response = await fetch('pelagic-voice.wasm');
    if (!response.ok) throw new Error('Voice download failed: ' + response.status);
    const module = await WebAssembly.compile(await response.arrayBuffer());
    await context.audioWorklet.addModule('pelagic-worklet.js');
    const node = new AudioWorkletNode(context, 'pelagic-voice', {
      numberOfInputs: 0, outputChannelCount: [1],
      processorOptions: {module, phrase: phrase.map(({at, pitch, length, accent}) =>
        ({at, pitch, length, accent}))}
    });
    node.port.onmessage = ({data}) => {
      if (!playing || node !== processor) return;
      for (const [i, note] of phrase.entries()) note.bar.classList.toggle('active', i === data.index);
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
    processor.port.postMessage({type, tone: mode.value === 'tone', tonePitch: toneOctaves(),
      panel: panel.state(), octave: Math.log2(Number(octave.value))});
  }

  function updateControls() {
    if (playing && processor) send('controls');
  }
  function stop() {
    ++request;
    playing = false;
    status.textContent = '';
    processor?.port.postMessage({type: 'stop'});
    for (const note of phrase) note.bar.classList.remove('active');
    panel?.stop();
    play.textContent = 'Play';
  }

  mode.onchange = () => {
    const tone = mode.value === 'tone';
    pitch.parentElement.hidden = !tone;
    roll.hidden = octave.hidden = tone;
    if (playing && processor) send('start');
  };
  octave.onchange = updateControls;
  pitch.oninput = () => {
    showPitch();
    if (playing && processor && mode.value === 'tone')
      processor.port.postMessage({type: 'pitch', tonePitch: toneOctaves()});
  };

  play.onclick = async () => {
    if (playing) return stop();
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
    } catch (error) {
      if (id !== request) return;
      console.warn('PelagicVoice unavailable', error);
      loading = null;
      stop();
      status.textContent = 'Could not start PelagicVoice. Check your connection and press Play to retry.';
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  reset.onclick = () => panel.reset();
  if (!canRun) {
    engine.textContent = location.protocol === 'file:' || !window.isSecureContext
      ? 'Open this manual over HTTPS or localhost to play PelagicVoice.'
      : 'Playback requires a browser with WebAssembly and AudioWorklet support.';
  } else {
    createPelagicPanel(updateControls).then(result => {
      panel = result;
      demo.querySelector('#voice-view').hidden = false;
      play.disabled = reset.disabled = false;
    }).catch(error => {
      console.warn('Voice panel unavailable', error);
      engine.textContent = 'The Pelagic panel could not load. Reload the page to retry.';
    });
  }
  showPitch();
  mode.onchange();
  demo.hidden = false;
})();
