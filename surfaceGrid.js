// Local, depth-averaged free surface in metres, seconds and cubic metres.
// height is the deviation from the incoming ocean swell. qx/qz are volume
// fluxes per metre of face (m²/s), staggered to the east and south faces.
// A solid immersed volume V excludes B=V/cellArea of the water column.
//   d(height - B)/dt = -div(q)       dq/dt = -g H grad(height) + F/rho
// Adjacent cells use the same face, so flux through it cancels exactly.
const {min,max,abs,floor,ceil,round,sqrt,exp}=Math
const clamp=(a,l,h)=>max(l,min(a,h))
const g=9.81
// Project the finite-depth pressure transfer tanh(kH)/(kH) onto a short
// cascade of separable triangle kernels. Each cascade vanishes at the
// previous octave's Nyquist frequency. Nonnegative weights and unit DC
// gain preserve a constant water level, including next to dry boundaries.
function pressureWeights(ratio,levels){
  const w=new Float32Array(levels+1)
  let remain=1
  for(let j=0;j<levels;j++){
    const t=Math.PI/(1<<j),kh=t*ratio
    const target=kh<.001?1:Math.min(1,Math.tanh(kh)/kh*(1+Math.min(.43,t*t/12)))
    let gain=1,residual=target
    for(let k=0;k<j;k++){
      residual-=w[k]*gain
      gain*=Math.cos(.5*t*(1<<k))**2
    }
    w[j]=Math.max(0,Math.min(remain,residual/gain))
    remain-=w[j]
  }
  w[levels]=Math.max(0,remain)
  return w
}

export class SurfaceGrid{
  constructor(n,dx,maxDepth,bed,{absorb=true,friction=.63,disperse=true}={}){
    this.n=n;this.dx=dx;this.area=dx*dx;this.maxDepth=maxDepth;this.bed=bed
    this.friction=friction;this.absorb=absorb
    this.x=this.z=NaN;this.revision=0
    // Keep the border dry for the four-point stencils. The surrounding
    // sponge attenuates outgoing waves before they reach the moving border.
    const field=()=>new Float32Array(n*n)
    this.height=field();this.qx=field();this.qz=field();this.foam=field()
    this.depth=field();this.solid=field();this.previous=field()
    this.power=field();this.spare=field();this.scratch=field()
    this.levels=disperse?clamp(ceil(Math.log2(1.6*maxDepth/dx)),1,4):0
    if(this.levels){
      this.pressure=field();this.tmp=field()
      this.left=new Uint8Array(n*n);this.right=new Uint8Array(n*n)
      this.up=new Uint8Array(n*n);this.down=new Uint8Array(n*n)
      this.table=Array.from({length:129},(_,i)=>pressureWeights(i/128*maxDepth/dx,this.levels))
      this.bands=Array.from({length:this.levels+1},field)
    }
    this.edge=field();this.packet=new Uint8Array(n*n*4);this.flowPacket=new Uint8Array(n*n*4)
    this.indices=new Int32Array(n*n);this.weights=field()
    this.spray=new Int32Array(n*n);this.sprayCount=0
    const band=max(4,round(n*.099))
    for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
      const distance=min(i,j,n-1-i,n-1-j)
      this.edge[j*n+i]=absorb?1-min(1,distance/band)**2:0
    }
  }
  // Cache wet run lengths so that even the widest pressure stencil stops at
  // a jetty or a single dry cell. Reflect a missing neighbour into the cell.
  chart(){
    const {n,depth:D,left,right,up,down,bands,table,maxDepth,levels}=this
    if(!levels)return
    const scale=(table.length-1)/maxDepth,end=n*(n-1)-1
    for(let k=n+1;k<end;k++){
      const m=D.length-1-k
      left[k]=D[k]?min(254,left[k-1]+1):0
      up[k]=D[k]?min(254,up[k-n]+1):0
      right[m]=D[m]?min(254,right[m+1]+1):0
      down[m]=D[m]?min(254,down[m+n]+1):0
      const w=table[round(D[k]*scale)]
      for(let b=0;b<=levels;b++)bands[b][k]=w[b]
    }
  }
  filteredPressure(){
    const {n,height,levels,pressure:p,bands,scratch,tmp,left,right,up,down}=this
    if(!levels)return height
    let input=height
    const end=n*(n-1)-1,base=bands[0]
    for(let k=n+1;k<end;k++)p[k]=height[k]*base[k]
    for(let b=1;b<=levels;b++){
      const d=1<<(b-1),dz=d*n,w=bands[b]
      for(let k=n+1;k<end;k++){
        const h=input[k]
        scratch[k]=.5*h+.25*((left[k]>d?input[k-d]:h)+(right[k]>d?input[k+d]:h))
      }
      for(let k=n+1;k<end;k++){
        const h=scratch[k]
        const a=.5*h+.25*((up[k]>d?scratch[k-dz]:h)+(down[k]>d?scratch[k+dz]:h))
        p[k]+=a*w[k]
        tmp[k]=a
      }
      input=tmp
    }
    return p
  }
  // Shift only whole cells. Waves remain in world space when the player
  // turns, accelerates or walks around a ship. Only new strips need a bed.
  center(x,z){
    const {n,dx}=this
    const x0=(round(x/dx)-(n>>1))*dx,z0=(round(z/dx)-(n>>1))*dx
    const di=round((x0-this.x)/dx),dj=round((z0-this.z)/dx)
    if(abs(di)<3&&abs(dj)<3)return
    const copy=abs(di)<n-2&&abs(dj)<n-2
    this.x=x0;this.z=z0;this.spare.fill(0)
    for(const field of [this.height,this.qx,this.qz,this.foam,this.depth,this.previous]){
      if(copy)this.scratch.set(field)
      field.fill(0)
      if(!copy)continue
      const left=max(1,1-di),right=min(n-1,n-1-di)
      for(let j=max(1,1-dj);j<min(n-1,n-1-dj);j++){
        const start=(j+dj)*n+di
        field.set(this.scratch.subarray(start+left,start+right),j*n+left)
      }
    }
    for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
      if(copy&&i+di>0&&i+di<n-1&&j+dj>0&&j+dj<n-1)continue
      const k=j*n+i
      this.depth[k]=clamp(-this.bed(x0+i*dx,z0+j*dx),0,this.maxDepth)
      if(copy)this.previous[k]=-1 // a stationary hull crossing the border isn't an impact
    }
    this.chart()
    this.revision++
  }
  begin(x,z){
    this.center(x,z)
    this.solid.fill(0);this.power.fill(0)
  }
  // Compact, continuous kernel for sub-cell footprints. Normalising over
  // the wet neighbours conserves volume at arbitrary positions and headings.
  // Impulses are fluid momentum / rho (m^4/s), work is energy / rho (m^5/s²).
  put(x,z,radius,volume,ix=0,iz=0,work=0,seed=false){
    const {n,dx,area,depth,solid,previous,qx,qz,power,indices,weights}=this
    const u=(x-this.x)/dx,v=(z-this.z)/dx,r=max(1.46,radius/dx)
    if(u<1-r||v<1-r||u>n-2+r||v>n-2+r)return
    const start=max(1,ceil(u-r)),end=min(n-2,floor(u+r)),inv=1/(r*r)
    let count=0,sum=0
    for(let j=max(1,ceil(v-r));j<=min(n-2,floor(v+r));j++){
      const t=1-(j-v)**2*inv
      for(let i=start;i<=end;i++){
        const k=j*n+i
        if(!depth[k])continue
        const a=t-(i-u)**2*inv
        if(a<=0)continue
        const w=a*a
        sum+=w;weights[count]=w;indices[count++]=k
      }
    }
    if(!count)return
    const factor=1/(sum*area)
    for(let i=0;i<count;i++){
      const k=indices[i],weight=weights[i]*factor,b=volume*weight
      solid[k]+=b
      if(seed&&previous[k]>=0)previous[k]+=b
      if(work)power[k]+=work*weight
      if(ix){
        if(depth[k-1])qx[k-1]+=ix*weight*.5
        if(depth[k+1])qx[k]+=ix*weight*.5
      }
      if(iz){
        if(depth[k-n])qz[k-n]+=iz*weight*.5
        if(depth[k+n])qz[k]+=iz*weight*.5
      }
    }
  }
  solve(dt,flowX=0,flowZ=0){
    const {n,dx,height:h,qx,qz,depth:D,previous,solid,edge,power}=this
    const pieces=max(1,ceil(dt*sqrt(g*this.maxDepth)/(.63*dx)))
    const step=dt/pieces,r=step/dx,gravity=g*r
    const drag=exp(-this.friction*step)
    const end=n*(n-1)-1
    this.sprayCount=0
    // One height source per volume change. Holding position displaces no
    // additional water, and removing the body admits water back into the gap.
    for(let k=n+1;k<end;k++){
      if(!D[k])continue
      const delta=previous[k]<0?0:solid[k]-previous[k]
      h[k]+=delta
      previous[k]=solid[k]
      // Turbulence due to a volume flux through the free surface.
      const plunge=max(0,delta/dt-.32)
      power[k]+=.085*abs(delta)*plunge*plunge
      if(power[k]>.008&&delta>=0)this.spray[this.sprayCount++]=k
    }
    for(let stepIndex=0;stepIndex<pieces;stepIndex++){
      const pressure=this.filteredPressure()
      // A shared harmonic depth slows waves in shallows. Normal flux
      // vanishes at dry faces, reflecting the wave at the actual shoreline.
      for(let k=n+1;k<end;k++){
        const a=D[k]
        if(!a)continue
        const b=D[k+1],c=D[k+n],loss=drag*(1-edge[k]*min(.93,step*12))
        qx[k]=b?(qx[k]-gravity*(2*a*b/(a+b))*(pressure[k+1]-pressure[k]))*loss:0
        qz[k]=c?(qz[k]-gravity*(2*a*c/(a+c))*(pressure[k+n]-pressure[k]))*loss:0
      }
      const foam=this.foam,next=this.spare
      for(let k=n+1;k<end;k++){
        const a=D[k]
        if(!a)continue
        const dh=r*(qx[k-1]-qx[k]+qz[k-n]-qz[k])
        const loss=1-edge[k]*min(.91,step*9)
        h[k]=(h[k]+dh)*loss
        // Advect bubbles with the water, not with the boat. Aerate where
        // converging water fronts break or the propulsor deposits energy.
        const u=(qx[k]+qx[k-1])*.5/max(.13,a)
        const v=(qz[k]+qz[k-n])*.5/max(.13,a)
        const tx=clamp(r*(flowX+u),-.44,.44),tz=clamp(r*(flowZ+v),-.44,.44)
        const f=foam[k],drift=f+abs(tx)*(foam[tx<0?k+1:k-1]-f)+abs(tz)*(foam[tz<0?k+n:k-n]-f)
        // A wave must be steep AND rising to break. A translating solid
        // alone cannot make persistent white water. Energy transferred to
        // surface turbulence is measured per unit area, divided by rho.
        const rise=dh-step*(.18+.108*sqrt(a))
        let breaking=0
        if(rise>0){
          const steep=max(abs(h[k]-h[k+1]),abs(h[k]-h[k+n]),abs(h[k]-h[k-1]),abs(h[k]-h[k-n]))/dx
          breaking=rise*clamp((steep-.143)*4.7,0,1.3)
        }
        const production=breaking+power[k]*.79/pieces
        // Thin bubble films dissipate quickly. A deep aerated patch is
        // replenished from below and persists longer. Backward Euler decay.
        const survive=1/(1+step/(.32+2.48*drift))
        next[k]=loss*min(1,drift*survive+(1-drift)*production/(1+production))
      }
      this.foam=next;this.spare=foam
    }
    this.revision++
  }
  sample(x,z,field=this.height){
    const u=(x-this.x)/this.dx,v=(z-this.z)/this.dx,n=this.n
    if(!(u>0&&v>0&&u<n-1&&v<n-1))return 0
    const i=floor(u),j=floor(v),a=u-i,b=v-j,k=i+j*n
    return (field[k]*(1-a)+field[k+1]*a)*(1-b)+(field[k+n]*(1-a)+field[k+n+1]*a)*b
  }
  velocity(x,z,out,depth=0){
    const H=this.sample(x,z,this.depth)
    if(H<=0)return
    const f=exp(-max(0,depth)/H)/max(.19,H)
    out.x+=clamp(f*this.sample(x-.5*this.dx,z,this.qx),-3.8,3.8)
    out.z+=clamp(f*this.sample(x,z-.5*this.dx,this.qz),-3.8,3.8)
  }
  // Signed height and its two slopes, plus entrained air. RGBA8 gives
  // bilinear vertex sampling even without float texture filtering.
  encode(amplitude){
    if(this.encoded===this.revision)return this.packet
    const {height:h,depth,foam,packet,n,flowPacket:flow,solid,qx,qz,power}=this
    const m=127/amplitude,s=127/(2*this.dx)
    for(let k=0,j=0;k<h.length;k++,j+=4){
      const a=h[k]
      packet[j]=clamp(round(a*m)+128,1,255)
      packet[j+1]=clamp(round(((depth[k+1]?h[k+1]:a)-(depth[k-1]?h[k-1]:a))*s)+128,1,255)
      packet[j+2]=clamp(round(((depth[k+n]?h[k+n]:a)-(depth[k-n]?h[k-n]:a))*s)+128,1,255)
      packet[j+3]=round(foam[k]*255)
      const factor=21/max(.18,depth[k])
      const mass=solid[k]*8
      flow[j]=round(255*mass/(1+mass))
      flow[j+1]=clamp(round(factor*(qx[k]+(qx[k-1]||0)))+128,1,255)
      flow[j+2]=clamp(round(factor*(qz[k]+(qz[k-n]||0)))+128,1,255)
      flow[j+3]=min(255,round(255*sqrt(power[k]*3.31)))
    }
    this.encoded=this.revision
    return packet
  }
}
