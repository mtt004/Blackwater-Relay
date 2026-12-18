// Radially symmetric impulse responses for scales below the ocean grid.
// SI units throughout. These are spatial and temporal samples of the
// linearised free-surface boundary conditions, not pictures of rings.
const {cos,sin,min,max,sqrt,exp,PI,round,floor}=Math
const gravity=9.81,density=1025,tension=.073,viscosity=1.07e-6
export const radii=224,times=160
export const kernels=[
  // Gaussian pressure radius, support, lifetime, integration samples.
  [.0046,.53,1.34,304],
  [.013,.84,1.68,193],
  [.032,1.41,2.06,142],
  [.072,2.47,2.55,116],
  [.154,3.92,3.07,108]
].map(([a,radius,life,count])=>({a,radius,life,count,
  impulse:density*a*a*a*sqrt(gravity*a+tension/(density*a))}))
export function angularFrequency(k,depth=Infinity){
  return k>0?sqrt((gravity+tension/density*k*k)*k*Math.tanh(k*depth)):0
}
// For a Gaussian pressure impulse J exp(-a² k² / 2), the initial kinetic
// wave energy is J²/(16 sqrt(pi) rho a³) in the deep-water limit.
export function impulseForEnergy(energy,a){
  return sqrt(max(0,16*sqrt(PI)*density*a*a*a*energy))
}
// J0 and J1 via their Taylor series at the origin and the large argument
// asymptote elsewhere. J1 enters by differentiating J0(kr) with respect to r.
function bessel(x,out){
  if(x<9.5){
    const m=-x*x*.25
    let f=1,g=x*.5,s=f,t=g
    for(let k=1;k<=24;k++){
      f*=m/(k*k);g*=m/(k*(k+1));s+=f;t+=g
      if(Math.abs(f)+Math.abs(g)<1e-13)break
    }
    out[0]=s;out[1]=t
    return
  }
  const l=sqrt(2/(PI*x)),a=l*cos(x-PI*.25),b=l*sin(x-PI*.25),u=1/x,v=u*u
  out[0]=a*(1-v*(9/128-v*11025/98304))+b*u*(1/8-v*225/3072)
  out[1]=b*(1+v*(15/128-v*14175/98304))+a*u*(3/8-v*315/3072)
}
const scale=x=>x*(.25+.75*x)
export const unscale=y=>(sqrt(.0625+3*y)-.25)/1.5
const length=4*radii*times*kernels.length
let data
export function installResponses(packed){
  if(packed?.length===length)data=packed
}
// This runs in the offline packer. A missing cache in local development
// uses the identical calculation, once, on first water contact.
export function responses(){
  if(data)return data
  const bytes=new Uint8Array(length),pair=[0,0]
  for(let layer=0;layer<kernels.length;layer++){
    const {a,radius,life,count,impulse}=kernels[layer]
    const dK=5.32/(a*count),height=new Float64Array(count*radii)
    const gradient=new Float64Array(count*radii),temporal=new Float64Array(count*times)
    for(let j=0;j<count;j++){
      const k=(j+.5)*dK,omega=angularFrequency(k)
      // Inverse Hankel transform. Separate Bessel and time factors to
      // evaluate viscosity and oscillation just once per mode and instant.
      const weight=impulse/(2*PI*density)*k*k/omega*dK*exp(-.5*a*a*k*k)
      for(let i=0;i<radii;i++){
        bessel(k*radius*scale(i/(radii-1)),pair)
        height[i*count+j]=-pair[0]*weight/a
        gradient[i*count+j]=pair[1]*k*weight
      }
      for(let i=0;i<times;i++){
        const t=life*scale(i/(times-1))
        temporal[i*count+j]=sin(omega*t)*exp(-2*viscosity*k*k*t)
      }
    }
    for(let y=0;y<times;y++)for(let x=0;x<radii;x++){
      let h=0,s=0
      const off=x*count,age=y*count
      for(let k=0;k<count;k++){
        const b=temporal[age+k]
        h+=b*height[off+k];s+=b*gradient[off+k]
      }
      // Signed 16-bit elevation and radial slope. Both high and low bytes
      // interpolate linearly in an ordinary filterable RGBA8 texture.
      const i=4*((layer*times+y)*radii+x)
      const A=max(0,min(65535,32768+round(h*131072)))
      const B=max(0,min(65535,32768+round(s*131072)))
      bytes[i]=A>>8;bytes[i+1]=A&255
      bytes[i+2]=B>>8;bytes[i+3]=B&255
    }
  }
  return data=bytes
}
function read(bytes,i){return ((bytes[i]<<8)+bytes[i+1]-32768)/131072}
const fade=x=>min(1,max(0,(1-x)*4))
export function sampleImpulse(layer,r,t,strength=1,slope=false){
  const {a,radius,life}=kernels[layer]
  if(r<0||t<=0||r>=radius||t>=life)return 0
  const u=unscale(r/radius)*(radii-1),v=unscale(t/life)*(times-1)
  const i=min(radii-2,floor(u)),j=min(times-2,floor(v))
  const off=((layer*times+j)*radii+i)*4+(slope?2:0),next=off+4*radii
  const x=u-i,y=v-j,bytes=responses()
  const row=read(bytes,off)*(1-x)+read(bytes,off+4)*x
  const other=read(bytes,next)*(1-x)+read(bytes,next+4)*x
  return (row*(1-y)+other*y)*strength*(slope?1:a)*fade(t/life)*fade(r/radius)
}
