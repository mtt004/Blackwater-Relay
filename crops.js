import {cellKey} from './islandLife.js'
import * as T from 'three'
import {plant} from './plants.js'
import {landMask,chart,cropRegion} from './landuse.js'
import {height,random} from './world.js'

const {floor,min,max,hypot}=Math
const shades=[0,0xb7a947,0x82a457,0,0xe7bd39,0xc29a50,0x639749,0xffca57]
const lengths=[0,.75,.44,0,1.03,.27,.52,1.12]
const size=12,capacity=9600
// A moving cache of small tiles around the player. Each tile samples the
// planted area from the same field map as the terrain, excluding headlands,
// farm yards and the verges. Batch all visible clumps into one instanced draw.
export function crops(scene,materials,w){
  const mesh=new T.InstancedMesh(plant('crop'),materials.visible,capacity)
  mesh.name='Wheat and meadow'
  mesh.frustumCulled=false;mesh.visible=false;mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const dummy=new T.Object3D(),tone=new T.Color(),cache=new Map()
  const grid=landMask(w).image
  let ctx,lastX=Infinity,lastZ=Infinity,previous=0,revision=-1
  function sample(i,j){
    const tileKey=i*1000+j
    if(cache.has(tileKey))return cache.get(tileKey)
    const rand=random(2395095+13121*i+197*j),x=i*size,z=j*size
    const startX=(x-chart.left)*chart.scale,startZ=(z-chart.top)*chart.scale
    const bins=ctx.getImageData(Math.floor(startX),Math.floor(startZ),9,9).data
    const tile={x,z,n:0,matrix:new Float32Array(16*196),color:new Float32Array(3*196)}
    cache.set(tileKey,tile)
    const heights=new Float32Array(16)
    for(let k=0;k<16;k++)heights[k]=height(x+k%4*4,z+(k>>2)*4)-.102
    for(let row=0;row<14;row++)for(let col=0;col<14;col++){
      const u=(col+rand()*.67)*size/14,v=(row+rand()*.67)*size/14
      const px=floor(u*chart.scale+startX-floor(startX)),py=floor(v*chart.scale+startZ-floor(startZ))
      const offset=4*(px+py*9),kind=Math.round(bins[offset+1]/35)
      if(bins[offset]<34||bins[offset]>40||!lengths[kind])continue
      const ix=floor(u*.25),iz=floor(v*.25)
      const a=u*.25-ix,b=v*.25-iz,key=ix+iz*4
      const y=a+b<1?heights[key]*(1-a-b)+heights[key+1]*a+heights[key+4]*b:
        heights[key+5]*(a+b-1)+heights[key+1]*(1-b)+heights[key+4]*(1-a)
      if(y<3.45)continue
      dummy.position.set(x+u,y,z+v)
      dummy.rotation.set(0,rand()*Math.PI,0)
      dummy.scale.set(1.18,lengths[kind]*(.82+.31*rand()),1.18)
      dummy.updateMatrix()
      dummy.matrix.toArray(tile.matrix,tile.n*16)
      tone.setHex(shades[kind]).multiplyScalar(.78+.39*rand()).toArray(tile.color,tile.n*3)
      tile.n++
    }
    return tile
  }
  scene.add(mesh)
  return(p,range)=>{
    if((lastX-p.x)**2+(lastZ-p.z)**2<3.6**2&&previous===range&&revision===w.cutRevision)return
    revision=w.cutRevision
    lastX=p.x;lastZ=p.z;previous=range
    if(!cropRegion(p.x,p.z)){
      mesh.visible=false
      if(cache.size)cache.clear()
      return
    }
    if(!ctx){
      const canvas=document.createElement('canvas');canvas.width=chart.width;canvas.height=chart.height
      ctx=canvas.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(grid,0,0)
    }
    const radius=min(46,range*.113)
    for(const [key,tile] of cache)if((tile.x+6-p.x)**2+(tile.z+6-p.z)**2>(radius+31)**2)cache.delete(key)
    mesh.count=0
    if(!mesh.instanceColor){
      mesh.setColorAt(0,tone)
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    }
    const N=Math.ceil(radius/size)+1
    for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){
      const u=floor(p.x/size)+i,v=floor(p.z/size)+j
      const dx=u*size+6-p.x,dz=v*size+6-p.z
      if(dx*dx+dz*dz>(radius+5)**2)continue
      const tile=sample(u,v)
      if(!tile.n)continue
      const n=min(tile.n,capacity-mesh.count)
      mesh.instanceMatrix.array.set(tile.matrix.subarray(0,16*n),mesh.count*16)
      mesh.instanceColor.array.set(tile.color.subarray(0,3*n),mesh.count*3)
      if(w.cutRows?.size){
        const values=mesh.instanceMatrix.array
        for(let k=mesh.count*16;k<(mesh.count+n)*16;k+=16){
          if(w.cutRows.has(cellKey(values[k+12],values[k+14])))values[k+5]*=.103
        }
      }
      mesh.count+=n
    }
    mesh.visible=mesh.count>0
    if(mesh.count){
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
      mesh.instanceColor.addUpdateRange(0,mesh.count*3)
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
  }
}
