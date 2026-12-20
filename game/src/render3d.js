import { W, H, FOCAL, TAU, DEG, clamp, mix } from './config.js'
import { randomStream } from './rng.js'
import { runway } from './terrain.js'

function polygon(c, color, coords, stroke, width = 1) {
  c.beginPath()
  c.moveTo(coords[0], coords[1])
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  c.closePath()
  c.fillStyle = color
  c.fill()
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}

function oval(c, x, y, w, h, color) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, TAU)
  c.fillStyle = color
  c.fill()
}

function halo(c, x, y, r, color) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color + 'ff')
  light.addColorStop(0.25, color + '88')
  light.addColorStop(1, color + '00')
  c.fillStyle = light
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

function gradient(c, a, b, colors) {
  const g = c.createLinearGradient(0, a, 0, b)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

export function flightCamera(g) {
  const p = g.plane
  const cos = Math.cos(p.heading), sin = Math.sin(p.heading)
  const back = g.cockpit ? 0 : 23
  const lift = g.cockpit ? 2.7 : 7.3
  const horizon = (g.cockpit ? 300 : 293) + Math.tan(p.pitch) * FOCAL * 0.68
  const x = p.x - sin * back
  const z = p.z - cos * back
  const y = p.y + lift - back * Math.sin(p.pitch) * 0.68
  const depth = (u, v) => (u - x) * sin + (v - z) * cos
  function view(point) {
    const dx = point.x - x, dz = point.z - z
    return { right: dx * cos - dz * sin, up: point.y - y, d: dx * sin + dz * cos }
  }
  function project(point) {
    const q = view(point)
    const k = FOCAL / Math.max(0.1, q.d)
    return { x: W / 2 + k * q.right, y: horizon - k * q.up, d: q.d, k }
  }
  return { x, y, z, sin, cos, horizon, depth, view, project }
}

// Split polygons at the near plane before perspective division.
function groundPolygon(c, cam, vertices, fill, seam = false) {
  const list = vertices.map(cam.view)
  const xy = []
  let prev = list.at(-1)
  for (const q of list) {
    if ((prev.d > 1) !== (q.d > 1)) {
      const t = (1 - prev.d) / (q.d - prev.d)
      xy.push(640 + mix(prev.right, q.right, t) * FOCAL,
        cam.horizon - mix(prev.up, q.up, t) * FOCAL)
    }
    if (q.d > 1) xy.push(640 + q.right * FOCAL / q.d, cam.horizon - q.up * FOCAL / q.d)
    prev = q
  }
  if (xy.length > 4) polygon(c, fill, xy, seam ? fill : null, 1.3)
}

// A broken ridgeline with progressively smaller faults between adjacent points.
function fracture(a, b, scale, depth, random) {
  if (!depth) return [a]
  const m = [(a[0] + b[0]) / 2 + (random() - 0.5) * scale,
    (a[1] + b[1]) / 2 + (random() - 0.5) * scale]
  return fracture(a, m, scale * 0.55, depth - 1, random)
    .concat(fracture(m, b, scale * 0.55, depth - 1, random))
}

const snowFaces = new Map()
function carvePeak(peak) {
  if (snowFaces.has(peak.seed)) return snowFaces.get(peak.seed)
  const r = randomStream(peak.seed)
  const face = document.createElement('canvas')
  face.width = 900
  face.height = 500
  const c = face.getContext('2d')
  const summit = [425 + r() * 55, 5]
  const foot = [350 + r() * 260, 500]
  const spine = fracture(summit, foot, 114, 5, r)
  for (const side of [-1, 1]) {
    const sun = side === -1
    const snow = sun ? ['#ffefcf','#fff9ec','#ffdab5','#fff5db'] :
      ['#c2dbee','#93b7d8','#d6eafb','#abc9ed']
    const rock = sun ? ['#b99898','#c88470','#71728b','#e5ab8b'] :
      ['#385785','#5771a2','#364875','#768bb0']
    const shoulder = [summit[0] + side * (105 + r() * 100), 110 + r() * 100]
    const edge = [side < 0 ? 0 : 900, 500]
    const outline = fracture(summit, shoulder, 67, 4, r)
      .concat(fracture(shoulder, edge, 120, 4, r), [edge])
    polygon(c, sun ? '#ffe7cd' : '#7f9fd0', outline.concat([foot], [...spine].reverse()).flat())
    for (let i = 0; i < 32; i++) {
      const a = spine[i]
      const b = outline[i]
      const toe = [mix(foot[0], edge[0], (i + 1) / 32), 503]
      const shade = snow[Math.floor(r() * snow.length)]
      const cut = fracture(b, toe, 48, 4, r)
      polygon(c, shade, [a, b, ...cut, toe, foot].flat())
      for (let j = 0; j < 6; j++) {
        const height = 0.08 + r() * 0.91
        const root = [mix(b[0], toe[0], height), mix(b[1], toe[1], height)]
        const length = 19 + r() * 139
        const w = 6 + r() * 35
        const point = [root[0] + side * length * (0.17 + r() * 0.71), root[1] + length]
        const ridge = fracture(root, point, w, 3, r)
        const color = r() < height + 0.18 ? rock[Math.floor(r() * 4)] : snow[Math.floor(r() * 4)]
        polygon(c, color, [...ridge, point, [root[0] + side * w, root[1] + 20]].flat())
      }
    }
    // Preserve the craggy skyline above the hanging glaciers.
    for (let i = 1; i < outline.length; i++) {
      const [x, y] = outline[i]
      polygon(c, snow[i % 4], [...outline[i - 1], x, y, x - side * r() * 69, y + r() * 120])
    }
  }
  c.globalCompositeOperation = 'source-atop'
  c.fillStyle = gradient(c, 40, 500, ['#4268a100','#44639b33','#3b5a91'])
  c.fillRect(0, 0, 900, 500)
  snowFaces.set(peak.seed, face)
  return face
}

function drawCloudBanks(c, cam, g) {

  const h = cam.horizon
  for (let i = 0; i < 51; i++) {
    const a = i * TAU / 51 + g.elapsed * 0.0008
    const f = Math.cos(a - g.plane.heading)
    if (f < 0.44) continue
    const random = randomStream(g.seed + i * 287)
    const x = 640 + FOCAL * Math.tan(a - g.plane.heading)
    const y = h - random() * 337
    const size = 35 + random() * 188
    c.fillStyle = g.sortie.storm ? '#56618c' : '#ffddb9'
    for (let j = 0; j < 9; j++) {
      const u = x + random() * size
      const v = y + random() * size * 0.095
      const w = size * (0.12 + random() * 0.44)
      const t = random() * w * 0.131
      polygon(c, j % 3 ? '#fff4deaa' : '#ffcab877', [u - w, v + t, u, v - t, u + w, v, u, v + t])
    }
  }
}

function drawSkyAndPeaks(c, cam, g) {
  const h = cam.horizon
  const storm = g.sortie.storm
  const sky = storm ? ['#142549','#3c5494','#936aa3','#ff927e','#9479a6'] :
    ['#0853ad','#1588d9','#87d5ff','#ffac75','#fff5b4']
  c.fillStyle = gradient(c, h - 355, h + 8, sky)
  c.fillRect(-500, -650, 2300, 2200)
  const sunAngle = -0.268 - g.plane.heading
  const sunX = 640 + FOCAL * Math.tan(sunAngle)
  const sunY = h - (storm ? 84 : 145)
  const sunny = Math.cos(sunAngle) > 0.48
  if (sunny) halo(c, sunX, sunY, 445, storm ? '#fd6759' : '#ffaf50')
  drawCloudBanks(c, cam, g)
  if (sunny) {
    halo(c, sunX, sunY, 176, '#ffdb69')
    halo(c, sunX, sunY, 89, '#ffffa4')
    oval(c, sunX, sunY, 40, 40, '#fffde5')
  }
  for (let layer = 0; layer < 3; layer++) {
    const list = []
    for (const peak of g.world.peaks) {
      if (peak.layer !== layer) continue
      const p = cam.project(peak)
      const w = peak.width * p.k
      if (p.d < 1 || p.x + w < -240 || p.x - w > 1520) continue
      const bottom = h + cam.y * p.k + 55
      // A low saddle opens towards the dawn light.
      const saddle = sunny ? clamp(1 - Math.abs(p.x - sunX) / 270, 0, 1) : 0
      const y = mix(p.y, h - 37, saddle * 0.91)
      list.push({ peak, p, w, y, bottom })
    }
    list.sort((a, b) => b.p.d - a.p.d)
    for (const { peak, p, w, y, bottom } of list) {
      c.drawImage(carvePeak(peak), p.x - w, y, w * 2, bottom - y)
    }
    if (layer < 2) {
      c.fillStyle = layer === 0 ? '#ffd1bc20' : '#bbddff0e'
      c.fillRect(-250, -450, 1850, 1300)
    }
  }
  c.fillStyle = gradient(c, h - 59, h + 78, ['#ffd9be00','#ffdfce87','#96c0e7'])
  c.fillRect(-260, h - 59, 1800, 1300)
  if (sunny) {
    halo(c, sunX, sunY + 19, 225, '#ff992d')
    halo(c, sunX, sunY, 92, '#fff6b5')
    oval(c, sunX, sunY, 36, 36, '#ffffed')
  }
}

const ice = ['#18b9ce','#37d6de','#29c6d6','#56dfdf','#28bacf']
const snow = ['#709aca','#96bce1','#b7d7f4','#d2ebff','#f1faff','#fff0d9','#ffd8ad']

function drawSnowfield(c, cam, tri) {
  let color
  if (tri.ice) color = ice[Math.floor(tri.tone * 5)]
  else {
    const brightness = 3.3 + tri.slope * 3.8 + (tri.tone - 0.5) * 2.2
    color = snow[clamp(Math.floor(brightness), 0, 6)]
  }
  groundPolygon(c, cam, tri.vertices, color, true)
  if (!tri.ice) return
  const [a, b, d] = tri.vertices
  const edge = Math.abs(a.x - b.x)
  if (edge < 25 || tri.tone < 0.08) return
  // Floating white seams and elongated reflections on the lake.
  const x = tri.x, z = (a.z + b.z + d.z) / 3
  const span = Math.min(edge * 0.28, 80)
  groundPolygon(c, cam, [
    { x: x - span, y: 0, z }, { x, y: 0, z: z + 4 },
    { x: x + span, y: 0, z: z + 6 }, { x, y: 0, z: z + 1 }
  ], '#a6fff3aa')
}

const pineColors = ['#103a53','#0a5260','#126170','#154967']
function pine(c, p, tree) {
  const h = p.k * tree.size, w = h * 0.26
  const x = p.x, y = p.y
  if (h > 12) polygon(c, '#31659263', [x - w, y, x + w * 4, y + h * 0.12, x + w, y - 2])
  const color = pineColors[tree.tone]
  if (h < 14) {
    polygon(c, color, [x - w,y,x,y - h,x + w,y])
    return
  }
  polygon(c, color, [
    x,y - h,x + 0.58*w,y - h*0.54,x + w*0.33,y - h*0.55,x + 0.86*w,y - h*0.28,
    x + w*0.52,y - h*0.29,x + w,y,x,y + 1,x - w,y,x - w*0.53,y - h*0.3,
    x - w*0.84,y - h*0.26,x - w*0.33,y - h*0.56,x - w*0.57,y - h*0.53
  ])
  polygon(c, '#ffffff30', [x,y - h,x - w,y,x,y - 1])
  if (h > 24) {
    polygon(c, '#e1f7ff', [x,y - h*1.02,x + w*0.43,y - h*0.67,x,y - h*0.77,
      x - w*0.47,y - h*0.63])
    polygon(c, '#b1d9ec', [x - w*0.35,y - h*0.53,x - w*0.85,y - h*0.29,x,y - h*0.49])
  }
}

function chalet(c, p, house) {
  c.save()
  c.translate(p.x, p.y)
  const w = house.size * p.k
  c.scale(w, w)
  polygon(c, '#274a6977', [-0.5,0,0.5,-0.14,1.61,0.05,0.41,0.18])
  c.fillStyle = '#993f28'
  c.fillRect(-0.55,-0.63,0.81,0.72)
  polygon(c, '#582b31', [0.26,-0.62,0.58,-0.76,0.58,-0.04,0.26,0.09])
  if (house.tower) {
    c.fillStyle = '#d1956d'
    c.fillRect(-0.27,-1.44,0.32,0.82)
    polygon(c, '#932833', [-0.32,-1.4,-0.11,-2.15,0.11,-1.4])
    c.fillStyle = '#fff09d'
    c.fillRect(-0.19,-1.31,0.15,0.24)
  }
  polygon(c, '#6b2228', [-0.68,-0.53,-0.2,-1,0.19,-1.07,0.7,-0.67,0.34,-0.52])
  polygon(c, '#fff9e9', [-0.23,-1.06,0.22,-1.12,0.74,-0.66,0.33,-0.59])
  polygon(c, '#ffdfc9', [-0.71,-0.57,-0.23,-1.06,-0.13,-1.01,-0.6,-0.53])
  c.fillStyle = '#ffed72'
  for (let i = 0; i < 3; i++) c.fillRect(-0.46 + i * 0.226,-0.39,0.122,0.19)
  halo(c,-0.18,-0.26,0.38,'#ffad29')
  c.restore()
}

function groundRect(c, cam, x, z, w, h, color) {
  groundPolygon(c, cam, [
    { x, z, y: 0 }, { x: x + w, z, y: 0 },
    { x: x + w, z: z + h, y: 0 }, { x, z: z + h, y: 0 }
  ], color)
}

function runwayLights(c, cam, x, z, color) {
  const p = cam.project({ x, z, y: 0.36 })
  if (p.d < 3 || p.y > 960 || p.x < -100 || p.x > 1380) return
  const r = clamp(p.k * 0.55, 0.65, 11)
  if (p.d < 960) halo(c, p.x, p.y, r * 5, color)
  oval(c, p.x, p.y, r * 1.34, r * 1.34, color)
  oval(c, p.x, p.y, r * 0.72, r * 0.72, '#fffef2')
}

function drawLakeRunway(c, cam) {
  const { z, end } = runway
  if (cam.depth(0,z) < -80 && cam.depth(0,end) < -80) return
  groundRect(c,cam,-37,z - 9,74,878,'#e3f7ff')
  groundRect(c,cam,-30,z,60,860,'#48658a')
  groundRect(c,cam,-18,z,36,860,'#6682a1')
  groundRect(c,cam,-30,z,60,2,'white')
  for (let d = 100; d < 850; d += 37) groundRect(c,cam,-0.86,z + d,1.72,22,'#fff')
  for (const side of [-1, 1]) {
    groundRect(c,cam,side * 28 - 0.6,z,1.2,860,'#fff')
    for (let n = 0; n < 6; n++) {
      groundRect(c,cam,side * (4.4 + 3.9 * n) - 1.16,z + 7,2.32,32,'#fff')
    }
    for (let n = 0; n < 4; n++) groundRect(c,cam,side * 16 - 2,z + 124 + n*72,4,22,'#fff')
    for (let d = 850; d > -100; d -= 25) {
      runwayLights(c,cam,side * (d < 0 ? 17 : 31),z + d, d < 0 ? '#ff6826' : '#ffb51c')
    }
  }
  // Runway 36 stencil, drawn in perspective.
  for (const [x, y, w, h] of [
    [-13,48,10,4],[-13,65,10,4],[-13,82,10,4],[-5,48,3,38],
    [2,48,11,4],[2,65,11,4],[2,82,11,4],[2,48,3,38],[10,48,3,19]
  ]) groundRect(c,cam,x,z + y,w,h,'white')
  for (let n = -6; n <= 6; n++) {
    runwayLights(c,cam,n * 4.7,z,'#00ff88')
    runwayLights(c,cam,n * 4.7,end,'#ff2517')
  }
}

function terrainPass(c, cam, g) {
  const queue = []
  for (const strip of g.world.strips) {
    if (Math.abs(strip.z - cam.z) > 4200) continue
    for (const tri of strip.triangles) {
      const d = cam.depth(tri.x, tri.z)
      const side = Math.abs((tri.x - cam.x) * cam.cos - (tri.z - cam.z) * cam.sin)
      const margin = Math.max(140, Math.abs(tri.x) * 0.38, tri.ice ? 500 : 0)
      if (d + margin <= 0 || d > 4100 || side > d * 1.08 + margin * 2) continue
      queue.push({ d, tri })
    }
    if (Math.abs(strip.z - cam.z) > 1940) continue
    for (const item of strip.props) {
      const d = cam.depth(item.x, item.z)
      if (d < 3 || d > 1900) continue
      const p = cam.project(item)
      if (p.x < -180 || p.x > 1460 || p.y < -180 || p.y - p.k * item.size > 980) continue
      queue.push({ d: d - 49, p, item })
    }
  }
  queue.sort((a, b) => b.d - a.d)
  let fog = 0
  for (const entry of queue) {
    const alpha = entry.d > 870 ? Math.min(0.23, (entry.d - 870) / 5400) : 0
    if (fog !== alpha) {
      fog = alpha
      c.globalAlpha = 1 - fog
    }
    if (entry.tri) drawSnowfield(c, cam, entry.tri)
    else if (entry.item.type === 'pine') pine(c, entry.p, entry.item)
    else chalet(c, entry.p, entry.item)
  }
  c.globalAlpha = 1
  drawLakeRunway(c, cam)
  precisionApproachLights(c,cam,g)
  windsock(c,cam,g)
  skiWake(c,cam,g)
}

function rescueRing(c, cam, target, active, time) {
  const p = cam.project(target)
  if (p.d < 2 || p.d > 1850 || Math.abs(p.x - 640) > 900 + target.radius * p.k) return
  const r = p.k * target.radius
  const blue = target.type === 'fuel'
  const color = blue ? '#008cff' : '#ff5000'
  const hot = blue ? '#5effff' : '#ffba00'
  const bright = blue ? '#edffff' : '#fffaae'
  const width = clamp(r * 0.097, 3.4, 17)
  c.save()
  c.translate(p.x, p.y)
  c.scale(Math.max(0.18, Math.abs(cam.cos)), 1)
  c.globalAlpha = active || blue ? 1 : 0.67
  function arc(size, w, paint, a = 0, b = TAU) {
    c.strokeStyle = paint
    c.lineWidth = w
    c.beginPath()
    c.arc(0, 0, size, a, b)
    c.stroke()
  }
  if (r > 21 && r < 800) {
    for (let i = 5; i >= 1; i--) arc(r, width * (1 + i * 0.8), color + '20')
  }
  arc(r, width * 1.34, color)
  arc(r, width * 0.77, hot)
  arc(r - width * 0.17, width * 0.3, bright)
  if (r > 34) {
    for (let i = 0; i < 12; i++) {
      const a = TAU * i / 12 + time * 0.16
      arc(r, width * 1.18, '#fffbea', a, a + 0.087)
      arc(r + width * 1.24, 1.8, bright, a, a + 0.32)
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      const s = width * 0.9
      polygon(c, bright, [-s,-r-s*1.95,0,-r-s*1.22,s,-r-s*1.95,s,-r-s*1.15,0,-r-s*0.5,-s,-r-s*1.15],
        color, 1.5)
      if (r > 70) halo(c, 0, -r, width * 2.2, hot)
    }
  }
  if (blue) {
    const s = r * 0.48
    polygon(c, '#fff', [0,-s,-0.63*s,0.16*s,-0.09*s,0.16*s,-0.28*s,s,0.68*s,-0.1*s,0.14*s,-0.1*s,0.53*s,-s], '#0089ed', 2)
  }
  c.restore()
}

function smokeBeacon(c, cam, t, g) {
  mountainCamp(c,cam,t,g.elapsed)
  const r = t.radius
  for (const side of [-1, 1]) {
    const corners = [[-1,-0.18],[-1,0.18],[1,0.18],[1,-0.18]]
    groundPolygon(c, cam, corners.map(([u,v]) => ({
      x: t.x + (u + v) * 0.68 * r,
      y: t.y + 2,
      z: t.z + (u - v) * 0.68 * r * side
    })), '#ff4812')
  }
  for (let i = 0; i < 22; i++) {
    const k = ((g.elapsed * 0.31 + i / 22) % 1)
    const p = cam.project({
      x: t.x + Math.sin(i * 3) * 6 + g.plane.wind * k * 4,
      y: t.y + k * 130, z: t.z
    })
    if (p.d < 5 || p.d > 1950) continue
    c.globalAlpha = (1 - k) * 0.76
    oval(c, p.x, p.y, (9 + k * 15) * p.k, (9 + k * 13) * p.k, i % 2 ? '#ff500a' : '#ff950a')
  }
  c.globalAlpha = 1
}

function supplyChute(c, cam, crate) {
  const p = cam.project(crate)
  if (p.d < 1) return
  c.save()
  c.translate(p.x, p.y)
  c.scale(p.k, p.k)
  polygon(c, '#ff8523', [-1,-1,1,-1,1,1,-1,1], '#421e12', 0.15)
  polygon(c, '#fff', [-0.22,-1,0.22,-1,0.22,1,-0.22,1])
  polygon(c, '#ffffff20', [-3,-5,0,-1,3,-5], '#ffffff', 0.09)
  c.beginPath()
  c.arc(0,-5,3,Math.PI,TAU)
  c.fillStyle = '#ff4515'
  c.fill()
  polygon(c, 'white', [-0.38,-7.98,0.38,-7.98,1.2,-5,-1.2,-5])
  c.restore()
}

function snowAndExhaust(c, cam, g) {
  for (const f of g.particles) {
    const p = cam.project(f)
    if (p.d < 2) continue
    c.globalAlpha = Math.min(1, f.life * (f.puff ? 0.86 : 3))
    oval(c, p.x, p.y, f.size * p.k, f.size * p.k, f.color)
  }
  c.globalAlpha = 1
}

function blizzard(c, g) {
  c.fillStyle = '#26215a48'
  c.fillRect(0,0,W,H)
  const random = randomStream(g.seed + 86)
  for (let i = 0; i < 510; i++) {
    const k = random()
    const x = (random() * W + g.elapsed * (100 + k * 104)) % W
    const y = (random() * H + g.elapsed * (126 + k * 110)) % H
    polygon(c, '#ffffffa0', [x,y,x + k*10,y + k*11,x + k*7,y + k*11])
  }
}

export function drawWorld(c, g) {
  const cam = flightCamera(g)
  c.save()
  c.translate(640, 380)
  c.rotate(-g.plane.roll * (g.cockpit ? 0.84 : 0.16))
  c.translate(-640,-380)
  drawSkyAndPeaks(c, cam, g)
  terrainPass(c, cam, g)
  if (!g.cockpit) {
    const p = g.plane
    const s = cam.project({ x: p.x + 2, z: p.z + 1, y: g.world.height(p.x,p.z) })
    if (s.y < 900) oval(c, s.x, s.y, s.k * 6.9, s.k * 0.84, '#0f30564e')
  }
  if (g.phase !== 'title') {
    const objects = g.targets.slice(g.index, g.index + 2)
      .concat(g.fuelRings.filter(f => !f.used && g.index < g.targets.length))
    objects.sort((a,b) => cam.depth(b.x,b.z) - cam.depth(a.x,a.z))
    for (const t of objects) {
      if (t.type === 'drop') smokeBeacon(c, cam, t, g)
      else rescueRing(c, cam, t, t === g.targets[g.index], g.elapsed)
    }
    for (const crate of g.crates) supplyChute(c, cam, crate)
    snowAndExhaust(c, cam, g)
    ringFragments(c,g)
  }
  c.restore()
  if (g.sortie.storm) blizzard(c, g)
}

// Grouped climbers and an emergency bivouac give the smoke a visible origin.
function mountainCamp(c,cam,t,time) {
  const p = cam.project({x:t.x-39,y:t.y+1,z:t.z+29})
  if (p.d < 5 || p.d > 975) return
  c.save()
  c.translate(p.x,p.y)
  c.scale(p.k,p.k)
  polygon(c,'#40668870',[-7,0,5,-2,17,1,4,2])
  polygon(c,'#f13b15',[-6,0,0,-7,6,0])
  polygon(c,'#ffab13',[0,-7,7,-8,12,-1,6,0])
  polygon(c,'#3a2640',[-3,0,0,-5,3,0])
  for (let i=0; i<3; i++) {
    const x = 11 + i*3.5
    const y = 3 + Math.sin(i*12)
    const wave = Math.cos(i+time*5)*0.45
    oval(c,x,y,1.9,0.44,'#48789c85')
    c.fillStyle = '#283650'
    c.fillRect(x-0.52,y-1.2,1.04,1.4)
    c.fillStyle = i === 1 ? '#ff4811' : '#ffd731'
    c.fillRect(x-0.75,y-2.55,1.5,1.5)
    polygon(c,c.fillStyle,[x+0.5,y-1.7,x+1.46,y-3.2+wave,x+1.08,y-3.2+wave,x+0.4,y-2.2])
    oval(c,x,y-2.91,0.61,0.62,'#11263a')
  }
  c.restore()
}

// Two white and two red indicate the nominal 5° path to the touchdown zone.
function precisionApproachLights(c,cam,g) {
  const p = g.plane
  const dz = runway.z + 122 - p.z
  if (dz < 0 || dz > 1730 || p.z > runway.z + 50) return
  const glide = Math.atan2(p.y,dz)/DEG
  for (let i = 0; i < 4; i++) {
    const x = -69 + i*7
    const z = runway.z + 122
    groundRect(c,cam,x-2,z-2,4,5,'#132b44')
    const color = glide > 3.65 + i*0.95 ? '#fff7ce' : '#ff220a'
    runwayLights(c,cam,x,z,color)
  }
  // Rabbit lights sweep along the extended centreline.
  for (let i=0; i<7; i++) {
    const z = runway.z - 168 + i*24
    if (p.z>z+15) continue
    const pulse = Math.floor(g.elapsed*14)%9 === i
    const color = pulse ? '#fffde4' : '#ffaa23'
    for (const x of [-3,0,3]) runwayLights(c,cam,x,z,color)
  }
}

// Wind direction on final is also readable from the striped windsock.
function windsock(c,cam,g) {
  const z = runway.z + 22
  const base = cam.project({x:46,y:0,z})
  const pole = cam.project({x:46,y:10,z})
  if (base.d<4 || base.d>980 || base.x<-200 || base.x>1480) return
  c.save()
  c.translate(pole.x,pole.y)
  c.scale(pole.k,pole.k)
  const length = (base.y-pole.y)/pole.k
  c.fillStyle = '#162c4b'
  c.fillRect(-0.22,0,0.44,length)
  c.fillStyle = '#fff'
  c.fillRect(-0.14,0,0.13,length)
  polygon(c,'#1e3959',[-0.63,length,0,length-1.7,0.63,length])
  const v = g.plane.wind
  const strength = clamp(Math.abs(v)*0.38,0.17,1)
  c.rotate(Math.PI/2 - Math.sign(v)*strength*1.45)
  const half = i => 0.9-0.086*i
  const sway = i => 0.06*i*Math.sin(i*0.96-g.elapsed*4)
  for (let i=0; i<6; i++) {
    polygon(c,i%2 ? '#fff8d8' : '#ff5119',[
      i,sway(i)-half(i),i+1,sway(i+1)-half(i+1),
      i+1,sway(i+1)+half(i+1),i,sway(i)+half(i)
    ])
  }
  c.restore()
}

// Give each ski its own snow trail. The spray fans out as deceleration
// transfers the aircraft's weight back onto the skis.
function skiWake(c,cam,g) {
  if (!g.landing) return
  const p = g.plane
  const intensity = clamp(p.speed/18,0,1)
  if (intensity === 0) return
  for (const side of [-1,1]) {
    for (let j=0; j<12; j++) {
      const fraction = j/12
      const x = p.x + side*2.9
      const z = p.z-2-j*1.4
      const width = 0.11 + fraction*0.064
      groundRect(c,cam,x-width,z,2*width,1.44,'#abdaff')
      c.globalAlpha = intensity*(1-fraction)*0.43
      const arc = Math.sin(Math.PI*fraction)
      const drift = side*(fraction*1.5 + arc*0.25)
      const q = cam.project({x:x+drift,y:arc*0.94,z})
      if (q.d < 1) continue
      const radius = (0.54 + fraction*0.86)*q.k
      oval(c,q.x,q.y,radius,radius*0.51,'#f4feff')
    }
    c.globalAlpha = 1
  }
}

// An expanding corona follows the plane for a moment after it crosses a ring.
// Most of the actual gate is behind the chase camera at that point.
function ringFragments(c,g) {
  if (!g.flash || g.flash.age >= 0.53) return
  const rng = randomStream(g.flash.seed)
  const t = g.flash.age/0.53
  const color = g.flash.color
  const origin = g.cockpit ? 300 : 395
  c.save()
  c.globalAlpha = (1-t)*0.85
  for (let i=0; i<62; i++) {
    const theta = rng()*TAU
    const r = 95 + rng()*254 + t*534
    const length = rng()*45+6
    const width = rng()*3+1.5
    const x = Math.cos(theta)
    const y = Math.sin(theta)
    const tail = r+length
    polygon(c,i%3 ? color : '#fffcdd',[
      640+r*x,origin+r*y,
      640+tail*x-y*width,origin+tail*y+x*width,
      640+tail*x+y*width,origin+tail*y-x*width
    ])
  }
  c.restore()
}
