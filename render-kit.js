import { zipSync, strToU8 } from "three/addons/libs/fflate.module.js";
import script from "./cycles.py?raw";
import { rooms } from "./optics.js";
export async function cyclesKit(bytes, s) {
  const [sky, ground, key, rim] = rooms[s.room];
  const zip = zipSync(
    {
      "Character.glb": new Uint8Array(bytes),
      "portrait.py": strToU8(script),
      "light.json": strToU8(
        JSON.stringify({
          sky,
          ground,
          key,
          rim,
          lens: s.lens,
          exposure: s.exposure / 50,
          aperture: s.aperture,
        }),
      ),
      "README.txt": strToU8(`FORMA   /   Cycles portrait

Extract these four files together. In the extracted folder run Blender 4.3 or newer
from a terminal with the following arguments. Use the full path to blender.exe
if Blender is not on your PATH.

blender --background --factory-startup --python-exit-code 1 --python portrait.py

The script imports Character.glb into a new scene and writes Portrait.png
beside it. Run in a fresh process, never in an existing Blender project.
The kit includes the full character. Keep it private.

This portrait uses your character's base stance, lens, light palette and
exposure. FORMA's live shaders, expression animation and motion stay in the app.`),
    },
    { level: 0 },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
  a.download = "FORMA-Cycles.zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
