import {travellers} from './travellers.js'
import * as T from 'three'
import {Kit,group,side,ivory,alum,coal,ink,brass,lagoon,lettering,screen,shadow,recycle} from './transitKit.js'
import {streetLocal,laneOffset,stairPlan,stations,trackOffset,pose,trainPose,lines,stopAt,doorOffsets,carPitch,destination} from './railNetwork.js'
import {atStop,nextStop,clockText,signalAspect,terminus} from './railway.js'
const {sin,cos,abs,min,max,PI,hypot,floor}=Math
const enamel=0x183347,cream=0xf2eee5,steel=0x758592,yellow=0xffc64b,slate=0x435761
const color=line=>parseInt(line.color.slice(1),16)
function entrance(s,w,root){
  const {top,depth,steps,start,end,bottom}=stairPlan(w,s)
  const g=group(root,s.x,top,s.z,s.yaw),k=new Kit(g)
  const hue=color(s.lines[0]),flat=depth===0
  // The staircase, street pavilion and lower hall use one coordinate frame.
  // Both levels open into a common vertical shaft at local V -11.90 m.
  const d=flat?8.14:4.65,roof=2.39-d/2
  k.box(0xa4b0af,0,4.14,roof,5.15,.236,d+.88,'metal')
  k.box(ink,0,3.892,roof,5.04,.372,d+.828,'paint')
  k.box(0xfff8d8,0,3.649,.52,3.14,.04,1.11,'lamp')
  k.box(0x8b938c,0,-.135,1.904,4.09,.271,1.062,'concrete')
  k.pad(0xf8c467,0,.012,1.55,3.408,.184)
  const run=(start-end)/steps,rise=depth/steps
  for(let j=0;j<steps;j++){
    const z=start-(j+.5)*run,y=-rise*(j+.5)
    k.box(0x959b94,0,y-.131,z,3.87,.262,run+.002,'concrete')
    if(!flat){
      k.pad(j%5?0xd0c494:0xffc44e,0,y+.006,z+run*.414,3.826,.038)
      k.box(0x4b4f4b,0,y-.032,z+run*.5,3.823,.051,.013)
    }
  }
  for(const d of side){
    const x=d*1.932
    k.box(0x486a7a,x,1.866,roof,.129,3.723,Math.abs(roof-2.23)*2,'window')
    k.box(0xb5bbb2,d*2.124,.319,roof,.544,.774,4.83,'concrete')
    k.box(0xebb756,d*1.942,1.399,roof,.126,.112,4.4)
    for(const z of [-2.33,-.23,2.19])k.box(enamel,d*2,1.916,z,.181,3.879,.181,'metal')
    k.pipe(alum,[d*1.637,1.044,2.34],[d*1.637,1.044,start],.049,'metal')
    k.pipe(alum,[d*1.637,1.044,start],[d*1.637,1.044-depth,end],.046,'metal')
    k.pipe(0xecdaab,[d*1.846,.21,start],[d*1.846,.21-depth,end],.04,'lamp')
    for(let i=0;i<=7;i++)k.post(alum,d*1.637,.47-depth*i/7,start+(end-start)*i/7,.027,1.159,'metal')
    k.quad([x,-.389,start+.082],[x,-.389-depth,end-.12],[x,flat?3.6:1.02,end-.12],[x,flat?3.6:.4,start+.082],0xc3c8be,'deck',undefined,null,.62)
    for(let j=0;j<5;j++){
      const z=start-(j+.5)*(start-end)/5,y=-depth*(j+.5)/5
      k.box(ink,d*1.905,y+.386,z,.055,.154,.284)
      k.box(0xffe3ad,d*1.871,y+.386,z,.019,.082,.214,'lamp')
    }
    k.box(ink,d*2.25,4.351,1.937,.163,2.343,.159)
    k.box(enamel,d*2.25,5.16,1.937,1.331,1.331,.226)
    for(const m of side)k.text('M',d*2.25,5.157,1.937+m*.119,1.244,1.244,m>0?0:PI,'#0e5166','#fffdf0',54)
    k.text(s.name,d*2.532,3.876,roof,4.823,.481,d*PI/2,'#102534','#fffdf0',46)
  }
  if(!flat){
    k.box(0x40596a,0,2.38,-2.346,4.082,3.132,.14,'window')
    k.box(0x22394e,0,.622,-2.39,4.142,.644,.162,'paint')
    // The coping closes the excavation from the pavement side. A continuous
    // soffit and tiled returns prevent gaps between the road and the flight.
    k.box(0x697f84,0,.265,-2.955,4.107,.437,1.354,'concrete')
    for(const d of side)k.box(0xb8c3ba,d*1.993,-.245,-2.936,.216,1.51,1.393,'concrete')
    k.quad([-1.993,.392,-2.342],[1.993,.392,-2.342],[1.993,3.512-depth,end-.103],[-1.993,3.512-depth,end-.103],0x8d9e9f,'concrete')
    k.box(0x32444a,0,3.48-depth,end,4.06,.229,.36)
    k.box(0x60716d,0,2.961-depth,end+.014,4.05,.998,.193,'concrete')
    k.text('→   WAY OUT',0,2.931-depth,end-.091,2.47,.421,PI,'#142937','#fdd571',41)
    for(const a of side){
      k.pipe(0xfff2d7,[a*1.14,.303,-2.323],[a*1.14,3.376-depth,end],.047,'lamp')
      k.box(0x6a7c7d,a*1.991,-.504,-4.841,.112,1.312,4.994,'concrete')
    }
  }
  if(flat){
    k.box(0x355363,0,3.609,-6.582,4.162,.371,1.891,'paint')
    k.box(0xffeedd,0,3.392,-6.46,1.434,.077,.395,'lamp')
  }
  k.box(ink,0,3.29,2.23,4.217,.841,.186)
  k.text((flat?'↑   ':'↓   ')+s.name,0,3.332,2.335,4.193,.682,0,'#0d2937','#fff8e2',46)
  k.text(s.lines.map(l=>l.id+'   '+l.name).join('     '),0,2.934,2.346,3.901,.254,0,'#102534','#ffdc8c',43)
  k.box(hue,0,4.148,2.853,5.085,.116,.093,'lamp')
  const y=-depth
  for(const sign of side){
    k.box(0xb3beb9,sign*3.195,y-.207,-11.439,2.38,.4,8.65,'deck')
    const edge=sign>0?-7.12:-15.76
    const a=-11.9+2*sign
    k.box(0xb3beb9,0,y-.207,(a+edge)/2,4.028,.4,abs(edge-a),'deck')
    k.box(0x355363,sign*3.195,y+3.568,-11.46,2.38,.241,8.91,'paint')
    k.box(0x355363,0,y+3.568,(a+edge)/2,4.028,.241,abs(edge-a)+.048,'paint')
  }

  if(!flat)k.box(0x2e454e,0,y+3.608,-11.9,4.28,.314,4.33,'paint')
  k.box(0x788985,0,y+1.621,-15.788,8.825,3.71,.172,'deck')
  for(const d of side){
    k.box(0xc5ccbf,d*4.233,y+1.65,-11.447,.192,3.879,8.81,'deck')
    k.box(0xbfc9c9,d*3.05,y+1.65,-7.212,2.261,3.75,.124,'deck')
    k.box(hue,d*4.089,y+1.312,-11.404,.088,.227,8.156)
    k.box(0xfff7ce,d*2.709,y+3.414,-11.38,.164,.085,7.713,'lamp')
    k.text(d>0?'←   PLATFORMS':'PLATFORMS   →',d*4.09,y+2.123,-11.417,4.352,.736,-d*PI/2,'#102638','#f8d772',39)
    k.box(0x243c44,d*4.094,y+.106,-11.435,.145,.266,8.254)
    k.pad(0xe2ae59,d*1.14,y+.01,-8.53,.122,2.722)
    for(let j=0;j<5;j++)k.pad(0xfee093,d*1.135,y+.012,-7.57-j*.472,.227,.142)
    k.box(0x253c42,d*1.664,y+.955,-8.295,.385,.087,.892)
    k.text('›',d*1.665,y+.68,-7.812,.251,.343,0,'#112932','#79ffd5',59)
    shadow(k,d*1.66,y+.013,-8.28,1.414,2.386)
    k.box(0x35505b,d*1.664,y+.487,-8.259,.371,1.073,.867,'metal')
    k.box(0x7aeccd,d*1.664,y+1.043,-8.169,.236,.03,.357,'lamp')
    k.pipe(alum,[d*1.82,y+.113,-7.313],[d*1.82,y+.113,-9.812],.046,'metal',7)
  }
  k.box(0x102733,0,y+2.885,-9.812,4.204,.911,.147,'paint')
  k.text('↑   LIFT   /   TRAINS',0,y+3.029,-9.726,3.978,.527,0,'#143343','#fffbea',44)
  k.text(s.lines.map(l=>l.id+'  '+l.name).join('     '),0,y+2.598,-9.722,3.919,.289,0,'#143343','#ffda82',44)
  k.text('↑   WAY OUT',0,y+2.824,-7.376,3.47,.61,PI,'#ffce53','#142935',44)
  k.text(s.name,0,y+1.97,-15.68,5.936,.971,0,'#143343','#ffce53',43)
  k.finish()
  return g
}
function shaft(parent,s,world){
  const r=group(parent,s.hub.x,0,s.hub.z,s.yaw),k=new Kit(r)
  const y=stairPlan(world,s).bottom
  const levels=[y,...s.lines.map(l=>stopAt(l,s).y+1.12)].sort((a,b)=>a-b)
  const low=levels[0],high=levels.at(-1)
  for(const d of side)for(const e of side){
    const x=1.414*d,z=1.414*e
    k.post(steel,x,(low+high)/2+1.356,z,.112,high-low+3.255,'metal',9)
    k.post(0xfce5a5,x*.969,(low+high)/2+1.45,z*.969,.029,high-low+2.811,'lamp',5)
  }
  k.box(0x374e54,0,high+3.082,0,4.111,.211,4.111,'paint')
  k.box(0x29393e,0,low-.23,0,4.121,.241,4.121,'concrete')
  const decks=[]
  for(let i=0;i<levels.length;i++){
    const hatch=new Kit(group(r))
    const b=levels[i],h=levels[i+1]
    hatch.post(ink,0,b+2.843,0,1.977,.233,'paint',24)
    hatch.post(0xc5c9bd,0,b+2.701,0,1.797,.062,'paint',24)
    hatch.post(0xffefd6,0,b+2.663,0,.923,.027,'lamp',24)
    hatch.box(0x899a97,0,b-.039,0,4.046,.097,4.046,'deck')
    hatch.post(0x294247,0,b+.012,0,1.787,.016,'paint',24)
    hatch.post(0xe5b95f,0,b+.024,0,1.588,.012,'lamp',24)
    hatch.post(0x7d8886,0,b+.033,0,1.482,.016,'deck',24)
    decks.push(hatch.finish(false))
    for(const d of side){
      k.text('LIFT',0,b+2.846,d*1.975,1.814,.34,d>0?0:PI,'#fabe47','#132238',45)
      k.text('LIFT',d*1.975,b+2.846,0,1.814,.34,d*PI/2,'#fabe47','#132238',45)
    }
    if(h)for(let j=0;j<24;j++){
      const a=2*PI*j/24,c=2*PI*(j+1)/24
      const pt=(ang,Y)=>[cos(ang)*1.95,Y,sin(ang)*1.95]
      k.quad(pt(a,b+2.84),pt(c,b+2.84),pt(c,h),pt(a,h),slate,'concrete')
    }
  }
  k.finish(false)
  const deck=group(r),cabin=new Kit(deck)
  cabin.post(0x7d8886,0,-.009,0,1.921,.093,'deck',24)
  cabin.post(0xe5b95f,0,.04,0,1.594,.01,'lamp',24)
  cabin.post(0x849591,0,.047,0,1.472,.012,'deck',24)
  cabin.post(ink,0,2.716,0,1.895,.102,'metal',24)
  cabin.post(0xffe8b9,0,2.636,0,.873,.083,'lamp',24)
  for(const d of side){
    cabin.pipe(brass,[d*1.619,.923,-.907],[d*1.619,.923,.907],.032,'metal')
    cabin.box(0x809faf,d*1.637,1.257,0,.096,2.651,1.775,'glass')
  }
  cabin.finish(false)
  deck.visible=false
  return {root:r,deck,decks}
}
function carriage(parent,t,hi){
  const g=group(parent),k=new Kit(g),livery=color(t.line)
  const doors=[]
  k.box(0x29363e,0,.685,0,2.716,.641,18.187,'metal')
  k.box(0x808e87,0,1.048,0,2.883,.146,18.458,'deck')
  k.box(alum,0,3.498,0,2.969,.256,18.402,'paint')
  k.box(0x647075,0,3.727,0,2.411,.376,11.31,'metal')
  for(const s of side){
    k.box(cream,s*1.433,3.13,0,.134,.531,18.269,'paint')
    k.box(livery,s*1.501,3.275,0,.019,.167,18.248,'lamp')
    k.box(0xeef5fa,s*.966,3.33,0,.181,.042,17.56,'lamp')
    for(const [a,b] of [[-9.11,-5.72],[-4.08,4.08],[5.72,9.11]]){
      const v=(a+b)/2,d=b-a
      k.box(cream,s*1.411,1.433,v,.168,.749,d,'paint')
      k.box(livery,s*1.509,1.554,v,.032,.376,d,'paint')
      k.box(0x224257,s*1.431,2.32,v,.075,1.077,d,'glass')
      const n=Math.ceil(d/1.91)
      for(let i=0;i<=n;i++)k.box(ink,s*1.443,2.34,a+d*i/n,.12,1.16,.125)
      k.box(ink,s*1.451,1.824,v,.133,.089,d)
      k.box(ink,s*1.451,2.842,v,.133,.089,d)
      if(hi){
        for(let z=a+.426;z<b-.29;z+=.567){
          k.box(0x155568,s*1.052,1.55,z,.572,.115,.53,'upholstery')
          k.box(0x236e84,s*1.298,1.811,z,.084,.55,.53,'upholstery',0,-s*.089)
        }
        k.box(steel,s*1.21,1.31,v,.247,.43,d-.273)
        k.pipe(alum,[s*.948,3.042,a],[s*.948,3.042,b],.031,'metal')
        k.pipe(steel,[s*1.233,1.842,a],[s*1.233,1.842,b],.026,'metal')
        for(let z=a+.72;z<b-.45;z+=1.029){
          k.pipe(brass,[s*.948,3.04,z],[s*.948,2.886,z-.077],.019,'solid',5)
          k.pipe(brass,[s*.948,3.04,z],[s*.948,2.886,z+.077],.019,'solid',5)
          k.pipe(brass,[s*.948,2.886,z-.077],[s*.948,2.886,z+.077],.021,'solid',5)
        }
        k.box(0x7e9394,s*.87,1.149,v,.12,.041,d-.108,'metal')
        for(const j of side){
          const end=j>0?b:a
          k.box(0x6e9ba3,s*1.041,1.912,end,.603,1.221,.055,'glass')
          k.post(steel,s*.734,2.249,end,.035,2.225,'metal',6)
        }
      }
    }
    for(const z of [-4.9,4.9]){
      if(hi){
        k.text('Mind the gap    ·    Attenzione',s*1.36,3.105,z,1.793,.206,-s*PI/2,'#133443','#fff4da',38)
        k.box(alum,s*1.521,3.045,z,.059,.059,1.568,'lamp')
      }
      if(hi)for(const sign of side){
        k.post(brass,s*.863,2.209,z+sign*.945,.029,2.172,'metal')
        k.box(yellow,s*1.317,1.128,z,.12,.025,1.611)
      }
      for(const sign of side){
        const door=group(g,s*1.516,0,z+sign*.411),b=new Kit(door)
        b.box(livery,0,1.476,0,.102,.852,.817,'paint')
        b.box(livery,0,3.032,0,.102,.221,.817,'paint')
        b.box(0x314859,0,2.407,0,.056,1.021,.71,'window')
        for(const j of side)b.box(coal,0,2.412,j*.371,.092,1.08,.078,'paint')
        b.box(0xffda5a,0,1.183,0,.128,.091,.82)
        b.finish()
        doors.push({door,z:door.position.z,sign,s})
      }
    }
    for(const z of [-6.59,-5.02,5.02,6.59])k.pipe(0x23282d,[s*.695,.397,z],[s*.919,.397,z],.396,'metal',12)
    k.box(0xe5e8e4,0,1.481,s*9.091,2.863,.816,.186,'paint')
    k.box(0x274559,0,2.477,s*9.093,2.836,1.19,.124,'glass')
    k.box(ink,0,3.216,s*9.126,2.811,.398,.16)
    for(const j of side){
      k.box(0xfef5ce,j*.957,1.485,s*9.205,.46,.154,.071,'lamp')
      k.box(cream,j*1.34,2.51,s*9.123,.132,1.223,.131)
    }
    k.text(t.line.id+'   '+t.line.name,0,3.219,s*9.212,2.457,.353,s>0?0:PI,'#141c21','#ffc453',40)
    k.text('LUCENTE   /   '+t.number,s*1.535,1.571,0,2.788,.283,s*PI/2,null,'#ffffff',43)
  }
  for(const z of side){
    k.box(0x354d58,0,3.141,z*8.899,2.061,.588,.126,'paint')
    k.text('A Z I E N D A    M E T R O    /    '+t.number,0,3.283,z*8.819,1.917,.135,z>0?PI:0,'#193340','#cfefdd',43)
    for(let j=-1;j<=1;j++){
      k.box(0x374446,j*.268,3.34,z*4.81,.169,.084,8.357,'metal')
      k.box(0xadb8bc,j*.268,3.294,z*4.81,.071,.013,8.28)
    }
  }
  k.finish()
  const displays=[screen(g,0,3.018,-8.815,1.925,.308,0,512,80)]
  const other=displays[0].mesh.clone()
  other.position.z=8.815;other.rotation.y=PI
  other.userData.infrastructure=false
  g.add(other)
  return {g,doors,display:displays[0]}
}
function stopModel(parent,stop,line,world){
  const s=stop.station
  const g=group(parent,stop.x,stop.y,stop.z,stop.yaw),k=new Kit(g),hue=color(line)
  const open=s.id==='PLU'
  for(const a of side){
    for(const [u,z,w,d] of [[3.08*a,0,2.134,54],[0,14.5*a,4.028,25]]){
      k.box(0x879397,u,.498,z,w,1.194,d,'concrete')
      k.box(0xe5e0d3,u,1.057,z,w,.124,d,'deck')
    }
    if(open)k.box(0x466477,0,6.331,a*14.76,17.448,.416,25.41,'metal')
    else{
      k.box(0x53636b,0,6.562,a*15.5,17.92,.586,27,'concrete')
      k.box(0x53636b,a*5.43,6.562,0,6.91,.586,4,'concrete')
    }
  }
  for(const a of side){
    k.box(yellow,a*3.697,1.125,0,.236,.015,53.9)
    k.box(0xeee6d6,a*4.046,1.121,0,.144,.026,53.97)
    if(open){
      k.box(0x739da5,a*8.12,2.248,0,.122,4.632,53.86,'glass')
      for(let z=-26;z<=26;z+=4)k.box(steel,a*8.16,3.031,z,.187,6.123,.288,'metal')
    }else k.box(0xc6d2cf,a*8.27,3.118,0,.506,6.724,58,'deck')
    k.box(hue,a*7.996,2.807,0,.061,.263,57.96,'paint')
    for(let i=-2;i<=2;i++){
      const z=i*11.16
      k.box(ink,a*7.92,2.888,z,.171,1.017,6.063)
      k.text(s.name,a*7.826,2.888,z,5.739,.918,-a*PI/2,'#112537','#fff8e7',48)
      if(z!==0)k.box(steel,0,5.887,z,16.427,.338,.436,'metal')
      k.box(0xeaf5fc,a*2.26,5.643,z,.259,.099,10.972,'lamp')
      k.box(0xffefd2,a*6.21,5.643,z,.148,.098,9.016,'lamp')
    }
    for(const z of doorOffsets){
      // Board to either side of each pair of sliding doors. Keep the centre
      // of the threshold and the through route from the lift clear.
      for(const j of side){
        k.pad(0xffc956,a*3.041,1.139,z+j*.906,.817,.063)
        k.pad(0xffd775,a*2.656,1.138,z+j*1.147,.074,.54)
      }
      k.text('▲',a*2.958,1.14,z,.594,.481,-a*PI/2,'#364a52','#fff5e1',48,-PI/2)
    }
    for(let z=-26;z<=26;z+=.389)k.pad(0xffdb5d,a*3.456,1.129,z,.149,.164)
    for(const z of [-15.7,6.73]){
      k.box(ink,a*2.492,4.464,z,2.804,.945,.234)
      for(const f of side)k.text((a>0?'1':'2')+'    '+destination(line,a).name,a*2.492,4.461,z+f*.128,2.72,.816,f>0?0:PI,'#102538','#fff8e4',37)
    }
  }
  for(const z of [-21,-11,12,21]){
    k.box(0xb7c4c0,0,3.46,z,.897,4.951,1.061,'slabs')
    k.box(ink,0,1.288,z,1.063,.379,1.219)
    k.box(hue,0,3.261,z,.944,.216,1.147,'paint')
    shadow(k,0,1.138,z,4,4)
    for(const a of side)k.text(line.id,.459*a,3.685,z,.728,.742,a*PI/2,line.color,'#142535',51)
    if(abs(z)===11||z===12)for(const a of side){
      k.box(0xb57d46,a*.941,1.599,z,.65,.098,3.287,'deck')
      k.box(timberColor,a*.646,1.886,z,.132,.545,3.286)
      for(const v of side)k.box(steel,a*.942,1.35,z+v*1.236,.481,.428,.099,'metal')
    }
  }
  for(const a of side){
    k.box(ink,0,3.29,a*25,5.14,4.56,2.145)
    for(const b of side){
      k.pipe(steel,[b*2.627,2.37,a*24],[b*4.073,2.37,a*24],.053,'metal')
      for(let j=0;j<=6;j++)k.post(steel,b*(2.66+j*.227),1.742,a*24,.031,1.269,'metal')
      for(const z of [-18.26,16.83]){
        k.box(0x244359,b*7.92,3.538,z,.087,2.143,3.621,'metal')
        k.text(s.access.split(' · ')[0],b*7.86,3.874,z,3.415,.826,-b*PI/2,'#16435a','#fffdeb',39)
        k.text('LUCENTE   /   '+line.name.toUpperCase(),b*7.858,3.036,z,3.414,.409,-b*PI/2,line.color,'#182e3e',35)
      }
    }
    k.text('←    LIFT  TO  STREET    →',0,4.036,a*23.886,4.693,.809,a>0?PI:0,'#f3bf49','#15212c',43)
  }
  k.finish(false)
  const board=screen(g,0,4.62,-10.39,4.44,1.27,0,768,212)
  const rear=board.mesh.clone()
  rear.position.z=11.414;rear.rotation.y=PI;rear.userData.infrastructure=false
  g.add(rear)
  return {g,board}
}
const timberColor=0x9c6738
const lampGeometry=new T.SphereGeometry(.129,9,6)
const signalColors={red:0xff4527,amber:0xffc438,green:0x54ffae}
const aspects=Object.fromEntries(Object.entries(signalColors).map(([key,color])=>
  [key,new T.MeshBasicMaterial({color,toneMapped:false})]))
function tubeSection(parent,line,id){
  const k=new Kit(group(parent)),start=id*96
  const pt=(s,u,h)=>{
    const p=pose(line,s,u)
    return [p.x,p.y+h,p.z]
  }
  const signals=k.parent.userData.signals=[]
  for(const block of line.blocks)for(const dir of side){
    // Signals beyond the platform ends are visible from the waiting area.
    const station=line.stops.some(stop=>abs(stop.s-block)<.01)
    const s=block+(station?24.8*dir:0)
    if(s<start||s>=start+96||s<0||s>line.length)continue
    const u=dir*7.57,p=pose(line,s,u)
    const yaw=p.yaw+(dir>0?PI:0)
    k.post(steel,p.x,p.y+.694,p.z,.054,1.791,'metal')
    k.box(ink,p.x,p.y+2.152,p.z,.478,1.274,.262,'paint',yaw)
    for(const h of [1.79,2.151,2.513])k.pipe(0x2a3636,pt(s-.098*dir,u,h),pt(s-.212*dir,u,h),.151,'paint',8)
    const lamp=new T.Mesh(lampGeometry,aspects.red)
    lamp.position.fromArray(pt(s-.219*dir,u,2.53))
    k.parent.add(lamp);signals.push({lamp,dir,s:block,y:p.y})
  }
  for(let s=start;s<start+96;s+=4){
    const station=line.stops.some(st=>abs(st.s-s-2)<31)
    const band=(u,h,v,y,c,m)=>k.quad(pt(s,u,h),pt(s+4,u,h),pt(s+4,v,y),pt(s,v,y),c,m)
    const open=line.id==='A'&&s<462
    if(open){
      if(s< -35)continue
      band(-8.38,-.43,8.38,-.43,0xa6acaa,'concrete')
      for(const a of side){
        band(a*8.33,-1.23,a*8.33,.36,0x9ca5a6,'concrete')
        band(a*8.33,-1.23,0,-1.586,0x687574,'concrete')
        k.pipe(steel,pt(s,a*8.26,1.245),pt(s+4,a*8.26,1.245),.057,'metal',5)
        k.pipe(steel,pt(s,a*8.26,.22),pt(s,a*8.26,1.245),.062,'metal',5)
        if(s%24===0){
          k.pipe(0x838f94,pt(s,a*7.99,-.46),pt(s,a*7.99,5.7),.123,'metal',6)
          k.pipe(steel,pt(s,a*7.99,5.38),pt(s,a*5.141,4.78),.063,'metal',5)
        }
        if(s%36===0){
          k.pipe(0xb3b5b2,pt(s,a*4,-35),pt(s,a*4,-1),1.159,'concrete',10,1.431)
          k.pipe(0x9eaaa6,pt(s,a*7,-1.622),pt(s,0,-1.622),1.01,'concrete',6)
        }
      }
    }
    band(-8,-.267,8,-.267,0x636064,'repair')
    const reverse=s<line.length*.5?-1:1
    if(s>28&&s<line.length-28&&min(s,line.length-s)<119){
      // Use precisely the same eased turnout alignment as the bogies.
      const L=laneOffset(line,s,reverse),R=laneOffset(line,s+4,reverse)
      for(const m of side){
        const u=m*.718
        k.quad(pt(s,L+u-.055,.01),pt(s+4,R+u-.055,.01),pt(s+4,R+u+.055,.01),pt(s,L+u+.055,.01),0xbeb9ae,'metal')
        k.quad(pt(s,L+u,-.144),pt(s+4,R+u,-.144),pt(s+4,R+u,.01),pt(s,L+u,.01),0x736c5d)
      }
      for(let j=0;j<5;j++){
        const f=s+j*.8,u=laneOffset(line,f,reverse)
        if(abs(u)<4.23)k.pipe(0x625a52,pt(f,u-1.31,-.203),pt(f,u+1.31,-.203),.121,'solid',4,.121,false)
      }
    }
    for(const a of side){
      const x=a*trackOffset
      if(!station&&!open){
        band(a*7.98,-.24,a*7.98,3.78,0x646775,'concrete')
        band(a*7.98,3.78,a*6.06,5.477,0x767476,'concrete')
        band(a*6.06,5.477,0,5.477,0x525962,'concrete')
        band(a*7.764,1.32,a*7.764,1.503,0x9f8262)
        if(s%12===0)k.pipe(0xeedac1,pt(s,a*7.739,3.359),pt(s+2,a*7.739,3.359),.057,'lamp',4)
      }
      for(const d of side){
        const u=x+.718*d
        band(u-.057,0,u+.057,0,0xc7c2b6,'metal')
        band(u-.037,-.144,u-.037,0,0x696461)
      }
      for(let j=0;j<5;j++)k.pipe(0x766b62,pt(s+j*.8,x-1.25,-.191),pt(s+j*.8,x+1.25,-.191),.123,'solid',4,.123,false)
      band(x-.027,4.54,x+.027,4.54,0x67513d)
    }
  }
  return k.finish(false)
}
export function railwayView(scene,game){
  // Part of the city scene. Normal streaming, culling, shadows, camera,
  // pedestrian animation and quality settings apply above and below ground.
  const root=group(scene)
  root.userData.waterSolid=false
  root.name='Lucente rail infrastructure'
  const people=travellers(game,241)
  const entries=new Map(),shafts=new Map(),routes=new Map()
  for(const line of lines)routes.set(line,{tubes:new Map(),stops:new Map(),cars:new Map()})
  function updateLine(line,s,range,r,dt,q){
    const {tubes,stops,cars}=routes.get(line)
    const rail=game.transport.rail
    for(const [id,node] of tubes)if(abs(s-id*96)>range+134){recycle(node);tubes.delete(id)}
    const lo=max(-1,floor((s-range)/96)),hi=min(floor((line.length+46)/96),floor((s+range)/96))
    for(let i=lo;i<=hi;i++)if(!tubes.has(i))tubes.set(i,tubeSection(root,line,i))
    for(const tube of tubes.values())for(const sig of tube.userData.signals){
      const aspect=signalAspect(rail,line,sig.s,sig.dir)
      if(sig.aspect===aspect)continue
      sig.aspect=aspect
      sig.lamp.material=aspects[aspect]
      sig.lamp.position.y=sig.y+(aspect==='red'?2.513:aspect==='amber'?2.151:1.79)
    }
    for(const st of line.stops){
      if(abs(st.s-s)<range+28&&!stops.has(st))stops.set(st,stopModel(root,st,line,game.world))
      if(abs(st.s-s)>range+58&&stops.has(st)){recycle(stops.get(st).g);stops.delete(st)}
    }
    for(const [stop,model] of stops){
      if(model.frame===floor(rail.time))continue
      model.frame=floor(rail.time)
      const {ctx:c,map}=model.board
      c.fillStyle='#0f1f2c';c.fillRect(0,0,768,212)
      lettering(c,line.id+'  '+line.name.toUpperCase(),22,30,30,line.color,700)
      lettering(c,clockText(rail.time),742,30,28,'#ffe198',600,'right')
      for(const [i,q] of rail.departures(stop.station,line).entries()){
        lettering(c,(q.dir>0?'1':'2')+'   '+q.to.name,23,94+i*68,39,'#f6efe2')
        lettering(c,q.open?'Board':Math.ceil(q.arrive)+' s',748,94+i*68,35,'#ffd278',700,'right')
      }
      map.needsUpdate=true
    }
    if(r?.line===line&&!r.lift&&r.stage!=='hall'){
      const model=stops.get(r.train?line.stops[r.train.origin]:r.stop)
      if(model&&(!r.train||atStop(r.train))){
        const st=r.train?atStop(r.train):r.station
        const calls=rail.departures(st,line)
        // Route pedestrians through the same threshold as the player. Keep
        // boarding passengers to the side until the alighting lane is clear.
        for(const c of calls){
          const t=c.train,dir=c.dir
          const waiting=atStop(t)===st&&t.dir===dir
          const elapsed=waiting?t.phase:0
          const count=min(q.economy?1:2,Math.ceil(t.board/12))
          for(let j=0;j<count;j++){
            const z=doorOffsets[j===0?(dir>0?1:2):dir>0?3:0]
            const walk=waiting&&t.board>0&&elapsed>3.28+j*.33
            const start=2.42+j*.33
            const f=walk?min(1,(elapsed-3.28-j*.33)/2.92):0
            if(f<1||t.doors>.79)people.place(model.g,dir*(start+(trackOffset-start)*f),1.125,
              z+dir*max(.24,1.12-f*3.54),dir*PI/2,walk&&f<1?1.2:0)
          }
          if(waiting&&t.alight>0&&elapsed>.81&&elapsed<8){
            const f=min(1,(elapsed-.81)/2.774),back=min(1,max(0,elapsed-3.58)/3.974)
            const z=dir*4.318*(1-back)
            people.place(model.g,dir*(trackOffset-3.076*f-1.74*back),1.125,z,
              -dir*PI/2+(dir===1?-1:1)*min(1,back*8)*1.098,1.337)
          }
        }
        if(!q.economy&&!r.train)people.place(model.g,-.94,1.12,12.8,-PI/2,0,1,.504)
      }
    }
    for(const [t,models] of cars)if(abs(t.s-s)>range+36){
      for(const c of models)recycle(c.g)
      cars.delete(t)
    }
    for(const t of rail.byLine.get(line)){
      if(abs(t.s-s)>range+22)continue
      if(!cars.has(t))cars.set(t,side.map(()=>carriage(root,t,true)))
      for(const [i,m] of cars.get(t).entries()){
        const v=side[i]*carPitch*.5,q=trainPose(t,v)
        m.g.position.set(q.x,q.y,q.z);m.g.rotation.set(-Math.atan(q.grade),q.yaw,0,'YXZ')
        for(const d of m.doors)d.door.position.z=d.z+(d.s===-1?d.sign*.769*t.doors:0)
        const next=atStop(t)||nextStop(t)
        if(m.last!==next||m.open!==!!atStop(t)){
          const {ctx:c,map}=m.display
          m.last=next;m.open=!!atStop(t)
          c.fillStyle='#0b1d25';c.fillRect(0,0,512,80)
          lettering(c,line.id+'   '+terminus(t).name,14,21,31,line.color,700,'left',484)
          lettering(c,(m.open?'At   ':'Next   ')+next.name,14,59,32,'#ffe9b8',600,'left',484)
          map.needsUpdate=true
        }
        if(abs(t.s-s)<48&&(r?.train===t||r?.stage==='platform'||r?.train&&abs(t.s-s)<24)){
          if(r?.train===t&&Math.sign(r.v)*t.dir!==side[i])continue
          const count=min(q.economy?2:6,Math.ceil(t.load/12))
          for(let j=0;j<count;j++){
            const z=[1.68,-1.74,6.729,-6.716,2.786,-2.836][j]
            const dir=(j+t.n+i)%2===0?1:-1
            people.place(m.g,dir*1.061,1.12,z,-dir*PI/2,0,1,.481)
          }
        }
      }
    }
  }
  return (p,dt,q)=>{
    const r=game.transport.railState
    people.begin(dt,q)
    for(const s of stations){
      const d=hypot(p.x-s.x,p.z-s.z)
      if(d<min(q.range,212)&&!entries.has(s))entries.set(s,entrance(s,game.world,root))
      if(d>min(q.range,212)+44&&entries.has(s)){recycle(entries.get(s));entries.delete(s)}
      if(d<22&&entries.has(s)&&(!r||r.stage==='hall'&&!r.lift)&&s.id!=='PLU'){
        const path=stairPlan(game.world,s),period=21
        const t=(game.sim.time+abs(s.x)*1.671)%period
        if(t<13.43){
          const v=-12.5+1.256*t
          const u=.967*min(1,t)
          const y=v>1.5?game.world.height(s.x+v*sin(s.yaw),s.z+v*cos(s.yaw))+.08:path.level(v)
          if(abs(streetLocal(s,p.x,p.z).u-u)<.46&&r?.v> -7)people.place(entries.get(s),-u,y-path.top,v,0,1.256)
          else people.place(entries.get(s),u,y-path.top,v,0,1.256)
        }
      }
      if(d<69&&!shafts.has(s))shafts.set(s,shaft(root,s,game.world))
      if(d>96&&shafts.has(s)){recycle(shafts.get(s).root);shafts.delete(s)}
      const lift=shafts.get(s)
      if(lift){
        lift.deck.visible=!!r?.lift&&r.station===s
        if(lift.deck.visible)lift.deck.position.y=r.lift.y
        for(const plate of lift.decks)plate.visible=!lift.deck.visible
      }
    }
    for(const [line,cache] of routes){
      let s=-1e5,range=0
      if(r?.line===line&&r.stage!=='hall'){
        s=r.train?.s??r.stop.s;range=q.economy?99:153
      }else if(line.id==='A'&&p.z< -1210&&abs(p.x-429)<q.range+180&&p.z> -1993-q.range-60){
        s=min(457,max(0,p.z+2005));range=q.range
      }else if(r?.lift&&(r.lift.from===line||r.lift.to===line)){
        s=stopAt(line,r.station).s;range=83
      }
      if(range||cache.tubes.size)updateLine(line,s,range,r,dt,q)
    }
  }
}
