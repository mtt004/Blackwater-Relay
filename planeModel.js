import * as T from 'three'
import {Kit,group,side,ink,alum,coal,ivory,brass,lagoon,screen,lettering,tau} from './transitKit.js'
import {structuralParts,attached} from './airStructure.js'
import {headingText} from './aerodynamics.js'
const {sin,cos,max,min,PI,hypot,sqrt,abs}=Math
const white=0xf9f7f1,navy=0x133349,petrol=0x006769,chrome=0xb8c0c4,black=0x15191e,rubber=0x171a21,glass=0x3b5e6d
const colors=p=>p.service?[petrol,0x29b9ac,brass]:[0x932e25,0xde563d,0xfac369]
const at=(x,y,z)=>[x,y,z]
const ell=(q,theta)=>[q[4]+q[1]*cos(theta),q[3]+q[2]*sin(theta),q[0]]
function shell(k,rings,material,count,paint,low=0,high=tau,flip=false){
  // Elliptic longitudinal stations and derivatives yield a continuously
  // shaded skin even at the changing slopes of the radome and tail cone.
  for(let j=1;j<rings.length;j++)for(let i=0;i<count;i++){
    const t0=low+(high-low)*i/count,t1=low+(high-low)*(i+1)/count
    const q=(n,t)=>ell(rings[n],t)
    const norm=(n,t)=>{
      const [x,y,z]=q(max(n-1,0),t),a=q(min(n+1,rings.length-1),t)
      const nx=cos(t)*rings[n][2],ny=sin(t)*rings[n][1],nz=-(nx*(a[0]-x)+ny*(a[1]-y))/(a[2]-z)
      const f=(flip?-1:1)/(hypot(nx,ny,nz)||1)
      return [nx*f,ny*f,nz*f]
    }
    const a=rings[j-1],b=rings[j]
    const color=typeof paint==='function'?paint((t0+t1)/2,(a[0]+b[0])*.5):paint
    k.quad(q(j-1,t0),q(j-1,t1),q(j,t1),q(j,t0),color,material,
      [t0*.51,a[0]*.41,t1*.51,b[0]*.41],[norm(j-1,t0),norm(j-1,t1),norm(j,t1),norm(j,t0)])
  }
}
function body(k,p,close,radome){
  const [primary,accent,belt]=colors(p)
  const cylinder=(z,w=1.138,h=1.209,y=0,x=0)=>[z,w,h,y,x]
  const rear=[cylinder(-8.43,.06,.09,.79),cylinder(-8.08,.205,.242,.688),cylinder(-7.12,.476,.522,.523),
    cylinder(-5.88,.827,.916,.285),cylinder(-4.8,1.042,1.117,.088),cylinder(-3.92)]
  const nose=[cylinder(4.16),cylinder(4.82,1.054,1.141,-.03),cylinder(5.5,.942,.984,-.119),
    cylinder(6.12,.828,.77,-.22),cylinder(6.83,.698,.635,-.238),cylinder(7.35,.494,.493,-.236),
    cylinder(7.68,.237,.244,-.235),cylinder(7.777,.009,.012,-.222)]
  const livery=(angle,z)=>{
    const s=sin(angle),r=min(.63,max(0,-z-3.7)*.21)
    return s<-.58+r?primary:s<-.46+r?accent:s<-.394+r?belt:white
  }
  const segments=close?44:20
  shell(k,rear,'skin',segments,livery)
  const barrel=[cylinder(-3.92),cylinder(4.16)]
  if(!close){
    shell(k,barrel,'paint',segments,livery)
    shell(radome,nose.slice(3),'paint',segments,livery)
    shell(k,nose.slice(0,4),'paint',segments,(t,z)=>z>4.4&&z<6&&sin(t)>.23&&sin(t)<.83?glass:livery(t,z))
    for(const s of side)for(let j=0;j<9;j++)k.box(ink,s*1.131,.203,-3.32+j*.872,.025,.49,.409)
    return
  }
  // Genuine openings for the windscreen, cabin windows and boarding door.
  const fill=(lo,hi,n,z0=-3.92,z1=4.16)=>shell(k,[cylinder(z0),cylinder(z1)],'skin',n,livery,lo,hi)
  for(const s of side){
    const lo=s>0?0:PI,angle=a=>lo+s*a
    const part=(a,b,n,z0,z1)=>fill(angle(a),angle(b),n,z0,z1)
    part(.793,PI/2,8)
    part(-PI/2,-.576,10)
    if(s>0){
      part(-.576,.793,15,-3.92,-3.875)
      part(.46,.793,4,-2.96)
      part(-.576,-.063,6,-2.96)
    }else{
      part(.46,.793,4);part(-.576,-.063,6)
    }
    let edge=s>0?-2.96:-3.92
    for(let i=s>0?1:0;i<=8;i++){
      const z=-3.42+i*.872
      part(-.063,.46,6,edge,z-.236)
      shell(k,[cylinder(z-.236),cylinder(z+.236)],'glass',6,0x5f909e,angle(-.063),angle(.46))
      edge=z+.236
      const x=s*1.134
      for(const sign of side){
        k.pipe(chrome,[x,-.079,z+sign*.239],[s*1.02,.535,z+sign*.239],.024,'metal',6)
        k.box(s>0?navy:primary,s*1.13,-.115,z,.018,.021,.48,'paint')
      }
      k.box(0xddd9cd,s*.896,.032,z,.29,.055,.544)
    }
    part(-.063,.46,6,edge,4.16)
    k.text('AEROLUCE',s*1.129,-.242,.53,4.83,.341,s*PI/2,null, p.service?'#004e50':'#852518',55)
    k.text(p.registration,s*1.063,-.064,-4.51,1.07,.223,s*PI/2,null,'#172b30',48)
    for(let r=0;r<7;r++)k.box(chrome,s*1.094,-.295,3.48+r*.089,.023,.015,.056,'metal')
    for(let z=-2.72;z<4.1;z+=.88){
      k.box(0xd1cabd,s*.842,.714,z,.248,.259,.82,'solid',0,s*.173)
      k.box(0xf4efe2,s*.833,.559,z,.24,.032,.78)
      k.box(0xfff2cf,s*.781,.544,z,.054,.019,.54,'lamp')
      k.box(coal,s*.714,.687,z,.013,.036,.16)
    }
  }
  shell(k,nose.slice(0,4),'skin',24,livery,PI-.177,tau+.177)
  shell(k,nose.slice(0,4),'skin',9,white,.961,PI-.961)
  for(const s of side){
    const a=s>0?0:PI
    shell(k,nose.slice(0,4),'window',8,glass,a+s*.177,a+s*.961)
    for(const j of [0,1,2,3])k.pipe(navy,ell(nose[j],a+s*.18),ell(nose[j],a+s*.961),.051,'paint')
    for(let j=1;j<4;j++)for(const t of [.177,.961])
      k.pipe(white,ell(nose[j-1],a+s*t),ell(nose[j],a+s*t),.045,'paint')
    k.pipe(black,[s*.75,-.034,6.148],[s*.194,.044,6.17],.021)
    radome.pipe(alum,[s*.566,-.42,7.1],[s*.609,-.408,7.51],.018,'metal')
  }
  // Sloping centre windshield with a central post and a glare shield.
  for(const s of side){
    k.quad([0,-.053,6.244],[s*.813,-.082,6.113],[s*.564,.732,5.482],[0,.86,5.425],glass,'window')
    k.pipe(white,[s*.813,-.082,6.113],[s*.564,.732,5.482],.037,'paint')
  }
  k.pipe(navy,[0,-.053,6.244],[0,.86,5.425],.041)
  shell(radome,nose.slice(3),'skin',segments,livery,PI-.187,tau+.187)
  const front=nose.slice(3).map((q,i)=>i===0?cylinder(6.12,.828,.13,-.22):q)
  shell(radome,front,'skin',22,livery,.187,PI-.187)
  k.box(0x263541,0,-.056,5.78,1.6,.21,.77)
  k.box(0xb9c3c4,0,1.277,2.65,.034,.259,.182,'metal',0,0,-.26)
  k.box(0xf4efe9,0,1.38,-2.46,.038,.426,.289,'paint',0,0,-.37)
  k.post(0xf63631,0,1.264,-1.997,.076,.097,'lamp')
  k.box(0x374652,0,-.659,.88,1.88,.084,10.43,'upholstery')
  k.box(0xd2c4b1,0,-.71,.88,1.84,.034,10.33)
  for(const s of side)k.box(0xe2c183,s*.286,-.609,.621,.011,.008,8.004,'lamp')
  k.box(0xd8d4ca,0,.036,-3.981,1.755,1.78,.073)
  k.text('EXIT    ←',0,.738,-3.94,.721,.139,0,'#fff8ed','#b42519',48)
}

function surfaces(p,r,close){
  const fin=r.kit.fin
  const [primary,accent]=colors(p)
  const chord=(s,u,t,top)=>{
    // Tapered 14 percent section, dihedral, slight washout at the tip.
    const f=(u-1)/8.7,length=2.56-1.294*f
    const camber=.016*4*t*(1-t)
    const dz=(.2969*sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1036*t**4)*.7
    return [u*s,1.024+f*.369+length*(camber+top*dz+f*.021*t),1.756-f*.723-length*t]
  }
  for(const s of side){
    const wing=r.parts['wing'+s],k=r.kit['wing'+s],aft=r.kit['tail'+s]
    const strips=close?[.016,.9,1.1,2.745,3.83,4.96,5.8,6.57,7.62,8.65,9.35,9.7]:[0,3.5,6.55,9.7]
    for(const z of side)for(let j=1;j<strips.length;j++){
      const A=strips[j-1],B=strips[j]
      const sections=close?[0,.009,.031,.08,.18,.35,.56,.744]:[0,.09,.38,.744]
      if(A<1.1||B>9.35)sections.push(1)
      for(let i=1;i<sections.length;i++){
        const a=sections[i-1],b=sections[i]
        const c=B>9.35?primary:b<.081?coal:topPaint(z)
        k.quad(chord(s,A,a,z),chord(s,A,b,z),chord(s,B,b,z),chord(s,B,a,z),c,'skin')
      }
    }
    const root=group(wing)
    r.flaps.push(root)
    for(const [start,end,node] of [[1.1,6.57,root],[6.57,9.35,group(wing)]]){
      const hinge=chord(s,start,.744,0)
      node.position.set(...hinge)
      if(node!==root)r.ailerons.push(node)
      const panel=new Kit(node),pt=(u,t,d)=>chord(s,u,t,d).map((q,i)=>q-hinge[i])
      for(const d of side){
        const a=pt(start,.752,d),b=pt(end,.752,d),c=pt(end,1,d),f=pt(start,1,d)
        panel.quad(a,b,c,f,0xd1d8db,'paint')
      }
      panel.finish()
    }
    k.quad([s*9.34,1.419,1.052],[s*9.7,1.39,-.23],[s*9.799,2.21,-.33],[s*9.66,2.24,.296],primary,'paint')
    k.pipe(s===1?0xff2720:0x28e89c,[s*9.656,1.477,.429],[s*9.695,1.469,1.039],.045,'lamp',7)
    aft.pipe(0xeeedec,[s*.397,1.073,-6.56],[s*3.47,1.349,-7.27],.052,'metal',6)
    const tail=(x,y,z)=>[s*x,y,z]
    for(const y of [.941,1.049])aft.quad(tail(.15,y,-6.13),tail(.15,y,-7.947),tail(3.541,y+.29,-8.04),tail(3.541,y+.29,-7.26),white,'skin')
    aft.quad(tail(.03,1.005,-6.135),tail(3.54,1.273,-7.23),tail(3.54,1.24,-7.905),tail(.03,1.05,-7.905),alum,'paint')
    fin.quad(tail(.113,.763,-5.232),tail(.108,.775,-8.231),tail(.055,4.18,-8.446),tail(.046,4.134,-7.191),primary,'paint')
    fin.quad(tail(.132,1.217,-5.604),tail(.132,1.247,-6.372),tail(.061,3.56,-8.375),tail(.057,3.834,-8.368),accent,'paint')
    fin.text('A',s*.121,2.85,-7.427,.971,1.398,s*PI/2,null,'#fff5de',53)
    fin.pipe(brass,tail(.1,1.136,-5.47),tail(.038,4.139,-7.192),.047,'paint')
    if(close){
      for(const u of [2.15,4.203,6.37,8.82]){
        const [x,y,z]=chord(s,u,.716,-1)
        k.pipe(white,[x,y,z+.18],[x,y-.106,z-.751],.091,'paint',9,.012)
      }
      k.text(p.registration,s*6.83,1.482,.537,3.32,.646,s>0?0:PI,null,'#243748',48,-PI/2)
    }
  }
  r.rudder=group(r.parts.fin,0,1.05,-7.957)
  const rudder=new Kit(r.rudder)
  rudder.quad([0,0,0],[0,0,-.64],[0,3.105,-.709],[0,3.129,-.302],primary,'paint')
  rudder.finish()
  fin.box(white,0,4.12,-7.831,.137,.108,1.312,'paint')
  fin.post(0xff4f40,0,4.21,-7.743,.071,.136,'lamp')
}
function topPaint(side){return side>0?0xf3f4f3:0xc4cbd2}
function engines(p,r,close){
  const [primary,accent]=colors(p)
  for(const s of side){
    const k=r.kit['engine'+s],hub=r.parts['prop'+s]
    const x=s*3.427,b=.583
    const ring=(z,r1,r2=r1,y=b)=>[z,r1,r2,y,x]
    shell(k,[ring(-1.983,.057),ring(-1.53,.239,.271,.751),ring(-.316,.487,.649),ring(1.432,.581,.678),
      ring(2.335,.526,.59),ring(2.79,.391,.432),ring(2.84,.36,.39)],'skin',close?30:14,(a,z)=>z>2.74?chrome:sin(a)<-.541?primary:white)
    k.pipe(coal,at(x,b,2.774),at(x,b,2.853),.379,'paint',16)
    k.pipe(black,at(x,b-.317,2.548),at(x,b-.317,2.79),.202,'solid',12)
    const spinner=[ring(2.812,.216),ring(3.04,.193),ring(3.208,.147),ring(3.344,.079),ring(3.39,.001)]
    shell(r.kit['prop'+s],spinner,'metal',18,chrome)
    const blades=group(hub,x,b,3.041)
    r.props.push(blades)
    const prop=new Kit(blades)
    for(let j=0;j<5;j++){
      const u=j*tau/5
      const pt=(d,w,z=0)=>[d*sin(u)+w*cos(u),d*cos(u)-w*sin(u),z]
      prop.quad(pt(.11,-.046,-.042),pt(.192,.083,.036),pt(.702,.101,.041),pt(.702,-.111,-.022),black,'paint')
      prop.quad(pt(.702,-.111,-.022),pt(.702,.101,.041),pt(1.176,.033,.027),pt(1.176,-.118,.005),black,'paint')
      prop.quad(pt(1.176,-.118,.005),pt(1.176,.033,.027),pt(1.269,.01,.021),pt(1.276,-.113,.01),brass,'paint')
    }
    prop.finish(false)
    const disk=new T.Mesh(new T.RingGeometry(.167,1.282,42),new T.MeshBasicMaterial({
      color:0x152636,side:T.DoubleSide,transparent:true,opacity:.115,depthWrite:false}))
    disk.material.userData.unique=true;disk.userData.infrastructure=true
    disk.position.set(x,b,3.042);hub.add(disk);r.disks.push(disk)
    if(close){
      for(const q of side){
        const pipe=at(x+q*.503,.806,.201),tip=at(x+q*.671,.88,-.562)
        k.pipe(0x796456,pipe,tip,.129,'metal',12,.114)
        k.pipe(black,tip,at(tip[0]+q*.003,.881,tip[2]-.012),.089,'solid',12)
        for(let j=0;j<8;j++)k.box(coal,x+.562*q,.599,1.513-j*.047,.024,.199,.023,'metal',0,0,-.31)
        k.text('DANGER',x+.566*q,.534,1.993,.374,.091,q*PI*.5,'#fffdf1','#ab2c1a',49)
      }
      k.box(0xffedb5,x,.07,2.52,.251,.107,.098,'lamp')
    }
  }
}
function landingGear(r,close){
  for(const s of [-1,0,1]){
    const front=!s,x=s*3.427,z=front?4.931:-.82,top=front?-.789:.184,radius=front?.263:.367
    const id=front?'noseGear':'gear'+s,k=front?r.kit.hull:r.kit['engine'+s]
    const hinge=group(r.parts[id],x,top,z)
    hinge.userData={top,id}
    const strut=new Kit(hinge),h=-1.93+radius-top
    r.gear.push(hinge)
    strut.pipe(chrome,[0,0,0],[0,h,0],.081,'metal',10)
    strut.pipe(0x818e96,[0,.018,0],[0,h*.61,0],.123,'paint',10,.096)
    strut.pipe(alum,[0,.05,-.544],[0,h*.76,0],.053,'metal')
    strut.pipe(coal,[-.236,h,0],[.236,h,0],.065,'metal')
    if(!front){
      strut.pipe(chrome,[s*-.304,.324,.01],[0,h*.61,.039],.062,'metal')
      strut.box(white,.244*s,h*.403,-.07,.035,.788,.491,'paint')
    }
    const wheel=group(hinge,0,h,0)
    r.wheels.push(wheel)
    const q=new Kit(wheel)
    for(const j of side){
      const w=front?.104:.139,d=front?.083:.117
      const band=(a,b,c,t,m)=>q.pipe(c,[j*(w+a),0,0],[j*(w+b),0,0],radius*t,m,close?24:12)
      band(-d,d,rubber,1,'solid');band(d,d+.014,coal,.855,'solid')
      band(d+.014,d+.024,chrome,.558,'metal');band(d+.024,d+.041,0x41474b,.338,'paint')
      if(close)for(let n=0;n<7;n++){
        const y=cos(n*tau/7)*radius*.454,z=sin(n*tau/7)*radius*.454
        q.pipe(ink,[j*(w+d+.024),y,z],[j*(w+d+.03),y,z],.016,'solid',6)
      }
    }
    q.finish();strut.finish()
    k.box(black,x,top+.053,z,.494,.115,.783)
  }
}
function cabin(k,p,r){
  const [primary]=colors(p)
  for(const side of [-1,1]){
    const x=side*.656
    for(let i=0;i<=7;i++){
      const z=-2.59+i*.896
      k.box(coal,x,-.444,z,.43,.353,.342)
      k.box(navy,x,-.226,z,.542,.157,.55,'upholstery')
      k.box(primary,x,.087,z-.225,.549,.666,.115,'upholstery',0,0,-.138)
      k.box(white,x,.379,z-.266,.364,.206,.131,'upholstery',0,0,-.088)
      k.box(alum,x-side*.291,-.032,z,.035,.066,.456,'metal')
      k.box(0xb0b9b9,x,.073,z-.293,.397,.264,.029,'paint',0,0,-.138)
      k.box(ink,x,.203,z-.322,.076,.026,.022)
      if(p.service&&i!==1&&(i+side)%3!==0){
        const skin=[0xe4b091,0x996a48,0xc59572][(i+side+4)%3]
        k.post([0x344551,0x956548,0x457674,0x34404f][(i+2+side)%4],x,.047,z,.19,.445,'upholstery',8,.172)
        k.post(skin,x,.366,z,.104,.212,'solid',10,.116)
        k.post(i%3===0?0x513728:0x282126,x,.47,z-.016,.122,.1,'solid',10,.085)
      }
    }
    k.box(navy,.402*side,-.284,4.582,.475,.16,.524,'upholstery')
    k.box(navy,.402*side,.03,4.299,.503,.751,.146,'upholstery',0,0,-.117)
    k.box(black,.431*side,-.248,5.34,.715,.473,.412)
    for(const t of [-1,1]){
      k.pipe(coal,[side*.398,-.21,5.172],[side*.4+t*.152,-.112,5.004],.021,'solid')
      k.pipe(black,[side*.4+t*.152,-.112,5.004],[side*.4+t*.152,.006,4.977],.026,'solid')
    }
  }
  k.box(0x303a42,0,-.347,4.959,.226,.343,.794)
  for(const s of side)k.pipe(coal,[s*.051,-.268,5.094],[s*.051,-.006,5.018],.026)
  r.flightScreen=screen(r.root,0,-.199,5.105,1.441,.326,PI,1024,256,-.204)
  k.box(ink,0,-.031,5.168,1.531,.08,.265)
  const door=group(r.root,1.02,-.628,-3.42)
  r.door=door
  const closed=new Kit(door)
  closed.box(white,0,.714,0,.114,1.539,.909,'skin')
  closed.box(glass,.066,1.062,0,.081,.388,.343,'window')
  closed.box(primary,.044,.19,0,.158,.241,.919,'paint')
  closed.box(0xb4b8b9,.108,.736,-.317,.047,.053,.146,'metal')
  closed.finish()
  const stairs=group(r.root,1.051,-.628,-3.417)
  r.stairs=stairs
  const a=new Kit(stairs)
  for(let j=0;j<7;j++){
    const y=-.184*j
    a.box(alum,.171+j*.343,y-.044,0,.35,.091,.917,'metal')
    a.box(0x383b40,.173+j*.343,y+.005,0,.297,.012,.859)
    a.box(brass,.325+.343*j,y+.01,0,.034,.011,.897)
    if(j%3===0)for(const s of side)a.post(alum,.155+.343*j,y+.389,s*.473,.019,.897,'metal')
  }
  for(const s of side){
    a.pipe(coal,[0,-.068,s*.461],[2.37,-1.246,s*.461],.063,'metal')
    a.pipe(alum,[.087,.849,s*.469],[2.37,-.337,s*.469],.025,'metal')
  }
  a.finish()
}
function instruments(r,p,time){
  if(r.lastDisplay===Math.floor(time*10))return
  r.lastDisplay=Math.floor(time*10)
  const {ctx:c,map}=r.flightScreen
  c.fillStyle='#141920';c.fillRect(0,0,1024,256)
  for(const x of [142,881]){
    c.save();c.translate(x,127);c.beginPath();c.rect(-111,-104,222,208);c.clip()
    c.save();c.rotate(-p.bank);c.translate(0,p.pitch*160)
    c.fillStyle='#1686b8';c.fillRect(-230,-310,460,310);c.fillStyle='#926237';c.fillRect(-230,0,460,310)
    c.fillStyle='#dbe8ed'
    for(let i=-6;i<=6;i++)c.fillRect(i?-30:-175,23*i,i?60:350,2)
    c.restore();c.fillStyle='#f8e77f';c.fillRect(-38,0,76,4)
    c.fillStyle='#101720';c.fillRect(-109,-28,53,56);c.fillRect(45,-28,66,56)
    lettering(c,String(Math.round(p.ias*1.944)),-82,0,22,'white',700,'center')
    lettering(c,String(Math.round(p.y*3.281)),78,0,22,'white',700,'center')
    lettering(c,headingText(p.yaw)+'°',0,-78,22,'white',700,'center')
    c.restore()
  }
  for(const x of [348,653]){
    for(const s of [-1,1])for(let j=0;j<3;j++){
      c.strokeStyle='#78d899';c.lineWidth=4;c.beginPath();c.arc(x+s*41,47+j*79,28,-PI,PI*.55);c.stroke()
      const n=Math.round(100*(p.rpm-j*.04))
      lettering(c,String(max(0,n)),x+s*41,48+j*79,18,'#e9fae4',600,'center')
    }
  }
  lettering(c,p.registration,510,39,23,'#dce9ef',700,'center')
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    c.fillStyle=y<1?'#cfa376':'#455063';c.fillRect(429+x*34,74+y*34,26,23)
  }
  map.needsUpdate=true
}
const inverseRoot=new T.Quaternion(),delta=new T.Vector3()
function fractureFaces(r){
  // Fracture faces sit inside the joints until the adjoining section parts.
  const seam=(id,point,axis,radius,length)=>{
    const e=r.parts[id],k=new Kit(group(e))
    const [x,y,z]=point,[dx,dy,dz]=axis
    const at=d=>[x+d*dx,y+d*dy,z+d*dz]
    k.pipe(0x383a38,at(-.026),at(.026),radius,'solid',16)
    k.pipe(0x6b6a65,at(-.032),at(.035),radius*.71,'solid',10)
    for(let n=0;n<13;n++){
      const a=tau*n/13,w=sin(a)*radius*.836,v=cos(a)*radius*.84
      const edge=d=>[x+dx*d+dz*w+dy*v,y+dy*d+dx*w+dz*v,z+dz*d+dx*v+dy*w]
      k.pipe(n%3?0xb1ac9e:0x654938,edge(0),edge(length*(.64+sin(n*8)*.35)),.024,'solid',4,.011)
    }
    const node=k.finish()
    node.visible=false
    return node
  }
  r.cuts=[]
  function join(id,root,point,dir,radius,length){
    r.cuts.push({id,before:seam(root,point,dir,radius,length),
      after:seam(id,point,dir.map(a=>-a),radius,length)})
  }
  join('nose','hull',[0,-.304,6.12],[0,0,1],.636,.285)
  join('fin','hull',[0,1.186,-7.17],[0,1,0],.119,.18)
  for(const s of side){
    join('wing'+s,'hull',[s*.69,1.012,.702],[s,0,0],.194,.31)
    join('engine'+s,'wing'+s,[3.427*s,1.094,1.053],[0,-1,0],.38,.198)
    join('tail'+s,'hull',[s*.22,1.026,-7.127],[s,0,0],.112,.163)
  }
}
function crushed(e,part){
  if(!e.crush||e.crush===part.userData.crush)return
  part.userData.crush=e.crush
  const {point,normal,depth,range}=e.crush
  for(const mesh of part.children){
    if(!mesh.isMesh||mesh.material.transparent)continue
    const {position:pos,color}=mesh.geometry.attributes
    if(!color||mesh.material.isMeshBasicMaterial)continue
    const orig=mesh.userData.intact??={positions:pos.array.slice(),colors:color.array.slice()}
    for(let i=0;i<pos.count;i++){
      const j=i*3,a=orig.positions[j],b=orig.positions[j+1],c=orig.positions[j+2]
      const d=(a-point.x)**2+(b-point.y)**2+(c-point.z)**2
      const dent=max(0,1-d/(range*range)),ripples=.85+.15*sin(a*58+b*32+c*27)
      const amount=depth*dent*dent*ripples
      const soot=1-dent*min(.74,depth*2.1)
      pos.setXYZ(i,a+amount*normal.x,b+amount*normal.y,c+amount*normal.z)
      color.setXYZ(i,orig.colors[j]*soot,orig.colors[j+1]*soot,orig.colors[j+2]*soot)
    }
    pos.needsUpdate=true;color.needsUpdate=true
    mesh.geometry.computeVertexNormals()
  }
}
export function aircraftModel(p,close=true){
  const root=group()
  const r={root,close,parts:{},kit:{},props:[],disks:[],flaps:[],ailerons:[],gear:[],wheels:[]}
  root.name=p.registration
  for(const spec of structuralParts){
    const part=group(root)
    part.name=spec.id
    r.parts[spec.id]=part
    r.kit[spec.id]=new Kit(part)
  }
  const k=r.kit.hull
  body(k,p,close,r.kit.nose);surfaces(p,r,close);engines(p,r,close);landingGear(r,close)
  if(close)cabin(k,p,r)
  for(const section of Object.values(r.kit))section.finish()
  delete r.kit
  return r
}
export function poseAircraft(r,p,time,cockpit=false){
  const root=r.root
  root.position.set(p.x,p.y,p.z)
  if(p.frame)root.quaternion.copy(p.frame.q)
  else root.rotation.set(-p.pitch,p.yaw,-p.bank,'YXZ')
  inverseRoot.copy(root.quaternion).invert()
  if(p.lost&&!r.cuts&&r.close)fractureFaces(r)
  if(r.cuts)for(const seam of r.cuts)seam.before.visible=seam.after.visible=!!p.parts?.[seam.id]?.separated
  for(const {id} of structuralParts){
    const e=p.parts?.[id],body=e?.body,node=r.parts[id]
    if(body&&body!==p.frame){
      node.position.copy(delta.subVectors(body.origin,root.position)).applyQuaternion(inverseRoot)
      node.quaternion.multiplyQuaternions(inverseRoot,body.q)
    }else{
      node.position.set(0,0,0);node.quaternion.identity()
    }
    if(e&&r.close)crushed(e,node)
  }
  for(const [i,prop] of r.props.entries()){
    const id='prop'+side[i],e=p.parts?.[id]
    prop.rotation.z=e?.bladeAngle??p.rotation
    r.disks[i].visible=(e?.rpm??p.rpm)>.31
    prop.visible=(e?.rpm??p.rpm)<.64
  }
  for(const [i,wing] of r.flaps.entries())if(attached(p,'wing'+side[i])){
    wing.rotation.x=-p.flaps*.587
    r.ailerons[i].rotation.x=(i?1:-1)*p.aileron*.27
  }
  if(attached(p,'fin'))r.rudder.rotation.y=p.rudder*.4
  for(const [i,gear] of r.gear.entries()){
    const {id,top}=gear.userData,e=p.parts?.[id],on=attached(p,id)
    gear.rotation.x=on?(1-p.gear)*1.58:0
    gear.visible=!on||p.gear>.05
    gear.position.y=top+(on&&e?(e.stroke-.094)*p.gear:0)
    r.wheels[i].rotation.set(e?.rotation||0,i===1&&on?p.steering:0,0,'YXZ')
  }
  if(r.close){
    r.stairs.visible=p.door>.025&&!p.failed&&!p.ditch
    r.stairs.scale.x=max(.025,p.door);r.stairs.scale.y=max(.025,p.door)
    r.door.visible=p.door<.99;r.door.position.z=-3.42-.94*p.door
    if(cockpit)instruments(r,p,time)
  }
}
