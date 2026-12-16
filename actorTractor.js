import {Model,material,instantiate,TAU,sides,chrome,steel,ivory,paint,black,rubber,glass,red,gold,signal} from './actorModel.js'
const {sin,cos,PI}=Math
const enamel=material(0xeee3c5,.29,.34),axle=material(0x353a3d,.59,.38)
const tread=material(0x282827,.92),amber=material(0xea6e05,.29,.18,.32)
const strobe=material(0xffac15,.2,.05,3.82),light=material(0xfff6da,.24,.21,.71)
const colors=[0x457531,0xb33025,0x25668c,0x51813d,0xbc4d21]

// The front and rear tyres have different rolling radii. Build a rounded
// shoulder, inset enamel dish and staggered chevron lugs around each axle.
function wheel(m,s,front){
  const r=front?.64:.932,x=s*(front?.925:1.08),z=front?1.33:-1.33,b=front?.223:.316
  const n=m.far?11:front?22:28
  m.joint((front?'front':'rear')+s,x,r,z)
  const pt=(w,d,a)=>[x+s*b*w,r+r*d*cos(a),z+r*d*sin(a)]
  const ring=(mat,rows)=>m.patch(mat,rows.map(([w,d])=>Array.from({length:n},(_,i)=>pt(w,d,i*TAU/n))),s>0,true)
  ring(rubber,m.far?[[-1,.01],[-1,.9],[-.75,1],[.76,1],[1,.88],[1,.5]]:
    [[-.85,.02],[-.86,.54],[-.993,.63],[-1,.8],[-.88,.911],[-.6,.956],[.64,.956],[.87,.914],[1,.811],[.99,.609],[.89,.544]])
  ring(enamel,m.far?[[1,.53],[1,0]]:[[.84,.53],[1.023,.565],[1.035,.495],[.72,.455],[.7,.33],[.88,.215],[.88,0]])
  if(!m.far){
    ring(tread,[[1,.738],[1.018,.722],[1,.705]])
    ring(axle,[[.893,.216],[.96,.187],[1.08,.156],[1.08,.02]])
    for(let j=0;j<8;j++){
      const a=j*TAU/8
      m.bar(steel,pt(.8,.265,a),pt(.917,.265,a),.022,6)
    }
    for(let j=0;j<n;j++)for(const k of sides){
      const a=(j+k*.106)*TAU/n
      const ridge=(w,d,ang)=>pt(k*w,d,a+ang-w*.154)
      const rows=[[.032,.939],[.02,1.007],[.67,1.004],[.982,.918],[.947,.866]].map(([w,d])=>[ridge(w,d,-.046),ridge(w,d,.046)])
      m.patch(tread,rows,k*s>0)
      for(const side of [0,1]){
        const edge=rows.map(row=>row[side])
        m.face(tread,(k*s>0)===!!side?edge.reverse():edge)
      }
    }
    if(front){
      m.joint('caliper'+s,x,r,z)
      m.bar(axle,[x*.72,r,z],[x*.93,r,z],.148,10)
    }
  }
  m.joint('base')
}

function chassis(m){
  m.box(axle,0,.817,.125,1.03,.635,3.88)
  for(const front of [false,true]){
    const y=front?.64:.932,z=front?1.33:-1.33
    m.bar(axle,[-.94,y,z],[.94,y,z],front?.144:.244,8)
    for(const s of sides)wheel(m,s,front)
  }
  // Tapered bonnet, radiator and cast counterweight.
  const hood=[[.93,.541,2.13],[1.52,.608,2.17],[1.81,.585,2.155],[1.945,.519,2.092],[2.006,.44,1.951]]
  m.loft(paint,hood.map(([y,x,z])=>[[x*.82,y,z],[-x*.82,y,z],[-x,y,z-.14],[-x,y,.031],[x,y,.031],[x,y,z-.14]]))
  m.box(black,0,1.401,2.169,.933,.692,.051)
  m.box(axle,0,.735,2.313,1.16,.437,.414)
  m.box(paint,0,1.689,2.204,.967,.13,.038)
  m.box(black,0,1.898,2.149,.816,.129,.049)
  m.box(gold,0,1.685,2.233,.162,.129,.037)
  m.box(axle,0,1.193,-.976,1.493,.386,2.108)
  for(const s of sides){
    m.box(light,s*.324,1.891,2.18,.16,.09,.072)
    m.box(paint,s*1.039,1.959,-1.33,.789,.156,1.631)
    m.box(black,s*1.065,1.883,-2.079,.676,.153,.22)
    m.box(red,s*1.203,1.91,-2.19,.284,.123,.029)
    if(!m.far){
      m.joint('brake'+s,s*1.203,1.91,-2.211)
      m.box(signal,s*1.203,1.91,-2.211,.263,.11,.024)
      m.joint('base')
      m.box(amber,s*.932,1.914,-2.202,.167,.114,.028)
      m.box(black,s*.61,1.542,1.107,.032,.29,1.525)
      m.box(gold,s*.604,1.75,1.112,.024,.044,1.67)
      for(let i=0;i<14;i++)m.box(axle,s*.63,1.55,.477+.098*i,.016,.272,.03)
      for(let i=0;i<3;i++)m.box(light,s*.608,1.802,1.63-i*.099,.021,.048,.052)
      m.box(black,s*1.054,1.713,-.535,.749,.415,.105)
      for(let i=0;i<3;i++)m.box(steel,s*(.988-i*.071),.476+i*.275,.015,.341,.068,.546)
      for(const k of sides)m.bar(axle,[s*1.075,.433,k*.244],[s*.795,1.376,k*.244],.037)
      // Lower arms and lift cylinders of the rear three-point hitch.
      m.bar(axle,[s*.326,.638,-1.713],[s*.5,.683,-2.526],.059)
      m.bar(steel,[s*.295,1.397,-1.88],[s*.414,.696,-2.288],.04)
      m.bar(axle,[s*.295,1.397,-1.88],[s*.342,1.094,-2.055],.071)
      m.box(gold,s*.501,.678,-2.5,.107,.128,.138)
    }
  }
  if(m.far)return
  m.bar(steel,[0,1.179,-1.894],[0,1.424,-2.389],.047)
  m.bar(gold,[0,.86,-1.929],[0,.86,-2.224],.116,10)
  for(let i=-5;i<=5;i++)m.box(steel,i*.081,1.382,2.198,.017,.49,.015)
  for(let i=-3;i<=3;i++)m.box(black,i*.134,.737,2.529,.017,.408,.018)
  m.oval(axle,[[1.22,.083,.083,.452,-.678],[2.09,.088,.088,.452,-.678],[2.18,.11,.11,.452,-.678],
    [2.859,.105,.105,.452,-.678],[2.921,.066,.066,.452,-.678],[3.23,.063,.063,.452,-.678]],9)
  m.bar(black,[-.678,3.222,.452],[-.678,3.319,.583],.064,9)
}

function cabin(m){
  const panes=m.far?m:(m.windows=new Model(true))
  const corner=(s,k,up)=>[s*(up?.85:.794),up?3.113:1.443,(up?-.904:-.987)+k*(up?.91:1.131)]
  for(const s of sides){
    for(const k of sides)m.bar(black,corner(s,k,false),corner(s,k,true),.067)
    const l=[corner(s,-1,false),corner(s,-1,true),corner(s,1,true),corner(s,1,false)]
    const f=[corner(-1,s,false),corner(1,s,false),corner(1,s,true),corner(-1,s,true)]
    panes.face(glass,s>0?l:l.reverse())
    panes.face(glass,s>0?f:f.reverse())
    if(!m.far){
      m.bar(black,[s*.797,1.46,-.68],[s*.845,3.11,-.788],.031)
      m.bar(steel,[s*.84,2.964,-.14],[s*1.303,2.976,.147],.035)
      m.box(black,s*1.295,2.813,.148,.21,.402,.108)
      m.box(chrome,s*1.295,2.813,.089,.174,.36,.018)
      m.bar(black,[s*.868,2.198,-.428],[s*.868,2.326,-.428],.025)
      m.box(black,s*.679,3.132,-1.968,.289,.176,.11)
      m.box(light,s*.679,3.132,-2.029,.21,.118,.022)
    }
  }
  m.box(axle,0,1.4,-.997,1.622,.131,2.213)
  m.box(black,0,3.09,-.904,1.936,.156,2.092)
  m.box(paint,0,3.213,-.904,1.986,.143,2.127)
  m.box(enamel,0,3.301,-.904,1.75,.082,1.896)
  m.box(black,.694,3.398,-1.45,.185,.137,.186)
  m.oval(amber,[[3.462,.099,.099,-1.45,.694],[3.625,.08,.08,-1.45,.694],[3.659,.051,.051,-1.45,.694]],8)
  if(m.far)return
  m.joint('beacon',.694,3.54,-1.45)
  m.oval(strobe,[[3.47,.108,.108,-1.45,.694],[3.616,.095,.095,-1.45,.694]],9)
  m.joint('base')
  m.box(axle,0,1.628,-1.065,.406,.346,.482)
  m.box(black,0,1.836,-1.064,.597,.139,.638)
  m.box(black,0,2.074,-1.337,.541,.569,.14)
  m.box(black,0,1.938,-.031,.622,.258,.305)
  const hub=[0,2.41,-.554]
  m.bar(black,[0,1.819,-.177],hub,.062,8)
  m.joint('steering',...hub)
  const rim=a=>[.153*cos(a),hub[1]+.146*sin(a),hub[2]+.046*sin(a)]
  for(let i=0;i<14;i++)m.bar(black,rim(TAU*i/14),rim(TAU*(i+1)/14),.016)
  for(const a of [0,PI,-PI*.5])m.bar(black,hub,rim(a),.022)
  m.joint('driver',0,2.61,-1.022)
}

export function tractor(seed,far){
  return instantiate('tractor',far,m=>{chassis(m);cabin(m)},{paint:colors[seed%colors.length]})
}
