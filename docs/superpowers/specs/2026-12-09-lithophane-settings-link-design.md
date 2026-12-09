# Lithophane shareable settings link — design

## Intent

Let a lithophane visitor copy a link that carries the same validated settings recipe, so the panel/printer/tone setup can be reopened or shared without a file.

## Scope

- The `/lithophane/` page only.
- Reuses the existing recipe JSON, fields and validation.
- Adds a **Copy link** button beside Save/Load and applies a valid `#recipe=` payload on load.
- No photos, lantern photo crops, models, print summaries, overlay state or personal text.

## Approaches considered

1. **Query string `?recipe=`.** Easy, but query strings are sent to the host and may appear in logs. Rejected for a settings payload that may be shared.
2. **URL hash `#recipe=`.** Not sent to the server; the browser owns it. Chosen.
3. **Reuse the JSON file only.** Already shipped; this feature adds link sharing without a new format.

## Design

### Link format

`https://host/lithophane/#recipe=<base64url(compact recipe JSON)>`

The compact JSON uses the existing recipe schema:

```json
{"format":"design-studio-recipe","version":1,"page":"lithophane","createdAt":"…","settings":{…}}
```

Base64url uses UTF-8 bytes with `-`/`_` and no padding. The decoded text is limited to the same **64 KiB** as a recipe file.

### UI

`#recipe-share` is inserted between Save and Load, labelled **Copy link**.

- Builds the current recipe, runs the same save validation, sets `location.hash`, and copies the full URL with `navigator.clipboard.writeText`.
- If the clipboard is unavailable, leaves the link in the address bar and says so.
- Never copies a link containing invalid settings.

### Auto-apply

On mount, if `location.hash` matches `#recipe=…`, decode and validate it with the same function used for files. A valid payload is applied once and the status reads `Settings loaded from link...`. An invalid, oversized or wrong-page payload shows `Could not load shared recipe: ...` and leaves the controls unchanged. Invalid hashes are not applied again until reload.

`Reset` clears a recipe hash from the address bar so a reset session does not reapply the old link on reload.

### Validation and privacy

- Same field/type/select rules, target-printer validation and file/shared 64 KiB limit as the file recipe.
- The hash is never sent in an HTTP request.
- The payload contains only the recipe fields; no photo, file name, model or overlay.
- Sharing a link is an explicit user action; the existing recipe status still says photos and generated files are not included.

## Tests

Extend `scripts/check-settings-recipe-browser.mjs`:

- Copy link sets `#recipe=` and the decoded payload matches the saved recipe with no photo/overlay.
- Reloading the link restores printer, custom dimensions, detail, tones and crop.
- A malformed, oversized and wrong-page hash is rejected without changing controls.
- Reset removes the hash.
- The Copy link button fits the existing 390 px layout.

## Rollback

Isolated to `settings-recipe.js`, the lithophane adapter and the recipe browser check; revert the commit to remove it.
