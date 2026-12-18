import {reflectable} from './reflection.js'
import * as T from 'three'
import {Masonry} from './districtMesh.js'
import {airfieldReserve} from './airfields.js'
import {fields} from './landuse.js'
import {height,random,shore} from './world.js'
import {terrainHeight} from './terrain.js'

const {min,max,abs,round,floor,sin,cos,PI,hypot}=Math
const cream=0xf2eedc,stone=0x8d806e,iron=0x3b403e,oak=0x6d5036,tile=0x9a4928
const slate=0x414f56,white=0xffffff,coal=0x1f2929,wood=0xae8f68,zinc=0xb3b8b6
const paint=0x91372a
function gable(m,x,z,w,d,y,rise,color,lod,roof=slate){
  for(const t of [-1,1]){
    const a=x-t*w*.5,b=x+t*w*.5,c=z+t*d*.5
    m.quad([a,y,c],[b,y,c],[x,y+rise,c],null,color)
    const v=z+t*(d*.5+.6),X=b+t*.56
    m.quad([X,y-.16,v],[X,y-.16,2*z-v],[x,y+rise+.17,2*z-v],[x,y+rise+.17,v],roof,18,round(d/4),round(w/7))
    m.beam([a-t*.56,y-.16,v],[x,y+rise+.17,v],.19,cream)
    m.beam([b+t*.56,y-.16,v],[x,y+rise+.17,v],.19,cream)
    m.box(X,y-.32,z,.22,.27,d+1.28,iron,-2,true)
    if(lod<2){
      m.box(b+t*.2,.03,z+d*.5-.39,.18,y,.18,iron,-2)
      m.box(x,y+.14,c,.16,rise-.26,.19,cream)
      m.box(x,y,c,w+.24,.25,.24,cream)
      if(rise>2.8){
        m.wall(x-t*1.31,c+t*.11,x+t*1.31,c+t*.11,y+.6,1.65,zinc,2)
        for(const k of [-1,1])m.box(x+k*1.32,y+.56,c,.17,1.82,.33,cream)
      }
    }
  }
  m.box(x,y+rise,z,.45,.31,d+1.29,iron,-2)
}
function silo(m,x,y,z,r,h,lod){
  const n=lod<2?20:10
  m.drum(x,y,z,r*2.24,.52,r*2.24,stone,n)
  m.drum(x,y+.49,z,r*2,h,r*2,zinc,n,1,-2)
  m.drum(x,y+h+.48,z,r*2.17,r*.86,r*2.17,iron,n,.141,-2)
  m.drum(x,y+h+.41+r*.86,z,r*.37,.5,r*.37,cream,n,1,-2)
  if(lod===3)return
  for(let i=0;i<h;i+=lod===2?2.7:1.06){
    m.drum(x,y+i+.5,z,r*2+.09,.095,r*2+.09,0x707976,n,1,-2,1,0,false)
  }
  for(const k of [-1,1])m.box(x+.341*k,y,z+r+.14,.074,h+1.61,.074,iron,-2)
  if(lod<2)for(let j=.31;j<h+1.36;j+=.362){
    m.box(x,y+j,z+r+.18,.76,.043,.081,iron,-2)
  }
  m.box(x,y+h+.52,z+r,.98,.131,.961,iron,-2)
  m.box(x,y+h*.62,z+r+.04,1.77,.63,.18,0x32676d)
}
function barnDoors(m,x,z,w,y,lod,accent){
  m.wall(x-w*.5,z,x+w*.5,z,.07,y,0x74352a)
  for(const s of [-1,1]){
    const l=x+s*w*.251
    m.box(l,.06,z+.031,w*.489,y,.09,accent)
    if(!lod)for(let j=-4;j<=4;j++){
      m.box(l+w*j*.05,.09,z+.093,.024,y,.027,0x522b1f)
    }
    m.box(x+s*w*.5,0,z+.116,.21,y+.27,.28,cream)
    m.box(l,y-.76,z+.123,w*.339,.62,.035,coal,-3)
    if(lod<2){
      for(const k of [-1,1])m.beam([l+k*w*.224,.24,z+.17],[l-k*w*.224,y-1.03,z+.17],.116,cream)
      m.box(x+s*.15,y*.43,z+.19,.097,.43,.075,coal,-2)
    }
  }
  for(const Y of [.11,y-1.02,y])m.box(x,Y,z+.161,w+.51,.19,.21,cream)
  m.box(x,0,z+.156,.154,y,.22,cream)
  m.box(x,y+.19,z+.21,w*1.32,.136,.24,coal,-2)
}
function mill(m,q,lod){
  const n=lod>=2?12:22
  m.drum(0,q.low-q.base-.4,0,12.1,q.base-q.low+1.4,12.1,stone,n,1,-1)
  m.drum(0,.95,0,11.2,14.86,11.2,0xe1d2b2,n,.55)
  m.drum(0,15.69,0,7.33,.78,7.33,oak,n)
  m.drum(0,16.47,0,7.51,2.4,7.51,slate,n,.42,-2)
  m.drum(0,18.87,0,3.2,.44,3.2,tile,n)
  m.drum(0,7.61,0,12.19,.41,12.19,oak,n)
  m.drum(0,8.91,0,12.25,.132,12.25,iron,n,1,-1,1,0,false)
  if(lod<3)for(let i=0;i<21;i++){
    const a=i*2*PI/21,s=sin(a),c=cos(a)
    m.box(s*6,7.9,c*6,.109,1.11,.109,iron)
    m.beam([s*4.97,5.81,c*4.97],[s*5.98,7.85,c*5.98],.126,oak)
    if(i%5===0)for(const y of [4.05,10.68]){
      const r=5.76-.169*y
      m.quad([s*r-c*.52,y,c*r+s*.52],[s*r+c*.52,y,c*r-s*.52],
        [s*(r-.28)+c*.52,y+1.65,c*(r-.28)-s*.52],[s*(r-.28)-c*.52,y+1.65,c*(r-.28)+s*.52],iron,2)
    }
  }
  m.box(0,-.22,5.13,2.51,3.59,.93,oak)
  m.wall(-1.04,5.612,1.04,5.612,.02,3.13,0xb79f7b,11)
  m.wall(-2.49,5.27,2.49,5.27,4.86,.84,white,58)
  m.beam([0,14.5,1.05],[0,14.5,7.55],.49,iron,-2,12)
}
export function farmstead(m,q,lod){
  const {form,width:w,depth:d,seed}=q
  if(form==='mill')return mill(m,q,lod)
  const low=min(-.65,q.low-q.base-.5)
  const cottage=form==='cottage',grain=form==='granary'
  const X=cottage?0:grain?-4.11:-4
  const W=cottage?w:grain?19.5:20
  const h=cottage?6.92:7.63
  const accent=cottage?0xc7a777:grain?0x97a7a0:seed%2?paint:0x5d705f
  m.box(0,low,0,w,.24-low,d,stone)
  if(cottage){
    m.box(0,0,0,w,h,d,stone)
    for(const t of [-1,1]){
      m.wall(-t*w/2,t*(d/2+.018),t*w/2,t*(d/2+.018),.26,h-.26,0xf7dbad,0,5,2)
      m.wall(t*(w/2+.018),t*d/2,t*(w/2+.018),-t*d/2,.26,h-.26,0xf7dbad,0,3,2)
      m.box(t*(w/2-2),h,0,1.25,4.6,1.15,0xaa5d46)
      for(const a of [-1,1])m.drum(t*(w/2-2)+a*.29,h+4.55,0,.44,.91,.44,tile,8)
    }
    gable(m,X,0,w,d,h,3.84,0x9c6953,lod,0xbbb7b2)
    m.box(0,0,d*.5+.12,3.21,3.38,.36,0xd8c199)
    m.wall(-1.04,d*.5+.31,1.04,d*.5+.31,.19,2.95,0xb7ca9f,11)
    m.box(0,3.24,d*.5+.49,3.58,.32,1.28,slate,-1,true)
    return
  }
  const ridge=W*.218
  m.box(X,.21,0,W,h-.21,d,accent)
  gable(m,X,0,W,d,h,ridge,accent,lod,grain?0xa2a6ae:0x847a71)
  for(const t of [-1,1]){
    const x=X+t*W*.5
    m.wall(x+t*.02,d*.5*t,x+t*.02,-d*.5*t,3.92,2.93,cream,2,4)
    m.box(x-.03*t,.2,d*.5,.38,h,.28,cream)
    if(lod<2){
      for(let u=-d*.5;u<=d*.5;u+=2)m.box(x,0,u,.199,h,.107,cream)
      for(let i=1;i<27;i++)m.box(X-W/2+i*W/27,.21,t*d*.5,.064,h-.24,.061,grain?zinc:0x512b25)
    }
  }
  barnDoors(m,X,d*.5+.099,7.28,5.52,lod,grain?0x697b7d:paint)
  m.wall(X-4.23,d*.5+.18,X+4.23,d*.5+.18,6.25,1.18,white,grain?59:60)
  if(grain){
    silo(m,10.06,.22,-3.64,3.44,15.61,lod)
    silo(m,10.06,.22,3.74,3.44,11.41,lod)
    m.beam([4,10,-3.64],[10,18,-3.64],.48,iron,-2,8)
  }else{
    m.box(9.94,.22,0,7.89,4.15,d,0xcba682)
    m.wall(6.09,d/2+.02,13.89,d/2+.02,.28,3.82,0x5f7776,19)
    m.quad([5.55,6.51,d/2+.45],[14.4,4.41,d/2+.45],[14.4,4.41,-d/2-.45],[5.55,6.51,-d/2-.45],0xb49c8a,18,2,4)
    m.quad([5.73,4.3,d/2],[14.21,4.3,d/2],[5.73,6.52,d/2],null,oak)
    m.drum(X,h+ridge-.42,0,2.2,1.98,2.2,cream,8)
    m.drum(X,h+ridge+1.55,0,2.64,1.68,2.64,slate,8,.09,-2)
  }
}
export function windmills(scene,w,material){
  const m=new Masonry()
  for(let k=0;k<4;k++){
    const angle=PI*.5*k
    m.local({})
    const pt=(u,v,z)=>[cos(angle)*u-sin(angle)*v,sin(angle)*u+cos(angle)*v,z]
    const wood=0x794b31
    m.beam(pt(0,-1,0),pt(0,12.83,0),.211,wood,-1,6)
    m.quad(pt(.21,3,0),pt(2.1,3,-.42),pt(2.1,12.46,-.42),pt(.21,12.46,0),0xf3e6c7,-6)
    m.quad(pt(2.1,3,-.42),pt(.21,3,0),pt(.21,12.46,0),pt(2.1,12.46,-.42),0xcbb797,-6)
    for(let i=0;i<12;i++){
      const r=2.98+i*.87
      m.beam(pt(-.34,r,.052),pt(2.19,r,-.395),.062,wood)
    }
    m.beam(pt(2.1,3,-.42),pt(2.1,12.59,-.42),.081,wood)
  }
  m.beam([0,0,-.91],[0,0,.52],.73,iron,-2,12)
  m.box(0,-.35,.42,.77,.72,.41,wood)
  const geo=m.finish(),objects=[]
  for(const q of w.farms.filter(b=>b.form==='mill')){
    const mesh=new T.Mesh(geo,material)
    // The museum mill has a public path under the sails. The tips pass
    // above the canopy at every angle, with the hub still on its axle.
    if(q.name==='Alder Mill')mesh.scale.set(.75,.75,1)
    mesh.position.set(q.x+7.44*q.s,q.base+14.5,q.z+7.44*q.c)
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(reflectable(mesh));objects.push({mesh,q})
  }
  return (p,q,t)=>{
    for(const {mesh,q:b} of objects){
      mesh.visible=(p.x-b.x)**2+(p.z-b.z)**2<(q.range*1.58+273)**2
      if(mesh.visible)mesh.rotation.set(0,b.yaw,t*.41+b.seed*.00001,'YXZ')
    }
  }
}

function straw(m,q,lod){
  const n=lod<2?17:9,r=.88,y=.811
  for(let j=0;j<n;j++){
    const a=j*2*PI/n,b=(j+1)*2*PI/n
    const p=t=>[r*cos(t),y+r*sin(t)]
    const [u,v]=p(a),[U,V]=p(b)
    const col=[0xc9994d,0xcca454,0xc1964e,0xc79e50][j%4]
    m.quad([u,v,-.9],[U,V,-.9],[U,V,.9],[u,v,.9],col)
    for(const side of [-1,1]){
      m.quad([0,y,.9*side],[u*side,v,.9*side],[U*side,V,.9*side],null,0xdbb766)
      if(lod<2)for(let step=1;step<=4;step++){
        const k=side*step*.215,z=.906*side
        m.beam([u*k,y+(v-y)*abs(k),z],[U*k,y+(V-y)*abs(k),z],.014,0xae8041)
      }
    }
  }
  if(lod<2)for(const side of [-1,1])m.beam([0,y,side*.56],[0,y,side*.614],.889,0x856c40,-1,18)
}
function boundary(m,q,lod){
  m.local({})
  for(const [a,b] of q.spans){
    const [x,y,z]=a,[X,Y,Z]=b
    m.box(x,y-.29,z,.173,1.51,.173,oak)
    m.box(X,Y-.29,Z,.173,1.51,.173,oak)
    for(const d of [.54,1.04])m.beam([x,y+d,z],[X,Y+d,Z],.091,wood)
    if(!lod&&q.seed%3===1)m.beam([x,y+.22,z],[X,Y+1.04,Z],.076,oak)
  }
}

export function addFields(w,place,obstacle,open){
  const r=random(198796)
  const strawBales=[],fences=[]
  const sample=(x,z,yaw=0)=>({x,z,base:terrainHeight(x,z),yaw,seed:floor(r()*1e5)})
  for(const b of w.farms){
    if(b.form==='dairy'||b.form==='granary')r() // Preserve the original planting sequence.
    for(const t of [-1,1])for(let k=0;k<6;k++){
      const u=b.x+t*b.c*(b.width*.5+5+r()*5)-b.s*k*4
      const v=b.z-t*b.s*(b.width*.5+5+r()*5)-b.c*k*4
      if(open(u,v,2.52))place(r()<.46?'cypress':'oak',u,v,r()*PI,.66+r()*.54)
    }
  }
  for(const field of fields()){
    const {points:a,x,z,type,angle}=field
    if(type===5||type===1&&field.id%3===0){
      for(let j=0;j<11;j++){
        const u=x+r()*84-42,v=z+r()*81-40
        if(!open(u,v,2))continue
        strawBales.push(sample(u,v,angle+r()*.45))
        for(const t of [-1,1])obstacle(u+sin(angle)*t*.48,v+cos(angle)*t*.48,.75)
      }
    }
    const seed=floor(1000*r())
    const spans=[]
    for(let i=0;i<a.length;i++){
      const [x0,z0]=a[i],[x1,z1]=a[(i+1)%a.length]
      const dx=x1-x0,dz=z1-z0
      // Keep only one of each pair of facing boundaries. Leave regular
      // openings for farm traffic, and wide verges at road junctions.
      if(dx*1.6+dz<0||r()<.115)continue
      if(airfieldReserve(x0,z0,8)||w.shore(x0,z0)<25||!w.clearOfRoads(x0,z0,10)||w.solid(x0,z0,6))continue
      const length=hypot(dx,dz)
      const fenced=seed%3===1
      const count=Math.ceil(length/(fenced?3.94:1.68))
      for(let j=0;j<count;j++){
        const u=x0+dx*j/count,v=z0+dz*j/count
        if(airfieldReserve(u,v,5)||w.tractors.some(t=>(t.x-u)**2+(t.z-v)**2<132)||!w.clearOfRoads(u,v,7.1)||w.solid(u,v,3.4))continue
        if(fenced){
          const X=u+dx/count,Z=v+dz/count
          if(!w.clearOfRoads(X,Z,6.62)||w.solid(X,Z,2.5))continue
          spans.push([[u,height(u,v)-.086,v],[X,height(X,Z)-.086,Z]])
          for(let k=0;k<4;k++)obstacle(u+k*dx/count/4,v+k*dz/count/4,.239)
        }else{
          place('hedge',u,v,r()*PI,.66+r()*.47,height(u,v)-.1)
        }
        if(j===0&&r()<.245&&open(u,v,1.72))
          place(r()<.27?'fir':'oak',u,v,r()*PI,.52+r()*.86)
      }
    }
    if(spans.length)fences.push({x,z,spans,seed})
  }
  for(const road of w.roads)if(road.zone&&road.rural){
    for(let i=6;i<road.points.length-9;i+=2+floor(r()*4)){
      if(r()<.27)continue
      const p=road.points[i],a=p.yaw,t=r()<.5?1:-1
      for(let j=0;j<4;j++){
        const offset=road.width*.5+6.6+r()*9.5
        const k=j*2.2
        const x=p.x+t*cos(a)*offset+k*sin(a),z=p.z-t*sin(a)*offset+k*cos(a)
        if(!open(x,z,2.4))continue
        const kind=r()<.16?'hedge':r()<.32?'fir':'oak'
        if(j===0||r()<.24||kind==='hedge')place(kind,x,z,r()*PI,.44+.84*r())
      }
    }
  }
  // The shade trees continue through the public squares. Gaps match the
  // two central footpaths in the landscape atlas.
  for(const b of w.green)for(let i=0;i<95;i++){
    const a=(r()-.5)*b.width,t=(r()-.5)*b.depth
    if(abs(a)<5||abs(t)<5)continue
    const x=b.x+b.c*a+b.s*t,z=b.z-b.s*a+b.c*t
    if(open(x,z,3.46))place('oak',x,z,r()*PI,.89+r()*.64)
  }
  return {strawBales,fences}
}

export function registerFarms(w,register){
  for(const q of w.farms)register(q,123,'farm',farmstead)
  for(const q of w.farmLife.strawBales)register(q,148,'bales',straw)
  for(const q of w.farmLife.fences)register(q,184,'fence',boundary)
}
export const ruralModels={farmstead,straw,boundary}
