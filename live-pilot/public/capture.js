class Capture extends AudioWorkletProcessor {
  constructor(){super();this.frame=new ArrayBuffer(1920);this.view=new DataView(this.frame);this.i=0;}
  process(inputs){
    const channel=inputs[0]?.[0];
    if(!channel)return true;
    for(const value of channel){
      this.view.setInt16(this.i, Math.round(Math.max(-1,Math.min(1,value))*32767), true);
      this.i+=2;
      if(this.i===1920){
        this.port.postMessage(this.frame,[this.frame]);
        this.frame=new ArrayBuffer(1920);this.view=new DataView(this.frame);this.i=0;
      }
    }
    return true;
  }
}
registerProcessor('capture',Capture);
