import * as T from 'three'
import {swatches} from './harbourAtlas.js'
const TAU=Math.PI*2
const panel=new T.PlaneGeometry()
const colors=new Map()
const box=new T.BoxGeometry(), vertical=new T.Vector3(0,1,0)
const identity=new T.Quaternion()
const rotation=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))


// Concatenate like materials into one indexed surface per rigid part.
// No separate scene nodes are needed for the masonry, seats or structural steel.
export class Part {
  uv=[]
  positions=[]
  normals=[]
  colors=[]
  indices=[]
  shade(hex){
    if(!colors.has(hex))colors.set(hex,new T.Color(hex))
    return colors.get(hex)
  }
  shape(g,color,x,y,z,sx=1,sy=1,sz=1,q=identity,tile){
    const c=this.shade(color),offset=this.positions.length/3,v=new T.Vector3()
    const {position,normal,uv}=g.attributes
    const patch=swatches[tile]
    if(tile&&!patch)throw new Error('Unknown surface '+tile)
    for(let i=0;i<position.count;i++){
      v.set(position.getX(i)*sx,position.getY(i)*sy,position.getZ(i)*sz).applyQuaternion(q)
      this.positions.push(v.x+x,v.y+y,v.z+z)
      v.set(normal.getX(i)/sx,normal.getY(i)/sy,normal.getZ(i)/sz).normalize().applyQuaternion(q)
      this.normals.push(v.x,v.y,v.z)
      this.colors.push(c.r,c.g,c.b)
      if(patch&&uv){
        const [a,b,w,h]=patch
        this.uv.push((a+2+uv.getX(i)*(w-4))/2048,(b+2+(1-uv.getY(i))*(h-4))/1024)
      }else this.uv.push(.007,.98)
    }
    if(g.index)for(const idx of g.index.array)this.indices.push(offset+idx)
    else for(let i=0;i<position.count;i++)this.indices.push(offset+i)
  }
  panel(tile,x,y,z,w,h,yaw=0,c=0xffffff,rx=0){
    this.shape(panel,c,x,y,z,w,h,1,rotation(rx,yaw,0),tile)
  }
  box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,tile){
    this.shape(box,c,x,y,z,w,h,d,rotation(rx,ry,rz),tile)
  }
  tube(c,x,y,z,base,top,h,n=16,rx=0,ry=0,rz=0){
    this.shape(new T.CylinderGeometry(top,base,h,n),c,x,y,z,1,1,1,rotation(rx,ry,rz))
  }
  bar(c,a,b,size,depth=size){
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const h=dir.length()
    const q=new T.Quaternion().setFromUnitVectors(vertical,dir.normalize())
    this.shape(box,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,size,h,depth,q)
  }
  ring(c,x,y,z,r,t,angle=TAU,n=48){
    this.shape(new T.TorusGeometry(r,t,6,n,angle),c,x,y,z)
  }
  tri(c,a,b,d){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...d],3))
    g.computeVertexNormals()
    this.shape(g,c,0,0,0)
  }
  surface(){
    const g=new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    return g
  }
}
