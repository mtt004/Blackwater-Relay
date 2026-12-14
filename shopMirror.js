import * as T from 'three'
import {storeWindow} from './architecture.js'
import {shopReflection} from './facadeMaterial.js'
import {reflectedCamera} from './reflection.js'

// A single high-resolution planar view follows the glass that occupies
// the most foreground. Adjacent bays on the same frontage share the pass.
export function storefronts(world){
  return world.lots.filter(b=>['shop','market','hotel','resort','office','winery'].includes(b.style)).map(b=>{
    const {recess}=storeWindow(b),d=b.depth*.5-recess
    return {x:b.x+b.s*d,z:b.z+b.c*d,c:b.c,s:b.s,half:b.width*.5,y:b.base+1.64}
  })
}
function pick(sites,camera,current,dir){
  camera.getWorldDirection(dir)
  const {x,y,z}=camera.position
  let selected=null,best=.07
  for(const site of sites){
    const dx=x-site.x,dz=z-site.z
    if(Math.abs(dx)>33||Math.abs(dz)>33||Math.abs(site.y-y)>6.2)continue
    const facing=dx*site.s+dz*site.c
    if(facing<.43||facing>18)continue
    // Closest point on the wall to the centre of the view at shop height.
    const angle=-(dir.x*site.s+dir.z*site.c)
    if(angle<-.36)continue
    const u=dx*site.c-dz*site.s
    const ray=facing/Math.max(.32,angle)
    const t=T.MathUtils.clamp(u+ray*(dir.x*site.c-dir.z*site.s),-site.half,site.half)
    const vx=t*site.c-dx,vz=-t*site.s-dz,vy=site.y-y
    const length=Math.hypot(vx,vz,vy)
    const center=(vx*dir.x+vz*dir.z+vy*dir.y)/length
    if(center<.52||length>22)continue
    const score=(center-.42)*(site===current?1.26:1)*9/(length+2)
    if(score>best){selected=site;best=score}
  }
  return selected
}
export function shopMirror(world){
  const sites=storefronts(world),dir=new T.Vector3(),mirror=new T.PerspectiveCamera()
  mirror.layers.enable(1)
  mirror.layers.enable(2)
  const plane=new T.Plane(),point=new T.Vector3()
  const scratch={clip:new T.Vector4(),corner:new T.Vector4(),target:new T.Vector3()}
  const eye=new T.Vector3(),angle=new T.Quaternion()
  const {displayMap,displayPlane,displayMatrix,displayBounds,displayEye}=shopReflection
  let buffer,current,last=-2
  return (renderer,camera,scene,q,frame,intro)=>{
    displayMap.value=null
    displayBounds.value.w=0
    if(intro||!q.mirror){
      current=null
      if(!q.mirror&&buffer){buffer.dispose();buffer=null}
      return
    }
    const site=pick(sites,camera,current,dir)
    if(!site){current=null;return}
    const ultra=q.shadow>=3072
    const width=Math.min(ultra?960:640,renderer.domElement.width)
    const height=Math.round(width/camera.aspect)
    if(!buffer){
      buffer=new T.WebGLRenderTarget(width,height)
      buffer.texture.name='Shop windows'
    }
    // The street-facing normal points at the real camera. Push the
    // clipping plane outside the pane so the receiver cannot paint itself.
    point.set(site.x+.044*site.s,site.y,site.z+.044*site.c)
    plane.normal.set(site.s,0,site.c)
    plane.constant=-plane.normal.dot(point)
    const distance=plane.distanceToPoint(camera.position)
    if(current!==site||frame<=last||frame-last>=(ultra?1:2)||
       width!==buffer.width||height!==buffer.height||eye.distanceToSquared(camera.position)>.033||
       Math.abs(camera.quaternion.dot(angle))<.99994){
      if(!reflectedCamera(mirror,camera,plane,displayMatrix.value,scratch)){
        current=null
        return
      }
      buffer.setSize(width,height)
      const other=renderer.getRenderTarget(),refresh=renderer.shadowMap.needsUpdate
      renderer.shadowMap.needsUpdate=false
      try{
        renderer.setRenderTarget(buffer)
        renderer.render(scene,mirror)
      }finally{
        renderer.setRenderTarget(other)
        renderer.shadowMap.needsUpdate=refresh
      }
      current=site
      last=frame
      eye.copy(camera.position)
      angle.copy(camera.quaternion)
    }
    displayEye.value.copy(camera.position)
    displayMap.value=buffer.texture
    displayPlane.value.set(site.s,site.c,site.x,site.z)
    displayBounds.value.set(site.half,site.y,0,1-T.MathUtils.smoothstep(distance,10,18))
  }
}
