import * as T from 'three'

const {sin,cos,hypot,PI}=Math
const palette=new Map()
function tint(key){
  if(!palette.has(key))palette.set(key,new T.Color(key))
  return palette.get(key)
}

// One indexed, flat-normal batch per streamed block. UVs count bays and
// storeys in the original local coordinate frame. Walls and outdoor signs
// keep the same texel density after rotation, extrusion and tapering.
export class Masonry{
  constructor(){
    this.position=[];this.normal=[];this.color=[];this.uv=[];this.panel=[];this.index=[]
    this.local({})
  }
  local({x=0,z=0,yaw=0,base=0,seed=0}){
    this.x=x;this.z=z;this.c=cos(yaw);this.s=sin(yaw);this.y=base;this.seed=seed%1021
    return this
  }
  quad(a,b,c,d,color,mode=-1,u=1,v=1,off=0,row=0){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2]
    const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex
    const m=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
    if(!Number.isFinite(m))return
    const n=this.position.length/3,paint=tint(color)
    const rx=(nx*this.c+nz*this.s)*m,rz=(nz*this.c-nx*this.s)*m
    for(let i=0;i<(d?4:3);i++){
      const p=i===0?a:i===1?b:i===2?c:d
      this.position.push(this.x+this.c*p[0]+this.s*p[2],this.y+p[1],this.z-this.s*p[0]+this.c*p[2])
      this.color.push(paint.r,paint.g,paint.b)
      this.uv.push(off+(i===1||i===2?u:0),row+(i>1?v:0))
      this.normal.push(rx,ny*m,rz)
      this.panel.push(mode,this.seed,p[1])
    }
    this.index.push(n,n+1,n+2)
    if(d)this.index.push(n,n+2,n+3)
  }
  wall(x,z,X,Z,y,h,...paint){
    this.quad([x,y,z],[X,y,Z],[X,y+h,Z],[x,y+h,z],...paint)
  }
  roof(x,y,z,w,d,...paint){
    const a=x-w/2,b=x+w/2,r=z+d/2,t=z-d/2
    this.quad([a,y,r],[b,y,r],[b,y,t],[a,y,t],...paint)
  }
  box(x,y,z,w,h,d,color,mode=-1,floor=false){
    if(w<=0||d<=0||h<=0)return
    const a=x-w*.5,b=x+w*.5,r=z+d*.5,t=z-d*.5
    this.wall(a,r,b,r,y,h,color,mode)
    this.wall(b,r,b,t,y,h,color,mode)
    this.wall(b,t,a,t,y,h,color,mode)
    this.wall(a,t,a,r,y,h,color,mode)
    this.roof(x,y+h,z,w,d,color,mode)
    if(floor)this.roof(x,y,z,w,-d,color,mode)
  }
  // Taper and twist relative to the lower ellipse. Zero radii give a cap.
  drum(x,y,z,w,h,d,color,n=12,top=1,mode=-1,rise=1,phase=0,cap=true){
    const tau=2*PI/n
    let a,b
    for(let i=0;i<=n;i++){
      const u=sin(i*tau+phase)*w*.5,v=cos(i*tau+phase)*d*.5
      const p=[x+u,y,z+v],q=[x+u*top,y+h,z+v*top]
      if(i){
        this.quad(a,p,q,top?b:null,color,mode,1,rise,i-1)
        if(cap&&top)this.quad(b,q,[x,y+h,z],null,color)
      }
      a=p;b=q
    }
  }
  beam(a,b,r,color,mode=-1,n=4,cap=false){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],l=hypot(x,y,z)
    if(l<1e-5)return
    const d=hypot(x,z),u=d>1e-5?z/d:1,v=d>1e-5?-x/d:0
    const h=-(x*v-z*u)/l
    const point=(p,c,s)=>[p[0]+r*(u*c+y*v/l*s),p[1]+r*h*s,p[2]+r*(v*c-y*u/l*s)]
    let f,g
    for(let i=0;i<=n;i++){
      const angle=2*PI*(i+.5)/n
      const U=cos(angle),V=sin(angle)
      const j=point(a,U,V),k=point(b,U,V)
      if(i){
        this.quad(f,j,k,g,color,mode)
        if(cap){
          this.quad(a,j,f,null,color,mode)
          this.quad(b,g,k,null,color,mode)
        }
      }
      f=j;g=k
    }
  }
  finish(){
    const g=new T.BufferGeometry()
    for(const name of ['position','color','uv','panel','normal']){
      const a=this[name]
      g.setAttribute(name,new T.Float32BufferAttribute(a,name==='uv'?2:3))
      this[name]=[]
    }
    g.setIndex(this.index);this.index=[]
    g.computeBoundingSphere()
    return g
  }
}
