// Fictional characters, with two different design directions per setting.
// Rows are hand-authored art direction, never inferred from a person's origin.
const portraits = [
  ["Northern Europe", "Ingrid", [-34, 32, 22, 15, -31, 19, 42, -15, -20, 21]],
  ["Northern Europe", "Elias", [32, -16, -14, 46, 17, -26, -16, 36, 32, -15]],
  ["Mediterranean", "Sofia", [11, 29, 40, -32, -22, 30, 66, 25, 6, 13]],
  ["Mediterranean", "Nico", [-19, -18, -37, 28, 14, -19, -30, 19, 27, -38]],
  ["East Asia", "Haru", [-18, 19, 18, 38, 4, 23, -10, -29, 45, 27]],
  ["East Asia", "Lin", [38, -32, -35, 12, 27, -32, -45, 35, -14, -20]],
  ["Southeast Asia", "Mai", [8, -36, -24, 55, 19, 4, -20, 12, 49, 30]],
  ["Southeast Asia", "Arun", [-30, 39, 22, -12, -17, 28, 39, 51, -24, -18]],
  ["South Asia", "Mira", [-28, 17, -29, -8, 35, 15, 5, 14, -31, 36]],
  ["South Asia", "Dev", [27, 12, 42, 39, -26, -19, 23, -20, 15, -16]],
  ["West Africa", "Ama", [36, -19, -38, 46, 42, -27, 12, 11, 4, 38]],
  ["West Africa", "Kojo", [-37, 38, 24, -29, 8, 34, -8, -34, 43, 10]],
  ["Middle East", "Leila", [-16, 24, 33, 51, -16, 8, 57, -27, -23, -14]],
  ["Middle East", "Omar", [30, -28, -16, -20, 22, -31, -21, 25, 28, 29]],
  ["Pacific Islands", "Moana", [37, 12, 36, 4, -10, 27, 24, 38, -21, 42]],
  ["Pacific Islands", "Tane", [-21, -21, -25, 46, 38, -14, -6, -32, 30, -18]],
  ["East Africa", "Amina", [-12, 43, 11, 52, -29, -12, 18, -18, 13, 36]],
  ["East Africa", "Juma", [35, -26, -18, 8, 52, 18, -24, 48, -24, 13]],
  ["South America", "Ana", [5, -22, -42, -26, 27, 11, 27, 32, 18, -17]],
  ["South America", "Mateo", [-25, 29, 51, 38, -16, -22, -14, -27, -34, 31]],
];
export function structures(c) {
  return portraits.map(([region, name, row], i) => {
    const modifiers = {};
    [
      [2, 1],
      [2, 2],
      [16, 3],
      [17, 1, 18],
      [8, 4],
      [8, 3],
      [10, 1],
      [3, 1],
      [6, 12, 7],
      [6, 11, 7],
    ].forEach(([g, j, pair], k) => {
      for (const index of pair ? [g, pair] : [g])
        modifiers[c.sliders[index].sliders[j].id] = row[k] / 100;
    });
    return { region, name, id: "structure" + i, modifiers };
  });
}
export function mix(a, b, t) {
  return Object.fromEntries(
    Object.entries(a.modifiers).map(([key, v]) => [
      key,
      v + (b.modifiers[key] - v) * t,
    ]),
  );
}
export function heritagePanel(
  { section, el, button, change, remember, sync },
  data,
  list,
) {
  const box = section("Facial heritage");
  el(
    box,
    "p",
    "Fictional portraits from different places. Blend two structures without changing skin, hair, eyes or body frame.",
  );
  const state = data.portraits;
  const apply = () =>
    Object.assign(
      data.modifiers,
      mix(list[state.a], list[state.b], state.amount),
    );
  const row = el(box, "div", null, "chips");
  for (const side of ["a", "b"])
    button(
      row,
      side.toUpperCase() + " · " + list[state[side]].name,
      () => {
        state.target = side;
        row
          .querySelectorAll("button")
          .forEach((b, i) =>
            b.setAttribute("aria-pressed", String(i === +(side === "b"))),
          );
      },
      side === state.target,
    );
  const label = el(box, "label", "Blend A to B"),
    out = el(label, "output");
  const range = el(box, "input");
  range.type = "range";
  range.setAttribute("aria-label", "Blend portraits");
  range.value = state.amount * 100;
  let editing = false;
  const paint = () => {
    out.textContent = range.value + "%";
    range.style.setProperty("--x", range.value + "%");
  };
  paint();
  range.oninput = () => {
    if (!editing) remember();
    editing = true;
    state.amount = range.value / 100;
    apply();
    paint();
    sync();
  };
  range.onchange = () => (editing = false);
  const grid = el(box, "div", null, "portraits");
  list.forEach((item, index) => {
    if (index % 2 === 0) el(grid, "small", item.region);
    const active = index === state.a ? "A" : index === state.b ? "B" : "";
    const b = button(
      grid,
      (active ? active + " · " : "") + item.name,
      () =>
        change(() => {
          const side = state.target;
          state[side] = index;
          state.amount = side === "a" ? 0 : 1;
          apply();
        }),
      !!active,
    );
    const img = el(b, "img");
    img.src = "/thumbs/" + item.id + ".webp";
    img.alt = "";
  });
}
