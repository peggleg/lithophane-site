# Lithophane settings recipe — design

## Intent

Let a lithophane visitor save the panel, printer and photo-adjustment settings as a local JSON file, then load them later or on another device. A recipe is a settings record, not a project file.

## Scope

In scope:

- The `/lithophane/` page, single-panel mode.
- Panel size and thickness, mesh detail, frame choice, crop/zoom/pan, brightness, contrast, invert, edge overlap, fit clearance, and printer size.
- Local download and local file import. No network request, account or storage.

Out of scope:

- Photos, image crops of a chosen photo, generated STL/3MF files and print summaries.
- Lantern copies and their four independent photo crops.
- Other generators, custom symbol placements, saved libraries and share links.
- Text, QR content or any personal data not already present in the lithophane controls.

## Approaches considered

1. **Generic snapshot of every studio's controls.** One module for all pages, but custom canvas controls and page-specific apply order make it fragile. Deferred.
2. **Shared recipe shell plus a lithophane adapter.** One small module handles JSON, file I/O and validation; `main.js` owns the field list and apply order. Chosen: smallest safe path for the requested scope.
3. **Encode settings in the URL only.** Useful for sharing, but needs the same serializer and has URL-length and privacy trade-offs. Deferred to the separate share-link feature.

## Design

### Recipe format

```json
{
  "format": "design-studio-recipe",
  "version": 1,
  "page": "lithophane",
  "createdAt": "2026-12-09T12:34:56.000Z",
  "settings": {
    "printer-size": "a1-mini",
    "frame": "postcard",
    "width": "105",
    "height": "148",
    "min": "0.8",
    "max": "3",
    "detail": "0.2",
    "crop": "cover",
    "zoom": "100",
    "panx": "50",
    "pany": "50",
    "brightness": "0",
    "contrast": "0",
    "invert": false,
    "overlap": "0",
    "clearance": "total"
  }
}
```

`settings` is a flat object of form values. Selects and numbers stay strings; checkboxes are booleans. `overlay` is a preview toggle and is excluded.

### Shared shell

`src/settings-recipe.js` exports `mountSettingsRecipe({page, fields, collect, apply})`:

- Appends a “Settings recipe” fieldset to `#studio .controls`.
- Save button builds the JSON, downloads `<page>-settings-YYYY-MM-DD.json`, and shows a status.
- Load button opens a hidden JSON file input; reads at most 64 KiB.
- Validates `format`, `version === 1`, `page`, a plain `settings` object and the field keys.
- Ignores unknown keys; rejects no known keys.
- Calls the page adapter's `apply(settings)`; the adapter returns a short status or throws a user-facing error.
- Keeps the status in a local `role="status"` paragraph.

### Lithophane adapter

`main.js` supplies the allowed field list, `collect()` and `apply()`:

- `collect()` reads the current values from the controls.
- `apply()` first sets the printer select and syncs the printer picker, then sets frame, fields and checkboxes without dispatching their normal handlers.
- It calls `layoutMode()` and `render()` once, and cancels any in-flight export. This avoids the postcard frame handler resetting custom dimensions and the width/height handlers forcing `frame=custom`.
- If the recipe frame is `lantern`, the status says the frame was loaded but lantern photos are not included.
- Invalid values are rejected by the existing `settings()` validator, which keeps downloads disabled and shows the existing feedback.

### Validation rules

- File size at most 64 KiB.
- JSON object only; no arrays.
- Known field IDs only; unknown keys are ignored.
- Selects: value must exist in the current options.
- Numbers: finite and within the element's `min`/`max` when present.
- Checkboxes: boolean only.
- A recipe for another page is rejected with a clear message.
- No `photo`, file input, `overlay` or generated-file field can be imported.

## Tests

- Browser regression `scripts/check-settings-recipe-browser.mjs`:
  - save a changed recipe, parse the download, assert schema and no photo/overlay;
  - reload, load it, assert controls and printer restore;
  - wrong-page, malformed, oversized and invalid-select recipes are rejected;
  - 390 px layout keeps the recipe controls inside the viewport.
- Add the check to `test:browser:smoke`.
- Node tests remain unchanged; the feature is DOM-only.

## Risks

- Frame/custom-dimension ordering: handled by the adapter's direct apply and single render.
- A recipe can contain the chosen panel size but not a photo; status copy must say so.
- Future lithophane fields need adding to the adapter's list and schema; unknown keys are ignored safely.

## Rollback

The feature is isolated to the lithophane entry point and one shared module; revert the commit to remove it.
