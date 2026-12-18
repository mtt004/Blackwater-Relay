import * as T from 'three'

const {min,max,abs,hypot,floor,ceil}=Math
const surfaces=new WeakMap(),templates=new WeakMap()
// Instances with different paint and identical geometry can reuse quadrature.
export function shareSurface(geometry,source){templates.set(geometry,source)}

// Turn an arbitrary indexed or unindexed triangle soup into surface elements
// in bind space. Each sample stores centroid and oriented area (m²), not a
// bounding box, mass, wake profile, or object type. Long thin faces need
// length subdivision as well as an area criterion.
function divide(bins,d,ax,ay,az,bx,by,bz,cx,cy,cz){
  const ux=bx-ax,uy=by-ay,uz=bz-az
  const vx=cx-ax,vy=cy-ay,vz=cz-az
  const wx=cx-bx,wy=cy-by,wz=cz-bz
  const ab=ux*ux+uy*uy+uz*uz,ac=vx*vx+vy*vy+vz*vz,bc=wx*wx+wy*wy+wz*wz
  const edge=max(ab,ac,bc)
  if(edge>3.65*d*d){
    if(edge===bc&&edge!==ab)return divide(bins,d,bx,by,bz,cx,cy,cz,ax,ay,az)
    if(edge===ac&&edge!==ab)return divide(bins,d,cx,cy,cz,ax,ay,az,bx,by,bz)
    const x=ax+ux*.5,y=ay+uy*.5,z=az+uz*.5
    divide(bins,d,ax,ay,az,x,y,z,cx,cy,cz)
    divide(bins,d,x,y,z,bx,by,bz,cx,cy,cz)
    return
  }
  const nx=(uy*vz-uz*vy)*.5,ny=(uz*vx-ux*vz)*.5,nz=(ux*vy-uy*vx)*.5
  const area=hypot(nx,ny,nz)
  if(!(area>1e-12))return
  const x=(ax+bx+cx)/3,y=(ay+by+cy)/3,z=(az+bz+cz)/3
  // Merge coplanar neighbours. Keep opposing faces separate even for
  // very thin walls so that pressure on the two sides remains distinct.
  const axis=abs(nx)>abs(ny)?abs(nx)>abs(nz)?0:2:abs(ny)>abs(nz)?1:2
  const side=axis*2+Number((axis===0?nx:axis===1?ny:nz)>0)
  const key=((floor(x/d)*8192+floor(y/d))*8192+floor(z/d))*6+side
  let p=bins.get(key)
  if(!p){p=[0,0,0,0,0,0,0];bins.set(key,p)}
  p[0]+=x*area;p[1]+=y*area;p[2]+=z*area
  p[3]+=nx;p[4]+=ny;p[5]+=nz;p[6]+=area
}
// Integrate the interior by casting vertical rays in the part's bind pose.
// Closed meshes use oriented intersections. Decorative skins can have
// open seams, duplicate interior faces, even missing windows. For those
// use the outer envelope at each ray, preserving the footprint and gaps.
function columns(triangles,pos,open){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const i of triangles){
    const x=pos.getX(i),z=pos.getZ(i)
    x0=min(x0,x);x1=max(x1,x)
    z0=min(z0,z);z1=max(z1,z)
  }
  const width=x1-x0,length=z1-z0,span=max(width,length)
  if(width<1e-6||length<1e-6)return new Float32Array()
  const n=span>18?66:span>3?37:span>.85?14:7
  const nx=max(3,ceil(width*n/span)),nz=max(3,ceil(length*n/span))
  const dx=width/nx,dz=length/nz,area=dx*dz
  const rays=new Array(nx*nz)
  for(let k=0;k<triangles.length;k+=3){
    const a=triangles[k],b=triangles[k+1],c=triangles[k+2]
    const X=(pos.getX(a)-x0)/dx-.5,Z=(pos.getZ(a)-z0)/dz-.5,Y=pos.getY(a)
    const u=(pos.getX(b)-pos.getX(a))/dx,v=(pos.getZ(b)-pos.getZ(a))/dz
    const s=(pos.getX(c)-pos.getX(a))/dx,t=(pos.getZ(c)-pos.getZ(a))/dz
    const det=u*t-s*v
    if(abs(det)<1e-10)continue
    const left=max(0,ceil(X+min(0,u,s)-1e-6)),right=min(nx-1,floor(X+max(0,u,s)+1e-6))
    const top=max(0,ceil(Z+min(0,v,t)-1e-6)),bottom=min(nz-1,floor(Z+max(0,v,t)+1e-6))
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const r=((i-X)*t-(j-Z)*s)/det,h=((j-Z)*u-(i-X)*v)/det
      if(r< -1e-7||h< -1e-7||r+h>1.0000001)continue
      const y=Y+r*(pos.getY(b)-Y)+h*(pos.getY(c)-Y)
      const p=rays[j*nx+i]??=[]
      p.push({y,sign:det>0?1:-1})
    }
  }
  const list=[]
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const ray=rays[j*nx+i]
    if(!ray||ray.length<2)continue
    ray.sort((a,b)=>a.y-b.y)
    const x=x0+(i+.5)*dx,z=z0+(j+.5)*dz
    const bottom=ray[0].y,top=ray[ray.length-1].y
    if(top-bottom<1e-6)continue
    if(open){list.push(x,z,bottom,top,area);continue}
    let winding=0,start=0,previous=-Infinity,sign=0
    const from=list.length
    for(const hit of ray){
      if(sign===hit.sign&&abs(previous-hit.y)<1e-6)continue
      if(!winding)start=hit.y
      winding+=hit.sign
      if(!winding&&hit.y>start+1e-6)list.push(x,z,start,hit.y,area)
      previous=hit.y;sign=hit.sign
    }
    if(winding){list.length=from;list.push(x,z,bottom,top,area)}
  }
  return new Float32Array(list)
}
export function panelsFor(geometry){
  const source=templates.get(geometry)||geometry
  const pos=source.attributes.position,skin=source.attributes.skinIndex,index=source.index
  const old=surfaces.get(source)
  if(old&&old.version===pos.version&&old.topology===index?.version)return old
  if(!source.boundingBox||old)source.computeBoundingBox()
  const box=source.boundingBox,span=box.getSize(new T.Vector3())
  const extent=max(span.x,span.y,span.z)
  const d=max(.000025,extent/(extent>18?68:extent>3?32:skin?21:16))
  const groups=new Map()
  const count=index?index.count:pos.count
  for(let i=0;i+2<count;i+=3){
    const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2
    const bone=skin?skin.getX(a):-1
    let bins=groups.get(bone)
    if(!bins){bins=new Map();bins.triangles=[];groups.set(bone,bins)}
    bins.triangles.push(a,b,c)
    divide(bins,d,pos.getX(a),pos.getY(a),pos.getZ(a),
      pos.getX(b),pos.getY(b),pos.getZ(b),pos.getX(c),pos.getY(c),pos.getZ(c))
  }
  const parts=[]
  let samples=0
  for(const [bone,bins] of groups){
    const data=new Float32Array(bins.size*6)
    let i=0,sx=0,sy=0,sz=0,surface=0
    for(const [x,y,z,nx,ny,nz,area] of bins.values()){
      sx+=nx;sy+=ny;sz+=nz;surface+=area
      data[i++]=x/area;data[i++]=y/area;data[i++]=z/area
      data[i++]=nx;data[i++]=ny;data[i++]=nz
    }
    samples+=bins.size
    const open=hypot(sx,sy,sz)>.0002*surface
    parts.push({bone,data,open,columns:columns(bins.triangles,pos,open)})
  }
  const model={span,extent,parts,samples,d,version:pos.version,topology:index?.version}
  surfaces.set(source,model)
  return model
}

// A pose is retained between solver ticks so spinning, articulation and
// entry velocities come from the swept surface, independently of rendering.
export class SolidPose{
  constructor(){
    this.last=-Infinity
    this.parts=[]
    this.center=new T.Vector3()
    this.previousCenter=new T.Vector3()
    this.velocity=new T.Vector3()
    this.force=new T.Vector3()
    this.torque=new T.Vector3()
    this.buoyancyCenter=new T.Vector3()
  }
  read(mesh,matrix,t){
    const model=panelsFor(mesh.geometry)
    const dt=t-this.last
    this.previousCenter.copy(this.center)
    this.center.setFromMatrixPosition(matrix)
    const s=matrix.getMaxScaleOnAxis()
    this.length=s*model.extent
    this.d=model.d*s
    const jump=this.previousCenter.distanceToSquared(this.center)
    const reset=!(dt>0&&dt<.16)||model!==this.model||jump>(4+90*dt)**2
    this.elapsed=reset?0:dt
    this.velocity.subVectors(this.center,this.previousCenter).multiplyScalar(reset?0:1/dt)
    this.model=model;this.last=t
    let i=0
    for(const {bone,data,columns} of model.parts){
      const p=this.parts[i]??={matrix:new T.Matrix4(),previous:new T.Matrix4(),normal:new T.Matrix3()}
      i++
      p.data=data;p.columns=columns
      p.previous.copy(p.matrix)
      if(bone>=0&&mesh.isSkinnedMesh){
        const rig=mesh.skeleton
        p.matrix.multiplyMatrices(rig.bones[bone].matrixWorld,rig.boneInverses[bone]).multiply(mesh.bindMatrix)
      }else p.matrix.copy(matrix)
      if(reset)p.previous.copy(p.matrix)
      const determinant=abs(p.matrix.determinant())
      p.areaScale=determinant
      if(determinant>1e-11)p.normal.getNormalMatrix(p.matrix).multiplyScalar(determinant)
    }
    this.parts.length=i
    return this
  }
  // Integral of the clipped solid up to a flat waterline.
  // Also useful to calibrate rest position and displaced mass of free bodies.
  volume(level=0){
    let volume=0
    for(const part of this.parts){
      if(part.areaScale<1e-11)continue
      const M=part.matrix.elements,D=part.columns
      for(let i=0;i<D.length;i+=5){
        const y=M[1]*D[i]+M[9]*D[i+1]+M[13]
        const a=y+M[5]*D[i+2],b=y+M[5]*D[i+3],dy=abs(a-b)
        const f=dy>1e-8?min(1,max(0,(level-min(a,b))/dy)):Number(y<level)
        volume+=part.areaScale*D[i+4]*(D[i+3]-D[i+2])*f
      }
    }
    return volume
  }
}
