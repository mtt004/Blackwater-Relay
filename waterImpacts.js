import {gravity,rho,incidentHeight} from './ocean.js'
import {random,shore} from './world.js'
import {kernels,sampleImpulse,impulseForEnergy} from './capillary.js'

const {abs,floor,min,max,cos,sin,sqrt,PI,exp}=Math
const tau=2*PI
const dropMass=diameter=>rho*PI*diameter**3/6
const energyOf=(diameter,speed)=>.5*dropMass(diameter)*speed*speed

// The same particles that fly above the surface will inject their remaining
// normal momentum when they hit it again. Integrate in simulation time, even
// if a frame is skipped, the camera turns away or the player goes underwater.
export class WaterImpacts{
  constructor(){
    this.random=random(470966)
    this.waves=[]
    this.drops=[]
    this.showers=[]
    this.pool=[]
    this.rainCarry=0
    this.energy=0;this.send=0
    this.limit=196;this.airLimit=278
    this.x=this.z=this.time=0
    this.width=6
    this.revision=0
  }
  // Energy is the portion of impact energy which radiates into free waves.
  // The rest is spent on bulk motion, spray, entrained air and heat.
  emit(x,z,t,layer,energy,sign=1){
    if(!(energy>1e-10))return
    const {a,impulse,life,radius}=kernels[layer]
    const amplitude=sign*min(3.55,impulseForEnergy(energy,a)/impulse)
    const q=this.waves,limit=this.limit
    let row
    if(q.length>=limit){
      // Retain the newest useful contacts rather than letting a cloud of
      // fine mist evict an active hand, paddle or wheel wave.
      let oldest=-1,age=-1
      for(let i=0;i<q.length;i++){
        const e=q[i]
        if(e.layer>layer&&t-e.t<e.life*.63)continue
        const score=(t-e.t)/e.life
        if(score>age){oldest=i;age=score}
      }
      if(oldest<0)return
      row=q[oldest]
    }else{
      row=this.pool.pop()||{}
      q.push(row)
    }
    Object.assign(row,{x,z,t,layer,amplitude,life,radius,a})
    this.revision++
  }
  impact(x,z,t,diameter,speed){
    const layer=diameter<=.005?0:diameter<.018?1:diameter<.045?2:3
    this.emit(x,z,t,layer,energyOf(diameter,speed)*.01)
  }
  height(x,z){
    if(abs(x-this.x)>this.width*.58||abs(z-this.z)>this.width*.58)return 0
    let h=0
    for(const w of this.waves){
      // Compact the expensive evaluation to the group's travelling front.
      const dx=x-w.x,dz=z-w.z,r2=dx*dx+dz*dz
      if(r2>=w.radius*w.radius)continue
      h+=sampleImpulse(w.layer,sqrt(r2),this.time-w.t,w.amplitude)
    }
    return h
  }
  carry(dt,flow){
    let count=0
    for(const w of this.waves){
      const age=this.time-w.t
      w.x+=flow.x*dt;w.z+=flow.z*dt
      if(age>=w.life||max(abs(w.x-this.x),abs(w.z-this.z))>this.width*.58+w.radius||count>=this.limit){
        this.pool.push(w)
      }else this.waves[count++]=w
    }
    this.waves.length=count
  }
  // Volume of individual drops and speed at impact set their energy.
  // Large, visible raindrops near the viewer finish their fall in this
  // simulation. Unresolved rain contributes slope variance in the shader.
  rain(dt,rain,bed,eco){
    if(rain<=.025)return
    const r=this.random,L=this.width
    this.rainCarry+=dt*rain*(eco?26:88)
    while(this.rainCarry>=1){
      this.rainCarry--
      const x=this.x+(r()-.5)*L,z=this.z+(r()-.5)*L
      if(bed(x,z)>.09)continue
      const d=.00145+r()*.00165
      const speed=9.65-10.3*exp(-600*d)
      const h=1.4+1.15*r()
      this.showers.push({x:x-2.4*h/speed,z:z-.9*h/speed,y:h,
        vx:2.4,vy:-speed,vz:.9,d,age:0,clear:h})
    }
  }
  land(list,dt,field,rain,falling){
    let count=0
    const t=this.time
    for(const a of list){
      const x=a.x,z=a.z,vy=a.vy
      a.x+=a.vx*dt;a.z+=a.vz*dt
      if(!falling)a.vy-=gravity*dt
      a.y+=.5*(vy+a.vy)*dt
      a.age+=dt
      if(a.age>2.15)continue
      const h=incidentHeight(a.x,a.z,t,rain,field)+field.gridHeight(a.x,a.z)
      const clear=a.y-h
      if(clear<0&&a.vy<0){
        // Fractional crossing avoids launching an entire ring one tick late.
        const f=min(1,max(0,a.clear/max(.0001,a.clear-clear)))
        const X=x+(a.x-x)*f,Z=z+(a.z-z)*f
        if(abs(X-this.x)<this.width*.55&&abs(Z-this.z)<this.width*.55&&field.bed(X,Z)<h){
          const normalSpeed=min(11,max(0,(a.clear-clear)/dt))
          this.impact(X,Z,t-dt*(1-f),a.d,normalSpeed)
        }
        continue
      }
      a.clear=clear
      list[count++]=a
    }
    list.length=count
  }
  spray(field,rain,x,z,vx,vz,speed,number,diameter=.011){
    const r=this.random,list=this.drops
    if(list.length>=this.airLimit||!number)return
    const y=incidentHeight(x,z,this.time,rain,field)+field.gridHeight(x,z)
    if(field.bed(x,z)>y)return
    for(let j=0;j<number&&list.length<this.airLimit;j++){
      const theta=r()*tau,launch=speed*(.32+r()*.68)
      const angle=.48+r()*.88,side=cos(angle)*launch
      const opening=.026+r()*.043
      const d=diameter*(.47+.95*r())
      list.push({x:x+.032*cos(theta),y:y+opening,z:z+.032*sin(theta),
        vx:vx+side*cos(theta),vz:vz+side*sin(theta),vy:sin(angle)*launch,
        d,age:0,clear:opening})
    }
  }
  crest(grid,field,rain,eco){
    if(!grid)return
    const {n,dx,power,depth,qx,qz}=grid,r=this.random
    for(let i=0;i<grid.sprayCount;i++){
      const k=grid.spray[i]
      const x=grid.x+(k%n)*dx,z=grid.z+floor(k/n)*dx
      const d2=(x-this.x)**2+(z-this.z)**2
      if(d2>(eco?24:62)**2)continue
      const E=power[k],H=max(.12,depth[k])
      const u=(qx[k]+qx[k-1])*.5/H,v=(qz[k]+qz[k-n])*.5/H
      const speed=min(6.2,sqrt(2*E/min(.173,.052*H+.015)))
      this.energy+=E*grid.area/(1+.035*d2)
      const count=min(6,floor(sqrt(E)*dx*(eco?2.1:6.8)+r()))
      this.spray(field,rain,x+(r()-.5)*dx,z+(r()-.5)*dx,u*.65,v*.65,speed,count,.015)
    }
  }
  // Quadrature over panels entering the air/water interface. Accumulate
  // the actual energy at each independently moving surface, then select
  // the wavelength range from its area. No entity event or animation cue.
  crossing(x,z,t,energy,area,v,part){
    const contactRadius=sqrt(area/PI)
    const layer=contactRadius<.009?0:contactRadius<.034?1:contactRadius<.074?2:contactRadius<.18?3:4
    const seconds=max(.046,min(.21,contactRadius/max(.16,v)))
    const E=energy*.01
    if(!(E>1e-8))return
    if(t-(part.lastContact??-Infinity)>seconds*2)part.radiated=0
    part.lastContact=t
    part.radiated=(part.radiated||0)+E
    if(t-(part.lastPulse??-Infinity)<seconds)return
    this.emit(x,z,t-.009,layer,part.radiated)
    part.lastPulse=t
    part.radiated=0
  }
  step(g,field,dt,flow,x,z,length){
    const {sim,p,wetness}=g,t=sim.time,eco=sim.economy
    this.width=min(14,max(6.5,2.42*length))
    this.x=.58*x+.42*p.x;this.z=.58*z+.42*p.z
    this.limit=eco?54:196;this.airLimit=eco?62:278
    this.time=t;this.revision++
    this.energy=0;this.send*=exp(-dt*7.6)
    this.carry(dt,flow)
    this.land(this.drops,dt,field,wetness,false)
    this.land(this.showers,dt,field,wetness,true)
    if(wetness>.025&&p.y<8&&shore(this.x,this.z)<this.width)
      this.rain(dt,wetness,field.bed,eco)
  }
  breakers(field,wetness,eco){
    this.crest(field.detail,field,wetness,eco)
    this.crest(field.broad,field,wetness,eco)
    this.send=max(this.send,sqrt(this.energy/(.26+this.energy)))
  }
}
