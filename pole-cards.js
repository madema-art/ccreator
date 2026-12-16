import { Vector3 } from "three";
import { collections, sequence } from "./pole-moves.js";

// Project the actual rig, including the current character's proportions.
// No second WebGL view or static pose artwork is needed.
export function diagram(rig, hero, name, build) {
  const p = sequence(name, 0, build);
  rig.apply(p, false);
  const project = (v) =>
    [v.x + 0.31 * v.z, -v.y].map((n) => (100 * n) / hero.height);
  const bone = (b) => project(b.getWorldPosition(new Vector3()));
  const [hips, , , chest, neck, head] = rig.bones.map(bone);
  const paths = [[hips, chest, neck, head]];
  for (const k of [...rig.legs, ...rig.arms]) {
    const a = bone(k.a),
      b = bone(k.b),
      c = bone(k.c);
    paths.push([rig.legs.includes(k) ? hips : neck, a, b, c, project(k.tip())]);
  }
  const points = paths.flat();
  const x = points.map((a) => a[0]),
    y = points.map((a) => a[1]);
  const cx = (Math.min(0, ...x) + Math.max(0, ...x)) / 2,
    cy = (Math.min(...y) + Math.max(...y)) / 2;
  const span = Math.max(
    95,
    Math.max(...y) - Math.min(...y) + 29,
    (Math.max(0, ...x) - Math.min(0, ...x)) * 0.74 + 18,
  );
  return `<svg viewBox="${cx - 0.8 * span} ${cy - 0.5 * span} ${1.6 * span} ${span}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <path stroke="#7f929e" stroke-width="3" d="M0 ${cy - span}v${span * 2}"/>
 <g stroke="currentColor" stroke-width="5">${paths.map((points) => `<polyline points="${points.join(" ")}"/>`).join("")}</g>
 <circle cx="${head[0]} " cy="${head[1]}" r="6" fill="currentColor"/>
 ${paths
   .slice(1)
   .map(
     (line) =>
       `<circle cx="${line[2][0]}" cy="${line[2][1]}" r="3" fill="#dfb584"/>`,
   )
   .join("")}
 </svg>`;
}
export function poleCards(choose) {
  const box = document.querySelector("#poleCards"),
    nav = document.querySelector("#poleTabs");
  const current = {};
  const buttons = new Map();
  for (const [group, names] of Object.entries(collections)) {
    const b = document.createElement("button");
    b.textContent = group;
    b.onclick = () => choose(current[group] ?? names[0]);
    nav.append(b);
    buttons.set(group, b);
  }
  let lastGroup;
  return (group, mode, rig, hero, build) => {
    if (!group) {
      lastGroup = null;
      return;
    }
    current[group] = mode;
    for (const [key, b] of buttons)
      b.setAttribute("aria-pressed", key === group);
    if (lastGroup !== group) {
      lastGroup = group;
      box.replaceChildren();
      for (const name of collections[group]) {
        const button = document.createElement("button");
        button.innerHTML = diagram(rig, hero, name, build);
        button.append(name);
        button.onclick = () => choose(name);
        box.append(button);
      }
    }
    for (const b of box.children)
      b.setAttribute("aria-pressed", b.textContent.trim() === mode);
  };
}
