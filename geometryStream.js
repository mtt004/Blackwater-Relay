import * as T from 'three'

// Transfer only finished typed arrays. No images, context or scene graph are
// sent to the worker. This also works from a standalone file:// launch.
export function pack(parts){
  const transfers=[]
  const buffer=array=>{transfers.push(array.buffer);return array}
  const items=parts.map(([id,g])=>{
    const sphere=g.boundingSphere
    const attributes=Object.entries(g.attributes).map(([k,a])=>[k,buffer(a.array),a.itemSize,a.normalized])
    return {id,attributes,index:buffer(g.index.array),sphere:sphere&&[...sphere.center,sphere.radius]}
  })
  return {items,transfers}
}
export function unpack(items){
  return items.map(({id,attributes,index,sphere})=>{
    const g=new T.BufferGeometry()
    for(const [name,array,size,normalized] of attributes)
      g.setAttribute(name,new T.BufferAttribute(array,size,normalized))
    g.setIndex(new T.BufferAttribute(index,1))
    if(sphere)g.boundingSphere=new T.Sphere(new T.Vector3(...sphere),sphere[3])
    return [id,g]
  })
}

export class GeometryStream{
  constructor(limit=48*1024*1024){
    this.limit=limit
    this.pending=new Map()
    this.busy=new Set()
    this.ready=new Map()
    this.bytes=this.hits=this.produced=this.evicted=this.errors=0
  }
  budget(economy){
    this.economy=economy
    this.limit=(economy?12:48)*1024*1024
    if(economy){
      this.trim()
      while(this.bytes>this.limit&&this.ready.size){
        const [key,entry]=this.ready.entries().next().value
        this.ready.delete(key)
        this.bytes-=entry.bytes
        this.evicted++
      }
    }
  }
  start(){
    if(this.worker||typeof __WORKER__==='undefined'||typeof Worker==='undefined')return
    let url
    try{
      url=URL.createObjectURL(new Blob([__WORKER__],{type:'text/javascript'}))
      this.worker=new Worker(url,{name:'Lucente scenery'})
      this.worker.onerror=event=>{
        // Local generation takes over. A cancelled worker error must not
        // also reach the window's fatal launch handler.
        event.preventDefault?.()
        this.stop(event.message||'The browser did not allow the scenery worker.')
      }
      this.worker.onmessageerror=()=>this.stop('Unreadable geometry')
      this.worker.onmessage=({data})=>{
        if(data.error){this.stop(data.error);return}
        this.busy.delete(data.key)
        this.produced++
        this.cache(data.key,unpack(data.items))
        this.pump()
      }
    }catch(e){this.stop(e.message)}
    finally{if(url)URL.revokeObjectURL(url)}
  }
  stop(reason){
    if(reason){
      this.errors++
      console.warn('Scenery worker unavailable. Using local mesh construction.',reason)
    }
    this.worker?.terminate()
    this.worker=null
    this.pending.clear()
    this.busy.clear()
  }
  request(key,job,rank){
    if(!this.worker||this.economy&&rank>=1000||this.busy.has(key)||this.ready.has(key))return
    const previous=this.pending.get(key)
    if(!previous||previous.rank>rank)this.pending.set(key,{key,job,rank})
    this.pump()
  }
  pump(){
    if(!this.worker||this.busy.size>=(this.economy?1:2)||!this.pending.size)return
    // Two outstanding jobs keep the thread occupied while letting a new
    // destination jump ahead of speculative requests.
    let next
    for(const e of this.pending.values())if(!next||next.rank>e.rank)next=e
    this.pending.delete(next.key)
    this.busy.add(next.key)
    try{this.worker.postMessage(next)}
    catch(e){this.stop(e.message)}
  }
  trim(){
    for(const [key,e] of this.pending)if(e.rank>=1000)this.pending.delete(key)
  }
  cache(key,parts){
    if(this.ready.has(key))return
    let bytes=128
    for(const [,g] of parts){
      bytes+=g.index.array.byteLength
      for(const k in g.attributes)bytes+=g.attributes[k].array.byteLength
    }
    if(bytes>this.limit)return
    while(this.bytes+bytes>this.limit){
      const [old,data]=this.ready.entries().next().value
      this.ready.delete(old)
      this.bytes-=data.bytes
      this.evicted++
    }
    this.ready.set(key,{parts,bytes})
    this.bytes+=bytes
  }
  take(key){
    this.pending.delete(key)
    const data=this.ready.get(key)
    if(!data)return
    this.ready.delete(key)
    this.bytes-=data.bytes
    this.hits++
    return data.parts
  }
}
export const stream=new GeometryStream()
