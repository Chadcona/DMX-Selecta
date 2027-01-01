
    class Capture extends AudioWorkletProcessor{
      constructor(options){
        super();
        this.silent=options?.processorOptions?.silent;
        this.frames=options?.processorOptions?.frames===256?256:512;
        this.data=new Int16Array(2*this.frames);
        this.port.onmessage=({data})=>{
          if(data===256||data===512)this.frames=data;
        };
        this.used=0;
      }
      process([input],[output]){
        if(!input.length){
          // Never splice pre-disconnect samples into a fresh packet. Leave
          // the watchdog running by posting nothing until input returns.
          this.used=0;
          for(let ch=0;ch<output.length;ch++)output[ch].fill(0);
          return true;
        }
        for(let ch=0;ch<output.length;ch++){
          if(this.silent)output[ch].fill(0);
          else output[ch].set(input[ch]||input[0]);
        }
        for(let i=0;i<input[0].length;i++){
          for(let ch=0;ch<2;ch++){
            const x=(input[ch]||input[0])[i];
            this.data[this.used++]=Math.max(-32768,Math.min(32767,Math.round(x*32768)));
          }
          if(this.used===this.data.length){
            this.port.postMessage(this.data,[this.data.buffer]);
            // Finish the old packet before switching to preserve every sample.
            this.data=new Int16Array(2*this.frames);
            this.used=0;
          }
        }
        return true;
      }
    }
    registerProcessor('stream-capture',Capture);
