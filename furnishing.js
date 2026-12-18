import * as T from 'three'
import {Masonry} from './districtMesh.js'
import {random} from './world.js'
import {colors,sides,tau,sign,arch,fixture,pot} from './interiorKit.js'
import {artefact} from './reef.js'
import {createActor} from './actors.js'
import {diveSites} from './diveSites.js'
const {plaster,stone,slate,navy,teal,oak,walnut,brass,steel,iron,black,green,orange,blue,red,white,warm,aqua,deep}=colors
const {min,max,abs,PI,sin,cos,hypot,floor}=Math
function barrel(m,x,y,z,r=.37){
  m.drum(x,y,z,r*1.75,r*1.36,r*1.75,oak,14,1.16,1)
  m.drum(x,y+r*1.36,z,r*2,r*1.36,r*2,walnut,14,.89,1)
  for(const t of [.17,.9,1.73,2.46]){
    const width=r*(t<.31||t>2.35?1.88:2.04)
    m.drum(x,y+r*t,z,width,r*.15,width,iron,14,1,3)
  }
  m.drum(x,y+2.71*r,z,1.67*r,.028,r*1.67,oak,14,1,1)
}
function crate(m,x,y,z,w,d,h,fruit){
  m.box(x,y,z,w,.064,d,walnut,1)
  for(const s of sides)for(const k of sides)m.box(x+s*(w/2-.046),y,z+k*(d/2-.042),.079,h,.077,walnut,1)
  for(let j=0;j<3;j++)for(const s of sides){
    m.box(x,y+j*h/3,z+s*d*.5,w,h*.271,.049,oak,1)
    m.box(x+s*w*.5,y+j*h/3,z,.045,h*.271,d,oak,1)
  }
  if(fruit){
    m.box(x,y+.074,z,w-.08,h-.134,d-.094,fruit)
    const nx=max(2,floor(w/.135)),nz=max(2,floor(d/.135))
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const a=x-w/2+(i+.5)*w/nx,b=z-d/2+(j+.5)*d/nz
      m.drum(a,y+h-.073+.013*sin(j+i*1.55),b,.137,.121,.137,fruit,7,.626)
      m.beam([a,y+h+.028,b],[a+.043,y+h+.084,b],.014,green)
    }
  }
}
function sack(m,x,y,z){
  m.drum(x,y,z,.487,.615,.597,0xd5c397,10,1.18)
  m.drum(x,y+.608,z,.579,.171,.697,0xead196,10,.376)
  m.drum(x,y+.77,z,.212,.084,.265,0xaa8752,9,1.67)
  m.drum(x,y+.441,z,.573,.047,.681,red,10,.98)
}
function food(m,x,y,z){
  m.drum(x,y,z,.594,.088,.269,0xc78939,13,1.07)
  m.drum(x,y+.087,z,.647,.087,.283,0xe5aa53,12,.667)
  for(let i=-1;i<=1;i++)m.beam([x+i*.118-.049,y+.172,z-.079],[x+i*.118+.012,y+.174,z+.079],.016,white)
}
function bottle(m,x,y,z,c){
  m.drum(x,y,z,.135,.296,.135,c,10,1,3)
  m.drum(x,y+.295,z,.136,.079,.136,c,10,.41,3)
  m.drum(x,y+.369,z,.049,.086,.049,c,8,1,3)
  m.drum(x,y+.431,z,.057,.057,.057,brass,8,1,3)
  m.drum(x,y+.091,z,.14,.119,.14,plaster,9)
}
function bell(m,x,y,z,r){
  const b=(h,w,d)=>m.drum(x,y+h*r,z,w*r,.233*r,w*r,brass,20,d/w,3)
  b(0,1.46,1.12);b(.226,1.12,.925);b(.451,.925,.86);b(.678,.859,.77);b(.902,.77,.226)
  m.drum(x,y-.239*r,z,.124*r,.388*r,.124*r,iron,8)
  m.drum(x,y-.245*r,z,.187*r,.16*r,.187*r,iron,9)
}
function deskBook(m,x,y,z){
  m.box(x,y,z,.773,.057,.517,walnut,1)
  for(const s of sides){
    m.box(x+s*.18,y+.051,z,.344,.067,.49,white,0)
    for(let i=0;i<12;i++)m.box(x+s*.18,y+.118,z-.181+i*.033,.258,.004,.008,iron)
    m.box(x,y+.13,z,.016,.008,.6,red)
  }
}
function ring(m,x,y,z,r,b,c,segments=32){
  const point=t=>[x+r*cos(t),y+r*sin(t),z]
  for(let i=0;i<segments;i++)m.beam(point(i*tau/segments),point((i+1)*tau/segments),b,c,3,6)
}
function cog(m,r,n,c){
  ring(m,0,0,0,r*.9,r*.103,c,32)
  for(let i=0;i<n;i++){
    const a=i*tau/n
    const point=t=>[cos(a)*t,sin(a)*t,0]
    m.beam(point(r*.933),point(r*1.065),r*.087,c,3,5,true)
    if(i%4===0)m.beam([0,0,0],point(r*.91),r*.062,c,3)
  }
  m.beam([0,0,-.181],[0,0,.173],r*.169,iron,3,12,true)
  m.beam([0,0,.158],[0,0,.216],r*.113,brass,3,9,true)
}
function hanging(m,x,z,w,h){
  m.box(x,0,z,w,h,.157,deep,1)
  for(const s of sides){
    m.box(x+w*.481*s,.03,z+.097,.046,h-.062,.034,brass,3)
    m.box(x,h*.5+s*(h*.5-.073),z+.095,w-.049,.062,.046,brass,3)
  }
}
function chair(m,x,z){
  m.drum(x,.422,z,.601,.127,.592,red,14,.98)
  for(const s of sides)for(const k of sides)m.box(x+.181*s,0,z+.175*k,.044,.46,.05,walnut,1)
  m.box(x,.464,z+.257,.578,.57,.086,walnut,1)
}
function machine(m,q,spin,record){
  const x=q.width/2,z=q.depth/2,press=q.id===2
  const r=min(1.36,.238*x)
  for(const k of sides)for(const l of sides){
    const u=k*(x-.471),v=l*z*.511
    m.box(u,0,v,.407,q.head,.37,walnut,1)
    barrel(m,k*(x-.75),0,l*(z-.83),min(.58,r*.53))
  }
  const y=min(3.27,q.head*.56)
  m.box(0,0,-z+.581,x*1.92,q.head-.33,.921,walnut,1)
  for(const k of sides){
    m.box(k*1.68,0,-z+1.08,.272,y*1.72,.384,oak,1)
    m.beam([k*1.69,y*1.42,-z+1.17],[0,y*1.67,-z+1.17],.084,brass,3)
  }
  spin(0,y,-z+1.28,b=>cog(b,r,32,brass),(a,t)=>a.rotation.z=t*(press?.113:.277))
  spin(1.456*r,y+.28,-z+1.27,b=>cog(b,r*.45,16,steel),(a,t)=>a.rotation.z=t*(press?-.226:-.554))
  const u=q.nav[0].u,v=q.nav[0].v
  m.drum(u,1.161,v,1.42,.258,1.42,stone,18,1,2)
  spin(u,1.421,v,b=>{
    b.drum(0,0,0,1.25,.262,1.25,press?oak:stone,20,1,press?1:2)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      b.beam([0,.264,0],[.617*sin(a),.264,.617*cos(a)],.018,iron)
    }
  },(a,t)=>a.rotation.y=t*(record.production[press?'oil':'flour']?2.03:.162))
  m.drum(u,1.456,v,.154,1.36,.154,iron,9,1,3)
  if(press){
    for(let i=0;i<9;i++)m.drum(u,1.73+i*.067,v,.172,.034,.172,brass,10,1,3)
    m.beam([u-.69,2.431,v],[u+.69,2.431,v],.06,walnut,1)
    crate(m,-u,1.17,v,1.05,.735,.311,green)
    for(const k of sides)bottle(m,-u+.67*k,1.166,v,0x737120)
  }else{
    m.drum(u,2.083,v,.25,.603,.25,oak,10,5.5,1)
    for(const k of [-.47,0,.47])sack(m,-u+k,1.17,v)
  }
}
function foodHall(m,q){
  const market=q.id===6,restaurant=q.id===10
  const rnd=random(13041)
  const x=q.width*.5,z=q.depth*.5
  for(const {u,v} of q.furniture.slice(2)){
    if(restaurant){
      m.drum(u,0,v,.533,.112,.533,brass,12,.887,3)
      m.drum(u,.112,v,.116,.783,.116,iron)
      m.drum(u,.869,v,1.427,.093,1.427,plaster,22,1,4)
      for(const k of sides){
        chair(m,u+1.01*k,v)
        m.drum(u+.424*k,.964,v,.376,.024,.376,white,16,1.11)
        m.drum(u+.424*k,.989,v,.355,.012,.355,stone,16,.948)
        m.beam([u+.221*k,.97,v-.291],[u+.581*k,.97,v-.291],.019,steel,3)
        m.drum(u+.216*k,.969,v+.341,.067,.19,.067,brass,12,1.36,3)
      }
      bottle(m,u,.963,v+.144,teal)
      m.drum(u,.963,v-.138,.063,.311,.063,white,9)
      m.drum(u,1.275,v-.138,.046,.074,.046,warm,8,.063,6)
    }else{
      m.box(u,0,v,2.071,.869,1.264,walnut,1)
      for(const k of sides)crate(m,u+k*.51,.883,v,.946,1.12,.377,[0xb64230,0xee8527,0x6a8c27,0xe1ac24][floor(rnd()*4)])
      for(const k of sides)m.box(u+1.018*k,0,v,.084,2.59,.087,teal,3)
      for(let i=-4;i<=4;i++){
        m.box(u+i*.242,2.568,v,.248,.084,1.831,i%2?white:teal,0,true)
        m.box(u+i*.242,2.313,v+.874,.242,.26,.053,i%2?white:teal,0,true)
      }
    }
  }
  const [a,b]=q.nav
  for(const k of sides){
    crate(m,a.u+.649*k,1.167,a.v,1.17,.857,.212,market?orange:null)
    if(!market)for(let i=0;i<3;i++)food(m,a.u+.649*k,1.301,a.v+.261*(i-1))
    if(market)crate(m,b.u+.649*k,1.167,b.v,1.17,.917,.212,green)
    else pot(m,b.u+.826*k,1.173,b.v,.576)
  }
  for(const k of sides){
    const u=k*x*.507
    m.box(u,0,-z+.43,4.33,3.22,.516,walnut,1)
    for(let i=0;i<5;i++){
      m.box(u,.56+i*.557,-z+.745,4.36,.064,.363,oak,1)
      for(let j=-7;j<=7;j++)if(rnd()>.17)bottle(m,u+j*.252,.631+i*.557,-z+.761,j%3===0?green:j%2?oxide:teal)
    }
  }
}
const oxide=0x884c36
function archive(m,q,d,root,spin){
  const x=q.width/2,z=q.depth/2
  const [a,b]=q.nav
  deskBook(m,a.u,1.172,a.v)
  for(const k of sides)m.drum(b.u+.727*k,1.168,b.v,.125,.81,.125,brass,9,1,3)
  if(q.id===3){
    for(const [i,item] of q.furniture.slice(2).entries()){
      const {u,v}=item,site=diveSites[i]
      m.box(u,0,v,1.62,.931,1.233,slate,2)
      m.box(u,.93,v,1.681,.092,1.309,brass,3)
      m.box(u,1.022,v,1.649,.08,1.247,stone,4)
      for(const s of sides)for(const k of sides)m.box(u+.779*k,1.087,v+s*.572,.041,1.473,.042,brass,3)
      m.box(u,2.554,v,1.641,.101,1.246,walnut,1,true)
      m.box(u,2.521,v,1.446,.043,.917,warm,6,true)
      if(d.unveiled.includes(i))artefact(m,i,u,1.103,v)
      else m.drum(u,1.108,v,.499,.043,.488,0x473636,16)
      sign(root,site.relic,u,.576,v+.625,1.429,.463,0,navy,site.name)
    }
    for(let i=-1;i<=1;i++)arch(m,i*6.51,0,-z+2.07,3.24,6.26,stone,.608)
    for(const k of sides)for(const t of [-1,0,1]){
      barrel(m,k*(x-1),0,z*.48*t,.501)
    }
  }
  if(q.id===9){
    const prints=[0,1,9,10]
    for(const [i,key] of prints.entries()){
      const u=(i-1.5)*4.91,v=-z+.49
      hanging(m,u,v,4.603,3.88)
      const src=d.photos[key]?.url
      if(src){
        const map=new T.TextureLoader().load(src)
        map.colorSpace=T.SRGBColorSpace
        const frame=new T.Mesh(new T.PlaneGeometry(4.28,2.408),new T.MeshBasicMaterial({map,toneMapped:false}))
        frame.position.set(u,2.28,v+.124);root.add(frame)
      }else{
        for(let j=0;j<18;j++){
          const h=.421+sin(j*23+i)*.258+sin(i+j)*.189
          m.box(u+(j-8.5)*.215,1.306,v+.133,.197,h,.062,j%2?brass:steel,3)
        }
        m.beam([u+1.048,2.78,v+.081],[u+1.048,2.78,v+.149],.387,warm,6,24,true)
      }
      sign(root,['Ruota del Sole','Falco','Atlas Tower','Meridian'][i],u,.646,v+.128,2.69,.491,0,navy,src?'From your collection':'Print space available')
    }
    for(const k of sides)pot(m,k*(x-1.13),0,.24,1.65)
  }
  if(q.id===7){
    for(const k of sides){
      const X=x*k*.5
      for(let i=0;i<6;i++){
        const u=X+(i-2.5)*.701
        m.drum(u,.023,-z+.853,.462,1.448,.462,i%2?orange:steel,14,1,3)
        m.drum(u,1.47,-z+.853,.462,.222,.462,i%2?orange:steel,14,.357,3)
        m.drum(u,1.673,-z+.853,.096,.231,.096,iron,9)
        m.drum(u,.67,-z+.853,.479,.137,.479,black,14)
      }
      m.box(X,2.07,-z+.74,5.22,.13,1.132,walnut,1,true)
      for(let i=0;i<5;i++){
        const u=X+(i-2)*.947
        m.box(u,2.19,-z+.933,.671,.112,.495,i%2?red:teal)
        m.box(u,2.31,-z+.933,.531,.117,.402,iron)
        m.box(u,2.34,-z+.715,.442,.111,.077,aqua)
      }
    }
    ring(m,a.u,1.683,a.v-.296,.441,.096,orange)
    for(let i=0;i<4;i++){
      const w=i*PI*.5
      m.beam([a.u+.43*cos(w),1.68+.43*sin(w),a.v-.296],[a.u+.473*cos(w),1.68+.473*sin(w),a.v-.296],.109,white)
    }
  }
  // A tabletop sailing chart with a raised profile of the island.
  m.box(b.u,1.178,b.v,1.279,.026,.748,blue)
  m.drum(b.u-.221,1.203,b.v,.687,.049,.572,green,11)
  m.drum(b.u+.303,1.211,b.v-.041,.546,.049,.467,stone,8)
}
function clock(m,q,spin){
  const v=-q.depth*.5+1.158,H=6.092,R=2.963
  hanging(m,0,v-.412,7.742,9.341)
  m.beam([0,H,v-.454],[0,H,v-.074],R,plaster,4,64,true)
  ring(m,0,H,v,R,.118,brass,60)
  ring(m,0,H,v,R*.838,.05,iron,42)
  for(let i=0;i<60;i++){
    const c=i*PI/30
    const pt=r=>[sin(c)*r,H+cos(c)*r,v]
    m.beam(pt(2.84),pt(i%5?2.732:2.562),i%5?.022:.069,iron,1,5)
  }
  for(let j=0;j<2;j++)spin(0,H,v+j*.12,b=>{
    b.box(0,-.392,0,j?.096:.148,j?2.847:2.017,.093,iron,3,true)
    b.beam([0,0,.039],[0,0,.138],.154,brass,3,12,true)
  },(o,t)=>o.rotation.z=-t*(j?.086:.00717)-1.363*j)
  spin(0,H-.129,v+.391,b=>{
    b.box(0,-4.87,0,.085,3.067,.087,brass,3)
    b.beam([0,-4.8,0],[0,-4.8,.21],.53,brass,3,24,true)
  },(o,t)=>o.rotation.z=.144*sin(t*PI))
  for(const k of sides){
    for(let j=0;j<2;j++)spin(k*(j?5.73:4.42),j?3.784:6.48,v+.424,b=>cog(b,j?1.734:1.184,j?32:24,j?brass:steel),
      (o,t)=>o.rotation.z=k*t*(j?.061:-.081))
    bell(m,k*7.88,2.881,v,1.811)
    m.drum(k*7.88,4.519,v,.171,5.866,.171,iron)
  }
  const [l,r]=q.nav
  cogDesk(m,l.u,l.v)
  for(let i=0;i<5;i++)bell(m,r.u+(i-2)*.51,1.283,r.v,.159+.021*i)
}
function cogDesk(m,x,z){
  m.drum(x,1.168,z,.931,.175,.931,brass,16,.75,3)
  ring(m,x,1.766,z,.437,.05,brass)
  for(let i=0;i<8;i++)m.beam([x,1.765,z],[x+.413*sin(i*PI/4),1.765+.413*cos(i*PI/4),z],.019,walnut)
}
function factory(m,q){
  const granary=q.id===12,x=q.width*.5,z=q.depth*.5
  const [l,r]=q.nav
  for(const k of sides){
    const X=k*(x-1.083)
    for(let j=-2;j<=2;j++){
      m.box(X,.028,j*1.896,1.486,.132,1.763,oak,1)
      for(let i=0;i<3;i++){
        if(granary){
          for(let b=0;b<3;b++)sack(m,X,.172+i*.741,j*1.896+.537*(b-1))
        }else crate(m,X,.162+i*.831,j*1.896,1.424,1.682,.818)
      }
    }
    for(let j=0;j<5;j++)barrel(m,x*.687*k+(j-2)*.796,0,z*.421,.436)
    const u=k*4.8
    if(granary){
      m.drum(u,.519,-z+1.659,1.086,2.286,1.086,steel,16,3.376,3)
      m.drum(u,2.78,-z+1.659,3.681,3.41,3.681,steel,18,1,3)
      for(let j=0;j<7;j++)m.drum(u,3.023+.468*j,-z+1.659,3.751,.071,3.751,iron,18)
      for(const l of sides)m.box(u+l*1.347,0,-z+1.366,.157,3.59,.156,iron,3)
    }else{
      for(let j=0;j<4;j++){
        hanging(m,u+(j-1.5)*1.878,-z+.434,1.812,3.77)
        for(let i=0;i<7;i++)m.box(u+(j-1.5)*1.878,.24+i*.476,-z+.612,1.673,.356,.364,i%2?teal:oak,1)
      }
    }
  }
  if(granary){
    for(const k of [-.671,0,.671])sack(m,l.u+k,1.17,l.v)
    deskBook(m,r.u,1.169,r.v)
  }else{
    deskBook(m,r.u,1.169,r.v)
    artefact(m,2,l.u,1.177,l.v)
  }
}

function observe(m,q,spin){
  const z=q.depth*.5
  for(const k of sides){
    m.beam([0,q.head-.146,0],[q.width*.436*k,4.435,0],.172,brass,3)
    m.beam([0,q.head-.146,0],[0,4.435,z*.896*k],.171,brass,3)
  }
  for(let j=0;j<3;j++)ring(m,0,4.592,-z+.963,1.45+.739*j,.052,brass,46)
  for(let j=0;j<7;j++){
    const r=1.45+.739*(j%3)
    spin(0,4.592,-z+1.053,b=>{
      b.drum(r,-.165,0,.364,.336,.364,[blue,orange,red,white][j%4],12,.742,3)
    },(a,t)=>a.rotation.z=j*.979+t*(.218/(j+1)))
  }
  const [l,r]=q.nav
  for(const k of [-1,0,1])m.beam([l.u,1.83,l.v],[l.u+k*.677,1.17,l.v+(k?.36:-.478)],.046,brass,3,8)
  m.beam([l.u,1.79,l.v+.81],[l.u,2.28,l.v-1.688],.18,brass,3,14,true)
  m.beam([l.u,2.272,l.v-1.67],[l.u,2.321,l.v-1.911],.239,iron,3,14,true)
  m.beam([l.u,1.767,l.v+.896],[l.u,1.738,l.v+1.024],.071,black,3,10,true)
  deskBook(m,r.u,1.181,r.v)
}
function workshop(m,q,root){
  const z=q.depth*.5
  for(const k of sides){
    for(let i=-1;i<=1;i++){
      const u=k*10.437+i*1.752
      m.box(u,0,-z+.721,1.726,2.287,1.29,k>0?red:teal,3)
      for(let n=0;n<7;n++){
        m.box(u,.208+n*.28,-z+1.398,1.588,.255,.112,black,3)
        m.box(u,.326+n*.28,-z+1.473,.837,.037,.037,steel,3)
      }
      for(let n=0;n<4;n++){
        m.drum(u,2.289+n*.299,-z+.77,1.12,.29,1.12,black,20)
        m.drum(u,2.468+n*.299,-z+.77,1.136,.037,1.136,iron,20)
      }
    }
    for(let j=0;j<2;j++){
      m.box(6.2+1.32*k,0,2.18+j*2.31-1.154,.248,2.673,.268,blue,3)
      m.box(6.2+1.32*k,2.41,2.18+j*2.31-1.154,.261,.118,.279,warm,6)
    }
  }
  for(let j=0;j<4;j++)for(let i=0;i<16;i++)m.box((i-7.5)*.485,j*.47+1.75,-z+.434,.502,.482,.098,(i+j)%2?plaster:black)
  m.box(6.2,.087,2.18,5.51,.213,2.763,slate,3)
  const car=createActor('car',7)
  car.rotation.y=PI/2
  car.position.set(6.2,.304,2.18)
  car.rig.driver.scale.setScalar(.001)
  root.add(car)
  deskBook(m,q.nav[1].u,1.168,q.nav[1].v)
  for(const n of [-1,0,1])ring(m,q.nav[0].u+n*.85,1.551,q.nav[0].v,.293,.097,black,20)
}
function chapel(m,q){
  const z=q.depth*.5
  for(const {u,v} of q.furniture.slice(2)){
    m.box(u,.471,v,3.48,.091,.659,oak,1)
    m.box(u,.551,v+.29,3.463,.533,.114,walnut,1)
    for(const k of sides)m.box(u+1.601*k,0,v,.163,1.146,.653,walnut,1)
  }
  for(let i=-2;i<=2;i++)arch(m,0,0,i*z*.424,5.449,11.85,stone,.551)
  const [a,b]=q.nav
  m.box(a.u,0,-z+1.48,4.39,3.348,2.75,stone,2)
  m.box(a.u,1.072,-z+2.89,2.586,1.775,.17,iron,2)
  arch(m,a.u,1.032,-z+3,1.205,2.277,stone,.331)
  m.box(a.u,1.174,-z+3.01,1.864,.371,.115,orange,6)
  for(let i=0;i<6;i++)food(m,a.u+(i%3-1)*.746,1.17,a.v+(i<3?.191:-.199))
  bell(m,b.u,3.23,-z+1.965,2.476)
  m.beam([b.u,5.799,-z+1.965],[b.u,11.99,-z+1.965],.117,brass)
  for(let i=0;i<8;i++)m.box(b.u+(i-3.5)*.303,1.196,b.v,.26,.073,.658,i%3?plaster:walnut)
}
export function furnishing(root,m,q,mat,d){
  const animations=[]
  const spin=(x,y,z,build,move)=>{
    const part=new Masonry()
    build(part)
    const model=new T.Mesh(part.finish(),mat)
    model.position.set(x,y,z);root.add(model)
    animations.push(t=>move(model,t))
  }
  if(q.id===0){
    for(let i=-2;i<=2;i++){
      const u=i*2.453
      m.box(u,0,-q.depth*.5+.672,1.853,2.751,.887,i%2?teal:red,1)
      m.box(u,1.192,-q.depth*.5+1.17,1.584,1.269,.134,navy)
      for(let j=0;j<3;j++)ring(m,u+(j-1)*.44,1.87,-q.depth*.5+1.264,.137,.038,j%2?brass:plaster)
    }
    cogDesk(m,q.nav[0].u,q.nav[0].v)
    deskBook(m,q.nav[1].u,1.168,q.nav[1].v)
  }
  if(q.id===1)observe(m,q,spin)
  if(q.id===2||q.id===11)machine(m,q,spin,d)
  if(q.id===3||q.id===7||q.id===9)archive(m,q,d,root,spin)
  if(q.id===4)workshop(m,q,root)
  if(q.id===5)chapel(m,q)
  if(q.id===6||q.id===10)foodHall(m,q)
  if(q.id===8)clock(m,q,spin)
  if(q.id>=12)factory(m,q)
  return t=>{for(const step of animations)step(t)}
}
