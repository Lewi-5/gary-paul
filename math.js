export const clamp = (x, low=0, high=1) => Math.max(low, Math.min(high, x));
export const smooth = x => x<=0 ? 0 : x>=1 ? 1 : x*x*(3-2*x);
export function makeRng(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
export function sampleGrid(p, cols, u, v) {
  const i = Math.floor(u), j = Math.floor(v), a = j*(cols+1)+i;
  const fx = u-i, fz = v-j, b = p.getY(a+1), c = p.getY(a+cols+1);
  return fx+fz<=1
    ? (1-fx-fz)*p.getY(a)+fx*b+fz*c
    : (fx+fz-1)*p.getY(a+cols+2)+(1-fz)*b+(1-fx)*c;
}
