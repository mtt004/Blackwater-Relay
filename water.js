import {surfaceView,localWater,transmissionPass} from './surfaceView.js'
import {waterContact} from './disturbance.js'
import {swell,waveHeight} from './ocean.js'
export {waveHeight}
import * as T from 'three'
import {canvasMap} from './streets.js'
import {bounds,clamp,random,shore,bareHeight as height} from './world.js'
import {terrainStep} from './terrain.js'
import {texture,baked,coastData} from './assets.js'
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
export function ripples(){
  const saved=baked('waveTile',false,3)
  if(saved){saved.wrapS=saved.wrapT=T.RepeatWrapping;return saved}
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


const bottomShader=`
  uniform sampler2D sand;
  uniform vec4 coast;
  float bedAt(ivec2 p){
    p=clamp(p,ivec2(0),textureSize(sand,0)-1);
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
`
const oceanVertex=`
  ${swell}
  ${localWater}
  ${bottomShader}
  uniform vec2 seaCentre;
  varying vec3 point;
  varying vec4 sea;
  void main(){
    point=position;
    point.xz+=seaCentre;
    float d=length(point.xz-cameraPosition.xz);
    sea=incidentSea(point.xz);
    if(d<142.){
      float h=textureLod(sand,(point.xz-coast.xy)*coast.zw,0.).r;
      if(h<.335)sea=shoaling(sea,-seabedHeight(point.xz));
    }
    sea*=1.-smoothstep(54.,174.,d);
    point.y=sea.x+disturbanceAt(point.xz).x;
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }
`
const oceanFragment=`
  ${skyLight}
  ${localWater}
  ${bottomShader}
  varying vec3 point;
  varying vec4 sea;
  uniform sampler2D normals,seabed,mirrorMap,beach;
  uniform mat4 mirrorMatrix;
  uniform float time,rain,day,mirrorLight,showFoam;
  uniform vec3 sun,horizon,tint;

  uniform sampler2D wetColour,wetDepth;
  uniform mat4 wetMatrix;
  uniform vec3 wetClip;
  // Light crossing an air/water interface (n = 1.333). Reproject the
  // transmitted ray against only the geometry which crosses the sea.
  float viewDistance(vec2 uv){
    float z=texture2D(wetDepth,uv).r;
    return wetClip.x*wetClip.y/(wetClip.y-z*(wetClip.y-wetClip.x));
  }
  vec3 transmission(vec3 scatter,vec3 ray,float distanceToEye,float sunlit){
    if(wetClip.z<.5||distanceToEye>44.)return scatter;
    vec4 start=wetMatrix*vec4(point,1.);
    vec4 shift=wetMatrix*vec4(ray,0.);
    vec2 origin=.5+.5*start.xy/start.w;
    float path=viewDistance(origin)-start.w;
    // The first intersection may be empty at a silhouette. A short probe
    // along the bent ray lets a limb appear just above its apparent depth.
    float toRay=1./max(.42,shift.w);
    float probe=path>.0&&path<3.?min(.8,path*toRay):.19;
    vec4 q=start+shift*probe;
    vec2 uv=.5+.5*q.xy/max(.01,q.w);
    float bent=viewDistance(uv)-start.w;
    if(bent>.0&&bent<4.8)path=bent;
    else uv=origin;
    if(path<=.0||path>4.8||any(greaterThan(abs(uv-.5),vec2(.5))))return scatter;
    vec4 hit=texture2D(wetColour,uv);
    float travel=path*toRay;
    vec3 attenuate=exp(-vec3(2.64,1.59,1.09)*travel);
    vec3 light=hit.rgb*vec3(.73,.91,.967)*sunlit;
    return mix(scatter,light,attenuate*hit.a*(1.-smoothstep(32.,44.,distanceToEye)));
  }
  float sq(float a){return a*a;}
  void main(){
    vec3 eye=cameraPosition-point;
    float d=length(eye);
    vec3 v=eye/max(d,.001);
    vec2 shore=texture2D(sand,(point.xz-coast.xy)*coast.zw).rg;
    float offshore=shore.r*85.-12.;
    // A cut into the terrain must not expose the ocean sheet beneath dry land.
    if(offshore< -8.)discard;
    float column=max(.0,.23*offshore+.085+point.y);
    if(offshore<19.&&d<138.)column=max(.0,point.y-seabedHeight(point.xz));
    vec2 dx=dFdx(point.xz),dz=dFdy(point.xz);
    float footprint=max(length(dx),length(dz));
    vec4 motion=surfaceFlow(point.xz);
    vec2 velocity=motion.yz;
    vec2 drift=vec2(.017,-.011)*time-velocity*.043;
    vec2 broad=texture2D(normals,mat2(.031,.009,-.009,.031)*point.xz+drift*.58).xy;
    vec2 a=texture2D(normals,point.xz/12.3+drift+(broad-.5)*.07).xy;
    vec3 medium=texture2D(normals,mat2(.127,.141,-.141,.127)*point.xz-drift*1.37+a*.036).xyz;
    vec3 detail=texture2D(normals,point.zx/2.34-time*.044+a*.058).xyz;
    vec2 b=medium.xy,c=detail.xy;
    float filterWidth=smoothstep(.027,.23,footprint);
    vec2 chop=broad+a-1.+(b-.5)*.83+(c-.5)*(.51+rain*.59)*(1.-filterWidth);
    float chopScale=(.17+.12*rain)*mix(.42,1.,smoothstep(.07,4.3,column));
    vec4 displaced=disturbanceAt(point.xz);
    vec2 slope=sea.yz+displaced.yz;
    float bubblesAtSurface=clamp(displaced.w*showFoam,0.,1.);
    chopScale*=1.-.51*bubblesAtSurface;
    vec3 n=normalize(vec3(chop.x*chopScale-slope.x,1.,chop.y*chopScale-slope.y));
    float grazing=1.-max(0.,dot(n,v));
    float fresnel=.02037+.97963*pow(grazing,5.);
    vec3 ray=refract(-v,n,1./1.333);
    vec2 refracted=point.xz+ray.xz/max(.25,-ray.y)*min(4.6,column);
    vec3 floorTex=texture2D(seabed,refracted/25.).rgb;
    vec3 body=mix(vec3(.039,.347,.293),vec3(.002,.042,.089),
                  smoothstep(1.,15.3,column+floorTex.g*3.41+a.x*.37));
    float reef=clamp(.43+floorTex.g*4.62+floorTex.r*.85,.36,1.82);
    body*=mix(reef,1.,smoothstep(2.,11.,column));
    body*=vec3(.092,.135,.21)+vec3(.84,.84,.78)*day;
    body=mix(body,horizon*.15,rain*.54);
    vec3 skyRay=reflect(-v,n);
    vec3 reflected=mix(horizon,skyLight(skyRay,smoothstep(.45,1.,day),rain,day,sun),
                       smoothstep(.0,.26,skyRay.y));
    if(mirrorLight>.0){
      vec4 q=mirrorMatrix*vec4(point,1.);
      vec2 uv=.5+.5*q.xy/max(q.w,.001);
      float inside=1.-smoothstep(.4,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
      vec2 ripple=n.xz*vec2(.084,.128)+slope.yx*.036;
      vec3 image=texture2D(mirrorMap,uv+ripple).rgb;
      reflected=mix(reflected,image,inside*mirrorLight);
    }
    // Occlusion is derived from submerged volume, shared by every shape.
    float mooring=max(shore.g,min(1.,motion.x*1.22));
    float occlusion=mooring*.69;
    vec2 projected=point.xz+min(column,1.8)*refract(-sun,n,1./1.333).xz;
    vec2 cx=dFdx(projected),cy=dFdy(projected);
    float lens=abs(cx.x*cy.y-cx.y*cy.x)/max(.0000002,abs(dx.x*dz.y-dx.y*dz.x));
    float focus=clamp(1./(.25+lens)-.8,-.34,1.2);
    float wade=(1.-smoothstep(.16,2.78,column))*(1.-smoothstep(76.,124.,d));
    if(wade>.0){
      vec3 sandColor=textureGrad(beach,refracted/17.,dx/17.,dz/17.).rgb;
      float path=column*(.82+1./max(.43,-ray.y));
      vec3 attenuation=exp(-path*vec3(1.84,.87,.705));
      vec3 shallow=sandColor*vec3(1.68,1.52,1.39)*(.1+day*.84);
      shallow+=tint*focus*.137*smoothstep(.014,.42,column)*(1.-filterWidth);
      body=mix(body,shallow,wade*attenuation);
    }
    body*=1.-occlusion;
    body+=vec3(.075,.226,.24)*max(0.,displaced.x)*(.25+.75*day);
    body*=1.+.67*clamp(displaced.x,-.54,0.);
    body=transmission(body,ray,d,1.-.18*mooring);
    float facet=min(1.,length(displaced.yz)*3.2);
    float facing=smoothstep(-.19,.25,dot(displaced.yz,v.xz));
    float reflection=clamp(.039+.951*fresnel+.176*facet*facing,.0,1.);
    vec3 water=mix(body,reflected*(1.-occlusion*.36),reflection);
    // Light transmitted through a tilted water sheet concentrates on one
    // side of a crest and falls off in its lee.
    float gradient=dot(displaced.yz,sun.xz*1.32+v.xz*.47);
    water*=1.-clamp(gradient,-.43,.47)*(.49+.51*day);
    water+=vec3(.028,.097,.11)*max(0.,displaced.x)*length(velocity);
    // Unresolved surface slopes widen the solar highlight as the ripples
    // fall below a pixel. Preserve the light in the lobe as it broadens.
    float variance=clamp(.00145+.0036*rain+.004*filterWidth+
        .074*(dot(dFdx(n),dFdx(n))+dot(dFdy(n),dFdy(n))),.00145,.024);
    float glint=max(0.,dot(reflect(-sun,n),v));
    float sheen=exp((glint-1.)/variance)*.0091/variance;
    water+=tint*(pow(glint,53.)*.106+sheen)*(1.-occlusion);
    // Depth-limited breaking and uprush. A crest crossing a sloping bed
    // loses energy to white water. Backwash follows the falling free surface.
    float shallows=1.-smoothstep(.31,1.71,column);
    float edgeFade=smoothstep(.001,.042,column+.013*(detail.z-.5));
    float waterDepth=max(.0,column-point.y);
    float surge=max(.0,sea.x+displaced.x);
    float breaking=smoothstep(.52,.96,2.*surge/max(.163,waterDepth+.04));
    float front=smoothstep(-.19,.39,sea.w+length(displaced.yz)*1.4);
    float breaker=breaking*shallows*(.43+.57*front);
    float margin=.045+(.058+.09*rain)*abs(sea.w)+chop.x*.031+surge*.074;
    float wash=(1.-smoothstep(.0,.116,abs(column-margin)))*(.14+.66*front+.27*breaking);
    float microfoam=detail.z*.64+medium.z*.57+.19*(b.x-.5);
    float bubbles=smoothstep(.16,.75,microfoam);
    float cell=smoothstep(.49,.83,microfoam);
    float aerated=bubblesAtSurface*(.43+.56*bubbles+.85*cell)+
      smoothstep(.49,.91,microfoam+bubblesAtSurface*.38)*sqrt(bubblesAtSurface)*.48;
    float foam=showFoam*((breaker*.71+wash*.73)*(.17+.83*bubbles)+aerated)*edgeFade;
    vec3 foamLight=vec3(.81,.939,.964)*(.12+.88*day)*(.72+.28*max(0.,dot(n,sun)));
    water=mix(water,foamLight*(1.-.23*occlusion),clamp(foam,0.,.986));
    water=mix(water,horizon,smoothstep(121.-rain*78.,775.-rain*535.,d));
    gl_FragColor=vec4(water,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function water(scene,world,lighting){
  const shoreMap=world.waterChart=coastline(world)
  const surface=world.surfaceView=surfaceView()
  const uniforms={...surface.uniforms,...lighting,normals:{value:world.seaTexture=ripples()},sand:{value:shoreMap.map},coast:{value:shoreMap.bounds},
    seaCentre:{value:new T.Vector2()},showFoam:{value:1},
    seabed:{value:texture('scree')},beach:{value:texture('beach')}}
  const reflect=reflection(uniforms,true),transmit=transmissionPass(uniforms)
  // Stationary wave phases, densely tessellated in the first few metres.
  const grids=new Map()
  function gridAt(n){
    if(!grids.has(n)){
      const grid=new T.PlaneGeometry(2,2,n,n).rotateX(-PI/2)
      const p=grid.attributes.position
      const spread=u=>8*u+51*u**3+128*u**7+4560*u**19
      for(let i=0;i<p.count;i++)p.setXYZ(i,spread(p.getX(i)),0,spread(p.getZ(i)))
      grids.set(n,grid)
    }
    return grids.get(n)
  }
  const ocean=new T.Mesh(gridAt(72),new T.ShaderMaterial({uniforms,vertexShader:oceanVertex,fragmentShader:oceanFragment}))
  // Opaque shorelines and buildings reject hidden fragments before the
  // expensive foam, reflection and refraction shader runs.
  ocean.renderOrder=21
  ocean.layers.set(1)
  ocean.frustumCulled=false
  scene.add(ocean)
  const contact=waterContact(scene,uniforms)
  return (renderer,camera,scene,focus,q,frame,game)=>{
    uniforms.showFoam.value=surface.showFoam===false?0:1
    uniforms.seaCentre.value.set(Math.round(focus.x*5)*.2,Math.round(focus.z*5)*.2)
    ocean.geometry=gridAt(q.economy?72:q.mirror?182:132)
    surface.update(game.sim.water)
    contact(renderer,game,q,game.sim.time)
    transmit(renderer,camera,scene,q,game)
    reflect(renderer,camera,scene,focus,q,frame,game)
  }
}
