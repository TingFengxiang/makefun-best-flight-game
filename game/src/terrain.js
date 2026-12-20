import { clamp, mix, TAU } from './config.js'
import { randomStream } from './rng.js'

export const runway = { x: 0, z: 4620, end: 5480, width: 60, y: 0, type: 'runway' }

function smooth(t) {
  t = clamp(t, 0, 1)
  return t * t * (3 - 2 * t)
}

export function waterway(z) {
  const lake = smooth((z - 2850) / 635) * smooth((6490 - z) / 800)
  const bend = 166 * Math.sin(z / 291 + 2.8) + 46 * Math.sin(z / 99)
  return {
    x: mix(bend, 36 * Math.sin(z / 230), lake),
    half: 48 + Math.cos(z / 145) * 11 + lake * (418 + 53 * Math.cos(z / 205))
  }
}

// Cross sections follow the riverbanks, with a flat ice bed and steepening walls.
function snowHeight(x, z, water) {
  const b = Math.abs(x - water.x) - water.half
  if (b < 0) return 0
  const side = Math.sign(x)
  const width = 312 + Math.sin(z / 285 + side) * 76
  const d = Math.max(0, Math.abs(x - water.x * 0.33) - width)
  const ridge = 0.52 + 0.16 * Math.sin(z / 358 + x / 290)
    + 0.12 * Math.sin(z / 163 + side * 7) + 0.07 * Math.sin(z / 62 + x / 97)
  const bank = 6 + 7 * Math.sin(x / 170 + z / 130) ** 2 + b * 0.044
  return smooth(b / 48) * (bank + ridge * d * smooth(d / 360))
}

// Collision uses the same triangles as the visible surface.
const spacing = 64
const start = -4608
const end = 9856
const offsets = [0, 36, 105, 209, 344, 522, 770, 1100, 1590, 2440, 3700]
const middle = offsets.length
function crossSection(z) {
  const w = waterway(z)
  const row = [{ x: w.x, y: 0, z }]
  for (const d of offsets) {
    const a = w.x - w.half - d
    const b = w.x + w.half + d
    row.unshift({ x: a, y: snowHeight(a, z, w), z })
    row.push({ x: b, y: snowHeight(b, z, w), z })
  }
  return row
}

function sampleSurface(rows, x, z) {
  const v = clamp((z - start) / spacing, 0, rows.length - 1.00001)
  const j = Math.floor(v)
  const t = v - j
  const a = rows[j], b = rows[j + 1]
  let i = 0
  while (i < a.length - 2 && x > mix(a[i + 1].x, b[i + 1].x, t)) i++
  const split = mix(a[i].x, b[i + 1].x, t)
  const y = mix(a[i].y, b[i + 1].y, t)
  const line = x < split ? a : b
  return y + (x - split) * (line[i + 1].y - line[i].y) / (line[i + 1].x - line[i].x)
}

function plantPineGroves(random, height) {
  const trees = []
  for (let i = 0; i < 1350; i++) {
    const z = start + random() * (end - start)
    const w = waterway(z)
    const side = random() < 0.5 ? -1 : 1
    const x = w.x + side * (w.half + 48 + random() ** 1.35 * 990)
    for (let n = 0; n < 18; n++) {
      const tx = x + (random() - 0.5) * 153
      const tz = z + (random() - 0.5) * 206
      const y = height(tx, tz)
      if (y < 4 || y > 540 || Math.abs(tx) < 150 && tz > 4100 && tz < 5800) continue
      trees.push({ x: tx, z: tz, y, size: 12 + random() * 20, tone: Math.floor(random() * 4), type: 'pine' })
    }
  }
  return trees
}

function buildVillage(random, height) {
  const homes = []
  // Chalets sit on terraces on both lake shores and at the river crossing.
  for (const [side, base, count] of [[1, 2990, 16], [-1, 3610, 11], [-1, 4550, 16],
    [1, 5150, 12], [1, 1220, 10], [-1, 2300, 10], [1, 5750, 28]]) {
    for (let i = 0; i < count; i++) {
      const z = base + i % 6 * 43 + random() * 18
      const w = waterway(z)
      const x = w.x + side * (w.half + 54 + Math.floor(i / 6) * 45 + random() * 10)
      homes.push({ x, z, y: height(x, z), size: 18 + random() * 9, type: 'house', tower: i === 3 })
    }
  }
  return homes
}

function whiteTeethRange(random) {
  const peaks = []
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 20; i++) {
      const bearing = TAU * (i + random() * 0.42) / 20
      const range = 18400 - layer * 4700 + random() * 1700
      peaks.push({
        x: Math.sin(bearing) * range,
        z: Math.cos(bearing) * range + 2900,
        y: (0.19 + random() * 0.165 - layer * 0.031) * range,
        width: (0.24 + random() * 0.19) * range,
        layer, seed: random() * 1e6
      })
    }
  }
  return peaks
}

export function createValley(seed) {
  const random = randomStream(seed)
  const rows = []
  for (let z = start; z <= end; z += spacing) rows.push(crossSection(z))
  const height = (x, z) => sampleSurface(rows, x, z)
  const strips = []
  for (let j = 0; j < rows.length - 1; j++) {
    const a = rows[j], b = rows[j + 1]
    const triangles = []
    for (let i = 0; i < a.length - 1; i++) {
      const ice = i === middle - 1 || i === middle
      for (const vertices of [[a[i], b[i + 1], a[i + 1]], [a[i], b[i], b[i + 1]]]) {
        const [u, v, w] = vertices
        const dx = v.z === u.z ? v : w
        const slope = v.z === w.z ? (v.y - w.y) / (v.x - w.x) : (dx.y - u.y) / (dx.x - u.x)
        triangles.push({
          vertices, ice, slope, tone: random(),
          x: (u.x + v.x + w.x) / 3, y: (u.y + v.y + w.y) / 3, z: a[0].z + 32
        })
      }
    }
    strips.push({ z: a[0].z, triangles, props: [] })
  }
  const trees = plantPineGroves(random, height)
  const village = buildVillage(random, height)
  for (const prop of trees.concat(village)) {
    strips[Math.floor((prop.z - start) / spacing)]?.props.push(prop)
  }
  return { height, strips, peaks: whiteTeethRange(random), seed }
}
