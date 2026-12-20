import { clamp, W, H } from './config.js'
import { buttonAt } from './hud.js'

const directions = new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyD'])
const bindings = new Set([
  ...directions,'KeyW','KeyS','KeyR','KeyC','KeyM','KeyP','KeyH',
  'Space','Enter','Escape','Digit1','Digit2','Digit3'
])

function stickAxis(distance, range) {
  const n = Math.abs(distance)
  if (n < 18) return 0
  return Math.sign(distance) * clamp((n-18)/range,0,1)
}

export function bindControls(canvas,getGame,dispatch,unlock) {
  const keys = new Set()
  const pointer = { x: W/2, y: H/2, mouse: false }
  function release() {
    keys.clear()
    pointer.mouse = false
    canvas.style.cursor = 'default'
  }

  function eventPoint(event) {
    const bounds = canvas.getBoundingClientRect()
    pointer.x = (event.clientX - bounds.left) * W / bounds.width
    pointer.y = (event.clientY - bounds.top) * H / bounds.height
  }

  window.addEventListener('keydown',event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const code = event.code === 'NumpadEnter' ? 'Enter' : event.code
    if (!bindings.has(code)) return
    event.preventDefault()
    if (event.repeat) return
    unlock()
    if (directions.has(code)) {
      pointer.mouse = false
      canvas.style.cursor = 'default'
    }
    keys.add(code)
    dispatch(code)
  })
  window.addEventListener('keyup',event => keys.delete(event.code))

  canvas.addEventListener('pointermove',event => {
    eventPoint(event)
    if (getGame().phase === 'flying') {
      pointer.mouse = true
      canvas.style.cursor = 'none'
    } else {
      canvas.style.cursor = buttonAt(pointer.x,pointer.y) ? 'pointer' : 'default'
    }
  })
  canvas.addEventListener('pointerleave',() => {
    pointer.mouse = false
  })
  canvas.addEventListener('pointerdown',event => {
    if (event.button !== 0) return
    eventPoint(event)
    unlock()
    if (getGame().phase === 'flying') dispatch('Space')
    else {
      const key = buttonAt(pointer.x,pointer.y)
      if (key) dispatch(key)
    }
  })
  function autoPause() {
    release()
    if (getGame().phase === 'flying') dispatch('KeyP')
  }
  window.addEventListener('blur',autoPause)
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) autoPause()
  })

  function readStick() {
    const left = keys.has('ArrowLeft') || keys.has('KeyA')
    const right = keys.has('ArrowRight') || keys.has('KeyD')
    const pitch = Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))
    const bank = Number(right) - Number(left)
    return {
      bank: bank || (pointer.mouse ? stickAxis(pointer.x-W/2,445) : 0),
      pitch: pitch || (pointer.mouse ? stickAxis(H/2-pointer.y,296) : 0),
      power: Number(keys.has('KeyW')) - Number(keys.has('KeyS'))
    }
  }
  return { pointer, readStick, release }
}
