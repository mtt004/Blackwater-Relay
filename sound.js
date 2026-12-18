import {liftSite} from './harbour.js'
export class Sound{
  start(){
    if(this.disabled)return
    try{
      if(!this.ctx)this.setup()
      if(this.ctx?.state==='suspended')this.ctx.resume().catch(e=>this.silent(e))
    }catch(e){this.silent(e)}
  }
  silent(e){
    this.disabled=true
    const ctx=this.ctx
    this.ctx=null
    try{ctx?.close().catch(()=>{})}catch{}
    console.warn('Playing without sound.',e.message)
  }
  setup(){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
    if(typeof Audio!=='function'){this.disabled=true;return}
    const ctx=this.ctx=new Audio()
    this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination)
    const source=(type,freq)=>{
      const o=ctx.createOscillator(),g=ctx.createGain()
      o.type=type;o.frequency.value=freq;g.gain.value=0;o.connect(g).connect(this.master);o.start()
      return {pitch:o.frequency,level:g.gain}
    }
    const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),samples=b.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    const noise=(freq)=>{
      const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
      s.loop=true;s.buffer=b;f.frequency.value=freq;g.gain.value=0
      s.connect(f).connect(g).connect(this.master);s.start(0,Math.random()*1.9)
      return {pitch:f.frequency,level:g.gain}
    }
    this.shipHorn=source('triangle',119);this.shipHorn2=source('sine',176.5)
    this.ferry=noise(124);this.bell=source('sine',994);this.bell2=source('sine',1489)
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
    const {bridge,ferry}=sim.harbour
    const attenuation=(a,d)=>1/(1+((p.x-a.x)**2+(p.z-a.z)**2)/(d*d))
    const bell=(bridge.phase==='warning'||bridge.phase==='securing')?
      .085*attenuation(liftSite,95)*Math.exp(-7*(bridge.elapsed%.63)):0
    set(this.bell,bell)
    set(this.bell2,bell*.68)
    const sounding=p.mode==='ship'&&keys.has('KeyH')
    const cutter=sim.harbour.cutter
    const cutterHorn=cutter.docked&&cutter.wait<4.78&&cutter.wait>3.547||sim.harbour.request===cutter&&bridge.phase==='open'&&bridge.elapsed<1.14
    const engine=attenuation(ferry,82),blast=(ferry.landing&&ferry.wait<3.16&&ferry.wait>1.94)||
      (bridge.phase==='open'&&bridge.elapsed<1.33)
    set(this.shipHorn,sounding?.28:cutterHorn?.188*attenuation(cutter,112):blast?.216*engine:0)
    set(this.shipHorn2,sounding?.147:cutterHorn?.111*attenuation(cutter,112):blast?.113*engine:0)
    set(this.ferry,(p.deck?.cargo||p.deck?.cutter) ? .1+Math.abs(p.deck.speed)*.025:engine*(.122+ferry.speed*.073),p.deck?85+Math.abs(p.deck.speed)*7:94+ferry.speed*13)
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
