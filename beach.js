import * as T from 'three'

export const parasol=kind=>kind==='coral'||kind==='beach'||kind==='furled'

// A single merged prop includes the canvas, wicker and towels. The pale
// strips double as seams on the linen. Omit the fine trim across the bay.
export function beachSet(kind,far,{box,cyl,shape,wood,iron,light,zinc}){
  const {sin,cos,PI}=Math
  const closed=kind==='furled',blue=kind==='beach'
  const dye=blue?0x187d91:closed?0xf1b449:0xbf4232
  const sand=0xf6ebd1
  cyl(0,1.28,0,.026,.039,2.73,wood,far?5:11)
  cyl(0,.117,0,.081,.091,.37,zinc)
  const pieces=12,step=PI*2/pieces
  const geometry=new T.BufferGeometry()
  const xy=[]
  // The sewn panels sag slightly between ribs, with a scalloped drop hem.
  for(let i=0;i<pieces;i++){
    const arc=far?1:4
    const vertex=(j,k)=>{
      const a=(i+j/arc)*step,t=sin(j/arc*PI)
      const r=closed?[.032,.125,.11,.22+.075*t,.246+.065*t][k]:
        [.036,.51,1.44-.061*t,1.46-.048*t,1.47-.055*t][k]
      const y=closed?[2.65,2.23,1.83,1.13+.053*t,1.03-.043*t][k]:
        [2.68,2.615-.018*t,2.29-.049*t,2.224-.034*t,2.171-.126*t][k]
      return [r*sin(a),y,r*cos(a)]
    }
    xy.length=0
    for(let j=0;j<arc;j++)for(let k=0;k<4;){
      const next=far?(k===0?2:4):k+1
      const a=vertex(j,k),b=vertex(j+1,k),c=vertex(j+1,next),d=vertex(j,next)
      xy.push(...a,...d,...c,...a,...c,...b)
      k=next
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(xy,3))
    geometry.computeVertexNormals()
    shape(geometry.clone(),0,0,0,i%2?light:dye)
    if(!far&&!closed){
      const angle=i*step
      cyl(.71*sin(angle),2.445,.71*cos(angle),.012,.012,1.455,sand,4,1.831,angle)
    }
  }
  cyl(0,2.72,0,.061,.087,.124,iron,8)
  if(closed)cyl(0,1.819,0,.136,.14,.093,light,10)
  else if(!far){
    cyl(0,2.12,0,.067,.049,.152,iron,8)
    cyl(0,.67,0,.249,.231,.057,wood,12)
    cyl(.102,.776,.053,.045,.031,.17,blue?0xe9ad42:0x308793)
  }
  for(const s of [-1,1]){
    const x=s*1.082,z=.56+.21*s*(blue?1:-1)
    const tilt=closed?.07:s<0?.61:.37
    const back=z-.43,h=.342,roll=cos(tilt),rise=sin(tilt)
    const board=(u,y,v,w,t,d,c)=>box(x+u,h+y*roll-v*rise,back+v*roll+y*rise,w,t,d,c,tilt)
    for(const a of [-1,1]){
      box(x+.359*a,h-.048,z+.193,.065,.096,1.314,wood)
      if(!far){
        board(a*.359,-.041,-.414,.061,.071,.914,wood)
        cyl(x+.396*a,h-.048,back,.048,.048,.015,zinc,8,0,0,PI/2)
        for(const k of [-1,1])box(x+.333*a,.126,z+k*.414,.066,.419,.071,wood,-.359*k)
      }
    }
    for(const k of [-1,1])box(x,far?.116:.055,z+k*.444,.694,far?.38:.064,.083,wood)
    box(x,h,z+.21,.683,.081,1.286,sand)
    board(0,0,-.437,.691,.087,.876,light)
    if(far)continue
    for(let i=0;i<4;i++)board(0,-.082,-.115-i*.221,.631,.035,.098,wood)
    board(0,.071,-.687,.611,.094,.247,sand)
    for(const k of [-1,1])board(k*.219,.12,-.69,.038,.007,.244,dye)
    if(s===(blue?-1:1)&&!closed){
      const dye2=blue?0x236c85:0xbf593c
      board(.01,.053,-.239,.497,.017,.474,dye2)
      box(x+.01,.394,z-.017,.497,.017,.83,dye2)
      for(let i=0;i<3;i++)box(x+.01,.404,z+.214+i*.062,.496,.004,.025,light)
      for(let i=0;i<14;i++)box(x-.229+.035*i,.401,z+.409,.014,.004,.066,light)
    }
  }
  if(!far&&!closed){
    if(blue){
      box(.038,.102,.864,.496,.296,.35,0x237991)
      box(.038,.264,.864,.53,.07,.378,light)
      for(let i of [-1,1])box(.038+.259*i,.195,.868,.037,.081,.096,iron)
      box(.038,.307,.87,.299,.016,.066,iron)
    }else{
      // An open paperback on the towel.
      for(const s of [-1,1]){
        box(1.092+s*.067,.424,.261,.136,.029,.204,0x8c4532,0,0,s*.105)
        box(1.092+s*.067,.439,.261,.13,.013,.201,light,0,0,s*.105)
      }
    }
  }
}
