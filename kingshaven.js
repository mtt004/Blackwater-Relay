import {signPaint} from './districtArt.js'

const {sin,cos,PI,max,min,ceil,round,hypot}=Math
const ink=0x24303b,ivory=0xe8dcc2,steel=0xaebbc1,bronze=0x93754d,black=0x1c2228
const glazing=[0xb9e0ea,0x85b5c5,0x92bac9,0xb7d0d6,0x788fa1,0x95c5bf]
const sandstone=[0xe5cfad,0xc2b4a0,0xf4e4c2,0xb8b8af,0xc5a785]
const cornice=[0xffeed0,0x9b8165,0xe3d7c2,0xdbd4bb,0xecceae]
const masonry=[0xdba37b,0x91544a,0xc36849,0x96685b,0xcb956c,0xda8a65]
const white=0xffffff
const windows={loft:2,brick:0,iron:2,regency:1,court:1,clock:1,dome:1,steps:4,spire:4,ribs:3,
  terrace:1,blade:5,sail:3,arc:3,slab:5,lens:3,drum:5,shard:3}

function entrance(m,q,lod,trim,paint,ground){
  const {width:w,depth:d,form,seed}=q,l=-w/2,r=w/2,z=d/2,b=-z
  const business=q.sign??seed%24
  const deco=windows[form]===4
  const historic=windows[form]<3
  const lobby=q.signature||q.height>=72
  const shade=signPaint[business]||'#212834'
  const fill=lobby?ink:shade
  const step=min(.29,max(.03,q.high-q.base-.16))
  const front=z-(lod===0?.44:0)
  const slots=max(3,2*round((w-5.7)/8.3)+1)
  const width=(w-1.2)/slots
  const entry=(slots-1)/2
  const y0=min(-.48,q.low-q.base-.6)
  m.box(0,y0,0,w,step+.05-y0,d,paint)
  for(const [a,c,u,v] of [[r,z,r,b],[r,b,l,b],[l,b,l,z]]){
    const n=round(hypot(u-a,v-c)/3.8)
    m.wall(a,c,u,v,step,ground-step,lobby?0x92b2bb:0xc7b7a9,lobby?3:historic?1:2,n,1)
  }
  m.wall(l,front,r,front,step,ground-step,paint,-1)
  const glassTop=ground-1.03
  for(let i=0;i<slots;i++){
    const x=l+.6+i*width
    const recess=i===entry?.33:0
    const top=front-recess+.032
    const a=x+.145,u=x+width-.145
    const panel=i===entry?11:lobby?(i%3===0?10:7):6+((business*5+(business>>1)+Number(i>entry&&i%3===1))%4)
    if(i===entry){
      // Continuous glazed door with bronze surrounds. Panels on adjacent
      // businesses alternate between display windows and the threshold.
      m.wall(a,front+.042,u,front+.042,step,glassTop-step,white,11)
      if(!lod){
        m.box(x+width*.5,step-.075,z+.04,width-.23,.16,1.06,trim,-1,true)
        for(const s of [-1,1]){
          const u=x+width*.5+s*.208
          m.box(u,step+1.12,z+.02,.044,.66,.09,bronze,-2)
          m.box(u,step+1.19,z-.155,.037,.041,.38,bronze,-2)
          m.box(u,step+1.69,z-.155,.037,.041,.38,bronze,-2)
        }
      }
    }else m.wall(a,top,u,top,step+.19,glassTop-step-.19,white,panel)
    if(lod===0){
      for(const xx of [a,u])m.box(xx,step,front+.081,.111,glassTop-step,.13,fill,-2)
      if(i!==entry)m.box(x+width*.5,step+.13,front+.054,.064,glassTop-step-.13,.119,fill,-2)
      m.box(x+width*.5,glassTop-.67,front+.072,width-.28,.063,.14,fill,-2)
      m.box(x+width*.5,step,front+.139,width-.13,.2,.31,paint)
      if(i%2===0){
        const t=x+.54
        m.box(t,glassTop-.13,front+.17,.17,.14,.2,bronze,-2)
        m.box(t,glassTop-.15,front+.17,.123,.041,.134,white,-4)
      }
    }
    if(lod===0||i%2===0){
      m.box(x,step,z-.213,lobby?.46:.319,ground-step,.61,paint)
      m.box(x,ground-.45,z-.181,lobby?.71:.46,.41,.81,trim)
      if(!lod)m.box(x,step,z-.174,.56,.47,.78,black)
    }
  }
  m.box(r-.47,step,z-.245,.91,ground-step,.55,paint)
  m.box(l+.31,step,z-.245,.64,ground-step,.56,paint)
  m.box(0,glassTop,z-.075,w+.09,1.04,.65,fill,-2)
  const sign=min(8.4,w*.69)
  m.wall(-sign*.5,z+.282,sign*.5,z+.282,glassTop+.17,.742,white,business+24)
  if(lod===0){
    const a=lobby?min(w*.68,12.6):w+.23
    const over=lobby?2.07:1.12
    m.box(0,glassTop-.15,z+over*.5-.19,a,.18,over+.39,lobby?ink:shade,-2,true)
    m.box(0,glassTop-.18,z+over-.024,a-.09,.036,.103,ivory,lobby?-4:-2,true)
    if(!lobby&&business%3!==1){
      const n=ceil(w/.742),color=business%2?0xe9d9bb:0xc7b998
      for(let i=0;i<n;i++){
        const x=-a*.5+a*i/n,X=x+a/n
        m.quad([x,glassTop-.11,z+1.51],[X,glassTop-.11,z+1.51],
          [X,glassTop+.25,z+.18],[x,glassTop+.25,z+.18],i%2?color:shade,-6)
        m.wall(x,z+1.51,X,z+1.51,glassTop-.39,.281,i%2?color:shade,-6)
      }
    }
    if(lobby||deco)for(const s of [-1,1]){
      const x=s*(a*.5-.44)
      m.beam([x,glassTop+.89,z+.19],[x,glassTop+.021,z+over-.15],.046,steel,-2,6)
      m.box(x,glassTop-.04,z+.13,.27,.16,.23,bronze,-2)
    }
  }
}

// A tapered plate keeps window width constant along a skew elevation.
// Chamfers, setbacks and separate crowns survive in the skyline LOD.
function envelope(m,b,style,detail){
  const {width:w,depth:d,seed}=b
  const ledge=(x,z,width,depth,y,h,trim=style.trim,mode=-1)=>{
    m.box(x,y,z,width+.38,h,depth+.38,trim,mode,true)
  }
  function plate(x,z,width,depth,y,h,options={}){
    if(h<.02)return
    const {topW=width,topD=depth,dx=0,dz=0,cut=0,skin=style.skin,tint=style.tint,
      pitch=3.47,lip=.29,roof=0x575b5c,fin=0}=options
    const floors=max(1,round(h/pitch))
    const u=width/2,v=depth/2
    const pts=cut?[[-u+cut,v],[u-cut,v],[u,v-cut],[u,-v+cut],[u-cut,-v],
      [-u+cut,-v],[-u,-v+cut],[-u,v-cut]]:[[-u,v],[u,v],[u,-v],[-u,-v]]
    const low=pts.map(([a,c])=>[x+a,y,z+c])
    const top=pts.map(([a,c])=>[x+a*topW/width+dx,y+h,z+c*topD/depth+dz])
    for(let i=0;i<pts.length;i++){
      const j=(i+1)%pts.length,a=low[i],c=low[j],q=top[i],r=top[j]
      const len=hypot(c[0]-a[0],c[2]-a[2])
      const bays=max(1,round(len/(skin===2?3.66:skin===4?2.81:3.04)))
      m.quad(a,c,r,q,tint,skin,bays,floors,i*7,Math.round(y*.29))
      if(cut)m.quad(q,r,[x+dx,y+h,z+dz],null,roof,-1)
      if(lip&&detail<2&&cut){
        m.beam(q,r,lip*1.21,style.trim,-2)
      }
      const upright=fin&&detail<2&&len>4
      if(upright){
        const count=Math.max(1,round(bays/(detail===0?fin:fin*2)))
        for(let n=0;n<count;n++){
          const t=n/count,k=(d,e)=>[d[0]+(e[0]-d[0])*t,d[1],d[2]+(e[2]-d[2])*t]
          m.beam(k(a,c),k(q,r),fin>1?.259:.124,style.trim,skin===3||skin===5?-2:-1)
        }
      }
    }
    if(!cut){
      m.roof(x+dx,y+h,z+dz,topW,topD,roof)
      if(lip&&detail<2)ledge(x+dx,z+dz,topW,topD,y+h-lip,lip+.04)
    }
  }
  function crown(x,z,width,depth,y,height,color=style.trim){
    const T=width/2,B=depth/2
    m.quad([x-T,y,z+B],[x+T,y,z+B],[x,y+height,z],null,color,-2)
    m.quad([x+T,y,z+B],[x+T,y,z-B],[x,y+height,z],null,color,-2)
    m.quad([x+T,y,z-B],[x-T,y,z-B],[x,y+height,z],null,color,-2)
    m.quad([x-T,y,z-B],[x-T,y,z+B],[x,y+height,z],null,color,-2)
  }
  function aerial(x,z,y,h){
    m.drum(x,y,z,1.31,h*.77,1.31,steel,6,.5,-2)
    m.drum(x,y+h*.77,z,.64,h*.23,.64,ink,5,.45,-2)
    m.box(x,y+h-.71,z,.61,.71,.61,0xff6c45,-5,true)
  }
  function roofPlant(x,z,y,scale=1){
    if(detail===3)return
    const n=seed%3+2
    const W=min(5,w*.31)*scale,D=min(4.3,d*.34)*scale
    const c=0x889294
    m.box(x,y,z,W,2.39*scale,D,c)
    m.box(x,y+2.34*scale,z,W+.34,.17,D+.34,0x484f52)
    if(detail>1)return
    for(let i=0;i<n;i++){
      const a=x+(i-(n-1)*.5)*2.04
      m.box(a,y,z+D*.75+1,1.82,1.19,1.78,0x7a8489)
      m.drum(a,y+1.18,z+D*.75+1,1.44,.16,1.44,ink,8,1,-2)
    }
  }
  return {plate,ledge,crown,aerial,roofPlant}
}

function historicTrim(m,b,lod,y,h,style){
  if(lod>1)return
  const {width:w,depth:d,form,seed}=b
  const r=w/2,Z=d/2,n=round(w/(style.skin===2?3.66:3.04))
  const step=w/n,stories=round(h/3.47),rise=h/stories
  const stone=style.trim,iron=form==='iron'||form==='loft'
  // Deep pilasters, window headers and sills are physical geometry in the
  // first three storeys, including reveals in the street lighting.
  for(let i=0;i<=n;i++){
    const x=-r+i*step
    if(i===0||i===n||iron||i%3===0){
      m.box(x,y,Z,.276,h,.393,iron?ink:stone,iron?-2:-1)
      m.box(x,y+h-.77,Z,.45,.56,.61,stone)
    }
    if(lod||i===n)continue
    for(let j=0;j<min(3,stories);j++){
      const v=y+rise*j
      m.box(x+step/2,v+rise*.116,Z+.117,step*(iron?.88:.758),.138,.354,stone,-1,true)
      if(!iron&&j===0){
        m.box(x+step/2,v+rise*.91,Z+.156,step*.8,.138,.452,stone,-1,true)
        for(const a of [.22,.78])m.box(x+step*a,v+rise*.799,Z+.117,.18,.38,.32,stone)
      }
    }
  }
  if(iron){
    // Switchback exterior escapes and slatted steel balconies.
    const x=(seed%2?1:-1)*w*.187,W=min(w*.45,6.72)
    for(let i=0;i<min(stories,7);i++){
      const v=y+rise*i+.34
      m.box(x,v,Z+.693,W,.134,1.38,ink,-2,true)
      m.box(x,v+.98,Z+1.334,W,.075,.068,ink,-2)
      for(const a of [-1,1])m.box(x+a*W*.49,v+.97,Z+.69,.079,.082,1.38,ink,-2)
      if(!lod){
        for(let j=-8;j<=8;j++)m.box(x+W*j/16,v,Z+1.332,.036,1.03,.037,ink)
        for(const t of [-1,1])m.beam([x+t*W*.41,v-.6,Z],[x+t*W*.41,v,Z+1.3],.06,ink)
      }
      if(i+1<stories){
        const a=i%2?1:-1
        for(const z of [Z+.23,Z+1.07])m.beam([x-a*W*.38,v,z],[x+a*W*.38,v+rise,z],.087,ink)
        if(!lod)for(let j=0;j<13;j++)m.box(x+a*(j/13-.5)*W*.76,v+rise*j/13,Z+.68,W*.061,.053,.86,ink,-2,true)
      }
    }
  }else{
    for(let layer=0;layer<2;layer++)m.box(0,y+h-.51+layer*.23,0,w+.5+layer*.23,.22,d+.6+layer*.25,stone,-1,true)
    if(!lod)for(let i=-r+.38;i<r;i+=.64)m.box(i,y+h-.8,Z+.14,.213,.39,.397,stone)
  }
}
function clockHouse(m,q,lod,design,base){
  const {plate,ledge,crown,aerial}=design,{width:w,height:h,depth:d}=q
  const y=32,ox=w*.271,oz=d*.193,T=14.72,stone=0xd1b993,dark=0x574738
  plate(0,0,w,d,base,y-base,{skin:1,tint:ivory,fin:2})
  plate(0,0,w-.9,d-.91,y,5.5,{topW:w-7,topD:d-8,skin:18,tint:steel,lip:.14})
  for(const a of [-1,1]){
    plate(a*(w*.5-3.85),-d*.5+4.3,7.79,8.72,y-1,9.2,{skin:4,tint:stone})
    crown(a*(w*.5-3.85),-d*.5+4.3,7.97,8.88,y+8,6.9,0x405e61)
  }
  plate(ox,oz,T,T,y,19.38,{skin:4,tint:stone,lip:.91,fin:1})
  m.box(ox,51,oz,T,13.5,T,dark)
  for(let k=0;k<4;k++){
    const x=cos(k*PI*.5),z=sin(k*PI*.5)
    const U=t=>ox+t*x+z*(T/2+.01),V=t=>oz-t*z+x*(T/2+.01)
    m.wall(U(-6.1),V(-6.1),U(6.1),V(6.1),51.68,12.2,white,20)
    const a=U(7.27),b=V(7.27)
    m.box(a,31,b,1.45,36,1.45,stone)
    crown(a,b,1.52,1.52,66.9,5.72,bronze)
    if(lod<2)for(let j=-4;j<5;j++)m.box(U(j*1.35),63.98,V(j*1.35),.68,1.72,.68,stone)
  }
  ledge(ox,oz,T+1,T+1,64.37,1.1,ivory)
  plate(ox,oz,T-.5,T-.5,65.47,7.5,{topW:7,topD:7,skin:18,tint:0x94adae,lip:.31})
  plate(ox,oz,7.11,7.11,72.94,4.64,{skin:4,tint:stone,fin:1})
  crown(ox,oz,7.72,7.72,77.51,8.28,0x456264)
  aerial(ox,oz,84.93,h-84.93)
}
function cathedral(m,q,lod,design,y){
  const {plate,ledge,aerial,crown}=design,{width:w,depth:d}=q
  plate(0,0,w,d,y,23-y,{skin:1,tint:ivory,lip:.6,fin:2})
  ledge(0,0,w+.47,d+.47,22.93,1.26)
  const n=lod>1?12:24
  m.drum(0,24,0,29.9,12,29.9,ivory,n,.96,4,2)
  m.drum(0,35.8,0,31.04,1.52,31.04,0xf4e3c7,n)
  const rings=[[37,14.2],[44,13.8],[50,12.1],[55,8.67],[58.2,3.62]]
  for(let i=1;i<rings.length;i++){
    const [y,r]=rings[i-1],[Y,R]=rings[i]
    m.drum(0,y,0,2*r,Y-y,2*r,0x667d75,n,R/r,-2)
    if(lod<2)for(let j=0;j<n;j++){
      const s=sin(2*PI*j/n),c=cos(2*PI*j/n)
      m.beam([r*s,y,r*c],[R*s,Y,R*c],.21,0x93a29b,-2)
    }
  }
  m.drum(0,58,0,8,6.8,8,ivory,10,1,4)
  m.drum(0,64.8,0,8.6,6,8.6,0x516761,10,.27,-2)
  aerial(0,0,70.8,4.2)
  for(const s of [-1,1]){
    m.box(s*(w/2-4),22,d/2-4,8,9,8,ivory)
    crown(s*(w/2-4),d/2-4,8.34,8.34,31,9,0x63827d)
  }
  if(lod<2)for(let i=-3;i<=3;i++){
    m.drum(i*5,y,d/2+.36,1.44,16.3,1.44,ivory,10,.84)
    m.box(i*5,y+16.25,d/2+.36,1.91,1.1,1.67,ivory)
  }
}

export function tower(m,q,lod){
  const {width:w,depth:d,height:h,seed,form}=q
  const skin=windows[form]
  const glass=skin===3||skin===5
  const brick=skin===0||skin===2
  const trim=glass?(skin===5?0x937956:steel):brick?(skin===2?0x473931:0xcea878):cornice[seed%5]
  const tint=glass?glazing[seed%6]:brick?[0xf5e2d9,0xedbca3,0xcfc0b4,0xb4c3c1][seed%4]:sandstone[seed%5]
  const paint=glass?ink:brick?masonry[seed%6]:tint
  const style={trim,tint,skin}
  const design=envelope(m,q,style,lod)
  const {plate,ledge,crown,aerial,roofPlant}=design
  const ground=q.signature?6.4:h>66?5.26:4.55
  if(lod<=1){
    entrance(m,q,lod,trim,paint,ground)
    ledge(0,0,w,d,ground-.18,.34,trim)
  }else{
    m.box(0,min(-.41,q.low-q.base-.5),0,w,ground-min(-.41,q.low-q.base-.5),d,paint)
    if(lod===2)m.wall(-w/2,d/2+.026,w/2,d/2+.026,.22,ground-.89,0xe2dfd4,6+seed%5,round(w/4.41))
  }
  if(form==='clock')return clockHouse(m,q,lod,design,ground)
  if(form==='dome')return cathedral(m,q,lod,design,ground)
  if(h<60&&skin<3){
    const pitched=form==='regency'||form==='court'
    const y=h-(pitched?3.53:0)
    plate(0,0,w,d,ground,y-ground)
    historicTrim(m,q,lod,ground,y-ground,style)
    if(pitched){
      plate(0,0,w+.18,d+.18,y,h-y,{topW:w-4,topD:d-6,skin:18,tint:0x798490,lip:.05})
      for(const k of [-1,1])m.box(k*(w*.5-3.5),h-2,-d*.23,1.66,3.61,2.17,0x955d42)
    }else if(form==='loft'&&seed%3===0){
      const x=w*.21,z=-d*.24
      for(const a of [-1,1])for(const b of [-1,1])m.box(x+1.72*a,h,z+1.72*b,.26,2.7,.26,ink)
      m.drum(x,h+2.6,z,5.52,5.4,5.52,0x8e6549,12)
      m.drum(x,h+8,z,5.83,1.7,5.83,0x42505d,12,0)
      if(lod<2)for(let i=0;i<5;i++)m.drum(x,h+3+i*1.06,z,5.62,.09,5.62,ink,12,1,-2,1,0,false)
    }else roofPlant(0,-1,h)
    return
  }
  const base=min(h*.41,ground+(q.signature?17.41:7.12+(seed%4)*3.36))
  if(base>ground+.05)plate(0,0,w,d,ground,base-ground,{fin:2,
    skin:glass?(seed%2?4:3):skin,cut:form==='shard'||form==='lens'?3.2:0})
  const height=h-base
  if(form==='lens'||form==='drum'){
    const roundTower=form==='drum',n=lod===3?12:lod===2?18:30
    const shape=roundTower?[[0,.94],[.863,.917],[.91,.845],[1,.861]]:
      [[0,.732],[.213,.94],[.412,1],[.572,.958],[.733,.832],[.842,.672],[.937,.416],[.984,.196],[1,.044]]
    for(let i=1;i<shape.length;i++){
      const [f,s]=shape[i-1],[F,S]=shape[i],y=base+f*height
      const segment=height*(F-f),tint=roundTower?0x8cafbd:0x96c7cd
      m.drum(0,y,0,w*s,segment,d*s,tint,n,S/s,roundTower?5:3,max(1,round(segment/3.61)),0,i===shape.length-1)
      if(lod<3){
        for(let j=0;j<n;j+=lod===2?2:1){
          const point=(k,t,v)=>[w*.5*t*sin(k*2*PI/n),v,d*.5*t*cos(k*2*PI/n)]
          if(!roundTower){
            for(const sign of [-1,1])m.beam(point(j,s*1.008,y),point(j+sign*(lod===2?1:2),S*1.008,y+segment),.166,steel,-2)
          }else m.beam(point(j,s,y),point(j,S,y+segment),.113,bronze,-2)
        }
      }
    }
    if(roundTower)roofPlant(0,0,h)
  }else if(form==='shard'||form==='sail'){
    const peak=form==='shard',n=peak?3:2
    for(let i=0;i<n;i++){
      const x=w*((i+.5)/n-.5)*.94,H=height*(1-(peak?[.17,0,.066]:[.113,0])[i])
      plate(x,0,w/n*.906,d*.92,base,H,{topW:w/n*(peak?.13:.745),topD:d*(peak?.114:.59),
        dx:-x*(peak?.8:.39),dz:d*.116,skin:3,tint:glazing[(i+seed)%6],fin:1,lip:.073})
      if(lod<2||peak)for(const t of [-1,1])m.beam([x+t*w/n*.45,base,d*.461],
        [x*(peak?.2:.61)+t*w/n*(peak?.065:.37),base+H,d*(peak?.173:.411)],peak?.267:.125,steel,-2)
    }
  }else if(form==='spire'||form==='steps'){
    const peak=form==='spire',levels=peak?[[0,.9],[.13,.79],[.25,.645],[.623,.539],[.707,.452],[.75,.333],[.79,.23],[.825,.14]]:
      [[0,.89],[.535,.83],[.68,.672],[.83,.53],[.94,.491]]
    for(let j=0;j<levels.length;j++){
      const [t,scale]=levels[j],from=base+height*t,u=levels[j+1]?.[0]??(peak?.868:1)
      plate(0,0,w*scale,d*scale,from,(u-t)*height,{cut:min(w*scale*.17,3.74),fin:1,lip:.27,
        tint:peak?0xf5daba:tint,skin:4})
    }
    if(peak){
      m.drum(0,h-height*.132,0,7,height*.069,7,0xad8663,10,.49,-2)
      aerial(0,0,h-height*.063,height*.063)
    }else roofPlant(0,0,h,.83)
  }else if(form==='terrace'){
    const count=h<48?2:4
    for(let j=0;j<count;j++){
      const y=base+height*j/count,W=w*(.91-j*.088),D=d*(.925-j*.081)
      const x=(seed%2?1:-1)*j*w*.037,z=-j*d*.023
      plate(x,z,W,D,y,height/count,{lip:.47,fin:3})
      if(lod<2&&j>0)m.box(x,y+.39,z+D*.5+.68,W,.94,.32,steel,-3)
    }
    roofPlant(0,-d*.1,h)
  }else{
    const cut=form==='arc'?min(w,d)*.28:form==='ribs'?2.7:0
    const W=w*(.73+.043*(seed%6)),D=d*(.74+.04*(seed%5))
    const cap=height>.1?min(4.51,height*.12):0
    plate(0,0,W,D,base,height-cap,{cut,fin:form==='ribs'?1:2})
    if(cap>0)plate(0,0,W*.942,D*.942,h-cap,cap,{cut:cut*.84,skin:3,tint:ink})
    if(form==='blade'&&lod<3){
      for(const t of [-1,1])for(const k of [-1,1])m.box(t*W*.5,base,k*D*.478,.76,height+1.15,D*.075,trim,-2)
    }
    if(form==='ribs'&&lod<2)for(let j=1;j<4;j++)ledge(0,0,W,D,base+j*height/4,.81,ink,-2)
    if(form==='ribs'&&q.signature)aerial(0,0,h,18.93)
    roofPlant(0,1,h)
  }
}
