import {makeWorld} from './world.js'
import {roadGrid} from './pavement.js'
import {assembleBlock} from './blockGeometry.js'
import {pack} from './geometryStream.js'
import {terrainTile} from './terrain.js'

const roads=roadGrid(makeWorld())
function build(job){
  if(job.block)return [[0,assembleBlock(job.block,job.lod)]]
  if(job.ground){
    const geo=terrainTile(job.x,job.z)
    // The tile index array belongs to the shared grid, not this transfer.
    geo.setIndex(geo.index.clone())
    geo.computeBoundingSphere()
    return [[0,geo]]
  }
  const work=roads.build(roads.tiles.get(job.tile))
  let result
  do{result=work.next()}while(!result.done)
  return result.value
}
self.onmessage=({data:{key,job}})=>{
  try{
    const {items,transfers}=pack(build(job))
    self.postMessage({key,items},transfers)
  }catch(e){self.postMessage({key,error:e.message})}
}
