import {cabinPlan} from './marine.js'
const {min,sin,cos,PI}=Math
const sides=[-1,1]
const cream=0xedede1,zinc=0x93a3ad,navy=0x243748,black=0x0f1b25,glass=0x365365,teal=0x197165
const sand=0xc5bb9e,brass=0xad8646,red=0xe54426,white=0xffffff

// Glazing faces outwards. The interior has its own parapet, mullions,
// headlining and navigation console, with a clear sightline to the bow.
export function wheelhouse(m,q,lod){
  const {width:w,length:d,z,y,head:h}=cabinPlan(q)
  const x=w*.5,L=d*.5
  if(lod>1){
    m.box(0,y-.276,z,w,h+.276,d,cream,-1,true)
    m.box(0,y+.874,z,w+.221,1.74,d+.221,glass,-3)
    return
  }
  m.box(0,y-.283,z,w,.283,d,navy,-1,true)
  m.box(0,y+h-.47,z,w,.471,d,cream,-1,true)
  for(const k of sides){
    const a=x*k,b=z+L*k
    for(const [base,height] of [[-.17,1.062],[h-.91,.511]]){
      m.box(a,y+base,z,.207,height,d+.214,cream)
      m.box(0,y+base,b,w+.253,height,.197,cream)
    }
    const low=y+.881
    m.wall(-a,b+.108*k,a,b+.108*k,low,h-1.777,glass,-3)
    m.wall(a+.11*k,b,a+.11*k,z-L*k,low,h-1.777,glass,-3)
    m.box(a,y+.847,z,.419,.089,d+.297,zinc,-2,true)
    m.box(0,y+.846,b,w+.427,.09,.394,zinc,-2,true)
    const n=q.cutter?3:6,N=q.cutter?4:10
    for(let i=-n;i<=n;i++)if(i!==0||k<0)m.box(i*x/n,y+.905,b,.113,h-1.79,.302,cream,-2)
    for(let i=1;i<N;i++)m.box(a,y+.902,b-k*i*d/N,.337,h-1.78,.137,cream,-2)
    if(lod)continue
    for(const j of sides){
      const v=z+j*min(d*.32,4.43)
      m.box(a-k*.149,y+.004,v,.166,2.492,1.58,teal,-2)
      m.box(a-k*.247,y+1.196,v,.058,.749,.806,glass,-3)
      m.box(a-k*.309,y+.989,v-.42,.091,.101,.247,brass,-2)
      m.wall(a-k*.257,v-1.028*k,a-k*.257,v+1.028*k,y+2.119,.362,white,
        j<0&&!q.cutter?69:70)
      m.box(a-k*.271,y+2.507,v,.143,.078,.73,white,-4)
    }
    for(let j=1;j<=3;j++){
      const v=z+L-j*d*.25
      m.box(a*.51,y+h-.566,v,x*.48,.103,.21,navy,-2,true)
      m.roof(a*.51,y+h-.567,v,x*.464,-.162,white,-7)
    }
    m.box(0,y+.078,b-.158*k,w-.63,.194,.161,slate)
  }
  if(lod)return
  const W=min(4.8,w*.36),v=z+L-1.334
  m.box(0,y+.008,v,W*2,.9,1.441,navy,-2)
  m.box(0,y+.892,v,W*2+.014,.109,1.471,black,-2)
  m.box(0,y+.992,v+.265,W*2, .157,.871,navy,-2)
  for(const k of sides){
    const cx=.967*k
    m.box(cx,y+1.03,v+.046,1.041,.709,.147,black,-2)
    m.box(cx,y+1.724,v+.038,1.066,.037,.228,zinc,-2,true)
    m.box(cx+.481,y+1.579,v-.036,.017,.022,.015,0x48ffc5,-8)
    m.box(cx,y+1.083,v-.011,.916,.577,.029,0x1c5958,-8)
    m.box(cx,y+1.066,v-.037,.962,.625,.061,0x07272e,-6)
    for(let i=0;i<7;i++){
      m.box(cx-.35+i*.114,y+1.005,v-.427,.076,.036,.111,i===2?red:i%3?zinc:teal,i===2?-5:-2)
      m.box(cx-.349+i*.113,y+1.005,v-.552,.068,.031,.084,i===4?0x8df8ac:zinc,i===4?-8:-2)
    }
    const r=1.609*k
    m.box(r,y+1.033,v-.354,.331,.079,.666,zinc,-2,true)
    m.box(r,y+1.104,v-.354,.125,.014,.522,black,-2)
    for(let i=-3;i<=3;i++)m.box(r-.118*k,y+1.103,v-.354+i*.081,.067,.01,.012,cream,-2)
  }
  m.box(0,y+1.007,v,.856,.32,.52,black,-2)
  m.box(0,y+1.045,v-.265,.779,.246,.03,0x0e2e44,-6)
  m.beam([0,y+.84,v-.326],[0,y+1.163,v-.834],.073,zinc,-2,9)
  for(let i=1;i<d*2;i++)m.box(0,y+.005,z-L+i*.5,w-.314,.003,.011,0x42505a)
  if(!q.cutter){
    m.box(0,y-.033,z+L-2.72,w*.553,.049,1.227,0x202c34)
    for(const k of sides)m.box(x*.51*k,y+.017,z,.051,.009,L*1.74,sand)
  }
}
const slate=0x4c6474

export function helmWheel(m){
  const pt=a=>[.277*cos(a),.235*sin(a),.139*sin(a)]
  for(let i=0;i<24;i++)m.beam(pt(i*PI/12),pt((i+1)*PI/12),.031,0x71492e,-2,6)
  for(let j=0;j<6;j++)m.beam([0,0,0],pt(j*PI/3),.017,brass,-2,6)
  m.beam([0,-.04,.064],[0,.031,-.061],.087,brass,-2,12,true)
}
