import {Masonry} from './districtMesh.js'
import {tower} from './kingshaven.js'
import {bridge,embankment} from './bridges.js'
import {ruralModels} from './farmstead.js'
import {portModels} from './freight.js'

const parts={tower,bridge,embankment,...ruralModels,...portModels}
export const partNames=new Map(Object.entries(parts).map(([k,f])=>[f,k]))

export function assembleBlock(lots,lod){
  const m=new Masonry()
  for(const {q,name} of lots)parts[name](m.local(q),q,lod)
  return m.finish()
}
