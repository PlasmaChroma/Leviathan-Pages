// Render note and gate changes on the audio clock, including mid-block edges.
class PelagicProcessor extends AudioWorkletProcessor {
  constructor({processorOptions: {module, phrase}}) {
    super();
    this.api = new WebAssembly.Instance(module).exports;
    this.api._initialize();
    this.clockPin = this.api.output(2) >>> 2;
    this.randomPin = this.api.output(3) >>> 2;
    // 1.5 seconds of RAND at 5 ms intervals, independent of display refresh.
    this.history = new Float32Array(300);
    this.phrase = phrase;
    this.step = sampleRate * 0.3;
    this.active = false;
    this.port.onmessage = ({data}) => {
      if (data.type === 'stop') {
        this.fade = Math.round(sampleRate * .008);
        return;
      }
      if (data.type === 'tap') {
        if (!this.active || this.externalClock) return;
        this.setClockPeriod(sampleRate * 30 / data.clockBpm);
        // Like Rack, correct the next countdown instead of forcing CLOCK high.
        // Limit the correction to a quarter of a half-cycle per tap so an
        // off-beat press can't insert a runt pulse or skip a RAND step.
        const remaining = this.clockEdge - this.frame;
        const error = this.clockHigh ? this.halfPeriod - remaining : -remaining;
        const limit = this.halfPeriod / 4;
        this.clockReload = this.halfPeriod + Math.max(-limit, Math.min(limit, error));
        return;
      }
      if (data.type === 'note') {
        if (!this.active || this.mode !== 'keys') return;
        this.keyHeld = data.note !== null;
        if (this.keyHeld) {
          // Rack note 60 matches the unpatched 0 V carrier (C3 at default pitch).
          this.pitch = (data.note-69)/12;
          // Give Contour and MIDI B one low sample before retriggering a held gate.
          this.gate = 0;
          this.edge = this.frame+1;
        } else if (this.gate) {
          this.edge = Math.max(this.frame,this.minRelease);
        }
        return;
      }
      const {octave, panel} = data;
      const step = sampleRate * 30 / (data.bpm ?? 100);
      const halfPeriod = sampleRate * 30 / (data.clockBpm ?? data.bpm ?? 100);
      if (data.type !== 'start' && this.active && step !== this.step) {
        // Keep the fractional beat position when the player changes tempo.
        this.origin = this.frame - (this.frame - this.origin) * step / this.step;
        if (this.mode !== 'keys') this.edge = Math.round(this.origin + this.edgeStep * step);
      }
      if (data.type === 'reset') {
        // Restore the preset's clock on the original timeline, even at a
        // different rate from the melody.
        const beatHalf = Math.floor((this.frame - this.origin) / halfPeriod);
        this.clockHigh = beatHalf % 2 === 0;
        this.clockEdge = this.origin + (beatHalf + 1) * halfPeriod;
        this.clockReload = this.halfPeriod = halfPeriod;
      } else if (data.type === 'controls' && halfPeriod !== this.halfPeriod) {
        this.setClockPeriod(halfPeriod);
      }
      this.step = step;
      this.octave = octave;
      if (data.type === 'start') this.api.setup(sampleRate);
      const {params, routes, model, quality, monitor, analog} = panel;
      this.externalClock = routes[0].length > 0;
      params.forEach((value, id) => this.api.parameter(id, value));
      routes.forEach((sources, id) => {
        this.api.patch(id, sources[0] ?? -1, 0);
        for (let i = 1; i < sources.length; i++) this.api.stackCable(id, sources[i]);
      });
      this.api.settings(model, quality, monitor, analog);
      if (data.type !== 'start') return;
      this.mode = data.mode;
      this.phrase = data.phrase ?? this.phrase;
      this.trace = new Float32Array(this.api.memory.buffer, this.api.scope(), 256);
      this.memory = new Float32Array(this.api.memory.buffer);
      this.active = true;
      this.fade = 0;
      this.frame = this.next = this.loop = this.refresh = 0;
      this.index = -1;
      this.origin = this.clockEdge = 0;
      this.clockReload = this.halfPeriod = halfPeriod;
      this.clockHigh = false;
      this.history.fill(0);
      this.historyIndex = this.nextSample = 0;
      this.keyHeld = false;
      this.edge = this.edgeStep = this.mode==='keys' ? Infinity : 0;
      this.pitch = this.mode==='keys' ? -9/12 : 0;
      this.gate = 0;
      this.accent = 1;
    };
  }

  setClockPeriod(halfPeriod) {
    // Preserve the fraction left on the current gate, high or low.
    this.clockEdge = this.frame + Math.max(0,this.clockEdge - this.frame) * halfPeriod / this.halfPeriod;
    this.clockReload = this.halfPeriod = halfPeriod;
  }

  process(_, outputs) {
    if (!this.active) return true;
    const out = outputs[0][0];
    let offset = 0;
    while (offset < out.length) {
      let trigger = 0;
      if (this.mode==='keys' && this.frame >= this.edge) {
        if (this.gate) {
          this.gate = 0;
          this.edge = Infinity;
        } else {
          this.gate = 10;
          trigger = 1;
          // Preserve taps whose down and up arrived in the same audio block.
          this.minRelease = this.frame + Math.round(sampleRate*.012);
          this.edge = this.keyHeld ? Infinity : this.minRelease;
        }
      } else if (this.frame >= this.edge) {
        if (this.gate) {
          this.gate = 0;
          this.edgeStep = this.loop + this.phrase[this.next].at;
        } else {
          this.index = this.next;
          const note = this.phrase[this.index];
          this.pitch = note.pitch / 12;
          this.gate = 10;
          this.accent = note.accent;
          trigger = 1;
          this.edgeStep = this.loop + note.at + note.length;
          if (++this.next === this.phrase.length) {
            this.loop += 32;
            this.next = 0;
          }
        }
        this.edge = Math.round(this.origin + this.edgeStep * this.step);
      }
      if (this.frame >= Math.round(this.clockEdge)) {
        this.clockHigh = !this.clockHigh;
        this.clockEdge += this.clockReload;
        this.clockReload = this.halfPeriod;
      }
      const count = Math.min(out.length - offset, 128, Math.min(this.edge,Math.round(this.clockEdge)) - this.frame);
      const pitch = this.pitch + this.octave;
      const base = this.api.render(count, pitch, this.gate, trigger, this.accent, this.clockHigh) >>> 2;
      // Read the actual jacks so external pulses are displayed the same way.
      this.clockLevel = this.memory[this.clockPin + count - 1] / 8;
      while (Math.round(this.nextSample) < this.frame + count) {
        const i = Math.round(this.nextSample) - this.frame;
        this.history[this.historyIndex] = this.memory[this.randomPin + i] / 10;
        this.historyIndex = (this.historyIndex + 1) % this.history.length;
        this.nextSample += sampleRate / 200;
      }
      for (let i = 0; i < count; ++i) out[offset++] = this.memory[base + i];
      this.frame += count;
    }
    if (this.fade) {
      for (let i = 0; i < out.length; ++i) {
        out[i] *= this.fade / Math.round(sampleRate * .008);
        if (this.fade) --this.fade;
      }
      if (!this.fade) this.active = false;
    } else if (this.frame >= this.refresh) {
      this.refresh += sampleRate / 30;
      const mix = this.api.mixScope() >>> 2, meters = this.api.meters() >>> 2;
      const levels = this.memory.slice(meters, meters + 31);
      levels[2] = this.clockLevel;
      const random = new Float32Array(this.history.length);
      random.set(this.history.subarray(this.historyIndex));
      random.set(this.history.subarray(0,this.historyIndex),this.history.length-this.historyIndex);
      this.port.postMessage({
        mode: this.mode, wave: this.trace.slice(), index: this.gate ? this.index : -1,
        mix: this.memory.slice(mix, mix + 256),
        meters: levels, random
      });
    }
    return true;
  }
}
registerProcessor('pelagic-voice', PelagicProcessor);
