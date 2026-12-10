# Lithophane Calibration Pack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a locally generated calibration ZIP with a light/thickness ladder, a clearance plate/tab and a print guide.

**Architecture:** `src/calibration.js` builds the panel with `makePanel` and the clearance parts with Manifold, then ZIPs three STLs, a guide and the lithophane print-settings sidecar. A worker runs it off the main thread; the lithophane page exposes one button in the export row.

**Tech Stack:** Vanilla ES modules, manifold-3d, existing `zipParts`, `stlBytes`, `makePanel`, `profileSidecar`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-calibration-pack-design.md`

## Global Constraints

- `/lithophane/` only; no photo or model required.
- Pack fits both A1 mini and 256 mm printers.
- Three parts: 120 × 80 light ladder (0.8–3.0 mm, 8 bands), 100 × 60 × 6 clearance plate (six 3.0–3.5 mm slots), 30 × 10 × 3.0 tab.
- ZIP contains exactly the three STLs, `CALIBRATION-GUIDE.txt` and `PRINT-SETTINGS.json`.
- No 3MF claim; STL millimetres.
- Do not change existing export, photo or recipe behaviour.

## Review Focus

- **Dimensions:** every part fits the selected printer and the slot widths/band thicknesses match the guide.
- **Closure:** all three meshes are closed and nonzero-volume.
- **No-photo flow:** the button works before a photo is chosen.
- **Cancel/concurrency:** starting or cancelling stops the calibration worker cleanly.
- **Guide truth:** band/slot tables match the geometry; no load or thermal claims.

---

### Task 1: Calibration geometry, guide and ZIP

**Files:**
- Create: `src/calibration.js`
- Create: `test/calibration-pack.test.js`
- Test: `test/calibration-pack.test.js`

**Interfaces:**
- Consumes: `makePanel`, `stlBytes` from `geometry.js`; `zipParts`, `strToU8` from `zip.js`; `profileSidecar` from `print-profile.js`; `assertPartsFit` from `printer-settings.js`.
- Produces:
  - `CALIBRATION_BANDS` (tone/thickness rows) and `CALIBRATION_SLOTS` (widths).
  - `calibrationParts(module, printer) -> {parts, guide}` with `parts: [{name, mesh}]`.
  - `buildCalibration(module, printer) -> Uint8Array[]` ZIP chunks.

- [ ] **Step 1: Write the failing Node test**

Create `test/calibration-pack.test.js` using the existing Manifold test pattern. Assert:

```js
const {parts, guide} = calibrationParts(module, 'a1-mini');
assert.deepEqual(parts.map(p => p.name), ['light-ladder', 'clearance-ladder', 'clearance-tab']);
const bounds = name => { ... mesh bounds ... };
assert.deepEqual(bounds('light-ladder'), [120, 80]);
assert.deepEqual(bounds('clearance-ladder'), [100, 60]);
assert.deepEqual(bounds('clearance-tab'), [30, 10]);
assert.equal(guide.match(/3\.0 mm/g).length >= 1, true);
assert.equal(guide.includes('3.5 mm'), true);
assert.equal(guide.includes('0.80 mm'), true);
assert.equal(guide.includes('3.00 mm'), true);
```

Use a small closed-mesh check for each part and assert `buildCalibration(module, 'a1-mini')` unzips to exactly `light-ladder.stl`, `clearance-ladder.stl`, `clearance-tab.stl`, `CALIBRATION-GUIDE.txt`, `PRINT-SETTINGS.json`. Repeat the printer-fit assertion for `256`.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test test/calibration-pack.test.js`
Expected: FAIL because `src/calibration.js` does not exist.

- [ ] **Step 3: Implement `src/calibration.js`**

- `CALIBRATION_BANDS = [{tone:0, thickness:'3.00'}, {tone:36,...}, ...]` for 0/36/73/109/146/182/219/255 using `3 - tone/255*2.2`.
- `CALIBRATION_SLOTS = ['3.0','3.1','3.2','3.3','3.4','3.5']`.
- `lightLadder()` calls `makePanel({width:120,height:80,min:.8,max:3,cols:121,rows:2,tones,printer})`, with 1 mm columns and eight 15 mm tone bands.
- `clearanceLadder(module)` uses `C.square([100,60],true).extrude(6)` minus six `C.square([width,15],true).extrude(8).translate([x,-22.5,-1])` slots at x `-35,-21,-7,7,21,35`.
- `clearanceTab(module)` is `C.square([30,10],true).extrude(3)`.
- Convert Manifold meshes to `{vertices: Float32Array, faces: Uint32Array}` using `getMesh()` and `numProp`.
- `assertPartsFit(parts, printer)`.
- `calibrationGuide(printer)` includes the eight band rows, six slot rows, “not a frame specification or load rating”, and `printerSizeText(printer)`.
- `buildCalibration` returns `zipParts` with the three STLs, guide and `profileSidecar('lithophane', printer)`.

- [ ] **Step 4: Run the Node test**

Run: `node --test test/calibration-pack.test.js`
Expected: PASS for both printers and exact ZIP entries.

- [ ] **Step 5: Commit**

```bash
git add src/calibration.js test/calibration-pack.test.js
git commit -m "feat: generate lithophane calibration pack"
```

---

### Task 2: Worker, button, browser check and smoke

**Files:**
- Create: `src/calibration-worker.js`
- Modify: `lithophane/index.html`
- Modify: `src/main.js`
- Create: `scripts/check-calibration-browser.mjs`
- Modify: `package.json`
- Modify: `CHANGELOG.md`
- Test: `scripts/check-calibration-browser.mjs`

**Interfaces:**
- Consumes: `buildCalibration(module, printer)` from Task 1.
- Produces: `#calibration` button; worker downloads `lithophane-calibration-<printer>.zip`.

- [ ] **Step 1: Write the failing browser check**

`scripts/check-calibration-browser.mjs` loads `/lithophane/` with no photo, clicks `#calibration`, waits for the ZIP download, asserts the filename and the five entries, then selects `256`, repeats, and checks the button at 390 px. Use a small local ZIP entry reader like `test/clicker.test.js`.

- [ ] **Step 2: Run it to verify it fails**

Run: `node scripts/check-calibration-browser.mjs`
Expected: FAIL because `#calibration` does not exist.

- [ ] **Step 3: Implement the worker and UI**

- `calibration-worker.js`: initialize Manifold with `wasmUrl`, call `buildCalibration(module, data.printer)`, post `{chunks}` with transferables, or `{error}`.
- Add `<button id="calibration" class="quiet">Calibration pack</button>` in the export row after the print-summary button in `lithophane/index.html`, so it is visible without a photo.
- In `main.js`:
  - track a calibration worker separately;
  - `startCalibration()` cancels exports/calibration, disables `#calibration`, shows Cancel, starts the worker, downloads `lithophane-calibration-${printerPicker.get()}.zip`, restores the button and reports status;
  - `stopCalibration(report)` terminates and restores;
  - `cancelExport()` also stops calibration; pagehide stops it.
- Add `check-calibration-browser.mjs` to `test:browser:smoke` and a changelog line.

- [ ] **Step 4: Run the browser check**

Run: `node scripts/check-calibration-browser.mjs`
Expected: PASS for both printers, exact ZIP entries, no page errors and 390 px layout.

- [ ] **Step 5: Commit**

```bash
git add src/calibration-worker.js lithophane/index.html src/main.js scripts/check-calibration-browser.mjs package.json CHANGELOG.md
git commit -m "feat: add calibration pack download"
```

---

## Self-Review

- **Spec coverage:** both ladders, tab, guide, both printers, no-photo flow, cancel, ZIP entries and tests are owned.
- **Step scan:** each task has a failing test, implementation, passing run and commit; no TBDs.
- **Type consistency:** `calibrationParts` and `buildCalibration` share the mesh/parts shape; the worker consumes `buildCalibration`.
- **Review Focus:** dimensions, closure, no-photo, cancel and guide truth are pinned by Tasks 1–2.
- **Proportion:** two tasks, one geometry module, one worker, one button and one browser check.
