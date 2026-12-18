// The northern peninsulas continue the folds of the Falco ridge and the
// chalk downland. In metres, positive distance is dry land. Roads, terrain,
// map, bathymetry, shallow-water cells and flight clearance share this survey.
const {sin,cos,min,max,abs,sqrt,exp}=Math
const blend=(x,y,t)=>x+(y-x)*t
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t)
function join(a,b,k){
  const w=max(0,k-abs(a-b))
  return max(a,b)+w*w/(4*k)
}
function spur(x,z,a,b,skew=0){
  const u=(x+skew*z)/a,v=z/b
  const r=sqrt(u*u+v*v)
  return (1-r)*min(a,b)
}
function rock(x,z){
  return 12.8*sin(x*.026+z*.014)+7.1*sin(x*.044-z*.039)+
    3.29*cos(.093*x+.063*z)+1.41*sin(.155*z-.178*x)
}
export function coastalDistance(x,z,main){
  if(z< -1050&&x<4040&&x> -1510&&main<210){
    // A long back-barrier inlet opens westward below the runway. Its narrow
    // eastern end is crossed by the Airport Express viaduct.
    let d=spur(x-348,z+2308,1222,426,.21)
    if(x<2620){
      const hook=join(spur(x+544,z+2364,499,352,.49),spur(x+927,z+2226,224,163,.27),147)
      const point=join(spur(x-82,z+2602,463,252,-.62),spur(x-728,z+2657,263,342,.47),132)
      d=join(join(d,hook,217),point,196)
      d=join(d,spur(x-367,z+2046,481,225,.32),97)
      d=join(d,spur(x-1127,z+2473,479,281,-.56),199)
      d=join(d,spur(x-1260,z+1711,628,808,.38),212)
      d=join(d,spur(x-1192,z+1384,626,444,-.13),153)
      // Small eroded sea stacks off the basalt promontory.
      if(x< -746){
        d=max(d,spur(x+1201,z+2374,75,117,-.27),spur(x+1081,z+2540,52,39))
      }
    }
    if(x>901){
      d=join(d,spur(x-1633,z+2058,437,427,.11),227)
      d=join(d,spur(x-2029,z+1931,429,408,-.46),179)
      d=join(d,spur(x-2646,z+1816,463,311,.17),124)
      d=join(d,spur(x-2954,z+1891,365,439,-.55),140)
      d=join(d,spur(x-3382,z+1784,337,384,-.61),149)
    }
    d=-join(-d,spur(x+461,z+1882,211,197,-.64),52)
    d=-join(-d,spur(x-373,z+2866,136,254,.45),73)
    const weather=rock(x,z)+11.4*sin(x*.013+z*.008)
    d+=weather*ease((109-abs(d))/114)
    main=join(main,min(d,206),98)
  }
  if(x>3290&&z<150&&main<210){
    // A low eastern spit, with a higher, wooded hinterland. The old dock
    // basins, quays and southern breakwater retain their original frontage.
    let d=join(spur(x-4341,z+976,374,885,.062),spur(x-4493,z+1526,279,367,.42),185)
    d=join(d,spur(x-4176,z+1432,414,438,.58),205)
    d=join(d,spur(x-4304,z+449,422,295,-.44),117)
    d=join(d,spur(x-4641,z+681,204,308,.39),129)
    d=join(d,spur(x-3835,z+1688,266,281,.73),161)
    d=-join(-d,spur(x-4836,z+1141,209,195,.47),76)
    d+=rock(z,-x)*ease((83-abs(d))/87)
    main=join(main,min(d,206),82)
  }
  return main
}
function hummock(x,z,w,d){
  return exp(-((x/w)**2+(z/d)**2))
}
function roll(x,z){
  return sin(x/162+z/80)*4.16+sin(x/81-z/136)*3.51+cos(x/38+z/57)*1.35+
    sin(x/22+z/36)*cos(z/25-x/64)*.87
}
const grade=(u,v,s,low,high)=>{
  const dx=max(0,abs(u)-s),dz=max(0,low-v,v-high)
  return sqrt(dx*dx+dz*dz)
}
function lowland(base,d,u,v,y,r,hall,half,taxi,end){
  // The level strip includes runway shoulders, parallel taxiway and apron.
  // Beyond these earthworks contours resume gradually, with unobstructed
  // climb paths across the lower fields at either end of the runway.
  const distance=min(grade(u,v,r+34,-46,taxi+31),grade(u-hall,v,half+119,taxi-10,end))
  const slope=ease(distance/285)
  const approach=ease((abs(u)-r+58)/138)*ease((357-abs(v))/291)
  const ceiling=y+.016*max(0,abs(u)-r)+.012*abs(v)
  const land=blend(base,min(base,ceiling),approach)
  return blend(y*ease(d/25),land,slope)
}
export function coastalElevation(x,z,d,base){
  if(z< -1200&&x<2310){
    const t=ease((-z-1248)/596)*ease((1890-x)/493)
    // Broad saddle above the old mountain road, then a drainage hollow
    // spilling towards the tidal flats. Keep the chalk ridges on the east.
    const high=12.6+roll(x,z)+22*hummock(x-1336,z+1635,374,475)
      +19*hummock(x-1792,z+2012,394,285)+26*hummock(x-682,z+2814,392,206)
      +32*hummock(x+643,z+2464,464,290)+9*hummock(x-170,z+2698,175,141)
    const natural=1.59*ease(d/25)+max(2,high)*ease((d-6)/169)
    const ground=blend(base,natural,t)
    return lowland(ground,d,x-385,z+2380,4.15,950,136,70,123,407)
  }
  if(x>3674&&z< -46){
    const t=ease((x-3674)/624)*ease((-z-488)/474)
    const high=12.3+roll(x,z)*.71+14*hummock(x-4054,z+1482,343,374)
      +22*hummock(x-4566,z+1596,224,240)+17*hummock(x-4726,z+722,172,374)
    const natural=1.68*ease(d/25)+max(2,high)*ease((d-5)/161)
    const made=lowland(blend(base,natural,t),d,z+974,4452-x,3.28,660,86,49,83,290)
    // The historic waterfront has graded quays. Tie into that shelf before
    // the airport boundary and retain the original port building pads.
    const adjust=max(ease((-z-694)/351),ease((x-4122)/66))
    return blend(base,made,adjust)
  }
  return base
}
