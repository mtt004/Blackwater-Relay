// A common fluid boundary for rigid and articulated triangle meshes.
// All pose and velocity inputs are world-space SI quantities. The surface
// integrals return force, torque, volume and centre of buoyancy, and the
// equal/opposite pressure impulses are applied to the liquid.
import {gravity,rho,incidentHeight} from './ocean.js'

const {min,max,sqrt,abs,exp,floor,ceil}=Math
const sat=x=>max(0,min(1,x))
const gRho=gravity*rho

export function beginContacts(grid,water,time,rain=0){
  grid.interfaceLevel??=new Float32Array(grid.n*grid.n)
  grid.interfaceLevel.fill(NaN)
  grid.sea=water;grid.time=time;grid.rain=rain
}
// Shared cache of incoming waves at wet cells. The local elevation enters
// pressure, but cannot be displaced a second time as extra solid.
function ocean(grid,k){
  const cache=grid.interfaceLevel,v=cache[k]
  if(v===v)return v
  const {x,z,n,dx,time,rain,sea}=grid
  const X=x+(k%n)*dx,Z=z+floor(k/n)*dx
  const other=grid===sea.detail?sea.broad:sea.detail
  return cache[k]=(sea.incident?sea.incident(X,Z,time,rain):incidentHeight(X,Z,time,rain,sea))
    +(other?.sample(X,Z)||0)
}
function level(grid,u,v){
  const i=floor(u),j=floor(v),a=u-i,b=v-j,n=grid.n,k=i+n*j
  return (ocean(grid,k)*(1-a)+ocean(grid,k+1)*a)*(1-b)+
    (ocean(grid,k+n)*(1-a)+ocean(grid,k+n+1)*a)*b
}
function beginReaction(pose){
  pose.force.set(0,0,0);pose.torque.set(0,0,0);pose.buoyancyCenter.set(0,0,0)
  pose.volumeWet=pose.waterplane=pose.resistance=pose.power=0
  pose.projectedX=pose.projectedZ=0
}
// Each interior column is clipped analytically, including when it is
// inverted. Split long horizontal projections, e.g. a rotating plank.
// Integrate exp(-k depth) over the submerged segment, so plunging far
// below the surface stops exciting short waves. Archimedes sees all of it.
function volumeContact(grid,pose,part,seed,decay,fill,radius){
  const M=part.matrix.elements,D=part.columns,n=grid.n
  const dx=grid.dx,inv=1/dx
  const tilt=sqrt(M[4]*M[4]+M[6]*M[6])
  let volume=0,surface=0,X=0,Y=0,Z=0
  for(let i=0;i<D.length;i+=5){
    const x=D[i],z=D[i+1],lo=D[i+2],hi=D[i+3]
    const count=max(1,min(32,ceil(tilt*(hi-lo)*inv)))
    const step=(hi-lo)/count
    const V=part.areaScale*D[i+4]*step*fill
    const px=M[0]*x+M[8]*z+M[12],py=M[1]*x+M[9]*z+M[13],pz=M[2]*x+M[10]*z+M[14]
    const dy=abs(M[5])*step
    for(let j=0;j<count;j++){
      const bottom=lo+j*step,y=bottom+step*.5
      const wx=px+M[4]*y,wz=pz+M[6]*y
      const u=(wx-grid.x)*inv,v=(wz-grid.z)*inv
      if(u<1||u>=n-2||v<1||v>=n-2)continue
      const k=floor(u+.5)+floor(v+.5)*n
      if(!grid.depth[k])continue
      const low=py+M[5]*y-.5*dy
      const depth=level(grid,u,v)-low
      const upper=depth+.44*grid.height[k]/(1+max(0,grid.previous[k])*inv*1.67)
      if(depth<=0&&upper<=0)continue
      const immersed=dy>1e-8?sat(depth/dy):Number(depth>0)
      const displaced=V*immersed
      const f=dy>1e-8?sat(upper/dy):Number(upper>0)
      if(f>0){
        const localY=M[5]>=0?bottom+step*.5*f:bottom+step*(1-.5*f)
        const dV=f*V
        volume+=dV
        X+=dV*(px+M[4]*localY);Y+=dV*(py+M[5]*localY);Z+=dV*(pz+M[6]*localY)
        if(f<1)surface+=V/max(.001,dy)
      }
      if(immersed>0){
        const height=dy*immersed
        const attenuation=height<1e-6?exp(-decay*depth):
          exp(-decay*max(0,depth-height))*(-Math.expm1(-decay*height))/(decay*height)
        grid.put(wx,wz,radius,displaced*attenuation,0,0,0,seed)
      }
    }
  }
  pose.volumeWet+=volume;pose.waterplane+=surface
  pose.buoyancyCenter.x+=X;pose.buoyancyCenter.y+=Y;pose.buoyancyCenter.z+=Z
  pose.force.y+=gRho*volume
  pose.torque.x-=gRho*(Z-pose.center.z*volume)
  pose.torque.z+=gRho*(X-pose.center.x*volume)
}
// Pressure at a wetted panel is proportional to the square of the
// approaching normal velocity. The normal, including its lateral component,
// comes directly from the transformed triangle area. A glancing face and a
// flat end-on wall therefore do very different work at the same speed.
function surfaceContact(grid,pose,part,dt,decay,fill,radius,flow){
  const M=part.matrix.elements,L=part.previous.elements,D=part.data,N=part.normal.elements
  const {dx,n,depth,qx,qz}=grid,inv=1/dx,rate=pose.elapsed?1/pose.elapsed:0
  const V=pose.center,F=pose.force,T=pose.torque
  const layer=max(.008,min(.38,pose.d*.57))
  let energy=0,sx=0,sz=0,speed=0,area=0
  for(let i=0;i<D.length;i+=6){
    const x=D[i],y=D[i+1],z=D[i+2]
    const Y=M[1]*x+M[5]*y+M[9]*z+M[13]
    if(Y>2.5+layer)continue
    const X=M[0]*x+M[4]*y+M[8]*z+M[12],Z=M[2]*x+M[6]*y+M[10]*z+M[14]
    const u=(X-grid.x)*inv,v=(Z-grid.z)*inv
    if(u<1||u>=n-2||v<1||v>=n-2)continue
    const k=floor(u+.5)+floor(v+.5)*n,H=depth[k]
    if(!H)continue
    const d=level(grid,u,v)-Y
    if(d< -layer)continue
    const ax=D[i+3],ay=D[i+4],az=D[i+5]
    const nx=N[0]*ax+N[3]*ay+N[6]*az
    const ny=N[1]*ax+N[4]*ay+N[7]*az
    const nz=N[2]*ax+N[5]*ay+N[8]*az
    const A=sqrt(nx*nx+ny*ny+nz*nz)
    if(A<1e-11)continue
    const wet=sat(.5+.5*d/layer)*fill
    pose.projectedX+=abs(nx)*.5*wet;pose.projectedZ+=abs(nz)*.5*wet
    if(!rate)continue
    const vx=(X-(L[0]*x+L[4]*y+L[8]*z+L[12]))*rate
    const vy=(Y-(L[1]*x+L[5]*y+L[9]*z+L[13]))*rate
    const vz=(Z-(L[2]*x+L[6]*y+L[10]*z+L[14]))*rate
    const weight=exp(-max(0,d)*decay)
    const h=max(.22,H)
    const ux=vx-flow.x-.5*(qx[k]+qx[k-1])/h,uz=vz-flow.z-.5*(qz[k]+qz[k-n])/h
    const vn=min(38,max(0,(ux*nx+vy*ny+uz*nz)/A))
    if(vn<.001)continue
    const pressure=.5*vn*vn*wet/(1+.5*dt*vn/h)
    const fx=pressure*nx,fy=pressure*ny,fz=pressure*nz
    F.x-=fx*rho;F.y-=fy*rho;F.z-=fz*rho
    T.x-=rho*((Y-V.y)*fz-(Z-V.z)*fy)
    T.y-=rho*((Z-V.z)*fx-(X-V.x)*fz)
    T.z-=rho*((X-V.x)*fy-(Y-V.y)*fx)
    const work=pressure*A*vn
    pose.power+=rho*work
    if(weight<.0005)continue
    // Substep across all crossed cells. Sample in the direction of the
    // outside normal, where the wet face actually contacts the fluid.
    const count=min(8,max(1,ceil(max(abs(vx),abs(vz))*dt*inv)))
    const ds=dt/count,offset=.38*dx/A
    const scale=ds*weight
    const froth=work*scale*.084*sat((vn-.29)/1.63)
    for(let j=0;j<count;j++){
      const t=(j+.5)*ds
      grid.put(X+nx*offset-vx*t,Z+nz*offset-vz*t,radius,0,fx*scale,fz*scale,froth)
    }
    // Integrate slamming energy where the surface actually crosses the
    // waterplane. Sub-cell events radiate short gravity–capillary packets.
    const cross=vy<0?max(0,min(d+layer,-vy*dt,2*layer-d-vy*dt)):0
    if(cross>0&&d<layer-vy*dt){
      const E=work*weight*dt*cross/(2*layer)
      sx+=E*X;sz+=E*Z;energy+=E;speed+=E*vn;area+=A*wet
    }
  }
  if(energy>0&&pose.elapsed&&grid.sea.impacts)
    grid.sea.impacts.crossing(sx/energy,sz/energy,grid.time,rho*energy,area,speed/energy,part)
}
export function couple(grid,pose,dt,flow,fill=1){
  const seed=pose.grid!==grid||!pose.elapsed
  pose.grid=grid
  beginReaction(pose)
  const decay=1/max(.047,min(1,pose.length*.52))
  const radius=max(grid.dx*1.59,pose.d*1.17)
  for(const part of pose.parts){
    if(part.areaScale<1e-11)continue
    volumeContact(grid,pose,part,seed,decay,fill,radius)
    surfaceContact(grid,pose,part,dt,decay,fill,radius,flow)
  }
  const a=pose.actuator
  if(a?.area>0){
    // Equal and opposite impulse of any immersed actuator. Momentum theory
    // T = 2 rho A vi (V + vi) gives the induced velocity and mixing power.
    const f=sqrt(a.fx*a.fx+a.fz*a.fz)
    const induced=sqrt(a.speed*a.speed*.25+f/(2*rho*a.area))-a.speed*.5
    const transfer=dt/rho*exp(-max(0,a.depth)*decay)
    const count=min(8,max(1,ceil(a.speed*dt/grid.dx)))
    for(let j=0;j<count;j++){
      const u=(j+.5)*dt/count,k=transfer/count
      grid.put(a.x-pose.velocity.x*u,a.z-pose.velocity.z*u,max(radius,sqrt(a.area)),
        0,-a.fx*k,-a.fz*k,induced*f*k*.086)
    }
  }
  if(pose.volumeWet>1e-10)pose.buoyancyCenter.multiplyScalar(1/pose.volumeWet)
  return pose
}
