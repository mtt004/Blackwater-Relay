import * as T from 'three'
import {portico,expressLift} from './portico.js'
import {interiorMaterial,interiorShell,sides,colors} from './interiorKit.js'
import {furnishing} from './furnishing.js'
import {Masonry} from './districtMesh.js'

const {cos}=Math
const {teal,brass,plaster,white}=colors
function release({root,material}){
  root.removeFromParent()
  root.traverse(obj=>{
    obj.geometry?.dispose()
    obj.skeleton?.dispose()
    if(obj.material?.isMeshBasicMaterial){
      obj.material.map?.dispose()
      obj.material.dispose()
    }
  })
  material.uniforms.occlusion.value.dispose()
  material.dispose()
}
function gondola(){
  const m=new Masonry()
  m.box(0,-.17,0,2.177,.173,2.713,teal,-2,true)
  m.box(0,1.73,0,2.18,.112,2.752,plaster,-1,true)
  for(const s of sides){
    m.box(s*1.011,0,0,.109,.66,2.642,teal)
    m.box(0,0,s*1.282,2.127,.664,.112,teal)
    m.box(0,.71,s*1.282,2.127,.072,.117,brass,-2,true)
    m.box(s*1.011,.71,0,.117,.067,2.642,brass,-2,true)
    for(const k of sides)m.box(s*1.012,.053,k*1.281,.082,1.768,.087,white)
  }
  return new T.Mesh(m.finish(),new T.MeshStandardMaterial({vertexColors:true,roughness:.42,side:T.DoubleSide}))
}
function interior(door,life){
  const root=new T.Group(),m=new Masonry(),material=interiorMaterial(door)
  root.name=door.name
  root.position.set(door.x,door.y,door.z)
  root.rotation.y=door.yaw
  interiorShell(m,door,root)
  const animate=furnishing(root,m,door,material,life.record)
  const fit=new T.Mesh(m.finish(),material)
  fit.name=door.name+' · gallery'
  root.add(fit)
  const signature=door=>door.id===3?life.record.unveiled.join(','):door.id===9?Object.keys(life.record.photos).join(','):''
  const saved=signature(door)
  return {root,door,animate,material,stale:()=>saved!==signature(door)}
}
export function interiors(scene,game){
  const life=game.life
  const pod=gondola()
  scene.add(pod)
  const near=new Map()
  // Street, entrance and room share the same scene and depth buffer. Stream
  // the building before the stairs are reached, never on the threshold.
  return (p,t,game)=>{
    pod.visible=!!p.ride
    if(pod.visible){
      pod.position.set(p.x,p.y,p.z)
      pod.rotation.set(0,p.inside.yaw,.018*cos(p.ride.angle),'YXZ')
    }
    for(const door of life.doors){
      let batch=near.get(door)
      const d=(p.x-door.x)**2+(p.z-door.z)**2
      const active=p.inside===door
      const range=(game.sim.economy?62:93)+door.front
      if(!active&&d>(range+(batch?21:0))**2){
        if(batch){
          for(const item of Object.values(batch))if(item)release(item)
          near.delete(door)
        }
        continue
      }
      if(!batch){
        batch={entry:portico(door),lift:door.lift?expressLift(door):null}
        scene.add(batch.entry.root)
        if(batch.lift)scene.add(batch.lift.root)
        near.set(door,batch)
      }
      batch.entry.material.uniforms.day.value=game.daylight
      batch.lift?.update(p,game.daylight)
      if(batch.room?.stale()){release(batch.room);batch.room=null}
      // An upper room is out of sight from the pavement. Begin building it
      // with the lift at ground level, before it starts to move.
      if(!batch.room&&(!door.lift||active||p.y>door.y-49)){
        batch.room=interior(door,life)
        scene.add(batch.room.root)
      }
      if(batch.room){
        const room=batch.room
        room.root.visible=!door.lift||p.y>door.y-49
        if(room.root.visible){
          room.material.uniforms.day.value=game.daylight
          room.animate(t)
        }
      }
    }
  }
}
