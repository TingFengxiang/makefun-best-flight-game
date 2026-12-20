import { angle, clamp, difficulties, sorties, STEP, TAU } from './config.js'
import { randomStream } from './rng.js'
import { runway } from './terrain.js'
import { brakeOnSnow, integrateFlight, readyAircraft } from './physics.js'

export function startSortie(world, choice, level, sound) {
  const sortie = sorties[choice]
  const targets = sortie.course.map(([x, z, y]) => ({
    type: y == null ? 'drop' : 'ring',
    radius: y == null ? 69 : sortie.radius,
    x, z, y: y ?? world.height(x, z)
  }))
  const fuelRings = sortie.fuel.map(([x, z, y]) => ({
    x, z, y, type: 'fuel', radius: 26, used: false
  }))
  return {
    world, choice, level, sortie, targets, fuelRings, sound,
    seed: world.seed, random: randomStream(world.seed + choice + 71),
    difficulty: difficulties[level], plane: readyAircraft(),
    index: 0, score: 0, combo: 1, best: 1, clean: 0, elapsed: 0,
    log: [], timeBonus: 0, particles: [], crates: [], reload: 0, spray: 0, exhaust: 0,
    failure: '', landing: null, rollout: 0, message: '', messageTime: 0,
    cockpit: false, phase: 'brief', grade: '', muted: false
  }
}

export function guidance(g) {
  const p = g.plane
  const target = g.targets[g.index] || runway
  let dz = target.z - p.z
  if (target === runway && dz < 0 && p.z < runway.end) dz = Math.min(runway.end - p.z, 200)
  const dx = target.x - p.x
  return {
    target, distance: Math.hypot(dx, dz),
    bearing: angle(Math.atan2(dx, dz) - p.heading),
    delta: target.y - p.y
  }
}

function message(g, text, duration = 1.7) {
  g.message = text
  g.messageTime = duration
}

function burst(g, t, color) {
  if (t.type !== 'drop') g.flash = { color, seed: g.index+g.seed, age: 0 }
  for (let i = 0; i < 52; i++) {
    const a = TAU * g.random()
    const speed = 16 + g.random() * 20
    g.particles.push({
      x: t.x + Math.cos(a) * t.radius, y: t.y + Math.sin(a) * t.radius, z: t.z,
      vx: speed * Math.cos(a), vy: speed * Math.sin(a), vz: speed + 28,
      life: 0.8, size: 0.9, color
    })
  }
}

function awardRescue(g, t, accuracy) {
  const clean = accuracy < 0.61
  const base = t.type === 'drop' ? 900 : 600
  if (!clean) g.combo = 1
  const points = (clean ? base : base / 2) * g.combo
  g.score += points
  g.log.push({ type:t.type, time:g.elapsed, clean, points })
  if (clean) {
    g.combo = Math.min(5, g.combo + 1)
    g.clean++
    g.best = Math.max(g.combo, g.best)
  }
  g.index++
  g.sound('ring')
  burst(g, t, '#ffb72f')
  const title = t.type === 'drop' ? 'DELIVERED' : clean ? 'CENTRE HIT' : 'RING CLEAR'
  message(g, title + '   +' + points)
}

// Intersect the swept segment with the ring plane in either direction.
function ringError(t, old, p) {
  if (old.z === p.z || (t.z - old.z) * (t.z - p.z) > 0) return Infinity
  const k = (t.z - old.z) / (p.z - old.z)
  return Math.hypot(old.x + k * (p.x - old.x) - t.x, old.y + k * (p.y - old.y) - t.y) / t.radius
}

function checkGates(g, old) {
  const p = g.plane
  const t = g.targets[g.index]
  if (t?.type === 'ring') {
    const error = ringError(t, old, p)
    if (error <= 1) awardRescue(g, t, error)
    else if (error !== Infinity) {
      g.combo = 1
      message(g, 'MISSED   /   CIRCLE BACK')
    }
  }
  for (const f of g.fuelRings) {
    if (f.used || ringError(f, old, p) > 1) continue
    f.used = true
    p.fuel = Math.min(100, p.fuel + 32)
    g.sound('fuel')
    burst(g, f, '#3efaff')
    message(g, 'FUEL TOP-UP')
  }
}

// Short static-line deployment, followed by a drifting, constant-rate descent.
function releaseEnvelope(g) {
  const p = g.plane
  const t = g.targets[g.index]
  const fallTime = Math.max(0.15, (p.y - (t?.y || 0)) / 22)
  const coast = (1 - Math.exp(-2 * fallTime)) / 2
  return {
    fallTime,
    dx: p.speed * Math.sin(p.heading) * coast + p.wind * fallTime,
    dz: p.speed * Math.cos(p.heading) * coast
  }
}

export function predictDrop(g) {
  const t = g.targets[g.index]
  if (t?.type !== 'drop') return null
  const { dx, dz } = releaseEnvelope(g)
  const x = g.plane.x + dx - t.x
  const z = g.plane.z + dz - t.z
  return { x, z, ready: Math.hypot(x, z) <= t.radius && g.plane.y > t.y }
}

export function dropCrate(g) {
  if (g.phase !== 'flying' || g.reload > 0) return
  const t = g.targets[g.index]
  if (t?.type !== 'drop') {
    message(g, 'NO ACTIVE DROP ZONE', 1)
    return
  }
  const p = g.plane
  g.crates.push({
    type: 'crate', x: p.x, y: p.y, z: p.z,
    vx: Math.sin(p.heading) * p.speed, vz: Math.cos(p.heading) * p.speed,
    wind: p.wind, target: t, age: 0
  })
  g.reload = 1.25
  g.sound('drop')
  message(g, 'CHUTE DEPLOYED', 1)
}

function trackParachutes(g, dt) {
  for (const c of g.crates) {
    const travel = Math.exp(-2 * c.age) * (1 - Math.exp(-2 * dt)) / 2
    c.age += dt
    c.x += c.vx * travel + c.wind * dt
    c.z += c.vz * travel
    c.y -= 22 * dt
    const t = c.target
    if (c.y > Math.max(t.y, g.world.height(c.x, c.z))) continue
    c.done = true
    if (t !== g.targets[g.index]) continue
    const error = Math.hypot(c.x - t.x, c.z - t.z) / t.radius
    if (error <= 1) awardRescue(g, t, error)
    else {
      g.combo = 1
      message(g, 'DROP MISSED   /   RETRY')
    }
  }
  g.crates = g.crates.filter(c => !c.done)
}

function updateParticles(g, dt) {
  if (g.flash) g.flash.age += dt
  const p = g.plane
  g.exhaust -= dt
  g.spray -= dt
  if (g.exhaust < 0 || g.spray > 0) {
    g.exhaust = 0.07
    const snow = g.spray > 0
    const offset = (g.random() - 0.5) * (snow ? 6 : 1.2)
    g.particles.push({
      x: p.x + offset * Math.cos(p.heading), z: p.z - offset * Math.sin(p.heading),
      y: p.y + 0.9, vx: offset, vy: snow ? g.random() * 6 : -0.6, vz: 0,
      life: snow ? 0.68 : 0.32, size: snow ? 0.55 : 0.19, puff: true,
      color: snow ? '#fff' : '#bdd6ec'
    })
  }
  for (const f of g.particles) {
    f.x += f.vx * dt
    f.y += f.vy * dt
    f.z += f.vz * dt
    if (f.puff) f.size += dt * 1.1
    f.life -= dt
  }
  g.particles = g.particles.filter(f => f.life > 0)
}

function debrief(g) {
  const fast = g.elapsed <= g.sortie.par
  const ratio = g.clean / g.targets.length
  const perfect = g.landing?.grade === 'Silk'
  g.grade = g.failure ? 'C'
    : perfect && ratio === 1 && fast && g.plane.hull === 100 ? 'S'
    : ratio >= 0.7 && g.landing.grade !== 'Rough' && g.plane.hull >= 70 ? 'A'
    : ratio >= 0.4 ? 'B' : 'C'
  g.phase = 'result'
  g.sound(g.failure ? 'fail' : 'success')
}

export function tickMission(g, input) {
  const dt = STEP
  updateParticles(g, dt)
  if (g.landing) {
    g.rollout += dt
    brakeOnSnow(g.plane, dt)
    if (g.rollout > 2.6) debrief(g)
    return
  }
  const { x, y, z } = g.plane
  g.elapsed += dt
  g.messageTime -= dt
  g.reload -= dt
  integrateFlight(g, input, dt)
  if (g.failure) return debrief(g)
  if (g.landing) {
    g.timeBonus = Math.round(clamp(g.sortie.par - g.elapsed, 0, 60)) * 20
    g.score += g.landing.bonus + g.timeBonus
    g.spray = 2.2
    g.sound('snow')
    return
  }
  checkGates(g, { x, y, z })
  trackParachutes(g, dt)
}
