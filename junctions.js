import {entranceApproach} from './railNetwork.js'
const {sin,cos,PI,abs}=Math
export const walkEdges=[-.04,.025,.26,3.5,5.5,5.58]

// Use the same interpolation for the kerb joins and the road renderer.
// On the outside of a bend, the two verges can meet behind the node.
export function roadSection({points,length},d){
  if(d<0||d>length){
    const p=d<0?points[0]:points[points.length-1],s=sin(p.yaw),c=cos(p.yaw)
    return {x:p.x+(d-p.d)*s,z:p.z+(d-p.d)*c,d,s,c}
  }
  let i=Math.floor(d/length*(points.length-1))
  while(i>0&&points[i].d>d)i--
  while(i<points.length-2&&points[i+1].d<d)i++
  const a=points[i],b=points[Math.min(i+1,points.length-1)],t=(d-a.d)/(b.d-a.d||1)
  const delta=b.yaw-a.yaw,yaw=a.yaw+Math.atan2(sin(delta),cos(delta))*t
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,d,c:cos(yaw),s:sin(yaw)}
}

function edge({road,dir},distance,offset){
  const p=roadSection(road,dir>0?distance:road.length-distance)
  p.s*=dir;p.c*=dir
  p.x+=p.c*offset;p.z-=p.s*offset
  return p
}

// Intersect successive tangents to the actual offset curves. Each band
// needs a different trim at a skew junction, from kerb to building line.
function join(a,b,margin){
  const mixed=a.road.rural||b.road.rural
  const wa=a.road.width/2+(a.road.rural?0:margin)
  const wb=b.road.width/2+(b.road.rural?0:margin)
  let u=0,v=0
  for(let i=0;i<10;i++){
    const p=edge(a,u,wa),q=edge(b,v,-wb),x=q.x-p.x,z=q.z-p.z
    if(x*x+z*z<1e-8)return mixed?[Math.max(0,u),Math.max(0,v)]:[u,v]
    const det=p.s*q.c-p.c*q.s
    if(abs(det)<.001)break
    u+=(x*q.c-z*q.s)/det
    v+=(x*p.c-z*p.s)/det
    if(abs(u)>.44*a.road.length||abs(v)>.44*b.road.length)break
  }
  // Near-parallel rural approaches can diverge without a meeting point.
  return [0,0]
}

export function sidewalkProfiles(roads){
  const nodes=new Map(),ends=new Map()
  for(const road of roads){
    ends.set(road,{start:{},end:{}})
    for(const dir of [1,-1]){
      const id=dir>0?road.a:road.b
      const yaw=dir>0?road.points[0].yaw:road.points[road.points.length-1].yaw+PI
      if(!nodes.has(id))nodes.set(id,[])
      nodes.get(id).push({road,dir,yaw:(yaw+PI*2)%(PI*2)})
    }
  }
  function save({road,dir},side,cuts){
    if(road.rural)return
    const end=dir>0?ends.get(road).start:ends.get(road).end
    end[side*dir]={cuts,min:Math.min(...cuts),blend:Math.max(...cuts)+2}
  }
  for(const approaches of nodes.values()){
    approaches.sort((a,b)=>a.yaw-b.yaw)
    for(const [i,a] of approaches.entries()){
      const b=approaches[(i+1)%approaches.length]
      if(a.road.rural&&b.road.rural)continue
      const corners=walkEdges.map(margin=>join(a,b,margin))
      save(a,1,corners.map(c=>c[0]))
      save(b,-1,corners.map(c=>c[1]))
    }
  }
  // A zebra crossing needs the full road width even where the two kerb
  // corners end at different chainages. Share its setback with the walkers,
  // stop lines, driving lanes and signal supports.
  for(const [road,{start,end}] of ends){
    const inset=profile=>road.rural?7:Math.max(7.12,
      profile[1].cuts[2]+1.47,profile[-1].cuts[2]+1.47)
    road.crossings=[inset(start),inset(end)]
  }
  return ends
}

export function kerbDrop(road,d,edge){
  if(road.rural||edge>=3.5)return 0
  const [start,end]=road.crossings
  const fromCentre=Math.min(abs(d-start),abs(road.length-d-end))
  return .119*Math.max(0,Math.min(1,(1.69-fromCentre)/.79))*
    Math.min(1,(3.5-edge)/3.24)
}

// Distance from a junction centre to the centre of its 36 cm stop line.
export const stopLine=(road,dir)=>road.crossings[dir>0?0:1]+2.06

// Fan a few rows into the mitre while keeping the paving scale constant.
export function alongWalk(d,i,start,end,length){
  if(d<start.blend)return d+(start.cuts[i]-start.min)*(start.blend-d)/(start.blend-start.min)
  if(length-d<end.blend)return d-(end.cuts[i]-end.min)*(end.blend-length+d)/(end.blend-end.min)
  return d
}

// Keep the lens facing the original approach so its phase still matches the
// traffic controller. Use the opposite pavement if the fork is too narrow.
export function signalSite(w,road,dir,signals){
  const node=dir===1?road.a:road.b
  const yaw=dir===1?road.points[0].yaw:road.points[road.points.length-1].yaw+PI
  const cross=road.crossings[dir===1?0:1]
  for(const span of [[cross+1.63,cross+1.87,cross-1.64,cross+2.16,cross-2.05],[-7,-8,-9,-10,-11,-12,-13,-14,-15,-16,-17,-18,-19,-20]]){
    for(const side of [1,-1])for(const d of span){
      const p=roadSection(road,dir>0?d:road.length-d)
      for(const margin of (d<0?[.62,-1,-3,2,3,4,5,6,7]:[.62,1.22,1.86])){
        const offset=side*dir*(road.width/2+margin)
        const x=p.x+p.c*offset,z=p.z-p.s*offset
        if((x-w.nodes[node].x)*sin(yaw)+(z-w.nodes[node].z)*cos(yaw)>cross+2.16)continue
        if(!w.clearOfRoads(x,z,.39)||w.solid(x,z,.42)||entranceApproach(x,z,.36))continue
        if(d<0){
          const {dist,road:near}=w.nearest(x,z)
          if(!near||dist>near.width/2+2.2)continue
        }
        if(signals.some(a=>(x-a.x)**2+(z-a.z)**2<1.4))continue
        return {x,z,yaw,node}
      }
    }
  }
}
