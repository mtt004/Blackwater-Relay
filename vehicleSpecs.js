// The same physical vehicle is used by the traffic controller, tyres,
// body builder, impact solver and lights. Length and width are half extents.
// Body stations: belt line, crown, rear glass foot, two roof pillars, lower
// windscreen edge, half roof width, sill, shoulder rise and quarter-glass cut.
const body=(belt,height,rear,c,d,front,cap,clearance,rise,quarter)=>
  ({belt,height,rear,c,d,front,cap,clearance,rise,quarter})
const road=[3.656,2.322,1.651,1.236,.943,.756]
const close=[3.21,2.18,1.63,1.26,1.025,.848,.693]
const haul=[4.11,2.326,1.515,1.149,.85,.684]
const drive=(front,cg,track,radius,split,torque,kw,drag,final,gears=road,limit=6650,idle=850)=>
  ({front,cg,track,radius,split,torque,kw,drag,final,gears,limit,idle})
function spec(name,bodyType,mass,length,width,base,grip,roll,steer,vmax,shape,trans){
  return {name,bodyType,mass,length,width,base,grip,roll,steer,vmax,shape,trans,
    height:shape.height,power:trans.kw*1000/mass,bodyWidth:width/.975}
}
export const vehicleTypes=[
  spec('Riva 250','saloon',1480,2.23,.975,2.84,9.85,.011,.59,57,
    body(.936,1.453,-1.673,-1.02,.38,1.15,.627,.153,.067,.132),
    drive(.546,.52,1.59,.337,.37,336,189,.64,3.93)),
  spec('Vela S','hatch',1150,2.01,.975,2.56,9.4,.014,.625,55,
    body(.962,1.534,-1.795,-1.369,.407,1.194,.659,.15,.086,.157),
    drive(.608,.51,1.56,.316,1,242,126,.662,4.11)),
  spec('Cima 4','crossover',1920,2.24,.975,2.85,8.9,.019,.55,53,
    body(1.064,1.72,-2.009,-1.709,.58,1.286,.697,.215,.058,.096),
    drive(.564,.699,1.62,.372,.52,394,177,.913,3.93)),
  spec('Levante GT','coupe',1360,2.248,.975,2.86,10.8,.008,.56,68,
    body(.872,1.312,-1.879,-.827,.284,1.223,.624,.133,.093,.205),
    drive(.478,.432,1.62,.346,.12,444,278,.606,3.9)),
  spec('Mira 68','compact',812,1.695,.791,2.086,8.52,.017,.705,39,
    body(.9,1.482,-1.472,-1.012,.365,.877,.719,.162,.094,.16),
    drive(.425,.507,1.359,.281,0,103,54,.645,4.64,[3.65,2.19,1.44,1.036,.858],5950,895)),
  spec('Tenuta D','estate',1675,2.418,.953,2.914,9.64,.013,.585,59,
    body(1.004,1.518,-2.194,-1.81,.453,1.268,.709,.166,.032,.095),
    drive(.586,.571,1.606,.346,.79,402,158,.695,3.41,haul,5070,798)),
  spec('Bracco 4x4','pickup',2270,2.682,1.026,3.338,8.41,.024,.57,47,
    body(1.246,1.945,-.777,-.659,.535,1.288,.772,.269,.018,.129),
    drive(.58,.793,1.729,.416,.31,538,192,1.142,3.97,haul,4860,776)),
  spec('Sirocco R','wedge',1320,2.282,1.006,2.702,11.68,.0068,.501,84,
    body(.848,1.217,-1.52,-.633,.319,1.432,.638,.107,.106,.283),
    drive(.413,.402,1.696,.34,0,624,449,.634,3.56,close,8310,1120)),
  spec('Porter L2','panel',2550,2.829,1.056,3.643,8.05,.026,.586,41,
    body(1.193,2.514,-2.643,-2.548,1.046,1.976,.823,.236,.03,.061),
    drive(.568,.899,1.795,.383,1,434,128,1.538,3.957,haul,4730,772)),
  spec('Roccia Trail','expedition',2058,2.129,.972,2.59,8.13,.029,.626,46,
    body(1.201,1.954,-1.968,-1.899,.632,.997,.807,.281,.027,.092),
    drive(.52,.756,1.64,.402,.5,419,183,1.162,4.46,haul,5770,825)),
  spec('Navetta LX','shuttle',2640,2.727,1.025,3.412,8.61,.021,.598,48,
    body(1.105,2.07,-2.532,-2.381,.963,1.888,.792,.186,.056,.084),
    drive(.549,.783,1.742,.366,0,493,172,1.215,3.802,haul,5110,782)),
  spec('Aurum E','electric',2180,2.549,.988,3.107,10.14,.009,.56,65,
    body(.96,1.44,-2.091,-1.16,.467,1.565,.675,.149,.084,.105),
    drive(.499,.44,1.661,.355,.44,708,364,.504,9.24,[1],17500,0))
]
export const tractorSpec={name:'Orso 185',mass:5230,length:2.55,width:1.395,height:3.57,base:2.66,
  power:3.84,grip:9.4,roll:.019,steer:.765,field:true,vmax:11.86,
  trans:drive(.384,1.07,1.938,.785,.36,683,139,4.58,9.62,[8.91,5.6,3.82,2.65,1.77],2450,760)}
export const vehicleType=seed=>Math.abs(Math.trunc(seed)||0)%vehicleTypes.length
export const profile=c=>c?.kind==='tractor'?tractorSpec:vehicleTypes[c?.kind==='police'?0:vehicleType(c?.seed)]
export const drivetrain=c=>profile(c).trans
export const roughRoad=c=>c.bodyType==='pickup'||c.bodyType==='expedition'
