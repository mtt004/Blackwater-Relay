import * as T from 'three'
import {reflectable} from './reflection.js'
import {Masonry} from './districtMesh.js'
import {wheelhouse} from './wheelhouse.js'
import {station as d,cutterHull,cutterDeck,cutterRise,landingY} from './marine.js'

const {sin,cos,PI,ceil,hypot,abs}=Math
const sides=[-1,1],sea=0x163445,navy=0x142f43,black=0x161e26,glass=0x2d4a5c,deck=0x637580
const cream=0xe6ddce,teal=0x187267,ice=0xecefea,red=0xd54620,life=0xf26222,zinc=0x99a8b1,white=0xffffff,yellow=0xffae26

function rail(m,a,b,detail=true,paint=zinc){
  const [x,y,z]=a,[X,Y,Z]=b
  const n=ceil(hypot(X-x,Z-z)/2.261)
  m.beam([x,y+1.015,z],[X,Y+1.015,Z],.049,paint,-2)
  if(!detail)return
  for(const H of [.371,.73])m.beam([x,y+H,z],[X,Y+H,Z],.024,paint,-2)
  for(let j=0;j<=n;j++)m.box(x+(X-x)*j/n,y+(Y-y)*j/n,z+(Z-z)*j/n,.055,1.028,.055,paint,-2)
}
function ring(m,x,y,z){
  const pt=a=>[x,y+.358*cos(a),z+.358*sin(a)]
  for(let j=0;j<16;j++)m.beam(pt(j*PI/8),pt((j+1)*PI/8),.108,j%4?red:ice,-1,7)
}
function tender(m,detail){
  // Inflatable rescue launch in its cradle, two outboards and a bench console.
  const base=cutterDeck+.29,z=-13.28
  m.box(0,base,z,2.95,.526,7.39,ice)
  for(const t of sides){
    m.box(t*.993,base-.33,z,.35,.721,6.263,sea,-2)
    const a=[t*1.541,base+.49,z-3.895],b=[t*1.541,base+.49,z+1.861],
      c=[t*.866,base+.57,z+3.699],e=[0,base+.724,z+4.229]
    for(const [p,q] of [[a,b],[b,c],[c,e]])m.beam(p,q,.461,life,-1,10,true)
    m.box(t*.516,base+.116,z-3.961,.683,1.051,1.01,black)
    m.box(t*.516,base+.801,z-3.974,.696,.098,1.119,zinc)
    if(detail){
      for(let j=0;j<4;j++)m.box(t*1.564,base+.401,z-2.899+j*1.363,.963,.197,.134,black)
      m.beam([t*.861,base+.49,z-2.081],[t*.861,base+2.021,z-2.081],.074,sea)
    }
  }
  m.box(0,base+.653,z+.426,1.287,.835,1.047,ice)
  m.box(0,base+1.49,z+.426,1.298,.396,.455,glass,-3)
  m.box(0,base+1.964,z-2.081,1.816,.097,.093,sea)
  m.box(0,base+2.052,z-2.081,.284,.163,.123,white,-4)
}

export function cutterModel(m,detail){
  m.local({seed:732})
  const y=cutterDeck
  for(const side of sides){
    const P=([t,w],h,scale)=>[5.11*w*side*scale,h??cutterRise(t),22*t]
    for(let j=1;j<cutterHull.length;j++){
      const a=cutterHull[side>0?j:j-1],b=cutterHull[side>0?j-1:j]
      const wall=(lo,hi,c,r,R)=>m.quad(P(a,lo,r),P(b,lo,r),P(b,hi,R),P(a,hi,R),c,-2)
      wall(-1.86,.271,0x963d31,.642,.903)
      wall(.271,.428,ice,.903,.909)
      wall(.428,3.12,sea,.909,.991)
      wall(3.12,null,navy,.991,1)
      const A=P(a,null,1),B=P(b,null,1)
      m.quad(A,B,[0,B[1],B[2]],[0,A[1],A[2]],deck)
      m.beam(P(a,2.74,.987),P(b,2.74,.987),.113,black,-2,6)
      if(A[2]>0&&B[2]<0&&side===1){
        rail(m,A,[5.11,y,1.54],detail)
        rail(m,[5.11,y,-1.54],B,detail)
      }else rail(m,A,B,detail)
      if(detail)m.beam(P(a,null,.958),P(b,null,.958),.055,yellow,-2)
    }
    // Diagonal high-visibility livery follows the flare of the hull.
    const stripe=(offset,w,c)=>{
      const pt=(u,Y)=>[(4.676+Y*.169)*side,Y,u+offset+Y*.926]
      const r=side===1?w:0,t=w-r
      m.quad(pt(r,.451),pt(t,.451),pt(t,3.52),pt(r,3.52),c)
    }
    stripe(2.2,2.39,life);stripe(1.332,.65,ice)
    m.wall(5.081*side,.831*side-4.82,5.081*side,-.831*side-4.82,1.38,1.16,white,88)
    m.wall(5.061*side,1.32*side-9,5.061*side,-1.32*side-9,1.394,1.124,white,84)
    m.box(side*3.117,y+.017,0,.298,2.336,12.64,ice)
    m.box(side*3.17,y+1.808,.059,.291,.388,12.51,red)
    m.box(side*3.27,y+.009,4.48,.136,2.094,1.188,teal)
    m.box(side*3.354,y+1.164,4.48,.045,.631,.649,glass,-3)
    m.box(side*3.323,y+2.126,4.48,.161,.364,2.23,navy)
    m.wall(side*3.417,4.48+1.082*side,side*3.417,4.48-1.082*side,y+2.13,.351,white,87)
    if(detail){
      for(let j=0;j<5;j++){
        const v=-5.15+j*1.79
        m.beam([side*3.202,y+1.332,v],[side*3.31,y+1.332,v],.311,zinc,-2,12,true)
        m.beam([side*3.297,y+1.332,v],[side*3.354,y+1.332,v],.257,glass,-3,11,true)
      }
      ring(m,side*4.963,y+.656,-5.223)
      m.box(side*2.786,9.214,5.201,.491,.336,.448,side===1?red:0x29876e,side===1?-5:-7)
      m.box(side*2.395,9.351,3.531,.611,.241,.745,navy,-2)
    }
  }
  m.box(0,-1.42,-21.917,8.833,4.976,.171,navy)
  m.wall(3.061,-22.011,-3.061,-22.011,1.754,.919,white,88)
  rail(m,[-4.405,y,-21.929],[4.405,y,-21.929],detail)
  m.box(0,y,0,6.28,2.51,12.457,ice)
  m.box(0,5.787,0,7.621,.186,12.955,navy,-2,true)
  m.box(0,9.088,1.45,7.639,.37,9.137,ice,-2,true)
  m.box(0,9.443,1.45,7.804,.165,9.316,navy,-2,true)
  wheelhouse(m,{cutter:true},detail?0:2)
  m.wall(-3.112,6.236,3.112,6.236,4.773,.83,white,84)
  // Powered capstan and two forward bollards.
  m.box(0,3.749,14.7,2.317,.399,3.754,navy)
  for(const s of sides){
    m.drum(s*.631,4.128,14.272,.82,.437,.82,zinc,10)
    m.drum(s*.631,4.55,14.272,1.05,.116,1.05,black,10)
    m.box(s*.553,4.121,15.667,.173,.621,.158,zinc)
  }
  m.box(0,4.673,15.667,1.412,.133,.172,black)
  tender(m,detail)
  for(const k of sides)m.box(4.97,y,k*1.597,.189,1.48,.181,yellow)
}

function mast(m){
  for(const side of sides){
    m.beam([side*.826,.01,0],[side*.19,6.874,0],.141,ice,-2,8)
    for(let j=0;j<4;j++){
      const a=.791-j*.146,b=a-.146
      m.beam([side*a,.23+j*1.527,0],[-side*b,1.757+j*1.527,0],.051,zinc,-2)
    }
    m.beam([side*1.629,4.761,0],[side*1.629,6.254,0],.056,black)
    m.box(side*1.657,4.888,0,.213,.178,.277,red,-5)
  }
  m.box(0,4.777,0,3.937,.152,.27,navy,-2)
  m.box(0,6.944,0,1.163,.156,.52,ice)
  m.drum(0,6.981,0,.149,.934,.149,zinc,7)
  m.drum(0,7.869,0,.252,.271,.252,white,8,1,-4)
  m.drum(0,2.777,.063,.921,.526,.839,cream,10,.861)
}

function station(m){
  const y=cutterDeck,z=d.z,x=d.edge,e=x+14
  const corner=(a,k,h=0)=>[a,landingY(d,a)+h,z+k*2.44]
  m.quad(corner(e,1),corner(d.shore,1),corner(d.shore,-1),corner(e,-1),deck)
  m.box(x+7,y-.832,z,14,.832,12.7,deck,-2,true)
  m.box(x+7,y-.55,z,14.17,.221,12.78,life,-2)
  for(const k of sides){
    rail(m,corner(e,k),corner(d.shore,k),true,navy)
    m.beam(corner(e,k,-.161),corner(d.shore,k,-.161),.32,sea,-2)
    rail(m,[x,y,z+k*1.586],[x,y,z+k*6.236],true,ice)
    rail(m,[x,y,z+k*6.236],[e,y,z+k*6.236],true,ice)
    rail(m,[e,y,z+k*2.45],[e,y,z+k*6.236],true,ice)
    m.box(x+.37,y,z+k*1.658,.286,1.531,.291,yellow)
    m.box(x+.37,y+1.531,z+k*1.658,.29,.212,.29,ice,-4)
    m.box(x+7,y+.003,z+k*5.906,13.144,.01,.086,yellow)
    m.box(x+.554,y+.007,z+k*3.721,.117,.016,4.47,yellow)
    m.box(e,y,z+k*2.618,.261,3.632,.212,navy,-2)
    m.box(e,y+3.624,z+k*2.618,.314,.286,.313,ice,-4)
    for(let j=0;j<4;j++){
      const t=x+1.21+3.836*j
      m.drum(t,-1,z+k*5.836,.742,5.374,.742,sea,9)
      m.drum(t,4.361,z+k*5.836,.76,.217,.76,life,9,.82)
      m.box(t,.32,z+k*6.311,.307,2.59,.37,black)
    }
    ring(m,x+.26,y+.661,z+k*4.161)
  }
  for(let i=1;i<16;i++)m.beam(corner(e+i*.438,-1,.017),corner(e+i*.438,1,.017),.03,zinc,-2)
  m.box(e,y+2.638,z,.271,.92,5.48,teal)
  m.wall(e-.143,z-2.668,e-.143,z+2.668,y+2.711,.762,white,86)
  m.wall(e+.143,z+2.668,e+.143,z-2.668,y+2.711,.762,white,85)
  // Quayside operations building with an elevated observation room.
  m.local({x:2698,z:-747,base:4.493,seed:571})
  m.box(0,-.78,0,11.61,5.961,10.533,ice)
  m.box(0,.126,0,11.711,.609,10.61,navy)
  m.box(0,4.419,0,11.951,.314,10.824,red)
  m.box(0,5.136,0,12.264,.274,11.23,navy,-2,true)
  m.box(-1.02,5.354,0,8.56,3.428,8.868,ice)
  m.box(-1.02,6.265,0,8.821,1.998,9.017,glass,-3)
  m.box(-1.02,8.644,0,9.754,.39,9.967,navy,-2,true)
  m.box(-1.02,9.023,0,9.939,.119,10.088,ice)
  for(let i=-2;i<=2;i++){
    for(const s of sides){
      m.box(-1.02+4.377*s,6.167,i*1.711,.195,2.209,.1,zinc,-2)
      m.box(-1.02+i*1.684,6.167,4.529*s,.126,2.209,.143,zinc,-2)
      m.box(-5.856,1.51,i*1.922,.157,2.108,1.598,glass,-3)
      m.box(4.193*s,1.51,5.27,1.965,2.108,.171,glass,-3)
    }
  }
  m.box(0,.137,5.34,5.696,3.268,.172,navy)
  for(const k of sides)m.box(k*1.292,.23,5.529,2.393,2.821,.188,glass,-3)
  m.box(0,3.441,5.42,8.043,.889,.368,sea)
  m.wall(-3.979,5.611,3.979,5.611,3.455,.856,white,86)
  m.wall(-5.819,-4.225,-5.819,4.225,3.647,.737,white,84)
  m.drum(-1,9.134,-1,.298,6.954,.298,zinc,9,.393)
  m.box(-1,12.746,-1,3.417,.361,.51,ice,-2)
  m.box(-1,16.067,-1,.229,.32,.241,red,-5)
  for(const s of sides)m.beam([-1+2.031*s,9.11,-1],[-1,13.33,-1],.117,navy,-2)
}
export function rescueService(scene,material){
  const m=new Masonry()
  const make=(name,build)=>{
    m.local({})
    build(m)
    const part=new T.Mesh(m.finish(),material)
    part.name=name
    part.castShadow=part.receiveShadow=true
    scene.add(reflectable(part,false,true))
    return part
  }
  const port=make(d.name,station)
  const hulls=[true,false].map(detail=>make('North Watch',m=>cutterModel(m,detail)))
  const aerial=make('Folding radar mast',mast)
  const radar=make('Radar scanner',m=>{
    m.box(0,-.089,0,3.483,.188,.223,ice,-2,true)
    m.box(0,-.026,0,3.504,.051,.248,sea)
  })
  const L=d.edge-d.berth.x-4.976
  const ramp=make('Cutter gangway',m=>{
    m.box(-L*.5,-.141,0,L,.147,2.96,deck,-2,true)
    for(const s of sides){
      m.box(-L*.5,.013,s*1.419,L,.039,.117,yellow)
      rail(m,[-L,0,1.495*s],[0,0,1.495*s],true,yellow)
    }
    for(let i=1;i<31;i++)m.box(-i*L/31,.009,0,.04,.018,2.811,zinc)
  })
  const gate=make('Cutter rail',m=>rail(m,[5.079,cutterDeck,-1.54],[5.079,cutterDeck,1.54],true,yellow))
  return (focus,quality,time,q)=>{
    const dist=hypot(focus.x-q.x,focus.z-q.z)
    const near=dist<quality.range*.82+47
    port.visible=hypot(focus.x-d.edge,focus.z-d.z)<quality.range+313
    ramp.visible=port.visible&&q.ramp>0
    if(ramp.visible){
      ramp.position.set(d.edge,cutterDeck+.019,d.z)
      ramp.rotation.z=-(1-q.ramp)*1.566-Math.atan(q.heave/L)
    }
    gate.visible=near
    if(near){
      gate.position.set(q.x+q.s*3.18*q.ramp,q.heave,q.z+q.c*3.18*q.ramp)
      gate.rotation.set(q.pitch||0,q.yaw,q.roll||0,'YXZ')
    }
    for(const [i,hull] of hulls.entries()){
      hull.userData.waterSolid=false
      hull.visible=dist<981&&(i===0)===near
      if(hull.visible){
        hull.position.set(q.x,q.heave,q.z)
        hull.rotation.set(q.pitch||0,q.yaw,q.roll||0,'YXZ')
      }
    }
    aerial.visible=dist<850
    if(aerial.visible){
      const angle=-(1-q.mast)*PI*.5
      aerial.rotation.set(q.pitch||0,q.yaw,q.roll||0,'YXZ')
      aerial.position.set(0,9.572,-1.59).applyQuaternion(aerial.quaternion)
      aerial.position.x+=q.x;aerial.position.z+=q.z;aerial.position.y+=q.heave
      aerial.rotateX(angle)
      radar.visible=q.mast>.989
      radar.position.set(0,3.473,0).applyQuaternion(aerial.quaternion).add(aerial.position)
      radar.rotation.y=time*1.99
    }else radar.visible=false
  }
}
