import {connectAirports} from './airfields.js'
import {connectEast} from './east.js'
// Every junction is named so map routes and time trials can share the same roads as traffic.
// Intermediate bends are control points, not intersections.
export function expand(nodes,roads){
  const ids={}
  const junctions={
    reefs:[-742,44],villa:[-890,158],piazza:[-1089,154],wheel:[-1240,60],
    lido:[-1176,-72],garden:[-971,-22],arches:[-807,-174],cove:[-1253,-252],
    cape:[-1137,-394],mill:[-925,-335],viaduct:[-685,-362],
    cellar:[-775,-568],olive:[-1071,-603],abbey:[-972,-842],
    vines:[-642,-821],terrace:[-469,-636],toll:[-258,-527],fork:[-43,-569],
    forester:[-344,-865],lake:[-108,-1098],summit:[262,-1136],cairn:[548,-1030],
    springs:[678,-779],grove:[330,-615],cut:[512,-508],
    gate:[719,-465],bazaar:[877,-516],marble:[1055,-482],fort:[1175,-654],
    arena:[968,-786],chapel:[799,-681],quay:[1283,-393],works:[1125,-264],
    yard:[928,-312],pass:[730,-246],ferry:[716,-52],depot:[854,67],
    pits:[959,-102],jetty:[1196,-75],canal:[1304,73],south:[1057,149],
    marina:[752,205],cliff:[-871,-1035],falls:[-536,-1140],
    hotel:[-1043,301],lagoon:[-821,306],esplanade:[-578,236]
  }
  for(const [key,[x,z]] of Object.entries(junctions))ids[key]=nodes.push({x,z})-1
  function link(a,b,style,controls=[],limit,width){
    const src=ids[a]??a,dst=ids[b]??b
    const rural=style==='pass'||style==='express'||style==='track'
    const points=[],knots=[nodes[src],...controls.map(([x,z])=>({x,z})),nodes[dst]]
    let length=0
    for(let j=0;j<knots.length-1;j++){
      const A=knots[j-1]||knots[j],B=knots[j],C=knots[j+1],D=knots[j+2]||C
      const segment=Math.hypot(C.x-B.x,C.z-B.z)
      // Normalised tangents keep a short hairpin from overshooting a long approach.
      const tangent=(p,q)=>segment/Math.hypot(p.x-q.x,p.z-q.z)
      const m=tangent(A,C),n=tangent(B,D),count=Math.ceil(segment/3)
      for(let i=j?1:0;i<=count;i++){
        const t=i/count,u=1-t
        const f=k=>B[k]*u*u*(1+2*t)+C[k]*t*t*(1+2*u)+t*u*(m*u*(C[k]-A[k])-n*t*(D[k]-B[k]))
        const x=f('x'),z=f('z'),p=points[points.length-1]
        if(p)length+=Math.hypot(x-p.x,z-p.z)
        points.push({x,z,d:length})
      }
    }
    for(const [i,p] of points.entries()){
      const a=points[Math.max(i-1,0)],b=points[Math.min(i+1,points.length-1)]
      p.yaw=Math.atan2(b.x-a.x,b.z-a.z)
    }
    roads.push({a:src,b:dst,style,width:width??(style==='express'?14:rural?10:12),
      limit:limit??(style==='express'?80:style==='track'?70:rural?50:style==='market'?30:40),
      points,length,rural,id:roads.length,region:true})
  }
  // Sunset resorts and the fishing coves, with two inland shortcuts.
  link(0,'reefs','resort',[[-639,79]])
  link(0,'esplanade','pass',[[-548,174]])
  link('esplanade','lagoon','resort',[[-630,302],[-733,326]])
  link('lagoon','hotel','resort',[[-922,348]])
  link('hotel','piazza','market',[[-1087,236]])
  link('lagoon','villa','resort',[[-836,242]])
  link('reefs','villa','resort',[[-799,111]])
  link('villa','piazza','market',[[-996,175]])
  link('piazza','wheel','resort',[[-1195,138]])
  link('wheel','lido','resort',[[-1236,-21]])
  link('piazza','garden','market',[[-1030,31]])
  link('lido','garden','resort',[[-1065,-71]])
  link('garden','villa','resort',[[-923,67]])
  link('reefs','arches','villa',[[-765,-69]])
  link('garden','arches','villa',[[-912,-126]])
  link('arches',15,'express',[[-697,-129]])
  link('lido','cove','pass',[[-1216,-159],[-1277,-193]])
  link('cove','cape','pass',[[-1237,-340]])
  link('cove','mill','villa',[[-1108,-249],[-1002,-311]])
  link('mill','arches','winery',[[-885,-230]])
  link('cape','mill','winery',[[-1012,-388]])
  link('mill','viaduct','winery',[[-805,-378]])
  link('viaduct',23,'express',[[-571,-334]])
  link('viaduct','arches','pass',[[-717,-245]])
  // The wine road and the old abbey.
  link('cape','olive','winery',[[-1151,-498]])
  link('mill','cellar','pass',[[-894,-441]])
  link('olive','cellar','winery',[[-944,-567]])
  link('viaduct','cellar','winery',[[-697,-467]])
  link('olive','abbey','pass',[[-1080,-737]])
  link('abbey','vines','winery',[[-870,-782],[-753,-840]])
  link('cellar','vines','winery',[[-763,-709]])
  link('cellar','terrace','winery',[[-631,-585]])
  link('vines','terrace','pass',[[-581,-740]])
  link('terrace',23,'pass',[[-532,-551],[-492,-450]])
  link('terrace','toll','winery',[[-381,-571]])
  link('toll',30,'villa')
  link('toll','fork','express',[[-136,-536]])
  link('fork',35,'market')
  link('fork','grove','express',[[126,-562],[229,-621]])
  link('grove',33,'villa',[[329,-478]])
  link('grove','cut','villa')
  link('cut',34,'market')
  link('cut','gate','express',[[614,-471]])
  // A serpentine mountain ascent. Hairpins use smooth knots without city junctions.
  link('toll','forester','pass',[[-258,-610],[-137,-675],[-145,-719],[-294,-703],[-380,-750]])
  link('forester','lake','pass',[[-285,-942],[-161,-963],[-89,-1021]])
  link('lake','summit','pass',[[5,-1192],[131,-1223],[219,-1203]])
  link('summit','cairn','pass',[[356,-1056],[468,-1093]])
  link('cairn','springs','pass',[[580,-942],[499,-860],[525,-811],[641,-866]])
  link('springs','grove','pass',[[572,-709],[444,-741]])
  link('fork','summit','pass',[[61,-633],[208,-672],[224,-731],[52,-796],[29,-854],[148,-897],[311,-872],[356,-936],[236,-1014]])
  link('vines','forester','winery',[[-496,-891]])
  link('abbey','cliff','pass',[[-943,-951]])
  link('cliff','falls','pass',[[-781,-1116],[-668,-1096]])
  link('falls','forester','pass',[[-452,-1071],[-381,-956]])
  link('falls','lake','pass',[[-386,-1176],[-239,-1119]])
  // The eastern market, amphitheatre and old fort.
  link('springs','chapel','market')
  link('chapel','arena','market',[[866,-757]])
  link('arena','fort','pass',[[1117,-780]])
  link('fort','marble','market',[[1145,-559]])
  link('marble','bazaar','market')
  link('bazaar','chapel','market',[[872,-606]])
  link('chapel','gate','market',[[729,-580]])
  link('gate','bazaar','market')
  link('marble','quay','villa',[[1206,-464]])
  link('quay','works','port',[[1261,-282]])
  link('works','yard','port')
  link('marble','works','market')
  link('bazaar','yard','market',[[919,-424]])
  link('yard','pass','port')
  link('pass','gate','express',[[690,-349]])
  link('pass',29,'express',[[619,-282]])
  link('pass','ferry','port',[[748,-130]])
  link('ferry',22,'port')
  link('ferry','depot','port',[[781,29]])
  link('ferry','pits','track',[[813,-67],[874,-118]])
  link('depot','marina','resort',[[821,155]])
  link('marina',7,'resort',[[658,185]])
  // Open public roads around the salt pans, marked for optional timed laps.
  link('depot','pits','track',[[910,36],[918,-45]])
  link('pits','jetty','track',[[1036,-149],[1101,-128],[1125,-68]])
  link('jetty','canal','track',[[1272,-124],[1336,-76],[1305,-3]])
  link('canal','south','track',[[1249,144],[1164,116]])
  link('south','depot','track',[[948,159],[901,93]])
  link('pits','yard','port',[[978,-211]])
  link('jetty','works','port',[[1178,-178]])
  connectEast(nodes,roads,ids,link)
  connectAirports(nodes,ids,link,roads)
  return ids
}
