// World units are metres, seconds and radians. North is positive Z.
export const W = 1280, H = 800
export const DEG = Math.PI / 180
export const TAU = Math.PI * 2
export const KT = 1.94384
export const FT = 3.28084
export const FOCAL = 805
export const STEP = 1 / 90
export const STALL = 25
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
export const mix = (a, b, k) => a + (b - a) * k
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a))

export const difficulties = [
  { name: 'Calm', wind: 0.3, fuel: 0.65 },
  { name: 'Standard', wind: 1, fuel: 1 },
  { name: 'Storm', wind: 1.65, fuel: 1.23 }
]

// Ring centres are [east, north, height above lake]. Omit height for drops.
export const sorties = [
  {
    name: 'Dawn Patrol',
    summary: '6 rings  /  Lake landing',
    radio: 'Scout the pass and mark a safe route through the Teeth.',
    instruction: 'Fly through six orange rings in order. Aim for the centre.',
    radius: 39, gust: 3.6, par: 118,
    course: [
      [0, 450, 142], [-65, 1050, 172], [48, 1650, 151],
      [115, 2240, 165], [0, 2840, 132], [0, 3870, 83]
    ],
    fuel: [[-20, 1350, 163], [86, 3330, 112]]
  },
  {
    name: 'Supply Drop',
    summary: '4 drops  /  Crosswinds',
    radio: 'Four climbing parties are stranded along the river.',
    instruction: 'Follow the smoke. Release over each X when DROP NOW lights.',
    radius: 36, gust: 6.2, par: 130,
    course: [[-70, 690], [170, 1550], [-145, 2490], [100, 3490]],
    fuel: [[60, 1100, 130], [-20, 3000, 125]]
  },
  {
    name: 'Whiteout Run',
    summary: '4 rings  /  2 drops  /  Dusk',
    radio: 'A blizzard is closing in. Bring the last teams supplies.',
    instruction: 'Thread the narrow rings and supply two camps before landing.',
    radius: 28, gust: 8.2, par: 134, storm: true,
    course: [
      [14, 475, 158], [148, 1110], [-52, 1810, 183],
      [-140, 2370], [52, 3090, 141], [0, 3860, 80]
    ],
    fuel: [[62, 1440, 171], [34, 3400, 120]]
  }
]
