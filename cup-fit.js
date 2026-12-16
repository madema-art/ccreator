// These functions also run inside Ara's inline worker. Keep them self-contained.
// Measure the bust's drop relative to the torso, before the extended body
// sliders stretch the abdomen. The transition is independent of character height.
export function cupRise(neckY, hipY, bustY) {
  const torso = neckY - hipY;
  if (!(torso > 0)) return 0;
  const drop = (neckY - bustY) / torso;
  const t = Math.min(1, Math.max(0, (drop - 0.38) / 0.12));
  return t * t * (3 - 2 * t);
}

// Ara samples rows from the hem (0) to the strap (0.95). Raise the bridge
// more than the outer corner and leave room for the curve under each cup.
// Only the vertical ray target changes, leaving the open side cut in place.
export function cupRow(row, across, rise) {
  const edge = 0.208 - 0.085 * across - 0.066 * Math.sin(Math.PI * across);
  return row + rise * edge * (1 - row / 0.95) ** 2;
}
