import * as T from 'three'

// Remove the enclosed space from a landmark's original solid shell once,
// including window panels, plinths and trims. All LODs use the same opening.
// The west models are in local metres, the district batches in world space.
export function openings(q){
  const {width,edge,head,floor,y,front,lift,cabEnd,half,lobbyWidth}=q
  const x=width/2,lower=floor-.061,street=front+3.68
  const boxes=[
    [-x-.066,x+.066,y-.052,y+head+.012,-edge-.06,edge+.088],
    [-half-.092,half+.092,lower,floor+3.18,front-.62,street]
  ]
  if(lift){
    // A continuous shaft even through intermediate floor plates.
    boxes.push([-half-.1,half+.1,lower,y+3.22,edge-.17,cabEnd+.1])
  }
  boxes.push([-lobbyWidth-.052,lobbyWidth+.052,lower,floor+(lift?4.36:3.18),lift?cabEnd-.11:edge-.164,front+.057])
  // Views from an elevated gallery are framed by the surviving corner piers.
  if(lift){
    const out=Math.max(q.place.width,q.place.depth)
    boxes.push([-x+.46,x-.46,y+.647,y+head-1.225,-out,-edge+.14],
      [-out,out,y+.647,y+head-1.225,-edge+.56,edge-.56])
  }
  return boxes
}

export function carve(g,q,origin){
  if(!q||g.userData.opening===q.id)return g
  g.userData.opening=q.id
  const positions=g.attributes.position,idx=g.index?.array,n=positions.count
  if(!n)return g
  const cuts=openings(q)
  const attrs=Object.values(g.attributes),tail=attrs.map(()=>[]),points=[[],[],[]]
  const [X,Y,Z]=points
  for(let i=0;i<n;i++){
    if(origin!==undefined){
      X.push(positions.getX(i));Y.push(positions.getY(i)+origin);Z.push(positions.getZ(i))
    }else{
      const x=positions.getX(i)-q.x,z=positions.getZ(i)-q.z
      X.push(q.c*x-q.s*z);Y.push(positions.getY(i));Z.push(q.s*x+q.c*z)
    }
  }
  function intersection(a,b,t){
    if(t<1e-8)return a
    if(t>1-1e-8)return b
    const index=X.length
    for(const v of points)v.push(v[a]+t*(v[b]-v[a]))
    // Work in attribute space too. The texture / paint on the uncut part of
    // each triangle must remain fixed even on diagonal faces and bevels.
    for(let i=0;i<attrs.length;i++){
      const {array,itemSize}=attrs[i],out=tail[i]
      for(let j=0;j<itemSize;j++){
        const s=a<n?array[a*itemSize+j]:out[(a-n)*itemSize+j]
        const e=b<n?array[b*itemSize+j]:out[(b-n)*itemSize+j]
        out.push(s+(e-s)*t)
      }
    }
    return index
  }
  const result=[]
  function difference(a,b,c,start){
    if(a===b||b===c||a===c)return
    for(let ci=start;ci<cuts.length;ci++){
      const cut=cuts[ci]
      if(Math.max(X[a],X[b],X[c])<cut[0]||Math.min(X[a],X[b],X[c])>cut[1]||
         Math.max(Y[a],Y[b],Y[c])<cut[2]||Math.min(Y[a],Y[b],Y[c])>cut[3]||
         Math.max(Z[a],Z[b],Z[c])<cut[4]||Math.min(Z[a],Z[b],Z[c])>cut[5])continue
      let inside=[a,b,c]
      for(let plane=0;plane<6&&inside.length>2;plane++){
        const v=points[plane>>1],sign=plane%2?-1:1,edge=cut[plane]
        const keep=[],outside=[]
        let last=inside[inside.length-1],da=(v[last]-edge)*sign
        for(const at of inside){
          const db=(v[at]-edge)*sign
          if((da<0)!==(db<0)){
            const crossing=intersection(last,at,da/(da-db))
            keep.push(crossing);outside.push(crossing)
          }
          if(db<0)outside.push(at)
          else keep.push(at)
          last=at;da=db
        }
        // Only the inner piece needs testing against the other five planes.
        for(let k=2;k<outside.length;k++)difference(outside[0],outside[k-1],outside[k],ci+1)
        inside=keep
      }
      return
    }
    result.push(a,b,c)
  }
  for(let k=0;k<(idx?idx.length:n);k+=3){
    if(idx)difference(idx[k],idx[k+1],idx[k+2],0)
    else difference(k,k+1,k+2,0)
  }
  if(tail[0].length)Object.keys(g.attributes).forEach((name,i)=>{
    const {array,itemSize,normalized}=attrs[i]
    const data=new array.constructor(array.length+tail[i].length)
    data.set(array);data.set(tail[i],array.length)
    g.setAttribute(name,new T.BufferAttribute(data,itemSize,normalized))
  })
  g.setIndex(result)
  return g
}
