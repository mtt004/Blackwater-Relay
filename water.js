import {waterContact} from './disturbance.js'
import {swell,waveHeight} from './ocean.js'
export {waveHeight}
import * as T from 'three'
import {hullSize} from './marine.js'
import {canvasMap} from './streets.js'
import {bounds,clamp,random,shore,bareHeight as height} from './world.js'
import {terrainStep} from './terrain.js'
import {texture,coastData} from './assets.js'
import {skyLight} from './weather.js'
import {reflection} from './reflection.js'
const {sin,cos,PI}=Math

// A small signed-distance lookup follows the actual coast, including new
// coves. Only the first 70 m offshore need depth-dependent colour and foam.
function seabedData(world,w,h){
  const {left,right,top,bottom}=bounds
  // Grid-aligned samples let surf follow the actual two triangles under
  // each wave. Pack near-shore ground elevation at millimetre precision.
  const field=new Uint8Array(4*w*h)
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++){
    const x=left+i*terrainStep,z=top+j*terrainStep,d=shore(x,z)
    const y=d< -21?-5:d>20?5:height(x,z,d)-.085
    const level=Math.round(clamp(y+5,0,10)*6553.5)
    field[k++]=Math.round(clamp((12-d)*3,0,255))
    k++
    field[k++]=level>>8
    field[k++]=level&255
  }
  // Static soft shadows around jetties and moored hulls. The boats
  // themselves are shaded in the water shader using their current pose.
  const dx=terrainStep,dz=terrainStep
  for(const a of [...world.docks,...world.moorings]){
    const pier=a.yaw===undefined
    const r=pier?38:12
    for(let j=Math.floor((a.z-r-top)/dz);j<(a.z+r-top)/dz;j++){
      for(let i=Math.floor((a.x-r-left)/dx);i<(a.x+r-left)/dx;i++){
        const x=left+i*dx-a.x,z=top+j*dz-a.z
        const distance=pier?Math.hypot(x,Math.max(0,Math.abs(z)-25)):Math.hypot(x,z*.62)
        const k=(j*w+i)*4+1
        field[k]=Math.max(field[k],Math.round(230*Math.exp(-distance*distance/(pier?18:10))))
      }
    }
  }
  // Soft contact around the stone cutwaters. Ship shadows move with their hulls.
  function occlude(x,z,rx,rz,shape){
    for(let j=Math.max(0,Math.floor((z-rz-top)/dz));j<h&&j<(z+rz-top)/dz;j++){
      for(let i=Math.max(0,Math.floor((x-rx-left)/dx));i<w&&i<(x+rx-left)/dx;i++){
        const d=shape(left+i*dx-x,top+j*dz-z)
        const k=(j*w+i)*4+1
        field[k]=Math.max(field[k],Math.round(236*Math.exp(-d*d/19)))
      }
    }
  }
  for(const b of world.bridges)for(const t of [-1,1]){
    occlude(b.x+t*b.pylon,b.z,19,27,(u,v)=>Math.hypot(Math.max(0,Math.abs(u)-5),Math.max(0,Math.abs(v)-13)))
  }
  return field
}
export function coastline(world,packed=coastData){
  const {left,right,top,bottom}=bounds,dx=terrainStep,dz=terrainStep
  const w=1+(right-left)/dx,h=1+(bottom-top)/dz
  const field=packed?.length===4*w*h?packed:seabedData(world,w,h)
  const map=new T.DataTexture(field,w,h,T.RGBAFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return {map,bounds:new T.Vector4(left-dx*.5,top-dz*.5,1/(dx*w),1/(dz*h))}
}
function ripples(){
  const map=canvasMap(256,256,(ctx,n)=>{
    const rand=random(75),slopes=new Float32Array(n*n*2),wave=new Float32Array(n)
    // Frequencies are integral, so a single cosine period per wave serves
    // the entire tile. Accumulate the slopes before normalising once.
    for(let k=0;k<62;k++){
      const a=1+Math.floor(rand()*22),b=(1+Math.floor(rand()*34))*(k%2?1:-1),p=rand()*6
      for(let i=0;i<n;i++)wave[i]=cos(i*2*PI/n+p)*.005
      for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++){
        const f=wave[(x*a+y*b)&(n-1)]
        slopes[i++]+=a*f
        slopes[i++]+=b*f
      }
    }
    // Blue holds two scales of seamless cellular foam. A bubble wall is
    // the narrow boundary between the two nearest irregular air pockets.
    function bubbles(size){
      const points=Float32Array.from({length:size*size*2},rand)
      return (x,y)=>{
        const a=x*size/n,b=y*size/n,u=Math.floor(a),v=Math.floor(b)
        let first=10,second=10
        for(let j=v-1;j<=v+1;j++)for(let k=u-1;k<=u+1;k++){
          const at=((j+size)%size*size+(k+size)%size)*2
          const d=(k+.08+points[at]*.84-a)**2+(j+.08+points[at+1]*.84-b)**2
          if(d<first){second=first;first=d}
          else if(d<second)second=d
        }
        const gap=Math.sqrt(second)-Math.sqrt(first)
        return 1/(1+gap*gap*34)
      }
    }
    const coarse=bubbles(14),fine=bubbles(37)
    const img=ctx.createImageData(n,n)
    for(let i=0,j=0;i<n*n*2;i+=2,j+=4){
      const dx=slopes[i],dy=slopes[i+1],scale=126/Math.sqrt(dx*dx+dy*dy+1)
      img.data[j]=128+dx*scale
      img.data[j+1]=128+dy*scale
      const x=(j/4)%n,y=Math.floor(j/4/n)
      img.data[j+2]=151*coarse(x,y)+83*fine(x,y)+rand()*21
      img.data[j+3]=255
    }
    ctx.putImageData(img,0,0)
  })
  map.colorSpace=T.NoColorSpace
  return map
}


const oceanVertex=`
  ${swell}
  varying vec3 point;
  varying vec2 tilt;
  void main(){
    point=position;
    point.xz+=floor(cameraPosition.xz*2.)*.5;
    vec3 w=waves(point.xz)*(1.-smoothstep(36.,124.,length(point.xz-cameraPosition.xz)));
    point.y=w.x;
    tilt=w.yz;
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }
`
const oceanFragment=`
  ${skyLight}
  varying vec3 point;
  varying vec2 tilt;
  uniform sampler2D normals,sand,seabed,mirrorMap,beach;
  uniform mat4 mirrorMatrix;
  uniform float time,rain,day,mirrorLight,boatSpeed;
  uniform vec3 sun,horizon,tint;
  uniform vec4 coast,hull;
  float bedAt(ivec2 p){
    return dot(texelFetch(sand,p,0).ba,vec2(256.,1.))*(10./257.)-5.;
  }
  float seabedHeight(vec2 p){
    vec2 grid=(p-coast.xy)/${terrainStep}.0-.5;
    ivec2 cell=ivec2(floor(grid));
    vec2 t=fract(grid);
    float r=bedAt(cell+ivec2(1,0)),b=bedAt(cell+ivec2(0,1));
    float corner=bedAt(cell),opposite=bedAt(cell+ivec2(1));
    float upper=corner*(1.-t.x-t.y)+r*t.x+b*t.y;
    float lower=opposite*(t.x+t.y-1.)+r*(1.-t.y)+b*(1.-t.x);
    return mix(upper,lower,step(1.,t.x+t.y));
  }
  void main(){
    vec3 eye=cameraPosition-point;
    float d=length(eye);
    vec3 v=eye/max(d,.001);
    vec2 shore=texture2D(sand,(point.xz-coast.xy)*coast.zw).rg;
    float depth=shore.r*85.-12.;
    vec2 drift=vec2(.017,-.011)*time;
    vec2 broad=texture2D(normals,mat2(.031,.009,-.009,.031)*point.xz+drift*.58).xy;
    vec2 a=texture2D(normals,point.xz/12.3+drift+(broad-.5)*.07).xy;
    vec3 medium=texture2D(normals,mat2(.127,.141,-.141,.127)*point.xz-drift*1.37+a*.036).xyz;
    vec3 detail=texture2D(normals,point.zx/2.34-time*.044+a*.058).xyz;
    vec2 b=medium.xy,c=detail.xy;
    vec2 chop=broad+a-1.+(b-.5)*.87+(c-.5)*(.42+rain*.7);
    float chopScale=(.19+.1*rain)*mix(.45,1.,smoothstep(.4,23.,depth));
    vec3 n=normalize(vec3(chop.x*chopScale-tilt.x,1.,chop.y*chopScale-tilt.y));
    float grazing=1.-max(0.,dot(n,v));
    float fresnel=.026+.974*pow(grazing,4.5);
    vec3 floorTex=texture2D(seabed,point.xz/25.+chop*.04).rgb;
    vec3 body=mix(vec3(.047,.397,.326),vec3(.003,.051,.104),
                  smoothstep(0.,66.,depth+floorTex.g*18.+a.x*3.));
    float reef=clamp(.49+floorTex.g*3.7+floorTex.r*.85,.36,1.8);
    body*=mix(reef,1.,smoothstep(2.,43.,depth));
    body*=vec3(.1,.135,.21)+vec3(.84,.84,.78)*day;
    body=mix(body,horizon*.16,rain*.59);
    vec3 skyRay=reflect(-v,n);
    vec3 reflected=mix(horizon,skyLight(skyRay,smoothstep(.45,1.,day),rain,day,sun),
                       smoothstep(.0,.26,skyRay.y));
    if(mirrorLight>.0){
      vec4 q=mirrorMatrix*vec4(point,1.);
      vec2 uv=.5+.5*q.xy/max(q.w,.001);
      float inside=1.-smoothstep(.4,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
      vec2 ripple=n.xz*vec2(.042,.082)+tilt.yx*.044;
      vec3 image=texture2D(mirrorMap,uv+ripple).rgb;
      reflected=mix(reflected,image,inside*mirrorLight);
    }
    vec2 local=point.xz-hull.xy;
    float stern=dot(local,hull.zw);
    float beam=dot(local,vec2(hull.w,-hull.z));
    // Approximate the waterline with a broad transom and a narrowing bow.
    // At speed the bow lifts and the spray starts further aft.
    float planing=smoothstep(.45,11.,abs(boatSpeed));
    float fore=smoothstep(.28,2.87,stern+.51*planing);
    float halfBeam=1.095-.94*fore*fore-.143*smoothstep(1.,2.4,-stern);
    vec2 hullEdge=vec2(abs(beam)-halfBeam,max(stern-2.54+.44*planing,-2.38-stern));
    float hullDistance=length(max(hullEdge,vec2(0.)))+min(max(hullEdge.x,hullEdge.y),0.);
    float mooring=max(shore.g,1.-smoothstep(-.28,1.26,hullDistance));
    vec3 water=mix(body,reflected,clamp(.087+.91*fresnel,0.,1.));
    float glint=max(0.,dot(reflect(-sun,n),v));
    water+=tint*(pow(glint,56.)*.108+pow(glint,710.)*6.);
    water*=1.-mooring*.68;
    // An incoming breaker and a retreating, broken line of wash.
    float surf=depth+.54*sin(point.x*.43+point.z*.37)+chop.x*1.93;
    float crest=mod(surf+time*1.54,7.2);
    float breaker=(1.-smoothstep(.1,1.23,abs(crest-3.)))*(1.-smoothstep(-1.,8.,surf));
    float wash=(1.-smoothstep(.0,1.8,abs(surf+1.24+1.08*sin(time*1.16))));
    float edgeFade=1.;
    vec2 beachUv=point.xz/17.;
    vec2 bx=dFdx(beachUv),by=dFdy(beachUv);
    if(depth<6.&&d<116.){
      float column=max(point.y-seabedHeight(point.xz),0.);
      float wade=(1.-smoothstep(.03,.87,column))*(1.-smoothstep(68.,116.,d));
      vec3 sandColor=textureGrad(beach,beachUv+chop*.004*column,bx,by).rgb;
      float ripple=cos(83.*a.y+9.*c.y)*cos(59.*b.x+time);
      vec3 shallow=sandColor*vec3(2.07,1.95,1.83)*(.12+day*.8);
      shallow=mix(shallow,vec3(.15,.41,.35)*(.1+.9*day),smoothstep(.05,.62,column));
      shallow+=tint*.146*pow(max(0.,ripple),4.)*smoothstep(.04,.47,column);
      edgeFade=smoothstep(.001,.043,column+.026*(detail.z-.5));
      water=mix(water,mix(shallow,reflected,(.078+.41*fresnel)*edgeFade)*(1.-mooring*.63),wade);
      wash=max(wash*.68,wade*(1.-smoothstep(.021,.126,abs(column-.083+chop.x*.08))));
    }
    float rimWidth=.11+planing*(.22+.3*(1.-fore));
    float rim=1.-smoothstep(.0,rimWidth,abs(hullDistance-.05+.31*chop.y));
    rim*=.115+.77*planing*(1.-smoothstep(1.48,2.76,stern));
    float bubbles=smoothstep(.26,.68,detail.z*.68+medium.z*.43+.22*(b.x-.5));
    float foam=(breaker*.71+wash*.81+rim)*(.16+.84*bubbles)*edgeFade;
    water=mix(water,vec3(.81,.94,.96)*(.12+.88*day),clamp(foam,0.,.95));
    water=mix(water,horizon,smoothstep(121.-rain*78.,775.-rain*535.,d));
    gl_FragColor=vec4(water,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// Restrict hull shadows and breaking bow waves to a narrow ribbon following
// the actual waterline. One draw for every visible vessel combined. Far-away
// ships consume no pixels and there is no shadow left at a vacant berth.
const ribbonRows=58
export function waterline(q){
  const rows=[],L=q.depth*.5
  for(const sign of [-1,1]){
    for(let j=0;j<=ribbonRows;j++){
      const t=j/ribbonRows*2-1,v=t*L
      const beam=hullSize(q,v).beam
      const cap=Math.sign(t)*Math.max(0,(Math.abs(t)-.81)/.19)**2
      rows.push([sign*beam,v,sign,cap,t])
    }
    for(const end of [-1,1]){
      const v=end*L,w=hullSize(q,v).beam
      rows.push(null,[sign*w,v,sign,end,end],[0,v,0,end,end],null)
    }
  }
  return rows
}
function waterlineLight(scene,uniforms){
  const maxRows=(ribbonRows+10)*2*18
  const position=new T.BufferAttribute(new Float32Array(maxRows*6),3).setUsage(T.DynamicDrawUsage)
  const state=new T.BufferAttribute(new Float32Array(maxRows*6),3).setUsage(T.DynamicDrawUsage)
  const index=new T.BufferAttribute(new Uint16Array(maxRows*6),1).setUsage(T.DynamicDrawUsage)
  const geo=new T.BufferGeometry()
  geo.setIndex(index);geo.setAttribute('position',position);geo.setAttribute('surface',state)
  const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      ${swell}
      attribute vec3 surface;
      varying vec3 current;
      varying vec2 coord;
      void main(){
        current=surface;
        coord=position.xz;
        float blend=1.-smoothstep(36.,124.,length(coord-cameraPosition.xz));
        float y=waves(coord).x*blend+.066;
        gl_Position=projectionMatrix*viewMatrix*vec4(coord.x,y,coord.y,1.);
      }`,
    fragmentShader:`
      varying vec3 current;
      varying vec2 coord;
      uniform float time,day;
      uniform sampler2D normals;
      void main(){
        float d=max(0.,current.x);
        float speed=abs(current.z);
        float f=current.y*sign(current.z);
        vec3 a=texture2D(normals,coord*.216+time*.027).xyz;
        vec3 b=texture2D(normals,coord*.644-time*.038).xyz;
        float spray=smoothstep(.16,.61,a.z*.69+b.z*.66);
        float spread=.23+speed*(.91+1.45*smoothstep(.53,.92,f));
        float shake=1.42*(a.y-.51)+.47*(b.x-.48);
        float rim=1.-smoothstep(0.,spread,d+shake);
        float shadow=(1.-smoothstep(.06,5.7,d+shake))*.57;
        float foam=rim*(.092+speed*(.6+.41*abs(f)))*(.24+spray*.93);
        float alpha=foam+shadow*(1.-foam);
        vec3 light=vec3(.77,.94,.97)*(.16+.84*day);
        vec3 wash=mix(vec3(.001,.014,.021)*(.35+.65*day),light,foam/max(.001,alpha));
        gl_FragColor=vec4(wash,min(.94,alpha)*(1.-smoothstep(200.,428.,length(coord-cameraPosition.xz))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
  material.forceSinglePass=true
  const ribbon=new T.Mesh(geo,material)
  ribbon.frustumCulled=false;ribbon.layers.set(1);ribbon.renderOrder=2
  scene.add(ribbon)
  const traces=Array.from({length:4},()=>({wake:wake(scene,uniforms,true)}))
  const cache=new WeakMap()
  return (focus,quality,ships,t)=>{
    let count=0,n=0
    const near=Math.min(430,quality.range+117)
    for(const trace of traces)trace.visible=false
    for(const q of ships){
      const range=near+q.depth*.5
      if((q.x-focus.x)**2+(q.z-focus.z)**2>range*range)continue
      if(!cache.has(q))cache.set(q,waterline(q))
      let previous=false
      const speed=clamp(q.speed/10,-1,1)
      for(const row of cache.get(q)){
        if(!row){previous=false;continue}
        const [x,z,dx,dz,f]=row
        for(const d of [-.79,6.2]){
          const u=x+dx*d,v=z+dz*d
          position.setXYZ(n,q.x+u*q.c+v*q.s,0,q.z-u*q.s+v*q.c)
          state.setXYZ(n++,d,f,speed)
        }
        if(previous){
          index.array[count++]=n-4;index.array[count++]=n-2;index.array[count++]=n-1
          index.array[count++]=n-4;index.array[count++]=n-1;index.array[count++]=n-3
        }
        previous=true
      }
      const trace=traces.find(a=>a.ship===q)||(Math.abs(q.speed)>.7&&traces.find(a=>!a.ship))
      if(trace){trace.ship=q;trace.visible=true;trace.wake(q,t)}
    }
    for(const trace of traces)if(trace.ship&&(!trace.visible||Math.abs(trace.ship.speed)<.1&&trace.ship.docked)){
      trace.ship=null;trace.wake(null,t,false)
    }
    ribbon.visible=count>0
    if(!count)return
    for(const attribute of [position,state,index]){
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0,attribute===index?count:n*3)
      attribute.needsUpdate=true
    }
    geo.setDrawRange(0,count)
  }
}

function wake(scene,uniforms,large=false){
  const count=98,cols=7
  const pos=new T.BufferAttribute(new Float32Array(cols*count*3),3).setUsage(T.DynamicDrawUsage)
  const coords=new T.BufferAttribute(new Float32Array(cols*count*3),3).setUsage(T.DynamicDrawUsage)
  const idx=[]
  for(let i=0;i<count-1;i++)for(let j=0;j<cols-1;j++){
    const k=i*cols+j
    idx.push(k,k+1,k+cols,k+cols,k+1,k+cols+1)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(idx);geo.setAttribute('position',pos);geo.setAttribute('churn',coords)
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      ${swell}
      attribute vec3 churn;
      varying vec3 foam;
      varying vec2 coord;
      void main(){
        foam=churn;
        coord=position.xz;
        vec3 world=vec3(coord.x,waves(coord).x*(1.-smoothstep(36.,124.,length(coord-cameraPosition.xz)))+.053,coord.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 foam;
      varying vec2 coord;
      uniform sampler2D normals;
      uniform float time,day;
      void main(){
        vec3 bubble=texture2D(normals,coord*.163+time*.023).rgb;
        vec3 spray=texture2D(normals,coord*.61+time*.036).rgb;
        float u=abs(foam.x+(bubble.y-.5)*.39);
        float trail=1.-smoothstep(.0,.29,abs(u-.73));
        float churn=(1.-smoothstep(.09,.65,u))*2.24*exp(-foam.y*2.16);
        float bits=smoothstep(-.12,.83,.82*spray.z+.44*bubble.z+.48*(bubble.x-.5));
        float opacity=(1.46*trail+churn+.26)*bits*foam.z*(1.-smoothstep(.72,1.,u));
        gl_FragColor=vec4(vec3(.69,.91,.95)*(.21+.79*day),clamp(opacity,0.,.93));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
  mat.forceSinglePass=true
  const stream=new T.Mesh(geo,mat)
  stream.frustumCulled=false;stream.layers.set(1)
  scene.add(stream)
  const samples=[],lifetime=large?7.6:3.55
  let previousShip
  return (p,t,visible=true)=>{
    if(!visible){samples.length=0;stream.visible=false;previousShip=null;return}
    if(previousShip!==p)samples.length=0
    previousShip=p
    const {speed,yaw}=p,prev=samples[0]
    const wading=p.mode==='car'&&p.vehicle.hydro?.wet>.048&&p.vehicle.hydro.y>-1.08
    const moving=(large||p.mode==='boat'||wading)&&Math.abs(speed)>.7
    if(prev&&t<prev.t)samples.length=0
    while(samples.length&&t-samples.at(-1).t>lifetime)samples.pop()
    if(moving&&(!samples.length||samples[0].t!==t)){
      const s=sin(yaw),c=cos(yaw),d=large?(p.ferry?p.dir:Math.sign(speed))*p.depth*.461:Math.sign(speed)*1.22
      const a={x:p.x-s*d,z:p.z-c*d,t,s,c,v:Math.min(1,Math.abs(speed)/9)}
      if(samples.length&&Math.hypot(samples[0].x-a.x,samples[0].z-a.z)>4)samples.length=0
      if(samples.length>1&&Math.hypot(samples[1].x-a.x,samples[1].z-a.z)<(large?1.89:.46))samples[0]=a
      else samples.unshift(a)
      if(samples.length>count)samples.pop()
    }
    stream.visible=samples.length>1
    if(!stream.visible)return
    for(let i=0;i<samples.length;i++){
      const a=samples[i],age=t-a.t,spread=(large?p.width*.53:1.67)+age*(1+a.v*1.13)
      for(let j=0;j<cols;j++){
        const u=j/3-1,x=a.x+a.c*u*spread,z=a.z-a.s*u*spread,k=i*cols+j
        pos.setXYZ(k,x,0,z)
        coords.setXYZ(k,u,age,a.v*(1-age/lifetime)*Math.min(1,(samples.length-i-1)/4))
      }
    }
    pos.needsUpdate=coords.needsUpdate=true
    geo.setDrawRange(0,(samples.length-1)*(cols-1)*6)
  }
}

export function water(scene,world,lighting){
  const shoreMap=world.waterChart=coastline(world)
  const uniforms={...lighting,normals:{value:world.seaTexture=ripples()},sand:{value:shoreMap.map},coast:{value:shoreMap.bounds},
    seabed:{value:texture('scree')},beach:{value:texture('beach')},hull:{value:new T.Vector4()},boatSpeed:{value:0}}
  const reflect=reflection(uniforms,true)
  // Stationary wave phases, densely tessellated in the first few metres.
  const grid=new T.PlaneGeometry(2,2,128,128).rotateX(-PI/2)
  const p=grid.attributes.position
  const spread=u=>24*u+153*u**3+4570*u**13
  for(let i=0;i<p.count;i++)p.setXYZ(i,spread(p.getX(i)),0,spread(p.getZ(i)))
  const ocean=new T.Mesh(grid,new T.ShaderMaterial({uniforms,vertexShader:oceanVertex,fragmentShader:oceanFragment}))
  // Opaque shorelines and buildings reject hidden fragments before the
  // expensive foam, reflection and refraction shader runs.
  ocean.renderOrder=21
  ocean.layers.set(1)
  ocean.frustumCulled=false
  scene.add(ocean)
  const trail=wake(scene,uniforms),hulls=waterlineLight(scene,uniforms)
  const contact=waterContact(scene,uniforms)
  return (renderer,camera,scene,focus,q,frame,game)=>{
    const boat=game.p.mode==='boat'?game.p:game.boats.reduce((a,b)=>
      Math.hypot(a.x-focus.x,a.z-focus.z)<Math.hypot(b.x-focus.x,b.z-focus.z)?a:b)
    uniforms.hull.value.set(boat.x,boat.z,sin(boat.yaw),cos(boat.yaw))
    uniforms.boatSpeed.value=boat.speed
    hulls(focus,q,game.sim.harbour.vessels,game.sim.time)
    trail(game.p,game.sim.time)
    contact(game,q,game.sim.time)
    reflect(renderer,camera,scene,focus,q,frame,game)
  }
}
