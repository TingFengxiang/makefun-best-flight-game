import { DEG, KT, STALL, angle, clamp, mix } from './config.js'
import { runway } from './terrain.js'

export function readyAircraft() {
  return {
    x: 0, z: 0, y: 145, heading: 0, roll: 0, pitch: 0,
    speed: 54, climb: 0, throttle: 0.67, fuel: 100, hull: 100,
    wind: 0, gust: 0, stalled: false, scrape: 0, grounded: false
  }
}

export function inStrip(x, z) {
  return z >= runway.z && z <= runway.end && Math.abs(x) < runway.width / 2
}

export function landingGrade(p) {
  const lateral = Math.abs(p.x)
  const bank = Math.abs(p.roll) / DEG
  const alignment = Math.abs(angle(p.heading)) / DEG
  const speed = p.speed * KT
  const sink = Math.abs(p.climb)
  if (bank > 32 || alignment > 28 || speed > 98 || sink > 7.5 || speed < 42) {
    return { grade: 'Crash', bonus: 0, damage: 100, reason: describeImpact(p) }
  }
  const stable = bank < 12 && alignment < 10 && speed < 74 && speed >= 50
  if (stable && lateral < 10 && sink <= 2.1 && speed < 68 && alignment < 6) {
    return { grade: 'Silk', bonus: 2500, damage: 0 }
  }
  if (stable && lateral < 20 && sink <= 4.1) {
    return { grade: 'Clean', bonus: 1600, damage: 0 }
  }
  return { grade: 'Rough', bonus: 500, damage: 30 }
}

function detectGroundContact(g, dt) {
  const p = g.plane
  p.scrape = Math.max(0, p.scrape - dt)
  const ground = g.world.height(p.x, p.z)
  if (p.y > ground) return
  if (inStrip(p.x, p.z)) {
    const result = landingGrade(p)
    g.touchdown = touchdownData(p)
    if (g.index < g.targets.length) {
      result.reason = 'Rescue route incomplete'
      result.damage = 100
    }
    p.y = 0
    p.hull = Math.max(0, p.hull - result.damage)
    if (p.hull <= 0) g.failure = result.reason || 'Hull lost on touchdown'
    else {
      p.grounded = true
      g.landing = result
    }
    return
  }
  const ahead = g.world.height(p.x + Math.sin(p.heading) * 5, p.z + Math.cos(p.heading) * 5)
  const impact = (ahead - ground) * p.speed / 5 - p.climb
  if (impact > 8 || Math.abs(p.roll) > 0.65 || ground < 0.15 || p.stalled) {
    p.hull = 0
    g.failure = ground < 0.15 ? 'Off-strip touchdown' : 'Mountain impact'
    return
  }
  if (p.scrape === 0) {
    p.hull = Math.max(0, p.hull - 22 - Math.max(0, impact) * 3)
    if (!p.hull) g.failure = 'Hull breached'
    p.scrape = 1.4
    g.combo = 1
    g.spray = 0.5
    g.sound('hit')
  }
  p.y = ground + 0.25
  p.climb = 5
  p.pitch = 0.13
}

export function crosswind(g) {
  const t = g.elapsed + (g.seed % 741) * 0.73
  const strength = g.sortie.gust * g.difficulty.wind
  const pulse = Math.sin(t * 1.38) * Math.max(0, Math.sin(t * 0.64))
  const shear = clamp(0.24 + g.plane.y / 110, 0.24, 1)
  g.plane.gust = strength * pulse * shear * 0.57
  g.plane.wind = strength * shear * (Math.sin(t * 0.26) * 0.74 + 0.21) + g.plane.gust
}

// Controls demand an attitude. Releasing them levels the wings and trims for cruise.
export function integrateFlight(g, input, dt) {
  const p = g.plane
  crosswind(g)
  p.throttle = clamp(p.throttle + input.power * dt * 0.32, 0, 1)
  p.fuel = Math.max(0, p.fuel - (0.25 + p.throttle * 0.55) * g.difficulty.fuel * dt)
  if (!p.fuel) p.throttle = 0

  const trim = 1 - Math.exp(-dt * 3.6)
  const authority = clamp(p.speed / STALL, 0.52, 1)
  p.roll = mix(p.roll, input.bank * 54 * DEG, trim * authority)
  p.pitch = mix(p.pitch, input.pitch * 19 * DEG, trim * authority)
  const cruise = p.fuel > 0 ? 15 + 58 * p.throttle : 0
  const drag = (cruise - p.speed) * 0.39 - 2.7 * p.roll ** 2
  p.speed = clamp(p.speed + (drag - 9.81 * Math.sin(p.pitch)) * dt, 13, 89)
  p.stalled = p.speed < STALL

  // Coordinated bank, with a small rudder assist at cruise speed.
  const turn = 12.3 * Math.tan(p.roll) / p.speed
  p.heading = angle(p.heading + turn * dt)
  const lift = clamp((p.speed / STALL) ** 2, 0.1, 1)
  const sink = (1 - lift * Math.cos(p.roll)) * 18
  const vertical = p.speed * Math.sin(p.pitch) * lift - sink + 0.09 * p.gust
  p.climb = mix(p.climb, vertical, 1 - Math.exp(-dt * 3))
  const horizontal = Math.cos(p.pitch) * p.speed
  p.x += (Math.sin(p.heading) * horizontal + p.wind) * dt
  p.z += Math.cos(p.heading) * horizontal * dt
  p.y += p.climb * dt
  if (p.y > 1120) {
    p.y = 1120
    p.climb = Math.min(0, p.climb)
  }
  detectGroundContact(g, dt)
  if (Math.abs(p.x) > 2300 || p.z > 8300 || p.z < -3000) g.failure = 'Outside the rescue sector'
  if (!p.fuel && p.speed < STALL) g.failure = 'Out of fuel'
}

export function brakeOnSnow(p, dt) {
  p.speed = Math.max(0, p.speed - dt * 14)
  p.z = Math.min(runway.end, p.z + p.speed * dt)
  p.pitch *= 0.91
  p.roll *= 0.91
  p.heading *= 0.93
  p.throttle = 0
  p.climb = 0
}

// Freeze approach data at first ski contact, before the rollout resets speed.
export function touchdownData(p) {
  return {
    speed: p.speed * KT,
    descent: Math.max(0,-p.climb),
    alignment: Math.abs(angle(p.heading))/DEG,
    offset: Math.abs(p.x),
    bank: Math.abs(p.roll)/DEG
  }
}

export function describeImpact(p) {
  const d = touchdownData(p)
  if (d.bank > 32) return 'Wing strike'
  if (d.alignment > 28) return 'Runway misalignment'
  if (d.speed > 98) return 'Excess speed'
  if (d.speed < 42) return 'Stalled on final'
  return 'Hard impact'
}

// Early warnings sample the upcoming terrain along the velocity vector.
// Ground contact itself is always tested at the aircraft's current position.
export function terrainWarning(g) {
  const p = g.plane
  if (p.grounded || p.scrape > 0) return ''
  const vx = Math.sin(p.heading)*p.speed + p.wind
  const vz = Math.cos(p.heading)*p.speed
  const final = g.index === g.targets.length &&
    Math.abs(p.x)<65 && p.z>runway.z-250 && p.z<runway.end
  const beyond = Math.abs(p.x+vx*5) > 2300 || p.z+vz*5>8300 || p.z+vz*5< -3000
  if (beyond) return 'SECTOR EDGE   /   TURN'
  if (p.y > 1070) return 'ALTITUDE LIMIT'
  for (const time of [0.4,1.25,2.2]) {
    const x = p.x + vx*time
    const z = p.z + vz*time
    const clearance = p.y + p.climb*time - g.world.height(x,z)
    if (clearance>8 || (final && inStrip(x,z))) continue
    if (final && z<runway.z && clearance>1) continue
    return 'PULL UP   /   TERRAIN'
  }
  return ''
}
