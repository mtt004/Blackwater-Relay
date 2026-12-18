import * as T from 'three'
import {TAU,sides,material,instantiate,black,chrome,steel,ivory,navy,gold,skin,hair,cloth,denim} from './actorModel.js'

const {sin,cos,abs,max,min,PI}=Math
const complexions=[0x9b593b,0xb57c5c,0xe2ad8b,0x663a2b,0xd19469,0xe9bd9a,0x995942,0xcc9a7d]
const shirts=[0x29675e,0xb54c37,0xe9e2ce,0x384560,0xcf9e4f,0xbdd5ce,0x87334a,0x343b41,0x7698b8,0xe2b1a2,0x427b91]
const pants=[0x3b3e48,0x456385,0xd2b592,0x242d43,0x716656,0x8a8b88,0x475742]
const hairColors=[0x352820,0x5c3b26,0x211e21,0xb99269,0x746961,0x4b3122,0x1f1c1f]
const shoe=material(0xffffff,.71,0,0,'shoe')
const knit=material(0x202934,.92), stitching=material(0xd9c9b2,.87)
const sunglasses=material(0x263846,.105,.42)
const lightsole=material(0xdbd8d1,.87),rubber=material(0x292a2d,.85)
const playerColors={skin:0xc38768,hair:0x281d19,cloth:0xd55a31,denim:0x374559,shoe:0xf0eae0}

export function shades(kind,seed){
  if(kind==='player')return playerColors
  const officer=kind==='officer'
  return {
    hair:hairColors[(seed*3+Math.floor(seed/7))%hairColors.length],
    skin:complexions[(seed*5+1)%complexions.length],
    cloth:officer?0x264363:shirts[(seed*7)%shirts.length],
    denim:officer?navy:pants[(seed*5+1+Math.floor(seed/6))%pants.length],
    shoe:officer||seed%3===0?0x16191d:0xece4d8
  }
}

// A continuous angular parameter places the texture seam on the inside of
// sleeves and legs. Rows are [height, horizontal radii, centre, occlusion].
function garment(m,mat,rows,n,side=1,fold=.002){
  const start=rows[0][0],end=rows[rows.length-1][0]
  const jeans=mat===denim
  const rings=rows.map(([y,rx,rz,z=0,x=0,ao=1],i)=>Array.from({length:n+1},(_,j)=>{
    const t=(y-start)/(end-start),a=TAU*j/n+(side>0?PI:0)
    const distance=min(1,Math.abs(y-1.045)*7.8,Math.abs(y-.884)*9.9,
      Math.abs(y-.514)*11,Math.abs(y-.178)*11)
    const pressure=1-distance
    const seam=sin(a)*side
    const crease=sin(y*102+seam*3.5+cos(a*2))+.39*sin(y*174+cos(a)*2)
    const ripple=fold*(sin(a*4+i*.9)+.61*cos(a*7-i*1.3)+pressure*crease*1.36)
    const sag=fold*(1.4*sin(a*3+i*.4)-cos(a+i)+.83*seam*pressure)
    const shade=ao*(1+7*ripple+pressure*crease*.085)
    return [x+cos(a)*(rx+ripple),y+sag,z+sin(a)*(rz+ripple),13+j/n*475,(jeans?1013:535)-t*435,shade]
  }))
  m.patch(mat,rings)
  m.face(mat,rings[0].slice(0,-1))
  m.face(mat,rings[rings.length-1].slice(0,-1).reverse())
}

function head(m,player,officer,style){
  const slim=style<2,cap=officer||style===4,glasses=player||officer||style===3
  const n=player?36:16,beard=player||style===5
  // Head radii, centre and soft occlusion from chin to crown. The face
  // projects further at the chin and brow and recedes around the eyes.
  const profile=[
    [1.526,.024,.032,.077,.71],[1.535,.045,.062,.054,.95],[1.546,.059,.079,.038,1],
    [1.557,.07,.09,.029,.92],[1.571,.075,.098,.023,1],[1.588,.076,.103,.016,1],
    [1.61,.083,.108,.011,1],[1.625,.088,.111,.009,1],[1.642,.088,.11,.006,.9],
    [1.658,.088,.116,.006,1],[1.68,.09,.114,.005,1],[1.707,.09,.112,.003,.95],
    [1.738,.073,.095,.001,.89],[1.768,.049,.057,-.003,.78]]
  const skull=profile.map(([y,w,d,z,ao])=>Array.from({length:n},(_,i)=>{
    const a=(i+.5)*TAU/n,front=max(0,sin(a)),u=cos(a)
    const jaw=(1-T.MathUtils.smoothstep(y,1.536,1.614))
    const underHair=1-.13*T.MathUtils.smoothstep(y,1.616,1.682)*(1-front)
    const x=w*u*(slim?.957:style===6?1.036:1)*underHair
    const lift=jaw*(1-front)*(.013+.01*abs(u))
    const orbital=Math.exp(-(((abs(x)-.034)/.022)**2+((y-1.641)/.013)**2))
    const cheek=Math.exp(-(((abs(x)-.044)/.023)**2+((y-1.615)/.02)**2))
    const round=(.024*u*u+.004*cheek-.004*orbital)*front
    const tone=ao*(.84+.24*front)*(1-.06*abs(u))
    return [x,y+lift,z+d*sin(a)*underHair+round,(beard?282:138)+638*x,
      max(10,4+(1.756-y)*312.5),tone]
  }))
  m.loft(skin,skull)
  // Bridge and tip blend into the cheek surface. The little wings of the
  // nose and the underside have a different profile to the bridge.
  m.oval(skin,[[1.585,.006,.008,.121,0,.6],[1.591,.014,.016,.126,0,.9],
    [1.597,.013,.017,.131],[1.604,.011,.015,.129],[1.626,.008,.012,.122],
    [1.644,.008,.009,.117,0,.94],[1.66,.014,.008,.114,0,.93]],player?14:8)
  const lipPoints=[-1,-.67,-.29,0,.29,.67,1]
  const lipRows=[[.0,-.0045,.121,.68],[.001,-.002,.128,1.08],
    [0,.0002,.126,.43],[0,.0026,.128,.94],[0,.0043,.122,.82]]
  const lips=lipRows.map(([edge,h,z,shade],k)=>lipPoints.map(u=>{
    const f=1-u*u
    return [u*.026,1.565+edge+h*f-.0007*abs(u)+(k===4?.0016*sin(PI*abs(u)):0),
      z-.008*u*u,24,24,shade]
  }))
  m.patch(slim?0x994e48:0x9d5548,lips,true)
  for(const s of sides){
    const x=s*(slim?.084:.09)
    m.oval(skin,[[1.594,.007,.008,.011,x,.73],[1.617,.012,.018,.007,x,.86],
      [1.64,.014,.017,.003,x],[1.653,.01,.013,.002,x],[1.658,.005,.008,0,x,.85]],8)
    m.oval(skin,[[1.588,.006,.006,.124,s*.012,.68],[1.594,.007,.009,.126,s*.012,.89],
      [1.601,.004,.006,.122,s*.011,.84]],7)
    if(player){
      m.oval(skin,[[1.606,.002,.005,.005,x+s*.011,.8],[1.626,.003,.011,.004,x+s*.012,.5],
        [1.649,.002,.008,.004,x+s*.01,.65]],7)
      m.oval(0x52271e,[[1.588,.004,.003,.133,s*.009],[1.591,.003,.002,.135,s*.01]],7)
    }
    // A tapered arch made of two joined ribbons replaces a rigid round brow.
    const arch=[[.012,1.657,.123,.0019],[.029,1.662,.121,.0034],[.045,1.664,.115,.003],
      [.058,1.663,.105,.0021],[.067,1.658,.093,.0004]]
    m.patch(hair,[-1,1].map(d=>arch.map(([x,y,z,w])=>[s*x,y+d*w,z,24,24,.66])),s>0)
    if(glasses){
      const lens=(size,z)=>Array.from({length:player?24:10},(_,i)=>{
        const a=i*TAU/(player?24:10)
        const dx=cos(a)*size,dy=sin(a)*size
        return [s*(.041+dx),1.638+.59*dy+.06*dx+.0015*cos(2*a),z-.25*dx-.13*dy]
      })
      const rim=lens(.035,.134),glass=lens(.0328,.136)
      m.face(black,s===1?rim:rim.slice().reverse())
      m.face(sunglasses,s===1?glass:glass.reverse())
      m.bar(black,[s*.073,1.649,.127],[x,1.645,.089],.0029,5)
      m.bar(black,[x,1.645,.089],[x,1.641,.004],.003,5)
      if(player){
        m.bar(gold,[s*.051,1.657,.132],[s*.072,1.652,.13],.00125,4)
        m.bar(gold,[s*.074,1.647,.128],[s*.08,1.646,.116],.0017,4)
      }
    }else{
      const pts=[-1,-.72,-.32,0,.35,.7,1]
      const edge=(u,h,d)=>[s*(.034+.015*u),1.64+.0016*u+h*(1-u*u),.116-.0045*u-.002*u*u+d*(1-u*u)]
      m.patch(0xc1ada0,[-.0035,0,.0042].map(h=>pts.map(u=>edge(u,h,h?.002:.003))),s>0)
      m.oval(0x4b3224,[[1.635,.002,.002,.119,s*.034],[1.64,.005,.003,.119,s*.034],
        [1.645,.002,.002,.119,s*.034]],7)
      m.bar(0x221917,[s*.034,1.64,.121],[s*.034,1.64,.122],.0028,6)
      m.bar(0xe5e3dc,[s*.035,1.641,.122],[s*.035,1.641,.123],.00095,5)
      m.patch(0x4c372c,[.0047,.0067].map(h=>pts.map(u=>edge(u,h,.005))),s>0)
    }
  }
  if(glasses)m.bar(black,[-.011,1.647,.143],[.011,1.647,.143],.0026,6)
  // Hair direction follows the crown, with shorter, irregular strands at
  // the temples and nape and a longer continuous sweep across the part.
  const hairline=Array.from({length:n+1},(_,i)=>{
    const a=i*TAU/n,s=sin(a),u=cos(a)
    const y=1.635+.064*s+.025*max(0,s)*abs(u)+.004*cos(a*5)+.002*sin(a*13)
    return [(.09+(slim?-.004:.002))*u,y,.008+.108*s,363+125*i/n,76,1.24]
  })
  const rows=[[1.679,.097,.125,.004,0,1.33],[1.736,.094,.111,.004,-.004,1.55],
    [1.768,.074,.086,.007,-.009,1.63],[1.786,.048,.055,.009,-.011,1.51],[1.791,.006,.009,.01,-.014,1.32]]
  m.patch(hair,[hairline,...rows.map(([y,w,d,z,x,ao],k)=>Array.from({length:n+1},(_,i)=>{
    const a=(i/n)*TAU,part=.002*cos(a*7+k*.83)
    return [x+(w+part)*cos(a),max(hairline[i][1]+.005*(k+1),y+.003*cos(a*5)),z+(d+part)*sin(a),
      363+125*i/n,64-k*13,ao]
  }))])
  if(cap){
    m.oval(navy,[[1.676,.106,.135,.017],[1.733,.114,.132,.016],[1.79,.087,.103,.012],
      [1.801,.063,.068,.009]],12)
    m.oval(navy,[[1.666,.096,.079,.127],[1.677,.104,.078,.127]],12)
    if(officer)m.oval(gold,[[1.696,.01,.007,.151],[1.72,.019,.009,.151],[1.738,.013,.009,.149]],7)
  }else if(slim){
    if(style===0)m.oval(hair,[[1.336,.039,.026,-.149],[1.358,.11,.042,-.131],
      [1.51,.119,.081,-.092],[1.671,.11,.093,-.036],[1.752,.097,.089,-.02]],11)
    else{
      m.oval(hair,[[1.386,.018,.022,-.146],[1.491,.056,.045,-.147],[1.6,.05,.059,-.118],
        [1.673,.041,.039,-.102]],9)
      m.oval(black,[[1.622,.045,.043,-.117],[1.637,.042,.04,-.112]],8)
    }
  }else if(player){
    // Separate curved, tapered locks catch highlights along the swept-back quiff.
    for(let i=-6;i<=6;i++){
      const x=.012*i,z=.107-.0011*i*i,lift=.009*cos(i*.64)-.0008*i*i+.002*sin(i*3.4)
      const lock=[[1.693+.004*sin(i*1.8),.008,.008,z,x,1.29],[1.727,.016,.026,z+.003,x,1.56],
        [1.762+lift,.019,.044,z-.013,x-.011,1.82],[1.786+lift,.018,.042,z-.044,x-.024,1.76],
        [1.8+lift,.009,.021,z-.079,x-.031,1.49]]
      m.loft(hair,lock.map(([y,w,d,z,x,light],k)=>Array.from({length:9},(_,j)=>{
        const a=TAU*j/9
        return [x+w*cos(a),y,z+d*sin(a),423+4*i+28*cos(a)+2*k,75-k*16,light]
      })))
    }
    for(const s of sides){
      m.oval(hair,[[1.62,.007,.011,.042,s*.084],[1.68,.015,.046,.043,s*.079],
        [1.743,.014,.059,.029,s*.076]],8)
      m.oval(hair,[[1.599,.002,.004,.055,s*.075,.68],[1.624,.006,.011,.045,s*.081],
        [1.653,.009,.017,.039,s*.083]],7)
    }
  }
}

function accessories(m,style,variant){
  const caramel=0x754328,trim=0x442c24
  if((style===0||style===3)&&variant){
    // Curved strap crosses the shoulder and ends at a leather satchel.
    const track=[[.158,.951,-.133],[.104,1.132,-.106],[.014,1.265,-.137],
      [-.081,1.377,-.123],[-.127,1.453,-.074],[-.137,1.474,.01],
      [-.121,1.427,.112],[-.021,1.304,.164],[.057,1.188,.128],
      [.135,1.081,.085],[.179,.991,.046],[.19,.932,-.064]]
    for(let i=1;i<track.length;i++)m.bar(trim,track[i-1],track[i],.011,4)
    m.oval(caramel,[[.841,.081,.039,-.117,.147],[.856,.108,.053,-.113,.147],
      [.984,.109,.046,-.118,.147],[1.004,.088,.032,-.121,.147]],9)
    m.oval(trim,[[.933,.111,.054,-.12,.147],[.992,.108,.046,-.118,.147]],9)
    m.box(gold,.151,.936,-.173,.029,.027,.009)
  }else if(style===2&&variant||style===4&&!variant){
    const canvas=style===2?0x454d47:0x384458
    for(const s of sides){
      const strap=[[.124,1.383,-.142],[.147,1.453,-.073],[.161,1.464,.02],
        [.162,1.39,.113],[.165,1.307,.12],[.17,1.207,.073],[.16,1.078,-.088]]
      for(let i=1;i<strap.length;i++){
        const pt=j=>[strap[j][0]*s,strap[j][1],strap[j][2]]
        m.bar(canvas,pt(i-1),pt(i),.021,5)
      }
      m.box(black,s*.165,1.246,.101,.041,.037,.023)
    }
    m.oval(canvas,[[.99,.106,.058,-.191],[1.032,.16,.096,-.193],[1.276,.157,.095,-.181],
      [1.382,.146,.081,-.17],[1.426,.078,.048,-.161]],10)
    m.oval(0x222935,[[1.028,.108,.052,-.254],[1.058,.134,.064,-.253],[1.198,.123,.043,-.248]],9)
    m.bar(steel,[-.096,1.166,-.292],[.096,1.166,-.292],.004)
    m.box(caramel,0,1.302,-.281,.044,.04,.009)
  }else if(style===1||style===0){
    // Narrow pendant necklace follows the collar rather than camera-facing.
    for(const s of sides){
      m.bar(gold,[s*.068,1.487,.061],[s*.039,1.381,.151],.0028,4)
      m.bar(gold,[s*.039,1.381,.151],[0,1.344,.161],.0028,4)
    }
    m.oval(gold,[[1.312,.004,.003,.166],[1.326,.012,.006,.166],[1.344,.004,.003,.165]],6)
  }
  if(style===5||style===3&&!variant){
    // Contrasting polo collar and placket.
    for(const s of sides){
      const flap=[[s*.096,1.476,.071],[s*.087,1.391,.144],[s*.013,1.441,.142],[s*.045,1.501,.07]]
      m.face(0xe2dbca,s>0?flap.reverse():flap)
    }
    m.bar(stitching,[0,1.449,.133],[0,1.315,.161],.009,4)
    for(let i=0;i<3;i++)m.box(ivory,0,1.324+i*.036,.166-i*.007,.01,.01,.006)
  }else if(style===6){
    m.oval(cloth,[[1.262,.053,.04,-.136],[1.356,.148,.074,-.125],[1.418,.158,.091,-.103],
      [1.463,.139,.104,-.066],[1.492,.097,.1,-.032]],12)
    for(const s of sides)m.bar(stitching,[s*.056,1.482,.108],[s*.043,1.31,.164],.0038)
  }
}

function torso(m,player,officer,style,variant,vendor){
  const slim=style<2
  const width=slim?.19:.22
  const jacket=player||style===6
  m.joint('torso',0,.946)
  m.oval(skin,[[1.438,.073,.081,.003,0,.67],[1.502,slim?.046:.058,.065,.001,0,.81],
    [1.541,slim?.046:.055,.061,-.002,0,.67],[1.605,.061,.066,.009,0,.56]],12)
  // Waist, rib cage and fitted shoulder yoke. Compressed bands suggest cloth gathering.
  const rows=[
    [.907,.169,.121,-.006,0,.68],[.951,.186,.142,-.006,0,.92],[.974,.193,.149,-.006],
    [1.021,.178,.133,-.003,0,.84],[1.039,.182,.139],[1.113,slim?.136:.167,.115,.002,0,.9],
    [1.181,slim?.153:.182,.121,.003],[1.291,width*.943,.14,.014],[1.356,width,.141,.012],
    [1.428,width,.12,.003],[1.466,.158,.103,.004,0,.92],[1.49,.087,.081,.005,0,.72]]
  if(player){
    rows.splice(3,0,[.989,.177,.136,-.003,0,.86],[1.002,.19,.139,-.003,0,.97])
    rows.splice(7,0,[1.064,.172,.127,-.001,0,.87],[1.084,.176,.129,0,0,.99])
    rows.splice(11,0,[1.21,.181,.119,.003,0,.96],[1.232,.193,.127,.006])
  }
  garment(m,cloth,player?rows:rows.filter((a,i)=>i!==3&&i!==6),player?28:12,1,player?.0047:jacket?.004:.0026)
  m.oval(denim,[[.812,.113,.098,-.014,0,.72],[.845,.164,.124,-.021],
    [.891,.187,.138,-.018],[.969,.174,.123,-.004,0,.76]],player?15:10)
  if(jacket){
    m.oval(knit,[[.903,.179,.134,-.006],[.911,.192,.147,-.007],[.954,.192,.15,-.007]],16)
    m.oval(knit,[[1.448,.1,.107,.008],[1.482,.112,.108,.007],[1.514,.082,.085,.008]],20)
    m.oval(stitching,[[1.497,.104,.102,.008],[1.503,.099,.097,.008]],16)
    const zip=[[0,.913,.144],[0,.973,.149],[0,1.013,.144],[0,1.04,.149],[0,1.084,.138],
      [0,1.113,.124],[0,1.18,.129],[0,1.235,.139],[0,1.29,.155],[0,1.355,.156],[0,1.448,.125]]
    for(let i=1;i<zip.length;i++){
      m.bar(knit,zip[i-1],zip[i],.01)
      m.bar(steel,zip[i-1].map((v,k)=>v+(k===2?.008:0)),zip[i].map((v,k)=>v+(k===2?.008:0)),.0035,4)
    }
    m.box(chrome,0,1.431,.147,.012,.033,.008)
    for(const s of sides){
      m.bar(knit,[s*.089,1,.129],[s*.126,1.042,.111],.01)
      m.bar(knit,[s*.126,1.042,.111],[s*.158,1.078,.067],.01)
      m.bar(stitching,[s*.089,1.003,.14],[s*.126,1.044,.121],.0028)
      m.bar(stitching,[s*.126,1.044,.121],[s*.16,1.08,.074],.0028)
      m.bar(stitching,[0,1.34,-.14],[s*.114,1.371,-.113],.005)
      m.bar(stitching,[s*.114,1.371,-.113],[s*.197,1.416,-.066],.005)
      m.bar(knit,[0,1.33,-.14],[s*.114,1.36,-.113],.004)
      m.bar(knit,[s*.114,1.36,-.113],[s*.197,1.405,-.066],.004)
    }
    if(player){
      const patch=(x,y)=>[x,y,-.138+.021*((y-1.277)/.091)**2]
      m.decal(0xffffff,[[-.118,1.378,.137],[-.051,1.378,.159],[-.051,1.321,.159],[-.118,1.321,.137]],526,811,196,196)
      m.decal(0xffffff,[patch(.066,1.291),patch(-.066,1.291),patch(-.066,1.212),patch(.066,1.212)],751,824,258,154)
    }
  }else if(officer){
    m.oval(black,[[.905,.191,.159,-.009],[.968,.197,.158,-.006]],12)
    m.box(chrome,0,.932,.155,.071,.041,.009)
    m.oval(navy,[[1.417,.121,.121,.018],[1.49,.103,.099,.014]],12)
    for(const s of sides){
      m.box(black,s*.18,.93,-.018,.062,.103,.113)
      m.box(navy,s*.093,1.32,.146,.095,.082,.017)
      m.box(black,s*.093,1.349,.154,.093,.021,.013)
      m.bar(gold,[s*.094,1.347,.16],[s*.094,1.347,.166],.006)
    }
    m.box(gold,-.093,1.397,.142,.044,.039,.016)
    m.decal(ivory,[[.126,1.363,-.136],[-.126,1.363,-.136],[-.126,1.313,-.136],[.126,1.313,-.136]],518,539,493,96)
  }else{
    m.oval(cloth,[[1.451,.099,.097,.009],[1.491,.088,.086,.007]],10)
  }
  if(vendor){
    const apron=style%2?0x215051:0x613b2a
    for(const s of sides)m.bar(apron,[s*.056,1.487,.074],[s*.083,1.318,.152],.012,5)
    m.patch(apron,[[.731,.165,.145],[.926,.16,.157],[1.128,.121,.123],[1.333,.114,.167]].map(
      ([y,w,z])=>[-1,-.5,0,.5,1].map(u=>[u*w,y,z-u*u*.047])),true)
    m.box(ivory,-.053,1.303,.165,.063,.03,.006)
  }else if(!officer&&!player)accessories(m,style,variant)
}

function arm(m,s,player,officer,style){
  const x=(style<2?.197:.222)*s,a=x+s*.027
  const long=player||style===6||officer
  m.joint('arm'+s,x,1.414,0,'torso')
  const sleeve=[[long?1.051:1.218,.063,.07,-.021,a,.81],[1.245,.069,.079,-.014,x+s*.019],
    [1.35,.079,.092,-.002,x],[1.409,.073,.081,0,x-s*.014],
    [1.442,.05,.061,0,x-s*.033],[1.458,.019,.043,0,x-s*.06]]
  if(player)sleeve.splice(1,0,[1.083,.07,.074,-.026,a,.96],[1.101,.063,.066,-.025,a,.85],
    [1.118,.069,.074,-.024,a,.95],[1.133,.065,.071,-.022,a,.83],[1.161,.071,.079,-.019,a,.93])
  garment(m,cloth,sleeve,player?12:8,s,.0027)
  if(!long)m.oval(skin,[[1.05,.047,.056,-.029,a],[1.146,.056,.065,-.02,a],[1.244,.06,.067,-.014,x+s*.018,.73]],8)
  if(player||officer){
    m.oval(officer?navy:stitching,[[1.246,.075,.086,-.013,x+s*.02],[1.285,.079,.093,-.011,x+s*.012]],12)
    m.oval(knit,[[1.251,.077,.089,-.013,x+s*.019],[1.261,.079,.092,-.012,x+s*.017]],12)
  }
  m.joint('elbow'+s,a,1.083,-.027,'arm'+s)
  const forearm=[[.815,.038,.041,-.013,a-s*.01],[.932,.054,.059,-.017,a],
    [1.012,.063,.068,-.021,a],[1.073,.062,.067,-.026,a],[1.11,.053,.056,-.023,a]]
  if(long){
    if(player)forearm.splice(1,0,[.857,.058,.064,-.014,a,.95],[.876,.055,.058,-.014,a,.84],
      [.895,.061,.064,-.012,a],[.915,.053,.058,-.014,a,.81])
    garment(m,cloth,forearm,player?12:8,s,.003)
    m.oval(knit,[[.805,.043,.046,-.012,a-s*.01],[.851,.052,.059,-.012,a-s*.005]],12)
  }else m.oval(skin,forearm,8)
  if(player&&s===1){
    m.oval(black,[[.792,.043,.047,-.012,a-s*.01],[.818,.044,.048,-.012,a-s*.01]],10)
    m.bar(steel,[a+.027,.805,-.009],[a+.039,.805,-.009],.024,12)
    m.bar(black,[a+.034,.805,-.009],[a+.04,.805,-.009],.021,12)
    m.bar(ivory,[a+.041,.805,-.009],[a+.041,.816,.001],.0015,4)
  }
  const palm=a-s*.012
  m.oval(skin,[[player?.729:.683,.023,.031,.018,palm-s*.011,.76],[.752,.036,.047,.005,palm],
    [.799,.035,.044,-.006,palm],[.832,.034,.039,-.014,palm,.8]],8)
  m.bar(skin,[palm-s*.018,.778,.025],[palm-s*.028,.724,.061],.016)
  if(player)for(let i=0;i<4;i++){
    const z=.046-i*.022,y=.69+.004*abs(i-1)
    m.bar(skin,[palm+s*.005,.744,z],[palm,y,z+.004],.0116,6)
    m.bar(skin,[palm,y,z+.004],[palm-s*.026,y-.024,z+.007],.0102,6)
  }
}

function leg(m,s,player,officer,style){
  const x=.094*s,shorts=style===2||style===4
  m.joint('thigh'+s,x,.895,0)
  const thigh=[[shorts?.555:.459,.074,.081,.019,x],[.587,.079,.094,.011,x],
    [.714,.092,.112,-.004,x],[.827,.097,.126,-.016,x],[.918,.086,.114,-.014,x,.78]]
  if(player)thigh.splice(1,0,[.498,.075,.086,.019,x,.88],[.517,.077,.087,.019,x],
    [.534,.074,.079,.016,x,.87],[.551,.079,.089,.019,x],[.569,.077,.087,.014,x,.9])
  garment(m,denim,thigh,player?14:9,s,.002)
  if(player){
    // Pocket panels follow the taper between seat and thigh.
    const patch=(u,v)=>[x+u*.056,.847-v*.103,-.15+v*.026+u*u*.011]
    m.patch(denim,[[-1,0,1].map(u=>patch(u,1)),[-1,0,1].map(u=>patch(u,0))])
    for(const side of sides){
      m.bar(0x85715a,patch(side,0),patch(side,1),.0019,4)
      m.bar(0x85715a,patch(side,1),patch(0,1.12),.0019,4)
    }
    m.bar(0x756857,patch(-1,.18),patch(1,.18),.002,4)
  }
  if(shorts)m.oval(skin,[[.462,.059,.066,.021,x],[.551,.066,.074,.018,x],[.595,.068,.083,.016,x,.64]],8)
  m.joint('shin'+s,x,.502,.019,'thigh'+s)
  const calf=[[.112,.052,.06,-.002,x],[.241,.056,.063,-.006,x],[.337,.071,.084,-.017,x],
    [.407,.068,.074,-.007,x],[.489,.067,.075,.018,x],[.532,.063,.069,.015,x]]
  if(shorts)m.oval(skin,calf,8)
  else{
    if(player)calf.splice(1,0,[.145,.065,.071,-.01,x,.97],[.156,.058,.065,-.009,x,.84],
      [.173,.066,.069,-.011,x],[.193,.058,.065,-.005,x,.82],[.216,.061,.067,-.006,x])
    garment(m,denim,calf,player?13:8,s,.003)
  }
  m.joint('foot'+s,x,.106,0,'shin'+s)
  const sole=officer?rubber:lightsole
  m.oval(sole,[[.003,.058,.131,.05,x,.52],[.018,.069,.15,.054,x,.78],[.042,.071,.151,.054,x]],player?16:9)
  m.oval(shoe,[[.039,.068,.149,.054,x],[.072,.068,.145,.056,x],
    [.099,.062,.11,.033,x],[.133,.058,.083,.001,x],[.155,.055,.068,-.003,x,.73]],player?16:9)
  if(player){
    m.oval(knit,[[.103,.065,.075,-.016,x],[.126,.062,.07,-.013,x]],13)
    m.box(0xce4c2d,x,.091,-.087,.057,.026,.008)
    for(let i=0;i<4;i++)m.bar(stitching,[x-.033,.105+.007*i,.138-.016*i],[x+.033,.105+.007*i,.134-.016*i],.0047)
    for(const t of sides){
      m.bar(navy,[x+t*.067,.057,.087],[x+t*.058,.11,.018],.009)
      m.bar(navy,[x+t*.067,.057,.049],[x+t*.058,.104,-.014],.008)
    }
  }
}

export function distant(m,style,mark=()=>{}){
  const width=style<2?.181:.21
  m.oval(cloth,[[.898,.165,.132],[1.038,.168,.124],[1.376,width,.139],[1.459,.114,.087]],7)
  m.oval(denim,[[.777,.152,.119],[.949,.169,.127]],7)
  m.oval(skin,[[1.452,.077,.092],[1.681,.101,.12,.023]],7)
  m.oval(hair,[[1.647,.099,.11],[1.76,.097,.097],[1.792,.049,.063]],7)
  mark(0)
  for(const s of sides){
    m.oval(denim,[[.094,.057,.067,0,.097*s],[.497,.074,.082,.018,.097*s],[.882,.096,.121,0,.088*s]],6)
    m.box(shoe,.097*s,.064,.04,.126,.128,.255)
    mark(s)
    m.oval(cloth,[[1.091,.064,.069,0,(width+.042)*s],[1.418,.069,.071,0,width*s]],6)
    m.oval(skin,[[.705,.034,.04,.038,(width+.039)*s],[1.112,.055,.058,0,(width+.042)*s]],5)
    mark(2*s)
  }
}

export function stature(scale,kind,seed){
  return kind==='ped'?scale.set(.91+seed%9*.021,.92+(seed*7)%11*.014,.96+seed%3*.04):scale.setScalar(1)
}

export function person(kind,seed,far){
  const player=kind==='player',officer=kind==='officer'
  const style=player||officer?7:seed%7
  const variant=!far&&kind==='ped'?Math.floor(seed/7)%2:0
  const group=instantiate(kind+style+'-'+variant,far,m=>{
    if(far){distant(m,style);return}
    torso(m,player,officer,style,variant,kind==='vendor')
    m.joint('head',0,1.539,.016,'torso')
    head(m,player,officer,style)
    for(const s of sides){
      leg(m,s,player,officer,style)
      arm(m,s,player,officer,style)
    }
  },shades(kind,seed))
  stature(group.scale,kind,seed)
  return group
}

const reach=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3(),axis=new T.Vector3()
const inverse=new T.Quaternion()

// Solve the two links in the shoulder's frame. The elbows hang down and
// outwards, and both hands continue to grip the rotating, inclined rim.
export function grip(person,s,angle,hub,axle,wheelRadius){
  const r=person.rig
  const arm=r['arm'+s],forearm=r['elbow'+s]
  const a=angle+(s>0?.24:Math.PI-.24)
  const dy=wheelRadius*sin(a)
  reach.set(wheelRadius*cos(a)+hub.x,hub.y+dy*axle.z,hub.z-dy*axle.y).sub(person.position)
  reach.sub(r.torso.position).applyQuaternion(inverse.copy(r.torso.quaternion).invert()).sub(arm.position)
  wrist.set(-.012*s,-.345,.04)
  const d=reach.length(),upper=forearm.position.lengthSq()
  const step=(upper+d*d-wrist.lengthSq())/(2*d)
  reach.divideScalar(d)
  elbow.set(.28*s,-1,0)
  elbow.addScaledVector(reach,-elbow.dot(reach)).setLength(Math.sqrt(Math.max(0,upper-step*step)))
  elbow.addScaledVector(reach,step)
  reach.multiplyScalar(d).sub(elbow)
  arm.quaternion.setFromUnitVectors(axis.copy(forearm.position).normalize(),elbow.normalize())
  reach.applyQuaternion(inverse.copy(arm.quaternion).invert())
  forearm.quaternion.setFromUnitVectors(wrist.normalize(),reach.normalize())
}
