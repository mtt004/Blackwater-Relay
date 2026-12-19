import {material,TAU,sides,black,paint,steel,chrome,ivory,rubber,red,signal,glass,gold} from './actorModel.js'
const {cos,sin,PI}=Math
const marker=material(0xff8316,.23,.25,.36),led=material(0xf8ffff,.14,.25,.66)
const lamp=material(0xc0d6df,.16,.55),rear=material(0x9e0015,.2,.5,.25)
const grille=material(0x171a1b,.34,.35),work=material(0x383e42,.68,.17)
const plate=material(0xffffff,.41,.08,.053,'plate')
const liveries={
  compact:[0xead0a4,0xae3524,0x5a957f,0x7eacbc,0xefe7d4,0xe5ad34,0x803122],
  estate:[0x273e4e,0x607767,0x683927,0xc4b5a1,0x3c4146,0x9eafb3],
  pickup:[0xb87d3e,0x696647,0x345162,0xefe7d2,0x792e22,0x324434],
  panel:[0xdddeda,0xefe9db,0x356353,0xf3bd38,0xdec9a4,0x294c70],
  wedge:[0xa81f14,0xe6ae18,0x067979,0xd76b2a,0xccccbd,0x252931],
  expedition:[0x395345,0xc7b080,0x5e6b71,0x727744,0x8f392d,0xeeeae1],
  shuttle:[0xf0eee7,0x355164,0xaeb5b3,0x135757],
  electric:[0x283b4c,0x43575c,0x394049,0xe7e9e8,0x911f2c,0x9e9993]
}
export function enamel(kind,seed){
  const list=liveries[kind]
  return list[Math.floor(seed/12)%list.length]
}

// Shape the grille, lamp covers, light guides and rear clusters over each
// curved bumper. Depth offsets are perpendicular to the end plane.
export function fascia(m,spec,shape){
  const {length:L,shape:{belt:B},bodyType:k}=spec
  const classic=k==='compact',trail=k==='expedition',pickup=k==='pickup'
  const van=k==='panel'||k==='shuttle',supercar=k==='wedge',ev=k==='electric'
  const front=B-(van?.38:classic?.218:.252),tail=B-(van?.296:.211)
  const pt=(end,x,y,d)=>[x,y,shape.endZ(end,x,y)+end*d]
  const strip=(end,mat,cols,depth=.022,sign=1)=>{
    const row=cols.map(([x,h,dy])=>[pt(end,sign*x,h-dy/2,depth),pt(end,sign*x,h+dy/2,depth)])
    m.patch(mat,row,end!==sign)
  }
  const band=(end,mat,w,y,dy,d)=>strip(end,mat,[-1,-.73,-.32,0,.32,.73,1].map(u=>[w*u,y,dy]),d)
  function disc(end,c,x,y,d,r){
    m.bar(c,pt(end,x,y,d),pt(end,x,y,d+.014),r,m.far?8:18)
  }
  const top=trail?.213:pickup?.182:van?.166:.131
  if(!ev){
    const width=classic?.322:trail?.454:pickup?.558:van?.441:supercar?.352:.42
    band(1,grille,width,front-(supercar?.213:.011),supercar?.19:top*2,.014)
    if(!m.far){
      if(trail||pickup){
        for(let j=-4;j<=4;j++)m.box(trail?paint:chrome,j*width*.214,front,L+.021,.039,top*1.92,.028)
        for(const s of sides)band(1,steel,width,front+s*top,.028,.031)
      }else if(supercar){
        for(const side of sides)strip(1,grille,[[.452,.273,.097],[.618,.319,.147],[.79,.381,.108]],.028,side)
      }else for(let i=-2;i<=2;i++)band(1,classic?chrome:steel,width*(1+i*.034),front+i*.044,.012,.028)
    }
  }else{
    band(1,grille,.72,front,.033,.017)
    band(1,led,.71,front+.012,.011,.023)
    band(-1,rear,.754,tail,.041,.026)
  }
  const bumper=trail||pickup||van
  for(const end of sides){
    const h=classic?.306:bumper?.438:.267
    band(end,classic?chrome:bumper?work:black,classic?.802:.843,h,bumper?.207:classic?.087:.088,.027)
    if(!classic&&!supercar)band(end,grille,.503,h+.062,.121,.043)
    if(!m.far){
      const y=h+(bumper?.074:.109)
      m.box(black,0,y,end*(L+.056),.556,.145,.027)
      const q=(x,dy)=>[x*end,y+dy,end*(L+.071)]
      m.decal(plate,[q(-.259,.056),q(.259,.056),q(.259,-.056),q(-.259,-.056)],515,17,242,53)
    }
  }
  if(!ev&&!supercar){
    disc(1,chrome,0,front,.036,.065);disc(1,grille,0,front,.052,.052)
    if(!m.far)disc(1,gold,0,front,.065,.018)
  }
  for(const s of sides){
    if(classic||trail){
      const x=s*.623
      disc(1,trail?black:chrome,x,front,.024,.16)
      disc(1,lamp,x,front,.039,.139)
      disc(1,led,x,front,.054,.085)
      disc(1,marker,x,front-.236,.03,.058)
      if(!m.far)for(let j=-2;j<=2;j++)m.bar(chrome,pt(1,x+j*.03,front-.083,.07),pt(1,x+j*.03,front+.083,.07),.003)
    }else{
      const slim=supercar||ev
      const row=slim?[[.379,front,.039],[.643,front+.035,.086],[.838,front+.12,.041]]:
        pickup?[[.554,front,.274],[.713,front+.012,.264],[.847,front+.046,.202]]:
        [[.4,front-.014,.13],[.615,front,.172],[.843,front+.093,.119]]
      strip(1,grille,row,.023,s)
      strip(1,lamp,row.map(([x,h,d])=>[x,h,d*.64]),.032,s)
      strip(1,led,row.map(([x,h,d])=>[x,h+d*.31,.021]),.044,s)
      if(!m.far){
        const x=pickup?.62:.518
        for(const u of [x,x+.095])disc(1,led,s*u,front+(slim?.015:0),.043,slim?.021:.037)
        strip(1,marker,[[.774,front+.053,.026],[.851,front+.091,.026]],.047,s)
      }
    }
    const vertical=van||pickup||trail||classic
    const row=vertical?[[.594,tail,.278],[.747,tail,.327],[.819,tail+.029,.233]]:
      [[.23,tail,.08],[.56,tail+.015,.126],[.774,tail+.044,.109],[.852,tail+.047,.04]]
    if(supercar){
      for(const x of [.444,.686]){disc(-1,grille,x*s,tail,.023,.111);disc(-1,rear,x*s,tail,.038,.091)}
    }else{
      strip(-1,grille,row,.023,s)
      strip(-1,rear,row.map(([x,h,d])=>[x,h,d*.83]),.032,s)
      strip(-1,marker,row.map(([x,h,d])=>[x,h+d*.24,d*.152]),.038,s)
    }
    if(m.far)continue
    m.joint('brake'+s,s*.663,tail,-L-.052)
    if(supercar)for(const x of [.444,.686])disc(-1,signal,x*s,tail,.053,.067)
    else strip(-1,signal,row.map(([x,h,d])=>[x,h-d*.1,d*.345]),.043,s)
    m.joint('base')
    if(!ev&&(s===1||supercar)){
      const z=-L-.043,y=supercar?.257:bumper?.342:.28
      m.bar(work,[s*.57,y+.172,z+.348],[s*.57,y,z+.125],.069,9)
      m.bar(steel,[s*.57,y,z+.232],[s*.57,y,z],.061,12)
      m.bar(black,[s*.57,y,z],[s*.57,y,z-.012],.049,12)
    }
  }
}

// Utility variants have their own bed, loading doors, glazing, seating and
// exterior equipment. Secondary fittings disappear with the distant mesh.
export function dress(m,spec,shape){
  const {length:L,shape:{height:H,belt:B,rear:R,c,d},bodyType:k}=spec
  const far=m.far,trail=k==='expedition',ute=k==='pickup'
  if(ute){
    const z0=-L+.124,z1=R+.024,z=(z0+z1)/2,D=z1-z0
    m.box(work,0,B-.464,z,1.612,.075,D)
    for(const end of sides){
      m.box(work,0,B-.189,end<0?z0:z1,1.691,.485,.057)
      m.box(black,0,B+.05,end<0?z0:z1,1.692,.044,.096)
    }
    for(const s of sides){
      m.box(work,s*.792,B-.177,z,.088,.469,D)
      m.box(black,s*.808,B+.046,z,.116,.04,D)
      if(far)continue
      m.box(work,s*.684,B-.376,-shape.axle,.241,.265,.821)
      m.bar(chrome,[s*.698,B+.086,z1-.441],[s*.697,B+.479,z1-.108],.041,9)
      m.bar(steel,[s*.697,B+.479,z1-.108],[s*.697,B+.047,z1-.108],.043,9)
      m.box(black,s*.905,.267,.22,.189,.079,1.719)
    }
    if(!far){
      for(let i=-6;i<=6;i++)m.box(rubber,i*.099,B-.416,z,.064,.038,D-.047)
      m.bar(chrome,[-.7,B+.48,z1-.107],[.7,B+.48,z1-.107],.043,8)
      m.box(black,0,B-.134,-L-.018,.301,.066,.036)
      m.box(steel,0,B-.115,-L-.037,.25,.014,.018)
      m.box(work,0,.353,-L-.109,.152,.129,.24)
    }
  }
  if(k==='estate'||trail||k==='shuttle'){
    for(const s of sides){
      const x=s*.567
      m.bar(trail?black:steel,[x,H+.045,c+.123],[x,H+.045,d-.086],.033)
      if(far)continue
      for(const z of [c+.143,d-.136])m.box(black,x,H-.015,z,.088,.149,.159)
    }
    if(trail&&!far)for(let i=0;i<6;i++)m.bar(black,[-.604,H+.059,c+.14+i*.42],[.604,H+.059,c+.14+i*.42],.03)
  }
  if(k==='panel'||k==='shuttle'){
    for(const s of sides){
      const stripe=[-L+.39,-1.9,-1.46,-1.22,-.77,-.24,.21,.69,1.35,1.59,1.91].map(z=>[.68,.76].map(h=>{
        const [x,y,t]=shape.edge(s,z,h)
        return [x+s*.009,y,t]
      }))
      m.patch(k==='panel'?0x2b5862:0xc0a46a,stripe,s>0)
      if(far)continue
      m.box(black,s*.873,B-.01,-1.388,.032,.041,1.94)
      for(const h of [.22,.675]){
        m.box(steel,s*.742,B+h,R-.015,.136,.073,.059)
        m.box(black,s*.751,B+h,R-.048,.022,.086,.009)
      }
      if(k==='panel')for(let j=0;j<3;j++)m.box(steel,s*(.872+j*.006),B+.13+j*.067,-1.64,.023,.018,1.553)
      else for(const z of [-.869,-1.738]){
        m.box(grille,s*.406,B-.086,z,.479,.633,.131)
        m.oval(black,[[B+.227,.106,.082,z,s*.406],[B+.375,.128,.066,z-.045,s*.406]],8)
      }
    }
    if(!far){
      m.box(black,.238,B-.131,-L-.019,.287,.073,.036)
      for(let j=-2;j<=2;j++)m.bar(paint,[j*.21,H-.057,c+.239],[j*.21,H-.057,d-.186],.026)
    }
  }
  if(trail){
    m.bar(rubber,[0,1.062,-L+.072],[0,1.062,-L-.205],.391,far?9:24)
    m.bar(steel,[0,1.062,-L-.192],[0,1.062,-L-.212],.237,12)
    if(!far){
      m.bar(paint,[0,1.062,-L-.212],[0,1.062,-L-.224],.162,12)
      for(let i=0;i<20;i++){
        const a=i*TAU/20
        m.bar(grille,[.385*cos(a),1.062+.385*sin(a),-L+.024],[.385*cos(a+.044),1.062+.385*sin(a+.044),-L-.181],.028)
      }
      for(const s of sides){
        m.bar(steel,[s*.632,.394,L+.104],[s*.54,.854,L+.075],.042)
        m.box(black,s*.915,.295,0,.19,.078,1.68)
        m.bar(grille,[s*.29,.761,L+.106],[s*.29,.761,L+.184],.116,11)
        m.bar(lamp,[s*.29,.761,L+.185],[s*.29,.761,L+.192],.091,11)
      }
      m.bar(steel,[-.54,.855,L+.074],[.54,.855,L+.074],.042)
    }
  }
  if(k==='wedge'){
    for(const s of sides){
      m.box(grille,s*.579,1.032,-L+.259,.035,.272,.117)
      m.box(paint,s*.891,.164,0,.119,.082,1.985)
      if(!far){
        for(let i=0;i<6;i++)m.box(black,s*.466,.949-i*.008,-1.586-i*.075,.39,.046,.054)
        m.face(grille,[[s*.949,.305,-.891],[s*.963,.684,-.928],[s*.949,.472,-.337]])
      }
    }
    m.box(grille,0,1.181,-L+.204,1.867,.048,.214)
    m.box(black,0,.125,L-.235,1.871,.046,.436)
  }
  if(k==='compact'){
    m.box(grille,0,H-.011,-.359,.879,.033,.906)
    if(!far)for(let j=0;j<6;j++)m.box(black,0,B+.081,-1.481-j*.022,.637,.017,.01)
  }
  if(k==='electric'&&!far){
    for(const s of sides)m.bar(chrome,[s*.931,.259,-1.065],[s*.931,.259,1.138],.013)
    m.oval(black,[[H-.016,.051,.124,c+.29],[H+.05,.011,.038,c+.244]],10)
  }
}
