// Dimensions shared by the meshes and by the swept collision tests.
// An elevated deck, its handrail and its foundations are separate objects.
import {bridges,bridgeY,crossing,riverX,halfChannel,quayDeck,berths} from './east.js'
import {dockAt,landingY,terminals,station} from './marine.js'
const {abs,sin,cos,max,min,PI,hypot}=Math
export const liftAngle=1.278,railOffset=12.13
export const pierHalf=3.1,postOffset=2.94,postSpacing=6,firstPost=-26
export const gateOffset=7.467,armHinge=1.251,walkArm=4.57,roadArm=7.415
const lift=bridges.find(b=>b.lift)
const sides=[-1,1]
const clamp=(v,a,b)=>max(a,min(b,v))
export const railSections=[]
for(const b of bridges){
  const segment=(lo,hi,n,leaf)=>{
    for(const side of sides)for(let j=0;j<n;j++){
      const from=lo+(hi-lo)*j/n,to=lo+(hi-lo)*(j+1)/n
      const lamp=!leaf&&j%4===0&&(!b.lift||abs(abs(from)-b.gate)>5)
      railSections.push({b,side,from,to,leaf,lamp,id:railSections.length})
    }
  }
  if(b.lift){
    segment(-b.deck,-b.hinge,24,0);segment(b.hinge,b.deck,24,0)
    segment(-b.hinge,0,9,-1);segment(0,b.hinge,9,1)
  }else segment(-b.deck,b.deck,64,0)
}

// Match the actual runs along the curved embankment, with gaps where a
// ferry landing, the naval jetty or a bridge meets the bank.
export const banks=[]
const byRiver=new Map()
for(let block=0;block<8;block++){
  const start=-791+98*block,end=min(-9,start+98)
  const run={start,end,x:riverX((start+end)/2),z:(start+end)/2,deck:144,quay:true,panels:[]}
  banks.push(run)
  for(const side of sides)for(let u=start;u<end;u+=3.5){
    const v=min(end,u+3.5),middle=(u+v)/2
    const x0=riverX(u)+side*halfChannel(u),x1=riverX(v)+side*halfChannel(v)
    if(crossing(x0,middle,1.89)||side<0&&terminals.some(d=>abs(d.z-middle)<3.87)||
      side>0&&abs(station.z-middle)<3.94)continue
    const length=hypot(v-u,x1-x0)
    const nx=-side*(v-u)/length,nz=side*(x1-x0)/length
    const panel={b:run,x0,x1,from:u,to:v,nx,nz,length,side,lamp:(u-start)%14===0,
      id:railSections.length+block*100+run.panels.length}
    run.panels.push(panel)
    for(let i=Math.floor((u-3)/8);i<=Math.floor((v+3)/8);i++){
      if(!byRiver.has(i))byRiver.set(i,[])
      byRiver.get(i).push(panel)
    }
  }
}
function quayRail(x,z,r,state,y){
  if(x<2370||x>2860||z< -795||z> -5)return
  for(const a of byRiver.get(Math.floor(z/8))||[]){
    if(abs(a.x0-x)>r+4||state?.broken?.has(a.id))continue
    const along=clamp((x-a.x0)*a.side*a.nz-(z-a.from)*a.side*a.nx,0,a.length)
    const dx=x-a.x0-along*a.side*a.nz,dz=z-a.from+along*a.side*a.nx
    if(dx*dx+dz*dz>(r+.067)**2)continue
    const top=quayDeck(x-dx,z-dz,0)??0
    if(y===undefined||y>=top-.51&&y<=top+1.15)return a
  }
}
export function coping(x,z){
  if(x<3380||x>3970||z< -87||z>172)return
  for(const b of berths){
    const dx=abs(x-b.x)-b.w,dz=b.head-z
    if(max(dx,dz)>=-.08&&max(dx,dz)<=6)return 2.384
  }
}

// Invert the bascule transform in liftBridge.js. Sampling the flat road
// through an open span would leave a second, invisible deck in mid-air.
export function spanHeight(b,x,state){
  const u=abs(x-b.x)
  if(!b.lift||u>=b.hinge||!state?.lift)return bridgeY(b,x)
  const a=state.lift*liftAngle,c=cos(a),s=sin(a)
  const base=bridgeY(b,b.x+b.hinge),dx=b.hinge-u
  let r=dx/c,h=0
  for(let i=0;i<4;i++){
    h=bridgeY(b,b.x+b.hinge-r)-base
    r=(dx+s*h)/c
  }
  return r>b.hinge+.006?undefined:base+r*s+h*c
}
export function overpass(w,x,z,state){
  const b=crossing(x,z)
  if(b&&abs(z-b.z)<=railOffset+.06&&abs(x-b.x)<=b.deck)return spanHeight(b,x,state)
  const cap=coping(x,z)
  if(cap!==undefined)return cap
  const pier=w.pier?.(x,z)
  if(pier)return w.height(x,z)
  const landing=dockAt(x,z)
  if(landing)return landingY(landing,x)
}
// Each falling arm is a finite rotating beam, not a blocked rectangle
// across the whole bridge. Pedestrians can still leave along the pavement.
export function gateContact(state,x,z,r,y,height=1.76){
  if(!state?.gates||abs(abs(x-lift.x)-lift.gate)>r+.32||abs(z-lift.z)>12.3+r)return false
  const side=x<lift.x?-1:1,ax=lift.x+side*lift.gate
  const base=bridgeY(lift,ax),a=(1-state.gates)*PI*.484
  y??=base
  for(const s of sides)for(const foot of [false,true]){
    if(abs(x-ax-(foot?.146:-.146))>r+.071)continue
    const run=(z-lift.z-s*gateOffset)*(foot?s:-s)
    const len=foot?walkArm:roadArm
    if(run< -r||run>len*cos(a)+r)continue
    const reach=min(len,max(0,run-r)/cos(a))
    const lo=base+armHinge+reach*sin(a)
    const hi=base+armHinge+min(len,(run+r)/cos(a))*sin(a)
    if(y<hi+.126&&y+height>lo-.126)return true
  }
  return false
}
export function railing(x,z,r,state,y){
  const river=quayRail(x,z,r,state,y)
  if(river)return river
  if(x<2420||x>2810||z< -570||z> -130)return
  for(const b of bridges){
    const u=x-b.x,v=z-b.z
    if(abs(abs(v)-railOffset)>r+.086||abs(u)>b.deck+r)continue
    const top=spanHeight(b,x,state)
    if(top===undefined||y!==undefined&&(y<top-2||y>top+1.24))continue
    for(const a of railSections){
      if(a.b===b&&a.side*v>0&&u>=a.from-r&&u<=a.to+r&&!state?.broken?.has(a.id))return a
    }
  }
}
// Spend kinetic energy on tearing a bay out of its anchors. The tangential
// velocity survives and slow scrapes still contact the intact metalwork.
export function yieldRailing(state,p,v,mass,halfLength,r,dt){
  if(!state?.broken||p.x<2360||p.x>2870||p.z< -797||p.z>0||abs(v.vx)+abs(v.vz)<2)return 0
  const z=p.z+v.vz*dt,x=p.x+v.vx*dt,y=(p.vehicle||p).air?.y??(p.vehicle||p).hydro?.y??(p.vehicle||p).roadY
  const c=cos(p.yaw),s=sin(p.yaw)
  let loss=0
  for(const end of [-halfLength,0,halfLength]){
    const X=x+s*end,Z=z+c*end
    for(let i=0;i<3;i++){
      const a=railing(X,Z,r,state,y)
      if(!a)break
      const nx=a.nx??0,nz=a.nz??a.side
      const rx=X-p.x,rz=Z-p.z,arm=rz*nx-rx*nz
      const speed=v.vx*nx+v.vz*nz+v.spin*arm
      if(speed<=0)break
      const radius2=((r+halfLength)**2+r*r)/3
      const inverse=1+arm*arm/radius2
      const remaining=speed*speed-2*(a.lamp?38500:24900)*inverse/mass
      if(remaining<=0)return loss
      const delta=(speed-Math.sqrt(remaining))/inverse
      v.vx-=delta*nx;v.vz-=delta*nz
      v.spin-=delta*arm/radius2
      state.broken.set(a.id,0)
      loss+=abs(delta)
    }
  }
  return loss
}
export function pierPost(w,x,z,r,y,under=false){
  const d=w.pier?.(x,z,r+.55)
  if(!d)return false
  const u=x-d.x,v=z-d.z+.5
  if(abs(u)<postOffset-r-.49)return false
  const deck=w.height(d.x,z)
  const i=firstPost+postSpacing*Math.round((v-firstPost)/postSpacing)
  if(i<28&&i>=firstPost&&y<deck+.565&&y>deck-3.65&&hypot(abs(u)-postOffset,v-i)<r+.176)return true
  if(under)return false
  if(u<0&&abs(u+2.799)<r+.07&&abs(v+21.69)<1.68+r&&y<deck+1.99)return true
  return y<deck+1.196&&abs(abs(u)-2.868)<.142+r&&(abs(v+15.1)<.15+r||abs(v-25.18)<.15+r)
}
export function structureHit(w,state,x,z,r,y,height){
  if(gateContact(state,x,z,r,y,height)||railing(x,z,r,state,y)||pierPost(w,x,z,r,y??0))return true
  if(state?.lift&&abs(x-lift.x)<lift.hinge+r&&abs(z-lift.z)<railOffset+r){
    const at=spanHeight(lift,x,state)
    if(at!==undefined&&y!=null&&at>y+.49&&at-2.25<y+height)return true
  }
  return false
}
