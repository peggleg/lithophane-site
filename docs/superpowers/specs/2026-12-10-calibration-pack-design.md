# Lithophane calibration pack — design

## Intent

Give a lithophane visitor a small, reproducible test print for two things the corner coupon cannot show: how thickness reads through their LED and filament, and which printed clearance fits their frame/rail.

## Scope

- `/lithophane/` only.
- A single **Calibration pack** STL ZIP, generated locally for the selected printer.
- Three printed parts plus a guide and print-settings sidecar.
- No photo, model or account needed; the pack uses fixed calibration geometry.

## Pack contents

1. **Light/thickness ladder** — 120 × 80 mm lithophane panel, 0.8–3.0 mm, eight vertical 15 mm bands at tones `0, 36, 73, 109, 146, 182, 219, 255`.
   - Band 1 is the thickest (3.00 mm), band 8 the thinnest (0.80 mm).
   - The guide lists the computed thickness for each band.
2. **Clearance ladder** — 100 × 60 × 6 mm plate with six open slots along one long edge: **3.0, 3.1, 3.2, 3.3, 3.4 and 3.5 mm** wide, 15 mm deep, 14 mm apart.
3. **Clearance tab** — 30 × 10 × **3.0 mm** test strip, printed flat, to slide into the slots.
4. `CALIBRATION-GUIDE.txt` — band/slot tables, print notes and a place to record results.
5. `PRINT-SETTINGS.json` — the starting lithophane profile.

The pack fits both the A1 mini and 256 mm printers.

## Approaches considered

1. **Single combined mesh.** Fewer files, but the light ladder would be attached to the clearance plate and hard to backlight separately. Rejected.
2. **One ZIP with three separate STLs.** Simple, universal, and the parts can be arranged in any slicer. Chosen.
3. **Multi-object Bambu 3MF.** Nicer project import, but needs a new multi-object writer and profile handling for a test artifact; the existing corner test is already STL. Deferred.

## Design

- `src/calibration.js` exports `buildCalibration(module, printer)`:
  - builds the light panel with `makePanel`;
  - builds the clearance plate and tab with `Manifold`/`CrossSection`;
  - converts solids to mesh arrays;
  - asserts every part fits the selected printer;
  - returns ZIP chunks from `zipParts` with the three STLs, guide and `profileSidecar('lithophane', printer)`.
- `src/calibration-worker.js` initializes Manifold and calls `buildCalibration`.
- `lithophane/index.html` adds a quiet **Calibration pack** button in the export row beside the STL, 3MF and print-summary actions, so it is visible without a photo.
- `src/main.js` starts the worker, downloads `lithophane-calibration-<printer>.zip`, and lets the existing Cancel control stop it.
- No 3MF is claimed for the pack; the guide says the STLs are millimetres and to use the normal lithophane print profile.

## Guide content

- The eight band thicknesses.
- The six slot widths and how to use the 3.0 mm tab.
- “This is a printer/light check, not a frame specification or a load rating.”
- Print with the intended filament and LED; record the band that disappears and the first slot that accepts the tab.

## Tests

- Node test with Manifold:
  - three parts, closed and within the selected printer;
  - light panel 120 × 80 × 0.8–3.0 with eight bands;
  - clearance plate 100 × 60 × 6 with six slot widths 3.0–3.5;
  - tab 30 × 10 × 3.0;
  - ZIP contains exactly three STLs, the guide and settings;
  - guide lists the band/slot values and both printers.
- Browser check:
  - click the button without a photo;
  - download the ZIP, assert the filename and entries;
  - repeat for the 256 mm printer;
  - 390 px layout keeps the button inside the frame section.
- Add the browser check to the smoke suite.

## Rollback

New module, worker, button and tests; revert the commit to remove it.
