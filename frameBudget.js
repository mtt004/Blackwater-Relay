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
    if(dt>.038)this.late++
    if(this.elapsed<1)return
    const fps=this.frames/this.elapsed,miss=this.late/this.frames
    this.elapsed=this.late=this.frames=0
    const heavy=fps<24||miss>.62
    const strained=fps<29||miss>.29
    const clean=fps>40&&miss<.08
    this.good=clean?this.good+1:0
    this.slow=strained?this.slow+1:0
    const previous=this.scale,tier=this.tier
    if(strained){
      this.scale=Math.max(.59,this.scale-(heavy?.13:.065))
      if(economy&&this.slow>=2&&this.scale<.82)this.tier=1
      if(economy&&this.slow>=4&&this.scale<.68)this.tier=2
    }else if(this.good>=2){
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
  return {...q,range:[216,191,168][tier],actors:[26,22,18][tier],
    detail:[47,41,34][tier],interval:5+tier,tier}
}
