// Each row describes width, length, chin, cheeks, nose width and length, lips, eye size and brow height.
const shapes = [
  [-0.28, 0.12, -0.32, 0.12, -0.3, 0.05, 0.2, 0.24, 0.2],
  [0.32, -0.22, 0.3, 0.32, 0.24, -0.22, -0.1, 0.03, -0.28],
  [-0.12, 0.34, 0.15, -0.14, -0.08, 0.4, 0.32, -0.17, 0.02],
  [0.18, -0.3, -0.24, 0.44, 0.42, -0.3, 0.4, 0.32, 0.26],
  [0.3, 0.19, 0.44, 0.12, -0.4, 0.28, -0.12, -0.2, -0.3],
  [-0.36, 0.25, -0.1, 0.42, 0.15, 0.16, -0.26, 0.1, 0.35],
  [0.22, 0.02, 0.2, -0.24, 0.32, 0.23, 0.2, 0.04, 0.13],
  [-0.2, -0.2, -0.4, 0.2, -0.22, -0.22, -0.1, 0.42, -0.12],
  [0.15, 0.22, -0.22, 0.28, 0.1, -0.1, 0.45, -0.22, 0.1],
  [-0.15, 0.1, 0.4, 0.03, -0.16, 0.14, 0.03, -0.02, -0.4],
];
export function faces(c) {
  return Array.from({ length: 20 }, (_, i) => {
    let gender = +(i >= 10),
      n = i % 10,
      sex = gender ? "male" : "female",
      skin = [
        "caucasian",
        "african",
        "asian",
        "african",
        "caucasian",
        "asian",
        "caucasian",
        "asian",
        "african",
        "caucasian",
      ][n];
    let modifiers = {};
    [
      [2, 1],
      [2, 2],
      [16, 3],
      [17, 1, 18],
      [8, 4],
      [8, 3],
      [11, 0],
      [6, 11, 7],
      [4, 2],
    ].forEach(([g, j, p], k) => {
      for (let group of p ? [g, p] : [g])
        modifiers[c.sliders[group].sliders[j].id] = shapes[n][k];
    });
    return {
      id: "face" + i,
      name: [
        "Mara",
        "Zoe",
        "Aya",
        "Nia",
        "Iris",
        "Mei",
        "Vera",
        "Yuna",
        "Ada",
        "Leah",
        "Eli",
        "Noah",
        "Kai",
        "Amir",
        "Owen",
        "Jin",
        "Luca",
        "Ren",
        "Leon",
        "Finn",
      ][i],
      params: {
        gender,
        skin: "young_" + skin + "_" + sex,
        skinTint: "#ffffff",
        eyes: ["green", "brown", "darkbrown", "brownlight", "blue"][n % 5],
        modifiers,
        makeup: gender ? 0 : 0.28,
      },
    };
  });
}
