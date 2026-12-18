import * as T from 'three'
import {shore} from './world.js'
import {airfieldReserve} from './airfields.js'
import {baked} from './assets.js'

const {sin,cos,abs,hypot,min,max,floor,PI}=Math
// Metre-aligned half-resolution chart. Seed locations and IDs are stable
// even when the coastline, crops and neighbouring plots change.
export const chart={left:-1024,top:-3072,width:3072,height:1792,scale:.5}
export const cropRegion=(x,z)=>x> -1024&&x<4260&&z< -559&&z> -3030
const existing=[
  [2873,-1475,6],[3089,-1244,2],[2660,-1832,7],[3475,-1724,7],[3632,-1754,2],[1752,-1113,7],
  [1436,-1274,5],[2854,-1144,5],[3339,-1670,5],[3472,-1470,3],[2682,-1231,6],[2472,-1563,4],
  [3695,-1486,5],[3353,-1134,5],[3245,-1204,5],[1618,-1424,2],[1755,-1357,4],[2174,-1605,1],
  [1541,-919,2],[3211,-1831,4],[1742,-1607,5],[2377,-1431,6],[3864,-1181,4],[2973,-1829,2],
  [2313,-1684,6],[2365,-1315,2],[2993,-1322,7],[2992,-1688,6],[1829,-1809,1],[1498,-1128,3],
  [1473,-1420,2],[3433,-1296,3],[2048,-1729,5],[4003,-1263,1],[2393,-1841,4],[1946,-1624,1],
  [2677,-1403,3],[2538,-1387,7],[1936,-1750,1],[2223,-1138,1],[2992,-1557,6],[3903,-1401,6],
  [2696,-1101,2],[1981,-1176,5],[2790,-1567,3],[1817,-1246,1],[3657,-1311,7],[2518,-1159,1],
  [1410,-953,1],[3109,-1458,3],[2680,-1706,2],[1912,-921,4],[2564,-1688,3],[2180,-1339,7],
  [2101,-1877,4],[3595,-1178,7],[3252,-1499,5],[1967,-1390,6],[1694,-842,3],[2387,-1214,1],
  [2653,-1560,6],[3145,-1652,3],[1669,-1215,1],[1641,-1082,2],[3793,-1306,3],[3666,-1619,3],
  [2018,-1507,6],[2790,-1330,3],[2167,-1456,3],[1362,-1169,6],[2193,-1780,4],[3096,-1084,4],
  [1550,-1573,3],[2886,-1721,2],[3110,-1773,4],[1867,-1056,2],[3520,-1575,6],[1746,-1491,7],
  [3240,-1386,2],[2042,-1300,5],[3380,-1551,1],[2943,-1209,6],[3336,-1790,5],[1545,-1312,3],
  [1823,-831,1],[2306,-1549,7],[2122,-1103,4],[3721,-1177,4],[3827,-1529,6],[1443,-825,2],
  [2443,-1689,7],[2843,-1853,4],[1708,-970,7],[2328,-1094,6]
]
const extension=[
  // Piana Verde. Long grain fields run into small valley plots.
  [934,-1296,2],[1030,-1157,6],[1182,-1098,1],[1272,-997,4],[1129,-1252,3],
  [1302,-1290,2],[1087,-1455,7],[934,-1482,5],[784,-1405,2],[1138,-1618,1],
  [1012,-1687,7],[853,-1709,3],[731,-1679,5],[1028,-1825,4],[1241,-1789,1],
  [1376,-1704,7],[1241,-1563,3],[1486,-1812,2],[1573,-1945,6],[1696,-1687,1],
  [1093,-2011,7],[1224,-2086,3],[1391,-1978,5],[1530,-2152,1],[1721,-2111,4],
  [1829,-1964,7],[2016,-2078,2],[2141,-2001,5],[1896,-2225,3],[1634,-2254,5],
  [930,-2105,2],[792,-2074,6],[1356,-2116,2],[1781,-1850,6],[1905,-1723,2],
  // Smaller fields follow the wind breaks on the north side of the airfield.
  [-588,-2534,4],[-412,-2571,7],[-259,-2692,2],[-163,-2535,5],[10,-2656,1],
  [24,-2509,7],[164,-2584,6],[293,-2549,1],[460,-2532,2],[609,-2558,3],
  [609,-2729,4],[778,-2709,1],[920,-2585,7],[1075,-2574,3],[1255,-2529,2],
  [-471,-2097,2],[-268,-2142,6],[-128,-2058,7],[39,-2111,5],[168,-2050,1],
  // Chalk farms and the sheltered side of East Head.
  [2222,-1873,1],[2459,-1935,2],[2702,-1987,3],[2861,-2055,4],[3044,-2041,2],
  [3168,-1879,7],[3338,-1938,2],[3468,-1801,1],[3611,-1845,3],[3723,-1680,2],
  [3881,-1695,4],[3992,-1557,7],[4091,-1391,6],[4101,-1206,2],[3945,-1119,5]
]
let farmland
// Grow plots between seed points on the slopes. Bisect neighbouring
// catchments, inset the perimeter, then follow the undulating hedgerow.
// The same contours control field colour and the geometry along its edge.
export function fields(){
  if(farmland)return farmland
  const plots=existing.map(([x,z,type],id)=>({x,z,type,id}))
  for(const [x,z,type] of extension){
    if(shore(x,z)<49||airfieldReserve(x,z,14)||plots.some(b=>(x-b.x)**2+(z-b.z)**2<94**2))continue
    plots.push({x,z,type,id:plots.length})
  }
  for(const a of plots){
    const {x,z}=a
    let polygon=[[-183,-149],[174,-149],[174,143],[-183,143]].map(([u,v])=>[x+u,z+v])
    for(const b of plots){
      const dx=b.x-x,dz=b.z-z,L=hypot(dx,dz)
      if(a===b||L>461)continue
      const out=[]
      const dist=([u,v])=>((u-x)*dx+(v-z)*dz)/L-L/2+3
      for(let i=0;i<polygon.length;i++){
        const p=polygon[i],q=polygon[(i+1)%polygon.length],f=dist(p),g=dist(q)
        if(f<0)out.push(p)
        if((f<0)!==(g<0))out.push([p[0]+(q[0]-p[0])*f/(f-g),p[1]+(q[1]-p[1])*f/(f-g)])
      }
      polygon=out
    }
    const pts=[]
    let length=0
    for(let i=0;i<polygon.length;i++){
      const p=polygon[i],q=polygon[(i+1)%polygon.length]
      const dx=q[0]-p[0],dz=q[1]-p[1],L=hypot(dx,dz),n=Math.ceil(L/11)
      if(L>length){length=L;a.angle=Math.atan2(dx,dz)}
      for(let k=0;k<n;k++){
        const u=p[0]+dx*k/n,v=p[1]+dz*k/n
        let px=u+6*sin(v*.035+u*.016),pz=v+5.3*cos(u*.023-v*.019)
        // Clip each contour against the actual coast, leaving an uncultivated
        // verge. The polygon is shared by the chart, crop atlas and fences.
        const inland=27+6*cos(px*.04+pz*.017)
        if(shore(px,pz)<inland||airfieldReserve(px,pz,8)){
          let lo=0,hi=1
          for(let b=0;b<10;b++){
            const f=(lo+hi)*.5
            const u=x+(px-x)*f,v=z+(pz-z)*f
            if(shore(u,v)>=inland&&!airfieldReserve(u,v,8))lo=f
            else hi=f
          }
          px=x+(px-x)*lo;pz=z+(pz-z)*lo
        }
        pts.push([px,pz])
      }
    }
    a.points=pts;a.angle=(a.angle+PI)%PI
  }
  return farmland=plots
}

export function landAtlas(w){
  const canvas=document.createElement('canvas')
  canvas.width=chart.width;canvas.height=chart.height
  const g=canvas.getContext('2d',{alpha:false})
  g.scale(chart.scale,chart.scale);g.translate(-chart.left,-chart.top)
  const area=(points,color,width=0)=>{
    g.beginPath()
    for(const [x,z] of points)g.lineTo(x,z)
    if(width){
      g.lineWidth=width;g.strokeStyle=color;g.stroke()
    }else{
      g.closePath();g.fillStyle=color;g.fill()
    }
  }
  const black='#000000'
  for(const a of fields())area(a.points,'rgb(38,'+a.type*35+','+Math.round(a.angle*255/PI)+')')
  // Green buffers on the edge of the city and cutouts around buildings.
  area([[1886,-23],[1953,-681],[2166,-888],[2333,-828],[2525,-839],
    [2729,-844],[3168,-884],[3405,-650],[3380,101],[2871,184],[2091,169]],'#c30000')
  area([[3262,-273],[3367,-720],[3877,-717],[4127,-550],[4127,190],[3324,190]],'#ff0000')
  g.lineCap=g.lineJoin='round'
  for(const q of w.roads)if(q.zone||q.rural){
    const points=q.points.map(p=>[p.x,p.z])
    area(points,q.rural?black:q.zone==='dock'?'#ff0000':'#cc0000',q.width+(q.rural?13:18))
  }
  for(const b of [...w.farms,...w.green,...w.depots,...w.city]){
    const farm=b.style==='farm',garden=!b.style,padding=farm?16:garden?0:9
    g.save();g.translate(b.x,b.z);g.rotate(-b.yaw)
    g.fillStyle=farm?black:garden?'#060000':b.style==='depot'?'#fa0000':'#c40000'
    g.fillRect(-b.width*.5-padding,-b.depth*.5-padding,b.width+2*padding,b.depth+2*padding)
    if(farm){
      g.fillStyle='#770000'
      g.fillRect(-b.width*.5-3,-b.depth*.5-2,b.width+6,b.depth+13)
    }else if(garden){
      g.fillStyle='#870000'
      g.fillRect(-1.8,-b.depth*.5,3.6,b.depth)
      g.fillRect(-b.width*.5,-1.8,b.width,3.6)
    }
    g.restore()
  }
  return canvas
}
let mask
export function landMask(w){
  if(!mask){
    mask=baked('landUse',false,1)
    if(mask?.image?.width!==chart.width||mask?.image?.height!==chart.height)mask=new T.CanvasTexture(landAtlas(w))
    mask.name='Land use'
  }
  return mask
}

export const groundCover=`
  vec3 fieldColor(float kind){
    // Winter barley, grazing grass, tilled ground, oilseed, stubble,
    // vegetable strips and ripe wheat. Values in linear light.
    if(kind<1.5)return vec3(.249,.204,.052);
    if(kind<2.5)return vec3(.086,.139,.039);
    if(kind<3.5)return vec3(.151,.077,.04);
    if(kind<4.5)return vec3(.364,.269,.038);
    if(kind<5.5)return vec3(.238,.141,.063);
    if(kind<6.5)return vec3(.054,.113,.024);
    return vec3(.394,.259,.083);
  }
  vec3 regionData(vec2 w){
    vec2 at=(w-vec2(${chart.left}.,${chart.top}.))/vec2(${chart.width/chart.scale}.,${chart.height/chart.scale}.);
    vec3 code=texture2D(landUse,vec2(at.x,1.-at.y)).rgb;
    // Red carries field coverage through the mips. Normalize the crop
    // and row direction at the edge instead of blending adjacent IDs.
    code.gb/=max(.01,min(1.,code.r*6.710526));
    return code;
  }
`
export const districtGround=`
  if(world.x> -1023.&&world.x<4260.&&world.y> -3071.&&world.y<250.){
    vec3 region=regionData(world);
    float zone=smoothstep(.18,.72,region.r);
    if(region.g>.051&&worldPoint.y>1.68){
      float kind=floor(region.g*7.286+.5);
      float angle=region.b*3.14159;
      vec2 axis=vec2(cos(angle),-sin(angle));
      float along=dot(world,vec2(-axis.y,axis.x));
      float row=dot(world,axis)+.29*sin(along*.024)+.027*sin(along*.31);
      float stripes=sin(row*(kind==3.||kind==6.?10.:17.2));
      float track=abs(abs(fract(row*.07692)-.5)-.073);
      float plough=1.-.25*(1.-smoothstep(.008,.022,track))*(1.-smoothstep(58.,137.,length(cameraPosition-worldPoint)));
      float distanceFade=1.-smoothstep(15.,65.,length(cameraPosition-worldPoint));
      float gradient=clamp(.69+1.85*broad.g+detail.r*.53,.56,1.19);
      vec3 colour=fieldColor(kind)*gradient;
      if(kind==6.)colour=mix(colour,vec3(.166,.078,.033),smoothstep(.13,.74,stripes)*distanceFade);
      float grain=kind==3.?detail.r:brush.g;
      colour*=clamp(.48+3.87*grain+stripes*.135*distanceFade,.41,1.56);
      soil=mix(soil,colour*plough,(1.-salt)*smoothstep(.046,.14,region.r));
    }
    if(zone>0.){
      vec2 uv=world/3.2;
      vec3 paved=texture2D(slabsGround,uv).rgb*vec3(1.94,1.81,1.69);
      vec3 hardstand=texture2D(roadAggregate,world/7.).rgb;
      vec2 grooves=abs(fract(world/6.+.5)-.5);
      float joint=smoothstep(.001,.006,min(grooves.x,grooves.y));
      vec3 dock=mix(paved,hardstand*vec3(.97,1.04,1.09),.78)*(.79+.21*joint);
      vec3 stone=mix(paved,dock,smoothstep(.81,.93,region.r));
      float paving=zone*(1.-salt*(1.-smoothstep(.91,.98,region.r)));
      soil=mix(soil,stone*clamp(.65+1.42*detail.r,.56,1.26),paving);
    }
  }
`
