import {displaceAircraft} from './airWater.js'
import * as T from 'three'
import {SolidPose} from './wetGeometry.js'
import {createActor,animateActor} from './actors.js'
import {vesselSkin} from './marine.js'
import {floorAt} from './contact.js'
import {waveHeight,rho} from './ocean.js'
const {abs,min,max,sin,cos}=Math

// Physics geometry lives independently of the current LOD, camera, render
// rate and visibility. The same sample path also accepts arbitrary Scene
// meshes, instances and user-supplied collision geometry.
function solidMesh(data){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(data,3))
  return new T.Mesh(geometry)
}
const shipModels=new Map()
function vesselModel(a){
  const id=[a.width,a.depth].join('/')
  if(!shipModels.has(id))shipModels.set(id,solidMesh(vesselSkin(a)))
  return shipModels.get(id)
}
const restLevels=new Map()
export function hullBalance(body){
  const key=body.kind+'/'+body.mass
  if(restLevels.has(key))return restLevels.get(key)
  const actor=createActor(body.kind,body.seed)
  actor.updateMatrixWorld(true)
  const mesh=actor.children[0],pose=new SolidPose().read(mesh,mesh.matrixWorld,0)
  let low=-pose.length,high=pose.length
  for(let i=0;i<18;i++){
    const middle=.5*(low+high)
    if(pose.volume(middle)*rho<body.mass)low=middle
    else high=middle
  }
  const y=-.5*(low+high)
  let V=0,bow=0,beam=0,area=0,lower=Infinity
  const points=[]
  for(const p of pose.parts){
    const D=p.columns
    for(let i=0;i<D.length;i+=5){
      const x=D[i],z=D[i+1],a=D[i+2],b=D[i+3],A=D[i+4]
      lower=min(lower,a)
      const dV=max(0,min(b,-y)-a)*A
      V+=dV;bow+=dV*z;beam+=dV*x
      if(a< -y&&b> -y){area+=A;points.push({x,z,A})}
    }
  }
  bow/=V;beam/=V
  let pitch=0,roll=0
  for(const p of points){
    pitch+=p.A*(p.z-bow)**2
    roll+=p.A*(p.x-beam)**2
  }
  const result={y,bow,beam,pitch,roll,area,draft:-lower-y}
  restLevels.set(key,result)
  return result
}
export function floatingPose(a,t,rain,water){
  const s=sin(a.yaw),c=cos(a.yaw)
  const wave=(dx,dz)=>waveHeight(a.x+dx,a.z+dz,t,rain,water)
  const state=a.mooring??={}
  const fore=wave(s*1.6,c*1.6),aft=wave(-s*1.6,-c*1.6)
  const left=wave(-c,s),right=wave(c,-s)
  state.y=(a.balance??=hullBalance(a)).y+(fore+aft+left+right)*.227
  state.pitch=(aft-fore)/3.2
  state.roll=(right-left)*.46
  return state
}

export class WaterBodies{
  constructor(world){
    this.world=world;this.extra=new Set()
    this.models=new WeakMap();this.state=new WeakMap()
    this.observed=new WeakMap()
    this.detail=[];this.broad=[]
    this.bounds=new T.Sphere()
    this.matrix=new T.Matrix4();this.temp=new T.Matrix4()
    this.seen=new Set()
  }
  add(root){this.extra.add(root);return root}
  remove(root){this.extra.delete(root)}
  reaction(key){const s=this.state.get(key);return s?.last===this.time?s:undefined}
  sample(key,mesh,matrix,fill=1){
    if(this.seen.has(key))return
    this.seen.add(key)
    let body=this.state.get(key)
    if(!body){body=new SolidPose();this.state.set(key,body)}
    body.read(mesh,matrix,this.time)
    body.fill=fill
    const list=body.length>17?this.broad:this.detail
    list.push(body)
    return body
  }
  // All dynamic city entities are already represented by either a solid
  // mesh or a rig. The adapter supplies their canonical world transforms
  // without drawing hidden characters or needing a second render pass.
  entity(a,game,dt){
    const {p,world,sim}=game
    if(!a||this.seen.has(a))return
    const distance=max(abs(a.x-p.x),abs(a.z-p.z))
    if(distance>this.range)return
    if(!a.hydro&&!a.afloat&&world.shore(a.x,a.z)>4.8)return
    const h=a.afloat&&!a.occupied?floatingPose(a,sim.time,game.wetness,sim.water):a.hydro??(a===p?undefined:a.air)
    const y=h?.y??(a===p?game.ground(p)+game.jump:a.y??floorAt(world,a.x,a.z).y)
    if(y>1.42||y< -6)return
    let model=this.models.get(a)
    if(!model){
      model=a.collider||createActor(a.kind,a.seed)
      this.models.set(a,model)
    }
    model.position.set(a.x,y,a.z)
    model.rotation.set((h?.pitch||0)+(a.dive||0),a.yaw||0,(h?.roll||0)+(a.lean||0),'YXZ')
    if(model.rig)animateActor(model,dt,sim.time,a.speed||0,a.steer||0,a.siren,a.braking,
      a===p.vehicle?'player':a.occupied,a===p?game.jump:0,a)
    model.updateMatrixWorld(true)
    const mesh=model.isMesh?model:model.children[0]
    const body=this.sample(a,mesh,mesh.matrixWorld,h?.sealed??1)
    if(body)body.actuator=h?.actuator||null
  }
  // Make transforms available even between two display frames. Stationary
  // city batches are already represented in bathymetry. Track moving scene
  // nodes automatically, including new meshes with no game entity at all.
  inspect(root,explicit,parentChanged=false){
    if(!root.visible||root.userData.waterSolid===false)return
    if(root.matrixAutoUpdate)root.updateMatrix()
    if(root.matrixWorldNeedsUpdate||parentChanged){
      if(root.parent)root.matrixWorld.multiplyMatrices(root.parent.matrixWorld,root.matrix)
      else root.matrixWorld.copy(root.matrix)
      root.matrixWorldNeedsUpdate=false
      parentChanged=true
    }
    if(root.isMesh&&root.geometry?.attributes.position&&root.material?.depthWrite!==false){
      const map=root.geometry
      if(!map.boundingSphere)map.computeBoundingSphere()
      const sphere=map.boundingSphere
      if(sphere&&sphere.radius>0){
        if(root.isInstancedMesh){
          if(root.userData.waterInstances||explicit||root.count<128){
            let keys=this.observed.get(root)
            if(!keys){keys=[];this.observed.set(root,keys)}
            for(let i=0;i<root.count;i++){
              const key=root.userData.waterInstances?.[i]??(keys[i]??={})
              root.getMatrixAt(i,this.temp);this.matrix.multiplyMatrices(root.matrixWorld,this.temp)
              this.testMesh(key,root,this.matrix,sphere,explicit)
            }
          }
        }else this.testMesh(root,root,root.matrixWorld,sphere,explicit)
      }
    }
    for(const node of root.children)if(!node.isBone)this.inspect(node,explicit,parentChanged)
  }
  testMesh(key,mesh,matrix,sphere,explicit){
    const b=this.bounds.copy(sphere).applyMatrix4(matrix),r=b.radius,c=b.center
    const range=r>9?125:this.range
    if(c.y-r>1.8||c.y+r< -5||abs(c.x-this.x)>range+r||abs(c.z-this.z)>range+r)return
    const observed=this.observed.get(key)
    if(!explicit&&this.world.cityScene&&!mesh.userData.waterSolid&&!mesh.isSkinnedMesh){
      if(!observed){
        this.observed.set(key,matrix.clone())
        return
      }
      if(!this.state.has(key)&&observed.equals(matrix))return
    }
    if(mesh.isSkinnedMesh)mesh.updateWorldMatrix(true,true)
    if(observed&&!this.state.has(key))this.state.set(key,new SolidPose().read(mesh,observed,this.time-this.dt))
    this.sample(key,mesh,matrix)
    if(!mesh.layers.isEnabled(7))mesh.layers.enable(7)
  }
  collect(game,dt){
    const {sim,p}=game
    this.x=p.x;this.z=p.z;this.time=sim.time;this.dt=dt
    this.range=sim.economy?15:24
    this.detail.length=this.broad.length=0
    this.seen.clear()
    for(const q of sim.harbour?.vessels||[]){
      if(max(abs(q.x-p.x),abs(q.z-p.z))>132+q.depth*.5)continue
      const model=vesselModel(q)
      model.position.set(q.x,q.heave||0,q.z)
      model.rotation.set(q.pitch||0,q.yaw,q.roll||0,'YXZ')
      model.updateMatrix()
      this.sample(q,model,model.matrix)
    }
    const close=this.world.shore?.(p.x,p.z)??-1
    if(close<this.range+8){
      displaceAircraft(this,game.transport?.aviation)
      if(p.kind&&p.mode!=='plane'&&!p.vehicle&&!p.deck&&!p.inside)this.entity(p,game,dt)
      for(const list of [game.boats,sim.cars,sim.people,game.adrift])if(list)
        for(const a of list)this.entity(a,game,dt)
    }
    const scene=this.world.waterScene
    if(scene&&(close<148||!this.world.cityScene))this.inspect(scene,!this.world.cityScene)
    for(const root of this.extra)this.inspect(root,true)
    return this
  }
}
