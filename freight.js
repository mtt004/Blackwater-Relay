import {wheelhouse} from './wheelhouse.js'
import {reflectable} from './reflection.js'
import * as T from 'three'
import {Masonry} from './districtMesh.js'
import {cargoHull,cargoRise,wheelhouseHeight,rampTop,rampEnd,rampWidth,rampHeight,railHeight} from './marine.js'
import {berths} from './east.js'
import {height,random} from './world.js'
const {min,max,abs,sin,cos,PI,round,ceil,floor}=Math
const zinc=0x99a7b0,cream=0xe9e4d9,iron=0x273744,steel=0x546574,black=0x192329
const wood=0x8f7055,safety=0xf1a42c,red=0xbe3f27,teal=0x247c81,rubber=0x18191a,white=0xffffff
const freight=[0xbc442c,0x396892,0x17746f,0xad3927,0x647f8d,0x224779,
  0xd69a36,0x59866b,0x9a462e,0x918978,0x445964,0xb13722,0x1b7a98,0xe2d8be]

function container(m,x,y,z,w,d,color,lod,copy=false,h=2.59){
  const a=x-w/2,b=x+w/2,f=z+d/2,r=z-d/2
  // The corner castings project beyond the corrugated steel.
  for(const t of [-1,1]){
    m.wall(x-w*.5*t,z+t*d*.5,x+w*.5*t,z+t*d*.5,y,h,color,23)
    m.wall(x+w*.5*t,z+t*d*.5,x+w*.5*t,z-t*d*.5,y,h,color,22,copy?1:2)
  }
  m.roof(x,y+h,z,w,d,color)
  if(lod===0&&!copy){
    for(const u of [a+.045,b-.045])for(const v of [f-.042,r+.042]){
      m.box(u,y,v,.151,h,.138,color)
      for(const k of [.011,h-.147])m.box(u,y+k,v,.17,.126,.17,iron)
    }
    for(const v of [f+.022,r-.022]){
      for(const u of [-.88,-.312,.312,.88])m.box(x+u,y+.066,v,.047,h-.132,.055,zinc,-2)
      for(const Y of [y+.044,y+h-.128])m.box(x,Y,v,w,.108,.118,steel,-2)
    }
  }
}
function terminalStack(m,b,lod){
  const rand=random(b.seed),count=round(b.height/2.59)
  for(let k=0;k<2;k++)for(let i=-1;i<=1;i++){
    const H=count>1&&rand()<.36?count-1:count
    for(let j=0;j<H;j++){
      const c=freight[floor(rand()*freight.length)]
      container(m,i*2.57,.05+j*2.606,k?6.19:-6.19,2.46,12.16,c,lod)
    }
  }
}
function warehouse(m,b,lod){
  const {width:w,depth:d,height:h,seed,form}=b
  const W=w*.5,D=d*.5,c=seed%3===0?0xe0ded0:seed%3===1?0x8e9fab:0x678187
  const accent=[0x265570,0xa5472f,0x417067,0x7d2e27][seed%4]
  const low=b.low-b.base-.63
  const n=max(2,round(w/10)),s=w/n
  m.box(0,low,0,w,1.06-low,d,0x848887)
  m.box(0,1,0,w,h-1,d,c)
  for(const t of [-1,1]){
    const x=t*(W+.02)
    m.wall(x,t*D,x,-t*D,h*.58,h*.29,zinc,2,round(d/4))
    m.box(0,h*.89,t*D,w,.57,.46,accent)
    m.box(x,h*.89,0,.46,.57,d,accent)
    m.box(x,1.59,0,.23,.46,d,accent)
    if(lod<2)for(let j=-D;j<D-.3;j+=2.52)m.box(x,1.04,j,.256,h-1.11,.164,c)
  }
  const ridge=form==='hangar'?2.15:1.35,ribs=form==='hangar'?2:4
  for(let i=0;i<ribs;i++){
    const a=i*w/ribs-W,u=a+w/ribs,v=(a+u)*.5
    for(const t of [-1,1]){
      const x=t===1?u:a,z=t*(D+.6)
      m.quad([x,h,z],[x,h,-z],[v,h+ridge,-z],[v,h+ridge,z],zinc,-2)
      m.quad([v-t*w/ribs/2,h,t*D],[v+t*w/ribs/2,h,t*D],[v,h+ridge,t*D],null,c)
      if(lod<2){
        m.beam([x,h,z],[v,h+ridge,z],.136,cream)
        for(let j=0;j<4;j++){
          const z=-D+4+j*(d-5)/4
          m.beam([x,h,z],[v,h+ridge,z],.116,steel,-2)
        }
      }
    }
  }
  for(let k=0;k<n;k++){
    const x=(k+.5)*s-W
    const up=4.64+(k%2)*.34
    m.wall(x-2.86,D+.08,x+2.86,D+.08,.47,up,0x92a7b7,19)
    if(lod>=3)continue
    for(const a of [-1,1]){
      m.box(x+2.91*a,.37,D+.21,.234,up+.24,.51,iron)
      m.drum(x+2.94*a,-.19,D+1.09,.288,1.59,.288,safety,8)
      m.drum(x+2.94*a,.87,D+1.09,.303,.169,.303,black,8)
    }
    m.box(x,up+.35,D+.91,6.94,.21,2.37,accent,-2,true)
    m.box(x,up+.32,D+.98,1.64,.086,.39,cream,-4,true)
    m.box(x,.04,D+.74,5.94,.41,1.47,0x8e9391)
    if(lod===0)for(let t=-1;t<=1;t++)m.box(x+t*2.51,0,D+1.49,.51,.55,.18,black)
  }
  m.box(0,h-2.98,D+.143,12,.174+1.73,.49,accent)
  m.wall(-5.82,D+.41,5.82,D+.41,h-2.81,1.6,white,b.name?65:57)
}

export function gangway(m,q,lod){
  const v=q.gangway,a=rampTop,b=rampEnd
  const point=(u,s,lift=0)=>[u,rampHeight(u)+lift,v+s*rampWidth]
  const strip=(s,t,h,color)=>m.quad(point(a,s,h),point(b,s,h),point(b,t,h),point(a,t,h),color,-2)
  strip(1,-1,0,steel)
  strip(-1,1,-.176,iron)
  for(const k of [-1,1]){
    strip(k>0?1:-.88,k>0?.88:-1,.012,safety)
    m.beam(point(a,k,-.09),point(b,k,-.09),.16,iron,-2)
    for(const h of [.54,railHeight])m.beam(point(a,k,h),point(b,k,h),.064,safety,-2)
    for(let i=0;i<=8;i++){
      const u=a+(b-a)*i/8
      m.beam(point(u,k),point(u,k,railHeight),.069,cream,-2)
    }
  }
  if(!lod)for(let i=1;i<43;i++){
    const u=a+(b-a)*i/43
    m.beam(point(u,.884,.008),point(u,-.884,.008),.031,zinc,-2)
  }
}
export function dockRig(m,q){
  const b=rampEnd,v=q.gangway
  for(const k of [-1,1]){
    m.box(b+.135,2.41,v+k*1.54,.24,3.04,.24,teal,-2)
    m.box(b+.13,5.41,v+k*1.54,.29,.24,.29,white,-4)
    m.box(b+.21,2.46,v+k*1.54,.41,.24,.43,iron,-2)
  }
  m.box(b+.13,4.99,v,.169,.53,3.34,teal)
  m.wall(b+.221,v+1.64,b+.221,v-1.64,5.004,.49,white,q.sign)
  m.wall(b+.039,v-1.64,b+.039,v+1.64,5.004,.49,white,70)
  for(const i of [-.66,.515]){
    const z=i*q.depth*.5
    m.beam([11,8.14,z],[20.6,2.99,z+11],.111,wood)
    m.drum(20.6,2.33,z+11,.43,.76,.43,black,8)
    m.drum(20.6,3.03,z+11,.64,.15,.64,cream,8)
  }
}
function deckFittings(m,q){
  const L=q.depth*.5,base=-L*.69,H=wheelhouseHeight(q)+11.03
  // Bridge wings and a labelled access door from each side passage.
  for(const s of [-1,1]){
    const v=base+6.42
    m.box(8.53*s,7.39,v,.31,2.39,1.41,teal)
    m.box(8.701*s,8.544,v,.052,.58,.66,iron,-3)
    m.box(8.73*s,8.29,v+.45,.1,.088,.231,safety)
    m.wall(8.728*s,v+1.25*s,8.728*s,v-1.25*s,9.413,.45,white,69)
    m.box(8.712*s,9.941,v,.187,.088,1.028,white,-4)
    m.box(s*9.24,H,base+1.13,1.14,.83,1.26,teal,-2)
    m.box(s*9.24,H+.83,base+1.13,1.27,.12,1.41,cream,-2)
    const rail=(x,z,a,b)=>{
      for(const h of [.52,1.08])m.beam([x,H+h,z],[a,H+h,b],.06,cream,-2)
      const n=ceil(Math.hypot(a-x,b-z)/2.47)
      for(let i=0;i<=n;i++)m.box(x+(a-x)*i/n,H,z+(b-z)*i/n,.075,1.095,.075,cream,-2)
    }
    rail(11.77*s,base-5.96,11.77*s,base+9.96)
    rail(-11.77,base+2+7.96*s,11.77,base+2+7.96*s)
    // Non-slip perimeter stripe and the white safety line at the aft rail.
    m.box(11.48*s,7.381,-L*.1,.122,.012,L*1.39,safety)
    m.box(10.27*s,7.372,-L*.1,2.18,.006,L*1.39,0x466166,-6)
  }
  m.beam([-6.95,8.43,-L],[6.95,8.43,-L],.067,cream)
  for(let i=-3;i<=3;i++)m.box(i*2.29,7.37,-L,.087,1.07,.084,cream)
  const ladder=-.13*q.depth
  for(const t of [-1,1])m.box(-12.21,.56,ladder+t*.48,.081,7.88,.093,safety)
  for(let i=0;i<23;i++)m.box(-12.21,.59+i*.339,ladder,.09,.064,1.06,safety)
}

function hull(m,q,lod){
  const {width:w,depth:d,seed,design}=q
  const rand=random(seed),L=d*.5
  const color=[0x173a52,0x215150,0x354957,0x963927][design]
  const fore=cargoHull,yTop=cargoRise
  for(const k of [-1,1]){
    const wall=(a,b,col,lo,hi)=>{
      const row=([t,beam],level)=>[k*w*.5*beam*(level<0?.866:1),level??yTop(t),t*L]
      m.quad(row(a,lo),row(b,lo),row(b,hi),row(a,hi),col)
    }
    for(let j=1;j<fore.length;j++){
      const a=k>0?fore[j]:fore[j-1],b=k>0?fore[j-1]:fore[j]
      wall(a,b,0x912f24,-3.6,1.07)
      wall(a,b,color,1.07,6.81)
      wall(a,b,cream,6.81,7.12)
      wall(a,b,color,7.12,undefined)
      const x1=k*w*.5*a[1],x2=k*w*.5*b[1]
      const A=[x1,yTop(a[0]),L*a[0]],B=[x2,yTop(b[0]),L*b[0]]
      m.quad(A,B,[0,B[1],B[2]],[0,A[1],A[2]],steel)
      if(lod<2){
        const rail=(a,b)=>{
          const span=ceil(abs(b[2]-a[2])/3.34)
          for(const y of (lod?[1.06]:[.52,1.06]))
            m.beam([a[0],a[1]+y,a[2]],[b[0],b[1]+y,b[2]],y>.6?.058:.039,cream)
          for(let n=0;n<=span;n++){
            const t=n/span
            m.box(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,.074,1.08,.074,cream)
          }
        }
        if(k===1&&A[2]>q.gangway&&B[2]<q.gangway){
          rail(A,[12,7.37,q.gangway+rampWidth])
          rail([12,7.37,q.gangway-rampWidth],B)
        }else rail(A,B)
        m.beam([A[0],5.8,A[2]],[B[0],5.8,B[2]],.125,black)
      }
    }
    const x=k*(w*.5+.061)
    m.wall(x,k*12,x,-k*12,2.56,3.02,white,q.sign??61+design)
    if(lod<3){
      for(let i=-7;i<=6;i++){
        const z=i*L*.103
        if(abs(z)>12)m.box(x,1.13,z,.104,5.14,.172,color)
        if(i%3===0)m.box(x,5.51,z,.16,.54,.96,iron)
      }
    }
  }
  if(lod<2)deckFittings(m,q)
  m.wall(-w*.29,-L,w*.29,-L,0,7.39,color)
  m.wall(w*.29,-L,-w*.29,-L,-3.6,10.98,color)
  m.wall(-.44,L,.44,L,-.43,10.13,color)
  // Raised forecastle, forward mast, anchor recess and navigation lights.
  m.box(0,8.03,L*.819,9.1,2.07,d*.052,color)
  m.drum(0,9.9,L*.807,.46,7.3,.46,cream,7,.69)
  m.box(0,15.79,L*.807,2.76,.132,.24,zinc)
  m.box(0,17.03,L*.807,.351,.61,.35,white,-4)
  const z=-L*.69
  const H=wheelhouseHeight(q)
  m.box(0,7.32,z,16.27,H,17.93,cream)
  for(let i=0;i<floor(H/3.68);i++){
    const y=8.19+i*3.68
    m.box(0,y,z,16.91,.206,18.67,zinc,-2,true)
    if(lod<3)for(const s of [-1,1])for(let k=-3;k<4;k++){
      m.box(8.193*s,y+1.39,z+k*2.36,.133,1.31,1.24,iron,-3)
      m.box(k*2.03,y+1.39,z+s*9.033,1.29,1.31,.13,iron,-3)
    }
  }
  wheelhouse(m,q,lod)
  m.box(0,H+10.69,z+2,23.81,.34,16.17,cream,-1,true)
  m.box(0,H+11,z+.4,.413,8.88,.414,cream)
  for(let i=0;i<3;i++)m.box(0,H+13+2.78*i,z+1.06,11-i*3,.207,.372,zinc)
  m.box(0,H+19.81,z+.4,.58,.53,.58,red,-5)
  m.box(0,7.21,z-11.39,7.15,H+1.77,5.7,color)
  m.box(0,H+4.85,z-11.39,7.33,2.24,5.91,red)
  m.box(0,H+8.92,z-11.39,7.19,1.28,5.78,iron)
  for(const k of [-1,1]){
    m.box(11.27*k,H+10.95,z+8.06,.61,.47,.61,white,k>0?-5:-7)
    m.box(k*9,11.37,z,2.76,2.48,8.98,0xe36425)
    m.box(k*9,13.62,z,2.61,.67,6.84,cream)
  }
  if(design===2){
    for(let k=0;k<4;k++){
      const z=-L*.391+k*.254*L
      for(const t of [-1,1]){
        m.drum(t*4.9,7.36,z,7.4,1.44,7.4,0xb1bfc2,12)
        m.drum(t*4.9,8.79,z,7.4,2.85,7.4,white,12,.492)
        m.drum(t*4.9,11.61,z,3.64,.47,3.64,teal,12)
      }
    }
    for(const a of [-.91,.91])m.beam([a,8.04,-L*.49],[a,8.04,L*.73],.54,red,-2,8)
    return
  }
  const n=floor(d*.591/12.49),cols=lod>1?3:7,W=18.11/cols
  for(let j=0;j<n;j++){
    const row=-L*.466+6.1+j*12.47
    const levels=design===3?1+j%2:3+floor(rand()*3)
    for(let k=0;k<levels;k++){
      for(let i=0;i<cols;i++){
        if(lod>1){
          const x=(i-1)*W
          const c=freight[floor(rand()*freight.length)]
          m.box(x,7.47+2.62*k,row,W-.039,2.57,12.18,c)
        }else container(m,(i-3)*W,7.47+2.62*k,row,2.46,12.18,freight[floor(rand()*freight.length)],lod,true)
      }
    }
  }
}

function shoreWall(m,b,lod){
  m.local({})
  const {x0,z0,x1,z1}=b
  const n=ceil(Math.hypot(x1-x0,z1-z0)/6.06)
  // The first edge runs from left to right when seen from the fairway.
  const dx=(x1-x0)/n,dz=(z1-z0)/n,L=Math.hypot(dx,dz)
  const p=(t,r,y)=>[x0+t*dx+dz*r/L,y,z0+t*dz-dx*r/L]
  for(let i=0;i<n;i++){
    m.quad(p(i,-.09,-6.6),p(i+1,-.09,-6.6),p(i+1,-.09,2.35),p(i,-.09,2.35),0x847e70,21,1,2)
    m.quad(p(i,-.09,2.35),p(i+1,-.09,2.35),p(i+1,6,2.35),p(i,6,2.35),0x726e65)
    m.beam(p(i,-.11,2.32),p(i+1,-.11,2.32),.18,iron)
    m.beam(p(i,.66,2.341),p(i+1,.66,2.341),.119,safety)
    if(lod<2){
      for(let j=0;j<5;j++){
        m.quad(p(i+j*.2,.14,2.37),p(i+j*.2+.111,.14,2.37),p(i+j*.2+.16,.63,2.37),p(i+j*.2+.049,.63,2.37),safety)
      }
      if(i%3===1){
        const [x,,z]=p(i,1.56,2.35)
        m.drum(x,2.31,z,.86,.27,.86,iron,9)
        m.drum(x,2.49,z,.53,.66,.53,safety,9)
        m.drum(x,3.15,z,.78,.16,.78,iron,9)
      }
    }
    if(lod<3){
      m.beam(p(i,-.36,.14),p(i,-.36,2.06),.436,rubber,-1,7)
      if(i%6===0)for(const t of [.34,.47])m.beam(p(i+t,-.24,-.5),p(i+t,-.24,2.42),.057,safety)
      if(i%6===0)for(let j=0;j<9;j++)m.beam(p(i+.34,-.24,j*.306),p(i+.47,-.24,j*.306),.042,safety)
    }
  }
}
function rail(m,x,y,z1,z2){
  m.beam([x,y+1.18,z1],[x,y+1.18,z2],.058,safety)
  m.beam([x,y+.61,z1],[x,y+.61,z2],.048,iron)
  for(let z=z1;z<z2;z+=2.27)m.box(x,y,z,.072,1.18,.072,safety)
}
function gantry(m,q,lod){
  const start=m.position.length
  const main=q.seed%3===0?teal:q.seed%3===1?red:0x356386
  // Long-travel bogies, waterside portal and the machinery house.
  for(const k of [-1,1]){
    const z=k*7.51
    for(const x of [-4.1,-18.3]){
      m.box(x,.43,z,2.94,1.98,6.91,main)
      m.box(x,1.27,z,3,.49,6.98,safety)
      if(lod<2)for(const n of [-1,1])for(const i of [-2.23,-.71,.71,2.23]){
        m.beam([x+n*1.11,.79,z+i],[x+n*1.56,.79,z+i],.63,rubber,-2,8)
        m.box(x+n*1.55,.77,z+i,.08,.61,.93,steel)
      }
      m.beam([x,2.17,z],[x,15.32,z*.84],1.62,main,-2,6)
      m.beam([x,14.54,z*.84],[-6.25,32.92,k*3.58],1.37,main,-2,6)
    }
    m.box(-11.1,13.61,z*.84,17,2.28,2.39,main)
    m.beam([-18,2.43,z],[-4.08,14.04,z*.84],.39,main,-2)
    m.beam([-4.11,2.36,z],[-18,14.11,z*.84],.39,main,-2)
    m.beam([-4,15.41,z*.84],[-18.45,32.74,k*3.42],.46,main,-2)
    m.beam([-6.14,32.5,k*3.28],[-9,54.32,k*1.664],1.21,main,-2,6)
    m.beam([-14.88,32.83,k*3.32],[-9,54.32,k*1.664],.91,main,-2,6)
    for(const end of [-34.17,15.46,32.36,44.26]){
      m.beam([-9,54.39,k*1.66],[end,36.51,k*2.43],.116,steel,-2)
      if(lod<2)m.beam([-9.28,54.39,k*1.66],[end-.48,36.51,k*2.43],.081,cream,-2)
    }
    for(const y of [33.24,36.24])m.box(5.3,y,k*2.44,81.4,.61,.68,main,-2,true)
    for(let j=0;j<26;j++){
      const x=5.3-81.4/2+j*81.4/26
      m.beam([x,33.51+(j%2)*2.88,k*2.44],[x+81.4/26,36.39-(j%2)*2.88,k*2.44],.22,main,-2)
      if(lod<2)m.box(x,33.26,k*2.44,.197,3.14,.197,main)
    }
    m.box(5.34,32.71,k*2.42,81.33,.47,1.41,iron,-2,true)
    m.box(21.6,32.58,k*2.82,48.04,.21,.51,cream,-4,true)
    m.box(46.03,36.46,k*2.48,.69,.74,.41,red,-5)
  }
  m.box(-9,54.18,0,3.16,1.48,5.55,main)
  m.box(-9,55.6,0,.56,1.12,.57,red,-5)
  m.box(-29.59,30.11,0,9.36,7.88,7.13,cream,-1,true)
  m.box(-29.59,32.92,0,9.51,1.46,7.26,main)
  m.box(-29.59,37.82,0,9.79,.39,7.61,iron,-2,true)
  m.box(-13.1,31.92,0,16.27,1.01,7.13,main,-2,true)
  for(const x of [-4.1,-18.3])m.box(x,14.22,0,2.31,1.77,15.81,main)
  if(lod<2){
    m.box(-19.31,5.17,0,2.72,.37,15.83,steel,-2,true)
    rail(m,-20.53,5.54,-7.92,7.92)
    for(let j=0;j<6;j++){
      const d=-5+(j%2)*10,y=5.31+j*4.46
      m.beam([-19.4,y,d],[-19.4,y+4.46,-d],.66,steel)
      m.beam([-20.24,y+1.51,d],[-20.24,y+5.97,-d],.092,safety)
      m.box(-19.4,y,-d,2.56,.24,2.37,zinc)
    }
    for(const t of [-1,1])for(let i=0;i<11;i++)m.box(5.56+i*3.48,36.61,t*2.44,.146,1.31,.123,safety)
    for(const t of [-1,1])m.box(22.72,37.91,t*2.44,38.48,.112,.112,safety)
    for(const t of [-1,1])m.wall(-29.62-t*4.41,3.67*t,-29.62+t*4.41,3.67*t,34.47,1.61,white,57)
  }
  // Extend the portal legs above the first brace so the vessel's mast
  // and running lights clear the outboard crane when under way.
  for(let i=start+1;i<m.position.length;i+=3){
    const y=m.position[i]-q.base
    m.position[i]+=11*min(1,max(0,(y-16)/14))
  }
}
function trolleys(scene,world,mat){
  const cab=new Masonry()
  cab.box(0,0,0,5.51,1.04,6.91,safety,-1,true)
  cab.box(-.36,-3.28,2.39,3.28,3.53,2.43,cream,-1,true)
  cab.box(-.36,-2.67,2.39,3.49,1.99,2.58,0x366177,-3,true)
  cab.box(-.36,-.71,2.39,3.92,.311,2.84,iron,-2,true)
  const wire=new Masonry(),sling=new Masonry()
  for(const t of [-1,1])for(const k of [-1,1]){
    wire.box(t*1.04,-1,k*2.89,.088,1,.079,iron)
  }
  sling.box(0,-.58,0,2.69,.66,12.64,safety,-2,true)
  container(sling,0,-3.18,0,2.46,12.14,red,1,true)
  sling.roof(0,-3.17,0,2.47,-12.15,iron)
  const pieces=[cab,wire,sling].map(m=>m.finish())
  const run=world.gantries.map(q=>{
    const t=new T.Group()
    t.position.set(q.x,q.base,q.z);t.rotation.y=q.yaw
    const parts=pieces.map((geo,i)=>{
      const model=new T.Mesh(geo,mat)
      if(i===0)model.name='Crane cab'
      model.castShadow=i!==1;model.receiveShadow=true;t.add(reflectable(model))
      return model
    })
    scene.add(t)
    return {q,t,parts}
  })
  return (p,quality,time,traffic)=>{
    let index=0
    for(const {q,t,parts:[car,wires,load]} of run){
      const berth=(index++)>>1
      t.visible=(p.x-q.x)**2+(p.z-q.z)**2<(quality.range+234)**2
      if(!t.visible)continue
      const a=(time*.137+q.seed*.923)%(2*PI)
      const worked=traffic.ships.some(ship=>ship.docked&&ship.design===berth&&!ship.helm)
      if(!worked){
        car.position.set(-9,42.57,0)
        wires.position.copy(car.position);wires.scale.y=2.2;wires.rotation.z=0
        load.visible=false
        continue
      }
      load.visible=true
      const x=3.9+17.88*Math.tanh(1.65*cos(a))
      const length=4.79+max(0,cos(a))**6*3.3+max(0,-cos(a))**6*10.11
      const swing=sin(a*4.1)*.026
      car.position.set(x,42.57,0)
      wires.position.copy(car.position);wires.scale.y=length;wires.rotation.z=swing
      load.position.set(x+sin(swing)*length,42.57-cos(swing)*length,0)
    }
  }
}

export function terminal(scene,w,material,register){
  for(const b of w.depots)register(b,136,'storage',warehouse)
  for(const b of w.yards)register(b,98,'cargo',terminalStack)
  for(const b of w.gantries)register(b,129,'cranes',gantry)
  for(const b of berths){
    const a=b.x-b.w,c=b.x+b.w,top=b.head,end=b.base
    const edge=(x0,z0,x1,z1)=>register({x:(x0+x1)*.5,z:(z0+z1)*.5,x0,z0,x1,z1,height:8},149,'quays',shoreWall)
    edge(a,end,a,top)
    edge(a,top,c,top)
    edge(c,top,c,end)
  }
  return trolleys(scene,w,material)
}
export const portModels={warehouse,terminalStack,hull,gantry,shoreWall}
