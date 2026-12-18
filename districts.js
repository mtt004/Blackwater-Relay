import {carve} from './openings.js'
import {rescueService} from './rescueView.js'
import {cargoView} from './fleetView.js'
import {ferryService} from './ferry.js'
import {liftingBridge} from './liftBridge.js'
import {reflectable} from './reflection.js'
import * as T from 'three'
import {assembleBlock,partNames} from './blockGeometry.js'
import {stream} from './geometryStream.js'
import {tower} from './kingshaven.js'
import {bridge,embankment} from './bridges.js'
import {districtFinish} from './districtFinish.js'
import {registerFarms,windmills} from './farmstead.js'
import {terminal} from './freight.js'

const {hypot,floor,min,max}=Math
// Spatial batches, with a separate long-range level for upper silhouettes.
// Moving into the high-detail radius never removes the existing model until
// the replacement is ready. Limit fresh CPU construction during fast drives.
export function districts(scene,world,streets){
  const material=districtFinish(),batches=new Map()
  const register=(q,size,kind,generate)=>{
    const i=floor(q.x/size),j=floor(q.z/size),key=q.name&&world.places.some(p=>p.name===q.name)?'site/'+q.name:kind+'/'+i+'/'+j
    if(!batches.has(key))batches.set(key,{
      x:(i+.5)*size,z:(j+.5)*size,radius:size*.71,kind,key,lots:[],models:[],active:4,maxHeight:0
    })
    const block=batches.get(key)
    if(key.startsWith('site/')){
      block.door=world.entrances?.find(a=>a.place.name===q.name)
      block.x=q.x;block.z=q.z;block.radius=q.r||Math.hypot(q.width,q.depth)*.5
    }
    const name=partNames.get(generate)
    if(!name)throw Error('Missing scenery model for '+kind)
    block.lots.push({q,name})
    block.maxHeight=max(block.maxHeight,q.height||0)
  }
  let order=0
  registerFarms(world,register)
  const handling=terminal(scene,world,material,register)
  const fleet=cargoView(scene,material)
  const rescue=rescueService(scene,material)
  const ferry=ferryService(scene,material)
  const lift=liftingBridge(scene,streets,material)
  const blades=windmills(scene,world,material)
  for(const b of world.bridges)register({...b,base:0,height:66},208,'bridge',bridge)
  for(let i=0;i<8;i++){
    const start=-791+98*i,end=Math.min(-9,start+98)
    register({x:2620,z:(start+end)/2,start,end,height:18},170,'wall',embankment)
  }
  for(const b of world.city){
    if(b.signature)b.sign=24+order++
    register(b,116,'city',tower)
  }
  const code=(b,lod)=>b.key+'/'+lod
  function assemble(block,lod){
    const ready=stream.take(code(block,lod))
    const mesh=new T.Mesh(ready?ready[0][1]:assembleBlock(block.lots,lod),material)
    if(block.door&&lod<3)carve(mesh.geometry,block.door)
    reflectable(mesh,lod<2)
    mesh.name=block.kind+' · '+lod
    mesh.matrixAutoUpdate=false
    mesh.castShadow=mesh.receiveShadow=lod<3
    block.models[lod]=mesh
    return mesh
  }
  let lastSite=null,lastX=Infinity,lastZ=Infinity,preset,catchup=false
  const sets=[...batches.values()]
  function drop(b,lod){
    const mesh=b.models[lod]
    if(!mesh)return
    mesh.geometry.dispose()
    stream.cache(code(b,lod),[[0,mesh.geometry]])
    b.models[lod]=null
  }
  function desired(b,d,q,active){
    const outer=q.economy?(b.maxHeight>27?832:316):b.maxHeight>27?min(1890,max(1300,q.range*4)):q.range*1.58+273
    const detail=q.detail+b.radius*(q.economy?.59:.78)
    return d<detail+(active===0?14:0)?0:
      d<q.detail*1.96+b.radius+(active===1?22:0)?1:
      d<q.range*1.35+b.radius?2:d<outer+b.radius?3:4
  }
  function request(b,lod,rank){
    if(lod<4&&!b.models[lod])stream.request(code(b,lod),{block:b.lots,lod},rank)
  }
  function update(p,q,t,game){
    fleet(p,q,t,game.sim)
    ferry(p,q,game.sim.harbour.ferry)
    rescue(p,q,t,game.sim.harbour.cutter)
    lift(p,q,t,game.sim.harbour.bridge)
    blades(p,q,t)
    handling(p,q,t,game.sim.harbour)
    const distance=hypot(lastX-p.x,lastZ-p.z)
    const site=p.inside?.place.name
    if(lastSite===site&&distance<(q.economy?6.4:3.2)&&preset===q&&!catchup)return
    lastSite=site
    const instant=distance>154||!preset
    lastX=p.x;lastZ=p.z;preset=q;catchup=false
    const pending=[]
    for(const b of sets){
      const d=hypot(b.x-p.x,b.z-p.z)
      const next=b.door&&d<78?0:desired(b,d,q,b.active)
      if(next===b.active){
        if(next>0&&d<q.range*1.5+b.radius+50){
          const ahead=desired(b,d-34,q,b.active)
          if(ahead!==next)request(b,ahead,350+d)
        }
        continue
      }
      if(next===4){
        scene.remove(b.models[b.active]);b.active=4
        for(let k=0;k<4;k++)drop(b,k)
        b.models=[]
        continue
      }
      pending.push({b,next,d})
    }
    const start=performance.now()
    for(const {b,next,d} of pending.sort((a,b)=>a.d-b.d)){
      if(!instant&&!b.models[next]&&d>67){
        if(stream.worker&&!stream.ready.has(code(b,next))){
          request(b,next,d)
          catchup=true
          continue
        }
        if(performance.now()-start>1.54){catchup=true;break}
      }
      const replacement=b.models[next]||assemble(b,next)
      if(b.active!==4)scene.remove(b.models[b.active])
      scene.add(replacement)
      b.active=next
      if(next>1){
        for(let k=0;k<next-1;k++)drop(b,k)
      }
    }
  }
  update.prime=(p,q,priority)=>{
    for(const b of sets){
      const d=hypot(b.x-p.x,b.z-p.z)
      request(b,desired(b,d,q,b.active),priority+d+128)
    }
  }
  return update
}
