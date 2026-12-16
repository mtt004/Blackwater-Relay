import * as T from 'three'
import {districtArt} from './districtArt.js'
import {daylight} from './facadeMaterial.js'
import {trafficLighting} from './roadLight.js'
import {baked,texture} from './assets.js'

// Modes -1 masonry, -2 metal, -3 glazing, -4 warm luminaires,
// -5 red beacons, -6 matte paint, -7 cool lights. Modes 0..23 are
// panels, 24..89 business signs. Each polygon carries a constant mode.
const surface=`
  float key=floor(vDistrict.x+.5);
  float day=districtClimate.x;
  float rain=districtClimate.y;
  float night=1.-smoothstep(.12,.58,day);
  vec3 worldNormal=normalize(districtNormal);
  vec3 V=normalize(cameraPosition-districtPosition);
  float viewZ=length(cameraPosition-districtPosition);
  vec2 coords=vMapUv;
  vec2 uv=fract(coords);
  vec2 right=worldNormal.xz*vec2(-1.,1.);
  vec2 mortar=vec2(dot(right.yx,districtPosition.xz),districtPosition.y);
  if(abs(worldNormal.y)>.94)mortar=districtPosition.xz;
  vec2 gradientX=dFdx(coords),gradientY=dFdy(coords);
  vec2 dd=abs(gradientX)+abs(gradientY);
  vec2 pixel=clamp(dd*.45,.002,.097);
  float facing=clamp(dot(V,worldNormal),0.,1.);
  float glass=key==-3.?1.:0.;
  float metal=key==-2.?1.:0.;
  vec3 emission=vec3(0.);
  vec3 paint=vec3(1.);
  vec3 grit=texture2D(districtPlaster,mortar*.17).rgb;
  float stain=clamp(.26+grit.g*4.39,.52,1.39);
  float closeup=1.-smoothstep(34.,132.,viewZ);
  float seed=vDistrict.y;
  vec2 cell=floor(coords)+vec2(seed,seed*.415);
  vec3 hash=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
  hash+=dot(hash,hash.yzx+33.33);
  vec2 room=fract((hash.xx+hash.yz)*hash.zy);
  if(key>=0.){
    float panel=key;
    bool fascia=key>=24.;
    if(fascia)panel=12.+floor((key-24.)/11.);
    vec2 origin=vec2(mod(panel,6.),floor(panel/6.));
    vec2 size=vec2(6.,4.);
    vec2 local=clamp(uv,.006,.994);
    vec2 span=vec2(.982);
    if(fascia){
      origin.y+=mod(key-24.,11.)/11.;
      span.y=.0878;
    }
    bool window=key<6.;
    bool retail=key>=6.&&key<12.;
    if(window){
      // Corresponding apertures on the six cladding designs.
      vec3 cut=key<.5?vec3(91.,69.,82.):key<1.5?vec3(110.,69.,83.):
        key<2.5?vec3(41.,44.,77.):key<3.5?vec3(8.,11.,96.):
        key<4.5?vec3(89.,25.,41.):vec3(9.,28.,88.);
      vec2 a=vec2(cut.x,cut.z)/512.+.014,b=vec2(1.-a.x,1.-cut.y/512.-.014);
      vec2 t=smoothstep(a-pixel,a+pixel,uv)*(1.-smoothstep(b-pixel,b+pixel,uv));
      glass=t.x*t.y;
      vec2 panes=vec2(key<1.5?2.:key<2.5?5.:key==4.?2.:3.,key==0.?3.:key==1.||key==4.?2.:key==2.?4.:1.);
      vec2 frames=abs(fract((uv-a)/(b-a)*panes+.5)-.5)/panes;
      vec2 bars=smoothstep(vec2(.003)-pixel,.016+pixel,frames);
      glass*=mix(bars.x*bars.y,.91,smoothstep(.008,.061,dd.x+dd.y));
    }
    if(retail){
      vec2 slope=vec2(-dot(vec3(right.y,0.,right.x),V),-V.y)/max(facing,.13);
      vec2 border=(step(vec2(0.),slope)-uv)/max(abs(slope),vec2(.00001));
      float depth=min(.48,min(abs(border.x),abs(border.y)));
      vec2 back=uv+depth*slope;
      if(depth<.48){
        if(abs(border.x)<abs(border.y))back.x=mix(.22-.43*depth,.78+.43*depth,step(0.,slope.x));
        else back.y=mix(.18-.36*depth,.82+.36*depth,step(0.,slope.y));
      }
      glass=smoothstep(.012,.046,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
      local=mix(local,clamp(back,.009,.991),glass*closeup);
    }
    local.y=1.-local.y;
    vec2 at=(origin+span*local+(vec2(1.,fascia?.090909:1.)-span)*.5)/size;
    at.y=1.-at.y;
    paint=textureGrad(map,at,gradientX*span/size,gradientY*span/size).rgb;
    if(window){
      vec3 lamps=mix(vec3(.92,1.05,1.19),vec3(1.32,.81,.43),smoothstep(.22,.6,room.x));
      float lit=smoothstep(.45,.59,room.y);
      float interior=clamp((paint.r+paint.g)*1.92+.18,.15,.85);
      float blind=1.-.53*step(.68,room.x)*smoothstep(room.y-.012,room.y+.012,uv.y);
      // Bands of light sit behind the mullions and disappear below a pixel.
      float ceiling=1.-smoothstep(.022,.044,abs(uv.y-.755-V.y*.17));
      emission=lamps*lit*glass*blind*(.12+.88*night+rain*.1)*(interior+.48*ceiling*closeup);
      paint*=mix(1.,(.63+.66*room.x)*blind,glass);
    }else if(retail)emission=paint*vec3(1.62,1.36,.91)*(.48+1.17*night);
    else if(fascia||key==20.)emission=paint*(.11+night*1.29);
    else if(key>21.)metal=.4;
  }else if(key==-8.){
    emission=vColor.rgb*(1.08+night*1.23);
  }else if(key==-4.||key==-5.||key==-7.){
    emission=(key==-4.?vec3(1.,.68,.3):key==-5.?vec3(1.,.022,.006):vec3(.68,.86,1.))*
      (.28+night*2.94);
  }
  float weathering=key==-6.?0.:metal>.5?.18:key<0.?.53:.21;
  float wear=mix(1.,stain,weathering*(1.-glass));
  float foot=mix(.57,1.,smoothstep(.015,1.54,vDistrict.z+grit.g-.12));
  diffuseColor.rgb*=paint*wear*foot*(1.-rain*.15);
`
const sheen=`
  if(glass+metal>0.){
    vec3 ref=reflect(-V,worldNormal);
    float fresnel=pow(1.-facing,4.);
    vec2 uvSky=vec2(atan(ref.z,ref.x)*.15915494+.5,.496+asin(clamp(ref.y,-1.,1.))*.263);
    uvSky+=(grit.rg-.2)*(.009+rain*.024);
    vec3 city=textureLod(districtProbe,uvSky,mix(1.5,3.,metal)).rgb;
    float skyline=smoothstep(.1,.73,ref.y);
    city=mix(city,vec3(.158,.414,.69)*(1.16-.43*ref.y),skyline*.6);
    vec3 tint=mix(vec3(.36,.52,.89),vec3(.82,1.,1.14),day);
    city*=tint*(.15+1.24*day)*(1.-.39*rain);
    city*=mix(vec3(1.),vColor.rgb,.42);
    if(glass>0.){
      float strength=key>=6.?.33:key==3.||key==5.?.9:.66;
      outgoingLight=mix(outgoingLight,outgoingLight*.57+city*(strength+.62*fresnel),glass);
    }
    outgoingLight+=metal*city*(.21+.62*fresnel);
    #if NUM_DIR_LIGHTS > 0
      vec3 light=directionalLights[0].direction;
      float glint=pow(max(0.,dot(normal,normalize(light+normalize(vViewPosition)))),mix(144.,31.,metal));
      outgoingLight+=glint*(glass*.52+metal*.21)*directionalLights[0].color;
    #endif
  }
  if(vDistrict.z<4.&&viewZ<90.)
    outgoingLight+=trafficAt(districtPosition.xz)*(.06+diffuseColor.rgb)*closeup;
  outgoingLight+=emission;
  #include <opaque_fragment>
`
export const skylineFog=`
  #ifdef USE_FOG
    float high=.61+.39*smoothstep(-2.,86.,districtPosition.y);
    float sight=clamp(fogFar/240.,.76,1.17);
    float aerial=1.-exp(-max(0.,vFogDepth-44.)*(.00132+.00169*districtClimate.y));
    float coast=smoothstep(fogNear,fogFar*1.3,vFogDepth);
    float fogAmount=mix(max(aerial,coast*.78),aerial,high);
    fogAmount=mix(fogAmount,1.,smoothstep(995.*sight,1550.*sight,vFogDepth));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogAmount);
  #endif
`
export function districtFinish(){
  const map=baked('district',true,2)||new T.CanvasTexture(districtArt())
  map.colorSpace=T.SRGBColorSpace
  const material=new T.MeshLambertMaterial({vertexColors:true,map})
  material.onBeforeCompile=shader=>{
    trafficLighting(shader)
    Object.assign(shader.uniforms,{
      districtPlaster:{value:texture('stucco')},districtProbe:{value:texture('palermo')},
      districtClimate:daylight
    })
    const varying='varying vec3 districtNormal,districtPosition,vDistrict;\n'
    shader.vertexShader=varying+'attribute vec3 panel;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
       districtPosition=(modelMatrix*vec4(transformed,1.)).xyz;
       districtNormal=mat3(modelMatrix)*normal;
       vDistrict=panel;`)
    shader.fragmentShader=varying+`
      uniform vec2 districtClimate;
      uniform sampler2D districtPlaster,districtProbe;
    `+shader.fragmentShader.replace('#include <map_fragment>',surface)
      .replace('#include <envmap_fragment>','')
      .replace('#include <opaque_fragment>',sheen)
      .replace('#include <fog_fragment>',skylineFog)
  }
  return material
}
