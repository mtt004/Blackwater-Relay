import {stream} from './geometryStream.js'
import * as T from 'three'
import {bank,berths} from './east.js'
import {bareHeight,shore,clamp,bounds} from './world.js'

// A retaining wall has a vertical face. Let the triangulated river bed
// continue *behind* that face. Otherwise one row of four-metre triangles
// creates a launch ramp sticking out into navigable water.
function height(x,z,d){
  if(x>3300&&x<4000&&z>=-84&&z<191){
    for(const b of berths)if(Math.abs(x-b.x)<=b.w+1&&z>=b.head)
      return Math.min(-5.94+Math.max(0,z-b.base)*.24,bareHeight(x,z,d))
  }
  if(x>2320&&x<2890&&z>=-787&&z<=-13&&bank(x,z)<3.01)
    return Math.min(-2.56,bareHeight(x,z,d))
  return bareHeight(x,z,d)
}
export const terrainStep=4
const tileSize=144,step=terrainStep,n=tileSize/step
const edge=n+1,count=edge*edge
// Interpolate on the exact same two triangles as the visible ground.
export function terrainHeight(x,z){
  const u=Math.floor(x/step)*step,v=Math.floor(z/step)*step
  const dx=(x-u)/step,dz=(z-v)/step
  const right=height(u+step,v),down=height(u,v+step)
  return (dx+dz<1?height(u,v)*(1-dx-dz)+right*dx+down*dz:
    height(u+step,v+step)*(dx+dz-1)+right*(1-dz)+down*(1-dx))-.085
}
// Sample the same colour on each side of a seam, independent of load order.
export function groundTint(x,z,c,d=shore(x,z)){
  let hash=Math.imul(Math.floor(x*16),73856093)^Math.imul(Math.floor(z*16),19349663)
  hash=Math.imul(hash^(hash>>>15),0x45d9f3b)
  const field=.46+.22*Math.sin(x/17+z/11)+.2*Math.cos(z/8)+(hash>>>0)*(.12/4294967296)
  const sand=clamp(((z>113?44:20)-d)/17,0,1)
  const ridge=clamp((-z-650)/440,0,1)+.16*Math.sin(z/24+x/41)
  return c.setRGB(field,sand,ridge)
}

const indices=new Uint16Array(n*n*6)
for(let z=0,k=0;z<n;z++)for(let x=0;x<n;x++){
  const i=z*edge+x
  indices.set([i,i+edge,i+1,i+edge,i+edge+1,i+1],k)
  k+=6
}

export function terrainTile(left,top){
  const geo=new T.BufferGeometry(),c=new T.Color()
  const xyz=new Float32Array(count*3),col=new Float32Array(count*3),normal=new Float32Array(count*3)
  const side=edge+2,h=new Float32Array(side*side)
  // Include a one-vertex border for centred derivatives. Neighbours share
  // normals, even if the adjacent terrain has already been unloaded.
  for(let j=-1;j<=edge;j++)for(let i=-1;i<=edge;i++){
    const x=left+i*step,z=top+j*step,d=shore(x,z)
    const y=height(x,z,d)-.085
    h[(j+1)*side+i+1]=y
    if(i<0||i>=edge||j<0||j>=edge)continue
    const a=3*(j*edge+i)
    xyz[a]=x;xyz[a+1]=y;xyz[a+2]=z
    groundTint(x,z,c,d).toArray(col,a)
  }
  for(let j=0;j<edge;j++)for(let i=0;i<edge;i++){
    const k=(j+1)*side+i+1,a=3*(j*edge+i)
    const x=h[k-1]-h[k+1],z=h[k-side]-h[k+side]
    const scale=1/Math.sqrt(x*x+z*z+4*step*step)
    normal[a]=x*scale;normal[a+1]=step*2*scale;normal[a+2]=z*scale
  }
  geo.setIndex(new T.BufferAttribute(indices,1))
  geo.setAttribute('position',new T.BufferAttribute(xyz,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3))
  geo.setAttribute('color',new T.BufferAttribute(col,3))
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2))
  return geo
}

// Load the next tiles behind the fog line. Never expose a hole after travel
// or a change of preset. Keep a narrow margin to avoid churn when turning.
export function terrain(scene,material){
  const tiles=[]
  for(let i=Math.floor(bounds.left/tileSize);i<bounds.right/tileSize;i++)
  for(let j=Math.floor(bounds.top/tileSize);j<bounds.bottom/tileSize;j++){
    const x=i*tileSize,z=j*tileSize
    if(shore(x+tileSize/2,z+tileSize/2)>=-155)tiles.push({x,z,id:'ground/'+x+'/'+z,mesh:null})
  }
  let lastX=Infinity,lastZ=Infinity,lastRange
  const update=(p,range)=>{
    if(lastRange===range&&Math.abs(p.x-lastX)<4&&Math.abs(p.z-lastZ)<4)return
    lastX=p.x;lastZ=p.z;lastRange=range
    const radius=range+tileSize*Math.SQRT1_2+12
    for(const tile of tiles){
      const {x,z}=tile
      const d2=(x+tileSize/2-p.x)**2+(z+tileSize/2-p.z)**2
      if(!tile.mesh&&d2<radius**2){
        const geo=stream.take(tile.id)?.[0][1]||terrainTile(x,z)
        const m=tile.mesh=new T.Mesh(geo,material)
        m.receiveShadow=true
        m.matrixAutoUpdate=false
        scene.add(m)
      }else if(tile.mesh&&d2>(radius+50)**2){
        scene.remove(tile.mesh)
        tile.mesh.geometry.dispose()
        stream.cache(tile.id,[[0,tile.mesh.geometry]])
        tile.mesh=null
      }
      if(tile.mesh)tile.mesh.visible=d2<radius**2
      else if(d2<(radius+54)**2)stream.request(tile.id,{ground:true,x,z},Math.sqrt(d2))
    }
  }
  update.prime=(p,range,priority)=>{
    for(const tile of tiles){
      const {x,z}=tile,d=Math.hypot(x+tileSize/2-p.x,z+tileSize/2-p.z)
      if(!tile.mesh&&d<range+tileSize*.71+14)stream.request(tile.id,{ground:true,x,z},priority+d+54)
    }
  }
  return update
}
