export class Sound{
  start(){
    if(this.ctx){this.ctx.resume();return}
    const ctx=this.ctx=new AudioContext()
    this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination)
    const source=(type,freq)=>{
      const o=ctx.createOscillator(),g=ctx.createGain()
      o.type=type;o.frequency.value=freq;g.gain.value=0;o.connect(g).connect(this.master);o.start()
      return {pitch:o.frequency,level:g.gain}
    }
    const noise=(freq)=>{
      const b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),samples=b.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
      const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
      s.loop=true;s.buffer=b;f.frequency.value=freq;g.gain.value=0
      s.connect(f).connect(g).connect(this.master);s.start()
      return {pitch:f.frequency,level:g.gain}
    }
    this.motor=source('triangle',42);this.motor2=source('sawtooth',43)
    this.siren=source('sine',660);this.horn=source('sawtooth',370);this.horn2=source('triangle',445)
    this.wind=noise(600);this.road=noise(160);this.step=noise(280);this.hit=noise(400)
    this.phase=0
    this.spray=noise(2450);this.tyres=noise(1200)
  }
  update(game,dt,volume){
    if(!this.ctx)return
    const {p,sim,keys}=game,v=Math.abs(p.speed),t=this.ctx.currentTime
    this.master.gain.setTargetAtTime(volume*.49,t,.04)
    if(!volume)return
    const set=(voice,level,hz)=>{
      voice.level.setTargetAtTime(level,t,.04)
      if(hz)voice.pitch.setTargetAtTime(hz,t,.046)
    }
    let cars=0,police=0
    for(const c of sim.cars)if(c.occupied&&!c.taken){
      const d=Math.hypot(p.x-c.x,p.z-c.z)
      if(c.siren)police=Math.max(police,1/(1+d*.049))
      cars+=Math.min(1,c.speed*.08)/(1+d*d*.014)
    }
    const surf=Math.max(0,1-Math.max(0,game.world.shore(p.x,p.z))/48)
    const tractor=p.vehicle?.kind==='tractor'
    const rpm=tractor?28+v*2.6+Math.abs(p.accelerator)*12:p.mode==='boat'?44+v*3.6:37+Math.min(99,v*6.6-Math.floor(v/10)*38)+12*(p.accelerator||0)
    set(this.spray,game.wetness*(.048+Math.min(v,27)*.003),2350+v*25)
    set(this.tyres,(p.skid||0)*.24,860+Math.sin(t*34)*85+v*23)
    set(this.motor,p.vehicle?.105:0,rpm)
    set(this.motor2,tractor?.037:p.vehicle?.024:0,rpm*2+.4)
    set(this.wind,.024+v*.006+surf*(.14+.07*Math.sin(t*1.6)),580+v*32)
    set(this.road,.074+Math.min(.54,cars*.18),148+v*6)
    set(this.siren,police*.14,737+233*Math.sin(t*(sim.stars>2?8:3.7)))
    const horn=p.vehicle&&keys.has('KeyH')
    set(this.horn,horn?.073:0);set(this.horn2,horn?.084:0)
    if(!p.vehicle&&!game.jump)this.phase+=v*dt/(v<3?.74:1.24)
    const beat=this.phase%1
    set(this.step,p.vehicle||game.jump||v<.2?0:.48*Math.exp(-15*beat),320+beat*820)
    set(this.hit,game.crash*.84,150+game.crash*580)
  }
}
