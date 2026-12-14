import * as T from 'three'
import {Model,TAU} from './actorModel.js'
import {stature,shades,distant} from './actorPeople.js'
import {advanceStride} from './actors.js'

// Beyond the full skeleton range, keep the moving figure, skin, hair and
// wardrobe. The entire visible crowd shares one vertex buffer and draw.
const capacity=256
const roles=['cloth','denim','skin','hair','shoe']
export function crowdGeometry(){
  const m=new Model(true),limbs=[]
  distant(m,3,index=>{
    while(limbs.length<m.positions.length/3)limbs.push(index)
  })
  const {geometry,slots}=m.bake()
  const zone=new Float32Array(limbs.length*2)
  for(const [key,indices] of slots)for(const i of indices){
    zone[2*i]=limbs[i]
    zone[2*i+1]=roles.indexOf(key)
  }
  geometry.setAttribute('region',new T.BufferAttribute(zone,2))
  return geometry
}
const pose=`
  attribute vec2 region;
  attribute vec4 stride;
  attribute vec3 coat,trousers,complexion,locks,boots;
`
const motion=`
  float side=sign(region.x);
  float gait=stride.z;
  float run=stride.w;
  float sw=side*stride.x;
  float stepLift=max(.0,-side*stride.y);
  float bob=.032*(stride.y*stride.y-stride.x*stride.x)-.036*gait;
  if(abs(region.x)==1.){
    float ankle=1.-clamp((position.y-.11)/.775,0.,1.);
    float knee=1.-abs(2.*ankle-1.);
    transformed.z+=ankle*(sw*(.374+run*.071)-stepLift*(.04+.18*run))+
                   knee*stepLift*(.147+.26*run);
    transformed.y+=ankle*stepLift*(.092+.247*run)+(1.-ankle)*bob;
  }else if(abs(region.x)==2.){
    float reach=max(0.,1.4-position.y);
    float swing=-sw*(.45+.28*run)+.134;
    transformed.z+=reach*swing+max(.0,reach-.32)*(.25+.68*run);
    transformed.y+=bob+reach*swing*swing*.44+.41*run*max(.0,reach-.32);
    transformed.x+=reach*side*(.038+.055*run);
  }else{
    transformed.y+=bob;
    transformed.z+=max(0.,position.y-.87)*(.047+.12*run)*gait;
    transformed.x+=stride.y*.026;
  }
`
export function distantCrowd(scene){
  const geo=crowdGeometry()
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  const col=new T.Color(),transform=new T.Object3D()
  const slots=['coat','trousers','complexion','locks','boots'].map(name=>{
    const data=new T.InstancedBufferAttribute(new Uint8Array(capacity*3),3,true)
    geo.setAttribute(name,data)
    return data
  })
  const stride=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  geo.setAttribute('stride',stride)
  mat.onBeforeCompile=s=>{
    s.vertexShader=pose+s.vertexShader
      .replace('#include <color_vertex>',`#include <color_vertex>
        vec3 pigment=region.y<.5?coat:region.y<1.5?trousers:region.y<2.5?complexion:region.y<3.5?locks:boots;
        vColor.rgb*=pigment;`)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+motion)
  }
  const batch=new T.InstancedMesh(geo,mat,capacity)
  batch.layers.set(2)
  batch.name='Distant walkers'
  batch.frustumCulled=false
  batch.visible=false
  scene.add(batch)
  const buffers=[batch.instanceMatrix,stride,...slots]
  for(const b of buffers)b.setUsage(T.DynamicDrawUsage)
  function begin(){batch.count=0}
  function add(a,entry,y,dt){
    if(batch.count>=capacity)return false
    const i=batch.count++,seed=Math.abs(Math.trunc(a.seed))||0
    const scale=stature(transform.scale,a.kind,seed)
    if(!entry.palette){
      const colors=shades(a.kind,seed)
      entry.palette=roles.map(key=>col.set(colors[key]).clone())
      entry.phase=a.kind==='ped'?seed*2.393%TAU:0
      entry.gait=0
    }
    if(entry.near&&entry[0]){
      entry.phase=entry[0].phase
      entry.gait=entry[0].gait
    }
    const run=advanceStride(entry,dt,a.speed,scale.y)
    const {phase,gait}=entry
    stride.setXYZW(i,Math.cos(phase)*gait,Math.sin(phase)*gait,gait,run)
    for(let j=0;j<roles.length;j++){
      const c=entry.palette[j]
      slots[j].setXYZ(i,c.r,c.g,c.b)
    }
    transform.position.set(a.x,y,a.z)
    transform.rotation.set(0,a.yaw,0)
    transform.updateMatrix()
    batch.setMatrixAt(i,transform.matrix)
    return true
  }
  function finish(){
    batch.visible=batch.count>0
    if(batch.visible)for(const b of buffers){
      b.clearUpdateRanges()
      b.addUpdateRange(0,batch.count*b.itemSize)
      b.needsUpdate=true
    }
  }
  return {begin,add,finish}
}
