/** ความน่าจะเป็นสำหรับกาชา/ดรอป (สเปก 10) — negative binomial: จำนวนครั้งที่ต้องลองจนได้ r ชิ้น */

export const nbMean = (p: number, r = 1) => (p > 0 ? r / p : Infinity);

/** P(X ≤ n) โดย X = จำนวนครั้งจนได้ r ครั้งสำเร็จ (โอกาสต่อครั้ง p) */
export function nbCdf(n: number, p: number, r = 1): number {
  if (p >= 1) return n >= r ? 1 : 0;
  if (p <= 0 || n < r) return 0;
  let logPmf = r * Math.log(p); // P(X=r)
  let cdf = Math.exp(logPmf);
  const lq = Math.log1p(-p);
  for (let k = r; k < n; k++) {
    logPmf += Math.log(k) - Math.log(k - r + 1) + lq; // P(X=k+1)/P(X=k) = k/(k-r+1) × (1-p)
    cdf += Math.exp(logPmf);
  }
  return Math.min(1, cdf);
}

/** จำนวนครั้งน้อยที่สุดที่ทำให้โอกาสได้ครบ ≥ q (0–1) */
export function nbQuantile(q: number, p: number, r = 1, maxTrials = 50_000_000): number {
  if (!(p > 0)) return Infinity;
  if (p >= 1) return r;
  const target = Math.min(Math.max(q, 0), 0.999999);
  let logPmf = r * Math.log(p), cdf = Math.exp(logPmf), n = r;
  const lq = Math.log1p(-p);
  while (cdf < target && n < maxTrials) {
    logPmf += Math.log(n) - Math.log(n - r + 1) + lq;
    cdf += Math.exp(logPmf);
    n++;
  }
  return n;
}

export function nbTable(p: number, r = 1, qs = [0.25, 0.5, 0.75, 0.9, 0.95]) {
  return { mean: nbMean(p, r), quantiles: qs.map((q) => ({ q, trials: nbQuantile(q, p, r) })) };
}
