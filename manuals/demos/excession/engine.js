// The worker owns WASM and the decoded loop. Only four short buffers
// circulate between the worker and worklet, bounding control latency.
let seek=null, lastL=0, lastR=0;
let api, input, output, sink, channels, frame, mix, bypass;
const size = 1024;
function render(buffer) {
  const samples = new Float32Array(buffer);
  const [left,right] = channels;
  const jump=seek!==null;
  if(jump){
    frame=Math.floor(seek*left.length)%left.length;
    seek=null;
    api.setup();
  }
  const start = frame;
  for (let offset = 0; offset < size; offset += 128) {
    for (let i=0;i<256;i+=2) {
      input[i] = left[frame];
      input[i+1] = right[frame];
      if (++frame === left.length) frame=0;
    }
    api.render();
    for (let i=0;i<256;i++) {
      mix += (Number(bypass)-mix)*.004;
      const value = 2*output[i]*(1-mix)+input[i]*mix;
      samples[2*offset+i] = Number.isFinite(value) ? Math.max(-1,Math.min(1,value)) : 0;
    }
  }
  // Keep a continuous output edge on seeks even when the new note has a transient.
  if(jump){
    for(let i=0;i<128;i++){
      const a=i/128;
      samples[2*i]=lastL*(1-a)+samples[2*i]*a;
      samples[2*i+1]=lastR*(1-a)+samples[2*i+1]*a;
    }
  }
  lastL=samples[samples.length-2];
  lastR=samples[samples.length-1];
  sink.postMessage({buffer,start},[buffer]);
}
function controls(data) {
  data.values.forEach((value,id)=>api.parameter(id,value));
  bypass=data.bypass;
}
onmessage = ({data})=>{
  if(data.type==='controls') return controls(data);
  if(data.type==='seek') {
    seek=data.position;
    return;
  }
  // WASI libc links unused file operations and probes random_get on startup.
  const nosys=()=>52;
  api=new WebAssembly.Instance(data.module,{wasi_snapshot_preview1:{
    fd_close:nosys, fd_write:nosys, fd_seek:nosys, random_get:nosys
  }}).exports;
  api._initialize();
  api.setup();
  input=new Float32Array(api.memory.buffer,api.incoming(),256);
  output=new Float32Array(api.memory.buffer,api.output(),256);
  channels=data.channels;
  controls(data);
  mix=Number(bypass);
  frame=Math.floor(data.position*channels[0].length)%channels[0].length;
  sink=data.sink;
  sink.onmessage=({data})=>render(data);
  for(let i=0;i<4;i++) render(new ArrayBuffer(size*2*4));
};
