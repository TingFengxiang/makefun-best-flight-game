import { terrainWarning } from './physics.js'
import { clamp, DEG, FOCAL, FT, KT, TAU, difficulties, sorties } from './config.js'
import { guidance, predictDrop } from './missions.js'
import { runway, waterway } from './terrain.js'

const frost = '#eeffff'
const cyan = '#58f7ff'
const mint = '#52ffbe'
const orange = '#ff9d19'
const gold = '#ffcc46'
const red = '#ff4827'
const navy = '#061a32'
const deep = '#041428eb'
const rim = '#7adcecaa'

function label(c, value, x, y, size, color = frost, align = 'left', maxWidth = 900) {
  c.font = '900 ' + size + 'px "Noto Sans", Arial, sans-serif'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(String(value), x, y, maxWidth)
}

function poly(c, coords, fill, border, width = 1.5) {
  c.beginPath()
  c.moveTo(coords[0], coords[1])
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  c.closePath()
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (border) {
    c.strokeStyle = border
    c.lineWidth = width
    c.stroke()
  }
}

function bar(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x,y,w,h)
}

function plate(c,x,y,w,h,fill = deep,edge = rim,cut = 11) {
  poly(c,[x+cut,y,x+w,y,x+w,y+h-cut,x+w-cut,y+h,x,y+h,x,y+cut],fill,edge)
}

function circle(c, x, y, r, fill, edge, weight = 2) {
  c.beginPath()
  c.arc(x,y,r,0,TAU)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = weight
    c.stroke()
  }
}

function pad(n, places = 2) {
  return String(n).padStart(places,'0')
}

function timer(t) {
  return pad(Math.floor(t / 60)) + ':' + pad(Math.floor(t % 60))
}

function readout(c,x,title,value,unit) {
  label(c,title,x,42,17,cyan)
  label(c,unit,x+118,42,16,'#beeaff','right')
  label(c,value,x-2,79,46,'white','left',125)
}

function flightTelemetry(c,g) {
  const p = g.plane
  plate(c,22,18,315,92)
  bar(c,180,30,1.6,67,rim)
  readout(c,43,'ALT',Math.round(p.y * FT),'FT')
  readout(c,199,'SPD',Math.round(p.speed * KT),'KT')
  plate(c,22,115,315,37,deep,'#589fbd',7)
  label(c,'V/S',37,133,15,cyan)
  const vertical = Math.round(p.climb * FT * 6) * 10
  label(c,(vertical > 0 ? '+' : '') + vertical + ' FPM',78,133,16)
  label(c,'WIND',188,133,15,cyan)
  label(c,(p.wind >= 0 ? 'E ' : 'W ') + Math.round(Math.abs(p.wind)*KT)+' KT',319,133,16,
    Math.abs(p.gust) > 1.8 ? gold : frost,'right')
}

function compassStrip(c, p) {
  const degrees = (360 + p.heading / DEG) % 360
  const shift = degrees % 5
  plate(c,396,18,488,51,'#061d38cf',rim)
  for (let i = -10; i <= 11; i++) {
    const x = 640 + (i * 5 - shift) * 4.5
    if (x < 411 || x > 869) continue
    const v = (360 + Math.round(degrees - shift) + i * 5) % 360
    const big = v % 15 === 0
    bar(c,x, big ? 49 : 56,2,big ? 15 : 8,big ? frost : '#96d8ec')
    if (big && Math.abs(x-640) > 104) {
      const letter = ['N','E','S','W'][v/90]
      label(c,letter || pad(v,3),x,35,16,letter ? gold : frost,'center')
    }
  }
  plate(c,558,19,164,61,'#05162d',cyan,7)
  poly(c,[631,80,649,80,640,90],cyan)
  label(c,'HDG',570,49,16,cyan)
  label(c,pad(Math.round(degrees)%360,3)+'°',710,48,35,'white','right')
}

function scoreBoard(c,g) {
  plate(c,989,18,269,92)
  label(c,'SCORE',1009,42,16,gold)
  label(c,pad(g.score,6),1008,78,36,'white','left',153)
  plate(c,1172,34,70,60,gold,null,7)
  label(c,'×'+g.combo,1207,55,26,navy,'center')
  label(c,'COMBO',1207,80,12,navy,'center')
  plate(c,989,115,269,37,deep,'#589fbd',7)
  label(c,'SORTIE  '+pad(g.choice+1),1008,133,16,cyan)
  label(c,timer(g.elapsed),1239,132,21,'white','right')
  if (g.muted) label(c,'MUTE',1128,134,12,gold)
}

function segmentedMeter(c, x, y, name, value, color) {
  const n = Math.round(value)
  label(c,name,x,y,17,frost)
  label(c,n+'%',x+210,y,17,color,'right')
  for (let i = 0; i < 12; i++) {
    const u = x + 56 + 8.1 * i
    poly(c,[u,y+7,u+3,y-7,u+9,y-7,u+6,y+7],i < n * 0.12 ? color : '#345065')
  }
}

function enginePanel(c,g) {
  const p = g.plane
  c.save()
  if (g.cockpit) {
    c.translate(1076,704)
    c.scale(0.72,0.72)
  } else c.translate(22,652)
  plate(c,0,0,249,126)
  segmentedMeter(c,18,28,'THR',p.throttle * 100,cyan)
  segmentedMeter(c,18,63,'FUEL',p.fuel,p.fuel <= 18 ? red : gold)
  segmentedMeter(c,18,98,'HULL',p.hull,p.hull < 50 ? red : mint)
  c.restore()
}

function valleyRadar(c,g) {
  const p = g.plane
  const r = 95
  c.save()
  if (g.cockpit) {
    c.translate(105,669)
    c.scale(0.88,0.88)
  } else c.translate(1155,675)
  circle(c,0,0,r+10,deep,rim)
  circle(c,0,0,r,'#0c3450',cyan)
  c.save()
  c.clip()
  const zoom = 0.056
  c.rotate(-p.heading)
  for (const side of [-1,1]) {
    const bank = []
    for (let n = -2200; n <= 2200; n += 84) {
      const w = waterway(p.z + n)
      bank.push((w.x + side*w.half - p.x)*zoom,-n*zoom)
    }
    poly(c,bank.concat([side*240,-150,side*240,150]),'#1d5474','#55d5ef',2)
    for (let i = 0; i < 2; i++) {
      const ridge = bank.map((v,j) => j%2 ? v : v + side*(24 + i*23 + 8*Math.sin(j*0.45)))
      poly(c,ridge.concat([side*240,-150,side*240,150]),i ? '#163652' : '#1c4363','#477194',1)
    }
  }
  circle(c,0,0,55,null,'#aee4f664',1)
  bar(c,-95,0,190,1,'#bcf6ff50')
  bar(c,0,-95,1,190,'#bcf6ff50')
  bar(c,-3-p.x*zoom,(p.z-runway.end)*zoom,6,(runway.end-runway.z)*zoom,frost)
  const route = g.targets.slice(g.index).concat([runway])
  let prev = [0,0]
  for (const t of route) {
    const x = (t.x - p.x)*zoom, y = (p.z-t.z)*zoom
    poly(c,prev.concat([x,y]),null,'#ffd169',1.5)
    circle(c,x,y,5,navy,orange,3)
    prev = [x,y]
  }
  for (const f of g.fuelRings) {
    if (!f.used) circle(c,(f.x-p.x)*zoom,(p.z-f.z)*zoom,4,cyan)
  }
  c.restore()
  label(c,'N',-Math.sin(p.heading)*83,-Math.cos(p.heading)*83,15,frost,'center')
  poly(c,[0,-13,10,12,0,8,-10,12],frost,navy,2)
  c.restore()
}

function objectiveSymbol(c, type, x, y) {
  c.save()
  c.translate(x,y)
  if (type === 'ring') {
    circle(c,0,0,19,null,navy,5)
    circle(c,0,0,5,navy)
    for (let i=0;i<4;i++) {
      c.rotate(Math.PI/2)
      bar(c,-2,-27,4,13,navy)
    }
  } else if (type === 'drop') {
    poly(c,[-22,1,-20,-11,-9,-20,9,-20,20,-11,22,1],navy)
    poly(c,[-19,0,0,17,19,0],null,navy,3)
    bar(c,-8,10,16,13,navy)
  } else {
    poly(c,[-8,-20,8,-20,22,22,-22,22],navy)
    for (let i = -14; i < 22; i+=10) bar(c,-1.5,i,3,6,gold)
  }
  c.restore()
}

function objectiveBanner(c,g,nav) {
  const { target, distance, bearing } = nav
  const landing = target === runway
  const drop = target.type === 'drop'
  const action = landing ? 'LAND  RWY 36' : drop ? 'SUPPLY DROP' : 'RESCUE RING'
  const range = distance < 1000 ? Math.round(distance)+' M' : (distance/1000).toFixed(1)+' KM'
  const color = landing ? mint : orange
  c.save()
  if (g.cockpit) {
    c.translate(467,93)
    c.scale(0.72,0.72)
  } else c.translate(365,686)
  plate(c,0,0,550,92,deep,color)
  poly(c,[12,0,84,0,70,92,0,92,0,12],color)
  objectiveSymbol(c,target.type,38,46)
  const caption = landing ? 'FINAL APPROACH' :
    g.sortie.name.toUpperCase() + '    /    ' + pad(g.index+1) + ' OF ' + pad(g.targets.length)
  label(c,caption,99,23,16,color,'left',225)
  label(c,action,97,58,33,frost,'left',267)
  const str = g.landing ? g.landing.grade.toUpperCase() : range
  label(c,str,525,57,27,color,'right',117)
  c.save()
  c.translate(385,55)
  c.rotate(bearing)
  poly(c,[0,-16,12,13,0,7,-12,13],color)
  c.restore()
  if (!landing) {
    const slot = 184 / g.targets.length
    for (let i = 0; i < g.targets.length; i++) bar(c,341+slot*i,20,slot-5,6,i<=g.index ? color : '#43647e')
  } else label(c,'HDG 000°   /   50–73 KT',525,24,15,mint,'right')
  c.restore()
}

function approachDirector(c,g,nav) {
  const p = g.plane
  if (nav.target !== runway || g.landing) return
  const ok = Math.abs(p.heading / DEG) < 10 && Math.abs(p.x) < 20
  const angleOk = p.climb >= -4.1 && p.climb <= 0
  const speedOk = p.speed * KT >= 50 && p.speed * KT < 74
  const text = !ok ? 'ALIGN  000°' : !speedOk ? (p.speed * KT > 73 ? 'SLOW DOWN' : 'ADD POWER')
    : !angleOk ? 'CHECK SINK' : 'ON GLIDE'
  const color = ok && angleOk && speedOk ? mint : gold
  const y = g.cockpit ? 187 : 126
  plate(c,508,y,264,42,deep,color)
  for (const x of [526,545,735,754]) circle(c,x,y+21,6,color)
  label(c,text,640,y+21,20,color,'center')
}

function advisory(c,g,nav) {
  const p = g.plane
  const prediction = predictDrop(g)
  let warning = ''
  const hazard = terrainWarning(g)
  let color = gold
  if (g.landing) {
    color = mint
    warning = g.landing.grade.toUpperCase()+' LANDING   +'+g.landing.bonus
  } else if (p.stalled) {
    color = '#ff6741'
    warning = 'STALL   /   POWER UP'
  } else if (p.scrape > 0) warning = 'TERRAIN   /   PULL UP'
  else if (hazard) warning = hazard
  else if (p.y - g.world.height(p.x,p.z) < 28 && nav.target !== runway) warning = 'LOW ALTITUDE'
  else if (prediction?.ready && g.reload <= 0) {
    color = mint
    warning = 'DROP NOW   /   SPACE'
  } else if (g.messageTime > 0) warning = g.message
  else if (prediction && g.crates.some(item => item.target === nav.target)) warning = "SUPPLIES INBOUND"
  else if (Math.abs(nav.bearing) > 0.78) warning = nav.bearing > 0 ? 'TURN RIGHT  >>' : '<<  TURN LEFT'
  else if (prediction) {
    warning = "AIM WHITE DOT AT X"
  } else if (p.fuel < 18) warning = 'LOW FUEL'
  else if (Math.abs(p.gust) > 2.2) warning = 'GUST   '+Math.round(Math.abs(p.gust)*KT)+' KT'
  if (!warning) return
  const y = g.cockpit ? 206 : 181
  plate(c,460,y,360,44,deep,color)
  label(c,warning,640,y+22,21,color,'center',336)
}

function steeringReticle(c, input) {
  if (!input?.mouse) return
  const { x,y } = input
  circle(c,x,y,14,null,navy,4)
  circle(c,x,y,14,null,frost,2)
  circle(c,x,y,3,gold)
  for (const sign of [-1,1]) {
    bar(c,x+sign*19-5,y-1,10,2,navy)
    bar(c,x-1,y+sign*19-5,2,10,navy)
  }
}

export function drawHUD(c,g,input) {
  const nav = guidance(g)
  flightTelemetry(c,g)
  compassStrip(c,g.plane)
  scoreBoard(c,g)
  enginePanel(c,g)
  valleyRadar(c,g)
  objectiveBanner(c,g,nav)
  approachDirector(c,g,nav)
  altitudeCue(c,g,nav)
  supplySight(c,g,nav)
  flightPathMarker(c,g,nav)
  landingChecklist(c,g,nav)
  advisory(c,g,nav)
  steeringReticle(c,input)
}

// The menu and its hit regions share geometry. Keyboard and pointer events
// ultimately dispatch the same actions.
const buttons = []
function registerButton(x,y,w,h,key) {
  buttons.push({ x, y, w, h, key })
}

export function buttonAt(x,y) {
  return buttons.find(b => x >= b.x && x <= b.x+b.w && y >= b.y && y <= b.y+b.h)?.key
}

function rescueBadge(c,x,y) {
  c.save()
  c.translate(x,y)
  for (const side of [-1,1]) {
    c.save()
    c.scale(side,1)
    for (let i=0; i<3; i++) {
      const n = 56-i*9
      const v = i*9-13
      poly(c,[16,v,n,v,n-7,v+6,16,v+6],frost)
    }
    c.restore()
  }
  poly(c,[-19,-16,0,-24,19,-16,19,9,0,25,-19,9],red,'white',2)
  bar(c,-12,-5,24,8,'white')
  bar(c,-4,-13,8,24,'white')
  c.restore()
}

function titleLettering(c) {
  rescueBadge(c,91,57)
  label(c,'ALPINE  RESCUE  SERVICE',163,57,18,frost)
  c.save()
  c.transform(1,0,-0.16,1,52,0)
  for (const [word,y,size,w,color] of [['GLACIER',147,126,533,frost],['LINE',259,151,329,orange]]) {
    for (const depth of [10,5,0]) {
      label(c,word,14+depth,y+depth,size,depth===0 ? color : depth===5 ? '#133e59' : '#061328','left',w)
    }
  }
  // A small skyline cut in the trailing speed bars.
  for (let i = 0; i < 3; i++) {
    const u = 362
    const v = 270 + 14*i
    bar(c,u,v,155-i*15,9,orange)
  }
  poly(c,[360,264,403,216,426,239,455,194,518,264],frost)
  poly(c,[395,245,403,226,424,251,456,207,475,236,458,227,437,264,418,264],navy)
  c.restore()
  label(c,'RESCUE OVER THE WHITE TEETH',41,352,25,'#fffaff','left',506)
}

function primaryButton(c,x,y,w,caption,key='Enter') {
  registerButton(x,y,w,62,key)
  plate(c,x,y+5,w,62,'#862c17',null)
  plate(c,x,y,w,62,orange,'#ffda6b')
  poly(c,[x+21,y+18,x+40,y+31,x+21,y+44],navy)
  label(c,caption,x+57,y+31,25,navy,'left',w-180)
  plate(c,x+w-106,y+12,88,38,navy,null,6)
  label(c,'ENTER',x+w-62,y+31,17,'white','center')
}


function sortieSelection(c,g) {
  plate(c,38,400,501,161,'#051b32ee','#528ca4')
  label(c,'SORTIE SELECT',56,425,16,cyan)
  for (let i=0; i<3; i++) {
    const x = 56 + i*156
    const selected = g.choice === i
    plate(c,x,446,150,47,selected ? frost : '#183855',selected ? frost : '#396282',6)
    label(c,pad(i+1),x+14,469,15,selected ? '#e33714' : gold)
    label(c,sorties[i].name,x+44,469,16,selected ? navy : frost,'left',99)
    registerButton(x,446,150,47,'Digit'+(i+1))
  }
  label(c,'CONDITIONS',56,529,15,cyan)
  for (let i=0; i<3; i++) {
    const x = 189 + i*112
    const active = g.level === i
    plate(c,x,510,104,37,active ? gold : '#183855',active ? gold : '#396282',5)
    label(c,difficulties[i].name,x+52,529,16,active ? navy : frost,'center')
    registerButton(x,510,104,37,'level'+i)
  }
  primaryButton(c,38,581,501,'START SORTIE')
}

function quickControls(c) {
  plate(c,38,689,1204,85,'#04182feb',rim,12)
  const groups = [
    ['FLIGHT SCHOOL','H  /  All controls'],
    ['MOUSE  /  ARROWS','Bank & pitch'],
    ['W  /  S','Throttle'],
    ['SPACE  /  CLICK','Drop supplies'],
    ['C','Camera'],
    ['P  /  M','Pause & mute']
  ]
  const starts = [61,295,523,682,911,1051]
  for (let i = 0; i < groups.length; i++) {
    const x = starts[i]
    if (i) bar(c,x-22,707,1,49,'#3d6b85')
    label(c,groups[i][0],x,716,17,i === 0 ? gold : cyan)
    label(c,groups[i][1],x,745,18,frost)
  }
  registerButton(38,689,244,85,'KeyH')
}

function titleScreen(c,g) {
  const fade = c.createLinearGradient(0,0,684,81)
  fade.addColorStop(0,'#03152afc')
  fade.addColorStop(0.42,'#092443ec')
  fade.addColorStop(0.72,'#113452b8')
  fade.addColorStop(1,'#14325e00')
  bar(c,0,0,1280,800,fade)
  titleLettering(c)
  sortieSelection(c,g)
  quickControls(c)
  if (g.muted) {
    plate(c,1110,23,145,40)
    label(c,'M  /  MUTED',1183,43,16,gold,'center')
  }
}

function card(c,caption,title) {
  bar(c,0,0,1280,800,'#02142d8a')
  plate(c,282,123,716,554,'#04192ffa',rim,19)
  bar(c,307,123,163,5,orange)
  rescueBadge(c,902,187)
  label(c,caption,327,173,19,cyan)
  label(c,title,325,229,44,frost,'left',515)
  bar(c,327,271,626,1,'#395e76')
}

function field(c,y,key,value,color=frost) {
  label(c,key,327,y,18,cyan)
  label(c,value,949,y,21,color,'right',413)
}

function footer(c,caption) {
  primaryButton(c,327,566,626,caption)
  label(c,'ESC  /  RETURN TO BASE',640,651,14,cyan,'center')
}

function briefing(c,g) {
  card(c,'SORTIE  '+pad(g.choice+1)+'   /   '+g.difficulty.name.toUpperCase(),g.sortie.name.toUpperCase())
  routeBrief(c,g)
  landingBrief(c)
  label(c,g.sortie.radio,327,309,20,frost,'left',624)
  label(c,g.sortie.instruction,327,345,20,gold,'left',624)
  label(c,'Blue lightning rings restore 32% fuel. Circle back for misses.',327,382,18,frost,'left',624)
  field(c,431,'PAR TIME',timer(g.sortie.par))
  field(c,474,'RUNWAY 36','North 000°   /   Speed 50–73 kt')
  field(c,517,'TOUCHDOWN','Wings level   /   V/S above -800 FPM',mint)
  footer(c,'TAKE OFF')
}

function helpScreen(c) {
  card(c,'FIELD MANUAL','FLIGHT SCHOOL')
  const rows = [
    ['Bank left / right','Mouse X   ·   Left / Right   ·   A / D'],
    ['Climb / dive','Mouse Y   ·   Up / Down'],
    ['Throttle up / down','W / S   ·   Stall below 49 kt'],
    ['Release crate','Click / Space at DROP NOW'],
    ['Cockpit / chase','C'],
    ['Pause / mute / restart','P   /   M   /   R'],
    ['Sortie / difficulty','1–3   /   Left or Right at base']
  ]
  rows.forEach(([k,v],i) => field(c,300+i*36,k,v))
  primaryButton(c,327,566,626,'CLOSE MANUAL')
  label(c,'H   /   TOGGLE HELP',640,650,14,cyan,'center')
}

function pauseScreen(c,g) {
  card(c,g.sortie.name.toUpperCase(),'FLIGHT PAUSED')
  field(c,311,'ROUTE',g.index+' / '+g.targets.length+' complete')
  field(c,357,'SCORE',pad(g.score,6),gold)
  field(c,403,'TIME',timer(g.elapsed))
  field(c,449,'FUEL',Math.ceil(g.plane.fuel)+'%')
  field(c,495,'R   /   RESTART','H   /   Controls')
  footer(c,'RESUME')
}

function debriefScreen(c,g) {
  const passed = !g.failure
  card(c,'SORTIE  '+pad(g.choice+1)+'   /   GRADE  '+g.grade,passed ? 'RESCUE COMPLETE' : 'FLIGHT LOST')
  flightRecord(c,g)
  touchdownReport(c,g)
  field(c,310,passed ? 'LANDING' : 'REPORT',
    g.failure || g.landing.grade+'   +'+g.landing.bonus,passed ? mint : gold)
  field(c,352,'CLEAN TARGETS',g.clean+' / '+g.targets.length)
  field(c,394,'BEST COMBO','×'+g.best)
  field(c,436,'ELAPSED',timer(g.elapsed))
  field(c,478,'SCORE',pad(g.score,6),gold)
  label(c,'R   /   RESTART SORTIE',328,529,16,cyan)
  const complete = g.campaign.every(Boolean)
  footer(c,!passed ? 'TRY AGAIN' : complete ? 'CAMPAIGN REPORT' : 'NEXT SORTIE')
}

function campaignScreen(c,g) {
  card(c,'WHITE TEETH   /   03 OF 03','CAMPAIGN COMPLETE')
  label(c,'All teams accounted for. The pass is clear.',328,303,20,mint)
  g.campaign.forEach((result,i) => {
    field(c,361+i*48,sorties[i].name,result.grade+'    /    '+pad(result.score,6))
  })
  const total = g.campaign.reduce((v,r) => v+r.score,0)
  field(c,515,'TOTAL SCORE',pad(total,6),gold)
  footer(c,'RETURN TO BASE')
}

export function drawScreen(c,g) {
  buttons.length = 0
  if (g.phase === 'title') titleScreen(c,g)
  if (g.phase === 'brief') briefing(c,g)
  if (g.phase === 'help') helpScreen(c)
  if (g.phase === 'pause') pauseScreen(c,g)
  if (g.phase === 'result') debriefScreen(c,g)
  if (g.phase === 'campaign') campaignScreen(c,g)
}

// Translate world-space offsets to the pilot's frame for the cargo sight.
// Forward is always up, including when approaching a missed camp from the north.
function planeFrame(x,z,heading) {
  const co = Math.cos(heading)
  const si = Math.sin(heading)
  return {
    right: x*co - z*si,
    ahead: z*co + x*si
  }
}

function sightGrid(c,t,zoom) {
  for (let i=-3; i<=3; i++) {
    const tone = i === 0 ? '#47879b' : '#1c5065'
    bar(c,-98,i*21,196,1,tone)
    bar(c,i*28,-76,1,152,tone)
  }
  const radius = t.radius * zoom
  circle(c,0,0,radius,'#ff600035',orange,2)
  circle(c,0,0,radius*0.61,null,'#ffbe67a0',1)
  const cross = radius*0.43
  c.save()
  c.rotate(Math.PI/4)
  bar(c,-cross,-4,cross*2,8,orange)
  bar(c,-4,-cross,8,cross*2,orange)
  c.restore()
}

function projectedImpact(c,x,y,ready) {
  const tint = ready ? mint : frost
  circle(c,x,y,9,'#0a1c36',tint,2)
  circle(c,x,y,3,tint)
  bar(c,x-17,y,10,2,tint)
  bar(c,x+7,y,10,2,tint)
  bar(c,x-1,y-17,2,10,tint)
  bar(c,x-1,y+7,2,10,tint)
}

function parachuteTracker(c,x,y,height) {
  const spread = clamp(height/2,0,40)
  circle(c,x,y,6,'#00112295')
  const bottom = y-spread
  poly(c,[x-18,bottom-22,x,bottom,x+18,bottom-22],null,frost,1.5)
  poly(c,[
    x-20,bottom-22,x-16,bottom-31,x-8,bottom-36,x,bottom-38,
    x+8,bottom-36,x+16,bottom-31,x+20,bottom-22
  ],red,navy)
  poly(c,[x-8,bottom-22,x-4,bottom-37,x+4,bottom-37,x+8,bottom-22],frost)
  bar(c,x-8,bottom-7,16,14,navy)
  bar(c,x-7,bottom-6,14,12,gold)
  bar(c,x-2,bottom-6,4,12,'#99512a')
}

function supplySight(c,g,nav) {
  const prediction = predictDrop(g)
  if (!prediction) return
  const t = nav.target
  const p = g.plane
  const crate = g.crates.find(item => item.target === t)
  const current = crate
    ? planeFrame(crate.x-t.x,crate.z-t.z,p.heading)
    : planeFrame(prediction.x,prediction.z,p.heading)
  const x = current.right
  const y = -current.ahead
  const zoom = Math.min(0.81,78 / Math.max(1,Math.abs(x)),62 / Math.max(1,Math.abs(y)))
  const color = prediction.ready || crate ? mint : cyan
  c.save()
  c.translate(1134,302)
  plate(c,-121,-129,242,252,deep,color)
  label(c,crate ? 'CHUTE TRACK' : 'DROP SIGHT',0,-105,18,color,'center')
  sightGrid(c,t,zoom)
  if (crate) {
    const height = Math.max(0,crate.y-t.y)
    parachuteTracker(c,x*zoom,y*zoom,height)
    label(c,'IMPACT   '+(height/22).toFixed(1)+' S',0,99,18,color,'center')
  } else {
    projectedImpact(c,x*zoom,y*zoom,prediction.ready)
    const aim = Math.abs(x)<14 ? 'CENTRED' : (x>0 ? 'LEFT   ' : 'RIGHT   ')+Math.round(Math.abs(x))+' M'
    label(c,prediction.ready ? 'RELEASE' : aim,0,99,18,color,'center')
  }
  c.restore()
}

// Direction of actual travel, including wind and sink. The fixed aircraft
// silhouette would otherwise hide the difference between pitch and climb.
function flightPathMarker(c,g,nav) {
  const p = g.plane
  if (g.landing || nav.target.type === 'drop') return
  if (Math.abs(p.pitch) < 0.022 && Math.abs(p.roll) < 0.29 && !p.stalled) return
  const forward = p.speed*Math.cos(p.pitch)+p.wind*Math.sin(p.heading)
  const dx = FOCAL*p.wind*Math.cos(p.heading)/forward
  const dy = FOCAL*(Math.tan(p.pitch)*0.68-p.climb/forward)
  const view = g.cockpit ? 300 : 293
  c.save()
  c.translate(640,380)
  c.rotate(-p.roll*(g.cockpit ? 0.84 : 0.16))
  c.translate(dx,view+dy-380)
  for (const [weight,color] of [[5,navy],[2,mint]]) {
    circle(c,0,0,8,null,color,weight)
    bar(c,-25,-weight/2,17,weight,color)
    bar(c,8,-weight/2,17,weight,color)
    bar(c,-weight/2,-18,weight,10,color)
  }
  c.restore()
}

function altitudeCue(c,g,nav) {
  const t = nav.target
  if (t.type !== 'ring' || Math.abs(nav.delta)<t.radius*0.55) return
  const dir = nav.delta>0 ? 'CLIMB' : 'DESCEND'
  const labelText = dir+'   '+Math.round(Math.abs(nav.delta)*FT)+' FT'
  plate(c,22,162,200,38,deep,gold)
  label(c,labelText,122,181,17,gold,'center')
}

function landingChecklist(c,g,nav) {
  const p = g.plane
  if (nav.target !== runway || g.landing || nav.distance < 65) return
  if (p.z > runway.end || p.z < runway.z-2000) return
  const along = runway.z-p.z
  const pathHeight = Math.max(5,(along+122)*0.09)
  const pathError = p.y-pathHeight
  const center = Math.abs(p.x)<11
  const high = pathError > 9
  const low = pathError < -9
  const side = p.x<0 ? 'RIGHT' : 'LEFT'
  const correction = center ? 'CENTRED' : side+'  '+Math.round(Math.abs(p.x))+' M'
  const glide = high ? 'HIGH' : low ? 'LOW' : 'ON PATH'
  const speed = p.speed*KT
  c.save()
  c.translate(23,166)
  plate(c,0,0,222,142,deep,rim)
  label(c,'LANDING CHECK',15,22,16,frost)
  for (const [y,name,value,ok] of [
    [56,'AXIS',correction,center],
    [86,'SLOPE',glide,!high && !low],
    [116,'SPD',speed>73 ? 'SLOW' : speed<50 ? 'POWER' : 'SET',speed>=50 && speed<74]
  ]) {
    const tint = ok ? mint : gold
    circle(c,19,y,5,tint)
    label(c,name,34,y,14,cyan)
    label(c,value,204,y,16,tint,'right',109)
  }
  c.restore()
}

// A scaled north-up planning chart. It uses the actual target coordinates,
// including optional fuel diversions. The chart exaggerates lateral distance.
function routeBrief(c,g) {
  c.save()
  c.translate(30,123)
  plate(c,0,0,230,554,'#051c33f5',rim)
  label(c,'ROUTE',17,29,18,cyan)
  label(c,'N',201,29,16,gold,'center')
  poly(c,[201,7,193,18,209,18],gold)
  const x = value => 114 + value*0.27
  const y = value => 469 - value*0.073
  const left = []
  const right = []
  for (let z=0; z<5550; z+=80) {
    const w = waterway(z)
    left.push([Math.max(14,x(w.x-w.half)),y(z)])
    right.push([Math.min(216,x(w.x+w.half)),y(z)])
  }
  poly(c,left.concat(right.reverse()).flat(),'#0e6e8e','#5ed8ea',1.2)
  for (let i=1; i<=5; i++) {
    bar(c,14,y(i*1000),202,1,'#6ab7cb66')
    label(c,i+'K',17,y(i*1000)-11,12,'#aae4f1')
  }
  let prev = [x(0),y(0)]
  for (const t of g.targets.concat([runway])) {
    const u = x(t.x)
    const v = y(t.z)
    poly(c,prev.concat([u,v]),null,'#ffe391',2)
    prev = [u,v]
  }
  for (const t of g.fuelRings) {
    circle(c,x(t.x),y(t.z),6,navy,cyan)
  }
  for (let i = 0; i<g.targets.length; i++) {
    const t = g.targets[i]
    const u = x(t.x)
    const v = y(t.z)
    const drop = t.type === 'drop'
    if (drop) bar(c,u-11,v-11,22,22,orange)
    else circle(c,u,v,11,gold)
    label(c,i+1,u,v,15,navy,'center')
    const side = u>133 ? -1 : 1
    const value = drop ? 'DROP' : Math.round(t.y*FT)+' FT'
    label(c,value,u+side*16,v,13,'white',side<0 ? 'right' : 'left')
  }
  bar(c,109,y(runway.end),10,y(runway.z)-y(runway.end),frost)
  label(c,'36',134,91,17,frost)
  poly(c,[114,455,125,483,114,479,103,483],frost,navy)
  label(c,'BASE',141,470,13,cyan)
  bar(c,16,503,197,1,rim)
  circle(c,27,527,6,null,cyan)
  label(c,'FUEL',43,527,15,cyan)
  circle(c,123,527,7,gold)
  label(c,'RING',137,527,15,gold)
  c.restore()
}

function landingBrief(c) {
  c.save()
  c.translate(1020,123)
  plate(c,0,0,230,554,'#051c33f5',rim)
  label(c,'RWY 36',18,29,18,cyan)
  label(c,'000°',210,29,18,frost,'right')
  poly(c,[36,230,91,61,139,61,194,230],'#476586',frost,1.8)
  for (let i=0;i<5;i++) {
    const y = 69+i*26
    bar(c,113,y,4,13,frost)
  }
  for (const sign of [-1,1]) {
    for (let j=0; j<5; j++) {
      const u = 115+sign*(11+j*12)
      poly(c,[u,223,u+6*sign,223,u-2*sign,199,u-7*sign,199],frost)
    }
  }
  for (let i=0; i<9; i++) circle(c,40+i*18.75,244,4,mint)
  label(c,'GLIDE LIGHTS',17,291,16,cyan)
  for (let row=0; row<3; row++) {
    const y = 334+row*43
    for (let j=0; j<4; j++) {
      circle(c,27+j*22,y,7,j<3-row ? frost : red)
    }
    const state = ['HIGH','ON PATH','LOW'][row]
    label(c,state,210,y,16,row===1 ? mint : gold,'right')
  }
  bar(c,16,455,197,1,rim)
  label(c,'SILK LANDING',17,484,16,gold)
  label(c,'50–67 KT   /   -410 FPM',17,517,15,frost)
  c.restore()
}

function flightRecord(c,g) {
  if (!g.log.length) return
  c.save()
  c.translate(1018,123)
  plate(c,0,0,232,554,'#041a33f4',rim)
  label(c,'FLIGHT LOG',19,31,18,cyan)
  for (const [i,entry] of g.log.entries()) {
    const y = 73+i*64
    bar(c,18,y-12,195,1,'#3c607a')
    const name = entry.type === 'drop' ? 'DROP' : 'RING'
    label(c,pad(i+1)+'   '+name,18,y+7,14,frost)
    label(c,'+'+entry.points,212,y+7,16,gold,'right')
    label(c,entry.clean ? 'CLEAN' : 'CLEAR',18,y+31,14,entry.clean ? mint : frost)
    label(c,timer(entry.time),212,y+31,14,frost,'right')
  }
  bar(c,18,470,195,1,rim)
  label(c,'PAR BONUS',18,505,16,cyan)
  label(c,'+'+g.timeBonus,211,505,17,gold,'right')
  c.restore()
}

function touchdownReport(c,g) {
  const d = g.touchdown
  if (!d) return
  c.save()
  c.translate(30,123)
  plate(c,0,0,230,554,'#041a33f4',rim)
  label(c,'TOUCHDOWN',18,31,18,cyan)
  const rows = [
    ['SPEED',Math.round(d.speed)+' KT',d.speed>=50 && d.speed<74],
    ['SINK RATE',Math.round(d.descent*60*FT)+' FPM',d.descent<=4.1],
    ['HEADING ERROR',d.alignment.toFixed(1)+'°',d.alignment<10],
    ['BANK ANGLE',d.bank.toFixed(1)+'°',d.bank<12],
    ['CENTRE OFFSET',d.offset.toFixed(1)+' M',d.offset<20]
  ]
  for (const [i,[name,value,ok]] of rows.entries()) {
    const y = 76+i*82
    bar(c,18,y-16,192,1,'#3c607a')
    label(c,name,18,y+6,15,frost)
    label(c,value,18,y+37,24,ok ? mint : gold)
  }
  bar(c,18,469,192,1,rim)
  label(c,'HULL',18,505,16,cyan)
  label(c,Math.round(g.plane.hull)+'%',210,505,18,frost,'right')
  c.restore()
}
