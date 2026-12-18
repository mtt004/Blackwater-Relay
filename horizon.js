import * as T from 'three'
import {bounds,bareHeight,shore} from './world.js'
import {landMask,groundCover} from './landuse.js'
import {daylight} from './facadeMaterial.js'
import {texture} from './assets.js'

// The near road and terrain tiles end in the fog. A much coarser contour
// mesh extends behind them and the distant silhouette of the skyline. This
// prevents a landless strip appearing between the water and the buildings.
const step=16,size=480,n=size/step
function tile(x,z){
  const g=new T.BufferGeometry(),xyz=[],col=[],indices=[]
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=x+i*step,v=z+j*step,d=shore(u,v)
    const y=bareHeight(u,v,d)
    xyz.push(u,y-.76,v)
    const shade=.83+.09*Math.sin(.02*u+.045*v)+.085*Math.cos(.029*u-.007*v)
    col.push(shade,d<29?1:0,v< -788?1:0)
    if(!j||!i)continue
    const k=j*(n+1)+i
    if(Math.max(xyz[k*3+1],xyz[(k-n-2)*3+1],xyz[(k-1)*3+1],xyz[(k-n-1)*3+1])<-.5)continue
    indices.push(k-n-2,k-1,k-n-1,k-1,k,k-n-1)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
export function horizon(scene,w){
  const material=new T.MeshLambertMaterial({vertexColors:true})
  const uniform={value:230}
  material.onBeforeCompile=shader=>{
    shader.uniforms.landUse={value:landMask(w)}
    shader.uniforms.districtClimate=daylight
    shader.uniforms.distantRock={value:texture('rock')}
    shader.uniforms.horizonEdge=uniform
    shader.vertexShader='varying vec3 distantPoint; uniform float horizonEdge;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        distantPoint=position;
        // Bias under the close terrain and stay just below the shoreline.
        transformed.y-=8.*(1.-smoothstep(horizonEdge*.68,horizonEdge,length(position.xz-cameraPosition.xz)));
      `)
    shader.fragmentShader=`
      varying vec3 distantPoint;
      uniform sampler2D landUse,distantRock;
      uniform vec2 districtClimate;
      ${groundCover}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 pos=distantPoint.xz;
      // Terrain tiles own this footprint, including below-grade openings.
      if(distance(pos,cameraPosition.xz)<62.)discard;
      vec3 r=texture2D(distantRock,pos/79.).rgb;
      vec3 mask=regionData(pos);
      vec3 color=mix(vec3(.106,.149,.048),vec3(.134,.158,.071),vColor.b);
      color=mix(color,fieldColor(floor(mask.g*7.286+.5)),smoothstep(.047,.145,mask.g));
      color=mix(color,vec3(.385,.301,.209),smoothstep(.44,.91,vColor.g));
      color=mix(color,vec3(.264,.241,.212),smoothstep(.17,.7,mask.r));
      diffuseColor.rgb*=color*vColor.r*clamp(.48+3.28*r.g,.52,1.39);
    `).replace('#include <envmap_fragment>','').replace('#include <fog_fragment>',`
      float horizonFog=1.-exp(-vFogDepth*(.00164+.00248*districtClimate.y));
      float endFade=smoothstep(970.,1540.,vFogDepth);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,mix(horizonFog,1.,endFade));
    `)
  }
  const chunks=[]
  for(let x=Math.floor(bounds.left/size)*size;x<bounds.right;x+=size)
    for(let z=Math.floor(bounds.top/size)*size;z<bounds.bottom;z+=size){
      const u=x+size*.5,v=z+size*.5
      if(shore(u,v)>-451)chunks.push({x,z,u,v})
    }
  let lastX=Infinity,lastZ=Infinity,lastRange
  return (p,range)=>{
    if((lastX-p.x)**2+(lastZ-p.z)**2<30**2&&range===lastRange)return
    lastX=p.x;lastZ=p.z;lastRange=range;uniform.value=range
    for(const chunk of chunks){
      const d=(chunk.u-p.x)**2+(chunk.v-p.z)**2
      if(!chunk.mesh&&d<1910**2){
        chunk.mesh=new T.Mesh(tile(chunk.x,chunk.z),material)
        chunk.mesh.matrixAutoUpdate=false
        chunk.mesh.layers.set(1)
        chunk.mesh.renderOrder=13
        scene.add(chunk.mesh)
      }
      if(chunk.mesh)chunk.mesh.visible=d<1902**2
    }
  }
}
