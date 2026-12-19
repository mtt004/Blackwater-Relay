import {railOffset} from './structures.js'
import {bridgeY,riverX,halfChannel,quayDeck} from './east.js'
import {height} from './world.js'
const {sin,cos,PI,min,max,ceil,abs}=Math
const green=0x284e50,patina=0x406f6b,trim=0xdeb981,stone=0xd4c0a0,ivory=0xede4ce
const iron=0x35434b,black=0x1f3035,paint=0xd3dfe1

export function embankment(m,b,lod){
  m.local({})
  for(const side of [-1,1]){
    const point=(z,d,lift=0)=>{
      const x=riverX(z)+side*(halfChannel(z)+d)
      const y=quayDeck(x,z,max(0,d))??height(x,z)
      return [x,y+lift,z]
    }
    for(let u=b.start;u<b.end;u+=3.5){
      const v=min(u+3.5,b.end),A=side>0?u:v,B=side>0?v:u
      const a=point(A,-.25),c=point(B,-.25)
      m.quad([a[0],-3.1,A],[c[0],-3.1,B],c,a,0x837969,21,1,2)
      m.quad(a,c,point(B,8),point(A,8),0xb3ac9f,21,1,2)
    }
  }
}

export function quayFencing(m,a){
  const {side,from,to,lamp}=a
  const pt=(z,d,h=0)=>{
    const x=riverX(z)+side*(halfChannel(z)+d)
    return [x,(quayDeck(x,z,max(0,d))??height(x,z))+h,z]
  }
  const A=side>0?from:to,B=side>0?to:from
  m.beam(pt(A,-.25),pt(B,-.25),.27,ivory)
  m.beam(pt(A,0,1.06),pt(B,0,1.06),.075,black,-2)
  m.beam(pt(A,0,.75),pt(B,0,.75),.06,black,-2)
  m.beam(pt(A,-.25),pt(A,0,1.16),.112,green,-2)
  for(let i=1;i<7;i++){
    const z=from+(to-from)*i/7
    m.beam(pt(z,0),pt(z,0,.77),.037,black,-2)
  }
  if(lamp){
    const [x,y,z]=pt(from,1)
    m.drum(x,y,z,.189,4.56,.189,iron,7,.66,-2)
    m.box(x,y+4.47,z,.5,.63,.5,ivory,-4)
    m.drum(x,y+5.1,z,.92,.32,.92,iron,5,.06)
  }
}

export function bridgeFloor(m,b,lod,from,to,count,moving=false){
  const victorian=b.lift
  const metal=victorian?green:iron,rail=victorian?trim:paint
  const Y=x=>bridgeY(b,b.x+x)
  const W=railOffset
  function panel(a,u,z,lo,hi,color,mode=-2){
    const x=z>0?a:u,r=z>0?u:a
    m.quad([x,Y(x)+lo,z],[r,Y(r)+lo,z],[r,Y(r)+hi,z],[x,Y(x)+hi,z],color,mode)
  }
  for(let i=0;i<count;i++){
    const a=from+(to-from)*i/count,u=from+(to-from)*(i+1)/count
    const l=Y(a)-1.56,r=Y(u)-1.56
    m.quad([a,l,-W],[u,r,-W],[u,r,W],[a,l,W],black)
    m.quad([a,l+1.43,W],[u,r+1.43,W],[u,r+1.43,-W],[a,l+1.43,-W],iron)
    for(const s of [-1,1]){
      const z=s*W
      panel(a,u,z,-1.57,.035,metal)
      panel(a,u,z+s*.034,-.2,-.09,rail)
      const bar=(x1,x2,y1,y2,t,q,color,mode=-2)=>m.beam([x1,Y(x1)+y1,t],[x2,Y(x2)+y2,t],q,color,mode)
      bar(a,u,.08,.08,z,.22,metal)
      if(lod<2){
        bar(a,u,-1.44,-.24,z+s*.012,.084,patina)
        bar(u,a,-1.44,-.24,z+s*.012,.084,patina)
      }
    }
  }
}

// Handrails are batched independently. When a mount yields, only the
// affected bay folds outwards. A streamed bridge cannot grow the bay back.
export function buildRail(m,section){
  const {from:a,to:u,b,lamp,side:s}=section
  const metal=b.lift?green:iron,rail=b.lift?trim:paint,z=s*railOffset
  const Y=x=>bridgeY(b,b.x+x)
  const bar=(x1,x2,y1,y2,q,color)=>m.beam([x1,Y(x1)+y1,z],[x2,Y(x2)+y2,z],q,color,-2)
  bar(a,u,1.19,1.19,.095,rail)
  bar(a,u,.61,.61,.067,metal)
  bar(a,a,.04,1.23,.143,metal)
  bar(a,u,.19,1.13,.047,metal)
  bar(u,a,.19,1.13,.047,metal)
  for(let j=1;j<5;j++){
    const k=a+(u-a)*j/5
    bar(k,k,.03,1.19,.037,metal)
  }
  if(lamp){
    bar(a,a,1.04,4.92,.112,black)
    m.box(a,Y(a)+4.46,z,.49,.74,.49,ivory,-4)
    m.box(a,Y(a)+5.18,z,.67,.15,.67,metal)
    m.drum(a,Y(a)+5.33,z,.75,.46,.75,metal,6,0)
  }
}

export function bridge(m,b,lod){
  const victorian=b.name==='Lion Bridge',S=b.deck,P=b.pylon
  const metal=victorian?green:iron,rail=victorian?trim:paint
  const Y=x=>bridgeY(b,b.x+x)
  if(b.lift){
    for(const [lo,hi] of [[-S,-b.hinge],[b.hinge,S]])
      bridgeFloor(m,b,lod,lo,hi,lod<2?24:12)
  }else bridgeFloor(m,b,lod,-S,S,lod<2?64:32)
  for(const k of [-1,1]){
    const x=P*k,y=Y(x),Z=b.foot
    // The streamlined cutwater protects the piers on the tidal reach.
    m.box(x,-4,0,11,7.93,26,0x776f63)
    for(const s of [-1,1]){
      m.drum(x,-4,s*12,10.9,7.93,6.17,0x786f60,10)
      m.drum(x,3.61,s*12,11.41,.51,6.44,stone,10)
    }
    m.box(x,3.56,0,11.57,.55,26.58,stone)
    m.box(x,4.09,0,9.57,y-5.56,25.14,0x908775)
    if(victorian){
      for(const s of [-1,1]){
        const z=s*Z
        m.box(x,y-1.56,z,8.5,1.62,5.74,stone)
        m.box(x,y+4.7,z,8.5,35.27,5.74,stone,-1,true)
        for(const t of [-1,1])m.box(x,y,z+t*2.42,8.47,4.72,.85,stone)
        for(let j=0;j<4;j++){
          const h=y+j*9.53,walk=j===0?4.7:0
          for(const side of [-1,1]){
            m.wall(x-4.28*side,z+side*2.89,x+4.28*side,z+side*2.89,h,9.55,stone,4,3,2)
            m.wall(x+4.27*side,z+side*2.89,x+4.27*side,z-side*2.89,h+walk,9.55-walk,stone,1,2,j?2:1)
          }
          m.box(x,h+9.28,z,9.46,.57,6.33,ivory,-1,true)
          if(lod<2)for(const a of [-1,1])for(const c of [-1,1]){
            m.box(x+a*4.12,h,z+c*2.8,.73,9.67,.73,ivory)
          }
        }
        m.box(x,y+39.53,z,10.06,1.28,6.84,trim)
        m.drum(x,y+40.53,z,11,9,8.6,patina,8,.29,-2)
        m.drum(x,y+49.49,z,2.8,3.41,2.8,trim,8,.06,-2)
        if(lod<3)for(const a of [-1,1])for(const c of [-1,1]){
          const u=x+a*4.14,v=z+c*2.84
          m.drum(u,y+39.94,v,1.63,3.31,1.63,stone,8)
          m.drum(u,y+43.25,v,1.88,3.94,1.88,patina,8,0,-2)
        }
      }
      m.box(x,y+20.2,0,7.78,6.61,18.74,stone,-1,true)
      m.box(x,y+26.6,0,8.95,.79,19.42,ivory,-1,true)
      for(const a of [-1,1]){
        m.wall(x+a*3.91,a*7.95,x+a*3.91,-a*7.95,y+20.75,5,stone,4,6)
        for(let i=0;i<12;i++){
          const z=-7.6+i*15.2/12,t=z+15.2/12
          const rise=v=>y+20.31-7.56*(v/7.67)**2
          m.beam([x+3.81*a,rise(z),z],[x+3.81*a,rise(t),t],.51,ivory)
          m.beam([x+3.81*a,rise(z)+.41,z],[x+3.81*a,y+20.39,z],.32,green)
        }
        m.box(x+a*3.941,y+22.86,0,.072,.96,2.63,trim,-2)
      }
    }else{
      for(const t of [-1,1]){
        // Keep the A-frame outboard of the full pedestrian route.
        m.box(x,y-2.21,t*(Z-1.3),5.98,2.16,7.68,iron,-2,true)
        const foot=[x,y-1.62,t*Z],apex=[x+k*5,y+56.4,0]
        m.beam(foot,apex,2.27,paint,-2,8)
        m.beam([x+.22,y,t*(Z+2.08)],[x+k*5+.22,y+56.4,t*2.11],.183,0x658996,-2)
        for(let i=0;i<12;i++){
          const knot=[x+k*5*(1-i*.027),y+55-i*1.63,t*(.93+i*.31)]
          for(const dir of [-1,1]){
            const dx=dir===1?P+(i+1)*(S-P)/13:P-(i+1)*P/12.4
            m.beam(knot,[dx*k,Y(dx)+.37,t*11.88],.09,paint,-2)
          }
        }
      }
      m.box(x+k*5,y+56.4,0,.71,1.86,.71,trim,-5)
    }
  }
  if(victorian){
    const top=Y(P)+36.53
    for(const t of [-1,1]){
      const z=t*11.57
      const high=x=>Y(S)+.46+(top-Y(S)-.46)*(max(0,S-abs(x))/(S-P))**1.8
      for(const [a,b] of [[-S,-P],[P,S]]){
        const rows=ceil((b-a)/4.78)
        for(let j=0;j<rows;j++){
          const x=a+(b-a)*j/rows,X=a+(b-a)*(j+1)/rows
          m.beam([x,high(x),z],[X,high(X),z],.37,green,-2,6)
          if(lod<2)m.beam([x,high(x)+.25,z],[X,high(X)+.25,z],.118,trim,-2)
          m.beam([x,Y(x),z],[x,high(x),z],.118,green,-2)
        }
      }
    }
    m.box(0,top-1.37,0,P*2,1.31,5.23,metal,-2,true)
    m.box(0,top+2.9,0,P*2,.57,5.61,metal,-2,true)
    for(const t of [-1,1]){
      for(let i=0;i<24;i++){
        const x=-P+2*P*i/24,X=x+2*P/24
        m.beam([x,top,t*2.4],[X,top+3,t*2.4],.239,patina,-2)
        m.beam([X,top,t*2.4],[x,top+3,t*2.4],.239,patina,-2)
      }
      m.beam([-P,top+.15,t*2.61],[P,top+.15,t*2.61],.089,ivory,-4)
    }
  }
}
