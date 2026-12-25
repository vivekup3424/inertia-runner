// Small maths helpers.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

function weighted(opts) {
  let total = 0;
  for (const o of opts) total += o[1];
  let r = Math.random() * total;
  for (const o of opts) { r -= o[1]; if (r <= 0) return o[0]; }
  return opts[0][0];
}

// stable pseudo-random number in [0, 1) for an integer-ish key
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export { clamp, lerp, rand, weighted, hash };
