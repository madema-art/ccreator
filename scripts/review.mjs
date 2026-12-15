import { chromium } from "playwright";
import fs from "node:fs";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1280, height: 820 } });
p.on("pageerror", console.error).on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 240));
});
p.setDefaultTimeout(120000);
fs.mkdirSync("work/review", { recursive: true });
const tests = {
  average: { weight: 0.48 },
  bikini: {
    weight: 1.8,
    breastSize: 1.65,
    age: 0.73,
    hair: "short03",
    hairTint: "#e3be78",
    tissue: { Sag: 0.82, "Lower fullness": 0.84 },
    layers: { top: "bikini_top", bottom: "bikini_bottom" },
  },
  // Tall, deep hips previously made the gusset ray hit the torso.
  apron: {
    weight: 1.8,
    height: 0.76,
    muscle: 0.16,
    age: 0.86,
    breastSize: 1.5,
    tissue: { Sag: 0.82, "Lower fullness": 0.84 },
    modifiers: {
      "torso/torso-scale-depth": 0.32,
      "torso/torso-scale-horiz": 0.32,
      "hip/hip-scale-depth": 0.32,
      "hip/hip-scale-horiz": 0.32,
      "armslegs/upperleg-fat": 0.48,
      "armslegs/upperleg-fat:decr|incr": 0.48,
    },
  },
  athletic: {
    weight: 0.45,
    muscle: 0.8,
    hair: "cornrows",
    outfit: "lounge",
    shoes: "sneakers",
  },
  muscular: {
    weight: 0.94,
    muscle: 1,
    gender: 0.95,
    hair: "buzz",
    tissue: { "Shoulder width": 0.91 },
  },
  overweight: {
    weight: 0.98,
    tissue: { "Love handles": 0.73, "Lower abdomen": 0.7 },
  },
  obese: {
    weight: 1.46,
    age: 0.71,
    tissue: { "Abdominal folds": 0.86, "Under-chin fullness": 0.79 },
  },
  elderly: {
    age: 0.99,
    hairTint: "#aaaaaa",
    skin: "old_caucasian_female",
    tissue: { "Jowl sag": 0.72 },
  },
  unusual: {
    weight: 1.3,
    age: 0.5,
    breastSize: 2.5,
    modifiers: { "buttocks/buttocks-volume": 4 },
    tissue: {
      "Shoulder width": 0.76,
      "Lower fullness": 0.85,
      "Hip crease": 0.75,
    },
  },
  large: {
    gender: 1,
    weight: 1.8,
    age: 0.76,
    tissue: {
      "Double chin": 0.95,
      "Neck circumference": 0.88,
      "Dorsocervical pad": 0.98,
      "Upper back rolls": 0.97,
      "Lower back rolls": 0.84,
      "Abdominal apron": 0.8,
      "Upper inner thighs": 0.69,
      "Shoulder width": 0.96,
    },
  },
  slim: {
    weight: -0.5,
    age: 0.37,
    tissue: {
      "Shoulder width": 0.1,
      "Lumbar curve": 0.69,
      "Sacral definition": 0.75,
    },
  },
  wide: {
    muscle: 0.93,
    breastSize: 1.32,
    weight: 0.68,
    tissue: {
      "Shoulder width": 1,
      "Shoulder height": 0.75,
      "Upper fullness": 0.78,
      "Lower fullness": 0.7,
      Sag: 0.9,
      Asymmetry: 0.85,
    },
  },
  fantasy: {
    weight: 0.5,
    age: 0.91,
    surface: {
      tone: "#668fe8",
      details: { Freckles: 0.8 },
      paint: { Lipstick: 1, Shadow: 1, Blush: 0.6 },
    },
  },
  fashion: {
    gender: 0.6,
    weight: 0.75,
    earrings: "big_hoops",
    earringMetal: "gold",
    accessories: ["watch_gold", "gold_necklace", "aviators"],
    layers: {
      top: "lace_top",
      bottom: "fitted_mini_skirt",
      jacket: "suit_jacket",
    },
  },
};
// The top trim reaches waistband height in this pose.
tests.lowTrim = { ...tests.apron, height: 0.5, age: 1, breastFirmness: 0 };
try {
  for (const key of process.argv.length > 2
    ? process.argv.slice(2)
    : Object.keys(tests)) {
    if (!Object.hasOwn(tests, key)) throw Error("Unknown character");
    let data = tests[key];
    await p.addInitScript(
      ({ key, data }) => {
        if (location.hash === "#" + key)
          localStorage.forma = JSON.stringify({ data, title: key });
      },
      { key, data },
    );
    await p.goto("http://localhost:3000/?test=" + key + "#" + key);
    await p.waitForSelector("#export:enabled");
    const shot = async (label) => {
      await p.waitForTimeout(350);
      await p
        .locator("main")
        .screenshot({ path: "work/review/" + key + label + ".png" });
    };
    await shot("head");
    const [d] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#export"),
    ]);
    await d.saveAs("work/review/" + key + ".glb");
    await p.click("#home");
    await shot("front");
    for (let [x, y, label] of [
      [180, -80, "low"],
      [100, 80, "side"],
      [280, 0, "back"],
      [0, -250, "under"],
      [0, 490, "above"],
    ]) {
      await p.mouse.move(400, 360);
      await p.mouse.down();
      await p.mouse.move(400 + x, 360 + y, { steps: 2 });
      await p.mouse.up();
      await shot(label);
    }
    if (key === "apron" || key === "lowTrim") {
      await p.click("#home");
      await p.mouse.move(400, 350);
      await p.mouse.down();
      await p.mouse.move(296, 222, { steps: 2 });
      await p.mouse.up();
      for (let i = 0; i < 5; i++) await p.click("#plus");
      await shot("seam");
    }
    console.log(key);
  }
} finally {
  await b.close();
}
