// Stereo player. Keep WASM initialization and filter updates off the audio thread.
class ExcessionOutput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue=[];
    this.offset=0;
    this.primed=false;
    this.blocks=0;
    this.fade=0;
    this.port.onmessage=({data})=>{
      if(data==='stop'){
        this.done=true;
        this.source?.close();
        return;
      }
      this.source=data;
      data.onmessage=({data:{buffer,start}})=>{
        this.queue.push({samples:new Float32Array(buffer),start});
        if(this.queue.length===4) this.primed=true;
      };
    };
  }
  process(_,outputs) {
    if(this.done)return false;
    if(!this.primed)return true;
    const [left,right]=outputs[0];
    for(let i=0;i<left.length;i++){
      const block=this.queue[0];
      if(!block) {
        this.primed=false;
        this.fade=0;
        this.port.postMessage({underrun:true});
        break;
      }
      this.fade=Math.min(1,this.fade+1/240);
      left[i]=block.samples[this.offset++]*this.fade;
      right[i]=block.samples[this.offset++]*this.fade;
      if(this.offset===block.samples.length){
        this.queue.shift();
        this.offset=0;
        const buffer=block.samples.buffer;
        this.source.postMessage(buffer,[buffer]);
        if(++this.blocks%2===0) this.port.postMessage({frame:block.start+1024});
      }
    }
    return true;
  }
}
registerProcessor('excession-output',ExcessionOutput);
