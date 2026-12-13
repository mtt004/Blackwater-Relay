import {TAU,sides,material,instantiate,black,chrome,steel,ivory,navy,gold,skin,hair,cloth,denim} from './actorModel.js'

const {sin,cos,abs,max,min,PI}=Math
const complexions=[0x9b593b,0xb57c5c,0xe2ad8b,0x663a2b,0xd19469,0xe9bd9a,0x995942,0xcc9a7d]
const shirts=[0x29675e,0xb54c37,0xe9e2ce,0x384560,0xcf9e4f,0xbdd5ce,0x87334a,0x343b41,0x7698b8,0xe2b1a2,0x427b91]
const pants=[0x3b3e48,0x456385,0xd2b592,0x242d43,0x716656,0x8a8b88,0x475742]
const hairColors=[0x352820,0x5c3b26,0x211e21,0xb99269,0x746961,0x4b3122,0x1f1c1f]
const shoe=material(0xffffff,.71,0,0,'shoe')
const knit=material(0x202934,.92), stitching=material(0xd9c9b2,.87)
const sunglasses=material(0x102536,.074,.54)
const lightsole=material(0xdbd8d1,.87),rubber=material(0x292a2d,.85)
const playerColors={skin:0xc38768,hair:0x281d19,cloth:0xd55a31,denim:0x374559,shoe:0xf0eae0}

function shades(kind,seed){
  if(kind==='player')return playerColors
  const officer=kind==='officer'
  return {
    hair:hairColors[(seed*3)%hairColors.length],
    skin:complexions[(seed*5+1)%complexions.length],
    cloth:officer?0x264363:shirts[(seed*7)%shirts.length],
    denim:officer?navy:pants[(seed*5+1)%pants.length],
    shoe:officer||seed%3===0?0x16191d:0xece4d8
  }
}

// A continuous angular parameter places the texture seam on the inside of
// sleeves and legs. Rows are [height, horizontal radii, centre, occlusion].
function garment(m,mat,rows,n,side=1,fold=.002){
  const start=rows[0][0],end=rows.at(-1)[0]
  const jeans=mat===denim
  const rings=rows.map(([y,rx,rz,z=0,x=0,ao=1],i)=>Array.from({length:n+1},(_,j)=>{
    const t=(y-start)/(end-start),a=TAU*j/n+(side>0?PI:0)
    const ripple=fold*(sin(a*4+i*.9)+.61*cos(a*7-i*1.3))
    const sag=fold*(1.4*sin(a*3+i*.4)-cos(a+i))
    const shade=ao*(1+6*ripple)
    return [x+cos(a)*(rx+ripple),y+sag,z+sin(a)*(rz+ripple),13+j/n*475,(jeans?1013:535)-t*435,shade]
  }))
  m.patch(mat,rings)
  m.face(mat,rings[0].slice(0,-1))
  m.face(mat,rings.at(-1).slice(0,-1).reverse())
}

function head(m,player,officer,style){
  const slim=style<2,cap=officer||style===4,glasses=player||officer||style===3
  const n=player?28:12
  // Vary jaw, cheek, brow and hairline independently of the cranium.
  const profile=[
    [1.524,.026,.037,.079,.57],[1.536,.047,.062,.058,.74],[1.552,.069,.084,.039,.9],
    [1.573,.078,.095,.027,1],[1.602,.086,.107,.016,.94],[1.627,.091,.112,.011,1],
    [1.646,.09,.112,.008,.84],[1.663,.091,.117,.009,1],[1.7,.091,.112,.006,1],
    [1.738,.073,.095,.002,.89],[1.771,.049,.057,-.003,.78]]
  const skull=profile.map(([y,w,d,z,ao])=>Array.from({length:n},(_,i)=>{
    const a=(i+.5)*TAU/n,front=max(0,sin(a)),u=cos(a)
    const cheek=front>0&&abs(u)<.81
    const indent=cheek&&y===1.646?.006:0
    const round=front>0?.023*u*u*front:0
    const tone=ao*(.88+.12*front)*(1-.08*abs(u))
    return [w*u*(slim?.93:1),y,z+d*sin(a)+round-indent,24,24,tone]
  }))
  m.loft(skin,skull)
  m.oval(skin,[[1.586,.013,.009,.125,0,.67],[1.593,.017,.015,.13],[1.599,.012,.017,.133],
    [1.611,.01,.012,.129],[1.649,.009,.008,.118]],player?12:7)
  m.oval(0x8c493b,[[1.561,.016,.005,.121],[1.565,.024,.006,.123],[1.57,.017,.004,.121]],8)
  if(player||style===5){
    const lower=skull.slice(0,5).map((row,k)=>row.map(([x,y,z])=>
      [x*1.007,y-.001,z+.0016,24,24,1.02+k*.58]))
    for(let i=0;i<n;i++){
      const [x,,z]=lower.at(-1)[i]
      const side=abs(x)/.093
      lower.at(-1)[i][1]=z>0?1.553+side*side*.062:1.569
    }
    // Stubble follows the jawline; leave the cheeks, collar and lips clear.
    for(let i=0;i<n;i++){
      const tip=lower.at(-1)[i]
      for(let j=1;j<4;j++)if(lower[j][i][1]>tip[1]-.003)lower[j][i][1]=tip[1]-.002*(4-j)
    }
    const jaw=lower.map(row=>row.filter(([, ,z])=>z>.021))
    if(jaw.every(row=>row.length===jaw[0].length))m.patch(hair,jaw)
    else m.patch(hair,lower.map(row=>row.slice(0,n/2)))
  }
  for(const s of sides){
    const x=s*(slim?.086:.093)
    m.oval(skin,[[1.594,.008,.011,.013,x,.73],[1.615,.012,.018,.007,x,.89],
      [1.64,.014,.017,.004,x],[1.656,.008,.011,.002,x]],7)
    if(player){
      m.bar(0x673424,[x+s*.011,1.614,.005],[x+s*.01,1.636,.009],.004,5)
      m.oval(0x56312d,[[1.588,.005,.004,.137,s*.009],[1.591,.004,.003,.14,s*.009]],6)
    }
    m.bar(hair,[s*.013,1.664,.126],[s*.046,1.67,.12],.0046,6)
    m.bar(hair,[s*.046,1.67,.12],[s*.065,1.662,.103],.0038,5)
    if(glasses){
      const lens=(size,z)=>Array.from({length:player?14:8},(_,i)=>{
        const a=i*TAU/(player?14:8)
        const dx=cos(a)*size,dy=sin(a)*size
        return [s*(.044+dx),1.642+.68*dy+.075*dx,z-.19*dx-.1*dy]
      })
      const rim=lens(.036,.136),glass=lens(.032,.138)
      m.face(black,s===1?rim:rim.slice().reverse())
      m.face(sunglasses,s===1?glass:glass.reverse())
      m.bar(black,[s*.077,1.648,.13],[x,1.646,.09],.004,5)
      m.bar(black,[x,1.646,.09],[x,1.642,.004],.004,5)
      if(player)m.bar(gold,[s*.055,1.665,.134],[s*.077,1.656,.13],.0017,4)
    }else{
      m.oval(0xc5b8b0,[[1.634,.009,.003,.113,s*.034],[1.64,.014,.006,.115,s*.034],
        [1.645,.01,.004,.114,s*.034]],7)
      m.bar(0x382720,[s*.034,1.639,.12],[s*.034,1.639,.122],.0053,7)
      m.bar(0x53423b,[s*.021,1.643,.122],[s*.046,1.645,.115],.0018,4)
    }
  }
  if(glasses)m.bar(black,[-.014,1.642,.14],[.014,1.642,.14],.0037,6)
  // Hair starts below the ear at the nape and above the temples at the front.
  const hairline=Array.from({length:n},(_,i)=>{
    const a=i*TAU/n,s=sin(a)
    const y=1.641+.085*min(.71,s)+.033*abs(s)*max(0,s)-.011*cos(a*3)
    return [.092*cos(a),y,.017+.112*s,24,24,.74]
  })
  const rows=[[1.714,.099,.124,.006,0,.88],[1.751,.093,.105,.004,-.004,1],
    [1.784,.067,.073,.012,-.012,1.21],[1.795,.031,.036,.018,-.014,1.28]]
  m.loft(hair,[hairline,...rows.map(([y,w,d,z,x,ao])=>Array.from({length:n},(_,i)=>{
    const a=i*TAU/n
    return [x+w*cos(a),max(hairline[i][1]+.006,y+.004*cos(a*5)),z+d*sin(a),24,24,ao]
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
    for(let i=-5;i<=5;i++){
      const x=.014*i,z=.116-.002*i*i,lift=.012*cos(i*.64)-.001*i*i
      const lock=[[1.695,.009,.014,z,x,.74],[1.729,.023,.034,z+.004,x,.97],
        [1.769+lift,.023,.056,z-.019,x-.009,1.56],[1.792+lift,.019,.049,z-.043,x-.021,1.39],
        [1.8+lift,.009,.021,z-.079,x-.031,1.49]]
      m.oval(hair,lock,8)
    }
    for(const s of sides){
      m.oval(hair,[[1.62,.007,.011,.042,s*.084],[1.68,.015,.046,.043,s*.079],
        [1.743,.014,.059,.029,s*.076]],8)
      m.bar(hair,[s*.079,1.629,.044],[s*.067,1.589,.068],.007)
    }
  }
}

function torso(m,player,officer,style){
  const slim=style<2
  const width=slim?.19:.22
  const jacket=player||style===6
  m.joint('torso',0,.946)
  m.oval(skin,[[1.438,.077,.087,.003,0,.68],[1.5,.07,.073,.004,0,.83],[1.606,.063,.067,.009,0,.67]],10)
  // Waist, rib cage and fitted shoulder yoke. Compressed bands suggest cloth gathering.
  const rows=[
    [.907,.169,.121,-.006,0,.68],[.951,.186,.142,-.006,0,.92],[.974,.193,.149,-.006],
    [1.021,.178,.133,-.003,0,.84],[1.039,.182,.139],[1.113,slim?.136:.167,.115,.002,0,.9],
    [1.181,slim?.153:.182,.121,.003],[1.291,width*.943,.14,.014],[1.356,width,.141,.012],
    [1.428,width,.12,.003],[1.466,.158,.103,.004,0,.92],[1.49,.087,.081,.005,0,.72]]
  garment(m,cloth,player?rows:rows.filter((a,i)=>i!==3&&i!==6),player?22:12,1,jacket?.0054:.0026)
  m.oval(denim,[[.812,.113,.098,-.014,0,.72],[.845,.164,.124,-.021],
    [.891,.187,.138,-.018],[.969,.174,.123,-.004,0,.76]],player?15:10)
  if(jacket){
    m.oval(knit,[[.903,.179,.134,-.006],[.911,.192,.147,-.007],[.954,.192,.15,-.007]],16)
    m.oval(knit,[[1.424,.124,.12,.011],[1.487,.111,.108,.007],[1.514,.082,.085,.008]],16)
    m.oval(stitching,[[1.497,.104,.102,.008],[1.503,.099,.097,.008]],16)
    const zip=[[0,.913,.143],[0,.973,.147],[0,1.09,.12],[0,1.17,.127],[0,1.29,.155],[0,1.355,.156],[0,1.448,.125]]
    for(let i=1;i<zip.length;i++){
      m.bar(knit,zip[i-1],zip[i],.01)
      m.bar(steel,zip[i-1].map((v,k)=>v+(k===2?.008:0)),zip[i].map((v,k)=>v+(k===2?.008:0)),.0035,4)
    }
    m.box(chrome,0,1.431,.147,.012,.033,.008)
    for(const s of sides){
      m.bar(knit,[s*.089,1,.131],[s*.158,1.078,.068],.011)
      m.bar(stitching,[s*.089,1.003,.14],[s*.156,1.08,.074],.003)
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
}

function arm(m,s,player,officer,style){
  const x=(style<2?.207:.232)*s,a=x+s*.03
  const long=player||style===6||officer
  m.joint('arm'+s,x,1.414,0,'torso')
  const sleeve=[[long?1.051:1.218,.063,.07,-.021,a,.81],[1.245,.069,.079,-.014,x+s*.019],
    [1.35,.079,.092,-.002,x],[1.409,.073,.081,0,x-s*.014],
    [1.442,.05,.061,0,x-s*.033],[1.458,.019,.043,0,x-s*.06]]
  if(player)sleeve.splice(1,0,[1.092,.073,.076,-.026,a,.96],[1.118,.067,.071,-.024,a,.78],
    [1.161,.071,.079,-.019,a,.93])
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
    if(player)forearm.splice(1,0,[.876,.058,.062,-.014,a,.84],[.901,.064,.063,-.012,a],[.915,.054,.059,-.014,a,.76])
    garment(m,cloth,forearm,player?12:8,s,.003)
    m.oval(knit,[[.805,.045,.048,-.012,a-s*.01],[.857,.061,.067,-.012,a-s*.005]],12)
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
  if(player)thigh.splice(1,0,[.504,.079,.087,.023,x,.84],[.533,.077,.082,.018,x])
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
    if(player)calf.splice(1,0,[.156,.068,.071,-.013,x,.83],[.178,.066,.069,-.011,x],[.193,.058,.065,-.005,x,.82])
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

function distant(m,style){
  const width=style<2?.181:.21
  m.oval(cloth,[[.91,.166,.124],[1.376,width,.139],[1.459,.114,.087]],7)
  m.oval(skin,[[1.452,.077,.092],[1.681,.101,.12,.023]],7)
  m.oval(hair,[[1.647,.099,.11],[1.76,.097,.097],[1.792,.049,.063]],7)
  for(const s of sides){
    m.oval(denim,[[.094,.057,.067,0,.097*s],[.882,.096,.121,0,.088*s]],6)
    m.box(shoe,.097*s,.064,.04,.126,.128,.255)
    m.oval(cloth,[[1.091,.064,.069,0,(width+.042)*s],[1.418,.069,.071,0,width*s]],6)
    m.oval(skin,[[.705,.034,.04,.038,(width+.039)*s],[1.112,.055,.058,0,(width+.042)*s]],5)
  }
}

export function person(kind,seed,far){
  const player=kind==='player',officer=kind==='officer'
  const style=player||officer?7:seed%7
  const group=instantiate(kind+style,far,m=>{
    if(far){distant(m,style);return}
    torso(m,player,officer,style)
    m.joint('head',0,1.539,.016,'torso')
    head(m,player,officer,style)
    for(const s of sides){
      leg(m,s,player,officer,style)
      arm(m,s,player,officer,style)
    }
  },shades(kind,seed))
  if(kind==='ped')group.scale.set(.91+seed%9*.021,.92+(seed*7)%11*.014,.96+seed%3*.04)
  return group
}
