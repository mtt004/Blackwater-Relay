import {dist,turn} from './play.js'
import {clamp} from './world.js'

export function clockTime(s){
  const ticks=Math.round(s*100)
  return Math.floor(ticks/6000)+':'+(ticks%6000/100).toFixed(2).padStart(5,'0')
}
export const meters=d=>d>999?(d/1000).toFixed(2)+' km':Math.round(d)+' m'
function pointAt(points,i){
  const a=points[i],b=points[Math.min(i+1,points.length-1)]
  return {x:a.x,z:a.z,yaw:Math.atan2(b.x-a.x,b.z-a.z)}
}
function itineraries(w){
  const specs=[
    ['Salt circuit','Tight apexes  ·  loop',['depot','pits','jetty','canal','south','depot']],
    ['Falco climb','Five hairpins  ·  uphill',['fork','summit','cairn']],
    ['Wine country','Fast sweepers  ·  loop',['cellar','olive','abbey','vines','terrace','cellar']],
    ['Riviera run','Coast road  ·  traffic',[5,4,3,2,1,0,'esplanade','lagoon','hotel','piazza','wheel']],
    ['Down from the pass','Mountain descent',['summit','lake','falls','forester','toll',30,31,35]],
    ['Two bridges','Avenues and embankments',['oxford','exchange','mint','liberty','flatiron','central','sutton','needle','beacon','lion','crescent','crown','oxford']],
    ['Alder Vale','Orchards and hill roads',['windmill','pool','hay','ale','beck','moor','rowan','chalkhill','windmill']],
    ['Seaport run','Waterfront and freight yards',['quayWest','reefer','gantry','navy','eastGate','anchor','worksEast','freight','stacks','quayWest']],
    ['City approach','From Porto to the towers',['quay','elm','ash','cross','duke','oxford','exchange','mint','liberty','flatiron','hall']]
  ]
  return specs.map(([name,info,keys])=>{
    const nodes=keys.map(k=>w.ids[k]??k)
    const path=[]
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i]
      const road=w.roads.find(r=>r.a===a&&r.b===b||r.b===a&&r.a===b)
      const pts=road.a===a?road.points:[...road.points].reverse()
      if(path.length)path.pop()
      path.push(...pts)
    }
    const circuit=nodes[0]===nodes[nodes.length-1]
    if(circuit)path.push(...path.slice(1,9))
    const gates=[]
    let length=0,last=0
    for(let i=0;i<path.length;i++){
      if(i)length+=dist(path[i-1],path[i])
      if(i===0||length-last>=65||i===path.length-1){
        const g=pointAt(path,i)
        if(i===path.length-1){
          g.yaw=pointAt(path,i-1).yaw
          if(length-last<25)gates.pop()
        }
        gates.push({...g,i,d:length})
        last=length
      }
    }
    return {name,info,path,gates,length}
  })
}

// Attach start and destination to both ends of their nearest road. Using the
// actual road points also keeps the navigation line on switchbacks.
export function directions(world,start,end){
  const locate=p=>{
    let best=Infinity,result
    for(const road of world.roads){
      for(let i=0;i<road.points.length;i++){
        const q=road.points[i],d=(p.x-q.x)**2+(p.z-q.z)**2
        if(d<best){best=d;result={road,i,q}}
      }
    }
    return result
  }
  const a=locate(start),b=locate(end)
  const span=(pts,i,j)=>i<j?pts.slice(i,j+1):pts.slice(j,i+1).reverse()
  if(a.road===b.road)return [start,...span(a.road.points,a.i,b.i),end]
  const costs=world.nodes.map(()=>Infinity),paths=[],done=new Set()
  for(const id of [a.road.a,a.road.b]){
    costs[id]=id===a.road.a?a.q.d:a.road.length-a.q.d
    paths[id]=span(a.road.points,a.i,id===a.road.a?0:a.road.points.length-1)
  }
  while(done.size<costs.length){
    let next=-1,d=Infinity
    for(let i=0;i<costs.length;i++)if(!done.has(i)&&costs[i]<d){d=costs[i];next=i}
    if(next<0)break
    done.add(next)
    for(const r of world.roads){
      if(r.a!==next&&r.b!==next)continue
      const other=r.a===next?r.b:r.a
      if(d+r.length>=costs[other])continue
      costs[other]=d+r.length
      paths[other]=paths[next].concat(r.a===next?r.points:[...r.points].reverse())
    }
  }
  const {road:r,q,i}=b
  const id=costs[r.a]+q.d<=costs[r.b]+r.length-q.d?r.a:r.b
  return [start,...paths[id],...span(r.points,id===r.a?0:r.points.length-1,i),end]
}

export class Roam{
  constructor(game,storage){
    this.game=game
    this.storage=storage;this.unsaved=!storage
    this.routes=itineraries(game.world)
    this.record={best:{},places:[],drift:0,close:0}
    try{
      const saved=JSON.parse(storage?.getItem('lucente-roam-v2')||'null')
      if(saved&&typeof saved==='object'&&!Array.isArray(saved)){
        if(Array.isArray(saved.places))this.record.places=saved.places.filter(name=>game.world.places.some(p=>p.name===name))
        for(const key of ['drift','close'])if(Number.isFinite(saved[key])&&saved[key]>=0)this.record[key]=saved[key]
        if(saved.island&&typeof saved.island==='object')this.record.island=saved.island
        for(const r of this.routes){
          const entry=saved.best?.[r.name]
          if(entry&&Number.isFinite(entry.time)&&entry.time>0&&Array.isArray(entry.samples)&&
            entry.samples.every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)))this.record.best[r.name]=entry
        }
      }
    }catch{this.unsaved=true}
    game.life?.load(this)
    this.cancel()
  }
  save(){
    try{
      this.storage?.setItem('lucente-roam-v2',JSON.stringify(this.record))
      this.unsaved=!this.storage
    }catch{this.unsaved=true}
  }
  cancel(){
    this.run=null;this.pin=null;this.pinKind='';this.pinLabel='';this.line=[];this.ghost=null;this.target=null
    this.drift=0;this.combo=0;this.passed=new WeakSet();this.lastScan=-1
  }
  waypoint(pos,kind='location',label='Waypoint'){
    this.cancel()
    this.pin=pos
    this.pinKind=kind
    this.pinLabel=label
    this.navigate()
  }
  navigate(){
    const {world,p}=this.game
    const start=p.inside?.entry||{x:p.x,z:p.z}
    const direct=p.swim||p.deck||p.mode==='boat'||dist(start,this.pin)<38
    if(direct)this.line=[start,this.pin]
    else if(this.pinKind==='dive'){
      const dock=world.docks[this.pin.dock]
      this.line=directions(world,start,{x:dock.x,z:dock.z-19})
      this.line.push(dock,this.pin)
    }else this.line=directions(world,start,this.pin)
    this.distance=0
    for(let i=1;i<this.line.length;i++)this.distance+=dist(this.line[i-1],this.line[i])
    this.target=this.pin
  }
  start(route,free=false){
    const g=this.game,{sim,world,p}=g
    if(sim.stars)return false
    const car=sim.starter
    // Keep both axles beyond the marked crossing, including skew junctions
    // where the distance from the node to the zebra can exceed 15 m.
    const start=route.path[0],road=world.roads.find(r=>r.points[0]===start||r.points[r.points.length-1]===start)
    const beyond=road&&!road.rural?Math.max(16,road.crossings[road.points[0]===start?0:1]+7.2):15
    const first=route.path.findIndex(v=>dist(v,start)>beyond)
    let spot
    for(let i=first;i<first+10;i++){
      const a=pointAt(route.path,i)
      a.x-=Math.cos(a.yaw)*2;a.z+=Math.sin(a.yaw)*2
      if(!world.blocked(a.x,a.z,1.3)&&!world.obstacle?.(a.x,a.z,1.15)&&
        !sim.cars.some(c=>c!==car&&dist(c,a)<5)&&!sim.people.some(c=>dist(c,a)<3)){spot=a;break}
    }
    if(!spot)return false
    g.reset(spot)
    g.adrift?.delete(car)
    Object.assign(car,spot,{parked:true,hydro:null,impact:null,damage:0,hit:0,steer:0,speed:0,slip:0,spin:0})
    g.use()
    if(p.vehicle!==car)return false
    p.autoHold=true
    this.cancel()
    if(free){
      g.toast('Free roam   ·   E to get out',2.5)
      return true
    }
    this.run={route,index:1,start:null,elapsed:0,samples:[],prev:this.record.best[route.name]}
    this.line=route.path
    this.target=route.gates[1]
    g.toast('Accelerate to start   ·   T to leave the run',4)
    return true
  }
  advance(dt){
    const g=this.game,{p,sim,world}=g,t=sim.time,r=this.run
    if(!p.metro&&p.mode!=='plane'&&(t-this.lastScan>.4||t<this.lastScan)){
      this.lastScan=t
      for(const place of world.places){
        if(dist(p,place)<59&&!this.record.places.includes(place.name)){
          this.record.places.push(place.name);this.save()
          if(!r&&!sim.stars)g.toast(place.name+'   ·   '+this.record.places.length+' / '+world.places.length+' discovered',3.2)
        }
      }
      if(this.pin){
        const reach=this.pinKind==='venue'?3.95:this.pinKind==='dive'?5:this.pinKind==='tractor'?4.3:14
        if(!p.inside&&dist(p,this.pin)<reach){
          const notice=this.pinKind==='venue'?'Entrance   ·   Walk straight in':this.pinKind==='dive'?'Dive marker   ·   X to dive':'Destination reached'
          this.cancel();g.toast(notice)
        }
        else this.navigate()
      }
    }
    if(p.mode!=='car'){
      if(r){this.cancel();g.toast('Run ended')}
      this.drift=this.combo=0
      return
    }
    if(p.hit>.06){this.combo=0;this.drift=0}
    if(p.skid>.38&&Math.abs(p.slip)>2&&p.speed>6){
      this.drift+=Math.hypot(p.slip,p.speed)*dt
      this.lastSlide=t
    }else if(this.drift&&t-this.lastSlide>1){
      if(this.drift>this.record.drift){this.record.drift=this.drift;this.save()}
      if(!r&&this.drift>8)g.toast('Slide  ·  '+meters(this.drift)+'    /    Best '+meters(this.record.drift))
      this.drift=0
    }
    if(t-this.lastPass>7)this.combo=0
    if(p.speed>12&&p.hit<.01)for(const c of sim.cars){
      if(c.taken||c.parked||this.passed.has(c)||dist(p,c)>3.25)continue
      const dx=c.x-p.x,dz=c.z-p.z
      if(Math.abs(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))<.55&&dist(p,c)>2.15&&
          p.speed-c.speed*Math.cos(c.yaw-p.yaw)>6){
        this.passed.add(c);this.lastPass=t;this.combo++
        if(this.combo>this.record.close){this.record.close=this.combo;this.save()}
      }
    }
    if(!r)return
    if(r.start===null){
      if(Math.abs(p.speed)<.85)return
      r.start=t;g.message=''
    }
    r.elapsed=t-r.start
    if(r.elapsed>=r.samples.length*.2&&r.samples.length<2400)
      r.samples.push([+p.x.toFixed(2),+p.z.toFixed(2),+p.yaw.toFixed(3)])
    if(r.prev?.samples){
      const i=Math.floor(r.elapsed*5),f=r.elapsed*5-i,a=r.prev.samples[i],b=r.prev.samples[i+1]
      this.ghost=a&&b?{x:a[0]+f*(b[0]-a[0]),z:a[1]+f*(b[1]-a[1]),yaw:a[2]+f*turn(b[2],a[2])}:null
    }
    if(dist(p,this.target)>11)return
    if(++r.index>=r.route.gates.length){
      const best=!r.prev||r.elapsed<r.prev.time
      if(best){this.record.best[r.route.name]={time:r.elapsed,samples:r.samples};this.save()}
      const finish=(best?'New best':'Finish')+'   ·   '+r.route.name+'   '+clockTime(r.elapsed)
      if(best&&g.life)g.life.earn(r.prev?14:33,finish)
      else g.toast(finish,7)
      this.cancel()
    }else{
      this.target=r.route.gates[r.index]
      this.line=r.route.path.slice(r.route.gates[r.index-1].i)
    }
  }
}
