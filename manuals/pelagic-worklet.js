// Render note and gate changes on the audio clock, including mid-block edges.
class PelagicProcessor extends AudioWorkletProcessor {
  constructor({processorOptions: {module, phrase}}) {
    super();
    this.api = new WebAssembly.Instance(module).exports;
    this.api._initialize();
    this.phrase = phrase;
    this.step = sampleRate * 0.3;
    this.active = false;
    this.port.onmessage = ({data}) => {
      if (data.type === 'stop') {
        this.fade = Math.round(sampleRate * .008);
        return;
      }
      this.tonePitch = data.tonePitch;
      if (data.type === 'pitch') return;
      const {tone, octave, panel} = data;
      this.octave = octave;
      if (data.type === 'start') this.api.setup(sampleRate);
      const {params, routes, model, quality, monitor, analog} = panel;
      params.forEach((value, id) => this.api.parameter(id, value));
      routes.forEach((sources, id) => {
        this.api.patch(id, sources[0] ?? -1, 0);
        for (let i = 1; i < sources.length; i++) this.api.stackCable(id, sources[i]);
      });
      this.api.settings(model, quality, monitor, analog);
      if (data.type !== 'start') return;
      this.trace = new Float32Array(this.api.memory.buffer, this.api.scope(), 256);
      this.memory = new Float32Array(this.api.memory.buffer);
      this.tone = tone;
      this.active = true;
      this.fade = 0;
      this.frame = this.next = this.loop = this.refresh = 0;
      this.index = -1;
      this.edge = tone ? Infinity : 0;
      this.pitch = 0;
      this.gate = tone ? 10 : 0;
      this.accent = 1;
    };
  }

  process(_, outputs) {
    if (!this.active) return true;
    const out = outputs[0][0];
    let offset = 0;
    while (offset < out.length) {
      let trigger = 0;
      if (this.frame === this.edge) {
        if (this.gate) {
          this.gate = 0;
          this.edge = Math.round((this.loop + this.phrase[this.next].at) * this.step);
        } else {
          this.index = this.next;
          const note = this.phrase[this.index];
          this.pitch = note.pitch / 12;
          this.gate = 10;
          this.accent = note.accent;
          trigger = 1;
          this.edge = Math.round((this.loop + note.at + note.length) * this.step);
          if (++this.next === this.phrase.length) {
            this.loop += 32;
            this.next = 0;
          }
        }
      }
      const count = Math.min(out.length - offset, 128, this.edge - this.frame);
      const pitch = this.tone ? this.tonePitch : this.pitch + this.octave;
      const base = this.api.render(count, pitch, this.gate, trigger, this.accent) >>> 2;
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
      this.port.postMessage({
        wave: this.trace.slice(), index: this.gate ? this.index : -1,
        mix: this.memory.slice(mix, mix + 256),
        meters: this.memory.slice(meters, meters + 23)
      });
    }
    return true;
  }
}
registerProcessor('pelagic-voice', PelagicProcessor);
