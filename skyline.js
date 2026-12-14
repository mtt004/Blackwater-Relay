// Street-facing balconies and rooftop profiles share the block's existing
// atlas, depth material and batch. The same roof outlines survive at sea.
const seafront=new Map([
  // From the west breakwater to the harbour. Retain open sky between the
  // three tall groups, with a copper lantern overlooking the central pier.
  [947357,'veranda'],[702825,'liner'],[66063,'garden'],[413766,'riviera'],
  [695181,'palazzo'],[979581,'garden'],[960148,'liner'],[977556,'riviera'],
  [192373,'lantern'],[953178,'garden'],[427706,'veranda'],[483724,'riviera'],
  [391679,'liner'],[937048,'crown']
])
const types=['riviera','veranda','garden','liner','palazzo','garden','riviera','crown']
const finishes={
  riviera:['shutter','#f6bc83','#28615a','green'],
  veranda:['casa','#f6dcad','#265870','blue'],
  garden:['hotel','#e4e5dc','#72553e','yellow'],
  liner:['hotel','#fff8ed','#20515b','blue'],
  palazzo:['historic','#f1a27d','#674639','red'],
  lantern:['deco','#f3c795','#276562','green'],
  crown:['deco','#efdfc6','#4c4950','red']
}
export function hotelStyle(seed,floors){
  let type=seafront.get(seed)??types[(seed>>7)%types.length]
  if(floors<4&&type==='crown')type='veranda'
  const [skin,tint,metal,fabric]=finishes[type]
  return {type,skin,tint,metal,fabric}
}
const stone='#fff2db',salt='#faf9f1',oak='#895a39',brass='#d6994a',shadow='#7e756b'
const {PI,cos,sin,min,max,round}=Math

export function skyline(builder,lot) {
  const {quad,face,box,roof}=builder
  const {lod,design,sign,seed,left:l,right:r,back:b,z:f,h,ground,story,floors,wing,
    wingLeft,wingRight,wingFloors,side}=lot
  const {type,tint,metal,skin,fabric}=design
  const w=r-l,d=f-b,c=(l+r)/2,m=(f+b)/2
  const palazzo=type==='palazzo'||type==='riviera'
  const liner=type==='liner',garden=type==='garden',veranda=type==='veranda'
  const lantern=type==='lantern',deco=lantern||type==='crown'
  const far=lod===2,near=lod===0
  // Bands are in local parcel coordinates, preserving the street's curve.
  function band(x,z,x1,z1,y,height,colour){
    face(x,z,x1,z,y,height,'white',colour)
    face(x1,z,x1,z1,y,height,'white',colour)
    face(x1,z1,x,z1,y,height,'white',colour)
    face(x,z1,x,z,y,height,'white',colour)
  }
  function overhang(x,z,x1,z1,y,size,colour){
    band(x,z,x1,z1,y,size,colour)
    roof(x,z1,x1-x,z-z1,y+size,'white',colour)
    if(!far)roof(x,z,x1-x,z1-z,y,'white',shadow)
  }
  // A rounded return projects from a straight facade. Use a single broad
  // arc in the distance and curved, panelled guardrails at street range.
  function terrace(a,e,y){
    const reach=liner?1.66:garden?1.51:1.13
    const radius=min((e-a)*.39,liner?1.42:garden?.53:.06)
    const points=[]
    const steps=liner?(near?5:far?1:3):1
    if(radius<reach-.01)points.push([a,f])
    for(let s of [-1,1]){
      const centre=s<0?a+radius:e-radius
      for(let i=0;i<=steps;i++){
        const p=(i/steps+(s<0?-1:0))*PI*.5
        points.push([centre+radius*sin(p),f+reach-radius+radius*cos(p)])
      }
    }
    if(radius<reach-.01)points.push([e,f])
    const slab=liner?.31:.21
    const thickness=liner?.66:garden?.87:.96
    const rail=liner?'white':garden?'rail':'iron'
    const paint=liner?salt:'#ffffff'
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[x1,z1]=points[i]
      const length=Math.hypot(x1-x,z1-z)
      if(far&&length<1.6)continue
      if(!far) {
        const foot=x===x1?null:[x,y,f-.01]
        if(foot) {
          quad([x,y+slab,z],[x1,y+slab,z1],[x1,y+slab,f-.01],[x,y+slab,f-.01],'white',stone)
          quad([x1,y,z1],[x,y,z],foot,[x1,y,f-.01],'white','#b7aea2')
        }
      }
      face(x,z,x1,z1,y,slab,'white',liner?metal:stone)
      const sections=near?max(1,round(length/3.2)):1
      for(let k=0;k<sections;k++){
        const dx=(x1-x)/sections,dz=(z1-z)/sections
        face(x+dx*k,z+dz*k,x+dx*(k+1),z+dz*(k+1),y+slab,thickness,rail,paint)
      }
      if(!far){
        face(x,z,x1,z1,y+slab+thickness,.068,'white',liner?brass:metal)
        if(liner)face(x,z,x1,z1,y+slab+thickness+.19,.048,'white',metal)
      }
    }
    if(near&&liner)for(let x=a+radius;x<e-radius+.1;x+=2.28)
      box(x,y+.91,f+reach-.065,.044,.31,.046,metal)
    if(garden&&!far){
      const length=min((e-a)*.4,3.4),x=(round(y*11)%2?e-length-.8:a+.8)
      box(x,y+.44,f+reach-.43,length,.61,.44,'#b97249')
      box(x-.07,y+1.05,f+reach-.39,length+.14,.49,.43,'#dbf0c6','leaves')
    }
  }
  function canopy(a,e,y,reach){
    const z=f+reach
    quad([a,y,z],[e,y,z],[e,y+.51,f],[a,y+.51,f],fabric)
    face(a,z,e,z,y-.22,.22,fabric)
    if(!near)return
    quad([a,y,z],[a,y+.51,f],[e,y+.51,f],[e,y,z],fabric,'#ad9287')
    for(const x of [a,e-.043])box(x,y-.04,f,.043,.045,reach,metal)
  }
  const bays=max(2,round(w/3.15)),unit=w/bays
  for(let i=0;i<floors;i++){
    const y=ground+i*story+.165
    // Stop a terrace at the projecting wing. On floors above its roof the
    // full facade is usable again.
    const blocked=wing&&i<wingFloors
    const a=blocked&&side===1?wingRight+.055:l+.06
    const e=blocked&&side===-1?wingLeft-.055:r-.06
    if(e<=a+1)continue
    if(liner||garden||veranda){
      terrace(a,e,y)
      if(!far&&garden)for(let j=1;j<bays;j++){
        const x=l+j*unit
        if(x>a+.38&&x<e-.38&&j%2===0)
          box(x-.052,y+.21,f,.104,story-.21,1.22,'#d7c8af','render')
      }
    }else if(palazzo){
      if(i===0||i===floors-1)terrace(a,e,y)
      else if(!far)face(a,f+.035,e,f+.035,y,.105,'white',stone)
    }else{
      if(i===0||i===floors-1||i===floors-2)terrace(a,e,y)
      else if(!far)face(a,f+.028,e,f+.028,y,.22,'white',metal)
    }
    if((veranda||palazzo||garden)&&!far){
      for(let j=0;j<bays;j++){
        const x=l+j*unit+.31,end=x+unit-.62
        if(x<a||end>e||(j*17+i*5+seed)%13>(veranda?6:3))continue
        canopy(x,end,y+story-.91,.88+((j*3+i+seed)%5)*.14)
      }
    }
    // Glass hotels have side-facing rooms as well. Slab ends and shadow
    // lines break up their blank elevation when travelling along the road.
    if(liner||garden||palazzo||veranda){
      const pale=palazzo?stone:salt
      const dy=liner?.38:.235
      for(let s of [-1,1]){
        const x=s<0?l:r,tx=x+s*(liner?.51:.23)
        const front=wing&&s===side?f-1.1:f
        face(tx,s<0?b:front,tx,s<0?front:b,y,dy,'white',pale)
        if(!far){
          roof(min(x,tx),front,Math.abs(tx-x),b-front,y,'white',shadow)
          roof(min(x,tx),b,Math.abs(tx-x),front-b,y+dy,'white',pale)
          face(min(x,tx),front,max(x,tx),front,y,dy,'white',pale)
        }
      }
    }
  }
  if(deco){
    for(let j=0;j<=bays;j++){
      const x=l+j*unit
      if(wing&&(side===1?x<wingRight:x>wingLeft))continue
      const lift=max(0,1-Math.abs(j-bays*.5)*.57)
      box(x-.16,ground,f,.32,h-ground+.48+lift*2.8,.48,stone)
      if(!far)box(x-.065,ground,f+.48,.13,h-ground+.38+lift*2.8,.04,brass)
    }
    for(const s of [-1,1])for(let i=0;i<=4;i++)
      box((s<0?l-.18:r),ground,b+i*d*.245,.18,h-ground+.47,.17,stone)
  }
  // The cornice closes off the flat main roof in the far model too.
  band(l-.22,f+.22,r+.22,b-.22,h-.24,.66,palazzo?stone:salt)
  if(!far)band(l-.23,f+.23,r+.23,b-.23,h-.46,.19,metal)
  function roofSign(x,y,z,width){
    const height=width*.145
    box(x-width/2-.096,y-.08,z-.18,width+.192,height+.16,.2,metal)
    face(x-width/2,z+.035,x+width/2,z+.035,y,height,'sign'+sign)
    if(!far)for(let i of [-1,1])box(x+i*width*.36,y-.81,z-.13,.076,.81,.105,metal)
  }
  function pavilion(x,z,y,span,depth,style){
    const n=min(6,max(1,round(span/2.95)))
    const a=x-span/2,e=x+span/2,back=z-depth*.5,front=z+depth*.5
    for(const [x0,z0,x1,z1,count] of [[a,front,e,front,n],[e,front,e,back,2],[e,back,a,back,n],[a,back,a,front,2]])
      face(x0,z0,x1,z1,y,3.03,style,tint,count/6,1/3,(seed%2)*(6-count)/6,1/3)
    overhang(a-.43,front+.42,e+.43,back-.42,y+3.03,.31,stone)
  }
  if(lantern){
    const span=min(w*.65,11.4),depth=d*.61
    pavilion(c,m,h,span,depth,'deco')
    pavilion(c,m,h+3.34,span*.66,depth*.73,'glass')
    // Octagonal copper cupola with a drum, flared eave, fluted dome and finial.
    const radius=min(3.12,depth*.41),base=h+6.68
    const profile=[[0,.86],[.7,.86],[.82,1.08],[1,1],[1.75,.82],[2.82,.55],[3.37,.26],[3.51,.07]]
    const colours=[metal,brass,'#354844','#5e8277','#548576','#6b9482',brass]
    const point=(i,k)=>{
      const [dy,t]=profile[k],a=(i+.5)*PI*.25
      return [c+sin(a)*t*radius,base+dy,m+cos(a)*t*radius]
    }
    for(let i=0;i<8;i++)for(let j=0;j<profile.length-1;j++)
      quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),'white',colours[j])
    box(c-.065,base+3.39,m-.065,.13,2.62,.13,brass)
    roofSign(c,h+.69,f-.3,min(w*.72,12.3))
  }else if(deco){
    pavilion(c,m,h,w*.71,d*.64,'deco')
    pavilion(c,m,h+3.34,w*.43,d*.37,'deco')
    for(let i=-1;i<2;i++)
      box(c+i*.89-.22,h+6.68,m-.31,.44,i?1.36:2.87,.62,stone)
  }else if(palazzo){
    const ridge=min(d*.43,w*.35),peak=h+min(d*.27,4.12)
    const points=[[l-.44,f+.44],[r+.44,f+.44],[r+.44,b-.44],[l-.44,b-.44]]
    const a=[l+ridge,peak,m],e=[r-ridge,peak,m]
    points.forEach(([x,z],i)=>{
      const [x1,z1]=points[(i+1)%4]
      quad([x,h+.42,z],[x1,h+.42,z1],i===0||i===1?e:a,i%2?null:i===0?a:e,'tile')
    })
    if(type==='palazzo'){
      const centre=l+w*.29,depth=d*.36
      pavilion(centre,m,peak-1.56,depth,depth,'historic')
      const crown=peak+1.78
      const span=depth/2+.46
      for(let i=0;i<4;i++){
        const pt=n=>[centre+span*(n===0||n===3?-1:1),crown,m+span*(n<2?1:-1)]
        quad(pt(i),pt((i+1)%4),[centre,crown+3.26,m],null,'white','#48665e')
      }
      box(centre-.08,crown+3.05,m-.08,.16,1.65,.16,brass)
    }
    if(!far)for(let i of [1,2,3]){
      const x=l+i*w*.25,z=b+d*.7
      box(x-.35,h,z,.7,peak-h+.39,.73,tint)
      box(x-.46,peak+.32,z-.09,.92,.25,.91,oak)
    }
  }else if(liner){
    const x=c+w*.07
    pavilion(x,m,h,w*.69,d*.65,'glass')
    pavilion(x,m,h+3.34,w*.43,d*.42,'hotel')
    for(let i=0;i<3;i++){
      const width=w*(.58-.061*i)
      overhang(x-width/2,m+d*.25,x+width/2,m-d*.25,h+6.67+i*.26,.19,i===1?metal:salt)
    }
    box(x-.07,h+7.31,m,.14,4.36,.14,metal)
    roofSign(c,h+.64,f-.33,min(w*.77,13.4))
  }else{
    pavilion(c-w*.11,b+d*.39,h,w*.62,d*.51,garden?'glass':skin)
    const end=r-.49,a=c+w*.015,depth=min(d*.38,4.2)
    // Slatted roof garden set back from the parapet.
    const z=f-.42
    for(const x of [a,end-.18])for(const k of [z-depth,z-.18])box(x,h,k,.18,2.85,.18,oak)
    roof(a,z-depth,end-a,depth,h+2.89,'pergola')
    if(!far)roof(a,z,end-a,-depth,h+2.86,'pergola')
    box(a,h+2.66,z-.14,end-a,.23,.2,oak)
    box(a,h,z-.36,end-a,.92,.4,stone)
    box(a,h+.92,z-.34,end-a,.63,.46,'#cce0b5','leaves')
  }
}
