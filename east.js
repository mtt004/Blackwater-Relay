// The Kingshaven estuary. Horizontal units are metres, +Z points seawards.
// Both river streets meet the same graph as the inland roads. The two road
// decks have a different height from the water and riverbed below them.
const {sin,cos,min,max,abs,hypot}=Math
const curve=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
// Span reaches the adjoining road axes. The shorter steel deck ends on
// the banks before the skew junctions, leaving turning and crossing room.
export const bridges=[
  {name:'Exchange Bridge',x:2548,z:-552,span:118,deck:91,pylon:47,foot:13.74,width:14,crown:12.2},
  {name:'Lion Bridge',lift:true,hinge:32,gate:65,x:2678,z:-150,span:137,deck:116,pylon:54,foot:10.36,width:14,crown:11.4}
]
export function riverX(z){
  if(z< -552)return 2548+76*curve((-552-z)/254)
  if(z< -150)return 2548+130*curve((z+552)/402)
  return 2678-60*curve((z+150)/380)
}
export const halfChannel=z=>67+6*cos((z+726)/105)+22*curve((z+464)/428)+63*curve(z/231)
export function bank(x,z){
  const side=abs(x-riverX(z))
  return (z< -798?hypot(side,z+798):side)-halfChannel(z)
}
export function quayDeck(x,z,d){
  if(x<2330||x>2890||z< -791||z> -9)return
  d??=bank(x,z)
  if(d<0||d>8)return
  const ramp=curve((z+791)/13)*curve((-9-z)/14)
  return eastHeight(x,z,d)+(eastHeight(x,z,8)-eastHeight(x,z,d))*ramp
}
// Vertical quay faces and two rectangular tidal basins cut into the cape.
export const berths=[
  {x:3516,w:84,head:-80,base:172},
  {x:3852,w:91,head:-8,base:172}
]
export const easternPiers=[2260,3004,4012]
export function eastShore(x,z){
  const north=z+2010+32*cos(x/149)-23*sin(x/65)+16*cos(x/29)
  const east=4188-x+33*sin(z/72)+22*cos(z/31)
  const west=x-927
  let south=225-z+18*cos(x/49)+11*sin(x/29)+19*sin(x/107)
  if(x>3216){
    south+=(172-z-south)*curve((x-3216)/125)
    if(x>4056)south-=.0022*(x-4056)**2
  }
  let d=min(west,east,north,south,
    (west+north-900)/1.414,(east+north-699)/1.414,(east+south-94)/1.414)
  if(x>2180&&x<3100&&z> -1290)d=min(d,bank(x,z))
  if(x>3240&&z> -345)for(const b of berths)d=min(d,max(abs(x-b.x)-b.w,b.head-z))
  return d
}
export function eastHeight(x,z,d){
  const quay=x>3300&&x<4064&&z> -187
  const tide=z> -967&&x>2320&&x<2910&&z<113
  const farm=curve((-z-749)/552)
  const rise=curve((-z-698)/954)
  const ridge=rise*(31+11*sin(x/215+z/182)+4*cos(z/103))
    +farm*(12.4+5.7*sin(x/106+z/87)+3.8*cos(z/91-x/102)+1.13*cos(z/42)*sin(x/64))
  const hills=(4.2-1.7*sin(x/164-z/125)+1.45*cos(z/97+x/183))*(1-farm)
  const port=curve((x-3170)/241)*curve((z+667)/437)
  const uplift=curve((d+3)/189)*(1-port)
  const city=hills+rise*2.5
  // Let the pasture follow broad contours, away from the broken outline
  // of the northern cliffs. Preserve a steep, eroded outer rim.
  const ridgeFade=curve((d-2)/148)
  let y=curve(d/(quay?4:23))*(1.65+.77*port)+uplift*city+ridgeFade*ridge
  if(quay&&d<=4&&z<171.9&&berths.some(b=>abs(x-b.x)<b.w+5&&z>b.head-5))y=2.42
  // Raise the embankment continuously to the two approaches, including
  // the pavements. Leave the river floor below the entire crossing.
  if(tide){
    const shelf=(1-curve((d-12)/66))*curve((-z+113)/100)*curve((z+967)/85)
    const stone=curve(d/7)*(4.4+1.18*sin(z/122))
    y+=(stone-y)*shelf
  }
  if(x>2320&&x<2912)for(const b of bridges){
    const u=abs(x-b.x),v=abs(z-b.z)
    if(u<b.span+96&&v<96){
      const ramp=(1-curve((u-b.span+7)/103))*(1-curve((v-14)/82))
      y+=(bridgeY(b,x)*curve(d/8)-y)*ramp
    }
  }
  if(z>108&&z<280&&x>2100)for(const u of easternPiers){
    const edge=abs(x-u)
    if(edge<22&&d<55)y+=(1.48*curve(d/23)-y)*(1-curve((edge-6)/16))*(1-curve((d-32)/23))
  }
  return y
}
export function bridgeY(b,x){
  const f=min(1,abs(x-b.x)/b.span)
  return b.crown-3.6*curve(f)
}
export function crossing(x,z,r=0){
  if(x<2400||x>2820)return
  // The last 8 cm of kerb is sampled at an oblique angle. Include a
  // small tolerance so numerical noise never sends a vertex to the bed.
  for(const b of bridges)if(abs(z-b.z)<=b.width*.5+5.64+r&&abs(x-b.x)<=b.span+.04)return b
}
export function easternDistrict(x,z){
  if(z< -1470&&x>3080)return 'Blackthorn Downs'
  if(z< -1060)return x<1708?'Foxhill':'Alder Vale'
  if(x<1920)return z< -410?'Ashcombe':'Oyster Bay'
  if(x>3290)return 'Port Sterling'
  if(z< -832)return 'Greenwich Heath'
  if(x<riverX(z))return z> -334?'Southwark Quay':'Kingshaven · West End'
  return z> -262?'Meridian Wharf':'Kingshaven · Meridian'
}

export function connectEast(nodes,roads,ids,link){
  const junctions={
    // The coast and two long distance approaches to the city.
    fieldgate:[1462,-869], chalk:[1700,-943], hollows:[1987,-1040],
    elm:[1484,-466], ash:[1704,-596],cross:[1944,-643],
    point:[1525,61],sound:[1747,-7],oyster:[1927,104],bay:[1915,-158],
    // West End. The old port bends around the west bank of the tidal river.
    arch:[2114,111],shell:[2318,132],steps:[2481,92],
    king:[2042,-137],crescent:[2250,-98],lion:[2541,-150],
    court:[2087,-314],crown:[2216,-347],ben:[2392,-288],strand:[2470,-348],
    duke:[2046,-551],oxford:[2220,-527],exchange:[2430,-552],
    heath:[2177,-773],priory:[2330,-737],locks:[2475,-745],gatehouse:[2237,-945],
    alderhead:[2566,-1001],viaductEast:[2805,-939],
    // East bank, commercial towers, warehouse conversions and ferry promenade.
    eastLock:[2769,-748],stock:[2921,-821],station:[3120,-842],
    mint:[2666,-552],liberty:[2835,-601],flatiron:[2998,-599],hall:[3186,-635],
    paper:[2769,-358],parkside:[2895,-406],central:[3068,-394],bank:[3237,-387],
    beacon:[2815,-150],needle:[2966,-181],sutton:[3123,-202],wharf:[3278,-160],
    slip:[2817,42],pierEast:[3017,128],sail:[3200,93],
    // Deep-water terminal and wharfs. Road rings return around each wet dock.
    inland:[3418,-896],trail:[3728,-994],wind:[3924,-783],
    freight:[3517,-664],worksEast:[3774,-616],anchor:[3998,-540],
    stacks:[3426,-407],sheds:[3637,-384],customs:[3876,-311],eastGate:[4076,-279],
    quayWest:[3381,-167],reefer:[3637,-190],gantry:[3740,-124],navy:[4001,-95],
    quayEnd:[3379,88],pierHead:[3637,94],spur:[3716,94],light:[4011,91],
    // Working farms, river headwaters and the headland road.
    orchard:[1484,-1199],windmill:[1761,-1432],pool:[2016,-1303],chalkhill:[1974,-1741],
    rowan:[2398,-1740],hay:[2361,-1351],ale:[2650,-1221],beck:[2845,-1491],
    moor:[2959,-1828],horse:[3234,-1316],lea:[3461,-1667],grain:[3704,-1372]
  }
  for(const [name,[x,z]] of Object.entries(junctions)){
    if(ids[name]!==undefined)throw new Error('Duplicate junction '+name)
    ids[name]=nodes.push({x,z})-1
  }
  const styles={
    bypass:['express',80,14],lane:['pass',50,9],country:['pass',70,11],coast:['promenade',50,14],
    town:['mews',30,11],strand:['parade',40,14],city:['avenue',50,16],
    dock:['dock',50,14],link:['express',70,13],bridge:['bridge',40,14]
  }
  function join(type,a,b,...controls){
    const [style,limit,width]=styles[type]
    link(a,b,style,controls,limit,width)
    const road=roads[roads.length-1]
    road.zone=type
    if(type==='bridge')road.bridge=bridges.find(v=>v.z===road.points[0].z)
  }
  function string(type,...data){
    let a=data.shift(),controls=[]
    for(const v of data){
      if(Array.isArray(v)){controls.push(v);continue}
      join(type,a,v,...controls)
      controls=[];a=v
    }
  }
  string('bypass','quay',[1385,-404],'elm',[1583,-546],'ash',[1811,-646],'cross',[2013,-591],'duke')
  string('link','fort',[1321,-632],[1391,-724],'fieldgate',[1576,-851],'chalk',[1841,-1015],'hollows')
  string('coast','canal',[1429,47],'point',[1629,9],'sound',[1850,72],'oyster','arch',[2190,139],'shell','steps')
  string('lane','fieldgate',[1511,-754],[1463,-603],'elm',[1511,-268],[1465,-95],'point')
  string('lane','chalk',[1710,-781],'ash',[1671,-422],[1772,-312],[1724,-146],'sound')
  string('country','hollows',[1909,-869],'cross',[1884,-516],[1958,-365],'bay','oyster')
  string('town','sound',[1850,-132],'bay','king','crescent',[2390,-111],'lion')
  string('strand','arch',[2052,-13],'king','court',[2090,-428],'duke','heath','gatehouse')
  string('town','shell','crescent',[2207,-208],'crown','oxford','priory','gatehouse')
  string('strand','steps',[2538,-4],'lion','strand',[2423,-451],'exchange','locks','alderhead')
  string('town','crescent','ben','strand')
  string('town','ben',[2382,-410],'oxford')
  string('strand','court','crown',[2310,-346],'ben')
  string('strand','duke','oxford','exchange')
  string('town','heath','priory','locks')
  string('country','hollows','gatehouse',[2421,-963],'alderhead','viaductEast')
  string('link','hollows',[2045,-900],'heath')
  join('bridge','exchange','mint')
  join('bridge','lion','beacon')
  string('city','mint','liberty','flatiron','hall')
  string('town','paper','parkside','central','bank')
  string('city','beacon','needle','sutton','wharf')
  string('strand','viaductEast','eastLock',[2696,-673],'mint',[2740,-441],'paper','beacon','slip')
  string('city','stock','liberty','parkside','needle',[3000,-38],'pierEast')
  string('town','station','flatiron','central','sutton',[3108,-74],'sail')
  string('strand','station','hall','bank','wharf','sail')
  string('town','flatiron','parkside')
  string('strand','eastLock',[2847,-805],'stock','station')
  string('link','viaductEast','stock')
  string('coast','slip',[2891,90],'pierEast',[3102,101],'sail','quayEnd')
  string('bypass','viaductEast',[2980,-1009],[3224,-998],'inland','trail',[3844,-916],'wind',[4001,-691],'anchor')
  string('dock','station',[3240,-786],'inland','freight','worksEast','anchor','eastGate','navy','light')
  string('dock','hall','freight','stacks','quayWest','quayEnd')
  string('dock','bank','stacks','sheds','customs','eastGate')
  string('dock','worksEast','sheds','reefer','pierHead','spur','gantry','customs')
  string('dock','wharf','quayWest','reefer','gantry','navy')
  string('dock','worksEast','customs')
  string('lane','fieldgate',[1427,-995],'orchard',[1634,-1260],[1639,-1367],'windmill')
  string('lane','chalk',[1708,-1069],[1704,-1199],'windmill')
  string('country','windmill',[1844,-1610],'chalkhill',[2132,-1702],[2246,-1757],'rowan',
    [2499,-1784],[2658,-1739],[2758,-1808],'moor',[3101,-1759],[3298,-1804],'lea',[3586,-1518],'grain',[3799,-1174],'trail')
  string('lane','windmill',[1862,-1403],'pool',[2153,-1257],'hay',[2514,-1372],'ale',[2778,-1330],'beck')
  string('lane','chalkhill',[2036,-1557],'pool',[2058,-1178],'hollows')
  string('country','rowan',[2272,-1605],[2334,-1511],'hay',[2328,-1173],'gatehouse')
  string('lane','rowan',[2621,-1556],'beck',[2943,-1655],'moor')
  string('country','alderhead','ale',[2866,-1182],[2999,-1281],'horse',[3453,-1266],[3581,-1352],'grain')
  string('lane','beck',[3044,-1488],'horse',[3310,-1155],'inland')
  string('lane','lea',[3278,-1511],'horse')
}
