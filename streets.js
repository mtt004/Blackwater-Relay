import * as T from 'three'
import {height,beachLine,pierApproach} from './world.js'
import {terrain,groundTint} from './terrain.js'
import {surfaces} from './surfaces.js'
import {placeDecals} from './streetDecals.js'
import {walkEdges,kerbDrop,roadSection,alongWalk,stopLine} from './junctions.js'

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
class SurfaceBatch{
  constructor(){this.pos=[];this.uv=[];this.color=[];this.index=[]}
  add(x,z,y,c,u=x/6,v=z/6){
    this.pos.push(x,y,z)
    this.uv.push(u,v)
    this.color.push(c.r,c.g,c.b)
  }
  quad(i=this.pos.length/3-4,k=2){this.index.push(i,i+k,i+1,i+k,i+k+1,i+1)}
  mesh(mat){
    const g=new T.BufferGeometry()
    for(const [name,arr,n] of [['position',this.pos,3],['color',this.color,3],['uv',this.uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(arr,n))
    g.setIndex(this.index)
    g.computeVertexNormals()
    const m=new T.Mesh(g,mat)
    m.receiveShadow=true
    m.matrixAutoUpdate=false
    return m
  }
}
export function streets(scene,w){
  const {turf,asphalt,stone,paint,cobble,condition,reflect}=surfaces(w)
  const tiles=new Map()
  const ground=new T.Color()
  const updateTerrain=terrain(scene,turf)
  const colors=[0xdee6ef,0xd1d8e6,0xc9d4dc].map(v=>new T.Color(v))
  const roadEdge=new T.Color(0x545458),white=new T.Color(0xf9f2d9),cream=new T.Color(0xe3d9c3)
  const curb=new T.Color(0xfaf1dc),shade=new T.Color(0x8b8478),gold=new T.Color(0xffcc60)
  const pavement=new T.Color(0xd2c3ad)
  const ends=w.walks
  const pavingBands=[[.01,.147,shade,curb],[.147,.147,curb,curb],[.14,.14,cream,pavement],
    [.14,.04,pavement,shade],[.04,-.16,shade,shade]]
  // Index centreline segments only. Build the visible lanes, pavement and
  // paint together on demand, including curved roads crossing a cell edge.
  const size=146
  for(const r of w.roads){
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i]
      for(let u=Math.floor(Math.min(a.x,b.x)/size);u<=Math.floor(Math.max(a.x,b.x)/size);u++)
      for(let v=Math.floor(Math.min(a.z,b.z)/size);v<=Math.floor(Math.max(a.z,b.z)/size);v++){
        const key=u*100+v
        if(!tiles.has(key))tiles.set(key,{key,x:(u+.5)*size,z:(v+.5)*size,roads:new Set(),meshes:null})
        tiles.get(key).roads.add(r)
      }
    }
  }
  function drawRoad(r,tile,batches){
    const {width,length}=r,h=width/2
    const first=r.crossings[0],last=length-r.crossings[1]
    const base=0,path=r.rural?3:['old','market','winery'].includes(r.style)?4:1,lines=2
    const sections=new Map()
    function at(d){
      if(sections.has(d))return sections.get(d)
      const sample=roadSection(r,d)
      const owner=d<0?r.points[0]:d>length?r.points.at(-1):sample
      sample.key=Math.floor(owner.x/size)*100+Math.floor(owner.z/size)
      sections.set(d,sample)
      return sample
    }
    function strip(layer,start,end,l,r,y1,y2,col,col2=col,step=2,stamp,trim){
      for(let a=start;a<end;){
        let b=Math.min(end,a+step)
        if(trim&&(Math.abs(a-first)<4.3||Math.abs(a-last)<4.3))b=Math.min(end,a+.47)
        const begin=at(a)
        if((trim?at(trim(a,0)):begin).key!==tile.key){a=b;continue}
        // Keep shoulders and paint out of the adjoining lane at oblique forks.
        if(!trim&&layer!==base&&(a<42||b>length-42)){
          const mid=at((a+b)/2),offset=(l+r)/2
          const near=w.nearest(mid.x+mid.c*offset,mid.z-mid.s*offset)
          if(near.road&&near.road.id!==rId&&near.dist<near.road.width/2+.28){a=b;continue}
        }
        const batch=batches[layer]
        for(const row of [begin,at(b)])for(const side of [0,1]){
          const p=trim?at(trim(row.d,side)):row
          const offset=side?r:l,x=p.x+p.c*offset,z=p.z-p.s*offset
          const lift=side?y2:y1
          const y=height(x,z)+lift-(trim&&lift>.1?kerbDrop(road,p.d,Math.abs(offset)-h):0)
          if(layer===3){
            const margin=Math.abs(offset)-h
            batch.add(x,z,y,groundTint(x,z,ground),1-margin/3.2,Math.max(0,1-margin/.48))
          }else if(stamp!==undefined){
            const v=(p.d-start)/(end-start)
            batch.add(x,z,y,col,((stamp%2)+(l>0?side:1-side))*.5,((stamp>>1)+(l>0?v:1-v))*.5)
          }else batch.add(x,z,y,side?col2:col,offset,layer===base?p.d+13.37*rId:p.d)
        }
        batch.quad()
        a=b
      }
    }
    const rId=r.id,tint=colors[r.id%3],road=r
    for(let i=-2;i<2;i++)strip(base,0,length,h*i*.5,h*(i+1)*.5,.004,.004,tint)
    for(let s of [-1,1]){
      if(r.rural){
        const walk=(a,b,y1,y2)=>s===1?
          strip(path,8.1,length-8.1,h+a,h+b,y1,y2):strip(path,8.1,length-8.1,-h-b,-h-a,y2,y1)
        walk(0,.48,.004,-.01)
        walk(.48,3.2,-.01,-.09)
        if(r.style==='track')for(let i=10;i<length-12;i+=4)
          strip(lines,i,i+2,s*h-.36,s*h+.36,.037,.037,new T.Color(0xe25136))
      }else{
        const start=ends.get(r).start[s],end=ends.get(r).end[s]
        for(const [i,[y1,y2,c1,c2]] of pavingBands.entries()){
          const a=h+walkEdges[i],b=h+walkEdges[i+1]
          const trim=(d,side)=>alongWalk(d,i+(s>0?side:1-side),start,end,length)
          if(s>0)strip(path,start.min,length-end.min,a,b,y1,y2,c1,c2,2,undefined,trim)
          else strip(path,start.min,length-end.min,-b,-a,y2,y1,c2,c1,2,undefined,trim)
        }
        // Close the small uncovered road wedge on the outside of a bend.
        for(const [d,cut,dir] of [[0,start.cuts[0],1],[length,end.cuts[0],-1]]){
          if(cut>=0||at(d).key!==tile.key)continue
          const batch=batches[base],i=batch.pos.length/3
          for(const [row,u] of [[d,0],[d,h*s],[d+cut*dir,h*s]]){
            const p=at(row),x=p.x+p.c*u,z=p.z-p.s*u
            batch.add(x,z,height(x,z)-.009,tint,u,row+13.37*rId)
          }
          if(dir*s>0)batch.index.push(i,i+1,i+2)
          else batch.index.push(i,i+2,i+1)
        }
      }
      const mark=(a,b,u,v,col)=>strip(lines,a,b,s>0?u:-v,s>0?v:-u,.026,.026,col)
      mark(first+2,last-2,h-.42,h-.29,r.style==='shop'?gold:white)
      mark(first+2,last-2,h-.28,h-.02,roadEdge)
      if(width>=12&&!r.rural)for(let a=first+6;a<last-6;a+=6)mark(a,a+1,3.79,3.92,cream)
      const stop=s<0?length-stopLine(r,s):stopLine(r,s)
      mark(stop-.18,stop+.18,.1,h-.5,white)
    }
    if(r.style==='pass'){
      strip(lines,9,length-9,-.19,-.06,.028,.028,cream)
      strip(lines,9,length-9,.06,.19,.028,.028,cream)
    }else for(let d=first+2.72;d<last-3;d+=5.8)strip(lines,d,Math.min(d+2.6,last-2.3),-.085,.085,.028,.028,white)
    if(!r.rural)for(const d of [first,last])for(let l=-h+.6;l<h-.65;l+=.85)
      strip(lines,d-1.02,d+1.02,l,l+.43,.029,.029,white)
    placeDecals(r,(id,d,u,w,len)=>{
      if(d-len/2<first+2.65||d+len/2>last-2.65)return
      strip(lines,d-len/2,d+len/2,u-w/2,u+w/2,.041,.041,white,white,1.5,id)
    })
  }
  const boardwalk=new SurfaceBatch()
  function paving(x,z,u,v,tint){boardwalk.add(x,z,height(x,z)+.014,tint,u,v)}
  for(let x=-476;x<337;x++){
    for(const u of [x,x+1]){
      const z=beachLine(u)
      for(const d of [27.25,33.25])paving(u,z-d,u,d,d===27.25?cream:pavement)
    }
    boardwalk.quad()
  }
  for(const d of w.docks)for(let z=d.z-28;z>175;z--){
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
  function load(tile){
    const batches=materials.map(()=>new SurfaceBatch())
    for(const r of tile.roads)drawRoad(r,tile,batches)
    tile.meshes=[]
    batches.forEach((b,i)=>{
      if(!b.pos.length)return
      const m=b.mesh(materials[i])
      m.layers.set(1)
      m.geometry.computeBoundingSphere()
      tile.meshes.push(m)
      scene.add(m)
    })
  }
  function update(p,range,wet=0,day=1){
    updateTerrain(p,range)
    condition(wet,day)
    const edge=range+size*Math.SQRT1_2+16
    let next=null,nearest=(edge+39)**2
    for(const tile of tiles.values()){
      const d=(tile.x-p.x)**2+(tile.z-p.z)**2
      if(!tile.meshes){
        if(d<edge*edge)load(tile)
        else if(d<nearest){next=tile;nearest=d}
      }else if(d>(edge+86)**2){
        for(const m of tile.meshes){scene.remove(m);m.geometry.dispose()}
        tile.meshes=null
      }
      if(tile.meshes)for(const m of tile.meshes){
        const {center,radius}=m.geometry.boundingSphere
        m.visible=(center.x-p.x)**2+(center.z-p.z)**2<(range+radius)**2
      }
    }
    // Prepare one approaching tile per frame outside the visible radius.
    if(next){
      load(next)
      for(const m of next.meshes)m.visible=false
    }
  }
  update.reflect=reflect
  return update
}
