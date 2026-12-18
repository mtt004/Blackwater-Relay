import {localPoint} from './marine.js'
import {publicDoors,insidePosition,roomStation,wheelRide} from './venues.js'
import {airfieldReserve} from './airfields.js'
import {fields,cropRegion} from './landuse.js'
import {diveSites,closestSite} from './diveSites.js'

const {max,min,abs,hypot,floor,round,PI,sin,cos}=Math
const gains={grain:7,flour:14,bread:25,olives:4,oil:22,glass:17}
export const goods={grain:'Grain',flour:'Flour',bread:'Bread',olives:'Olives',oil:'Olive oil',glass:'Sea glass'}
export const compounds=['standard','rain','trail','touring']
export const tyreNames={standard:'Road',rain:'Rain',trail:'All-terrain',touring:'Sport'}
export const costs={rain:55,trail:67,touring:93}
const custom=()=>({
  credits:22,elapsed:0,grain:0,flour:0,bread:0,olives:0,oil:0,glass:0,visited:[],charts:[0],
  finds:[],restored:[],unveiled:[],gear:[],tyres:['standard'],fitted:'standard',
  photos:{},cooldowns:{},production:{},deals:0,rides:0,harvest:0,cut:[],sales:{}
})
function within(poly,x,z){
  let inside=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [u,v]=poly[i],[a,b]=poly[j]
    if((v>z)!==(b>z)&&x<(a-u)*(z-v)/(b-v)+u)inside=!inside
  }
  return inside
}
export function fieldAt(x,z){
  if(!cropRegion(x,z)||airfieldReserve(x,z,6))return
  return fields().find(a=>abs(x-a.x)<192&&abs(z-a.z)<162&&within(a.points,x,z))
}
export const cellKey=(x,z)=>floor(x/3.5)*10000+floor(z/3.5)
const where=(p,q)=>hypot(p.x-q.x,p.z-q.z)
const timeLeft=(d,key)=>max(0,Math.ceil((d.cooldowns[key]||0)-d.elapsed))

// All transactions and equipment belong to free roam. There are no required
// objectives. A player who only sails or races can still use the workshop.
export class IslandLife{
  constructor(game){
    this.g=game
    this.doors=game.world.entrances=publicDoors(game.world)
    this.record=custom()
    this.changed=0
    this.clock=0
    this.g.world.cutRows=new Map()
    this.g.world.cutRevision=0
  }
  load(tour){
    this.tour=tour
    const d=this.record=Object.assign(custom(),tour.record.island)
    for(const [k,v] of Object.entries(custom())){
      if(Array.isArray(v)?!Array.isArray(d[k]):typeof v==='number'?!Number.isFinite(d[k])||d[k]<0:!d[k]||typeof d[k]!==typeof v||Array.isArray(d[k]))d[k]=v
    }
    for(const [key,batch] of Object.entries(d.production)){
      if(!['oil','flour','bread'].includes(key)||!batch||!Number.isFinite(batch.finish)||!Number.isInteger(batch.count)||batch.count<1||batch.count>4)delete d.production[key]
    }
    for(const key of Object.keys(d.photos)){
      const photo=d.photos[key]
      if(![0,1,9,10].includes(Number(key))||typeof photo?.url!=='string'||!photo.url.startsWith('data:image/jpeg;base64,'))delete d.photos[key]
    }
    for(const bucket of [d.sales,d.cooldowns])for(const key in bucket)if(!Number.isFinite(bucket[key]))delete bucket[key]
    d.visited=d.visited.filter(id=>Number.isInteger(id)&&this.doors[id])
    for(const key of ['charts','finds','unveiled','restored'])d[key]=d[key].filter(id=>Number.isInteger(id)&&diveSites[id])
    if(!d.charts.includes(0))d.charts.unshift(0)
    if(!compounds.includes(d.fitted))d.fitted='standard'
    this.g.sim.starter.tyres=d.fitted
    tour.record.island=d
    for(const pair of d.cut)if(Array.isArray(pair)&&pair[1]>d.elapsed)this.g.world.cutRows.set(pair[0],pair[1])
    this.g.world.cutRevision++
  }
  keep(message){
    this.changed++
    this.record.cut=Array.from(this.g.world.cutRows)
    this.tour?.save()
    if(message)this.g.toast(message,4.65)
  }
  earn(credits,message){
    this.record.credits+=credits
    this.keep(message+'    ·    +'+credits+' cr')
  }
  chart(site){
    if(site&&!this.record.charts.includes(site.id))this.record.charts.push(site.id)
  }
  shellReady(site){return !timeLeft(this.record,'glass'+site.id)}
  shell(site){
    const d=this.record
    d.glass++;d.cooldowns['glass'+site.id]=d.elapsed+192
    this.keep('Sea glass  ·  Trade at Mercato delle Erbe or Sterling Customs')
  }
  get special(){return ['flour','bread','oil','glass','grain'][floor(this.record.elapsed/128)%5]}
  price(item,port=false){
    const d=this.record
    const premium=this.special===item?1.61:1
    const demand=port?(1.01+this.g.sim.harbour.dockedCount*.108):1
    const saturation=max(.72,1-(d.sales[item]||0)*.031)
    return round(gains[item]*premium*demand*saturation)
  }
  sell(k,port=false){
    const d=this.record,p=this.g.p
    const a=p.inside
    if(!Object.prototype.hasOwnProperty.call(gains,k)||k==='olives'||!d[k]||a?.id!==(port?13:6)||roomStation(a,p)?.id!==(port?'right':'left'))return false
    const n=min(d[k],port?6:3),amount=this.price(k,port)*n
    d[k]-=n;d.deals++
    d.sales[k]=(d.sales[k]||0)+n
    this.earn(amount,(port?'Exported ':'Sold ')+goods[k].toLowerCase())
    return true
  }
  offer(port=false){
    const d=this.record
    const eligible=Object.keys(goods).filter(k=>d[k]>0&&k!=='olives')
    const k=eligible[0]
    if(!k)return ['View exchange prices',()=>this.g.openJournal?.('trade')]
    if(eligible.length>1)return ['Choose produce to '+(port?'export':'sell'),()=>this.g.openJournal?.('trade')]
    const n=min(d[k],port?6:3),amount=this.price(k,port)*n
    return ['Sell '+n+' × '+goods[k]+'   ·   '+amount+' cr',()=>this.sell(k,port)]
  }
  make(input,output,name,wait){
    const d=this.record,g=this.g,work=d.production[output]
    if(work){
      const left=Math.ceil(work.finish-d.elapsed)
      if(left>0)return [name+'   ·   '+left+' s',()=>g.toast('The batch keeps working while you explore. J tracks production.')]
      return ['Collect '+work.count+' × '+goods[output],()=>{
        d[output]+=work.count;delete d.production[output]
        this.keep(goods[output]+' ready   ·   '+(output==='flour'?'Use the abbey oven or sell at market':'Trade at the market, Customs or Meridian'))
      }]
    }
    const count=min(d[input],4)
    if(!count){
      const supplier={grain:12,flour:11,olives:6}[input]
      return ['Route to '+goods[input].toLowerCase()+' supplier',()=>this.route(supplier)]
    }
    return [name+'   ·   '+count+' × '+goods[input],()=>{
      d[input]-=count
      const duration=wait+count*(output==='bread'?2.4:1.62)
      d.production[output]={finish:d.elapsed+duration,count}
      this.keep('Batch started  ·  Collect '+goods[output].toLowerCase()+' here in '+Math.ceil(duration)+' s')
    }]
  }
  supply(key,count,price,cooldown){
    const d=this.record,n=timeLeft(d,key)
    return [n?'Restocking in '+n+' s':(price?'Buy ':'Pick up ')+count+' × '+goods[key]+(price?'   ·   '+price+' cr':''),()=>{
      if(n)return this.g.toast('The next batch is due in '+n+' seconds')
      if(d.credits<price)return this.g.toast('Collect free olives from Molino Rosso or sell at a counter')
      if(d[key]+count>12)return this.g.toast('Store full  ·  Use or sell some '+goods[key].toLowerCase())
      d[key]+=count;d.credits-=price;d.cooldowns[key]=d.elapsed+cooldown
      this.keep(goods[key]+' × '+count+'  ·  '+(key==='grain'?'Process at Alder Mill':'Extract oil at Molino Rosso'))
    }]
  }
  bearings(ids){
    const d=this.record,a=ids.find(i=>!d.charts.includes(i))
    const site=diveSites[a??ids.find(i=>!d.finds.includes(i))??ids[0]]
    return [(a==null?'Locate ':'Chart ')+site.name,()=>{
      this.chart(site)
      this.pinDive(site)
      this.keep()
    }]
  }
  cross(door){
    const g=this.g,p=g.p,d=this.record
    const {u,v}=localPoint(door,p)
    if(!p.inside){
      if(v>door.outer||v<door.front-.58||abs(u)>door.half-.311)return
      p.inside=door
      p.lobby=!!door.lift
      p.wading=0
      if(this.tour?.pinKind==='venue'&&this.tour.pin===door.entry)this.tour.cancel()
    }else if(v>door.outer&&(!door.lift||p.lobby)){
      p.inside=null;p.lobby=false
      return
    }
    // Crossing the middle of the car starts travel. The two trigger lines
    // are separated, so standing still after the doors open never reverses it.
    if(door.lift&&(p.lobby?v<door.edge+1.54:v>door.edge+2.1)){
      p.elevator={up:p.lobby,time:0,duration:2.18+door.lift*.021,fraction:p.lobby?0:1,closed:0}
      g.vx=g.vz=g.jump=g.vy=0
      return
    }
    if(!p.lobby&&v<door.edge-.42&&!d.visited.includes(door.id)){
      d.visited.push(door.id)
      this.keep(door.name+'   ·   Added to your journal   ·   J')
    }
  }
  liftStep(dt){
    const p=this.g.p,a=p.elevator
    a.time+=dt
    const travel=Math.min(1,Math.max(0,(a.time-.55)/a.duration))
    const smooth=travel*travel*(3-2*travel)
    a.fraction=a.up?smooth:1-smooth
    a.closed=Math.max(0,Math.min(1,a.time/.5,(a.duration+1.1-a.time)/.5))
    if(a.time>=a.duration+1.1){
      p.lobby=!a.up;p.elevator=null
    }
  }
  route(id){
    const a=this.doors[id],g=this.g
    this.tour?.waypoint(a.entry,'venue',a.place.name)
    g.toast(a.place.name+'   ·   Follow the blue line to the public entrance',3.42)
  }
  returnTo(id){
    const a=this.doors[id],g=this.g
    if(!this.record.visited.includes(id)||g.sim.stars||!a)return false
    this.tour?.cancel()
    g.reset(a.entry)
    g.toast(a.place.name+'   ·   Walk through the entrance')
    return true
  }
  pinDive(site){
    if(!this.record.charts.includes(site.id))return
    this.tour?.waypoint(site,'dive',site.name)
    this.g.toast(site.wreck+'   ·   '+site.pier+'  /  '+round(-site.y)+' m deep   ·   Marked on M')
  }
  tractor(){
    const g=this.g
    return g.sim.tractors.filter(t=>!t.hydro?.stalled&&!t.taken).sort((a,b)=>where(g.p,a)-where(g.p,b))[0]
  }
  fieldRoute(){
    const {world:w,p}=this.g
    const machine=p.vehicle?.kind==='tractor'?p:this.tractor()||p
    const plots=fields().filter(f=>f.type===1||f.type===7).sort((a,b)=>where(a,machine)-where(b,machine))
    for(const f of plots)for(let r=0;r<42;r+=9)for(let a=0;a<6.2;a+=PI/3){
      const x=f.x+r*cos(a),z=f.z+r*sin(a)
      const n=w.nearest(x,z)
      if(n.road&&n.dist<n.road.width*.5+10||w.solid(x,z,4.2)||w.obstacle?.(x,z,3.45)||fieldAt(x,z)!==f)continue
      if(w.cutRows.has(cellKey(x,z)))continue
      return {x,z,plot:f,label:f.type===1?'Wheat field':'Barley field'}
    }
  }
  findTractor(){
    const t=this.tractor()
    if(!t)return this.g.toast('No available tractor. Return to the title to reset the farm fleet.')
    this.tour?.waypoint(t,'tractor','Tractor')
    this.g.toast('Drive over fresh wheat or barley   ·   J for field directions')
  }
  findField(){
    const f=this.fieldRoute()
    if(!f)return this.g.toast('No ripe plots nearby')
    this.tour?.waypoint(f,'field',f.label)
    this.g.toast(f.label+'   ·   Keep the tractor below 37 km/h to harvest')
  }
  fit(key){
    const {g,record:d}=this
    if(!compounds.includes(key)||g.p.inside?.id!==4||roomStation(g.p.inside,g.p)?.id!=='left')return false
    const cost=d.tyres.includes(key)||key==='standard'?0:costs[key]
    if(d.credits<cost)return false
    d.credits-=cost;d.fitted=key
    if(!d.tyres.includes(key))d.tyres.push(key)
    g.sim.starter.tyres=key
    this.keep(tyreNames[key]+' tyres fitted to your car   ·   G to return to it')
    return true
  }
  nearestDoor(p){
    for(const a of this.doors)if(abs(a.entry.x-p.x)<5.2&&abs(a.entry.z-p.z)<5.2&&where(p,a.entry)<5.2)return a
  }
  scope(door){
    const g=this.g,p=g.p
    p.scope={old:g.firstPerson,angle:door.yaw}
    g.camYaw=door.yaw;g.pitch=.169;g.firstPerson=true
    g.toast('Drag to frame the view   ·   Wheel to zoom   ·   E take photo   ·   X leave',5)
  }
  endView(){
    const g=this.g,p=g.p
    if(p.ride){
      const door=p.ride.door
      p.ride=null
      Object.assign(p,insidePosition(door,0,door.depth*.5-2.22))
      g.firstPerson=!!this.rideView;g.camYaw=p.yaw
    }
    if(p.scope){g.firstPerson=p.scope.old;p.scope=null;g.camYaw=p.inside.yaw+PI}
    g.pitch=.096;g.message=''
  }
  ring(id){
    const seq=id===5?[329.63,392,440,493.88,392,329.63,293.66,261.63]:[659.26,523.25,587.33,392,392,587.33,659.26,523.25]
    const i=this.note=(this.note??-1)+1
    this.chime={frequency:seq[i%seq.length],stage:i%8,venue:id}
    this.g.toast('Bell '+(i%8+1)+'   ·   '+round(this.chime.frequency)+' Hz',1.18)
  }
  station(door,right){
    const g=this.g,d=this.record,id=door.id
    const info=()=>g.openJournal?.('places')
    switch(id){
      case 0:
        if(right)return ['Read the pier chart',()=>{const [_,reveal]=this.bearings([1,0]);reveal()}]
        return ['Board a gondola',()=>{
          const t=g.sim.time,pod=round((-PI*.5-t*.106)*10/PI)
          const p=g.p
          this.rideView=g.firstPerson
          p.ride={pod,door,start:t}
          p.speed=0;g.camYaw=door.yaw;g.pitch=.21
          g.firstPerson=true
          wheelRide(p,t)
          g.toast('One turn   ·   Drag to look   ·   E photo   ·   X return to pavilion',5)
        }]
      case 1:return right?this.bearings([0,1,2]):['Use the telescope',()=>this.scope(door)]
      case 2:return right?this.supply('olives',2,0,136):this.make('olives','oil','Press olives',5)
      case 3:{
        if(right)return this.bearings([0,2,4,1,3])
        const ready=d.restored.filter(i=>!d.unveiled.includes(i))
        return ready.length?['Open new exhibition',()=>{
          d.unveiled.push(...ready)
          this.earn(ready.length*38,'Exhibited '+d.unveiled.length+' of 5 recovered objects')
        }]:['View the collection',()=>g.openJournal?.('sea')]
      }
      case 4:{
        if(right)return ['Drive the Salt circuit',()=>{
          if(!this.tour?.start(this.tour.routes[0]))g.toast('The starting area is occupied')
        }]
        return ['Choose tyres   ·   '+tyreNames[d.fitted]+' fitted',()=>g.openJournal?.('garage')]
      }
      case 5:return right?['Sound the abbey bells',()=>this.ring(id)]:this.make('flour','bread','Bake bread',7)
      case 6:return right?this.supply('olives',4,14,18):this.offer()
      case 7:{
        if(right)return this.bearings([3,4,0])
        const key=!d.gear.includes('fins')?'fins':'air'
        const price=key==='fins'?36:78
        if(d.gear.includes(key))return ['View dive equipment',()=>g.openJournal?.('sea')]
        return ['Buy '+(key==='fins'?'swim fins':'air tank')+'   ·   '+price+' cr',()=>{
          if(d.credits<price)return g.toast('Trade goods or restore finds to earn more credits')
          d.credits-=price;d.gear.push(key)
          this.keep(key==='fins'?'Fins fitted  ·  Swim 32% faster':'Air tank fitted  ·  Dive for up to 78 seconds')
        }]
      }
      case 8:return right?['Ring the tower chimes',()=>this.ring(id)]:['Turn the clock forward',()=>{
        const sky=g.turnClock?.()||'Cycle'
        this.ring(id)
        g.toast('Island light  ·  '+sky+'   ·   Use the clock again to cycle',3)
      }]
      case 9:return right?['Browse photo archive',()=>g.openJournal?.('photos')]:['View from Atlas Tower',()=>this.scope(door)]
      case 10:{
        if(right)return ['Open the balcony view',()=>this.scope(door)]
        const n=min(4,d.oil,d.bread)
        if(!n)return ['View the kitchen order',()=>g.toast('Bread and olive oil   ·   78 cr per pair   ·   J for suppliers',5)]
        return ['Serve '+n+' bread and oil   ·   '+n*78+' cr',()=>{
          d.oil-=n;d.bread-=n;d.deals++
          this.earn(78*n,'Kitchen stocked')
        }]
      }
      case 11:return right?['Find Vale Granary',()=>this.route(12)]:this.make('grain','flour','Mill flour',4)
      case 12:return right?['Find the nearest tractor',()=>{
        this.findTractor()
      }]:this.supply('grain',2,0,112)
      case 13:{
        if(right)return this.offer(true)
        const item=d.finds.find(i=>!d.restored.includes(i))
        if(item===undefined)return this.bearings([4,3,0,2,1])
        return ['Restore '+diveSites[item].relic,()=>{
          d.restored.push(item)
          this.earn(47,diveSites[item].relic+'   ·   Ready for exhibition at Forte Stella')
        }]
      }
      default:return ['Explore the island',info]
    }
  }
  action(){
    const g=this.g,p=g.p
    if(p.mode!=='foot'||p.deck||p.swim||p.metro)return
    if(p.scope||p.ride)return {title:'Take a photo',run:()=>{
      if(p.ride&&sin(p.ride.angle)<-.36)return g.toast('Wait for the gondola to clear the platform')
      this.photo=p.inside
      if(!g.capture)return this.savePhoto('')
      g.capture()
    }}
    if(p.inside){
      const site=roomStation(p.inside,p)
      if(!site)return
      const [title,run]=this.station(p.inside,site.id==='right')
      return {title,run}
    }
  }
  savePhoto(url){
    const door=this.photo
    if(!door)return
    const d=this.record,id=door.id
    const previous=Object.prototype.hasOwnProperty.call(d.photos,id)
    d.photos[id]={url,hour:this.g.daylight,wet:this.g.wetness}
    this.photo=null
    if(previous)this.keep('Replaced print in the Atlas gallery')
    else this.earn(19,'New print   ·   '+door.place.name)
  }
  harvest(dt){
    const g=this.g,{p,world:w}=g,d=this.record
    const plot=p.offroad&&fieldAt(p.x,p.z)
    p.field=plot||null
    if(!plot||![1,7].includes(plot.type)||p.vehicle?.kind!=='tractor'||p.speed<.74||p.speed>10.4||p.vehicle.hydro)return
    const x=p.x-2.83*sin(p.yaw),z=p.z-2.83*cos(p.yaw)
    const n=w.nearest(x,z)
    if(n.road&&n.dist<n.road.width*.5+6.4||w.solid(x,z,1.34))return
    const key=cellKey(x,z)
    if(w.cutRows.has(key))return
    w.cutRows.set(key,d.elapsed+295)
    w.cutRevision++
    d.harvest++
    if(d.harvest%8===0){
      d.grain=min(d.grain+1,24)
      this.keep('Harvested grain   ·   '+d.grain+' sacks in store   ·   Mill at Alder Mill')
    }
  }
  step(dt){
    const g=this.g,p=g.p,d=this.record,last=d.elapsed
    if(p.elevator)this.liftStep(dt)
    d.elapsed+=dt
    if(floor(d.elapsed/128)!==floor(last/128))d.sales={}
    if(p.ride){
      wheelRide(p,g.sim.time)
      if(g.sim.time-p.ride.start>=2*PI/.106){
        this.endView();d.rides++
        this.keep('Back at the pavilion   ·   E to ride again')
      }
    }
    if(p.vehicle?.kind==='tractor')this.harvest(dt)
    else p.field=null
    if(floor(d.elapsed)===floor(last))return
    for(const [key,value] of g.world.cutRows)if(value<d.elapsed){
      g.world.cutRows.delete(key)
      g.world.cutRevision++
    }
    for(const [product,batch] of Object.entries(d.production)){
      if(!batch.done&&batch.finish<=d.elapsed){
        batch.done=true
        this.keep(goods[product]+' ready for collection  ·  J to locate the workshop')
      }
    }
    if((p.swim||p.mode==='boat')){
      const site=closestSite(p,24)
      if(site&&!d.charts.includes(site.id)){
        this.chart(site)
        this.keep('Dive site discovered  ·  '+site.name+'   ·   Follow the buoy line')
      }
    }
    if(this.tour&&floor(d.elapsed)%30===0)this.keep()
  }
  hint(){
    const p=this.g.p
    if(p.scope||p.ride)return 'E photo   ·   X return   ·   Drag to look'
    if(p.elevator)return (p.elevator.up?'Ascending to '+p.inside.name:'Returning to street')+'   ·   '+round(p.inside.lift*p.elevator.fraction)+' m'
    if(p.lobby)return 'Walk into the lift for '+p.inside.name+'   ·   Walk outside for the street'
    if(p.inside)return '1   '+p.inside.left+'    /    2   '+p.inside.right+'    ·    E at a counter'
    if(p.mode==='foot'&&!p.deck){
      const door=this.nearestDoor(p)
      if(door)return door.place.name+'   ·   Walk in'
    }
    if(p.vehicle?.kind==='tractor'&&p.field&&[1,7].includes(p.field.type))return 'Harvest   ·   '+(this.record.harvest%8)+' / 8 strips   ·   Drive under 37 km/h'
    return ''
  }
}
