export const usesRegionalFlagstone = (path) =>
  path.length > 0 && path.every(([x, z]) => z > 28 && z < 123 && Math.abs(x) < 98)
