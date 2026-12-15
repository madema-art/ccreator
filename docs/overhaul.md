# Forma studio implementation and verification

## Starting point and architecture

The audit started at commit `104778a` on main. The repository contained a Vite 8 app, a Three.js r187 viewport with OrbitControls, an asynchronous Ara3D 0.29 generator, a MakeHuman catalog, a 19-step guide, local drafts, static galleries, UV-painted base clothing and hair, and a custom displacement pass over the render mesh and GLB.

- `main.js` serializes generator requests. A superseded shape can be discarded before texture processing. Skin and cosmetic edits reuse the current character when the geometry key is unchanged. Mesh edits still wait for Ara's worker. Replaced scenes release GPU resources and the decoded skin bitmap.
- `tissue.js` defines smooth regional displacement fields in units of one thousandth of standing height. The default midpoint contributes zero. Folds use paired positive and negative fields. Gravity and firmness modulate downward displacement. `volume.js` applies the combined field to the shared position stream and transforms normals with the local Jacobian. The same edit reaches fitted meshes and the exported buffer. This is a static shape approximation without collision or cloth simulation.
- Shoulder edits move the shoulder and arm hierarchy in rest space, derive new local translations relative to edited parents and regenerate inverse binds in the GLB and scene. The implementation assumes Ara's current Armature node, skin and shared attribute layout. Moving joints requires additional motion testing before using these edits in animated productions.
- `fur.js` decodes the original atlas and draws body hair. A fitted bikini is the default underwear. The generator retries missing bottom panels on narrow hips. It rejects underside samples that land above the lower seam, joins the gusset to the panel edges and keeps the side ties without the extra metallic piping. Only a missing bikini piece receives fallback texture coverage, so the fitted mesh has no extra painted garment underneath. `surface.js` uses source luminance for color, UV-aligned facial detail, triangle-derived body samples and seeded variation. Foundation and concealer attenuate selected detail layers. Age supplies defaults until an individual value is edited. Surface finish uses a material roughness multiplier. The exported skin PNG is baked on demand. The original binary data is retained, increasing file size.
- `previews.js` reuses the viewport renderer with a separate camera, a 1024 px scratch atlas, one 144 px offscreen target and asynchronous pixel readback. IntersectionObserver queues visible makeup tiles. A generation counter discards obsolete work. Each character caches up to 48 images by palette and surface state. Palette swatches remain available while loading. The smaller atlas, legacy makeup overlay and display lighting can produce differences from the final model.
- `wardrobe.js` maps separate layers and visibility to Ara's supported slots. `garments.js` contains IDs from the installed package. Wardrobe choices, solo and hidden states live in the editable file. GLB contains the generated visible result. Some source outfits are a single asset. Separating their parts would require new rigged meshes.
- `library.js` reads original unversioned drafts and writes version 2 JSON containing format, version, title and data. Unknown top-level character fields are ignored. Guide progress, previous character, browser palette history, saved makeup collection and undo history stay local. Reopen the JSON for continued editing. GLB contains final geometry, materials and the rest skeleton. Individual control histories, hidden combinations and animation clips are not included.

## Coverage checklist

Checked items are implemented within the stated scope. Open items describe further work or verification. The numbers follow the overhaul brief.

1. **Skin imperfections**
   - [x] Separate controls for freckles, moles, birthmarks, acne and scarring, healed scar, redness, capillaries, under-eye bags and circles, pigmentation, fine lines, wrinkles, dry skin, pores, age spots, sun damage, cellulite, varicose and spider veins, stretch marks, uneven tanning and elbow, knee and knuckle discoloration. Seeded Natural variation preserves structure.
   - [ ] Artist-authored regional masks, per-region placement, flaky skin relief, localized normal and roughness maps and independent geometric eye bags need further work. Body marks can cross UV seams.
2. **Full-spectrum skin**
   - [x] Saturation/value square, hue, hex, native color input, eight natural swatches, recent and saved colors. Luminance variation is retained at black and white. Source texture and lighting affect displayed color.
3. **Makeup**
   - [x] Dedicated category with lipstick, liner, gloss, shadow, wing, upper and lower lining, mascara, pencil, brow powder, blush, bronzer, contour, highlighter, foundation, concealer, glitter, face paint and four lash assets. Pigments have colors and strengths.
   - [ ] Per-product coverage, overlining, physical gloss and metallic finishes, richer graphics, independent lash length, density, thickness and curl, and complexion powder. Current shine is painted and foundation mainly adjusts detail visibility.
4. **Makeup styles**
   - [x] All 16 requested looks from No Makeup to 1990s Supermodel set editable controls. Overall intensity, local custom looks and live portraits are available.
   - [ ] Refine pigment adaptation for different complexions, extreme faces and legacy baked makeup.
5. **Facial heritage**
   - [x] Two fictional examples per geographic setting across ten settings, two-source interpolation, editable shape-only modifiers and separate ancestry notes. Reference renders use a common complexion.
6. **Noses**
   - [x] 24 shapes with width, length, depth, bridge curve, tip, nostril and asymmetry adjustments. Relit three-quarter thumbnails.
   - [ ] Add dual-angle comparison and dedicated bridge height.
7. **Dynamic previews**
   - [x] Visible-first, cached, cancellable shared rendering for Makeup with swatch fallbacks.
   - [ ] Other galleries still use static renders. Ara produces full assets for shape changes. A separate low-cost morph path is needed before generating dozens of shape previews interactively.
8. **Jaw, chin and neck**
   - [x] Existing width, height, prominence, cleft and jaw controls plus roundness, point, vertical position, crease, asymmetry, jowls, under-chin and neck fullness, overhang, definition, folds and laxity.
   - [ ] Refine transitions across unusual head lengths, extreme combinations and moving jaws.
9. **Hair**
   - [x] 23 catalog styles, four procedural cuts and bald across frames, full-spectrum tint and reference thumbnails.
   - [ ] The current library falls short of 100 distinct styles. Source licensed hair cards and add length, volume, thickness, curl, hairline, recession, parting, bangs, thinning, crown, flyaways, neatness, gray distribution and root, tip, highlight and lowlight color. Audit fit on extreme heads.
10. **Fat distribution and folds**
    - [x] Head, cheeks, jaw, neck, dorsocervical and supraclavicular pads, shoulders, armpits, hanging triceps, elbow pads, upper and lower back rolls, bra line, flanks, abdominal regions, apron, overhang, pelvic and simplified external contours, lumbar curve, sacrum, tailbone, dimples, hip landmarks, lumbar pads, gluteal and hip creases, saddlebags, inner thighs, knees, calves, ankles, wrists, hands and fingers. Shared gravity, firmness and fold strength interact with local edits.
    - [x] `folds.js` uses the hip joint to place a curved apron tuck and paired gluteal folds. Projected abdominal depth drives the drape. Body size, local volume, hang, gravity, firmness and fold definition influence the result. Abdomen and Backside each expose an independent control.
    - [x] `bikini.js` anchors the front waistband and ties to skin triangles below the apron before deformation. It places the fabric just above the finished surface, then copies the fitted geometry to the editor’s separate garment buffers. The worker labels waist ties separately so the fit leaves the body and bikini top untouched, even when the top trim reaches hip height.
    - [ ] Improve compression, surface microdetail, independent looseness, overlapping fold contact and landmark tracking. Hand and finger fields affect grouped regions. Extreme values can intersect.
11. **Shoulders**
    - [x] Width, height, slope, upper frame, deltoids and clavicle relief, including rest joint corrections and inverse-bind verification.
    - [ ] Test retargeted animation and quantify strain on sleeves.
12. **Breasts**
    - [x] Size, sag, upper and lower fullness, projection, base width, separation, roundness, firmness, orientation and asymmetry in the existing section. Fitted garments receive the same displacement.
    - [ ] Regional pigmentation and surface variation, collision-aware corrections, and comprehensive inversion and fit testing remain open.
13. **Direct editing**
    - [x] Material, facial UV, dominant bone and coordinate mapping, hover label and ring, drag threshold, single-click panel selection and original camera gestures. Clothing, footwear, jewelry and shoulders have destinations.
    - [ ] Occluded items, transparent hair cards and very unusual proportions can confuse picking. Add nail picking and detailed surface highlighting.
14. **Nails**
    - [ ] Ara exposes no individual nail assets or shape controls. Add actual finger and toe meshes with rig anchors, bitten through long lengths, natural, round, oval, almond, square, squoval, coffin and stiletto profiles, width and curvature, independent polish, finish, tips, gradients, patterns, multicolor, ridges, chips, cuticles, per-nail edits, close-ups, previews and export.
15. **Aging**
    - [x] Age 18–90, native morphology, age-linked texture defaults, lines, dryness, crepiness, pores, pigmentation, age spots, sun damage, vascular and roughness controls. Regional jaw laxity and volume controls are independent.
    - [ ] Add explicit elasticity, thickness, volume-loss curves for hands and face, broader regional aging and local normal maps.
16. **Body hair**
    - [x] Chest, abdomen, shoulders, underarms, back, arms, legs, hands and feet, plus shared length, curl, gray percentage, color and deterministic densities.
    - [ ] Independent grooming, coverage and graying per region, lower boundary refinement and cards for longer strands.
17. **Brows**
    - [x] 24 combinations of 12 textured assets and placement, tilt and ridge edits. Slits and shaved options.
    - [ ] Dedicated density, strand thickness, arch position, spacing, tail length, direction, asymmetry, pigment, graying, connected shapes and live previews.
18. **Lips**
    - [x] 24 distinct control recipes, upper and lower volume, height, width, corners, Cupid’s bow, dimples, lines and asymmetry.
    - [ ] Projection, philtrum, border, natural pigment, dryness and fine lip relief need separate controls. Verify speech and teeth under expression extremes.
19. **Jewelry**
    - [x] Studs, two hoop sizes and pearl drops, gold and silver, necklaces, chains, pendant, pearls, wrist jewelry, watches, a ring, headwear, sunglasses and multiple simultaneous accessories.
    - [ ] Independent placement, scale, rotation, material and side, ear cuffs, gauges, nose, septum, lip, brow and navel pieces, chokers, anklets, waist chains, optical glasses and broader gemstone and leather options.
20. **Wardrobe**
    - [x] 31 separate garment choices including a cocktail dress, gowns, mini skirt, swim separates, lace, jackets and trousers, plus original complete looks and footwear.
    - [x] Outfit → Lingerie offers eight sets and 30 separates. Choose a set, select a piece to change its color, fabric, trim or opacity, or use Match color across set. Stockings and bodystockings share the leg layer. Use Wardrobe to hide, isolate, edit or remove a piece.
    - [x] Outfit → Shoes offers five heel profiles with three finishes and 2–10 cm target heights. The fitter measures the rise and adjusts the feet before fitting the shoes. Knee, hip and spine offsets also update the exported rest pose and inverse bind matrices. The ankle angle stops at 52° so shorter feet may give less lift.
    - [ ] Expand nightlife, swimwear, alternative fashion, platforms and strappy sandals. Fit on every build remains unverified.
21. **Layers and fabrics**
    - [x] Tops, bottoms, dresses, outerwear and shoes with thumbnails, visibility, removal, solo and separate garment color and pattern controls. Accessories are toggled under Jewelry. Base coverage stays on.
    - [x] Bra and brief fabrics have opaque linings. Fitted details, garters and hosiery are composited into the skin texture for GLB export. Babydolls use a separate translucent skirt mesh attached to the hip joint. Its shape follows the current body at rest.
    - [ ] Cloth dynamics, manual ordering, sheer sorting across garments, silk, stretch, fit and tension, waistband compression and collision-aware creasing. Materials depend on each asset. A fitted mini skirt can intersect the back of the suit jacket.
22. **Mesh integrity**
    - [x] Reproduced missing skin under base garments and retained underlying polygons before subdivision. Opaque, single-sided skin and non-explicit coverage remain in place.
    - [ ] Audit the independent masks used by all other outfits and unusual camera positions. The check below is scoped to base layers.
23. **Usability**
    - [x] Consistent guide chapters, rendered frame cards, final review, responsive layouts, reset, history, full editor, continuous camera and reusable presets.
    - [ ] Continue keyboard, mobile and accessibility testing, especially stacked layers and long galleries.
24. **Performance**
    - [x] Debounced shape work, stale-result checks, shared previews, cached skin, delayed PNG encoding, material reuse and disposal.
    - [ ] Worker operations already in flight cannot be interrupted. Profile large clothing sets, repeated editing sessions and memory on physical devices.
25. **Persistence and export**
    - [x] Versioned editable files, multiple browser slots, legacy draft loading and rigged GLB. Verify baked color, details, grooming, clothing and jewelry using the commands below.
    - [ ] Test external engine imports and posed clips. No exports for pending geometry, sheer hosiery or unsupported materials.
26. **Phases**
    - [x] Audited the existing stack and shipped incremental changes spanning foundations, shape, surface, features, wardrobe, interaction and integration.
    - [ ] Complete pending items above before treating any phase as exhaustive.
27. **Verification**
    - [x] Unit, browser and export checks plus visual review of guided layouts, shape thumbnails, base coverage, large builds, slim builds, wide shoulders, cosmetics and layered clothing.
    - [ ] Run the entire character matrix on multiple devices and target engines. Add missing feature combinations as those systems ship.
28. **Quality and documentation**
    - [x] Preserve core controls, pin the generator patch, include source and licensing notes, document observed defects and provide repeatable checks.
    - [ ] Review new assets for provenance, anatomy and collision behavior before expanding the catalog.

## Reproduce the checks

Use a clean browser profile and serve the production build at localhost port 3000. Run each command from the repository root. The review script creates local screenshots and downloads in ignored `work/review`. Omit its arguments for the full fixture set.

```sh
node --test character.test.js
node test.mjs
node scripts/studio.test.mjs
node scripts/review.mjs average slim wide large bikini apron lowTrim fantasy fashion
node scripts/check-bikini.mjs work/review/{average,slim,large,bikini,apron,lowTrim}.glb
node scripts/check-bind.mjs work/review/*.glb
python3 scripts/check-pelvis.py work/review/{average,slim,wide,large}.glb
```

The fixtures include average, athletic, muscular, overweight, obese, elderly, unusual, very large, slim, broad-shouldered, fantasy and layered characters. The short set checks a young adult, middle age and older age alongside atypical proportions. Inspect the seven screenshots per model, including the low three-quarter view of the waistband and both poles. The apron and lowTrim fixtures add close-ups from below. Check for stray gold strips or skin clipping through the panels. The bikini export check also verifies the seams and flags stretched panels or trim pulled below the cups.

The mask audit welded skin edges by positions rounded to five decimals in stature units. In the original default GLB the first opaque single-sided primitive contained 103,946 triangles and 132 open edges in the pelvic band. The same base character after the correction had 105,354 triangles and zero open edges there. The check does not assert that the entire character is watertight. The shoulder check multiplies the accumulated rest transform by each exported inverse bind and compares with identity at a tolerance of 0.00001.

In single Chromium software-WebGL measurements, initial load was 10.49 s before and 11.08 s after surface compositing. One color edit took 7.57 s before and 0.74 s afterward. The measurements include browser and automation overhead. Six visible makeup previews appeared in 2.5–3.7 s in two runs. Timing will vary with hardware and concurrent work.

To regenerate reference artwork, start the development server on port 5173 and run `node scripts/render-previews.mjs Frame,Nose,Brows,Mouth,Portraits,Cuts,Parts`. The renderer uses the installed package assets and one WebGL context. Inspect the images before committing.
