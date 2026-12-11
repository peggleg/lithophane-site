# Lithophane Crop Controls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 90° rotation, horizontal/vertical mirror and a width:height lock to the lithophane photo controls without changing neutral outputs.

**Architecture:** `src/image-processing.js` already provides the one crop layout and draw path shared by the preview and export worker. Rotation makes that path layout against swapped image dimensions and map the oriented source rectangle back to the source image; mirror is a canvas scale in the same draw. `src/main.js` owns the controls, aspect lock, recipe fields and guide copy.

**Tech Stack:** Vanilla ES modules, canvas 2D, existing Node test runner and Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-lithophane-crop-controls-design.md`

## Global Constraints

- Single-panel lithophane mode only; the lantern studio stays unchanged.
- Defaults are rotation 0°, no mirror, lock off; neutral output must stay byte-identical.
- Old version-1 recipes without the new fields must load neutral, not inherit the previous photo state.
- No photo content leaves the browser and no print-profile or export-format change.
- Rotation/mirror values are stored in recipes; the aspect lock is UI-only.
- The page must fit 390 px without horizontal overflow.

## Review Focus

- Rotated and mirrored export must match the preview at 0/90/180/270 and both mirrors; the image-layer test pins source-rectangle and transform parity.
- Old recipes must not inherit a previous rotation/mirror; Task 2 pins defaults in `applyRecipe` and the browser check.
- Aspect lock must not silently export an invalid panel; existing `checkPanel()` validation remains the gate and the browser check covers an out-of-range derived size.
- Whole-photo fit after rotation must keep the complete photo and margins; Task 1 covers contain mode at 90°.
- Drag and pan must stay screen-relative after rotation; Task 1 covers oriented drag and the browser check previews it.

---

### Task 1: Rotation and mirror in the shared image layer

**Files:**
- Modify: `src/image-processing.js`
- Test: `test/crop.test.js`

**Interfaces:**
- Produces: `orientedSize(width, height, rotation = 0) -> {width, height}`.
- `photoLayout(imageWidth, imageHeight, ratio, {rotation, crop, panx, pany, zoom})` keeps its current return shape; rotation is optional and defaults to 0.
- `drawPhoto(context, image, width, height, ratio, adjustments)` applies `adjustments.rotation`, `adjustments.mirrorX` and `adjustments.mirrorY`.
- `dragCrop(start, deltaX, deltaY)` is unchanged; callers pass the oriented image dimensions.

- [ ] **Step 1: Write the failing tests**

Update the existing `test/crop.test.js` import to include `orientedSize`, then add:

```js
function recorder(){
 const calls=[],transforms=[];
 return {calls,transforms,
  fillRect(){},save(){},restore(){},
  translate(...args){transforms.push(['translate',...args]);},
  rotate(...args){transforms.push(['rotate',...args]);},
  scale(...args){transforms.push(['scale',...args]);},
  drawImage(...args){calls.push(args);},
 };
}

test('rotation swaps oriented dimensions and fills without blank edges',()=>{
 assert.deepEqual(orientedSize(1200,1000,0),{width:1200,height:1000});
 assert.deepEqual(orientedSize(1200,1000,90),{width:1000,height:1200});
 assert.deepEqual(orientedSize(1200,1000,180),{width:1200,height:1000});
 assert.deepEqual(orientedSize(1200,1000,270),{width:1000,height:1200});
 for(const rotation of [0,90,180,270])for(const zoom of [100,200])for(const panx of [0,50,100])for(const pany of [0,50,100]){
  const r=photoLayout(1200,1000,1.2,{rotation,zoom,panx,pany}),o=orientedSize(1200,1000,rotation);
  assert.ok(r.sx>=0&&r.sy>=0&&r.sx+r.sw<=o.width+1e-8&&r.sy+r.sh<=o.height+1e-8);
  assert.ok(Math.abs(r.sw/r.sh-1.2)<1e-8);
 }
});

test('contain mode keeps the whole rotated photo and its margins',()=>{
 const r=photoLayout(1000,1000,1.2,{rotation:90,crop:'contain'});
 assert.ok(Math.abs(r.dw-5/6)<1e-8);assert.equal(r.dh,1);
 assert.ok(Math.abs(r.dx-1/12)<1e-8);assert.equal(r.dy,0);
});

test('rotation maps the oriented crop back to the source image',()=>{
 const image={width:1000,height:1200};
 const ctx=recorder();
 drawPhoto(ctx,image,600,500,1.2,{rotation:90});
 assert.deepEqual(ctx.calls[0].slice(0,4),[0,0,1000,1200]);
 assert.deepEqual(ctx.calls[0].slice(4),[-250,-300,500,600]);
 assert.deepEqual(ctx.transforms.find(t=>t[0]==='rotate'),['rotate',Math.PI/2]);
});

test('mirroring happens in screen space for both axes',()=>{
 const ctx=recorder();
 drawPhoto(ctx,{width:1200,height:1000},600,500,1.2,{mirrorX:true,mirrorY:true});
 assert.deepEqual(ctx.transforms.filter(t=>t[0]==='scale'),[['scale',-1,-1]]);
});

test('preview and export use the same rotated source crop',()=>{
 const a=recorder(),b=recorder(),image={width:1000,height:1200},adjustments={rotation:90,zoom:200,panx:25,pany:75};
 drawPhoto(a,image,720,600,1.2,adjustments);
 drawPhoto(b,image,601,501,1.2,adjustments);
 assert.deepEqual(a.calls[0].slice(0,4),b.calls[0].slice(0,4));
});

test('drag uses the oriented image axes after rotation',()=>{
 const layout=photoLayout(1200,1000,1.2,{rotation:90,zoom:200});
 const moved=dragCrop({panx:50,pany:50,width:600,height:500,imageWidth:1000,imageHeight:1200,sw:layout.sw,sh:layout.sh},100,0);
 assert.ok(moved.panx<50);
 assert.equal(moved.pany,50);
});
```

Update the existing preview/export test's expected destination rectangles only if the implementer keeps the neutral fast path; with it, those assertions stay unchanged.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test test/crop.test.js`
Expected: FAIL because `orientedSize` is not exported and `drawPhoto` ignores rotation/mirror.

- [ ] **Step 3: Implement in `src/image-processing.js`**

- `orientedSize` swaps width and height for 90/270 after normalising the angle modulo 360.
- `photoLayout` uses the oriented dimensions and keeps the same panel `ratio`; the oriented crop therefore has the panel aspect and maps back to a source crop with the reciprocal aspect. Keep the current return fields. Contain mode fits the oriented image into the panel with the same ratio.
- `drawPhoto` keeps the existing direct draw path when rotation is 0 and no mirror is set, so neutral output is unchanged. Otherwise it maps the oriented source rectangle to the source image with these formulas (`W`/`H` are source width/height):

```js
// 90:  {x: sy, y: H-sx-sw, w: sh, h: sw}
// 180: {x: W-sx-sw, y: H-sy-sh, w: sw, h: sh}
// 270: {x: W-sy-sh, y: sx, w: sh, h: sw}
// 0:   {x: sx, y: sy, w: sw, h: sh}
```

- For the transformed path, centre the destination rectangle, scale by `(-1, -1)` for the selected mirror axes, rotate by the angle, and draw the source crop into the swapped destination dimensions. `drawPhoto` still returns the layout object.
- `photoLayout` must include `rotation` in its options without treating it as a pan/zoom value.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test test/crop.test.js`
Expected: PASS, including the existing neutral-output tests.

- [ ] **Step 5: Commit**

```bash
git add src/image-processing.js test/crop.test.js
git commit -m "feat: rotate and mirror lithophane crops"
```

---

### Task 2: Controls, aspect lock, recipe and guide

**Files:**
- Modify: `src/main.js`
- Modify: `lithophane/index.html`
- Create: `scripts/check-crop-controls-browser.mjs`
- Modify: `package.json`
- Test: `scripts/check-crop-controls-browser.mjs`

**Interfaces:**
- Consumes: `orientedSize`, `photoLayout`, `drawPhoto`.
- Produces: `#rotate-left`, `#rotate-right`, `#rotation` (hidden value), `#rotation-value`, `#mirror-x`, `#mirror-y`, `#lock-aspect`; recipe fields `rotation`, `mirror-x`, `mirror-y`.

- [ ] **Step 1: Write the failing browser check**

`scripts/check-crop-controls-browser.mjs`:

- Launch Chromium with the standard preview URL and disable `showSaveFilePicker`.
- Create a 120 × 80 four-quadrant PNG with `sharp` raw input so rotation and mirror visibly change tones.
- Before upload, assert the rotate buttons and both mirror checkboxes are disabled and `#lock-aspect` is enabled.
- Upload the photo, set 60 × 40 mm and 1 mm spacing, and wait for `#stl`.
- Capture `#preview` data URL before and after `#rotate-right`; assert the rotation value is `90` and the image changed.
- Download the STL before and after rotation and assert the bytes differ; repeat for `#mirror-x`. Use a small helper that waits for the download, fills `#save-name`, and clicks `#save-dialog button[value="save"]` (uploaded photos use the fallback save dialog).
- After setting rotation 90 and horizontal mirror, download `#summary` and assert the text contains `rotation 90°` and `mirror horizontal`.
- Set 60 × 40, check `#lock-aspect`, fill width `90`, assert height `60`; fill height `30`, assert width `45`; uncheck, fill width `70`, assert height stays `30`.
- With a portrait ratio 105 × 148, lock and set width to `170`; assert `#stl` is disabled and `#feedback` reports the panel limit.
- Restore a valid 60 × 40 panel, set rotation 90 and horizontal mirror, and save a recipe; assert `settings.rotation === '90'`, `settings['mirror-x'] === true`, and that the lock is absent from the recipe.
- Click `#reset-crop`; assert rotation `0`, both mirrors false and zoom `100`.
- Set a 390 px viewport and assert `scrollWidth <= innerWidth`, all new controls are visible and no page errors were recorded.
- Print one line confirming the checks passed.

Add `scripts/check-crop-controls-browser.mjs` to `test:browser:smoke` after the settings-recipe check.

- [ ] **Step 2: Run the check to verify it fails**

Run: `npm run build:preview`, start `npm run preview:pages` on port 4175, then `node scripts/check-crop-controls-browser.mjs`.
Expected: FAIL because `#rotate-left` does not exist.

- [ ] **Step 3: Implement the HTML controls**

In `lithophane/index.html`, inside the Photo adjustments fieldset after the zoom buttons:

- A `.zoom-buttons` group with `#rotate-left` and `#rotate-right`, both disabled by default.
- `<output id="rotation-value" for="rotation">0°</output>`.
- `<input id="rotation" type="hidden" value="0">`.
- Two `.check` labels with `#mirror-x` and `#mirror-y` checkboxes, disabled by default.
- A `.check` label with `#lock-aspect` beside the Width/Height row.

- [ ] **Step 4: Implement the page behaviour**

In `src/main.js`:

- Add `rotation`, `mirror-x`, `mirror-y` and `lock-aspect` to `fields`; exclude `lock-aspect` from `recipeFields`.
- `adjustments()` returns `rotation`, `mirrorX`, `mirrorY`.
- `resetCrop()` sets rotation `0`, both mirrors false, zoom `100`, pan `50`, and clears the aspect lock.
- `cropControls()` disables/enables the rotation and mirror controls with the photo and updates `#rotation-value`.
- A `rotateBy(delta)` helper updates `#rotation`, cancels any export and re-renders; wire both buttons to it.
- The pointer-down drag start uses `orientedSize(image.width, image.height, n('rotation'))` for `imageWidth`/`imageHeight`.
- `applyRecipe()` resets `rotation`, `mirror-x` and `mirror-y` to neutral when the recipe omits them, and clears the aspect lock.
- Aspect lock: capture `aspectRatio = width / height` when checked; on Width input derive Height, on Height input derive Width, rounded to 0.1 mm; ignore non-finite values; clear the lock on presets, orientation changes, recipe load, new photos and Reset.
- The page Reset also sets rotation `0`, mirrors false and lock false.
- `printSummary()` adds `rotation N°` and `mirror none/horizontal/vertical/both`.
- Add a `CHANGELOG.md` line and update the browser smoke list in `package.json`.

- [ ] **Step 5: Run the browser check and the full verification**

Run: `node scripts/check-crop-controls-browser.mjs`
Expected: PASS for rotation, mirror, aspect lock, recipe, reset and 390 px layout.

Then run:

```sh
npm test
npm run build
npm run check:preview
npm run check:resolution
npm run test:browser:smoke
```

Expected: all green, with the new browser check included in the smoke count.

- [ ] **Step 6: Commit**

```bash
git add src/main.js lithophane/index.html scripts/check-crop-controls-browser.mjs package.json CHANGELOG.md
git commit -m "feat: add lithophane rotation, mirror and aspect lock"
```

---

### Task 3: Current suite counts

**Files:**
- Modify: `README.md`
- Modify: `QUALITY_VALIDATION.md`

- [ ] **Step 1: Read the actual totals**

Run `npm test` and count the smoke scripts in `package.json`; use those exact numbers.

- [ ] **Step 2: Update the counts**

Update the Node, smoke and full-browser counts in `README.md` and `QUALITY_VALIDATION.md`. Do not change historical checkpoint numbers.

- [ ] **Step 3: Commit**

```bash
git add README.md QUALITY_VALIDATION.md
git commit -m "docs: refresh suite counts"
```

---

## Self-Review

- **Spec coverage:** rotation, mirror, aspect lock, recipe persistence, guide, reset, new-photo behaviour, lantern neutrality and tests are owned by Tasks 1–3.
- **Step scan:** each implementation step names the file, signature or exact behaviour; tests carry the exact assertions and commands.
- **Type consistency:** `orientedSize` returns `{width,height}`; `photoLayout` keeps its return shape; `drawPhoto` reads `mirrorX`/`mirrorY`; `main.js` passes oriented dimensions to `dragCrop`.
- **Review Focus:** export/preview parity, old-recipe neutrality, invalid aspect sizes, contain rotation and drag are each pinned in Task 1 or Task 2.
- **Proportion:** three tasks; the image-layer task carries the maths, the page task carries controls and integration, the docs task only refreshes counts.
