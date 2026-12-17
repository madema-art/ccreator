// Choreography in a rotating frame. Distances are fractions of standing
// height. Each clip is periodic, including its root and free extremities.
export const collections = {
  Steps: [
    "Step around",
    "Side lunge",
    "Fan kick",
    "Body wave",
    "Arabesque",
    "Pivot turn",
  ],
  Spins: [
    "Fireman spin",
    "Chair spin",
    "Stag spin",
    "Sunwheel",
    "Carousel",
    "Pencil spin",
  ],
  Holds: [
    "Basic climb",
    "Pole sit",
    "Jasmine",
    "Split sit",
    "Figure four",
    "Side flag",
  ],
  Inverts: [
    "Inverted crucifix",
    "Outside leg hang",
    "Extended butterfly",
    "Inverted V",
    "Bow and arrow",
    "Inverted stag",
  ],
};
const durations = [
  5.6, 4, 3.8, 3.5, 4.2, 4.6, 3.9, 4.6, 4.2, 4.8, 3.6, 4, 5, 4.9, 4.5, 5.2, 4.8,
  4.6, 5, 4.8, 5.5, 4.5, 5.2, 4.7,
];
export const clips = Object.fromEntries(
  Object.entries(collections).flatMap(([group, names], i) =>
    names.map((name, j) => [name, { group, duration: durations[6 * i + j] }]),
  ),
);
const tau = 2 * Math.PI;
const reach = (x, y, z = 0, shin) => ({
  thigh: [x, y, z],
  shin: shin ?? [x, y, z],
});
const plant = (x, z, lift = 0) => ({ floor: [x, lift, z] });
const tuck = (x, y, z, knee) => ({ ankle: [x, y, z], knee });
const hook = (rise, side, foot) => ({ hook: rise, side, foot });
export function sequence(name, phase, build = 0) {
  const t = tau * phase,
    s = Math.sin(t),
    c = Math.cos(t),
    u = 0.5 + 0.5 * c,
    v = Math.sin(2 * t);
  const room = 0.045 * build;
  // Left/right arrays below are in screen order at rest (actor's right first).
  // A scalar arm target specifies a grip height. Vectors specify a free reach.
  const p = {
    hip: [0.19 + room, 0.49, 0],
    roll: 0,
    yaw: 0,
    arc: 0,
    turn: 0,
    ground: false,
    arms: [1.03, [1, 0.23 * s, 0.28]],
    legs: [],
  };
  switch (name) {
    case "Step around": {
      // The planted foot traces a counter-rotation for half a stride, then
      // returns during the rising part of the step.
      const radius = 0.215 + room;
      const stride = (r, offset) => {
        const f = (phase * 4 + offset) % 1;
        const swing = Math.max(0, (f - 0.5) * 2);
        const angle = ((f - 0.25 - swing * swing * (3 - 2 * swing)) * tau) / 4;
        return plant(
          r * Math.cos(angle),
          -r * Math.sin(angle),
          0.048 * Math.sin(Math.PI * swing) ** 2,
        );
      };
      p.turn = -t;
      p.ground = true;
      p.yaw = -0.08 + 0.11 * v;
      p.hip = [radius, 0.49 + 0.008 * Math.cos(8 * t), 0.01 * v];
      p.roll = -0.09 + 0.06 * s;
      p.arms = [1.03, [1, 0.33 * c, 0.42 * s]];
      p.legs = [stride(radius - 0.053, 0), stride(radius + 0.053, 0.5)];
      break;
    }
    case "Side lunge":
      p.ground = true;
      p.hip = [0.29 + room - 0.15 * u, 0.47 - 0.137 * u, 0];
      p.roll = 0.21 - 0.35 * u;
      p.arms = [0.87, [1, 0.85 * u - 0.48, 0.2]];
      p.legs = [plant(0.072, 0.065), plant(0.522 + room, -0.02)];
      break;
    case "Fan kick": {
      const a = 1.12 * s;
      p.ground = true;
      p.hip = [0.235 + room, 0.49 - 0.022 * c, 0];
      p.roll = 0.17 + 0.1 * s;
      p.arms = [1.01, [1, -0.42 * c, 0.1]];
      p.legs = [
        plant(0.165 + room, -0.035),
        reach(Math.sin(a), 0.08 + 0.69 * c, Math.cos(a) + 0.29),
      ];
      break;
    }
    case "Body wave":
      p.ground = true;
      p.hip = [0.16 + room * 0.55 + 0.026 * s, 0.406 + 0.06 * c, -0.03 * c];
      p.arc = 0.19 * s;
      p.roll = 0.06 * c;
      p.yaw = -1.4;
      p.arms = [0.94, 0.74];
      p.legs = [plant(0.117 + room, -0.1), plant(0.234 + room, 0.13)];
      break;
    case "Arabesque":
      p.ground = true;
      p.hip = [0.354 + room, 0.474 - 0.026 * u, 0];
      p.roll = 0.48 + 0.14 * u;
      p.yaw = -1.12;
      p.arms = [0.91, [1, 0.52 * s, 0.3]];
      p.legs = [plant(0.244 + room, -0.065), reach(1, -0.71 + 1.08 * u, 0.23)];
      break;
    case "Pivot turn":
      p.turn = -t;
      p.ground = true;
      p.hip = [0.184 + room, 0.47 + 0.018 * c, 0];
      p.roll = -0.28 + 0.19 * c;
      p.yaw = 0.26 * s;
      p.arms = [0.995, [0.68, 0.6 * s, -c]];
      p.legs = [
        plant(0.12 + room, 0),
        reach(0.5, -0.95, 0.45, [-0.13, 0.14 + 0.7 * u, -1]),
      ];
      break;
    case "Fireman spin":
      p.turn = t;
      p.hip = [0.145 + room, 0.59 + 0.05 * c, 0];
      p.yaw = -1.48;
      p.roll = -0.1 + 0.09 * s;
      p.arms = [1.01, 0.85];
      p.legs = [
        tuck(0.016, 0.37 + 0.06 * c, -0.035, [-1, 0.35, -1]),
        tuck(0.014, 0.39 + 0.06 * c, 0.034, [-1, 0.5, 1]),
      ];
      break;
    case "Chair spin":
      p.turn = -t;
      p.hip = [0.202 + room, 0.581 + 0.031 * s, 0];
      p.roll = 0.045 + 0.11 * c;
      p.yaw = 1.29;
      p.arms = [1.03, [0.89, 0.52 * s, 0.42]];
      p.legs = [-1, 1].map((k) =>
        reach(1, 0.08 + 0.18 * s, -0.27 * k, [-0.21 + 0.31 * c, -1, -0.06 * k]),
      );
      break;
    case "Stag spin":
      p.turn = t;
      p.roll = -0.37 + 0.1 * c;
      p.hip = [0.163 + room, 0.585 + 0.044 * c, 0];
      p.yaw = 0.99;
      p.arms = [1.065, [0.82, 0.38, -0.6]];
      p.legs = [
        reach(-0.86, -0.6, -0.24, [-0.5, 0.12 + s * 0.41, -0.53]),
        reach(1, 0.34 + 0.33 * s, 0.34, [-0.4, -1, 0.03]),
      ];
      break;
    case "Sunwheel":
      p.turn = -t;
      p.hip = [0.169 + room, 0.565 + 0.04 * s, 0];
      p.roll = -0.31 + 0.19 * s;
      p.arms = [1.05, [1, 0.5 + 0.45 * c, 0.08]];
      p.legs = [
        reach(-0.83, -0.58, -0.1, [-0.31, 0.7 + 0.44 * c, -0.28]),
        reach(0.96, -0.47, 0.31, [-0.38, -0.85, 0.08]),
      ];
      break;
    case "Carousel":
      p.turn = t;
      p.hip = [0.315 + room, 0.571 + 0.049 * s, 0];
      p.yaw = -1.52;
      p.roll = 0.52 + 0.14 * c;
      p.arms = [1.03, 0.87];
      p.legs = [-1, 1].map((k) =>
        reach(0.32, -1, 0.34 * k, [1, 0.29 + 0.57 * c, 0.22 * k]),
      );
      break;
    case "Pencil spin":
      p.turn = -t;
      p.hip = [0.143 + room, 0.636 + 0.05 * c, 0];
      p.yaw = -1.48;
      p.roll = 0.14 + 0.075 * s;
      p.arms = [1.154, 1.045];
      p.legs = [-1, 1].map((k) => reach(0.14 + 0.23 * s, -1, k * 0.14));
      break;
    case "Basic climb": {
      const y = 0.59 + 0.081 * c;
      p.hip = [0.17 + room, y, 0];
      p.yaw = -1.52;
      p.roll = 0.045 + 0.04 * s;
      p.arms = [1.095 + 0.045 * s, 0.934 + 0.06 * s];
      p.legs = [
        tuck(-0.015, 0.413 + 0.079 * s, -0.039, [-1, 0.46, -0.84]),
        tuck(0.012, 0.416 - 0.078 * s, 0.039, [-1, 0.4, 0.83]),
      ];
      break;
    }
    case "Pole sit":
    case "Split sit":
    case "Figure four": {
      const y = 0.585 + 0.033 * s;
      p.hip = [0.095 + room, y, 0];
      p.yaw = -1.38;
      p.roll = -0.36 + 0.14 * c;
      p.turn = 0.33 * s;
      p.arms = [1.02, [1, 0.3 + 0.63 * s, 0.2]];
      const straight = reach(-1, 0.04 + 0.21 * c, 0.14);
      p.legs =
        name === "Pole sit"
          ? [
              reach(-1, 0.15 + 0.14 * c, -0.14, [-1, -0.09 + 0.28 * c, 0.22]),
              straight,
            ]
          : name === "Split sit"
            ? [
                reach(-0.56, 0.94 + 0.29 * s, -0.31),
                reach(-1, -0.47 - 0.4 * s, 0.32),
              ]
            : [tuck(-0.149, y + 0.043, 0.012, [-0.2, 1, -0.85]), straight];
      break;
    }
    case "Jasmine":
      p.hip = [0.034 + room * 0.12, 0.577 + 0.028 * s, -0.175];
      p.roll = -0.86 + 0.091 * c;
      p.arc = 0.14 * s;
      p.yaw = 1.04;
      p.elbows = [[-0.25, 0.1, 1]];
      p.arms = [0.571, [1, 0.21 + 0.42 * s, -0.21]];
      p.legs = [
        hook(1, -1, [-0.12, -1, -0.4]),
        reach(0.61 + 0.24 * s, -1, 0.25),
      ];
      break;
    case "Side flag":
      p.hip = [0.474 + 0.035 * s, 0.603 + 0.041 * c, 0];
      p.roll = 1.5 + 0.14 * c;
      p.arms = [0.49, 0.825];
      p.legs = [
        reach(1, -0.08 - 0.69 * u, -0.1),
        reach(1, 0.1 + 0.65 * u, 0.16),
      ];
      break;
    case "Inverted crucifix":
      p.hip = [0.015, 0.655 + 0.024 * s, -0.113 - room];
      p.roll = Math.PI + 0.085 * s;
      p.turn = 0.34 * s;
      p.arms = [
        [1, -0.19 + 0.53 * c, -0.17],
        [-1, -0.19 + 0.53 * c, -0.17],
      ];
      p.legs = [-1, 1].map((k) => tuck(-k * 0.024, 1.154, 0.0, [0, 0.1, 1]));
      break;
    case "Outside leg hang":
      p.hip = [0.117 + room, 0.684 + 0.029 * c, -0.096];
      p.roll = 2.8 + 0.17 * s;
      p.arc = -0.13 * c;
      p.arms = [
        [0.76, -1, 0.04],
        [-0.98, -0.75 + 0.37 * s, 0.17],
      ];
      p.legs = [
        reach(0.81 + 0.37 * s, 1, 0.2),
        hook(1, -1, [-0.48, -1, -0.35]),
      ];
      break;
    case "Extended butterfly":
      p.hip = [0.229 + room * 0.12, 0.741 + 0.022 * c, -0.092];
      p.roll = 2.78 + 0.105 * s;
      p.yaw = 1.14;
      p.arms = [0.286, 0.728];
      p.legs = [
        reach(1, 0.3 + 0.63 * u, 0.08),
        tuck(0.012, 1.136 + 0.028 * c, -0.028, [-0.18, 0.22, -1]),
      ];
      break;
    case "Inverted V":
      p.hip = [0.105 + room, 0.737 + 0.042 * s, 0];
      p.roll = 3.03 + 0.09 * c;
      p.yaw = -1.43;
      p.arms = [0.725, 0.606];
      p.legs = [
        reach(-1, 0.39 + 0.76 * u, -0.62),
        reach(1, 0.39 + 0.76 * u, 0.62),
      ];
      break;
    case "Bow and arrow":
      p.hip = [0.115 + room, 0.704 + 0.026 * c, 0];
      p.roll = 3.03 + 0.13 * c;
      p.arms = [0.55, [-1, -0.54 + 0.39 * s, 0.18]];
      p.legs = [
        reach(1, 0.37 + 0.35 * s, 0.16, [-0.73, 0.71, 0.06]),
        tuck(0.019, 1.159, -0.018, [0, 0.12, -1]),
      ];
      break;
    case "Inverted stag":
      p.hip = [0.125 + room * 0.34, 0.757 + 0.019 * c, -0.06];
      p.roll = 3.05 + 0.11 * s;
      p.arms = [0.585, 0.395];
      p.legs = [
        reach(0.86, 1, 0.23, [0.62, -0.78 + 0.44 * s, 0.03]),
        hook(1, -1, [-0.62, 0.55, -0.1]),
      ];
      break;
    default:
      throw new RangeError("Unknown pole clip");
  }
  if (!p.ground && clips[name].group !== "Spins") p.turn ||= 0.42 * s;
  return p;
}
