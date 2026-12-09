# Lithophane Settings Recipe Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Save and load the `/lithophane/` panel, printer and photo-adjustment settings as a local JSON recipe.

**Architecture:** A small shared shell owns the recipe fieldset, JSON schema, download and file-read validation. `src/main.js` supplies the allowed field IDs and applies a validated recipe directly to the controls, then calls the existing `layoutMode()` and `render()` once so the frame/dimension handlers cannot reset the recipe.

**Tech Stack:** Vanilla ES modules, Playwright browser regression, existing lithophane styles.

**Spec:** `docs/superpowers/specs/2026-12-09-lithophane-settings-recipe-design.md`

## Global Constraints

- Only `/lithophane/`; do not add the recipe UI to other pages.
- Recipe files are at most **64 KiB**, JSON only, version **1**, page **`lithophane`**.
- No photo, file input, `overlay`, model or generated file may appear in a recipe.
- No network request, account or storage; all work stays in the page.
- Unknown keys are ignored; a recipe with no known keys is rejected.
- Do not change the existing generator, export or photo behaviour.

## Review Focus

- **Frame/dimension ordering:** importing a `custom` frame with 120 × 100 mm must not be reset to postcard defaults by `frame.onchange` or the width/height handlers.
- **Partial application:** a wrong-page, malformed, oversized or invalid-select recipe must leave every control unchanged.
- **Privacy:** the saved JSON must not contain `photo`, `overlay`, file values or generated content.
- **Printer change:** importing a 256 mm recipe must update the width/height maxima before applying dimensions.
- **Mobile:** the recipe buttons and status must stay inside a 390 px viewport without horizontal overflow.

Each focus has an assertion in Task 2 or Task 3.

---

### Task 1: Recipe shell and save

**Files:**
- Create: `src/settings-recipe.js`
- Modify: `src/main.js`
- Modify: `src/style.css`
- Create: `scripts/check-settings-recipe-browser.mjs`
- Modify: `package.json` (smoke list)
- Test: `scripts/check-settings-recipe-browser.mjs`

**Interfaces:**
- Consumes: the existing `#studio .controls` DOM.
- Produces: `mountSettingsRecipe({page, fields, collect})` returning the inserted fieldset. Save builds `{format:'design-studio-recipe', version:1, page, createdAt, settings:collect()}` and downloads `<page>-settings-YYYY-MM-DD.json`.

- [x] **Step 1: Write the failing save test**

Create `scripts/check-settings-recipe-browser.mjs` with a Playwright launch matching the other checks and this first test:

```js
await page.goto('http://localhost:4175/lithophane/');
assert.equal(await page.locator('#recipe-save').isVisible(), true);
await page.selectOption('#printer-size', '256');
await page.fill('#width', '120');
await page.fill('#height', '100');
await page.selectOption('#detail', '0.1');
await page.check('#invert');
const pending = page.waitForEvent('download');
await page.click('#recipe-save');
const download = await pending;
assert.match(download.suggestedFilename(), /^lithophane-settings-\d{4}-\d{2}-\d{2}\.json$/);
const recipe = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
assert.equal(recipe.format, 'design-studio-recipe');
assert.equal(recipe.version, 1);
assert.equal(recipe.page, 'lithophane');
assert.equal(recipe.settings['printer-size'], '256');
assert.equal(recipe.settings.width, '120');
assert.equal(recipe.settings.invert, true);
assert.ok(!('photo' in recipe.settings));
assert.ok(!('overlay' in recipe.settings));
```

- [x] **Step 2: Run it to verify it fails**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: FAIL because `#recipe-save` does not exist.

- [x] **Step 3: Implement the shell and save path**

In `src/settings-recipe.js`:

- Find `#studio .controls`; return `null` if absent.
- Append a `fieldset` with legend `Settings recipe`, the caption `Save the printer, panel and photo-adjustment settings. Photos and generated files are not included.`, buttons `#recipe-save` and `#recipe-load`, hidden `#recipe-file` (`type=file`, `accept="application/json,.json"`), and `#recipe-status` (`role="status"`).
- `save()` calls `collect()`, builds the recipe, downloads pretty JSON with `application/json`, and sets `#recipe-status` to `Saved lithophane settings. Photos and generated files are not included.`

In `src/main.js`:

- Add `const recipeFields=['printer-size','frame',...fields.filter(id=>id!=='overlay')];`.
- Call `mountSettingsRecipe` before the final `render()`, with `page:'lithophane'`, `fields:recipeFields`, and a `collect()` that returns `printer-size`, `frame`, and each recipe field as `{value}` or `{checked}` for checkboxes.

In `src/style.css` add:

```css
.recipe-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
```

Add `scripts/check-settings-recipe-browser.mjs` to `test:browser:smoke` after the stale-export check.

- [x] **Step 4: Run the save test**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: PASS with the downloaded recipe assertions.

- [x] **Step 5: Commit**

```bash
git add src/settings-recipe.js src/main.js src/style.css scripts/check-settings-recipe-browser.mjs package.json
git commit -m "feat: add lithophane settings recipe export"
```

---

### Task 2: Load, validate and apply

**Files:**
- Modify: `src/settings-recipe.js`
- Modify: `src/main.js`
- Modify: `scripts/check-settings-recipe-browser.mjs`

**Interfaces:**
- Consumes: `mountSettingsRecipe` from Task 1.
- Produces: `apply(settings)` supplied by `main.js`; it returns a status string or throws `Error` with user-facing text. The shell reads at most 64 KiB and validates before calling `apply`.

- [x] **Step 1: Extend the test with load and rejection cases**

After the save assertions:

```js
await page.reload();
await page.setInputFiles('#recipe-file', await download.path());
await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded'));
assert.equal(await page.inputValue('#printer-size'), '256');
assert.equal(await page.inputValue('#width'), '120');
assert.equal(await page.inputValue('#height'), '100');
assert.equal(await page.inputValue('#frame'), 'custom');
assert.equal(await page.inputValue('#detail'), '0.1');
assert.equal(await page.locator('#invert').isChecked(), true);
```

Add a wrong-page recipe, an invalid-select recipe, malformed JSON and a 65 KiB file, each loaded with `setInputFiles`; assert the status contains `lithophane`, `frame`, `JSON` and `64 KiB` respectively, and that `#width` remains `120`.

- [x] **Step 2: Run it to verify it fails**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: FAIL at the first load assertion because `#recipe-load` is not wired.

- [x] **Step 3: Implement load validation and the lithophane apply**

In `src/settings-recipe.js`:

- `#recipe-load` clicks `#recipe-file`; `change` reads `file.size` and `file.text()`.
- Reject over **64 KiB** with `Recipe files must be 64 KiB or smaller.`
- Reject non-objects, wrong `format`, unsupported version, wrong `page` with `This recipe is for <page>, not lithophane.`
- For each field in `fields`, if present:
  - select: reject values not in `options`;
  - checkbox: reject non-boolean;
  - number: reject non-finite or outside the element's `min`/`max`;
  - otherwise require a string.
- Reject if zero known fields; ignore unknown keys.
- Call `apply(settings)` and show its returned status; on error show `Could not load recipe: <message>`.
- Reset `#recipe-file.value=''` after each attempt.

In `src/main.js`, supply `apply(settings)`:

- `cancelExport(false)`.
- Set `#printer-size` and dispatch `input` so the picker updates maxima and lantern printer.
- Set `#frame` without dispatching `change`.
- Set every other recipe field without dispatching `input`/`change`.
- Call `layoutMode(); render();`.
- Return `Settings loaded. Photos and generated files are not included.` or, when `frame==='lantern'`, `Settings loaded. Lantern photos are not included.`

- [x] **Step 4: Run the load test**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: PASS, including the wrong-page, invalid-select, malformed and oversized rejections.

- [x] **Step 5: Commit**

```bash
git add src/settings-recipe.js src/main.js scripts/check-settings-recipe-browser.mjs
git commit -m "feat: load and validate lithophane settings recipes"
```

---

### Task 3: Mobile layout, smoke coverage and changelog

**Files:**
- Modify: `scripts/check-settings-recipe-browser.mjs`
- Modify: `CHANGELOG.md`
- Test: `scripts/check-settings-recipe-browser.mjs`

**Interfaces:**
- Consumes: the completed recipe UI and validation from Tasks 1–2.
- Produces: mobile and error-free coverage, plus a changelog entry.

- [x] **Step 1: Add the mobile assertion**

At the end of the browser script:

```js
await page.setViewportSize({width: 390, height: 850});
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
assert.equal(await page.locator('#recipe-save').isVisible(), true);
assert.equal(await page.locator('#recipe-load').isVisible(), true);
assert.deepEqual(errors, []);
```

- [x] **Step 2: Run the full script**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: PASS with no page errors and no horizontal overflow.

- [x] **Step 3: Add the changelog entry**

Under `## 2026-12-09` in `CHANGELOG.md`, add:

```md
- Added local JSON settings recipes for the lithophane studio: printer, frame, panel, crop and tone settings, with validation and no photo/model content.
```

- [x] **Step 4: Run the relevant checks**

Run:
```sh
node scripts/check-settings-recipe-browser.mjs
node scripts/check-navigation-browser.mjs
node scripts/check-webgl-fallback-browser.mjs
node scripts/check-stale-export-browser.mjs
```
Expected: all pass. The recipe check is already in `test:browser:smoke`, so CI runs it with the full smoke suite.

- [x] **Step 5: Commit**

```bash
git add scripts/check-settings-recipe-browser.mjs CHANGELOG.md
git commit -m "test: cover lithophane recipe mobile and smoke paths"
```

---

## Self-Review

- **Spec coverage:** recipe format, shell, lithophane fields, apply ordering, validation, privacy, tests and mobile are each owned by a task.
- **Step scan:** each task has a failing test, implementation, passing run and commit; no TBDs.
- **Type consistency:** `mountSettingsRecipe({page, fields, collect})` in Task 1 gains `apply` in Task 2; both use the same settings object shape.
- **Review Focus:** frame ordering, partial apply, privacy, printer maxima and mobile are pinned in Tasks 1–3.
- **Proportion:** three tasks, one new module, one page adapter and one browser check.
