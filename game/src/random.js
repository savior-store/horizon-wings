// Horizon Wings - Random number generator (seeded)
export function createRandom(seed) {
  let state = seed >>> 0;
  
  function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  }
  
  function nextInt(min, max) {
    return Math.floor(next() * (max - min + 1)) + min;
  }
  
  function nextFloat(min, max) {
    return next() * (max - min) + min;
  }
  
  return { next, nextInt, nextFloat };
}