// In-place iterative radix-2 FFT on separate real/imag Float64Arrays.
// Length must be a power of two. inverse=true performs the inverse (scaled by 1/n).
export function fft(re, im, inverse = false) {
  const n = re.length;
  // bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const ang = ((inverse ? 2 : -2) * Math.PI) / size;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let start = 0; start < n; start += size) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = start + k, b = a + half;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
}

export function nextPow2(n) {
  let m = 1;
  while (m < n) m <<= 1;
  return m;
}

// Magnitude spectrum of a real signal (mean removed). Returns {mag, periods}
// where mag[k] corresponds to a cycle length of periods[k] samples (k = 1..M/2).
export function spectrum(x) {
  const N = x.length;
  const M = nextPow2(N);
  const re = new Float64Array(M), im = new Float64Array(M);
  let mean = 0;
  for (let i = 0; i < N; i++) mean += x[i];
  mean /= N;
  for (let i = 0; i < N; i++) re[i] = x[i] - mean;
  fft(re, im);
  const half = M / 2;
  const mag = new Float64Array(half);
  const periods = new Float64Array(half);
  for (let k = 1; k <= half; k++) {
    mag[k - 1] = Math.hypot(re[k], im[k]) / N;
    periods[k - 1] = M / k;
  }
  return { mag, periods };
}
