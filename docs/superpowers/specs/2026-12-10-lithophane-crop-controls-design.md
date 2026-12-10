# Lithophane crop controls — design

## Intent

Give visitors direct control over how a photo sits on the panel: rotate it in 90° steps, mirror it, and keep a custom width/height ratio while resizing. Composition changes must reach the preview, the photo sample used for the mesh, the settings recipe, the print guide and every export.

## Chosen approach

- **Rotate and mirror in the shared image layer.** `src/image-processing.js` already owns `photoLayout()`, `drawPhoto()` and `dragCrop()`, used by both the screen preview and the export worker. Rotation is handled by laying out against oriented image dimensions and mapping the chosen source rectangle back to the source image in `drawPhoto()`. Mirroring is a canvas scale in the same draw call. Preview and export therefore cannot drift.
- **Aspect lock in the page.** A checkbox captures the current width:height ratio; editing either dimension derives the other, rounded to 0.1 mm. Existing `checkPanel()` validation still blocks sizes outside the printer limits. The lock is a UI aid and is not saved in the recipe.
- **Controls in the existing Photo adjustments fieldset.** Rotate-left, rotate-right, horizontal mirror and vertical mirror beside the crop controls; the aspect lock sits with Width and Height.

## Alternatives considered

1. **Bake a rotated bitmap at photo resolution.** Simple downstream code, but doubles full-resolution memory and needs regeneration on every rotate.
2. **Rotate only the preview canvas.** Cheapest to draw, but the exported relief would stay unrotated.
3. **Free-angle rotation.** Requires interpolation and new crop maths; 90° steps cover the composition cases here.

## Behaviour

- Rotation cycles 0°, 90°, 180°, 270°; both buttons are disabled until a photo is ready.
- Mirror is independent horizontal and vertical checkboxes.
- Rotate and mirror reset with Reset crop, on a new photo, on a frame/orientation preset change, and on the page Reset.
- Existing photos and old version-1 recipes load with rotation 0° and no mirror. New recipes store `rotation`, `mirror-x` and `mirror-y`.
- The print guide lists the final rotation and mirror state.
- Whole-photo fit keeps its margins after rotation; fill mode still cannot expose blank edges.
- Dragging and the pan sliders stay screen-relative: the photo follows the pointer in its displayed orientation.
- The lantern studio is unchanged; its adjustments omit the new fields and use neutral defaults.

## Constraints

- No new export format or print-profile change.
- No photo content leaves the browser; rotation and mirror happen locally in the preview and worker.
- Neutral defaults must leave every existing output byte-identical.

## Verification

- Node tests: oriented layout bounds/ratio at 0/90/180/270; source-rectangle mapping per rotation; mirror transforms; preview/export source-rect parity; drag in oriented space.
- Browser check: controls disabled before a photo; rotate and mirror change preview and STL output; aspect lock links both dimensions and stops when unchecked; recipe round trip; reset; 390 px layout.
- Existing `npm test`, browser smoke, builds, `check:preview` and `check:resolution` remain green.

## Rollback

Revert the commit. Rotate/mirror and the aspect lock are additive; old recipes remain valid.
