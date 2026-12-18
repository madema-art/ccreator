# Forma

Forma is a browser-based character studio for adult human and fantasy characters. It runs locally with WebGL 2, Three.js, Ara3D and MakeHuman data.

## Run the studio

Use Node 22.12 or later.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Installation runs `node setup.js` to copy the asset library and apply guarded garment, skin mask and shoe fitting changes to Ara3D 0.29.0. If dependencies were installed with scripts disabled, run that command manually before starting Vite. For production, run `npm run build` and serve `dist` at the root of a static web server.

## Make your first character

New visitors start in a 19-step guide. Choose a frame, then a build, proportions, facial features and style. **Surprise me** changes just the current step. Use **Back** or a completed chapter to revisit choices. The final screen lets you review your character and give them a name. Choose **Open full editor** at any point to skip ahead. From an existing draft, use **+ New** to start again.

- Drag to orbit, right-drag or middle-drag to pan, and scroll to zoom toward the pointer. Touch supports one-finger orbit, two-finger pan and pinch.
- In the editor, pause over a feature for a label. Double-click a feature to open its controls. The camera moves closer in Editor stance and holds its angle in other poses. Single clicks and drags keep your current controls open. Double-click the background to fit the whole character. Use the framing icon between the zoom controls to reset the camera.
- Try a starting shape before adjusting individual sliders. Double-click a slider to reset it. Undo and redo apply to character settings. Camera and name changes have separate behavior.
- Open **Gallery** to see saved characters. Save named copies in this browser, download an editable `.forma.json` file or import one to continue working. The current draft autosaves locally. **Restore** returns to the single previous character saved by New or opening another draft. Save a file before clearing browser storage or moving to another device or site.
- **Export GLB** downloads the current rigged model and its visible materials once generation finishes. Keep the Forma file for editing. GLB import and animation clips are outside the current editor.

## Easter Sunday

Open **Clothing → Looks → Featured → Easter Sunday** to wear the full outfit. **Ctrl+K** also finds it. Applying the look replaces clothing, jewelry and makeup in one undoable edit. It leaves the face, hair, body and glasses alone.

- Use **Clothing → Wardrobe** to hide, solo, edit or remove individual pieces. For just the floral dress choose **Dresses → Easter Sunday dress**. The sash and hem ribbons share a color control.
- Under **Clothing → Lingerie**, choose **Bras → Classic cone cup**, **Briefs → Classic polyester panties** or **Stockings → White tights**. The bra has white and beige options. Hide the dress to see the foundations.
- **Sunday Best** makeup pairs a berry lip with plum shadow, liner and blush. **Accessories → Hands & handbag** has linked nail polish, a left-hand wedding band and a top-handle purse. Pearl drops, a pearl necklace and a ladies’ gold watch are separate choices farther down.
- The outfit comes with matching plum 9 cm heels. **Clothing → Shoes → Thigh-high stiletto boots** adds a separate patent pair with adjustable color, finish and height.

The skirt and purse follow the rig. They can intersect the body in deep bends or fast gestures. Save a Forma file to keep the layers editable. GLB exports the visible look in the normal bind pose.

## Smile and idle animation

In **Face → Mouth → Smile & lips**, choose **Upper teeth smile** to set smile, lip separation and tooth visibility together. Adjust **Upper teeth show** and **Lower teeth show** independently. Open the lips enough to see the effect. The lower row follows the jaw and its travel is limited near the upper row. Older files keep their existing bite. The smile carries through to GLB.

**Poses → Idle animation** adds blinks, small changes in gaze and expression, breathing and weight shifts in the editor, poses, Motion and Disco. Switch it off to inspect a still frame. The preference stays in this browser and defaults to off for reduced motion. Idle movement is preview-only.

## Living studio

Choose **Living** beside **Lighting** above the viewport. On small screens use the pulse icon. Try a complete outfit such as **Tank & shorts**, choose **Playful** and **Laugh**, then open **Lab → Compare with Edit**. Drag **Wipe position** while orbiting the model. Use **Edit** to return to the original animation and materials.

| Mode | What changes |
| --- | --- |
| Edit | Original preview and the existing idle toggle |
| Live | Default mode with expression, gaze, skin, hair, fabric and dynamic tissue controls |
| Studio | Live plus five generated lighting environments, adjustable lens, exposure and color grading |
| Cinematic | Studio plus depth-based focus blur and optional frame blending for motion trails |
| Pencil Study | Open from Lab to inspect the shape in graphite. Exit to return to the outfit. |

### Go Live

Under **Living → Presence**, choose **Friendly + flirty** with **Auto mix** and **Rest**, then press **Go Live**. The full-body preview temporarily takes over from the pose or motion editor. **Stop live** restores the previous view and selected pose. Closing Living, opening another playback tool or rebuilding the character stops the routine too.

- **Friendly** starts with a greeting and conversation. **Seductress** opens with hands on hips and a swaying walk. **Friendly + flirty** combines both and cycles through all nine routines, including Latin sway, Disco step, Body roll and Turn & shake. Choose a single routine to repeat it. **Fabric caress** is a chest gesture over a complete outfit like Tank & shorts. It switches to hands on hips with other outfits.
- **Movement controls** lets you set the pace, hip sway and gesture size. Steps and wrist targets use the current rig. Hand contact, foot pivots and clothing response are approximate. Extreme builds may clip.
- **Idle animation** keeps breathing, glances, blinks and small expressions in your chosen pose. Its preference is shared with Poses and defaults off for reduced motion. Explicitly starting Go Live works even when idle is off.
- **Rest** lets the personality choose expressions during animation. Pick **Smile** to watch the lips close, cheeks lift and jaw open before the face settles back. Click it again to replay. Choose **Hold** to inspect a peak. Fine controls adjust lip rounding, stretch, lift, pressure, jaw, brows and eyes. Disable idle and choose Rest for the saved expression with no automatic cues.
- **Speech & mouth shapes** offers occasional speech, conversation, Off and 14 held mouth positions. Choose **O** to inspect rounded lips. Articulation controls strength. Speech speed changes the timing of silent phrases. There is no audio generation or microphone sync.

Living preferences are shared locally across characters. Playback leaves character settings and GLB exports unchanged. Disco keeps its own choreography and music timing.

**Surface** controls the skin finish, hair highlights and secondary movement, garment finish and soft tissue. A regular full outfit enables the added skin detail and textile treatments. Select a fabric to preview the weave, lighting and small movements on supported separate garments. Ease offsets the garment surface. Salon hair with strand coordinates supports root shadow and tip sway. The clothing and hair geometry in a save remain unchanged.

**Camera** controls use millimeters for lens length. Focus follows the orbit target with an adjustable offset. Choose **Download Cycles kit** with a complete outfit to obtain a private ZIP with a GLB, light settings, instructions and an offline Blender script. Extract it into a fresh folder. With Blender 4.3 or newer on the path, run the following command from that folder.

```sh
blender --background --factory-startup --python-exit-code 1 --python portrait.py
```

The script renders a 1200 × 1500 portrait to Portrait.png, overwriting any existing file of that name. It uses the base rig, material textures, lens length, light palette and exposure. Blender chooses portrait framing and uses Cycles area lights and skin scattering. Live poses, expressions and viewport effects stay in FORMA. Keep the kit private because it includes your model.

**Lab** can temporarily apply standard lights, rotate the model, test gravity in three stances, vary playback speed, inspect contact and try three alternative builds. Compare shows Edit on the left and Living on the right with a shared camera. Body builds are compared one at a time. Switching builds regenerates the preview and stops Motion. Open Motion and then Living to inspect a playing movement. The contact overlay colors vertices by the size of the solver correction. These colors are diagnostic, with orange indicating larger corrections. The FPS display measures viewport draw frequency during activity.

Closing Living clears Lab overrides and restores the original build and lights. Living settings are local preferences shared across characters in that browser. **Reset studio** restores the Living defaults. Character saves, portraits and GLB exports exclude these temporary adjustments.

### Implementation and limits

The motion solver couples eight region offsets with compliant distance constraints at 120 Hz. It uses body mass and pelvic orientation to redistribute movement during poses, Motion and Disco. The existing capsule, pole and floor tests still handle local contacts. Pressure tint follows compression and a short trail around palm contacts. The mesh can still intersect at extreme angles. The system approximates soft tissue, hair and fabric. It does not simulate every strand, garment panel or anatomical layer.

The real-time renderer uses shader approximations for diffusion, surface detail, eye optics and hair. Room presets provide generated HDR illumination and blurred backgrounds on compatible WebGL hardware. They contain no furniture or navigable interiors. Studio and Cinematic use a full-resolution render target. Use Live or Edit on slower GPUs. The optional Blender kit handles offline path tracing.

## Optional private GitHub backup

Install the current Windows launcher once for the desktop backup service. Studio auto-updates do not replace the launcher. Install [GitHub CLI](https://cli.github.com/) and run `gh auth login` for github.com, then restart FORMA. Open the desired character and select **Gallery → GitHub backup**. Verify the account in the confirmation. The launcher can create a private `forma-saves` repository under your own account if needed. The Gallery and local autosave work offline without this connection.

The first backup writes the linked character to `latest.forma.json` on the default branch. Subsequent explicit **Save** clicks for that Gallery entry update it. Other characters, automatic drafts, images and music stay local. Previous versions remain in Git history. A changed remote version blocks an overwrite. Review the remote copy before reconnecting. **Gallery → Disconnect backup** stops future uploads. Give the GitHub integration access to this private repository if you want it to read those files.

For character work, check the owner's private `forma-saves` default branch and latest commit for `latest.forma.json` before using any older files. Verify its title and keep private character data out of the public app and releases.

## Stylized skin

Press **Ctrl+K** and search for **Stylization**, or open **Skin** from a body area. The same setting appears in **Clothing → Looks**. **Automatic** follows the outfit’s existing coverage rules. **All outfits** keeps the painted finish on even with opaque clothes.

At **0**, soft painted shadows follow the studio lights. **50** is the default illustrated look. At **100**, shadows separate into graphic bands with darker contours. Double-click the slider to reset to 50. The dial affects shading only. It leaves mesh resolution, body shape and clothing opacity alone.

Choose **Classic**, **Watercolor**, **Pencil**, **Comic**, **Pastel** or **Neon**. Classic keeps the original slider response for existing saves. The main slider is shared across finishes.

Open **Finish details** to adjust ink outline, crease shading, shadow depth, edge light, warmth and saturation. Layer watercolor washes, paper grain, pencil hatching and halftone dots in any combination. Pattern scale controls the size of these marks. For example, try Pencil with higher paint saturation for colored pencil, or add a little edge light to Comic.

Each finish remembers its own settings per character. Double-click a detail slider to restore its preset value, or use the reset button below the sliders for just the current finish. Skin reset clears all finishes. GLB exports preserve the matte pigment and crease shading in vertex colors. Texture effects, color grading, light bands and contours are studio effects.

### Pencil Study

Press **Ctrl+K**, search for **Pencil Study**, then click **Pencil Study · no clothing**. You can also find it in **Skin** or **Clothing → Looks**. This is a temporary figure drawing for inspecting the current model. It hides clothing and shoes, pauses idle movement and keeps the camera and selected pose available while you sculpt.

Expand **Pencil Study** in the viewport for **Pencil pressure**, **Line spacing**, **Fold contrast** and **Paper texture**. Double-click a slider to reset it. The fine strokes follow the surface as you orbit. Adjust the studio lights to read shapes in shadow. Native, 2× and 3× set a target drawing resolution. The studio preserves native density, limits extra sampling to a nine-megapixel budget and displays the actual pixel dimensions. The high-detail mesh stays unchanged.

**Exit** returns to the normal preview. Shape edits stay with the character. Save and GLB export use the actual wardrobe and finish, including any changes you make during inspection. Drawing controls are local to this session. Switching characters or reloading exits the study.

## Light the studio

Open **Lighting** (the sun beside the backdrop colors). Start with **Studio**, **Soft**, **Golden hour**, **Dramatic** or **Neon**. Set color and intensity separately for **Main**, **Fill**, **Rim** and **Room**. Room illuminates the whole scene. Main and Rim also offer shadow strength when the material supports shadows.

Drag the dot to move a directional light around the character. The center is the front, either edge is behind, and the top is overhead. Use **Horizontal angle** and **Elevation** for precision, or orbit to a good angle and choose **From view**. Enable **Follow camera** to keep the light at the same angle relative to your view while you orbit.

Click a slider value to type it, double-click the slider to restore its default, or select **Reset all** for the original studio setup. Changes stay in this browser across reloads and apply to the whole studio, including **Motion**. Character files and GLB exports do not include these lights.

## Studio poses

Choose **Poses** just above **Motion** or search for **Poses** with Ctrl+K. Pick **Knees up** for a reclined view, **All fours** for a rear three-quarter view or **Hip pop** for a standing pose with weight on one leg. **Wide stance** and **Arms up** help check garment fit. For **Knees up** and **All fours**, adjust knee spacing with **Body → Pelvis → Stance width**. The button displays the active pose. Reopen it to switch while keeping your current controls, slider values and scroll position.

**Frame pose automatically** starts each pose with a full view. Uncheck it to keep your camera while switching. Use the fit button to frame the current pose again. **Editor stance** restores the original camera and uses your saved stance width. Motion and Disco temporarily take over the rig, then return to the selected pose.

Choose **Play pose** for a looping weight shift. Adjust **Speed** and **Jiggle**, or turn jiggle down to zero to isolate the joint movement. **Pause pose** holds a frame through edits, and **Rewind** restores the starting position. Reopen the active pose button for playback controls. Skin and fitted clothes share the contact response. Limb and palm volumes approximate pressure and the floor compresses the underside of contacts. This is a real-time approximation, so check deep bends and extreme builds from several angles.

Poses are previews for the current editing session. They do not change gallery data, undo history or the neutral GLB rig. Switching characters or reloading clears the preview. Hand placement and limb spread adapt to proportions, but deep bends can still stretch garments or cause intersections. To add a pose, register its identifier, label, line drawing, starting camera direction and rig function in `studio-poses.js`.

## Scene 01 · Discothèque

Load a character, choose **Disco** on the studio canvas and select **Choose music**. The scene opens in fullscreen when supported and fills the browser window otherwise. It starts with a silent preview. In Chrome or Edge on Windows, select **Connect folder**, paste your music folder path into the folder picker, choose **Select Folder** and allow read access. FORMA remembers the folder in the current browser profile. Open **Choose music** or **Change song** to rescan it, search by song or subfolder, and play a track. If prompted again, select **Allow access**. **Forget folder** clears the saved link without changing any files.

Use **Choose file** to play a single track, including when the drive is disconnected. Browsers without folder access open the single-file picker directly. MP3 and WAV are good choices. Playback and analysis stay in your browser. Closing the scene releases the track and restores the editor camera, pose and lights.

- **Auto mix** plays all six studio moves and 24 pole moves, changing every 16 beats. **Floor mix** cycles the studio moves every eight beats. **Pole mix** keeps the 24-move pole routine. Select an individual move to loop it. Opening Disco from an active Motion preview starts with that move and uses your current physics settings.
- **BPM** estimates a fixed tempo from the first 90 seconds. For irregular rhythms, tempo changes or a missed beat, type a tempo or use **Tap** in time with the song. Files above 90 MiB use manual tempo. Lighting follows the beat and, when analysis succeeds, the music’s energy.
- Drag to orbit, scroll to zoom and double-click to frame the performer. Pause or seek on the player. With the stage focused, press **Space** to pause or resume and **F** to toggle fullscreen. Move the pointer or tap to bring back the controls. Select **Exit** to return to the editor.

The scene is for live playback. It does not include music or choreography in character saves or GLB exports.

## Scene 02 · Runway

Open **Runway** next to **Disco** and select **Choose music**. Both scenes use the same local library and file picker.

- **Runway show** brings your character from the entrance to the review mark for a hip roll, wide squat and overhead reach. The order rotates each pass. The dancer turns and walks back before the next entrance.
- Music drives the footsteps, movement strength, lighting and camera cuts. Use **Tap** or enter a tempo to override automatic tracking. The frame button switches between directed shots and a continuous full-body view.
- Choose **Wide squat** to keep dancing with hands following the knees. Try it in **Motion** to adjust squat depth or add it to a Disco session.

Runway follows gradual tempo drift and uses the same playback controls as Disco. Choosing a single move keeps the performer at the front. Each pass takes 64 beats. The hand targets follow the knees with a reach limit, so contact and garment clearance can vary with proportions. Exiting restores the editor and leaves the character save unchanged.

## Preview movement

Choose **Motion** at the lower left of the studio to start a looping bounce. Try **Sway** to see lateral movement or **Hop** to watch the landing. Orbit or zoom while it plays. Pause to inspect a pose and set **Strength** to zero to compare it with the underlying movement. **Rewind** returns to the start and pauses.

**Motion → Studio → Runway walk** plays an in-place two-step loop with alternating foot lift, hip sway, shoulder counter-rotation and arm swing. In Disco each step follows one beat. The five **Animated poses** are also available individually in Disco, outside of Auto mix.

Choose **Deep twerk** for an eight-beat dance at 112 BPM. The preview starts at a rear three-quarter angle and temporarily widens narrow stances. Drag to orbit. Adjust **Squat depth** and use **Adjust by region → Backside** to isolate the effect. Lower **Playback speed** to inspect the faster pulses.

The **Contact** dot flashes on a strong impact. Turn on **Clap sound** to hear it. Two spring-driven sides compress and rebound according to size, shape and speed. Contact uses an estimated gap, so it can differ from the visible surface, particularly under loose clothing. Sound starts muted each time you open Motion.

**Bounce duration** changes how long the movement takes to settle. Slow down **Playback speed** for a closer look. Open **Adjust by region** to tune eight areas independently. These controls simulate soft tissue with springs. Clothing follows the deformation, without separate cloth collision detection. Extreme shapes and settings can cause clipping.

Choose **Done** or press **Esc** to restore the camera and stance. Motion settings last for this session. The preview leaves saved characters and the neutral GLB unchanged.

## Explore the full editor

Use the three buttons above the controls. **Character** returns to the last body, face, hair or skin section. Double-click the character to edit a region. Open **Clothing** for looks, separates, lingerie and shoes. Open **Accessories** for glasses, jewelry and other add-ons. Switching sections preserves your pose and settings. **Skin** opens in the same panel. Changes to tone, aging and general soft tissue apply across the character.

- **Body → Distribution → Back & waist** groups the upper and lower rolls, bra-line fold, flanks, underarms and upper glutes. Try **Back waist fullness** for volume and **Back roll drop** for vertical position. Double-click the upper back or follow **Back & waist distribution** from Backside or Abdomen. The sliders start at 50. Gravity and firmness change the fall of the pads. Overlapping pads share displacement to reduce sharp ridges. These are rest-shape corrections, so extreme combinations in deep bends can still intersect.
- **Body → Abdomen → Belly size** goes from 1 to 100. At 50 the original shape stays intact. Projection, hang and folds still work independently.
- **Face → Shape → Adjust → Expression & silhouette → Facial feature height** shifts brows, eyes, nose and mouth together. At 50 their positions stay unchanged.
- **Face → Shape → Adjust → Aging intensity** ranges from 1 to 100. It also appears in Build and Skin. At 50 your own skin, hair and tissue settings are unchanged. Move higher for deeper lines and folds, less firmness, more pigmentation and grayer hair. Move lower for the reverse. The underlying settings and adult age in years are preserved.

The feature list stays above your settings. Try **Presets** for a starting point and **Adjust** for individual sliders. Click a numeric readout to enter a precise value. Press Enter to apply or Escape to cancel. Use **Skin → Makeup** and **Accessories** for finishing touches.

In **Face → Presets**, each of these options is the second card in its own feature list. Pick one or combine them. They preserve colors, makeup and expression. Fine-tune each under **Adjust → Soft contours**.

- **Face → Eyes** offers 26 starting shapes. Changing shape adjusts corners and lids while keeping eye size, spacing, color, under-eye volume, lashes and left/right refinements. Use the Eye size and Spacing sliders under Adjust to change those proportions. Use **False eyelashes** under Adjust or **Lash style** in Makeup to switch between the original four styles, 12 extensions and no lashes. Try Showgirl XXL, Runway fan or Stage drama XXXL and fine-tune Lash length and Lash fan.
- **Character → Face → Brows** opens on **Adjust**. **Eyebrow hair height** moves the hair independently of the brow bone. **Eyebrow hair fullness** controls density for both stock brows and individual strokes. Use **Eyebrow spacing** to move the inner ends together or apart. At 50 the original gap is preserved. Pick a brow color independently of scalp hair or use **Default** to restore the style's own color. Both settings work with preset brows and individual hairs.
- **Face → Eyes** has 12 iris swatches and a custom color picker. Custom colors preserve the pupils and whites. Brow and eye colors travel with the character and are baked into the GLB.
- **Face → Jaw** starts with **Chin height**, **Jowl fullness** and **Jowl sag**. Adjust fullness for volume and sag for how low the lower cheeks hang.
- **Face → Jaw → Presets → Soft U chin** gives the chin a rounded tip with a curved fold that rises into the cheeks. Under **Adjust → Soft contours**, use **Chin U-shape** to raise the sides, **Chin drop** to lower the tip and **Under-chin fold** for crease depth. For an existing face, try 82, 78 and 78 respectively with **Chin cleft** at 0. This keeps custom jaw proportions and jowls. **Rounded chin pad** controls projection.
- **Eyes → Open hood** pairs an arched upper lid with a flatter lower rim. Existing custom lid refinements take priority. Adjust **Upper lid roll** and **Lower lid straightness** independently.
- **Nose → Round wings** combines a rounded tip with full wings. Use **Nostril coverage** to adjust the front edge.
- **Face → Mouth → Adjust** opens with **Mouth height**. Drag left to lower the entire mouth or right to raise it. The center (50) restores its original location. **Lip height** stretches the lips in place. Mouth presets keep the vertical position.
- **Mouth → Soft smile** has a shallow bow and fuller lower lip with gently lifted corners. **Lip taper** controls how the lips narrow toward the corners.

**Find a control** (Ctrl K or /) searches across categories. Try “nose width”, “left outer corner” or “apron fold”. Choose a result to open the right panel, expand the section and focus the control. The question mark on the canvas lists camera controls and shortcuts.

On refresh, FORMA restores the local working draft. If it is unavailable, FORMA looks for the newest readable gallery entry. To open a particular character, append `#open=Marin` to the local app URL, replacing Marin with the character’s name. The name is matched in the local browser profile. Switching saves the previous draft first.

**Face** has 10 female and 10 male starting templates. These can change frame, skin, eyes and facial details. **Facial heritage** offers a separate gallery of fictional individuals. Choose slot A or B, pick a portrait, then blend their facial structures. These choices leave colors and body frame alone. The examples are artistic starting points and do not predict appearance from ancestry.

Select a starting feature and click **Adjust**. In **Nose**, open **Bridge & profile**, **Base & nostrils** and **Placement** for more control. In **Eyes**, **Cheeks** and **Ears**, start with the paired sliders. Open **Left side only** or **Right side only** for differences relative to those settings. A side slider at 50 adds no difference. Double-click a slider to reset it.

**Describe your character** recognizes English keywords locally. Try “tall white male, 260 lbs, short blond hair parted to the side, 52 years old, Dutch heritage”. Weight estimates use stature and build, and heritage stays a note. Review the matched traits. Age ranges from 18 to 90.

**Body** has 12 starting builds. Body size extends from −50 to 180. Try **Distribution** for local soft tissue, **Shoulders** for frame changes and **Abdomen** for the large-build controls. Breasts and Backside support size values up to 300. Above 100, check clothing and poses carefully.

For a low belly, choose a larger build and try **Abdomen → Low & full**. Adjust **Apron fold** for the crease above the thighs. **Backside → Gluteal fold** controls the crease under each side of the seat. Both sliders start at 50 and adapt to the character’s proportions. At 0 the added fold disappears. The folds are sculpted into the model and fitted clothes, so they carry into GLB exports. As the apron deepens, the bikini waistband settles underneath it. The fabric follows the finished skin surface without changing the body. These shapes do not simulate contact during movement.

With a fitted brief, the apron casts a contact shadow onto the thighs that follows the stance. Use **Body → Abdomen → Fold definition** to sharpen or soften the creases along the waist, flanks, back and underarms as well as the apron and seat. Fullness shapes how much tissue gathers around each crease. For local adjustments, try **Abdominal folds**, **Lower back rolls** or **Underarm folds**. Zoom in and adjust **Skin → Aging & texture → Pores** to change the fine surface detail on clothed characters. The studio lights and pore relief run in the preview. GLB exports include the shaped fold and the neutral contact shading on the refined mesh.

Open **Body → Pelvis → Pubic mound (mons pubis)** to adjust the fat pad below the belly fold. **Upper mound size** starts at 100, preserving the shape of existing characters. Try 80 for a small reduction or double-click to return to 100. Search **upper mound** with Ctrl+K. The size slider keeps the other settings intact. **Mons fullness** adds volume even at low projection. **Mons width** changes the spread and **Mons projection** brings the pad forward. **Rounded mound** sets just these three sliders to 90, 80 and 75. Use Undo to restore your previous values. Press **Ctrl+K** and search for “mons pubis” or “pubic mound” to jump there. **Edit mound** centers the camera on the pad in the current stance. Below these controls, open **Lower mound**, **Perineum** and **Inner seat** for seven local shape controls. The midpoint of 50 preserves the previous contour. Choose **Minimal brief** to inspect these edits on the refined surface. Keep using **Abdomen** for the apron.

On fuller builds, the upper and lower pads share a curved surface fitted to the apron and inner thighs. Compare **Poses → Wide stance** and **Knees up** in a fitted brief or Liquid Gloss. The contact estimate uses the posed thigh positions to support the apron and compress the adjacent surface. It can still show pinching at extreme bends. Existing saves keep their slider values and may look different at high fullness.

In **Body → Pelvis → Labia**, adjust fullness, width, length and definition under fitted briefs or Liquid Gloss. These controls start at 50 and stay with the character when changing outfits. Set **Labia definition** to 0 for a smooth center. **Seam tension** on Liquid Gloss changes the same contour. These settings also shape the stylized preview under transparent fabric.

Under **Body → Pelvis → Clitoris**, use **Clitoral glans size**. In the stylized preview and under fitted clothing, 0 removes its projection at every hood setting. The upper half of the range increases more rapidly, with exaggerated projection at 100 even at minimum width. Higher **Clitoral hood coverage** softens the peak. Position moves it from front to back. A pose or another surface can still obscure it.

**Glans definition** starts at 75. Lower it to 0 for the earlier smooth profile. Raising it narrows the transition between the cap and hood. Size 0 removes the cap and its shading. Full hood coverage softens the outline.

**Body → Pelvis → Inner labia (labia minora)** is a separate section directly below **Labia**. Choose **Subtle** or **Defined** to set fullness, or drag **Inner labia fullness**. Choose **Off** to return fullness to 0, the default. These buttons preserve length, spacing and asymmetry. At 50, asymmetry is balanced. The inner folds follow the opening as it widens. Use Ctrl+K and search for “labia minora” to jump to the controls.

**Body → Pelvis → Labia → Vaginal opening** starts at 0 for existing and new characters. Increase it to widen and deepen a recessed oval on the shared surface. This is a continuous outer surface with no internal geometry. The control also appears in **Find a control**. Double-click to reset.

**Bare Minimum**, fitted briefs, hosiery and Liquid Gloss follow the same detailed pelvic surface as the unclothed stylized view. Fabric opacity and gusset width preserve the sculpt. The fabric can still hide skin color and texture, and loose garments keep their own drape. **Pelvic contour** sets overall strength. Liquid Gloss also retains its separate seam tension adjustment. **Anus** retains its depth, width, length and position controls. Sliders save with the character. The GLB carries the resulting surface in the neutral pose.

Use **Body → Pelvis → Inspect fit** to spread the feet and frame the upper thighs. Choose **Underside** for a closer angle with a soft fill light, then drag to orbit. **Minimal brief** fits a thin, opaque layer to the current shape. **Pelvic contour** adjusts the soft surface beneath it. **Rest**, **Open**, **Wide** and the stance slider affect the studio pose. The Forma save remembers the pose and GLB export keeps the neutral rig. Adjust **Gusset width** for fitted briefs, or use the separate mons and inner-thigh controls to change the body.

**Skin** offers full-spectrum color, natural swatches, saved colors and individual imperfections. **Natural variation** changes a small set of detail intensities. **Makeup** has 20 starting styles, live previews, adjustable cosmetic layers and locally saved looks. Other galleries use reference renders.

Choose **Hair → Styles → Short & swept → Feathered Pixie** for a short golden-blonde cut with a lifted crown, wispy fringe and swept-back layers. Selecting the cut starts it in the original blonde. In **Adjust → Shape & highlights**, change feathering, hair density, spike height, root color and highlight color. **Restore golden blonde** keeps your length and shape edits.

Open **Hair → Styles** to browse Salon and Classic styles. Choosing a different cut starts with its default settings. Turn **Bangs** on or off without losing the current fringe length, width, sweep or part. **Section lengths** adjusts the crown, left side, right side and back separately. Use **Shape & highlights** on Salon cuts for volume, waves, highlights, roots and flyaways. Classic cuts have **Shape & texture**. Hair edits carry through to GLB exports. Extreme settings can intersect the face or shoulders. In **Brows** and **Eyes**, look for **Brow shape** and **Eyelashes**. Facial hair and regional body hair have their own tabs.

Choose **Clothing → No clothing** to remove the garments and shoes while keeping accessories. This choice keeps your sliders and camera in place. The simplified body uses smooth matte shading under the studio lights. **Restore outfit** brings back the last outfit from this editing session and keeps your body edits. Character saves retain the clothing choice.

Choose **Edit areolas** under **No clothing** to focus the camera, or open **Body → Breasts → Areolas**. Under **Nipple position**, both sliders move the nipples and areolas together. One moves the pair inward or outward and the other moves them up or down. Both start at 50. **Center both** restores the original placement and keeps your other edits.

The paired swatches preview shape and pigment even under opaque clothing. Position is separate. Start with Compact, Round, Oval, Wide or Diffuse. Change **Shape** away from 50 to see rotation on an oval. Adjust size, shape, angle, pigment strength, edge softness and left–right size balance. **Auto** adapts the pigment to the skin tone. Use a swatch or the color picker for a custom color. Set size or pigment strength to zero to hide the detail. Clothing hides the detail and preserves your settings. The unclothed GLB includes the pigment in the skin texture, with matte lighting supplied by the importing engine.

**Clothing → Bare Minimum** puts on the two-piece Micro set. New characters start barefoot in gold. Change **Top transparency** and **Bottom transparency** independently. 0 keeps the fabric at full strength and 100 clears the entire piece. Existing saves keep their values. Previously lined garments may appear more sheer. Exposed previews use stylized shading and existing closed surface contours. To see body hair, choose a style in **Hair → Pubic hair**. Under **Clothing → Looks → Base layers**, expand **Micro top** or **Micro bottom** to change color, trim, fabric and coverage. The bottom also has **Waist height** and **Gusset width**. **Match colors** copies the current piece’s colors to its partner. At zero opacity the piece is omitted from GLB export. Choose **Bikini & bare feet** for the classic string bikini.

Choose **Topless** in **Clothing → Looks → Base layers** or **Body → Breasts** to temporarily hide upper layers and inspect the chest. Separate bottoms, shoes and jewelry stay in place. One-piece garments come off as a unit. Use **Restore top** to return to the previous layers, even after reopening a character. In **Automatic**, removing the top alone keeps the torso plain matte and preserves arm and leg color textures. Choose **All outfits** for an illustrated finish. **No clothing** and sheer layers still use stylized shading.

**Clothing** has complete looks, a **Wardrobe** for combining separates, and **Shoes**. Selecting a complete look replaces the current separates. Dresses occupy the top and bottom slots. Use Hide, Solo and Show to inspect the fit. **Jewelry** supports simultaneous accessories. Larger builds get additional clearance around the waist and seat on supported separates. Tiled fabrics repeat as panels grow. Fitted briefs use the body surface, and babydoll hems follow the preview stance. Extreme settings can still stretch or intersect garments. Review the exported result in your target engine.

**Clothing → Lingerie → Babydolls → Blush nightie** adds a short, sleeveless chiffon nightie. Selecting it clears bras, briefs, bodystockings and garters while keeping shoes and stockings. The chest moves without added lift. You can add a bra or briefs separately. The straps, bodice and hem share one light pink dye with no contrasting trim or added lace. You can still change the color, fabric and transparency. The hem responds to stance and squat depth in the studio. GLB export keeps the neutral fit.

At **0–62% babydoll transparency**, the sewn lining keeps the regular studio skin. Add **Vintage pantyhose** before or after any babydoll. The pantyhose and gusset sliders can each run from 0 to 100 without changing that skin finish. Hiding the babydoll or making it sheerer leaves coverage to the other layers.

### Vintage pantyhose

Choose **Clothing → Looks → Vintage pantyhose** or search for **pantyhose** with **Ctrl+K**. These high-waisted nylons start in nude beige with a reinforced top, waistband and toes. Selecting the look keeps shoes and an active babydoll. On its own it clears other garments. The stocking weave and studio shadows remain active. With an opaque bra or covering top, a gusset at 0–62% transparency keeps the regular skin even without briefs. Opaque closed briefs allow the full gusset range. Wearing the pantyhose alone at their default settings uses a plain matte torso without switching on stylized skin.

Use the color wheel and **Pantyhose transparency** for the main fabric. **Gusset color** and **Gusset transparency** affect just the insert. At 0 the fabric is opaque and at 100 it is clear. **Add bra** and **Add briefs** work independently. Pick other styles under **Lingerie → Bras** or **Briefs**. The briefs sit underneath the hosiery. The same fabric controls are available in **Lingerie → Stockings**.

Fuller builds now have extra padding on both sides of the seat fold. When the hips bend, a pose correction uses the thigh radius and bend angle to restore volume across the back of the upper legs. This is an approximation and tight bends can still pinch. It leaves the upper mound control and saved values unchanged.

### Liquid Gloss and high-shine makeup

Choose **Clothing → Looks → Liquid Gloss bodysuit → Wear**. The default **Plunge** cut is strapless with a low center that follows the bust. Choose **Strapless** for the higher sweetheart cut or **Long sleeves** for the original style. **Feet → Footed** adds a closed toe with a stitched seam. Choose **Ankle** for open feet. **Suit transparency** goes from 0 (opaque) to 100 (fully clear), including the bust, brief and feet. All cuts keep your footwear. Pick any color, tune **Suit gloss** and use **Seam tension** to adjust the center crease. **Match stilettos** applies a pair of 9 cm patent heels in the current color. Subsequent color changes leave the shoes independent. Undo restores the previous outfit.

**Bust support** changes the fit without editing your saved proportions. **Braless** allows the most movement. **Bra** adds lift and brings the bust inward. **Push-up** gives maximum lift and the firmest hold. These settings use built-in support. Selecting a separate lingerie bra replaces the suit. Use **Motion → Adjust by region → Chest** to change the spring response. GLB retains the fitted surface, color and material settings. Viewers with clearcoat support can reproduce the coating under their own lights. The live springs run in FORMA.

### Makeup looks

Open **Character → Skin → Makeup**, or choose **Makeup** while editing a facial feature. Browse **Soft**, **Glam** or **Bold**. Cards show the current character with each look, alongside its eye, cheek and lip colors. Choose a portrait to apply the entire look in one step.

Adjust **Overall intensity**, try a cool or warm **Tone**, or switch **Finish** between Matte, Original and Glow. Original restores the underlying colors or shine. Use **Clear** to take off the makeup. Undo restores the previous look. **Save look** stores your version under **Saved** in this browser profile. Applied settings also travel with the character file. **Fine-tune by area** holds the individual products and the lash selector.

### Try a matching set

**Clothing → Lingerie → Bras** has Push-up, Supportive, Strapless, String, Balconette and Pasties. Pick a style to reveal its controls. **Cup size** changes the coverage of the fabric. Push-up also lifts and gathers volume toward the center with adjustable lift. The saved body dimensions stay intact. Pasties have a size control and four shapes. Opaque pasties keep the usual skin finish with regular briefs. **Briefs → Crotchless panties** has a bound opening and uses the stylized material. Older saves and matching sets retain their original pieces.

Choose from 20 coordinated sets. Open **Clothing → Lingerie**, select a set, and click any piece above the gallery to edit it. Choose a swatch or use the rainbow button for a custom color. **Match color across set** copies that shade to the other pieces. Choose **Stockings** or **Bodystockings** for the leg layer. Select an individual piece to adjust **Transparency**. A clear piece still retains its fit and support settings. Remove it to release the support. Use **Wardrobe** to hide or isolate a layer.

In **Clothing → Shoes**, choose a heel profile, then adjust its height, finish and color. The 2–10 cm slider sets a target rise. The ankle angle has a limit for small feet. Changing height also shifts the knees, pelvis and spine. Select **Barefoot** to return to the normal stance.

Keep the editable Forma file to change pieces later. In GLB files, the minimal brief, string briefs and high-leg thong are separate skinned geometry. Hosiery and other fitted details share the skin texture. Babydoll skirts export as separate geometry bound to the hips. Check clipping during movement in your target engine.

## Development

See [the implementation checklist](docs/overhaul.md) for coverage, limitations and QA procedures. Run `node --test character.test.js face-geometry.test.js` for unit tests. With the built site on localhost port 3000 and Chromium at /usr/bin/chromium, run `node test.mjs`, `node scripts/studio.test.mjs`, `node scripts/check-boutique.mjs`, `node scripts/check-fitting.mjs`, `node scripts/check-unclothed.mjs` and `node scripts/check-reference.mjs`.

[Ara3D](https://www.npmjs.com/package/ara3d) provides the rigged generator and GLB export. [ara3d-data](https://www.npmjs.com/package/ara3d-data) identifies its MakeHuman data as CC0. Gallery renders were produced from these resources. Icons are from Lucide. Manrope and Newsreader are served locally via Fontsource under the SIL Open Font License. Review the provenance of additional assets before distributing them.

### Photo reconstruction

The editor and creation guide no longer load photo fitting. The experimental source remains available for future development. Saved slider values and colors from previous versions are still editable.

## Mature portraits

**Face → Presets → Soft round · Mature** applies a complete head treatment to the open character. It saves the previous character in **Gallery** with the suffix **· Original** first. This changes facial proportions, neck contours, expression, brows, eye color, skin details, makeup, hair and fitted jewelry. It keeps the existing age, body build, stance and clothing. Choose a single control instead to make a smaller edit. **Ctrl+K** finds a control or style by name.

| Area | What to try |
| --- | --- |
| Face → Adjust | Facial breadth, Smile and Lip separation. Move Smile first to see the effect of Smile lift in Cheeks. |
| Cheeks and Jaw | Cheek cushion, lower cheek fullness, nasolabial depth, jaw softness, chin pad, chin to neck blend and creases. Use these alongside jowl, double chin and neck circumference controls. |
| Eyes and Brows | Choose gray-green irises, adjust hood and lower lid cushion, then use eye opening and asymmetry. Enable individual brow hairs to change arch, density, taper, color and gray fraction. |
| Nose and Mouth | Round the nasal tip and wings separately, soften the bridge, or adjust lip corners and lower lip cushion. Existing nostril and Cupid’s bow controls still work. |
| Skin | Facial softness and elasticity affect the geometry. Adjust pores, redness, pigmentation, fine lines, crow’s feet, lower lid lines, lip lines and smile creases separately. |
| Hair → Styles → Textured pixies | Six layered cuts with visible-card previews. Adjust fringe, crown, feathering, flyaways and roots. Color mixes include Honey, Champagne, Pewter and Moonlight. |
| Accessories | Try dark rectangular or fine oval glasses, decorative temples, mini hoops, crystal drops, pearls or silver links. Click an active card again to remove it. |

### Save compatibility and local recovery

Older saves can omit both `portrait` and `adornments`. The one-time upgrade in `portrait-upgrade.js` checks a local signature of the requested legacy character's title, skin and two morph values. A matching draft takes precedence over the Gallery copy. Different originals are kept separately. A newer draft with a conflicting signature on the same Gallery ID blocks the automatic change. If the automatic check skips, open the intended character and use the preset. Open the original in Gallery to recover it or download a copy. Keep the same local origin and browser profile when updating. No photo, character file or personal name is distributed in the release.

### Geometry, rendering and verification

The earlier sliders controlled general proportions, jowls, eye opening and individual facial parts, but lacked independent cheek response to smiling, a continuous chin-to-neck contour, separate lid and nasal pads, and layered brow pigmentation. The new fields in `portrait.js` use deformed head landmarks from the current MakeHuman UV layout. Smooth overlapping offsets affect vertices and normals. Expression weights survive body refinement. The exported GLB stores the sculpted shape, expression weights, shaded hair and fitted accessories. Use the FORMA save to keep editable sliders.

Skin lines and tapered brow hairs are generated on the deforming skin atlas. No reference portrait is projected onto the head. Eyewear, earrings and necklaces are fitted to landmarks and surface samples. Unusual head shapes, high collars or extreme poses can still need fit adjustments. The fits do not simulate cloth collisions.

Run `node --test character.test.js face-geometry.test.js` and `npm run build`. Check a saved character from the front, three-quarter and profile views, then repeat with a neutral expression, different hair and makeup off. For GLB verification, check the skin target counts and default smile weights, glasses, earring and chain meshes, and reopen the saved character. Verify the Gallery backup before and after reloading.

## Pole movement library

Open **Motion → Pole** and select a group. Each card shows the current character's skeleton in a representative pose. Selecting a card plays its loop immediately. Switch back to **Studio** for Bounce, Sway, Hop or Deep twerk.

| Group | Movements |
| --- | --- |
| Steps | Step around, Side lunge, Fan kick, Body wave, Arabesque, Pivot turn |
| Spins | Fireman spin, Chair spin, Stag spin, Sunwheel, Carousel, Pencil spin |
| Holds | Basic climb, Pole sit, Jasmine, Split sit, Figure four, Side flag |
| Inverts | Inverted crucifix, Outside leg hang, Extended butterfly, Inverted V, Bow and arrow, Inverted stag |

- **Pause** stops the action. Drag the timeline to inspect a pose. Use **Play** to resume there or **Rewind** to return to the start.
- Turn off **Rotate around pole** to study limb motion from a fixed side. Drag in the viewport to orbit, scroll to zoom and use **Fit character** to reset the view.
- Playback speed and regional physics sliders apply to the new loops. **Done** or **Esc** restores the original stance and camera. The pole, pose and motion are preview-only. The saved character and GLB keep their original pose.

### Body contact in Poses, Motion and Disco

In **Poses → Knees up**, a larger abdomen settles toward the back, spreads across the flanks and blends into the lower pelvis. The effect follows body orientation and abdominal depth. **Gravity** and **Firmness** influence how the fold relaxes. Raising a knee no longer lifts the belly when lying on the back. Actual contact can still compress the surfaces locally. In upright poses each thigh can support the lower fold independently. The preview leaves the standing shape and saved settings intact.

On fuller builds the upper arm and outer chest share a soft crease. **Upper arm fat**, **Triceps hang**, **Underarm folds** and **Firmness** affect the shape. Compare **Wide stance** with **Arms up**. Each side releases independently as the arm lifts relative to the chest. GLB exports keep the fitted rest shape.

Studio poses use the same joint clearance and surface compression during playback and while paused. Knees up places the hands after positioning the knees. The nightie gathers independently above each raised thigh. These are real-time approximations based on the character’s measurements. Very deep bends and overlapping layers can still intersect.

Contact is automatic. Try **Fireman spin** or **Basic climb** to check the feet against the pole, **Chair spin** for leg separation and **Side lunge** for knee and hip folds. Pause and drag the timeline to check a pose, then orbit the camera. Switching characters recalculates the fit. There are no extra setup steps or changes to saved characters.

- FORMA estimates limb thickness and torso cross sections from each character’s shaped mesh. Clothing fills in measurements where the skin underneath was removed. The rig measures the outer silhouette at multiple heights down through the hanging fold. Raised thighs support the lower abdomen while the upper body can lean toward a grip. The rig adjusts torso clearance, steers the limbs apart and bends individual fingers around the pole. Planted limbs swivel around their endpoints.
- After skinning, the preview compresses overlapping regions, adds volume along their edges and rounds the outside of bent joints. Skin, skinned garments and their shadows share the same contact field. Disco blends the hips around the pole and repositions continuing grips during a change of move.
- These are real-time approximations using rounded collision shapes and local deformation. Fast transitions, extreme builds and loose cloth can still intersect. The current stage supports the pole and floor. Furniture, independent cloth simulation and full soft-body dynamics are outside this implementation. Use the moves for animation reference only.

Run `node --test character.test.js face-geometry.test.js` to check mesh fitting, planted targets, reach, looping, transition poses and cleanup.
