export const fbm = (x: number, z: number, seed: number) => {
  let v = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < 5; i++) {
    v +=
      a *
      Math.sin(x * 0.045 * f + seed * (i + 1.3)) *
      Math.cos(z * 0.04 * f + seed * (i + 2.1));
    a *= 0.5;
    f *= 2.05;
  }
  return v;
};
