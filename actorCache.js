import * as T from 'three'

// Bake the topology and neutral poses once. Small attribute views point
// directly into one decoded slab. Colours, registrations, damage, poses and
// vehicle control remain per instance in actorModel.
const types={Float32Array,Uint32Array,Uint16Array,Uint8Array}
const align=n=>(n+3)&~3
export function encodeActors(templates){
  let offset=0
  const buffers=[]
  function add(array){
    const range=[array.constructor.name,offset,array.length]
    buffers.push([offset,new Uint8Array(array.buffer,array.byteOffset,array.byteLength)])
    offset+=align(array.byteLength)
    return range
  }
  function pack(geometry){
    if(!geometry)return null
    const attrs=Object.entries(geometry.attributes).map(([name,a])=>[name,add(a.array),a.itemSize,a.normalized])
    const {center,radius}=geometry.boundingSphere
    return {attrs,index:add(geometry.index.array),sphere:[center.x,center.y,center.z,radius]}
  }
  const inventory=[]
  for(const [key,entry] of templates){
    const slots=[...entry.slots].map(([name,list])=>[name,add(new Uint32Array(list))])
    inventory.push([key,entry.bones,slots,pack(entry.geometry),pack(entry.windows)])
  }
  const header=new TextEncoder().encode(JSON.stringify(inventory))
  const start=4+align(header.length)
  const bytes=new Uint8Array(start+offset)
  new DataView(bytes.buffer).setUint32(0,header.length,true)
  bytes.set(header,4)
  for(const [at,data] of buffers)bytes.set(data,at+start)
  return bytes
}

export function decodeActors(bytes){
  const n=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true)
  const inventory=JSON.parse(new TextDecoder().decode(bytes.subarray(4,n+4)))
  const start=bytes.byteOffset+4+align(n)
  const array=([name,at,count])=>new types[name](bytes.buffer,start+at,count)
  function unpack(model){
    if(!model)return
    const g=new T.BufferGeometry()
    for(const [name,data,size,normalize] of model.attrs)
      g.setAttribute(name,new T.BufferAttribute(array(data),size,normalize))
    g.setIndex(new T.BufferAttribute(array(model.index),1))
    g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(model.sphere),model.sphere[3])
    return g
  }
  return inventory.map(([key,bones,ranges,body,glass])=>[key,{
    bones,slots:new Map(ranges.map(([name,data])=>[name,array(data)])),
    geometry:unpack(body),windows:unpack(glass)
  }])
}
