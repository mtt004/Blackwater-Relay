// Planar rigid bodies in SI units. The yaw convention matches Three.js Y,
// so the velocity of a point r is (vx + omega*rz, vz - omega*rx).
// Contacts are clipped against the actual supporting edges of convex hulls.
// See E. Catto, Sequential Impulses, GDC 2006, sections on contact manifolds
// and accumulated impulses. Positional repair is separate from velocity.
const {abs,min,max,hypot,cos,sin}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])

// Integrate the polar second moment over the footprint about the supplied
// centre of mass. A blunt stern and a fine stem do not behave as a box.
export function footprint(points){
  const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  function chain(list){
    const out=[]
    for(const p of list){
      while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=1e-9)out.pop()
      out.push(p)
    }
    return out.slice(0,-1)
  }
  const outline=chain(sorted).concat(chain(sorted.reverse()))
  let twice=0,moment=0,radius=0
  const edges=[]
  for(let i=0;i<outline.length;i++){
    const [x,z]=outline[i],[X,Z]=outline[(i+1)%outline.length],area=x*Z-z*X
    twice+=area
    moment+=area*(x*x+x*X+X*X+z*z+z*Z+Z*Z)
    radius=max(radius,hypot(x,z))
    const length=hypot(X-x,Z-z)
    edges.push({x,z,nx:(Z-z)/length,nz:(x-X)/length,length})
  }
  if(!(twice>0))throw new RangeError('A floating body needs a nonzero footprint')
  return {edges,radius,area:twice/2,radius2:moment/(6*twice)}
}
export function rigidBody(p,shape,mass,vx=0,vz=0,spin=0,inertia=mass*shape.radius2){
  return {p,shape,mass,inertia,im:1/mass,ii:1/inertia,vx,vz,spin,points:null,change:0,contact:false}
}
function vertices(a){
  if(a.points)return a.points
  const {x,z,yaw}=a.p,c=cos(yaw),s=sin(yaw)
  return a.points=a.shape.edges.map(e=>({x:x+c*e.x+s*e.z,z:z-s*e.x+c*e.z,
    nx:c*e.nx+s*e.nz,nz:c*e.nz-s*e.nx,length:e.length}))
}
// Directed separation of one polygon from the outward faces of another.
// Positive means the two shapes are disjoint.
function face(a,b){
  let gap=-Infinity,edge
  for(const e of a){
    let d=Infinity
    for(const v of b)d=min(d,(v.x-e.x)*e.nx+(v.z-e.z)*e.nz)
    if(d>.001)return null
    if(d>gap){gap=d;edge=e}
  }
  return {gap,edge}
}
function relative(a,b,nx,nz,ra,rb){
  return (a.vx-b.vx)*nx+(a.vz-b.vz)*nz+ra*a.spin-rb*b.spin
}
function manifold(a,b){
  const A=vertices(a),B=vertices(b),left=face(A,B)
  if(!left)return
  const right=face(B,A)
  if(!right)return
  const flipped=left.gap+.0001<right.gap
  const {edge:e,gap}=flipped?right:left,other=flipped?A:B
  const sign=flipped?-1:1,nx=e.nx*sign,nz=e.nz*sign
  let least=Infinity,side
  for(const o of other){
    const dot=e.nx*o.nx+e.nz*o.nz
    if(dot<least){side=o;least=dot}
  }
  // Clip the incident edge to the side planes of the reference edge.
  const start=(side.z-e.z)*e.nx-(side.x-e.x)*e.nz
  const rate=side.nx*e.nx+side.nz*e.nz
  let lower=0,upper=side.length
  if(abs(rate)>1e-8){
    const lo=-start/rate,hi=(e.length-start)/rate
    lower=max(0,min(lo,hi));upper=min(side.length,max(lo,hi))
  }
  const points=[]
  const add=d=>{
    let x=side.x-side.nz*d,z=side.z+side.nx*d
    const depth=(e.x-x)*e.nx+(e.z-z)*e.nz
    if(depth<-.0012)return
    x+=e.nx*depth*.5;z+=e.nz*depth*.5
    const arm=(body,X,Z)=>(z-body.p.z)*X-(x-body.p.x)*Z
    const ra=arm(a,nx,nz),rb=arm(b,nx,nz)
    const ta=arm(a,nz,-nx),tb=arm(b,nz,-nx)
    const mass=(i,j)=>1/(a.im+b.im+i*i*a.ii+j*j*b.ii)
    const closing=relative(a,b,nx,nz,ra,rb)
    const restitution=min(a.bounce??.055,b.bounce??.055)
    points.push({x,z,ra,rb,ta,tb,kn:mass(ra,rb),kt:mass(ta,tb),
      bounce:closing>1.07?closing*restitution:0,normal:0,friction:0})
  }
  add(clamp(lower,0,side.length))
  if(upper-lower>.001)add(upper)
  if(!points.length)return
  return {a,b,nx,nz,depth:max(0,-gap),points}
}
function impulse(c){
  const {a,b,nx,nz}=c
  for(const p of c.points){
    const {ra,rb,ta,tb}=p
    const normal=max(0,p.normal+(relative(a,b,nx,nz,ra,rb)+p.bounce)*p.kn)
    const n=normal-p.normal
    p.normal=normal
    // One contact receives exactly the impulse the other loses. Both
    // angular changes are computed about the same world contact point.
    a.vx-=n*a.im*nx;a.vz-=n*a.im*nz;a.spin-=n*ra*a.ii
    b.vx+=n*b.im*nx;b.vz+=n*b.im*nz;b.spin+=n*rb*b.ii
    const limit=.235*normal
    const friction=clamp(p.friction+relative(a,b,nz,-nx,ta,tb)*p.kt,-limit,limit)
    const t=friction-p.friction
    p.friction=friction
    a.vx-=t*a.im*nz;a.vz+=t*a.im*nx;a.spin-=t*ta*a.ii
    b.vx+=t*b.im*nz;b.vz-=t*b.im*nx;b.spin+=t*tb*b.ii
  }
}
export function solveContacts(bodies,move){
  const contacts=[]
  for(let i=0;i<bodies.length;i++){
    const a=bodies[i]
    for(let j=i+1;j<bodies.length;j++){
      const b=bodies[j],r=a.shape.radius+b.shape.radius+.002
      if(abs(a.p.x-b.p.x)>r||abs(a.p.z-b.p.z)>r||a.im+b.im===0)continue
      if(a.bottom>b.top||b.bottom>a.top)continue
      const c=manifold(a,b)
      if(c)contacts.push(c)
    }
  }
  if(!contacts.length)return contacts
  for(let step=0;step<9;step++)for(const c of contacts)impulse(c)
  for(const {a,b,points,nx,nz,depth} of contacts){
    const magnitude=points.reduce((sum,p)=>sum+p.normal,0)
    a.contact=b.contact=true
    a.change+=magnitude*a.im;b.change+=magnitude*b.im
    const gap=max(0,depth-.0004)
    if(!gap)continue
    const translate=(body,d)=>{
      const x=body.p.x+nx*d,z=body.p.z+nz*d
      if(move&&!move(body,x,z))return false
      body.p.x=x;body.p.z=z
      return true
    }
    const ratio=a.im/(a.im+b.im)
    if(!translate(a,-gap*ratio))translate(b,gap)
    else if(!translate(b,gap*(1-ratio)))translate(a,-gap*(1-ratio))
  }
  return contacts
}
