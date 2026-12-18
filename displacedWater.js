import {SurfaceGrid} from './surfaceGrid.js'
import {WaterImpacts} from './waterImpacts.js'
import {WaterBodies,hullBalance} from './waterBodies.js'
import {beginContacts,couple} from './fluidContact.js'
import {seabed,current} from './ocean.js'
import {bounds} from './world.js'
import {terrainStep} from './terrain.js'
const {min,max,abs,floor}=Math

// Use the same two triangles as the seabed shader. Read the existing packed
// chart while playing and the terrain directly in headless simulations.
function bed(world,x,z){
  const image=world.waterChart?.map.image
  const u=(x-bounds.left)/terrainStep,v=(z-bounds.top)/terrainStep
  if(!image||u<0||v<0||u>=image.width-1||v>=image.height-1)return seabed(x,z)
  const i=floor(u),j=floor(v),dx=u-i,dz=v-j,stride=image.width*4
  const k=(j*image.width+i)*4+2,d=image.data
  const r=256*d[k+4]+d[k+5],b=256*d[k+stride]+d[k+stride+1]
  const h=dx+dz<1?(256*d[k]+d[k+1])*(1-dx-dz)+r*dx+b*dz:
    (256*d[k+stride+4]+d[k+stride+5])*(dx+dz-1)+r*(1-dz)+b*(1-dx)
  return h<1?-12:h/6553.5-5
}
export class DisplacedWater{
  constructor(world){
    this.bed=(x,z)=>bed(world,x,z)
    this.flow={}
    this.impacts=new WaterImpacts()
    this.bodies=new WaterBodies(world)
    this.elapsed=0
    this.detail=this.broad=null
    this.until=this.shippingUntil=-1
  }
  height(x,z){
    return this.gridHeight(x,z)+this.impacts.height(x,z)
  }
  gridHeight(x,z){
    return (this.detail?.sample(x,z)||0)+(this.broad?.sample(x,z)||0)
  }
  velocity(x,z,out,depth=0){
    this.detail?.velocity(x,z,out,depth)
    this.broad?.velocity(x,z,out,depth)
    return out
  }
  grid(key,n,dx,depth,x,z){
    const old=this[key]
    if(old&&old.n===n&&old.dx===dx)return old
    const next=this[key]=new SurfaceGrid(n,dx,depth,this.bed,{friction:key==='broad'?.245:.49})
    next.center(x,z)
    // Keep existing waves when boarding a boat or changing graphics quality.
    if(old)for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
      const k=j*n+i
      if(!next.depth[k])continue
      const X=next.x+i*dx,Z=next.z+j*dx
      next.height[k]=old.sample(X,Z)
      next.qx[k]=old.sample(X,Z,old.qx)
      next.qz[k]=old.sample(X,Z,old.qz)
      next.foam[k]=old.sample(X,Z,old.foam)
      next.previous[k]=-1
    }
    return next
  }
  balance(body){return body.balance??=hullBalance(body)}
  add(mesh){return this.bodies.add(mesh)}
  remove(mesh){this.bodies.remove(mesh)}
  reaction(key){return this.bodies.reaction(key)}
  updateGrid(key,list,n,dx,depth,x,z,dt,flow,t,rain){
    const grid=this.grid(key,n,dx,depth,x,z)
    grid.begin(x,z)
    beginContacts(grid,this,t,rain)
    for(const solid of list)couple(grid,solid,dt,flow,solid.fill)
    grid.solve(dt,flow.x,flow.z)
  }
  step(game,elapsed){
    const {sim,p}=game,t=sim.time,eco=sim.economy
    this.elapsed+=elapsed
    if(this.elapsed<1/30-.00001)return
    const dt=this.elapsed
    this.elapsed=0
    const {detail,broad}=this.bodies.collect(game,dt)
    if(detail.length)this.until=t+10
    if(broad.length)this.shippingUntil=t+13
    if(t>this.until)this.detail=null
    if(t>this.shippingUntil)this.broad=null
    const a=this.impacts,wet=game.wetness||0
    if(t>this.until&&t>this.shippingUntil&&
      !a.waves.length&&!a.drops.length&&!a.showers.length&&a.send<.001&&
      !(wet>.025&&p.y<8&&game.world.shore(p.x,p.z)<7))return
    const flow=current(p.x,p.z,t,wet,this.flow)
    // Ranges depend on the physical size of the moving surfaces. A unit
    // body in any orientation is coupled the same way wherever it appears.
    const D=max(0,...detail.map(o=>o.length))
    const moving=detail.reduce((a,b)=>!a||a.velocity.lengthSq()<b.velocity.lengthSq()?b:a,null)
    const large=D>3||(!D&&this.detail?.maxDepth>2)
    const offset=moving&&moving.center.distanceToSquared({x:p.x,y:moving.center.y,z:p.z})<36?.42:0
    const x=p.x-max(-7,min(7,(moving?.velocity.x||0)*offset))
    const z=p.z-max(-7,min(7,(moving?.velocity.z||0)*offset))
    a.step(game,this,dt,flow,x,z,D)
    if(t<=this.until){
      this.updateGrid('detail',detail,eco?60:132,large?(eco?.55:.354):(eco?.394:.238),
        large?4.1:1.88,x,z,dt,flow,t,wet)
    }
    if(t<=this.shippingUntil){
      this.updateGrid('broad',broad,eco?56:104,eco?4.45:2.44,16,p.x,p.z,dt,flow,t,wet)
    }
    a.breakers(this,wet,eco)
  }
}
