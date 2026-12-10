# Lithophane print pack v2 — design

## Intent

Give a lithophane visitor one versioned download containing the panel files and the information needed to print and assemble it, instead of collecting STL, 3MF, print summary and settings separately.

## Scope

- `/lithophane/` single-panel mode only.
- A **Print pack** action beside STL and 3MF; requires a loaded photo.
- The pack contains:
  - `lithophane-panel.stl`
  - `lithophane-panel.3mf` (the existing complete lithophane Bambu project)
  - `PRINT-GUIDE.txt` (the existing print/assembly summary)
  - `SETTINGS-RECIPE.json` (the existing version-1 recipe)
  - `PRINT-PACK.json` (version 2 metadata and file list)
  - `LICENCE.txt` (panel/photo and frame-licence notice)
- The frame is not embedded. `PRINT-PACK.json` records the selected frame preset and links to the separate MakerWorld frame downloads.

## Approaches considered

1. **Documentation-only ZIP.** Small, but the “pack” would not contain the panel the user is about to print.
2. **Reuse the export worker to build both formats.** One mesh, one image decode, STL + existing 3MF project, then ZIP. Chosen; the pack stays consistent with the individual downloads.
3. **Embed frame models.** Rejected: frame files are separate MakerWorld downloads with their own licences and pending physical validation.

## Design

### Pack format

`PRINT-PACK.json`:

```json
{
  "pack": "lithophane-print-pack",
  "packVersion": 2,
  "generator": "lithophane",
  "createdAt": "2026-12-10T…",
  "printer": "a1-mini",
  "frame": "postcard",
  "frameUrl": "https://makerworld.com/en/@peggleg",
  "panel": { "width": 105, "height": 148, "min": 0.8, "max": 3, "detail": 0.2 },
  "files": ["lithophane-panel.stl", "lithophane-panel.3mf", "PRINT-GUIDE.txt", "SETTINGS-RECIPE.json", "LICENCE.txt"]
}
```

`SETTINGS-RECIPE.json` uses the existing recipe schema and fields. `LICENCE.txt` says the panel was generated locally from the visitor's photo, the photo is not included, frame models are separate MakerWorld downloads, and the repository/frame licences apply.

### UI and worker

- Add `#print-pack` to the lithophane export row; enabled only when a panel is ready, like STL/3MF.
- Add a `pack` action to `export-worker.js`:
  - assert the 3MF memory budget (both formats are produced);
  - sample the image once and build one mesh;
  - create STL bytes and the existing 3MF project;
  - call `printPackFiles` to create the ZIP.
- `src/print-pack.js` owns metadata/licence text and ZIP assembly, so it can be unit tested without a browser.
- `main.js` builds the guide and recipe, passes them to the worker, uses the existing `chooseSaveTarget` with `zip`, and uses the existing progress/cancel path.
- The default pack name is `<photo>-print-pack-<width>x<height>x<max>mm.zip`; a typed save name replaces the base.

### Guard rails

- No frame model or compatibility claim.
- No photo embedded; the existing export worker receives a bitmap only to sample tones, then closes it.
- The 3MF is the same complete lithophane project already downloaded separately; no new profile.
- The print guide is the existing summary, not a second, conflicting set of instructions.

## Tests

- Node `test/print-pack.test.js`:
  - metadata has pack version 2, printer, frame/link, panel and exact file list;
  - licence mentions the photo and separate frame licences;
  - ZIP contains exactly the six entries and recipe is valid JSON.
- Browser `scripts/check-print-pack-browser.mjs`:
  - load a small photo, set a small panel, click Print pack, download the ZIP;
  - assert the six entries, metadata, recipe and guide;
  - repeat for the 256 mm printer;
  - cancel with a delayed worker produces no download and restores the button;
  - 390 px layout.
- Add the browser check to smoke.

## Rollback

New module, worker branch and button; revert the commit to remove it.
