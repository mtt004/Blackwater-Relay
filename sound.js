import {profile} from './vehicleSpecs.js'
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
    this.traction=source('sine',83);this.railSlip=noise(459)
    this.doorChime=source('sine',746);this.liftWheel=source('triangle',73)
    this.prop=source('triangle',71);this.prop2=source('sine',73);this.exhaust=noise(490)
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
    const travel=game.transport,rail=travel?.railState,plane=travel?.plane
    const outdoors=(1-.93*(travel?.shelter||0))*(plane?.035:p.inside?.26:1)
    const attenuation=(a,d)=>outdoors/(1+((p.x-a.x)**2+(p.z-a.z)**2)/(d*d))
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
    // Track noise depends on actual bogie speed and curvature. Wheel joints
    // repeat by track distance. Motors run up in pitch under tractive load.
    let train=rail?.train||null,distance=train?0:Infinity
    if(!train&&rail?.stage==='platform'&&!rail.lift){
      for(const q of travel.rail.byLine.get(rail.line)){
        const gap=Math.abs(q.s-rail.stop.s)
        if(gap<distance){distance=gap;train=q}
      }
    }
    const speed=train?.speed||0,ratio=Math.min(1,speed/34)
    const pass=train?Math.min(1,18/Math.max(12,distance)):0
    const load=Math.min(1,Math.abs(train?.effort||0)/143000)
    const joints=train?Math.exp(-Math.abs(Math.sin(train.s*Math.PI/18))*13):0
    const warning=train&&train.dwell>1.28&&train.dwell<3.15
    const chime=warning?.105*pass*Math.exp(-9*(train.dwell%.51)):0
    set(this.traction,pass*ratio*(.018+load*.088),52+speed*8.3)
    set(this.railSlip,pass*(.028+ratio*(.195+joints*.15)),170+speed*12+Math.min(1,train?.brake||0)*250*ratio)
    set(this.doorChime,chime,train&&train.dwell<2.04?782:989)
    const moving=rail?.lift&&rail.lift.age>.51&&rail.lift.age<rail.lift.time-.51
    set(this.liftWheel,moving?.042:0,65+Math.sin(t*.54)*1.5)
    let enginePlane=plane,range=Infinity
    if(!plane&&travel&&!rail)for(const q of travel.aviation.planes){
      if(!q.active)continue
      const d=Math.hypot(q.x-p.x,q.z-p.z,q.y-p.y)
      if(d<range){enginePlane=q;range=d}
    }
    const rpmProp=enginePlane?.rpm||0
    const propLevel=(plane?(travel.airView?.74:1):outdoors/(1+(range/45)**2))*rpmProp
    set(this.prop,propLevel*.125,44+64*rpmProp)
    set(this.prop2,propLevel*.109,43.8+65.3*rpmProp)
    set(this.exhaust,propLevel*(.115+.128*rpmProp),292+rpmProp*484)
    const surf=Math.max(0,1-Math.max(0,game.world.shore(p.x,p.z))/48)
    const tractor=p.vehicle?.kind==='tractor'
    const spec=p.mode==='car'?profile(p.vehicle):null
    const electric=spec?.bodyType==='electric'
    const revs=p.dynamics?.rpm||spec?.trans.idle||0
    const rpm=spec?electric?104+revs*.066:Math.max(24,revs*(spec.bodyType==='wedge'?4:2)/60):44+v*3.6
    const running=p.vehicle&&!p.vehicle.hydro?.stalled
    set(this.spray,outdoors*game.wetness*(.048+Math.min(v,27)*.003),2350+v*25)
    set(this.tyres,(p.skid||0)*.24,860+Math.sin(t*34)*85+v*23)
    set(this.motor,running?(electric?.018*Math.min(1,v*.42):.075+.04*Math.abs(p.accelerator)):0,rpm)
    set(this.motor2,running&&!electric?(tractor?.037:.024):0,rpm*2+.4)
    set(this.wind,outdoors*(.024+v*.006+surf*(.14+.07*Math.sin(t*1.6)))+(plane?Math.min(.15,plane.ias*.00158):0),580+v*19)
    set(this.road,outdoors*(.074+Math.min(.54,cars*.18)),148+v*6)
    set(this.siren,outdoors*police*.14,737+233*Math.sin(t*(sim.stars>2?8:3.7)))
    const horn=p.vehicle&&keys.has('KeyH')
    set(this.horn,horn?.073:0);set(this.horn2,horn?.084:0)
    if(!p.vehicle&&!game.jump&&p.mode==='foot')this.phase+=v*dt/(v<3?.74:1.24)
    const beat=this.phase%1
    set(this.step,p.mode!=='foot'||game.jump||v<.2?0:.48*Math.exp(-15*beat),(rail?520:320)+beat*820)
    set(this.hit,game.crash*.84,150+game.crash*580)
  }
}
