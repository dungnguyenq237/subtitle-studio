/** Short unique cue ids: per-session counter + random suffix (crypto.getRandomValues when available). */
let counter = 0;
const session = randomChunk();

function randomChunk(): string {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } }).crypto;
  let n: number;
  if (c?.getRandomValues) {
    const a = new Uint32Array(1);
    c.getRandomValues(a);
    n = a[0];
  } else {
    n = Math.floor(Math.random() * 0x100000000);
  }
  return n.toString(36).padStart(7, '0').slice(-5);
}

export function createCueId(): string {
  counter = (counter + 1) % Number.MAX_SAFE_INTEGER;
  return `c${session}${counter.toString(36)}`;
}
