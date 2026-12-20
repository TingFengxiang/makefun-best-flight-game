import { clamp, DEG, FT, KT, TAU } from './config.js'

// Local coordinates are fixed to the airframe. The origin is the wing spar.
const ink = '#34192a'
const enamel = '#fc2017'
const white = '#fffbec'

function shape(c, d, fill, stroke = '', weight = 1.6) {
  const path = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(path)
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = weight
    c.stroke(path)
  }
}

function line(c, d, color, weight = 1.4) {
  shape(c, d, null, color, weight)
}

function gloss(c, x1, y1, x2, y2, ...colors) {
  const g = c.createLinearGradient(x1, y1, x2, y2)
  colors.forEach((color,i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function disk(c, x, y, radius, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, radius, 0, TAU)
  c.fill()
}

function beacon(c, x, y, r, color) {
  const g = c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.19, color)
  g.addColorStop(1, color + '00')
  disk(c, x, y, r, g)
  disk(c, x, y, r*0.14, white)
}

function rescueCross(c, x, y, w, h, color) {
  c.save()
  c.translate(x, y)
  c.scale(w / 6, h / 6)
  shape(c,'M-1 -3H1V-1H3V1H1V3H-1V1H-3V-1H-1Z',color)
  c.restore()
}

function spinningPropeller(c, x, y, radius, time, power) {
  c.save()
  c.translate(x, y)
  c.scale(1,0.91)
  disk(c,0,0,radius,'#e7f8ff19')
  c.rotate(time * (24 + 22 * power))
  for (let i = 0; i < 3; i++) {
    c.rotate(TAU / 3)
    for (let j = 0; j < 6; j++) {
      c.beginPath()
      c.moveTo(0,0)
      c.arc(0,0,radius,j * 0.118,j * 0.118 + 0.115)
      c.fillStyle = 'rgba(24,45,59,' + (0.02 + j * 0.032) + ')'
      c.fill()
    }
    c.beginPath()
    c.arc(0,0,radius,0.13,0.95)
    c.strokeStyle = '#fff8cf93'
    c.lineWidth = 2.3
    c.stroke()
  }
  c.restore()
}

function skisAndBraces(c) {
  line(c,'M24 12L65 89L55 5M73 24L65 89L32 45',ink,7)
  line(c,'M24 12L65 89L55 5M73 24L65 89L32 45','#7c96a7',3)
  line(c,'M25 12L65 89L57 14',white,1.3)
  shape(c,'M57 70L68 70L83 102Q86 111 74 112L57 109Z','#152236','#081527',3)
  shape(c,'M57 70L67 70L80 104L60 102Z','#506479')
  shape(c,'M57 96L79 99L83 105L58 103Z',enamel)
  disk(c,65,88,7,ink)
  disk(c,65,88,3,'#94a9bd')
}

function wing(c, side) {
  const top = gloss(c,0,-68,0,33,'#ff9980','#ff3720','#f50811','#a0051d')
  const edge = gloss(c,0,-12,0,38,'#c10b1d','#630e23')
  const panel = 'M25 -58L278 -48Q321 -46 331 -28L335 -12Q336 -4 317 0L27 39Z'
  shape(c,panel,edge,ink,3.4)
  shape(c,'M25 -58L278 -48Q321 -46 331 -28L333 -16Q332 -11 313 -8L27 29Z',top)
  shape(c,'M51 -57L151 -54L178 9L80 23Z',white)
  shape(c,'M52 -56L69 -55L100 21L81 23Z','#f22219')
  shape(c,'M80 -55L91 -55L120 18L110 20Z','#f32118')
  shape(c,'M275 -48L294 -45L317 -9L297 -6Z',white)
  c.save()
  c.translate(220,-26)
  c.transform(1,-0.047,0.47,1,0,0)
  rescueCross(c,0,0,56,38,white)
  c.restore()
  shape(c,'M43 -48L298 -42L310 -39L53 -39Z','#ffefa968')
  line(c,'M35 -55L280 -46Q315 -44 327 -30','#ffcf86',3)
  line(c,'M67 5L298 -19L310 -9M161 -49L181 12M257 -45L280 -4','#511325ab',1.3)
  line(c,'M84 7L299 -17M182 10L281 -3','#ffae7c77',1.5)
  for (let i = 0; i < 17; i++) disk(c,85+i*13,3-i*1.32,0.92,'#a73838')
  for (const i of [134,224,281]) {
    const y = 33 - i * 0.124
    shape(c,'M'+i+' '+y+'l5 -1l2 5l-5 1Z','#392032')
  }
  shape(c,'M313 -28L330 -27L334 -13L323 -15Z',ink)
  beacon(c,329,-19,19,side < 0 ? '#ff2800' : '#00ffac')
}

function fuselage(c) {
  const lacquer = gloss(c,-48,0,50,0,'#8d081c','#ff381c','#ff8b5e','#fc130c','#ac0019','#650d22')
  shape(c,'M-40 -54 Q-44 -103 0 -104Q44 -103 40 -54L44 8Q37 51 10 115L-11 115Q-43 40 -44 8Z',
    lacquer,ink,3.2)
  line(c,'M-36 -83Q0 -93 36 -83','#ffcc92',3)
  shape(c,'M-39 -74Q0 -86 39 -74L41 -58Q0 -73 -41 -57Z',white,ink,1.6)
  shape(c,'M-41 -62Q-37 -86 0 -85Q37 -86 41 -62L40 -9Q0 7 -40 -9Z',
    gloss(c,0,-85,0,-4,'#ffc579','#65adce','#163956','#081e36'),ink,4)
  shape(c,'M-34 -61L-24 -73L20 -77L-20 -47L-30 -24Z','#e1ffff66')
  shape(c,'M-30 -11L16 -64L26 -65L-16 -10Z','#c3ffff2e')
  line(c,'M-38 -56Q0 -72 39 -56M-31 -68L-28 -5M31 -68L28 -5M0 -84V-3',ink,4.1)
  line(c,'M-39 -59Q0 -75 39 -59M-31 -68L-28 -5M0 -84V-3','#ffd6b2',1.4)
  shape(c,'M-40 -11Q0 0 40 -11L35 19Q0 33 -35 19Z',lacquer,ink,1.7)
  shape(c,'M-35 18Q0 35 35 18L28 43Q0 55 -28 43Z',white)
  shape(c,'M-28 43L-12 96L-8 87L-19 47Z','#ffb485')
  line(c,'M-35 0Q0 13 36 0M-19 69Q0 78 19 69','#911428',1.4)
  rescueCross(c,0,11,19,16,white)
  line(c,'M-7 -80L-9 -120',ink,2.7)
  beacon(c,-9,-120,9,'#fc4629')
}

function tailplane(c, yaw) {
  c.save()
  c.translate(yaw,0)
  for (const side of [-1,1]) {
    c.save()
    c.scale(side,1)
    shape(c,'M5 69L91 78Q115 83 115 98L113 108Q110 112 90 114L5 123Z',
      gloss(c,0,72,0,119,'#ff7652','#ff170e','#a90217'), ink, 3.2)
    shape(c,'M59 76L79 78L95 111L72 114Z',white)
    line(c,'M13 104L107 98L109 108M15 73L92 80','#7c081a',1.4)
    line(c,'M16 75L96 82','#ffa076',2)
    c.restore()
  }
  shape(c,'M-14 84Q0 78 14 84L12 118Q0 141 -12 118Z',enamel,ink,2.5)
  c.scale(yaw > 0 ? 1 : -1,1)
  shape(c,'M-5 111L-11 35Q-10 8 13 8Q25 8 29 27L34 101Q23 117 -5 120Z',
    gloss(c,-10,0,32,0,'#ff8046','#ff200b','#bd0019'),ink,3)
  shape(c,'M-8 27Q-4 9 14 11Q22 11 26 26Z',white)
  shape(c,'M-6 91L31 79L32 94L-5 104Z',white)
  line(c,'M21 20L25 103','#861128',1.6)
  rescueCross(c,10,55,27,35,white)
  beacon(c,5,9,12,'#ff461a')
  disk(c,1,119,4.3,'#361e31')
  disk(c,1,118,2.4,white)
  c.restore()
}

export function drawRescuePlane(c, g, title = false) {
  const p = g.plane
  c.save()
  c.lineJoin = 'round'
  c.translate(title ? 901 : 640, title ? 443 : 525 + p.pitch * 52)
  c.rotate(title ? -0.29 : p.roll * 0.84)
  const scale = title ? 1.01 : 0.98
  c.scale(scale, scale * (1 + p.pitch * 0.86))
  spinningPropeller(c,0,-68,81,g.elapsed,p.throttle)
  for (const side of [-1,1]) {
    c.save()
    c.scale(side,1)
    c.save()
    c.transform(1,0,0.68,1,-4,0)
    skisAndBraces(c)
    c.restore()
    wing(c,side)
    c.restore()
  }
  const yaw = title ? 27 : -p.roll * 47
  c.transform(1,0,yaw / 270,1,0,0)
  fuselage(c)
  tailplane(c,yaw * 0.39)
  c.restore()
}

// Instruments use real units even as the aircraft banks and the horizon rotates.
function dialText(c, value, x, y, size, color = '#f5fdff') {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold ' + size + 'px Arial, sans-serif'
  c.fillStyle = color
  c.fillText(value,x,y)
}

function brassBezel(c) {
  disk(c,0,0,72,'#060d17')
  disk(c,0,0,69,gloss(c,0,-68,0,70,'#b6cdda','#3a4d59','#0f2236','#637887'))
  disk(c,0,0,65,'#031222')
  disk(c,0,0,61,'#36cecc')
  disk(c,0,0,59,gloss(c,0,-60,0,60,'#19455a','#092236','#071a30'))
  for (const x of [-52,52]) {
    for (const y of [-52,52]) {
      disk(c,x,y,4.6,'#080f19')
      disk(c,x,y,3.4,'#6e808e')
      c.fillStyle = '#122536'
      c.fillRect(x-2.2,y-0.7,4.4,1.4)
    }
  }
}

function gauge(c, x, name, value, maximum, digits, unit, tint, scale = 1) {
  c.save()
  c.translate(x,name === 'VARIO' ? 632 : 655)
  c.scale(scale,scale)
  brassBezel(c)
  const start = 0.76 * Math.PI
  const span = 1.48 * Math.PI
  for (let i = 0; i <= 40; i++) {
    const a = start + i * span / 40
    const cos = Math.cos(a), sin = Math.sin(a)
    c.strokeStyle = i < 6 ? '#ff9b35' : '#f6fffd'
    c.lineWidth = i % 5 ? 1.4 : 2.8
    const length = i % 5 ? 52 : 47
    c.beginPath()
    c.moveTo(cos * length,sin * length)
    c.lineTo(cos * 57,sin * 57)
    c.stroke()
    if (i > 0 && i < 40 && i % 10 === 0) dialText(c, Math.round(maximum * i / 40) - (name === 'VARIO' ? 10 : 0),cos * 39,sin * 39,10)
  }
  dialText(c,name,0,-18,12,tint)
  c.save()
  c.rotate(start + span * clamp(value / maximum,0,1))
  shape(c,'M-12 -3L51 -1L56 0L51 1L-12 3Z','#ffac38','#f54117',0.8)
  c.restore()
  disk(c,0,0,6,'#fff1b2')
  disk(c,0,0,3,'#324458')
  c.fillStyle = '#020d16'
  c.fillRect(-28,13,56,23)
  dialText(c,digits,0,25,20,tint)
  dialText(c,unit,0,46,10)
  c.restore()
}

function artificialHorizon(c, p) {
  c.save()
  c.translate(640,650)
  c.scale(1.28,1.28)
  brassBezel(c)
  c.save()
  c.beginPath()
  c.arc(0,0,58,0,TAU)
  c.clip()
  c.rotate(-p.roll)
  c.translate(0,p.pitch*102)
  c.fillStyle = gloss(c,0,-60,0,2,'#1453a9','#1bdbf1')
  c.fillRect(-100,-121,200,121)
  c.fillStyle = gloss(c,0,0,0,63,'#ff8c2c','#863028')
  c.fillRect(-100,0,200,120)
  for (let i = -3; i <= 3; i++) {
    const width = i === 0 ? 62 : i % 2 ? 9 : 20
    c.fillStyle = '#fff'
    c.fillRect(-width,i*12-0.8,width*2,1.6)
  }
  c.restore()
  line(c,'M-48 0H-21L-14 7M14 7L21 0H48','#192432',6)
  line(c,'M-48 0H-21L-14 7M14 7L21 0H48','#ffee47',3.4)
  disk(c,0,0,3.1,'#ffe431')
  shape(c,'M-5 -55H5L0 -46Z','#fff')
  c.restore()
}

function headingCompass(c, p) {
  c.save()
  c.translate(484,655)
  brassBezel(c)
  c.save()
  c.rotate(-p.heading)
  for (let i = 0; i < 36; i++) {
    c.fillStyle = '#fbfcfa'
    c.fillRect(-1,-57,2,i % 3 ? 5 : 10)
    if (i % 3 === 0) {
      const label = ['N','E','S','W'][i / 9]
      dialText(c,label || i,0,-37,label ? 17 : 12,label === 'N' ? '#ff753d' : '#c6fff8')
    }
    c.rotate(TAU / 36)
  }
  c.restore()
  shape(c,'M0 -53L6 -26H-6Z','#ff8023')
  shape(c,'M-2 -18H2L3 -4L21 1V6L3 4L2 14L8 17V21L0 19L-8 21V17L-2 14L-3 4L-21 6V1L-3 -4Z','#ffe181')
  c.restore()
}

function windshield(c, g) {
  const p = g.plane
  spinningPropeller(c,640,525+p.pitch*50,183,g.elapsed,p.throttle)
  shape(c,'M437 535Q473 448 640 448Q807 448 843 535Z',
    gloss(c,450,0,840,0,'#8c021f','#ff291b','#ff7b45','#fa1d0c','#660923'),ink,5)
  shape(c,'M584 455Q640 446 696 455L761 525H520Z','#fff4de')
  rescueCross(c,640,477,66,29,enamel)
  for (const s of [-1,1]) {
    c.save()
    c.translate(s < 0 ? 0 : 1280,0)
    c.scale(-s,1)
    shape(c,'M0 489L227 -38H295L63 536H0Z', '#091b2c','#06111c',6)
    shape(c,'M4 500L231 -22H268L47 514Z',gloss(c,0,0,155,60,'#8391a2','#344452','#182b3b'))
    line(c,'M45 511L271 -10','#9db6bf',3)
    for (let i = 1; i < 5; i++) {
      disk(c,27 + i * 41,500 - i * 94,6,'#0b1c2e')
      disk(c,27 + i * 41,499 - i * 94,3,'#92b4c3')
    }
    shape(c,'M0 0H226L0 29Z','#081827')
    c.restore()
  }
}

export function drawCockpit(c, g) {
  const p = g.plane
  windshield(c,g)
  const top = 'M-8 493L180 522L425 510Q640 475 855 510L1100 522L1288 493V810H-8Z'
  shape(c,top,gloss(c,0,496,0,800,'#54697a','#152838','#0d1926','#07101c'),'#06111c',12)
  line(c,'M0 507L180 536L425 524Q640 489 855 524L1100 536L1280 507','#819498',3)
  shape(c,'M212 800V601L269 554L1005 554L1068 601V800Z',
    gloss(c,0,554,0,790,'#152b3b','#071220','#1b3445'),'#050b15',5)
  gauge(c,327,'SPEED',p.speed*KT,160,Math.round(p.speed*KT),'KNOTS','#54fff2')
  headingCompass(c,p)
  artificialHorizon(c,p)
  gauge(c,796,'ALT',p.y*FT,1200,Math.round(p.y*FT),'FEET','#56fff5')
  gauge(c,951,'FUEL',p.fuel,100,Math.ceil(p.fuel),'PCT','#ffc558')
  gauge(c,1149,'VARIO',10 + p.climb,20,p.climb.toFixed(1),'M / S','#52ffed',0.85)
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 8; i++) {
      const x = 260 + j*492 + i*33
      c.fillStyle = '#060e18'
      c.fillRect(x,750,25,34)
      c.fillStyle = i === 6 ? '#b43a18' : '#40586b'
      c.fillRect(x+3,756,19,21)
      c.fillStyle = i === 6 ? '#ff743a' : '#35ffe1'
      c.fillRect(x+6,760,13,4)
    }
  }
}
