import {vehicleType,vehicleTypes} from './vehicleSpecs.js'
import {dress,fascia,enamel} from './vehicleDetails.js'
import {Model,material,instantiate,TAU,sides,chrome,steel,ivory,paint,black,rubber,glass,red,gold,signal} from './actorModel.js'

const {abs,sin,cos,max,sqrt,PI}=Math
const plate=material(0xffffff,.41,.08,.053,'plate')
const alloy=material(0xd5d9dc,.22,.47)
const lens=material(0xb1c8d4,.13,.46)
const running=material(0xf0f9ff,.13,.12,.69)
const amber=material(0xff7e0a,.21,.25,.11)
const reflector=material(0xe2101b,.17,.35,.26)
const diffuser=material(0x272a30,.39,.34)
const gloss=material(0x14171b,.21,.32)
const enameled=material(0x192b3b,.27,.32)
const brakeBlue=material(0x2245ff,.16,.26,3)
const finishes=[0xb2241c,0xb8bdbd,0x344863,0xeae3d6,0x1f7266,0x51555a,0xb59971,0x2e4e74,
  0x821c29,0x20232a,0xdb8b29,0x70a6a7,0xe0dfd7,0x445247,0x2d3d4c,0x55768f,0x8d1d20]

// Wheelbase, envelope and lamp heights also match the simulation and light sprites.
const cars=vehicleTypes.map(({length,shape:s,trans})=>[length,s.belt,s.height,s.rear,s.c,s.d,s.front,trans.radius])
const singleDoor=type=>[3,4,6,7].includes(type)
const seam=type=>type===6?-.572:singleDoor(type)?-.582:type===8||type===10?-.493:-.27

function wheel(m,s,z,r,sport,spokes,spec){
  const x=spec.trans.track*.5*s/spec.bodyWidth
  m.joint((z>0?'front':'rear')+s,x,r,z)
  const n=m.far?10:sport?28:18
  // Lathe profiles include a rounded tyre shoulder, recessed brake rotor and rim lip.
  const ring=(mat,profile,count=n)=>{
    const rows=profile.map(([w,d,ao=1])=>Array.from({length:count},(_,i)=>{
      const a=i*TAU/count
      return [x+s*w,r+r*d*cos(a),z+r*d*sin(a),24,24,ao]
    }))
    m.patch(mat,rows,s>0,true)
  }
  ring(rubber,m.far?[[-.106,.96],[.105,.96],[.105,.66]]:[
    [-.112,.66],[-.112,.91],[-.093,.987],[-.065,1],[.07,1],[.099,.977],
    [.115,.896],[.118,.79],[.111,.696],[.099,.675]])
  ring(chrome,[[.11,.69],[.118,.65],[.11,.6]])
  ring(diffuser,[[.108,.61],[.08,.6],[.08,.025]],m.far?8:14)
  if(!m.far){
    ring(steel,[[.076,.542],[.085,.534],[.087,.282]],16)
    ring(rubber,[[.119,.845],[.12,.84],[.12,.809]])
    ring(steel,[[.095,.215],[.125,.185],[.125,.018]],10)
    if(sport)for(const u of [-.054,0,.054])ring(black,[[u-.006,1.002],[u+.006,1.002]])
    // The caliper is fixed to the suspension rather than the spinning wheel.
    m.joint(z>0?'caliper'+s:'base',x,r,z)
    m.box(sport?red:steel,x+s*.091,r,z-r*.394,.021,r*.419,r*.2)
    m.joint((z>0?'front':'rear')+s)
  }
  for(let k=0;k<spokes;k++){
    const a=k*TAU/spokes
    const pt=(d,p,w)=>[x+s*w,r+r*d*cos(a+p),z+r*d*sin(a+p)]
    if(m.far){
      const pts=[pt(.06,-.57,.115),pt(.65,-.133,.114),pt(.65,.133,.114),pt(.06,.57,.115)]
      m.face(steel,s<0?pts.reverse():pts)
    }else{
      for(const b of sport?[-1,1]:[0]){
        const rows=[[pt(.137,-.28,.126),pt(.137,.28,.126)],
          [pt(.38,b*.089-.117,.117),pt(.38,b*.089+.117,.117)],
          [pt(.652,b*.206-.058,.113),pt(.652,b*.206+.058,.113)]]
        m.patch(sport?chrome:alloy,rows,s<0)
      }
      if(sport)m.bar(black,pt(.1,0,.124),pt(.1,0,.131),.008,5)
    }
  }
  m.joint('base')
}

// The side and end profiles meet in one continuous rounded perimeter.
// Keep the glass feet, bonnet seams, wheel wells and inset lamps on it.
function coachwork(type){
  const [length,belt,,backWindow,,,frontWindow,radius]=cars[type]
  const spec=vehicleTypes[type],axle=spec.base*.5,bottom=spec.shape.clearance,arch=radius+.05
  const nose=length-.115,round=.232,rise=spec.shape.rise
  const curve=z=>max(0,1+(abs(z)-nose)/round)**2
  const archWeight=z=>Math.exp(-((abs(z)-axle)**2)/.253)
  const lower=z=>bottom+(z<0?.104:.031)*curve(z)
  const shoulders=z=>belt-.124+.041*max(0,-z/nose)**2+.026*archWeight(z)
  const offset=h=>-.053*(1-h)**8+.012*sin(PI*h*1.72)-.027*h**5
  const sideX=(z,h)=>.909+.039*archWeight(z)-.067*(1-h)**5+.022*sin(h*2.56)
    -.016*Math.exp(-((h-.313)**2)/.012)+.014*Math.exp(-((h-.862)**2)/.011)
    -(.161+.015*(1-h))*curve(z)
  const edge=(s,z,h)=>{
    const low=lower(z)
    return [s*sideX(z,h),low+(shoulders(z)-low)*h,z+Math.sign(z)*offset(h)*curve(z)]
  }
  const sill=(z,u)=>{
    const front=max(0,(z-frontWindow)/(nose-frontWindow)),aft=max(0,(backWindow-z)/(nose+backWindow))
    const progress=max(0,Math.min(1,(frontWindow-z)/(frontWindow-backWindow)))
    const y=belt+rise*progress**2-.084*front**2-.055*aft**2
    const w=.856-.019*(z/nose)**2-.168*curve(z)-.023*front
    return [u*w,y,z+Math.sign(z)*curve(z)*(-.067+.115*(1-u**4))]
  }
  // Height-dependent bumper overhang. Beyond the corner the lamp housing
  // wraps onto the wing, where the surface is a quadratic in length.
  const endZ=(end,x,y)=>{
    const z=end*nose
    const h=Math.min(1,max(0,(y-lower(z))/(shoulders(z)-lower(z))))
    const w=sideX(z,h),r=.161+.015*(1-h)
    const t=Math.sqrt(max(0,1-(abs(x)-w)/r))
    const inset=abs(x)<w?.115*(x/w)**4:.115+round*(1-t)
    return end*(length-inset+offset(h)*Math.min(1,t*t))
  }
  return {axle,bottom,arch,nose,lower,shoulders,sideX,edge,sill,endZ}
}

function chassis(m,type,sport,police,shape){
  const [,,,backWindow,,,frontWindow,radius]=cars[type]
  const {axle,bottom,arch,nose,lower,shoulders,edge,sill}=shape
  const samples=new Set([-nose,-nose+.126,backWindow,0,frontWindow,nose-.126,nose])
  if(!m.far){
    for(const s of sides){
      samples.add(s*(nose-.052)).add(s*(nose-.235)).add(s*.485)
      const count=sport?12:8
      samples.add(s*axle-arch-.036).add(s*axle+arch+.036)
      for(let i=0;i<=count;i++)samples.add(s*axle-arch*cos(i*PI/count))
    }
  }
  const zs=[...samples].sort((a,b)=>a-b)
  const rows=m.far?[0,1]:[0,.076,.205,.32,.475,.714,.844,.939,1]
  const across=m.far?[-1,0,1]:[-1,-.937,-.877,-.819,-.717,-.49,0,.49,.717,.819,.877,.937,1]
  const bonnet=(z,u)=>{
    const [x,y,t]=sill(z,u)
    const ridge=.052*(1-u*u)+(abs(u)===.819?.013:0)
    return [x,y+ridge,t]
  }
  const loop=[]
  for(const s of sides){
    const well=[],liner=[],flare=[]
    const strip=s===1?zs:zs.slice().reverse()
    for(const z of strip){
      const dx=abs(abs(z)-axle),inArch=!m.far&&dx<=arch+.00001
      const lip=inArch?radius+sqrt(max(0,arch*arch-dx*dx)):lower(z)
      const h=(lip-lower(z))/(shoulders(z)-lower(z))
      const column=rows.map(v=>edge(s,z,h+(1-h)*v))
      const rim=sill(z,s),mid=column[column.length-1]
      if(!m.far){
        const [x,y,d]=column[0]
        well.push([[x,y,d],[x-s*.22,y,d]])
        liner.push([[x-s*.22,y,d],[s*.601,lower(z),z]])
        const r=inArch?.016:.006
        flare.push([[x+s*.003,y,d],[x+s*.007,y+r,d]])
        column.push([.48*mid[0]+.52*rim[0]+s*.023,.35*mid[1]+.65*rim[1],.5*(mid[2]+rim[2])])
      }
      loop.push([...column,rim])
    }
    // Follow the bumper into the opposite side with shared corner normals.
    for(const v of across.slice(1,-1)){
      const u=-s*v
      const col=rows.map(h=>{
        const [w,y,z]=edge(1,s*nose,h)
        return [u*w,y,z+s*.115*(1-u**4)]
      })
      const a=col[col.length-1],b=bonnet(s*nose,u)
      if(!m.far)col.push([a[0]*.48+b[0]*.52+.023*u,a[1]*.35+b[1]*.65,.5*(a[2]+b[2])+.015*s*(1-u*u)])
      loop.push([...col,b])
    }
    if(!m.far){
      m.patch(black,well)
      m.patch(black,liner)
      m.patch([2,6,8,9].includes(type)?diffuser:paint,flare,true)
      sideTrim(m,type,sport,police,s,shape)
    }
    for(const end of sides)wheel(m,s,end*axle,radius,sport,[7,11,3].includes(type)?7:[8,9,10].includes(type)?6:5,vehicleTypes[type])
  }
  m.patch(paint,loop[0].map((_,j)=>loop.map(col=>col[j])),false,true)
  for(const s of sides){
    if(type===6&&s<0)continue
    const panel=zs.filter(z=>s>0?z>=frontWindow:z<=backWindow)
    m.patch(paint,panel.map(z=>across.map(u=>bonnet(z,u))))
    if(m.far)continue
    for(const sign of sides){
      const line=panel.map(z=>[.872,.882].map(u=>{
        const [x,y,t]=bonnet(z,u*sign)
        return [x,y+.003,t]
      }))
      m.patch(diffuser,line,sign<0)
    }
  }
  m.box(black,0,bottom+.04,0,1.423,.068,2*axle)
}

function sideTrim(m,type,sport,police,s,shape){
  const [,belt,,,,,frontWindow]=cars[type]
  const {axle,arch,bottom,shoulders,lower,edge,sideX,sill}=shape
  const gap=axle-arch-.048,divider=seam(type)
  const strip=(mat,points,halfWidth)=>m.patch(mat,points.map(([x,y,z])=>
    [[x+s*.005,y,z-halfWidth],[x+s*.005,y,z+halfWidth]]),s<0)
  // Sill kick-up and pressed character line below the handle recesses.
  const rocker=[-gap,-gap*.873,0,gap*.882,gap].map(z=>{
    const lip=.039*(z/gap)**4
    return [[s*.877,bottom-.005,z],[s*.94,bottom+.014,z],[s*.95,bottom+.052+lip,z],[s*.919,bottom+.056+lip,z]]
  })
  m.patch(diffuser,rocker,s>0)
  m.patch(sport?chrome:steel,rocker.map(row=>[row[2],[s*.951,row[2][1]+.012,row[2][2]]]),s>0)
  for(const v of [divider,Math.min(gap,frontWindow-.358),...(!singleDoor(type)?[-gap]:[])]){
    const points=[.1,.205,.32,.475,.714,.844,.939,1].map(h=>{
      const sweep=v===divider?.068*h*(1-h):v<0?.078*(1-h)**3:-.059*(1-h)**3
      return edge(s,v+sweep,h)
    })
    const [x,y,z]=points[points.length-1],[rx,ry]=sill(v,s)
    points.push([x*.48+rx*.52+s*.023,y*.35+ry*.65,z],[rx,ry,z])
    strip(black,points,.005)
  }
  for(const z of [divider+.161,...(!singleDoor(type)?[-gap+.149]:[])]){
    const h=.865,x=s*(sideX(z,h)+.004),y=lower(z)+(shoulders(z)-lower(z))*h
    m.oval(black,[[y-.024,.014,.074,z,x],[y,.023,.102,z,x],[y+.021,.016,.077,z,x]],6)
    m.bar(sport?paint:chrome,[x+s*.027,y+.012,z-.074],[x+s*.027,y+.012,z+.074],.015,6)
  }
  const z=frontWindow-.307
  m.bar(black,[s*.85,belt-.015,z+.097],[s*1.017,belt+.065,z],.03)
  m.oval(black,[[belt+.037,.066,.074,z,s*1.025],[belt+.091,.128,.099,z,s*1.025]],8)
  m.oval(sport?gloss:paint,[[belt+.09,.126,.101,z,s*1.025],
    [belt+.139,.104,.085,z+.014,s*1.025],[belt+.158,.057,.069,z+.01,s*1.025]],8)
  m.box(lens,s*1.028,belt+.096,z-.088,.159,.083,.012)
  m.box(amber,s*1.113,belt+.093,z+.059,.051,.013,.069)
  if(police){
    const band=(c,half,a,b,extra,logo=false)=>{
      const row=t=>[-1,-.6,0,.6,1].map(u=>{
        const z=-s*u*half,y=a+t*(b-a)
        const x=s*(sideX(z,(y-lower(z))/(shoulders(z)-lower(z)))+extra)
        return logo?[x,y,z,764+248*u,635-96*t]:[x,y,z]
      })
      m.patch(c,[row(0),row(.5),row(1)],true)
    }
    band(ivory,.895,.441,.746,.011)
    band(gold,.89,.411,.435,.013)
    band(0xffffff,.537,.501,.698,.019,true)
  }
}

function cabin(m,type,sport,police,driver,shape){
  const [,belt,roof,backWindow,rearPillar,frontPillar,frontWindow]=cars[type]
  const roofColor=police||type===4||type===9?ivory:sport||type===7||type===11?gloss:paint
  const windows=m.far?m:(m.windows=new Model(true))
  const across=m.far?[-1,0,1]:[-1,-.936,-.823,-.54,0,.54,.823,.936,1]
  const up=m.far?[0,1]:[0,.074,.31,.672,.913,1]
  const mix=(a,b,t)=>a+(b-a)*t
  const cap=(t,u)=>{
    const rise=4*t*(1-t),bulge=1-u*u
    const w=vehicleTypes[type].shape.cap+.035*rise
    return [u*w,roof-.092+.041*rise+.051*bulge,mix(rearPillar,frontPillar,t)+.068*(2*t-1)*bulge]
  }
  // Windshield, side glazing and the roof share the same four curved edges.
  const side=(s,h,t)=>{
    const [x,y,z]=shape.sill(mix(backWindow,frontWindow,t),s),end=cap(t,s)
    const bow=sin(PI*h)
    return [mix(x,end[0],h)+s*.033*bow,mix(y,end[1],h),mix(z,end[2],h)+.046*(2*t-1)*bow]
  }
  const pane=(end,h,u)=>{
    const [x,y,z]=side(1,h,end>0?1:0),bulge=1-u*u
    return [x*u,y+bulge*mix(.052,.051,h),z+end*bulge*(.068*h+.063*sin(PI*h))]
  }
  const top=m.far?[0,.48,1]:[0,.076,.227,.5,.74,.931,1]
  m.patch(roofColor,top.map(t=>across.map(u=>cap(t,u))))
  for(const s of sides){
    if(type===8&&s<0)m.patch(paint,up.map(h=>across.map(u=>pane(s,h,u))),false)
    else if(type===8){
      windows.patch(glass,[0,.11,.31,.49,.677].map(h=>across.map(u=>pane(s,h,u))),true)
      m.patch(paint,[.677,.758,.917,1].map(h=>across.map(u=>pane(s,h,u))),true)
    }
    else windows.patch(glass,up.map(h=>across.map(u=>pane(s,h,u))),s>0)
    if(m.far){
      if(type===8){
        m.patch(paint,up.map(h=>[side(s,h,0),side(s,h,.61)]),s<0)
        windows.patch(glass,[0,.677].map(h=>[side(s,h,.61),side(s,h,1)]),s<0)
        m.patch(paint,[.677,1].map(h=>[side(s,h,.61),side(s,h,1)]),s<0)
      }else windows.patch(glass,up.map(h=>[side(s,h,0),side(s,h,.5),side(s,h,1)]),s<0)
      continue
    }
    // Division bars stay nearly upright as the roof tapers towards the rear.
    const division=h=>{
      const back=side(s,h,0)[2],front=side(s,h,1)[2]
      return ((seam(type))-.047*h-back)/(front-back)
    }
    const quarter=h=>vehicleTypes[type].shape.quarter-.072*h+.031*h**7
    const post=h=>.967-.029*(1-h)**5-.016*h**8
    const band=(path,c,from,to)=>{
      const rows=up.map(h=>[from(h),to(h)].map(u=>side(s,h,u)))
      path.patch(c,rows,s<0)
    }
    band(m,paint,()=>0,h=>quarter(h)-.012)
    band(m,gloss,h=>quarter(h)-.012,quarter)
    if(type===8){
      band(m,paint,quarter,h=>division(h)-.023)
      const h=(x,t)=>{const [u,y,z]=side(s,x,t);return [u+s*.015,y,z]}
      m.patch(paint,[.677,.743,.89,1].map(x=>[h(x,division(x)),h(x,1)]),s<0)
    }
    else if(type===5||type===9||type===10){
      const cut=h=>.257+.03*h
      band(windows,glass,quarter,h=>cut(h)-.018)
      band(m,type===9?paint:gloss,h=>cut(h)-.018,h=>cut(h)+.018)
      band(windows,glass,h=>cut(h)+.018,h=>division(h)-.023)
    }else band(windows,glass,quarter,h=>division(h)-.023)
    band(m,gloss,h=>division(h)-.023,h=>division(h)+.023)
    band(windows,glass,h=>division(h)+.023,post)
    band(m,gloss,post,h=>post(h)+.011)
    band(m,paint,h=>post(h)+.011,()=>1)
    for(const e of [0,1]){
      const a=up.map(h=>side(s,h,e)),b=up.map(h=>pane(e?1:-1,h,s*.949))
      const seal=a.map((p,i)=>[p,b[i]].map(([x,y,z])=>[x+s*.004,y,z+(e?.005:-.005)]))
      m.patch(e?paint:roofColor,seal,e?s<0:s>0)
    }
    if(s<0&&(type===8||type===10)){
      const stripe=up.map(h=>[-.011,.011].map(u=>{
        const [x,y,z]=pane(-1,h,u)
        return [x,y,z-.013]
      }))
      m.patch(gloss,stripe)
    }
    // Recessed dark weather strips with a bright lower sill.
    const rail=(h,t,d)=>{const [x,y,z]=side(s,h,t);return [x+s*.008,y+d,z]}
    const track=[0,.065,.13,.31,.56,.81,.938,1]
    m.patch(sport?gloss:chrome,track.map(t=>[rail(0,t,-.009),rail(0,t,.015)]),s>0)
    m.patch(gloss,top.map(t=>[rail(1,t,-.023),rail(1,t,.002)]),s>0)
    for(const h of [0,1]){
      const row=across.map(u=>{
        const [x,y,z]=pane(s,h,u)
        const [a,b,c]=pane(s,h===1?.944:.047,u)
        return [[x,y+.004,z+s*.004],[a,b+.004,c+s*.004]]
      })
      m.patch(gloss,row,s>0?h===1:h===0)
    }
    if(type===2){
      m.bar(black,[s*.539,roof+.043,rearPillar+.18],[s*.539,roof+.043,frontPillar-.135],.028)
      for(const z of [rearPillar+.18,frontPillar-.135])m.box(black,s*.539,roof-.002,z,.073,.115,.118)
    }
  }
  if(m.far)return
  for(const s of sides){
    // Bolstered leather seats, stitching, head rests and inner door cards.
    const x=s*.384
    m.oval(diffuser,[[belt-.312,.23,.139,-.217,x],[belt-.098,.236,.108,-.249,x],
      [belt+.06,.222,.087,-.292,x],[belt+.122,.142,.07,-.316,x]],8)
    for(const t of sides){
      m.bar(black,[x+t*.177,belt-.214,-.154],[x+t*.163,belt+.078,-.226],.051,6)
      m.bar(steel,[x+t*.071,belt+.093,-.32],[x+t*.071,belt+.175,-.34],.009,4)
      if(sport)m.bar(0x77797a,[x+t*.193,belt-.143,-.336],[x+t*.162,belt+.072,-.351],.003,4)
    }
    m.oval(black,[[belt+.141,.103,.047,-.35,x],[belt+.164,.132,.074,-.35,x],
      [belt+.266,.123,.058,-.363,x],[belt+.29,.084,.05,-.359,x]],8)
    m.box(diffuser,s*.784,belt-.177,(backWindow+frontWindow)/2,.087,.362,frontWindow-backWindow)
    if(!singleDoor(type)&&type!==8&&type!==10){
      const pos=backWindow+.42
      m.oval(black,[[belt+.023,.137,.077,pos,x],[belt+.126,.132,.076,pos-.02,x],
        [belt+.153,.09,.056,pos-.029,x]],8)
    }
    const w0=pane(1,.035,s*.035),w1=pane(1,.061,s*.73)
    m.bar(black,w0,w1,.008,4)
  }
  m.box(black,0,belt-.29,type===6?.19:0,1.628,.065,type===6?1.55:2.45)
  m.oval(diffuser,[[belt-.168,.842,.331,frontWindow-.37],[belt+.018,.839,.306,frontWindow-.387],
    [belt+.036,.72,.259,frontWindow-.401]],12)
  m.oval(black,[[belt+.028,.231,.157,.659,.385],[belt+.104,.178,.115,.65,.385],
    [belt+.128,.085,.078,.641,.385]],8)
  m.box(black,0,belt-.021,backWindow+.28,1.386,.201,.507)
  m.box(diffuser,0,belt-.119,backWindow+.464,1.404,.342,.108)
  m.bar(gloss,[0,roof-.054,frontPillar],[0,roof-.142,frontPillar-.024],.016)
  m.box(black,0,roof-.157,frontPillar-.031,.218,.064,.037)
  if(type===1||type===2){
    // The spoiler and its high brake light curve with the rear roofline.
    const lip=(u,h,d)=>{const [x,y,z]=cap(0,u);return [x*1.03,y+h,z+d]}
    m.patch(roofColor,across.map(u=>[lip(u,-.047,.006),lip(u,-.019,-.121),
      lip(u,.015,-.156),lip(u,.017,-.044),lip(u,.019,.109)]),true)
    const light=c=>m.patch(c,[-.41,0,.41].map(u=>[lip(u,-.018,c===red?-.133:-.14),lip(u,.005,c===red?-.153:-.162)]),true)
    light(red)
    m.joint('brakeTop',0,roof-.053,rearPillar-.188)
    light(signal)
    m.joint('base')
    m.bar(black,pane(-1,.047,.073),pane(-1,.204,-.618),.011)
  }
  if(sport)m.oval(black,[[roof-.021,.042,.091,rearPillar+.337],[roof+.056,.016,.026,rearPillar+.32]],7)
  // Column, rim and hub touch the driver's hands.
  const mid=[.385,belt+.018,.444]
  m.bar(black,[.385,belt-.085,.748],mid,.046,7)
  m.joint('steering',...mid)
  m.bar(black,mid,[.385,belt+.021,.422],.055,10)
  const rim=a=>[mid[0]+.153*cos(a),mid[1]+.146*sin(a),mid[2]+.046*sin(a)]
  for(let i=0;i<16;i++)m.bar(black,rim(i*TAU/16),rim((i+1)*TAU/16),.015,5)
  for(const a of [0,PI,-PI/2])m.bar(black,mid,rim(a),.023,5)
  driver(m,.385,belt+.235,.012,police,type)
  m.joint('base')
}

function fittings(m,type,sport,police,shape){
  const [length,belt,roof]=cars[type],front=belt-.26,rear=belt-.241
  const z=length-.018
  const point=(end,x,y,d)=>[x,y,shape.endZ(end,x,y)+end*d]
  for(const s of sides){
    const panel=(end,mat,d,section)=>{
      const rows=section.map(([x,y,h])=>[point(end,s*x,y-h/2,d),point(end,s*x,y+h/2,d)])
      m.patch(mat,rows,s!==end)
    }
    if(m.far){
      panel(-1,red,.03,[[.317,rear+.017,.091],[.645,rear,.143],[.861,rear+.059,.059]])
      panel(1,lens,.03,[[.349,front,.103],[.651,front,.126],[.85,front+.064,.041]])
      if(police)m.box(ivory,s*.958,.614,.01,.02,.265,1.855)
      continue
    }
    // Swept projector housings and a continuous daytime running light.
    panel(1,gloss,.012,[[.317,front+.006,.133],[.498,front,.169],[.661,front+.009,.16],
      [.75,front+.03,.127],[.84,front+.058,.087],[.893,front+.098,.021]])
    panel(1,lens,.018,[[.354,front,.087],[.531,front+.001,.119],[.652,front+.01,.128],
      [.741,front+.029,.084],[.817,front+.052,.046]])
    for(const u of [.449,.607]){
      const p=point(1,s*u,front+.008,.033)
      m.bar(gloss,point(1,s*u,front+.008,.003),p,.055,10)
      m.bar(lens,p,point(1,s*u,front+.008,.036),.038,10)
      m.bar(running,point(1,s*u,front+.01,.037),point(1,s*u,front+.01,.041),.023,8)
    }
    panel(1,running,.028,[[.347,front-.038,.012],[.503,front-.057,.015],[.66,front-.04,.023],
      [.743,front+.001,.015],[.825,front+.044,.009]])
    panel(1,amber,.026,[[.705,front+.061,.022],[.795,front+.069,.018],[.87,front+.097,.009]])
    // The signature and brake filaments share the same curved tail housing.
    panel(-1,gloss,.012,[[.271,rear+.022,.086],[.452,rear+.009,.138],[.624,rear+.004,.163],
      [.766,rear+.026,.146],[.865,rear+.064,.113],[.899,rear+.089,.051]])
    panel(-1,red,.019,[[.288,rear+.023,.064],[.45,rear+.009,.111],[.624,rear+.004,.143],
      [.759,rear+.026,.128],[.855,rear+.062,.093],[.889,rear+.09,.044]])
    const stripe=[[.306,rear+.039,.015],[.487,rear+.036,.019],[.627,rear+.048,.024],
      [.751,rear+.069,.029],[.841,rear+.092,.018],[.878,rear+.102,.01]]
    panel(-1,reflector,.027,stripe)
    panel(-1,lens,.026,[[.331,rear-.001,.021],[.461,rear-.009,.026]])
    panel(-1,amber,.027,[[.535,rear-.026,.019],[.656,rear-.018,.021],[.754,rear+.005,.011]])
    m.joint('brake'+s,s*.587,rear,-z-.046)
    panel(-1,signal,.032,stripe.map(([x,y,h])=>[x,y,h*1.42]))
    panel(-1,signal,.032,[[.511,rear+.003,.015],[.632,rear+.014,.021],[.753,rear+.035,.019]])
    m.joint('base')
    // Cooling ducts taper below the front wings. Rear bumper inserts sit
    // above the aerodynamic diffuser, just outboard of the twin outlets.
    panel(1,diffuser,.011,[[.486,.352,.126],[.599,.367,.172],[.748,.392,.164],[.812,.411,.082]])
    panel(1,black,.016,[[.534,.36,.091],[.645,.37,.131],[.748,.396,.108],[.778,.397,.061]])
    panel(1,chrome,.023,[[.533,.391,.012],[.653,.403,.018],[.746,.428,.014]])
    panel(-1,gloss,.013,[[.484,.431,.045],[.614,.44,.055],[.739,.468,.053],[.789,.489,.021]])
    panel(-1,red,.021,[[.515,.432,.017],[.614,.441,.027],[.72,.466,.024],[.769,.486,.012]])
    if(type!==1||sport){
      const base=[s*.544,.321,-z+.139],end=[s*.544,.321,-z-.051]
      m.bar(chrome,base,end,.055,12)
      m.bar(black,end,[s*.544,.321,-z-.054],.047,12)
    }
    const split=[.433,.551,rear-.092,rear+.104,belt-.049].map((y,i)=>{
      const x=[.541,.654,.679,.708,.649][i]
      return [point(-1,s*x,y,.009),point(-1,s*(x+.008),y,.009)]
    })
    m.patch(diffuser,split,s<0)
  }
  if(police){
    m.box(black,0,roof+.047,-.175,1.149,.056,.228)
    for(const s of sides){
      m.box(s>0?0x15408c:red,s*.291,roof+.117,-.175,.541,.093,.216)
      if(m.far)continue
      m.box(steel,s*.419,roof-.009,-.175,.074,.073,.138)
      m.joint('light'+s,s*.291,roof+.117,-.175)
      m.box(s>0?brakeBlue:signal,s*.291,roof+.117,-.175,.547,.101,.226)
      m.joint('base')
    }
  }
  // Curved grille and valance contours avoid a rectangular cutout silhouette.
  const strip=(end,mat,y0,y1,w0,w1,depth,camber=0)=>{
    const across=m.far?[-1,0,1]:[-1,-.891,-.66,0,.66,.891,1]
    m.patch(mat,across.map(u=>[point(end,u*w0,y0+camber*u*u,depth),point(end,u*w1,y1+camber*u*u,depth)]),end<0)
  }
  strip(1,gloss,front-.092,front+.077,.272,.368,.011,.012)
  strip(1,black,.241,.313,.488,.465,.022,.009)
  strip(1,black,.313,.462,.465,.417,.022,.009)
  strip(-1,diffuser,.232,.31,.74,.706,.025,.033)
  strip(-1,diffuser,.31,.411,.706,.628,.025,.033)
  if(m.far)return
  for(let i=-2;i<=2;i++){
    const y=front-.016+i*.031,w=.308+i*.014
    strip(1,i===2?chrome:diffuser,y,y+.009,w,w+.004,.022,.011)
  }
  for(let i=0;i<4;i++)strip(1,diffuser,.283+.044*i,.295+.044*i,.446-i*.011,.444-i*.011,.032,.008)
  strip(1,diffuser,.19,.234,.677,.735,.008,.049)
  strip(-1,gloss,rear-.076,rear+.027,.241,.292,.008)
  strip(-1,black,.406,.417,.529,.537,.013,.022)
  strip(-1,diffuser,.626,.635,.264,.323,.014,.009)
  m.box(diffuser,0,.263,-z+.071,1.265,.083,.193)
  for(let i=-3;i<=3;i++)m.box(black,i*.128,.24,-z+.041,.022,.083,.14)
  for(const s of sides){
    const y=s>0?.36:type===3?.479:.509
    m.box(gloss,0,y,s*(z+.048),.563,.143,.065)
    const pt=(x,h)=>[x*s,y+h,s*(z+.083)]
    m.decal(plate,[pt(-.259,.056),pt(.259,.056),pt(.259,-.056),pt(-.259,-.056)],515,17,242,53)
  }
  // A chrome ring, embossed chevron and restrained tailgate badging.
  for(const s of sides){
    const h=s>0?front:rear+.043
    const disk=(c,d,r)=>m.bar(c,[0,h,s*(z+d)],[0,h,s*(z+d+.011)],r,14)
    disk(chrome,.016,.063);disk(enameled,.027,.052)
    for(const f of sides)m.bar(chrome,[0,h-.021,s*(z+.041)],[f*.037,h+.017,s*(z+.041)],.007,5)
  }
  const pt=(x,h)=>[x,rear+h,-z-.035]
  m.decal(0xffffff,[pt(.11,-.029),pt(-.11,-.029),pt(-.11,-.074),pt(.11,-.074)],515,665,494,124)
}

export function car(police,seed,far,driver){
  const type=police?0:vehicleType(seed),sport=!police&&seed===1
  const spec=vehicleTypes[type]
  const color=police?0x153661:sport?0x00939c:type>=4?enamel(spec.bodyType,seed):finishes[seed%finishes.length]
  return instantiate(police?'police':sport?'starter':'car'+type,far,m=>{
    const shape=coachwork(type)
    chassis(m,type,sport||type===7,police,shape)
    cabin(m,type,sport,police,driver,shape)
    if(type<4)fittings(m,type,sport,police,shape)
    else{
      fascia(m,spec,shape)
      dress(m,spec,shape)
    }
    const scale=spec.bodyWidth
    if(scale!==1){
      for(const model of [m,m.windows])if(model){
        for(let i=0;i<model.positions.length;i+=3)model.positions[i]*=scale
        for(const bone of model.bones)bone.x*=scale
      }
    }
  },{paint:color},seed%16)
}
