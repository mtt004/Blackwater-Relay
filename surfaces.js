import {nearStation} from './railNetwork.js'
import * as T from 'three'
import {texture} from './assets.js'
import {bounds} from './world.js'
import {reflection} from './reflection.js'
import {streetDecals} from './streetDecals.js'
import {trafficLighting} from './roadLight.js'
import {landMask,groundCover,districtGround} from './landuse.js'

// Keep the pavement's occlusion, streetlamps and shop spill in separate
// channels. Batching them here keeps the number of runtime lights constant.
function streetAtlas(w){
  const {left,right,top,bottom}=bounds
  const canvas=document.createElement('canvas')
  const scale=.5
  canvas.width=(right-left)*scale;canvas.height=(bottom-top)*scale
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.scale(scale,scale)
  ctx.translate(-left,-top)
  ctx.fillStyle='#ff0000'
  ctx.fillRect(left,top,right-left,bottom-top)
  for(const b of [...w.lots,...w.places.filter(a=>a.type!=='site'),...w.pavilions,...w.city,...w.farms,...w.depots,...w.yards]){
    ctx.save()
    ctx.translate(b.x,b.z)
    ctx.rotate(-b.yaw)
    for(const d of [8,6,4.5,3.3,2.3,1.5,.82,.3]){
      ctx.fillStyle=d>2?'#0000000c':'#00000032'
      ctx.fillRect(-b.width/2-d,-b.depth/2-d,b.width+2*d,b.depth+2*d)
    }
    ctx.restore()
  }
  ctx.globalCompositeOperation='lighter'
  function pool(x,z,yaw,width,depth,colour){
    ctx.save()
    ctx.translate(x,z)
    ctx.rotate(-yaw)
    ctx.scale(width,depth)
    const g=ctx.createRadialGradient(0,0,.02,0,0,1)
    g.addColorStop(0,colour);g.addColorStop(.46,colour+'6b');g.addColorStop(1,colour+'00')
    ctx.fillStyle=g
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  for(const b of [...w.lots,...w.city])if(['market','hotel','shop','resort','metro'].includes(b.style)){
    const d=b.depth/2+1
    pool(b.x+b.s*d,b.z+b.c*d,b.yaw,b.width*.64,6.5,'#0000da')
  }
  for(const {x,z,yaw} of w.lamps){
    pool(x+Math.sin(yaw)*2.7,z+Math.cos(yaw)*2.7,yaw,11,9.5,'#00ff00')
  }
  for(const b of w.pavilions)if(b.type!=='baths')
    pool(b.x+b.s*3.5,b.z+b.c*3.5,b.yaw,b.width,6,'#0000ea')
  const map=new T.CanvasTexture(canvas)
  map.flipY=false
  return map
}

const lighting=`
  vec3 localLight=texture2D(streetLight,(worldPoint.xz-vec2(${bounds.left}.,${bounds.top}.))/vec2(${bounds.right-bounds.left}.,${bounds.bottom-bounds.top}.)).rgb;
  float shaded=localLight.r;
  vec3 spill=(localLight.g*vec3(.94,.61,.31)+localLight.b*vec3(.79,.39,.16))*night;
  vec3 vehicles=trafficAt(worldPoint.xz);
`

const stoneColour=`
  vec2 tile=vMapUv;
  vec3 grit=texture2D(repair,worldPoint.xz/24.).rgb;
  vec3 base=texture2D(map,tile).rgb;
  float variation=clamp(grit.r*2.4+.69,.6,1.25);
  diffuseColor.rgb*=base*vColor.rgb*variation*1.69;
  float puddle=smoothstep(.025,.14,grit.g-.08+wet*.07);
`

const tarColour=`
  vec2 tile=vMapUv;
  vec2 street=worldPoint.xz;
  vec3 aggregate=texture2D(map,tile).rgb;
  vec3 coarse=texture2D(repair,street/24.).rgb;
  vec3 seams=texture2D(repair,mat2(.041,.016,-.016,.041)*street).rgb;
  // Break the full-length crack in the fine aggregate where a newer
  // asphalt layer covers it. Use the existing repair samples for both.
  float resurfaced=.15+.59*smoothstep(.06,.157,coarse.g-.27*seams.r);
  aggregate=mix(aggregate,(coarse+seams)*vec3(.37,.381,.329),resurfaced);
  float wheel=abs(abs(abs(roadCoords.x)-2.15)-.78);
  float contact=1.-smoothstep(.04,.56,wheel+seams.r*.23);
  float patina=clamp(2.3*seams.r+coarse.g*3.1+.3,.43,1.48);
  diffuseColor.rgb*=aggregate*vColor.rgb*patina*(1.-.16*contact);
  float puddle=smoothstep(.107,.176,coarse.r*.65+seams.g*.35+wet*.042-.025*contact);
`

// The normal maps store XY in red and green, with the measured material
// roughness in blue. Wet patches flatten the aggregates as water fills them.
const relief=`
  vec3 packNR=texture2D(normalMap,vNormalMapUv).rgb;
  vec2 bump=(packNR.xy*2.-1.)*normalScale;
  float film=wet*(.32+.68*puddle);
  bump*=1.-.91*film;
  vec3 mapN=vec3(bump,sqrt(max(.001,1.-dot(bump,bump))));
  normal=normalize(tbn*mapN);
  roughnessFactor=mix(clamp(packNR.b,.55,.96),.145,film);
  diffuseColor.rgb*=1.-wet*(.23+.28*puddle);
`

const sheen=`
  outgoingLight=outgoingLight*shaded+diffuseColor.rgb*spill*.87;
  outgoingLight+=vehicles*(diffuseColor.rgb*1.56+vec3(.041+.17*film));
  if(mirrorLight>.0){
    vec4 reflected=mirrorMatrix*vec4(worldPoint,1.);
    vec2 uv=.5+.5*reflected.xy/max(.001,reflected.w);
    vec2 edge=abs(uv-.5);
    float visible=1.-smoothstep(.4,.5,max(edge.x,edge.y));
    float glancing=1.-clamp(dot(normalize(vViewPosition),nonPerturbedNormal),0.,1.);
    float weight=(.026+.58*pow(glancing,3.))*mirrorLight*visible*(.22+.78*puddle);
    vec2 wave=(packNR.xy-.5)*vec2(.022,.064);
    vec3 mirror=texture2D(mirrorMap,uv+wave).rgb;
    float glow=dot(spill,vec3(.33));
    outgoingLight=mix(outgoingLight,mirror,weight)+glow*film*vec3(.043,.026,.012);
  }
`

function streetMaterial(uniforms,key,scale,strength){
  const asphalt=key==='tar'
  const map=texture(key),normalMap=texture(key+'NR')
  map.repeat.setScalar(1/scale)
  normalMap.repeat.copy(map.repeat)
  const mat=new T.MeshStandardMaterial({vertexColors:true,map,normalMap,roughness:.86})
  mat.normalScale.setScalar(strength)
  mat.customProgramCacheKey=()=>key
  mat.onBeforeCompile=shader=>{
    trafficLighting(shader)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec3 worldPoint; varying vec2 roadCoords;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n worldPoint=position; roadCoords=uv;')
    if(asphalt)shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv.x+=.062*sin(uv.y*.088)+.017*sin(uv.y*.29);
      vNormalMapUv=vMapUv;`)
    shader.fragmentShader=`
      uniform sampler2D streetLight,repair,mirrorMap;
      uniform mat4 mirrorMatrix;
      uniform float wet,night,mirrorLight;
      uniform vec4 railCut;
      varying vec3 worldPoint;
      varying vec2 roadCoords;
    `+shader.fragmentShader
      .replace('#include <map_fragment>',stairwell+lighting+(asphalt?tarColour:stoneColour))
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',relief)
      .replace('#include <opaque_fragment>',sheen+'\n#include <opaque_fragment>')
  }
  return mat
}

const biome=`
  vec2 world=worldPoint.xz;
  vec3 brush=texture2D(map,world/4.).rgb;
  vec3 detail=texture2D(scree,mat2(.052,-.017,.017,.052)*world).rgb;
  vec3 broad=texture2D(rock,world/89.).rgb;
  vec3 grain=texture2D(beach,world/17.).rgb;
  float salt=smoothstep(.08,.81,vColor.g+detail.g*.5);
  float ground=mix(.73,1.12,vColor.r);
  float mineral=smoothstep(.03,.51,vColor.b+brush.g*.48);
  vec3 field=brush*vec3(.89,1.26,1.08)*clamp(.46+4.7*broad.g,.43,1.43);
  vec3 alpine=mix(detail*vec3(.57,.71,1.68),broad*vec3(.96,1.15,1.61),.51)*clamp(.61+3.1*brush.g,.5,1.38);
  vec3 coast=grain*vec3(3.56,3.25,2.83)*clamp(.82+detail.r*1.7,.73,1.22);
  // Small-scale grains and smooth wet sand below the swash line.
  vec3 fine=texture2D(beach,mat2(.86,.41,-.41,.86)*world).rgb;
  float ridges=sin(world.y*52.+world.x*12.+detail.r*27.+brush.g*3.9);
  float nearSand=1.-smoothstep(4.,23.,length(cameraPosition-worldPoint));
  float grainLight=clamp(.49+fine.g*3.16,.61,1.47);
  coast*=mix(1.,grainLight+ridges*.029,nearSand);
  vec3 soil=mix(mix(field,alpine,min(1.,mineral+.13)),coast,salt)*ground;
  ${districtGround}
  if(vMapUv.x>0.){
    // Shoulders share the terrain's texture coordinates. The first
    // half metre collects dark road grit, then gravel gives way to grass.
    float chalk=dot(grain,vec3(.37,.44,.29))*(.56+detail.r*1.77);
    float exposed=smoothstep(.16,.94,vMapUv.x*(1.28-brush.r*1.98+detail.b));
    vec3 gravel=chalk*mix(vec3(1.18,1.02,.86),vec3(1.01,1.,.91),mineral);
    soil=mix(soil,gravel,exposed)*mix(1.,.44,vMapUv.y);
  }
  diffuseColor.rgb*=soil;
  diffuseColor.rgb*=mix(.54,1.,smoothstep(.36,1.42,worldPoint.y+.32*(detail.r-.1)));
`
const stripe=`
  float flecks=texture2D(roadAggregate,worldPoint.xz/2.).g;
  float wear=texture2D(repair,worldPoint.xz/14.).r;
  float paint=clamp(.19+flecks*2.9+wear*1.5,.11,.97);
  // Stamps use atlas UVs in [0,1]. Lines start beyond the junction at 6 m.
  if(vMapUv.y<2.){
    vec4 stamp=texture2D(map,vMapUv);
    if(stamp.a<.39)discard;
    diffuseColor.rgb*=stamp.rgb*(vMapUv.y<.5 ? .49+.46*paint : paint*.84);
  }else diffuseColor.rgb*=vColor.rgb*paint;
`
const wetPaint=`
  if(mirrorLight>0.){
    vec4 reflected=mirrorMatrix*vec4(worldPoint,1.);
    vec2 uv=.5+.5*reflected.xy/max(.001,reflected.w);
    vec2 edge=abs(uv-.5);
    float visible=1.-smoothstep(.4,.5,max(edge.x,edge.y));
    float skim=1.-abs(normalize(cameraPosition-worldPoint).y);
    float sheen=vMapUv.y<.5 ? .39 : .19;
    vec3 mirror=texture2D(mirrorMap,uv+vec2(0.,(flecks-.1)*.09)).rgb;
    outgoingLight=mix(outgoingLight,mirror,mirrorLight*visible*(.02+sheen*skim*skim));
  }`
const stairwell=`
  vec2 opening=worldPoint.xz-railCut.xy;
  if(abs(dot(opening,railCut.zw))<1.93&&abs(dot(opening,vec2(-railCut.w,railCut.z)))<4.326)discard;
`
function groundMaterial(uniforms,key,colour){
  const mat=new T.MeshLambertMaterial({vertexColors:true,map:key==='paint'?streetDecals():texture(key)})
  mat.customProgramCacheKey=()=>'ground-'+key
  mat.onBeforeCompile=shader=>{
    trafficLighting(shader)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec3 worldPoint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n worldPoint=position;')
    shader.fragmentShader=`
      uniform sampler2D streetLight,repair,beach,rock,scree,roadAggregate;
      uniform sampler2D landUse,slabsGround;
      ${key==='grass'?groundCover:''}
      uniform sampler2D mirrorMap;
      uniform mat4 mirrorMatrix;
      uniform float wet,night,mirrorLight;
      uniform vec4 railCut;
      varying vec3 worldPoint;
    `+shader.fragmentShader
      .replace('#include <map_fragment>',stairwell+lighting+colour)
      .replace('#include <color_fragment>','diffuseColor.rgb*=1.-wet*.24;')
      .replace('#include <fog_fragment>',key==='grass'?`
        float lowMist=smoothstep(fogNear,fogFar,vFogDepth);
        float baseHaze=1.-exp(-vFogDepth*(.00164+.00248*wet));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,max(baseHaze,lowMist*.33));
      `:'#include <fog_fragment>')
      .replace('#include <opaque_fragment>',`
        outgoingLight=outgoingLight*shaded+diffuseColor.rgb*(spill*.71+vehicles*1.19);
        ${key==='paint'?wetPaint:''}
        #include <opaque_fragment>`)
  }
  return mat
}

export function surfaces(w){
  const uniforms={railCut:{value:new T.Vector4(9000,9000,1,0)},wet:{value:0},night:{value:0},streetLight:{value:streetAtlas(w)}}
  uniforms.landUse={value:landMask(w)}
  uniforms.slabsGround={value:texture('slabs')}
  for(const key of ['repair','scree','beach','rock'])uniforms[key]={value:texture(key)}
  const reflect=reflection(uniforms)
  const turf=groundMaterial(uniforms,'grass',biome)
  uniforms.roadAggregate={value:texture('tar')}
  const paint=groundMaterial(uniforms,'paint',stripe)
  Object.assign(paint,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  const asphalt=streetMaterial(uniforms,'tar',4.87,.53)
  const stone=streetMaterial(uniforms,'slabs',2.65,.74)
  const cobble=streetMaterial(uniforms,'cobbles',2.26,1.17)
  function condition(wet,day,p){
    const s=nearStation(p.x,p.z,64)
    if(s&&s.id!=='PLU'){
      const c=Math.cos(s.yaw),t=Math.sin(s.yaw)
      uniforms.railCut.value.set(s.x-2.89*t,s.z-2.89*c,c,-t)
    }else uniforms.railCut.value.set(9000,9000,1,0)
    uniforms.wet.value=wet
    uniforms.night.value=1-T.MathUtils.smoothstep(day,.14,.56)
  }
  return {turf,asphalt,stone,paint,cobble,condition,reflect}
}
