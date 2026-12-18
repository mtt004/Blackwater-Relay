import * as T from 'three'
import {height} from './world.js'

// Shared oblique projection. The near plane of the virtual camera coincides
// with the water, wet road or the shop pane rather than the lens.
export function reflectedCamera(mirror,camera,plane,matrix,scratch){
  const {clip,corner,target}=scratch
  const normal=plane.normal,d=plane.distanceToPoint(camera.position)
  if(d<.18)return false
  mirror.position.copy(camera.position).addScaledVector(normal,-2*d)
  camera.getWorldDirection(target).reflect(normal).add(mirror.position)
  mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
  mirror.lookAt(target)
  mirror.updateMatrixWorld()
  mirror.projectionMatrix.copy(camera.projectionMatrix)
  const m=mirror.projectionMatrix.elements
  matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  plane.applyMatrix4(mirror.matrixWorldInverse)
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
  corner.set(Math.sign(clip.x)/m[0],Math.sign(clip.y)/m[5],-1,(1+m[10])/m[14])
  const projected=clip.dot(corner)
  if(projected<.00001)return false
  clip.multiplyScalar(2/projected)
  m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
  return true
}

// Extra visibility channels for the smaller planar textures. A wet road
// mostly shows nearby architecture and lights. The water also sees the
// skyline and port. Both cameras skip the full crowd, grass and effects.
export function reflectable(object,road=true,water=true){
  if(road)object.layers.enable(4)
  if(water)object.layers.enable(5)
  return object
}

// Street and water receivers are on layer 1 so the horizontal mirror
// camera cannot sample its own render target.
export function reflection(uniforms,ocean=false){
  const mirror=new T.PerspectiveCamera(),normal=new T.Vector3(),target=new T.Vector3()
  mirror.layers.enable(2)
  const fullMask=mirror.layers.mask
  const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4()
  const scratch={clip,corner,target}
  const orientation=new T.Quaternion(),eye=new T.Vector3()
  const buffer=new T.WebGLRenderTarget(1,1)
  buffer.texture.name=ocean?'Wave reflection':'Rain reflection'
  uniforms.mirrorMap={value:buffer.texture}
  uniforms.mirrorMatrix={value:new T.Matrix4()}
  uniforms.mirrorLight={value:0}
  let last=-10,x=Infinity,z=Infinity
  return (renderer,camera,scene,p,q,frame,game)=>{
    if(q.economy){
      // The analytic sky reflection and wet specular lobe remain active.
      uniforms.mirrorLight.value=0
      return
    }
    const dShore=game.world.shore(p.x,p.z)
    const strength=ocean
      ?1-T.MathUtils.smoothstep(dShore,q.mirror?72:28,q.mirror?172:66)
      :dShore>3?T.MathUtils.smoothstep(game.wetness,.12,.81):0
    uniforms.mirrorLight.value=strength
    if(!strength){last=-10;return}
    mirror.layers.mask=q.economy?1<<(ocean?5:4):fullMask
    const side=q.mirror?896:q.shadow>=1536?640:q.economy?(ocean?368:272)-(q.tier||0)*32:416
    const width=Math.min(side,renderer.domElement.width)
    const h=Math.max(1,Math.round(width/camera.aspect))
    if(last<frame&&last>=0&&width===buffer.width&&h===buffer.height){
      const delay=frame-last
      const maxAge=q.economy?q.interval+1:Math.max(1,q.interval-1)
      const stationary=eye.distanceToSquared(camera.position)<(q.economy?11.56:2.25)&&
        Math.abs(orientation.dot(camera.quaternion))>(q.economy?.995:.9991)
      // Reserve separate frames for road glints, waves and the sun shadow,
      // but immediately reproject if the user turns or travels far enough.
      if(stationary&&delay<maxAge&&(!q.economy||delay<2||frame%q.interval!==(ocean?1:3)))return
    }
    orientation.copy(camera.quaternion);eye.copy(camera.position)
    buffer.setSize(width,h)
    x=p.x;z=p.z;last=frame
    // Plane tangent to the terrain underneath the player. Oblique clipping
    // rejects foundations and objects on the wrong side of the road surface.
    if(ocean)normal.set(0,1,0)
    else normal.set(height(x-2,z)-height(x+2,z),4,height(x,z-2)-height(x,z+2)).normalize()
    plane.setFromNormalAndCoplanarPoint(normal,target.set(x,ocean?0:height(x,z)+.025,z))
    if(!reflectedCamera(mirror,camera,plane,uniforms.mirrorMatrix.value,scratch)){
      uniforms.mirrorLight.value=0;last=-10;return
    }
    const other=renderer.getRenderTarget(),refresh=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    try{
      renderer.setRenderTarget(buffer)
      renderer.render(scene,mirror)
    }finally{
      renderer.setRenderTarget(other)
      renderer.shadowMap.needsUpdate=refresh
    }
  }
}
