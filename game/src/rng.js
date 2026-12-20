// Each subsystem owns a stream so drawing more frames never changes the weather.
export function randomStream(seed) {
  let n = seed >>> 0
  return function random() {
    n = (n + 0x6d2b79f5) | 0
    let x = Math.imul(n ^ (n >>> 15), 1 | n)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function seedFrom(value) {
  if (value === null) return 7
  if (Number.isFinite(+value)) return +value >>> 0
  let n = 0
  for (const letter of value) n = Math.imul(n, 31) + letter.charCodeAt(0)
  return n >>> 0
}
