import { STEP, difficulties, sorties } from './config.js'
import { seedFrom } from './rng.js'
import { createValley } from './terrain.js'
import { dropCrate, startSortie, tickMission } from './missions.js'
import { drawWorld } from './render3d.js'
import { drawRescuePlane, drawCockpit } from './aircraft.js'
import { drawScreen, drawHUD } from './hud.js'
import { bindControls } from './input.js'
import { AlpineAudio } from './audio.js'
import { setShot } from './shots.js'

const canvas = document.querySelector('#flight')
const c = canvas.getContext('2d', { alpha: false })
const params = new URLSearchParams(location.search)
const seed = seedFrom(params.get('seed'))
const world = createValley(seed)
const audio = new AlpineAudio(seed)
const campaign = Array(sorties.length).fill(null)
const shot = params.get('shot')
const frozen = ['title','cover','cockpit','landing'].includes(shot)
let game
let previousPhase
let previousTime
let accumulator = 0
let dirty = true

function changePhase(phase) {
  game.phase = phase
  controls.release()
  accumulator = 0
  dirty = true
  audio.sync(game)
}

function prepare(choice,level,phase) {
  game = startSortie(world,choice,level,event => audio.play(event))
  game.muted = audio.muted
  game.campaign = campaign
  changePhase(phase)
  if (phase === 'title') setShot(game,'title')
}

function returnToBase() {
  prepare(game.choice,game.level,'title')
}

function beginBriefing() {
  prepare(game.choice,game.level,'brief')
}

function selectSortie(key) {
  let { choice,level } = game
  if (key.startsWith('Digit')) choice = Number(key.at(-1))-1
  else if (key.startsWith('level')) level = Number(key.at(-1))
  else if (key === 'ArrowLeft') level = (level+2)%difficulties.length
  else if (key === 'ArrowRight') level = (level+1)%difficulties.length
  else return
  audio.play('click')
  prepare(choice,level,'title')
}

function confirm() {
  audio.play('click')
  switch (game.phase) {
    case 'title':
      beginBriefing()
      break
    case 'brief':
    case 'pause':
      changePhase('flying')
      break
    case 'result':
      if (game.failure) prepare(game.choice,game.level,'flying')
      else if (campaign.every(Boolean)) changePhase('campaign')
      else {
        let next = (game.choice+1)%sorties.length
        while (campaign[next]) next = (next+1)%sorties.length
        prepare(next,game.level,'brief')
      }
      break
    case 'campaign':
      campaign.fill(null)
      prepare(0,game.level,'title')
      break
    case 'help':
      changePhase(previousPhase)
      break
  }
}

function command(key) {
  dirty = true
  const phase = game.phase
  if (key === 'KeyM') {
    game.muted = audio.mute()
    return
  }
  if (key === 'KeyH') {
    if (phase === 'help') changePhase(previousPhase)
    else {
      previousPhase = phase
      changePhase('help')
    }
    return
  }
  if (key === 'Enter') return confirm()
  if (key === 'Escape') {
    if (phase === 'help') changePhase(previousPhase)
    else if (phase === 'flying') changePhase('pause')
    else returnToBase()
    return
  }
  if (phase === 'title') return selectSortie(key)
  if (phase === 'help') return
  if (key === 'KeyR') return prepare(game.choice,game.level,'flying')
  if (key === 'KeyP') {
    if (phase === 'pause') changePhase('flying')
    else if (phase === 'flying') changePhase('pause')
  }
  if (key === 'KeyC' && (phase === 'flying' || phase === 'pause')) game.cockpit = !game.cockpit
  if (key === 'Space') dropCrate(game)
}

function recordResult() {
  controls.release()
  if (game.failure) return
  const { score,grade } = game
  const old = campaign[game.choice]
  if (!old || score > old.score) campaign[game.choice] = { score,grade }
}

function render() {
  const title = game.phase === 'title' || (game.phase === 'help' && previousPhase === 'title')
  drawWorld(c,game)
  if (game.cockpit) drawCockpit(c,game)
  else drawRescuePlane(c,game,title)
  if (game.phase === 'flying' || game.phase === 'pause') drawHUD(c,game,controls?.pointer)
  drawScreen(c,game)
}

function frame(now) {
  const dt = Math.min(0.125,(now-(previousTime ?? now))/1000)
  previousTime = now
  if (game.phase === 'flying') {
    accumulator += dt
    const stick = controls.readStick()
    while (accumulator >= STEP) {
      tickMission(game,stick)
      accumulator -= STEP
      if (game.phase === 'result') {
        recordResult()
        break
      }
    }
    audio.sync(game)
    dirty = true
  }
  if (dirty) {
    render()
    dirty = false
  }
  requestAnimationFrame(frame)
}

const controls = bindControls(canvas,() => game,command,() => audio.unlock())
prepare(0,1,'title')
if (frozen) setShot(game,shot)
render()
dirty = false
if (!frozen) requestAnimationFrame(frame)
