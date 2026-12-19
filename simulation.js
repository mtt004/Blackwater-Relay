import {profile} from './vehicleSpecs.js'
import {nearStation,streetLocal,streetPoint,stairPlan} from './railNetwork.js'
import {Harbour,liftSite,onBridge} from './harbour.js'
import {beachLine} from './world.js'
import {stopLine} from './junctions.js'
import {roadContact,vehicleGravity} from './gravity.js'
import {recoverCar, recoverPerson, resolveContacts} from './impacts.js'

// Distances are in metres, yaw 0 looks along +Z. Both directions share a
// centreline, but have independent driving and walking paths on their right.
const { abs, atan2, cos, sin, sqrt, min, max, PI } = Math
const clamp = (x, a, b) => max(a, min(x, b))
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2
const angle = (a, b) => atan2(sin(a - b), cos(a - b))
const offset = (p, right, ahead = 0) => ({
  x: p.x - cos(p.yaw) * right + sin(p.yaw) * ahead,
  z: p.z + sin(p.yaw) * right + cos(p.yaw) * ahead,
  yaw: p.yaw
})
const tangent = (a, b) => atan2(b.x - a.x, b.z - a.z)

function path(points) {
  let length = 0
  points.forEach((p, i) => {
    if (i) length += sqrt(d2(points[i - 1], p))
    p.s = length
    p.yaw = tangent(points[max(0, i - 1)], points[min(points.length - 1, i + 1)])
  })
  return {points, length, start: points[0], end: points[points.length-1]}
}

function sample(track, s) {
  let {points, length} = track
  s = clamp(s, 0, length)
  let lo = 0, hi = points.length - 1
  while (hi > lo + 1) {
    const i = (lo + hi) >> 1
    if (points[i].s < s) lo = i
    else hi = i
  }
  const a = points[lo], b = points[hi], u = (s - a.s) / (b.s - a.s || 1)
  return {
    x: a.x + u * (b.x - a.x), z: a.z + u * (b.z - a.z),
    yaw: a.yaw + u * angle(b.yaw, a.yaw)
  }
}

function lanePath(axis, right, trim, end = trim) {
  trim = min(trim, axis.length * 0.3)
  end = min(end, axis.length * 0.3)
  const middle = axis.points.filter(p => p.s > trim + 0.3 && p.s < axis.length - end - 0.3)
  return path([sample(axis, trim), ...middle, sample(axis, axis.length - end)].map(p => offset(p, right)))
}

// Cubic tangents preserve both lane headings through a junction.
function connector(a, b, foot = false) {
  const dist = sqrt(d2(a, b))
  const bend = foot ? min(2.4, dist * 0.38) : max(4.4, dist * 0.43)
  const h = offset(a, 0, bend), k = offset(b, 0, -bend)
  const points = []
  for (let i = 0; i <= 12; ++i) {
    const t = i / 12, u = 1 - t
    const at = key => a[key] * u ** 3 + 3 * h[key] * u ** 2 * t + 3 * k[key] * u * t ** 2 + b[key] * t ** 3
    points.push({x: at('x'), z: at('z')})
  }
  return path(points)
}

function buildLanes(world) {
  const outgoing = world.nodes.map(() => [])
  const lanes = []
  for (const road of world.roads) {
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
    for(const {x,z} of road.points){
      x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z)
    }
    const bounds={x0,x1,z0,z1}
    const pair = [false, true].map(reverse => {
      const points = road.points.map(({x, z}) => ({x, z}))
      if (reverse) points.reverse()
      const axis = path(points)
      const from = reverse ? road.b : road.a, to = reverse ? road.a : road.b
      const right = min(2.25, road.width * 0.177)
      const startCross=road.crossings[reverse?1:0],endCross=road.crossings[reverse?0:1]
      const lane = {road, bounds, from, to, axis, right, startCross, endCross,
        track: lanePath(axis, right, 7.6), walk: lanePath(axis, road.width / 2 + 2.12, startCross, endCross)}
      outgoing[from].push(lane)
      lanes.push(lane)
      return lane
    })
    pair[0].reverse = pair[1]
    pair[1].reverse = pair[0]
  }
  for (const lane of lanes) {
    const choices = outgoing[lane.to]
    lane.next = choices.filter(l => l !== lane.reverse)
    if (!lane.next.length) lane.next.push(lane.reverse)
    // At a narrow fork leave the diverging carriageway free for turning cars.
    const opening = min(...lane.next.map(l => abs(angle(lane.reverse.axis.start.yaw, l.axis.start.yaw))))
    const buffer=lane.road.rural?3.3:stopLine(lane.road,lane.to===lane.road.a?1:-1)+2.66-7.6
    lane.stop = clamp(6.5 / max(0.3, sin(opening / 2) * 2) - 7.6, buffer, lane.track.length * 0.34)
    const heading = l => (l.axis.start.yaw - lane.reverse.axis.start.yaw + 2 * PI) % (2 * PI)
    lane.corner = lane.next.reduce((a, b) => heading(a) < heading(b) ? a : b)
  }
  return {lanes, outgoing}
}

export class Simulation {
  constructor(world,density=1,economy=false) {
    this.economy=economy
    this.world = world
    this.harbour = new Harbour(world)
    this.adrift=new Set()
    Object.assign(this, buildLanes(world))
    this.time = this.tick = 0
    this.rng = 17841
    this.serial = 0
    this.cars = []
    this.people = []
    const beach=Array.from({length:201},(_,i)=>-470+i*4)
    this.prom=path([...beach.map(x=>({x,z:beachLine(x)-29})),
      ...beach.reverse().map(x=>({x,z:beachLine(x)-31.4}))])
    this.reserved = []
    this.resetPolice()
    this.nearby(world.spawn)
    this.populate(world.spawn, density, 180)
    this.starter = this.cars.find(c => c.parked)
    if (this.starter){const {x,z,yaw}=this.starter;this.starter.owned=true;this.starter.home={x,z,yaw}}
    this.tractors = (world.tractors || []).map(pose => ({...pose, kind: 'tractor',
      owned: true, parked: true, occupied: false, speed: 0, steer: 0, side: 0}))
    this.cars.push(...this.tractors)
  }

  rand() {
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0
    return this.rng / 4294967296
  }

  signalPhase(node, approachYaw) {
    const roads = this.outgoing[node]
    if (roads.length < 3) return 0
    const along = abs(cos(approachYaw - roads[0].axis.start.yaw)) >= 0.7071
    return (this.time + node * 3.7 + (along ? 0 : 11)) % 22
  }

  green(node, approachYaw) { return this.signalPhase(node, approachYaw) < 9.5 }

  nearby(p) {
    this.nearOrigin={x:p.x,z:p.z}
    const candidates = []
    const radius=this.economy?242:340
    for (const lane of this.lanes) {
      const {x0,x1,z0,z1}=lane.bounds
      if(p.x<x0-radius||p.x>x1+radius||p.z<z0-radius||p.z>z1+radius)continue
      for (const pt of lane.axis.points) {
        const d = d2(pt, p)
        if (d < radius ** 2 && pt.s >= 14 && pt.s <= lane.axis.length - 14)
          candidates.push({lane, s: pt.s, d})
      }
    }
    this.near = candidates.sort((a, b) => a.d - b.d)
    this.town = this.near.filter(n => !n.lane.road.rural)
    this.retail = this.town.filter(n => ['shop','market','parade','avenue'].includes(n.lane.road.style) && n.d < 185 ** 2)
    this.boardwalk=this.prom.points.filter(pt=>d2(pt,p)<260**2)
  }

  spawn(p, type, initial) {
    const {near, cars, people} = this
    const foot = type === 'ped', parked = type === 'parked'
    const patrol = initial && type === 'police' && !cars.some(c => c.kind === 'police')
      ? near.find(n => n.d > 65 ** 2 && n.lane.road === cars[0]?.lane.road &&
          n.lane === cars[0].lane && n.s < cars[0].pos) : null
    if(foot && this.boardwalk.length && this.rand()<.18){
      for(let i=0;i<6;i++){
        const pt=this.boardwalk[Math.floor(this.rand()*this.boardwalk.length)]
        if(d2(pt,p)<(initial?7:90)**2||people.some(a=>d2(a,pt)<3))continue
        people.push({...pt,seed:++this.serial,kind:'ped',track:this.prom,side:this.rand()-.5,
          pos:pt.s,speed:0,rest:0,pace:this.rand()<.15?3.2:1.15+this.rand()*.5,panic:0})
        return true
      }
    }
    const pool = parked || foot ? this.town : near
    for (let i = 0; i < 24 && pool.length; ++i) {
      const first = parked && !cars.length && initial
      const options = foot && this.retail.length && this.rand()<.59 ? this.retail : pool
      const {lane, s} = patrol && !i ? patrol : options[first ? i % options.length : Math.floor(this.rand() ** 1.7 * options.length)]
      if (parked && (lane.road.width < 10.35 || lane.road.bridge) && !first) continue
      const track = foot ? lane.walk : lane.track
      const axis = sample(lane.axis, s)
      if (first && (p.z - axis.z) * sin(axis.yaw) - (p.x - axis.x) * cos(axis.yaw) < 0) continue
      const along = first ? (p.x - axis.x) * sin(axis.yaw) + (p.z - axis.z) * cos(axis.yaw) : 3 * this.rand() - 1.5
      const start = foot ? lane.startCross : 7.5, end = foot ? lane.endCross : 7.5
      const pos = clamp((s + along - start) * track.length / (lane.axis.length - start - end),
        parked ? Math.max(2,lane.startCross-3) : 2, track.length - (foot ? 2 : lane.stop))
      const side = parked ? lane.road.width / 2 - 1.18 - lane.right : foot ? this.rand() * 1.12 - 0.34 : 0
      const pt = offset(sample(track, pos), side)
      if(this.harbour.closed&&onBridge(pt,6))continue
      if (d2(pt, p) < (initial ? (parked ? (this.starter?5.4:1.75) : foot ? 3.75 : 16) : 92) ** 2 ||
          this.world.blocked(pt.x, pt.z, foot ? 0.3 : 1.1)) continue
      if (foot ? people.some(a => d2(a, pt) < 2.5) : cars.some(c =>
        c.lane === lane && parked === c.parked ? d2(c, pt) < (parked ? 47 : 324) : d2(c, pt) < 5)) continue
      const seed = ++this.serial
      if (foot) {
        people.push({...pt, seed, side, track, lane, pos, kind:'ped', speed: 0, pace: 1.05 + this.rand() * 0.62,
          rest: this.rand() < 0.15 ? this.rand() * 4 : 0, panic: 0})
      } else {
        const pace = lane.road.limit / 3.6 * (0.76 + this.rand() * 0.22)
        cars.push({...pt, seed, side, track, lane, pos, kind: type === 'police' ? 'police' : 'car',
          parked, occupied: !parked, speed: parked ? 0 : min(pace, (track.length - pos) * 0.4),
          pace, steer: 0, braking: false, siren: false, target: 0, hold: 0, speedFactor: pace * 3.6 / lane.road.limit})
      }
      return true
    }
    return false
  }

  // Re-seed background traffic beyond sight of street-level play. Cars the
  // player has driven and active police units are persistent.
  arrive(p,density) {
    this.nearby(p)
    // Seed the near streets immediately on map travel. Subsequent
    // arrivals spawn beyond the sight radius, just like normal driving.
    this.populate(p, density, 178, true)
  }

  populate(p, density, budget, initial=!this.tick) {
    const counts = {parked: 0, car: 0, police: 0, ped: 0}
    // Scale encounters to the local street frontage. Motorways have moving
    // traffic, while markets, shops and the seafront draw pedestrians.
    const urban = min(1, this.town.length / 760)
    // Some journeys around a served interchange go by train. Only change
    // demand for new civilian trips, never despawn traffic in front of a rider.
    const station=this.rail&&nearStation(p.x,p.z,315)
    const diverted=station?min(.23,station.lines.reduce((n,line)=>{
      const fleet=this.rail.byLine.get(line)
      const riders=fleet.reduce((total,t)=>total+t.load,0)/fleet.length
      return n+min(.11,riders/700)*(70/line.interval)
    },0))*(1-sqrt(d2(station,p))/315):0
    const goals = {parked: Math.round(28 * density * urban),
      car: Math.round(min(47, this.near.length / 24) * density*(1-diverted)),
      police: this.economy?Math.max(3,this.stars):5, ped: Math.round(105 * density * max(urban, this.boardwalk.length ? 0.2 : 0))}
    for (const list of [this.cars, this.people]) {
      for (let i = list.length - 1; i >= 0; --i) {
        const a = list[i]
        if (a.taken || a.owned || a.kind === 'officer') continue
        const type = a.parked ? 'parked' : a.kind
        const dist = d2(p, a)
        if (!a.officer && (dist > (this.economy?288:380) ** 2 || (counts[type] >= goals[type] && dist > 95 ** 2))) {
          if (a.lane && this.reserved[a.lane.to] === a) this.reserved[a.lane.to] = null
          list.splice(i, 1)
        } else counts[type]++
      }
    }
    for (const type of ['parked', 'police', 'car', 'ped']) {
      while (counts[type] < goals[type] && budget-- > 0) {
        if (!this.spawn(p, type, initial)) break
        counts[type]++
      }
    }
  }

  take(c) {
    if (c.occupied && c.kind === 'car') {
      const side = this.world.blocked(offset(c, -1.6).x, offset(c, -1.6).z, 0.3) ? 1.6 : -1.6
      const pt = offset(c, side)
      this.people.push({...pt, seed: ++this.serial, kind: 'ped',
        pos: clamp(c.pos, 0, c.lane.walk.length), panic: 4, pace: 1.38,
        speed: 0, rest: 0, side: 0, lane: c.lane, track: c.lane.walk, displaced: true})
    }
    if (!c.owned) this.offence(c.kind === 'police' ? 'Police vehicle theft' : 'Vehicle theft', c.kind === 'police' ? 3 : 2, c)
    c.taken = c.owned = c.occupied = true
    c.impact = null
    if (c.lane && this.reserved[c.lane.to] === c) this.reserved[c.lane.to] = null
    c.parked = c.braking = c.siren = false
    c.steer = 0
  }

  leave(c) {
    c.occupied = c.taken = c.siren = c.braking = false
    c.parked = true
    c.steer = c.speed = 0
  }

  ballistics(c,dt){
    const ctx={world:this.world,p:c,sim:this,wetness:this.wetness||0,shake:0}
    const slope=roadContact(ctx,dt)
    return ()=>vehicleGravity(ctx,dt,slope)
  }

  // Rejoin the active curve after a physical impact, retaining lateral drift.
  // The nearest point may lie past an endpoint; ease residual error in drive().
  remapCar(c) {
    const points = c.track.points
    let best = Infinity
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], dx = b.x - a.x, dz = b.z - a.z
      const t = clamp(((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
      const dist = (c.x - a.x - t * dx) ** 2 + (c.z - a.z - t * dz) ** 2
      if (dist < best) { best = dist; c.pos = a.s + (b.s - a.s) * t }
    }
    const pt = sample(c.track, c.pos)
    c.side = (c.z - pt.z) * sin(pt.yaw) - (c.x - pt.x) * cos(pt.yaw)
    c.rejoining = true
    c.target = 0
    c.pull = 0
  }


  resetPolice() {
    this.reason = this.warning = ''
    this.heat = this.stars = this.arrestProgress = this.speeding = this.reckless = 0
    this.searching = this.arrested = this.report = this.inSight = false
    this.searchCenter = this.lastPosition = null
    this.searchRadius = this.escapeProgress = this.warningUntil = 0
    this.cooldown = {}
    this.lastSeen = this.incidentTime = -Infinity
    this.incidentHeat = 0
    this.previousYaw = null
    for (const c of this.cars) c.siren = false
  }

  warn(text, seconds = 2) {
    this.warning = text
    this.warningUntil = this.time + seconds
  }

  offence(reason, severity = 1, source = this.player) {
    const previous = this.cooldown[reason]
    if (this.arrested || previous && this.time < previous.until && severity <= previous.severity) return
    const minor = severity < 2
    if (minor && (!source || !this.witness(source))) {
      this.warn(reason + ' · Caution')
      this.cooldown[reason] = {until:this.time + 0.4, severity}
      return
    }
    this.cooldown[reason] = {until:this.time + (reason === 'Speeding' ? 12 : 3.5), severity}
    const driving = reason === 'Speeding' || reason === 'Dangerous driving'
    if (driving && this.stars >= severity) return
    // Charge only the most serious part of one incident. Continuing the
    // same speeding run never turns into a five-star pursuit by itself.
    if (this.time - this.incidentTime > 3.5) {
      this.incidentHeat = 0
      this.incidentTime = this.time
    }
    if (severity <= this.incidentHeat) return
    const delta = severity - this.incidentHeat
    this.incidentHeat = severity
    this.reason = reason
    this.warning = ''
    this.heat = min(5, this.heat + delta)
    this.stars = Math.ceil(this.heat)
    this.report = true
    this.observe(source || this.world.spawn)
  }

  driving(dt, p) {
    if (this.time >= this.warningUntil) this.warning = ''
    if (p.mode !== 'car') {
      this.speeding = this.reckless = 0
      this.previousYaw = null
      return
    }
    const speed = abs(p.speed)
    const turn = abs(angle(p.yaw, this.previousYaw ?? p.yaw))
    this.previousYaw = p.yaw
    const excess = speed * 3.6 - p.limit
    this.speeding = excess > 8 && !(p.offroad && p.vehicle?.kind === 'tractor') ? this.speeding + dt : max(0, this.speeding - 3 * dt)
    const dangerous = ((p.offroad && p.vehicle?.kind !== 'tractor' || p.wrongWay) && speed > 11) || p.speed < -11 ||
      speed * turn / dt > 12 || excess > 50
    this.reckless = dangerous ? this.reckless + dt : max(0, this.reckless - 2 * dt)
    if (dangerous && this.reckless > 1.4) {
      this.offence('Dangerous driving', 2, p)
    } else if (excess > 8 && this.speeding > 2.5) {
      this.offence('Speeding', 1, p)
    } else if (!this.stars && (this.warningUntil <= this.time || this.warningUntil - this.time < 0.4)) {
      if (dangerous && this.reckless > 0.3) this.warn('Dangerous driving · Slow down', 0.4)
      else if (excess > 8 && this.speeding > 0.35) this.warn('Speeding · Slow down', 0.4)
    }
  }

  visible(a, b) {
    if(b.swim?.submerged||b.inside)return false
    if(a.stair||b.metro){
      const r=this.transport?.railState
      if(!b.metro)return !a.stair
      if(!r||r.train||r.stage!=='hall'||r.lift)return false
      const {u,v}=streetLocal(r.station,a.x,a.z)
      // Sight is through the entrance, never through the road overhead.
      return a.stair===r.station||r.v> -2.8&&v>1&&abs(u)<1.64+.43*v
    }
    if(b.deck&&abs(b.y-this.world.height(a.x,a.z))>3)return false
    const w = this.world
    const count = Math.ceil(sqrt(d2(a, b)) / 2)
    const eye = w.height(a.x, a.z) + 1.55
    const target = (b.mode === 'boat' ? 0 : w.height(b.x, b.z)) + 1.3
    for (let j = 1; j < count; ++j) {
      const t = j / count, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
      if ((w.solid || w.blocked)(x, z, 0.12) || w.height(x, z) > eye + (target - eye) * t) return false
    }
    return true
  }

  witness(p) {
    const range = this.stars ? 74 + this.stars * 8 : 64
    return this.cars.some(c => {
      if (c.kind !== 'police' || c.owned || (!c.officer && !c.occupied)) return false
      const a = c.officer || c, dist = d2(a, p)
      if (dist > range ** 2) return false
      const ahead = (p.x - a.x) * sin(a.yaw) + (p.z - a.z) * cos(a.yaw)
      if (dist > (c.siren ? 27 : 14) ** 2 && ahead < (c.siren ? -0.5 : 0.12) * sqrt(dist)) return false
      return this.visible(a, p)
    })
  }

  observe(p) {
    this.searchCenter = {x:p.x, z:p.z}
    this.lastSeen = this.time
    this.searching = false
    this.searchRadius = 52 + this.stars * 11
    this.escapeProgress = 0
    this.lastPosition = { ...this.searchCenter }
    if (p.mode === 'car') {
      const lead = offset(p, 0, clamp(p.speed * 1.25, -8, 30))
      if (!this.world.blocked(lead.x, lead.z, 1)) this.lastPosition = lead
    }
  }

  // Shortest remaining distance from each junction to an interception point.
  // Officers share a route table, recalculated four times a second.
  routeTo(target) {
    if (this.routed && d2(this.routed, target) < 2 ** 2 && this.time - this.routedAt < 1.5) return
    this.routed = target
    this.routedAt = this.time
    let best = Infinity, nearest, at
    for (const lane of this.lanes) {
      if (lane.from > lane.to) continue
      const {x0,x1,z0,z1}=lane.bounds
      if(max(0,x0-target.x,target.x-x1)**2+max(0,z0-target.z,target.z-z1)**2>=best)continue
      for (const pt of lane.axis.points) {
        const d = d2(pt, target)
        if (d < best) {
          best = d
          nearest = lane
          at = pt.s
        }
      }
    }
    const cost = this.cost = this.outgoing.map(() => Infinity)
    // Penalise lanes with stranded vehicles, so a responding unit can
    // choose a parallel street instead of joining a stationary queue.
    const delayed = new Set(this.cars.filter(c => c.stalled > 4 || c.impact).map(c => c.lane))
    // A binary heap only revisits junctions whose cost just improved.
    // Dispatch shares this distance table across all pursuing police units.
    const heap=[]
    const enqueue=(node,d)=>{
      let i=heap.length
      while(i){
        const parent=(i-1)>>1
        if(heap[parent].d<=d)break
        heap[i]=heap[parent];i=parent
      }
      heap[i]={node,d}
    }
    cost[nearest.from] = at
    cost[nearest.to] = nearest.axis.length - at
    this.targetRoad = nearest.road
    enqueue(nearest.from,at)
    enqueue(nearest.to,cost[nearest.to])
    while(heap.length){
      const {node:from,d:shortest}=heap[0],tail=heap.pop()
      if(heap.length){
        let i=0
        while(2*i+1<heap.length){
          let child=2*i+1
          if(child+1<heap.length&&heap[child+1].d<heap[child].d)child++
          if(heap[child].d>=tail.d)break
          heap[i]=heap[child];i=child
        }
        heap[i]=tail
      }
      if(shortest!==cost[from])continue
      for(const l of this.outgoing[from]){
        const next=shortest+l.axis.length+(delayed.has(l.reverse)?80:0)
        if(next>=cost[l.to])continue
        cost[l.to]=next
        enqueue(l.to,next)
      }
    }
  }

  responseDistance(c) {
    if (c.officer || d2(c, this.lastPosition) < 24 ** 2) return sqrt(d2(c.officer || c, this.lastPosition))
    const lane = c.joining ? c.next : c.lane
    const remaining = lane.axis.length - (c.joining ? 0 : c.pos + 7.6)
    if (lane.road === this.targetRoad) {
      const direct = remaining - this.cost[lane.to]
      if (direct >= 0) return direct
    }
    return remaining + this.cost[lane.to]
  }

  dispatch(p) {
    const units = this.cars.filter(c => c.kind === 'police' && !c.owned)
    this.inSight = this.witness(p)
    this.report = false
    if (this.inSight) this.observe(p)
    const unseen = this.time - this.lastSeen
    this.searching = unseen > 2
    if (this.searching) {
      this.escapeProgress = clamp((unseen - 2) / (10 + this.stars * 3), 0, 1)
      if (this.escapeProgress >= 1) {
        this.resetPolice()
        return
      }
      this.searchRadius = 52 + this.stars * 11 + this.escapeProgress * 32
      this.lastPosition = this.searchCenter
    }
    this.routeTo(this.lastPosition)
    units.sort((a, b) => this.responseDistance(a) - this.responseDistance(b))
    units.forEach((c, i) => { c.siren = i < this.stars || !!c.officer })
  }

  // Sweep distinct nearby corners once at the last reported location. The
  // unknown player position is never used to pick destinations.
  sweep(unit) {
    if (!this.searching || d2(unit, this.searchCenter) > this.searchRadius ** 2) return this.lastPosition
    const t = this.time - this.lastSeen
    const phase = Math.floor(t / 5)
    if (unit.sweepPhase !== phase || unit.sweepOrigin !== this.searchCenter) {
      unit.sweepPhase = phase
      unit.sweepOrigin = this.searchCenter
      unit.searchPoint = this.searchCenter
      for (let i = 0; i < 8; i++) {
        const yaw = unit.seed * 2.4 + phase * 1.4 + i * PI / 4
        const goal = offset({...this.searchCenter, yaw}, 0, min(14 + 2 * t, this.searchRadius))
        if (!this.world.blocked(goal.x, goal.z, 0.5)) { unit.searchPoint = goal; break }
      }
    }
    return unit.searchPoint
  }

  choose(c) {
    const options = c.lane.next
    if (!c.siren) {
      // Prefer to continue along a boulevard or lightly trafficked street.
      const weights = options.map(l => {
        const straight = cos(l.track.start.yaw - c.lane.track.end.yaw)
        const busy = this.cars.some(other => other.lane === l && !other.parked && other.pos < 13)
        return (1.2 + straight * 0.75) * (busy ? 0.32 : 1)
      })
      let pick = this.rand() * weights.reduce((sum, v) => sum + v, 0)
      return options.find((l, i) => (pick -= weights[i]) <= 0) || options[0]
    }
    if (this.searching && d2(c, this.searchCenter) < this.searchRadius ** 2) {
      const point = this.sweep(c)
      return options.reduce((a,b) => d2(a.track.end, point) < d2(b.track.end, point) ? a : b)
    }
    if (c.lane.road === this.targetRoad && !this.searching) return c.lane.reverse
    const cost = l => l.road === this.targetRoad ? 0 : l.axis.length + this.cost[l.to]
    return options.reduce((a, b) => cost(a) <= cost(b) ? a : b)
  }

  dismount(c) {
    if(onBridge(c,3.5))return
    const side = offset(c, -1.62)
    const pt = this.world.blocked(side.x, side.z, 0.32) ? offset(c, 1.62) : side
    c.officer = {...pt, kind: 'officer', seed: ++this.serial, speed: 0, car: c}
    if (this.reserved[c.lane.to] === c) this.reserved[c.lane.to] = null
    c.speed = 0
    c.occupied = false
    this.people.push(c.officer)
  }

  walkToward(a, target, pace, dt) {
    const yaw = tangent(a, target)
    for (const turn of [0, 0.48, -0.48, 1.03, -1.03, 1.58, -1.58]) {
      const heading = yaw + turn
      const dx = sin(heading), dz = cos(heading)
      if (this.harbour.blocked(a.x+dx*.48,a.z+dz*.48)||this.world.blocked(a.x + dx * 0.48, a.z + dz * 0.48, 0.3) ||
          this.world.obstacle?.(a.x + dx * 0.48, a.z + dz * 0.48, 0.3)) continue
      a.speed = pace
      a.x += dx * pace * dt
      a.z += dz * pace * dt
      a.yaw += clamp(angle(heading, a.yaw), -dt * 9, dt * 9)
      return
    }
    a.speed = 0
  }

  // A bounded, local foot route around a blocked alley. A clear straight
  // approach needs no search. Replan at most once per second per officer.
  footRoute(a, goal) {
    const spacing = 2, range = 22, width = range * 2 + 1
    const start = range * width + range
    const point = i => ({x:a.x + spacing * (i % width - range),
      z:a.z + spacing * (Math.floor(i / width) - range)})
    const parent = new Int16Array(width * width).fill(-1)
    parent[start] = start
    const queue = [start]
    let best = start, distance = d2(a, goal)
    for (let i = 0; i < queue.length && i < 1100 && distance > 3; i++) {
      const from = queue[i]
      for (const shift of [width, -width, 1, -1]) {
        const next = from + shift
        if (parent[next] !== -1 || !((next % width) && (next % width !== width - 1))) continue
        const pt = point(next)
        if (this.world.blocked(pt.x, pt.z, 0.56)) {
          parent[next] = -2
          continue
        }
        parent[next] = from
        queue.push(next)
        const d = d2(pt, goal)
        if (d < distance) { best = next; distance = d }
      }
    }
    const steps = []
    for (let i = best; i !== start; i = parent[i]) steps.push(point(i))
    return steps
  }

  officer(a, p, dt) {
    const c = a.car
    const r=this.transport?.railState
    const trail=this.stars&&r?.stage==='hall'&&!r.lift&&!this.searching
    if(a.stair||trail&&d2(a,r.station)<11**2){
      const station=a.stair||r.station,here=streetLocal(station,a.x,a.z)
      if(!a.stair&&abs(here.u)<1.39&&here.v<3.09&&here.v>.97){
        a.stair=station
        a.slope=stairPlan(this.world,station)
      }
      if(a.stair){
        const follow=trail&&r.station===station
        const aim=follow?streetLocal(station,p.x,p.z):{u:0,v:3.08}
        const toward=(aim.v-here.v)>0?1:-1
        const turn=station.yaw+(toward===1?0:PI)
        a.yaw+=clamp(angle(turn,a.yaw),-dt*8,dt*8)
        const near=follow&&d2(a,p)<1.55**2
        const stride=near?0:dt*3.43
        const u=here.u+clamp(clamp(aim.u,-1.09,1.09)-here.u,-stride*.75,stride*.75)
        const v=here.v+clamp(aim.v-here.v,-stride,stride)
        const pt=streetPoint(station,u,v)
        a.x=pt.x;a.z=pt.z;a.stairY=a.slope.level(v)
        a.speed=near?0:3.43
        if(!follow&&v>2.69){a.stair=a.slope=null;a.replan=0}
        return near
      }
    }
    const retreat = !this.stars || d2(c, this.lastPosition) > 72 ** 2 && d2(a, this.lastPosition) > 35 ** 2
    const goal = retreat ? c : trail ? streetPoint(r.station,0,2.24) : this.inSight ? this.searchCenter : this.sweep(a)
    if (retreat && d2(a, c) < 2.8 ** 2) {
      c.officer = null
      c.occupied = !c.owned || c.taken
      this.remapCar(c)
      this.people.splice(this.people.indexOf(a), 1)
      return false
    }
    const reach = p.mode === 'foot' ? 1.85 : 2.95
    if (!retreat && d2(a, p) < reach ** 2 && abs(p.speed) < (p.mode === 'foot' ? 8 : 2.5) && this.visible(a, p)) {
      a.speed = 0
      a.yaw = tangent(a, p)
      return true
    }
    if (!a.replan || this.time >= a.replan || a.retreat !== retreat) {
      a.retreat = retreat
      a.replan = this.time + 1
      a.route = this.visible(a, goal) ? [] : this.footRoute(a, goal)
    }
    while (a.route.length && d2(a, a.route[a.route.length-1]) < 0.95) a.route.pop()
    const target = a.route[a.route.length-1] || goal
    const pace = retreat ? 4.7 : this.searching ? 3.6 : 5.5 + this.stars * 0.35
    if (d2(a, target) > (a.route.length ? 0.8 : 1.3) ** 2) this.walkToward(a, target, pace, dt)
    else a.speed = 0
    return false
  }


  plan(c, p) {
    const {lane, siren, track, joining} = c
    const remain = track.length - c.pos
    let target = siren ? 18 + 1.9 * this.stars : c.pace
    const stop = (gap, decel = 4) => { target = min(target, sqrt(max(0, gap * 2 * decel))) }
    const dx = sin(c.yaw), dz = cos(c.yaw)
    let yielding = false
    if (!joining && lane.road.rural) {
      // Estimate lateral acceleration from heading change over each upcoming
      // section. Brake before a hairpin, not halfway into it.
      let at = sample(track, c.pos)
      for (let look = 10; look <= 50 && look < remain; look += 10) {
        const ahead = sample(track, c.pos + look)
        const curve = abs(angle(ahead.yaw, at.yaw))
        if (curve > 0.025) target = min(target, sqrt((siren ? 60 : 35) / curve + 7 * (look - 10)))
        at = ahead
      }
    }
    if (!joining && remain < 80) {
      if (!c.next || siren && remain > 10) c.next = this.choose(c)
      const bend = abs(angle(lane.track.end.yaw, c.next.track.start.yaw))
      const cornerSpeed = clamp(10 - bend * 3.5, 3.3, 10)
      target = min(target, sqrt(cornerSpeed ** 2 + remain * 8))
      // Reserve the crossing before turning. Two opposing left turns may
      // share a green light, but must never block each other nose to nose.
      if (remain < max(18, c.speed ** 2 / 8 + 3) + lane.stop) {
        const owner = this.reserved[lane.to]
        const clear = siren || this.green(lane.to, lane.track.end.yaw)
        if (owner === c && !clear && remain > lane.stop + 0.7 + c.speed ** 2 / 9) {
          this.reserved[lane.to] = null
          stop(remain - lane.stop)
        } else if (!owner && clear && !this.cars.some(other => !other.parked && !other.taken &&
          other.lane === lane && !other.joining && other.pos > c.pos)) {
          this.reserved[lane.to] = c
        } else if (owner !== c) stop(remain - lane.stop)
      }
    } else if (joining) target = min(target, c.cornerSpeed)
    if (siren && this.searchCenter && (this.searching || this.inSight && (p.mode === 'foot' || abs(p.speed) < 3.5))) {
      const distance = sqrt(d2(c, this.searchCenter))
      if (distance < 34) stop(distance - (this.searching || p.mode === 'foot' ? 15 : 7), 7)
      if (c.speed < 1.2 && distance < (c.stalled > 2 ? 42 : 21)) {
        this.dismount(c)
        return
      }
    }
    let pass = null, opposing = false, shoulder = true
    const consider = (other, person) => {
      const x = other.x - c.x, z = other.z - c.z
      const along = x * dx + z * dz
      const lateral = z * dx - x * dz
      let side = abs(lateral)
      if (along < -6 || along > 55 || side > 7) return
      if (lateral > 1.5 && lateral < 3 && along < 16) shoulder = false
      if (lateral + c.side < -1.1 && along < 22 + max(0, other.speed) * 2) opposing = true
      if (person && along > 0 && along < 24) {
        const delay = clamp((along - 2) / max(c.speed, 2), 0, 1.8)
        side = min(side, abs(lateral + other.speed * sin(c.yaw - other.yaw) * delay))
      }
      if (!siren && other.siren && side < 5 && along < 18) yielding = true
      if (!person && !joining && remain > 22 && along > 4 && along < 17 &&
          abs(lateral + c.side) < 1.1 && (other.parked || other.officer || siren && other.speed < 5)) pass = other
      const body=profile(c),leader=person?null:profile(other.vehicle||other)
      if (side > body.width+(person?.445:leader.width+.1) || along <= 0.25) return
      const ahead = person ? 0 : max(0, other.speed * cos(other.yaw - c.yaw))
      const gap = along - body.length - (person ? 1.03 : leader.length+1.02)
      // Distance required if the leader suddenly brakes. A short reaction
      // allowance avoids repeatedly opening and closing a gap in slow queues.
      target = min(target, sqrt(max(0, ahead ** 2 + 10 * (gap - c.speed * (siren ? 0.2 : 0.55)))))
    }
    if (!p.deck && !p.inside && !p.metro && !p.swim && (p.mode==='foot'||p.mode==='car')) consider(p, p.mode === 'foot')
    for (const other of this.cars) {
      if (c === other || other.taken) continue
      if (d2(other, c) > 55 ** 2) continue
      if (!siren && other.siren && d2(c, other) < 17 ** 2) yielding = true
      consider(other, false)
    }
    for (const a of this.people) if (d2(a, c) < 25 ** 2) consider(a, true)
    if (yielding && !joining && remain > 15) target = min(target, 4.5)
    if (pass && !opposing && (siren || c.stalled > 1.5)) c.passing = pass
    if (c.passing && (remain < 9 || joining || c.passing.taken || d2(c,c.passing)>25**2 ||
        (c.passing.x - c.x) * dx + (c.passing.z - c.z) * dz < -6)) c.passing = null
    c.pull = c.passing ? -2.55 : yielding && shoulder && !joining && remain > 15 ? 0.55 : 0
    if (c.passing) target = min(target, siren ? 11 : 6)
    if(lane.road.bridge?.lift&&this.harbour.closed)stop(this.harbour.carStop(c))
    c.target = target < 0.01 ? 0 : target
  }

  drive(c, dt) {
    if (c.hold > 0) { c.hold -= dt; return }
    c.stalled = c.speed < 0.4 ? (c.stalled || 0) + dt : 0
    c.braking = c.target < c.speed - 0.3 || c.target < 0.2
    const body=profile(c)
    const accel=c.siren?5:clamp(1.02+body.power*.011,1.63,3.09)
    const grip=body.grip*(1-.21*(this.wetness||0))
    c.speed += clamp(c.target-c.speed,-dt*min(grip,c.target<.5?8:5),dt*accel)
    const prev = c.pos
    if(c.lane.road.bridge?.lift&&this.harbour.closed){
      const allowed=this.harbour.carStop(c)
      if(allowed<=c.speed*dt){c.speed=0;c.braking=true;return}
    }
    c.pos += c.speed * dt
    if (!c.joining && c.pos > c.track.length - c.lane.stop + 0.7 && this.reserved[c.lane.to] !== c) {
      c.pos = max(prev, c.track.length - c.lane.stop + 0.7)
      c.speed = 0
    }
    if (c.pos >= c.track.length && (c.joining || this.reserved[c.lane.to] === c)) {
      c.pos -= c.track.length
      if (c.joining) {
        if (this.reserved[c.lane.to] === c) this.reserved[c.lane.to] = null
        c.lane = c.next
        c.track = c.lane.track
        c.next = null
        c.pace = c.speedFactor * c.lane.road.limit / 3.6
      } else {
        c.next ??= this.choose(c)
        const end = c.lane.track.end, start = c.next.track.start
        c.track = connector(end, start)
        c.cornerSpeed = clamp(10 - abs(angle(end.yaw, start.yaw)) * 3.5, 3.3, 10)
      }
      c.joining = !c.joining
    }
    c.side += clamp((c.pull || 0) - c.side, -dt, dt)
    const pt = offset(sample(c.track, c.pos), c.side)
    c.steer = clamp(angle(pt.yaw, c.yaw) / max(dt * c.speed, 0.01) * 3.8, -1, 1)
    if (c.rejoining) {
      const delta = angle(pt.yaw, c.yaw), distance = sqrt(d2(c, pt))
      if (abs(delta) > dt * 1.6 || distance > dt * (abs(c.speed) + 1.8)) {
        const u = min(1, dt * (abs(c.speed) + 1.8) / max(distance, 0.001))
        c.x += (pt.x - c.x) * u
        c.z += (pt.z - c.z) * u
        c.yaw += clamp(delta, -dt * 1.6, dt * 1.6)
        return
      }
      c.rejoining = false
    }
    Object.assign(c, pt)
  }

  lookAhead(a, p) {
    a.follow = 1
    a.dodge = 0
    const dx = sin(a.yaw), dz = cos(a.yaw)
    // Match a slower walker when passing would push us into the street.
    for (const b of this.people) {
      if (a === b || d2(a, b) > 2.4 ** 2) continue
      const x = b.x - a.x, z = b.z - a.z
      const gap = dx * x + dz * z, side = dx * z - dz * x
      if (gap < 0 || abs(side) > 0.78) continue
      if (b.speed < 0.3 || cos(a.yaw - b.yaw) < 0) {
        a.dodge = side > 0 && a.side > -0.15 ? -0.7 : 0.7
      } else if (gap < 1.55) a.follow = min(a.follow, clamp((gap - 0.7) * 1.4, 0.15, 1))
    }
    // Only react to a vehicle on an actual collision course. A parallel
    // traffic stream should not send the entire sidewalk running.
    const threat = c => {
      if (abs(c.speed) < 4 || d2(a, c) > 32 ** 2) return false
      const x = a.x - c.x, z = a.z - c.z
      const vx = c.speed * sin(c.yaw) - dx * a.speed, vz = c.speed * cos(c.yaw) - dz * a.speed
      const t = (x * vx + z * vz) / (vx * vx + vz * vz || 1)
      if (t < 0 || t > 1.05 || (x - vx * t) ** 2 + (z - vz * t) ** 2 > 2.05 ** 2) return false
      const side = z * sin(c.yaw) - x * cos(c.yaw)
      a.threat = offset(c, side >= 0 ? -4 : 4, c.speed * t)
      a.panic = 0.8 + 0.4 * this.rand()
      return true
    }
    if (p.mode === 'car' && threat(p)) return
    if (a.cross || a.displaced) this.cars.some(c => !c.taken && threat(c))
  }

  // Reserve a bench only from the front. Avoid crossing a carriageway or
  // walking through a seat to reach it. Release the seat on departure.
  tryBench(a) {
    if(!this.world.benches||a.joining||a.cross||a.pace>2||a.seatCooldown>this.time)return
    const bench=this.world.benches.find(b=>d2(b.approach,a)<1.16 &&
      (a.x-b.x)*sin(b.yaw)+(a.z-b.z)*cos(b.yaw)>.79&&
      !this.people.some(p=>p!==a&&(p.bench===b||d2(p,b.approach)<.81))&&
      !this.cars.some(c=>d2(c,b.approach)<4.6))
    if(!bench)return
    a.bench=bench
    a.sit=0
    a.seatedTime=0
    a.seatedFor=7+(a.seed*37%13)
    a.seatFrom={x:a.x,z:a.z,yaw:a.yaw}
    a.rest=0
  }

  benchRest(a,dt){
    const b=a.bench,f=a.seatFrom
    a.seatedTime+=dt
    const t=a.seatedTime
    if(a.panic>0||a.hit>0)a.seatedFor=Math.min(t,a.seatedFor)
    const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
    const approach=smooth(t/.85),sit=smooth((t-.8)/.88)
    const exit=smooth((t-a.seatedFor)/(a.panic>0?.22:.89))
    a.sit=sit*(1-exit)
    a.speed=0
    a.yaw=f.yaw+angle(b.yaw,f.yaw)*smooth(t/.99)
    const u=1-(1-approach)*(1-exit)
    a.x=f.x+(b.approach.x-f.x)*u-sin(b.yaw)*.968*a.sit
    a.z=f.z+(b.approach.z-f.z)*u-cos(b.yaw)*.968*a.sit
    if(exit>=1){
      a.bench=null
      a.displaced=true
      a.seatCooldown=this.time+23
    }
  }

  clearFootway(a,dt){
    // Evacuate by the nearest tower, including walkers midway across
    // when the warning sounded. Keep the lane progress in sync on retreat.
    const offset=a.x-liftSite.x,dir=Math.sign(offset)||1
    const along=sin(a.track?.start.yaw??a.yaw)
    const gap=liftSite.gate+1.84-abs(offset)
    if(gap>0){
      const speed=4.12+(a.seed%11)*.092
      const dx=dir*min(speed*dt,gap+.001)
      a.yaw+=clamp(angle(dir*PI/2,a.yaw),-dt*9,dt*9)
      const z=a.z+clamp((liftSite.z+(a.z>=liftSite.z?9.8:-9.8))-a.z,-dt*.95,dt*.95)
      if(!this.world.blocked(a.x+dx,z,.3)){a.x+=dx;a.z=z}
      else if(!this.world.blocked(a.x+dx,a.z,.3))a.x+=dx
      else a.z=z
      if(a.track)a.pos=clamp(a.pos+dx*along,0,a.track.length)
      a.rest=0;a.panic=0;a.speed=speed
      return true
    }
    if(dir*along<0&&abs(offset)<liftSite.gate+2.16){
      a.speed=0
      a.yaw+=clamp(angle(-dir*PI/2,a.yaw),-dt*5,dt*5)
      return true
    }
    return false
  }
  walk(a, p, dt) {
    if(this.harbour.closed&&onBridge(a,3)&&this.clearFootway(a,dt))return
    if (a.panic <= 0 && (a.seed + this.tick) % 12 === 0) this.lookAhead(a, p)
    if(a.bench){this.benchRest(a,dt);return}
    if (a.panic > 0) {
      a.panic -= dt
      const threat = a.threat || p
      this.walkToward(a, {x: 2 * a.x - threat.x, z: 2 * a.z - threat.z}, 4.5, dt)
      if (a.panic <= 0) a.threat = null
      a.displaced = true
      return
    }
    if (a.displaced) {
      const dest = offset(sample(a.track, a.pos), a.side)
      if (d2(a, dest) > 0.3) {
        this.walkToward(a, dest, a.pace, dt)
        return
      }
      a.displaced = false
    }
    if((a.seed+this.tick)%30===0&&(a.seed*13+Math.floor(this.time/8))%5<2){
      this.tryBench(a)
      if(a.bench)return
    }
    if (a.rest > 0) {
      a.rest -= dt
      a.speed = 0
      return
    }
    if(a.track===this.prom && a.pos>=a.track.length)a.pos=0
    if (a.pos >= a.track.length) {
      const lane = a.lane
      if (a.joining) {
        a.lane = a.next
        a.track = a.lane.walk
        a.cross = a.joining = false
      } else {
        if (!a.waiting) a.cross = lane.corner.road.rural || lane.corner === lane.reverse || this.rand() < 0.52
        a.next = a.cross ? lane.reverse : lane.corner
        const phase = this.signalPhase(lane.to, lane.axis.end.yaw)
        const signal = this.outgoing[lane.to].length >= 3
        const unsafe = c => !c.parked && d2(c, a) < max(12, abs(c.speed) * 2.5) ** 2 && abs(c.speed) > 1.5 &&
          (c.speed * cos(tangent(c, a) - c.yaw) > 1)
        if (a.cross && ((signal && (phase < 10.2 || phase > 13.3)) ||
          (p.mode === 'car' && unsafe(p)) || this.cars.some(unsafe))) {
          a.waiting = true
          a.rest = 0.55
          a.speed = 0
          a.yaw = lane.axis.end.yaw - PI / 2
          return
        }
        a.waiting = false
        a.track = a.cross ? path([{...lane.walk.end}, {...a.next.walk.start}]) :
          connector(lane.walk.end, a.next.walk.start, true)
        a.joining = true
      }
      a.pos = 0
    }
    a.speed = a.cross ? 2.25 : a.pace * (a.follow || 1)
    a.pos += dt * a.speed
    const center=sample(a.track,a.pos)
    const pt = offset(center, a.side + (a.dodge || 0))
    if(this.world.obstacle?.(pt.x,pt.z,.32) || this.world.blocked(pt.x,pt.z,.32)){
      for(const shift of [.55,-.55,1,-1]){
        const alt=offset(center,a.side+shift)
        if(!this.world.obstacle?.(alt.x,alt.z,.32)&&!this.world.blocked(alt.x,alt.z,.32)){
          Object.assign(pt,alt)
          break
        }
      }
    }
    const dx=pt.x-a.x,dz=pt.z-a.z
    const f=min(1,dt*a.speed*1.42/(sqrt(dx*dx+dz*dz)||1))
    if(!this.harbour.blocked(a.x+dx*f,a.z+dz*f)&&!this.world.blocked(a.x+dx*f,a.z+dz*f,.27)){
      a.x+=dx*f
      a.z+=dz*f
    }else this.walkToward(a,pt,a.speed,dt)
    a.yaw += clamp(angle(pt.yaw, a.yaw), -dt * 7, dt * 7)
    if (!a.joining && this.rand() < dt * 0.044) a.rest = 1 + this.rand() * 4
  }


  collide(p) {
    resolveContacts(this, p)
  }

  separateWalkers(){
    for(let i=0;i<this.people.length;i++){
      const a=this.people[i]
      for(let j=0;j<i;j++){
        const b=this.people[j],dx=b.x-a.x,dz=b.z-a.z
        if(abs(dx)>.72||abs(dz)>.72||a.inside!==b.inside&&!!(a.inside||b.inside))continue
        const d=sqrt(dx*dx+dz*dz)
        if(d>=.72||d===0)continue
        const scale=(.72-d)*.5/d
        for(const actor of [a,b]){
          if(actor.bench||actor.stair)continue
          const m=actor===a?-scale:scale,x=actor.x+dx*m,z=actor.z+dz*m
          if(!this.harbour.blocked(x,z)&&!this.world.blocked(x,z,.31)){actor.x=x;actor.z=z}
        }
      }
    }
  }

  step(dt, p, density = 1) {
    this.player = p
    this.time += dt
    this.tick++
    this.harbour.step(this,p,dt)
    this.driving(dt, p)
    // Hidden street traffic keeps its lane reservations, motion and search
    // timers. Integrate less often while the streets are completely occluded.
    const hidden=p.metro&&this.transport?.enclosed||p.mode==='plane'&&p.y>90
    if(hidden&&!this.stars&&(this.streetDebt||0)+dt<.099){
      this.streetDebt=(this.streetDebt||0)+dt
      return
    }
    if(this.streetDebt){dt+=this.streetDebt;this.streetDebt=0}
    this.streetTick=(this.streetTick||0)+1
    // Reuse the sorted lane candidates while the player stays in a block.
    // Fast travel still reseeds immediately through arrive().
    if (this.streetTick % (hidden?4:this.economy?15:60) === 1 &&
        (!this.economy || !this.nearOrigin || d2(p,this.nearOrigin)>22**2)) this.nearby(p)
    if (this.streetTick % (hidden?3:this.economy?8:12) === 1) this.populate(p, clamp(density, 0.25, 1.5), 5)
    if (this.stars && (this.report || this.tick % (this.economy?8:15) === 0)) this.dispatch(p)
    for (const c of this.cars) {
      if (c.taken || recoverCar(this, c, dt) || c.parked || c.officer) continue
      // Off-screen traffic retains the same route, reservations and signals.
      // Stagger movement by persistent id, and carry time across tier changes.
      let elapsed=dt
      if(!hidden&&this.economy&&!c.siren&&!c.lane.road.bridge?.lift&&this.tick>1){
        const dist=d2(c,p)
        const stride=dist>164**2?4:dist>119**2?2:1
        if((this.tick+c.seed)%stride){c.debt=(c.debt||0)+dt;continue}
      }
      if(c.debt){elapsed+=c.debt;c.debt=0}
      if ((this.streetTick + c.seed) % (hidden?2:this.economy?4:6) === 0 || this.tick === 1) this.plan(c, p)
      if (!c.officer) this.drive(c, elapsed)
    }
    let detained = false
    for (let i = this.people.length - 1; i >= 0; --i) {
      const a = this.people[i]
      if (recoverPerson(this, a, dt)) continue
      if (a.kind === 'officer') {
        if(this.harbour.closed&&onBridge(a,2)&&this.clearFootway(a,dt))continue
        if (this.officer(a, p, dt)) detained = true
      } else {
        if(!hidden&&this.economy&&!a.panic&&!a.cross&&!a.displaced&&!a.bench){
          const dist=d2(a,p)
          const stride=dist>126**2?4:dist>83**2?2:1
          if((this.tick+a.seed)%stride&&!(this.harbour.closed&&onBridge(a,5))){
            a.debt=(a.debt||0)+dt
            continue
          }
        }
        this.walk(a,p,dt+(a.debt||0));a.debt=0
      }
    }
    if(this.tick%(this.economy?2:3)===0)this.separateWalkers()
    this.collide(p)
    this.arrestProgress = clamp(this.arrestProgress + dt * (detained ? 0.8 : -0.65), 0, 1)
    if (this.arrestProgress === 1) this.arrested = true
  }
}
