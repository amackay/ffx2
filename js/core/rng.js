// Seeded RNG (mulberry32). rng() in [0,1).
let s = 1 >>> 0;
export function seed(n) { s = (n >>> 0) || 1; }
export function rng() {
  s = (s + 0x6D2B79F5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function rint(a, b) { return a + Math.floor(rng() * (b - a + 1)); }
export function pick(arr) { return arr[Math.floor(rng() * arr.length)]; }
