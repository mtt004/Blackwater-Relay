import {roadSection} from './junctions.js'
import {nearHull,dockAt} from './marine.js'
import {bridges,berths} from './east.js'

const {min,max,sin,cos,PI,abs,hypot,floor,round}=Math
const squared=(a,b)=>a*a+b*b

// The addresses below are measured along actual road frontages, so the
// retail entrances, podiums and street plans all face the appropriate way.
export function easternParcels(context){
  const {roads,ids,places,clear,register,shore,height,pier,random}=context
  const city=[],farms=[],depots=[],yards=[],ships=[],monuments=[],green=[]
  const rand=random(172927)
  function address(a,b,f,side,width,depth,setback=5.6){
    const i=ids[a],j=ids[b]
    const r=roads.find(r=>r.a===i&&r.b===j||r.a===j&&r.b===i)
    if(!r)throw Error('Unknown frontage '+a+' / '+b)
    return frontage(r,r.length*(i===r.a?f:1-f),side*(i===r.a?1:-1),width,depth,setback)
  }
  function frontage(r,d,side,width,depth,setback){
    const p=roadSection(r,d),offset=side*(r.width*.5+setback+depth*.5)
    const yaw=Math.atan2(p.s,p.c)-side*PI*.5
    return {x:p.x+p.c*offset,z:p.z-p.s*offset,width,depth,yaw,s:sin(yaw),c:cos(yaw),road:r.id}
  }
  function claim(b,clearance=4.5,limit=3.2){
    if(!clear(b,clearance))return false
    const {x,z,c,s,width,depth}=b
    let low=Infinity,high=-Infinity
    for(const u of [-width/2,0,width/2])for(const v of [-depth/2,0,depth/2]){
      const px=x+c*u+s*v,pz=z-s*u+c*v
      if(shore(px,pz)<11||pier(px,pz,6))return false
      const h=height(px,pz)
      low=min(low,h);high=max(high,h)
    }
    if(high-low>limit)return false
    const y=height(x+s*depth*.5,z+c*depth*.5)
    b.low=low;b.high=high;b.base=y-.082
    b.seed=floor(rand()*1e7)
    register(b)
    return true
  }
  function mark(b,name){
    const m={...b,name,r:hypot(b.width,b.depth)/2,type:'site'}
    places.push(m);monuments.push(m)
    b.name=name
  }
  // Set aside public greens at the river mouth and next to the cathedral.
  const parks=[
    ['king','court',.51,1,81,57,'Queen’s Gardens'],
    ['paper','parkside',.55,-1,68,71,'Alder Square'],
    ['shell','steps',.43,1,67,52,'Clippers Green'],
    ['heath','gatehouse',.49,1,80,63,'Kiln Common']
  ]
  for(const [a,b,f,s,w,d,name] of parks){
    const q=address(a,b,f,s,w,d,7)
    green.push({...q,name})
  }
  function inPark(b){
    return green.some(q=>{
      const u=(b.x-q.x)*q.c-(b.z-q.z)*q.s,v=(b.x-q.x)*q.s+(b.z-q.z)*q.c
      return abs(u)<(b.width+q.width)*.5+2&&abs(v)<(b.depth+q.depth)*.5+2
    })
  }
  const signatures=[
    ['strand','exchange',.53,-1,39,36,172,'lens','The Lantern'],
    ['crescent','lion',.46,1,50,34,88,'clock','Parliament Square'],
    ['oxford','exchange',.49,1,57,43,75,'dome','Royal Exchange'],
    ['liberty','flatiron',.53,-1,47,41,286,'spire','Atlas Tower'],
    ['central','sutton',.48,-1,49,44,263,'shard','Meridian Pinnacle'],
    ['stock','liberty',.56,1,39,35,204,'ribs','Northstar'],
    ['needle','sutton',.53,-1,45,36,185,'terrace','Crown Plaza'],
    ['paper','parkside',.44,1,35,34,135,'drum','The Rotunda'],
    ['station','hall',.5,-1,47,38,162,'sail','Harbour Exchange']
  ]
  for(const [a,b,f,s,w,d,h,form,name] of signatures){
    let chosen
    for(const side of [s,-s]){
      for(const offset of [0,-.13,.13,-.23,.23]){
        const parcel=address(a,b,f+offset,side,w,d,8.4)
        if(inPark(parcel)||!claim(parcel,4.3,4.85))continue
        chosen=parcel;break
      }
      if(chosen)break
    }
    if(!chosen)throw new Error('No site for '+name)
    city.push(Object.assign(chosen,{height:h,form,signature:true,style:'metro'}))
    if(['lens','clock','spire','shard'].includes(form))mark(chosen,name)
    else chosen.name=name
  }
  // One parcel at a time along the street. Arterials get first choice,
  // then narrower brick terraces occupy the remaining frontages.
  const ranks={city:5,strand:4,town:3,coast:2,link:1}
  for(const r of roads.filter(r=>r.zone in ranks).sort((a,b)=>ranks[b.zone]-ranks[a.zone])){
    if(r.style==='express'||r.points[0].x<1400)continue
    for(const side of [-1,1]){
      if(r.zone==='coast'&&side<0)continue
      let d=16
      while(d<r.length-26){
        const p=roadSection(r,d),east=p.x>2660,fringe=p.x<1980||p.z< -824||p.x>3210
        const core=squared((p.x-2960)/356,(p.z+436)/491)
        const intensity=east?max(0,1-core*.69):max(0,1-squared((p.x-2340)/240,(p.z+516)/266))
        const high=!fringe&&rand()<.14+intensity*(east?.76:.36)
        const width=min(r.length-d-13,high?25+rand()*20:15+rand()*17)
        const depth=high?22+rand()*15:15+rand()*9
        if(width<(high?20:13))break
        const q=frontage(r,d+width/2,side,width,depth,5.48+(high?rand()*4.6:rand()*.85))
        const {x,z}=q
        if(x<1890||x>3317||z< -861||inPark(q)||!claim(q,4.15,3.8)){
          d+=6.4;continue
        }
        const choices=high?['steps','blade','terrace','ribs','sail','slab','steps','blade','arc']:
          east?['loft','iron','slab','terrace','loft','brick']:['brick','court','regency','iron','brick','regency']
        const form=choices[floor(rand()*choices.length)]
        const floors=high?round(11+rand()*12+intensity*rand()*(east?30:14)):
          fringe?3+floor(rand()*4):4+floor(rand()*(east?10:5))
        q.form=form;q.height=5+floors*(high?3.63:3.26);q.style='metro'
        city.push(q)
        d+=width+(high?3.2+rand()*6:.95+rand()*1.86)
      }
    }
  }

  // Store roofs, vehicle sheds and the granary follow the high side of each
  // valley. The lower yards stay open for machinery and people.
  const steadings=[
    ['chalk','hollows',.48,1,'dairy','Old Chalk Farm'],
    ['windmill','pool',.48,1,'mill','Alder Mill'],
    ['hay','ale',.41,-1,'granary','Vale Granary'],
    ['beck','horse',.62,1,'dairy','Rowan Grange'],
    ['lea','grain',.48,-1,'granary','Eastwell'],
    ['rowan','moor',.63,-1,'mill','Fox Hill Mill'],
    ['orchard','windmill',.21,-1,'dairy','Foxcroft'],
    ['gatehouse','hay',.4,1,'cottage','Glebe Cottage'],
    ['ash','chalk',.57,-1,'granary','Ashcombe'],
    ['horse','inland',.59,-1,'cottage','Overlook'],
    ['pool','chalkhill',.45,-1,'dairy','High Pasture'],
    ['chalk','windmill',.33,1,'cottage','Amber House'],
    ['grain','trail',.61,-1,'dairy','The Downs']
  ]
  function farm([a,b,f,side,form,name]){
    const w=form==='mill'?13:form==='cottage'?17:28,d=form==='mill'?13:form==='cottage'?11:16
    const sites=[]
    for(const dd of name==='Foxcroft'?[0]:[0,.06,-.06,.12,-.12,.2,-.2])for(const k of [side,-side]){
      const q=address(a,b,f+dd,k,w,d,12)
      const heights=[-1,1].flatMap(t=>[-1,1].map(u=>height(q.x+t*q.c*w/2+u*q.s*d/2,q.z-t*q.s*w/2+u*q.c*d/2)))
      sites.push([max(...heights)-min(...heights)+abs(dd)*1.44+(side===k?0:.4),q])
    }
    for(const [,q] of sites.sort((a,b)=>a[0]-b[0])){
      if(!claim(q,5,5.1))continue
      q.form=form;q.height=form==='mill'?19:10;q.style='farm'
      q.base=q.high-.14
      farms.push(q)
      if(name==='Alder Mill'||name==='Vale Granary')mark(q,name)
      else q.name=name
      break
    }
  }

  for(const site of steadings)farm(site)

  // Warehousing is kept separate from the quays. There are two operational
  // basins. A clear fairway runs down the middle of each.
  for(const r of roads.filter(r=>r.zone==='dock')){
    for(const s of [-1,1]){
      for(let u=53;u<r.length-28;u+=53+rand()*53){
        const q=frontage(r,u,s,39+rand()*26,24+rand()*18,9+rand()*8)
        if(q.z> -193||q.x<3332||rand()<.17||!claim(q,5,3.4))continue
        q.style='depot';q.height=8.6+rand()*5;q.form=rand()<.45?'shed':'hangar'
        depots.push(q)
      }
    }
  }
  const gantries=[]
  for(const b of berths){
    for(const side of [-1,1]){
      const quay=b.x+b.w*side
      const pt={x:quay-side*19,z:(b.base+b.head)/2+side*6,yaw:side>0?0:PI,
        width:24,depth:b.base-b.head-51,side,c:side,s:0,name:['Baltic Sky','Caspian','Oriole','Estuary'][ships.length],
        seed:379+ships.length*57,design:ships.length,base:0,height:39}
      pt.gangway=((b.head< -10?44:80)-pt.z)*side
      ships.push(pt)
      for(const z of b.head< -10?[9,79]:[52,109]){
        const crane={x:quay,z,yaw:side===1?PI:0,c:-side,s:0,base:2.38,seed:gantries.length+1,height:58}
        gantries.push(crane)
        for(const u of [4.1,18.3])for(const s of [-1,1]){
          register({x:quay+u*side,z:z+s*7.51,width:3.21,depth:6.95,c:1,s:0})
        }
      }
    }
  }
  for(const b of depots)if(b.road&&b.z> -406&&b.x>3380&&b.x<3940){
    mark(b,'Sterling Customs')
    break
  }
  const marine=[]
  for(const b of bridges)for(const t of [-1,1]){
    marine.push({x:b.x+b.pylon*t,z:b.z,width:11,depth:29})
  }
  // Unit container blocks are kept in a separate index from the vessel
  // shapes so a hull under a bridge never collides with a car on the deck.
  for(const x of [3357,3405,3617,3661,3686,3744,3967,3982,4040,4056]){
    for(let z=-116;z<142;z+=34){
      if(rand()<.15)continue
      const q={x,z,width:7.82,depth:24.61,s:0,c:1,yaw:0}
      if(!claim(q,4.7,1))continue
      q.height=2.59*(1+floor(rand()*4));q.style='stack'
      yards.push(q)
    }
  }
  function marineObstacle(x,z,r=.2,moored=true){
    if(dockAt(x,z,r)||moored&&ships.some(q=>nearHull(q,x,z,r)))return true
    for(const b of marine){
      const dz=abs(z-b.z)
      if(dz>b.depth*.5+r)continue
      if(abs(x-b.x)<b.width*.5+r)return true
    }
    return false
  }
  // New farm gates on surveyed lanes. Allocate after the established lots,
  // keeping all original cadastral addresses and port sheds unchanged.
  for(const site of [
    ['airBend','frutta',.54,-1,'cottage','Casa Ferri'],
    ['frutta','fieldgate',.42,1,'dairy','Vigna Bassa'],
    ['airRoad','prato',.61,1,'granary','Podere del Ponte'],
    ['prato','ginepro',.61,-1,'mill','Mulino Verde'],
    ['ginepro','salita',.6,1,'granary','Campo Grande'],
    ['salita','chalkhill',.56,-1,'cottage','Upper Vale'],
    ['salita','vigna',.49,1,'dairy','Juniper Farm'],
    ['prato','vigna',.43,-1,'cottage','Le Cascine'],
    ['leccio','gabbiani',.5,1,'dairy','Casa dei Pini'],
    ['gabbiani','terrazza',.43,-1,'cottage','Tenuta del Mare'],
    ['terrazza','monte',.76,-1,'granary','Campo Alto'],
    ['monte','capo',.5,1,'cottage','Belvedere'],
    ['groveEast','lea',.39,-1,'dairy','Beech Grove'],
    ['grain','hazel',.49,-1,'granary','Hazel Holt'],
    ['hazel','beeches',.47,-1,'mill','East Head Mill']
  ])farm(site)
  return {city,farms,depots,yards,ships,gantries,green,monuments,marineObstacle}
}
