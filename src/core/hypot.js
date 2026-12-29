/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How long a line is. The build puts this in for every Math.hypot (tools/lib/source.mjs): the browser's own guards against
// numbers far too big or small to come up here, takes some fourteen times as long over it, and leaves a scrap of memory
// behind each time, thousands of times a frame
export function hyp(x, y, z, w) {
  if (z === undefined) return y === undefined ? Math.abs(x) : Math.sqrt(x * x + y * y);
  return w === undefined ? Math.sqrt(x * x + y * y + z * z) : Math.sqrt(x * x + y * y + z * z + w * w);
}
