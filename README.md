# Forma

Browser character editor built with Three.js, Ara3D and MakeHuman assets. Forma is a working title.

Use Node 22.12+ and run `npm ci`, then `npm run dev`. Installation copies the ara3d-data package assets into public/assets. Run `npm run build` to produce dist and serve it at the root of a static web server. Requires WebGL 2.

Click a facial region or use the category rail. Drag to orbit, scroll to zoom, double-click a slider to reset it, or expand Fine details. Changes rebuild the mesh asynchronously. Export becomes available when the model is ready. One draft is stored locally in this browser. Download a GLB before replacing a character. GLBs are rigged model exports and cannot be reopened as editable presets yet.

Run the smoke test with the built app served on localhost port 3000 and Chromium installed at /usr/bin/chromium, using `node test.mjs`. The test checks facial picking, camera gestures, starting shapes, build presets, slider history and the exported GLB structure.

## Scope

Human base mesh only. Picking estimates regions from the model height and can miss on unusual proportions or side views. Hair and clothing may intersect. The model is a foundation for testing editing workflows. Game engine integration, higher fidelity materials, arbitrary skeletons and direct sculpting remain future work.

[Ara3D](https://www.npmjs.com/package/ara3d) provides character generation and GLB export. [ara3d-data](https://www.npmjs.com/package/ara3d-data) identifies its MakeHuman data as CC0. Review asset provenance before commercial distribution. Icons by Lucide.

## Guided creation

New visitors start in a 19-step guide. From an existing draft, use **+ New** to start fresh. Choose a frame, build and proportions, refine individual features, then style and name the character. **Surprise me** rolls the current step. Back and the chapter markers revisit earlier choices. Press Next to accept the current setting or **Open full editor** to finish early. In the full editor, the existing camera controls and direct picking remain available.

The browser remembers your current step and one previous character. **Restore** replaces the current character with the draft saved at the last **+ New**. Starting another new character overwrites that backup. Download a GLB before replacing any character you want to keep.

## Starting points

Open Face → Starting faces for 10 female and 10 male templates. Each replaces facial morphs, skin, eyes, makeup and the frame slider. Age, body size, hairstyle and clothing stay editable. Hair and Outfit display reference thumbnails rendered with Ara3D on a standard body. Fit and color can change with the current character.

The Face description box runs a local English keyword parser. It applies recognized attributes to the current draft. Try “tall white male, 260 lbs, short blond hair parted to the side, 52 years old, Dutch heritage”. Sizes in pounds or kilograms approximate a build using estimated stature. The editor does not measure mass. Ages are limited to 18–90. Heritage is a draft note and does not determine appearance. Unrecognized details are skipped. Review the applied traits and undo if necessary.

Body size extends the old 0–100 range to −50…180. Extra MakeHuman morphs and a smooth volume adjustment affect both the viewport and GLB. The original skeleton stays fixed. Extreme settings may cause clipping, especially in animations or close-fitting clothing. Use the regional sliders in Fine details to adjust the fit.

Run `node --test character.test.js` for parser, morph and gallery tests.

## Shape and build presets

Pick a feature in the sidebar or click it on the model. The shape gallery appears above the sliders. Choose any starting shape, then press **Adjust sliders** to collapse the gallery and edit its values. Reopen the gallery to try another shape. Undo restores the previous combination. Names describe visual starting points, not a classification system. The thumbnails use a fixed reference model so the same settings can look different on your character.

Body → Starting build has 12 options. They change muscle, size and regional proportions while keeping frame, age, height, face settings and clothing. At extreme sizes the existing body-volume system can also change the apparent fullness of the face.

The camera stays in place when you switch categories. Drag to orbit, right-drag or middle-drag to pan, and use the wheel over the model to zoom toward the pointer. Double-click a detail to focus there. Double-click the background or press the framing icon below the zoom buttons to fit the whole character. On touchscreens, drag with one finger to orbit or use two fingers to pan and pinch.

To update the reference images after editing features.js, start the dev server on port 5173, open the editor once to initialize Vite, then run `node scripts/render-previews.mjs Nose` in a second terminal. Omit the feature name to rebuild all shape and build previews. Set CHROMIUM_PATH if needed.

## Body shaping and grooming

New drafts start barefoot in charcoal two-piece undergarments. Existing drafts with a chosen outfit keep that selection. Choose Outfit → Undergarments & bare feet to switch. The base includes a fitted layer baked into the skin atlas, so coverage follows the rig even when the clothing generator drops a piece.

- Body → Abdomen changes projection, hang and pelvic fullness above a body size of 68. The controls change the resting shape. They do not run a soft-body simulation.
- Body → Backside has six starting shapes plus projection, lift, width, roundness and volume. A click on the rear hip region also selects this panel.
- Hair → Facial hair offers a clean shave and seven beard or mustache styles. Hair → Body hair has four density presets and independent arm, leg, chest and back sliders. The strokes are baked into the skin texture, visible where clothing exposes that skin. This can increase export size.
- The extreme sliders deform the mesh and its clothing together. The rig is unchanged. Check animation and clothing fit in the target game.

## Size controls and wardrobe

Body → Breasts and Body → Backside each have a size control from 0 through 300. The first 100 points use the normal generator range. Higher values extend the mesh and clothing in both the preview and the exported GLB. Very large values can stretch materials and cause intersections during poses. The body frame influences the starting shape.

Outfit has separate Outfit and Shoes tabs with 39 clothed looks and 15 footwear options. The original tank and shorts are available as Tank & shorts. Select clothes and shoes independently, or choose the base layer button to restore both defaults. Run `node scripts/render-previews.mjs Clothes,Shoes` against the dev server to regenerate the additional wardrobe thumbnails.
