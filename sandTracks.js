import * as T from 'three'
import {terrainHeight} from './terrain.js'
import {canvasMap} from './streets.js'
import {shore} from './world.js'

const {PI,sin,cos,atan,hypot}=Math
const capacity=128

function sole(){
  return canvasMap(96,176,c=>{
    const cut=new Path2D('M20 41 Q18 14 45 14 Q78 12 75 46 L71 71 C66 94 85 109 74 143 Q58 171 35 157 Q13 144 19 108 Q27 83 24 62 Z')
    c.shadowColor='#391c0acf';c.shadowBlur=6;c.shadowOffsetY=4
    c.fillStyle='#78442eb9';c.fill(cut)
    c.shadowBlur=0;c.shadowOffsetY=0
    c.lineWidth=3.5;c.strokeStyle='#ebcf9366';c.stroke(cut)
    c.clip(cut)
    c.lineWidth=5;c.strokeStyle='#442311d2'
    for(let y=22;y<166;y+=12){
      c.beginPath();c.moveTo(16,y);c.lineTo(46,y+7);c.lineTo(78,y);c.stroke()
    }
    c.fillStyle='#46251c9b';c.fillRect(39,23,7,125)
  })
}

// One camera-visible batch with a fixed ring of past contacts. Each shoe
// makes one impression during the planted phase. The next wash clears it.
export function sandTracks(scene){
  const shape=new T.PlaneGeometry(.242,.409).rotateX(-PI/2)
  const alpha=new T.InstancedBufferAttribute(new Float32Array(capacity),1)
  shape.setAttribute('weight',alpha)
  const material=new T.MeshBasicMaterial({map:sole(),transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:T.DoubleSide,forceSinglePass:true})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float weight; varying float strength;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n strength=weight;')
    shader.fragmentShader='varying float strength;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>','#include <map_fragment>\n diffuseColor.a*=strength;')
  }
  const batch=new T.InstancedMesh(shape,material,capacity)
  batch.frustumCulled=false
  batch.visible=false
  batch.name='Footprints in sand'
  batch.layers.set(1)
  scene.add(batch)
  const stamp=new T.Object3D(),history=[]
  let last=new WeakMap(),cursor=0,session
  function touch(game,a,model,foot,side){
    if(a.z<120||Math.abs(a.speed)<.42||model.gait<.36||a.sit>.02)return
    const phase=(model.phase/(2*PI)+(side===1?0:.5))%1
    if(phase<.045||phase>.245)return
    const yaw=a.yaw+.055*side,s=sin(yaw),c=cos(yaw)
    const x=foot.x+.052*s,z=foot.z+.052*c
    const prev=last.get(a)
    if(prev&&(prev.side===side&&game.sim.time-prev.time<.42||hypot(x-prev.x,z-prev.z)<.235))return
    const beach=shore(x,z)
    if(beach<.14||beach>26.76||game.world.pier(x,z,.15)||game.world.pavedHeight(x,z)!==undefined)return
    const y=terrainHeight(x,z)
    if(foot.y-y>.24||Math.abs(game.world.height(x,z)-y)>.24)return
    const slope=(u,v)=>(terrainHeight(x+.16*u,z+.16*v)-terrainHeight(x-.16*u,z-.16*v))/.32
    stamp.position.set(x,y+.008,z)
    stamp.rotation.set(-atan(slope(s,c)),yaw,atan(slope(c,-s)),'YXZ')
    stamp.scale.set(side*model.scale.x,1,model.scale.z)
    stamp.updateMatrix()
    const entry=history[cursor]??={matrix:new T.Matrix4()}
    entry.matrix.copy(stamp.matrix)
    entry.x=x;entry.z=z;entry.time=game.sim.time
    entry.life=(beach<5?1.1+beach:24)*(1-.66*game.wetness)
    cursor=(cursor+1)%capacity
    last.set(a,{x,z,side,time:entry.time})
  }
  function begin(game){
    if(session!==game.sim.starter){
      session=game.sim.starter
      last=new WeakMap()
      history.length=cursor=0
    }
  }
  function draw(game){
    batch.count=0
    for(const mark of history){
      const age=game.sim.time-mark.time
      if(age>=mark.life||(game.p.x-mark.x)**2+(game.p.z-mark.z)**2>38**2)continue
      alpha.setX(batch.count,.39*(1-T.MathUtils.smoothstep(age,mark.life*.36,mark.life)))
      batch.setMatrixAt(batch.count++,mark.matrix)
    }
    batch.visible=batch.count>0
    if(batch.visible){
      alpha.needsUpdate=batch.instanceMatrix.needsUpdate=true
    }
  }
  return {begin,touch,draw}
}
