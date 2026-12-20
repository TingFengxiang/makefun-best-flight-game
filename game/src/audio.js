import { randomStream } from './rng.js'

// One mixer per page. All sources are oscillators or seeded noise buffers.
export class AlpineAudio {
  constructor(seed) {
    this.random = randomStream(seed + 431)
    this.muted = false
    this.context = null
    this.stallPulse = 0
  }

  unlock() {
    if (!window.AudioContext) return
    if (!this.context) {
      const ctx = this.context = new AudioContext()
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.46
      this.master.connect(ctx.destination)
      this.createEngine()
      this.createWind()
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {})
  }

  mute() {
    this.muted = !this.muted
    if (this.context) {
      const t = this.context.currentTime
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.46,t,0.018)
    }
    return this.muted
  }

  createEngine() {
    const ctx = this.context
    this.engine = ctx.createGain()
    this.engine.gain.value = 0
    const exhaust = ctx.createBiquadFilter()
    exhaust.type = 'lowpass'
    exhaust.frequency.value = 260
    this.engine.connect(exhaust).connect(this.master)
    this.cylinders = [1,1.019,2,3.008].map((ratio,i) => {
      const osc = ctx.createOscillator()
      osc.type = i < 2 ? 'triangle' : 'sine'
      const level = ctx.createGain()
      level.gain.value = [0.66,0.37,0.24,0.12][i]
      osc.connect(level).connect(this.engine)
      osc.start()
      return { osc, ratio }
    })
  }

  createWind() {
    const ctx = this.context
    this.noise = ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const channel = this.noise.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = this.random()*2-1
    const source = ctx.createBufferSource()
    source.buffer = this.noise
    source.loop = true
    this.air = ctx.createBiquadFilter()
    this.air.type = 'bandpass'
    this.air.Q.value = 0.62
    this.wind = ctx.createGain()
    this.wind.gain.value = 0
    source.connect(this.air).connect(this.wind).connect(this.master)
    source.start()
  }

  sync(g) {
    if (!this.context) return
    const p = g.plane
    const on = g.phase === 'flying'
    const now = this.context.currentTime
    const rpm = 33 + p.throttle * 49 + p.speed * 0.23
    for (const {osc,ratio} of this.cylinders) {
      osc.frequency.setTargetAtTime(rpm*ratio,now,0.12)
    }
    this.engine.gain.setTargetAtTime(on && p.fuel ? 0.17 + p.throttle*0.14 : 0,now,0.09)
    this.air.frequency.setTargetAtTime(295 + p.speed*7 + Math.abs(p.wind)*31,now,0.15)
    this.wind.gain.setTargetAtTime(on ? p.speed*0.002 + Math.abs(p.gust)*0.02 : 0,now,0.1)
    if (on && p.stalled && now >= this.stallPulse) {
      this.stallPulse = now + 0.46
      this.tone(392,330,0,0.16,0.14,'square')
    }
  }

  tone(from,to,delay,duration,volume,wave = 'sine') {
    const ctx = this.context
    const start = ctx.currentTime + delay
    const oscillator = ctx.createOscillator()
    oscillator.type = wave
    oscillator.frequency.setValueAtTime(from,start)
    oscillator.frequency.exponentialRampToValueAtTime(to,start+duration)
    const volumeNode = ctx.createGain()
    volumeNode.gain.setValueAtTime(0,start)
    volumeNode.gain.linearRampToValueAtTime(volume,start+0.012)
    volumeNode.gain.exponentialRampToValueAtTime(0.0001,start+duration)
    oscillator.connect(volumeNode).connect(this.master)
    oscillator.start(start)
    oscillator.stop(start+duration+0.02)
  }

  snowSpray() {
    const ctx = this.context
    const spray = ctx.createBufferSource()
    spray.buffer = this.noise
    const volume = ctx.createGain()
    const start = ctx.currentTime
    volume.gain.setValueAtTime(0.13,start)
    volume.gain.exponentialRampToValueAtTime(0.001,start+1.65)
    spray.connect(volume).connect(this.master)
    spray.start()
    spray.stop(start+1.7)
  }

  play(event) {
    if (!this.context || this.muted) return
    if (event === 'snow') return this.snowSpray()
    if (event === 'drop') return this.tone(1440,190,0,1.16,0.35)
    if (event === 'hit') return this.tone(140,27,0,0.56,0.45,'sawtooth')
    const chords = {
      ring: [659,988,1318],
      fuel: [440,554,880,1108],
      success: [523,659,784,1046,1318],
      fail: [330,294,220,165],
      click: [760]
    }
    const stinger = event === 'success' || event === 'fail'
    chords[event]?.forEach((hz,i) => {
      this.tone(hz,hz,i*(stinger ? 0.15 : 0.063),stinger ? 0.86 : 0.34,0.32,
        event === 'fail' ? 'triangle' : 'sine')
    })
  }
}
