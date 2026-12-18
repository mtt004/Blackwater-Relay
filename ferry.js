import * as T from 'three'
import {reflectable} from './reflection.js'
import {Masonry} from './districtMesh.js'
import {ferryHull,ferryDeck as main,ferryUpper as upper,terminals,landingY} from './marine.js'
const {abs,min,max,hypot,ceil,sin,cos,PI}=Math
const cream=0xf5ecdc,white=0xffffff,navy=0x163446,black=0x17232d,zinc=0x9fa8ab,green=0x19695f
const hullRed=0x973927,trim=0xe5af52,glass=0x285264,safety=0xffae28,rubber=0x182026
const wood=0x946447,life=0xe95320,teak=0xb89a78,slate=0x406475,teal=0x158389
const sides=[-1,1]

function railing(m,a,b,detailed,paint=cream){
  const [x,y,z]=a,[u,v,w]=b
  const length=hypot(u-x,w-z),n=ceil(length/2.42)
  m.beam([x,y+1.046,z],[u,v+1.046,w],.058,paint,-2)
  if(!detailed)return
  for(const h of [.376,.72])m.beam([x,y+h,z],[u,v+h,w],.029,zinc,-2)
  for(let i=0;i<=n;i++){
    const t=i/n
    m.box(x+(u-x)*t,y+(v-y)*t,z+(w-z)*t,.067,1.074,.067,paint,-2)
  }
}

function lifebuoy(m,x,y,z){
  const at=i=>[x,y+.368*sin(i*PI/8),z+.368*cos(i*PI/8)]
  for(let i=0;i<16;i++)m.beam(at(i),at(i+1),.098,i%4===2?cream:life,-1,7)
  m.box(x,y-.472,z,.15,.104,.796,zinc,-2)
}

export function ferryModel(m,detail=true){
  m.local({seed:582})
  // Both ends can lead. Preserve the waterline chine through the flared
  // shoulders and turn the rubbing strake continuously around each stem.
  for(const k of sides){
    const point=([t,w],y,scale=1)=>[7.71*w*k*scale,y,28*t]
    for(let i=1;i<ferryHull.length;i++){
      const a=ferryHull[k>0?i:i-1],b=ferryHull[k>0?i-1:i]
      const strip=(lo,hi,color,start=1,end=1,mode=-2)=>m.quad(point(a,lo,start),point(b,lo,start),
        point(b,hi,end),point(a,hi,end),color,mode)
      strip(-2.8,.51,hullRed,.69,.923)
      strip(.51,3.59,navy,.923)
      strip(3.59,3.71,trim)
      strip(3.71,4.222,teal)
      strip(4.22,main,cream)
      const A=point(a,main),B=point(b,main)
      m.quad(A,B,[0,main,B[2]],[0,main,A[2]],teak)
      m.beam(point(a,2.69,.993),point(b,2.69,.993),.224,rubber,-6,6)
      if(detail){
        m.beam(point(a,main),point(b,main),.126,cream)
        m.beam(point(a,main+.019,.948),point(b,main+.019,.948),.055,safety)
      }
      if(k===-1&&A[2]<0&&B[2]>0){
        railing(m,A,[-7.71,main,-1.67],detail)
        railing(m,[-7.71,main,1.67],B,detail)
      }else railing(m,A,B,detail)
    }
    const z=28*k
    m.wall(-3.74*k,z,3.74*k,z,-2.65,7.46,navy,-2)
    m.box(0,4.157,z,7.546,.662,.124,cream)
    m.box(0,2.51,z,7.608,.406,.359,rubber)
    railing(m,[-3.74,main,z],[3.74,main,z],detail)
    m.wall(7.718*k,9.12*k,7.718*k,-9.12*k,2.89,.746,white,66)
    if(detail){
      for(let j=-6;j<=6;j++){
        const u=j*2.976
        m.beam([k*7.042,1.682,u],[k*7.532,1.682,u],.346,zinc,-2,10,true)
        m.beam([k*7.521,1.682,u],[k*7.568,1.682,u],.29,glass,-3,10,true)
      }
      for(const v of [-16.88,-9.87,9.87,16.88]){
        m.beam([k*7.45,4.796,v],[k*7.967,2.97,v],.048,black)
        m.beam([k*7.966,3.311,v],[k*7.723,1.108,v],.329,rubber,-6,8)
      }
      for(let i=-13;i<=13;i++){
        const w=abs(i)>11?5.55:abs(i)>10?6.86:7.247
        m.box(0,main+.003,i*1.953,w*2,.009,.019,wood)
      }
      for(let i=1;i<=19;i++)m.box(k*i*.361,main+.004,0,.009,.008,i<11?55.64:i<16?53.35:46,wood)
    }
  }

  // The saloon supports an open promenade, with small signs over the
  // stairwell doors and a broad, glazed wheelhouse above the sun deck.
  const room=(w,d,y,h,n,color,door=false)=>{
    m.box(0,y,0,w,h,d,color,-1,true)
    m.box(0,y+.311,0,w+.077,.089,d+.077,teal,-2)
    m.box(0,y+h-.52,0,w+.064,.447,d+.064,navy)
    m.box(0,y+h-.159,0,w+.221,.159,d+.221,cream,-2,true)
    for(const k of sides){
      const X=w*.5*k,Z=d*.5*k
      m.box(X,y+.88,0,.187,h-1.66,d-.75,glass,-3)
      m.box(0,y+.88,Z,w-.81,h-1.66,.184,glass,-3)
      if(!detail)continue
      for(let i=1;i<n;i++)m.box(X,y+.776,(i/n-.5)*(d-.65),.227,h-1.406,.102,cream,-2)
      for(let i=-2;i<=2;i++)m.box(i*(w-.67)/6,y+.777,Z,.092,h-1.414,.221,cream,-2)
      for(const v of [-1,1]){
        m.box(X,y+.52,Z*v*.93,.214,h-.716,.26,cream,-2)
        m.box(X,y+h-.605,Z*v*.773,.248,.086,.546,white,-4)
      }
      if(door){
        m.box(X,y+.018,0,.31,2.69,2.51,cream,-2)
        m.box(X,y+.031,0,.359,2.226,1.857,green,-2)
        for(const s of sides){
          m.box(X+k*.196,y+1.087,s*.45,.04,.969,.677,navy,-3)
          m.box(X+k*.235,y+.765,s*.117,.071,.47,.049,trim,-2)
        }
        m.wall(X+k*.196,k*1.431,X+k*.196,k*-1.431,y+2.362,.455,white,69)
      }
    }
  }
  room(9.92,28.4,main,3.495,15,cream,true)
  m.box(0,upper-.367,0,13.657,.314,32.64,cream,-2,true)
  m.box(0,upper-.053,0,13.487,.053,32.552,teak)
  room(7.862,17.44,upper,3.437,10,cream,true)
  room(9.2,13.5,upper+3.42,3.458,9,cream)
  m.box(0,15.407,0,10.34,.286,14.453,teal,-2,true)
  m.box(0,15.695,0,9.1,.22,12.864,cream,-2)
  for(const k of sides){
    // Short intake housings, deck seating, radar and navigation lamps.
    const v=11.8*k
    m.box(0,upper,v,2.88,1.431,2.16,navy,-2)
    m.box(0,upper+1.42,v,3.007,.231,2.263,teal,-2)
    if(detail)for(let j=0;j<5;j++)m.box(0,upper+.215+j*.229,v,2.53,.063,2.23,zinc,-2)
    railing(m,[6.665*k,upper,-16.171],[6.665*k,upper,16.171],detail)
    railing(m,[-6.671,upper,16.16*k],[6.671,upper,16.16*k],detail)
    m.wall(-k*3.552,8.803*k,k*3.552,8.803*k,upper+2.784,.591,white,66)
    m.box(k*4.849,15.639,0,.302,.241,.648,white,k>0?-5:-7)
    if(!detail)continue
    lifebuoy(m,6.581*k,upper+.633,-4.39)
    lifebuoy(m,7.609*k,main+.621,6.11)
    for(const side of sides){
      const x=4.08*side,z=19*k
      for(const a of sides)m.box(x+a*1.116,main,z,.111,.496,.536,navy)
      for(let j=-1;j<=1;j++)m.box(x,main+.465,z+j*.199,2.93,.072,.17,wood)
      for(let j=0;j<3;j++)m.box(x,main+.613+j*.143,z-.32*k,2.93,.116,.069,wood)
      for(const a of sides)m.box(x+a*1.309,main+.465,z-.32*k,.076,.545,.078,navy,-2)
      m.box(6.339*side,main,k*15.454,.163,3.527,.161,cream,-2)
      m.box(6.404*side,upper-.437,k*15.419,.598,.099,.234,white,-4)
    }
  }
  for(const x of sides){
    m.drum(x*2.78,15.81,1.43,1.789,1.18,1.784,teal,12,.857)
    m.drum(x*2.78,16.951,1.43,1.54,.263,1.544,cream,12)
    m.drum(x*2.78,17.214,1.43,1.603,.779,1.605,navy,12)
    m.drum(x*2.78,17.983,1.43,1.068,.173,1.061,black,10)
    m.beam([x*1.89,15.81,-2.91],[0,18.909,-2.91],.069,zinc)
  }
  m.drum(0,15.821,-2.91,.393,4.667,.393,cream,9,.416)
  m.box(0,18.58,-2.91,4.647,.153,.259,cream)
  m.box(0,19.84,-2.91,1.519,.152,.22,navy)
  m.box(0,20.452,-2.91,.255,.348,.251,white,-4)
  for(const s of sides){
    m.box(-7.596,main,s*1.675,.228,2.481,.228,safety)
    m.box(-7.596,main+2.399,s*1.675,.286,.185,.286,white,-4)
  }
  m.box(-7.596,main+2.236,0,.162,.408,3.404,green)
  m.wall(-7.506,1.651,-7.506,-1.651,main+2.25,.387,white,70)
}

function landing(m,d,id,detail){
  const start=d.shore,end=d.edge-18
  m.local({z:d.z,seed:228+id})
  const pt=(x,k,y=0)=>[x,landingY(d,x)+y,k*2.357]
  m.quad(pt(start,1),pt(end,1),pt(end,-1),pt(start,-1),teak)
  const n=ceil((end-start)/6.8)
  for(const k of sides){
    m.beam(pt(start,k,-.213),pt(end,k,-.213),.35,navy,-2)
    railing(m,pt(start,k),pt(end,k),detail,green)
    for(let j=1;j<=n;j++){
      const x=start+(end-start)*j/n
      m.drum(x,-2,k*2.054,.544,landingY(d,x)+2,.544,black,7)
      if(detail)m.beam([x,landingY(d,x)-.322,k*2.05],[x,1.17,-k*2.07],.159,green)
    }
    if(detail)for(let j=0;j<ceil((end-start)/.422);j++){
      const x=start+j*.422
      if(k===1)m.beam(pt(x,-1,.003),pt(x,1,.003),.023,wood)
    }
    const L=d.edge
    for(const x of [end+.769,L-.762]){
      m.drum(x,-2,k*5.208,.892,7.678,.892,navy,10)
      m.drum(x,5.66,k*5.208,.89,.217,.89,safety,10,.641)
      m.drum(x,5.877,k*5.208,.493,.245,.493,navy,10,.069)
      m.box(x,main,k*3.906,.142,3.278,.142,teal,-2)
      m.box(x,main+3.168,k*3.906,.273,.116,.36,white,-4)
    }
    railing(m,[end,main,k*5.817],[L,main,k*5.817],detail,green)
    railing(m,[end,main,k*2.356],[end,main,k*5.817],detail,green)
    railing(m,[L,main,k*5.817],[L,main,k*1.651],detail,green)
    m.box(L-.189,main,k*1.701,.216,1.331,.216,safety)
    m.box(L-9,.02,k*5.047,16.552,4.351,.412,navy,-2)
    m.box(L-9,main+.006,k*5.369,17.504,.019,.117,safety)
    if(detail){
      lifebuoy(m,L-.068,main+.664,k*3.26)
      for(let i=0;i<5;i++){
        const x=L-1.105-i*3.78
        m.box(x,.313,k*5.37,.489,3.986,.3,rubber)
      }
      m.box(L-9,main+3.162,k*4.619,17.75,.257,2.145,green,-2,true)
      m.box(L-9,main+3.411,k*4.619,17.802,.063,2.291,trim,-2,true)
      m.box(L-9,main,k*4.862,.157,3.294,.157,navy,-2)
      m.wall((L-9)-k*5,k*5.74,(L-9)+k*5,k*5.74,main+2.266,.88,white,67+id)
    }
  }
  m.box(d.edge-9,main-.658,0,18,.658,11.78,slate,-2,true)
  m.box(d.edge-9,main-.391,0,18.142,.126,11.907,cream,-2)
  m.box(d.edge-.643,main+.004,0,.117,.016,10.583,safety)
  for(const z of [-2.26,2.26])m.box(start+1,d.y,z,.243,3.469,.237,green,-2)
  m.box(start+1,d.y+2.661,0,.211,.829,4.811,green)
  m.wall(start+.884,-2.37,start+.884,2.37,d.y+2.691,.771,white,67+id)
  m.wall(start+1.115,2.37,start+1.115,-2.37,d.y+2.691,.771,white,66)
  if(detail)for(let i=0;i<43;i++)m.box(end+.405*i,main+.002,0,.019,.012,11.58,0x364954)
}

// One independently moving hull. Keep the distant silhouette and the
// full-detail passenger areas in separate shared-material draws.
export function ferryService(scene,material){
  const make=(label,build)=>{
    const m=new Masonry()
    build(m)
    const mesh=new T.Mesh(m.finish(),material)
    mesh.name=label;mesh.castShadow=mesh.receiveShadow=true
    reflectable(mesh,false,true)
    scene.add(mesh)
    return mesh
  }
  const ships=[true,false].map(near=>make('Alder Ferry · '+(near?'promenade':'distant'),m=>ferryModel(m,near)))
  for(const mesh of ships)mesh.userData.waterSolid=false
  const piers=terminals.map((d,i)=>make(d.name,m=>landing(m,d,i,true)))
  const ramp=make('Ferry boarding ramp',m=>{
    m.box(3.478,-.152,0,6.956,.16,3.134,slate,-2,true)
    for(const s of sides){
      m.box(3.478,.01,s*1.461,6.956,.047,.148,safety)
      railing(m,[0,0,s*1.578],[6.947,0,s*1.578],true,safety)
    }
    for(let j=1;j<17;j++)m.box(j*.412,.011,0,.028,.021,2.802,zinc)
  })
  const door=make('Sliding bulwark',m=>{
    for(const y of [.23,.63,1.04])m.box(0,y,0,.091,.084,3.38,safety,-2)
    for(const z of [-1.65,0,1.65])m.box(0,.01,z,.107,1.093,.092,cream,-2)
  })
  return (focus,q,f)=>{
    const d=hypot(focus.x-f.x,focus.z-f.z)
    const near=d<q.range*.76+49
    for(let i=0;i<ships.length;i++){
      const m=ships[i]
      m.visible=d<992&&(i===0)===near
      if(m.visible){m.position.set(f.x,f.heave,f.z);m.rotation.set(f.pitch||0,f.yaw,f.roll||0,'YXZ')}
    }
    door.visible=near
    if(near){
      const v=f.ramp*3.423
      door.position.set(f.x-f.c*7.64+v*f.s,main+f.heave-7.64*(f.roll||0)-v*(f.pitch||0),f.z+f.s*7.64+v*f.c)
      door.rotation.set(f.pitch||0,f.yaw,f.roll||0,'YXZ')
    }
    for(let i=0;i<piers.length;i++){
      const p=terminals[i]
      piers[i].visible=hypot(focus.x-p.x,focus.z-p.z)<q.range+245
    }
    ramp.visible=near&&!!f.landing
    if(ramp.visible){
      ramp.position.set(f.landing.edge,main+.03,f.z)
      ramp.rotation.z=(1-f.ramp)*PI*.46+Math.atan(f.heave/6.956)
    }
  }
}
