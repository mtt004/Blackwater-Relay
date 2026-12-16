import * as T from 'three'
import {publicDoors} from './venues.js'
import {interiorMaterial,interiorShell,sign,sides,colors} from './interiorKit.js'
import {furnishing} from './furnishing.js'
import {Masonry} from './districtMesh.js'

const {abs,PI,hypot,sin,cos}=Math
const {teal,brass,iron,walnut,oak,plaster,red,white}=colors
function entry(place,mat){
  const m=new Masonry(),root=new T.Group()
  const y=place.threshold.y
  root.position.set(place.threshold.x,y,place.threshold.z)
  root.rotation.y=place.yaw
  const tint=place.id===4||place.id===12?red:teal
  m.box(0,-.34,-.749,3.16,3.67,1.926,tint,1,true)
  for(const k of sides){
    m.box(k*1.55,-.48,-.663,.34,3.871,2.17,plaster,2)
    m.box(k*1.55,-.48,-.663,.41,.977,2.24,iron,3)
    m.box(k*1.55,2.87,-.663,.51,.263,2.26,brass,3)
    m.box(k*.665,0,.215,1.277,2.514,.078,walnut,1)
    m.box(k*.665,.215,.264,1.072,.617,.051,oak,1)
    m.box(k*.665,.954,.261,1.091,1.382,.044,0x285566)
    for(const h of [1.37,1.836])m.box(k*.665,h,.31,1.161,.039,.047,brass,3)
    m.box(k*.665,.942,.302,.044,1.454,.058,brass,3)
    m.beam([k*.16,.978,.368],[k*.16,1.319,.368],.03,brass,3,9,true)
  }
  m.box(0,3.292,-.453,3.783,.148,2.979,tint,1,true)
  m.box(0,3.276,1.032,3.786,.126,.113,brass,3,true)
  m.box(0,-.674,.394,3.536,.759,.898,plaster)
  const object=new T.Mesh(m.finish(),mat)
  root.add(object)
  const light=new T.Mesh(new T.BoxGeometry(3.331,.051,.097),new T.MeshBasicMaterial({color:0xffdd87}))
  light.position.set(0,3.244,.866)
  root.add(light)
  sign(root,place.place.name,0,2.881,.234,2.883,.627,0,tint,'Public entrance')
  root.name='Public entrance · '+place.place.name
  root.visible=false
  return root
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
  const release=()=>{
    root.traverse(obj=>{
      obj.geometry?.dispose()
      obj.skeleton?.dispose()
      if(obj.material?.isMeshBasicMaterial&&obj.material.map?.isTexture&&obj.parent===root){
        obj.material.map.dispose()
        obj.material.dispose()
      }
    })
    material.uniforms.occlusion.value.dispose()
    material.dispose()
  }
  const signature=door=>door.id===3?life.record.restored.join(','):door.id===9?Object.keys(life.record.photos).join(','):''
  const saved=signature(door)
  return {root,door,animate,material,release,stale:()=>saved!==signature(door)}
}
export function interiors(scene,game){
  const life=game.life
  // Street props are registered by the view. Recheck approaches after their
  // colliders exist, then keep these same destinations for visits and GPS.
  life.doors=publicDoors(game.world)
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.653})
  const entrances=life.doors.map(q=>{
    const root=entry(q,mat);scene.add(root);return root
  })
  const pod=gondola()
  scene.add(pod)
  let current
  return (p,t,game)=>{
    const door=p.inside
    for(let i=0;i<entrances.length;i++){
      const obj=entrances[i],a=life.doors[i].entry
      obj.visible=!door&&abs(a.x-p.x)<137&&abs(a.z-p.z)<137
    }
    pod.visible=!!p.ride
    if(pod.visible){
      pod.position.set(p.x,p.y,p.z);pod.rotation.set(0,door.yaw,.018*cos(p.ride.angle),'YXZ')
    }
    if(current&&(current.door!==door||current.stale())){
      scene.remove(current.root)
      current.release()
      current=null
    }
    if(!door)return
    if(!current){current=interior(door,life);scene.add(current.root)}
    current.root.visible=!p.ride&&!p.scope
    if(current.root.visible){
      current.material.uniforms.day.value=game.daylight
      current.animate(t)
    }
  }
}
