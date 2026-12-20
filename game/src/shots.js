// Reconstruct a stationary flight moment. All scenery and instrumentation
// are rendered by the same path used for live sorties.
export function setShot(g, name) {
  g.phase = name === 'title' ? 'title' : 'flying'
  g.index = 4
  g.score = 6000
  g.elapsed = 49.74
  g.clean = 4
  g.best = g.combo = 5
  Object.assign(g.plane, {
    x: -8, y: 131, z: 2653, roll: -0.208, heading: 0.032,
    speed: 56.7, wind: 3.4, throttle: 0.74, fuel: 86, climb: 1.1
  })
  if (name === 'title') {
    Object.assign(g.plane, { x: -45, z: 2580, y: 185, heading: -0.3, roll: 0.04 })
  }
  if (name === 'cockpit') {
    g.cockpit = true
    g.index = 5
    g.score = 9000
    g.elapsed = 67.3
    Object.assign(g.plane, {
      x: -7, y: 101, z: 3590, roll: 0, heading: 0.016,
      speed: 47, climb: -2.45, wind: -2.3, throttle: 0.53, fuel: 77
    })
  }
  if (name === 'landing') {
    g.index = 6
    g.score = 12000
    g.elapsed = 92.88
    Object.assign(g.plane, {
      x: -1.4, y: 14, z: 4596, roll: 0.014, heading: 0.008,
      speed: 32.8, climb: -1.87, wind: 0.8, throttle: 0.3, fuel: 67
    })
  }
}
