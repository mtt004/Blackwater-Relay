import * as T from 'three'
import {height,random,shore} from './world.js'
import {baked} from './assets.js'

const {sin,cos,abs,hypot,min,max,floor,PI}=Math
let farmland
// Grow plots between seed points on the slopes. Bisect neighbouring
// catchments, inset the perimeter, then follow the undulating hedgerow.
// The same contours control field colour and the geometry along its edge.
export function fields(){
  if(farmland)return farmland
  const rand=random(3817122)
  const plots=[]
  for(let i=0;i<2300&&plots.length<137;i++){
    const x=1360+rand()*2650,z=-819-rand()*1065
    if(shore(x,z)<97||x>1960&&z> -1081||x>3400&&z> -1176)continue
    if(plots.some(b=>(x-b.x)**2+(z-b.z)**2<(102+rand()*38)**2))continue
    const type=1+floor(rand()*7)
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
        if(shore(px,pz)<inland){
          let lo=0,hi=1
          for(let b=0;b<10;b++){
            const f=(lo+hi)*.5
            if(shore(x+(px-x)*f,z+(pz-z)*f)>=inland)lo=f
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
  canvas.width=2048;canvas.height=1536
  const g=canvas.getContext('2d',{alpha:false})
  g.scale(2/3,2/3);g.translate(-1200,2048)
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
  for(const q of w.roads)if(q.zone){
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
    mask=baked('landUse',false,1)||new T.CanvasTexture(landAtlas(w))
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
    vec2 at=(w-vec2(1200.,-2048.))/vec2(3072.,2304.);
    vec3 code=texture2D(landUse,vec2(at.x,1.-at.y)).rgb;
    // Red carries field coverage through the mips. Normalize the crop
    // and row direction at the edge instead of blending adjacent IDs.
    code.gb/=max(.01,min(1.,code.r*6.710526));
    return code;
  }
`
export const districtGround=`
  if(world.x>1201.&&world.x<4259.&&world.y> -2044.&&world.y<250.){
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
