import * as T from 'three'
import {texture} from './assets.js'

const uniforms={
  square:{value:null},localSky:{value:null},probeCentre:{value:new T.Vector3()},
  surroundings:{value:new T.Vector4()},skyTint:{value:new T.Color()}
}

// A filtered street panorama is available on every preset. At high settings
// replace it close to the player with the street actually around the car.
export function finishShader(shader){
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=`
    uniform sampler2D square;
    uniform samplerCube localSky;
    uniform vec3 probeCentre,skyTint;
    uniform vec4 surroundings;
    vec3 carReflection(vec3 viewPoint,vec3 n){
      vec3 ray=(vec4(reflect(-normalize(viewPoint),n),0.)*viewMatrix).xyz;
      vec3 point=cameraPosition-(vec4(viewPoint,0.)*viewMatrix).xyz;
      vec3 offset=point-probeCentre;
      float nearProbe=surroundings.w*(1.-smoothstep(6.,24.,length(offset)));
      vec2 uv=vec2(atan(ray.z,ray.x)*.15915494+.5,.5+asin(clamp(ray.y,-1.,1.))*.29);
      vec3 photo=textureLod(square,uv,1.1).rgb;
      float daylight=surroundings.x,wet=surroundings.y;
      float height=smoothstep(-.08,.42,ray.y);
      vec3 ground=mix(vec3(.07,.089,.073),vec3(.042,.061,.08),wet);
      vec3 sky=skyTint*mix(vec3(1.34),vec3(.43,.65,.89),height);
      vec3 street=photo*(.17+daylight*2.63)*(1.-wet*.44);
      vec3 light=mix(mix(ground*(.19+daylight),sky,smoothstep(-.03,.15,ray.y)),
                     street,surroundings.z*(1.-smoothstep(.43,.89,ray.y)));
      if(nearProbe>0.){
        vec3 local=textureLod(localSky,ray+offset*.048,1.05).rgb;
        light=mix(light,local*1.14,nearProbe*.93);
      }
      return light;
    }
  `+shader.fragmentShader
}

export function vehicleLight(){
  uniforms.square.value=texture('palermo')
  const tint=new T.Color(),anchor=new T.Vector3()
  let cube,face=0,remaining=0,last=-10
  let previousDay=-1,previousRain=-1
  return (renderer,scene,game,p,q,frame,intro)=>{
    const {daylight:day,wetness:rain}=game
    const sunset=1-T.MathUtils.smoothstep(Math.abs(day-.45),.02,.36)
    const street=game.world.nearest(p.x,p.z)
    const urban=game.p.mode!=='boat'&&street.road&&!street.road.rural&&street.dist<32
    uniforms.skyTint.value.copy(scene.fog.color).lerp(tint.set(0xffba85),sunset*.62*(1-rain))
    uniforms.surroundings.value.set(day,rain,urban?1:0,0)
    if(!q.mirror||intro||(!game.p.vehicle&&!game.sim.cars.some(c=>(c.x-p.x)**2+(c.z-p.z)**2<16**2))){
      if(cube&&!q.mirror){
        cube.renderTarget.dispose()
        uniforms.localSky.value=null
        cube=null
      }
      last=-10
      return
    }
    const size=q.shadow>=3072?256:128
    const update=!cube||cube.renderTarget.width!==size||last<0||frame<=last||
      Math.hypot(p.x-anchor.x,p.z-anchor.z)>12||Math.abs(previousDay-day)>.18||Math.abs(previousRain-rain)>.38
    if(!cube){
      const target=new T.WebGLCubeRenderTarget(size,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
      target.texture.name='Vehicle surroundings'
      cube=new T.CubeCamera(.18,194,target)
      cube.coordinateSystem=renderer.coordinateSystem
      cube.updateCoordinateSystem()
      // Nearby actor meshes sample this probe. Layer 2 keeps them out of
      // their own image. The road and sea are on layer 1.
      cube.layers.enable(1)
      uniforms.localSky.value=target.texture
    }
    if(cube.renderTarget.width!==size)cube.renderTarget.setSize(size,size)
    uniforms.surroundings.value.w=1
    if(update||(!remaining&&(Math.hypot(p.x-anchor.x,p.z-anchor.z)>.46||
      Math.abs(day-previousDay)>.009||Math.abs(rain-previousRain)>.044||frame-last>25))){
      anchor.set(p.x,p.y+1.29,p.z)
      uniforms.probeCentre.value.copy(anchor)
      cube.position.copy(anchor)
      cube.updateMatrixWorld()
      previousDay=day
      previousRain=rain
      remaining=6
      face=0
    }
    if(!remaining)return
    // Snap after fast travel. Otherwise spread the work across frames.
    const n=update?6:q.shadow>=3072?2:1
    const old=renderer.getRenderTarget(),refresh=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    try{
      for(let i=0;i<n&&remaining;i++){
        renderer.setRenderTarget(cube.renderTarget,face)
        renderer.render(scene,cube.children[face++])
        remaining--
      }
      last=frame
    }finally{
      renderer.setRenderTarget(old)
      renderer.shadowMap.needsUpdate=refresh
    }
  }
}
