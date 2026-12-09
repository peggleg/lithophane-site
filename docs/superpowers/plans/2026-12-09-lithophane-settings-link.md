# Lithophane Shareable Settings Link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Copy link button that shares the lithophane settings recipe in the URL hash and applies it on load.

**Architecture:** Extend the existing settings-recipe shell with base64url link encoding and a shared `applyText` path used by both file import and hash import. The lithophane adapter already supplies `collect`, `validate` and `apply`; no new page-level state is needed.

**Tech Stack:** Vanilla ES modules, URL hash, Clipboard API with address-bar fallback, existing Playwright check.

**Spec:** `docs/superpowers/specs/2026-12-09-lithophane-settings-link-design.md`

## Global Constraints

- Only `/lithophane/`.
- The hash is not sent to a server; no network request.
- Same recipe schema, fields, target-printer validation and **64 KiB** limit as file import.
- No photo, file name, overlay, model or generated content may enter the link.
- Invalid links leave controls unchanged and show an error.
- Reset removes a recipe hash.

## Review Focus

- **Link round trip:** a copied link must reload the exact printer, custom dimensions, detail, tones and crop.
- **No partial apply:** malformed, oversized and wrong-page hashes must not change any control.
- **Privacy:** the hash payload must contain only the known recipe fields.
- **Reset:** a reset session must not reapply the previous link on reload.
- **Length:** the share URL stays well below browser URL limits for normal recipes.

---

### Task 1: Refactor recipe parsing and add Copy link

**Files:**
- Modify: `src/settings-recipe.js`
- Modify: `scripts/check-settings-recipe-browser.mjs`
- Test: `scripts/check-settings-recipe-browser.mjs`

**Interfaces:**
- Consumes: `mountSettingsRecipe({page, fields, collect, apply, validate})` from the recipe feature.
- Produces: `#recipe-share` (Copy link) in the recipe actions; base64url helpers; one internal `applyText(text, fromLink)` used by file and hash import.

- [ ] **Step 1: Write the failing share test**

After the existing save assertions in `scripts/check-settings-recipe-browser.mjs`, click `#recipe-share` and assert:

```js
const hash = await page.evaluate(() => location.hash);
assert.match(hash, /^#recipe=[A-Za-z0-9_-]+$/);
const payload = JSON.parse(Buffer.from(hash.slice(8).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
assert.equal(payload.format, 'design-studio-recipe');
assert.equal(payload.page, 'lithophane');
assert.equal(payload.settings.width, '120');
assert.ok(!('photo' in payload.settings));
assert.ok(!('overlay' in payload.settings));
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: FAIL because `#recipe-share` does not exist.

- [ ] **Step 3: Implement the share button and shared apply path**

In `src/settings-recipe.js`:

- Move the existing JSON/file validation body into `applyText(text, fromLink)`. It enforces **64 KiB**, parses, checks format/version/page/settings, validates every field, calls `validate`, then `apply`.
- For file import, keep `Could not load recipe: ...`; for link import use `Could not load shared recipe: ...`. When `fromLink`, prefix a successful apply status with `Settings loaded from link.` (the adapter's message begins `Settings loaded.`).
- Add `#recipe-share` between Save and Load, labelled `Copy link`.
- `share()` builds the current recipe from `collect()`, runs `validate`, compact-JSON encodes it as base64url, sets `location.hash` to `#recipe=...`, and copies the full URL with `navigator.clipboard.writeText`. On clipboard failure, leave the hash and status `Link is in the address bar. Copy it to share.` On validation failure, show `Cannot create link: ...` and set no hash.
- Base64url: UTF-8 bytes via `TextEncoder`, binary string, `btoa`, replace `+`→`-`, `/`→`_`, strip `=`; decode reverses it and restores padding.

- [ ] **Step 4: Run the share test**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: PASS with the decoded payload matching the saved settings.

- [ ] **Step 5: Commit**

```bash
git add src/settings-recipe.js scripts/check-settings-recipe-browser.mjs
git commit -m "feat: add lithophane recipe share link"
```

---

### Task 2: Apply links on load and reset the hash

**Files:**
- Modify: `src/settings-recipe.js`
- Modify: `scripts/check-settings-recipe-browser.mjs`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: `applyText(text, true)` from Task 1.
- Produces: hash auto-apply on mount; Reset clears `#recipe=`.

- [ ] **Step 1: Extend the test with link load and rejection cases**

After the share assertions:

```js
const shareUrl = `http://localhost:4175/lithophane/${hash}`;
await page.goto('about:blank');
await page.goto(shareUrl);
await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded from link'));
assert.equal(await page.inputValue('#printer-size'), '256');
assert.equal(await page.inputValue('#width'), '120');
assert.equal(await page.inputValue('#height'), '100');
assert.equal(await page.inputValue('#frame'), 'custom');
assert.equal(await page.inputValue('#detail'), '0.1');
assert.equal(await page.locator('#invert').isChecked(), true);
```

Add malformed and wrong-page hashes (`#recipe=not-valid`, and a base64url recipe with `page:'desk'`), each navigating via `about:blank` then the URL; assert the status contains `shared recipe` and the controls stay at defaults. Load a valid link and click `#reset`; assert `location.hash === ''`.

- [ ] **Step 2: Run it to verify it fails**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: FAIL because the hash is not applied on load.

- [ ] **Step 3: Implement mount-time hash import and Reset cleanup**

In `src/settings-recipe.js`:

- After wiring the buttons, match `location.hash` against `/^#recipe=(.+)$/`; decode it and call `applyText(decoded, true)` once. Catch decode errors and show `Could not load shared recipe: invalid link.` without applying.
- Add a listener to `#reset` that removes a `#recipe=` hash with `history.replaceState(null, '', location.pathname + location.search)`.

Add to `CHANGELOG.md` under `## 2026-12-09`:

```md
- Added a Copy link action for lithophane settings recipes; settings travel in the URL hash and are validated on load.
```

- [ ] **Step 4: Run the full recipe check**

Run: `node scripts/check-settings-recipe-browser.mjs`
Expected: PASS, including link round trip, malformed/wrong-page rejection, reset and 390 px layout.

- [ ] **Step 5: Commit**

```bash
git add src/settings-recipe.js scripts/check-settings-recipe-browser.mjs CHANGELOG.md
git commit -m "feat: apply shared lithophane recipe links"
```

---

## Self-Review

- **Spec coverage:** link format, Copy link, auto-apply, validation, privacy, reset and tests are each owned.
- **Step scan:** each task has a failing test, implementation, passing run and commit; no TBDs.
- **Type consistency:** `applyText(text, fromLink)` is the single validation path; `apply`/`validate` keep their existing signatures.
- **Review Focus:** round trip, partial apply, privacy, reset and URL length are pinned by Task 1–2 tests.
- **Proportion:** two tasks, one module change, one browser check and one changelog line.
