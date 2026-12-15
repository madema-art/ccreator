# Forma

Browser character editor built with Three.js, Ara3D and MakeHuman assets. Forma is a working title.

Use Node 22.12+ and run `npm ci`, then `npm run dev`. Installation copies the ara3d-data package assets into public/assets. Run `npm run build` to produce dist and serve it at the root of a static web server. Requires WebGL 2.

Click a facial region or use the category rail. Drag to orbit, scroll to zoom, double-click a slider to reset it, or expand Fine details. Changes rebuild the mesh asynchronously. Export becomes available when the model is ready. One draft is stored locally in this browser. Download a GLB before replacing a character. GLBs are rigged model exports and cannot be reopened as editable presets yet.

Run the smoke test with the built app served on localhost port 3000 and Chromium installed at /usr/bin/chromium, using `node test.mjs`. The test checks portrait picking, slider history and the exported GLB structure.

## Scope

Human base mesh only. Picking estimates regions from the model height and can miss on unusual proportions or side views. Hair and clothing may intersect. The model is a foundation for testing editing workflows. Game engine integration, higher fidelity materials, arbitrary skeletons and direct sculpting remain future work.

[Ara3D](https://www.npmjs.com/package/ara3d) provides character generation and GLB export. [ara3d-data](https://www.npmjs.com/package/ara3d-data) identifies its MakeHuman data as CC0. Review asset provenance before commercial distribution. Icons by Lucide.

## Starting points

Open Face → Starting faces for 10 female and 10 male templates. Each replaces facial morphs, skin, eyes, makeup and the frame slider. Age, body size, hairstyle and clothing stay editable. Hair and Outfit display reference thumbnails rendered with Ara3D on a standard body. Fit and color can change with the current character.

The Face description box runs a local English keyword parser. It applies recognized attributes to the current draft. Try “tall white male, 260 lbs, short blond hair parted to the side, 52 years old, Dutch heritage”. Sizes in pounds or kilograms approximate a build using estimated stature. The editor does not measure mass. Ages are limited to 18–90. Heritage is a draft note and does not determine appearance. Unrecognized details are skipped. Review the applied traits and undo if necessary.

Body size extends the old 0–100 range to −50…180. Extra MakeHuman morphs and a smooth volume adjustment affect both the viewport and GLB. The original skeleton stays fixed. Extreme settings may cause clipping, especially in animations or close-fitting clothing. Use the regional sliders in Fine details to adjust the fit.

Run `node --test character.test.js` for parser, morph and gallery tests.
