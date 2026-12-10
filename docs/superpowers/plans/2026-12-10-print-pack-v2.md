# Lithophane Print Pack v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a versioned print pack containing the lithophane STL, 3MF, guide, recipe, metadata and licence.

**Architecture:** `src/print-pack.js` owns metadata, licence and ZIP assembly; `export-worker.js` gains a `pack` format that samples the image once, builds one mesh, and reuses the existing STL/3MF writers. The lithophane page adds one `Print pack` button using the existing export/cancel path.

**Tech Stack:** Vanilla ES modules, existing `makePanel`/`stlBytes`/`threeMfParts`/`zipParts`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-print-pack-v2-design.md`

## Global Constraints

- `/lithophane/` single-panel mode only; requires a loaded photo.
- Pack version **2**; six entries exactly:
  `lithophane-panel.stl`, `lithophane-panel.3mf`, `PRINT-GUIDE.txt`, `SETTINGS-RECIPE.json`, `PRINT-PACK.json`, `LICENCE.txt`.
- No frame model or compatibility claim; link to the separate MakerWorld downloads.
- No photo embedded.
- 3MF is the existing complete lithophane project, not a new profile.
- Do not change individual STL/3MF/summary/recipe/calibration behaviour.

## Review Focus

- **Consistency:** pack STL and 3MF contain the same panel as the individual downloads.
- **No photo leak:** only the bitmap used for sampling is passed; no photo/name in the ZIP.
- **Cancellation:** Cancel during a pack build produces no download and restores the button.
- **Metadata truth:** printer, frame, panel and file list match the generated files.
- **Guide:** the pack guide is the existing summary, not a conflicting second copy.

---

### Task 1: Print-pack metadata, licence and ZIP

**Files:**
- Create: `src/print-pack.js`
- Create: `test/print-pack.test.js`
- Test: `test/print-pack.test.js`

**Interfaces:**
- Consumes: `stlBytes`, `threeMfParts` from `geometry.js`; `zipParts`, `strToU8` from `zip.js`.
- Produces:
  - `printPackMetadata({panel, printer, frame, frameUrl, createdAt}) -> object`
  - `printPackLicence() -> string`
  - `printPackFiles({mesh, printer, guide, recipe, metadata, licence}) -> Uint8Array[]`

- [ ] **Step 1: Write the failing Node test**

Create `test/print-pack.test.js`:

```js
const mesh = makePanel({width:20,height:20,min:1,max:1,cols:2,rows:2,tones:new Float32Array(4),printer:'a1-mini'});
const metadata = printPackMetadata({panel:{width:20,height:20,min:1,max:1,detail:0.2},printer:'a1-mini',frame:'postcard',frameUrl:'https://makerworld.com/en/@peggleg',createdAt:'2026-12-10T00:00:00.000Z'});
assert.equal(metadata.packVersion, 2);
assert.equal(metadata.frame, 'postcard');
assert.deepEqual(metadata.files, ['lithophane-panel.stl','lithophane-panel.3mf','PRINT-GUIDE.txt','SETTINGS-RECIPE.json','LICENCE.txt']);
const files = unzip(printPackFiles({mesh,printer:'a1-mini',guide:'GUIDE',recipe:'{"format":"design-studio-recipe"}',metadata,licence:printPackLicence()}));
assert.deepEqual(Object.keys(files).sort(), ['LICENCE.txt','PRINT-GUIDE.txt','PRINT-PACK.json','SETTINGS-RECIPE.json','lithophane-panel.3mf','lithophane-panel.stl']);
assert.match(new TextDecoder().decode(files['LICENCE.txt']), /separate MakerWorld/);
```

Use the same local stored-ZIP reader as `test/clicker.test.js`.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test test/print-pack.test.js`
Expected: FAIL because `src/print-pack.js` does not exist.

- [ ] **Step 3: Implement `src/print-pack.js`**

- `printPackMetadata` returns pack name, version 2, generator, createdAt, printer, frame, frameUrl, panel `{width,height,min,max,detail}`, and the exact file list.
- `printPackLicence` states: panel generated locally from the visitor's photo; photo not included; frame models are separate MakerWorld downloads and their licences apply; repository licence applies to the code/artwork.
- `printPackFiles` returns `zipParts` with `stlBytes(mesh)`, `threeMfParts(mesh, undefined, printer)`, `strToU8(guide)`, `strToU8(recipe)`, `strToU8(JSON.stringify(metadata,null,2))`, `strToU8(licence)`.

- [ ] **Step 4: Run the Node test**

Run: `node --test test/print-pack.test.js`
Expected: PASS with the exact six entries and metadata/licence checks.

- [ ] **Step 5: Commit**

```bash
git add src/print-pack.js test/print-pack.test.js
git commit -m "feat: build lithophane print pack archive"
```

---

### Task 2: Worker pack format, button, browser check and smoke

**Files:**
- Modify: `src/export-worker.js`
- Modify: `src/main.js`
- Modify: `lithophane/index.html`
- Create: `scripts/check-print-pack-browser.mjs`
- Modify: `package.json`
- Modify: `CHANGELOG.md`
- Test: `scripts/check-print-pack-browser.mjs`

**Interfaces:**
- Consumes: `printPackFiles` from Task 1.
- Produces: `#print-pack` button; `startExport('pack')`; ZIP download named `<photo>-<width>x<height>x<max>mm.zip`.

- [ ] **Step 1: Write the failing browser check**

`scripts/check-print-pack-browser.mjs` loads `/lithophane/`, sets an 8 × 8 test PNG, sets width 60, height 40, detail 0.5, waits for `#stl`, clicks `#print-pack`, downloads the ZIP, and asserts the six entries, `PRINT-PACK.json` values, recipe/guide, and the 390 px layout. Repeat for `256`. Add a delayed-workercancel case if practical.

- [ ] **Step 2: Run it to verify it fails**

Run: `node scripts/check-print-pack-browser.mjs`
Expected: FAIL because `#print-pack` does not exist.

- [ ] **Step 3: Implement the worker and UI**

- `export-worker.js`: accept `format:'pack'`; use the 3MF budget, sample/build one mesh, and return `printPackFiles(...)` as an `application/zip` blob. Accept `guide`, `recipe`, `metadata`, `licence` in the message.
- `main.js`: add `#print-pack` to `controlsEnabled`; map `pack` to the 3MF budget and `zip` save format; build the guide from the existing summary text, the recipe from `collectRecipe`, metadata from `printPackMetadata`, and licence from `printPackLicence`; pass them to the worker; use the existing save/download/progress/cancel path.
- `lithophane/index.html`: add `<button id="print-pack" class="quiet" disabled>Print pack</button>` in the export row.
- Add the browser check to `test:browser:smoke` and a changelog line.

- [ ] **Step 4: Run the browser check**

Run: `node scripts/check-print-pack-browser.mjs`
Expected: PASS for both printers with exact entries, no page errors, and 390 px layout.

- [ ] **Step 5: Commit**

```bash
git add src/export-worker.js src/main.js lithophane/index.html scripts/check-print-pack-browser.mjs package.json CHANGELOG.md
git commit -m "feat: add lithophane print pack download"
```

---

## Self-Review

- **Spec coverage:** six entries, metadata/licence, frame link, guide/recipe, both printers, cancel and UI are owned.
- **Step scan:** each task has a failing test, implementation, passing run and commit.
- **Type consistency:** `printPackFiles` consumes the mesh and shared printer; `startExport` passes the same pack fields the worker reads.
- **Review Focus:** STL/3MF consistency, no photo leak, cancellation, metadata truth and guide reuse are pinned by Tasks 1–2.
- **Proportion:** two tasks, one pure module, one worker branch, one button and one browser check.
