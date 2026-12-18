import * as T from 'three'
import {texture} from './assets.js'
const {abs,min,max,sin,cos,PI,hypot}=Math
export const tau=2*PI,side=[-1,1]
export const ink=0x112437,alum=0xd6dce0,coal=0x202834,ivory=0xf1ede3,brass=0xecaa39,lagoon=0x087675
const mats=new Map(),rgb=new Map()
const color=c=>{
  if(!rgb.has(c))rgb.set(c,new T.Color(c))
  return rgb.get(c)
}
const unit=(x,y,z)=>{const l=hypot(x,y,z)||1;return [x/l,y/l,z/l]}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dist=(a,b)=>hypot(...sub(a,b))
const texels={tar:.085,slabs:.195,repair:.09,stucco:.23,skin:.41,concrete:.165,deck:.84,upholstery:1.55}
export function sheet(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return {canvas,ctx,map}
}
function painted(key){
  const {ctx:c,map}=sheet(512,512)
  let seed=441
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const img=c.createImageData(512,512),d=img.data
  for(let y=0,i=0;y<512;y++)for(let x=0;x<512;x++,i+=4){
    const grain=(rand()-.5)*2
    const value=key==='skin'?248+grain*6+2*cos(y*PI/256):
      key==='concrete'?227+grain*19+4*sin(x*PI/32)*cos(y*PI/64):
      key==='upholstery'?203+grain*12+18*((x+y)%2)+11*(x%3):
      216+grain*9+6*cos(y*PI/16)
    d[i]=d[i+1]=d[i+2]=value;d[i+3]=255
  }
  c.putImageData(img,0,0)
  if(key==='skin'){
    for(const y of [3,259]){
      c.fillStyle='#49556255';c.fillRect(0,y,512,1.75)
      c.fillStyle='#ffffffd9';c.fillRect(0,y+2,512,1.5)
      for(let x=6;x<512;x+=16){
        c.fillStyle='#15232d60';c.beginPath();c.arc(x,y+7,1.42,0,tau);c.fill()
        c.fillStyle='#fff';c.fillRect(x-1,y+5,2,.9)
      }
    }
    c.fillStyle='#5d626733';c.fillRect(1,0,1.5,512)
  }else if(key==='concrete'||key==='deck'){
    for(let i=0;i<650;i++){
      c.fillStyle='rgba(61,49,36,'+rand()*.09+')'
      c.fillRect(rand()*512,rand()*512,.35+rand()*1.7,rand()*22)
    }
    for(let i=0;i<512;i+=key==='deck'?64:256){
      c.fillStyle='#1e243378';c.fillRect(i,0,2.7,512);c.fillRect(0,i,512,2.7)
      c.fillStyle='#ffffff70';c.fillRect(i+3,0,1,512);c.fillRect(0,i+3,512,1)
    }
  }
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
function finish(key){
  if(typeof key!=='string')return key
  if(mats.has(key))return mats.get(key)
  const lit={vertexColors:true,roughness:.67,metalness:.06,side:T.DoubleSide}
  const glaze=key==='glass'||key==='window'
  if(glaze)Object.assign(lit,{roughness:.105,metalness:.34,transparent:true,opacity:key==='window'?.49:.285,
    depthWrite:false,envMapIntensity:1.46})
  if(key==='metal')Object.assign(lit,{metalness:.74,roughness:.285})
  if(key==='paint')Object.assign(lit,{metalness:.32,roughness:.276})
  if(texels[key]){
    const map=['skin','concrete','upholstery','deck'].includes(key)?painted(key):texture(key)
    lit.map=map
    if(key==='tar'||key==='slabs'){
      lit.normalMap=texture(key+'NR');lit.normalScale=new T.Vector2(.29,.29);lit.roughness=.86
    }else if(key==='skin')Object.assign(lit,{roughness:.346,metalness:.32,bumpMap:map,bumpScale:.0036})
    else if(key==='upholstery')Object.assign(lit,{roughness:.93,bumpMap:map,bumpScale:.0011})
    else if(key==='concrete'||key==='deck')Object.assign(lit,{roughness:key==='deck'?.35:.78,bumpMap:map,bumpScale:.008})
  }
  const m=key==='lamp'||key==='sign'?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}):
    new T.MeshStandardMaterial(lit)
  if(m.transparent)m.forceSinglePass=true
  m.name='Transport · '+key
  mats.set(key,m)
  return m
}
export function group(parent,x=0,y=0,z=0,angle=0){
  const g=new T.Group()
  g.position.set(x,y,z);g.rotation.y=angle
  parent?.add(g)
  return g
}
export function recycle(root){
  root.traverse(n=>{
    if(!n.isMesh||!n.userData.infrastructure)return
    n.geometry.dispose()
    if(n.material.userData.unique){
      n.material.map?.dispose()
      n.material.dispose()
    }
  })
  root.removeFromParent()
}
export function screen(parent,x,y,z,w,h,yaw,width=512,height=128,tilt=0){
  const image=sheet(width,height)
  image.map.generateMipmaps=false;image.map.minFilter=T.LinearFilter
  const geo=new T.PlaneGeometry(w,h)
  const material=new T.MeshBasicMaterial({map:image.map,side:T.FrontSide,toneMapped:false})
  material.userData.unique=true
  const mesh=new T.Mesh(geo,material)
  mesh.position.set(x,y,z);mesh.rotation.set(tilt,yaw,0,'YXZ');mesh.userData.infrastructure=true
  parent.add(mesh)
  return {...image,mesh}
}
export function lettering(c,label,x,y,size,fill='#f3f5f6',weight=600,align='left',maxWidth=4096){
  c.fillStyle=fill;c.font=weight+' '+size+'px "Segoe UI", Arial, sans-serif'
  c.textAlign=align;c.textBaseline='middle';c.fillText(label,x,y,maxWidth)
}
// A label atlas is owned by its streamed chunk. Signs of every width and
// orientation can share one draw call without one mesh per word.
class Signs{
  constructor(){
    Object.assign(this,sheet(1024,1024))
    this.mat=new T.MeshBasicMaterial({map:this.map,vertexColors:true,side:T.FrontSide,toneMapped:false,alphaTest:.32})
    this.mat.userData.unique=true
    this.items=new Map()
  }
  stamp(text,bg,fg,size,paint,aspect){
    const key=text+'~'+bg+'~'+fg+'~'+size+'~'+aspect.toFixed(1)
    if(this.items.has(key))return this.items.get(key)
    const n=this.items.size
    if(n>=32)return
    const x=512*(n%2),y=64*Math.floor(n/2),c=this.ctx
    c.save();c.translate(x,y);c.beginPath();c.rect(1,1,510,62);c.clip()
    if(bg){c.fillStyle=bg;c.fillRect(0,0,512,64)}
    if(paint)paint(c)
    else{c.translate(256,0);c.scale(8/aspect,1);lettering(c,text,0,31.8,size,fg,700,'center',475*aspect/8)}
    c.restore()
    this.map.needsUpdate=true
    const uv=[(x+2)/1024,1-(y+62)/1024,(x+510)/1024,1-(y+2)/1024]
    this.items.set(key,uv)
    return uv
  }
}
export class Kit{
  constructor(parent){
    this.parent=parent||group()
    this.parts=new Map()
    this.labels=[]
  }
  quad(a,b,c,d,tint,k='solid',uv,normals,ao=1){
    let p=this.parts.get(k)
    if(!p){
      p={pos:[],tex:[],norm:[],colors:[],index:[]}
      this.parts.set(k,p)
    }
    const i=p.pos.length/3,C=color(tint)
    const vec=normals?null:unit(...cross(sub(b,a),sub(d,a)))
    const scale=texels[k]||1
    const [u0,v0,u1,v1]=uv||[0,0,texels[k]?dist(a,b)*scale:1,texels[k]?dist(a,d)*scale:1]
    const points=[a,b,c,d]
    for(let j=0;j<4;j++){
      const w=j<2?ao:1,v=points[j],n=normals?normals[j]:vec
      p.pos.push(v[0],v[1],v[2]);p.norm.push(n[0],n[1],n[2])
      p.colors.push(C.r*w,C.g*w,C.b*w)
    }
    p.tex.push(u0,v0,u1,v0,u1,v1,u0,v1)
    p.index.push(i,i+1,i+2,i,i+2,i+3)
    return this
  }
  face(c,x,y,z,w,h,yaw=0,k='solid',tilt=0,uv){
    const sx=cos(yaw)*w*.5,sz=-sin(yaw)*w*.5,b=sin(tilt)*h*.5
    const bx=b*sin(yaw),by=cos(tilt)*h*.5,bz=b*cos(yaw)
    return this.quad([x-sx-bx,y-by,z-sz-bz],[x+sx-bx,y-by,z+sz-bz],
      [x+sx+bx,y+by,z+sz+bz],[x-sx+bx,y+by,z-sz+bz],c,k,uv)
  }
  pad(c,x,y,z,w,d,k='solid',a=0){return this.face(c,x,y,z,w,d,a,k,-PI/2)}
  box(c,x,y,z,w,h,d,k='solid',yaw=0,roll=0,pitch=0){
    const a=cos(yaw),b=sin(yaw),f=cos(roll),g=sin(roll),j=cos(pitch),l=sin(pitch)
    const pt=(i,t,q)=>{
      const u=i*w*.5,v=t*h*.5,r=q*d*.5
      const X=u*f-v*g,Y=u*g+v*f,Z=r*j+Y*l
      return [x+X*a+Z*b,y+Y*j-r*l,z+Z*a-X*b]
    }
    const A=pt(-1,-1,1),B=pt(1,-1,1),C=pt(1,1,1),D=pt(-1,1,1)
    const E=pt(1,-1,-1),F=pt(-1,-1,-1),G=pt(-1,1,-1),H=pt(1,1,-1)
    const shade=min(1,.97+h*.006)
    this.quad(A,B,C,D,c,k,undefined,null,shade);this.quad(B,E,H,C,c,k,undefined,null,shade)
    this.quad(E,F,G,H,c,k,undefined,null,shade);this.quad(F,A,D,G,c,k,undefined,null,shade)
    this.quad(D,C,H,G,c,k);this.quad(F,E,B,A,c,k)
    return this
  }
  pipe(c,a,b,r,k='solid',n=8,r2=r,caps=true){
    const u=unit(...sub(b,a)),v=unit(...cross(u,abs(u[1])<.94?[0,1,0]:[1,0,0])),w=cross(u,v)
    let pa,pb,pn
    for(let i=0;i<=n;i++){
      const ang=i*tau/n,norm=v.map((t,j)=>t*cos(ang)+w[j]*sin(ang))
      const qa=a.map((t,j)=>t+r*norm[j]),qb=b.map((t,j)=>t+r2*norm[j])
      if(i>0){
        this.quad(pa,qa,qb,pb,c,k,undefined,[pn,norm,norm,pn])
        if(caps){
          this.quad(a,qa,pa,a,c,k,undefined,[u,u,u,u].map(vec=>vec.map(x=>-x)))
          this.quad(b,pb,qb,b,c,k,undefined,[u,u,u,u])
        }
      }
      pa=qa;pb=qb;pn=norm
    }
    return this
  }
  post(c,x,y,z,r,h,k='solid',n=9,r2=r){
    return this.pipe(c,[x,y-h*.5,z],[x,y+h*.5,z],r,k,n,r2)
  }
  text(label,x,y,z,w,h,yaw=0,bg='#112437',fg='#f4f4ed',size=44,tilt=0,paint){
    let atlas=this.labels.at(-1),uv=atlas?.stamp(label,bg,fg,size,paint,w/h)
    if(!uv){atlas=new Signs();this.labels.push(atlas);uv=atlas.stamp(label,bg,fg,size,paint,w/h)}
    return this.face(0xffffff,x,y,z,w,h,yaw,atlas.mat,tilt,uv)
  }
  finish(shadow=true){
    for(const [key,p] of this.parts){
      const geo=new T.BufferGeometry()
      for(const [name,arr,size] of [['position',p.pos,3],['normal',p.norm,3],['color',p.colors,3],['uv',p.tex,2]])
        geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
      geo.setIndex(p.index)
      geo.computeBoundingSphere()
      const mesh=new T.Mesh(geo,finish(key))
      mesh.castShadow=shadow&&!mesh.material.transparent&&!mesh.material.isMeshBasicMaterial
      mesh.receiveShadow=!mesh.material.isMeshBasicMaterial
      mesh.userData.infrastructure=true
      this.parent.add(mesh)
    }
    this.parts.clear()
    return this.parent
  }
}
let shade
export function shadow(k,x,y,z,w,d,angle=0){
  if(!shade){
    const {ctx,map}=sheet(128,128),r=ctx.createRadialGradient(64,64,0,64,64,64)
    r.addColorStop(0,'#10182398');r.addColorStop(.48,'#11172772');r.addColorStop(1,'#0b152100')
    ctx.fillStyle=r;ctx.fillRect(0,0,128,128)
    shade=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  }
  k.pad(0xffffff,x,y,z,w,d,shade,angle)
}
