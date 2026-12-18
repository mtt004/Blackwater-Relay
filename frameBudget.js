// Decisions use refresh intervals in seconds. A skipped frame can be due to
// a single upload or tab switch. Respond to sustained misses and ease back up
// only when there is enough headroom to keep the extra pixels.
export class FrameBudget{
  constructor(){this.reset()}
  reset(){
    this.good=0
    this.slow=0
    this.tier=0
    this.scale=1
    this.resume()
  }
  resume(){
    this.grace=4
    this.elapsed=this.late=this.frames=0
  }
  observe(dt,economy){
    if(dt<=0||!Number.isFinite(dt))return
    if(this.grace){this.grace--;return}
    this.elapsed+=Math.min(.105,dt)
    this.frames++
    if(dt>(economy?.045:.038))this.late++
    if(this.elapsed<1)return
    const fps=this.frames/this.elapsed,miss=this.late/this.frames
    this.elapsed=this.late=this.frames=0
    const heavy=fps<24||miss>.62
    const strained=fps<29||miss>.29
    const clean=fps>(economy?29:40)&&miss<.08
    this.good=clean?this.good+1:0
    this.slow=strained?this.slow+1:0
    const previous=this.scale,tier=this.tier
    if(strained){
      this.scale=Math.max(.59,this.scale-(heavy?.13:.065))
      if(economy&&this.slow>=2&&this.scale<.82)this.tier=1
      if(economy&&this.slow>=4&&this.scale<.68)this.tier=2
    }else if(this.good>=(economy?4:2)){
      if(this.tier&&this.scale>=.78){
        this.tier--
        this.good=0
      }else this.scale=Math.min(1,this.scale+.05)
    }
    if(this.scale!==previous||this.tier!==tier){
      this.grace=2
      return {scale:this.scale,tier:this.tier}
    }
  }
}

// Keep lighting, shadows, pedestrian simulation and the skyline at every
// level. Reduce near-field tessellation and mirror frequency under pressure.
export function scaledPreset(q,tier){
  if(!tier||!q.economy)return q
  return {...q,range:[q.range,132,114][tier],actors:[q.actors,12,9][tier],
    detail:[q.detail,25,21][tier],interval:q.interval+4*tier,tier}
}

// Pace work against the requested clock, including displays whose refresh
// rate is not a multiple of 30. Do not accumulate a backlog when hidden.
export class FramePacer{
  constructor(){this.reset()}
  reset(){this.next=0}
  due(now,economy){
    if(!economy){this.reset();return true}
    if(now+.67<this.next)return false
    const interval=1000/30
    if(!this.next||now-this.next>=interval)this.next=now
    this.next+=interval
    return true
  }
}
