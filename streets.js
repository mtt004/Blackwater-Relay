import * as T from 'three'
import {height,beachLine,pierApproach} from './world.js'
import {terrain} from './terrain.js'
import {horizon} from './horizon.js'
import {surfaces} from './surfaces.js'
import {SurfaceBatch,cellSize as size,roadGrid} from './pavement.js'
import {stream} from './geometryStream.js'

export function canvasMap(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}
export function streets(scene,w){
  const {turf,asphalt,stone,paint,cobble,condition,reflect}=surfaces(w)
  const {tiles,build}=roadGrid(w)
  for(const tile of tiles.values())tile.id='road/'+tile.key
  const cream=new T.Color(0xe3d9c3),pavement=new T.Color(0xd2c3ad)
  const updateTerrain=terrain(scene,turf)
  const updateHorizon=horizon(scene,w)
  const boardwalk=new SurfaceBatch()
  function paving(x,z,u,v,tint){boardwalk.add(x,z,height(x,z)+.014,tint,u,v)}
  for(let x=-476;x<337;x++){
    for(const u of [x,x+1]){
      const z=beachLine(u)
      for(const d of [27.25,33.25])paving(u,z-d,u,d,d===27.25?cream:pavement)
    }
    boardwalk.quad()
  }
  for(const d of w.docks)for(let z=d.z-28;z>(d.x>1400?d.z-133:175);z--){
    const n=w.nearest(d.x,z)
    if(n.road&&n.dist<n.road.width/2+3.6)break
    for(const v of [z,z-1])for(const u of [d.x+2.9,d.x-2.9])
      boardwalk.add(u,v,pierApproach(u,v,d),pavement,u,v)
    boardwalk.quad()
  }
  const promenade=boardwalk.mesh(stone)
  promenade.layers.set(1)
  scene.add(promenade)
  const band=new T.Color(0xb09377)
  for(const site of w.courts){
    const apron=new SurfaceBatch()
    const {curb,from,to,s,c}=site
    const samples=(a,b)=>{
      const row=[a,a+.21,a+.39]
      for(let i=a+1;i<b-.64;i+=1)row.push(i)
      row.push(b-.39,b-.21,b)
      return row
    }
    const cols=samples(-curb,curb),rows=samples(from,to)
    for(let j=1;j<rows.length;j++)for(let i=1;i<cols.length;i++){
      const t=i===2||j===2||i===cols.length-2||j===rows.length-2?band:pavement
      for(const v of [rows[j-1],rows[j]])for(const u of [cols[i-1],cols[i]]){
        const x=site.x+c*u+s*v,z=site.z-s*u+c*v
        const y=w.courtY(site,u,v,x,z)
        const edge=u===-curb||u===curb||v===from||v===to
        apron.add(x,z,y-(edge?.125:0),t,u,v)
      }
      apron.quad()
    }
    const floor=apron.mesh(site.type==='market'?cobble:stone)
    floor.layers.set(1)
    scene.add(floor)
  }
  const materials=[asphalt,stone,paint,turf,cobble]
  function install(tile,parts){
    tile.work=null
    tile.meshes=parts.map(([i,geo])=>{
      const m=new T.Mesh(geo,materials[i])
      m.materialIndex=i
      m.layers.set(1)
      m.matrixAutoUpdate=false
      m.receiveShadow=true
      scene.add(m)
      return m
    })
    return true
  }
  // A complete batch arrives with matching markings and kerbs. Source
  // builds, fast travel and worker failures use the same generator locally.
  function prepare(tile,deadline){
    if(stream.ready.has(tile.id))return install(tile,stream.take(tile.id))
    if(stream.worker&&deadline!==Infinity)return false
    stream.pending.delete(tile.id)
    tile.work??=build(tile)
    do{
      const result=tile.work.next()
      if(result.done)return install(tile,result.value)
    }while(deadline===Infinity||performance.now()<deadline)
    return false
  }
  let lastX=Infinity,lastZ=Infinity,previous,work
  function update(p,range,wet=0,day=1){
    updateTerrain(p,range)
    updateHorizon(p,range)
    condition(wet,day,p)
    if(previous===range&&(p.x-lastX)**2+(p.z-lastZ)**2<2.1**2&&!work)return
    lastX=p.x;lastZ=p.z;previous=range
    const edge=range+size*Math.SQRT1_2+16
    let next=null,nearest=(edge+68)**2
    for(const tile of tiles.values()){
      const d=(tile.x-p.x)**2+(tile.z-p.z)**2
      if(!tile.meshes){
        if(d<edge*edge)prepare(tile,Infinity)
        else if(d<(edge+68)**2){
          stream.request(tile.id,{tile:tile.key},Math.sqrt(d))
          if(d<nearest){next=tile;nearest=d}
        }
        else if(d>(edge+86)**2)tile.work=null
      }else if(d>(edge+86)**2){
        for(const m of tile.meshes){scene.remove(m);m.geometry.dispose()}
        stream.cache(tile.id,tile.meshes.map(m=>[m.materialIndex,m.geometry]))
        tile.meshes=null
      }
      if(tile.meshes)for(const m of tile.meshes){
        const {center,radius}=m.geometry.boundingSphere
        m.visible=(center.x-p.x)**2+(center.z-p.z)**2<(range+radius)**2
      }
    }
    work=!!next
    if(next&&prepare(next,performance.now()+1.08))for(const m of next.meshes)m.visible=false
  }
  update.prime=(p,range,priority)=>{
    const radius=range+size*Math.SQRT1_2+16
    const todo=[]
    for(const tile of tiles.values()){
      if(tile.meshes)continue
      const d=Math.hypot(tile.x-p.x,tile.z-p.z)
      if(d<radius)todo.push({tile,d})
    }
    for(const {tile,d} of todo.sort((a,b)=>a.d-b.d))
      stream.request(tile.id,{tile:tile.key},priority+d)
    updateTerrain.prime(p,range,priority)
  }
  update.leaf=(bridge,leaf)=>{
    const road=w.roads.find(r=>r.bridge===bridge)
    const work=build({roads:[road],leaf})
    let batch
    do batch=work.next();while(!batch.done)
    return batch.value.map(([i,geo])=>{
      const mesh=new T.Mesh(geo,materials[i])
      mesh.layers.set(1)
      mesh.receiveShadow=true
      return mesh
    })
  }
  update.reflect=reflect
  return update
}
