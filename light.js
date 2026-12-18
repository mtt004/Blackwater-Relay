import {reflectable} from './reflection.js'
import * as T from 'three'
import {water} from './water.js'
import {clamp} from './world.js'
import {setWindowLight} from './architecture.js'
import {texture,images} from './assets.js'
import {atmosphere} from './weather.js'

const {sin,cos}=Math
const fade=T.MathUtils.smoothstep

// Reflections in polished paint use a filtered lighting probe. Preserve the
// original panorama for sharp shop windows without filtering it at full size.
function cityProbe(){
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const ctx=c.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(images.palermo,0,0,c.width,c.height)
  const probe=new T.CanvasTexture(c,T.EquirectangularReflectionMapping)
  probe.colorSpace=T.SRGBColorSpace
  return probe
}
export function lighting(scene,renderer,world){
  let probe
  renderer.toneMapping=T.ACESFilmicToneMapping
  scene.fog=new T.Fog(0xbed9df,125,310)
  const sun=new T.DirectionalLight(0xffe0b1,2.55)
  const fill=new T.HemisphereLight(0xe7f3ff,0xf9d3af,1.52)
  sun.castShadow=true
  sun.shadow.bias=-.000084;sun.shadow.normalBias=.026
  sun.shadow.radius=1.45
  scene.add(reflectable(fill),reflectable(sun),sun.target)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const direction=new T.Vector3()
  const uniforms={
    sun:{value:direction},tint:{value:new T.Color()},zenith:{value:new T.Color()},
    horizon:{value:scene.fog.color},day:{value:1},sunset:{value:0},rain:{value:0},time:{value:0},
    skyMap:{value:texture('sky')},goldMap:{value:texture('copper')},stormMap:{value:texture('storm')}
  }
  const weather=atmosphere(scene,uniforms)
  const ocean=water(scene,world,uniforms)
  const tmp=new T.Color()
  let lastX=Infinity,lastZ=Infinity,last=-1,lastDay=-1
  return (p,q,time,frame,game,camera)=>{
    // Avoid the floating point cubemap conversion on entry-level hardware.
    // Direct sunlight, hemisphere fill and the analytic sky stay enabled.
    scene.environment=q.economy?null:(probe??=cityProbe())
    const type=q.economy?T.BasicShadowMap:T.PCFShadowMap
    if(renderer.shadowMap.type!==type){renderer.shadowMap.type=type;last=-1}
    const day=clamp(game?.daylight??1,0,1),rain=clamp(game?.wetness??0,0,1)
    const noon=fade(day,.45,1),dawn=fade(day,.01,.45)
    const sunset=dawn*(1-noon)
    const night=1-fade(day,.14,.57)
    const azimuth=2.55+noon*2.47,altitude=.108+.73*noon
    direction.set(sin(azimuth)*cos(altitude),sin(altitude),cos(azimuth)*cos(altitude))
    uniforms.time.value=time
    uniforms.day.value=day
    uniforms.rain.value=rain
    uniforms.sunset.value=sunset
    function palette(target,evening,gold,daylight,overcast){
      target.set(evening).lerp(tmp.set(gold),dawn).lerp(tmp.set(daylight),noon)
      return target.lerp(tmp.set(overcast).multiplyScalar(.17+.83*day),rain)
    }
    palette(uniforms.zenith.value,0x101e40,0x405477,0x2677b4,0x586476)
    palette(scene.fog.color,0x516686,0xecc099,0xbcd3e1,0xa2afb9)
    palette(fill.color,0x9bbcff,0xb4caff,0xc4ddff,0xe2ecff)
    palette(fill.groundColor,0x908898,0xffbf8d,0xe5c592,0xb6b0a7)
    palette(sun.color,0x91bdfa,0xffa359,0xffead0,0xe8efff)
    sun.intensity=(.31+dawn*2.82+noon*1.52)*(1-.92*rain)
    fill.intensity=(.65+day*.56+.26*sunset)*(1+.85*rain)
    scene.environmentIntensity=(.25+day*1.05)*(1-rain*.26)
    renderer.toneMappingExposure=.88+night*.24+rain*.05
    uniforms.tint.value.copy(sun.color).multiplyScalar(dawn*(1-.97*rain))
    setWindowLight(.85*night+.17*rain,day,rain)
    const transport=game?.transport
    const shelter=transport?.shelter||0
    if(shelter){
      // Blend indirect light from the canopy and ceiling fittings with
      // the local sky. Retain weather, exposure and the main shadow map.
      sun.intensity*=1-.94*shelter
      fill.intensity+=(2.47-fill.intensity)*shelter
      fill.color.lerp(tmp.set(0xfff9eb),shelter*.87)
      fill.groundColor.lerp(tmp.set(0xc6cfd1),shelter*.85)
      scene.environmentIntensity*=1-.69*shelter
    }
    const shadow=sun.shadow
    if(q.shadow!==shadow.mapSize.x||q.span!==shadow.camera.right){
      shadow.mapSize.setScalar(q.shadow)
      shadow.map?.dispose()
      shadow.map=null
      Object.assign(shadow.camera,{left:-q.span,right:q.span,bottom:-q.span,top:q.span,near:2,far:517})
      shadow.camera.updateProjectionMatrix()
      last=-1
    }
    if(last<0||frame<=last||frame-last>=q.interval||Math.hypot(lastX-p.x,lastZ-p.z)>6||Math.abs(lastDay-day)>.025){
      const snap=q.span*2/q.shadow
      sun.target.position.set(Math.round(p.x/snap)*snap,p.y,Math.round(p.z/snap)*snap)
      sun.position.copy(sun.target.position).addScaledVector(direction,338)
      renderer.shadowMap.needsUpdate=true
      lastX=p.x;lastZ=p.z;last=frame;lastDay=day
    }
    scene.fog.far=q.range*(1.01-.36*rain)
    scene.fog.near=q.range*(.27-.16*rain)
    weather(q,shelter>.19||p.inside||p.cabin||
      transport?.plane&&transport.airView!==0)
    if(!transport?.enclosed)ocean(renderer,camera,scene,p,q,frame,game)
  }
}
